-- =====================================================================
--  Clothing Web — Supabase schema
--  Run this ONCE in Supabase Dashboard → SQL Editor → New query → Run.
--  Safe to re-run: it uses "if not exists" / "create or replace" where possible.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
--  STORES (single store per deploy for now; store_id is everywhere so
--  the app can grow into multi-tenant later without a rewrite)
-- ---------------------------------------------------------------------
create table if not exists public.stores (
  id          uuid primary key default gen_random_uuid(),
  slug        text unique not null,
  created_at  timestamptz not null default now()
);

insert into public.stores (id, slug)
values ('00000000-0000-0000-0000-000000000001', 'main')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------
--  STORE SETTINGS (white-label: everything brand-specific lives here)
-- ---------------------------------------------------------------------
create table if not exists public.store_settings (
  store_id            uuid primary key references public.stores(id) on delete cascade,
  store_name          text not null default 'Mersa',
  tagline             text default 'A considered clothing experience',
  logo_url            text,
  primary_color       text not null default '#1a1a1a',
  background_color    text not null default '#faf9f6',
  hero_title          text default 'Pieces made to be lived in',
  hero_subtitle       text default 'Thoughtfully made essentials for everyday wear.',
  hero_image_url      text,
  announcement        text default 'Free shipping on orders over ₱2,500',
  contact_email       text,
  contact_phone       text,
  address             text,
  facebook_url        text,
  instagram_url       text,
  tiktok_url          text,
  currency            text not null default 'PHP',
  shipping_fee        numeric(10,2) not null default 150,
  free_shipping_min   numeric(10,2),
  cod_enabled         boolean not null default true,
  gcash_enabled       boolean not null default false,
  gcash_name          text,
  gcash_number        text,
  gcash_qr_url        text,
  maya_enabled        boolean not null default false,
  maya_name           text,
  maya_number         text,
  maya_qr_url         text,
  updated_at          timestamptz not null default now()
);

insert into public.store_settings (store_id, free_shipping_min)
values ('00000000-0000-0000-0000-000000000001', 2500)
on conflict (store_id) do nothing;

-- ---------------------------------------------------------------------
--  PROFILES (one per auth user; role decides admin access)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  store_id    uuid not null default '00000000-0000-0000-0000-000000000001' references public.stores(id),
  email       text,
  full_name   text,
  phone       text,
  role        text not null default 'customer' check (role in ('customer', 'admin')),
  created_at  timestamptz not null default now()
);

-- Auto-create a profile whenever someone signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Helper used by RLS policies
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- ---------------------------------------------------------------------
--  CATALOG
-- ---------------------------------------------------------------------
create table if not exists public.categories (
  id          uuid primary key default gen_random_uuid(),
  store_id    uuid not null default '00000000-0000-0000-0000-000000000001' references public.stores(id) on delete cascade,
  name        text not null,
  slug        text not null,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now(),
  unique (store_id, slug)
);

create table if not exists public.products (
  id                uuid primary key default gen_random_uuid(),
  store_id          uuid not null default '00000000-0000-0000-0000-000000000001' references public.stores(id) on delete cascade,
  category_id       uuid references public.categories(id) on delete set null,
  name              text not null,
  slug              text not null,
  description       text default '',
  price             numeric(10,2) not null check (price >= 0),
  compare_at_price  numeric(10,2) check (compare_at_price is null or compare_at_price >= 0),
  images            text[] not null default '{}',
  is_active         boolean not null default true,
  is_featured       boolean not null default false,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (store_id, slug)
);

create index if not exists products_store_active_idx on public.products (store_id, is_active, created_at desc);
create index if not exists products_category_idx on public.products (category_id);

create table if not exists public.product_variants (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products(id) on delete cascade,
  size        text not null default 'One Size',
  color       text not null default '',
  stock       int not null default 0 check (stock >= 0),
  sku         text,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);

create index if not exists product_variants_product_idx on public.product_variants (product_id);

