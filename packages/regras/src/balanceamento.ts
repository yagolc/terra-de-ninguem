// TODOS os números de balanceamento do jogo ficam aqui. Valores provisórios até o playtest (Épico 8).
// Tempos em minutos/segundos e taxas "por hora" para facilitar a leitura; as funções convertem para ms.
import {
  CLASSES_UNIDADE,
  QUALIDADES,
  tipoDaUnidade,
  type ClasseUnidade,
  type Especialidade,
  type Qualidade,
  type Raca,
  type Recursos,
  type Terreno,
  type TipoEstrutura,
  type TipoPredio,
  type TipoUnidade,
} from './tipos.ts';

/** Efeitos de uma raça (frações: 0,1 = +10%, −0,1 = −10%). O que não aparece é zero. */
type ConfigRaca = {
  producao?: Partial<Recursos>;
  crescimento?: number;
  /** Limite de população das casas a mais (0,1 = +10%). */
  populacaoMaxima?: number;
  ataque?: number;
  defesa?: number;
  defesaPorTerreno?: Partial<Record<Terreno, number>>;
  velocidade?: number;
  carga?: number;
};

type ConfigPredio = {
  /** Custo para construir o nível 1. Os níveis seguintes multiplicam por `crescimentoCusto`. */
  custoBase: Recursos;
  /** Tempo para construir o nível 1, em minutos. Os seguintes multiplicam por `crescimentoTempo`. */
  tempoBaseMin: number;
  nivelMaximo: number;
};

type ConfigUnidade = {
  ataque: number;
  defesa: number;
  /** Léguas por hora (unidade de distância do mapa). */
  velocidade: number;
  /** Quanto de recurso cada unidade carrega num saque. */
  carga: number;
  custo: Recursos;
  tempoTreinoSeg: number;
  consumoComidaHora: number;
  /** Soldo: ouro que cada unidade custa por hora (desde a temporada 6). Sem ouro, desertam como sem comida. */
  soldoOuroHora: number;
};

/** As tropas de sempre (soldados): uma por classe. */
const UNIDADES_SOLDADO = {
  lanceiro: {
    ataque: 10, defesa: 15, velocidade: 20, carga: 20,
    custo: { comida: 30, madeira: 20, ouro: 0 }, tempoTreinoSeg: 60, consumoComidaHora: 1, soldoOuroHora: 0.3,
  },
  arqueiro: {
    ataque: 15, defesa: 10, velocidade: 20, carga: 10,
    custo: { comida: 30, madeira: 30, ouro: 5 }, tempoTreinoSeg: 90, consumoComidaHora: 1, soldoOuroHora: 0.3,
  },
  cavalaria: {
    ataque: 20, defesa: 12, velocidade: 40, carga: 40,
    custo: { comida: 60, madeira: 20, ouro: 25 }, tempoTreinoSeg: 150, consumoComidaHora: 2, soldoOuroHora: 0.6,
  },
} satisfies Record<ClasseUnidade, ConfigUnidade>;

/**
 * Qualidades das tropas (desde a temporada 6), em relação ao soldado: `forca` multiplica ataque e defesa; `custo`, a
 * comida e a madeira e o ouro do treino, mais `ouroPorUnidade`; `tempo`, o treino; `soldo`, o ouro por hora.
 * `quartelMinimo`: nível do Quartel para treinar.
 */
const QUALIDADES_TROPAS = {
  recruta: { forca: 0.6, custo: 0.4, ouroPorUnidade: 0, tempo: 1 / 3, soldo: 0.1, quartelMinimo: 1 },
  soldado: { forca: 1, custo: 1, ouroPorUnidade: 0, tempo: 1, soldo: 1, quartelMinimo: 1 },
  elite: { forca: 2.5, custo: 4, ouroPorUnidade: 60, tempo: 4, soldo: 4, quartelMinimo: 7 },
} satisfies Record<Qualidade, { forca: number; custo: number; ouroPorUnidade: number; tempo: number; soldo: number; quartelMinimo: number }>;

