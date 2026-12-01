import { describe, expect, it } from 'vitest';
import { BALANCEAMENTO } from './balanceamento.ts';
import { bonusDoCerco, completaCerco, fimDoCerco, inicioDaJanelaDoCerco } from './cerco.ts';
import { HORA_MS } from './util.ts';

describe('cerco', () => {
  it('só completa com jogadores diferentes', () => {
    expect(completaCerco([], 'a')).toBe(false);
    expect(completaCerco(['a', 'a', 'a'], 'a')).toBe(false);
    expect(completaCerco(['a'], 'b')).toBe(true);
    expect(completaCerco(['a', 'b'], 'a')).toBe(true);
  });

  it('a janela e a duração seguem o balanceamento', () => {
    expect(inicioDaJanelaDoCerco(100 * HORA_MS)).toBe((100 - BALANCEAMENTO.cerco.janelaHoras) * HORA_MS);
    expect(fimDoCerco(0)).toBe(BALANCEAMENTO.cerco.duracaoHoras * HORA_MS);
  });

  it('dá o bônus só enquanto dura', () => {
    expect(bonusDoCerco(null, 0)).toBe(0);
    expect(bonusDoCerco(10, 5)).toBe(BALANCEAMENTO.cerco.bonusDefesa);
    expect(bonusDoCerco(10, 10)).toBe(0);
  });
});
