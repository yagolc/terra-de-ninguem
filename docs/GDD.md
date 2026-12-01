# GDD — Terra de Ninguém

Oct 29, 2026 · @Yago

## Visão geral

Terra de Ninguém é um jogo de estratégia medieval e assíncrono em que cada jogador constrói sua cidade aos poucos e disputa territórios com os amigos em um mapa compartilhado. Junta a evolução de cidade de Social Empires com a conquista de territórios e a diplomacia de War.

- **Público:** grupo fechado de até 8 amigos, com entrada só por convite.
- **Plataforma:** navegador, com UI responsiva para desktop e celular (PWA instalável).
- **Ritmo:** cada um entra quando pode. A cidade produz mesmo com o jogador offline, e ataques podem chegar a qualquer momento.
- **Formato:** partidas em temporadas, com fim, vencedor e reset do mapa.

## Pilares de design

1. **Estratégia acima da sorte.** Composição do exército, terreno e informação decidem a batalha. A aleatoriedade fica em no máximo ±10% do resultado.
2. **Tensão sem frustração.** Ataques surpresa existem, mas ninguém perde tudo de uma vez.
3. **Escolhas com custo.** Cada habitante é trabalhador ou soldado, nunca os dois. Crescer e atacar competem pelos mesmos recursos.
4. **A diplomacia é o jogo.** Alianças, pactos e traições entre amigos são o centro da diversão.
5. **Sessões curtas.** Uma visita de 5 a 10 minutos já rende progresso.

## Loop principal

&#91;embedded content: loop principal · 4 etapas\]

A cidade produz em tempo real, mesmo com o jogador offline. Uma visita típica: coletar o que foi produzido, iniciar uma construção, treinar tropas e mandar um ataque. O resultado chega horas depois, num relatório.

## Recursos e população

São quatro recursos. A população é o recurso central, porque todo habitante precisa escolher entre produzir e lutar.

| Recurso | Como é gerado | Para que serve |
| --- | --- | --- |
| População | Casas, até um limite por nível | Vira trabalhador (produz) ou soldado (luta) |
| Comida | Fazendas, com trabalhadores alocados | Treinar e manter tropas; crescimento da população |
| Madeira | Serraria, com trabalhadores alocados | Construir e evoluir prédios |
| Ouro | Mercado e saque de inimigos | Unidades avançadas, evoluções e diplomacia |

- A produção depende de quantos trabalhadores estão alocados. Um exército grande deixa a economia fraca.
- Tropas consomem comida continuamente. Se a comida acabar, as tropas desertam aos poucos.
- **Qualidade das tropas** (desde a temporada 6): cada classe pode ser recruta (×0,6 de força, custo ×0,4, treino 3× mais rápido, soldo ×0,1), soldado (o de sempre) ou elite (×2,5 de força, custo ×4 + 60 de ouro por unidade, treino 4× mais lento, soldo ×4, só com o Quartel 7). O triângulo vale entre classes. Com o teto do Quartel, o jogador escolhe muitos e baratos ou poucos e fortes; no fim do jogo a força depende do ouro (economia e acordos).
- **Teto do exército** (desde a temporada 6): o Quartel limita o exército a 24 + 6 vagas por nível (30 no nível 1, 84 no 10), contando tropas paradas, em marcha e em treino; o limite real é o menor entre isso e a população. Motivo: com a Casa 10, 95% da população podia virar soldado.
- **Desde a temporada 6:** cada soldado recebe **soldo em ouro** (lanceiro e arqueiro 0,3/h, cavalaria 0,6/h); sem ouro, desertam como sem comida. **Todo habitante come** 0,5 de comida por hora; sem comida, a população para de crescer. O **Mercado troca recursos** (3 por 1 no nível 1, até 2 por 1 no 10). O bônus de cada território subiu de 10% para **20%**. Motivo (temporada 5): manter exército era de graça, a comida sobrava e o ouro era o gargalo; quem subia Casa e vilas primeiro virava bola de neve.
- O armazém define quanto você guarda e protege uma parte contra saques.
- Os valores exatos de produção e custo ficam para a fase de balanceamento.

## Cidade e prédios

