// Acordo comercial (temporada 6): ouro a mais para os dois parceiros enquanto houver rota entre as cidades.
import { BALANCEAMENTO } from './balanceamento.ts';
import { distancia } from './marcha.ts';
import type { Ponto } from './tipos.ts';

/** Ouro por hora que cada parceiro ganha: cresce com a distância entre as cidades, até o máximo. */
export function rendaComercialHora(cidadeA: Ponto, cidadeB: Ponto): number {
  const { rendaBase, rendaPorLegua, rendaMaxima } = BALANCEAMENTO.comercio;
  return Math.round(Math.min(rendaMaxima, rendaBase + rendaPorLegua * distancia(cidadeA, cidadeB)) * 10) / 10;
}

export type MotivoRecusaAcordo = 'acordos_demais' | 'sem_rota';

/**
 * Confere um acordo comercial (na proposta e no aceite): cada um dos dois tem vaga para mais um acordo e há rota de
 * uma cidade à outra só por terras dos dois (`rotaComercial`).
 */
export function verificarAcordoComercial(entrada: {
  acordosA: number;
  acordosB: number;
  rota: boolean;
}): { ok: true } | { ok: false; motivo: MotivoRecusaAcordo } {
  const maximo = BALANCEAMENTO.comercio.acordosMaximos;
  if (entrada.acordosA >= maximo || entrada.acordosB >= maximo) return { ok: false, motivo: 'acordos_demais' };
  if (!entrada.rota) return { ok: false, motivo: 'sem_rota' };
  return { ok: true };
}
