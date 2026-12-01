// Encontro na estrada (temporada 6): duas marchas de jogadores diferentes no mesmo caminho, em sentidos opostos
// (A vai de X para Y e B de Y para X), lutam no ponto em que se cruzam, antes de chegar. Campo aberto: sem muralha,
// paliçada, milícia nem terreno. Quem vence segue com os sobreviventes; quem perde volta para onde saiu.
import {
  bonusHeroi,
  efeitosRaca,
  encontroNaEstrada,
  exercito,
  feridoAte,
  fracaoDoCaminho,
  geradorComSemente,
  resolverBatalha,
  sementeDeTexto,
  sortearSorte,
  totalUnidades,
  type Exercito,
  type Raca,
} from '../../../packages/regras/src/index.ts';
import { sql, type Transacao } from '../_compartilhado/db.ts';
import { darExperiencia, heroiDoJogador, heroiNoRelatorio, posicionarHeroi, type HeroiSalvo } from '../_compartilhado/herois.ts';

/** Marchas que podem se encontrar: as que levam tropas para a frente (não batedores nem tropas voltando para casa). */
const TIPOS_QUE_LUTAM = ['saque', 'conquista', 'movimento', 'reforco'];

type MarchaNaEstrada = {
  id: string;
  temporada_id: string;
  jogador_id: string;
  origem_id: string;
  destino_id: string;
  tipo: string;
  lanceiro: number;
  arqueiro: number;
  cavalaria: number;
  partida_em: Date;
  chegada_em: Date;
  heroi_id: string | null;
};

const tropasDa = (m: MarchaNaEstrada): Exercito => exercito({ lanceiro: m.lanceiro, arqueiro: m.arqueiro, cavalaria: m.cavalaria });
const trajeto = (m: MarchaNaEstrada) => ({ partida: m.partida_em.getTime(), chegada: m.chegada_em.getTime() });

/** Os dois têm algum acordo em vigor (não agressão, acesso militar ou comércio)? Então passam um pelo outro. */
async function emPaz(tx: Transacao, temporadaId: string, a: string, b: string): Promise<boolean> {
  const [acordo] = await tx`
    select 1 from cartas
     where temporada_id = ${temporadaId} and resposta = 'aceita' and pacto_ate > now()
       and ((remetente_id = ${a} and destinatario_id = ${b}) or (remetente_id = ${b} and destinatario_id = ${a}))`;
  return !!acordo;
}

async function heroiDaMarcha(tx: Transacao, m: MarchaNaEstrada): Promise<HeroiSalvo | null> {
  if (!m.heroi_id) return null;
  const heroi = await heroiDoJogador(tx, m.temporada_id, m.jogador_id);
  return heroi?.marchaId === m.id ? heroi : null;
}

/**
 * Quem perdeu dá meia-volta do ponto do encontro: a marcha vira um retorno para a origem, já no meio do caminho
 * (a partida é recuada para o mapa desenhar a posição certa).
 */
async function darMeiaVolta(tx: Transacao, m: MarchaNaEstrada, sobreviventes: Exercito, quando: number) {
  if (totalUnidades(sobreviventes) === 0) {
    await tx`update marchas set status = 'concluida', lanceiro = 0, arqueiro = 0, cavalaria = 0 where id = ${m.id}`;
    return;
  }
  const duracao = m.chegada_em.getTime() - m.partida_em.getTime();
  const andado = fracaoDoCaminho(trajeto(m), quando);
  await tx`
    update marchas
       set tipo = 'retorno', origem_id = ${m.destino_id}, destino_id = ${m.origem_id},
           lanceiro = ${sobreviventes.lanceiro}, arqueiro = ${sobreviventes.arqueiro}, cavalaria = ${sobreviventes.cavalaria},
           partida_em = ${new Date(quando - (1 - andado) * duracao)}, chegada_em = ${new Date(quando + andado * duracao)},
           heroi_id = null
     where id = ${m.id}`;
}

