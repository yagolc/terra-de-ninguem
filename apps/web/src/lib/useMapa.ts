import {
  CORES_JOGADORES,
  exercito,
  lerPontos,
  relogioDoObjetivo,
  somarExercitos,
  type Especialidade,
  type Exercito,
  type Heroi,
  type Pacto,
  type Raca,
  type Recurso,
  type Recursos,
  type Terreno,
  type TipoEstrutura,
  type TipoPovoado,
  type TipoUnidade,
} from '@terra/regras';
import { useCallback, useEffect, useState } from 'react';
import { buscarHordas, type Horda } from './hordas';
import { buscarPets, type PetDaTemporada } from './pets';
import { COLUNAS_TROPAS } from './tropas';
import { cidadesNaTemporada, comCorDaSala, salaEscolhida, temporadaEmAndamento } from './salas';
import { supabase } from './supabase';

export type RegiaoMapa = { id: string; indice: number; nome: string; terreno: Terreno };
export type TerritorioMapa = {
  id: string;
  regiao_id: string;
  indice: number;
  nome: string;
  terreno: Terreno;
  bonus_recurso: Recurso;
  x: number;
  y: number;
  poligono: [number, number][];
  dono_id: string | null;
  cidade_principal: boolean;
  reservado_para: string | null;
  /** Milícia local: lanceiros em `milicia_local_desde` (regras: `miliciaLocalAgora`). */
  milicia_local: number;
  milicia_local_desde: string | null;
};
export type JogadorMapa = {
  id: string;
  nome: string;
  cor: string | null;
  cor_secundaria: string | null;
  padrao: string | null;
  emblema: unknown;
};

export type MarchaMapa = {
  id: string;
  origemId: string;
  destinoId: string;
  tipo: 'saque' | 'conquista' | 'retorno' | 'movimento' | 'reconhecimento' | 'reforco' | 'caravana';
  tropas: Exercito;
  saque: Recursos;
  chegadaEm: number;
  partidaEm: number;
  /** Saiu do meio do caminho (depois de uma ordem por pombo); null = do centro da origem. */
  partida: { x: number; y: number } | null;
  /** Ordem por pombo a caminho desta marcha e quando o pombo a alcança. */
  ordem: { tipo: 'recuar' | 'desviar'; destinoId: string | null; chegaEm: number } | null;
};

/**
 * Estrutura de um território. As do jogador vêm com tipo e prazo (antes de `prontoEm` está em construção);
 * as dos outros são secretas: só se sabe que existem (tipo e prazo nulos) até um batedor ver.
 */
export type EstruturaMapa =
  | { territorioId: string; tipo: TipoEstrutura; prontoEm: number }
  | { territorioId: string; tipo: null; prontoEm: null };

/** Vila ou cidade livre de um território (públicas: todos veem nível, estoque e lealdade). O dono é o do território. */
export type PovoadoMapa = {
  territorioId: string;
  tipo: TipoPovoado;
  nivel: number;
  /** Vila neutra: o estoque volta a encher a partir daqui (null = nunca saqueada, cheia). */
  saqueadaEm: number | null;
  posseDesde: number | null;
  /** Dá bônus ao dono a partir daqui (null = nunca teve dono). */
  lealDesde: number | null;
  /** Lanceiros de milícia que defendem a cidade livre para o dono (fora da população). */
  milicia: number;
  miliciaEntregue: boolean;
};

type LinhaPovoado = {
  territorio_id: string;
  tipo: TipoPovoado;
  nivel: number;
  saqueada_em: string | null;
  posse_desde: string | null;
  leal_desde: string | null;
  milicia: number;
  milicia_entregue: boolean;
};

const data = (valor: string | null) => (valor ? Date.parse(valor) : null);

/** Marcha alheia vindo para um território do jogador com torre de vigia pronta (só o total de soldados). */
export type MarchaVista = {
  id: string;
  jogadorId: string;
  origemId: string;
  destinoId: string;
  tipo: 'saque' | 'conquista' | 'reconhecimento';
  soldados: number;
  chegadaEm: number;
};

