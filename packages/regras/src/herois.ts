// Heróis: um por jogador na temporada, com nome, nível e pontos de atributo (GDD: "Heróis"). Desde a temporada 6 o herói
// começa sem bônus; cada nível dá um ponto para distribuir, e ele sobe de nível treinando ou ganhando experiência em batalha.
import { BALANCEAMENTO } from './balanceamento.ts';
import { RECURSOS, TIPOS_ESPECIALIDADE, type Especialidade, type Recurso, type Recursos, type Verificacao } from './tipos.ts';
import { HORA_MS, MINUTO_MS, recursos, temRecursos } from './util.ts';

/** Pontos em cada atributo (os nomes são os das antigas especialidades). */
export type PontosHeroi = Record<Especialidade, number>;

/**
 * Herói como fica gravado. Num território (`territorioId`) ou numa marcha (`marchaId`), nunca nos dois.
 * O treino sobe o nível na hora em que começa, mas o herói só volta a valer em `treinoProntoEm`.
 */
export type Heroi = {
  nome: string;
  nivel: number;
  pontos: PontosHeroi;
  experiencia: number;
  territorioId: string | null;
  marchaId: string | null;
  treinoProntoEm: number | null;
  feridoAte: number | null;
};

export type MotivoRecusaRecrutamento = 'ja_tem_heroi' | 'sem_quartel' | 'nome_invalido' | 'sem_populacao' | 'recursos_insuficientes';

/** Quantos heróis (cavaleiros) o jogador pode ter com o Quartel neste nível. */
export function heroisPermitidos(nivelQuartel: number): number {
  return BALANCEAMENTO.herois.quartelPorHeroi.filter((n) => nivelQuartel >= n).length;
}

/** Nível do Quartel que libera o próximo herói (null: já tem o máximo). */
export function quartelParaProximoHeroi(herois: number): number | null {
  return BALANCEAMENTO.herois.quartelPorHeroi[herois] ?? null;
}

export type MotivoRecusaTreinoHeroi = 'sem_heroi' | 'nivel_maximo' | 'em_treino' | 'ferido' | 'em_marcha' | 'recursos_insuficientes';

/** Pontos zerados (herói recém-recrutado). */
export function pontosVazios(): PontosHeroi {
  return Object.fromEntries(TIPOS_ESPECIALIDADE.map((e) => [e, 0])) as PontosHeroi;
}

/** Lê os pontos gravados (jsonb), ignorando o que não for atributo ou número válido. */
export function lerPontos(valor: unknown): PontosHeroi {
  const pontos = pontosVazios();
  if (valor && typeof valor === 'object') {
    for (const e of TIPOS_ESPECIALIDADE) {
      const n = (valor as Record<string, unknown>)[e];
      if (typeof n === 'number' && Number.isInteger(n) && n > 0) pontos[e] = n;
    }
  }
  return pontos;
}

/** Pontos que o herói ainda pode distribuir: um por nível acima do 1, menos os já usados. */
export function pontosLivres(heroi: Pick<Heroi, 'nivel' | 'pontos'>): number {
  const usados = TIPOS_ESPECIALIDADE.reduce((soma, e) => soma + heroi.pontos[e], 0);
  return Math.max(0, heroi.nivel - 1 - usados);
}

/** Bônus do atributo pelos pontos que o herói tem nele (`herois.bonusPorPonto` × pontos). */
export function bonusHeroi(heroi: Pick<Heroi, 'pontos'>, atributo: Especialidade): number {
  return BALANCEAMENTO.herois.bonusPorPonto[atributo] * (heroi.pontos[atributo] ?? 0);
}

/** O atributo com mais pontos (para o retrato e o resumo); null sem pontos. */
export function atributoPrincipal(heroi: Pick<Heroi, 'pontos'>): Especialidade | null {
  let melhor: Especialidade | null = null;
  for (const e of TIPOS_ESPECIALIDADE) if (heroi.pontos[e] > 0 && (melhor === null || heroi.pontos[e] > heroi.pontos[melhor])) melhor = e;
  return melhor;
}

export type MotivoRecusaPontoHeroi = 'sem_heroi' | 'atributo_invalido' | 'sem_pontos' | 'atributo_no_maximo';

/** Confere gastar um ponto livre num atributo (até o máximo por atributo). */
export function verificarPontoHeroi(entrada: {
  heroi: Pick<Heroi, 'nivel' | 'pontos'> | null;
  atributo: unknown;
}): Verificacao<{ atributo: Especialidade; pontos: PontosHeroi }, MotivoRecusaPontoHeroi> {
  const { heroi } = entrada;
  if (!heroi) return { ok: false, motivo: 'sem_heroi' };
  const atributo = TIPOS_ESPECIALIDADE.find((e) => e === entrada.atributo);
  if (!atributo) return { ok: false, motivo: 'atributo_invalido' };
  if (pontosLivres(heroi) < 1) return { ok: false, motivo: 'sem_pontos' };
  if (heroi.pontos[atributo] >= BALANCEAMENTO.herois.pontosMaximosPorAtributo) return { ok: false, motivo: 'atributo_no_maximo' };
  return { ok: true, atributo, pontos: { ...heroi.pontos, [atributo]: heroi.pontos[atributo] + 1 } };
}

