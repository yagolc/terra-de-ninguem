import { describe, expect, it } from 'vitest';
import { BALANCEAMENTO } from './balanceamento.ts';
import { encontroDoPombo, posicaoDaMarcha, verificarOrdem } from './ordens.ts';
import { velocidadePombo } from './pombos.ts';
import { HORA_MS } from './util.ts';

describe('ordens por pombo', () => {
  const saida = { x: 0, y: 0 };
  const destino = { x: 40, y: 0 };
  // Marcha a pé: 40 léguas em 2 h.
  const trajeto = { partida: 0, chegada: 2 * HORA_MS };

  it('a posição anda em linha reta', () => {
    expect(posicaoDaMarcha(saida, destino, trajeto, HORA_MS)).toEqual({ x: 20, y: 0 });
  });

  it('o pombo saindo da origem alcança na hora certa', () => {
    // Pombo (60 léguas/h) persegue tropa a 20 léguas/h que saiu 1 h antes: estava a 20 léguas, alcança em 0,5 h.
    const t = encontroDoPombo({ cidade: saida, envio: HORA_MS, nivelPombal: 1, saida, destino, trajeto })!;
    expect(velocidadePombo(1)).toBe(60);
    expect(t).toBeGreaterThan(1.49 * HORA_MS);
    expect(t).toBeLessThan(1.51 * HORA_MS);
  });

  it('não alcança se o exército chega antes', () => {
    expect(encontroDoPombo({ cidade: { x: -200, y: 0 }, envio: HORA_MS, nivelPombal: 1, saida, destino, trajeto })).toBeNull();
  });

  it('Pombal mais alto alcança antes', () => {
    const base = { cidade: { x: -30, y: 10 }, envio: HORA_MS / 2, saida, destino, trajeto };
    expect(encontroDoPombo({ ...base, nivelPombal: 5 })!).toBeLessThan(encontroDoPombo({ ...base, nivelPombal: 1 })!);
  });

  it('confere Pombal, pombos, marcha e prazo', () => {
    const base = { nivelPombal: 3, emVoo: 0, marchaValida: true, jaTemOrdem: false, alcancaEm: 10 };
    expect(verificarOrdem({ ...base, ordem: 'desviar' })).toEqual({ ok: true, ordem: 'desviar', alcancaEm: 10 });
    expect(verificarOrdem({ ...base, ordem: 'fugir' })).toEqual({ ok: false, motivo: 'ordem_invalida' });
    expect(verificarOrdem({ ...base, ordem: 'recuar', nivelPombal: 0 })).toEqual({ ok: false, motivo: 'sem_pombal' });
    expect(verificarOrdem({ ...base, ordem: 'desviar', nivelPombal: BALANCEAMENTO.pombos.ordens.desviarDesdeNivel - 1 })).toEqual({
      ok: false,
      motivo: 'pombal_baixo',
    });
    expect(verificarOrdem({ ...base, ordem: 'recuar', marchaValida: false })).toEqual({ ok: false, motivo: 'marcha_invalida' });
    expect(verificarOrdem({ ...base, ordem: 'recuar', jaTemOrdem: true })).toEqual({ ok: false, motivo: 'ja_tem_ordem' });
    expect(verificarOrdem({ ...base, ordem: 'recuar', emVoo: 6 })).toEqual({ ok: false, motivo: 'sem_pombos' });
    expect(verificarOrdem({ ...base, ordem: 'recuar', alcancaEm: null })).toEqual({ ok: false, motivo: 'pombo_tarde' });
  });
});
