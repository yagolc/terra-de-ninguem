import {
  BALANCEAMENTO,
  TIPOS_UNIDADE,
  classeDaUnidade,
  qualidadeDaUnidade,
  type ClasseUnidade,
  type Especialidade,
  type Qualidade,
  type Objetivo,
  type Raca,
  type Recurso,
  type Recursos,
  type Terreno,
  type TipoAviso,
  type TipoEstrutura,
  type TipoMissao,
  type TipoPredio,
  type TipoProposta,
  type TipoUnidade,
} from '@terra/regras';

export const TERRENOS_INFO: Record<Terreno, { nome: string; icone: string; efeito: string }> = {
  planicie: { nome: 'Planície', icone: '🌾', efeito: 'sem bônus de defesa' },
  floresta: { nome: 'Floresta', icone: '🌲', efeito: 'arqueiros defendem melhor' },
  montanha: { nome: 'Montanha', icone: '⛰️', efeito: 'bônus de defesa geral' },
};

/** Tipos de aviso no celular, como aparecem na escolha do perfil. */
export const AVISOS_INFO: Record<TipoAviso, { icone: string; nome: string; descricao: string }> = {
  ataque: { icone: '🗼', nome: 'Uma torre vê tropas vindo', descricao: 'Ataque ou batedor a caminho de um território seu com torre.' },
  batalha: { icone: '⚔️', nome: 'Uma batalha termina', descricao: 'Você foi atacado, ou um ataque seu chegou ao destino.' },
  carta: { icone: '🕊️', nome: 'Chega uma carta', descricao: 'Também quando respondem a uma proposta sua.' },
  horda: { icone: '☠️', nome: 'Uma horda bárbara vem ou ataca', descricao: 'Quando ela sai na sua direção e quando luta.' },
  objetivo: { icone: '🏆', nome: 'Alguém cumpre o objetivo', descricao: 'Começa o relógio de quem cumpriu: a hora de reagir.' },
};

/** Propostas que uma carta pode levar: ícone, nome e o que valem enquanto durarem. */
export const PROPOSTAS_INFO: Record<TipoProposta, { icone: string; nome: string; efeito: string }> = {
  nao_agressao: {
    icone: '🤝',
    nome: 'Pacto de não agressão',
    efeito: 'Nenhum dos dois pode atacar o outro enquanto durar. Marchas que já estavam a caminho voltam sem lutar.',
  },
  acesso_militar: {
    icone: '🚪',
    nome: 'Acesso militar',
    efeito:
      'As tropas de cada um atravessam as terras do outro: para mover tropas entre seus territórios e para atacar ou mandar batedor a quem faz fronteira com elas (nunca o próprio dono das terras). Também dá para mandar reforço para defender as terras do outro.',
  },
  acordo_comercial: {
    icone: '💰',
    nome: 'Acordo comercial',
    efeito:
      'Os dois ganham ouro por hora (mais quanto mais longe as cidades), enquanto houver rota de uma cidade à outra só por terras de vocês dois. É público, e quem atacar o outro rompe o acordo na hora.',
  },
};

export const PREDIOS: Record<TipoPredio, { nome: string; icone: string; descricao: string }> = {
  centro: { nome: 'Centro da Cidade', icone: '🏛️', descricao: 'Define o nível máximo de todos os outros prédios.' },
  casa: { nome: 'Casa', icone: '🏠', descricao: 'Aumenta o limite de população e o crescimento.' },
  fazenda: { nome: 'Fazenda', icone: '🌾', descricao: 'Trabalhadores produzem comida.' },
  serraria: { nome: 'Serraria', icone: '🪚', descricao: 'Trabalhadores produzem madeira.' },
  mercado: { nome: 'Mercado', icone: '⚖️', descricao: 'Trabalhadores produzem ouro.' },
  armazem: { nome: 'Armazém', icone: '📦', descricao: 'Guarda mais recursos e protege uma parte contra saques.' },
  quartel: { nome: 'Quartel', icone: '⚔️', descricao: 'Treina lanceiros, arqueiros e cavalaria.' },
  muralha: { nome: 'Muralha', icone: '🧱', descricao: 'Bônus de defesa para a cidade.' },
  pombal: { nome: 'Pombal', icone: '🕊️', descricao: 'Pombos-correio levam cartas e propostas de pacto aos outros jogadores.' },
};

