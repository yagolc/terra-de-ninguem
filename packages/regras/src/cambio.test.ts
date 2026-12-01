import { describe, expect, it } from 'vitest';
import { BALANCEAMENTO } from './balanceamento.ts';
import { recebidoNoCambio, taxaDoCambio, verificarCambio } from './cambio.ts';
import { capacidadeArmazem } from './predios.ts';
import { cidadeInicial } from './producao.ts';
import type { EstadoCidade } from './tipos.ts';
import { recursos } from './util.ts';

const cidade = (mercado: number, r = recursos({ comida: 900, madeira: 100, ouro: 100 })): EstadoCidade => ({
  ...cidadeInicial(0),
  predios: { ...cidadeInicial(0).predios, mercado, armazem: 3 },
  recursos: r,
});

describe('câmbio no Mercado', () => {
  it('a taxa vai de 3 por 1 no Mercado 1 a 2 por 1 no 10', () => {
    expect(taxaDoCambio(1)).toBe(BALANCEAMENTO.cambio.taxaNivel1);
    expect(taxaDoCambio(10)).toBe(BALANCEAMENTO.cambio.taxaNivel10);
    expect(taxaDoCambio(5)).toBeGreaterThan(2);
    expect(taxaDoCambio(5)).toBeLessThan(3);
    for (let n = 1; n < 10; n++) expect(taxaDoCambio(n + 1)).toBeLessThan(taxaDoCambio(n));
  });

  it('troca com perda, arredondando para baixo', () => {
    expect(recebidoNoCambio(300, 1)).toBe(100);
    expect(recebidoNoCambio(301, 1)).toBe(100);
    expect(recebidoNoCambio(300, 10)).toBe(150);
    const v = verificarCambio({ cidade: cidade(1), de: 'comida', para: 'ouro', quantidade: 300 });
    expect(v).toEqual({ ok: true, gasta: recursos({ comida: 300 }), recebe: recursos({ ouro: 100 }) });
  });

  it('recusa sem Mercado, recurso igual ou desconhecido, pouco recurso e quantidade inválida', () => {
    expect(verificarCambio({ cidade: cidade(0), de: 'comida', para: 'ouro', quantidade: 30 })).toEqual({ ok: false, motivo: 'sem_mercado' });
    expect(verificarCambio({ cidade: cidade(1), de: 'comida', para: 'comida', quantidade: 30 })).toEqual({ ok: false, motivo: 'mesmo_recurso' });
    expect(verificarCambio({ cidade: cidade(1), de: 'pedra', para: 'ouro', quantidade: 30 })).toEqual({ ok: false, motivo: 'recurso_invalido' });
    expect(verificarCambio({ cidade: cidade(1), de: 'comida', para: 'ouro', quantidade: 1000 })).toEqual({ ok: false, motivo: 'recursos_insuficientes' });
    expect(verificarCambio({ cidade: cidade(1), de: 'comida', para: 'ouro', quantidade: 5 })).toEqual({ ok: false, motivo: 'quantidade_invalida' });
    expect(verificarCambio({ cidade: cidade(1), de: 'comida', para: 'ouro', quantidade: 30.5 })).toEqual({ ok: false, motivo: 'quantidade_invalida' });
  });

  it('não passa do armazém do recurso recebido', () => {
    const teto = capacidadeArmazem(3);
    const cheia = cidade(1, recursos({ comida: 900, ouro: teto - 10 }));
    expect(verificarCambio({ cidade: cheia, de: 'comida', para: 'ouro', quantidade: 300 })).toEqual({ ok: false, motivo: 'armazem_cheio' });
    expect(verificarCambio({ cidade: cheia, de: 'comida', para: 'ouro', quantidade: 30 }).ok).toBe(true);
  });
});
