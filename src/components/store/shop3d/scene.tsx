"use client";

import { createContext, memo, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import { Environment, Lightformer, RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import type { ShopFloor, ShopItem } from "@/lib/data";
import {
  makeGarmentTexture,
  makeLeafTexture,
  makeMarqueeTexture,
  makeSpineTexture,
  makeTextTexture,
  makeTileTexture,
  makeWoodTexture,
} from "./textures";
import {
  BACK_Z,
  BASE_H,
  ROOF_H,
  CEIL_H,
  DEPTH,
  FLOOR_H,
  RAIL_Y,
  ROUND_R,
  SPACING,
  planFloor,
  SIDE_Z,
  roundCenters,
  storefrontHeight,
  type Placement,
  type RackKind,
} from "./layout";

/** Camera target + intro state, mutated by the hero UI. */
export type Rig = {
  x: number;
  floor: number;
  minX: number;
  maxX: number;
  zoom: boolean;
  width: number;
  levels: number;
  skipIntro: boolean;
  /** which rack the camera faces inside a floor */
  rack: RackKind;
  /** extra orbit angle from dragging at a round rack (radians) */
  orbitDrag: number;
};

const COLORS = {
  wall: "#efe9df",
  ceiling: "#d6cfc4",
  frame: "#1f1e1c",
  chrome: "#c9c9c9",
  wood: "#c8a982",
};
const LED = new THREE.Color("#fff1d6");

// ---- interior styles: each floor gets its own look (men = dark & moody, women = soft & warm)
type FloorTheme = {
  wall: string;
  slat: string;
  ceiling: string;
  ceilingGlow: string;
  ceilingGlowIntensity: number;
  floorTint: string;
  floorRoughness: number;
  metal: THREE.MeshStandardMaterial;
  shelf: string;
  chair: string;
  chairRoughness: number;
  chairLegs: string;
  table: string;
  tableBase: string;
  rug: { round: boolean; color: string };
  label: string;
  books: string[];
};
const THEMES: Record<"men" | "women", FloorTheme> = {
  men: {
    wall: "#4a4743",
    slat: "#3a2d24",
    ceiling: "#2e2c2a",
    ceilingGlow: "#4a4642",
    ceilingGlowIntensity: 0.35,
    floorTint: "#7d6a5a",
    floorRoughness: 0.4,
    metal: new THREE.MeshStandardMaterial({
      color: "#1a1a1a",
      metalness: 0.6,
      roughness: 0.4,
    }),
    shelf: "#5b4131",
    chair: "#8a5434",
    chairRoughness: 0.55,
    chairLegs: "#151515",
    table: "#1c1b1a",
    tableBase: "#151515",
    rug: { round: false, color: "#2e2b28" },
    label: "#ece6dc",
    books: ["#1f2a3a", "#5a2330", "#2f4a3a", "#1c1c1c", "#9a7b55", "#6b4f3a", "#3a3f46", "#7a2e2a", "#c9b79a"],
  },
  women: {
    wall: "#f3dfd5",
    slat: "#ebcfc3",
    ceiling: "#f4e6de",
    ceilingGlow: "#efdcd2",
    ceilingGlowIntensity: 0.45,
    floorTint: "#fff3e8",
    floorRoughness: 0.55,
    metal: new THREE.MeshStandardMaterial({
      color: "#c9a46a",
      metalness: 0.85,
      roughness: 0.3,
    }),
    shelf: "#dcc5a6",
    chair: "#edcfc3",
    chairRoughness: 1,
    chairLegs: "#b89a72",
    table: "#e6d8c3",
    tableBase: "#ddcdb6",
    rug: { round: true, color: "#ecd6cb" },
    label: "#7a4c42",
    books: ["#e9cfc4", "#f3ece2", "#c9a29b", "#d8c3d6", "#b9c4b0", "#efe0bf", "#c8d3dc", "#e2b8ad", "#ffffff"],
  },
};
/** Women/girls floors get the soft style; men/boys the dark one; otherwise 1F dark, 2F soft. */
function themeFor(label: string, index: number): FloorTheme {
  if (/wom[ae]n|girl|lad(y|ies)|babae|female|her\b/i.test(label)) return THEMES.women;
  if (/\bm[ae]n\b|boy|lalaki|male|guy|him\b/i.test(label)) return THEMES.men;
  return index % 2 === 0 ? THEMES.men : THEMES.women;
}
const ThemeCtx = createContext<FloorTheme>(THEMES.women);
/** Shared by every light beam / lens glow so the intro can switch them on together. */
const BEAMS = { uPower: { value: 0 } };
const BG_DARK = new THREE.Color("#0f0e0d");
const BG_LIGHT = new THREE.Color("#ebe7e0");

// Shared uniforms: every garment reads the same clock and "wind" (camera movement)
const CLOTH = { uTime: { value: 0 }, uWind: { value: 0 } };
// Canvas-clock time of the first rendered frame; the intro starts there (-1 = not yet)
const INTRO = { start: -1 };
const introTime = (now: number) => (INTRO.start < 0 ? 0 : now - INTRO.start);

// Intro: 0 = dark shop, 1 = all lights on
const IntroCtx = createContext<{
  power: React.RefObject<number>;
  led: THREE.MeshBasicMaterial;
} | null>(null);
const useIntro = () => useContext(IntroCtx)!;
const smooth = (a: number, b: number, t: number) => {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
};

// ------------------------------------------------------------------ root
type SceneProps = {
  floors: ShopFloor[];
  /** shop width in metres (chosen by the hero so the storefront fills the screen) */
  width: number;
  /** text scrolling across the sign above the shop */
  signText: string;
  storeName: string;
  rig: React.RefObject<Rig>;
  active: boolean;
  reducedMotion: boolean;
  onHover: (item: ShopItem | null) => void;
  onSelect: (item: ShopItem, floor: number, rack: RackKind) => void;
  onFloor: (index: number) => void;
  onReady?: () => void;
};

function ShopCanvasInner({
  floors,
  width,
  signText,
  storeName,
  rig,
  active,
  reducedMotion,
  onHover,
  onSelect,
  onFloor,
  onReady,
}: SceneProps) {
  return (
    <Canvas
      dpr={[1, 1.75]}
      frameloop={active ? "always" : "never"}
      camera={{ fov: 42, near: 0.1, far: 90, position: [0, 9, 34] }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
      }}
      onPointerMissed={() => onHover(null)}
    >
      <Shop
        floors={floors}
        width={width}
        signText={signText}
        storeName={storeName}
        rig={rig}
        reducedMotion={reducedMotion}
        onHover={onHover}
        onSelect={onSelect}
        onFloor={onFloor}
      />
      <CameraRig rig={rig} reducedMotion={reducedMotion} onReady={onReady} />
      <Environment resolution={64} frames={1}>
        <Lightformer form="rect" intensity={2} position={[0, 5, 4]} scale={[12, 2, 1]} />
        <Lightformer form="rect" intensity={1} position={[-6, 2, 2]} rotation-y={Math.PI / 2} scale={[6, 2, 1]} />
        <Lightformer form="rect" intensity={1} position={[6, 2, 2]} rotation-y={-Math.PI / 2} scale={[6, 2, 1]} />
      </Environment>
    </Canvas>
  );
}

export const ShopCanvas = memo(ShopCanvasInner);

// ---------------------------------------------------------------- camera
function CameraRig({
  rig,
  reducedMotion,
  onReady,
}: {
  rig: React.RefObject<Rig>;
  reducedMotion: boolean;
  onReady?: () => void;
}) {
  const look = useRef(new THREE.Vector3(0, 3, -2));
  const orbit = useRef(0);
  const lastRack = useRef<RackKind>("back");
  useEffect(() => {
    INTRO.start = -1; // a fresh canvas replays the intro
  }, []);
  const goal = useRef(new THREE.Vector3());
  const lastX = useRef(0);

  // R3F idiom: mutate the camera from the frame state, never during render
  useFrame((state, dt) => {
    const cam = state.camera as THREE.PerspectiveCamera;
    const r = rig.current;
    if (INTRO.start < 0) {
      // the intro (and the welcome text) starts with the first frame actually on screen
      INTRO.start = state.clock.elapsedTime;
      onReady?.();
    }
    const t = introTime(state.clock.elapsedTime);
    const portrait = state.size.width / state.size.height < 1;
    const fov = r.zoom ? (portrait ? 62 : 48) : portrait ? 50 : 38;
    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov += (fov - cam.fov) * Math.min(1, dt * 3);
      cam.updateProjectionMatrix();
    }

    const intro = !r.skipIntro && !reducedMotion && t < 3.8;
    const k = reducedMotion ? 1 : 1 - Math.exp(-dt * (intro ? 1.15 : 2.6));

    if (r.zoom) {
      const y = r.floor * FLOOR_H;
      const W = r.width;
      if (r.rack !== lastRack.current) {
        lastRack.current = r.rack;
        orbit.current = 0; // start every round-rack visit from the front
      }
      if (r.rack === "left" || r.rack === "right") {
        // turn to face the side wall
        const s = r.rack === "left" ? -1 : 1;
        cam.position.lerp(goal.current.set(s * (W / 2 - (portrait ? 3.1 : 2.7)), y + 1.6, SIDE_Z + 0.2), k);
        look.current.lerp(goal.current.set(s * (W / 2), y + 1.35, SIDE_Z), k);
      } else if (r.rack === "roundL" || r.rack === "roundR") {
        // circle around the round rack (360°), slowly on its own; dragging turns it further
        const rc = roundCenters(W);
        const cx = r.rack === "roundL" ? rc.left : rc.right;
        if (!reducedMotion) orbit.current += dt * 0.32;
        const a = orbit.current + r.orbitDrag;
        const R = portrait ? 2.4 : 2.05;
        cam.position.lerp(goal.current.set(cx + Math.sin(a) * R, y + 1.75, rc.z + Math.cos(a) * R), k);
        look.current.lerp(goal.current.set(cx, y + 1.45, rc.z), k);
      } else {
        // centre wall: stand in the doorway; dragging walks along it
        cam.position.lerp(goal.current.set(r.x, y + 1.65, portrait ? 1.2 : 1.6), k);
        look.current.lerp(goal.current.set(r.x, y + 1.32, BACK_Z - 0.5), k);
      }
    } else {
      // Storefront fills the screen: sign at the top edge, floor at the bottom edge.
      // The hero picks a shop width that matches the screen shape, so the side walls
      // land on the left/right edges too (portrait screens crop the sides instead).
      const vHalf = THREE.MathUtils.degToRad(cam.fov / 2);
      const contentH = storefrontHeight(r.levels) * 0.985; // tiny overscan so no background peeks through
      const front = 0.4; // front faces of the walls / base / roof band
      const dist = front + contentH / 2 / Math.tan(vHalf);
      const cy = storefrontHeight(r.levels) / 2 - BASE_H;
      cam.position.lerp(goal.current.set(0, cy, dist), k);
      look.current.lerp(goal.current.set(0, cy, -2), k);
    }
    cam.lookAt(look.current);

    // clothes sway more while the view is moving
    const speed = Math.abs(cam.position.x - lastX.current) / Math.max(dt, 1e-3);
    lastX.current = cam.position.x;
    const wind = Math.min(1, speed * 0.22);
    CLOTH.uWind.value += (wind - CLOTH.uWind.value) * Math.min(1, dt * (wind > CLOTH.uWind.value ? 6 : 1.2));
    CLOTH.uTime.value = reducedMotion ? 0 : state.clock.elapsedTime;
  });
  return null;
}

