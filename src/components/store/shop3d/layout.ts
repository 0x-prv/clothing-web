/**
 * Shop layout shared by the 3D scene and the hero UI.
 * Kept free of three.js imports so the hero can use it without pulling three into the page bundle.
 */

export const FLOOR_H = 3.6; // floor-to-floor height (m)
export const CEIL_H = 3.15; // inside ceiling height
export const DEPTH = 7; // shop depth; the front (z = 0) is open
export const RAIL_Y = 2.05; // height of the hanging rails
export const BACK_Z = -DEPTH + 0.42; // back wall rail
export const SPACING = 0.78; // face-out garments along a rail
const SIDE_SPACING = 0.74;
const SIDE_CAP = 3;
const ROUND_CAP = 7;
export const ROUND_R = 0.6;

export type RackKind = "back" | "left" | "right" | "roundL" | "roundR";

/** Centre (z) of the side-wall rails. */
export const SIDE_Z = (-DEPTH + 1.3 - 2.7) / 2;

/** Where the camera can stop inside a floor, left to right. */
export const STATION_ORDER: RackKind[] = ["left", "roundL", "back", "roundR", "right"];
export const STATION_LABELS: Record<RackKind, string> = {
  left: "Left wall",
  roundL: "Round rack",
  back: "Centre wall",
  roundR: "Round rack",
  right: "Right wall",
};

/** Stations that actually have clothes on this floor (the centre wall is always there). */
export function stationsFor(counts: Record<RackKind, number>) {
  return STATION_ORDER.filter((r) => r === "back" || counts[r] > 0);
}
export type Placement = { rack: RackKind; x: number; z: number; rotY: number };

export function shopWidth(floors: { items: unknown[] }[]) {
  const n = Math.max(1, ...floors.map((f) => f.items.length));
  return n <= 10 ? 12 : n <= 18 ? 13.5 : 15;
}

/** Slim black roof band above the top floor. */
export const ROOF_H = 0.3;
/** Black base under the shop front carrying the scrolling marquee. */
export const BASE_H = 0.5;

/** Total height of the storefront seen from outside: base + all floors + roof band. */
export function storefrontHeight(levels: number) {
  return BASE_H + levels * FLOOR_H + ROOF_H;
}

/** The building's outer walls stick out this far beyond the shop width (both sides together). */
export const SHELL = 0.86;

/**
 * Shop width that makes the storefront fill the hero edge to edge on landscape screens
 * (sign touching the top, floor touching the bottom, black side walls at the screen edges).
 * Portrait screens keep the normal width; the camera then fills the height and crops the sides.
 */
export function fitShopWidth(floors: { items: unknown[] }[], aspect: number) {
  const base = shopWidth(floors);
  if (!aspect || aspect < 1) return base;
  const fit = storefrontHeight(floors.length) * aspect - SHELL;
  return Math.min(30, Math.max(base, Math.round(fit * 100) / 100));
}

/** How far the camera can slide left/right when inside a floor. */
export function slideLimit(width: number) {
  return Math.max(0, width / 2 - 2.6);
}

export function roundCenters(width: number) {
  return { left: -(width / 2 - 3.2), right: width / 2 - 3.2, z: -2.4 };
}

/** Spreads n pieces over the back wall, both side walls and two round racks — like a real store. */
export function planFloor(n: number, width: number) {
  const backCap = Math.floor((width - 4.6) / SPACING);
  // Round racks always get pieces first (min 2 each) so the store looks like a real one even
  // with few products; then the side walls; the back wall gets the rest.
  let roundTotal = n < 6 ? 0 : Math.min(ROUND_CAP * 2, Math.max(4, Math.round(n * 0.35)));
  const perSide = n < 10 ? 0 : Math.min(SIDE_CAP, Math.max(1, Math.floor(n * 0.08)));
  let left = perSide;
  let right = perSide;
  let back = n - roundTotal - left - right;
  // too many for the back wall: push the extra to the sides, then to the round racks
  let extra = Math.max(0, back - backCap);
  back -= extra;
  while (extra > 0 && (left < SIDE_CAP || right < SIDE_CAP)) {
    if (left <= right && left < SIDE_CAP) left++;
    else right++;
    extra--;
  }
  roundTotal += Math.min(extra, ROUND_CAP * 2 - roundTotal);
  const roundL = Math.ceil(roundTotal / 2);
  const roundR = roundTotal - roundL;

  const out: Placement[] = [];
  for (let i = 0; i < back; i++) {
    out.push({ rack: "back", x: -(back * SPACING) / 2 + SPACING * (i + 0.5), z: BACK_Z + 0.06, rotY: 0 });
  }
  const sideCenter = SIDE_Z;
  const side = (count: number, sign: -1 | 1, rack: RackKind) => {
    for (let i = 0; i < count; i++) {
      out.push({
        rack,
        x: sign * (width / 2 - 0.34),
        z: sideCenter - (count * SIDE_SPACING) / 2 + SIDE_SPACING * (i + 0.5),
        rotY: (-sign * Math.PI) / 2,
      });
    }
  };
  side(left, -1, "left");
  side(right, 1, "right");
  const rc = roundCenters(width);
  const round = (count: number, cx: number, rack: RackKind) => {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + 0.35;
      out.push({ rack, x: cx + Math.sin(a) * ROUND_R, z: rc.z + Math.cos(a) * ROUND_R, rotY: a });
    }
  };
  round(roundL, rc.left, "roundL");
  round(roundR, rc.right, "roundR");

  return { placements: out, counts: { back, left, right, roundL, roundR } };
}
