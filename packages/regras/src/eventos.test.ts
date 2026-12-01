import { describe, expect, it } from 'vitest';
import { BALANCEAMENTO } from './balanceamento.ts';
import { efeitosDoEvento, efeitosGlobaisAgora, eventoAnunciado, eventoEmVigor, eventosDaTemporada, TIPOS_EVENTO } from './eventos.ts';
import { HORA_MS } from './util.ts';

const DIA = 24 * HORA_MS;
const E = BALANCEAMENTO.eventos;

describe('eventos globais', () => {
  it('mesma temporada, mesmos eventos; sem repetir o tipo', () => {
    const a = eventosDaTemporada('t1', 0);
    expect(eventosDaTemporada('t1', 0)).toEqual(a);
    expect(a).toHaveLength(E.quantos);
    expect(new Set(a.map((e) => e.tipo)).size).toBe(a.length);
    for (const e of a) expect(TIPOS_EVENTO).toContain(e.tipo);
  });

  it('começam nos dias certos e duram o combinado', () => {
    const [primeiro, segundo] = eventosDaTemporada('t2', 0);
    expect(primeiro!.inicio).toBe(E.primeiroDia * DIA);
    expect(segundo!.inicio).toBe((E.primeiroDia + E.intervaloDias) * DIA);
    expect(primeiro!.fim - primeiro!.inicio).toBe(E.duracaoHoras * HORA_MS);
  });

  it('anunciado antes, em vigor durante, nada depois', () => {
    const eventos = eventosDaTemporada('t3', 0);
    const p = eventos[0]!;
    expect(eventoAnunciado(eventos, p.inicio - (E.avisoHoras + 1) * HORA_MS)).toBeNull();
    expect(eventoAnunciado(eventos, p.inicio - HORA_MS)).toEqual(p);
    expect(eventoEmVigor(eventos, p.inicio)).toEqual(p);
    expect(eventoEmVigor(eventos, p.fim)).toBeNull();
  });

  it('efeitos de cada tipo', () => {
    expect(efeitosDoEvento(null)).toEqual({ producao: { comida: 0, madeira: 0, ouro: 0 }, crescimento: 0, velocidade: 0 });
    expect(efeitosDoEvento({ tipo: 'colheita', inicio: 0, fim: 1 }).producao.comida).toBe(0.25);
    expect(efeitosDoEvento({ tipo: 'peste', inicio: 0, fim: 1 }).crescimento).toBe(-0.5);
    expect(efeitosDoEvento({ tipo: 'inverno', inicio: 0, fim: 1 }).velocidade).toBe(-0.25);
    expect(efeitosGlobaisAgora('t4', 0, 0)).toEqual(efeitosDoEvento(null));
  });
});