A cidade começa com Centro da Cidade nível 1, e ele limita o nível máximo de todos os outros prédios, menos o Armazém, que pode ficar um nível acima (desde 18/11/2026: sem isso o Centro 10, 7.689 de madeira, não cabia no Armazém 9). Construir e evoluir leva tempo real e custa recursos. As obras ficam numa fila de até 3, feitas uma de cada vez; o treino de tropas tem fila própria, de até 5 lotes. Qualquer item das duas filas pode ser cancelado, com confirmação, e devolve 100% do custo (desde a temporada 4); a obra cancelada leva junto as que dependiam dela.

| Prédio | Função | No MVP? |
| --- | --- | --- |
| Centro da Cidade | Desbloqueia prédios e define o nível máximo | Sim |
| Casa | Aumenta o limite de população | Sim |
| Fazenda | Produz comida | Sim |
| Serraria | Produz madeira | Sim |
| Mercado | Produz ouro; depois, troca entre recursos | Sim |
| Armazém | Capacidade de estoque e proteção contra saque | Sim |
| Quartel | Treina unidades | Sim |
| Muralha | Bônus de defesa da cidade | Sim |
| Pombal | Pombos-correio: cartas e propostas de pacto e de acesso militar (até o nível 5) | Desde a temporada 4 |
| Torre de vigia | Revela ataques chegando | Fase 2 |
| Embaixada | Permite criar e entrar em alianças | Fase 2 |

## Unidades e combate

O combate segue um triângulo de vantagens: lanceiro vence cavalaria, cavalaria vence arqueiro, arqueiro vence lanceiro. Contra o tipo que ela vence, uma unidade causa o dobro de dano.

| Unidade | Vence | Perde para | Perfil |
| --- | --- | --- | --- |
| Lanceiro | Cavalaria | Arqueiro | Barato, bom na defesa |
| Arqueiro | Lanceiro | Cavalaria | Dano alto, vida baixa |
| Cavalaria | Arqueiro | Lanceiro | Rápida, cara, boa no ataque e no saque |

Cada unidade ocupa 1 de população e consome comida. Na fase 4 entram unidades de cerco (contra muralhas) e heróis.

**Resolução da batalha** (automática, no servidor, quando a marcha chega):

1. Calcula a força de cada lado, aplicando o triângulo de vantagens.
2. Aplica os modificadores: muralha, terreno e variação aleatória de ±10%.
3. Distribui as perdas proporcionalmente à diferença de força.
4. Se o atacante vencer, saqueia ou conquista o alvo.
5. Gera um relatório de batalha para os dois lados.

## Mapa e territórios

O mapa é dividido em territórios ligados por fronteiras, como no War. Um mapa novo é gerado a cada temporada, então ninguém decora as melhores posições. Cada jogador começa com sua cidade num território próprio, e só é possível atacar territórios vizinhos aos seus.

- **Territórios neutros** começam guardados por tropas bárbaras e servem para expansão no início da temporada.
- **Bônus por território:** cada um dá um bônus de produção (+comida, +madeira ou +ouro).
- **Terreno:** planície (neutro), floresta (bônus para arqueiros na defesa) e montanha (bônus de defesa geral).
- **Distância:** o tempo de marcha depende da distância e da unidade mais lenta do exército.
- **Tamanho:** Até 8 jogadores, com 6 territórios por jogador mais 6 (42 com 6 jogadores, 54 com 8; até a temporada 3 eram 4 por jogador). Acima de 30 territórios o mapa cresce junto, e cada território mantém o tamanho. Cidades livres: 3, ou 4 com 7 ou 8 jogadores.
- **Cidades na borda:** as cidades iniciais sempre encostam na borda do mapa; o centro, cercado por todos os lados, fica para as cidades livres e os neutros.
- **Rios e cordilheiras:** metade das fronteiras entre regiões vira barreira (cordilheira se um dos lados é montanha, rio nos outros). Não dá para atacar, mover nem fazer estrada por ali; o mapa continua todo ligado e nenhum território fica com menos de 2 vizinhos. Assim surgem passagens e linhas naturais de defesa, e as cidades ficam a pelo menos 3 fronteiras umas das outras.
- **Povoados:** alguns territórios têm uma vila ou uma cidade livre. Tomado de outro jogador, o povoado só dá bônus depois de 24 h de lealdade (neutro, dá na hora). Retomado por quem já foi dono (desde a temporada 5), o povo volta ao antigo senhor: a lealdade é a que ele tinha ao perder (leal na hora, se já era), mesmo que o povoado tenha passado por outros donos no meio; cair para os bárbaros (horda ou rebelião) apaga essa memória.
  - **Vilas** (cerca de 6 por mapa, guarda fraca): neutras, têm um estoque que o saque leva inteiro e que volta a encher em 8 h. Conquistadas, viram do dono no nível 1 e dão +5 de população máxima por nível (até 3). Saqueada por outro jogador, a vila volta ao nível 0.
  - **Milícia local** (desde a temporada 6): todo território de jogador, menos a cidade principal, tem lanceiros que defendem sem ocupar população nem comer: 3 na conquista, +1 a cada 6 h de posse, até 8. As baixas só voltam com o tempo, e o novo dono recomeça do 3. Antes, 59% dos territórios tomados de jogadores na temporada 5 estavam vazios.
  - **Cidades livres** (3 no meio do mapa, guarda forte e muralha própria de +30%): dão +60 de ouro por hora. Na primeira conquista, 5 lanceiros de milícia passam a defendê-la para o conquistador, sem ocupar população nem comer. Ter todas por 12 h seguidas é o monopólio comercial, que vence a temporada (veja abaixo).

