-- Cerco opcional por sala: `salas.cerco` é a configuração (o organizador muda na tela Salas) e `temporadas.cerco` é
-- a regra da temporada, copiada da sala quando ela começa (mudar a sala vale a partir da próxima temporada).
alter table public.salas add column cerco boolean not null default true;
alter table public.temporadas add column cerco boolean not null default true;
