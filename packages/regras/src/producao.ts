import { BALANCEAMENTO } from './balanceamento.ts';
import {
  capacidadeArmazem,
  crescimentoPopulacaoHora,
  limitePopulacao,
  prediosIniciais,
} from './predios.ts';
import { RECURSOS, TIPOS_UNIDADE, type EstadoCidade, type Exercito, type LoteTreino, type NiveisPredios, type Obra, type Recurso, type Recursos, type TipoPredio, type Verificacao } from './tipos.ts';
import { HORA_MS, mapearExercito, mapearRecursos, recursos, totalUnidades } from './util.ts';

export const PREDIO_PRODUTOR: Record<Recurso, TipoPredio> = {
  comida: 'fazenda',
  madeira: 'serraria',
  ouro: 'mercado',
};

export function cidadeInicial(agora: number): EstadoCidade {
  return {
    recursos: { ...BALANCEAMENTO.cidadeInicial.recursos },
    populacao: BALANCEAMENTO.cidadeInicial.populacao,
    trabalhadores: recursos(),
    predios: prediosIniciais(),
    atualizadoEm: agora,
  };
}

/** Vagas de trabalhador em cada recurso, conforme o nível do prédio produtor. */
export function vagasTrabalho(predios: NiveisPredios): Recursos {
  return mapearRecursos((r) => predios[PREDIO_PRODUTOR[r]] * BALANCEAMENTO.producao.trabalhadoresPorNivel);
}

/**
 * Produção por hora de cada recurso.
 * @param bonusTerritorios bônus somados dos territórios do jogador (0,1 = +10%).
 * @param producaoFixaHora produção que não depende de trabalhadores (ouro das cidades livres).
 */
export function producaoHora(
  cidade: EstadoCidade,
  bonusTerritorios: Recursos = recursos(),
  producaoFixaHora: Recursos = recursos(),
): Recursos {
  const { porTrabalhadorHora, bonusPorNivel } = BALANCEAMENTO.producao;
  const vagas = vagasTrabalho(cidade.predios);

  return mapearRecursos((r) => {
    const nivel = cidade.predios[PREDIO_PRODUTOR[r]];
    if (nivel === 0) return producaoFixaHora[r];
    const trabalhadores = Math.min(cidade.trabalhadores[r], vagas[r]);
    return (
      porTrabalhadorHora[r] * trabalhadores * (1 + bonusPorNivel * (nivel - 1)) * (1 + bonusTerritorios[r]) + producaoFixaHora[r]
    );
  });
}

/** Bônus da cidade que vêm de fora dela: territórios (percentual), cidades livres (ouro fixo) e vilas (população). */
export type BonusExternos = {
  bonusTerritorios?: Recursos;
  producaoFixaHora?: Recursos;
  /** População máxima a mais, além do limite das casas. */
  populacaoExtra?: number;
  /** Crescimento da população a mais (herói intendente na cidade; 0,2 = +20%). */
  bonusCrescimento?: number;
  /** Limite das casas a mais (raça humana; 0,1 = +10%). */
  bonusPopulacaoMaxima?: number;
};

/** Limite de população da cidade: casas (com o bônus da raça) mais o que as vilas dão. */
export function limitePopulacaoCidade(cidade: EstadoCidade, populacaoExtra = 0, bonusPopulacaoMaxima = 0): number {
  return Math.floor(limitePopulacao(cidade.predios.casa) * (1 + bonusPopulacaoMaxima)) + populacaoExtra;
}

/**
 * Quanto falta (ms) para nascer o próximo habitante: a população cresce aos poucos (fracionária) e conta
 * mais um quando passa do próximo inteiro. Nulo se ele não cabe no limite da cidade.
 */
export function tempoProximoHabitanteMs(
  cidade: EstadoCidade,
  bonus: Pick<BonusExternos, 'populacaoExtra' | 'bonusCrescimento' | 'bonusPopulacaoMaxima'> = {},
): number | null {
  const proximo = Math.floor(cidade.populacao) + 1;
  if (proximo > limitePopulacaoCidade(cidade, bonus.populacaoExtra, bonus.bonusPopulacaoMaxima)) return null;
  const taxaHora = crescimentoPopulacaoHora(cidade.predios.casa) * (1 + (bonus.bonusCrescimento ?? 0));
  if (taxaHora <= 0) return null;
  return ((proximo - cidade.populacao) / taxaHora) * HORA_MS;
}

/** Comida que as tropas comem por hora (fora o que comem como habitantes). */
export function consumoComidaHora(tropas: Exercito): number {
  return TIPOS_UNIDADE.reduce((soma, tipo) => soma + tropas[tipo] * BALANCEAMENTO.unidades[tipo].consumoComidaHora, 0);
}

/** Comida que a população come por hora (todo habitante come, trabalhe ou não). */
export function consumoPopulacaoHora(populacao: number): number {
  return Math.max(0, populacao) * BALANCEAMENTO.comidaPorHabitanteHora;
}