## Raças, crônica e herdeiro do trono

**Perfil:** tocando no nome no alto da tela, o jogador abre o próprio perfil e edita nome, descrição (até 280 caracteres) e bandeira: cor principal (de uma paleta de 11, sem repetir a de outro jogador da temporada, porque pinta os territórios no mapa), segunda cor, padrão (lisa, faixa, dividida, cruz, diagonal, xadrez, borda) e emblema no centro. O emblema é montado com até 20 camadas de formas geométricas (círculo, estrela, meia-lua, escudo, espada, chama, asa, coroa real, ramo de louro, águia, flor-de-lis e outras 32), cada uma com posição, tamanho, largura e altura (para esticar), rotação, cor e espelho; há 20 emblemas prontos para começar, 12 deles brasões (escudos com coroa, louros, águia, flor-de-lis, chaves, torres…). O mapa mostra a bandeira inteira, com o emblema, ao lado da cidade e nos territórios do jogador. O nome tem de 1 a 24 caracteres e não pode repetir o de outro jogador, sem contar maiúsculas e acentos. Tudo vale para todas as temporadas. O perfil de qualquer jogador (pelo placar) mostra a temporada atual (colocação, pontos, territórios, habitantes, vitórias), o histórico (temporadas, títulos, melhor colocação, raça em cada uma) e as rivalidades (vitórias e derrotas contra cada jogador), essas só de temporadas encerradas, para não revelar as guerras em andamento.

**Raças** (desde a temporada 3): ao fundar a cidade, cada jogador escolhe nome e raça, que vale a temporada toda e é pública. Cada uma tem vantagem e desvantagem pequenas, que somam com o herói:

| Raça | Vantagem | Desvantagem |
| --- | --- | --- |
| Humano | +20% de crescimento da população, +10% no limite das casas | nenhuma |
| Elfo | +20% de defesa em floresta, +20% de madeira | população cresce 10% mais devagar |
| Orc | +10% de ataque, +10% de carga de saque | −10% de defesa |
| Anão | +20% de defesa em montanha, +15% de ouro | marchas 15% mais lentas |

**Crônica:** cada temporada abre com um capítulo da lore (na primeira entrada, com "Pular"), que fica para reler em Regras. A temporada 3 conta a queda da Casa de Eduardo, vencedor da temporada 2, e a chegada de elfos, anões e orcs.

**Herdeiro do trono:** o vencedor da temporada anterior entra com título e coroa no mapa, e a cidade dele começa com a Guarda Real (10 lanceiros fora da população, que não comem nem marcham e não voltam se morrerem). Em troca, tem a cabeça a prêmio: cada batalha vencida contra ele vale +10 pontos a mais.

## Heróis