// ------------------------------------------------------------------ shop
function Shop({
  floors,
  width,
  signText,
  rig,
  reducedMotion,
  onHover,
  onSelect,
  onFloor,
}: Omit<SceneProps, "active" | "onReady">) {
  const W = width;
  const levels = floors.length;
  const topY = levels * FLOOR_H;
  const power = useRef(reducedMotion ? 1 : 0);
  const led = useMemo(() => new THREE.MeshBasicMaterial({ color: LED.clone(), toneMapped: false }), []);
  const ambient = useRef<THREE.AmbientLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const sun = useRef<THREE.DirectionalLight>(null);
  const fog = useRef<THREE.Fog>(null);
  const bg = useRef<THREE.Color>(null);

  const tile = useMemo(() => {
    const t = makeTileTexture();
    t.repeat.set((W + 40) / 1.2, 20 / 1.2);
    return t;
  }, [W]);

  useEffect(() => () => led.dispose(), [led]);

  useFrame((state) => {
    const t = introTime(state.clock.elapsedTime);
    const p = reducedMotion || rig.current.skipIntro ? 1 : smooth(0.6, 3.0, t);
    power.current = p;
    led.color.copy(LED).multiplyScalar(smooth(0.6, 1.4, t) * 0.4 + p * 0.6);
    BEAMS.uPower.value = p;
    // softer fill light so the spotlights on the clothes clearly stand out
    if (ambient.current) ambient.current.intensity = 0.05 + 0.26 * p;
    if (hemi.current) hemi.current.intensity = 0.05 + 0.34 * p;
    if (sun.current) sun.current.intensity = 0.35 * p;
    if (bg.current) bg.current.lerpColors(BG_DARK, BG_LIGHT, p);
    if (fog.current) fog.current.color.lerpColors(BG_DARK, BG_LIGHT, p);
  });

  return (
    <IntroCtx.Provider value={{ power, led }}>
      <color ref={bg} attach="background" args={[BG_DARK.r, BG_DARK.g, BG_DARK.b]} />
      <fog ref={fog} attach="fog" args={[BG_DARK, 30, 75]} />
      <ambientLight ref={ambient} intensity={0.05} color="#fff6ea" />
      <hemisphereLight ref={hemi} args={["#fffaf2", "#b9ad9c", 0.05]} />
      <directionalLight ref={sun} position={[2, 8, 8]} intensity={0} color="#fff4e2" />

      {/* polished floor in front of the shop */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -BASE_H - 0.001, 9]}>
        <planeGeometry args={[W + 40, 20]} />
        <meshStandardMaterial map={tile} roughness={0.22} metalness={0.05} />
      </mesh>

      {floors.map((floor, i) => (
        <Storey
          key={floor.label + i}
          floor={floor}
          index={i}
          width={W}
          onHover={onHover}
          onSelect={onSelect}
          onFloor={onFloor}
        />
      ))}

      {/* building shell: side walls + slab edges between floors */}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * (W / 2 + 0.23), (topY + ROOF_H - BASE_H) / 2, -DEPTH / 2 + 0.1]}>
          <boxGeometry args={[0.4, topY + ROOF_H + BASE_H, DEPTH + 0.4]} />
          <meshStandardMaterial color={COLORS.frame} roughness={0.5} />
        </mesh>
      ))}
      {Array.from({ length: levels - 1 }).map((_, i) => (
        <mesh key={i} position={[0, (i + 1) * FLOOR_H - 0.15, 0.05]}>
          <boxGeometry args={[W + 0.8, 0.45, 0.35]} />
          <meshStandardMaterial color={COLORS.frame} roughness={0.5} />
        </mesh>
      ))}

      <RoofBand width={W} y={topY} />
      <BaseMarquee text={signText} width={W} />
    </IntroCtx.Provider>
  );
}

