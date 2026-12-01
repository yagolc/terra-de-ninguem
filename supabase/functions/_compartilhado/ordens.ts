// Ordens por pombo: o jogador manda um pombo atrás de uma marcha sua; quando ele alcança, a marcha recua ou desvia,
// partindo do ponto onde estava (regras em ordens.ts).
import {
  MENSAGENS_ATAQUE,
  MENSAGENS_ORDEM,
  bonusHeroi,
  duracaoMarchaMs,
  efeitosRaca,
  encontroDoPombo,
  exercito,
  lerPontos,
  posicaoDaMarcha,
  verificarAtaque,
  verificarOrdem,
  type Ponto,
  type TipoAtaque,
} from '../../../packages/regras/src/index.ts';
import type { CidadeAvancada, Temporada } from './cidade.ts';
import { sql, type Transacao } from './db.ts';
import { ErroDoJogo } from './http.ts';
import { fimDoPacto } from './pombos.ts';
import { COLUNAS_TROPAS, tropasDaLinha } from './unidades.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type MarchaComOrdem = {
  id: string;
  temporada_id: string;
  jogador_id: string;
  origem_id: string;
  destino_id: string;
  tipo: string;
  status: string;
  lanceiro: number;
  arqueiro: number;
  cavalaria: number;
  lanceiro_recruta: number;
  arqueiro_recruta: number;
  cavalaria_recruta: number;
  lanceiro_elite: number;
  arqueiro_elite: number;
  cavalaria_elite: number;
  partida_em: Date;
  chegada_em: Date;
  partida_x: number | null;
  partida_y: number | null;
  ordem: 'recuar' | 'desviar' | null;
  ordem_destino_id: string | null;
  ordem_chega_em: Date | null;
  heroi_id: string | null;
};

const COLUNAS = `id, temporada_id, jogador_id, origem_id, destino_id, tipo, status, ${COLUNAS_TROPAS}, partida_em,
  chegada_em, partida_x, partida_y, ordem, ordem_destino_id, ordem_chega_em, heroi_id`;

async function pontos(tx: Transacao, ids: string[]): Promise<Map<string, Ponto>> {
  const linhas = await tx<{ id: string; x: number; y: number }[]>`select id, x, y from territorios where id in ${tx(ids)}`;
  return new Map(linhas.map((l) => [l.id, { x: l.x, y: l.y }]));
}

/** De onde a marcha saiu: o ponto da última ordem ou o centro do território de origem. */
function saidaDa(m: MarchaComOrdem, centros: Map<string, Ponto>): Ponto {
  return m.partida_x !== null && m.partida_y !== null ? { x: m.partida_x, y: m.partida_y } : centros.get(m.origem_id)!;
}

/** Cartas e ordens do jogador ainda voando: cada uma ocupa um pombo. */
export async function pombosVoando(tx: Transacao, jogadorId: string, agora: number): Promise<number> {
  const [linha] = await tx<{ n: number }[]>`
    select (select count(*) from cartas where remetente_id = ${jogadorId} and chega_em > ${new Date(agora)})
         + (select count(*) from marchas where jogador_id = ${jogadorId} and status = 'a_caminho' and ordem_chega_em > ${new Date(agora)})
           as n`;
  return Number(linha?.n ?? 0);
}

/**
 * Manda um pombo com uma ordem para uma marcha do jogador: `recuar` (qualquer marcha que leva tropas para a frente)
 * ou `desviar` para um vizinho do destino (só ataques; o alvo novo é conferido como um ataque). Devolve quando o
 * pombo alcança as tropas.
 */