/** As três classes de tropa (o triângulo de vantagens). */
export const CLASSES_INFO: Record<ClasseUnidade, { nome: string; plural: string; icone: string; descricao: string }> = {
  lanceiro: { nome: 'Lanceiro', plural: 'Lanceiros', icone: '🔱', descricao: 'Barato e bom na defesa. Vence a cavalaria.' },
  arqueiro: { nome: 'Arqueiro', plural: 'Arqueiros', icone: '🏹', descricao: 'Dano alto, pouca resistência. Vence lanceiros.' },
  cavalaria: { nome: 'Cavalaria', plural: 'Cavalaria', icone: '🐎', descricao: 'Rápida, cara, ótima no saque. Vence arqueiros.' },
};

/** Qualidades das tropas (desde a temporada 6); `marca` vai depois do ícone nas listas curtas. */
export const QUALIDADES_INFO: Record<Qualidade, { nome: string; marca: string; descricao: string }> = {
  recruta: {
    nome: 'Recruta',
    marca: 'ʳ',
    descricao: `Fraco (×${String(BALANCEAMENTO.qualidades.recruta.forca).replace('.', ',')} de força), mas barato, rápido de treinar e quase sem soldo.`,
  },
  soldado: { nome: 'Soldado', marca: '', descricao: 'O de sempre: força, custo e soldo normais.' },
  elite: {
    nome: 'Elite',
    marca: '★',
    descricao: `Forte (×${String(BALANCEAMENTO.qualidades.elite.forca).replace('.', ',')} de força), mas caro, lento de treinar e com soldo alto. Pede o Quartel ${BALANCEAMENTO.qualidades.elite.quartelMinimo}.`,
  },
};

/** Os nove tipos de tropa: o nome da classe com a qualidade ("Lanceiro de elite", "Arqueiros recrutas"). */
export const UNIDADES_INFO: Record<TipoUnidade, { nome: string; plural: string; icone: string; marca: string; descricao: string }> =
  Object.fromEntries(
    TIPOS_UNIDADE.map((t) => {
      const c = CLASSES_INFO[classeDaUnidade(t)];
      const q = qualidadeDaUnidade(t);
      const cavalaria = classeDaUnidade(t) === 'cavalaria';
      const nome = q === 'soldado' ? c.nome : q === 'elite' ? `${c.nome} de elite` : `${c.nome} recruta`;
      const plural = q === 'soldado' ? c.plural : q === 'elite' ? `${c.plural} de elite` : cavalaria ? 'Cavalaria recruta' : `${c.plural} recrutas`;
      return [t, { nome, plural, icone: c.icone, marca: QUALIDADES_INFO[q].marca, descricao: q === 'soldado' ? c.descricao : `${c.descricao} ${QUALIDADES_INFO[q].descricao}` }];
    }),
  ) as Record<TipoUnidade, { nome: string; plural: string; icone: string; marca: string; descricao: string }>;

export const ESTRUTURAS_INFO: Record<TipoEstrutura, { nome: string; icone: string; descricao: string }> = {
  torre: {
    nome: 'Torre de vigia',
    icone: '🗼',
    descricao: 'Mostra marchas e batedores vindo para este território: de quem, quantos soldados e quando chegam.',
  },
  palicada: {
    nome: 'Paliçada',
    icone: '🪵',
    descricao: `+${Math.round(BALANCEAMENTO.bonusPalicada * 100)}% de defesa neste território (na cidade, soma com a muralha).`,
  },
  acampamento: {
    nome: 'Acampamento militar',
    icone: '⛺',
    descricao:
      'O Quartel da cidade pode treinar tropas que ficam prontas aqui, já na frente de batalha. Só em território conquistado, um por jogador.',
  },
  entreposto: {
    nome: 'Entreposto',
    icone: '🏪',
    descricao: `Multiplica por ${BALANCEAMENTO.multiplicadorEntreposto} o bônus de produção do terreno deste território.`,
  },
};

/** O que cada especialidade de herói faz (o bônus é o mesmo para todas: +2% por nível). */
/** Atributos do herói (os nomes internos são os das antigas especialidades). */
export const ESPECIALIDADES_INFO: Record<Especialidade, { nome: string; icone: string; descricao: string }> = {
  comandante: { nome: 'Ataque', icone: '⚔️', descricao: 'Mais força de ataque na marcha em que ele vai.' },
  castelao: { nome: 'Defesa', icone: '🛡️', descricao: 'Mais defesa no território onde ele está.' },
  desbravador: { nome: 'Velocidade', icone: '🐎', descricao: 'Marchas com ele andam mais rápido, inclusive na volta.' },
  saqueador: { nome: 'Carga', icone: '💰', descricao: 'As tropas com ele carregam mais saque, de cidades e vilas.' },
  intendente: {
    nome: 'Administração',
    icone: '📜',
    descricao: `Na cidade: mais produção de tudo e mais crescimento da população. Noutro território seu: ${BALANCEAMENTO.herois.multiplicadorIntendenteTerritorio}× o bônus, só no recurso daquele território.`,
  },
};

