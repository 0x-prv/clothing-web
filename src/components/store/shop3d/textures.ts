"use client";

import * as THREE from "three";

/** Light oak planks for the shop floor. */
export function makeWoodTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const g = c.getContext("2d")!;
  const planks = 8;
  const h = c.height / planks;
  for (let i = 0; i < planks; i++) {
    const tone = 200 + ((i * 37) % 22);
    g.fillStyle = `rgb(${tone}, ${tone - 22}, ${tone - 48})`;
    g.fillRect(0, i * h, c.width, h);
    // grain
    for (let k = 0; k < 40; k++) {
      g.strokeStyle = `rgba(110, 80, 50, ${0.04 + ((k * 13) % 7) / 100})`;
      g.lineWidth = 1;
      g.beginPath();
      const y = i * h + ((k * 29) % h);
      g.moveTo(0, y);
      g.bezierCurveTo(c.width * 0.3, y + 3, c.width * 0.6, y - 3, c.width, y + 1);
      g.stroke();
    }
    g.fillStyle = "rgba(60, 40, 25, 0.35)";
    g.fillRect(0, i * h, c.width, 2);
    const seam = ((i * 173) % c.width) | 0;
    g.fillRect(seam, i * h, 2, h);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

/** Polished stone tiles for the mall corridor. */
export function makeTileTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#e9e5de";
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 400; i++) {
    g.fillStyle = `rgba(150, 140, 125, ${Math.random() * 0.06})`;
    g.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 6, 1 + Math.random() * 3);
  }
  g.strokeStyle = "rgba(120, 110, 95, 0.35)";
  g.lineWidth = 2;
  g.strokeRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

/**
 * Text drawn on a canvas (store sign, floor labels). Uses the page's web font,
 * so it must be called after document.fonts is ready.
 */