export type MotivoRecusaRedistribuir = 'sem_heroi' | 'sem_pontos_usados' | 'em_treino' | 'ferido' | 'em_marcha' | 'recursos_insuficientes';

/** Confere trocar os pontos: devolve todos para distribuir de novo, custa recursos e deixa o herói treinando. */
export function verificarRedistribuicao(entrada: {
  heroi: Heroi | null;
  recursos: Recursos;
  agora: number;
}): Verificacao<{ custo: Recursos; prontoEm: number }, MotivoRecusaRedistribuir> {
  const { heroi, agora } = entrada;
  if (!heroi) return { ok: false, motivo: 'sem_heroi' };
  if (TIPOS_ESPECIALIDADE.every((e) => heroi.pontos[e] === 0)) return { ok: false, motivo: 'sem_pontos_usados' };
  if (heroiEmTreino(heroi, agora)) return { ok: false, motivo: 'em_treino' };
  if (heroiFerido(heroi, agora)) return { ok: false, motivo: 'ferido' };
  if (heroi.territorioId === null) return { ok: false, motivo: 'em_marcha' };
  const { custo, horas } = BALANCEAMENTO.herois.redistribuir;
  if (!temRecursos(entrada.recursos, custo)) return { ok: false, motivo: 'recursos_insuficientes' };
  return { ok: true, custo: { ...custo }, prontoEm: agora + horas * HORA_MS };
}

/** Experiência que o herói ganha numa batalha em que lutou. */
export function experienciaDaBatalha(entrada: { abatidos: number; venceu: boolean; contraJogador: boolean }): number {
  const E = BALANCEAMENTO.herois.experiencia;
  return Math.max(0, Math.floor(entrada.abatidos)) + (entrada.venceu ? (entrada.contraJogador ? E.porVitoriaJogador : E.porVitoriaBarbaro) : 0);
}

/** Experiência para sair do nível atual (10 × nível: 10 do 1 para o 2, 90 do 9 para o 10). */
export function experienciaParaSubir(nivel: number): number {
  return BALANCEAMENTO.herois.experiencia.experienciaPorNivel * nivel;
}

/** Soma a experiência e sobe os níveis que ela paga (o que sobra fica para o próximo). No nível máximo, ela para. */
export function ganharExperiencia(heroi: Pick<Heroi, 'nivel' | 'experiencia'>, ganho: number): { nivel: number; experiencia: number } {
  let nivel = heroi.nivel;
  let experiencia = heroi.experiencia + Math.max(0, ganho);
  while (nivel < BALANCEAMENTO.herois.nivelMaximo && experiencia >= experienciaParaSubir(nivel)) {
    experiencia -= experienciaParaSubir(nivel);
    nivel += 1;
  }
  if (nivel >= BALANCEAMENTO.herois.nivelMaximo) experiencia = 0;
  return { nivel, experiencia };
}

export function heroiEmTreino(heroi: Heroi, agora: number): boolean {
  return heroi.treinoProntoEm !== null && heroi.treinoProntoEm > agora;
}

export function heroiFerido(heroi: Heroi, agora: number): boolean {
  return heroi.feridoAte !== null && heroi.feridoAte > agora;
}

/** Livre para marchar e dar bônus: parado num território, sem treino e sem ferimento. */
export function heroiDisponivel(heroi: Heroi, agora: number): boolean {
  return heroi.territorioId !== null && !heroiEmTreino(heroi, agora) && !heroiFerido(heroi, agora);
}

/** Bônus do atributo que o herói dá agora, se estiver disponível (0 caso contrário). */
export function bonusSeDisponivel(heroi: Heroi | null, atributo: Especialidade, agora: number): number {
  return heroi && heroiDisponivel(heroi, agora) ? bonusHeroi(heroi, atributo) : 0;
}

/** Até quando o herói fica ferido depois de perder uma batalha. */
export function feridoAte(agora: number): number {
  return agora + BALANCEAMENTO.herois.feridoHoras * HORA_MS;
}

