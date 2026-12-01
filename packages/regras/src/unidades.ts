import { BALANCEAMENTO } from './balanceamento.ts';
import { classeDaUnidade, type ClasseUnidade, type TipoUnidade } from './tipos.ts';

// Triângulo de vantagens do GDD: cada classe vence exatamente uma outra (qualquer qualidade).
export const VENCE: Record<ClasseUnidade, ClasseUnidade> = {
  lanceiro: 'cavalaria',
  cavalaria: 'arqueiro',
  arqueiro: 'lanceiro',
};

/** Multiplicador de dano do atacante contra o defensor: 2 contra o tipo que vence, 1 nos demais casos. */
export function multiplicadorVantagem(atacante: TipoUnidade, defensor: TipoUnidade): number {
  return VENCE[classeDaUnidade(atacante)] === classeDaUnidade(defensor) ? BALANCEAMENTO.batalha.multiplicadorVantagem : 1;
}