export function makeTextTexture(
  text: string,
  {
    font = '"Instrument Serif", Georgia, serif',
    size = 140,
    color = "#1a1a1a",
    background = "transparent",
    letterSpacing = 0,
    italic = false,
    uppercase = false,
  }: {
    font?: string;
    size?: number;
    color?: string;
    background?: string;
    letterSpacing?: number;
    italic?: boolean;
    uppercase?: boolean;
  } = {},
) {
  const label = uppercase ? text.toUpperCase() : text;
  const c = document.createElement("canvas");
  const g = c.getContext("2d")!;
  const fontStr = `${italic ? "italic " : ""}${size}px ${font}`;
  g.font = fontStr;
  const metrics = g.measureText(label);
  const width = Math.ceil(metrics.width + letterSpacing * label.length + size * 0.6);
  const height = Math.ceil(size * 1.45);
  c.width = Math.min(4096, width);
  c.height = height;
  if (background !== "transparent") {
    g.fillStyle = background;
    g.fillRect(0, 0, c.width, c.height);
  }
  g.font = fontStr;
  g.fillStyle = color;
  g.textBaseline = "middle";
  g.textAlign = "center";
  if ("letterSpacing" in g) (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${letterSpacing}px`;
  g.fillText(label, c.width / 2, c.height / 2 + size * 0.04);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return { texture: t, aspect: c.width / c.height };
}

/** Garment outlines in a 300×400 box; the hanger hook sits at the top centre. */
const OUTLINES: Record<string, string> = {
  tee: "M96 62 Q150 88 204 62 L268 98 Q258 128 246 150 L216 138 L218 362 Q150 370 82 362 L84 138 L54 150 Q42 128 32 98 Z",
  shirt:
    "M112 52 L150 78 L188 52 L262 92 Q272 210 276 330 L242 336 L226 156 L228 382 Q150 390 72 382 L74 156 L58 336 L24 330 Q28 210 38 92 Z",
  pants: "M82 42 L218 42 L222 70 L238 390 L172 392 L150 160 L128 392 L62 390 L78 70 Z",
  dress: "M116 32 L150 58 L184 32 L194 118 Q198 132 204 140 Q262 290 272 392 Q150 404 28 392 Q38 290 96 140 Q102 132 106 118 Z",
};

const textureCache = new Map<string, THREE.CanvasTexture>();

function shade(hex: string, amount: number) {
  const n = parseInt(hex.replace("#", ""), 16);
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amount));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (n & 255) + amount));
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * A garment painted like fabric: soft volume shading, folds, seams, collar/buttons, hem,
 * and a fine weave. Transparent outside the outline. Cached per kind + colour.
 */
export function makeGarmentTexture(kind: string = "tee", color = "#d8cfc0") {
  const key = `${kind}|${color}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const S = 2;
  const c = document.createElement("canvas");
  c.width = 300 * S;
  c.height = 400 * S;
  const g = c.getContext("2d")!;
  g.scale(S, S);
  const outline = new Path2D(OUTLINES[kind] ?? OUTLINES.tee);

  g.save();
  g.clip(outline);
  g.fillStyle = color;
  g.fillRect(0, 0, 300, 400);

  // body volume: darker towards the sides, a soft highlight down the middle
  const vol = g.createLinearGradient(20, 0, 280, 0);
  vol.addColorStop(0, "rgba(0,0,0,0.32)");
  vol.addColorStop(0.22, "rgba(0,0,0,0.06)");
  vol.addColorStop(0.48, "rgba(255,255,255,0.10)");
  vol.addColorStop(0.78, "rgba(0,0,0,0.06)");
  vol.addColorStop(1, "rgba(0,0,0,0.34)");
  g.fillStyle = vol;
  g.fillRect(0, 0, 300, 400);
  const top = g.createLinearGradient(0, 0, 0, 400);
  top.addColorStop(0, "rgba(255,255,255,0.12)");
  top.addColorStop(0.55, "rgba(0,0,0,0)");
  top.addColorStop(1, "rgba(0,0,0,0.20)");
  g.fillStyle = top;
  g.fillRect(0, 0, 300, 400);

  // folds: soft dark creases with a highlight beside each
  const folds: [number, number, number, number, number, number][] =
    kind === "dress"
      ? [
          [130, 140, 112, 260, 92, 392],
          [150, 140, 150, 270, 146, 396],
          [170, 140, 190, 260, 212, 392],
          [118, 150, 80, 280, 56, 390],
          [182, 150, 222, 280, 246, 390],
        ]
      : kind === "pants"
        ? [
            [104, 80, 100, 230, 96, 388],
            [196, 80, 200, 230, 204, 388],
            [140, 90, 136, 170, 140, 200],
          ]
        : [
            [118, 120, 112, 250, 116, 360],
            [182, 120, 188, 250, 184, 360],
            [148, 150, 154, 260, 150, 362],
            [100, 200, 94, 300, 100, 362],
          ];
  g.filter = "blur(5px)";
  g.lineCap = "round";
  for (const [x1, y1, cx, cy, x2, y2] of folds) {
    g.strokeStyle = "rgba(0,0,0,0.20)";
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(x1, y1);
    g.quadraticCurveTo(cx, cy, x2, y2);
    g.stroke();
    g.strokeStyle = "rgba(255,255,255,0.13)";
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(x1 + 7, y1);
    g.quadraticCurveTo(cx + 7, cy, x2 + 7, y2);
    g.stroke();
  }
  g.filter = "none";

  // construction details
  g.strokeStyle = "rgba(0,0,0,0.28)";
  g.lineWidth = 1.2;
  const seam = (d: string) => g.stroke(new Path2D(d));
  if (kind === "tee") {
    g.fillStyle = shade(color, -60);
    g.beginPath();
    g.ellipse(150, 70, 30, 11, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "rgba(0,0,0,0.25)";
    g.lineWidth = 3;
    seam("M118 72 Q150 92 182 72");
    g.lineWidth = 1.2;
    seam("M70 120 L84 138");
    seam("M230 120 L216 138");
    seam("M236 108 Q246 128 238 146");
    seam("M64 108 Q54 128 62 146");
    seam("M84 352 Q150 360 216 352");
  } else if (kind === "shirt") {
    // collar
    g.fillStyle = shade(color, 18);
    g.fill(new Path2D("M112 52 L150 78 L136 100 L104 66 Z"));
    g.fill(new Path2D("M188 52 L150 78 L164 100 L196 66 Z"));
    g.fillStyle = shade(color, -55);
    g.fill(new Path2D("M126 54 L150 74 L174 54 Q150 62 126 54 Z"));
    seam("M112 52 L150 78 L136 100 L104 66 Z");
    seam("M188 52 L150 78 L164 100 L196 66 Z");
    // placket + buttons
    seam("M146 78 L146 384");
    seam("M154 78 L154 384");
    g.fillStyle = shade(color, -35);
    for (let y = 110; y < 380; y += 44) {
      g.beginPath();
      g.arc(150, y, 3.2, 0, Math.PI * 2);
      g.fill();
    }
    seam("M74 156 L82 100");
    seam("M226 156 L218 100");
    seam("M60 316 L26 312");
    seam("M240 316 L274 312");
    seam("M74 372 Q150 382 226 372");
  } else if (kind === "pants") {
    g.fillStyle = shade(color, -22);
    g.fillRect(78, 42, 144, 26);
    seam("M80 68 L220 68");
    g.fillStyle = shade(color, -40);
    for (const x of [98, 126, 174, 202]) g.fillRect(x, 40, 5, 30);
    seam("M150 68 Q156 110 150 150");
    seam("M150 68 L150 158");
    g.strokeStyle = "rgba(255,255,255,0.18)";
    g.lineWidth = 1.5;
    seam("M108 74 L98 388");
    seam("M192 74 L202 388");
    g.strokeStyle = "rgba(0,0,0,0.28)";
    g.lineWidth = 1.2;
    seam("M64 380 L128 382");
    seam("M172 382 L236 380");
    seam("M92 78 Q104 100 120 96");
    seam("M208 78 Q196 100 180 96");
  } else if (kind === "dress") {
    g.fillStyle = shade(color, -55);
    g.fill(new Path2D("M124 36 L150 60 L176 36 Q150 48 124 36 Z"));
    seam("M104 132 Q150 142 196 132");
    seam("M150 60 L150 132");
    seam("M34 384 Q150 396 266 384");
  }

  // fine fabric weave
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2200; i++) {
    g.fillStyle = rand() > 0.5 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)";
    g.fillRect(rand() * 300, rand() * 400, 1 + rand() * 2.5, 0.6);
  }
  g.restore();

  // edge
  g.strokeStyle = "rgba(0,0,0,0.30)";
  g.lineWidth = 1.5;
  g.stroke(outline);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  textureCache.set(key, t);
  return t;
}

