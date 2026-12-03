// Textos para o jogador de cada motivo de recusa. Servidor e interface usam os mesmos.
import type { MotivoRecusaAtaque, MotivoRecusaMovimento, MotivoRecusaReforco } from './ataques.ts';
import type { MotivoRecusaInscricao } from './avisos.ts';
import { BALANCEAMENTO } from './balanceamento.ts';
import type { MotivoRecusaCambio } from './cambio.ts';
import type { MotivoRecusaCaravana } from './caravanas.ts';
import type { MotivoRecusaCancelamento } from './cancelamento.ts';
import type { MotivoRecusaAcordo } from './comercio.ts';
import type { MotivoRecusaArauto, MotivoRecusaCompra, MotivoRecusaPresente, MotivoRecusaTerminarObra } from './loja.ts';
import type { MotivoRecusaDestruicao, MotivoRecusaEstrada, MotivoRecusaEstrutura } from './estruturas.ts';
import type { MotivoRecusaMissao } from './missoes.ts';
import type { MotivoRecusaNome } from './nome.ts';
import type { MotivoRecusaOrdem } from './ordens.ts';
import type { MotivoRecusaPerfil } from './perfil.ts';
import type { MotivoRecusaPet } from './pets.ts';
import type { MotivoRecusaCarta, MotivoRecusaRespostaPacto } from './pombos.ts';
import type { MotivoRecusaEntradaSala, MotivoRecusaSala } from './salas.ts';
import type { MotivoRecusaPontoHeroi, MotivoRecusaRecrutamento, MotivoRecusaRedistribuir, MotivoRecusaTreinoHeroi } from './herois.ts';
import type { MotivoRecusaVila } from './povoados.ts';
import type { MotivoRecusaEvolucao } from './predios.ts';
import type { MotivoRecusaReconhecimento } from './reconhecimento.ts';
import type { MotivoRecusaAtualizacaoReporte, MotivoRecusaReporte } from './reportes.ts';
import type { MotivoRecusaAlocacao } from './producao.ts';
import type { MotivoRecusaTreino } from './treino.ts';

export const MENSAGENS_EVOLUCAO: Record<MotivoRecusaEvolucao, string> = {
  nivel_maximo: 'Este prédio já está no nível máximo.',
  acima_do_centro: 'Evolua o Centro da Cidade primeiro.',
  fila_cheia: 'A fila de obras está cheia (até 3). Espere uma terminar.',
  recursos_insuficientes: 'Recursos insuficientes.',
};

export const MENSAGENS_ALOCACAO: Record<MotivoRecusaAlocacao, string> = {
  valor_invalido: 'Quantidade de trabalhadores inválida.',
  acima_das_vagas: 'Não há vagas para tantos trabalhadores. Evolua o prédio.',
  populacao_insuficiente: 'Não há habitantes livres suficientes.',
};

export const MENSAGENS_TREINO: Record<MotivoRecusaTreino, string> = {
  sem_acampamento: 'Esse território não tem um acampamento militar seu pronto.',
  quantidade_invalida: 'Quantidade de tropas inválida.',
  fila_cheia: 'A fila do quartel está cheia. Espere um lote terminar.',
  sem_quartel: 'Construa um Quartel primeiro.',
  recursos_insuficientes: 'Recursos insuficientes.',
  populacao_insuficiente: 'Não há habitantes livres suficientes.',
  quartel_baixo: `Tropas de elite pedem o Quartel ${BALANCEAMENTO.qualidades.elite.quartelMinimo}.`,
  quartel_cheio: 'O Quartel não tem vaga para tantos soldados: evolua o Quartel ou perca alguns em batalha.',
};

export const MENSAGENS_ATAQUE: Record<MotivoRecusaAtaque, string> = {
  origem_invalida: 'As tropas precisam sair de um território seu.',
  nao_vizinho:
    'Só dá para atacar um território vizinho ao de onde as tropas saem ou, com acesso militar, vizinho às terras de quem deu o acesso.',
  alvo_proprio: 'Esse território já é seu.',
  sem_tropas: 'Escolha quantas tropas vão marchar.',
  tropas_insuficientes: 'Você não tem tantas tropas nesse território.',
  cidade_nao_conquistavel: 'Cidades principais podem ser saqueadas, mas nunca conquistadas.',
  protecao_iniciante: 'Nas primeiras 48 horas da temporada ninguém ataca jogadores. Os territórios neutros já podem ser atacados.',
  alvo_com_escudo: 'Esse jogador perdeu um território ou foi saqueado há pouco e está protegido por um escudo.',
  pacto_nao_agressao: 'Você tem um pacto de não agressão com esse jogador. Espere o pacto acabar para atacá-lo.',
};

