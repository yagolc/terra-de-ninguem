import { BALANCEAMENTO } from './balanceamento.ts';
import { TIPOS_UNIDADE, type Exercito, type Ponto } from './tipos.ts';
import { HORA_MS, MINUTO_MS } from './util.ts';

/** Distância em léguas entre dois pontos do mapa. */
export function distancia(a: Ponto, b: Ponto): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** O exército anda no passo da unidade mais lenta. `null` se não há tropas. */
export function velocidadeExercito(tropas: Exercito): number | null {
  const velocidades = TIPOS_UNIDADE.filter((tipo) => tropas[tipo] > 0).map((tipo) => BALANCEAMENTO.unidades[tipo].velocidade);
  return velocidades.length > 0 ? Math.min(...velocidades) : null;
}

/**
 * Duração da marcha em ms (arredondada ao segundo), com um mínimo para todo ataque dar tempo de reação.
 * @param bonusVelocidade herói desbravador e raça (0,2 = 20% mais rápida).
 * @param multiplicadorVelocidade estrada nas duas pontas de um movimento (2 = o dobro da velocidade).
 */
export function duracaoMarchaMs(origem: Ponto, destino: Ponto, tropas: Exercito, bonusVelocidade = 0, multiplicadorVelocidade = 1): number {
  const velocidade = velocidadeExercito(tropas);
  if (velocidade === null) throw new RangeError('Uma marcha precisa de pelo menos uma unidade.');

  const ms = Math.max(
    (distancia(origem, destino) / (velocidade * (1 + bonusVelocidade) * multiplicadorVelocidade)) * HORA_MS,
    BALANCEAMENTO.marcha.duracaoMinimaMin * MINUTO_MS,
  );
  return Math.round(ms / 1000) * 1000;
}

/** Uma marcha no tempo: quando saiu e quando chega (ms). */
export type Trajeto = { partida: number; chegada: number };

/** Quanto do caminho a marcha já andou no instante `t` (0 na saída, 1 na chegada). */
export function fracaoDoCaminho(m: Trajeto, t: number): number {
  if (m.chegada <= m.partida) return 1;
  return Math.min(1, Math.max(0, (t - m.partida) / (m.chegada - m.partida)));
}

/**
 * Encontro na estrada: duas marchas no mesmo caminho em sentidos opostos (A sai de X para Y, B de Y para X, em linha
 * reta entre os centros) se cruzam quando as posições coincidem, com as duas na estrada. Devolve o instante (ms) ou
 * null se não se cruzam (uma chegou antes de a outra sair).
 */
export function encontroNaEstrada(a: Trajeto, b: Trajeto): number | null {
  const da = a.chegada - a.partida;
  const db = b.chegada - b.partida;
  if (da <= 0 || db <= 0) return null;
  // A em t: (t - pa) / da; B, medido de X: 1 - (t - pb) / db. Iguais quando:
  const t = (1 + a.partida / da + b.partida / db) / (1 / da + 1 / db);
  if (t < Math.max(a.partida, b.partida) || t > Math.min(a.chegada, b.chegada)) return null;
  return t;
}