/** Slim black band over the top floor, with a warm light strip under it. */
function RoofBand({ width, y }: { width: number; y: number }) {
  const { led } = useIntro();
  return (
    <group position={[0, y + ROOF_H / 2 - 0.05, 0.2]}>
      <mesh>
        <boxGeometry args={[width + 0.86, ROOF_H + 0.1, 0.4]} />
        <meshStandardMaterial color={COLORS.frame} roughness={0.45} />
      </mesh>
      <mesh position={[0, -(ROOF_H + 0.1) / 2 - 0.001, 0.05]} rotation-x={Math.PI / 2} material={led}>
        <planeGeometry args={[width, 0.04]} />
      </mesh>
    </group>
  );
}

/** Black base under the shop front with a small scrolling LED marquee (text set in the admin). */
function BaseMarquee({ text, width }: { text: string; width: number }) {
  const { power } = useIntro();
  const marquee = useMarqueeTexture(text);
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  const textH = 0.2;
  const panelW = width - 0.4;
  const tileW = marquee ? textH * marquee.aspect : 1;

  // scroll through the material (R3F idiom: mutate three objects from the frame loop)
  useFrame((_, dt) => {
    const m = mat.current;
    if (!m?.map) return;
    m.map.repeat.set(panelW / tileW, 1);
    m.map.offset.x += (dt * 0.7) / tileW; // right to left
    m.color.setScalar(0.15 + 0.85 * Math.min(1, power.current * 1.6));
  });

  return (
    <group position={[0, -BASE_H / 2, 0.2]}>
      <mesh>
        <boxGeometry args={[width + 0.86, BASE_H, 0.4]} />
        <meshStandardMaterial color={COLORS.frame} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0, 0.202]}>
        <planeGeometry args={[panelW, 0.3]} />
        <meshBasicMaterial color="#0a0908" />
      </mesh>
      {marquee && (
        <mesh position={[0, 0, 0.205]}>
          <planeGeometry args={[panelW, textH]} />
          <meshBasicMaterial ref={mat} map={marquee.texture} transparent toneMapped={false} />
        </mesh>
      )}
    </group>
  );
}

function useMarqueeTexture(text: string) {
  const [tex, setTex] = useState<ReturnType<typeof makeMarqueeTexture> | null>(null);
  useEffect(() => {
    let cancelled = false;
    let made: ReturnType<typeof makeMarqueeTexture> | null = null;
    document.fonts
      .load('500 96px "Inter Variable"')
      .catch(() => undefined)
      .then(() => {
        if (cancelled) return;
        made = makeMarqueeTexture(text || " ");
        setTex(made);
      });
    return () => {
      cancelled = true;
      made?.texture.dispose();
    };
  }, [text]);
  return tex;
}