export const MENSAGENS_MOVIMENTO: Record<MotivoRecusaMovimento, string> = {
  origem_invalida: 'As tropas precisam sair de um território seu.',
  destino_invalido: 'Só dá para mover tropas para um território seu. Para tomar outro, use Atacar.',
  mesmo_territorio: 'Escolha outro território como destino.',
  sem_caminho:
    'O destino não está ligado à origem por territórios seus (ou de quem te deu acesso militar): as tropas teriam de atravessar terra alheia.',
  sem_tropas: 'Escolha quantas tropas vão se mover.',
  tropas_insuficientes: 'Você não tem tantas tropas nesse território.',
};

export const MENSAGENS_RECONHECIMENTO: Record<MotivoRecusaReconhecimento, string> = {
  origem_invalida: 'O batedor precisa sair de um território seu.',
  nao_vizinho: 'O batedor só alcança territórios vizinhos aos seus ou, com acesso militar, vizinhos às terras de quem deu o acesso.',
  alvo_proprio: 'Esse território já é seu: você já sabe o que tem lá.',
  ouro_insuficiente: 'Falta ouro para pagar o batedor.',
};

export const MENSAGENS_ESTRUTURA: Record<MotivoRecusaEstrutura, string> = {
  territorio_invalido: 'Só dá para construir em territórios seus.',
  ja_tem_estrutura: 'Esse território já tem uma estrutura. É uma por território: destrua a atual para construir outra.',
  recursos_insuficientes: 'Recursos insuficientes.',
  acampamento_na_cidade: 'O acampamento militar vai num território conquistado, não na cidade (ela já tem o Quartel).',
  limite_acampamentos: 'Você já tem um acampamento militar. Destrua o atual para fazer outro.',
};

export const MENSAGENS_DESTRUICAO: Record<MotivoRecusaDestruicao, string> = {
  territorio_invalido: 'Só dá para destruir estruturas nos seus territórios.',
  sem_estrutura: 'Esse território não tem uma estrutura sua.',
};

export const MENSAGENS_ESTRADA: Record<MotivoRecusaEstrada, string> = {
  territorio_invalido: 'Só dá para fazer estrada em territórios seus.',
  ja_tem_estrada: 'Esse território já tem estrada.',
  recursos_insuficientes: 'Recursos insuficientes.',
};

export const MENSAGENS_CAMBIO: Record<MotivoRecusaCambio, string> = {
  sem_mercado: 'Construa o Mercado para trocar recursos.',
  recurso_invalido: 'Recurso desconhecido.',
  mesmo_recurso: 'Escolha recursos diferentes para trocar.',
  quantidade_invalida: `Troque pelo menos ${BALANCEAMENTO.cambio.minimo} de uma vez.`,
  recursos_insuficientes: 'Você não tem tudo isso para trocar.',
  armazem_cheio: 'O que você receberia não cabe no Armazém.',
};

export const MENSAGENS_REFORCO: Record<MotivoRecusaReforco, string> = {
  origem_invalida: 'As tropas precisam sair de um território seu.',
  sem_acesso: 'Só dá para reforçar um território de quem tem acesso militar com você, por um caminho de terras suas ou dele.',
  sem_tropas: 'Escolha pelo menos uma tropa.',
  tropas_insuficientes: 'Você não tem tantas tropas nesse território.',
};

export const MENSAGENS_ACORDO: Record<MotivoRecusaAcordo, string> = {
  acordos_demais: `Cada jogador pode ter no máximo ${BALANCEAMENTO.comercio.acordosMaximos} acordos comerciais ao mesmo tempo.`,
  sem_rota: 'Não há rota entre as duas cidades só por terras de vocês dois. Expandam-se um em direção ao outro.',
};

