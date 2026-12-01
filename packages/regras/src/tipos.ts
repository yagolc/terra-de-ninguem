export const RECURSOS = ['comida', 'madeira', 'ouro'] as const;
export type Recurso = (typeof RECURSOS)[number];
export type Recursos = Record<Recurso, number>;

/** Classes de tropa: o triângulo de vantagens é entre elas (lanceiro vence cavalaria, que vence arqueiro, que vence lanceiro). */
export const CLASSES_UNIDADE = ['lanceiro', 'arqueiro', 'cavalaria'] as const;
export type ClasseUnidade = (typeof CLASSES_UNIDADE)[number];

/** Qualidade da tropa (desde a temporada 6): recruta barata e fraca, soldado (a de sempre) e elite cara e forte. */
export const QUALIDADES = ['recruta', 'soldado', 'elite'] as const;
export type Qualidade = (typeof QUALIDADES)[number];

/**
 * Tipos de tropa: cada classe em cada qualidade. O soldado leva só o nome da classe (são as tropas de antes da
 * temporada 6, e as colunas do banco têm esses nomes); recruta e elite levam o sufixo.
 */
export const TIPOS_UNIDADE = [
  'lanceiro',
  'arqueiro',
  'cavalaria',
  'lanceiro_recruta',
  'arqueiro_recruta',
  'cavalaria_recruta',
  'lanceiro_elite',
  'arqueiro_elite',
  'cavalaria_elite',
] as const;
export type TipoUnidade = (typeof TIPOS_UNIDADE)[number];

/** A classe do tipo (para o triângulo de vantagens e o bônus de terreno). */
export function classeDaUnidade(tipo: TipoUnidade): ClasseUnidade {
  return tipo.split('_')[0] as ClasseUnidade;
}

/** A qualidade do tipo. */
export function qualidadeDaUnidade(tipo: TipoUnidade): Qualidade {
  return tipo.endsWith('_recruta') ? 'recruta' : tipo.endsWith('_elite') ? 'elite' : 'soldado';
}

/** O tipo de tropa de uma classe numa qualidade. */
export function tipoDaUnidade(classe: ClasseUnidade, qualidade: Qualidade): TipoUnidade {
  return (qualidade === 'soldado' ? classe : `${classe}_${qualidade}`) as TipoUnidade;
}
/** Quantidade de unidades por tipo. */
export type Exercito = Record<TipoUnidade, number>;

export const TIPOS_PREDIO = ['centro', 'casa', 'fazenda', 'serraria', 'mercado', 'armazem', 'quartel', 'muralha', 'pombal'] as const;
export type TipoPredio = (typeof TIPOS_PREDIO)[number];
/** Nível de cada prédio da cidade; 0 = ainda não construído. */
export type NiveisPredios = Record<TipoPredio, number>;

/** Estruturas que se constroem nos territórios (uma por território). */
export const TIPOS_ESTRUTURA = ['torre', 'palicada', 'entreposto', 'acampamento'] as const;
export type TipoEstrutura = (typeof TIPOS_ESTRUTURA)[number];

/** Povoados neutros dentro de territórios: vilas (pequenas, várias) e cidades livres (grandes, poucas). */
export const TIPOS_POVOADO = ['vila', 'cidade_livre'] as const;
export type TipoPovoado = (typeof TIPOS_POVOADO)[number];

/**
 * Atributos do herói (desde a temporada 6, cada nível dá um ponto para distribuir entre eles). Os nomes vêm das antigas
 * especialidades: comandante = ataque, castelão = defesa, desbravador = velocidade, saqueador = carga, intendente =
 * administração (produção e crescimento).
 */
export const TIPOS_ESPECIALIDADE = ['comandante', 'castelao', 'desbravador', 'saqueador', 'intendente'] as const;
export type Especialidade = (typeof TIPOS_ESPECIALIDADE)[number];

/** Raças dos jogadores (escolhidas ao fundar a cidade, a cada temporada). */
export const TIPOS_RACA = ['humano', 'elfo', 'orc', 'anao'] as const;
export type Raca = (typeof TIPOS_RACA)[number];

export const TERRENOS = ['planicie', 'floresta', 'montanha'] as const;
export type Terreno = (typeof TERRENOS)[number];

export type Ponto = { x: number; y: number };

/** Estado econômico de uma cidade, como fica gravado no banco. */
export type EstadoCidade = {
  recursos: Recursos;
  /** Habitantes totais (trabalhadores + soldados + livres). Pode ser fracionário: cresce aos poucos. */
  populacao: number;
  /** Trabalhadores alocados em cada recurso (fazenda, serraria, mercado). */
  trabalhadores: Recursos;
  predios: NiveisPredios;
  /** Instante (ms desde a época) até onde a produção já foi calculada. */
  atualizadoEm: number;
};

/** Obra na fila: o prédio `tipo` sobe um nível em `prontoEm` (ms). As obras são feitas uma depois da outra. */
export type Obra = { tipo: TipoPredio; prontoEm: number };

/** Lote de tropas em treino: entra no exército em `prontoEm` (ms). */
export type LoteTreino = { tipo: TipoUnidade; quantidade: number; prontoEm: number };

/** Resultado de uma validação: ok com dados extras, ou o motivo da recusa. */
export type Verificacao<Dados, Motivo extends string> = ({ ok: true } & Dados) | { ok: false; motivo: Motivo };