/** O que um batedor viu num território (só os do próprio jogador, depois que o batedor voltou). */
export type Reconhecimento = {
  territorioId: string;
  donoId: string | null;
  terreno: Terreno;
  muralha: number;
  tropas: Exercito;
  /** Estrutura que o batedor viu (nula se não havia) e se já estava pronta. */
  estrutura: TipoEstrutura | null;
  estruturaPronta: boolean;
  /** Herói que o batedor viu no território, se havia um. */
  heroi: { nome: string; especialidade: Especialidade | null; nivel: number; pontos?: Partial<Record<Especialidade, number>> } | null;
  observadoEm: number;
  disponivelEm: number;
  lido: boolean;
};

/** Estrada de um território (pública: todos veem); acelera os reforços quando está pronta. */
export type EstradaMapa = { territorioId: string; donoId: string; prontoEm: number };

export type DadosMapa = {
  temporada: { id: string; numero: number; inicio: number };
  regioes: Map<string, RegiaoMapa>;
  territorios: TerritorioMapa[];
  vizinhos: Map<string, string[]>;
  jogadores: Map<string, JogadorMapa>;
  /** Tropas do próprio jogador por território (o RLS esconde as dos outros e as dos bárbaros). */
  minhasTropas: Map<string, Exercito>;
  /** Marchas do próprio jogador ainda a caminho. */
  marchas: MarchaMapa[];
  /** Fim do escudo de cada jogador protegido. */
  escudos: Map<string, number>;
  /** Último reconhecimento de cada território. */
  reconhecimentos: Map<string, Reconhecimento>;
  /** Estrutura de cada território que tem uma. */
  estruturas: Map<string, EstruturaMapa>;
  /** Estrada de cada território que tem uma (de qualquer jogador). */
  estradas: Map<string, EstradaMapa>;
  /** Hordas bárbaras da temporada, da mais nova para a mais antiga (públicas). */
  hordas: Horda[];
  /** Rios e cordilheiras entre vizinhos que não são fronteira (só para desenhar). */
  barreiras: { a: string; b: string; tipo: 'rio' | 'montanha' }[];
  /** Marchas alheias vistas pelas torres do jogador, da que chega primeiro para a última. */
  marchasVistas: MarchaVista[];
  /** Vila ou cidade livre de cada território que tem uma. */
  povoados: Map<string, PovoadoMapa>;
  /** O herói do próprio jogador (o dos outros é secreto). */
  /** Fase de cada cidade no mapa (1 a 3, pelo nível do Centro; pública, só a fase), por jogador. */
  fasesDasCidades: Map<string, 1 | 2 | 3>;
  /** Os heróis (cavaleiros) do jogador. */
  herois: (Heroi & { id: string })[];
  /** Raça de cada jogador da temporada (pública). */
  racas: Map<string, Raca>;
  /** Vencedor da temporada anterior: o herdeiro do trono caído (coroa no mapa, cabeça a prêmio). */
  herdeiroId: string | null;
  /** Jogadores com o destaque da cidade comprado na loja nesta temporada. */
  destaques: Set<string>;
  /** Jogadores 💤 ausentes (dias sem abrir o jogo): os territórios deles se rebelam aos poucos. */
  ausentes: Set<string>;
  /** Jogadores ⚔️ sitiados (atacados por vários jogadores em pouco tempo) e até quando: defendem melhor. */
  cercos: Map<string, number>;
  /** Território da cidade do jogador e o nível do Pombal dele (de onde saem os pombos com ordens às tropas). */
  minhaCidadeId: string | null;
  nivelPombal: number;
  /** Acordos comerciais da temporada (públicos): os dois jogadores, até quando e se a rota está aberta. */
  acordosComerciais: { jogadores: readonly [string, string]; ate: number; rotaAtiva: boolean; rendaHora: number }[];
  /** Reforços de aliados parados nos territórios do jogador (por território). */
  reforcosRecebidos: Map<string, { donoId: string; tropas: Exercito }[]>;
  /** Pets da temporada: em que cidade está cada um (`mantidoPor`). */
  pets: PetDaTemporada[];
  /** Arautos no ar (anúncios públicos da loja), o mais novo primeiro. */
  arautos: { id: string; jogadorId: string; texto: string; ate: number }[];
  /** Quem cumpriu o objetivo secreto e quando vence se mantiver. */
  objetivosCumpridos: { jogadorId: string; venceEm: number }[];
  /** Acessos militares aceitos e ainda em vigor do próprio jogador (o RLS só mostra as cartas dele). */
  acessosMilitares: Pacto[];
};