export const MENSAGENS_ORDEM: Record<MotivoRecusaOrdem, string> = {
  ordem_invalida: 'Ordem desconhecida.',
  sem_pombal: 'Construa o Pombal para mandar ordens às tropas.',
  pombal_baixo: `Recuar pede o Pombal ${BALANCEAMENTO.pombos.ordens.recuarDesdeNivel}; desviar, o Pombal ${BALANCEAMENTO.pombos.ordens.desviarDesdeNivel}.`,
  sem_pombos: 'Todos os seus pombos estão voando. Espere um chegar.',
  marcha_invalida: 'Essa marcha não pode receber essa ordem.',
  ja_tem_ordem: 'Já há um pombo levando uma ordem para essa marcha.',
  pombo_tarde: 'O pombo não alcança essas tropas antes de elas chegarem.',
};

export const MENSAGENS_PONTO_HEROI: Record<MotivoRecusaPontoHeroi, string> = {
  sem_heroi: 'Recrute um herói primeiro.',
  atributo_invalido: 'Atributo desconhecido.',
  sem_pontos: 'O herói não tem pontos livres: suba de nível treinando ou lutando.',
  atributo_no_maximo: `Cada atributo vai até ${BALANCEAMENTO.herois.pontosMaximosPorAtributo} pontos.`,
};

export const MENSAGENS_REDISTRIBUIR: Record<MotivoRecusaRedistribuir, string> = {
  sem_heroi: 'Recrute um herói primeiro.',
  sem_pontos_usados: 'O herói ainda não tem pontos distribuídos.',
  em_treino: 'O herói está treinando.',
  ferido: 'O herói está ferido.',
  em_marcha: 'O herói está em marcha: espere ele parar num território.',
  recursos_insuficientes: 'Recursos insuficientes para trocar os pontos.',
};

export const MENSAGENS_CARAVANA: Record<MotivoRecusaCaravana, string> = {
  sem_mercado: 'Construa o Mercado para mandar caravanas.',
  destinatario_invalido: 'Essa caravana não tem para onde ir: o jogador precisa ter cidade nesta temporada.',
  quantidade_invalida: `Mande pelo menos ${BALANCEAMENTO.caravana.minimo} de recursos, em números inteiros.`,
  recursos_insuficientes: 'Você não tem tudo isso no estoque.',
  caravanas_demais: `No máximo ${BALANCEAMENTO.caravana.emCaminhoMaximo} caravanas a caminho ao mesmo tempo.`,
};

export const MENSAGENS_MISSAO: Record<MotivoRecusaMissao, string> = {
  missao_desconhecida: 'Missão desconhecida.',
  ja_resgatada: 'Essa recompensa já foi pega.',
  nao_cumprida: 'Essa missão ainda não foi cumprida.',
};

export const MENSAGENS_CANCELAMENTO: Record<MotivoRecusaCancelamento, string> = {
  item_invalido: 'Esse item não está mais na fila. Talvez já tenha terminado.',
};

export const MENSAGENS_TERMINAR_OBRA: Record<MotivoRecusaTerminarObra, string> = {
  sem_obra: 'Nenhuma obra sendo feita agora.',
  item_invalido: 'Só dá para terminar a obra que está sendo feita agora. Talvez ela já tenha terminado.',
  predio_proibido: 'A Muralha não pode ser terminada com gemas.',
  nivel_alto: `Só obras até o nível ${BALANCEAMENTO.loja.terminarObra.nivelMaximo} podem ser terminadas com gemas.`,
  gemas_insuficientes: 'Gemas insuficientes. Compre mais na loja (💎 no alto da tela).',
};

export const MENSAGENS_VILA: Record<MotivoRecusaVila, string> = {
  povoado_invalido: 'Só dá para melhorar vilas suas.',
  nivel_maximo: 'Esta vila já está no nível máximo.',
  recursos_insuficientes: 'Recursos insuficientes.',
};

export const MENSAGENS_RECRUTAMENTO: Record<MotivoRecusaRecrutamento, string> = {
  ja_tem_heroi: `Sem vaga para outro herói: o Quartel ${BALANCEAMENTO.herois.quartelPorHeroi.slice(1).join(' e o ')} liberam mais um cada.`,
  sem_quartel: 'Construa o Quartel para recrutar um herói.',
  nome_invalido: 'O nome precisa ter de 2 a 20 letras.',
  sem_populacao: 'Falta um habitante livre para virar herói.',
  recursos_insuficientes: 'Recursos insuficientes.',
};