/** Os nove tipos de tropa: cada classe em cada qualidade. */
function unidadesComQualidades(): Record<TipoUnidade, ConfigUnidade> {
  const tipos: Partial<Record<TipoUnidade, ConfigUnidade>> = {};
  for (const classe of CLASSES_UNIDADE) {
    for (const qualidade of QUALIDADES) {
      const base = UNIDADES_SOLDADO[classe];
      const q = QUALIDADES_TROPAS[qualidade];
      tipos[tipoDaUnidade(classe, qualidade)] = {
        ...base,
        ataque: base.ataque * q.forca,
        defesa: base.defesa * q.forca,
        custo: {
          comida: Math.round(base.custo.comida * q.custo),
          madeira: Math.round(base.custo.madeira * q.custo),
          ouro: Math.round(base.custo.ouro * q.custo) + q.ouroPorUnidade,
        },
        tempoTreinoSeg: Math.round(base.tempoTreinoSeg * q.tempo),
        soldoOuroHora: Math.round(base.soldoOuroHora * q.soldo * 1000) / 1000,
      };
    }
  }
  return tipos as Record<TipoUnidade, ConfigUnidade>;
}

export const BALANCEAMENTO = {
  cidadeInicial: {
    recursos: { comida: 300, madeira: 300, ouro: 100 } satisfies Recursos,
    populacao: 10,
  },

  predios: {
    centro: { custoBase: { comida: 0, madeira: 200, ouro: 100 }, tempoBaseMin: 10, nivelMaximo: 10 },
    casa: { custoBase: { comida: 0, madeira: 60, ouro: 0 }, tempoBaseMin: 3, nivelMaximo: 10 },
    fazenda: { custoBase: { comida: 0, madeira: 50, ouro: 0 }, tempoBaseMin: 2, nivelMaximo: 10 },
    serraria: { custoBase: { comida: 20, madeira: 40, ouro: 0 }, tempoBaseMin: 2, nivelMaximo: 10 },
    mercado: { custoBase: { comida: 40, madeira: 80, ouro: 0 }, tempoBaseMin: 4, nivelMaximo: 10 },
    armazem: { custoBase: { comida: 0, madeira: 80, ouro: 0 }, tempoBaseMin: 3, nivelMaximo: 10 },
    quartel: { custoBase: { comida: 0, madeira: 120, ouro: 20 }, tempoBaseMin: 6, nivelMaximo: 10 },
    muralha: { custoBase: { comida: 0, madeira: 100, ouro: 30 }, tempoBaseMin: 5, nivelMaximo: 10 },
    pombal: { custoBase: { comida: 30, madeira: 60, ouro: 20 }, tempoBaseMin: 3, nivelMaximo: 5 },
  } satisfies Record<TipoPredio, ConfigPredio>,
  crescimentoCusto: 1.5,
  /** Obras que podem esperar na fila da cidade (feitas uma depois da outra). */
  maxObrasNaFila: 3,
  crescimentoTempo: 1.6,

  producao: {
    /** Recurso produzido por trabalhador por hora, com o prédio no nível 1. */
    porTrabalhadorHora: { comida: 12, madeira: 10, ouro: 4 } satisfies Recursos,
    /** Bônus de produção por nível acima do 1 (0,1 = +10% por nível). */
    bonusPorNivel: 0.1,
    /** Vagas de trabalhador por nível do prédio produtor. */
    trabalhadoresPorNivel: 5,
  },

  populacao: {
    limiteBase: 10,
    limitePorNivelCasa: 10,
    crescimentoBaseHora: 2,
    crescimentoPorNivelCasaHora: 0.5,
  },

  armazem: {
    /**
     * Capacidade sem armazém; cada nível multiplica por `crescimentoCapacidade` (arredondada a dezenas).
     * Cresce como os custos dos prédios, para a obra mais cara (Centro nível 10) caber no armazém máximo.
     */
    capacidadeBase: 1000,
    crescimentoCapacidade: 1.23,
    /**
     * Níveis que o Armazém pode ficar acima do Centro da Cidade (os outros prédios param no nível do Centro). Sem
     * isso, o Centro 10 (7.689 de madeira) não cabia no Armazém 9 (6.440), e o Armazém 10 pedia o Centro 10 antes:
     * ninguém chegava ao Centro 10 (relato de 18/11/2026).
     */
    niveisAcimaDoCentro: 1,
    /** Quanto de cada recurso fica fora do alcance do saque. */
    protecaoBase: 100,
    protecaoPorNivel: 100,
  },

  /** Fração por hora do excedente de tropas (o que a comida ou o ouro do soldo não sustentam) que deserta. */
  desercaoHora: 0.1,

  /**
   * Comida que cada habitante (trabalhador, soldado ou livre) come por hora, além do consumo das tropas (desde a
   * temporada 6). Sem comida, a população para de crescer e as tropas desertam.
   */
  comidaPorHabitanteHora: 0.5,

  /**
   * Câmbio no Mercado (desde a temporada 6): troca um recurso por outro dando `taxaNivel1` para receber 1 no Mercado
   * 1, melhorando em linha reta até `taxaNivel10` no Mercado 10. `minimo`: menor quantidade por troca.
   */
  cambio: {
    taxaNivel1: 3,
    taxaNivel10: 2,
    minimo: 10,
  },

  /**
   * Tropas: a classe (soldado, a de sempre) e as qualidades (desde a temporada 6) geradas a partir dela em
   * `QUALIDADES_TROPAS`: recruta ×0,6 de força, quase sem soldo, barata e rápida; elite ×2,5, cara (com ouro), lenta de
   * treinar e com soldo alto, só com o Quartel 7. Com o teto do Quartel, o jogador escolhe muitos e baratos ou poucos
   * e fortes.
   */
  unidades: unidadesComQualidades(),
  qualidades: QUALIDADES_TROPAS,

  treino: {
    /** Redução do tempo de treino por nível do quartel acima do 1. */
    reducaoPorNivelQuartel: 0.05,
    reducaoMaxima: 0.5,
    /** Lotes que podem esperar na fila do quartel (treinados um depois do outro). */
    maxLotesNaFila: 5,
    /**
     * Teto do exército pelo Quartel (desde a temporada 6): `vagasBase` + `vagasPorNivel` × nível (Q1 30, Q5 54, Q10 84).
     * Contam as tropas paradas, em marcha e em treino; milícias, Guarda Real e herói não. O limite real é o menor entre
     * isso e a população. Com a base 24, o Quartel 1 já conquista o vizinho bárbaro típico.
     */
    vagasBase: 24,
    vagasPorNivel: 6,
  },

  batalha: {
    /** Multiplicador de dano contra o tipo que a unidade vence (triângulo de vantagens). */
    multiplicadorVantagem: 2,
    /** Variação aleatória máxima da força do atacante (0,1 = ±10%). */
    sorteMaxima: 0.1,
    bonusMuralhaPorNivel: 0.08,
    bonusMontanha: 0.25,
    bonusFlorestaArqueiro: 0.3,
    /** Fração perdida pelo vencedor = (força menor / força maior) ^ expoente. */
    expoentePerdasVencedor: 1.5,
    /** Fração do exército perdida por quem perde a batalha. */
    perdaPerdedor: 0.7,
    /** Força de ataque mínima, em múltiplos da defesa, para conquistar um território. */
    margemConquista: 1.5,
  },

  saque: {
    /** Fração máxima do estoque desprotegido que um saque leva. */
    maximoDoDesprotegido: 0.3,
  },

  temporada: {
    /** Prazo para alguém cumprir o objetivo; depois vence quem tiver mais pontos. */
    duracaoDias: 21,
  },

  /** Salas: partidas em paralelo (desde a temporada 6). A Sala principal usa `temporada.duracaoDias`. */
  salas: {
    /** Partidas em andamento por jogador, contando a Sala principal. */
    partidasPorJogador: 3,
    /**
     * Mundos que um jogador (fora o organizador) pode ter criados e não arquivados ao mesmo tempo (desde 03/12/2026,
     * qualquer jogador cria o próprio mundo e cuida dele).
     */
    criadasPorJogador: 2,
    nomeMaximo: 40,
    jogadoresMinimo: 2,
    duracaoMinimaDias: 3,
    duracaoMaximaDias: 42,
  },

  objetivos: {
    /** "Dominar mais da metade do mapa": fração dos territórios. */
    fracaoMetadeDoMapa: 0.55,
    /** "Fronteiras de ferro": territórios com a guarnição mínima em cada (no total, até 2/3 da população máxima das casas). */
    territoriosDefendidos: 10,
    guarnicaoMinima: 7,
    /**
     * "Senhor das vilas" (substitui "população" desde a temporada 4): esta fração das vilas do mapa, arredondada
     * para cima, todas no nível máximo (4 de 8 com 8 jogadores, 3 de 6 com 6).
     */
    fracaoVilas: 0.5,
    /** "Duas regiões": soma dos territórios da dupla entre essas frações do mapa. */
    duplaDeRegioesMin: 0.33,
    duplaDeRegioesMax: 0.5,
    /** "Senhor da guerra": batalhas vencidas contra jogadores (atacando ou defendendo). 35 desde a temporada 6. */
    vitoriasContraJogadores: 35,
    /**
     * Desde a temporada 6, todo objetivo sorteado exige também o Centro da Cidade neste nível (ninguém vence nos
     * primeiros dias), e o "senhor da guerra" exige o Quartel neste nível. Cartas antigas não exigem.
     */
    centroExigido: 10,
    quartelSenhorDaGuerra: 10,
    /** A partir desta temporada valem as exigências e as 35 vitórias; antes (quem entra atrasado na 5), as 50 sem prédios. */
    exigenciasDesdeTemporada: 6,
    vitoriasAntesDasExigencias: 50,
    /** "Mestre construtor": quantos prédios da cidade no nível pedido (o Centro tem de chegar lá primeiro). */
    mestreConstrutorPredios: 3,
    mestreConstrutorNivel: 10,
    /** "Tesouro do reino": ouro guardado (pede Armazém nível 10, o máximo). */
    ouroGuardado: 7500,
    /** "Monopólio comercial": horas seguidas com todas as cidades livres. */
    monopolioHoras: 12,
    /**
     * Quem cumpre o objetivo secreto vence se o mantiver cumprido por estas horas seguidas (desde a temporada 5). O
     * relógio é público (o tipo do objetivo continua secreto) e, enquanto ele corre, o jogador fica sem escudo.
     */
    segurarHoras: 4,
    /** "Velha rixa": territórios diferentes conquistados de jogadores da raça rival. */
    rixaTerritorios: 10,
    /** "Velha rixa" só mira raças de vizinhos: jogadores com a cidade a até tantas fronteiras (desde a temporada 5). */
    rixaDistanciaMaxima: 4,
    /**
     * "Duas regiões": a região vizinha da cidade precisa começar a pelo menos tantas fronteiras dela e ter a cidade
     * inicial de outro jogador (desde a temporada 5), para não sair uma dupla fácil demais.
     */
    vizinhaDistanciaMinima: 2,
  },

  pontos: {
    porTerritorio: 10,
    porHabitante: 1,
    porVitoria: 5,
  },

  protecoes: {
    /** Começo de temporada sem ataques entre jogadores (neutros podem ser atacados). */
    inicianteHoras: 48,
    /** Escudo de quem perde um território ou tem a cidade saqueada (`defensorGanhaEscudo`). Atacar alguém quebra o próprio escudo. */
    escudoHoras: 8,
  },

  marcha: {
    duracaoMinimaMin: 10,
  },

  /** Pombos-correio: cartas entre jogadores, que voam da cidade de um à do outro, e propostas de pacto. */
  pombos: {
    /** Léguas por hora com o Pombal no nível 1 (a cavalaria anda 40). */
    velocidade: 60,
    /** Velocidade a mais por nível do Pombal acima do 1 (0,25 = +25% por nível). */
    bonusVelocidadePorNivel: 0.25,
    /** Cartas voando ao mesmo tempo por nível do Pombal. */
    pombosPorNivel: 2,
    duracaoMinimaMin: 2,
    /** Letras de uma carta (a tabela `cartas` tem o mesmo `check`). */
    tamanhoTexto: 1300,
    /** Pacto de não agressão: dura de 1 a 12 horas desde o aceite; a proposta pode ser respondida por algumas horas depois de chegar. */
    pacto: { horasMinimas: 1, horasMaximas: 12, validadePropostaHoras: 6 },
    /**
     * Ordens a um exército em marcha (desde a temporada 6): o pombo sai da cidade e persegue a marcha; se a alcança
     * antes da chegada, o exército recua (Pombal a partir de `recuarDesdeNivel`) ou desvia para um vizinho do destino
     * (a partir de `desviarDesdeNivel`). Ocupa um pombo até entregar, como uma carta.
     */
    ordens: { recuarDesdeNivel: 1, desviarDesdeNivel: 3 },
  },

  /**
   * Acordo comercial (desde a temporada 6): proposto por carta, dura de `horasMinimas` a `horasMaximas` desde o aceite e
   * dá aos dois parceiros ouro por hora: `rendaBase` + `rendaPorLegua` × distância entre as cidades, até `rendaMaxima`
   * (rota longa rende mais). Só rende enquanto houver rota de uma cidade à outra passando só por terras dos dois; é
   * público e acaba se um atacar o outro. Cada jogador tem no máximo `acordosMaximos` ao mesmo tempo.
   */
  comercio: {
    horasMinimas: 12,
    horasMaximas: 72,
    rendaBase: 6,
    rendaPorLegua: 0.15,
    rendaMaxima: 20,
    acordosMaximos: 2,
  },

  /**
   * Caravanas (desde a temporada 6): mandar recursos a outro jogador. Saem da cidade e andam até a cidade dele a
   * `velocidade` léguas por hora; chega `1 − taxa` do que saiu (limitado ao armazém de quem recebe). Pedem o Mercado e
   * no máximo `emCaminhoMaximo` ao mesmo tempo. Servem para tributo, comprar paz, ajudar aliado, pagar resgate.
   */
  caravana: { velocidade: 15, taxa: 0.1, minimo: 10, emCaminhoMaximo: 2, duracaoMinimaMin: 10 },

  /** Estruturas dos territórios: pagas com comida e ouro, uma por território, destruídas se o território for conquistado. */
  estruturas: {
    torre: { custo: { comida: 80, madeira: 0, ouro: 40 }, tempoMin: 20 },
    palicada: { custo: { comida: 150, madeira: 0, ouro: 60 }, tempoMin: 30 },
    entreposto: { custo: { comida: 120, madeira: 0, ouro: 50 }, tempoMin: 30 },
    // Recruta tropas direto na frente de batalha: caro de propósito (desde a temporada 5).
    acampamento: { custo: { comida: 300, madeira: 400, ouro: 200 }, tempoMin: 120 },
  } satisfies Record<TipoEstrutura, { custo: Recursos; tempoMin: number }>,
  /**
   * Acampamento militar: só em território conquistado (nunca na cidade principal) e no máximo tantos por jogador.
   * O Quartel da cidade treina e as tropas ficam prontas lá; os soldados saem da população da cidade como sempre.
   */
  acampamento: { maximoPorJogador: 1 },
  /** Bônus de defesa da paliçada no território dela (soma com a muralha na cidade). */
  bonusPalicada: 0.2,
  /**
   * Estrada: à parte da estrutura do território (dá para ter as duas), visível para todos e destruída na conquista.
   * Marcha de movimento entre dois territórios próprios com estrada pronta (saída e chegada) anda mais rápido.
   */
  estrada: { custo: { comida: 0, madeira: 150, ouro: 30 }, tempoMin: 30, multiplicadorVelocidade: 2 },
  /** O entreposto multiplica o bônus de produção do terreno (2 = +10% vira +20%). */
  multiplicadorEntreposto: 2,

  /** Povoados (vilas e cidades livres): posicionados pelo gerador de mapa, um por território no máximo. */
  povoados: {
    /** Fração dos territórios (fora cidades iniciais e cidades livres) que ganham uma vila. */
    fracaoVilas: 0.3,
    /** Cidades livres no mapa: metade do número de jogadores, arredondada, e no mínimo 3 (4 com 7 ou 8 jogadores). */
    cidadesLivresMinimo: 3,
    cidadesLivresPorJogador: 0.5,
    /** Horas até um povoado tomado de outro jogador passar a dar bônus ao novo dono. */
    lealdadeHoras: 24,
    vila: {
      /** Estoque cheio de uma vila neutra; o saque leva o que couber na carga e ele volta a encher aos poucos. */
      estoque: { comida: 300, madeira: 300, ouro: 120 },
      horasParaEncher: 8,
      nivelMaximo: 3,
      /** População máxima a mais na cidade do dono, por nível da vila. */
      populacaoPorNivel: 5,
      /** Custo de levar a vila a um nível, multiplicado pelo nível (a primeira conquista já dá o nível 1). */
      custoPorNivel: { comida: 0, madeira: 150, ouro: 50 },
      /** Parte do que foi investido nos níveis que leva quem saqueia a vila de outro jogador (ela volta ao nível 0). */
      fracaoSaqueInvestido: 0.5,
      /** Guarda da vila neutra, em múltiplos dos bárbaros daquela distância. */
      guarda: 0.5,
    },
    cidadeLivre: {
      ouroHora: 60,
      guarda: 3,
      /** Muralha própria: vale para quem estiver defendendo, bárbaros ou jogador. */
      bonusDefesa: 0.3,
      /**
       * Lanceiros de milícia que juram lealdade a quem conquista a cidade livre pela primeira vez. Ficam lá
       * defendendo, sem ocupar população nem comer; não marcham e se dispersam se a cidade for tomada.
       */
      milicia: 5,
    },
  },

  /** Heróis: um por jogador na temporada, com nome e especialidade; o ouro do treino é o ralo da economia. */
  herois: {
    /** Recrutar custa um pouco de cada recurso (até a temporada 5, 300 de ouro). */
    custoRecrutar: { comida: 150, madeira: 100, ouro: 100 },
    nivelQuartelMinimo: 1,
    nivelMaximo: 10,
    /**
     * Cavaleiros (desde a temporada 6): mais de um herói por jogador, para comandar frentes diferentes. Cada número da
     * lista é o nível do Quartel que libera mais um (1 herói no Quartel 1, 2 no 5, 3 no 9). Cada um ocupa 1 de
     * população e tem nível, pontos e experiência próprios.
     */
    quartelPorHeroi: [1, 5, 9],
    /**
     * Herói por pontos (desde a temporada 6): começa sem bônus e cada nível acima do 1 dá um ponto para um atributo,
     * até `pontosMaximosPorAtributo` em cada. Bônus por ponto: ataque (nas marchas em que ele vai), defesa (no território
     * onde está), velocidade (marchas), carga (saque) e administração (produção e crescimento na cidade; noutro
     * território, `multiplicadorIntendenteTerritorio` vezes, só no recurso dele).
     */
    bonusPorPonto: { comandante: 0.04, castelao: 0.05, desbravador: 0.05, saqueador: 0.05, intendente: 0.03 } satisfies Record<
      Especialidade,
      number
    >,
    pontosMaximosPorAtributo: 5,
    /** Treino para o nível n: cada recurso = base × crescimento^(n−2); tempo = minutosBase × crescimentoTempo^(n−2). */
    treino: { base: { comida: 150, madeira: 150, ouro: 80 }, crescimento: 1.4, minutosBase: 60, crescimentoTempo: 1.3 },
    /** Trocar os pontos: custa isto e deixa o herói treinando por `horas`. */
    redistribuir: { custo: { comida: 200, madeira: 200, ouro: 100 }, horas: 2 },
    /**
     * Experiência de batalha: 1 por inimigo abatido, mais `porVitoriaJogador` vencendo um jogador ou `porVitoriaBarbaro`
     * vencendo bárbaros e hordas. Sobe um nível de graça a cada `experienciaPorNivel` × nível atual (o treino é o
     * caminho seguro; a guerra, o arriscado).
     */
    experiencia: { porVitoriaJogador: 5, porVitoriaBarbaro: 2, experienciaPorNivel: 10 },
    /** Horas fora de combate depois de perder uma batalha (ele nunca morre). */
    feridoHoras: 6,
    /** A administração fora da cidade rende este múltiplo do bônus, só no recurso daquele território. */
    multiplicadorIntendenteTerritorio: 2,
    nomeMinimo: 2,
    nomeMaximo: 20,
  },

  /** Raças: vantagem e desvantagem pequenas; somam com o herói. */
  racas: {
    humano: { crescimento: 0.2, populacaoMaxima: 0.1 },
    elfo: { producao: { madeira: 0.2 }, defesaPorTerreno: { floresta: 0.2 }, crescimento: -0.1 },
    orc: { ataque: 0.1, carga: 0.1, defesa: -0.1 },
    anao: { producao: { ouro: 0.15 }, defesaPorTerreno: { montanha: 0.2 }, velocidade: -0.15 },
  } satisfies Record<Raca, ConfigRaca>,

  /**
   * Hordas bárbaras: uma a cada `intervaloHoras`, a partir do fim da proteção de iniciante, contra um dos
   * `primeirosDoPlacar`. Todos a veem `avisoHoras` antes de chegar. Começa pequena e cresce a cada horda.
   */
  hordas: {
    intervaloHoras: 24,
    avisoHoras: 6,
    primeirosDoPlacar: 3,
    unidadesBase: 5,
    unidadesPorHorda: 5,
    variacao: 0.1,
    ouroBase: 60,
    ouroPorHorda: 30,
  },

  /** Recompensa de cada missão de início (ver `missoes.ts`): um empurrão nos primeiros dias. */
  missoes: {
    casa_2: { comida: 50, madeira: 100, ouro: 0 },
    quartel: { comida: 100, madeira: 100, ouro: 0 },
    soldados_5: { comida: 150, madeira: 100, ouro: 0 },
    batedor: { comida: 0, madeira: 0, ouro: 60 },
    primeiro_territorio: { comida: 200, madeira: 200, ouro: 50 },
    armazem_3: { comida: 0, madeira: 200, ouro: 0 },
    construcao: { comida: 100, madeira: 0, ouro: 50 },
    heroi: { comida: 0, madeira: 0, ouro: 150 },
  },

  /**
   * Milícia local (desde a temporada 6): todo território de jogador, menos a cidade principal, tem lanceiros que
   * defendem fora da população (não comem, não marcham). Começa com `inicial` na conquista e ganha 1 a cada
   * `horasPorLanceiro` de posse, até `maximo`; perdas numa batalha baixam o número e o relógio recomeça dali.
   * Some quando o território muda de dono (o novo dono começa do `inicial`). Território vazio não sai de graça.
   */
  miliciaLocal: {
    inicial: 3,
    maximo: 8,
    horasPorLanceiro: 6,
  },

  /**
   * Cerco (desde a temporada 6): quem é atacado por `atacantesMinimos` jogadores diferentes em `janelaHoras` fica
   * sitiado por `duracaoHoras` (contadas do último ataque que completou o cerco), com `bonusDefesa` a mais em todas as
   * defesas, à vista de todos no mapa. Não impede a guerra; só tira a vantagem de bater junto num só. Quem está
   * segurando o objetivo cumprido não entra em cerco (como não ganha escudo).
   */
  cerco: {
    atacantesMinimos: 2,
    janelaHoras: 12,
    duracaoHoras: 12,
    bonusDefesa: 0.2,
  },

  /**
   * Eventos globais (desde a temporada 6): iguais para todos, anunciados `avisoHoras` antes. O primeiro começa no dia
   * `primeiroDia` da temporada e os outros a cada `intervaloDias`, até `quantos`; cada um dura `duracaoHoras`. Sorteados
   * sem repetir pela temporada (mesma semente no servidor e no site). Não ferem o pilar da sorte: valem para todos e
   * todos sabem antes.
   */
  eventos: {
    primeiroDia: 7,
    intervaloDias: 7,
    quantos: 2,
    duracaoHoras: 48,
    avisoHoras: 24,
    efeitos: {
      colheita: { producao: { comida: 0.25 } },
      febre_do_ouro: { producao: { ouro: 0.25 } },
      peste: { crescimento: -0.5 },
      inverno: { velocidade: -0.25 },
    },
  },

  /** Herdeiro do trono: o vencedor da temporada anterior começa protegido, mas vira alvo. */
  herdeiro: {
    /** Lanceiros na cidade dele, fora da população: não comem, não marcham e não voltam se morrerem. */
    guardaReal: 10,
    /** Pontos a mais no placar por batalha vencida contra o herdeiro (a vitória normal já vale `pontos.porVitoria`). */
    pontosPorVitoria: 10,
  },

  /**
   * Loja de gemas: só se ganha gema comprando (Pix, 1 gema = `reaisPorGema` reais). Terminar a obra que está sendo
   * feita na hora custa `precoBase` gemas e dobra a cada uso na mesma temporada (2, 4, 8, 16…); a temporada nova
   * volta ao preço base. Não vale para níveis acima de `nivelMaximoTerminar` nem para os prédios de
   * `prediosProibidos` (não compra objetivo nem defesa de última hora).
   */
  loja: {
    reaisPorGema: 1,
    /** Pacotes de gemas à venda. */
    pacotes: [2, 4, 8, 16, 32],
    terminarObra: {
      precoBase: 2,
      nivelMaximo: 7,
      prediosProibidos: ['muralha'] as readonly TipoPredio[],
    },
    /** Pedidos de gemas esperando o Pix ser conferido, por jogador. */
    pedidosPendentesMaximo: 3,
    /**
     * Itens da loja. `permanente`: comprado uma vez, vale em todas as temporadas (o `titulo` é um por título).
     * `temporada`: vale até a temporada acabar e pode ser comprado de novo na próxima.
     */
    itens: {
      bandeiras_exclusivas: { preco: 10, escopo: 'permanente' },
      titulo: { preco: 5, escopo: 'permanente' },
      cor_ouro: { preco: 8, escopo: 'permanente' },
      cor_prata: { preco: 8, escopo: 'permanente' },
      destaque_cidade: { preco: 5, escopo: 'temporada' },
      // Nome na Crônica: o jogador aparece no capítulo desta temporada (escrito à mão pelo organizador).
      cronica: { preco: 10, escopo: 'temporada' },
      // Pet da cidade: um item por bicho (variante); o preço de cada um está em `pets.precos`.
      pet: { preco: 8, escopo: 'permanente' },
    },
    /** Tamanho máximo do pedido de quem compra a Crônica (como quer ser lembrado). */
    pedidoCronicaMaximo: 200,
    /**
     * Arauto: mensagem pública no alto do mapa por `duracaoHoras`. Um por jogador no ar; o preço dobra a cada
     * arauto do jogador na temporada (3, 6, 12…).
     */
    arauto: { precoBase: 3, duracaoHoras: 24, tamanhoMaximo: 140 },
    /** Presentear gemas a outro jogador: sem taxa, até este tanto por presente. */
    presenteMaximo: 100,
  },

  /**
   * Pets da cidade (comprados na loja, só visuais). Um saque vencedor contra a cidade leva o pet que mora lá; o dono
   * recupera saqueando a cidade de quem levou, pagando o resgate em ouro que o sequestrador pedir, ou na temporada nova.
   */
  pets: {
    precos: { lobo: 8, corvo: 8, gato: 8, urso: 8, falcao: 8, dragao: 15 },
    /** Resgate em ouro que o sequestrador pode pedir. */
    resgateMaximo: 5000,
  },

  /** Feedback (bugs e sugestões): tamanho dos campos e limite de envios por jogador. */
  reportes: {
    tituloMinimo: 5,
    tituloMaximo: 80,
    textoMaximo: 2000,
    respostaMaxima: 1000,
    porHora: 5,
  },

  reconhecimento: {
    /** Custo de mandar um batedor. */
    custoOuro: 20,
    /** Léguas por hora (o batedor vai a cavalo). */
    velocidade: 40,
    duracaoMinimaMin: 5,
  },

  mapa: {
    /** Tamanho do mapa em léguas (mesma unidade da velocidade das tropas). */
    largura: 60,
    altura: 40,
    /** Até esse número de territórios o mapa tem largura × altura; acima, a área cresce junto, e cada território mantém o tamanho. */
    territoriosNoTamanhoBase: 30,
    jogadoresMaximo: 8,
    territoriosBase: 6,
    territoriosPorJogador: 6,
    /**
     * Rios e cordilheiras: esta fração das fronteiras entre regiões vira barreira (não dá para atravessar). O mapa
     * continua todo ligado e nenhum território fica com menos de `vizinhosMinimos` vizinhos.
     */
    barreiras: { fracaoEntreRegioes: 0.5, vizinhosMinimos: 2 },
    /** Com pelo menos esse número de territórios, o mapa tem 6 regiões; abaixo, 5. */
    territoriosPara6Regioes: 24,
    /** Bônus de produção de cada território no recurso ligado ao terreno (0,2 = +20%; era 10% até a temporada 5). */
    bonusTerritorio: 0.2,
    /** Chance de um território seguir o terreno predominante da região. */
    chanceTerrenoDaRegiao: 0.6,
    pesosTerreno: { planicie: 0.5, floresta: 0.3, montanha: 0.2 },
    /** Mapas candidatos gerados para escolher o mais equilibrado. */
    tentativas: 25,
  },

  /** Guarnição bárbara dos territórios neutros: mais forte quanto mais longe das cidades. */
  barbaros: {
    unidadesBase: 8,
    unidadesPorDistancia: 6,
    variacao: 0.3,
  },

  /**
   * Jogador que some: depois de `diasParaAusente` sem abrir o jogo ele fica 💤 Ausente e, a cada
   * `horasEntreRebelioes`, um território dele (o mais longe da cidade primeiro) se rebela e vira neutro. A guarnição
   * rebelde é a maior entre as tropas que ele deixou ali e uma fração do exército médio dos jogadores ativos
   * (acompanha o ritmo da temporada), nunca abaixo de `guarnicaoMinima`. A cidade principal nunca se rebela.
   * Quem volta ganha um escudo de `escudoRetornoHoras`; o aviso no celular sai `avisoHorasAntes` antes de ficar ausente.
   */
  ausencia: {
    diasParaAusente: 3,
    horasEntreRebelioes: 12,
    fracaoExercitoMedio: 0.4,
    guarnicaoMinima: 20,
    composicao: { lanceiro: 0.45, arqueiro: 0.35, cavalaria: 0.2 },
    escudoRetornoHoras: 12,
    avisoHorasAntes: 24,
  },
} as const;
