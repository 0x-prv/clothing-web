import Link from "next/link";
import { Suspense } from "react";
import { getCategories, getSettings } from "@/lib/data";
import { getSession } from "@/lib/auth";
import { CartLink, MobileMenu } from "./header-client";

async function AccountLink() {
  const { user, profile } = await getSession();
  if (!user) {
    return (
      <Link href="/login" className="eyebrow hover:opacity-60">
        Log in
      </Link>
    );
  }
  return (
    <span className="flex items-center gap-5">
      {profile?.role === "admin" && (
        <Link href="/admin" className="eyebrow hover:opacity-60">
          Admin
        </Link>
      )}
      <Link href="/account" className="eyebrow hover:opacity-60">
        Account
      </Link>
    </span>
  );
}

export async function SiteHeader() {
  const [settings, categories] = await Promise.all([getSettings(), getCategories()]);
  const nav = [
    { href: "/shop", label: "Shop all" },
    ...categories.slice(0, 4).map((c) => ({ href: `/shop?category=${c.slug}`, label: c.name })),
  ];

  return (
    <>
      {settings.announcement && (
        <div className="bg-ink text-paper text-center py-2 px-4 eyebrow">{settings.announcement}</div>
      )}
      <header className="sticky top-0 z-40 border-b border-line bg-paper/90 backdrop-blur">
        <div className="mx-auto max-w-7xl px-5 md:px-8 h-16 grid grid-cols-[1fr_auto_1fr] items-center gap-4">
          <nav className="hidden md:flex items-center gap-6">
            {nav.map((n) => (
              <Link key={n.href} href={n.href} className="eyebrow hover:opacity-60">
                {n.label}
              </Link>
            ))}
          </nav>
          <MobileMenu nav={nav} />

          <Link href="/" className="justify-self-center flex items-center gap-2" aria-label={settings.store_name}>
            {settings.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={settings.logo_url} alt={settings.store_name} className="h-8 w-auto object-contain" />
            ) : (
              <span className="font-serif text-2xl md:text-3xl tracking-tight">{settings.store_name}</span>
            )}
          </Link>

          <div className="justify-self-end flex items-center gap-5">
            <span className="hidden sm:flex">
              <Suspense fallback={<span className="eyebrow opacity-0">Log in</span>}>
                <AccountLink />
              </Suspense>
            </span>
            <CartLink />
          </div>
        </div>
      </header>
    </>
  );
}