**Desde a temporada 6, herói por pontos:** recrutar custa 150 de comida, 100 de madeira e 100 de ouro; o herói começa sem bônus e cada nível acima do 1 dá um ponto para ataque (+4%), defesa (+5%), velocidade (+5%), carga (+5%) ou administração (+3%), até 5 em cada. Sobe de nível treinando (comida, madeira e ouro crescendo 40% por nível: uns 4 mil de ouro do 2 ao 10) ou com experiência de batalha (1 por inimigo abatido, +5 vencendo jogador, +2 bárbaros; 10 × nível para subir, 450 do 1 ao 10). Trocar os pontos custa recursos e 2 h de treino. Motivo: a especialidade única prendia o jogador a um bônus só, e o treino só em ouro disputava com o Centro 10.

Até a temporada 5: com o Quartel construído, cada jogador recruta **um herói** por temporada (300 de ouro), com nome e uma especialidade que não muda. Ele ocupa 1 de população, não come e nunca morre. O bônus cresce por nível conforme a especialidade: Intendente +2% (até +20% no nível 10), que rende sempre, mesmo parado na cidade; Comandante +3% (até +30%); Castelão, Desbravador e Saqueador +4% (até +40%). Os de guerra valem mais porque só ajudam na marcha ou no território e arriscam ferimento (até a temporada 3, todos davam +2%).

| Especialidade | Bônus |
| --- | --- |
| Comandante | Força de ataque da marcha em que ele vai |
| Castelão | Defesa do território onde ele está |
| Desbravador | Velocidade das marchas com ele (ida e volta) |
| Saqueador | Carga de saque das tropas com ele (cidades e vilas) |
| Intendente | Na cidade: toda a produção e o crescimento da população. Noutro território próprio: o dobro, só no recurso daquele território |

Para subir de nível, ele treina pagando ouro, em qualquer território onde estiver parado (não em marcha; até a temporada 4, só na cidade), (de 200 no nível 2 a ~5.100 no 10; ~15.000 no total) e fica ocupado durante o treino. Vai nas marchas de ataque e movimento junto com pelo menos 1 soldado. Se o exército dele perde, ou o território onde ele está perde uma defesa, ele fica ferido por 6 h (até a temporada 3: 12 h) e volta para a cidade. É secreto: os outros só o veem com batedor ou em relatório de batalha.

## Ataques, defesa e proteções

Ataques podem chegar sem aviso a qualquer hora. Três proteções evitam que alguém entre no jogo e encontre a cidade destruída.

**Tipos de ataque**

- **Saque:** rouba recursos sem tomar o território.
- **Conquista:** toma um território que não seja a cidade principal. Exige vencer a batalha com margem.

**Proteções**

