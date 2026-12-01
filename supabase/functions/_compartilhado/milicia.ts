// Milícias que defendem sem sair da população: a da cidade livre (povoados.milicia), a Guarda Real do herdeiro
// (cidades.guarda_real) e a milícia local de cada território de jogador (territorios.milicia_local).
import { miliciaLocalAgora, miliciaLocalNova, type Milicias } from '../../../packages/regras/src/index.ts';
import type { Transacao } from './db.ts';

/** Colunas da milícia local de um território, como vêm do banco. */
export type ColunasMiliciaLocal = { cidade_principal: boolean; milicia_local: number; milicia_local_desde: Date | null };

/** Lanceiros da milícia local agora (zero na cidade principal e em território neutro). */
export function miliciaLocalDoTerritorio(t: ColunasMiliciaLocal & { dono_id: string | null }, agora: number): number {
  if (!t.dono_id || t.cidade_principal) return 0;
  return miliciaLocalAgora({ base: t.milicia_local, desde: t.milicia_local_desde?.getTime() ?? null }, agora);
}

/**
 * Território mudou de dono: a milícia do antigo se dispersa. Um jogador que conquista começa com a milícia inicial;
 * neutro (horda, rebelião) fica sem.
 */
export async function trocarMiliciaLocal(tx: Transacao, territorioId: string, novoDonoJogador: boolean, agora: number) {
  const m = novoDonoJogador ? miliciaLocalNova(agora) : { base: 0, desde: null };
  await tx`
    update territorios set milicia_local = ${m.base}, milicia_local_desde = ${m.desde === null ? null : new Date(m.desde)}
     where id = ${territorioId}`;
}

/** Grava o que sobrou de cada milícia depois de uma batalha em que o território não mudou de dono. */
export async function gravarMilicias(
  tx: Transacao,
  onde: { territorioId: string; povoadoId: string | null; cidadeId: string | null },
  antes: Milicias,
  depois: Milicias,
  agora: number,
) {
  if (onde.povoadoId && depois.povoado !== antes.povoado) {
    await tx`update povoados set milicia = ${depois.povoado} where id = ${onde.povoadoId}`;
  }
  if (onde.cidadeId && depois.guarda !== antes.guarda) {
    await tx`update cidades set guarda_real = ${depois.guarda} where id = ${onde.cidadeId}`;
  }
  // A milícia local perdeu gente: o número cai e o relógio do próximo lanceiro recomeça agora.
  if (depois.local !== antes.local) {
    await tx`
      update territorios set milicia_local = ${depois.local}, milicia_local_desde = ${new Date(agora)}
       where id = ${onde.territorioId}`;
  }
}