export async function ordenarMarcha(
  tx: Transacao,
  temporada: Temporada,
  c: CidadeAvancada,
  corpo: Record<string, unknown>,
  agora: number,
): Promise<number> {
  const jogadorId = c.carregada.jogadorId;
  const marchaId = String(corpo.marcha_id ?? '');
  if (!UUID.test(marchaId)) throw new ErroDoJogo(MENSAGENS_ORDEM.marcha_invalida);
  const [m] = await tx.unsafe<MarchaComOrdem[]>(`select ${COLUNAS} from marchas where id = $1 and temporada_id = $2 for update`, [
    marchaId,
    temporada.id,
  ]);
  const desviar = corpo.ordem === 'desviar';
  const tipos = desviar ? ['saque', 'conquista'] : ['saque', 'conquista', 'movimento', 'reforco'];
  const marchaValida =
    !!m && m.jogador_id === jogadorId && m.status === 'a_caminho' && tipos.includes(m.tipo) && m.chegada_em.getTime() > agora;
  const cidadeId = c.carregada.territorioId;
  const centros = m && cidadeId ? await pontos(tx, [cidadeId, m.origem_id, m.destino_id]) : new Map<string, Ponto>();
  const alcancaEm =
    marchaValida && cidadeId
      ? encontroDoPombo({
          cidade: centros.get(cidadeId)!,
          envio: agora,
          nivelPombal: c.estado.predios.pombal,
          saida: saidaDa(m!, centros),
          destino: centros.get(m!.destino_id)!,
          trajeto: { partida: m!.partida_em.getTime(), chegada: m!.chegada_em.getTime() },
        })
      : null;
  const v = verificarOrdem({
    ordem: corpo.ordem,
    nivelPombal: c.estado.predios.pombal,
    emVoo: await pombosVoando(tx, jogadorId, agora),
    marchaValida,
    jaTemOrdem: !!m?.ordem,
    alcancaEm,
  });
  if (!v.ok) throw new ErroDoJogo(MENSAGENS_ORDEM[v.motivo]);

  // Desvio: o alvo novo é vizinho do destino de agora e vale como um ataque (escudo, pacto, cidade, iniciante...).
  let novoDestino: string | null = null;
  if (v.ordem === 'desviar') {
    novoDestino = String(corpo.destino_id ?? '');
    if (!UUID.test(novoDestino) || novoDestino === m!.destino_id) throw new ErroDoJogo('Escolha um território vizinho do destino.');
    const [vizinho] = await tx`
      select 1 from fronteiras
       where temporada_id = ${temporada.id}
         and ((territorio_a = ${m!.destino_id} and territorio_b = ${novoDestino}) or (territorio_b = ${m!.destino_id} and territorio_a = ${novoDestino}))`;
    const [alvo] = await tx<{ dono_id: string | null; cidade_principal: boolean }[]>`
      select dono_id, cidade_principal from territorios where id = ${novoDestino} and temporada_id = ${temporada.id}`;
    if (!alvo) throw new ErroDoJogo('Território desconhecido.');
    const tropas = tropasDaLinha(m!);
    const [escudo] = alvo.dono_id
      ? await tx<{ ate: Date }[]>`
          select ate from protecoes where temporada_id = ${temporada.id} and jogador_id = ${alvo.dono_id} and tipo = 'escudo'`
      : [];
    const a = verificarAtaque({
      tipo: m!.tipo as TipoAtaque,
      enviar: tropas,
      disponiveis: tropas,
      origemDoJogador: true,
      vizinhos: !!vizinho,
      alvo: { donoId: alvo.dono_id, cidadePrincipal: alvo.cidade_principal },
      jogadorId,
      inicioTemporada: temporada.inicio,
      escudoDoAlvoAte: escudo ? escudo.ate.getTime() : null,
      pactoComAlvoAte: alvo.dono_id ? await fimDoPacto(tx, temporada.id, jogadorId, alvo.dono_id, agora) : null,
      agora,
    });
    if (!a.ok) throw new ErroDoJogo(MENSAGENS_ATAQUE[a.motivo]);
  }

  await tx`
    update marchas set ordem = ${v.ordem}, ordem_destino_id = ${novoDestino}, ordem_chega_em = ${new Date(v.alcancaEm)}
     where id = ${marchaId}`;
  return v.alcancaEm;
}

