// Câmbio no Mercado (temporada 6): troca um recurso por outro, com perda que diminui com o nível do Mercado.
import { BALANCEAMENTO } from './balanceamento.ts';
import { capacidadeArmazem } from './predios.ts';
import { RECURSOS, type EstadoCidade, type Recurso, type Recursos, type Verificacao } from './tipos.ts';
import { recursos } from './util.ts';

/** Quanto se dá de um recurso para receber 1 de outro, no nível do Mercado (3 no nível 1 até 2 no 10). */
export function taxaDoCambio(nivelMercado: number): number {
  const { taxaNivel1, taxaNivel10 } = BALANCEAMENTO.cambio;
  const nivel = Math.min(10, Math.max(1, nivelMercado));
  return taxaNivel1 - ((taxaNivel1 - taxaNivel10) * (nivel - 1)) / 9;
}

/** Quanto se recebe dando `quantidade` (arredondado para baixo). */
export function recebidoNoCambio(quantidade: number, nivelMercado: number): number {
  return Math.floor(quantidade / taxaDoCambio(nivelMercado));
}

export type MotivoRecusaCambio =
  | 'sem_mercado'
  | 'recurso_invalido'
  | 'mesmo_recurso'
  | 'quantidade_invalida'
  | 'recursos_insuficientes'
  | 'armazem_cheio';

/** Confere uma troca no Mercado e diz o que sai e o que entra. Não passa do armazém do recurso recebido. */
export function verificarCambio(entrada: {
  cidade: EstadoCidade;
  de: string;
  para: string;
  quantidade: number;
}): Verificacao<{ gasta: Recursos; recebe: Recursos }, MotivoRecusaCambio> {
  const { cidade, de, para, quantidade } = entrada;
  if (cidade.predios.mercado < 1) return { ok: false, motivo: 'sem_mercado' };
  if (!RECURSOS.includes(de as Recurso) || !RECURSOS.includes(para as Recurso)) return { ok: false, motivo: 'recurso_invalido' };
  if (de === para) return { ok: false, motivo: 'mesmo_recurso' };
  if (!Number.isInteger(quantidade) || quantidade < BALANCEAMENTO.cambio.minimo) return { ok: false, motivo: 'quantidade_invalida' };
  const origem = de as Recurso;
  const destino = para as Recurso;
  if (cidade.recursos[origem] < quantidade) return { ok: false, motivo: 'recursos_insuficientes' };
  const recebido = recebidoNoCambio(quantidade, cidade.predios.mercado);
  if (recebido < 1) return { ok: false, motivo: 'quantidade_invalida' };
  if (cidade.recursos[destino] + recebido > capacidadeArmazem(cidade.predios.armazem)) return { ok: false, motivo: 'armazem_cheio' };
  return { ok: true, gasta: recursos({ [origem]: quantidade }), recebe: recursos({ [destino]: recebido }) };
}
