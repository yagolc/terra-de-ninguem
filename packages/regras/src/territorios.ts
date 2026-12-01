// Funções sobre o grafo de territórios (quem é vizinho de quem). Genéricas no tipo do id:
// o gerador usa índices; o servidor usa os uuids do banco.
import { BALANCEAMENTO } from './balanceamento.ts';
import type { Recurso, Recursos, Terreno } from './tipos.ts';
import { recursos } from './util.ts';

/** Recurso que cada terreno bonifica. */
export const BONUS_DO_TERRENO: Record<Terreno, Recurso> = {
  planicie: 'comida',
  floresta: 'madeira',
  montanha: 'ouro',
};

/**
 * Soma o bônus de produção dos territórios de um jogador (um item por território). `comEntreposto` lista o
 * recurso dos territórios que têm entreposto pronto: o bônus deles é multiplicado.
 */
export function bonusDeTerritorios(bonusDeCada: Recurso[], comEntreposto: Recurso[] = []): Recursos {
  const total = recursos();
  for (const r of bonusDeCada) total[r] += BALANCEAMENTO.mapa.bonusTerritorio;
  for (const r of comEntreposto) total[r] += BALANCEAMENTO.mapa.bonusTerritorio * (BALANCEAMENTO.multiplicadorEntreposto - 1);
  return total;
}

export function grafoDeFronteiras<Id>(fronteiras: readonly (readonly [Id, Id])[]): Map<Id, Id[]> {
  const grafo = new Map<Id, Id[]>();
  for (const [a, b] of fronteiras) {
    grafo.set(a, [...(grafo.get(a) ?? []), b]);
    grafo.set(b, [...(grafo.get(b) ?? []), a]);
  }
  return grafo;
}

/** Distância em número de fronteiras de qualquer origem até cada território alcançável. */
export function distanciasNoGrafo<Id>(grafo: Map<Id, Id[]>, origens: Iterable<Id>): Map<Id, number> {
  const distancia = new Map<Id, number>();
  let fila: Id[] = [];
  for (const o of origens) {
    distancia.set(o, 0);
    fila.push(o);
  }
  while (fila.length > 0) {
    const proxima: Id[] = [];
    for (const atual of fila) {
      for (const vizinho of grafo.get(atual) ?? []) {
        if (distancia.has(vizinho)) continue;
        distancia.set(vizinho, distancia.get(atual)! + 1);
        proxima.push(vizinho);
      }
    }
    fila = proxima;
  }
  return distancia;
}

/**
 * Território para quem entra com a temporada já começada: entre os livres (sem dono e sem reserva),
 * o mais distante de qualquer território ocupado ou reservado. `null` se não sobrar nenhum.
 */
export function escolherTerritorioLivre<Id>(entrada: {
  todos: readonly Id[];
  grafo: Map<Id, Id[]>;
  ocupadosOuReservados: ReadonlySet<Id>;
}): Id | null {
  const { todos, grafo, ocupadosOuReservados } = entrada;
  const livres = todos.filter((id) => !ocupadosOuReservados.has(id));
  if (livres.length === 0) return null;
  if (ocupadosOuReservados.size === 0) return livres[0] as Id;

  const distancia = distanciasNoGrafo(grafo, ocupadosOuReservados);
  let melhor = livres[0] as Id;
  for (const id of livres) {
    if ((distancia.get(id) ?? Infinity) > (distancia.get(melhor) ?? Infinity)) melhor = id;
  }
  return melhor;
}

/** Territórios alcançados a partir da origem andando só pelos permitidos (a origem conta). */
function alcancaveis<Id>(grafo: Map<Id, Id[]>, origem: Id, permitido: (id: Id) => boolean): Set<Id> {
  const visitados = new Set<Id>([origem]);
  const fila = [origem];
  while (fila.length > 0) {
    const atual = fila.pop()!;
    for (const vizinho of grafo.get(atual) ?? []) {
      if (permitido(vizinho) && !visitados.has(vizinho)) {
        visitados.add(vizinho);
        fila.push(vizinho);
      }
    }
  }
  return visitados;
}

/**
 * A origem chega ao destino andando só por territórios do jogador (sem atravessar terra alheia)?
 * Usado para mover tropas entre territórios próprios. `corredor`: territórios de quem deu acesso militar ao
 * jogador, por onde as tropas também podem passar (origem e destino continuam tendo de ser do jogador).
 */
