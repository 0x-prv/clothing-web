import Link from "next/link";
import { cacheTag } from "next/cache";
import { getCategories, getSettings, TAGS } from "@/lib/data";

export async function SiteFooter() {
  "use cache";
  cacheTag(TAGS.settings, TAGS.catalog);
  const [s, categories] = await Promise.all([getSettings(), getCategories()]);
  const socials = [
    { href: s.instagram_url, label: "Instagram" },
    { href: s.facebook_url, label: "Facebook" },
    { href: s.tiktok_url, label: "TikTok" },
  ].filter((x) => x.href);

  return (
    <footer className="mt-24 border-t border-line">
      <div className="mx-auto max-w-7xl px-5 md:px-8 py-14 grid gap-10 md:grid-cols-4">
        <div className="md:col-span-2 max-w-sm">
          <p className="font-serif text-3xl">{s.store_name}</p>
          {s.tagline && <p className="mt-3 text-sm text-muted">{s.tagline}</p>}
        </div>
        <div>
          <p className="eyebrow text-muted mb-4">Shop</p>
          <ul className="space-y-2 text-sm">
            <li>
              <Link href="/shop" className="hover:opacity-60">
                All pieces
              </Link>
            </li>
            {categories.map((c) => (
              <li key={c.id}>
                <Link href={`/shop?category=${c.slug}`} className="hover:opacity-60">
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="eyebrow text-muted mb-4">Contact</p>
          <ul className="space-y-2 text-sm">
            {s.contact_email && (
              <li>
                <a href={`mailto:${s.contact_email}`} className="hover:opacity-60">
                  {s.contact_email}
                </a>
              </li>
            )}
            {s.contact_phone && <li>{s.contact_phone}</li>}
            {s.address && <li className="text-muted">{s.address}</li>}
            {socials.map((x) => (
              <li key={x.label}>
                <a href={x.href!} target="_blank" rel="noreferrer" className="hover:opacity-60">
                  {x.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="border-t border-line">
        <p className="mx-auto max-w-7xl px-5 md:px-8 py-5 text-xs text-muted">
          © {new Date().getFullYear()} {s.store_name}
        </p>
      </div>
    </footer>
  );
}
