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

/**
 * Garment outlines used when a piece has no photo (sample clothes, or a product
 * without images). Drawn in a 300×400 box, hanging down from the hanger at y = 0.
 */
const OUTLINES: Record<string, (s: THREE.Shape) => void> = {
  tee: (s) => {
    s.moveTo(95, 60);
    s.quadraticCurveTo(150, 85, 205, 60);
    s.lineTo(270, 100);
    s.lineTo(245, 150);
    s.lineTo(215, 135);
    s.lineTo(215, 360);
    s.lineTo(85, 360);
    s.lineTo(85, 135);
    s.lineTo(55, 150);
    s.lineTo(30, 100);
  },
  shirt: (s) => {
    s.moveTo(110, 50);
    s.lineTo(150, 75);
    s.lineTo(190, 50);
    s.lineTo(265, 95);
    s.lineTo(275, 330);
    s.lineTo(240, 335);
    s.lineTo(225, 150);
    s.lineTo(225, 380);
    s.lineTo(75, 380);
    s.lineTo(75, 150);
    s.lineTo(60, 335);
    s.lineTo(25, 330);
    s.lineTo(35, 95);
  },
  pants: (s) => {
    s.moveTo(80, 40);
    s.lineTo(220, 40);
    s.lineTo(235, 390);
    s.lineTo(170, 390);
    s.lineTo(150, 150);
    s.lineTo(130, 390);
    s.lineTo(65, 390);
  },
  dress: (s) => {
    s.moveTo(115, 30);
    s.lineTo(150, 55);
    s.lineTo(185, 30);
    s.lineTo(195, 120);
    s.quadraticCurveTo(260, 300, 270, 390);
    s.lineTo(30, 390);
    s.quadraticCurveTo(40, 300, 105, 120);
  },
};

const outlineCache = new Map<string, THREE.ShapeGeometry>();

/** Geometry for a garment outline, ~0.7 m wide, top at y = 0 (cached per kind). */
export function garmentGeometry(kind: string = "tee") {
  const key = OUTLINES[kind] ? kind : "tee";
  const cached = outlineCache.get(key);
  if (cached) return cached;
  const shape = new THREE.Shape();
  OUTLINES[key](shape);
  shape.closePath();
  const geo = new THREE.ShapeGeometry(shape, 8);
  const k = 0.7 / 300;
  geo.translate(-150, 0, 0);
  geo.scale(k, -k, 1); // SVG y points down
  geo.computeBoundingBox();
  outlineCache.set(key, geo);
  return geo;
}