// ---------------------------------------------------------------- storey
function Storey({
  floor,
  index,
  width: W,
  onHover,
  onSelect,
  onFloor,
}: {
  floor: ShopFloor;
  index: number;
  width: number;
  onHover: (item: ShopItem | null) => void;
  onSelect: (item: ShopItem, floor: number, rack: RackKind) => void;
  onFloor: (index: number) => void;
}) {
  const { led } = useIntro();
  const y0 = index * FLOOR_H;
  const wood = useMemo(() => {
    const t = makeWoodTexture();
    t.repeat.set(W / 3, DEPTH / 3);
    return t;
  }, [W]);
  const plan = useMemo(() => planFloor(floor.items.length, W), [floor.items.length, W]);
  const theme = themeFor(floor.label, index);
  const label = useFontTexture(`${index + 1}F  ·  ${floor.label}`, {
    size: 110,
    color: theme.label,
  });
  const rc = roundCenters(W);
  const backLen = plan.counts.back * SPACING;
  const sideZ = SIDE_Z;

  return (
    <ThemeCtx.Provider value={theme}>
      <group
        position={[0, y0, 0]}
        onClick={(e) => {
          if (e.delta > 6) return;
          e.stopPropagation();
          onFloor(index);
        }}
      >
        {/* floor, walls, ceiling */}
        <mesh rotation-x={-Math.PI / 2} position={[0, 0.002, -DEPTH / 2]}>
          <planeGeometry args={[W, DEPTH]} />
          <meshStandardMaterial map={wood} color={theme.floorTint} roughness={theme.floorRoughness} />
        </mesh>
        {/* rug under the seating */}
        <mesh rotation-x={-Math.PI / 2} position={[0, 0.006, -3.3]}>
          {theme.rug.round ? <circleGeometry args={[1.45, 48]} /> : <planeGeometry args={[3.2, 2.1]} />}
          <meshStandardMaterial color={theme.rug.color} roughness={1} />
        </mesh>
        <mesh position={[0, CEIL_H / 2, -DEPTH]}>
          <planeGeometry args={[W, CEIL_H]} />
          <meshStandardMaterial color={theme.wall} roughness={0.95} />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh key={side} position={[(side * W) / 2, CEIL_H / 2, -DEPTH / 2]} rotation-y={(-side * Math.PI) / 2}>
            <planeGeometry args={[DEPTH, CEIL_H]} />
            <meshStandardMaterial color={theme.wall} roughness={0.95} />
          </mesh>
        ))}
        {Array.from({ length: Math.floor(W / 0.5) }).map((_, i) => (
          <mesh key={i} position={[-W / 2 + 0.25 + i * 0.5, CEIL_H / 2, -DEPTH + 0.03]}>
            <boxGeometry args={[0.05, CEIL_H, 0.04]} />
            <meshStandardMaterial color={theme.slat} roughness={0.8} />
          </mesh>
        ))}
        <mesh rotation-x={Math.PI / 2} position={[0, CEIL_H, -DEPTH / 2]}>
          <planeGeometry args={[W, DEPTH]} />
          <meshStandardMaterial
            color={theme.ceiling}
            emissive={theme.ceilingGlow}
            emissiveIntensity={theme.ceilingGlowIntensity}
            roughness={0.9}
          />
        </mesh>
        {[-0.25, -DEPTH + 0.3].map((z) => (
          <mesh key={z} position={[0, CEIL_H - 0.02, z]} rotation-x={Math.PI / 2} material={led}>
            <planeGeometry args={[W - 0.4, 0.06]} />
          </mesh>
        ))}
        {label && (
          <mesh position={[0, CEIL_H - 0.55, -DEPTH + 0.06]}>
            <planeGeometry args={[0.5 * label.aspect, 0.5]} />
            <meshBasicMaterial map={label.texture} transparent />
          </mesh>
        )}

        {/* racks: back wall, both side walls, two round racks */}
        {plan.counts.back > 0 && <WallRail axis="x" length={backLen + 0.5} position={[0, RAIL_Y, BACK_Z]} />}
        {plan.counts.left > 0 && <WallRail axis="z" length={3.3} position={[-W / 2 + 0.3, RAIL_Y, sideZ]} />}
        {plan.counts.right > 0 && <WallRail axis="z" length={3.3} position={[W / 2 - 0.3, RAIL_Y, sideZ]} />}
        {plan.counts.roundL > 0 && <RoundRack position={[rc.left, 0, rc.z]} />}
        {plan.counts.roundR > 0 && <RoundRack position={[rc.right, 0, rc.z]} />}

        {floor.items.map((item, i) => {
          const p = plan.placements[i];
          if (!p) return null;
          return (
            <Garment
              key={item.id}
              item={item}
              placement={p}
              phase={i * 1.37 + index * 0.6}
              onHover={onHover}
              onSelect={(it) => onSelect(it, index, p.rack)}
            />
          );
        })}

        <WallShelves width={W} backLength={backLen} seed={index} />
        <LoungeSet position={[0, 0, -3.3]} seed={index} />
        <TrackLights
          width={W}
          floorIndex={index}
          sideZ={sideZ}
          backLength={plan.counts.back > 0 ? backLen : 0}
          rounds={[plan.counts.roundL > 0 ? rc.left : null, plan.counts.roundR > 0 ? rc.right : null]}
          roundZ={rc.z}
          hasSides={[plan.counts.left > 0, plan.counts.right > 0]}
        />
        <Plant position={[-W / 2 + 0.6, 0, -0.7]} seed={index * 2 + 1} />
        <Plant position={[W / 2 - 0.6, 0, -0.7]} seed={index * 2 + 2} />
      </group>
    </ThemeCtx.Provider>
  );
}

function TrackLights({
  width,
  floorIndex,
  sideZ,
  backLength,
  rounds,
  roundZ,
  hasSides,
}: {
  width: number;
  floorIndex: number;
  sideZ: number;
  backLength: number;
  rounds: [number | null, number | null];
  roundZ: number;
  hasSides: [boolean, boolean];
}) {
  // back wall: one spot about every 1.6 m of rail (at least 3), aimed at the hanging clothes
  const backCount = backLength > 0 ? Math.max(3, Math.min(6, Math.round(backLength / 1.6))) : 3;
  const span = backLength > 0 ? backLength : width / 2;
  const back = Array.from({ length: backCount }, (_, i) => -span / 2 + (span * (i + 0.5)) / backCount);
  const trackZ = BACK_Z + 1.7;
  const roundTrackZ = roundZ + 1.1;
  let order = floorIndex * 12;
  return (
    <group>
      {/* ceiling tracks */}
      <mesh position={[0, CEIL_H - 0.04, trackZ]}>
        <boxGeometry args={[width - 0.8, 0.04, 0.05]} />
        <meshStandardMaterial color="#111" roughness={0.4} metalness={0.6} />
      </mesh>
      <mesh position={[0, CEIL_H - 0.04, roundTrackZ]}>
        <boxGeometry args={[width - 0.8, 0.04, 0.05]} />
        <meshStandardMaterial color="#111" roughness={0.4} metalness={0.6} />
      </mesh>
      {back.map((x) => (
        <TrackSpot key={`b${x}`} from={[x, CEIL_H - 0.22, trackZ]} to={[x, 1.55, BACK_Z]} order={order++} />
      ))}
      {[-1, 1].map((s, i) =>
        hasSides[i] ? (
          <TrackSpot
            key={`s${s}`}
            from={[s * (width / 2 - 1.6), CEIL_H - 0.22, sideZ]}
            to={[s * (width / 2 - 0.3), 1.55, sideZ]}
            order={order++}
          />
        ) : null,
      )}
      {rounds.map((x, i) =>
        x === null ? null : (
          <TrackSpot key={`r${i}`} from={[x, CEIL_H - 0.22, roundTrackZ]} to={[x, 1.45, roundZ]} order={order++} wide />
        ),
      )}
    </group>
  );
}

const lensMaterial = new THREE.MeshBasicMaterial({
  color: "#fff6e4",
  toneMapped: false,
});

/** Soft additive cone so the light beam itself is visible in the air. */
const beamMaterial = new THREE.ShaderMaterial({
  uniforms: {
    uPower: BEAMS.uPower,
    uColor: { value: new THREE.Color("#ffe2b0") },
  },
  vertexShader: /* glsl */ `
    varying float vAlong;
    varying vec3 vN;
    varying vec3 vView;
    void main() {
      vAlong = uv.y; // 1 at the lamp, 0 where it lands
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vView = -mv.xyz;
      vN = normalize(normalMatrix * normal);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uPower;
    uniform vec3 uColor;
    varying float vAlong;
    varying vec3 vN;
    varying vec3 vView;
    void main() {
      float facing = abs(dot(normalize(vN), normalize(vView)));
      float core = pow(facing, 2.2);              // brighter through the middle, soft edges
      float along = pow(vAlong, 1.6) * 0.85 + 0.15; // strongest near the lamp
      float a = core * along * 0.3 * uPower;
      gl_FragColor = vec4(uColor * a, 1.0);
    }
  `,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
  fog: false,
  toneMapped: false,
});