- **Ninguém perde tudo:** o saque leva no máximo 30% do estoque desprotegido, e o armazém guarda uma parte fora do alcance.
- **Acordo comercial** (desde a temporada 6): proposta por carta, de 12 a 72 h; os dois ganham ouro por hora (6 + 0,15 por légua entre as cidades, até 20) enquanto houver rota entre as cidades só por terras dos dois. Público (rota no mapa), no máximo 2 por jogador, rompido na hora se um atacar o outro. O ouro a mais vem da diplomacia, não de produção maior para todos.
- **Caravanas** (desde a temporada 6): recursos de um jogador para outro, andando de cidade a cidade (15 léguas/h) e chegando com 90% (taxa de 10%); precisam do Mercado, no máximo 2 a caminho; quem recebe ganha uma carta. Para tributo, comprar a paz, ajudar aliado, pagar resgate.
- **Eventos globais** (desde a temporada 6): nos dias 7 e 14, um evento de 48 h para todos, anunciado 24 h antes e sorteado pela temporada sem repetir: colheita farta (+25% comida), febre do ouro (+25% ouro), peste (−50% crescimento) ou inverno (marchas que saem 25% mais lentas). Muda a cara de cada semana sem ferir o pilar da sorte (todos sabem antes e todos sofrem igual).
- **Ordens por pombo** (desde a temporada 6): um pombo persegue uma marcha do jogador para ela recuar (Pombal 1) ou desviar para um vizinho do destino (só ataques, Pombal 3); precisa alcançar antes da chegada e ocupa um pombo até entregar. As tropas partem de onde estavam, e a torre do alvo antigo deixa de vê-las: dá para fingir um ataque e virar para outro.
- **Encontro na estrada** (desde a temporada 6): marchas de jogadores diferentes no mesmo caminho em sentidos opostos lutam onde se cruzam, em campo aberto (sem muralha, paliçada, milícia nem terreno); quem vence segue, quem perde volta. Quem tem acordo em vigor passa direto; batedores e retornos não lutam. Assim, esvaziar a origem para atacar tem risco: o defensor pode interceptar no caminho.
- **Reforço aliado** (desde a temporada 6): com acesso militar, um jogador manda tropas defender um território do parceiro; elas lutam junto em toda defesa (perdas divididas na proporção), continuam dele (comida e soldo) e voltam sozinhas quando o acesso acaba ou o território muda de dono. Transforma o 1 contra 2 em 2 contra 2.
- **Cerco** (desde a temporada 6): quem é atacado por 2 jogadores diferentes em 12 h fica sitiado por 12 h, com +20% de defesa em todas as batalhas (já na que abre o cerco), à vista de todos no mapa (⚔️). Quem segura o objetivo cumprido não entra em cerco. Motivo: na temporada 5, um contra dois era quase impossível.
- **Escudo pós-derrota:** quem perde um território ou tem a cidade principal saqueada fica 8 h sem poder ser atacado. Desde a temporada 5 (no meio dela), vila saqueada e conquista vencida sem a folga para tomar o território não dão escudo: o defensor não perdeu nada que justifique, e o atacante pode tentar de novo.
- **Reforço que chega tarde (desde a temporada 4):** se o território de destino de um movimento é tomado enquanto as tropas andam, elas lutam ao chegar para retomá-lo, como numa conquista. Não quebra o escudo de quem mandou, porque ele não escolheu atacar. Antes, elas iam direto para a cidade, sem aviso.
- **Proteção de iniciante:** nas primeiras 48 horas da temporada, ninguém ataca jogadores.
- **Jogador ausente (desde a temporada 5, no meio dela):** abrir o jogo ou mandar qualquer comando conta como presença. Depois de 3 dias sem presença, o jogador fica 💤 Ausente (público no mapa e no placar) e, a cada 12 h, um território dele (o mais longe da cidade, em fronteiras) se rebela e vira neutro. A guarnição rebelde é a maior entre as tropas que ele deixou ali e 40% do exército médio dos jogadores ativos, nunca menos de 20 (mistura de lanceiros, arqueiros e cavalaria), para o território não virar presente e acompanhar o ritmo da temporada. Estrutura e estrada caem; o povoado perde a posse; o herói que estava lá volta para a cidade. A cidade principal nunca se rebela. Um dia antes, o celular avisa; cada rebelião também. Quem volta ganha 12 h de escudo. Ausentes não são alvo de hordas. Motivo: territórios de quem largou o jogo ficavam parados no mapa, de graça para o vizinho ou bloqueando caminhos. Números em `BALANCEAMENTO.ausencia`.
- **Cidade principal nunca é eliminada:** pode ser saqueada, mas não conquistada.

**Informação**

- Sem torre de vigia, o defensor só descobre o ataque no relatório.
- Com torre de vigia, ele vê exércitos chegando e pode reforçar a defesa ou pedir ajuda a um aliado. Níveis mais altos revelam o tamanho e a composição do exército.
- Notificações no celular avisam do ataque, se o jogador tiver torre.
- **Avisos no celular (desde a temporada 5):** cada jogador ativa no perfil, por aparelho, e escolhe os tipos: torre vê tropas ou batedor vindo, batalha terminou (atacante e defensor), carta ou resposta a proposta chegou, horda bárbara vem ou atacou, e alguém cumpriu o objetivo (para todos: é a hora de reagir). Saem no minuto seguinte ao acontecimento. No iPhone, só com o jogo instalado na tela inicial.
- **Acampamento militar (desde a temporada 5):** quarta estrutura de território, só em território conquistado (nunca na cidade principal) e no máximo um por jogador. Custa 300 de comida, 400 de madeira e 200 de ouro, com 2 h de obra (caro de propósito: a primeira ideia era o dobro, cortada pela metade). Pronto, o Quartel da cidade escolhe onde cada lote fica pronto: na cidade ou no acampamento, já na frente de batalha. Custo, tempo, fila e população são os de sempre (os soldados saem da cidade). Se o acampamento cair ou for destruído, os lotes que ficariam prontos nele ficam prontos na cidade. Secreto como as outras estruturas.
- **Destruir estrutura (desde a temporada 5):** o dono pode destruir a estrutura do próprio território (pronta ou em obra), sem receber nada de volta, para construir outra no lugar.
- **Estrada (desde a temporada 4):** feita num território próprio, à parte da estrutura (madeira e ouro, 30 min). Tropas movidas entre dois territórios próprios com estrada pronta andam 2× mais rápido, para reforçar antes do ataque chegar; ataques não usam estrada. É pública (todos a veem no mapa) e destruída na conquista.