-- ---------------------------------------------------------------------
--  3D SHOP FLOORS
-- ---------------------------------------------------------------------
alter table public.store_settings
  add column if not exists shop3d_enabled      boolean not null default true,
  add column if not exists floor1_label        text default 'Men',
  add column if not exists floor1_category_id  uuid references public.categories(id) on delete set null,
  add column if not exists floor2_label        text default 'Women',
  add column if not exists floor2_category_id  uuid references public.categories(id) on delete set null;

alter table public.store_settings
  add column if not exists sign_text text default 'New arrivals every week  •  Free shipping over ₱2,500  •  Shop Men on 1F  •  Shop Women on 2F';

-- Homepage sections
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

-- ---------------------------------------------------------------------
--  ORDERS
-- ---------------------------------------------------------------------
create sequence if not exists public.order_number_seq start 1001;

create table if not exists public.orders (
  id                  uuid primary key default gen_random_uuid(),
  store_id            uuid not null default '00000000-0000-0000-0000-000000000001' references public.stores(id) on delete cascade,
  order_number        text not null unique default ('ORD-' || nextval('public.order_number_seq')::text),
  user_id             uuid references auth.users(id) on delete set null,
  customer_name       text not null,
  email               text not null,
  phone               text not null,
  address_line        text not null,
  city                text not null,
  province            text not null,
  postal_code         text,
  notes               text,
  payment_method      text not null check (payment_method in ('cod', 'gcash', 'maya')),
  payment_status      text not null default 'pending' check (payment_status in ('pending', 'paid', 'failed', 'refunded')),
  payment_reference   text,
  payment_proof_path  text,
  status              text not null default 'pending' check (status in ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled')),
  subtotal            numeric(10,2) not null,
  shipping_fee        numeric(10,2) not null,
  total               numeric(10,2) not null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index if not exists orders_store_created_idx on public.orders (store_id, created_at desc);
create index if not exists orders_user_idx on public.orders (user_id);

create table if not exists public.order_items (
  id             uuid primary key default gen_random_uuid(),
  order_id       uuid not null references public.orders(id) on delete cascade,
  product_id     uuid references public.products(id) on delete set null,
  variant_id     uuid references public.product_variants(id) on delete set null,
  product_name   text not null,
  variant_label  text,
  image_url      text,
  unit_price     numeric(10,2) not null,
  quantity       int not null check (quantity > 0),
  line_total     numeric(10,2) not null
);

create index if not exists order_items_order_idx on public.order_items (order_id);

-- ---------------------------------------------------------------------
--  updated_at helper
-- ---------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists products_touch on public.products;
create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();

drop trigger if exists orders_touch on public.orders;
create trigger orders_touch before update on public.orders
  for each row execute function public.touch_updated_at();

drop trigger if exists settings_touch on public.store_settings;
create trigger settings_touch before update on public.store_settings
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
--  PLACE ORDER — runs in one transaction: re-reads real prices from the
--  database (never trusts the browser), locks variant rows, checks and
--  decrements stock, then writes the order and its items.
--  Only the server (service role) may call it.
-- ---------------------------------------------------------------------
create or replace function public.place_order(
  p_store_id        uuid,
  p_user_id         uuid,
  p_customer        jsonb,
  p_payment_method  text,
  p_payment_reference text,
  p_payment_proof_path text,
  p_items           jsonb   -- [{ "variant_id": "...", "quantity": 2 }, ...]
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_settings   public.store_settings%rowtype;
  v_order_id   uuid;
  v_item       jsonb;
  v_qty        int;
  v_variant    record;
  v_subtotal   numeric(10,2) := 0;
  v_shipping   numeric(10,2) := 0;
  v_label      text;
begin
  select * into v_settings from public.store_settings where store_id = p_store_id;
  if not found then
    raise exception 'STORE_NOT_FOUND';
  end if;

  if p_payment_method = 'cod' and not v_settings.cod_enabled then raise exception 'PAYMENT_METHOD_DISABLED'; end if;
  if p_payment_method = 'gcash' and not v_settings.gcash_enabled then raise exception 'PAYMENT_METHOD_DISABLED'; end if;
  if p_payment_method = 'maya' and not v_settings.maya_enabled then raise exception 'PAYMENT_METHOD_DISABLED'; end if;

  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'CART_EMPTY';
  end if;

  -- First pass: lock rows, validate stock, compute subtotal
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item ->> 'quantity')::int;
    if v_qty is null or v_qty < 1 or v_qty > 99 then
      raise exception 'INVALID_QUANTITY';
    end if;

    select pv.id, pv.stock, pv.size, pv.color, p.id as product_id, p.name, p.price, p.images, p.is_active
      into v_variant
      from public.product_variants pv
      join public.products p on p.id = pv.product_id
     where pv.id = (v_item ->> 'variant_id')::uuid
       and p.store_id = p_store_id
       for update of pv;

    if not found or not v_variant.is_active then
      raise exception 'PRODUCT_UNAVAILABLE';
    end if;
    if v_variant.stock < v_qty then
      raise exception 'OUT_OF_STOCK:%', v_variant.name;
    end if;

    v_subtotal := v_subtotal + (v_variant.price * v_qty);
  end loop;

  if v_settings.free_shipping_min is not null and v_subtotal >= v_settings.free_shipping_min then
    v_shipping := 0;
  else
    v_shipping := v_settings.shipping_fee;
  end if;

  insert into public.orders (
    store_id, user_id, customer_name, email, phone, address_line, city, province, postal_code, notes,
    payment_method, payment_reference, payment_proof_path, subtotal, shipping_fee, total
  ) values (
    p_store_id, p_user_id,
    p_customer ->> 'customer_name', p_customer ->> 'email', p_customer ->> 'phone',
    p_customer ->> 'address_line', p_customer ->> 'city', p_customer ->> 'province',
    nullif(p_customer ->> 'postal_code', ''), nullif(p_customer ->> 'notes', ''),
    p_payment_method, nullif(p_payment_reference, ''), p_payment_proof_path,
    v_subtotal, v_shipping, v_subtotal + v_shipping
  ) returning id into v_order_id;

  -- Second pass: write items and decrement stock (rows already locked)
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item ->> 'quantity')::int;

    select pv.id, pv.size, pv.color, p.id as product_id, p.name, p.price, p.images
      into v_variant
      from public.product_variants pv
      join public.products p on p.id = pv.product_id
     where pv.id = (v_item ->> 'variant_id')::uuid;

    v_label := trim(both ' /' from concat_ws(' / ', nullif(v_variant.size, ''), nullif(v_variant.color, '')));

    insert into public.order_items (
      order_id, product_id, variant_id, product_name, variant_label, image_url, unit_price, quantity, line_total
    ) values (
      v_order_id, v_variant.product_id, v_variant.id, v_variant.name, nullif(v_label, ''),
      v_variant.images[1], v_variant.price, v_qty, v_variant.price * v_qty
    );

    update public.product_variants set stock = stock - v_qty where id = v_variant.id;
  end loop;

  return v_order_id;
end;
$$;

revoke all on function public.place_order(uuid, uuid, jsonb, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.place_order(uuid, uuid, jsonb, text, text, text, jsonb) to service_role;

-- Put stock back when an admin cancels an order
create or replace function public.restock_cancelled_order()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'cancelled' and old.status <> 'cancelled' then
    update public.product_variants pv
       set stock = pv.stock + oi.quantity
      from public.order_items oi
     where oi.order_id = new.id and oi.variant_id = pv.id;
  elsif old.status = 'cancelled' and new.status <> 'cancelled' then
    update public.product_variants pv
       set stock = greatest(pv.stock - oi.quantity, 0)
      from public.order_items oi
     where oi.order_id = new.id and oi.variant_id = pv.id;
  end if;
  return new;
end;
$$;

drop trigger if exists orders_restock on public.orders;
create trigger orders_restock after update of status on public.orders
  for each row execute function public.restock_cancelled_order();

-- ---------------------------------------------------------------------
--  ROW LEVEL SECURITY
-- ---------------------------------------------------------------------
alter table public.stores            enable row level security;
alter table public.store_settings    enable row level security;
alter table public.profiles          enable row level security;
alter table public.categories        enable row level security;
alter table public.products          enable row level security;
alter table public.product_variants  enable row level security;
alter table public.orders            enable row level security;
alter table public.order_items       enable row level security;

-- stores
drop policy if exists "stores readable" on public.stores;
create policy "stores readable" on public.stores for select using (true);

-- settings: everyone reads, admins write
drop policy if exists "settings readable" on public.store_settings;
create policy "settings readable" on public.store_settings for select using (true);
drop policy if exists "settings admin update" on public.store_settings;
create policy "settings admin update" on public.store_settings for update using (public.is_admin()) with check (public.is_admin());

-- profiles: you see yourself, admins see everyone
drop policy if exists "profiles self read" on public.profiles;
create policy "profiles self read" on public.profiles for select using (id = auth.uid() or public.is_admin());
drop policy if exists "profiles self update" on public.profiles;
create policy "profiles self update" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists "profiles admin update" on public.profiles;
create policy "profiles admin update" on public.profiles for update using (public.is_admin()) with check (public.is_admin());

-- customers may only change their own name/phone — never their role
revoke update on public.profiles from authenticated, anon;
grant update (full_name, phone) on public.profiles to authenticated;

-- categories
drop policy if exists "categories readable" on public.categories;
create policy "categories readable" on public.categories for select using (true);
drop policy if exists "categories admin all" on public.categories;
create policy "categories admin all" on public.categories for all using (public.is_admin()) with check (public.is_admin());

-- products: public sees active ones, admins see all
drop policy if exists "products readable" on public.products;
create policy "products readable" on public.products for select using (is_active or public.is_admin());
drop policy if exists "products admin all" on public.products;
create policy "products admin all" on public.products for all using (public.is_admin()) with check (public.is_admin());

-- variants
drop policy if exists "variants readable" on public.product_variants;
create policy "variants readable" on public.product_variants for select using (
  exists (select 1 from public.products p where p.id = product_id and (p.is_active or public.is_admin()))
);
drop policy if exists "variants admin all" on public.product_variants;
create policy "variants admin all" on public.product_variants for all using (public.is_admin()) with check (public.is_admin());

-- orders: customers read their own; inserts only via place_order(); admins manage
drop policy if exists "orders own read" on public.orders;
create policy "orders own read" on public.orders for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists "orders admin update" on public.orders;
create policy "orders admin update" on public.orders for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists "orders admin delete" on public.orders;
create policy "orders admin delete" on public.orders for delete using (public.is_admin());

drop policy if exists "order items read" on public.order_items;
create policy "order items read" on public.order_items for select using (
  exists (select 1 from public.orders o where o.id = order_id and (o.user_id = auth.uid() or public.is_admin()))
);

-- ---------------------------------------------------------------------
--  STORAGE BUCKETS
--   product-images  → public read, admin write
--   store-assets    → public read, admin write (logo, hero, QR codes)
--   payment-proofs  → private; uploaded by the server, read by admins
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true),
       ('store-assets', 'store-assets', true),
       ('payment-proofs', 'payment-proofs', false)
on conflict (id) do nothing;

drop policy if exists "public read images" on storage.objects;
create policy "public read images" on storage.objects for select
  using (bucket_id in ('product-images', 'store-assets'));

drop policy if exists "admin write images" on storage.objects;
create policy "admin write images" on storage.objects for insert
  with check (bucket_id in ('product-images', 'store-assets') and public.is_admin());

drop policy if exists "admin update images" on storage.objects;
create policy "admin update images" on storage.objects for update
  using (bucket_id in ('product-images', 'store-assets') and public.is_admin());

drop policy if exists "admin delete images" on storage.objects;
create policy "admin delete images" on storage.objects for delete
  using (bucket_id in ('product-images', 'store-assets') and public.is_admin());

drop policy if exists "admin read proofs" on storage.objects;
create policy "admin read proofs" on storage.objects for select
  using (bucket_id = 'payment-proofs' and public.is_admin());
