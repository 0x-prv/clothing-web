"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import type { ShopFloor, ShopItem } from "@/lib/data";
import { makeShirtShape, makeTextTexture, makeTileTexture, makeWoodTexture } from "./textures";

// ---------------------------------------------------------------- layout
export const FLOOR_H = 3.6; // floor-to-floor height
const CEIL_H = 3.15; // inside ceiling height
const DEPTH = 6.4; // shop depth (front is open at z = 0)
const RAIL_Z = -2.7;
const RAIL_Y = 2.05;
const SPACING = 0.85;

/** Camera target, mutated by the hero UI. zoom=false → whole storefront, true → close-up of one floor. */
export type Rig = { x: number; floor: number; minX: number; maxX: number; zoom: boolean; width: number; levels: number };

export function shopWidth(floors: ShopFloor[]) {
  const most = Math.max(1, ...floors.map((f) => f.items.length));
  return Math.max(12, most * SPACING + 6);
}

const COLORS = {
  wall: "#efe9df",
  ceiling: "#d6cfc4",
  frame: "#1f1e1c",
  chrome: "#c9c9c9",
  led: "#fff1d6",
};

// ------------------------------------------------------------------ root
type SceneProps = {
  floors: ShopFloor[];
  storeName: string;
  rig: React.RefObject<Rig>;
  active: boolean;
  reducedMotion: boolean;
  onHover: (item: ShopItem | null) => void;
  onSelect: (item: ShopItem, floor: number, index: number) => void;
  onFloor: (index: number) => void;
};

