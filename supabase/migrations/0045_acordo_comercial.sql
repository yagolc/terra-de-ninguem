-- Acordo comercial (temporada 6): terceira proposta das cartas. Aceito, dura de 12 a 72 h e dá ouro por hora aos dois
-- (`renda_hora`, fixada no aceite pela distância entre as cidades) enquanto houver rota entre as cidades só por terras
-- dos dois (`rota_ativa`, conferida a cada minuto pelo resolver-marchas). Atacar o parceiro rompe o acordo na hora
-- (`rompido_por`); o outro recebe aviso. Diferente dos pactos, é público: `acordos_comerciais` mostra para todos.

alter table public.cartas drop constraint cartas_proposta_check;
alter table public.cartas add constraint cartas_proposta_check
  check (proposta in ('nao_agressao', 'acesso_militar', 'acordo_comercial'));
alter table public.cartas drop constraint cartas_horas_pacto_check;
alter table public.cartas add constraint cartas_horas_pacto_check check (horas_pacto between 1 and 72);

alter table public.cartas
  add column renda_hora numeric,
  add column rota_ativa boolean not null default false,
  add column rompido_por uuid references public.jogadores (id) on delete set null,
  add column rompimento_avisado boolean not null default false;

-- Acordos comerciais da temporada: em vigor, ou rompidos/acabados nas últimas 24 h (para o mapa e o perfil contarem).
create function public.acordos_comerciais(p_temporada uuid)
returns table (id uuid, jogador_a uuid, jogador_b uuid, ate timestamptz, renda_hora numeric, rota_ativa boolean, rompido_por uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.remetente_id, c.destinatario_id, c.pacto_ate, c.renda_hora, c.rota_ativa, c.rompido_por
    from public.cartas c
   where c.temporada_id = p_temporada and c.proposta = 'acordo_comercial' and c.resposta = 'aceita'
     and c.pacto_ate > now() - interval '24 hours';
$$;

revoke all on function public.acordos_comerciais(uuid) from public, anon;
grant execute on function public.acordos_comerciais(uuid) to authenticated;