export function nomeHeroiValido(nome: string): boolean {
  const limpo = nome.trim();
  const { nomeMinimo, nomeMaximo } = BALANCEAMENTO.herois;
  return limpo.length >= nomeMinimo && limpo.length <= nomeMaximo && /^[\p{L}][\p{L} '-]*$/u.test(limpo);
}

/**
 * Confere o recrutamento: até `heroisPermitidos` heróis por temporada (pelo Quartel), com um habitante livre e os
 * recursos. `ja_tem_heroi`: sem vaga para mais um.
 */
export function verificarRecrutamento(entrada: {
  /** Heróis que o jogador já tem na temporada. */
  herois: number;
  nivelQuartel: number;
  habitantesLivres: number;
  recursos: Recursos;
  nome: string;
}): Verificacao<{ custo: Recursos; nome: string }, MotivoRecusaRecrutamento> {
  const config = BALANCEAMENTO.herois;
  if (entrada.nivelQuartel < config.nivelQuartelMinimo) return { ok: false, motivo: 'sem_quartel' };
  if (entrada.herois >= heroisPermitidos(entrada.nivelQuartel)) return { ok: false, motivo: 'ja_tem_heroi' };
  if (!nomeHeroiValido(entrada.nome)) return { ok: false, motivo: 'nome_invalido' };
  if (entrada.habitantesLivres < 1) return { ok: false, motivo: 'sem_populacao' };
  const custo = { ...config.custoRecrutar };
  if (!temRecursos(entrada.recursos, custo)) return { ok: false, motivo: 'recursos_insuficientes' };
  return { ok: true, custo, nome: entrada.nome.trim() };
}

/** Custo do treino para levar o herói ao `nivelAlvo` (2 a 10): comida, madeira e ouro, crescendo a cada nível. */
export function custoTreinoHeroi(nivelAlvo: number): Recursos {
  const { base, crescimento } = BALANCEAMENTO.herois.treino;
  const fator = crescimento ** (nivelAlvo - 2);
  return recursos({ comida: Math.round(base.comida * fator), madeira: Math.round(base.madeira * fator), ouro: Math.round(base.ouro * fator) });
}

/** Duração do treino para o `nivelAlvo`, em ms (arredondada ao minuto). */
export function tempoTreinoHeroiMs(nivelAlvo: number): number {
  const { minutosBase, crescimentoTempo } = BALANCEAMENTO.herois.treino;
  return Math.round(minutosBase * crescimentoTempo ** (nivelAlvo - 2)) * MINUTO_MS;
}

/**
 * Confere o treino: o herói está parado num território (a cidade ou qualquer outro; em marcha, não), livre,
 * abaixo do nível máximo, e há ouro (que sai da cidade). Até a temporada 4, só treinava na cidade.
 */
export function verificarTreinoHeroi(entrada: {
  heroi: Heroi | null;
  recursos: Recursos;
  agora: number;
}): Verificacao<{ nivelAlvo: number; custo: Recursos; prontoEm: number }, MotivoRecusaTreinoHeroi> {
  const { heroi, agora } = entrada;
  if (!heroi) return { ok: false, motivo: 'sem_heroi' };
  if (heroi.nivel >= BALANCEAMENTO.herois.nivelMaximo) return { ok: false, motivo: 'nivel_maximo' };
  if (heroiEmTreino(heroi, agora)) return { ok: false, motivo: 'em_treino' };
  if (heroiFerido(heroi, agora)) return { ok: false, motivo: 'ferido' };
  if (heroi.territorioId === null) return { ok: false, motivo: 'em_marcha' };
  const nivelAlvo = heroi.nivel + 1;
  const custo = custoTreinoHeroi(nivelAlvo);
  if (!temRecursos(entrada.recursos, custo)) return { ok: false, motivo: 'recursos_insuficientes' };
  return { ok: true, nivelAlvo, custo, prontoEm: agora + tempoTreinoHeroiMs(nivelAlvo) };
}

/**
 * Bônus da administração na economia. Na cidade: toda a produção e o crescimento da população. Noutro território
 * do jogador: `multiplicadorIntendenteTerritorio` vezes o bônus, só no recurso daquele território.
 */
export function bonusIntendente(entrada: {
  heroi: Heroi | null;
  cidadeTerritorioId: string | null;
  /** Recurso de cada território do jogador. */
  recursoDoTerritorio: ReadonlyMap<string, Recurso>;
  agora: number;
}): { bonusTerritorios: Recursos; bonusCrescimento: number } {
  const { heroi, agora } = entrada;
  const nada = { bonusTerritorios: recursos(), bonusCrescimento: 0 };
  const bonus = bonusSeDisponivel(heroi, 'intendente', agora);
  if (!heroi || bonus === 0 || heroi.territorioId === null) return nada;
  if (heroi.territorioId === entrada.cidadeTerritorioId) {
    return { bonusTerritorios: recursos(Object.fromEntries(RECURSOS.map((r) => [r, bonus]))), bonusCrescimento: bonus };
  }
  const recurso = entrada.recursoDoTerritorio.get(heroi.territorioId);
  if (!recurso) return nada;
  return {
    bonusTerritorios: recursos({ [recurso]: bonus * BALANCEAMENTO.herois.multiplicadorIntendenteTerritorio }),
    bonusCrescimento: 0,
  };
}