export function ligadosPorTerritoriosProprios<Id>(entrada: {
  grafo: Map<Id, Id[]>;
  origem: Id;
  destino: Id;
  proprios: ReadonlySet<Id>;
  corredor?: ReadonlySet<Id>;
}): boolean {
  const { grafo, origem, destino, proprios, corredor } = entrada;
  if (!proprios.has(origem) || !proprios.has(destino)) return false;
  return alcancaveis(grafo, origem, (id) => proprios.has(id) || !!corredor?.has(id)).has(destino);
}

/**
 * Um ataque (ou batedor) que sai da origem alcança o alvo? Sem acesso militar, só se o alvo faz fronteira com a
 * origem. Com acesso, também se as tropas, andando só por terras do jogador e do `corredor` (territórios de quem
 * deu o acesso, menos os do dono do alvo), chegam a um território do corredor que faz fronteira com o alvo.
 */
export function alcancaOAlvo<Id>(entrada: {
  grafo: Map<Id, Id[]>;
  origem: Id;
  alvo: Id;
  proprios: ReadonlySet<Id>;
  corredor: ReadonlySet<Id>;
}): boolean {
  const { grafo, origem, alvo, proprios, corredor } = entrada;
  if (!proprios.has(origem) || proprios.has(alvo)) return false;
  const vizinhosDoAlvo = grafo.get(alvo) ?? [];
  if (vizinhosDoAlvo.includes(origem)) return true;
  if (corredor.size === 0) return false;
  const caminho = alcancaveis(grafo, origem, (id) => id !== alvo && (proprios.has(id) || corredor.has(id)));
  return vizinhosDoAlvo.some((v) => corredor.has(v) && caminho.has(v));
}

/**
 * Um reforço que sai da origem (território do jogador) chega ao território do aliado? Só se o destino é de quem deu
 * acesso militar (está no `corredor`) e há caminho por terras do jogador e do corredor.
 */
export function alcancaOReforco<Id>(entrada: {
  grafo: Map<Id, Id[]>;
  origem: Id;
  destino: Id;
  proprios: ReadonlySet<Id>;
  corredor: ReadonlySet<Id>;
}): boolean {
  const { grafo, origem, destino, proprios, corredor } = entrada;
  if (!proprios.has(origem) || !corredor.has(destino)) return false;
  return alcancaveis(grafo, origem, (id) => proprios.has(id) || corredor.has(id)).has(destino);
}

/**
 * Rota comercial: dá para ir da cidade de um parceiro à do outro passando só por territórios dos dois (de um ou de
 * outro)? Neutros, bárbaros, terras de terceiros, rios e cordilheiras (fora do grafo) cortam a rota.
 */
export function rotaComercial<Id>(entrada: { grafo: Map<Id, Id[]>; cidadeA: Id; cidadeB: Id; terras: ReadonlySet<Id> }): boolean {
  const { grafo, cidadeA, cidadeB, terras } = entrada;
  if (!terras.has(cidadeA) || !terras.has(cidadeB)) return false;
  return alcancaveis(grafo, cidadeA, (id) => terras.has(id)).has(cidadeB);
}

/**
 * Cores dos jogadores no mapa: bem diferentes entre si e do marrom dos territórios neutros. As 8 primeiras são as
 * que a temporada distribui; as outras só aparecem quando alguém escolhe no perfil.
 */
export const CORES_JOGADORES = [
  '#e74c3c',
  '#3498db',
  '#2ecc71',
  '#f39c12',
  '#9b59b6',
  '#1abc9c',
  '#e84393',
  '#f1c40f',
  '#f5f5f5',
  '#3f51b5',
  '#a3e635',
] as const;

/** Primeira cor da paleta que nenhum outro jogador da temporada usa (se todas estiverem em uso, repete). */
export function escolherCor(usadas: readonly (string | null)[]): string {
  const ocupadas = new Set(usadas.filter((c): c is string => !!c).map((c) => c.toLowerCase()));
  return CORES_JOGADORES.find((c) => !ocupadas.has(c)) ?? CORES_JOGADORES[ocupadas.size % CORES_JOGADORES.length]!;
}
