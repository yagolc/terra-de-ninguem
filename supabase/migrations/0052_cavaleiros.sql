-- Cavaleiros (temporada 6): o jogador pode ter mais de um herói na temporada (1 no Quartel 1, 2 no 5, 3 no 9; regras:
-- heroisPermitidos). Sai a restrição de um herói por jogador e temporada.
alter table public.herois drop constraint herois_temporada_id_jogador_id_key;
create index herois_jogador on public.herois (temporada_id, jogador_id);
