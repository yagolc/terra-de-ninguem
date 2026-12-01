-- Reforço aliado (temporada 6): com acesso militar, um jogador manda tropas (marcha tipo 'reforco') para defender um
-- território do parceiro. Elas ficam em `tropas` com o dono delas, no território do aliado, lutam junto nas defesas
-- (resolver-marchas) e voltam sozinhas quando o acesso acaba ou o território muda de dono.

alter table public.marchas drop constraint marchas_tipo_check;
alter table public.marchas add constraint marchas_tipo_check
  check (tipo in ('saque', 'conquista', 'retorno', 'movimento', 'reconhecimento', 'reforco'));

-- Reforços nos territórios de quem chama: o dono do território vê quem está ajudando e com quantas tropas (as tropas
-- continuam secretas para os outros; o RLS de `tropas` só mostra as próprias).
create function public.reforcos_em_meus_territorios(p_temporada uuid)
returns table (territorio_id uuid, dono_id uuid, lanceiro integer, arqueiro integer, cavalaria integer)
language sql
stable
security definer
set search_path = ''
as $$
  select tr.territorio_id, tr.dono_id, tr.lanceiro, tr.arqueiro, tr.cavalaria
    from public.tropas tr
    join public.territorios te on te.id = tr.territorio_id
   where tr.temporada_id = p_temporada
     and te.dono_id = (select auth.uid())
     and tr.dono_id is not null and tr.dono_id <> te.dono_id
     and tr.lanceiro + tr.arqueiro + tr.cavalaria > 0;
$$;

revoke all on function public.reforcos_em_meus_territorios(uuid) from public, anon;
grant execute on function public.reforcos_em_meus_territorios(uuid) to authenticated;
