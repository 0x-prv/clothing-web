-- Optional starter categories. Run after schema.sql if you want them.
insert into public.categories (name, slug, sort_order) values
  ('Tops', 'tops', 1),
  ('Bottoms', 'bottoms', 2),
  ('Outerwear', 'outerwear', 3),
  ('Dresses', 'dresses', 4)
on conflict (store_id, slug) do nothing;
