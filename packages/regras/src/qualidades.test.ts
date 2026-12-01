import { describe, expect, it } from 'vitest';
import { BALANCEAMENTO } from './balanceamento.ts';
import { forcaAtaque, forcaDefesa } from './batalha.ts';
import { cidadeInicial } from './producao.ts';
import { TIPOS_UNIDADE, classeDaUnidade, qualidadeDaUnidade, tipoDaUnidade } from './tipos.ts';
import { verificarTreino } from './treino.ts';
import { multiplicadorVantagem } from './unidades.ts';
import { exercito, recursos } from './util.ts';

const U = BALANCEAMENTO.unidades;
const Q = BALANCEAMENTO.qualidades;

describe('qualidade das tropas', () => {
  it('nove tipos: cada classe em cada qualidade', () => {
    expect(TIPOS_UNIDADE).toHaveLength(9);
    expect(tipoDaUnidade('lanceiro', 'soldado')).toBe('lanceiro');
    expect(tipoDaUnidade('cavalaria', 'elite')).toBe('cavalaria_elite');
    expect(classeDaUnidade('arqueiro_recruta')).toBe('arqueiro');
    expect(qualidadeDaUnidade('arqueiro_recruta')).toBe('recruta');
    expect(qualidadeDaUnidade('lanceiro')).toBe('soldado');
  });

  it('força, custo, treino e soldo seguem a qualidade', () => {
    expect(U.lanceiro_elite.ataque).toBeCloseTo(U.lanceiro.ataque * Q.elite.forca);
    expect(U.lanceiro_recruta.defesa).toBeCloseTo(U.lanceiro.defesa * Q.recruta.forca);
    expect(U.lanceiro_elite.custo).toEqual({ comida: 120, madeira: 80, ouro: 60 });
    expect(U.lanceiro_recruta.custo).toEqual({ comida: 12, madeira: 8, ouro: 0 });
    expect(U.lanceiro_recruta.tempoTreinoSeg).toBe(20);
    expect(U.lanceiro_elite.tempoTreinoSeg).toBe(240);
    expect(U.lanceiro_elite.soldoOuroHora).toBeCloseTo(1.2);
    expect(U.lanceiro_recruta.soldoOuroHora).toBeCloseTo(0.03);
    // Velocidade, carga e comida não mudam.
    expect(U.cavalaria_elite.velocidade).toBe(U.cavalaria.velocidade);
  });

  it('o triângulo vale entre classes, de qualquer qualidade', () => {
    expect(multiplicadorVantagem('lanceiro_recruta', 'cavalaria_elite')).toBe(BALANCEAMENTO.batalha.multiplicadorVantagem);
    expect(multiplicadorVantagem('cavalaria_elite', 'lanceiro')).toBe(1);
  });

  it('elite bate muito mais forte e o arqueiro de elite também ganha a floresta', () => {
    const alvo = exercito({ lanceiro: 10 });
    expect(forcaAtaque(exercito({ arqueiro_elite: 10 }), alvo)).toBeCloseTo(forcaAtaque(exercito({ arqueiro: 10 }), alvo) * Q.elite.forca);
    const floresta = forcaDefesa(exercito({ arqueiro_elite: 10 }), alvo, 'floresta', 0);
    const planicie = forcaDefesa(exercito({ arqueiro_elite: 10 }), alvo, 'planicie', 0);
    expect(floresta).toBeGreaterThan(planicie);
  });

  it('elite só com o Quartel da qualidade', () => {
    const cidade = (quartel: number) => ({
      ...cidadeInicial(0),
      populacao: 100,
      predios: { ...cidadeInicial(0).predios, quartel },
      recursos: recursos({ comida: 1e5, madeira: 1e5, ouro: 1e5 }),
    });
    const treinar = (quartel: number) => verificarTreino({ cidade: cidade(quartel), tipo: 'lanceiro_elite', quantidade: 1, soldados: 0, fila: [], agora: 0 });
    expect(treinar(Q.elite.quartelMinimo - 1)).toEqual({ ok: false, motivo: 'quartel_baixo' });
    expect(treinar(Q.elite.quartelMinimo).ok).toBe(true);
    expect(verificarTreino({ cidade: cidade(1), tipo: 'lanceiro_recruta', quantidade: 1, soldados: 0, fila: [], agora: 0 }).ok).toBe(true);
  });
});