/** Soldo: ouro por hora que as tropas custam. */
export function soldoOuroHora(tropas: Exercito): number {
  return TIPOS_UNIDADE.reduce((soma, tipo) => soma + tropas[tipo] * BALANCEAMENTO.unidades[tipo].soldoOuroHora, 0);
}

/** Tudo o que a cidade gasta por hora: comida das tropas e da população, ouro do soldo. */
export function gastosHora(tropas: Exercito, populacao: number): Recursos {
  return recursos({ comida: consumoComidaHora(tropas) + consumoPopulacaoHora(populacao), ouro: soldoOuroHora(tropas) });
}

/** Soma uma taxa constante durante `horas`, sem passar do teto nem ficar negativo. Estoque acima do teto não é perdido. */
function acumular(valor: number, taxaHora: number, horas: number, teto: number): number {
  if (taxaHora < 0) return Math.max(0, valor + taxaHora * horas);
  return Math.max(valor, Math.min(teto, valor + taxaHora * horas));
}

/** Como `acumular`, e também quantas horas do período o estoque ficou zerado (saldo negativo). */
function acumularComFalta(valor: number, taxaHora: number, horas: number, teto: number): { valor: number; horasEmFalta: number } {
  if (taxaHora >= 0) return { valor: acumular(valor, taxaHora, horas, teto), horasEmFalta: 0 };
  const horasAteZerar = valor / -taxaHora;
  return { valor: Math.max(0, valor + taxaHora * horas), horasEmFalta: Math.max(0, horas - horasAteZerar) };
}

/**
 * Fração das tropas que fica depois de `horasEmFalta` sem o recurso: a parte que a produção sustenta fica; o
 * excedente encolhe `desercaoHora` por hora.
 */
function fracaoQueFica(producao: number, gasto: number, horasEmFalta: number): number {
  if (horasEmFalta <= 0 || gasto <= 0) return 1;
  const sustentavel = Math.min(1, Math.max(0, producao / gasto));
  return sustentavel + (1 - sustentavel) * (1 - BALANCEAMENTO.desercaoHora) ** horasEmFalta;
}

export type ResultadoAtualizacao = {
  cidade: EstadoCidade;
  /** Todas as tropas do jogador depois da deserção. */
  tropas: Exercito;
  desertores: Exercito;
};

/**
 * Avança a cidade até `agora`: soma a produção do período, respeita o armazém, desconta a comida (das tropas e da
 * população) e o soldo em ouro e aplica a deserção se a comida ou o ouro acabarem; sem comida, a população também
 * para de crescer. Chamada pelo servidor antes de qualquer comando.
 *
 * Supõe que nada muda dentro do intervalo. Se uma obra termina no meio dele, o servidor deve
 * atualizar até o fim da obra, aplicar o novo nível e depois atualizar até `agora`.
 *
 * @param tropas todas as tropas do jogador (em territórios e em marcha): todas comem.
 */
export function atualizarCidade(
  entrada: {
    cidade: EstadoCidade;
    tropas: Exercito;
    agora: number;
  } & BonusExternos,
): ResultadoAtualizacao {
  const { cidade, tropas, agora, bonusTerritorios, producaoFixaHora, populacaoExtra, bonusCrescimento = 0, bonusPopulacaoMaxima } = entrada;
  const horas = Math.max(0, (agora - cidade.atualizadoEm) / HORA_MS);
  const teto = capacidadeArmazem(cidade.predios.armazem);
  const producao = producaoHora(cidade, bonusTerritorios, producaoFixaHora);
  const consumoTropas = consumoComidaHora(tropas);
  const consumoPopulacao = consumoPopulacaoHora(cidade.populacao);
  const soldo = soldoOuroHora(tropas);

  // Comida e ouro: com saldo negativo, descobre quando o estoque zera; dali em diante falta.
  const comidaR = acumularComFalta(cidade.recursos.comida, producao.comida - consumoTropas - consumoPopulacao, horas, teto);
  const ouroR = acumularComFalta(cidade.recursos.ouro, producao.ouro - soldo, horas, teto);
  const comida = comidaR.valor;

  // Deserção: o excedente que a comida (o que sobra depois da população) ou o ouro do soldo não sustentam encolhe
  // `desercaoHora` por hora de falta. Faltando os dois, as perdas se somam.
  const fica =
    fracaoQueFica(producao.comida - consumoPopulacao, consumoTropas, comidaR.horasEmFalta) *
    fracaoQueFica(producao.ouro, soldo, ouroR.horasEmFalta);
  const tropasDepois = fica >= 1 ? tropas : mapearExercito((tipo) => Math.min(tropas[tipo], Math.round(tropas[tipo] * fica)));
  const desertores = mapearExercito((tipo) => tropas[tipo] - tropasDepois[tipo]);

  // A população só cresce enquanto há comida.
  const limite = limitePopulacaoCidade(cidade, populacaoExtra, bonusPopulacaoMaxima);
  const horasCrescendo = Math.max(0, horas - comidaR.horasEmFalta);
  const populacao = Math.max(
    0,
    acumular(cidade.populacao, crescimentoPopulacaoHora(cidade.predios.casa) * (1 + bonusCrescimento), horasCrescendo, limite) -
      totalUnidades(desertores),
  );

  return {
    cidade: {
      ...cidade,
      recursos: {
        comida,
        madeira: acumular(cidade.recursos.madeira, producao.madeira, horas, teto),
        ouro: ouroR.valor,
      },
      populacao,
      atualizadoEm: Math.max(agora, cidade.atualizadoEm),
    },
    tropas: tropasDepois,
    desertores,
  };
}