/** Resolve o encontro de um par de marchas (cada par na sua transação). Devolve true se houve batalha. */
async function resolverEncontro(idA: string, idB: string): Promise<boolean> {
  return await sql.begin(async (tx) => {
    const marchas = await tx<MarchaNaEstrada[]>`
      select id, temporada_id, jogador_id, origem_id, destino_id, tipo, lanceiro, arqueiro, cavalaria, partida_em, chegada_em, heroi_id
        from marchas where id in (${idA}, ${idB}) and status = 'a_caminho'
       order by id for update skip locked`;
    if (marchas.length !== 2) return false;
    const x = marchas[0]!;
    const y = marchas[1]!;
    if (x.origem_id !== y.destino_id || x.destino_id !== y.origem_id || x.jogador_id === y.jogador_id) return false;
    const quando = encontroNaEstrada(trajeto(x), trajeto(y));
    if (quando === null || quando > Date.now()) return false;
    if (await emPaz(tx, x.temporada_id, x.jogador_id, y.jogador_id)) return false;

    // "Ataca" quem saiu depois (topou com o exército que já estava na estrada); empate, a de menor id.
    const [atacante, defensor] = x.partida_em.getTime() > y.partida_em.getTime() ? [x, y] : [y, x];
    const racas = await tx<{ jogador_id: string; raca: Raca | null }[]>`
      select jogador_id, raca from cidades where temporada_id = ${x.temporada_id} and jogador_id in (${x.jogador_id}, ${y.jogador_id})`;
    const racaDe = (id: string) => efeitosRaca(racas.find((r) => r.jogador_id === id)?.raca ?? null);
    const heroiAtacante = await heroiDaMarcha(tx, atacante);
    const heroiDefensor = await heroiDaMarcha(tx, defensor);
    const comandante = (h: HeroiSalvo | null) => (h ? bonusHeroi(h, 'comandante') : 0);

    const batalha = resolverBatalha({
      atacante: tropasDa(atacante),
      defensor: tropasDa(defensor),
      terreno: 'planicie',
      nivelMuralha: 0,
      palicada: false,
      cidadeLivre: false,
      bonusAtaque: racaDe(atacante.jogador_id).ataque + comandante(heroiAtacante),
      // Em campo aberto o defensor não tem terreno nem fortificação; vale só o comandante dele.
      bonusDefesa: comandante(heroiDefensor),
      sorte: sortearSorte(geradorComSemente(sementeDeTexto(`${atacante.id}:${defensor.id}`))),
      alvoCidadePrincipal: false,
    });
    const atacanteVenceu = batalha.vencedor === 'atacante';
    const [vencedor, perdedor] = atacanteVenceu ? [atacante, defensor] : [defensor, atacante];
    const sobreviventesVencedor = atacanteVenceu ? batalha.sobreviventesAtacante : batalha.sobreviventesDefensor;
    const sobreviventesPerdedor = atacanteVenceu ? batalha.sobreviventesDefensor : batalha.sobreviventesAtacante;

    // Quem vence segue para o destino (sem ninguém, a marcha acaba); quem perde dá meia-volta.
    if (totalUnidades(sobreviventesVencedor) === 0) {
      await tx`update marchas set status = 'concluida', lanceiro = 0, arqueiro = 0, cavalaria = 0 where id = ${vencedor.id}`;
    } else {
      await tx`
        update marchas set lanceiro = ${sobreviventesVencedor.lanceiro}, arqueiro = ${sobreviventesVencedor.arqueiro},
                           cavalaria = ${sobreviventesVencedor.cavalaria}
         where id = ${vencedor.id}`;
    }
    await darMeiaVolta(tx, perdedor, sobreviventesPerdedor, quando);
    // Experiência dos heróis que estavam nas marchas.
    if (heroiAtacante) {
      await darExperiencia(tx, heroiAtacante, { abatidos: totalUnidades(batalha.perdasDefensor), venceu: atacanteVenceu, contraJogador: true });
    }
    if (heroiDefensor) {
      await darExperiencia(tx, heroiDefensor, { abatidos: totalUnidades(batalha.perdasAtacante), venceu: !atacanteVenceu, contraJogador: true });
    }
    // O herói de quem perdeu volta ferido para a cidade dele.
    const heroiPerdedor = atacanteVenceu ? heroiDefensor : heroiAtacante;
    if (heroiPerdedor) {
      const [cidade] = await tx<{ territorio_id: string | null }[]>`
        select territorio_id from cidades where temporada_id = ${perdedor.temporada_id} and jogador_id = ${perdedor.jogador_id}`;
      await posicionarHeroi(tx, heroiPerdedor.id, { territorioId: cidade?.territorio_id ?? null, marchaId: null, feridoAte: feridoAte(quando) });
    }

    await tx`
      insert into relatorios (temporada_id, marcha_id, tipo, atacante_id, defensor_id, origem_id, territorio_id,
                              vencedor, conquistou, dados, criado_em)
      values (${x.temporada_id}, ${atacante.id}, 'encontro', ${atacante.jogador_id}, ${defensor.jogador_id}, ${atacante.origem_id},
              ${atacante.destino_id}, ${batalha.vencedor}, false,
              ${tx.json({
                encontro: true,
                terreno: 'planicie',
                cidadePrincipal: false,
                muralha: 0,
                palicada: false,
                povoado: null,
                destinoDefensor: defensor.destino_id,
                tipoAtacante: atacante.tipo,
                tipoDefensor: defensor.tipo,
                andadoAtacante: fracaoDoCaminho(trajeto(atacante), quando),
                heroiAtacante: heroiAtacante ? heroiNoRelatorio(heroiAtacante, !atacanteVenceu) : null,
                heroiDefensor: heroiDefensor ? heroiNoRelatorio(heroiDefensor, atacanteVenceu) : null,
                racaAtacante: racas.find((r) => r.jogador_id === atacante.jogador_id)?.raca ?? null,
                racaDefensor: racas.find((r) => r.jogador_id === defensor.jogador_id)?.raca ?? null,
                forcaAtaque: batalha.forcaAtaque,
                forcaDefesa: batalha.forcaDefesa,
                margem: Number.isFinite(batalha.margem) ? batalha.margem : null,
                atacante: tropasDa(atacante),
                defensor: tropasDa(defensor),
                perdasAtacante: batalha.perdasAtacante,
                perdasDefensor: batalha.perdasDefensor,
                saque: { comida: 0, madeira: 0, ouro: 0 },
              })}, ${new Date(quando)})`;
    return true;
  });
}

