-- 3D shop hero: which category is shown on each floor.
-- New deploys get this from schema.sql. Existing deploys: run this once in the SQL Editor.
alter table public.store_settings
  add column if not exists shop3d_enabled      boolean not null default true,
  add column if not exists floor1_label        text default 'Men',
  add column if not exists floor1_category_id  uuid references public.categories(id) on delete set null,
  add column if not exists floor2_label        text default 'Women',
  add column if not exists floor2_category_id  uuid references public.categories(id) on delete set null;