let glowTexture: THREE.CanvasTexture | null = null;
function getGlowTexture() {
  if (glowTexture) return glowTexture;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(255,246,228,1)");
  r.addColorStop(0.18, "rgba(255,226,170,0.55)");
  r.addColorStop(0.5, "rgba(255,210,150,0.12)");
  r.addColorStop(1, "rgba(255,210,150,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  glowTexture = new THREE.CanvasTexture(c);
  glowTexture.colorSpace = THREE.SRGBColorSpace;
  return glowTexture;
}

const UP = new THREE.Vector3(0, 1, 0);

function TrackSpot({
  from,
  to,
  order,
  wide,
}: {
  from: [number, number, number];
  to: [number, number, number];
  order: number;
  wide?: boolean;
}) {
  const { power } = useIntro();
  const light = useRef<THREE.SpotLight>(null);
  const glow = useRef<THREE.SpriteMaterial>(null);
  const target = useMemo(() => new THREE.Object3D(), []);
  const [fx, fy, fz] = from;
  const [tx, ty, tz] = to;
  const angle = wide ? 0.55 : 0.42;

  const beam = useMemo(() => {
    const a = new THREE.Vector3(fx, fy, fz);
    const b = new THREE.Vector3(tx, ty, tz);
    const dir = a.clone().sub(b);
    const total = dir.length();
    const len = total * 0.92; // starts at the lamp, stops just short of the clothes/wall
    dir.normalize();
    const mid = a.clone().addScaledVector(dir, -len / 2);
    const q = new THREE.Quaternion().setFromUnitVectors(UP, dir);
    const bottom = Math.tan(angle * 0.75) * len;
    return { len, mid: mid.toArray() as [number, number, number], q, bottom };
  }, [fx, fy, fz, tx, ty, tz, angle]);

  useEffect(() => {
    target.position.set(tx, ty, tz);
    if (light.current) light.current.target = target;
  }, [tx, ty, tz, target]);

  useFrame(() => {
    // lamps switch on one after another during the intro
    const p = smooth(order * 0.035, order * 0.035 + 0.3, power.current);
    if (light.current) light.current.intensity = 21 * p;
    if (glow.current) glow.current.opacity = p;
  });

  // point the fixture at its target
  const dx = tx - fx;
  const dy = ty - fy;
  const dz = tz - fz;
  const tilt = Math.atan2(dz, -dy);
  const roll = -Math.atan2(dx, -dy);
  return (
    <group>
      <primitive object={target} />
      <group position={from} rotation={[tilt, 0, roll]}>
        {/* stem + can */}
        <mesh position={[0, 0.17, 0]}>
          <cylinderGeometry args={[0.012, 0.012, 0.1, 8]} />
          <meshStandardMaterial color="#141414" metalness={0.7} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.04, 0]}>
          <cylinderGeometry args={[0.065, 0.075, 0.2, 20]} />
          <meshStandardMaterial color="#141414" metalness={0.7} roughness={0.35} />
        </mesh>
        <mesh position={[0, -0.061, 0]} rotation-x={Math.PI / 2} material={lensMaterial}>
          <circleGeometry args={[0.058, 20]} />
        </mesh>
        <sprite position={[0, -0.09, 0]} scale={[0.5, 0.5, 0.5]}>
          <spriteMaterial
            ref={glow}
            map={getGlowTexture()}
            transparent
            opacity={0}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            toneMapped={false}
          />
        </sprite>
      </group>
      {/* visible beam */}
      <mesh position={beam.mid} quaternion={beam.q} material={beamMaterial} renderOrder={2}>
        <cylinderGeometry args={[0.055, beam.bottom, beam.len, 28, 1, true]} />
      </mesh>
      <spotLight
        ref={light}
        position={from}
        angle={angle}
        penumbra={0.5}
        intensity={0}
        distance={8}
        decay={1.5}
        color="#ffedd2"
      />
    </group>
  );
}

/** Wall-mounted rail with brackets (back wall: along x, side walls: along z). */
function WallRail({ axis, length, position }: { axis: "x" | "z"; length: number; position: [number, number, number] }) {
  const { metal } = useContext(ThemeCtx);
  const brackets = Math.max(2, Math.ceil(length / 1.6) + 1);
  const toWall = axis === "x" ? -1 : Math.sign(position[0]);
  return (
    <group position={position}>
      <mesh rotation={axis === "x" ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0]} material={metal}>
        <cylinderGeometry args={[0.016, 0.016, length, 12]} />
      </mesh>
      {Array.from({ length: brackets }).map((_, i) => {
        const along = -length / 2 + (i * length) / (brackets - 1);
        const pos: [number, number, number] = axis === "x" ? [along, 0, toWall * 0.21] : [toWall * 0.15, 0, along];
        return (
          <mesh key={i} position={pos} material={metal}>
            <boxGeometry args={axis === "x" ? [0.02, 0.02, 0.42] : [0.3, 0.02, 0.02]} />
          </mesh>
        );
      })}
    </group>
  );
}

function RoundRack({ position }: { position: [number, number, number] }) {
  const { metal } = useContext(ThemeCtx);
  return (
    <group position={position}>
      <mesh position={[0, RAIL_Y, 0]} rotation-x={Math.PI / 2} material={metal}>
        <torusGeometry args={[ROUND_R, 0.014, 8, 48]} />
      </mesh>
      {[0, Math.PI / 2].map((r) => (
        <mesh key={r} position={[0, RAIL_Y, 0]} rotation={[0, r, Math.PI / 2]} material={metal}>
          <cylinderGeometry args={[0.01, 0.01, ROUND_R * 2, 8]} />
        </mesh>
      ))}
      <mesh position={[0, RAIL_Y / 2, 0]} material={metal}>
        <cylinderGeometry args={[0.022, 0.022, RAIL_Y, 12]} />
      </mesh>
      <mesh position={[0, 0.015, 0]} material={metal}>
        <cylinderGeometry args={[0.3, 0.32, 0.03, 32]} />
      </mesh>
    </group>
  );
}

// --------------------------------------------------------------- garment
const FABRICS = [
  "#d8cfc0",
  "#2d2d2d",
  "#8a7f6e",
  "#c9b8a3",
  "#55606b",
  "#ebe6dc",
  "#6f5a48",
  "#9aa39a",
  "#3f4a3c",
  "#a3473a",
];

type PhotoTex = { tex: THREE.Texture; aspect: number; cutout: boolean };

/**
 * Loads a product photo. If it has a transparent background, the empty rows above and
 * below the garment are cropped away (UV repeat/offset) so the collar sits on the hanger.
 */