## Hordas bárbaras (desde a temporada 4)

Para os bárbaros não acabarem no 4º dia: depois da proteção de iniciante, a cada 24 h uma horda sai da borda do mapa contra um território (a cidade inclusive) de um dos 3 primeiros do placar, sorteado. Todos a veem 6 h antes de chegar (seta no mapa e aviso no alto). Começa com uns 5 soldados e ganha 5 a cada horda (±10%). Defendeu: o dono ganha ouro (60 na primeira, +30 a cada uma). Perdeu na cidade: a horda saqueia e vai embora. Perdeu num território comum, com folga para conquistar (1,5×): ele vira neutro, com os bárbaros que sobraram de guarda. A batalha usa as mesmas regras (muralha, paliçada, herói, raça, Guarda Real, milícia).

## Primeiros passos (desde a temporada 4)

Para quem começa devagar não ficar para trás antes da primeira guerra, a tela Cidade mostra missões curtas, cada uma com um prêmio em recursos (pego uma vez, quando a missão está cumprida, até o limite do armazém): Casa nível 2, construir o Quartel, ter 5 soldados, mandar um batedor, conquistar o primeiro território, Armazém nível 3, fazer uma estrutura ou estrada e recrutar um herói. Somadas, dão cerca de 600 de comida, 700 de madeira e 310 de ouro.

## Diplomacia e alianças

**Pombos e pactos (desde a temporada 4):** o Pombal solta pombos-correio que levam cartas (até 1300 letras) da cidade de um jogador à de outro, a 60 léguas/h no nível 1 (+25% por nível): de ~10 min para o vizinho a pouco mais de 1 h para o outro lado do mapa. Cada nível dá 2 pombos, e cada carta ainda voando ocupa um. Só quem manda e quem recebe leem. A carta pode levar uma proposta de **pacto de não agressão** de 1 a 12 horas; quem recebe tem 6 h para aceitar ou recusar (sem precisar de Pombal). Aceito, vale na hora: nenhum dos dois manda ataque contra o outro, e marchas que já estavam a caminho voltam sem lutar (relatório "devolvida"). Reconhecimento continua liberado. Os pactos são secretos e não podem ser rompidos: acabam sozinhos, no máximo 12 h depois.

**Acesso militar (desde a temporada 5):** a carta também pode propor acesso militar, de 1 a 12 horas, com as mesmas regras de resposta. Aceito, vale para os dois lados: as tropas de cada um atravessam as terras do outro, como corredor. Serve para mover tropas entre territórios próprios e para atacar ou mandar batedor a um território que faz fronteira com o corredor, saindo de qualquer território próprio ligado a ele por terras próprias ou do corredor. A marcha leva o tempo da distância em linha reta da origem ao alvo. As tropas não param no corredor nem o defendem (estacionar foi descartado por complicar a batalha). O corredor nunca serve para atacar o próprio dono das terras: contra ele, só da própria fronteira, como sempre. Marchas já enviadas seguem se o acesso acabar. É secreto, não se rompe e não impede ataques entre os dois (para isso há o pacto de não agressão). Motivo: deixar um aliado alcançar um inimigo que não faz fronteira com ele, o que dá peso à diplomacia.

O plano original abaixo (alianças, traição pública, chat) continua para uma fase futura.

As relações são formais no sistema, mas trair continua sendo possível, e isso tem custo.

- **Aliança:** até 3 jogadores. Os membros veem os ataques recebidos uns dos outros, enviam tropas de reforço e trocam recursos.
- **Pacto de não agressão:** acordo entre dois jogadores, com prazo definido.
- **Traição:** romper uma aliança ou pacto leva 12 horas para valer, e todos os jogadores recebem um aviso público.
- **Chat:** um canal geral e um canal privado por aliança.

