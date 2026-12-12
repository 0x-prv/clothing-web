"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useCart } from "./cart";

export function CartLink() {
  const { count, ready } = useCart();
  return (
    <Link href="/cart" className="eyebrow hover:opacity-60 tabular-nums" aria-label={`Cart, ${count} items`}>
      Bag ({ready ? count : 0})
    </Link>
  );
}

export function MobileMenu({ nav }: { nav: { href: string; label: string }[] }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  // eslint-disable-next-line react-hooks/set-state-in-effect -- close the drawer after navigation
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <div className="md:hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="eyebrow"
        aria-expanded={open}
        aria-controls="mobile-nav"
      >
        {open ? "Close" : "Menu"}
      </button>
      {open && (
        <div id="mobile-nav" className="fixed inset-x-0 top-16 bottom-0 z-50 bg-paper px-5 py-8 fade-in">
          <nav className="flex flex-col gap-5">
            {nav.map((n) => (
              <Link key={n.href} href={n.href} className="font-serif text-3xl">
                {n.label}
              </Link>
            ))}
            <hr className="border-line my-2" />
            <Link href="/account" className="eyebrow">
              Account
            </Link>
            <Link href="/login" className="eyebrow">
              Log in / Sign up
            </Link>
          </nav>
        </div>
      )}
    </div>
  );
}
