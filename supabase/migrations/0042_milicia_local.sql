-- Milícia local (temporada 6): lanceiros que defendem todo território de jogador, menos a cidade principal, fora da
-- população. O número de agora sai de `milicia_local` (quantos havia em `milicia_local_desde`) mais 1 a cada
-- `BALANCEAMENTO.miliciaLocal.horasPorLanceiro`, até o máximo (regras: `miliciaLocalAgora`). Sem `milicia_local_desde`
-- (neutro, cidade principal), não há milícia. Público: é o que o painel do território mostra para todos.
alter table public.territorios
  add column milicia_local integer not null default 0 check (milicia_local >= 0),
  add column milicia_local_desde timestamptz;

grant select (milicia_local, milicia_local_desde) on public.territorios to authenticated;
