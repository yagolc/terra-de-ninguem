-- Caravanas (temporada 6): recursos de um jogador para outro. Viajam como uma marcha tipo 'caravana' (sem tropas),
-- levando a carga nas colunas de saque, da cidade de quem manda até a de quem recebe (`caravana_para`). Na chegada,
-- o resolver-marchas entrega o que sobra da taxa e manda uma carta de aviso.
alter table public.marchas drop constraint marchas_tipo_check;
alter table public.marchas add constraint marchas_tipo_check
  check (tipo in ('saque', 'conquista', 'retorno', 'movimento', 'reconhecimento', 'reforco', 'caravana'));
alter table public.marchas add column caravana_para uuid references public.jogadores (id) on delete set null;
