-- Ordens por pombo (temporada 6): o jogador manda um pombo atrás de uma marcha sua para ela recuar ou desviar. A
-- ordem fica na marcha até o pombo alcançar (`ordem_chega_em`); aí o resolver-marchas aplica e a marcha passa a
-- partir do ponto onde estava (`partida_x`, `partida_y`; nulos = do centro do território de origem).
alter table public.marchas
  add column partida_x double precision,
  add column partida_y double precision,
  add column ordem text check (ordem in ('recuar', 'desviar')),
  add column ordem_destino_id uuid references public.territorios (id) on delete set null,
  add column ordem_chega_em timestamptz,
  add check ((ordem is null) = (ordem_chega_em is null));
