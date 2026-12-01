import { describe, expect, it } from 'vitest';
import { BALANCEAMENTO } from './balanceamento.ts';
import { resolverBatalha } from './batalha.ts';
import {
  bonusHeroi,
  bonusIntendente,
  bonusSeDisponivel,
  custoTreinoHeroi,
  experienciaDaBatalha,
  experienciaParaSubir,
  feridoAte,
  ganharExperiencia,
  heroiDisponivel,
  lerPontos,
  nomeHeroiValido,
  pontosLivres,
  pontosVazios,
  verificarPontoHeroi,
  verificarRedistribuicao,
  tempoTreinoHeroiMs,
  verificarRecrutamento,
  verificarTreinoHeroi,
  type Heroi,
} from './herois.ts';
import { duracaoMarchaMs } from './marcha.ts';
import { nivelArmazemNecessario } from './predios.ts';
import { atualizarCidade, cidadeInicial } from './producao.ts';
import { capacidadeCarga, calcularSaque } from './saque.ts';
import { HORA_MS, exercito, recursos } from './util.ts';

const H = BALANCEAMENTO.herois;
const AGORA = 1_000 * HORA_MS;
const RICO = recursos({ comida: 1e6, madeira: 1e6, ouro: 1e6 });
const heroi = (mudancas: Partial<Heroi> = {}): Heroi => ({
  nome: 'Zé',
  nivel: 5,
  pontos: { ...pontosVazios(), comandante: 4 },
  experiencia: 0,
  territorioId: 'cidade',
  marchaId: null,
  treinoProntoEm: null,
  feridoAte: null,
  ...mudancas,
});

describe('recrutar', () => {
  const recrutar = (mudancas: Partial<Parameters<typeof verificarRecrutamento>[0]> = {}) =>
    verificarRecrutamento({
      herois: 0,
      nivelQuartel: 1,
      habitantesLivres: 3,
      recursos: RICO,
      nome: '  Tiradentes ',
      ...mudancas,
    });

  it('aceita e limpa o nome', () => {
    expect(recrutar()).toEqual({ ok: true, custo: H.custoRecrutar, nome: 'Tiradentes' });
  });

  it('recusa com os motivos certos', () => {
    expect(recrutar({ herois: 1 })).toEqual({ ok: false, motivo: 'ja_tem_heroi' });
    // Cavaleiros: o Quartel 5 libera o segundo herói e o 9, o terceiro.
    expect(recrutar({ herois: 1, nivelQuartel: 5 }).ok).toBe(true);
    expect(recrutar({ herois: 2, nivelQuartel: 5 })).toEqual({ ok: false, motivo: 'ja_tem_heroi' });
    expect(recrutar({ herois: 2, nivelQuartel: 9 }).ok).toBe(true);
    expect(recrutar({ nivelQuartel: 0 })).toEqual({ ok: false, motivo: 'sem_quartel' });
    expect(recrutar({ nome: 'X' })).toEqual({ ok: false, motivo: 'nome_invalido' });
    expect(recrutar({ habitantesLivres: 0 })).toEqual({ ok: false, motivo: 'sem_populacao' });
    expect(recrutar({ recursos: recursos() })).toEqual({ ok: false, motivo: 'recursos_insuficientes' });
  });

  it('nomes: letras, espaços, apóstrofo e hífen, de 2 a 20', () => {
    expect(nomeHeroiValido('Maria Quitéria')).toBe(true);
    expect(nomeHeroiValido("D'Ávila")).toBe(true);
    expect(nomeHeroiValido('<script>')).toBe(false);
    expect(nomeHeroiValido('a'.repeat(21))).toBe(false);
  });
});

describe('treino', () => {
  it('custo e tempo crescem a cada nível', () => {
    expect(custoTreinoHeroi(2)).toEqual(recursos(H.treino.base));
    expect(tempoTreinoHeroiMs(2)).toBe(H.treino.minutosBase * 60_000);
    expect(custoTreinoHeroi(10).ouro).toBeGreaterThan(custoTreinoHeroi(9).ouro);
    expect(tempoTreinoHeroiMs(10)).toBeGreaterThan(tempoTreinoHeroiMs(9));
  });

  it('cada treino cabe num armazém que existe e gasta os três recursos (a comida que sobra ganha uso)', () => {
    let ouro = 0;
    for (let n = 2; n <= H.nivelMaximo; n++) {
      const c = custoTreinoHeroi(n);
      ouro += c.ouro;
      expect(nivelArmazemNecessario(Math.max(c.comida, c.madeira, c.ouro))).not.toBeNull();
      expect(c.comida).toBeGreaterThan(0);
    }
    // Do 2 ao 10, uns 4 mil de ouro (eram 15 mil só de ouro até a temporada 5).
    expect(ouro).toBeGreaterThan(3000);
    expect(ouro).toBeLessThan(5000);
  });

  it('só treina na cidade, livre, abaixo do máximo e com ouro', () => {
    const treinar = (h: Heroi | null, r = RICO) => verificarTreinoHeroi({ heroi: h, recursos: r, agora: AGORA });
    expect(treinar(heroi())).toEqual({ ok: true, nivelAlvo: 6, custo: custoTreinoHeroi(6), prontoEm: AGORA + tempoTreinoHeroiMs(6) });
    expect(treinar(null)).toEqual({ ok: false, motivo: 'sem_heroi' });
    expect(treinar(heroi({ nivel: H.nivelMaximo }))).toEqual({ ok: false, motivo: 'nivel_maximo' });
    expect(treinar(heroi({ treinoProntoEm: AGORA + 1 }))).toEqual({ ok: false, motivo: 'em_treino' });
    expect(treinar(heroi({ feridoAte: feridoAte(AGORA) }))).toEqual({ ok: false, motivo: 'ferido' });
    // Treina em qualquer território onde estiver parado; só não em marcha.
    expect(treinar(heroi({ territorioId: 'longe' })).ok).toBe(true);
    expect(treinar(heroi({ territorioId: null, marchaId: 'm' }))).toEqual({ ok: false, motivo: 'em_marcha' });
    expect(treinar(heroi(), recursos())).toEqual({ ok: false, motivo: 'recursos_insuficientes' });
  });
});

