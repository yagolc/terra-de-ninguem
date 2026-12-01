import { describe, expect, it } from 'vitest';
import { BALANCEAMENTO } from './balanceamento.ts';
import { geradorComSemente } from './aleatorio.ts';
import {
  miliciaLocalAgora,
  miliciaLocalNova,
  miliciasDepoisDasPerdas,
  proximoLanceiroDaMilicia,
  totalDasMilicias,
} from './milicia.ts';

const HORA = 3_600_000;
const { inicial, maximo, horasPorLanceiro } = BALANCEAMENTO.miliciaLocal;

describe('milícia local', () => {
  it('começa com o inicial na conquista e cresce 1 a cada intervalo até o máximo', () => {
    const m = miliciaLocalNova(1000);
    expect(miliciaLocalAgora(m, 1000)).toBe(inicial);
    expect(miliciaLocalAgora(m, 1000 + horasPorLanceiro * HORA - 1)).toBe(inicial);
    expect(miliciaLocalAgora(m, 1000 + horasPorLanceiro * HORA)).toBe(inicial + 1);
    expect(miliciaLocalAgora(m, 1000 + 1000 * HORA)).toBe(maximo);
  });

  it('território sem milícia (neutro, cidade principal) tem zero', () => {
    expect(miliciaLocalAgora({ base: 5, desde: null }, 10 * HORA)).toBe(0);
    expect(proximoLanceiroDaMilicia({ base: 5, desde: null }, 0)).toBeNull();
  });

  it('diz quando chega o próximo lanceiro e para no máximo', () => {
    const m = miliciaLocalNova(0);
    expect(proximoLanceiroDaMilicia(m, HORA)).toBe(horasPorLanceiro * HORA);
    expect(proximoLanceiroDaMilicia(m, horasPorLanceiro * HORA)).toBe(2 * horasPorLanceiro * HORA);
    expect(proximoLanceiroDaMilicia(m, 1000 * HORA)).toBeNull();
  });

  it('depois de perdas recomeça a crescer do que sobrou', () => {
    const depois = { base: 1, desde: 50 * HORA };
    expect(miliciaLocalAgora(depois, 50 * HORA)).toBe(1);
    expect(miliciaLocalAgora(depois, 50 * HORA + horasPorLanceiro * HORA)).toBe(2);
  });
});

describe('perdas divididas entre as milícias', () => {
  it('nunca perde mais do que havia nem deixa número negativo', () => {
    const sorte = geradorComSemente(42);
    for (let i = 0; i < 500; i++) {
      const m = { povoado: Math.floor(sorte() * 6), guarda: Math.floor(sorte() * 11), local: Math.floor(sorte() * 9) };
      const perdidos = Math.floor(sorte() * (totalDasMilicias(m) + 3));
      const depois = miliciasDepoisDasPerdas(m, perdidos);
      for (const k of ['povoado', 'guarda', 'local'] as const) {
        expect(depois[k]).toBeGreaterThanOrEqual(0);
        expect(depois[k]).toBeLessThanOrEqual(m[k]);
      }
      expect(totalDasMilicias(m) - totalDasMilicias(depois)).toBe(Math.min(perdidos, totalDasMilicias(m)));
    }
  });

  it('divide na proporção', () => {
    expect(miliciasDepoisDasPerdas({ povoado: 0, guarda: 10, local: 10 }, 10)).toEqual({ povoado: 0, guarda: 5, local: 5 });
  });
});
