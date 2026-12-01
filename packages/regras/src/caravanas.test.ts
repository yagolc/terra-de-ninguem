import { describe, expect, it } from 'vitest';
import { BALANCEAMENTO } from './balanceamento.ts';
import { duracaoCaravanaMs, entregaDaCaravana, verificarCaravana } from './caravanas.ts';
import { HORA_MS, recursos } from './util.ts';

describe('caravanas', () => {
  it('anda na velocidade da caravana, com tempo mínimo', () => {
    expect(duracaoCaravanaMs({ x: 0, y: 0 }, { x: BALANCEAMENTO.caravana.velocidade, y: 0 })).toBe(HORA_MS);
    expect(duracaoCaravanaMs({ x: 0, y: 0 }, { x: 0, y: 0 })).toBe(BALANCEAMENTO.caravana.duracaoMinimaMin * 60_000);
  });

  it('chega com a taxa descontada', () => {
    expect(entregaDaCaravana(recursos({ comida: 100, ouro: 55 }))).toEqual(recursos({ comida: 90, ouro: 49 }));
  });

  it('confere Mercado, destinatário, quantidades, estoque e limite', () => {
    const base = { nivelMercado: 1, destinatarioValido: true, estoque: recursos({ comida: 500, madeira: 500, ouro: 500 }), enviar: recursos({ ouro: 100 }), emCaminho: 0 };
    expect(verificarCaravana(base)).toEqual({ ok: true, entrega: recursos({ ouro: 90 }) });
    expect(verificarCaravana({ ...base, nivelMercado: 0 })).toEqual({ ok: false, motivo: 'sem_mercado' });
    expect(verificarCaravana({ ...base, destinatarioValido: false })).toEqual({ ok: false, motivo: 'destinatario_invalido' });
    expect(verificarCaravana({ ...base, enviar: recursos({ ouro: 5 }) })).toEqual({ ok: false, motivo: 'quantidade_invalida' });
    expect(verificarCaravana({ ...base, enviar: recursos({ ouro: 10.5 }) })).toEqual({ ok: false, motivo: 'quantidade_invalida' });
    expect(verificarCaravana({ ...base, enviar: recursos({ ouro: 600 }) })).toEqual({ ok: false, motivo: 'recursos_insuficientes' });
    expect(verificarCaravana({ ...base, emCaminho: BALANCEAMENTO.caravana.emCaminhoMaximo })).toEqual({ ok: false, motivo: 'caravanas_demais' });
  });
});
