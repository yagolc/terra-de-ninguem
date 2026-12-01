// Cerco (temporada 6): atacado por vários jogadores ao mesmo tempo, o defensor ganha defesa a mais por um tempo.
import { BALANCEAMENTO } from './balanceamento.ts';
import { HORA_MS } from './util.ts';

/** Início da janela em que os ataques contam para o cerco. */
export function inicioDaJanelaDoCerco(agora: number): number {
  return agora - BALANCEAMENTO.cerco.janelaHoras * HORA_MS;
}

/**
 * O ataque que chega agora completa um cerco? `atacantesRecentes`: quem atacou o defensor dentro da janela (pode
 * repetir). Bárbaros e hordas não contam.
 */
export function completaCerco(atacantesRecentes: readonly string[], atacante: string): boolean {
  return new Set([...atacantesRecentes, atacante]).size >= BALANCEAMENTO.cerco.atacantesMinimos;
}

/** Até quando fica sitiado quem entra em cerco agora. */
export function fimDoCerco(agora: number): number {
  return agora + BALANCEAMENTO.cerco.duracaoHoras * HORA_MS;
}

/** Bônus de defesa do cerco: o de `BALANCEAMENTO.cerco` enquanto durar, senão zero. */
export function bonusDoCerco(sitiadoAte: number | null, agora: number): number {
  return sitiadoAte !== null && sitiadoAte > agora ? BALANCEAMENTO.cerco.bonusDefesa : 0;
}