export const COR_NEUTRA = '#6b5a48';

/** Cor do jogador no mapa; se ainda não tiver uma gravada, uma da paleta escolhida pelo id (nunca o marrom neutro). */
export function corDoJogador(jogador: { id: string; cor: string | null }): string {
  if (jogador.cor) return jogador.cor;
  const indice = [...jogador.id].reduce((soma, c) => soma + c.charCodeAt(0), 0) % CORES_JOGADORES.length;
  return CORES_JOGADORES[indice]!;
}

type LinhaMarcha = {
  id: string;
  origem_id: string;
  destino_id: string;
  tipo: MarchaMapa['tipo'];
  lanceiro: number;
  arqueiro: number;
  cavalaria: number;
  saque_comida: number;
  saque_madeira: number;
  saque_ouro: number;
  chegada_em: string;
  partida_em: string;
  partida_x: number | null;
  partida_y: number | null;
  ordem: 'recuar' | 'desviar' | null;
  ordem_destino_id: string | null;
  ordem_chega_em: string | null;
};

type LinhaReconhecimento = {
  territorio_id: string;
  dono_id: string | null;
  terreno: Terreno;
  muralha: number;
  lanceiro: number;
  arqueiro: number;
  cavalaria: number;
  estrutura: TipoEstrutura | null;
  estrutura_pronta: boolean;
  heroi: { nome: string; especialidade: Especialidade | null; nivel: number; pontos?: Partial<Record<Especialidade, number>> } | null;
  observado_em: string;
  disponivel_em: string;
  lido: boolean;
};

type LinhaEstrutura = { territorio_id: string; tipo: TipoEstrutura | null; pronto_em: string | null };

type LinhaMarchaVista = {
  id: string;
  jogador_id: string;
  origem_id: string;
  destino_id: string;
  tipo: MarchaVista['tipo'];
  soldados: number;
  chegada_em: string;
};

/** Marchas alheias que as torres do jogador enxergam (a função do banco filtra; o RLS esconde o resto). */
export async function buscarMarchasVistas(): Promise<MarchaVista[]> {
  if (!supabase) return [];
  // Só as da sala aberta; com o banco antigo (sem a função por temporada), todas.
  const temporada = temporadaEmAndamento();
  if (!temporada) return [];
  const porSala = await supabase.rpc('marchas_vistas_na_temporada', { p_temporada: temporada.id });
  const { data } = porSala.error ? await supabase.rpc('marchas_vistas_pela_torre') : porSala;
  return ((data ?? []) as LinhaMarchaVista[])
    .map((m) => ({
      id: m.id,
      jogadorId: m.jogador_id,
      origemId: m.origem_id,
      destinoId: m.destino_id,
      tipo: m.tipo,
      soldados: m.soldados,
      chegadaEm: Date.parse(m.chegada_em),
    }))
    .sort((a, b) => a.chegadaEm - b.chegadaEm);
}

/** Reconhecimentos do jogador na temporada, do mais recente para o mais antigo (o RLS só devolve os que já voltaram). */
export async function buscarReconhecimentos(temporadaId: string): Promise<Reconhecimento[]> {
  if (!supabase) return [];
  const { data } = await supabase
    .from('reconhecimentos')
    .select(
      `territorio_id, dono_id, terreno, muralha, ${COLUNAS_TROPAS}, estrutura, estrutura_pronta, heroi, observado_em, disponivel_em, lido`,
    )
    .eq('temporada_id', temporadaId)
    .order('observado_em', { ascending: false })
    .limit(100)
    .returns<LinhaReconhecimento[]>();
  return (data ?? []).map((r) => ({
    territorioId: r.territorio_id,
    donoId: r.dono_id,
    terreno: r.terreno,
    muralha: r.muralha,
    tropas: exercito(r),
    estrutura: r.estrutura,
    estruturaPronta: r.estrutura_pronta,
    heroi: r.heroi,
    observadoEm: Date.parse(r.observado_em),
    disponivelEm: Date.parse(r.disponivel_em),
    lido: r.lido,
  }));
}