function useProductTexture(url: string | null) {
  const [photo, setPhoto] = useState<PhotoTex | null>(null);
  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    let loaded: THREE.Texture | null = null;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin("anonymous");
    loader.load(
      url,
      (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 4;
        loaded = t;
        if (cancelled) {
          t.dispose();
          return;
        }
        const img = t.image as HTMLImageElement;
        let aspect = img.height / img.width;
        let cutout = false;
        try {
          // read alpha on a small copy to find the garment's top and bottom
          const sw = 64;
          const shh = Math.max(1, Math.round((sw * img.height) / img.width));
          const c = document.createElement("canvas");
          c.width = sw;
          c.height = shh;
          const g = c.getContext("2d", { willReadFrequently: true })!;
          g.drawImage(img, 0, 0, sw, shh);
          const a = g.getImageData(0, 0, sw, shh).data;
          let top = -1;
          let bottom = -1;
          let transparent = false;
          for (let y = 0; y < shh; y++) {
            let row = false;
            for (let x = 0; x < sw; x++) {
              const v = a[(y * sw + x) * 4 + 3];
              if (v < 250) transparent = true;
              if (v > 24) row = true;
            }
            if (row) {
              if (top < 0) top = y;
              bottom = y;
            }
          }
          if (transparent && top >= 0) {
            cutout = true;
            const t0 = Math.max(0, top - 1) / shh;
            const b0 = Math.min(shh, bottom + 2) / shh;
            t.repeat.set(1, b0 - t0);
            t.offset.set(0, 1 - b0);
            aspect = ((b0 - t0) * img.height) / img.width;
          }
        } catch {
          /* cross-origin image without CORS: show it uncropped */
        }
        setPhoto({ tex: t, aspect, cutout });
      },
      undefined,
      () => {
        /* keep the painted garment */
      },
    );
    return () => {
      cancelled = true;
      loaded?.dispose();
    };
  }, [url]);
  return url ? photo : null;
}