describe('disponibilidade e bônus', () => {
  it('o bônus vem dos pontos de cada atributo', () => {
    expect(bonusHeroi(heroi(), 'comandante')).toBeCloseTo(4 * H.bonusPorPonto.comandante);
    expect(bonusHeroi(heroi(), 'castelao')).toBe(0);
    // 5 pontos (o máximo) em ataque: +20%.
    expect(bonusHeroi({ pontos: { ...pontosVazios(), comandante: 5 } }, 'comandante')).toBeCloseTo(0.2);
  });

  it('em treino, ferido ou marchando não está disponível nem dá bônus', () => {
    expect(heroiDisponivel(heroi(), AGORA)).toBe(true);
    expect(heroiDisponivel(heroi({ treinoProntoEm: AGORA + 1 }), AGORA)).toBe(false);
    expect(heroiDisponivel(heroi({ feridoAte: AGORA + 1 }), AGORA)).toBe(false);
    expect(heroiDisponivel(heroi({ territorioId: null, marchaId: 'm' }), AGORA)).toBe(false);
    expect(bonusSeDisponivel(heroi({ feridoAte: AGORA + 1 }), 'comandante', AGORA)).toBe(0);
    expect(bonusSeDisponivel(heroi(), 'castelao', AGORA)).toBe(0);
    expect(bonusSeDisponivel(heroi(), 'comandante', AGORA)).toBeCloseTo(bonusHeroi(heroi(), 'comandante'));
  });

  it('comandante e castelão mudam a força da batalha', () => {
    const base = { atacante: exercito({ lanceiro: 20 }), defensor: exercito({ lanceiro: 20 }), terreno: 'planicie' as const, nivelMuralha: 0, sorte: 0, alvoCidadePrincipal: false };
    const sem = resolverBatalha(base);
    expect(resolverBatalha({ ...base, bonusAtaque: 0.2 }).forcaAtaque).toBeCloseTo(sem.forcaAtaque * 1.2);
    expect(resolverBatalha({ ...base, bonusDefesa: 0.2 }).forcaDefesa).toBeCloseTo(sem.forcaDefesa * 1.2);
  });

  it('desbravador encurta a marcha; saqueador carrega mais', () => {
    const tropas = exercito({ lanceiro: 10 });
    const [a, b] = [{ x: 0, y: 0 }, { x: 100, y: 0 }];
    expect(duracaoMarchaMs(a, b, tropas, 0.2)).toBeLessThan(duracaoMarchaMs(a, b, tropas));
    expect(capacidadeCarga(tropas, 0.2)).toBeCloseTo(capacidadeCarga(tropas) * 1.2);
    const estoque = recursos({ comida: 1e5, madeira: 1e5, ouro: 1e5 });
    const com = calcularSaque({ estoque, nivelArmazem: 0, sobreviventes: tropas, bonusCarga: 0.2 });
    const sem = calcularSaque({ estoque, nivelArmazem: 0, sobreviventes: tropas });
    expect(com.comida + com.madeira + com.ouro).toBeGreaterThan(sem.comida + sem.madeira + sem.ouro);
  });

  it('intendente: na cidade, tudo e crescimento; noutro território, o dobro num recurso só', () => {
    const recursoDoTerritorio = new Map([['floresta', 'madeira' as const]]);
    const administrador = { nivel: 10, pontos: { ...pontosVazios(), intendente: 5 } };
    const b = bonusHeroi(administrador, 'intendente');
    const naCidade = bonusIntendente({ heroi: heroi(administrador), cidadeTerritorioId: 'cidade', recursoDoTerritorio, agora: AGORA });
    expect(naCidade.bonusTerritorios).toEqual(recursos({ comida: b, madeira: b, ouro: b }));
    expect(naCidade.bonusCrescimento).toBeCloseTo(b);
    const fora = bonusIntendente({
      heroi: heroi({ ...administrador, territorioId: 'floresta' }),
      cidadeTerritorioId: 'cidade',
      recursoDoTerritorio,
      agora: AGORA,
    });
    expect(fora.bonusTerritorios).toEqual(recursos({ madeira: b * H.multiplicadorIntendenteTerritorio }));
    expect(fora.bonusCrescimento).toBe(0);
    expect(bonusIntendente({ heroi: heroi(), cidadeTerritorioId: 'cidade', recursoDoTerritorio, agora: AGORA }).bonusCrescimento).toBe(0);
  });

  it('o crescimento extra faz a população crescer mais rápido', () => {
    const cidade = { ...cidadeInicial(0), populacao: 1 };
    const sem = atualizarCidade({ cidade, tropas: exercito(), agora: HORA_MS });
    const com = atualizarCidade({ cidade, tropas: exercito(), agora: HORA_MS, bonusCrescimento: 0.2 });
    expect(com.cidade.populacao).toBeGreaterThan(sem.cidade.populacao);
  });
});

