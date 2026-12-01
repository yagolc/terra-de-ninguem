// Ler e mover o herói de um jogador. Usado pela função `cidade` (recrutar, treinar, marchar) e pela
// `resolver-marchas` (batalhas, voltas e batedores). Tudo dentro da transação de quem chama.
import { atributoPrincipal, bonusSeDisponivel, experienciaDaBatalha, ganharExperiencia, lerPontos, type Heroi } from '../../../packages/regras/src/index.ts';
import type { Transacao } from './db.ts';

export type HeroiSalvo = Heroi & { id: string; jogadorId: string };

type LinhaHeroi = {
  id: string;
  jogador_id: string;
  nome: string;
  nivel: number;
  pontos: unknown;
  experiencia: number;
  territorio_id: string | null;
  marcha_id: string | null;
  treino_pronto_em: Date | null;
  ferido_ate: Date | null;
};

function converter(l: LinhaHeroi | undefined): HeroiSalvo | null {
  if (!l) return null;
  return {
    id: l.id,
    jogadorId: l.jogador_id,
    nome: l.nome,
    nivel: l.nivel,
    pontos: lerPontos(l.pontos),
    experiencia: l.experiencia,
    territorioId: l.territorio_id,
    marchaId: l.marcha_id,
    treinoProntoEm: l.treino_pronto_em?.getTime() ?? null,
    feridoAte: l.ferido_ate?.getTime() ?? null,
  };
}

/** Os heróis (cavaleiros) do jogador na temporada, do mais antigo ao mais novo, travados até o fim da transação. */
export async function heroisDoJogador(tx: Transacao, temporadaId: string, jogadorId: string): Promise<HeroiSalvo[]> {
  const linhas = await tx<LinhaHeroi[]>`
    select id, jogador_id, nome, nivel, pontos, experiencia, territorio_id, marcha_id, treino_pronto_em, ferido_ate
      from herois where temporada_id = ${temporadaId} and jogador_id = ${jogadorId}
     order by criado_em, id
       for update`;
  return linhas.map((l) => converter(l)!);
}

/**
 * Herói do dono parado no território que defende numa batalha: com mais de um ali (cavaleiros), o de mais defesa
 * entre os disponíveis; senão o primeiro (ferido ou treinando, ele não dá bônus, mas está lá).
 */
export function heroiQueDefende(herois: readonly HeroiSalvo[], territorioId: string, agora: number): HeroiSalvo | null {
  const aqui = herois.filter((h) => h.territorioId === territorioId);
  if (aqui.length === 0) return null;
  return [...aqui].sort((a, b) => bonusSeDisponivel(b, 'castelao', agora) - bonusSeDisponivel(a, 'castelao', agora))[0]!;
}

/** O herói que viaja numa marcha (travado), ou null. */
export async function heroiDaMarcha(tx: Transacao, marchaId: string): Promise<HeroiSalvo | null> {
  const [linha] = await tx<LinhaHeroi[]>`
    select id, jogador_id, nome, nivel, pontos, experiencia, territorio_id, marcha_id, treino_pronto_em, ferido_ate
      from herois where marcha_id = ${marchaId}
       for update`;
  return converter(linha);
}

/** O herói parado num território (travado), ou null. */
export async function heroiNoTerritorio(tx: Transacao, territorioId: string): Promise<HeroiSalvo | null> {
  const [linha] = await tx<LinhaHeroi[]>`
    select id, jogador_id, nome, nivel, pontos, experiencia, territorio_id, marcha_id, treino_pronto_em, ferido_ate
      from herois where territorio_id = ${territorioId}
       for update`;
  return converter(linha);
}

/** Põe o herói num território ou numa marcha; com `feridoAte`, ele também fica ferido até lá. */
export async function posicionarHeroi(
  tx: Transacao,
  id: string,
  onde: { territorioId: string | null; marchaId: string | null; feridoAte?: number },
): Promise<void> {
  if (onde.feridoAte !== undefined) {
    await tx`
      update herois set territorio_id = ${onde.territorioId}, marcha_id = ${onde.marchaId}, ferido_ate = ${new Date(onde.feridoAte)}
       where id = ${id}`;
  } else {
    await tx`update herois set territorio_id = ${onde.territorioId}, marcha_id = ${onde.marchaId} where id = ${id}`;
  }
}

/**
 * Como o herói aparece nos relatórios (de batalha e de batedor): nome, nível, pontos e o atributo principal (no campo
 * `especialidade`, que o site antigo também lê).
 */
export function heroiNoRelatorio(h: HeroiSalvo, ferido = false) {
  return { nome: h.nome, especialidade: atributoPrincipal(h), nivel: h.nivel, pontos: h.pontos, ferido };
}

/**
 * O herói lutou: ganha experiência pelos inimigos abatidos e pela vitória e sobe os níveis que ela pagar (cada nível
 * dá um ponto livre). Devolve quantos níveis subiu.
 */
export async function darExperiencia(
  tx: Transacao,
  heroi: HeroiSalvo,
  batalha: { abatidos: number; venceu: boolean; contraJogador: boolean },
): Promise<number> {
  const ganho = experienciaDaBatalha(batalha);
  if (ganho === 0) return 0;
  const depois = ganharExperiencia(heroi, ganho);
  await tx`update herois set nivel = ${depois.nivel}, experiencia = ${depois.experiencia} where id = ${heroi.id}`;
  return depois.nivel - heroi.nivel;
}