## Temporadas e condições de vitória

Cada temporada dura de 2 a 4 semanas. No início, cada jogador sorteia um objetivo secreto, como no War, e vence quem cumprir o seu primeiro, revelando a carta para todos. Depois, o mapa e as cidades resetam.

**Segurar o objetivo (desde a temporada 5):** cumprir não encerra mais a temporada na hora. O jogador precisa manter o objetivo cumprido por 4 h seguidas; se deixar de cumprir, o relógio zera. O relógio é público (mapa e tela Objetivo mostram quem cumpriu e quanto falta, sem revelar o tipo) e, enquanto ele corre, o jogador fica sem escudo (o que tinha some e perder uma defesa não dá outro) e sem pactos de não agressão (os dele acabam quando o relógio liga e, enquanto corre, ninguém aceita um novo com ele; acesso militar continua valendo). Sem isso, pactos de 12 h fechados antes de cumprir o deixariam intocável nas 4 h. O relógio não corre durante a proteção de iniciante. Motivo: as temporadas 2, 3 e 4 acabaram em 6, 4 e 2,5 dias, sempre no minuto em que alguém cumpriu, sem chance de reação.

**Salas (desde a temporada 6):** além da Sala principal, o organizador abre outras partidas que rodam ao mesmo tempo, pela tela Salas do site. Cada sala tem as próprias temporadas (mapa, placar, objetivos, hordas e herdeiro do trono a partir da segunda), de 2 a 8 jogadores e de 3 a 42 dias, aberta a todos até lotar ou só para convidados. Cada jogador joga até 3 partidas ao mesmo tempo, contando a principal; cidade, tropas, cartas e pactos não passam de uma sala para outra, mas gemas, itens e perfil valem em todas (o ⚡ terminar obra conta por sala). A cor no mapa é por sala. A Crônica só tem capítulos na Sala principal. No futuro, jogadores poderão comprar uma sala com gemas. Motivo: aumentar o escopo do jogo (partidas curtas e menores ao lado da principal) sem mexer na temporada em andamento.

O gerador de mapa divide os territórios em 5 ou 6 regiões, o equivalente aos continentes do War. Os objetivos possíveis:

| Objetivo secreto | Origem | Exemplo |
| --- | --- | --- |
| Dominar duas regiões específicas | War (continentes) | Conquiste a Floresta do Norte e as Montanhas de Ferro. Desde a temporada 5, uma delas é a região da cidade do jogador e a outra, uma vizinha que comece a pelo menos 2 fronteiras da cidade e tenha a cidade inicial de outro jogador (sem nenhuma assim, qualquer vizinha; se nenhuma dupla com vizinha tiver o tamanho certo, a dupla mais perto). Na temporada 4 o Khiraz-Dúm tirou duas regiões a 5 e 7 fronteiras, nenhuma a dele |
| Dominar mais da metade do mapa | War (24 territórios) | Cerca de 55% dos territórios |
| Dominar territórios bem defendidos ("Fronteiras de ferro") | War (18 territórios com 2 exércitos) | 10 territórios com 7 soldados em cada e, desde a temporada 5, a Muralha da cidade no nível 10 (até a temporada 3: 8 com 6, sem Muralha). Decidiu as temporadas 3 e 4, em 4 e 2,5 dias |
| Velha rixa (substitui "derrubar um rival" desde a temporada 3) | War (destruir um exército) | Conquiste 10 territórios diferentes de jogadores de uma raça, ou deixe todos eles só com a cidade principal. Desde a temporada 5, só raças de vizinhos (cidade a até 4 fronteiras); sem vizinho de outra raça, não é sorteada. Na temporada 4 o Gustavo mirou a única humana, a 8 fronteiras |
| Senhor das vilas (substitui "alcançar população X" desde a temporada 4) | Próprio do jogo | Tenha metade das vilas do mapa (4 de 8 com 8 jogadores, 3 de 6 com 6) no nível 3 ao mesmo tempo. A população era fácil demais e se resolvia junto com o mestre construtor, sem sair de casa |
| Senhor da guerra | Próprio do jogo | Vença 35 batalhas contra outros jogadores, atacando ou defendendo, com o Quartel no nível 10 (temporadas 4 e 5: 50, sem Quartel; até a 3: 30). As temporadas 2 a 4 tiveram 44, 44 e 10 batalhas entre jogadores somando todos |
| Mestre construtor | Próprio do jogo | 3 prédios da cidade no nível 10 (cerca de 40 h de obra somadas, contando o Centro) |
| Tesouro do reino | Próprio do jogo | Junte 7.500 de ouro guardado (só cabe no Armazém nível 10) |