describe('pontos e experiência (temporada 6)', () => {
  it('um ponto por nível acima do 1, até o máximo por atributo', () => {
    expect(pontosLivres(heroi())).toBe(0);
    expect(pontosLivres(heroi({ nivel: 7 }))).toBe(2);
    const h = heroi({ nivel: 10, pontos: pontosVazios() });
    expect(verificarPontoHeroi({ heroi: h, atributo: 'desbravador' })).toEqual({
      ok: true,
      atributo: 'desbravador',
      pontos: { ...pontosVazios(), desbravador: 1 },
    });
    expect(verificarPontoHeroi({ heroi: heroi(), atributo: 'castelao' })).toEqual({ ok: false, motivo: 'sem_pontos' });
    expect(verificarPontoHeroi({ heroi: h, atributo: 'magia' })).toEqual({ ok: false, motivo: 'atributo_invalido' });
    expect(
      verificarPontoHeroi({ heroi: heroi({ nivel: 10, pontos: { ...pontosVazios(), castelao: H.pontosMaximosPorAtributo } }), atributo: 'castelao' }),
    ).toEqual({ ok: false, motivo: 'atributo_no_maximo' });
    expect(verificarPontoHeroi({ heroi: null, atributo: 'castelao' })).toEqual({ ok: false, motivo: 'sem_heroi' });
  });

  it('lê os pontos gravados ignorando lixo', () => {
    expect(lerPontos({ comandante: 2, magia: 9, castelao: -1, saqueador: 1.5 })).toEqual({ ...pontosVazios(), comandante: 2 });
    expect(lerPontos(null)).toEqual(pontosVazios());
  });

  it('trocar os pontos custa recursos e deixa o herói treinando', () => {
    const r = verificarRedistribuicao({ heroi: heroi(), recursos: RICO, agora: AGORA });
    expect(r).toEqual({ ok: true, custo: H.redistribuir.custo, prontoEm: AGORA + H.redistribuir.horas * HORA_MS });
    expect(verificarRedistribuicao({ heroi: heroi({ pontos: pontosVazios() }), recursos: RICO, agora: AGORA })).toEqual({
      ok: false,
      motivo: 'sem_pontos_usados',
    });
    expect(verificarRedistribuicao({ heroi: heroi(), recursos: recursos(), agora: AGORA })).toEqual({ ok: false, motivo: 'recursos_insuficientes' });
  });

  it('experiência: abatidos mais a vitória (menos contra bárbaros)', () => {
    expect(experienciaDaBatalha({ abatidos: 4, venceu: true, contraJogador: true })).toBe(4 + H.experiencia.porVitoriaJogador);
    expect(experienciaDaBatalha({ abatidos: 4, venceu: true, contraJogador: false })).toBe(4 + H.experiencia.porVitoriaBarbaro);
    expect(experienciaDaBatalha({ abatidos: 4, venceu: false, contraJogador: true })).toBe(4);
  });

  it('sobe de nível com a experiência e guarda o que sobra; para no máximo', () => {
    expect(experienciaParaSubir(1)).toBe(10);
    expect(ganharExperiencia({ nivel: 1, experiencia: 0 }, 9)).toEqual({ nivel: 1, experiencia: 9 });
    expect(ganharExperiencia({ nivel: 1, experiencia: 9 }, 25)).toEqual({ nivel: 3, experiencia: 4 });
    expect(ganharExperiencia({ nivel: 1, experiencia: 9 }, 5)).toEqual({ nivel: 2, experiencia: 4 });
    expect(ganharExperiencia({ nivel: 1, experiencia: 0 }, 30)).toEqual({ nivel: 3, experiencia: 0 });
    expect(ganharExperiencia({ nivel: 9, experiencia: 80 }, 1000)).toEqual({ nivel: 10, experiencia: 0 });
    // Do 1 ao 10 pela guerra: 450 de experiência.
    let total = 0;
    for (let n = 1; n < H.nivelMaximo; n++) total += experienciaParaSubir(n);
    expect(total).toBe(450);
  });
});
