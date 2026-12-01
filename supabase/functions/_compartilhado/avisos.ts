// Avisos no celular (notificações push). A cada minuto, o resolver-marchas chama `avisarJogadores`: numa transação,
// marca o que ainda não foi avisado (relatórios, marchas vistas pela torre, cartas, respostas, hordas e o relógio do
// objetivo) e monta os avisos; depois da transação, manda para os aparelhos inscritos de cada jogador que querem
// aquele tipo. Push é "melhor esforço": se o serviço do navegador falhar, o aviso se perde (o jogo continua igual).
// Chaves VAPID nos segredos das funções (VAPID_PUBLICA, VAPID_PRIVADA), nunca no git; a pública também vai no site.
import webpush from 'npm:web-push@3.6.7';
import { BALANCEAMENTO, ausenteAPartirDe, relogioDoObjetivo, type TipoAviso, type TipoProposta } from '../../../packages/regras/src/index.ts';
import { sql, type Transacao } from './db.ts';
import { somaTropas } from './unidades.ts';

/**
 * O que aparece na notificação: título, texto, aba que abre ao tocar e `tag` (avisos com a mesma tag se substituem).
 * Tipo `loja` (pedido de gemas, gemas creditadas) vai para todo aparelho inscrito, sem depender dos tipos escolhidos.
 */
export type Aviso = {
  jogadorId: string;
  tipo: TipoAviso | 'loja' | 'sistema';
  titulo: string;
  corpo: string;
  url: string;
  tag: string;
  /** Temporada da partida: o aviso diz a sala (fora da principal) e o toque abre a sala certa. */
  temporadaId?: string;
};
type Inscricao = { id: string; jogador_id: string; endpoint: string; p256dh: string; auth: string; tipos: string[] };

const SITE = 'https://terra-de-ninguem.vercel.app';
// Notificação que demora mais que isso para chegar (celular desligado) não vale mais a pena.
const VALIDADE_S = 6 * 3600;

const hora = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
const quando = (d: Date | number) => hora.format(d instanceof Date ? d : new Date(d));
const resumo = (texto: string, max = 120) => (texto.length > max ? `${texto.slice(0, max - 1)}…` : texto);
const NOME_PROPOSTA: Record<TipoProposta, string> = {
  nao_agressao: 'pacto de não agressão',
  acesso_militar: 'acesso militar',
  acordo_comercial: 'acordo comercial',
};
const NOME_PET: Record<string, string> = { lobo: 'lobo 🐺', corvo: 'corvo 🐦‍⬛', gato: 'gato 🐈', urso: 'urso 🐻', falcao: 'falcão 🦅', dragao: 'dragão 🐉' };

let vapidPronto: boolean | null = null;
function prepararVapid(): boolean {
  if (vapidPronto !== null) return vapidPronto;
  const publica = Deno.env.get('VAPID_PUBLICA');
  const privada = Deno.env.get('VAPID_PRIVADA');
  vapidPronto = !!publica && !!privada;
  if (vapidPronto) webpush.setVapidDetails(SITE, publica!, privada!);
  else console.error('avisos: faltam os segredos VAPID_PUBLICA e VAPID_PRIVADA');
  return vapidPronto;
}

