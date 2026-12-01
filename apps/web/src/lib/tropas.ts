// Colunas de tropas no banco: uma por tipo (as três classes nas três qualidades, desde a temporada 6).
import { TIPOS_UNIDADE } from '@terra/regras';

/** "lanceiro, arqueiro, cavalaria, lanceiro_recruta, ...", para os `select` do PostgREST. */
export const COLUNAS_TROPAS = TIPOS_UNIDADE.join(', ');
