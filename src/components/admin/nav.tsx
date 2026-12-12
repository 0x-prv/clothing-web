"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  CreditCard,
  ExternalLink,
  Info,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelsTopLeft,
  Shirt,
  ShoppingBag,
  Tags,
  Users,
  X,
} from "lucide-react";
import { logout } from "@/app/(store)/(auth)/actions";

const GROUPS = [
  {
    label: "Store",
    links: [
      { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
      { href: "/admin/orders", label: "Orders", icon: ShoppingBag, badge: "pending" as const },
      { href: "/admin/products", label: "Products", icon: Shirt },
      { href: "/admin/categories", label: "Categories", icon: Tags },
    ],
  },
  {
    label: "Website",
    links: [
      { href: "/admin/homepage", label: "Homepage", icon: PanelsTopLeft },
      { href: "/admin/settings", label: "Store info", icon: Info },
    ],
  },
  {
    label: "Settings",
    links: [
      { href: "/admin/payments", label: "Payments & shipping", icon: CreditCard },
      { href: "/admin/team", label: "Team", icon: Users },
    ],
  },
];

function NavLinks({ pending, onNavigate }: { pending: number; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="flex-1 space-y-7 px-3">
      {GROUPS.map((g) => (
        <div key={g.label}>
          <p className="px-3 pb-2 text-[11px] font-medium uppercase tracking-[0.12em] text-white/35">{g.label}</p>
          <ul className="space-y-0.5">
            {g.links.map(({ href, label, icon: Icon, ...rest }) => {
              const active = href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
              const count = "badge" in rest && rest.badge === "pending" ? pending : 0;
              return (
                <li key={href}>
                  <Link
                    href={href}
                    onClick={onNavigate}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${active ? "bg-white text-neutral-900 font-medium" : "text-white/70 hover:bg-white/10 hover:text-white"}`}
                  >
                    <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
                    <span className="flex-1">{label}</span>
                    {count > 0 && (
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${active ? "bg-neutral-900 text-white" : "bg-white text-neutral-900"}`}>
                        {count}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function Footer({ email }: { email: string | null }) {
  return (
    <div className="border-t border-white/10 p-4 space-y-1">
      <Link href="/" target="_blank" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-white/70 hover:bg-white/10 hover:text-white">
        <ExternalLink className="h-[18px] w-[18px]" strokeWidth={1.75} /> View my store
      </Link>
      <form action={logout}>
        <button type="submit" className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-white/70 hover:bg-white/10 hover:text-white">
          <LogOut className="h-[18px] w-[18px]" strokeWidth={1.75} /> Log out
        </button>
      </form>
      {email && <p className="truncate px-3 pt-2 text-xs text-white/35">{email}</p>}
    </div>
  );
}

export function AdminSidebar({ storeName, email, pending }: { storeName: string; email: string | null; pending: number }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  // eslint-disable-next-line react-hooks/set-state-in-effect -- close the drawer after navigation
  useEffect(() => setOpen(false), [pathname]);

  const brand = (
    <Link href="/admin" className="block px-6 pt-7 pb-8">
      <span className="font-serif text-[26px] leading-none text-white">{storeName}</span>
      <span className="mt-1.5 block text-xs text-white/45">Store dashboard</span>
    </Link>
  );

  return (
    <>
      {/* desktop */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-64 flex-col bg-[#0c0c0c]">
        {brand}
        <NavLinks pending={pending} />
        <Footer email={email} />
      </aside>

      {/* phone / tablet top bar + drawer */}
      <div className="lg:hidden sticky top-0 z-30 flex h-14 items-center justify-between bg-[#0c0c0c] px-4">
        <Link href="/admin" className="font-serif text-xl text-white">
          {storeName}
        </Link>
        <button type="button" onClick={() => setOpen(true)} className="rounded-lg p-2 text-white" aria-label="Open menu">
          <Menu className="h-5 w-5" />
        </button>
      </div>
      {open && (
        <div className="lg:hidden fixed inset-0 z-40">
          <button type="button" className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} aria-label="Close menu" />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col overflow-y-auto bg-[#0c0c0c]">
            <button type="button" onClick={() => setOpen(false)} className="absolute right-3 top-3 rounded-lg p-2 text-white/70" aria-label="Close menu">
              <X className="h-5 w-5" />
            </button>
            {brand}
            <NavLinks pending={pending} onNavigate={() => setOpen(false)} />
            <Footer email={email} />
          </aside>
        </div>
      )}
    </>
  );
}