function ShopCanvasInner({ floors, storeName, rig, active, reducedMotion, onHover, onSelect, onFloor }: SceneProps) {
  return (
    <Canvas
      dpr={[1, 1.75]}
      frameloop={active ? "always" : "never"}
      camera={{ fov: 42, near: 0.1, far: 80, position: [0, 1.7, 6] }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
      }}
      onPointerMissed={() => onHover(null)}
    >
      <color attach="background" args={["#d9d3c9"]} />
      <fog attach="fog" args={["#d9d3c9", 26, 60]} />
      <Mall floors={floors} storeName={storeName} reducedMotion={reducedMotion} onHover={onHover} onSelect={onSelect} onFloor={onFloor} />
      <CameraRig rig={rig} />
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
function CameraRig({ rig }: { rig: React.RefObject<Rig> }) {
  const look = useRef(new THREE.Vector3());
  const goal = useRef(new THREE.Vector3());

  // R3F idiom: mutate the camera from the frame state, never during render
  useFrame((state, dt) => {
    const cam = state.camera as THREE.PerspectiveCamera;
    const portrait = state.size.width / state.size.height < 1;
    const fov = portrait ? 56 : 40;
    if (cam.fov !== fov) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    const r = rig.current;
    const k = 1 - Math.exp(-dt * 2.6); // smooth, frame-rate independent
    if (r.zoom) {
      const y = r.floor * FLOOR_H;
      cam.position.lerp(goal.current.set(r.x, y + 1.6, portrait ? 3.4 : 4.3), k);
      look.current.lerp(goal.current.set(r.x, y + 1.42, RAIL_Z - 1), k);
    } else {
      // pull back until the whole storefront (all floors + sign) fits on screen
      const vHalf = THREE.MathUtils.degToRad(fov / 2);
      const hHalf = Math.atan(Math.tan(vHalf) * (state.size.width / state.size.height));
      const contentH = r.levels * FLOOR_H + 1.4;
      const headroom = 2.2; // empty space at the top for the headline overlay
      const needH = contentH + headroom;
      // phones: show the middle of the shop instead of shrinking it to a dot
      const needW = portrait ? Math.min(r.width, 7.5) : r.width + 1.5;
      const dist = Math.max(needH / 2 / Math.tan(vHalf), needW / 2 / Math.tan(hHalf)) + 0.5;
      const cy = contentH / 2 - 0.1 + headroom / 2;
      cam.position.lerp(goal.current.set(0, cy + 0.4, Math.min(dist, 30)), k);
      look.current.lerp(goal.current.set(0, cy, -2), k);
    }
    cam.lookAt(look.current);
  });
  return null;
}

// ------------------------------------------------------------------ mall
function Mall({
  floors,
  storeName,
  reducedMotion,
  onHover,
  onSelect,
  onFloor,
}: Omit<SceneProps, "rig" | "active">) {
  const W = shopWidth(floors);
  const levels = floors.length;
  const topY = levels * FLOOR_H;
  const tile = useMemo(() => {
    const t = makeTileTexture();
    t.repeat.set((W + 30) / 1.2, 16 / 1.2);
    return t;
  }, [W]);

  return (
    <group>
      <ambientLight intensity={0.45} color="#fff6ea" />
      <hemisphereLight args={["#fffaf2", "#b9ad9c", 0.55]} />
      {/* mall lighting falling on the shop front */}
      <directionalLight position={[2, 8, 8]} intensity={0.6} color="#fff4e2" />

      {/* corridor floor (ground level) */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.001, 7]} receiveShadow>
        <planeGeometry args={[W + 30, 16]} />
        <meshStandardMaterial map={tile} roughness={0.22} metalness={0.05} />
      </mesh>

      {/* upper corridor walkway with glass railing, like a real mall atrium */}
      {levels > 1 &&
        Array.from({ length: levels - 1 }).map((_, i) => (
          <group key={i} position={[0, (i + 1) * FLOOR_H, 0]}>
            <mesh position={[0, -0.15, 1.5]}>
              <boxGeometry args={[W + 30, 0.3, 3]} />
              <meshStandardMaterial color="#e6e1d8" roughness={0.4} />
            </mesh>
            <mesh position={[0, 0.55, 3]}>
              <boxGeometry args={[W + 30, 1.1, 0.02]} />
              <meshPhysicalMaterial color="#dfeeee" transparent opacity={0.18} roughness={0.05} metalness={0} />
            </mesh>
            <mesh position={[0, 1.1, 3]}>
              <boxGeometry args={[W + 30, 0.05, 0.08]} />
              <meshStandardMaterial color={COLORS.chrome} metalness={0.9} roughness={0.25} />
            </mesh>
          </group>
        ))}

      {/* neighbouring shop fronts so it reads as a mall */}
      {[-1, 1].map((side) =>
        Array.from({ length: levels }).map((_, i) => (
          <NeighbourShop key={`${side}-${i}`} x={side * (W / 2 + 4.6)} y={i * FLOOR_H} seed={i * 2 + (side > 0 ? 1 : 0)} />
        )),
      )}

      {/* the shop: one storey per floor */}
      {floors.map((floor, i) => (
        <Storey
          key={floor.label + i}
          floor={floor}
          index={i}
          width={W}
          reducedMotion={reducedMotion}
          onHover={onHover}
          onSelect={onSelect}
          onFloor={onFloor}
        />
      ))}

      {/* front columns + slab edges */}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * (W / 2 + 0.2), topY / 2, 0.1]}>
          <boxGeometry args={[0.4, topY + 0.6, 0.5]} />
          <meshStandardMaterial color={COLORS.frame} roughness={0.5} />
        </mesh>
      ))}
      {Array.from({ length: levels - 1 }).map((_, i) => (
        <mesh key={i} position={[0, (i + 1) * FLOOR_H - 0.15, 0.05]}>
          <boxGeometry args={[W + 0.8, 0.45, 0.35]} />
          <meshStandardMaterial color={COLORS.frame} roughness={0.5} />
        </mesh>
      ))}

      {/* store sign fascia on top */}
      <StoreSign name={storeName} width={W} y={topY} />

      {/* mall soffit above */}
      <mesh position={[0, topY + 1.6, 2]}>
        <boxGeometry args={[W + 30, 0.4, 8]} />
        <meshStandardMaterial color="#cfc8bd" roughness={0.9} />
      </mesh>
    </group>
  );
}

