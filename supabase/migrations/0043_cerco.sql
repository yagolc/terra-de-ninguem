-- Cerco (temporada 6): quem é atacado por 2 jogadores diferentes em 12 h fica sitiado por 12 h, com defesa a mais
-- (regras: cerco.ts, BALANCEAMENTO.cerco). Uma linha por jogador e temporada; `ate` cresce a cada novo cerco.
-- Público para logados: o mapa mostra ⚔️ em quem está sitiado. Só o servidor (resolver-marchas) grava.
-- Tabela própria, e não um tipo novo em `protecoes`, para o site antigo guardado no celular (que lê `protecoes` sem
-- filtrar o tipo) não confundir cerco com escudo.
create table public.cercos (
  temporada_id uuid not null references public.temporadas (id) on delete cascade,
  jogador_id   uuid not null references public.jogadores (id) on delete cascade,
  ate          timestamptz not null,
  primary key (temporada_id, jogador_id)
);

alter table public.cercos enable row level security;
create policy "cercos visiveis para logados" on public.cercos for select to authenticated using (true);
revoke all on public.cercos from anon, authenticated;
grant select on public.cercos to authenticated;