/**
 * A cada minuto, antes das chegadas: acha os pares de marchas inimigas no mesmo caminho em sentidos opostos que já
 * se cruzaram e resolve cada encontro (o mais cedo primeiro).
 */
export async function resolverEncontros(temporadaId: string, erros: string[]): Promise<number> {
  const pares = await sql<{ a: string; b: string; pa: Date; ca: Date; pb: Date; cb: Date }[]>`
    select a.id as a, b.id as b, a.partida_em as pa, a.chegada_em as ca, b.partida_em as pb, b.chegada_em as cb
      from marchas a join marchas b
        on b.temporada_id = a.temporada_id and b.origem_id = a.destino_id and b.destino_id = a.origem_id and b.id > a.id
     where a.temporada_id = ${temporadaId} and a.status = 'a_caminho' and b.status = 'a_caminho'
       and a.jogador_id <> b.jogador_id
       -- Marchas desviadas por pombo saem do meio do caminho: não estão mais no segmento entre os dois centros.
       and a.partida_x is null and b.partida_x is null
       and a.tipo = any(${TIPOS_QUE_LUTAM}) and b.tipo = any(${TIPOS_QUE_LUTAM})`;
  const agora = Date.now();
  const comEncontro = pares
    .map((p) => ({
      ...p,
      quando: encontroNaEstrada({ partida: p.pa.getTime(), chegada: p.ca.getTime() }, { partida: p.pb.getTime(), chegada: p.cb.getTime() }),
    }))
    .filter((p): p is typeof p & { quando: number } => p.quando !== null && p.quando <= agora)
    .sort((x, y) => x.quando - y.quando);
  let resolvidos = 0;
  for (const p of comEncontro) {
    try {
      if (await resolverEncontro(p.a, p.b)) resolvidos++;
    } catch (erro) {
      console.error('encontro', p.a, p.b, erro);
      erros.push(`encontro ${p.a}`);
    }
  }
  return resolvidos;
}
