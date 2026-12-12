"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ShopFloor, ShopItem } from "@/lib/data";
import { formatMoney } from "@/lib/format";
import { STATION_LABELS, fitShopWidth, planFloor, slideLimit, stationsFor, type RackKind } from "./layout";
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
  signText,
  currency,
  topOffset,
}: {
  floors: ShopFloor[];
  storeName: string;
  /** text scrolling across the shop sign */
  signText: string;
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
  const [rack, setRack] = useState<RackKind>("back");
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
    rack: "back",
    orbitDrag: 0,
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
    (i: number, toRack: RackKind = "back") => {
      const lim = slideLimit(width);
      const r = rig.current;
      r.floor = i;
      r.minX = -lim;
      r.maxX = lim;
      r.x = toRack === "back" ? Math.max(-lim, Math.min(lim, r.x)) : 0;
      r.rack = toRack;
      r.orbitDrag = 0;
      r.zoom = true;
      r.skipIntro = true;
      setFloor(i);
      setRack(toRack);
      setZoomed(true);
      setIntroDone(true);
      setHovered(null);
    },
    [width],
  );

  /** Turn the camera to another rack on the current floor. */
  const goRack = useCallback((toRack: RackKind) => {
    const r = rig.current;
    r.rack = toRack;
    r.orbitDrag = 0;
    if (toRack === "back") r.x = 0;
    setRack(toRack);
    setHovered(null);
  }, []);

  const overview = useCallback(() => {
    rig.current.zoom = false;
    rig.current.x = 0;
    rig.current.rack = "back";
    setZoomed(false);
    setRack("back");
    setHovered(null);
  }, []);

  const slide = useCallback((dx: number) => {
    const r = rig.current;
    if (!r.zoom) return;
    if (r.rack === "back") r.x = Math.max(r.minX, Math.min(r.maxX, r.x + dx));
    else if (r.rack === "roundL" || r.rack === "roundR") r.orbitDrag -= dx * 0.6;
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
    (item: ShopItem, floorIndex: number, itemRack: RackKind) => {
      const r = rig.current;
      if (!r.zoom || r.floor !== floorIndex) {
        // from outside (or another floor): go straight to that rack
        goFloor(floorIndex, itemRack);
        return;
      }
      if (r.rack !== itemRack) {
        // tapping a piece on another rack turns the camera to face that rack
        goRack(itemRack);
        return;
      }
      if (item.demo) return; // sample piece: nothing to open yet
      router.push(`/product/${item.slug}`);
    },
    [router, goFloor, goRack],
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
  const stations = stationsFor(planFloor(current?.items.length ?? 0, width).counts);
  const stationIndex = Math.max(0, stations.indexOf(rack));
  const step = (dir: -1 | 1) => goRack(stations[(stationIndex + dir + stations.length) % stations.length]);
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
          if (e.key === "ArrowLeft" && zoomed) step(-1);
          if (e.key === "ArrowRight" && zoomed) step(1);
          if (e.key === "ArrowUp" && floor < floors.length - 1) goFloor(floor + 1);
          if (e.key === "ArrowDown" && floor > 0) goFloor(floor - 1);
          if (e.key === "Escape") overview();
        }}
      >
        {webgl ? (
          <ShopCanvas
            floors={floors}
            width={width}
            signText={signText}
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
        <div className={`absolute left-4 ${zoomed ? "bottom-5" : "bottom-16"} md:left-auto md:bottom-auto md:right-8 md:top-1/2 md:-translate-y-1/2 flex md:flex-col gap-1.5 rounded-full bg-paper/90 p-1.5 shadow-sm backdrop-blur`}>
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
          <p className="pointer-events-none absolute bottom-[4.5rem] left-1/2 -translate-x-1/2 hidden md:block eyebrow text-ink/70 bg-paper/75 px-4 py-2 rounded-full backdrop-blur">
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

        {/* rack controls (inside a floor): arrows turn the camera to the next rack */}
        <div
          className={`absolute bottom-5 right-4 md:right-auto md:left-1/2 md:-translate-x-1/2 md:bottom-8 flex items-center gap-2 md:gap-3 transition-opacity ${zoomed ? "opacity-100" : "pointer-events-none opacity-0"}`}
        >
          <button
            type="button"
            onClick={() => step(-1)}
            className="h-11 w-11 rounded-full bg-paper/90 text-lg shadow-sm backdrop-blur hover:bg-paper"
            aria-label="Previous rack"
          >
            ←
          </button>
          <div className="hidden sm:flex flex-col items-center bg-paper/85 px-4 py-1.5 rounded-full backdrop-blur min-w-40">
            <span className="eyebrow text-ink">{STATION_LABELS[rack]}</span>
            <span className="mt-1 flex gap-1" aria-hidden>
              {stations.map((st) => (
                <span key={st} className={`h-1 w-1 rounded-full ${st === rack ? "bg-ink" : "bg-ink/25"}`} />
              ))}
            </span>
          </div>
          <button
            type="button"
            onClick={() => step(1)}
            className="h-11 w-11 rounded-full bg-paper/90 text-lg shadow-sm backdrop-blur hover:bg-paper"
            aria-label="Next rack"
          >
            →
          </button>
        </div>

        {zoomed && (
          <p className="pointer-events-none absolute top-5 left-1/2 -translate-x-1/2 eyebrow text-ink/70 bg-paper/75 px-3 py-1.5 rounded-full backdrop-blur whitespace-nowrap">
            {floor + 1}F · {STATION_LABELS[rack]} · tap a rack to face it
          </p>
        )}

        <Link href={shopHref} className={`absolute ${zoomed ? "md:bottom-8" : "md:bottom-[4.5rem]"} md:right-8 btn btn-solid px-4 py-3 hidden md:inline-flex`}>
          {zoomed ? `Shop ${current?.label ?? "all"}` : "Shop all"}
        </Link>
      </div>
    </section>
  );
}