/**
 * Avança a cidade até `agora` aplicando, em ordem, as obras e os lotes de treino que terminam no
 * caminho: atualiza até cada evento, aplica (novo nível ou tropas novas, que passam a comer) e segue.
 * É a função que servidor e navegador usam para saber o estado atual da cidade.
 */
export function avancarCidade<O extends Obra, L extends LoteTreino>(
  entrada: {
    cidade: EstadoCidade;
    tropas: Exercito;
    obras?: readonly O[];
    treinos?: readonly L[];
    agora: number;
  } & BonusExternos,
): ResultadoAtualizacao & {
  /** Obras ainda na fila (os mesmos objetos recebidos, para o servidor saber os ids). */
  obras: O[];
  obrasConcluidas: O[];
  treinos: L[];
  lotesConcluidos: L[];
} {
  const { obras = [], treinos = [], agora, bonusTerritorios, producaoFixaHora, populacaoExtra, bonusCrescimento, bonusPopulacaoMaxima } =
    entrada;
  const obrasConcluidas = obras.filter((o) => o.prontoEm <= agora);
  const lotesConcluidos = treinos.filter((l) => l.prontoEm <= agora);
  const eventos = [
    ...obrasConcluidas.map((obra) => ({ em: obra.prontoEm, obra })),
    ...lotesConcluidos.map((lote) => ({ em: lote.prontoEm, lote })),
  ].sort((a, b) => a.em - b.em);

  let cidade = entrada.cidade;
  let tropas = entrada.tropas;
  let desertores = mapearExercito(() => 0);
  const avancarAte = (instante: number) => {
    const r = atualizarCidade({
      cidade,
      tropas,
      agora: instante,
      bonusTerritorios,
      producaoFixaHora,
      populacaoExtra,
      bonusCrescimento,
      bonusPopulacaoMaxima,
    });
    cidade = r.cidade;
    tropas = r.tropas;
    desertores = mapearExercito((tipo) => desertores[tipo] + r.desertores[tipo]);
  };

  for (const evento of eventos) {
    avancarAte(evento.em);
    if ('obra' in evento) {
      cidade = { ...cidade, predios: { ...cidade.predios, [evento.obra.tipo]: cidade.predios[evento.obra.tipo] + 1 } };
    } else {
      tropas = { ...tropas, [evento.lote.tipo]: tropas[evento.lote.tipo] + evento.lote.quantidade };
    }
  }
  avancarAte(agora);

  return {
    cidade,
    tropas,
    desertores,
    obras: obras.filter((o) => o.prontoEm > agora),
    obrasConcluidas,
    treinos: treinos.filter((l) => l.prontoEm > agora),
    lotesConcluidos,
  };
}

/** Habitantes que não são trabalhadores nem soldados (inclui soldados em treino em `soldados`). */
export function habitantesLivres(cidade: EstadoCidade, soldados: number): number {
  const trabalhadores = RECURSOS.reduce((soma, r) => soma + cidade.trabalhadores[r], 0);
  return Math.floor(cidade.populacao) - trabalhadores - soldados;
}

export type MotivoRecusaAlocacao = 'valor_invalido' | 'acima_das_vagas' | 'populacao_insuficiente';

/** Confere uma nova distribuição de trabalhadores. Cada habitante é trabalhador ou soldado, nunca os dois. */
export function verificarAlocacao(entrada: {
  cidade: EstadoCidade;
  alocacao: Recursos;
  /** Soldados do jogador, incluindo os em treino. */
  soldados: number;
}): Verificacao<object, MotivoRecusaAlocacao> {
  const { cidade, alocacao, soldados } = entrada;
  if (RECURSOS.some((r) => !Number.isInteger(alocacao[r]) || alocacao[r] < 0)) {
    return { ok: false, motivo: 'valor_invalido' };
  }
  const vagas = vagasTrabalho(cidade.predios);
  if (RECURSOS.some((r) => alocacao[r] > vagas[r])) return { ok: false, motivo: 'acima_das_vagas' };

  const total = RECURSOS.reduce((soma, r) => soma + alocacao[r], 0);
  if (total + soldados > Math.floor(cidade.populacao)) return { ok: false, motivo: 'populacao_insuficiente' };
  return { ok: true };
}