function NeighbourShop({ x, y, seed }: { x: number; y: number; seed: number }) {
  const tones = ["#3a3733", "#5b524a", "#2f3438", "#6b5d50"];
  const tone = tones[seed % tones.length];
  return (
    <group position={[x, y, 0]}>
      {/* dimmed interior box */}
      <mesh position={[0, CEIL_H / 2, -2]}>
        <boxGeometry args={[8, CEIL_H, 4]} />
        <meshStandardMaterial color={tone} roughness={0.9} side={THREE.BackSide} />
      </mesh>
      {/* glass front */}
      <mesh position={[0, CEIL_H / 2, 0.01]}>
        <planeGeometry args={[8, CEIL_H]} />
        <meshPhysicalMaterial color="#cfdcdc" transparent opacity={0.35} roughness={0.1} />
      </mesh>
      {/* fascia + light strip */}
      <mesh position={[0, CEIL_H + 0.2, 0.1]}>
        <boxGeometry args={[8.2, 0.4, 0.3]} />
        <meshStandardMaterial color="#24221f" />
      </mesh>
      <mesh position={[0, CEIL_H + 0.2, 0.26]}>
        <planeGeometry args={[2.4, 0.08]} />
        <meshBasicMaterial color={COLORS.led} toneMapped={false} />
      </mesh>
    </group>
  );
}

function StoreSign({ name, width, y }: { name: string; width: number; y: number }) {
  const tex = useFontTexture(name, { size: 160, color: "#f5efe4" });
  const h = 0.62;
  return (
    <group position={[0, y + 0.55, 0.12]}>
      <mesh>
        <boxGeometry args={[width + 0.8, 1.1, 0.4]} />
        <meshStandardMaterial color={COLORS.frame} roughness={0.45} />
      </mesh>
      {tex && (
        <mesh position={[0, 0, 0.21]}>
          <planeGeometry args={[h * tex.aspect, h]} />
          <meshBasicMaterial map={tex.texture} transparent toneMapped={false} />
        </mesh>
      )}
      {/* warm light strip under the sign */}
      <mesh position={[0, -0.56, 0.12]} rotation-x={Math.PI / 2}>
        <planeGeometry args={[width, 0.05]} />
        <meshBasicMaterial color={COLORS.led} toneMapped={false} />
      </mesh>
    </group>
  );
}

// ---------------------------------------------------------------- storey
function Storey({
  floor,
  index,
  width: W,
  reducedMotion,
  onHover,
  onSelect,
  onFloor,
}: {
  floor: ShopFloor;
  index: number;
  width: number;
  reducedMotion: boolean;
  onHover: (item: ShopItem | null) => void;
  onSelect: (item: ShopItem, floor: number, index: number) => void;
  onFloor: (index: number) => void;
}) {
  const y0 = index * FLOOR_H;
  const wood = useMemo(() => {
    const t = makeWoodTexture();
    t.repeat.set(W / 3, DEPTH / 3);
    return t;
  }, [W]);
  const railLen = floor.items.length * SPACING;
  const label = useFontTexture(`${index + 1}F  ·  ${floor.label}`, { size: 110, color: "#2a2725" });
  const spotCount = Math.min(6, Math.max(3, Math.round(W / 4)));

  return (
    <group
      position={[0, y0, 0]}
      onClick={(e) => {
        if (e.delta > 6) return;
        e.stopPropagation();
        onFloor(index);
      }}
    >
      {/* floor */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.002, -DEPTH / 2]}>
        <planeGeometry args={[W, DEPTH]} />
        <meshStandardMaterial map={wood} roughness={0.55} />
      </mesh>
      {/* back + side walls */}
      <mesh position={[0, CEIL_H / 2, -DEPTH]}>
        <planeGeometry args={[W, CEIL_H]} />
        <meshStandardMaterial color={COLORS.wall} roughness={0.95} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[(side * W) / 2, CEIL_H / 2, -DEPTH / 2]} rotation-y={(-side * Math.PI) / 2}>
          <planeGeometry args={[DEPTH, CEIL_H]} />
          <meshStandardMaterial color={COLORS.wall} roughness={0.95} />
        </mesh>
      ))}
      {/* vertical slat panels on the back wall */}
      {Array.from({ length: Math.floor(W / 0.5) }).map((_, i) => (
        <mesh key={i} position={[-W / 2 + 0.25 + i * 0.5, CEIL_H / 2, -DEPTH + 0.03]}>
          <boxGeometry args={[0.05, CEIL_H, 0.04]} />
          <meshStandardMaterial color="#e2d9cb" roughness={0.9} />
        </mesh>
      ))}
      {/* ceiling */}
      <mesh rotation-x={Math.PI / 2} position={[0, CEIL_H, -DEPTH / 2]}>
        <planeGeometry args={[W, DEPTH]} />
        <meshStandardMaterial color={COLORS.ceiling} roughness={0.9} />
      </mesh>
      {/* cove LED along the front and back of the ceiling */}
      {[-0.25, -DEPTH + 0.3].map((z) => (
        <mesh key={z} position={[0, CEIL_H - 0.02, z]} rotation-x={Math.PI / 2}>
          <planeGeometry args={[W - 0.4, 0.06]} />
          <meshBasicMaterial color={COLORS.led} toneMapped={false} />
        </mesh>
      ))}

      {/* floor name on the back wall */}
      {label && (
        <mesh position={[0, CEIL_H - 0.6, -DEPTH + 0.06]}>
          <planeGeometry args={[0.55 * label.aspect, 0.55]} />
          <meshBasicMaterial map={label.texture} transparent />
        </mesh>
      )}

      <WallShelves width={W} railLength={railLen} seed={index} />

      {/* track lighting */}
      <TrackLights width={W} count={spotCount} />

      {/* clothes rail */}
      <Rail length={Math.max(railLen + 0.6, 3)} />
      {floor.items.map((item, i) => (
        <Garment
          key={item.id}
          item={item}
          position={[-railLen / 2 + SPACING * (i + 0.5), RAIL_Y, RAIL_Z]}
          phase={i * 0.7 + index}
          reducedMotion={reducedMotion}
          onHover={onHover}
          onSelect={(it) => onSelect(it, index, i)}
        />
      ))}

      {/* decor */}
      <Plant position={[-W / 2 + 0.6, 0, -0.8]} />
      <Plant position={[W / 2 - 0.6, 0, -0.8]} />
      <Mirror position={[W / 2 - 0.05, 0, -DEPTH / 2 - 0.6]} />
      {index === 0 ? <Counter position={[-W / 2 + 1.9, 0, -1.3]} /> : <Bench position={[-W / 2 + 1.9, 0, -1.5]} />}
    </group>
  );
}

