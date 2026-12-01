import { BALANCEAMENTO } from './balanceamento.ts';
import { habitantesLivres } from './producao.ts';
import { qualidadeDaUnidade, type EstadoCidade, type LoteTreino, type Recursos, type TipoUnidade, type Verificacao } from './tipos.ts';
import { mapearRecursos, temRecursos } from './util.ts';

export function custoTreino(tipo: TipoUnidade, quantidade: number): Recursos {
  const { custo } = BALANCEAMENTO.unidades[tipo];
  return mapearRecursos((r) => custo[r] * quantidade);
}

/** Tempo para treinar o lote inteiro, em ms. Quartéis de nível mais alto treinam mais rápido. */
export function tempoTreinoMs(tipo: TipoUnidade, quantidade: number, nivelQuartel: number): number {
  const { reducaoPorNivelQuartel, reducaoMaxima } = BALANCEAMENTO.treino;
  const reducao = Math.min(reducaoMaxima, reducaoPorNivelQuartel * Math.max(0, nivelQuartel - 1));
  const segundos = BALANCEAMENTO.unidades[tipo].tempoTreinoSeg * quantidade * (1 - reducao);
  return Math.round(segundos) * 1000;
}

/** Soldados para a conta da população: tropas do jogador mais as que estão na fila de treino. */
export function soldadosNaConta(tropas: number, fila: readonly LoteTreino[]): number {
  return tropas + fila.reduce((soma, lote) => soma + lote.quantidade, 0);
}

/** Vagas de soldado do Quartel: o tamanho máximo do exército (sem Quartel, nenhuma). */
export function vagasDoQuartel(nivelQuartel: number): number {
  if (nivelQuartel < 1) return 0;
  return BALANCEAMENTO.treino.vagasBase + BALANCEAMENTO.treino.vagasPorNivel * nivelQuartel;
}

export type MotivoRecusaTreino =
  | 'sem_acampamento'
  | 'quantidade_invalida'
  | 'fila_cheia'
  | 'sem_quartel'
  | 'recursos_insuficientes'
  | 'populacao_insuficiente'
  | 'quartel_cheio'
  | 'quartel_baixo';

/**
 * Confere se a cidade pode treinar o lote: precisa de quartel, vaga na fila, recursos, vaga no Quartel e habitantes
 * livres. O lote começa quando o último da fila terminar.
 */
export function verificarTreino(entrada: {
  cidade: EstadoCidade;
  tipo: TipoUnidade;
  quantidade: number;
  /** Soldados do jogador, incluindo os que já estão em treino (`soldadosNaConta`). */
  soldados: number;
  /** Tropas paradas, em marcha e em treino, sem o herói: o que ocupa vaga do Quartel. Sem ele, vale `soldados`. */
  exercito?: number;
  fila: readonly LoteTreino[];
  agora: number;
  /** Lote para ficar pronto num acampamento militar: se ele está pronto e é do jogador (`estruturaAtiva`). */
  noAcampamento?: { pronto: boolean };
}): Verificacao<{ custo: Recursos; tempoMs: number; prontoEm: number }, MotivoRecusaTreino> {
  const { cidade, tipo, quantidade, soldados, fila, agora } = entrada;

  if (entrada.noAcampamento && !entrada.noAcampamento.pronto) return { ok: false, motivo: 'sem_acampamento' };
  if (!Number.isInteger(quantidade) || quantidade < 1) return { ok: false, motivo: 'quantidade_invalida' };
  if (cidade.predios.quartel < 1) return { ok: false, motivo: 'sem_quartel' };
  // Elite pede um Quartel mais alto (a qualidade da tropa, desde a temporada 6).
  if (cidade.predios.quartel < BALANCEAMENTO.qualidades[qualidadeDaUnidade(tipo)].quartelMinimo) return { ok: false, motivo: 'quartel_baixo' };
  if (fila.length >= BALANCEAMENTO.treino.maxLotesNaFila) return { ok: false, motivo: 'fila_cheia' };

  const custo = custoTreino(tipo, quantidade);
  if (!temRecursos(cidade.recursos, custo)) return { ok: false, motivo: 'recursos_insuficientes' };
  if ((entrada.exercito ?? soldados) + quantidade > vagasDoQuartel(cidade.predios.quartel)) return { ok: false, motivo: 'quartel_cheio' };
  if (habitantesLivres(cidade, soldados) < quantidade) return { ok: false, motivo: 'populacao_insuficiente' };

  const tempoMs = tempoTreinoMs(tipo, quantidade, cidade.predios.quartel);
  const inicio = Math.max(agora, ...fila.map((lote) => lote.prontoEm));
  return { ok: true, custo, tempoMs, prontoEm: inicio + tempoMs };
}
