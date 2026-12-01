// Caravanas: recursos de um jogador para outro, andando de cidade a cidade (regras em caravanas.ts).
import {
  MENSAGENS_CARAVANA,
  duracaoCaravanaMs,
  entregaDaCaravana,
  receberSaque,
  recursos,
  subtrairRecursos,
  verificarCaravana,
  type Recursos,
} from '../../../packages/regras/src/index.ts';
import { avancarAteAgora, carregarCidade, salvarCidade, type CidadeAvancada, type Temporada } from './cidade.ts';
import type { Transacao } from './db.ts';
import { ErroDoJogo } from './http.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function lerCarga(valor: unknown): Recursos {
  const v = (valor && typeof valor === 'object' ? valor : {}) as Record<string, unknown>;
  return recursos({ comida: Number(v.comida ?? 0), madeira: Number(v.madeira ?? 0), ouro: Number(v.ouro ?? 0) });
}

/** Manda uma caravana da cidade do jogador à de outro. Devolve quando chega. */
export async function enviarCaravana(
  tx: Transacao,
  temporada: Temporada,
  c: CidadeAvancada,
  corpo: Record<string, unknown>,
  agora: number,
): Promise<number> {
  const jogadorId = c.carregada.jogadorId;
  const destinatarioId = String(corpo.destinatario_id ?? '');
  const enviar = lerCarga(corpo.recursos);
  const cidades = UUID.test(destinatarioId)
    ? await tx<{ jogador_id: string; territorio_id: string; x: number; y: number }[]>`
        select c.jogador_id, c.territorio_id, t.x, t.y from cidades c join territorios t on t.id = c.territorio_id
         where c.temporada_id = ${temporada.id} and c.jogador_id in (${jogadorId}, ${destinatarioId})`
    : [];
  const origem = cidades.find((l) => l.jogador_id === jogadorId);
  const destino = cidades.find((l) => l.jogador_id === destinatarioId);
  const [{ n } = { n: 0 }] = await tx<{ n: number }[]>`
    select count(*)::int as n from marchas where jogador_id = ${jogadorId} and tipo = 'caravana' and status = 'a_caminho'`;
  const v = verificarCaravana({
    nivelMercado: c.estado.predios.mercado,
    destinatarioValido: !!origem && !!destino && destinatarioId !== jogadorId,
    estoque: c.estado.recursos,
    enviar,
    emCaminho: n,
  });
  if (!v.ok) throw new ErroDoJogo(MENSAGENS_CARAVANA[v.motivo]);
  c.estado = { ...c.estado, recursos: subtrairRecursos(c.estado.recursos, enviar) };
  const chegada = agora + duracaoCaravanaMs(origem!, destino!);
  await tx`
    insert into marchas (temporada_id, jogador_id, origem_id, destino_id, tipo, saque_comida, saque_madeira, saque_ouro,
                         partida_em, chegada_em, caravana_para)
    values (${temporada.id}, ${jogadorId}, ${origem!.territorio_id}, ${destino!.territorio_id}, 'caravana',
            ${enviar.comida}, ${enviar.madeira}, ${enviar.ouro}, ${new Date(agora)}, ${new Date(chegada)}, ${destinatarioId})`;
  return chegada;
}

/**
 * Caravana chega: quem recebe ganha a carga menos a taxa (até o armazém dele) e uma carta de quem mandou avisando.
 * Sem cidade de destino (não deveria acontecer), a carga volta para quem mandou.
 */
export async function resolverCaravana(
  tx: Transacao,
  m: { id: string; temporada_id: string; jogador_id: string; caravana_para: string | null; saque_comida: number; saque_madeira: number; saque_ouro: number },
  agora: number,
): Promise<void> {
  const carga = recursos({ comida: m.saque_comida, madeira: m.saque_madeira, ouro: m.saque_ouro });
  const [cidade] = m.caravana_para
    ? await tx<{ id: string }[]>`select id from cidades where temporada_id = ${m.temporada_id} and jogador_id = ${m.caravana_para}`
    : [];
  const para = cidade ? m.caravana_para! : m.jogador_id;
  const c: CidadeAvancada = avancarAteAgora(await carregarCidade(tx, m.temporada_id, para), agora);
  const entrega = cidade ? entregaDaCaravana(carga) : carga;
  c.estado = { ...c.estado, recursos: receberSaque(c.estado.recursos, entrega, c.estado.predios.armazem) };
  await salvarCidade(tx, c);
  await tx`update marchas set status = 'concluida' where id = ${m.id}`;
  if (cidade) {
    const partes = [
      entrega.comida > 0 ? `${entrega.comida} de comida` : '',
      entrega.madeira > 0 ? `${entrega.madeira} de madeira` : '',
      entrega.ouro > 0 ? `${entrega.ouro} de ouro` : '',
    ].filter(Boolean);
    await tx`
      insert into cartas (temporada_id, remetente_id, destinatario_id, texto, enviada_em, chega_em)
      values (${m.temporada_id}, ${m.jogador_id}, ${m.caravana_para}, ${`📦 Caravana entregue: ${partes.join(', ')} (já sem a taxa da viagem).`},
              ${new Date(agora)}, ${new Date(agora)})`;
  }
}
