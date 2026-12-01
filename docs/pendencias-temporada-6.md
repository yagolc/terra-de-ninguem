# Pendências para a temporada 6

Mudanças combinadas durante a temporada 5 (Épico 8, playtest), para entrar **antes** de rodar o `temporada:nova` da
temporada 6. Mexem no equilíbrio, por isso não entram no meio de uma temporada. Ao fazer cada uma, mova-a para
`docs/novidades.md` (seção da temporada 6) e apague daqui.

Já feito para a temporada 6 (está no código, liga sozinho): todo objetivo exige o Centro da Cidade 10, e o Senhor da
guerra pede 35 vitórias e o Quartel 10; milícia local (item 3, migration 0042); soldo (item 1), câmbio (5b), população come (5c) e bônus de território 20% (5e); cerco (item 4, migration 0043); teto do exército pelo Quartel e qualidade das tropas (item 7, migration 0051: recruta e elite como tipos próprios); reforço aliado (item 2, migration 0044); acordo comercial com rota (5a, migration 0045); cerco opcional por sala (0046); encontro na estrada (item 8, caso simples do mesmo caminho em sentidos opostos, migration 0047; marchas desviadas por pombo não entram); ordens por pombo (item 6, migration 0048); herói por pontos com experiência (item 9, migration 0049); eventos globais (10c, sem migration: sorteados pela temporada); caravanas (5d, migration 0050; sem interceptação).

## 5. Pacote de economia: a comida ganha função e o ouro vem de negociar

**Problema (17/11/2026, temporada 5, cidade média):** sobram **+154 de comida por hora** depois de alimentar as tropas;
a comida quase não tem uso depois do treino. O ouro é o gargalo (71/h, e mais ainda com o soldo e o Centro 10). Não há
nenhum jeito de passar recursos de um jogador para outro. Ideia geral: **não aumentar a produção de todos**; dar uso à
sobra e fazer o ouro extra vir da diplomacia.

### 5e. Terras que valem a pena

O bônus subiu de 10% para 20% (`mapa.bonusTerritorio`). Falta, se o teste pedir: algumas terras especiais por região
(mina de ouro, celeiro), para disputar lugares específicos do mapa.

## 10. Ideias do brainstorm (18/11/2026), dentro do escopo

Filtradas contra os pilares e a arquitetura. As visuais (10a e 10b) não mexem no equilíbrio e podem entrar a
qualquer momento, até no meio de uma temporada; as outras, na virada de temporada.

### 10a. Cidades ilustradas no mapa (pequena; visual, pode entrar já)

Trocar o ícone do castelo no mapa (`CenaMapa.desenharIcone(..., '🏰')`) pela arte do Centro da Cidade que já existe
(`centro-1/2/3` em `lib/arte.ts`, `imagemDoPredio('centro', nivel)`), crescendo com o nível do Centro do dono. O
nível do Centro dos outros é secreto? Hoje o mapa não mostra; decidir se a fase da cidade (1, 2 ou 3) pode ser pública
ou se todos veem a fase 1 menos o próprio jogador. Carregar a imagem como textura do Phaser, como as bandeiras.

### 10b. Mapa mais detalhado e territórios mais bonitos (média; visual, pode entrar já)

Texturas pintadas por terreno (planície, floresta, montanha) no lugar da cor lisa, com árvores e picos espalhados
pelo território, e bordas com cara de pergaminho; a cor do dono continua por cima (transparente) para ler quem é dono
de quê. Gerar as texturas no mesmo estilo de arte (prompts novos no guia de arte, quadradas e "repetíveis", sem
emendas). Cuidar do desempenho no celular (uma textura por terreno, recortada pelo polígono).

### 10d. Cavaleiros (pequena, depois do item 9)

Com o herói por pontos (item 9), permitir **até 2 ou 3 heróis ("cavaleiros") por jogador**, cada um com nível, pontos e
experiência próprios, para comandar frentes diferentes. Ocupam população como o herói de hoje.

(Economia mais profunda, também do brainstorm, já está no item 5.)

### Reserva

Se o teste da 6 mostrar o ouro apertado mesmo com câmbio e acordos, subir a produção de ouro de 4 para 5 por
trabalhador (+25%, `producao.porTrabalhadorHora.ouro`).