/** Resumo dos pontos do herói ("⚔️ +12% ataque · 🐎 +10% velocidade"); sem pontos, "sem bônus ainda". */
export function resumoDoHeroi(pontos: Partial<Record<Especialidade, number>> | undefined): string {
  const partes = (Object.keys(ESPECIALIDADES_INFO) as Especialidade[])
    .filter((e) => (pontos?.[e] ?? 0) > 0)
    .map((e) => `${ESPECIALIDADES_INFO[e].icone} +${Math.round((pontos![e] ?? 0) * BALANCEAMENTO.herois.bonusPorPonto[e] * 100)}% ${ESPECIALIDADES_INFO[e].nome.toLowerCase()}`);
  return partes.length > 0 ? partes.join(' · ') : 'sem bônus ainda';
}

/** Raças: nome, plural (para "os orcs") e o resumo da vantagem e da desvantagem. */
export const RACAS_INFO: Record<Raca, { nome: string; plural: string; icone: string; vantagem: string; desvantagem: string }> = {
  humano: {
    nome: 'Humano',
    plural: 'humanos',
    icone: '🧑',
    vantagem: '+20% de crescimento da população e +10% no limite de população das casas.',
    desvantagem: 'Nenhuma: é o povo equilibrado.',
  },
  elfo: {
    nome: 'Elfo',
    plural: 'elfos',
    icone: '🧝',
    vantagem: '+20% de defesa em floresta e +20% de madeira.',
    desvantagem: 'A população cresce 10% mais devagar.',
  },
  orc: {
    nome: 'Orc',
    plural: 'orcs',
    icone: '🪓',
    vantagem: '+10% de força de ataque e +10% de carga de saque.',
    desvantagem: '−10% de defesa.',
  },
  anao: {
    nome: 'Anão',
    plural: 'anões',
    icone: '⛏️',
    vantagem: '+20% de defesa em montanha e +15% de ouro.',
    desvantagem: 'Marchas 15% mais lentas.',
  },
};

/** Título do vencedor da temporada anterior, mostrado junto do nome. */
export const TITULO_HERDEIRO = 'Herdeiro do Trono Caído';

export const RECURSOS_INFO: Record<Recurso, { nome: string; icone: string }> = {
  comida: { nome: 'Comida', icone: '🌾' },
  madeira: { nome: 'Madeira', icone: '🪵' },
  ouro: { nome: 'Ouro', icone: '🪙' },
};

const numero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

/** Arredonda para baixo: o jogador só pode gastar o que já foi produzido por inteiro. */
export function formatarNumero(valor: number): string {
  return numero.format(Math.floor(valor));
}

export function formatarTaxa(valorPorHora: number): string {
  return decimal.format(valorPorHora);
}

export function formatarDuracao(ms: number): string {
  const totalSeg = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(totalSeg / 3600);
  const min = Math.floor((totalSeg % 3600) / 60);
  const seg = totalSeg % 60;
  if (h > 0) return `${h} h ${String(min).padStart(2, '0')} min`;
  if (min > 0) return `${min} min${seg > 0 ? ` ${seg} s` : ''}`;
  return `${seg} s`;
}