/** Marca o que ainda não foi avisado e devolve os avisos a mandar (dentro de uma transação). */
export async function coletarAvisos(tx: Transacao, agora: number): Promise<Aviso[]> {
  const avisos: Aviso[] = [];

  // Batalhas e marchas devolvidas: para o atacante e, se for jogador, o defensor.
  const relatorios = await tx<
    {
      id: string;
      temporada_id: string;
      tipo: string;
      atacante_id: string;
      defensor_id: string | null;
      vencedor: 'atacante' | 'defensor' | null;
      conquistou: boolean;
      motivo: string | null;
      territorio: string;
      atacante: string;
      pet: { acao: 'resgatou' | 'sequestrou'; tipo: string } | null;
    }[]
  >`
    update relatorios r set avisado = true
      from territorios t
     where r.id in (select id from relatorios where not avisado order by criado_em limit 200 for update skip locked)
       and t.id = r.territorio_id
    returning r.id, r.temporada_id, r.tipo, r.atacante_id, r.defensor_id, r.vencedor, r.conquistou, r.dados->>'motivo' as motivo, r.dados->'pet' as pet,
              t.nome as territorio, (select nome from jogadores where id = r.atacante_id) as atacante`;
  for (const r of relatorios) {
    const base = { tipo: 'batalha' as const, url: '/#relatorios', tag: `relatorio-${r.id}`, temporadaId: r.temporada_id };
    if (r.vencedor === null) {
      avisos.push({
        ...base,
        jogadorId: r.atacante_id,
        titulo: `↩️ Tropas voltaram de ${r.territorio}`,
        corpo: r.motivo === 'pacto' ? 'Há um pacto de não agressão com o dono: voltaram sem lutar.' : 'O dono está protegido: voltaram sem lutar.',
      });
      continue;
    }
    // Encontro na estrada: os dois lados, cada um com o seu resultado.
    if (r.tipo === 'encontro') {
      for (const [jogadorId, ganhou] of [[r.atacante_id, r.vencedor === 'atacante'], [r.defensor_id, r.vencedor === 'defensor']] as const) {
        if (!jogadorId) continue;
        avisos.push({
          ...base,
          jogadorId,
          titulo: `⚔️ Encontro na estrada: ${ganhou ? 'vitória' : 'derrota'}`,
          corpo: ganhou
            ? 'Seu exército cruzou com um inimigo no caminho, venceu e segue em frente.'
            : 'Seu exército cruzou com um inimigo no caminho, perdeu e volta com o que sobrou.',
        });
      }
      continue;
    }
    const venceu = r.vencedor === 'atacante';
    // Pet sequestrado ou resgatado no saque (vai junto no aviso dos dois lados).
    const pet = r.pet ? `${NOME_PET[r.pet.tipo] ?? 'pet'}` : null;
    const petAtacante = pet ? (r.pet!.acao === 'resgatou' ? ` Você resgatou seu ${pet}!` : ` Seu exército trouxe o ${pet} de lá como refém.`) : '';
    const petDefensor = pet ? (r.pet!.acao === 'resgatou' ? ` Ele levou de volta o ${pet} que estava com você.` : ` Ele sequestrou seu ${pet}!`) : '';
    avisos.push({
      ...base,
      jogadorId: r.atacante_id,
      titulo: `${venceu ? '🏆 Vitória' : '💀 Derrota'} em ${r.territorio}`,
      corpo: venceu
        ? r.conquistou
          ? 'O território agora é seu.'
          : r.tipo === 'saque'
            ? 'Saque feito: as tropas voltam com o que levaram.'
            : 'Os defensores caíram, mas faltou folga para conquistar.'
        : 'Suas tropas foram derrotadas.',
    });
    if (petAtacante) avisos[avisos.length - 1]!.corpo += petAtacante;
    if (r.defensor_id) {
      avisos.push({
        ...base,
        jogadorId: r.defensor_id,
        titulo: `⚔️ ${r.atacante} atacou ${r.territorio}`,
        corpo: (!venceu ? 'Você defendeu.' : r.conquistou ? 'Você perdeu o território.' : 'Seus defensores perderam.') + petDefensor,
      });
    }
  }

  // Marchas alheias rumo a um território com torre pronta do dono: a torre avisa (como o ⚠️ do mapa).
  const vistas = await tx<
    { id: string; temporada_id: string; tipo: string; dono_id: string; territorio: string; soldados: number; chegada_em: Date; atacante: string }[]
  >`
    update marchas m set avisada_torre = true
      from territorios t, estruturas e
     where m.status = 'a_caminho' and not m.avisada_torre and m.tipo in ('saque', 'conquista', 'reconhecimento')
       and t.id = m.destino_id and t.dono_id is not null and t.dono_id <> m.jogador_id
       and e.territorio_id = m.destino_id and e.jogador_id = t.dono_id and e.tipo = 'torre' and e.pronto_em <= now()
    returning m.id, m.temporada_id, m.tipo, t.dono_id, t.nome as territorio, (${tx.unsafe(somaTropas('m.'))})::int as soldados,
              m.chegada_em, (select nome from jogadores where id = m.jogador_id) as atacante`;
  for (const m of vistas) {
    avisos.push({
      jogadorId: m.dono_id,
      tipo: 'ataque',
      titulo: m.tipo === 'reconhecimento' ? `🔭 Batedor vindo para ${m.territorio}` : `🗼 Tropas vindo para ${m.territorio}`,
      corpo:
        m.tipo === 'reconhecimento'
          ? `Um batedor de ${m.atacante} chega ${quando(m.chegada_em)}.`
          : `${m.soldados} soldados de ${m.atacante} chegam ${quando(m.chegada_em)}.`,
      url: '/#mapa',
      tag: `marcha-${m.id}`,
      temporadaId: m.temporada_id,
    });
  }

  // Cartas que chegaram.
  const cartas = await tx<
    { id: string; temporada_id: string; destinatario_id: string; texto: string; proposta: TipoProposta | null; horas_pacto: number | null; remetente: string }[]
  >`
    update cartas c set avisada = true
     where not c.avisada and c.chega_em <= now()
    returning c.id, c.temporada_id, c.destinatario_id, c.texto, c.proposta, c.horas_pacto,
              (select nome from jogadores where id = c.remetente_id) as remetente`;
  for (const c of cartas) {
    const proposta = c.proposta ? `Proposta de ${NOME_PROPOSTA[c.proposta]} por ${c.horas_pacto} h.` : '';
    avisos.push({
      jogadorId: c.destinatario_id,
      tipo: 'carta',
      titulo: `🕊️ Carta de ${c.remetente}`,
      corpo: [resumo(c.texto), proposta].filter(Boolean).join(' '),
      url: '/#cartas',
      tag: `carta-${c.id}`,
      temporadaId: c.temporada_id,
    });
  }

  // Respostas às propostas: para quem mandou.
  const respostas = await tx<
    { id: string; temporada_id: string; remetente_id: string; resposta: 'aceita' | 'recusada'; proposta: TipoProposta | null; horas_pacto: number | null; destinatario: string }[]
  >`
    update cartas c set resposta_avisada = true
     where c.resposta is not null and not c.resposta_avisada
    returning c.id, c.temporada_id, c.remetente_id, c.resposta, c.proposta, c.horas_pacto,
              (select nome from jogadores where id = c.destinatario_id) as destinatario`;
  for (const r of respostas) {
    const nome = r.proposta ? NOME_PROPOSTA[r.proposta] : 'proposta';
    avisos.push({
      jogadorId: r.remetente_id,
      tipo: 'carta',
      titulo: r.resposta === 'aceita' ? `🤝 ${r.destinatario} aceitou` : `✋ ${r.destinatario} recusou`,
      corpo: r.resposta === 'aceita' ? `O ${nome} vale por ${r.horas_pacto} h a partir de agora.` : `Recusou o ${nome}.`,
      url: '/#cartas',
      tag: `resposta-${r.id}`,
      temporadaId: r.temporada_id,
    });
  }

  // Acordo comercial rompido por um ataque: para o parceiro atacado.
  const rompidos = await tx<{ id: string; temporada_id: string; vitima: string; quem: string }[]>`
    update cartas c set rompimento_avisado = true
     where c.rompido_por is not null and not c.rompimento_avisado
    returning c.id, c.temporada_id,
              case when c.rompido_por = c.remetente_id then c.destinatario_id else c.remetente_id end as vitima,
              (select nome from jogadores where id = c.rompido_por) as quem`;
  for (const r of rompidos) {
    avisos.push({
      jogadorId: r.vitima,
      tipo: 'carta',
      titulo: `💔 ${r.quem} rompeu o acordo comercial`,
      corpo: 'Mandou um ataque contra você: o acordo acabou e a renda dos dois parou.',
      url: '/#cartas',
      tag: `rompimento-${r.id}`,
      temporadaId: r.temporada_id,
    });
  }

  // Horda que saiu: para o dono do alvo.
  const hordas = await tx<{ id: string; temporada_id: string; alvo_id: string | null; territorio: string; chegada_em: Date; guerreiros: number }[]>`
    update hordas h set avisada = true
      from territorios t
     where not h.avisada and t.id = h.territorio_id
    returning h.id, h.temporada_id, h.alvo_id, t.nome as territorio, h.chegada_em, (h.lanceiro + h.arqueiro + h.cavalaria)::int as guerreiros`;
  for (const h of hordas) {
    if (!h.alvo_id) continue;
    avisos.push({
      jogadorId: h.alvo_id,
      tipo: 'horda',
      titulo: `☠️ Horda bárbara vindo para ${h.territorio}`,
      corpo: `${h.guerreiros} guerreiros chegam ${quando(h.chegada_em)}.`,
      url: '/#mapa',
      tag: `horda-${h.id}`,
      temporadaId: h.temporada_id,
    });
  }

  // Horda que atacou: para quem defendeu.
  const ataquesDeHorda = await tx<{ id: string; temporada_id: string; defensor_id: string | null; vencedor: 'horda' | 'defensor' | null; conquistou: boolean; territorio: string }[]>`
    update hordas h set resultado_avisado = true
      from territorios t
     where h.status = 'resolvida' and not h.resultado_avisado and t.id = h.territorio_id
    returning h.id, h.temporada_id, h.defensor_id, h.vencedor, h.conquistou, t.nome as territorio`;
  for (const h of ataquesDeHorda) {
    if (!h.defensor_id || !h.vencedor) continue;
    avisos.push({
      jogadorId: h.defensor_id,
      tipo: 'horda',
      titulo: `☠️ A horda atacou ${h.territorio}`,
      corpo: h.vencedor === 'defensor' ? 'Você venceu a horda.' : h.conquistou ? 'A horda venceu e tomou o território.' : 'A horda venceu.',
      url: '/#relatorios',
      tag: `horda-${h.id}`,
      temporadaId: h.temporada_id,
    });
  }

  // Relógio do objetivo ligado: para todos da temporada (quem cumpriu recebe o seu).
  const relogios = await tx<{ temporada_id: string; jogador_id: string; objetivo_desde: Date; inicio: Date; nome: string }[]>`
    update placar p set objetivo_avisado = p.objetivo_desde
      from temporadas tp
     where p.objetivo_desde is not null and p.objetivo_avisado is distinct from p.objetivo_desde
       and tp.id = p.temporada_id and tp.status = 'ativa'
    returning p.temporada_id, p.jogador_id, p.objetivo_desde, tp.inicio,
              (select nome from jogadores where id = p.jogador_id) as nome`;
  for (const r of relogios) {
    const venceEm =
      relogioDoObjetivo({ cumprido: true, segurandoDesde: r.objetivo_desde.getTime(), agora, inicioTemporada: r.inicio.getTime() }).venceEm ??
      r.objetivo_desde.getTime() + BALANCEAMENTO.objetivos.segurarHoras * 3600_000;
    const jogadores = await tx<{ jogador_id: string }[]>`select jogador_id from cidades where temporada_id = ${r.temporada_id}`;
    for (const j of jogadores) {
      const eu = j.jogador_id === r.jogador_id;
      avisos.push({
        jogadorId: j.jogador_id,
        tipo: 'objetivo',
        titulo: eu ? '🏆 Você cumpriu seu objetivo!' : `🏆 ${r.nome} cumpriu o objetivo secreto`,
        corpo: eu
          ? `Segure até ${quando(venceEm)} para vencer. Sem escudo nem pactos de não agressão até lá.`
          : `Vence ${quando(venceEm)} se mantiver. Está sem escudo nem pactos: é a hora de reagir.`,
        url: '/#objetivo',
        tag: `objetivo-${r.temporada_id}-${r.jogador_id}`,
        temporadaId: r.temporada_id,
      });
    }
  }

  // Loja: pedido novo de gemas para os organizadores (que conferem o Pix no banco).
  const pedidos = await tx<{ id: string; codigo: string; gemas: number; valor_centavos: number; status: string; nome: string }[]>`
    update pedidos_gemas p set avisado = true
     where not p.avisado
    returning p.id, p.codigo, p.gemas, p.valor_centavos, p.status, (select nome from jogadores where id = p.jogador_id) as nome`;
  const pendentes = pedidos.filter((p) => p.status === 'pendente');
  if (pendentes.length > 0) {
    const organizadores = await tx<{ jogador_id: string }[]>`select jogador_id from organizadores`;
    for (const p of pendentes) {
      const reais = (p.valor_centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
      for (const o of organizadores) {
        avisos.push({
          jogadorId: o.jogador_id,
          tipo: 'loja',
          titulo: `💎 ${p.nome} pediu ${p.gemas} gemas`,
          corpo: `${reais} · código ${p.codigo}. Quando o Pix cair, confirme o pedido.`,
          url: '/#loja',
          tag: `pedido-${p.id}`,
        });
      }
    }
  }

  // Pets: preço do resgate pedido (para o dono), resgate pago (para quem sequestrou), libertado de graça (para o dono).
  const eventosPet = await tx<
    { temporada_id: string; dono_id: string; sequestrador_id: string | null; tipo: string; evento: 'preco' | 'pago' | 'libertado' | null; resgate_ouro: number | null; dono: string; sequestrador: string | null }[]
  >`
    update pets p set evento_avisado = true
     where not p.evento_avisado
    returning p.temporada_id, p.dono_id, p.sequestrador_id, p.tipo, p.evento, p.resgate_ouro,
              (select nome from jogadores where id = p.dono_id) as dono,
              (select nome from jogadores where id = p.sequestrador_id) as sequestrador`;
  for (const e of eventosPet) {
    const pet = NOME_PET[e.tipo] ?? 'pet';
    const tag = `pet-${e.temporada_id}-${e.dono_id}`;
    if (e.evento === 'preco' && e.resgate_ouro) {
      avisos.push({
        jogadorId: e.dono_id,
        tipo: 'batalha',
        titulo: `💰 Resgate do seu ${pet}`,
        corpo: `${e.sequestrador ?? 'Quem sequestrou'} pede ${e.resgate_ouro} de ouro para devolver. Pague na tela Cidade ou vá buscar na marra.`,
        url: '/#cidade',
        tag,
        temporadaId: e.temporada_id,
      });
    } else if (e.evento === 'pago' && e.sequestrador_id) {
      avisos.push({
        jogadorId: e.sequestrador_id,
        tipo: 'batalha',
        titulo: `💰 ${e.dono} pagou o resgate`,
        corpo: `Você recebeu ${e.resgate_ouro ?? 0} de ouro e o ${pet} voltou para a cidade de ${e.dono}.`,
        url: '/#cidade',
        tag,
        temporadaId: e.temporada_id,
      });
    } else if (e.evento === 'libertado') {
      avisos.push({
        jogadorId: e.dono_id,
        tipo: 'batalha',
        titulo: `🐾 Seu ${pet} voltou`,
        corpo: `${e.sequestrador ?? 'Quem sequestrou'} devolveu de graça.`,
        url: '/#cidade',
        tag,
        temporadaId: e.temporada_id,
      });
    }
  }

  // Feedback: relato novo para os organizadores; mudança de status ou resposta para quem relatou.
  const NOME_STATUS: Record<string, string> = {
    novo: 'novo',
    em_analise: 'em análise',
    planejado: 'planejado',
    em_andamento: 'em andamento',
    resolvido: 'resolvido ✅',
    nao_sera_feito: 'não será feito',
    duplicado: 'duplicado',
  };
  const reportesNovos = await tx<{ numero: number; tipo: string; titulo: string; gravidade: string | null; jogador_id: string; autor: string }[]>`
    update reportes r set avisado = true
     where not r.avisado
    returning r.numero, r.tipo, r.titulo, r.gravidade, r.jogador_id, (select nome from jogadores where id = r.jogador_id) as autor`;
  if (reportesNovos.length > 0) {
    const organizadores = await tx<{ jogador_id: string }[]>`select jogador_id from organizadores`;
    for (const r of reportesNovos) {
      for (const o of organizadores) {
        if (o.jogador_id === r.jogador_id) continue;
        avisos.push({
          jogadorId: o.jogador_id,
          tipo: 'sistema',
          titulo: r.tipo === 'bug' ? `🐞 Bug #${r.numero}${r.gravidade === 'critica' ? ' (crítico)' : ''} de ${r.autor}` : `💡 Sugestão #${r.numero} de ${r.autor}`,
          corpo: resumo(r.titulo),
          url: `/#feedback=${r.numero}`,
          tag: `reporte-${r.numero}`,
        });
      }
    }
  }
  const reportesAtualizados = await tx<{ numero: number; jogador_id: string; titulo: string; status: string; resposta: string | null }[]>`
    update reportes r set status_avisado = true
     where not r.status_avisado
    returning r.numero, r.jogador_id, r.titulo, r.status, r.resposta`;
  for (const r of reportesAtualizados) {
    avisos.push({
      jogadorId: r.jogador_id,
      tipo: 'sistema',
      titulo: `📋 #${r.numero} agora está ${NOME_STATUS[r.status] ?? r.status}`,
      corpo: resumo(r.resposta ? `${r.titulo}: ${r.resposta}` : r.titulo),
      url: `/#feedback=${r.numero}`,
      tag: `reporte-status-${r.numero}`,
    });
  }

  // Loja: presente de gemas, para quem recebeu.
  const presentes = await tx<{ id: string; destinatario_id: string; gemas: number; remetente: string }[]>`
    update presentes_gemas p set avisado = true
     where not p.avisado
    returning p.id, p.destinatario_id, p.gemas, (select nome from jogadores where id = p.remetente_id) as remetente`;
  for (const p of presentes) {
    avisos.push({
      jogadorId: p.destinatario_id,
      tipo: 'loja',
      titulo: `🎁 ${p.remetente} te deu ${p.gemas} ${p.gemas === 1 ? 'gema' : 'gemas'}`,
      corpo: 'Já estão no seu saldo, na loja (💎).',
      url: '/#loja',
      tag: `presente-${p.id}`,
    });
  }

  // Arauto novo: para os outros jogadores da temporada (tipo carta, que cada um pode desligar).
  const arautos = await tx<{ id: string; temporada_id: string; jogador_id: string; texto: string; nome: string }[]>`
    update arautos a set avisado = true
     where not a.avisado
    returning a.id, a.temporada_id, a.jogador_id, a.texto, (select nome from jogadores where id = a.jogador_id) as nome`;
  for (const a of arautos) {
    const jogadores = await tx<{ jogador_id: string }[]>`select jogador_id from cidades where temporada_id = ${a.temporada_id}`;
    for (const j of jogadores) {
      if (j.jogador_id === a.jogador_id) continue;
      avisos.push({
        jogadorId: j.jogador_id,
        tipo: 'carta',
        titulo: `📯 O arauto de ${a.nome} anuncia`,
        corpo: resumo(a.texto),
        url: '/#mapa',
        tag: `arauto-${a.id}`,
        temporadaId: a.temporada_id,
      });
    }
  }

  // Loja: gemas creditadas, para quem comprou.
  const creditados = await tx<{ id: string; jogador_id: string; gemas: number }[]>`
    update pedidos_gemas p set credito_avisado = true
     where p.status = 'pago' and not p.credito_avisado
    returning p.id, p.jogador_id, p.gemas`;
  for (const p of creditados) {
    avisos.push({
      jogadorId: p.jogador_id,
      tipo: 'loja',
      titulo: `💎 ${p.gemas} gemas creditadas`,
      corpo: 'Seu Pix foi conferido. Na cidade, o ⚡ termina na hora a obra que está sendo feita.',
      url: '/#loja',
      tag: `credito-${p.id}`,
    });
  }

  // Ausência: um dia antes de ficar 💤 Ausente, o jogador é lembrado de que as terras vão se rebelar (uma vez por
  // ausência: `ausencia_avisada_em` fica para trás quando ele volta). Vai para todo aparelho dele, como `sistema`.
  const A = BALANCEAMENTO.ausencia;
  const vistoAte = new Date(agora - (A.diasParaAusente * 24 - A.avisoHorasAntes) * 3_600_000);
  const sumindo = await tx<{ id: string; jogador_id: string; temporada_id: string; visto_em: Date }[]>`
    update cidades c set ausencia_avisada_em = now()
      from temporadas t
     where t.id = c.temporada_id and t.status = 'ativa'
       and c.ausente_desde is null and c.visto_em <= ${vistoAte}
       and (c.ausencia_avisada_em is null or c.ausencia_avisada_em < c.visto_em)
    returning c.id, c.jogador_id, c.temporada_id, c.visto_em`;
  for (const c of sumindo) {
    avisos.push({
      jogadorId: c.jogador_id,
      tipo: 'sistema',
      titulo: '💤 Seu reino sente sua falta',
      corpo: `Se você não aparecer até ${quando(ausenteAPartirDe(c.visto_em.getTime()))}, seus territórios começam a se rebelar. Basta abrir o jogo.`,
      url: '/#cidade',
      tag: `ausencia-${c.id}`,
      temporadaId: c.temporada_id,
    });
  }

  // Território que se rebelou enquanto o dono estava ausente: para ele.
  const rebelioes = await tx<{ id: string; jogador_id: string; temporada_id: string; territorio: string }[]>`
    update rebelioes r set avisado = true
      from territorios t
     where r.id in (select id from rebelioes where not avisado order by criado_em limit 100 for update skip locked)
       and t.id = r.territorio_id
    returning r.id, r.jogador_id, r.temporada_id, t.nome as territorio`;
  for (const r of rebelioes) {
    avisos.push({
      jogadorId: r.jogador_id,
      tipo: 'sistema',
      titulo: `🏴 ${r.territorio} se rebelou`,
      corpo: `Você está ausente: a cada ${A.horasEntreRebelioes} h outro território vira dos bárbaros. Abra o jogo para parar.`,
      url: '/#relatorios',
      tag: `rebeliao-${r.id}`,
      temporadaId: r.temporada_id,
    });
  }

  await marcarSalas(tx, avisos);
  return avisos;
}

/** Manda uma notificação para uma inscrição. Devolve o código do serviço de push quando ele recusa. */
/**
 * Avisos de partida: o toque abre a sala certa (`?sala=`) e, fora da Sala principal, o título começa com o nome
 * da sala, para quem joga em mais de uma saber de onde veio.
 */
async function marcarSalas(tx: Transacao, avisos: Aviso[]): Promise<void> {
  const temporadas = [...new Set(avisos.flatMap((a) => (a.temporadaId ? [a.temporadaId] : [])))];
  if (temporadas.length === 0) return;
  const salas = await tx<{ temporada_id: string; sala_id: string; nome: string; principal: boolean }[]>`
    select t.id as temporada_id, s.id as sala_id, s.nome, s.principal
      from temporadas t join salas s on s.id = t.sala_id where t.id = any(${temporadas}::uuid[])`;
  const porTemporada = new Map(salas.map((s) => [s.temporada_id, s]));
  for (const a of avisos) {
    const sala = a.temporadaId ? porTemporada.get(a.temporadaId) : undefined;
    if (!sala) continue;
    a.url = a.url.startsWith('/#') ? `/?sala=${sala.sala_id}${a.url.slice(1)}` : a.url;
    if (!sala.principal) a.titulo = `[${sala.nome}] ${a.titulo}`;
  }
}

async function mandar(inscricao: Inscricao, aviso: Pick<Aviso, 'titulo' | 'corpo' | 'url' | 'tag'> & { urgente: boolean }) {
  try {
    await webpush.sendNotification(
      { endpoint: inscricao.endpoint, keys: { p256dh: inscricao.p256dh, auth: inscricao.auth } },
      JSON.stringify({ titulo: aviso.titulo, corpo: aviso.corpo, url: aviso.url, tag: aviso.tag }),
      { TTL: VALIDADE_S, urgency: aviso.urgente ? 'high' : 'normal' },
    );
    return { ok: true as const };
  } catch (erro) {
    const codigo = (erro as { statusCode?: number }).statusCode ?? 0;
    // 404/410: o aparelho cancelou a inscrição (desinstalou, limpou os dados): sai da lista.
    if (codigo === 404 || codigo === 410) await sql`delete from inscricoes_avisos where id = ${inscricao.id}`;
    else console.error('avisos: envio falhou', codigo, erro);
    return { ok: false as const, codigo };
  }
}

/** Manda cada aviso para os aparelhos do jogador que querem aquele tipo. */
export async function enviarAvisos(avisos: Aviso[]): Promise<number> {
  if (avisos.length === 0 || !prepararVapid()) return 0;
  const jogadores = [...new Set(avisos.map((a) => a.jogadorId))];
  const inscricoes = await sql<Inscricao[]>`
    select id, jogador_id, endpoint, p256dh, auth, tipos from inscricoes_avisos where jogador_id = any(${jogadores}::uuid[])`;
  const envios = avisos.flatMap((a) =>
    inscricoes
      .filter((i) => i.jogador_id === a.jogadorId && (a.tipo === 'loja' || a.tipo === 'sistema' || i.tipos.includes(a.tipo)))
      .map((i) => mandar(i, { ...a, urgente: a.tipo === 'ataque' || a.tipo === 'horda' || a.tipo === 'objetivo' })),
  );
  const resultados = await Promise.all(envios);
  return resultados.filter((r) => r.ok).length;
}

/** Junta e manda os avisos do minuto (chamado pelo resolver-marchas depois das batalhas e do placar). */
export async function avisarJogadores(): Promise<number> {
  const avisos = await sql.begin((tx) => coletarAvisos(tx, Date.now()));
  return await enviarAvisos(avisos);
}

/** Aviso de teste para um aparelho do jogador (botão "Testar" no perfil). Devolve o erro do serviço, se houver. */
export async function testarAviso(jogadorId: string, endpoint: string): Promise<{ ok: boolean; codigo?: number }> {
  if (!prepararVapid()) return { ok: false, codigo: 0 };
  const [inscricao] = await sql<Inscricao[]>`
    select id, jogador_id, endpoint, p256dh, auth, tipos from inscricoes_avisos where jogador_id = ${jogadorId} and endpoint = ${endpoint}`;
  if (!inscricao) return { ok: false, codigo: 404 };
  return await mandar(inscricao, {
    titulo: '🔔 Avisos ligados',
    corpo: 'É assim que o Terra de Ninguém vai te chamar quando algo acontecer.',
    url: '/#perfil',
    tag: 'teste',
    urgente: false,
  });
}
