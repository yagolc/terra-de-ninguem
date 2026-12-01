// Reconhecimento: um batedor vai até um território vizinho, observa a defesa e volta com as informações.
import { BALANCEAMENTO } from './balanceamento.ts';
import { forcaAtaque, forcaDefesa } from './batalha.ts';
import { distancia } from './marcha.ts';
import { CLASSES_UNIDADE, TIPOS_UNIDADE, type Exercito, type Ponto, type Terreno, type TipoUnidade, type Verificacao } from './tipos.ts';
import { multiplicadorVantagem } from './unidades.ts';
import { HORA_MS, MINUTO_MS, exercito, totalUnidades } from './util.ts';

export type MotivoRecusaReconhecimento = 'origem_invalida' | 'nao_vizinho' | 'alvo_proprio' | 'ouro_insuficiente';

/** Confere o envio de um batedor: sai de um território próprio para um vizinho que não é do jogador. */
export function verificarReconhecimento(entrada: {
  origemDoJogador: boolean;
  vizinhos: boolean;
  alvoProprio: boolean;
  ouro: number;
}): Verificacao<{ custoOuro: number }, MotivoRecusaReconhecimento> {
  if (!entrada.origemDoJogador) return { ok: false, motivo: 'origem_invalida' };
  if (!entrada.vizinhos) return { ok: false, motivo: 'nao_vizinho' };
  if (entrada.alvoProprio) return { ok: false, motivo: 'alvo_proprio' };
  const { custoOuro } = BALANCEAMENTO.reconhecimento;
  if (entrada.ouro < custoOuro) return { ok: false, motivo: 'ouro_insuficiente' };
  return { ok: true, custoOuro };
}

/** Tempo de ida (ou de volta) do batedor, em ms, arredondado ao segundo. */
export function duracaoReconhecimentoMs(origem: Ponto, destino: Ponto): number {
  const { velocidade, duracaoMinimaMin } = BALANCEAMENTO.reconhecimento;
  const ms = Math.max((distancia(origem, destino) / velocidade) * HORA_MS, duracaoMinimaMin * MINUTO_MS);
  return Math.round(ms / 1000) * 1000;
}

export type AnaliseDefesa = {
  /** Para cada tipo: quantas unidades só desse tipo vencem com a folga de conquista, mesmo com o azar máximo. */
  necessariosParaConquistar: Record<TipoUnidade, number>;
  /** Para cada tipo: quantas unidades só desse tipo vencem (e saqueiam) mesmo com o azar máximo, sem a folga de conquista. */
  necessariosParaVencer: Record<TipoUnidade, number>;
  /** Tipo que precisa de menos unidades (o melhor contra essa defesa). */
  melhorTipo: TipoUnidade | null;
};

/**
 * Estima o ataque necessário contra uma defesa observada, com as mesmas regras da batalha:
 * triângulo de vantagens, terreno, muralha, paliçada, margem de conquista e a sorte no pior caso (−10%).
 */
export function analisarDefesa(entrada: {
  defensor: Exercito;
  terreno: Terreno;
  nivelMuralha: number;
  palicada?: boolean;
  cidadeLivre?: boolean;
  /** Herói castelão visto no território (0,2 = +20% de defesa). */
  bonusDefesa?: number;
}): AnaliseDefesa {
  const { defensor, terreno, nivelMuralha, palicada, cidadeLivre, bonusDefesa = 0 } = entrada;
  const { margemConquista, sorteMaxima } = BALANCEAMENTO.batalha;
  const necessarios = exercito();
  const paraVencer = exercito();
  if (totalUnidades(defensor) === 0) {
    for (const tipo of TIPOS_UNIDADE) {
      necessarios[tipo] = 1;
      paraVencer[tipo] = 1;
    }
    return { necessariosParaConquistar: necessarios, necessariosParaVencer: paraVencer, melhorTipo: null };
  }
  const total = totalUnidades(defensor);
  for (const tipo of TIPOS_UNIDADE) {
    // Defesa contra um exército só desse tipo (a proporção importa, não o tamanho).
    const defesa = forcaDefesa(defensor, exercito({ [tipo]: 1 }), terreno, nivelMuralha, palicada, cidadeLivre) * (1 + bonusDefesa);
    const vantagem = TIPOS_UNIDADE.reduce((soma, alvo) => soma + (defensor[alvo] / total) * multiplicadorVantagem(tipo, alvo), 0);
    const ataquePorUnidade = BALANCEAMENTO.unidades[tipo].ataque * vantagem * (1 - sorteMaxima);
    necessarios[tipo] = Math.max(1, Math.ceil((defesa * margemConquista) / ataquePorUnidade));
    // Vencer exige ataque maior que a defesa (no empate, vence o defensor).
    // A conta pode errar por arredondamento quando dá quase exata: confere com a própria força de ataque e ajusta.
    const vence = (n: number) => forcaAtaque(exercito({ [tipo]: n }), defensor) * (1 - sorteMaxima) > defesa;
    let n = Math.max(1, Math.floor(defesa / ataquePorUnidade) + 1);
    while (!vence(n)) n += 1;
    while (n > 1 && vence(n - 1)) n -= 1;
    paraVencer[tipo] = n;
  }
  // A melhor classe entre os soldados (a qualidade só muda a quantidade, não o triângulo).
  const melhorTipo = [...CLASSES_UNIDADE].sort((a, b) => necessarios[a] - necessarios[b])[0]!;
  return { necessariosParaConquistar: necessarios, necessariosParaVencer: paraVencer, melhorTipo };
}
