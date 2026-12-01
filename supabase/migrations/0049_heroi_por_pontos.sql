-- Herói por pontos (temporada 6): o herói começa sem bônus e cada nível acima do 1 dá um ponto para um atributo
-- (`pontos`: jsonb atributo → pontos; os nomes são os das antigas especialidades). Sobe de nível treinando ou com
-- `experiencia` de batalha (regras: herois.ts). A especialidade fica só nos heróis das temporadas antigas.
alter table public.herois
  add column pontos jsonb not null default '{}'::jsonb,
  add column experiencia integer not null default 0 check (experiencia >= 0),
  alter column especialidade drop not null;