async function buscarMapa(): Promise<DadosMapa | null> {
  if (!supabase) throw new Error('O Supabase não está configurado.');
  const daSala = temporadaEmAndamento();
  if (!daSala) return null;
  const temporada = { id: daSala.id, numero: daSala.numero, inicio: new Date(daSala.inicio).toISOString() };

  const [
    regioes,
    territorios,
    fronteiras,
    jogadores,
    tropas,
    marchas,
    protecoes,
    minhaCidade,
    reconhecimentos,
    estruturas,
    marchasVistas,
    povoados,
    heroi,
    racas,
    anterior,
    estradas,
    hordas,
    barreiras,
    relogios,
    acessos,
    destaques,
    arautos,
    pets,
    ausentes,
    cercos,
    reforcos,
    acordos,
    fases,
  ] = await Promise.all([
    supabase.from('regioes').select('id, indice, nome, terreno').eq('temporada_id', temporada.id).returns<RegiaoMapa[]>(),
    supabase
      .from('territorios')
      .select('id, regiao_id, indice, nome, terreno, bonus_recurso, x, y, poligono, dono_id, cidade_principal, reservado_para, milicia_local, milicia_local_desde')
      .eq('temporada_id', temporada.id)
      .order('indice')
      .returns<TerritorioMapa[]>(),
    supabase
      .from('fronteiras')
      .select('territorio_a, territorio_b')
      .eq('temporada_id', temporada.id)
      .returns<{ territorio_a: string; territorio_b: string }[]>(),
    supabase.from('jogadores').select('id, nome, cor, cor_secundaria, padrao, emblema').returns<JogadorMapa[]>(),
    supabase
      .from('tropas')
      .select(`territorio_id, ${COLUNAS_TROPAS}`)
      .eq('temporada_id', temporada.id)
      .returns<({ territorio_id: string } & Exercito)[]>(),
    supabase
      .from('marchas')
      .select(`id, origem_id, destino_id, tipo, ${COLUNAS_TROPAS}, saque_comida, saque_madeira, saque_ouro, chegada_em, partida_em, partida_x, partida_y, ordem, ordem_destino_id, ordem_chega_em`)
      .eq('temporada_id', temporada.id)
      .eq('status', 'a_caminho')
      .order('chegada_em')
      .returns<LinhaMarcha[]>(),
    supabase
      .from('protecoes')
      .select('jogador_id, ate')
      .eq('temporada_id', temporada.id)
      .returns<{ jogador_id: string; ate: string }[]>(),
    // O RLS devolve só a própria cidade.
    supabase
      .from('cidades')
      .select('territorio_id, filas_treino(tipo_unidade, quantidade, pronto_em, territorio_id), predios(tipo, nivel)')
      .eq('temporada_id', temporada.id)
      .maybeSingle<{
        territorio_id: string | null;
        filas_treino: { tipo_unidade: TipoUnidade; quantidade: number; pronto_em: string; territorio_id: string | null }[];
        predios: { tipo: string; nivel: number }[];
      }>(),
    buscarReconhecimentos(temporada.id),
    // Tipo e prazo só nas estruturas do próprio jogador; nas outras, nulos (o batedor descobre).
    supabase.rpc('estruturas_no_mapa', { p_temporada: temporada.id }),
    buscarMarchasVistas(),
    supabase
      .from('povoados')
      .select('territorio_id, tipo, nivel, saqueada_em, posse_desde, leal_desde, milicia, milicia_entregue')
      .eq('temporada_id', temporada.id)
      .returns<LinhaPovoado[]>(),
    supabase
      .from('herois')
      .select('id, nome, nivel, pontos, experiencia, territorio_id, marcha_id, treino_pronto_em, ferido_ate')
      .eq('temporada_id', temporada.id)
      .order('criado_em')
      .returns<{
        id: string;
        nome: string;
        nivel: number;
        pontos: unknown;
        experiencia: number;
        territorio_id: string | null;
        marcha_id: string | null;
        treino_pronto_em: string | null;
        ferido_ate: string | null;
      }[]>(),
    cidadesNaTemporada(temporada.id),
    // Herdeiro do trono: o vencedor da temporada anterior desta sala.
    Promise.resolve({ data: [{ vencedor_id: salaEscolhida()?.herdeiroId ?? null }] }),
    supabase
      .from('estradas')
      .select('territorio_id, jogador_id, pronto_em')
      .eq('temporada_id', temporada.id)
      .returns<{ territorio_id: string; jogador_id: string; pronto_em: string }[]>(),
    buscarHordas(temporada.id, 3),
    supabase
      .from('barreiras')
      .select('territorio_a, territorio_b, tipo')
      .eq('temporada_id', temporada.id)
      .returns<{ territorio_a: string; territorio_b: string; tipo: 'rio' | 'montanha' }[]>(),
    // Quem cumpriu o objetivo secreto e está segurando (público; o tipo do objetivo continua secreto).
    supabase
      .from('placar')
      .select('jogador_id, objetivo_desde')
      .eq('temporada_id', temporada.id)
      .not('objetivo_desde', 'is', null)
      .returns<{ jogador_id: string; objetivo_desde: string }[]>(),
    supabase
      .from('cartas')
      .select('remetente_id, destinatario_id, pacto_ate')
      .eq('temporada_id', temporada.id)
      .eq('proposta', 'acesso_militar')
      .gt('pacto_ate', new Date().toISOString())
      .returns<{ remetente_id: string; destinatario_id: string; pacto_ate: string }[]>(),
    // Quem comprou o destaque da cidade na loja (cidade maior e com brilho no mapa).
    supabase.rpc('destaques_na_temporada', { p_temporada: temporada.id }),
    // Arautos no ar (anúncios públicos comprados na loja), o mais novo primeiro.
    supabase
      .from('arautos')
      .select('id, jogador_id, texto, ate')
      .eq('temporada_id', temporada.id)
      .gt('ate', new Date().toISOString())
      .order('criado_em', { ascending: false })
      .returns<{ id: string; jogador_id: string; texto: string; ate: string }[]>(),
    // Pets da cidade (públicos): moram com o dono ou estão reféns na cidade de quem sequestrou.
    buscarPets(temporada.id),
    // Quem está 💤 ausente (público; não diz quando cada um foi visto).
    supabase.rpc('ausentes_na_temporada', { p_temporada: temporada.id }),
    // Quem está ⚔️ sitiado agora (público).
    supabase
      .from('cercos')
      .select('jogador_id, ate')
      .eq('temporada_id', temporada.id)
      .gt('ate', new Date().toISOString())
      .returns<{ jogador_id: string; ate: string }[]>(),
    // Tropas de aliados defendendo os territórios do jogador (só ele vê).
    supabase.rpc('reforcos_em_meus_territorios', { p_temporada: temporada.id }),
    // Acordos comerciais (públicos).
    supabase.rpc('acordos_comerciais', { p_temporada: temporada.id }),
    // Fase de cada cidade, para a ilustração no mapa (pública, só a fase).
    supabase.rpc('fases_das_cidades', { p_temporada: temporada.id }),
  ]);
  if (
    !regioes.data ||
    !territorios.data ||
    !fronteiras.data ||
    !jogadores.data ||
    !tropas.data ||
    !marchas.data ||
    !protecoes.data ||
    !estruturas.data ||
    !estradas.data ||
    !povoados.data
  ) {
    throw new Error('Não foi possível carregar o mapa.');
  }
  if (territorios.data.length === 0) return null;

  // Tropas paradas, mais os lotes de treino que já ficaram prontos e o servidor ainda não gravou
  // (ele grava em até um minuto): entram no território da cidade ou do acampamento militar, como no servidor.
  const minhasTropas = new Map(tropas.data.map(({ territorio_id, ...t }) => [territorio_id, exercito(t)]));
  const cidade = minhaCidade.data;
  if (cidade?.territorio_id) {
    const eu = territorios.data.find((t) => t.id === cidade.territorio_id)?.dono_id;
    for (const l of cidade.filas_treino.filter((l) => Date.parse(l.pronto_em) <= Date.now())) {
      const noAcampamento = l.territorio_id && territorios.data.some((t) => t.id === l.territorio_id && t.dono_id === eu);
      const destino = noAcampamento ? l.territorio_id! : cidade.territorio_id;
      minhasTropas.set(destino, somarExercitos(minhasTropas.get(destino) ?? exercito(), exercito({ [l.tipo_unidade]: l.quantidade })));
    }
  }

  const vizinhos = new Map<string, string[]>();
  for (const { territorio_a: a, territorio_b: b } of fronteiras.data) {
    vizinhos.set(a, [...(vizinhos.get(a) ?? []), b]);
    vizinhos.set(b, [...(vizinhos.get(b) ?? []), a]);
  }
  return {
    temporada: { id: temporada.id, numero: temporada.numero, inicio: Date.parse(temporada.inicio) },
    regioes: new Map(regioes.data.map((r) => [r.id, r])),
    territorios: territorios.data,
    vizinhos,
    // A cor no mapa é a da cidade nesta sala.
    jogadores: new Map(comCorDaSala(jogadores.data, racas.data).map((j) => [j.id, j])),
    minhasTropas,
    marchas: marchas.data.map((m) => ({
      id: m.id,
      origemId: m.origem_id,
      destinoId: m.destino_id,
      tipo: m.tipo,
      tropas: exercito(m),
      saque: { comida: m.saque_comida, madeira: m.saque_madeira, ouro: m.saque_ouro },
      chegadaEm: Date.parse(m.chegada_em),
      partidaEm: Date.parse(m.partida_em),
      partida: m.partida_x !== null && m.partida_y !== null ? { x: m.partida_x, y: m.partida_y } : null,
      ordem: m.ordem && m.ordem_chega_em ? { tipo: m.ordem, destinoId: m.ordem_destino_id, chegaEm: Date.parse(m.ordem_chega_em) } : null,
    })),
    escudos: new Map(protecoes.data.map((p) => [p.jogador_id, Date.parse(p.ate)])),
    // Já vêm do mais recente para o mais antigo: o primeiro de cada território fica.
    reconhecimentos: new Map([...reconhecimentos].reverse().map((r) => [r.territorioId, r])),
    estruturas: new Map(
      (estruturas.data as LinhaEstrutura[]).map((e): [string, EstruturaMapa] => [
        e.territorio_id,
        e.tipo && e.pronto_em
          ? { territorioId: e.territorio_id, tipo: e.tipo, prontoEm: Date.parse(e.pronto_em) }
          : { territorioId: e.territorio_id, tipo: null, prontoEm: null },
      ]),
    ),
    estradas: new Map(
      estradas.data.map((e): [string, EstradaMapa] => [
        e.territorio_id,
        { territorioId: e.territorio_id, donoId: e.jogador_id, prontoEm: Date.parse(e.pronto_em) },
      ]),
    ),
    hordas,
    // Temporadas antigas não têm barreiras (e, antes da migration, a tabela pode faltar): fica vazio.
    barreiras: (barreiras.data ?? []).map((b) => ({ a: b.territorio_a, b: b.territorio_b, tipo: b.tipo })),
    marchasVistas,
    povoados: new Map(
      povoados.data.map((p): [string, PovoadoMapa] => [
        p.territorio_id,
        {
          territorioId: p.territorio_id,
          tipo: p.tipo,
          nivel: p.nivel,
          saqueadaEm: data(p.saqueada_em),
          posseDesde: data(p.posse_desde),
          lealDesde: data(p.leal_desde),
          milicia: p.milicia,
          miliciaEntregue: p.milicia_entregue,
        },
      ]),
    ),
    racas: new Map(
      ((racas.data ?? []) as { jogador_id: string; raca: Raca | null }[]).flatMap((r): [string, Raca][] =>
        r.raca ? [[r.jogador_id, r.raca]] : [],
      ),
    ),
    herdeiroId: anterior.data?.[0]?.vencedor_id ?? null,
    pets,
    arautos: (arautos.data ?? []).map((a) => ({ id: a.id, jogadorId: a.jogador_id, texto: a.texto, ate: Date.parse(a.ate) })),
    destaques: new Set(((destaques.data ?? []) as { jogador_id: string }[]).map((d) => d.jogador_id)),
    ausentes: new Set(((ausentes.data ?? []) as { jogador_id: string }[]).map((a) => a.jogador_id)),
    cercos: new Map((cercos.data ?? []).map((c) => [c.jogador_id, Date.parse(c.ate)])),
    minhaCidadeId: cidade?.territorio_id ?? null,
    nivelPombal: cidade?.predios?.find((p) => p.tipo === 'pombal')?.nivel ?? 0,
    fasesDasCidades: new Map(
      ((fases.data ?? []) as { jogador_id: string; fase: number }[]).map((f) => [f.jogador_id, Math.min(3, Math.max(1, f.fase)) as 1 | 2 | 3]),
    ),
    acordosComerciais: (
      (acordos.data ?? []) as { jogador_a: string; jogador_b: string; ate: string; rota_ativa: boolean; renda_hora: number | null }[]
    ).map((a) => ({
      jogadores: [a.jogador_a, a.jogador_b] as const,
      ate: Date.parse(a.ate),
      rotaAtiva: a.rota_ativa,
      rendaHora: Number(a.renda_hora ?? 0),
    })),
    reforcosRecebidos: ((reforcos.data ?? []) as { territorio_id: string; dono_id: string; tropas: Partial<Exercito> }[]).reduce(
      (mapa, r) => mapa.set(r.territorio_id, [...(mapa.get(r.territorio_id) ?? []), { donoId: r.dono_id, tropas: exercito(r.tropas ?? {}) }]),
      new Map<string, { donoId: string; tropas: Exercito }[]>(),
    ),
    acessosMilitares: (acessos.data ?? []).map((a) => ({
      jogadores: [a.remetente_id, a.destinatario_id] as const,
      ate: Date.parse(a.pacto_ate),
      tipo: 'acesso_militar' as const,
    })),
    objetivosCumpridos: (relogios.data ?? []).map((r) => ({
      jogadorId: r.jogador_id,
      venceEm:
        relogioDoObjetivo({ cumprido: true, segurandoDesde: Date.parse(r.objetivo_desde), agora: Date.now(), inicioTemporada: Date.parse(temporada.inicio) })
          .venceEm ?? 0,
    })),
    herois: (heroi.data ?? []).map((h) => ({
      id: h.id,
      nome: h.nome,
      nivel: h.nivel,
      pontos: lerPontos(h.pontos),
      experiencia: h.experiencia,
      territorioId: h.territorio_id,
      marchaId: h.marcha_id,
      treinoProntoEm: data(h.treino_pronto_em),
      feridoAte: data(h.ferido_ate),
    })),
  };
}

