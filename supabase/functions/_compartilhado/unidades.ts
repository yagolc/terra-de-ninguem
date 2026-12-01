// Colunas de tropas no banco: uma por tipo de tropa (as três classes nas três qualidades, desde a temporada 6). Os
// nomes vêm de TIPOS_UNIDADE (fixos no código), então dá para montar o SQL com eles sem risco.
import { TIPOS_UNIDADE, exercito, type Exercito, type TipoUnidade } from '../../../packages/regras/src/index.ts';

/** "lanceiro, arqueiro, cavalaria, lanceiro_recruta, ...", para listas de colunas. */
export const COLUNAS_TROPAS = TIPOS_UNIDADE.join(', ');

/** Soma de todas as colunas de tropa de uma linha ("lanceiro + arqueiro + ..."). */
export function somaTropas(prefixo = ''): string {
  return TIPOS_UNIDADE.map((t) => `${prefixo}${t}`).join(' + ');
}

/** Soma de cada coluna num agregado ("coalesce(sum(lanceiro), 0)::int as lanceiro, ..."). */
export const SOMAS_POR_TIPO = TIPOS_UNIDADE.map((t) => `coalesce(sum(${t}), 0)::int as ${t}`).join(', ');

/** Linha do banco com as colunas de tropa. */
export type LinhaTropas = Record<TipoUnidade, number>;

/** O exército de uma linha (colunas que faltarem contam zero). */
export function tropasDaLinha(linha: object): Exercito {
  const l = linha as Record<string, unknown>;
  return exercito(Object.fromEntries(TIPOS_UNIDADE.map((t) => [t, Number(l[t] ?? 0)])));
}

/** As colunas de tropa para gravar (insert ou update com `tx(objeto)`). */
export function colunasDe(e: Exercito): LinhaTropas {
  return Object.fromEntries(TIPOS_UNIDADE.map((t) => [t, e[t]])) as LinhaTropas;
}