export const MENSAGENS_TREINO_HEROI: Record<MotivoRecusaTreinoHeroi, string> = {
  sem_heroi: 'Você ainda não tem um herói.',
  nivel_maximo: 'Seu herói já está no nível máximo.',
  em_treino: 'Seu herói já está treinando.',
  ferido: 'Seu herói está ferido e precisa se recuperar antes de treinar.',
  em_marcha: 'O herói está em marcha. Ele treina quando chegar a um território.',
  recursos_insuficientes: 'Recursos insuficientes.',
};

export const MENSAGENS_CARTA: Record<MotivoRecusaCarta, string> = {
  sem_pombal: 'Construa um Pombal para mandar cartas.',
  sem_pombos: 'Todos os seus pombos estão voando. Espere um chegar ou evolua o Pombal.',
  destinatario_invalido: 'Escolha outro jogador desta temporada.',
  carta_vazia: 'Escreva a carta ou faça uma proposta.',
  texto_longo: `A carta pode ter no máximo ${BALANCEAMENTO.pombos.tamanhoTexto} letras.`,
  proposta_invalida: 'Proposta desconhecida.',
  horas_invalidas: `O pacto dura de ${BALANCEAMENTO.pombos.pacto.horasMinimas} a ${BALANCEAMENTO.pombos.pacto.horasMaximas} horas; o acordo comercial, de ${BALANCEAMENTO.comercio.horasMinimas} a ${BALANCEAMENTO.comercio.horasMaximas}.`,
};

export const MENSAGENS_INSCRICAO_AVISOS: Record<MotivoRecusaInscricao, string> = {
  inscricao_invalida: 'O navegador não mandou uma inscrição de avisos válida. Recarregue o jogo e tente de novo.',
  sem_tipos: 'Escolha pelo menos um tipo de aviso.',
};

export const MENSAGENS_RESPOSTA_PACTO: Record<MotivoRecusaRespostaPacto, string> = {
  sem_proposta: 'Essa carta não traz proposta para você.',
  ainda_voando: 'A carta ainda não chegou.',
  ja_respondida: 'Essa proposta já foi respondida.',
  proposta_expirada: 'A proposta expirou. Peça outra a quem mandou.',
  objetivo_em_jogo:
    'Um de vocês está segurando o objetivo cumprido: enquanto o relógio corre, não vale pacto de não agressão. Acesso militar continua valendo.',
};

export const MENSAGENS_NOME: Record<MotivoRecusaNome, string> = {
  nome_vazio: 'Escreva um nome.',
  nome_longo: 'O nome pode ter no máximo 24 caracteres.',
  nome_em_uso: 'Outro jogador já usa esse nome.',
};

export const MENSAGENS_PERFIL: Record<MotivoRecusaPerfil, string> = {
  cor_invalida: 'Escolha uma cor da paleta.',
  cor_em_uso: 'Outro jogador desta temporada já usa essa cor.',
  cor_secundaria_invalida: 'Escolha a segunda cor da paleta.',
  padrao_invalido: 'Padrão de bandeira desconhecido.',
  emblema_invalido: 'O emblema tem uma camada inválida.',
  camadas_demais: 'O emblema pode ter no máximo 20 camadas.',
  descricao_longa: 'A descrição pode ter no máximo 280 caracteres.',
  item_nao_comprado: 'Esse padrão ou forma é do pacote de bandeiras exclusivas da loja (💎).',
};

export const MENSAGENS_COMPRA: Record<MotivoRecusaCompra, string> = {
  item_invalido: 'Item desconhecido na loja.',
  ja_comprado: 'Você já tem esse item.',
  sem_temporada: 'Esse item vale para a temporada, e nenhuma está em andamento.',
  gemas_insuficientes: 'Gemas insuficientes. Compre mais na loja.',
  pedido_longo: `Conte como quer ser lembrado em até ${BALANCEAMENTO.loja.pedidoCronicaMaximo} letras.`,
};

export const MENSAGENS_ARAUTO: Record<MotivoRecusaArauto, string> = {
  texto_vazio: 'Escreva o que o arauto vai anunciar.',
  texto_longo: `O arauto anuncia no máximo ${BALANCEAMENTO.loja.arauto.tamanhoMaximo} letras.`,
  arauto_no_ar: 'Seu arauto ainda está anunciando. Espere ele terminar para mandar outro.',
  gemas_insuficientes: 'Gemas insuficientes. Compre mais na loja.',
};