/** Cloth material: bends around the body and sways from the hanger (vertex shader). */
function useClothMaterial(
  map: THREE.Texture,
  w: number,
  h: number,
  phase: number,
  hover: React.RefObject<{ value: number }>,
) {
  const material = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      map,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.9,
    });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = CLOTH.uTime;
      shader.uniforms.uWind = CLOTH.uWind;
      shader.uniforms.uHover = hover.current;
      shader.uniforms.uPhase = { value: phase };
      shader.uniforms.uHalfW = { value: w / 2 };
      shader.uniforms.uH = { value: h };
      shader.vertexShader =
        "uniform float uTime; uniform float uWind; uniform float uHover; uniform float uPhase; uniform float uHalfW; uniform float uH;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          float hang = clamp(-position.y / uH, 0.0, 1.0);
          float h2 = hang * hang;
          float edge = position.x / uHalfW;
          // body volume: the sides wrap backwards like fabric over a torso
          transformed.z -= edge * edge * 0.06 * (0.3 + 0.7 * hang);
          // pendulum swing from the hanger, stronger with wind / hover
          float amp = 0.035 + uWind * 0.18 + uHover * 0.06;
          transformed.z += sin(uTime * 1.15 + uPhase) * amp * h2;
          transformed.x += sin(uTime * 0.83 + uPhase * 1.7) * (0.012 + uWind * 0.05) * h2;
          // soft ripples travelling through the cloth
          transformed.z += sin(position.y * 9.0 + uTime * 2.3 + uPhase) * 0.008 * hang;
          transformed.z += sin(position.x * 13.0 - uTime * 1.7 + uPhase) * 0.005 * hang;`,
        );
    };
    m.customProgramCacheKey = () => "cloth-v1";
    return m;
  }, [map, w, h, phase, hover]);
  useEffect(() => () => material.dispose(), [material]);
  return material;
}

function Garment({
  item,
  placement,
  phase,
  onHover,
  onSelect,
}: {
  item: ShopItem;
  placement: Placement;
  phase: number;
  onHover: (item: ShopItem | null) => void;
  onSelect: (item: ShopItem) => void;
}) {
  const group = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);
  const photo = useProductTexture(item.image);
  const fabric = FABRICS[Math.abs(hash(item.id)) % FABRICS.length];
  const painted = useMemo(() => makeGarmentTexture(item.kind ?? "tee", fabric), [item.kind, fabric]);
  const map = photo?.tex ?? painted;

  // cut-out photos keep their own margins left/right (so a baby tee looks smaller than an oversized one)
  const w = photo ? (photo.cutout ? 0.82 : 0.7) : 0.7;
  const h = photo ? Math.min(1.3, Math.max(0.35, w * photo.aspect)) : (w * 400) / 300;
  const top = photo ? (photo.cutout ? -0.035 : -0.06) : 0;
  const geometry = useMemo(() => new THREE.PlaneGeometry(w, h, 12, 18).translate(0, -h / 2, 0), [w, h]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const hover = useRef({ value: 0 });
  const material = useClothMaterial(map, w, h, phase, hover);

  useFrame((_, dt) => {
    const hv = hover.current;
    hv.value += ((hovered ? 1 : 0) - hv.value) * Math.min(1, dt * 6);
    const g = group.current;
    if (!g) return;
    g.scale.setScalar(1 + hv.value * 0.05);
    g.position.y = hv.value * 0.03;
  });

  return (
    <group position={[placement.x, RAIL_Y, placement.z]} rotation-y={placement.rotY}>
      <group
        ref={group}
        onPointerOver={(e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          setHovered(true);
          onHover(item);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = "";
        }}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          if (e.delta > 6) return; // a drag, not a tap
          onSelect(item);
        }}
      >
        {/* hanger: hook + two wooden arms following the shoulders */}
        <mesh position={[0, 0.05, 0]}>
          <torusGeometry args={[0.03, 0.005, 6, 16, Math.PI * 1.4]} />
          <meshStandardMaterial color="#b9b9b9" metalness={0.9} roughness={0.3} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.1, -0.035, 0.004]} rotation-z={s * -0.42}>
            <boxGeometry args={[0.24, 0.022, 0.024]} />
            <meshStandardMaterial color={COLORS.wood} roughness={0.6} />
          </mesh>
        ))}
        <mesh geometry={geometry} material={material} position={[0, top, 0.016]} />
        {/* generous invisible hit area so it's easy to tap on phones */}
        <mesh position={[0, top - h / 2, 0.03]} visible={false}>
          <planeGeometry args={[w + 0.05, h + 0.2]} />
          <meshBasicMaterial />
        </mesh>
      </group>
    </group>
  );
}

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}

// ----------------------------------------------------------------- decor
function WallShelves({ width, backLength, seed }: { width: number; backLength: number; seed: number }) {
  const { shelf } = useContext(ThemeCtx);
  // wooden wall shelves with books and a few objects, beside the hanging rail
  const x = Math.min(width / 2 - 1.3, backLength / 2 + 1.1);
  if (x < backLength / 2 + 0.75) return null;
  const shelves = [-1, 1].flatMap((side) => [0, 1, 2].map((row) => ({ x: side * x, y: 0.85 + row * 0.55, row, side })));
  return (
    <group position={[0, 0, -DEPTH + 0.22]}>
      {shelves.map(({ x: sx, y, row, side }) => (
        <group key={`${side}${row}`} position={[sx, y, 0]}>
          <mesh>
            <boxGeometry args={[1.3, 0.035, 0.34]} />
            <meshStandardMaterial color={shelf} roughness={0.55} />
          </mesh>
          <ShelfBooks seed={seed * 11 + row * 3 + (side > 0 ? 7 : 0)} />
        </group>
      ))}
    </group>
  );
}

const pageMaterial = new THREE.MeshStandardMaterial({
  color: "#efe6d2",
  roughness: 0.9,
});

function rand(seed: number) {
  let s = seed * 9301 + 49297;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

/** A row of upright books, a small lying stack and sometimes a vase — like a real styled shelf. */
function ShelfBooks({ seed }: { seed: number }) {
  const { books } = useContext(ThemeCtx);
  const items = useMemo(() => {
    const r = rand(seed);
    const out: {
      kind: "up" | "flat" | "vase";
      x: number;
      w: number;
      h: number;
      d: number;
      color: string;
      v: number;
      lean: number;
    }[] = [];
    let x = -0.6;
    const stackAt = r() > 0.5 ? "start" : "end";
    if (stackAt === "start") {
      for (let i = 0; i < 2 + Math.floor(r() * 2); i++) {
        out.push({
          kind: "flat",
          x: -0.46,
          w: 0.24 - i * 0.02,
          h: 0.035 + r() * 0.015,
          d: 0.18,
          color: books[Math.floor(r() * books.length)],
          v: i,
          lean: 0,
        });
      }
      x = -0.3;
    }
    const end = stackAt === "end" ? 0.25 : 0.6;
    while (x < end) {
      const w = 0.032 + r() * 0.03;
      out.push({
        kind: "up",
        x: x + w / 2,
        w,
        h: 0.2 + r() * 0.1,
        d: 0.16 + r() * 0.06,
        color: books[Math.floor(r() * books.length)],
        v: Math.floor(r() * 8),
        lean: 0,
      });
      x += w + 0.004;
    }
    if (out.length && r() > 0.4) out[out.length - 1].lean = -0.18; // last book leaning
    if (stackAt === "end") {
      for (let i = 0; i < 2 + Math.floor(r() * 2); i++) {
        out.push({
          kind: "flat",
          x: 0.45,
          w: 0.24 - i * 0.02,
          h: 0.035 + r() * 0.015,
          d: 0.18,
          color: books[Math.floor(r() * books.length)],
          v: i + 3,
          lean: 0,
        });
      }
    } else if (r() > 0.3) {
      out.push({
        kind: "vase",
        x: 0.47,
        w: 0.07,
        h: 0.18,
        d: 0,
        color: r() > 0.5 ? "#e8e2d8" : "#2b2926",
        v: 0,
        lean: 0,
      });
    }
    return out;
  }, [seed, books]);

  let stackY = 0.0175;
  return (
    <group>
      {items.map((b, i) => {
        if (b.kind === "vase") {
          return (
            <mesh key={i} position={[b.x, 0.0175 + b.h / 2, 0]}>
              <cylinderGeometry args={[b.w * 0.6, b.w, b.h, 24]} />
              <meshStandardMaterial color={b.color} roughness={0.6} />
            </mesh>
          );
        }
        if (b.kind === "flat") {
          const y = stackY + b.h / 2;
          stackY += b.h;
          return <Book key={i} position={[b.x, y, 0.02]} size={[b.w, b.h, b.d]} color={b.color} variant={b.v} flat />;
        }
        return (
          <group key={i} position={[b.x, 0.0175, 0.02]} rotation-z={b.lean}>
            <Book position={[0, b.h / 2, 0]} size={[b.w, b.h, b.d]} color={b.color} variant={b.v} />
          </group>
        );
      })}
    </group>
  );
}

function Book({
  position,
  size,
  color,
  variant,
  flat,
}: {
  position: [number, number, number];
  size: [number, number, number];
  color: string;
  variant: number;
  flat?: boolean;
}) {
  const materials = useMemo(() => {
    const cover = new THREE.MeshStandardMaterial({ color, roughness: 0.75 });
    const spine = new THREE.MeshStandardMaterial({
      map: makeSpineTexture(color, variant),
      roughness: 0.7,
    });
    // box faces: +x, -x, +y, -y, +z (front = spine), -z
    return flat
      ? [pageMaterial, pageMaterial, cover, cover, spine, pageMaterial]
      : [cover, cover, pageMaterial, pageMaterial, spine, cover];
  }, [color, variant, flat]);
  useEffect(() => () => materials.forEach((m) => m !== pageMaterial && m.dispose()), [materials]);
  return (
    <mesh position={position} material={materials}>
      <boxGeometry args={size} />
    </mesh>
  );
}

/** Two boucle lounge chairs facing each other around a small round table. */
function LoungeSet({ position, seed }: { position: [number, number, number]; seed: number }) {
  const theme = useContext(ThemeCtx);
  void seed;
  return (
    <group position={position}>
      <LoungeChair position={[-0.95, 0, 0]} rotationY={Math.PI / 2 - 0.25} fabric={theme.chair} />
      <LoungeChair position={[0.95, 0, 0]} rotationY={-Math.PI / 2 + 0.25} fabric={theme.chair} />
      {/* round side table */}
      <mesh position={[0, 0.46, 0]}>
        <cylinderGeometry args={[0.32, 0.32, 0.04, 40]} />
        <meshStandardMaterial color={theme.table} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.22, 0]}>
        <cylinderGeometry args={[0.07, 0.14, 0.44, 24]} />
        <meshStandardMaterial color={theme.tableBase} roughness={0.4} />
      </mesh>
      <Book position={[0.04, 0.5, 0.02]} size={[0.22, 0.03, 0.16]} color="#1c1c1c" variant={2} flat />
      <Book position={[0.06, 0.53, 0.0]} size={[0.2, 0.025, 0.15]} color="#e6dcc6" variant={1} flat />
      <mesh position={[-0.14, 0.56, -0.04]}>
        <cylinderGeometry args={[0.035, 0.045, 0.16, 20]} />
        <meshStandardMaterial color="#2b2926" roughness={0.5} />
      </mesh>
    </group>
  );
}

function LoungeChair({
  position,
  rotationY,
  fabric,
}: {
  position: [number, number, number];
  rotationY: number;
  fabric: string;
}) {
  const { chairLegs: wood, chairRoughness } = useContext(ThemeCtx);
  return (
    <group position={position} rotation-y={rotationY}>
      {/* legs */}
      {[
        [-0.3, -0.26],
        [0.3, -0.26],
        [-0.3, 0.26],
        [0.3, 0.26],
      ].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.11, z]}>
          <cylinderGeometry args={[0.018, 0.012, 0.22, 10]} />
          <meshStandardMaterial color={wood} roughness={0.5} />
        </mesh>
      ))}
      {/* seat */}
      <RoundedBox args={[0.74, 0.18, 0.7]} radius={0.07} smoothness={4} position={[0, 0.3, 0.02]}>
        <meshStandardMaterial color={fabric} roughness={chairRoughness} />
      </RoundedBox>
      {/* back (z- is the back of the chair) */}
      <RoundedBox args={[0.74, 0.5, 0.16]} radius={0.07} smoothness={4} position={[0, 0.58, -0.28]} rotation-x={-0.18}>
        <meshStandardMaterial color={fabric} roughness={chairRoughness} />
      </RoundedBox>
      {/* arms */}
      {[-1, 1].map((s) => (
        <RoundedBox key={s} args={[0.13, 0.24, 0.66]} radius={0.05} smoothness={3} position={[s * 0.36, 0.45, 0]}>
          <meshStandardMaterial color={fabric} roughness={chairRoughness} />
        </RoundedBox>
      ))}
      {/* cushion */}
      <RoundedBox args={[0.56, 0.08, 0.56]} radius={0.04} smoothness={3} position={[0, 0.42, 0.04]}>
        <meshStandardMaterial color={fabric} roughness={chairRoughness} />
      </RoundedBox>
    </group>
  );
}

// ---- potted fiddle-leaf fig ----
const potMaterial = new THREE.MeshStandardMaterial({
  color: "#ece6dc",
  roughness: 0.55,
});
const soilMaterial = new THREE.MeshStandardMaterial({
  color: "#3b2d22",
  roughness: 1,
});
const barkMaterial = new THREE.MeshStandardMaterial({
  color: "#6e5a46",
  roughness: 0.9,
});
let leafMaterial: THREE.MeshStandardMaterial | null = null;
function getLeafMaterial() {
  leafMaterial ??= new THREE.MeshStandardMaterial({
    map: makeLeafTexture(),
    alphaTest: 0.5,
    side: THREE.DoubleSide,
    roughness: 0.45,
    metalness: 0,
  });
  return leafMaterial;
}

/** Leaf card with its base at the origin, pointing +y, gently cupped and bent. */
const leafGeometry = (() => {
  const geo = new THREE.PlaneGeometry(0.62, 1, 4, 6);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i) + 0.5; // 0 at the base, 1 at the tip
    pos.setY(i, y);
    pos.setZ(i, x * x * 0.55 - y * y * 0.18); // cup across, droop toward the tip
  }
  geo.computeVertexNormals();
  return geo;
})();

const potGeometry = new THREE.LatheGeometry(
  [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.15, 0),
    new THREE.Vector2(0.17, 0.02),
    new THREE.Vector2(0.2, 0.2),
    new THREE.Vector2(0.215, 0.4),
    new THREE.Vector2(0.225, 0.47),
    new THREE.Vector2(0.21, 0.48),
    new THREE.Vector2(0.195, 0.44),
  ],
  40,
);

function Plant({ position, seed = 1 }: { position: [number, number, number]; seed?: number }) {
  const leaves = useRef<THREE.InstancedMesh>(null);

  const { trunk, branches, leafMatrices, leafColors } = useMemo(() => {
    const r = rand(seed * 17 + 3);
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.42, 0),
      new THREE.Vector3(0.03, 0.8, 0.01),
      new THREE.Vector3(-0.02, 1.15, 0),
      new THREE.Vector3(0.01, 1.55, 0.02),
    ]);
    const branchCurves: THREE.CatmullRomCurve3[] = [trunkCurve];
    const nb = 6;
    for (let i = 0; i < nb; i++) {
      const a = (i / nb) * Math.PI * 2 + r() * 0.8;
      const startT = 0.35 + r() * 0.5;
      const start = trunkCurve.getPoint(startT);
      const len = 0.3 + r() * 0.3;
      branchCurves.push(
        new THREE.CatmullRomCurve3([
          start,
          start.clone().add(new THREE.Vector3(Math.cos(a) * len * 0.45, len * 0.45, Math.sin(a) * len * 0.45)),
          start.clone().add(new THREE.Vector3(Math.cos(a) * len, len * 0.85, Math.sin(a) * len)),
        ]),
      );
    }

    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const col = new THREE.Color();
    const mats: THREE.Matrix4[] = [];
    const cols: THREE.Color[] = [];
    branchCurves.forEach((curve, bi) => {
      const count = bi === 0 ? 20 : 13;
      for (let k = 0; k < count; k++) {
        const t = bi === 0 ? 0.35 + (k / count) * 0.65 : 0.25 + (k / count) * 0.75;
        const p = curve.getPoint(t);
        const tangent = curve.getTangent(t);
        const yaw = Math.atan2(tangent.x, tangent.z) + (k * 2.4 + r() * 0.9); // spiral around the stem
        const pitch = 0.35 + r() * 0.75 - (t > 0.9 ? 0.25 : 0); // tips point more upward
        e.set(pitch, yaw, (r() - 0.5) * 0.6, "YXZ");
        q.setFromEuler(e);
        const size = 0.18 + r() * 0.12 + (t > 0.85 ? -0.04 : 0);
        m.compose(p, q, new THREE.Vector3(size, size, size));
        mats.push(m.clone());
        col.setHSL(0.27 + r() * 0.04, 0.35 + r() * 0.15, 0.62 + r() * 0.35);
        cols.push(col.clone());
      }
    });
    return {
      trunk: trunkCurve,
      branches: branchCurves.slice(1),
      leafMatrices: mats,
      leafColors: cols,
    };
  }, [seed]);

  const trunkGeo = useMemo(() => new THREE.TubeGeometry(trunk, 24, 0.022, 8, false), [trunk]);
  const branchGeos = useMemo(() => branches.map((b) => new THREE.TubeGeometry(b, 12, 0.011, 6, false)), [branches]);
  useEffect(
    () => () => {
      trunkGeo.dispose();
      branchGeos.forEach((g) => g.dispose());
    },
    [trunkGeo, branchGeos],
  );

  useLayoutEffect(() => {
    const mesh = leaves.current;
    if (!mesh) return;
    leafMatrices.forEach((mat, i) => {
      mesh.setMatrixAt(i, mat);
      mesh.setColorAt(i, leafColors[i]);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [leafMatrices, leafColors]);

  return (
    <group position={position} scale={1.08}>
      <mesh geometry={potGeometry} material={potMaterial} />
      <mesh position={[0, 0.43, 0]} rotation-x={-Math.PI / 2} material={soilMaterial}>
        <circleGeometry args={[0.2, 32]} />
      </mesh>
      <mesh geometry={trunkGeo} material={barkMaterial} />
      {branchGeos.map((g, i) => (
        <mesh key={i} geometry={g} material={barkMaterial} />
      ))}
      <instancedMesh ref={leaves} args={[leafGeometry, getLeafMaterial(), leafMatrices.length]} />
    </group>
  );
}

// --------------------------------------------------------------- helpers
function useFontTexture(text: string, opts: Parameters<typeof makeTextTexture>[1]) {
  const [tex, setTex] = useState<ReturnType<typeof makeTextTexture> | null>(null);
  const key = JSON.stringify([text, opts]);
  useEffect(() => {
    let cancelled = false;
    let made: ReturnType<typeof makeTextTexture> | null = null;
    const size = opts?.size ?? 140;
    document.fonts
      .load(`${size}px "Instrument Serif"`)
      .catch(() => undefined)
      .then(() => {
        if (cancelled) return;
        made = makeTextTexture(text, opts);
        setTex(made);
      });
    return () => {
      cancelled = true;
      made?.texture.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- key covers text + opts
  }, [key]);
  return tex;
}