/**
 * One tile of the scrolling sign: the message plus a gap, drawn once and repeated
 * (texture wrapS = Repeat) so the scroll loops seamlessly.
 */
export function makeMarqueeTexture(text: string) {
  const size = 96;
  const font = `500 ${size}px "Inter Variable", system-ui, sans-serif`;
  const label = `${text.trim().toUpperCase()}     •     `;
  const c = document.createElement("canvas");
  const g = c.getContext("2d")!;
  g.font = font;
  const spacing = size * 0.22;
  const width = Math.ceil(g.measureText(label).width + spacing * label.length);
  c.width = Math.min(8192, Math.max(256, width));
  c.height = Math.ceil(size * 1.6);
  g.font = font;
  if ("letterSpacing" in g) (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${spacing}px`;
  g.textBaseline = "middle";
  // soft warm glow, then crisp text on top (LED-sign look)
  g.shadowColor = "rgba(255, 214, 160, 0.55)";
  g.shadowBlur = size * 0.35;
  g.fillStyle = "#fff4e2";
  g.fillText(label, 0, c.height / 2);
  g.shadowBlur = 0;
  g.fillText(label, 0, c.height / 2);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return { texture: t, aspect: c.width / c.height };
}

const spineCache = new Map<string, THREE.CanvasTexture>();

/** Cloth/leather book spine: colour, worn edges, gold bands and a title block. */
export function makeSpineTexture(color: string, variant: number) {
  const key = `${color}|${variant % 4}`;
  const cached = spineCache.get(key);
  if (cached) return cached;
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = color;
  g.fillRect(0, 0, 64, 256);
  // rounded-spine shading
  const sh = g.createLinearGradient(0, 0, 64, 0);
  sh.addColorStop(0, "rgba(0,0,0,0.35)");
  sh.addColorStop(0.25, "rgba(255,255,255,0.10)");
  sh.addColorStop(0.6, "rgba(0,0,0,0)");
  sh.addColorStop(1, "rgba(0,0,0,0.38)");
  g.fillStyle = sh;
  g.fillRect(0, 0, 64, 256);
  // cloth grain
  for (let i = 0; i < 500; i++) {
    g.fillStyle = Math.random() > 0.5 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.06)";
    g.fillRect(Math.random() * 64, Math.random() * 256, 1, 2 + Math.random() * 4);
  }
  const gold = "rgba(214, 186, 128, 0.85)";
  const v = variant % 4;
  g.fillStyle = gold;
  if (v === 0 || v === 2) {
    g.fillRect(6, 22, 52, 3);
    g.fillRect(6, 230, 52, 3);
  }
  if (v === 1) {
    g.fillRect(6, 18, 52, 2);
    g.fillRect(6, 24, 52, 2);
    g.fillRect(6, 230, 52, 2);
    g.fillRect(6, 236, 52, 2);
  }
  // title (a few short "letters" stacked down the spine) or a label panel
  if (v === 3) {
    g.fillStyle = "rgba(240, 232, 214, 0.9)";
    g.fillRect(10, 60, 44, 70);
    g.fillStyle = "rgba(40,30,20,0.6)";
    for (let y = 72; y < 124; y += 10) g.fillRect(16, y, 32 - ((y * 7) % 12), 3);
  } else {
    g.fillStyle = gold;
    let y = 50 + ((variant * 13) % 30);
    const n = 5 + (variant % 4);
    for (let i = 0; i < n; i++) {
      g.fillRect(24, y, 16, 7);
      y += 11;
    }
    g.fillRect(26, 205, 12, 6);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  spineCache.set(key, t);
  return t;
}

let leafTexture: THREE.CanvasTexture | null = null;

/** Fiddle-leaf fig leaf: violin shape, glossy green with a pale midrib and side veins (alpha outside). */
export function makeLeafTexture() {
  if (leafTexture) return leafTexture;
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 256;
  const g = c.getContext("2d")!;
  // base of the leaf at the bottom (y=256), tip at the top
  const leaf = new Path2D();
  leaf.moveTo(64, 252);
  leaf.bezierCurveTo(40, 236, 26, 200, 30, 168);
  leaf.bezierCurveTo(34, 140, 18, 112, 10, 80);
  leaf.bezierCurveTo(2, 40, 34, 6, 64, 4);
  leaf.bezierCurveTo(94, 6, 126, 40, 118, 80);
  leaf.bezierCurveTo(110, 112, 94, 140, 98, 168);
  leaf.bezierCurveTo(102, 200, 88, 236, 64, 252);
  leaf.closePath();
  const grad = g.createLinearGradient(0, 0, 128, 256);
  grad.addColorStop(0, "#5a7a3e");
  grad.addColorStop(0.5, "#3f5f2c");
  grad.addColorStop(1, "#2c4720");
  g.fillStyle = grad;
  g.fill(leaf);
  g.save();
  g.clip(leaf);
  // gloss band
  const gl = g.createLinearGradient(20, 0, 108, 0);
  gl.addColorStop(0, "rgba(255,255,255,0)");
  gl.addColorStop(0.35, "rgba(255,255,240,0.10)");
  gl.addColorStop(0.5, "rgba(255,255,240,0.02)");
  gl.addColorStop(1, "rgba(0,0,0,0.18)");
  g.fillStyle = gl;
  g.fillRect(0, 0, 128, 256);
  // side veins
  g.strokeStyle = "rgba(190, 210, 140, 0.35)";
  g.lineWidth = 1.6;
  for (let y = 40; y < 236; y += 22) {
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(64, y + 14);
      g.quadraticCurveTo(64 + s * 22, y + 4, 64 + s * 50, y - 10);
      g.stroke();
    }
  }
  // edge darkening
  g.strokeStyle = "rgba(20, 35, 12, 0.45)";
  g.lineWidth = 5;
  g.stroke(leaf);
  g.restore();
  // midrib
  g.strokeStyle = "rgba(210, 222, 160, 0.75)";
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(64, 252);
  g.quadraticCurveTo(62, 130, 64, 16);
  g.stroke();
  leafTexture = new THREE.CanvasTexture(c);
  leafTexture.colorSpace = THREE.SRGBColorSpace;
  leafTexture.anisotropy = 4;
  return leafTexture;
}