export const MENSAGENS_PRESENTE: Record<MotivoRecusaPresente, string> = {
  quantidade_invalida: `Presenteie de 1 a ${BALANCEAMENTO.loja.presenteMaximo} gemas.`,
  para_si_mesmo: 'Não dá para presentear a si mesmo.',
  gemas_insuficientes: 'Você não tem todas essas gemas.',
};

export const MENSAGENS_PET: Record<MotivoRecusaPet, string> = {
  pet_nao_comprado: 'Esse pet ainda não é seu: compre na loja (💎).',
  pet_refem: 'Seu pet está refém. Resgate ele antes de trocar.',
  pet_nao_e_refem: 'Esse pet não está refém.',
  preco_invalido: `Peça de 1 a ${BALANCEAMENTO.pets.resgateMaximo} de ouro.`,
  sem_preco: 'Quem sequestrou ainda não pediu um resgate.',
  preco_mudou: 'Quem sequestrou mudou o preço do resgate. Confira o valor novo antes de pagar.',
  ouro_insuficiente: 'Você não tem o ouro do resgate.',
};

export const MENSAGENS_REPORTE: Record<MotivoRecusaReporte, string> = {
  tipo_invalido: 'Escolha se é um bug ou uma sugestão.',
  area_invalida: 'Escolha a parte do jogo.',
  gravidade_invalida: 'Diga o quanto o bug atrapalha.',
  titulo_curto: `O título precisa de pelo menos ${BALANCEAMENTO.reportes.tituloMinimo} letras.`,
  titulo_longo: `O título pode ter no máximo ${BALANCEAMENTO.reportes.tituloMaximo} letras.`,
  texto_vazio: 'Conte o que aconteceu (bug) ou como seria a ideia (sugestão).',
  texto_longo: `Cada campo pode ter no máximo ${BALANCEAMENTO.reportes.textoMaximo} letras.`,
  envios_demais: 'Muitos envios em pouco tempo. Tente de novo daqui a pouco.',
};

export const MENSAGENS_ATUALIZACAO_REPORTE: Record<MotivoRecusaAtualizacaoReporte, string> = {
  nao_organizador: 'Só o organizador muda o status.',
  status_invalido: 'Status desconhecido.',
  resposta_longa: `A resposta pode ter no máximo ${BALANCEAMENTO.reportes.respostaMaxima} letras.`,
};

export const MENSAGENS_TITULO: Record<'titulo_nao_comprado', string> = {
  titulo_nao_comprado: 'Esse título ainda não é seu: compre na loja (💎).',
};

export const MENSAGENS_SALA: Record<MotivoRecusaSala, string> = {
  nao_organizador: 'Só quem criou este mundo (ou o organizador) pode mexer nele.',
  salas_demais: `Você já tem ${BALANCEAMENTO.salas.criadasPorJogador} mundos criados. Arquive um para criar outro.`,
  nome_vazio: 'Dê um nome à sala.',
  nome_longo: `O nome da sala pode ter no máximo ${BALANCEAMENTO.salas.nomeMaximo} letras.`,
  nome_em_uso: 'Já existe uma sala com esse nome.',
  acesso_invalido: 'Escolha se a sala é aberta ou só para convidados.',
  jogadores_invalido: `A sala tem de ${BALANCEAMENTO.salas.jogadoresMinimo} a ${BALANCEAMENTO.mapa.jogadoresMaximo} jogadores.`,
  duracao_invalida: `A temporada dura de ${BALANCEAMENTO.salas.duracaoMinimaDias} a ${BALANCEAMENTO.salas.duracaoMaximaDias} dias.`,
  semente_invalida: 'A semente é um número inteiro de 0 a 999.999.999.',
};

export const MENSAGENS_ENTRADA_SALA: Record<MotivoRecusaEntradaSala, string> = {
  sala_arquivada: 'Esta sala foi arquivada.',
  sem_convite: 'Esta sala é só para convidados.',
  partidas_demais: `Você já joga ${BALANCEAMENTO.salas.partidasPorJogador} partidas ao mesmo tempo. Entre nesta quando uma delas acabar.`,
};
