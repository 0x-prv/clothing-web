"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/categories", label: "Categories" },
  { href: "/admin/settings", label: "Store settings" },
];

export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav className="flex md:flex-col gap-1 px-3 pb-3 md:pb-0 overflow-x-auto">
      {LINKS.map((l) => {
        const active = l.href === "/admin" ? pathname === "/admin" : pathname.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            className={`whitespace-nowrap rounded-md px-3 py-2 text-sm ${active ? "bg-neutral-900 text-white" : "text-neutral-600 hover:bg-neutral-200/60"}`}
          >
            {l.label}
          </Link>
        );
      })}
      <Link href="/" className="md:hidden whitespace-nowrap rounded-md px-3 py-2 text-sm text-neutral-600">
        Store ↗
      </Link>
    </nav>
  );
}