/** Contagem curta para caber em caixas estreitas: "11:58" ou "1:05:09". */
export function formatarRelogio(ms: number): string {
  const totalSeg = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(totalSeg / 3600);
  const min = Math.floor((totalSeg % 3600) / 60);
  const seg = String(totalSeg % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(min).padStart(2, '0')}:${seg}` : `${min}:${seg}`;
}

/** Texto da carta do objetivo secreto. */
export function descreverObjetivo(
  objetivo: Objetivo,
  nomes: { regiao: (id: string) => string; jogador: (id: string) => string },
): { icone: string; titulo: string; texto: string } {
  switch (objetivo.tipo) {
    case 'duas_regioes':
      return {
        icone: '🗺️',
        titulo: 'Senhor de duas terras',
        texto: `Conquiste todos os territórios de ${nomes.regiao(objetivo.regioes[0])} e de ${nomes.regiao(objetivo.regioes[1])}. Cidades principais de outros jogadores não contam, porque não podem ser conquistadas.`,
      };
    case 'metade_do_mapa':
      return {
        icone: '👑',
        titulo: 'Mais da metade do reino',
        texto: `Domine ${Math.round(BALANCEAMENTO.objetivos.fracaoMetadeDoMapa * 100)}% dos territórios que podem ser conquistados. Cidades principais de outros jogadores não contam.`,
      };
    case 'territorios_defendidos':
      return {
        icone: '🛡️',
        titulo: 'Fronteiras de ferro',
        texto:
          `Tenha ${objetivo.territorios} territórios com pelo menos ${objetivo.guarnicaoMinima} soldados seus em cada um` +
          (objetivo.muralha ? ` e a Muralha da cidade no nível ${objetivo.muralha}.` : '.'),
      };
    case 'derrubar_rival':
      return {
        icone: '🗡️',
        titulo: 'A queda do rival',
        texto: `Reduza ${nomes.jogador(objetivo.rivalId)} apenas à cidade principal, conquistando você mesmo territórios dele. Se outro fizer isso antes, seu objetivo vira dominar mais da metade do mapa.`,
      };
    case 'populacao':
      return { icone: '🌾', titulo: 'Prosperidade', texto: `Chegue a ${objetivo.populacao} habitantes na sua cidade.` };
    case 'senhor_das_vilas':
      return {
        icone: '🏘️',
        titulo: 'Senhor das vilas',
        texto: `Tenha ${objetivo.vilas} vilas no nível ${objetivo.nivel} ao mesmo tempo (metade das vilas do mapa). Conquiste, melhore e defenda: uma vila saqueada por outro jogador volta ao nível 0.`,
      };
    case 'senhor_da_guerra':
      return {
        icone: '⚔️',
        titulo: 'Senhor da guerra',
        texto: `Vença ${objetivo.vitorias} batalhas contra outros jogadores, atacando ou defendendo. Batalhas contra bárbaros não contam.`,
      };
    case 'mestre_construtor':
      return {
        icone: '🏰',
        titulo: 'Mestre construtor',
        texto: `Leve ${objetivo.predios} prédios da sua cidade ao nível ${objetivo.nivel}. O Centro da Cidade precisa chegar lá primeiro.`,
      };
    case 'tesouro':
      return {
        icone: '💰',
        titulo: 'Tesouro do reino',
        texto: `Junte ${formatarNumero(objetivo.ouro)} de ouro guardado na sua cidade. Só cabe no Armazém nível máximo, e o ouro atrai saqueadores.`,
      };
    case 'velha_rixa':
      return {
        icone: '⚔️',
        titulo: 'Velha rixa',
        texto: `Os ${RACAS_INFO[objetivo.raca].plural} nunca pagaram pelo que fizeram ao seu povo. Conquiste ${objetivo.territorios} territórios diferentes de jogadores ${RACAS_INFO[objetivo.raca].plural}, ou deixe todos eles só com a cidade principal.`,
      };
    case 'monopolio_comercial':
      return {
        icone: '⚖️',
        titulo: 'Monopólio comercial',
        texto: `Controle todas as cidades livres do mapa ao mesmo tempo por ${objetivo.horas} horas seguidas. Se perder uma, o relógio recomeça.`,
      };
  }
}

/** Missões de início: o que fazer e onde, na ordem de `TIPOS_MISSAO`. */
export const MISSOES_INFO: Record<TipoMissao, { titulo: string; dica: string }> = {
  casa_2: { titulo: 'Evolua a Casa para o nível 2', dica: 'Mais casas, mais gente para trabalhar e lutar.' },
  quartel: { titulo: 'Construa o Quartel', dica: 'Sem ele não dá para treinar tropas.' },
  soldados_5: { titulo: 'Tenha 5 soldados', dica: 'Treine no painel Exército, aqui na Cidade.' },
  batedor: { titulo: 'Mande um batedor', dica: 'No Mapa, toque num vizinho e veja quantos bárbaros o defendem.' },
  primeiro_territorio: { titulo: 'Conquiste seu primeiro território', dica: 'Ataque um vizinho neutro com força de sobra (1,5× a defesa).' },
  armazem_3: { titulo: 'Evolua o Armazém para o nível 3', dica: 'Guarda mais e protege parte dos recursos contra saque.' },
  construcao: { titulo: 'Faça uma estrutura ou estrada', dica: 'No painel de um território seu, no Mapa.' },
  heroi: { titulo: 'Recrute um herói', dica: 'No painel Herói, depois do Quartel.' },
};

/** "120 🪵 · 40 🪙": só os recursos com valor. */
export function listarRecursos(valores: Recursos): string {
  return (Object.keys(RECURSOS_INFO) as Recurso[])
    .filter((r) => valores[r] > 0)
    .map((r) => `${formatarNumero(valores[r])} ${RECURSOS_INFO[r].icone}`)
    .join(' · ');
}
