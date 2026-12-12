-- Homepage sections under the 3D shop (Admin → Homepage).
-- New deploys get this from schema.sql. Existing deploys: run this once in the SQL Editor.
alter table public.store_settings
  add column if not exists home_benefits_enabled  boolean not null default true,
  add column if not exists home_benefit_extra     text default 'Easy exchanges within 7 days',
  add column if not exists home_new_enabled       boolean not null default true,
  add column if not exists home_floors_enabled    boolean not null default true,
  add column if not exists floor1_image_url       text,
  add column if not exists floor2_image_url       text,
  add column if not exists home_lookbook_enabled  boolean not null default false,
  add column if not exists lookbook_image_url     text,
  add column if not exists lookbook_title         text default 'The Linen Edit',
  add column if not exists lookbook_text          text default 'Light, breathable pieces made for warm days.',
  add column if not exists lookbook_button        text default 'Shop the edit',
  add column if not exists lookbook_link          text default '/shop';