function TrackLights({ width, count }: { width: number; count: number }) {
  const xs = Array.from({ length: count }, (_, i) => -width / 2 + ((i + 0.5) * width) / count);
  return (
    <group>
      <mesh position={[0, CEIL_H - 0.04, RAIL_Z + 1.3]}>
        <boxGeometry args={[width - 0.6, 0.04, 0.05]} />
        <meshStandardMaterial color="#111" roughness={0.4} metalness={0.6} />
      </mesh>
      {xs.map((x) => (
        <TrackSpot key={x} x={x} />
      ))}
    </group>
  );
}

function TrackSpot({ x }: { x: number }) {
  const light = useRef<THREE.SpotLight>(null);
  const target = useMemo(() => new THREE.Object3D(), []);
  useEffect(() => {
    target.position.set(x, 1.1, RAIL_Z);
    if (light.current) light.current.target = target;
  }, [x, target]);
  return (
    <group>
      <primitive object={target} />
      {/* fixture */}
      <mesh position={[x, CEIL_H - 0.18, RAIL_Z + 1.3]} rotation-x={0.6}>
        <cylinderGeometry args={[0.06, 0.08, 0.22, 16]} />
        <meshStandardMaterial color="#141414" metalness={0.7} roughness={0.35} />
      </mesh>
      <mesh position={[x, CEIL_H - 0.27, RAIL_Z + 1.24]} rotation-x={0.6 - Math.PI / 2}>
        <circleGeometry args={[0.055, 16]} />
        <meshBasicMaterial color="#fff7e6" toneMapped={false} />
      </mesh>
      <spotLight
        ref={light}
        position={[x, CEIL_H - 0.25, RAIL_Z + 1.2]}
        angle={0.55}
        penumbra={0.75}
        intensity={14}
        distance={7}
        decay={1.6}
        color="#ffe9c7"
      />
    </group>
  );
}

