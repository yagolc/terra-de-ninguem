-- Cidades ilustradas no mapa: a fase de cada cidade (1 nos níveis 0 a 3 do Centro, 2 nos 4 a 7, 3 nos 8 a 10), a mesma
-- divisão da arte dos prédios (`faseDoPredio` no site). Pública para logados: é só a fase, não o nível exato do Centro
-- (que segue sem aparecer para os outros).
create function public.fases_das_cidades(p_temporada uuid)
returns table (jogador_id uuid, fase integer)
language sql
stable
security definer
set search_path = ''
as $$
  select c.jogador_id,
         case when coalesce(p.nivel, 0) >= 8 then 3 when coalesce(p.nivel, 0) >= 4 then 2 else 1 end
    from public.cidades c
    left join public.predios p on p.cidade_id = c.id and p.tipo = 'centro'
   where c.temporada_id = p_temporada;
$$;

revoke all on function public.fases_das_cidades(uuid) from public, anon;
grant execute on function public.fases_das_cidades(uuid) to authenticated;
