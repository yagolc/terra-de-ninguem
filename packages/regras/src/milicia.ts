// Milícia local e as outras tropas que defendem um território sem sair da população.
import { BALANCEAMENTO } from './balanceamento.ts';
import { exercito, distribuirPerdas } from './util.ts';

/** Milícia local de um território: quantos lanceiros havia em `desde` (ms). Sem `desde`, não há milícia. */
export type MiliciaLocal = { base: number; desde: number | null };

const HORA_MS = 3_600_000;

/** Lanceiros da milícia local agora: a base mais 1 a cada `horasPorLanceiro` desde `desde`, até o máximo. */
export function miliciaLocalAgora(m: MiliciaLocal, agora: number): number {
  if (m.desde === null) return 0;
  const { maximo, horasPorLanceiro } = BALANCEAMENTO.miliciaLocal;
  const ganhos = Math.floor(Math.max(0, agora - m.desde) / (horasPorLanceiro * HORA_MS));
  return Math.max(0, Math.min(maximo, m.base + ganhos));
}

/** Milícia de quem acabou de conquistar um território (a do dono antigo se dispersa). */
export function miliciaLocalNova(agora: number): MiliciaLocal {
  return { base: BALANCEAMENTO.miliciaLocal.inicial, desde: agora };
}

/** Quando ganha o próximo lanceiro (null: já está no máximo ou não há milícia). */
export function proximoLanceiroDaMilicia(m: MiliciaLocal, agora: number): number | null {
  if (m.desde === null || miliciaLocalAgora(m, agora) >= BALANCEAMENTO.miliciaLocal.maximo) return null;
  const passo = BALANCEAMENTO.miliciaLocal.horasPorLanceiro * HORA_MS;
  return m.desde + (Math.floor(Math.max(0, agora - m.desde) / passo) + 1) * passo;
}

/**
 * Lanceiros que defendem fora da população, por origem: a milícia da cidade livre, a Guarda Real do herdeiro (só na
 * cidade principal) e a milícia local.
 */
export type Milicias = { povoado: number; guarda: number; local: number };

export function totalDasMilicias(m: Milicias): number {
  return m.povoado + m.guarda + m.local;
}

/** Quantos sobram de cada milícia depois de perder `perdidos` lanceiros, divididos na proporção de cada uma. */
export function miliciasDepoisDasPerdas(m: Milicias, perdidos: number): Milicias {
  const [povoado, guarda, local] = distribuirPerdas(
    [exercito({ lanceiro: m.povoado }), exercito({ lanceiro: m.guarda }), exercito({ lanceiro: m.local })],
    exercito({ lanceiro: perdidos }),
  );
  return {
    povoado: m.povoado - povoado!.lanceiro,
    guarda: m.guarda - guarda!.lanceiro,
    local: m.local - local!.lanceiro,
  };
}