function Rail({ length }: { length: number }) {
  const chrome = <meshStandardMaterial color={COLORS.chrome} metalness={0.95} roughness={0.2} />;
  const posts = Math.max(2, Math.ceil(length / 3) + 1);
  return (
    <group position={[0, 0, RAIL_Z]}>
      <mesh position={[0, RAIL_Y, 0]} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.016, 0.016, length, 12]} />
        {chrome}
      </mesh>
      {Array.from({ length: posts }).map((_, i) => {
        const x = -length / 2 + (i * length) / (posts - 1);
        return (
          <group key={i} position={[x, 0, 0]}>
            <mesh position={[0, RAIL_Y / 2, 0]}>
              <cylinderGeometry args={[0.018, 0.018, RAIL_Y, 12]} />
              {chrome}
            </mesh>
            <mesh position={[0, 0.01, 0]}>
              <cylinderGeometry args={[0.16, 0.16, 0.02, 24]} />
              {chrome}
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

// --------------------------------------------------------------- garment
const shirtGeometry = typeof window === "undefined" ? null : new THREE.ShapeGeometry(makeShirtShape(), 6);
const FABRICS = ["#d8cfc0", "#2d2d2d", "#8a7f6e", "#c9b8a3", "#55606b", "#ebe6dc", "#6f5a48", "#9aa39a"];

function useProductTexture(url: string | null) {
  const [tex, setTex] = useState<THREE.Texture | null>(null);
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
        if (cancelled) t.dispose();
        else setTex(t);
      },
      undefined,
      () => {
        /* fall back to the silhouette */
      },
    );
    return () => {
      cancelled = true;
      loaded?.dispose();
    };
  }, [url]);
  return url ? tex : null;
}

function Garment({
  item,
  position,
  phase,
  reducedMotion,
  onHover,
  onSelect,
}: {
  item: ShopItem;
  position: [number, number, number];
  phase: number;
  reducedMotion: boolean;
  onHover: (item: ShopItem | null) => void;
  onSelect: (item: ShopItem) => void;
}) {
  const group = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);
  const tex = useProductTexture(item.image);

  const img = tex?.image as { width?: number; height?: number } | undefined;
  const aspect = img?.width && img?.height ? img.height / img.width : 1.3;
  const w = 0.7;
  const h = Math.min(1.25, Math.max(0.6, w * aspect));
  const fabric = FABRICS[Math.abs(hash(item.id)) % FABRICS.length];

  useFrame((state, dt) => {
    const g = group.current;
    if (!g) return;
    const t = state.clock.elapsedTime;
    const sway = reducedMotion ? 0 : Math.sin(t * 0.9 + phase) * 0.035;
    const targetRotY = hovered ? 0 : sway * 2;
    g.rotation.y += (targetRotY - g.rotation.y) * Math.min(1, dt * 6);
    g.rotation.z = reducedMotion ? 0 : Math.sin(t * 0.7 + phase) * 0.012;
    const s = hovered ? 1.07 : 1;
    g.scale.x += (s - g.scale.x) * Math.min(1, dt * 8);
    g.scale.y = g.scale.z = g.scale.x;
    const tz = hovered ? 0.18 : 0;
    g.position.z += (position[2] + tz - g.position.z) * Math.min(1, dt * 8);
  });

  function over(e: ThreeEvent<PointerEvent>) {
    e.stopPropagation();
    setHovered(true);
    onHover(item);
    document.body.style.cursor = "pointer";
  }
  function out() {
    setHovered(false);
    document.body.style.cursor = "";
  }
  function click(e: ThreeEvent<MouseEvent>) {
    e.stopPropagation();
    if (e.delta > 6) return; // it was a drag, not a tap
    onSelect(item);
  }

  return (
    <group ref={group} position={position} onPointerOver={over} onPointerOut={out} onClick={click}>
      {/* hanger */}
      <mesh position={[0, 0.045, 0]}>
        <torusGeometry args={[0.03, 0.005, 6, 16, Math.PI * 1.4]} />
        <meshStandardMaterial color="#b9b9b9" metalness={0.9} roughness={0.3} />
      </mesh>
      <mesh position={[0, -0.06, 0.004]}>
        <boxGeometry args={[0.44, 0.02, 0.02]} />
        <meshStandardMaterial color="#c8a982" roughness={0.6} />
      </mesh>
      {/* keys force separate meshes: R3F would otherwise reuse one and drop its geometry */}
      {tex ? (
        <mesh key="photo" position={[0, -0.07 - h / 2, 0.012]}>
          <planeGeometry args={[w, h]} />
          <meshStandardMaterial map={tex} transparent alphaTest={0.08} side={THREE.DoubleSide} roughness={0.85} />
        </mesh>
      ) : (
        shirtGeometry && (
          <mesh key="shape" geometry={shirtGeometry} position={[0, -0.5, 0.012]} scale={1.15}>
            <meshStandardMaterial color={fabric} roughness={0.9} side={THREE.DoubleSide} />
          </mesh>
        )
      )}
      {/* generous invisible hit area so it's easy to tap on phones */}
      <mesh position={[0, -0.07 - h / 2, 0.03]} visible={false}>
        <planeGeometry args={[SPACING * 0.95, h + 0.2]} />
        <meshBasicMaterial />
      </mesh>
    </group>
  );
}

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}