/** Aplica uma ordem que o pombo já entregou: a marcha parte de onde estava, para casa ou para o alvo novo. */
async function aplicarOrdem(id: string): Promise<boolean> {
  return await sql.begin(async (tx) => {
    const [m] = await tx.unsafe<MarchaComOrdem[]>(
      `select ${COLUNAS} from marchas where id = $1 and status = 'a_caminho' and ordem_chega_em <= now() for update skip locked`,
      [id],
    );
    if (!m || !m.ordem || !m.ordem_chega_em) return false;
    const quando = m.ordem_chega_em.getTime();
    const limpar = tx`update marchas set ordem = null, ordem_destino_id = null, ordem_chega_em = null where id = ${m.id}`;
    // A marcha mudou nesse meio-tempo (chegou, perdeu um encontro e voltou): a ordem se perde.
    if (m.chegada_em.getTime() < quando || !['saque', 'conquista', 'movimento', 'reforco'].includes(m.tipo)) {
      await limpar;
      return true;
    }
    const destinoNovo = m.ordem === 'desviar' && m.ordem_destino_id ? m.ordem_destino_id : m.origem_id;
    const centros = await pontos(tx, [...new Set([m.origem_id, m.destino_id, destinoNovo])]);
    const aqui = posicaoDaMarcha(saidaDa(m, centros), centros.get(m.destino_id)!, { partida: m.partida_em.getTime(), chegada: m.chegada_em.getTime() }, quando);
    // Velocidade: raça e herói desbravador, como no envio.
    const [cidade] = await tx<{ raca: Parameters<typeof efeitosRaca>[0] }[]>`
      select raca from cidades where temporada_id = ${m.temporada_id} and jogador_id = ${m.jogador_id}`;
    const [heroi] = m.heroi_id
      ? await tx<{ pontos: unknown }[]>`select pontos from herois where id = ${m.heroi_id}`
      : [];
    const bonus =
      efeitosRaca(cidade?.raca ?? null).velocidade + (heroi ? bonusHeroi({ pontos: lerPontos(heroi.pontos) }, 'desbravador') : 0);
    const tropas = tropasDaLinha(m);
    const chegada = quando + duracaoMarchaMs(aqui, centros.get(destinoNovo)!, tropas, bonus);
    if (m.ordem === 'recuar') {
      // Volta para casa: vira retorno (sai do destino antigo só para o mapa saber de onde vinha).
      await tx`
        update marchas set tipo = 'retorno', origem_id = ${m.destino_id}, destino_id = ${m.origem_id},
                           partida_x = ${aqui.x}, partida_y = ${aqui.y}, partida_em = ${new Date(quando)}, chegada_em = ${new Date(chegada)},
                           ordem = null, ordem_destino_id = null, ordem_chega_em = null
         where id = ${m.id}`;
    } else {
      await tx`
        update marchas set destino_id = ${destinoNovo}, partida_x = ${aqui.x}, partida_y = ${aqui.y},
                           partida_em = ${new Date(quando)}, chegada_em = ${new Date(chegada)},
                           ordem = null, ordem_destino_id = null, ordem_chega_em = null
         where id = ${m.id}`;
    }
    return true;
  });
}

/** A cada minuto, antes dos encontros e das chegadas: aplica as ordens que os pombos já entregaram. */
export async function aplicarOrdens(temporadaId: string, erros: string[]): Promise<void> {
  const prontas = await sql<{ id: string }[]>`
    select id from marchas
     where temporada_id = ${temporadaId} and status = 'a_caminho' and ordem_chega_em <= now()
     order by ordem_chega_em`;
  for (const { id } of prontas) {
    try {
      await aplicarOrdem(id);
    } catch (erro) {
      console.error('ordem', id, erro);
      erros.push(`ordem ${id}`);
    }
  }
}
