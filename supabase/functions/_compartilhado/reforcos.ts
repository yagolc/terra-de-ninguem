// Reforço aliado: tropas de um jogador paradas num território de quem tem acesso militar com ele. Ficam em `tropas`
// com o dono delas, lutam junto nas defesas e voltam para casa quando o acesso acaba, o território muda de dono ou o
// dono das tropas as chama de volta.
import {
  duracaoMarchaMs,
  efeitosRaca,
  exercito,
  totalUnidades,
  type Exercito,
} from '../../../packages/regras/src/index.ts';
import { avancarAteAgora, carregarCidade, grupoEm, salvarCidade, type CidadeAvancada } from './cidade.ts';
import { sql, type Transacao } from './db.ts';

/** Jogadores (fora o dono e `exceto`) com tropas paradas no território: os reforços que defendem junto. */
export async function donosDeReforcos(
  tx: Transacao,
  territorioId: string,
  donoId: string,
  exceto: string | null = null,
): Promise<string[]> {
  const linhas = await tx<{ dono_id: string }[]>`
    select distinct dono_id from tropas
     where territorio_id = ${territorioId} and dono_id is not null and dono_id <> ${donoId}
       and (${exceto}::uuid is null or dono_id <> ${exceto}::uuid)
       and lanceiro + arqueiro + cavalaria > 0`;
  return linhas.map((l) => l.dono_id);
}

/** Reforço que entrou numa batalha: de quem é e o que tinha (para o relatório e para dividir as perdas). */
export type ReforcoNaBatalha = { jogadorId: string; tropas: Exercito };

/**
 * Tira as tropas do jogador do território e manda uma marcha de volta para a cidade dele (sem batalha). Devolve
 * quantas voltam (zero: não havia nada ali).
 */
export async function recolherReforco(tx: Transacao, c: CidadeAvancada, territorioId: string, agora: number): Promise<number> {
  const grupo = grupoEm(c, territorioId);
  const tropas = grupo.tropas;
  const casa = c.carregada.territorioId;
  if (totalUnidades(tropas) === 0 || !casa || casa === territorioId) return 0;
  const pontos = await tx<{ id: string; x: number; y: number }[]>`select id, x, y from territorios where id in (${territorioId}, ${casa})`;
  const de = pontos.find((p) => p.id === territorioId)!;
  const para = pontos.find((p) => p.id === casa)!;
  const chegada = agora + duracaoMarchaMs(de, para, tropas, efeitosRaca(c.carregada.raca).velocidade);
  grupo.tropas = exercito();
  await tx`
    insert into marchas (temporada_id, jogador_id, origem_id, destino_id, tipo, lanceiro, arqueiro, cavalaria, partida_em, chegada_em)
    values (${c.carregada.temporadaId}, ${c.carregada.jogadorId}, ${territorioId}, ${casa}, 'retorno',
            ${tropas.lanceiro}, ${tropas.arqueiro}, ${tropas.cavalaria}, ${new Date(agora)}, ${new Date(chegada)})`;
  return totalUnidades(tropas);
}

/** Há acesso militar em vigor entre os dois jogadores? */
export async function acessoMilitarEntre(tx: Transacao, temporadaId: string, a: string, b: string, agora: number): Promise<boolean> {
  const [acesso] = await tx`
    select 1 from cartas
     where temporada_id = ${temporadaId} and proposta = 'acesso_militar' and pacto_ate > ${new Date(agora)}
       and ((remetente_id = ${a} and destinatario_id = ${b}) or (remetente_id = ${b} and destinatario_id = ${a}))`;
  return !!acesso;
}

/**
 * A cada minuto: reforços que perderam o motivo de estar lá (o acesso militar acabou, ou o território ficou neutro
 * ou é de outro) voltam para casa. Cada um na sua transação, com a cidade do dono travada.
 */
export async function devolverReforcosSemAcesso(temporadaId: string, erros: string[]): Promise<void> {
  const fora = await sql<{ dono_id: string; territorio_id: string }[]>`
    select tr.dono_id, tr.territorio_id from tropas tr join territorios te on te.id = tr.territorio_id
     where tr.temporada_id = ${temporadaId} and tr.dono_id is not null and te.dono_id is distinct from tr.dono_id
       and tr.lanceiro + tr.arqueiro + tr.cavalaria > 0`;
  for (const r of fora) {
    try {
      await sql.begin(async (tx) => {
        const agora = Date.now();
        const c = avancarAteAgora(await carregarCidade(tx, temporadaId, r.dono_id), agora);
        const [t] = await tx<{ dono_id: string | null }[]>`select dono_id from territorios where id = ${r.territorio_id}`;
        if (t?.dono_id === r.dono_id) return;
        if (t?.dono_id && (await acessoMilitarEntre(tx, temporadaId, r.dono_id, t.dono_id, agora))) return;
        if ((await recolherReforco(tx, c, r.territorio_id, agora)) > 0) await salvarCidade(tx, c);
      });
    } catch (erro) {
      console.error('reforço', r, erro);
      erros.push(`reforco ${r.territorio_id}`);
    }
  }
}