**Monopólio comercial (aberto a todos, desde 05/11/2026 na temporada 3):** além do objetivo secreto, qualquer jogador vence se controlar todas as cidades livres ao mesmo tempo por 12 h seguidas. O relógio começa quando a última delas passa para ele e zera se ele perder qualquer uma. Todos veem no mapa e na tela de objetivo quem tem todas e quanto falta, para poderem reagir. Antes era um objetivo secreto; quem o tinha tirado recebeu outro.

**Centro da Cidade 10 em todos (desde a temporada 6):** além da meta, todo objetivo sorteado exige o Centro da Cidade no nível 10 (30 h de obra e o Armazém 10 para caber o custo). Muralha, Armazém e Quartel 10 já dependiam dele; agora duas regiões, metade do mapa, velha rixa e senhor das vilas também. As temporadas 2, 3 e 4 acabaram em 6, 4 e 2,5 dias; a trava mira em ninguém vencer na primeira semana. Cartas de temporadas antigas não mudam.

Se ninguém cumprir o objetivo no prazo, vence quem tiver mais pontos (territórios + população + batalhas vencidas). Os números de cada objetivo ficam em `BALANCEAMENTO.objetivos`, e um teste garante que todos cabem nos limites do jogo (população, armazém, nível dos prédios). Na temporada 2 o objetivo de duas regiões foi cumprido em 6 dias; os números da temporada 3 foram subidos para mirar em cerca de duas semanas. Um ranking histórico guarda os vencedores de cada temporada.

## Plataforma e arquitetura técnica

&#91;embedded content: arquitetura · cliente + Supabase\]

Como o jogo é assíncrono, a produção é calculada por tempo decorrido quando o jogador abre o jogo, e as batalhas se resolvem quando a marcha chega. Nada precisa ficar rodando o tempo todo, então tudo cabe em planos gratuitos.

- **Por que não Unity:** o Claude escreve a maior parte do código, e uma stack 100% em texto funciona melhor que um projeto que depende do editor (cenas, prefabs, inspector).
- **Servidor autoritativo:** todo cálculo de batalha, produção e custo acontece no servidor. O cliente só mostra e envia comandos.
- **UI responsiva:** a mesma interface serve desktop e celular. Como PWA, pode ser instalada na tela inicial e receber notificações.
- **Limites do plano gratuito do Supabase:** 500 MB de banco, 50 mil usuários ativos por mês e até 2 projetos ativos. Projetos sem atividade por 7 dias são pausados ([fonte](https://makerkit.dev/blog/saas/supabase-pricing)).

## Escopo do MVP e roadmap

O MVP precisa provar uma coisa: que o grupo volta ao jogo todo dia para construir e atacar. Todo o resto vem depois.

1. **MVP:** login por convite, mapa com territórios, cidade com os 8 prédios marcados acima, 3 unidades, ataque de saque e conquista, relatório de batalha, proteções básicas.
2. **Fase 2 — social:** alianças, pactos, chat, torre de vigia e notificações.
3. **Fase 3 — temporadas:** condições de vitória, reset do mapa e ranking histórico.
4. **Fase 4 — polimento:** arte final, sons, unidades de cerco, heróis e eventos.

## Questões em aberto

- [ ] Nome: definido, Terra de Ninguém. Tema: definido, medieval.
- [ ] Condições de vitória: definidas, objetivos secretos. Falta a duração exata da temporada e os números de cada objetivo
- [ ] Número de jogadores: definido, máximo de 6
- [ ] Mapa: definido, gerado a cada temporada. Falta decidir as regras de geração (equilíbrio entre posições iniciais)
- [ ] Valores de produção, custos e tempos (balanceamento)
- [ ] Estilo de arte do MVP: formas simples, assets gratuitos ou arte própria
