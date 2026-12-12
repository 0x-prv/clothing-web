"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ShopFloor, ShopItem } from "@/lib/data";
import { formatMoney } from "@/lib/format";
import { shopWidth, type Rig } from "./scene";

// three.js is heavy — load it only in the browser, after the page is interactive
const ShopCanvas = dynamic(() => import("./scene").then((m) => m.ShopCanvas), {
  ssr: false,
  loading: () => <Loading />,
});

const SPACING = 0.85; // keep in sync with scene.tsx

function Loading() {
  return (
    <div className="absolute inset-0 grid place-items-center">
      <p className="eyebrow text-muted animate-pulse">Opening the shop…</p>
    </div>
  );
}

function supportsWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

const noop = () => () => {};

export function Shop3DHero({
  floors,
  storeName,
  heroTitle,
  currency,
}: {
  floors: ShopFloor[];
  storeName: string;
  heroTitle: string | null;
  currency: string;
}) {
  const router = useRouter();
  const wrap = useRef<HTMLDivElement>(null);
  const [floor, setFloor] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [hovered, setHovered] = useState<ShopItem | null>(null);
  const [visible, setVisible] = useState(true);
  const webgl = useSyncExternalStore(noop, supportsWebGL, () => true);
  const reducedMotion = useSyncExternalStore(
    noop,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );

  const railHalf = (n: number) => Math.max(0, (n * SPACING) / 2 - 1);
  const rig = useRef<Rig>({
    x: 0,
    floor: 0,
    minX: 0,
    maxX: 0,
    zoom: false,
    width: shopWidth(floors),
    levels: floors.length,
  });

  const goFloor = useCallback(
    (i: number) => {
      const half = railHalf(floors[i]?.items.length ?? 0);
      rig.current.floor = i;
      rig.current.minX = -half;
      rig.current.maxX = half;
      rig.current.x = Math.max(-half, Math.min(half, rig.current.x));
      rig.current.zoom = true;
      setFloor(i);
      setZoomed(true);
      setHovered(null);
    },
    [floors],
  );

  const overview = useCallback(() => {
    rig.current.zoom = false;
    setZoomed(false);
    setHovered(null);
  }, []);

  const slide = useCallback((dx: number) => {
    const r = rig.current;
    if (!r.zoom) return;
    r.x = Math.max(r.minX, Math.min(r.maxX, r.x + dx));
  }, []);

  // Drag / swipe sideways to walk along the rail (vertical swipes still scroll the page)
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    let lastX = 0;
    let dragging = false;
    const down = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
    };
    const move = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      const metersPerPx = 7 / el.clientWidth;
      slide(-dx * metersPerPx * 1.4);
    };
    const up = () => {
      dragging = false;
    };
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [slide]);

  // Pause rendering when the hero scrolls out of view (saves battery)
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.05 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const onSelect = useCallback(
    (item: ShopItem, floorIndex: number, itemIndex: number) => {
      if (!rig.current.zoom) {
        // from the storefront view, a tap walks you to that piece instead of leaving the page
        goFloor(floorIndex);
        const n = floors[floorIndex]?.items.length ?? 0;
        const x = -(n * SPACING) / 2 + SPACING * (itemIndex + 0.5);
        rig.current.x = Math.max(rig.current.minX, Math.min(rig.current.maxX, x));
        return;
      }
      if (item.demo) return; // sample piece: nothing to open yet
      router.push(`/product/${item.slug}`);
    },
    [router, goFloor, floors],
  );
  const onFloor = useCallback(
    (i: number) => {
      if (!rig.current.zoom || rig.current.floor !== i) goFloor(i);
    },
    [goFloor],
  );
  const onHover = useCallback((item: ShopItem | null) => setHovered(item), []);

  const current = floors[floor];
  const shopHref = zoomed && current?.categorySlug ? `/shop?category=${current.categorySlug}` : "/shop";

  return (
    <section className="relative h-[78svh] min-h-[520px] max-h-[860px] w-full overflow-hidden bg-[#d9d3c9] select-none">
      <div
        ref={wrap}
        className="absolute inset-0 touch-pan-y cursor-grab active:cursor-grabbing"
        tabIndex={0}
        aria-label={`3D view of the ${storeName} shop. Use left and right arrow keys to browse.`}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") slide(-1.6);
          if (e.key === "ArrowRight") slide(1.6);
          if (e.key === "ArrowUp" && floor < floors.length - 1) goFloor(floor + 1);
          if (e.key === "ArrowDown" && floor > 0) goFloor(floor - 1);
        }}
      >
        {webgl ? (
          <ShopCanvas
            floors={floors}
            storeName={storeName}
            rig={rig}
            active={visible}
            reducedMotion={reducedMotion}
            onHover={onHover}
            onSelect={onSelect}
            onFloor={onFloor}
          />
        ) : (
          <div className="absolute inset-0 grid place-items-center p-8 text-center">
            <p className="text-sm text-muted">Your browser can&apos;t show the 3D shop.</p>
          </div>
        )}
      </div>

      {/* soft scrim so the headline stays readable over the scene */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-40 md:h-48 bg-gradient-to-b from-paper/90 via-paper/55 to-transparent" />

      {/* headline */}
      <div className="pointer-events-none absolute left-5 top-5 md:left-10 md:top-8 max-w-[60%]">
        <p className="eyebrow text-ink/70">{zoomed && current ? `${floor + 1}F · ${current.label}` : storeName}</p>
        {heroTitle && !zoomed && (
          <h1 className="mt-2 font-serif text-2xl sm:text-3xl md:text-5xl leading-[1.05] text-ink">
            {heroTitle}
          </h1>
        )}
        {!zoomed && (
          <p className="mt-2 text-xs md:text-sm text-ink/70">
            {floors.length > 1 ? "Pick a floor to step inside." : "Tap the shop to step inside."}
          </p>
        )}
      </div>

      {/* elevator panel: bottom row on phones, vertical on the right on desktop */}
      <div className="absolute left-4 bottom-5 md:left-auto md:bottom-auto md:right-8 md:top-1/2 md:-translate-y-1/2 flex md:flex-col gap-1.5 rounded-full bg-paper/90 p-1.5 shadow-sm backdrop-blur">
        {[...floors.keys()].reverse().map((i) => (
          <button
            key={i}
            type="button"
            onClick={() => goFloor(i)}
            aria-pressed={zoomed && floor === i}
            className={`flex h-12 w-12 md:h-16 md:w-16 flex-col items-center justify-center rounded-full text-center transition-colors ${zoomed && floor === i ? "bg-ink text-paper" : "text-ink hover:bg-ink/10"}`}
          >
            <span className="text-sm font-medium leading-none">{i + 1}F</span>
            <span className="mt-1 text-[8px] md:text-[9px] uppercase tracking-[0.12em] leading-none opacity-80 max-w-[46px] md:max-w-[52px] truncate">
              {floors[i].label}
            </span>
          </button>
        ))}
        {zoomed && (
          <button
            type="button"
            onClick={overview}
            className="flex h-12 w-12 md:h-16 md:w-16 flex-col items-center justify-center rounded-full text-ink hover:bg-ink/10"
            aria-label="Back to the whole shop"
          >
            <span className="text-base leading-none">⌂</span>
            <span className="mt-1 text-[8px] md:text-[9px] uppercase tracking-[0.12em] leading-none opacity-80">All</span>
          </button>
        )}
      </div>

      {/* hovered piece */}
      <div className="pointer-events-none absolute bottom-24 left-4 md:bottom-8 md:left-10">
        {hovered && (
          <div className="pointer-events-auto bg-paper/95 px-4 py-3 shadow-sm backdrop-blur fade-in">
            <p className="text-sm">{hovered.name}</p>
            {hovered.demo ? (
              <p className="text-xs text-muted">Sample piece · coming soon</p>
            ) : (
              <>
                <p className="text-sm tabular-nums text-muted">{formatMoney(hovered.price, currency)}</p>
                <Link href={`/product/${hovered.slug}`} className="mt-1 inline-block eyebrow underline underline-offset-4">
                  View piece
                </Link>
              </>
            )}
          </div>
        )}
      </div>

      {/* slide controls */}
      <div
        className={`absolute bottom-5 right-4 md:right-auto md:left-1/2 md:-translate-x-1/2 md:bottom-8 flex items-center gap-2 md:gap-3 transition-opacity ${zoomed ? "opacity-100" : "pointer-events-none opacity-0"}`}
      >
        <button
          type="button"
          onClick={() => slide(-2.4)}
          className="h-11 w-11 rounded-full bg-paper/90 text-lg shadow-sm backdrop-blur hover:bg-paper"
          aria-label="Browse left"
        >
          ←
        </button>
        <span className="hidden md:block eyebrow text-ink/70 bg-paper/70 px-3 py-1.5 rounded-full backdrop-blur">
          Drag to browse · tap a piece
        </span>
        <button
          type="button"
          onClick={() => slide(2.4)}
          className="h-11 w-11 rounded-full bg-paper/90 text-lg shadow-sm backdrop-blur hover:bg-paper"
          aria-label="Browse right"
        >
          →
        </button>
      </div>

      <Link
        href={shopHref}
        className="absolute md:bottom-8 md:right-8 btn btn-solid px-4 py-3 hidden md:inline-flex"
      >
        {zoomed ? `Shop ${current?.label ?? "all"}` : "Shop all"}
      </Link>
    </section>
  );
}
