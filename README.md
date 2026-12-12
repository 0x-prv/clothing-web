# Clothing Web — white-label clothing store

A minimalist e-commerce site for clothing brands, built to be deployed once per client.

- **3D shop hero:** the home page opens on a 3D boutique inside a mall, with an open front, lights, and clothes on the racks. Each floor shows one category (e.g. 1F Men, 2F Women). Visitors pick a floor, swipe along the rail, and tap a piece to open it. The racks fill automatically from the products in the admin.
- **Storefront:** home, shop with category filter, search and sort, product page with sizes and colors, bag, and checkout
- **Checkout:** Cash on Delivery, or GCash/Maya with a QR code and an uploaded payment screenshot. Prices and stock are re-checked on the server, and stock is reserved in one database transaction.
- **Customer accounts:** sign up, log in, order history, and saved contact details. Guest checkout also works.
- **Admin dashboard (`/admin`)**, made for non-technical shop owners:
  - **Dashboard:** "Get your store ready" checklist, quick actions, sales and stock at a glance
  - **Orders:** progress steps with one-click *Confirm → Mark as shipped → Mark as delivered* and *Mark as paid*; proof-of-payment screenshots; cancelling restocks
  - **Products** (photos, sizes and stock, sale price, show or hide) and **Categories**
  - **Homepage:** 3D shop floors, sign marquee, trust strip, new arrivals, shop by floor, lookbook banner
  - **Store info**, **Payments & shipping** (COD, GCash, Maya), and **Team**

Stack: **Next.js 16** (App Router, Cache Components) · **Supabase** (Postgres, Auth, Storage) · Tailwind CSS 4.

---

## Set up a new client (about 30 minutes)

### 1. Create the Supabase project
1. Go to [supabase.com](https://supabase.com) and create a **New project**. Pick the Singapore region for PH clients.
2. Open **SQL Editor**, choose **New query**, paste all of [`supabase/schema.sql`](supabase/schema.sql), and click **Run**.
3. Optional: run [`supabase/seed.sql`](supabase/seed.sql) to get starter categories.
4. Under **Authentication → URL Configuration**, set **Site URL** to the client's domain (e.g. `https://shopname.com`) and add `https://shopname.com/auth/callback` to the **Redirect URLs**.
5. Under **Project Settings → API**, copy the Project URL, the `anon` key, and the `service_role` key.

### 2. Deploy
1. Import this repo into Vercel (or any Node host).
2. Add these environment variables (see `.env.example`):

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role key (**secret**) |
| `STORE_ID` | `00000000-0000-0000-0000-000000000001` |
| `NEXT_PUBLIC_SITE_URL` | `https://shopname.com` |

3. Deploy, then connect the client's domain.

> **Vercel note:** the free Hobby plan is for non-commercial use only. A client's store needs **Vercel Pro**, or a host like Netlify or Cloudflare. Include this in your pricing.

### 3. Make the first admin
1. Open the live site, go to **Sign up**, and create the owner's account.
2. In Supabase **SQL Editor**, run:
   ```sql
   update public.profiles set role = 'admin' where email = 'owner@email.com';
   ```
3. Log in and open `/admin`. From now on, more admins can be added in **Store settings → Team**.

### 4. Brand it
In **Admin → Store settings**, set the store name, logo, hero text and image, contact details, shipping, and GCash/Maya details. Then add products.

### 5. Set up the 3D shop
1. In **Admin → Categories**, create the categories for the floors (e.g. `Men`, `Women`).
2. Add products to those categories.
3. In **Admin → Store settings → 3D shop**, choose the category and name for Floor 1 and Floor 2, and type the **sign marquee** text that scrolls across the black sign (e.g. promos).

Photos with a **transparent background (PNG)** look best on the racks, like real clothes on hangers. Photos with a background show up as hanging cards. If no floors are set, the shop shows one floor with the newest products. Turning the 3D shop off brings back the regular image hero.

### Updating an existing deploy
Run any new files in `supabase/migrations/` in the SQL Editor, in order: `002_shop_floors.sql` (3D shop floors), `003_sign_marquee.sql` (sign marquee text), `004_home_sections.sql` (homepage sections).

---

## Local development

```bash
cp .env.example .env.local   # fill in your Supabase keys
npm install
npm run dev                  # http://localhost:3000
```

## How things work

- **White-label:** nothing brand-specific is in the code. Everything lives in the `store_settings` table and is edited from the admin. The look is a fixed black & white theme for every store (colours are not editable).
- **Caching:** public data (settings, products, categories) is cached and refreshed automatically when an admin saves, or when an order changes stock (`updateTag` in server actions).
- **Security:** Row Level Security on every table. Customers only see their own orders and can never change their own role. Orders are created only through the `place_order()` database function, which only the server can call.
- **Storage:** `product-images` and `store-assets` are public. `payment-proofs` is private, and admins view proofs through short-lived signed links.
- **Images** are resized in the browser before upload, so phone photos stay small and fast.
- **Multi-tenant ready:** every table has a `store_id`. Today each deploy is one store (`STORE_ID` env). Running many stores on one deploy later only needs a store lookup per domain.

## Project map

```
supabase/schema.sql          tables, RLS, storage buckets, place_order()
src/proxy.ts                 refreshes Supabase session, guards /admin and /account
src/lib/data.ts              cached public reads (settings, products, categories)
src/lib/auth.ts              getSession / requireUser / requireAdmin
src/app/(store)/             storefront, checkout, login/signup, account
src/app/admin/               admin dashboard + server actions
src/components/store|admin   UI components
src/components/store/shop3d  3D shop hero (three.js / React Three Fiber, loaded only in the browser)
```
