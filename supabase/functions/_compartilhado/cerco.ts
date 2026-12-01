// Cerco: quem é atacado por vários jogadores em pouco tempo fica sitiado, com defesa a mais (tabela `cercos`).
import { completaCerco, fimDoCerco, inicioDaJanelaDoCerco } from '../../../packages/regras/src/index.ts';
import type { Transacao } from './db.ts';

/** A temporada usa o cerco? É uma regra opcional da sala, fixada quando a temporada começa. */
async function cercoLigado(tx: Transacao, temporadaId: string): Promise<boolean> {
  const [t] = await tx<{ cerco: boolean }[]>`select cerco from temporadas where id = ${temporadaId}`;
  return t?.cerco ?? true;
}

/** Até quando o jogador está sitiado (null: não está, já acabou ou a temporada não usa cerco). */
export async function sitiadoAte(tx: Transacao, temporadaId: string, jogadorId: string, agora: number): Promise<number | null> {
  if (!(await cercoLigado(tx, temporadaId))) return null;
  const [c] = await tx<{ ate: Date }[]>`select ate from cercos where temporada_id = ${temporadaId} and jogador_id = ${jogadorId}`;
  return c && c.ate.getTime() > agora ? c.ate.getTime() : null;
}

/**
 * Ataque de um jogador chegando: se ele completa um cerco (outro jogador atacou o mesmo defensor na janela), o
 * defensor fica sitiado a partir de agora, e essa batalha já conta. Devolve até quando ele está sitiado (null: não
 * está). Quem segura o objetivo cumprido não entra em cerco.
 */
export async function cercoNaChegada(
  tx: Transacao,
  temporadaId: string,
  defensorId: string,
  atacanteId: string,
  agora: number,
): Promise<number | null> {
  if (!(await cercoLigado(tx, temporadaId))) return null;
  const [segurando] = await tx`
    select 1 from placar where temporada_id = ${temporadaId} and jogador_id = ${defensorId} and objetivo_desde is not null`;
  if (segurando) return null;
  const recentes = await tx<{ atacante_id: string }[]>`
    select distinct atacante_id from relatorios
     where temporada_id = ${temporadaId} and defensor_id = ${defensorId} and tipo in ('saque', 'conquista')
       and criado_em > ${new Date(inicioDaJanelaDoCerco(agora))}`;
  if (completaCerco(recentes.map((r) => r.atacante_id), atacanteId)) {
    const [c] = await tx<{ ate: Date }[]>`
      insert into cercos (temporada_id, jogador_id, ate)
      values (${temporadaId}, ${defensorId}, ${new Date(fimDoCerco(agora))})
      on conflict (temporada_id, jogador_id) do update set ate = greatest(cercos.ate, excluded.ate)
      returning ate`;
    return c!.ate.getTime();
  }
  return await sitiadoAte(tx, temporadaId, defensorId, agora);
}
