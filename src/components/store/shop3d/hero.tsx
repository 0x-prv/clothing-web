"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ShopFloor, ShopItem } from "@/lib/data";
import { formatMoney } from "@/lib/format";
import { fitShopWidth, slideLimit } from "./layout";
import type { Rig } from "./scene";

// three.js is heavy — load it only in the browser, after the page is interactive
const ShopCanvas = dynamic(() => import("./scene").then((m) => m.ShopCanvas), {
  ssr: false,
  loading: () => null,
});

// Checked once per page load. The test context is released right away: browsers only allow
// ~16 live WebGL contexts and kill the oldest one (our shop) when the limit is hit.
let webglSupport: boolean | undefined;
function supportsWebGL() {
  if (webglSupport !== undefined) return webglSupport;
  try {
    const c = document.createElement("canvas");
    const gl = (c.getContext("webgl2") || c.getContext("webgl")) as WebGLRenderingContext | null;
    webglSupport = !!gl;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    webglSupport = false;
  }
  return webglSupport;
}

const noop = () => () => {};

export function Shop3DHero({
  floors,
  storeName,
  currency,
  topOffset,
}: {
  floors: ShopFloor[];
  storeName: string;
  currency: string;
  /** Best guess of the header height (used until the real one is measured) */
  topOffset: number;
}) {
  const router = useRouter();
  const section = useRef<HTMLElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState(topOffset);
  const [aspect, setAspect] = useState(16 / 9);
  const [floor, setFloor] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [hovered, setHovered] = useState<ShopItem | null>(null);
  const [visible, setVisible] = useState(true);
  const [ready, setReady] = useState(false);
  const [introDone, setIntroDone] = useState(false);
  const webgl = useSyncExternalStore(noop, supportsWebGL, () => true);
  const reducedMotion = useSyncExternalStore(
    noop,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );

  const width = fitShopWidth(floors, aspect);
  const rig = useRef<Rig>({
    x: 0,
    floor: 0,
    minX: 0,
    maxX: 0,
    zoom: false,
    width,
    levels: floors.length,
    skipIntro: false,
  });

  // Fill exactly the screen below the header/announcement bar: measure where the hero starts
  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const measure = () => {
      const box = el.getBoundingClientRect();
      setTop(Math.max(0, Math.round(box.top + window.scrollY)));
      if (box.height > 0) setAspect(box.width / box.height);
    };
    const ro = new ResizeObserver(measure); // fires once right away, then on any layout change
    ro.observe(document.body);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  // keep the camera rig in step with the (screen-dependent) shop width
  useEffect(() => {
    const r = rig.current;
    r.width = width;
    const lim = slideLimit(width);
    r.minX = -lim;
    r.maxX = lim;
    r.x = Math.max(-lim, Math.min(lim, r.x));
  }, [width]);

  // Welcome animation: text over the dark shop while the lights come on
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => setIntroDone(true), reducedMotion ? 0 : 3200);
    return () => clearTimeout(t);
  }, [ready, reducedMotion]);

  const skipIntro = useCallback(() => {
    rig.current.skipIntro = true;
    setIntroDone(true);
  }, []);

  const goFloor = useCallback(
    (i: number) => {
      const lim = slideLimit(width);
      const r = rig.current;
      r.floor = i;
      r.minX = -lim;
      r.maxX = lim;
      r.x = Math.max(-lim, Math.min(lim, r.x));
      r.zoom = true;
      r.skipIntro = true;
      setFloor(i);
      setZoomed(true);
      setIntroDone(true);
      setHovered(null);
    },
    [width],
  );

  const overview = useCallback(() => {
    rig.current.zoom = false;
    rig.current.x = 0;
    setZoomed(false);
    setHovered(null);
  }, []);

  const slide = useCallback((dx: number) => {
    const r = rig.current;
    if (!r.zoom) return;
    r.x = Math.max(r.minX, Math.min(r.maxX, r.x + dx));
  }, []);

  // Drag / swipe sideways to walk along the racks (vertical swipes still scroll the page)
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
      slide((-dx * 9) / el.clientWidth);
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
    (item: ShopItem, floorIndex: number, x: number) => {
      if (!rig.current.zoom) {
        // from the storefront view, a tap walks you to that piece instead of leaving the page
        goFloor(floorIndex);
        rig.current.x = Math.max(rig.current.minX, Math.min(rig.current.maxX, x));
        return;
      }
      if (item.demo) return; // sample piece: nothing to open yet
      router.push(`/product/${item.slug}`);
    },
    [router, goFloor],
  );
  const onFloor = useCallback(
    (i: number) => {
      if (!rig.current.zoom || rig.current.floor !== i) goFloor(i);
    },
    [goFloor],
  );
  const onHover = useCallback((item: ShopItem | null) => setHovered(item), []);
  const onReady = useCallback(() => setReady(true), []);

  const current = floors[floor];
  const shopHref = zoomed && current?.categorySlug ? `/shop?category=${current.categorySlug}` : "/shop";
  const showIntro = !introDone && !reducedMotion;

  return (
    <section
      ref={section}
      className="relative w-full overflow-hidden bg-[#0f0e0d] select-none"
      style={{ height: `max(480px, calc(100svh - ${top}px))` }}
    >
      <div
        ref={wrap}
        className="absolute inset-0 touch-pan-y cursor-grab active:cursor-grabbing outline-none"
        tabIndex={0}
        aria-label={`3D view of the ${storeName} shop. Use left and right arrow keys to browse.`}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") slide(-1.6);
          if (e.key === "ArrowRight") slide(1.6);
          if (e.key === "ArrowUp" && floor < floors.length - 1) goFloor(floor + 1);
          if (e.key === "ArrowDown" && floor > 0) goFloor(floor - 1);
          if (e.key === "Escape") overview();
        }}
      >
        {webgl ? (
          <ShopCanvas
            floors={floors}
            width={width}
            storeName={storeName}
            rig={rig}
            active={visible}
            reducedMotion={reducedMotion}
            onHover={onHover}
            onSelect={onSelect}
            onFloor={onFloor}
            onReady={onReady}
          />
        ) : (
          <div className="absolute inset-0 grid place-items-center p-8 text-center">
            <p className="text-sm text-white/70">Your browser can&apos;t show the 3D shop.</p>
          </div>
        )}
      </div>

      {/* welcome */}
      {showIntro && (
        <button
          type="button"
          onClick={skipIntro}
          className={`absolute inset-0 z-10 grid place-items-center text-center cursor-pointer ${ready ? "welcome-curtain" : "bg-[#0f0e0d]"}`}
          aria-label="Skip intro"
        >
          <span className={ready ? "welcome-in" : "opacity-0"}>
            <span className="block eyebrow text-white/60">Welcome to</span>
            <span className="mt-3 block font-serif text-6xl md:text-8xl text-[#f5efe4] tracking-tight">{storeName}</span>
          </span>
        </button>
      )}
      {!ready && webgl && (
        <p className="absolute inset-0 grid place-items-center eyebrow text-white/40 animate-pulse">Opening the shop…</p>
      )}

      <div className={`transition-opacity duration-700 ${introDone ? "opacity-100" : "pointer-events-none opacity-0"}`}>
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

        {/* hint on the storefront view */}
        {!zoomed && (
          <p className="pointer-events-none absolute bottom-6 left-1/2 -translate-x-1/2 hidden md:block eyebrow text-ink/70 bg-paper/75 px-4 py-2 rounded-full backdrop-blur">
            {floors.length > 1 ? "Choose a floor to step inside" : "Tap the shop to step inside"}
          </p>
        )}

        {/* hovered piece */}
        {hovered && (
          <div className="absolute bottom-24 left-4 md:bottom-8 md:left-8 bg-paper/95 px-4 py-3 shadow-sm backdrop-blur fade-in">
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

        {/* slide controls (inside a floor) */}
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

        <Link href={shopHref} className="absolute md:bottom-8 md:right-8 btn btn-solid px-4 py-3 hidden md:inline-flex">
          {zoomed ? `Shop ${current?.label ?? "all"}` : "Shop all"}
        </Link>
      </div>
    </section>
  );
}
