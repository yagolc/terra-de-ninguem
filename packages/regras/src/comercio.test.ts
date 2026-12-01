import { describe, expect, it } from 'vitest';
import { BALANCEAMENTO } from './balanceamento.ts';
import { rendaComercialHora, verificarAcordoComercial } from './comercio.ts';
import { limitesDeHoras, verificarCarta } from './pombos.ts';
import { grafoDeFronteiras, rotaComercial } from './territorios.ts';

describe('acordo comercial', () => {
  it('a renda cresce com a distância até o máximo', () => {
    const perto = rendaComercialHora({ x: 0, y: 0 }, { x: 10, y: 0 });
    const longe = rendaComercialHora({ x: 0, y: 0 }, { x: 60, y: 0 });
    expect(perto).toBeCloseTo(BALANCEAMENTO.comercio.rendaBase + 10 * BALANCEAMENTO.comercio.rendaPorLegua);
    expect(longe).toBeGreaterThan(perto);
    expect(rendaComercialHora({ x: 0, y: 0 }, { x: 10_000, y: 0 })).toBe(BALANCEAMENTO.comercio.rendaMaxima);
  });

  it('a rota só passa por terras dos dois', () => {
    // A1 - A2 - B1 - B2(cidade B), e A2 - N (neutro) - B2
    const grafo = grafoDeFronteiras([['a1', 'a2'], ['a2', 'b1'], ['b1', 'b2'], ['a2', 'n'], ['n', 'b2']] as const);
    const terras = new Set(['a1', 'a2', 'b1', 'b2']);
    expect(rotaComercial({ grafo, cidadeA: 'a1', cidadeB: 'b2', terras })).toBe(true);
    // B1 caiu para um terceiro: o caminho pelo neutro não serve.
    expect(rotaComercial({ grafo, cidadeA: 'a1', cidadeB: 'b2', terras: new Set(['a1', 'a2', 'b2']) })).toBe(false);
  });

  it('limita acordos ao mesmo tempo e exige rota', () => {
    const max = BALANCEAMENTO.comercio.acordosMaximos;
    expect(verificarAcordoComercial({ acordosA: 0, acordosB: 0, rota: true })).toEqual({ ok: true });
    expect(verificarAcordoComercial({ acordosA: max, acordosB: 0, rota: true })).toEqual({ ok: false, motivo: 'acordos_demais' });
    expect(verificarAcordoComercial({ acordosA: 0, acordosB: max, rota: true })).toEqual({ ok: false, motivo: 'acordos_demais' });
    expect(verificarAcordoComercial({ acordosA: 0, acordosB: 0, rota: false })).toEqual({ ok: false, motivo: 'sem_rota' });
  });

  it('a carta aceita acordo comercial com horas próprias', () => {
    const base = { nivelPombal: 1, emVoo: 0, remetenteId: 'a', destinatarioId: 'b', destinatarioNaTemporada: true, texto: '' };
    const { minimo, maximo } = limitesDeHoras('acordo_comercial');
    expect(verificarCarta({ ...base, proposta: 'acordo_comercial', horasPacto: minimo }).ok).toBe(true);
    expect(verificarCarta({ ...base, proposta: 'acordo_comercial', horasPacto: maximo + 1 })).toEqual({ ok: false, motivo: 'horas_invalidas' });
    expect(verificarCarta({ ...base, proposta: 'nao_agressao', horasPacto: 24 })).toEqual({ ok: false, motivo: 'horas_invalidas' });
  });
});
