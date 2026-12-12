-- 3D shop sign: scrolling marquee text set from Admin → Store settings → 3D shop.
-- New deploys get this from schema.sql. Existing deploys: run this once in the SQL Editor.
alter table public.store_settings
  add column if not exists sign_text text default 'New arrivals every week  •  Free shipping over ₱2,500  •  Shop Men on 1F  •  Shop Women on 2F';