// ----------------------------------------------------------------- decor
function WallShelves({ width, railLength, seed }: { width: number; railLength: number; seed: number }) {
  // floating shelves with folded clothes at both ends of the rail (never behind the hanging pieces)
  const x = Math.min(width / 2 - 1.2, railLength / 2 + 1.45);
  const stacks = [-1, 1].flatMap((side) => [0, 1, 2].map((row) => ({ x: side * x, y: 0.8 + row * 0.55, row, side })));
  return (
    <group position={[0, 0, -DEPTH + 0.22]}>
      {stacks.map(({ x, y, row, side }) => (
        <group key={`${side}${row}`} position={[x, y, 0]}>
          <mesh>
            <boxGeometry args={[1.5, 0.04, 0.36]} />
            <meshStandardMaterial color="#c9b296" roughness={0.6} />
          </mesh>
          {[-0.5, -0.1, 0.3, 0.6].map((sx, k) =>
            Array.from({ length: 2 + ((k + row + seed) % 3) }).map((_, j) => (
              <mesh key={`${k}-${j}`} position={[sx, 0.045 + j * 0.06, 0]}>
                <boxGeometry args={[0.34, 0.055, 0.28]} />
                <meshStandardMaterial color={FABRICS[(k * 3 + j + row + seed) % FABRICS.length]} roughness={0.95} />
              </mesh>
            )),
          )}
        </group>
      ))}
    </group>
  );
}

function Plant({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.25, 0]}>
        <cylinderGeometry args={[0.2, 0.16, 0.5, 20]} />
        <meshStandardMaterial color="#e8e2d8" roughness={0.7} />
      </mesh>
      {[
        [0, 0.85, 0, 0.32],
        [0.15, 1.1, 0.05, 0.24],
        [-0.14, 1.05, -0.04, 0.26],
        [0.02, 1.35, 0, 0.2],
      ].map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]}>
          <icosahedronGeometry args={[r, 1]} />
          <meshStandardMaterial color={i % 2 ? "#5d7350" : "#4b6142"} roughness={0.9} flatShading />
        </mesh>
      ))}
    </group>
  );
}

function Mirror({ position }: { position: [number, number, number] }) {
  return (
    <group position={position} rotation-y={-Math.PI / 2}>
      <mesh position={[0, 1.05, 0]}>
        <boxGeometry args={[0.8, 1.9, 0.04]} />
        <meshStandardMaterial color="#1c1b19" roughness={0.4} />
      </mesh>
      <mesh position={[0, 1.05, 0.025]}>
        <planeGeometry args={[0.7, 1.8]} />
        <meshStandardMaterial color="#d3dada" metalness={0.55} roughness={0.12} />
      </mesh>
    </group>
  );
}

function Counter({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.5, 0]}>
        <boxGeometry args={[1.8, 1, 0.6]} />
        <meshStandardMaterial color="#d9cdbb" roughness={0.6} />
      </mesh>
      <mesh position={[0, 1.02, 0]}>
        <boxGeometry args={[1.9, 0.05, 0.7]} />
        <meshStandardMaterial color="#2a2826" roughness={0.3} />
      </mesh>
      <mesh position={[0.4, 1.15, -0.05]}>
        <boxGeometry args={[0.3, 0.2, 0.22]} />
        <meshStandardMaterial color="#1a1a1a" roughness={0.4} />
      </mesh>
    </group>
  );
}

function Bench({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.42, 0]}>
        <boxGeometry args={[1.4, 0.12, 0.5]} />
        <meshStandardMaterial color="#b89c7c" roughness={0.6} />
      </mesh>
      {[-0.55, 0.55].map((x) => (
        <mesh key={x} position={[x, 0.18, 0]}>
          <boxGeometry args={[0.06, 0.36, 0.42]} />
          <meshStandardMaterial color="#1f1e1c" />
        </mesh>
      ))}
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