/** Mapa da temporada ativa. `null` em `dados` quando a temporada não tem mapa. */
export function useMapa() {
  const [dados, setDados] = useState<DadosMapa | null | undefined>(undefined);
  const [erro, setErro] = useState<string | null>(null);

  const recarregar = useCallback(async () => {
    try {
      setDados(await buscarMapa());
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Erro ao carregar o mapa.');
    }
  }, []);

  useEffect(() => {
    void recarregar();
  }, [recarregar]);

  // Enquanto houver marchas a caminho, relê o mapa logo depois que a próxima chegar (o servidor resolve
  // as chegadas de minuto em minuto): o território muda de dono e o relatório aparece sem recarregar a página.
  const proximaChegada = dados?.marchas[0]?.chegadaEm;
  useEffect(() => {
    if (!proximaChegada) return;
    const espera = Math.max(5_000, proximaChegada - Date.now() + 70_000);
    const t = setTimeout(() => void recarregar(), espera);
    return () => clearTimeout(t);
  }, [proximaChegada, recarregar]);

  // A torre só serve se o mapa souber de marchas novas: relê a cada minuto enquanto o mapa está aberto.
  useEffect(() => {
    const t = setInterval(() => void recarregar(), 60_000);
    return () => clearInterval(t);
  }, [recarregar]);

  return { dados, erro, recarregar };
}
