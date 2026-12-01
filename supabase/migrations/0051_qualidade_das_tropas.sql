-- Qualidade das tropas (temporada 6): recruta, soldado e elite de cada classe viram tipos próprios
-- (regras: TIPOS_UNIDADE, BALANCEAMENTO.qualidades). O soldado mantém as colunas de sempre (lanceiro, arqueiro,
-- cavalaria); recruta e elite ganham colunas novas nas tabelas que guardam exércitos. As hordas continuam só com
-- soldados. As funções que somam soldados passam a contar os nove tipos.

alter table public.tropas
  add column lanceiro_recruta integer not null default 0 check (lanceiro_recruta >= 0),
  add column arqueiro_recruta integer not null default 0 check (arqueiro_recruta >= 0),
  add column cavalaria_recruta integer not null default 0 check (cavalaria_recruta >= 0),
  add column lanceiro_elite integer not null default 0 check (lanceiro_elite >= 0),
  add column arqueiro_elite integer not null default 0 check (arqueiro_elite >= 0),
  add column cavalaria_elite integer not null default 0 check (cavalaria_elite >= 0);

alter table public.marchas
  add column lanceiro_recruta integer not null default 0 check (lanceiro_recruta >= 0),
  add column arqueiro_recruta integer not null default 0 check (arqueiro_recruta >= 0),
  add column cavalaria_recruta integer not null default 0 check (cavalaria_recruta >= 0),
  add column lanceiro_elite integer not null default 0 check (lanceiro_elite >= 0),
  add column arqueiro_elite integer not null default 0 check (arqueiro_elite >= 0),
  add column cavalaria_elite integer not null default 0 check (cavalaria_elite >= 0);

alter table public.reconhecimentos
  add column lanceiro_recruta integer not null default 0 check (lanceiro_recruta >= 0),
  add column arqueiro_recruta integer not null default 0 check (arqueiro_recruta >= 0),
  add column cavalaria_recruta integer not null default 0 check (cavalaria_recruta >= 0),
  add column lanceiro_elite integer not null default 0 check (lanceiro_elite >= 0),
  add column arqueiro_elite integer not null default 0 check (arqueiro_elite >= 0),
  add column cavalaria_elite integer not null default 0 check (cavalaria_elite >= 0);

alter table public.filas_treino drop constraint filas_treino_tipo_unidade_check;
alter table public.filas_treino add constraint filas_treino_tipo_unidade_check
  check (tipo_unidade in ('lanceiro', 'arqueiro', 'cavalaria', 'lanceiro_recruta', 'arqueiro_recruta', 'cavalaria_recruta', 'lanceiro_elite', 'arqueiro_elite', 'cavalaria_elite'));

-- Torres: o total de soldados que vem (agora com recrutas e elites).
create or replace function public.marchas_vistas_na_temporada(p_temporada uuid)
returns table (
  id          uuid,
  jogador_id  uuid,
  origem_id   uuid,
  destino_id  uuid,
  tipo        text,
  soldados    int,
  chegada_em  timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.jogador_id, m.origem_id, m.destino_id, m.tipo,
         (m.lanceiro + m.arqueiro + m.cavalaria + m.lanceiro_recruta + m.arqueiro_recruta + m.cavalaria_recruta + m.lanceiro_elite + m.arqueiro_elite + m.cavalaria_elite)::int, m.chegada_em
    from public.marchas m
    join public.territorios t on t.id = m.destino_id
    join public.estruturas e on e.territorio_id = m.destino_id
   where m.temporada_id = p_temporada
     and m.status = 'a_caminho'
     and m.tipo in ('saque', 'conquista', 'reconhecimento')
     and m.jogador_id <> (select auth.uid())
     and t.dono_id = (select auth.uid())
     and e.jogador_id = (select auth.uid())
     and e.tipo = 'torre'
     and e.pronto_em <= now();
$$;

create or replace function public.marchas_vistas_pela_torre()
returns table (
  id          uuid,
  jogador_id  uuid,
  origem_id   uuid,
  destino_id  uuid,
  tipo        text,
  soldados    int,
  chegada_em  timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.jogador_id, m.origem_id, m.destino_id, m.tipo,
         (m.lanceiro + m.arqueiro + m.cavalaria + m.lanceiro_recruta + m.arqueiro_recruta + m.cavalaria_recruta + m.lanceiro_elite + m.arqueiro_elite + m.cavalaria_elite)::int, m.chegada_em
    from public.marchas m
    join public.territorios t on t.id = m.destino_id
    join public.estruturas e on e.territorio_id = m.destino_id
   where m.status = 'a_caminho'
     and m.tipo in ('saque', 'conquista', 'reconhecimento')
     and m.jogador_id <> (select auth.uid())
     and t.dono_id = (select auth.uid())
     and e.jogador_id = (select auth.uid())
     and e.tipo = 'torre'
     and e.pronto_em <= now();
$$;

-- Reforços nos territórios do jogador: devolve as tropas de cada aliado como jsonb (tipo → quantidade).
drop function public.reforcos_em_meus_territorios(uuid);
create function public.reforcos_em_meus_territorios(p_temporada uuid)
returns table (territorio_id uuid, dono_id uuid, tropas jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select tr.territorio_id, tr.dono_id,
         jsonb_build_object('lanceiro', tr.lanceiro, 'arqueiro', tr.arqueiro, 'cavalaria', tr.cavalaria, 'lanceiro_recruta', tr.lanceiro_recruta, 'arqueiro_recruta', tr.arqueiro_recruta, 'cavalaria_recruta', tr.cavalaria_recruta, 'lanceiro_elite', tr.lanceiro_elite, 'arqueiro_elite', tr.arqueiro_elite, 'cavalaria_elite', tr.cavalaria_elite)
    from public.tropas tr
    join public.territorios te on te.id = tr.territorio_id
   where tr.temporada_id = p_temporada
     and te.dono_id = (select auth.uid())
     and tr.dono_id is not null and tr.dono_id <> te.dono_id
     and tr.lanceiro + tr.arqueiro + tr.cavalaria + tr.lanceiro_recruta + tr.arqueiro_recruta + tr.cavalaria_recruta + tr.lanceiro_elite + tr.arqueiro_elite + tr.cavalaria_elite > 0;
$$;

revoke all on function public.reforcos_em_meus_territorios(uuid) from public, anon;
grant execute on function public.reforcos_em_meus_territorios(uuid) to authenticated;
