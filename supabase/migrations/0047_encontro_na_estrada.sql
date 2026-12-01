-- Encontro na estrada (temporada 6): marchas inimigas no mesmo caminho em sentidos opostos lutam onde se cruzam
-- (resolver-marchas/encontros.ts). O relatório ganha o tipo 'encontro': atacante = quem saiu depois, territorio_id =
-- o destino dele, `dados.encontro = true`. Conta como vitória no placar, mas não abre cerco nem dá escudo.
alter table public.relatorios drop constraint relatorios_tipo_check;
alter table public.relatorios add constraint relatorios_tipo_check check (tipo in ('saque', 'conquista', 'devolvida', 'encontro'));
