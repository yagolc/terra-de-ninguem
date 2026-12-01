// Ordens por pombo (temporada 6): mudar a marcha no caminho. O pombo sai da cidade, alcança o exército e ele recua
// ou desvia, partindo do ponto em que estava.
import { BALANCEAMENTO } from './balanceamento.ts';
import { distancia, fracaoDoCaminho, type Trajeto } from './marcha.ts';
import { pombosDoPombal, velocidadePombo } from './pombos.ts';
import type { Ponto } from './tipos.ts';
import { HORA_MS } from './util.ts';

export const TIPOS_ORDEM = ['recuar', 'desviar'] as const;
export type TipoOrdem = (typeof TIPOS_ORDEM)[number];

/** Onde a marcha está no instante `t` (linha reta entre a saída e o destino). */
export function posicaoDaMarcha(saida: Ponto, destino: Ponto, trajeto: Trajeto, t: number): Ponto {
  const f = fracaoDoCaminho(trajeto, t);
  return { x: saida.x + (destino.x - saida.x) * f, y: saida.y + (destino.y - saida.y) * f };
}

/**
 * Quando o pombo que sai da `cidade` em `envio` alcança o exército (ms), ou null se ele chega ao destino antes. O pombo é
 * mais rápido que qualquer tropa, então a distância que falta só diminui: basta procurar o instante por bisseção.
 */
export function encontroDoPombo(entrada: {
  cidade: Ponto;
  envio: number;
  nivelPombal: number;
  saida: Ponto;
  destino: Ponto;
  trajeto: Trajeto;
}): number | null {
  const { cidade, envio, saida, destino, trajeto } = entrada;
  const velocidade = velocidadePombo(entrada.nivelPombal) / HORA_MS; // léguas por ms
  const falta = (t: number) => distancia(cidade, posicaoDaMarcha(saida, destino, trajeto, t)) - velocidade * (t - envio);
  if (falta(envio) <= 0) return envio;
  if (trajeto.chegada <= envio || falta(trajeto.chegada) > 0) return null;
  let antes = envio;
  let depois = trajeto.chegada;
  for (let i = 0; i < 60; i++) {
    const meio = (antes + depois) / 2;
    if (falta(meio) > 0) antes = meio;
    else depois = meio;
  }
  return Math.ceil(depois);
}

export type MotivoRecusaOrdem = 'ordem_invalida' | 'sem_pombal' | 'pombal_baixo' | 'sem_pombos' | 'marcha_invalida' | 'ja_tem_ordem' | 'pombo_tarde';

/** Confere uma ordem antes de o pombo sair (o destino novo do desvio é conferido à parte, como um ataque). */
export function verificarOrdem(entrada: {
  ordem: unknown;
  nivelPombal: number;
  /** Cartas e ordens do jogador ainda voando. */
  emVoo: number;
  /** A marcha é do jogador, está a caminho e leva tropas para a frente (desviar: só ataques). */
  marchaValida: boolean;
  jaTemOrdem: boolean;
  /** `encontroDoPombo`: null se o pombo não alcança antes da chegada. */
  alcancaEm: number | null;
}): { ok: true; ordem: TipoOrdem; alcancaEm: number } | { ok: false; motivo: MotivoRecusaOrdem } {
  const ordem = TIPOS_ORDEM.find((t) => t === entrada.ordem);
  if (!ordem) return { ok: false, motivo: 'ordem_invalida' };
  const O = BALANCEAMENTO.pombos.ordens;
  if (entrada.nivelPombal < 1) return { ok: false, motivo: 'sem_pombal' };
  if (entrada.nivelPombal < (ordem === 'recuar' ? O.recuarDesdeNivel : O.desviarDesdeNivel)) return { ok: false, motivo: 'pombal_baixo' };
  if (!entrada.marchaValida) return { ok: false, motivo: 'marcha_invalida' };
  if (entrada.jaTemOrdem) return { ok: false, motivo: 'ja_tem_ordem' };
  if (entrada.emVoo >= pombosDoPombal(entrada.nivelPombal)) return { ok: false, motivo: 'sem_pombos' };
  if (entrada.alcancaEm === null) return { ok: false, motivo: 'pombo_tarde' };
  return { ok: true, ordem, alcancaEm: entrada.alcancaEm };
}
