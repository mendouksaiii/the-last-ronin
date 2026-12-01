import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { detailMaps, roninPlastronTextures, roninShellTextures, roninSkinMap, shellTextures } from "./textures";
import type { Cape } from "./cloak";
import { CLOAK, RAG, addHood, beanie, bossKit, makeCape, oniHead, roninKit, survivorKit, tacticalKit, type HeroWeaponMount, type HeroWeaponMountKey } from "./outfit";
import { humanHead, person } from "./human";

// Character models built from smooth, anatomically proportioned volumes with physically based
// skin, fabric, leather and steel. Models face +z; y is up; units are metres.

export type Gear =
  | "katana"
  | "bo"
  | "nunchaku"
  | "kusari"
  | "machete"
  | "crossbow"
  | "hammer"
  | "knives"
  | "club"
  | "naginata"
  | "sickle"
  | "biwa"
  | "none";

export type Head = "turtle" | "hood" | "helmet" | "monk" | "mask" | "hair" | "kerchief" | "oni" | "beanie" | "human";

export interface Look {
  skin: number;
  cloth: number;
  accent: number;
  scale: number;
  bulk: number;
  head: Head;
  gear: Gear;
  /** Weapon in the left hand. */
  offGear?: Gear;
  eyes: number;
  eyeGlow: number;
  kasa?: boolean;
  /** Length of a robe or coat skirt, 0 for none. */
  skirt?: number;
  shell?: number;
  /** A long hooded cloak of this colour. */
  cloak?: number;
  /** A tattered cloth hanging from one shoulder. */
  cape?: number;
  outfit?: "tactical" | "survivor" | "ronin" | "ox" | "bell" | "tide" | "mask" | "genryu";
  /** Inner shirt colour when wearing a layered jacket. */
  shirt?: number;
  /** Trousers, when they differ from the coat. */
  pants?: number;
  /** Seed for small per-character variations. */
  seed?: number;
  beast?: boolean;
}

export interface Limb {
  upper: THREE.Group;
  lower: THREE.Group;
  end: THREE.Group;
}

export interface Rig {
  root: THREE.Group;
  body: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  armL: Limb;
  armR: Limb;
  legL: Limb;
  legR: Limb;
  hipH: number;
  look: Look;
  /** Materials that flash when struck. */
  mats: THREE.MeshStandardMaterial[];
  /** Glowing eyes or visor, pulsed when winding up an attack. */
  glow: THREE.MeshStandardMaterial[];
  weapon: GearParts | null;
  off: GearParts | null;
  /** Scabbard/holsters on back and hips: active weapon docks here when not fighting. */
  sheath: { back: THREE.Group; mounts?: Record<HeroWeaponMountKey, HeroWeaponMount> } | null;
  /** Prebuilt weapon set for instant zero-rebuild switching on the hero. */
  arsenal?: Partial<Record<HeroWeaponMountKey, GearParts>>;
  tails: THREE.Group | null;
  /** Chest volume, scaled slightly with breathing. */
  chest: THREE.Object3D | null;
  /** Articulated shoulder sockets that lift slightly with overhead swings. */
  shoulders?: { L: THREE.Group; R: THREE.Group };
  /** Articulated coat hem panels so walking legs never clip through long coats. */
  coat?: { L: THREE.Group; R: THREE.Group; back: THREE.Group };
  /** Articulated front & rear loincloth strips tracking leg lift & crouch. */
  loin?: { F: THREE.Group; L: THREE.Group; R: THREE.Group; B: THREE.Group };
  /** Cloth simulated each frame. */
  capes: Cape[];
  /** Leg-cycle smoothing state. */
  ph: { target: number; off: number };
  /** Current pose, eased towards the target each frame. */
  cur: Pose;
  /** Smoothed heading of the model, so turns sweep instead of snapping. */
  yaw: number | null;
}

export interface GearParts {
  group: THREE.Group;
  tip: THREE.Object3D;
  base: THREE.Object3D;
  /** Nunchaku: the free stick. Kusari: the chain, scaled along its length. */
  swing?: THREE.Group;
  chain?: THREE.Group;
  weight?: THREE.Object3D;
  laser?: THREE.Mesh;
  steel?: THREE.MeshStandardMaterial;
}

export interface Pose {
  armR: [number, number, number];
  armL: [number, number, number];
  wrist: number;
  wristL: number;
  twist: number;
  lean: number;
  crouch: number;
  legs: number;
  phase: number;
  spin: number;
  roll: number;
  drop: number;
  head: number;
  /** Nunchaku free-stick angle, or kusari chain length. */
  gearA: number;
  /** Sideways bank of the whole body, leaning into turns. */
  bank: number;
  /** Side-to-side hip shift as weight moves from foot to foot. */
  sway: number;
  /** Head turn left/right. */
  look: number;
  /** Breathing, 0..1. */
  breath: number;
  /** Asymmetric parkour leg pose blend weight (0 = procedural gait, 1 = explicit legR/legL [hipPitch, kneeFlex, hipRoll]). */
  legOv: number;
  legR: [number, number, number];
  legL: [number, number, number];
}

export const restPose = (): Pose => ({
  armR: [0, 0.1, -0.2],
  armL: [0, 0.1, -0.2],
  wrist: 0,
  wristL: 0,
  twist: 0,
  lean: 0,
  crouch: 0,
  legs: 0,
  phase: 0,
  spin: 0,
  roll: 0,
  drop: 0,
  head: 0,
  gearA: 0,
  bank: 0,
  sway: 0,
  look: 0,
  breath: 0,
  legOv: 0,
  legR: [0, 0, 0],
  legL: [0, 0, 0],
});

// ---------- Shared geometry and materials ----------

const geos = new Map<string, THREE.BufferGeometry>();
export const geo = (key: string, make: () => THREE.BufferGeometry) => {
  let g = geos.get(key);
  if (!g) {
    g = make();
    geos.set(key, g);
  }
  return g;
};
export const capsule = (r: number, l: number) => geo(`c${r.toFixed(3)}:${l.toFixed(3)}`, () => new THREE.CapsuleGeometry(r, Math.max(0.001, l), 6, 18));
export const sphere = (r: number) => geo(`s${r.toFixed(3)}`, () => new THREE.SphereGeometry(r, 28, 20));
const box = (w: number, h: number, d: number) => geo(`b${w}:${h}:${d}`, () => new THREE.BoxGeometry(w, h, d));
export const rbox = (w: number, h: number, d: number, r: number) => geo(`r${w}:${h}:${d}:${r}`, () => new RoundedBoxGeometry(w, h, d, 3, r));
export const cyl = (r1: number, r2: number, h: number, seg = 18, open = false) => geo(`y${r1}:${r2}:${h}:${seg}:${open}`, () => new THREE.CylinderGeometry(r1, r2, h, seg, 1, open));

let tex: { skin: THREE.Texture; fabric: THREE.Texture; leather: THREE.Texture } | null = null;
export const charTex = () => {
  if (tex) return tex;
  const d = detailMaps();
  const rep = (t: THREE.Texture, k: number) => {
    const c = t.clone();
    c.repeat.set(k, k);
    c.needsUpdate = true;
    return c;
  };
  tex = { skin: rep(d.skin, 3), fabric: rep(d.fabric, 6), leather: rep(d.leather, 3) };
  return tex;
};

let shared: { steelWrap: THREE.MeshStandardMaterial; wood: THREE.MeshStandardMaterial; wrap: THREE.MeshStandardMaterial; iron: THREE.MeshStandardMaterial; boot: THREE.MeshStandardMaterial } | null = null;
export const mats = () => {
  if (shared) return shared;
  const t = charTex();
  shared = {
    steelWrap: new THREE.MeshStandardMaterial({ color: 0x8a8278, metalness: 0.9, roughness: 0.35 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.6, normalMap: t.fabric, normalScale: new THREE.Vector2(0.4, 0.4) }),
    wrap: new THREE.MeshStandardMaterial({ color: 0x1e1a1a, roughness: 0.85, normalMap: t.fabric }),
    iron: new THREE.MeshStandardMaterial({ color: 0x4a4c50, metalness: 0.9, roughness: 0.4 }),
    boot: new THREE.MeshStandardMaterial({ color: 0x1c1816, roughness: 0.55, normalMap: t.leather }),
  };
  return shared;
};
const STEEL = () => new THREE.MeshStandardMaterial({ color: 0xdfe3e8, metalness: 1, roughness: 0.16, emissive: 0x000000 });

export function part(g: THREE.BufferGeometry, m: THREE.Material) {
  const mesh = new THREE.Mesh(g, m);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Skin: slightly glossy with fine pebbled detail (plus wet-rain sheen & scars for Ronin). */
const skinMat = (color: number, reptile: boolean, ronin = false) =>
  new THREE.MeshPhysicalMaterial({
    color,
    map: ronin ? roninSkinMap() : null,
    roughness: ronin ? 0.44 : reptile ? 0.5 : 0.62,
    normalMap: charTex().skin,
    normalScale: new THREE.Vector2(ronin ? 1.15 : reptile ? 0.9 : 0.25, ronin ? 1.15 : reptile ? 0.9 : 0.25),
    clearcoat: ronin ? 0.34 : reptile ? 0.25 : 0.05,
    clearcoatRoughness: ronin ? 0.42 : 0.5,
    sheen: reptile ? 0 : 0.3,
    sheenColor: new THREE.Color(0xffc8b0),
  });
/** Woven cloth with a soft fabric sheen. */
export const clothMat = (color: number) =>
  new THREE.MeshPhysicalMaterial({ color, roughness: 0.88, normalMap: charTex().fabric, normalScale: new THREE.Vector2(0.6, 0.6), sheen: 0.6, sheenRoughness: 0.6, sheenColor: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.4) });
export const leatherMat = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, normalMap: charTex().leather });

/** A limb segment that tapers from r1 at the top to r2 at the bottom, with rounded ends. */
const taper = (r1: number, r2: number, l: number) =>
  geo(`t${r1.toFixed(3)}:${r2.toFixed(3)}:${l.toFixed(3)}`, () => {
    const pts: THREE.Vector2[] = [];
    const n = 8;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * (Math.PI / 2);
      pts.push(new THREE.Vector2(Math.sin(a) * r2, -l / 2 - Math.cos(a) * r2 * 0.8));
    }
    // A muscle bulge in the upper third.
    for (let i = 1; i < 6; i++) {
      const k = i / 6;
      const r = r2 + (r1 - r2) * k + Math.sin(k * Math.PI) * (r1 * 0.12);
      pts.push(new THREE.Vector2(r, -l / 2 + l * k));
    }
    for (let i = 0; i <= n; i++) {
      const a = (1 - i / n) * (Math.PI / 2);
      pts.push(new THREE.Vector2(Math.sin(a) * r1, l / 2 + Math.cos(a) * r1 * 0.8));
    }
    return new THREE.LatheGeometry(pts, 18);
  });

/** Continuous sculpted human torso lathe tailored by build ("woman" | "man" | "broad"). */
const humanTorsoGeo = (build: "man" | "woman" | "broad") =>
  geo(`torso2:${build}`, () => {
    const hipW = build === "woman" ? 0.175 : build === "broad" ? 0.182 : 0.168;
    const waistW = build === "woman" ? 0.126 : build === "broad" ? 0.162 : 0.145;
    const chestW = build === "woman" ? 0.172 : build === "broad" ? 0.222 : 0.196;
    const neckW = build === "woman" ? 0.056 : 0.066;
    const pts = [
      new THREE.Vector2(0.001, -0.055),
      new THREE.Vector2(hipW * 0.82, -0.045),
      new THREE.Vector2(hipW, 0.01),
      new THREE.Vector2(waistW, 0.14),
      new THREE.Vector2((waistW + chestW) * 0.5, 0.27),
      new THREE.Vector2(chestW, 0.43),
      new THREE.Vector2(chestW * 0.92, 0.52),
      new THREE.Vector2(neckW * 1.45, 0.585),
      new THREE.Vector2(neckW, 0.62),
      new THREE.Vector2(0.001, 0.625),
    ];
    return new THREE.LatheGeometry(pts, 28);
  });

function limb(parent: THREE.Object3D, x: number, y: number, r1: number, l1: number, r2: number, l2: number, m: THREE.Material, m2 = m): Limb {
  const upper = new THREE.Group();
  upper.position.set(x, y, 0);
  parent.add(upper);
  const um = part(taper(r1, r1 * 0.78, l1 - r1 * 0.6), m);
  um.position.y = -l1 / 2;
  upper.add(um);
  // A rounded joint to bridge the knee or elbow.
  const joint = part(sphere(r1 * 0.8), m);
  joint.position.y = -l1;
  upper.add(joint);
  const lower = new THREE.Group();
  lower.position.y = -l1;
  upper.add(lower);
  const lm = part(taper(r2, r2 * 0.68, l2 - r2 * 0.5), m2);
  lm.position.y = -l2 / 2;
  lower.add(lm);
  const end = new THREE.Group();
  end.position.y = -l2;
  lower.add(end);
  return { upper, lower, end };
}

// ---------- Weapons ----------

function buildGear(kind: Gear, style?: Look["outfit"]): GearParts | null {
  if (kind === "none") return null;
  const M = mats();
  const group = new THREE.Group();
  const tip = new THREE.Object3D();
  const base = new THREE.Object3D();
  group.add(tip, base);
  const out: GearParts = { group, tip, base };
  const isBossKatana = kind === "katana" && style === "genryu";
  const isMaskBlade = kind === "knives" && style === "mask";
  switch (kind) {
    case "katana":
    case "machete":
    case "knives": {
      const len = isBossKatana ? 1.02 : kind === "katana" ? 0.8 : kind === "machete" ? 0.55 : isMaskBlade ? 0.44 : 0.3;
      const steel = STEEL();
      const grip = part(rbox(0.032, 0.036, isBossKatana ? 0.3 : kind === "katana" ? 0.26 : isMaskBlade ? 0.16 : 0.13, 0.012), M.wrap);
      grip.position.z = 0.02;
      const goldTrim = isBossKatana || isMaskBlade ? new THREE.MeshStandardMaterial({ color: 0xd4a438, metalness: 0.9, roughness: 0.2 }) : M.steelWrap;
      const guard = part(cyl(isBossKatana ? 0.056 : 0.045, isBossKatana ? 0.056 : 0.045, 0.014, 20), goldTrim);
      guard.rotation.x = Math.PI / 2;
      guard.position.z = isBossKatana ? 0.18 : kind === "katana" ? 0.15 : 0.08;
      if (isMaskBlade) {
        const pommel = part(geo("maskPommel", () => new THREE.TorusGeometry(0.022, 0.006, 8, 14)), goldTrim);
        pommel.position.z = -0.08;
        const tassel = part(rbox(0.018, 0.09, 0.018, 0.004), new THREE.MeshStandardMaterial({ color: 0xa81020, roughness: 0.8 }));
        tassel.position.set(0, -0.05, -0.09);
        group.add(pommel, tassel);
      }
      // A slightly curved, tapered blade.
      const shape = new THREE.Shape();
      const bw = kind === "machete" ? 0.07 : isBossKatana ? 0.036 : 0.032;
      shape.moveTo(0, 0);
      shape.lineTo(len, kind === "katana" || isMaskBlade ? 0.024 : 0);
      shape.lineTo(len - 0.05, bw * 0.95);
      shape.quadraticCurveTo(len * 0.5, bw * 1.05, 0, bw);
      shape.lineTo(0, 0);
      const bladeGeo = geo(`blade${kind}${style ?? ""}`, () => {
        const g = new THREE.ExtrudeGeometry(shape, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1, curveSegments: 10 });
        g.translate(0, -bw / 2, -0.003);
        g.rotateY(-Math.PI / 2);
        return g;
      });
      const blade = part(bladeGeo, steel);
      blade.position.z = guard.position.z;
      group.add(grip, guard, blade);
      base.position.z = guard.position.z + 0.05;
      tip.position.z = guard.position.z + len;
      out.steel = steel;
      break;
    }
    case "bo": {
      const staff = part(cyl(0.022, 0.022, 1.9, 14), M.wood);
      staff.rotation.z = Math.PI / 2;
      staff.position.x = -0.3;
      const capA = part(cyl(0.026, 0.026, 0.1, 14), M.iron);
      capA.rotation.z = Math.PI / 2;
      capA.position.x = 0.6;
      const capB = capA.clone();
      capB.position.x = -1.2;
      const grip = part(cyl(0.025, 0.025, 0.3, 14), M.wrap);
      grip.rotation.z = Math.PI / 2;
      grip.position.x = -0.3;
      group.add(staff, capA, capB, grip);
      tip.position.x = -1.25;
      base.position.x = -0.6;
      break;
    }
    case "nunchaku": {
      const a = part(cyl(0.02, 0.023, 0.3, 12), M.wood);
      a.rotation.x = Math.PI / 2;
      a.position.z = 0.1;
      const swing = new THREE.Group();
      swing.position.z = 0.27;
      const link = part(box(0.01, 0.01, 0.06), M.iron);
      link.position.z = 0.03;
      const b = part(cyl(0.023, 0.02, 0.3, 12), M.wood);
      b.rotation.x = Math.PI / 2;
      b.position.z = 0.21;
      swing.add(link, b);
      group.add(a, swing);
      swing.add(tip);
      tip.position.z = 0.36;
      base.position.z = 0.25;
      out.swing = swing;
      break;
    }
    case "kusari":
    case "sickle": {
      if (kind === "sickle") {
        const handle = part(rbox(0.035, 0.035, 0.36, 0.01), M.wood);
        handle.position.z = 0.08;
        const brass = new THREE.MeshStandardMaterial({ color: 0xc99c3c, metalness: 0.88, roughness: 0.25 });
        const guard = part(rbox(0.02, 0.12, 0.03, 0.008), brass);
        guard.position.set(0, -0.04, 0.22);
        const steel = STEEL();
        // Curved pirate crescent sickle blade.
        const sShape = new THREE.Shape();
        sShape.moveTo(0, 0);
        sShape.quadraticCurveTo(0.06, 0.22, -0.08, 0.34);
        sShape.quadraticCurveTo(0.01, 0.2, -0.04, 0);
        sShape.closePath();
        const sickleGeo = geo("tideSickle", () => {
          const g = new THREE.ExtrudeGeometry(sShape, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1, curveSegments: 12 });
          g.rotateY(Math.PI / 2);
          return g;
        });
        const hook = part(sickleGeo, steel);
        hook.position.set(-0.004, 0.01, 0.24);
        group.add(handle, guard, hook);
        out.steel = steel;
      } else {
        const coil = part(geo("coil", () => new THREE.TorusGeometry(0.05, 0.012, 10, 20)), M.iron);
        coil.rotation.y = Math.PI / 2;
        group.add(coil);
      }
      // The chain hangs along -y of the hand: the continuation of the forearm.
      const chain = new THREE.Group();
      const links = part(cyl(0.008, 0.008, 1, 6), M.iron);
      links.position.y = -0.5;
      chain.add(links);
      const weight = kind === "sickle" ? part(cyl(0.02, 0.07, 0.14, 6), M.iron) : part(rbox(0.07, 0.11, 0.07, 0.015), M.iron);
      group.add(chain, weight);
      out.chain = chain;
      out.weight = weight;
      tip.position.y = -1;
      chain.add(tip);
      break;
    }
    case "crossbow": {
      const holder = new THREE.Group();
      holder.rotation.x = Math.PI / 2;
      const stock = part(rbox(0.06, 0.07, 0.62, 0.015), M.wood);
      stock.position.z = 0.12;
      const limbs = part(rbox(0.62, 0.025, 0.04, 0.008), M.iron);
      limbs.position.z = 0.4;
      const laser = new THREE.Mesh(
        box(0.008, 0.008, 1),
        new THREE.MeshBasicMaterial({ color: 0xff1a2a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
      );
      laser.scale.z = 14;
      laser.position.z = 0.43 + 7;
      laser.visible = false;
      holder.add(stock, limbs, laser);
      group.add(holder);
      tip.position.y = -0.4;
      out.laser = laser;
      break;
    }
    case "hammer":
    case "club":
    case "naginata": {
      const len = kind === "naginata" ? 2.15 : kind === "hammer" ? 1.1 : 1.42;
      const shaft = part(kind === "club" ? cyl(0.115, 0.045, len, 8) : cyl(0.025, 0.025, len, 14), kind === "club" ? M.iron : M.wood);
      shaft.rotation.x = Math.PI / 2;
      shaft.position.z = len / 2 - 0.2;
      group.add(shaft);
      if (kind === "hammer") {
        const head = part(rbox(0.22, 0.22, 0.36, 0.03), M.iron);
        head.position.z = len - 0.25;
        head.rotation.x = Math.PI / 2;
        group.add(head);
      } else if (kind === "naginata") {
        const steel = STEEL();
        const bronze = new THREE.MeshStandardMaterial({ color: 0xb58d3d, metalness: 0.88, roughness: 0.25 });
        const crimson = new THREE.MeshStandardMaterial({ color: 0x8a141c, roughness: 0.85 });
        // Sweeping curved naginata blade + bronze collar & hanging temple tassel.
        const nShape = new THREE.Shape();
        nShape.moveTo(0, 0);
        nShape.lineTo(0.64, 0.045);
        nShape.quadraticCurveTo(0.56, 0.088, 0, 0.042);
        nShape.closePath();
        const nagGeo = geo("naginataBlade", () => {
          const g = new THREE.ExtrudeGeometry(nShape, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1, curveSegments: 10 });
          g.translate(0, -0.02, -0.004);
          g.rotateY(-Math.PI / 2);
          return g;
        });
        const blade = part(nagGeo, steel);
        blade.position.z = len - 0.22;
        const collar = part(cyl(0.046, 0.046, 0.05, 16), bronze);
        collar.rotation.x = Math.PI / 2;
        collar.position.z = len - 0.22;
        const tassel = part(cyl(0.015, 0.045, 0.2, 12), crimson);
        tassel.position.set(0, -0.11, len - 0.24);
        const cap = part(cyl(0.01, 0.032, 0.14, 10), bronze);
        cap.rotation.x = -Math.PI / 2;
        cap.position.z = -0.26;
        group.add(blade, collar, tassel, cap);
        out.steel = steel;
      } else {
        // Ox's spiked iron Kanabo with bronze bands & rows of heavy studs.
        const bronze = new THREE.MeshStandardMaterial({ color: 0xb88632, metalness: 0.86, roughness: 0.28 });
        const wrap = new THREE.MeshStandardMaterial({ color: 0x6a1018, roughness: 0.8 });
        const handleWrap = part(cyl(0.052, 0.048, 0.34, 12), wrap);
        handleWrap.rotation.x = Math.PI / 2;
        handleWrap.position.z = 0.04;
        group.add(handleWrap);
        for (let ring = 0; ring < 3; ring++) {
          const rz = len - 0.72 + ring * 0.24;
          const band = part(cyl(0.112 + ring * 0.006, 0.105 + ring * 0.006, 0.035, 10), bronze);
          band.rotation.x = Math.PI / 2;
          band.position.z = rz;
          group.add(band);
          for (let i = 0; i < 6; i++) {
            const ang = i * (Math.PI / 3) + ring * 0.5;
            const stud = part(cyl(0.006, 0.022, 0.055, 8), M.steelWrap);
            const rr = 0.105 + ring * 0.006;
            stud.position.set(Math.cos(ang) * rr, Math.sin(ang) * rr, rz);
            stud.rotation.z = ang - Math.PI / 2;
            group.add(stud);
          }
        }
      }
      tip.position.z = len - 0.1;
      base.position.z = len * 0.5;
      break;
    }
    case "biwa": {
      const body = part(sphere(0.18), M.wood);
      body.scale.set(1, 1.3, 0.35);
      body.position.set(0, -0.05, 0.1);
      const neck = part(rbox(0.04, 0.4, 0.03, 0.008), M.wood);
      neck.position.set(0, 0.3, 0.1);
      group.add(body, neck);
      break;
    }
  }
  return out;
}

// ---------- Heads ----------

function buildHead(head: THREE.Group, look: Look, skin: THREE.Material, cloth: THREE.Material, accent: THREE.Material, eyes: THREE.MeshStandardMaterial) {
  const M = mats();
  const sclera = new THREE.MeshPhysicalMaterial({ color: 0xe8e2d8, roughness: 0.15, clearcoat: 1 });
  const iris = new THREE.MeshStandardMaterial({ color: 0x1a120c, roughness: 0.2 });
  /** Realistic eyes: a glossy eyeball with a dark iris. */
  const realEyes = (z: number, y: number, gap: number, r: number) => {
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(sphere(r), sclera);
      e.position.set(s * gap, y, z);
      const i = new THREE.Mesh(sphere(r * 0.5), iris);
      i.position.set(0, 0, r * 0.62);
      e.add(i);
      head.add(e);
    }
  };
  /** Glowing optics (cyber goggles of the gangs). */
  const glowEyes = (z: number, y: number, gap: number, r: number) => {
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(sphere(r), eyes);
      e.position.set(s * gap, y, z);
      head.add(e);
    }
  };
  /** A human face: skull, jaw, nose, brow and ears. */
  const face = (m: THREE.Material) => {
    const skull = part(sphere(0.12), m);
    skull.scale.set(0.95, 1.08, 1.05);
    skull.position.y = 0.02;
    const jaw = part(sphere(0.095), m);
    jaw.scale.set(0.92, 0.85, 1);
    jaw.position.set(0, -0.06, 0.03);
    const nose = part(rbox(0.026, 0.05, 0.035, 0.01), m);
    nose.position.set(0, -0.005, 0.12);
    nose.rotation.x = -0.2;
    const brow = part(rbox(0.15, 0.022, 0.03, 0.01), m);
    brow.position.set(0, 0.04, 0.105);
    head.add(skull, jaw, nose, brow);
    for (const s of [-1, 1]) {
      const ear = part(sphere(0.025), m);
      ear.scale.set(0.5, 1, 0.8);
      ear.position.set(s * 0.115, 0, 0);
      head.add(ear);
    }
  };
  let tails: THREE.Group | null = null;
  switch (look.head) {
    case "turtle": {
      // Gritty Ronin turtle head: wide scarred olive-slate snout, grim downturned beak & heavy crimson cloth cowl.
      const isRonin = look.outfit === "ronin";
      const skull = part(sphere(0.126), skin);
      skull.scale.set(1.05, 0.92, 1.08);
      skull.position.set(0, 0.008, 0.004);
      const snout = part(sphere(0.104), skin);
      snout.scale.set(1.08, 0.58, 1.14);
      snout.position.set(0, -0.044, 0.076);
      const chin = part(rbox(0.138, 0.048, 0.1, 0.022), skin);
      chin.position.set(0, -0.076, 0.07);
      // Stern grim mouth crease angled slightly down at corners (no smile).
      const beakLine = part(rbox(0.094, 0.0055, 0.024, 0.002), M.wrap);
      beakLine.position.set(0, -0.055, 0.164);
      head.add(skull, snout, chin, beakLine);

      for (const s of [-1, 1]) {
        const cheek = part(sphere(0.058), skin);
        cheek.scale.set(1.08, 0.72, 0.98);
        cheek.position.set(s * 0.08, -0.028, 0.068);
        const cornerMouth = part(rbox(0.022, 0.005, 0.016, 0.002), M.wrap);
        cornerMouth.position.set(s * 0.048, -0.059, 0.156);
        cornerMouth.rotation.z = -s * 0.26;
        head.add(cheek, cornerMouth);
      }

      if (isRonin) {
        const scarMat = new THREE.MeshStandardMaterial({ color: 0x8a9280, roughness: 0.72 });
        const cheekScar = part(rbox(0.006, 0.042, 0.008, 0.002), scarMat);
        cheekScar.position.set(-0.072, -0.032, 0.132);
        cheekScar.rotation.set(0.1, -0.45, 0.34);
        head.add(cheekScar);
      }

      // Full deep blood-crimson cloth cowl wrapped tight across crown, forehead, temples & nape.
      accent.side = THREE.DoubleSide;
      const cowlCap = part(sphere(0.137), accent);
      cowlCap.scale.set(1.08, 0.98, 1.16);
      cowlCap.position.set(0, 0.026, -0.008);
      const band = part(cyl(0.146, 0.142, 0.056, 32, true), accent);
      band.scale.set(1.06, 1, 1.18);
      band.position.set(0, 0.024, 0.008);
      const foldCrease = part(geo("cowlFold", () => new THREE.TorusGeometry(0.138, 0.013, 8, 28)), accent);
      foldCrease.scale.set(1.07, 1.17, 1);
      foldCrease.rotation.set(Math.PI / 2 + 0.18, 0, 0.08);
      foldCrease.position.set(0, 0.054, -0.006);
      const foldCrease2 = part(geo("cowlFold2", () => new THREE.TorusGeometry(0.141, 0.011, 8, 28)), accent);
      foldCrease2.scale.set(1.06, 1.16, 1);
      foldCrease2.rotation.set(Math.PI / 2 - 0.12, 0, -0.14);
      foldCrease2.position.set(0, 0.032, 0.002);
      head.add(cowlCap, band, foldCrease, foldCrease2);

      // Heavy V-furrowed crimson brow hood folds casting deep shadow over narrow glowing-white eye slits.
      for (const s of [-1, 1]) {
        const brow = part(rbox(0.094, 0.028, 0.056, 0.011), accent);
        brow.position.set(s * 0.044, 0.044, 0.122);
        brow.rotation.set(0.08, -s * 0.16, -s * 0.24);
        const browRim = part(rbox(0.072, 0.014, 0.038, 0.006), accent);
        browRim.position.set(s * 0.044, 0.033, 0.135);
        browRim.rotation.set(0.12, -s * 0.15, -s * 0.24);
        const lowerWrap = part(rbox(0.054, 0.015, 0.026, 0.005), accent);
        lowerWrap.position.set(s * 0.048, 0.004, 0.144);
        lowerWrap.rotation.z = -s * 0.14;
        const sock = part(rbox(0.05, 0.024, 0.018, 0.006), M.wrap);
        sock.position.set(s * 0.047, 0.019, 0.141);
        sock.rotation.z = -s * 0.2;
        const slit = new THREE.Mesh(rbox(0.038, 0.0095, 0.014, 0.004), eyes);
        slit.position.set(s * 0.047, 0.019, 0.149);
        slit.rotation.z = -s * 0.2;
        head.add(brow, browRim, lowerWrap, sock, slit);
      }

      // Back knot & long tattered asymmetric crimson bandana tails whipping behind in the wind.
      tails = new THREE.Group();
      tails.position.set(0, 0.012, isRonin ? -0.172 : look.cloak ? -0.248 : -0.156);
      const knot = part(sphere(0.034), accent);
      knot.scale.set(1.5, 1.05, 0.95);
      tails.add(knot);
      for (const [s, len, pitch, yawOff] of [[-1, 0.56, -0.06, -0.26], [1, 0.42, 0.09, 0.24]] as const) {
        const seg1 = part(rbox(0.046, 0.008, len * 0.62, 0.003), accent);
        seg1.position.set(s * 0.038, pitch * 0.3, -len * 0.3);
        seg1.rotation.set(pitch, yawOff, s * 0.12);
        const seg2 = part(rbox(0.028, 0.007, len * 0.46, 0.002), accent);
        seg2.position.set(s * 0.082, pitch * 0.72 - 0.018, -len * 0.78);
        seg2.rotation.set(pitch * 1.35 - 0.14, yawOff * 1.4, s * 0.18);
        // Forked ragged tip strip.
        const fork = part(rbox(0.014, 0.006, len * 0.24, 0.002), accent);
        fork.position.set(s * 0.105, pitch * 0.9 - 0.032, -len * 0.96);
        fork.rotation.set(pitch * 1.4 - 0.24, yawOff * 1.65, s * 0.25);
        tails.add(seg1, seg2, fork);
      }
      head.add(tails);

      if (look.cloak) {
        const hoodMat = clothMat(look.cloak);
        if (isRonin) {
          // Dropped Ronin cowl-hood folded around the nape/neck so the crimson head-wrap & eyes read cleanly.
          hoodMat.side = THREE.DoubleSide;
          const droppedHood = part(geo("roninDroppedHood", () => new THREE.SphereGeometry(0.155, 22, 12, Math.PI * 0.62, Math.PI * 0.76, 0.2, Math.PI * 0.65)), hoodMat);
          droppedHood.scale.set(1.18, 0.72, 1.05);
          droppedHood.position.set(0, -0.055, -0.055);
          droppedHood.rotation.x = 0.48;
          head.add(droppedHood);
        } else {
          addHood(head, hoodMat, 0.185, 0.98);
        }
      }
      break;
    }
    case "hood":
    case "kerchief": {
      face(skin);
      if (look.outfit === "tide") {
        // Pirate admiral: windswept crimson bandana, flared navy/gold admiral collar cap, stitched sea-mask.
        const bandana = part(sphere(0.142), accent);
        bandana.scale.set(1.04, 0.92, 1.12);
        bandana.position.set(0, 0.045, -0.015);
        const brim = part(rbox(0.32, 0.065, 0.26, 0.018), cloth);
        brim.position.set(0, 0.115, 0.01);
        brim.rotation.x = -0.14;
        const goldRim = part(rbox(0.33, 0.018, 0.268, 0.006), new THREE.MeshStandardMaterial({ color: 0xd4a43e, metalness: 0.88, roughness: 0.25 }));
        goldRim.position.set(0, 0.145, 0.012);
        goldRim.rotation.x = -0.14;
        const mask = part(sphere(0.112), M.boot);
        mask.scale.set(1, 0.68, 0.92);
        mask.position.set(0, -0.055, 0.052);
        head.add(bandana, brim, goldRim, mask);
        glowEyes(0.125, 0.015, 0.042, 0.015);
        tails = new THREE.Group();
        tails.position.set(0, 0.01, -0.155);
        for (const s of [-1, 1]) {
          const tail = part(rbox(0.036, 0.012, 0.32, 0.004), accent);
          tail.position.set(s * 0.04, -0.02, -0.14);
          tail.rotation.set(-0.22, s * 0.28, s * 0.1);
          tails.add(tail);
        }
        head.add(tails);
      } else {
        const hood = part(sphere(0.15), cloth);
        hood.scale.set(1.05, 1.1, 1.08);
        hood.position.set(0, 0.03, -0.025);
        head.add(hood);
        const mask = part(sphere(0.11), look.head === "kerchief" ? accent : M.wrap);
        mask.scale.set(1, 0.65, 0.9);
        mask.position.set(0, -0.055, 0.05);
        head.add(mask);
        const visor = part(rbox(0.16, 0.035, 0.03, 0.012), M.iron);
        visor.position.set(0, 0.012, 0.115);
        head.add(visor);
        glowEyes(0.13, 0.012, 0.04, 0.014);
      }
      break;
    }
    case "helmet": {
      // Ox's horned samurai kabuto war-helm with bronze crescent horns, shikoro neck plates, and fanged iron menpo mask.
      const kabutoBronze = new THREE.MeshStandardMaterial({ color: 0xc28f34, metalness: 0.88, roughness: 0.24, side: THREE.DoubleSide });
      const kabutoIron = new THREE.MeshPhysicalMaterial({ color: 0x26282c, metalness: 0.72, roughness: 0.34, clearcoat: 0.4, side: THREE.DoubleSide });
      const kabutoCrimson = clothMat(0x7c1218);
      const dome = part(sphere(0.155), kabutoIron);
      dome.scale.set(1.06, 0.95, 1.1);
      dome.position.set(0, 0.065, -0.005);
      const peak = part(rbox(0.26, 0.035, 0.16, 0.012), kabutoBronze);
      peak.position.set(0, 0.065, 0.095);
      peak.rotation.x = 0.28;
      head.add(dome, peak);
      // Tiered shikoro neck-guard plates flaring down the back and sides.
      for (let i = 0; i < 3; i++) {
        const shikoroGeo = geo(`shikoro:${i}`, () => new THREE.CylinderGeometry(0.15 + i * 0.018, 0.17 + i * 0.02, 0.042, 18, 1, true, Math.PI * 0.25, Math.PI * 1.5));
        const shikoro = part(shikoroGeo, i === 0 ? kabutoBronze : kabutoIron);
        shikoro.position.set(0, 0.01 - i * 0.04, -0.02);
        shikoro.rotation.y = Math.PI;
        head.add(shikoro);
      }
      // Sweeping gold bull horns (kuwagata) + crimson brow crest.
      for (const s of [-1, 1]) {
        const hornBase = part(cyl(0.018, 0.03, 0.14, 12), kabutoBronze);
        hornBase.position.set(s * 0.08, 0.165, 0.115);
        hornBase.rotation.set(0.25, 0, -s * 0.65);
        const hornTip = part(cyl(0.004, 0.018, 0.16, 12), kabutoBronze);
        hornTip.position.set(s * 0.155, 0.265, 0.125);
        hornTip.rotation.set(0.42, 0, s * 0.18);
        head.add(hornBase, hornTip);
      }
      const maedate = part(rbox(0.04, 0.095, 0.025, 0.006), kabutoCrimson);
      maedate.position.set(0, 0.145, 0.145);
      head.add(maedate);
      // Fierce fanged iron menpo face guard & glowing ember slit eyes.
      const menpo = part(rbox(0.21, 0.14, 0.16, 0.03), M.iron);
      menpo.position.set(0, -0.03, 0.068);
      head.add(menpo);
      const slit = new THREE.Mesh(box(0.17, 0.022, 0.02), eyes);
      slit.position.set(0, 0.025, 0.152);
      head.add(slit);
      break;
    }
    case "monk": {
      face(skin);
      // Abbot Joshin's tall curved temple hat with bronze bell finial and prayer mark.
      const bellBronze = new THREE.MeshStandardMaterial({ color: 0xb58d3d, metalness: 0.88, roughness: 0.24 });
      const hat = part(cyl(0.045, 0.34, 0.16, 32), cloth);
      hat.position.y = 0.16;
      const finial = part(cyl(0.018, 0.038, 0.08, 16), bellBronze);
      finial.position.y = 0.26;
      const browMark = part(sphere(0.012), bellBronze);
      browMark.position.set(0, 0.045, 0.122);
      head.add(hat, finial, browMark);
      glowEyes(0.105, 0.014, 0.04, 0.015);
      break;
    }
    case "mask": {
      const skull = part(sphere(0.132), cloth);
      skull.scale.set(1.02, 1.1, 1.06);
      head.add(skull);
      // Sculpted porcelain Kitsune/Kabuki mask with pointed fox ears & crimson theatre stripes.
      const porcelain = new THREE.MeshPhysicalMaterial({ color: 0xe6e0d4, roughness: 0.24, clearcoat: 0.9 });
      const paint = new THREE.MeshStandardMaterial({ color: 0xb81024, roughness: 0.4 });
      const mask = part(sphere(0.122), porcelain);
      mask.scale.set(0.96, 1.18, 0.62);
      mask.position.z = 0.075;
      const snout = part(rbox(0.068, 0.075, 0.075, 0.025), porcelain);
      snout.position.set(0, -0.055, 0.13);
      snout.rotation.x = 0.28;
      head.add(mask, snout);
      for (const s of [-1, 1]) {
        const ear = part(geo("kitsuneEar", () => new THREE.ConeGeometry(0.036, 0.12, 8)), porcelain);
        ear.position.set(s * 0.072, 0.175, 0.065);
        ear.rotation.set(0.16, 0, -s * 0.25);
        const stripe = part(rbox(0.012, 0.085, 0.014, 0.003), paint);
        stripe.position.set(s * 0.055, -0.015, 0.145);
        stripe.rotation.z = s * 0.34;
        const brow = part(rbox(0.048, 0.012, 0.014, 0.003), paint);
        brow.position.set(s * 0.044, 0.058, 0.142);
        brow.rotation.z = -s * 0.22;
        head.add(ear, stripe, brow);
      }
      glowEyes(0.142, 0.028, 0.042, 0.014);
      tails = new THREE.Group();
      tails.position.set(0, 0.02, -0.14);
      for (const s of [-1, 1]) {
        const ribbon = part(rbox(0.03, 0.008, 0.42, 0.003), paint);
        ribbon.position.set(s * 0.035, -0.01, -0.19);
        ribbon.rotation.set(-0.18, s * 0.22, 0);
        tails.add(ribbon);
      }
      head.add(tails);
      break;
    }
    case "hair": {
      face(skin);
      const hairMat = new THREE.MeshPhysicalMaterial({ color: 0xd4cdc0, roughness: 0.55, sheen: 1, sheenColor: new THREE.Color(0xffffff), normalMap: charTex().fabric });
      const bandMat = clothMat(0x88161e);
      const hair = part(sphere(0.128), hairMat);
      hair.scale.set(1.02, 0.85, 1.06);
      hair.position.set(0, 0.055, -0.02);
      head.add(hair);
      const knot = part(cyl(0.028, 0.036, 0.095, 12), hairMat);
      knot.position.set(0, 0.165, -0.055);
      knot.rotation.x = -0.35;
      const headband = part(cyl(0.132, 0.132, 0.036, 24, true), bandMat);
      headband.scale.z = 1.08;
      headband.position.set(0, 0.055, -0.005);
      head.add(knot, headband);
      const beard = part(sphere(0.072), hairMat);
      beard.scale.set(0.95, 1.45, 0.68);
      beard.position.set(0, -0.12, 0.075);
      const stache = part(rbox(0.12, 0.024, 0.032, 0.01), hairMat);
      stache.position.set(0, -0.035, 0.118);
      head.add(beard, stache);
      realEyes(0.1, 0.012, 0.04, 0.014);
      break;
    }
    case "oni":
      face(skin);
      oniHead(head, accent as THREE.MeshStandardMaterial, eyes);
      break;
    case "human":
      humanHead(head, look, skin, person(look.seed ?? 1, look.accent));
      break;
    case "beanie":
      face(skin);
      beanie(head, accent as THREE.MeshStandardMaterial);
      realEyes(0.1, 0.012, 0.04, 0.014);
      break;
  }
  if (look.kasa && !look.cloak) {
    const hat = part(cyl(0.02, 0.44, 0.17, 40), new THREE.MeshPhysicalMaterial({ color: 0x6a5838, roughness: 0.9, normalMap: charTex().fabric, sheen: 0.4 }));
    hat.position.set(0, 0.16, 0.01);
    hat.rotation.x = 0.08;
    head.add(hat);
  }
  return tails;
}

// ---------- Characters ----------

export function buildRig(look: Look): Rig {
  const rig = look.beast ? buildBeast(look) : buildBody(look);
  const dynamic = new Set<THREE.Object3D>();
  if (rig.chest) dynamic.add(rig.chest);
  for (const w of [rig.weapon, rig.off]) {
    if (w?.laser) dynamic.add(w.laser);
    if (w?.weight) dynamic.add(w.weight);
  }
  for (const c of rig.capes) dynamic.add(c.mesh);
  bake(rig.root, dynamic);
  return rig;
}

/**
 * Merges the rigid parts under each bone into one mesh per material, so a fully kitted
 * character costs a few dozen draw calls instead of well over a hundred.
 */
function bake(root: THREE.Object3D, dynamic: Set<THREE.Object3D>) {
  const bones: THREE.Object3D[] = [];
  root.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh) bones.push(o);
  });
  for (const bone of bones) {
    const buckets = new Map<THREE.Material, THREE.Mesh[]>();
    for (const c of bone.children) {
      const m = c as THREE.Mesh;
      if (!m.isMesh || dynamic.has(m) || m.children.length || Array.isArray(m.material)) continue;
      const list = buckets.get(m.material) ?? [];
      list.push(m);
      buckets.set(m.material, list);
    }
    for (const [mat, list] of buckets) {
      if (list.length < 2) continue;
      const parts = list.map((m) => {
        m.updateMatrix();
        const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
        for (const name of Object.keys(g.attributes)) if (name !== "position" && name !== "normal" && name !== "uv") g.deleteAttribute(name);
        g.clearGroups();
        g.applyMatrix4(m.matrix);
        return g;
      });
      const merged = mergeGeometries(parts);
      parts.forEach((g) => g.dispose());
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = list.some((m) => m.castShadow);
      mesh.receiveShadow = true;
      mesh.userData.own = true;
      for (const m of list) bone.remove(m);
      bone.add(mesh);
    }
  }
}

function buildBody(look: Look): Rig {
  const M = mats();
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  root.scale.setScalar(look.scale);
  const b = look.bulk;
  const turtle = look.head === "turtle";
  const isRonin = look.outfit === "ronin";
  const human = look.head === "human";
  const seed = look.seed ?? 1;
  const who = human ? person(seed, look.accent) : null;
  const skin = skinMat(look.skin, turtle, isRonin);
  const cloth = clothMat(look.cloth);
  const accent = clothMat(look.accent);
  const eyes = new THREE.MeshStandardMaterial({ color: look.eyes, emissive: look.eyes, emissiveIntensity: look.eyeGlow, toneMapped: false });
  const limbMat = turtle ? skin : cloth;
  const pants = look.pants !== undefined ? clothMat(look.pants) : null;
  const legMat = pants ?? limbMat;
  const hipH = 0.95;

  const torso = new THREE.Group();
  body.add(torso);

  let chest: THREE.Object3D | null = null;
  if (human && who) {
    // Continuous sculpted human torso with natural hip-to-waist-to-shoulder profile.
    const torsoMesh = part(humanTorsoGeo(who.build), cloth);
    torsoMesh.scale.set(b, 1, b * 0.72);
    torso.add(torsoMesh);

    const pelvis = part(sphere(0.148), pants ?? cloth);
    pelvis.scale.set(1.06 * b, 0.56, 0.78 * b);
    pelvis.position.y = 0.015;
    torso.add(pelvis);

    const sternum = part(sphere(0.145), cloth);
    sternum.scale.set((who.build === "woman" ? 1.02 : 1.12) * b, 0.92, 0.52 * b);
    sternum.position.set(0, 0.4, 0.036 * b);
    torso.add(sternum);
    chest = sternum;

    // Jacket collar & lapels so every human reads as clothed rather than sculpted clay.
    const collar = part(cyl(0.072, 0.095, 0.055, 24, true), cloth);
    (collar.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    collar.position.y = 0.605;
    torso.add(collar);
    for (const s of [-1, 1]) {
      const lapel = part(rbox(0.036, 0.2, 0.018, 0.006), cloth);
      lapel.position.set(s * 0.056 * b, 0.46, 0.122 * b);
      lapel.rotation.set(-0.08, s * 0.18, s * 0.22);
      torso.add(lapel);
    }
  } else {
    // Pelvis, abdomen and a broad chest that narrows to the waist.
    const pelvis = part(sphere(0.16), turtle ? M.wrap : (pants ?? cloth));
    pelvis.scale.set(1.12 * b, 0.7, 0.85 * b);
    pelvis.position.y = 0.02;
    torso.add(pelvis);
    const abdomen = part(capsule(0.14, 0.12), turtle ? skin : cloth);
    abdomen.scale.set(b, 1, 0.82 * b);
    abdomen.position.y = 0.17;
    torso.add(abdomen);
    const chestSphere = part(sphere(0.2), turtle ? skin : cloth);
    chestSphere.scale.set(1.12 * b, 1.08, 0.72 * b);
    chestSphere.position.y = 0.4;
    torso.add(chestSphere);
    chest = chestSphere;
    // Trapezius slope from neck to shoulders.
    const traps = part(sphere(0.13), turtle ? skin : cloth);
    traps.scale.set(1.5 * b, 0.55, 0.7 * b);
    traps.position.set(0, 0.54, -0.02);
    torso.add(traps);
    if (!turtle) {
      const collar = part(cyl(0.085, 0.1, 0.07, 24, true), cloth);
      (collar.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
      collar.position.y = 0.6;
      torso.add(collar);
    }
  }

  if (look.outfit !== "ronin") {
    const belt = part(cyl((human ? 0.155 : 0.175) * b, (human ? 0.165 : 0.18) * b, 0.06, 28), turtle ? M.boot : leatherMat(0x2a2220));
    belt.scale.z = human ? 0.78 : 0.85;
    belt.position.y = 0.08;
    const buckle = part(rbox(0.052, 0.04, 0.018, 0.006), M.steelWrap);
    buckle.position.set(0, 0.08, (human ? 0.125 : 0.155) * b);
    torso.add(belt, buckle);
  }

  if (look.shell) {
    const st = isRonin ? roninShellTextures() : shellTextures();
    const carapace = new THREE.MeshPhysicalMaterial({
      color: isRonin ? 0xffffff : look.shell,
      map: st.map,
      normalMap: st.normal,
      normalScale: new THREE.Vector2(isRonin ? 1.25 : 0.8, isRonin ? 1.25 : 0.8),
      roughness: isRonin ? 0.58 : 0.65,
      metalness: isRonin ? 0.14 : 0,
      clearcoat: isRonin ? 0.24 : 0.14,
      clearcoatRoughness: 0.45,
    });
    const shell = part(sphere(0.308), carapace);
    shell.scale.set((isRonin ? 1.0 : 1.12) * b, isRonin ? 1.28 : 1.32, isRonin ? 0.62 : 0.64);
    shell.position.set(0, 0.34, -0.145);
    // Layered vertebral ridge scutes & costal ridges along the back carapace.
    const ridgeCount = isRonin ? 5 : 4;
    for (let i = 0; i < ridgeCount; i++) {
      const t = i / (ridgeCount - 1);
      const y = 0.15 + t * 0.41;
      const arch = Math.sin(((i + 0.5) / ridgeCount) * Math.PI);
      const ridge = part(rbox((isRonin ? 0.12 : 0.115) * b, isRonin ? 0.104 : 0.115, isRonin ? 0.095 : 0.095, 0.028), carapace);
      ridge.position.set(0, y, -0.252 - arch * 0.072);
      ridge.rotation.x = (t - 0.5) * -0.52;
      torso.add(ridge);
      for (const s of [-1, 1]) {
        const costal = part(rbox((isRonin ? 0.11 : 0.11) * b, 0.098, 0.068, 0.022), carapace);
        costal.position.set(s * ((isRonin ? 0.125 : 0.135) + arch * 0.032) * b, y, -0.212 - arch * 0.052);
        costal.rotation.set((t - 0.5) * -0.45, s * 0.44, s * 0.08);
        torso.add(costal);
      }
    }
    if (isRonin) {
      // Jagged armored marginal shell scutes ringing the outer rim.
      const rimCount = 12;
      for (let i = 0; i < rimCount; i++) {
        const ang = (i / rimCount) * Math.PI * 2;
        const sx = Math.sin(ang) * 0.295 * b;
        const sy = 0.34 + Math.cos(ang) * 0.365;
        const scute = part(rbox(0.072 * b, 0.082, 0.06, 0.016), carapace);
        scute.position.set(sx, sy, -0.075);
        scute.rotation.z = -ang;
        scute.rotation.x = 0.15;
        torso.add(scute);
      }
    }
    // Rim where shell meets plastron.
    const rim = part(geo("rim", () => new THREE.TorusGeometry(0.308, isRonin ? 0.026 : 0.028, 12, 40)), carapace);
    rim.scale.set((isRonin ? 1.0 : 1.12) * b, isRonin ? 1.28 : 1.32, 1);
    rim.position.set(0, 0.34, -0.055);
    const pt = isRonin ? roninPlastronTextures() : null;
    const plastronMat = new THREE.MeshPhysicalMaterial({
      color: isRonin ? 0xaba08a : 0xa49474,
      map: pt?.map ?? null,
      roughness: isRonin ? 0.62 : 0.66,
      normalMap: pt?.normal ?? st.normal,
      normalScale: new THREE.Vector2(isRonin ? 0.85 : 0.55, isRonin ? 0.85 : 0.55),
      clearcoat: isRonin ? 0.16 : 0.1,
    });
    const plastron = part(sphere(0.258), plastronMat);
    plastron.scale.set(0.94 * b, 1.18, 0.43);
    plastron.position.set(0, 0.3, 0.072);
    torso.add(shell, rim, plastron);
    // Upper pectoral plates + lower segmented abdominal scutes + center seam.
    for (const s of [-1, 1]) {
      const pec = part(rbox(0.132 * b, 0.124, 0.046, 0.016), plastronMat);
      pec.position.set(s * 0.076 * b, 0.425, 0.15);
      pec.rotation.y = s * 0.17;
      torso.add(pec);
    }
    for (let i = 0; i < 3; i++) {
      const plate = part(rbox((0.228 - i * 0.008) * b, 0.08, 0.042, 0.014), plastronMat);
      plate.position.set(0, 0.175 + i * 0.088, 0.16);
      torso.add(plate);
    }
    const seam = part(rbox(0.012, 0.38, 0.016, 0.003), M.wrap);
    seam.position.set(0, 0.32, 0.172);
    torso.add(seam);
    if (!isRonin) {
      const strap = part(rbox(0.05, 0.62, 0.02, 0.008), M.boot);
      strap.position.set(0, 0.32, 0.18);
      strap.rotation.z = 0.6;
      torso.add(strap);
    }
  }

  const faceSkin = turtle ? skin : skinMat(look.skin, false);
  const neck = part(human ? cyl(0.044, 0.056, 0.15, 18) : cyl(0.06, 0.075, 0.14, 18), faceSkin);
  neck.position.y = human ? 0.635 : 0.64;
  torso.add(neck);
  const head = new THREE.Group();
  head.position.y = human ? 0.77 : 0.79;
  torso.add(head);
  const tails = buildHead(head, look, faceSkin, cloth, accent, eyes);

  // Articulated shoulders, arms and sculpted hands.
  const shoulderX = human ? (who?.build === "woman" ? 0.195 : who?.build === "broad" ? 0.235 : 0.215) * b : (isRonin ? 0.268 : 0.25) * b;
  const shoulderR = new THREE.Group();
  shoulderR.position.set(-shoulderX, 0.525, 0);
  const shoulderL = new THREE.Group();
  shoulderL.position.set(shoulderX, 0.525, 0);
  torso.add(shoulderR, shoulderL);

  const armR = limb(shoulderR, 0, 0, (human ? 0.058 : isRonin ? 0.074 : 0.066) * b, 0.3, (human ? 0.048 : isRonin ? 0.062 : 0.056) * b, 0.27, limbMat, turtle ? skin : cloth);
  const armL = limb(shoulderL, 0, 0, (human ? 0.058 : isRonin ? 0.074 : 0.066) * b, 0.3, (human ? 0.048 : isRonin ? 0.062 : 0.056) * b, 0.27, limbMat, turtle ? skin : cloth);
  const handMat = turtle ? skin : human && look.outfit === "survivor" ? faceSkin : leatherMat(0x1e1a18);
  for (const [a, s] of [[armR, -1], [armL, 1]] as const) {
    const delt = part(sphere((human ? 0.07 : isRonin ? 0.096 : 0.085) * b), turtle ? skin : cloth);
    delt.scale.set(0.98, 0.94, 0.96);
    delt.position.set(0, -0.015, 0);
    a.upper.add(delt);
    const palm = part(rbox((human ? 0.054 : isRonin ? 0.076 : 0.068) * b, 0.084, 0.036, 0.014), handMat);
    palm.position.y = -0.042;
    const fingers = part(rbox((human ? 0.05 : isRonin ? 0.072 : 0.064) * b, 0.052, 0.04, 0.016), handMat);
    fingers.position.set(0, -0.09, 0.012);
    fingers.rotation.x = 0.48;
    const thumb = part(capsule(isRonin ? 0.015 : 0.012, 0.036), handMat);
    thumb.position.set(-s * 0.034 * b, -0.048, 0.02);
    thumb.rotation.z = s * 0.58;
    a.end.add(palm, fingers, thumb);
    if (!turtle) {
      const cuff = part(cyl(0.046 * b, 0.044 * b, 0.045, 18), cloth);
      cuff.position.y = 0.02;
      a.end.add(cuff);
    } else if (!isRonin) {
      const wrap = part(cyl(0.046 * b, 0.044 * b, 0.1, 18), M.wrap);
      wrap.position.y = 0.06;
      a.end.add(wrap);
    }
  }

  // Legs: thighs, knees, shins and boots/shoes.
  const hipX = human ? (who?.build === "woman" ? 0.098 : 0.105) * b : (isRonin ? 0.12 : 0.11) * b;
  const legR = limb(body, -hipX, 0, (human ? 0.08 : isRonin ? 0.096 : 0.088) * b, 0.46, (human ? 0.058 : isRonin ? 0.072 : 0.066) * b, 0.45, legMat, turtle ? skin : legMat);
  const legL = limb(body, hipX, 0, (human ? 0.08 : isRonin ? 0.096 : 0.088) * b, 0.46, (human ? 0.058 : isRonin ? 0.072 : 0.066) * b, 0.45, legMat, turtle ? skin : legMat);
  const clawMat = isRonin ? new THREE.MeshStandardMaterial({ color: 0x3b352d, roughness: 0.45 }) : M.wrap;
  for (const l of [legR, legL]) {
    if (turtle) {
      // Bare heavy two-toed clawed turtle foot emerging from the ankle & instep wraps.
      const footPad = part(rbox(0.104 * b, 0.054, 0.16, 0.024), skin);
      footPad.position.set(0, -0.032, 0.015);
      l.end.add(footPad);
      for (const ts of [-1, 1]) {
        const toe = part(capsule(0.026 * b, 0.076), skin);
        toe.rotation.set(Math.PI / 2, ts * 0.16, 0);
        toe.position.set(ts * 0.032 * b, -0.038, 0.108);
        const claw = part(capsule(0.011 * b, 0.022), clawMat);
        claw.rotation.set(Math.PI / 2, ts * 0.16, 0);
        claw.position.set(ts * 0.037 * b, -0.044, 0.16);
        l.end.add(toe, claw);
      }
    } else if (!isRonin) {
      const foot = part(rbox((human ? 0.092 : 0.1) * b, 0.065, 0.25, 0.026), M.boot);
      foot.position.set(0, -0.032, 0.055);
      const sole = part(rbox(0.098 * b, 0.018, 0.26, 0.006), M.wrap);
      sole.position.set(0, -0.062, 0.055);
      const shaft = part(cyl(0.06 * b, 0.055 * b, 0.17, 18), M.boot);
      shaft.position.y = 0.06;
      l.end.add(foot, sole, shaft);
    }
    if (turtle && look.outfit !== "ronin") {
      const pad = part(sphere(0.07 * b), M.boot);
      pad.scale.set(1, 0.9, 0.7);
      pad.position.set(0, -0.02, 0.04);
      l.lower.add(pad);
    }
  }

  // Articulated coat hem panels that track hip stride so walking legs never clip through coats.
  let coat: Rig["coat"] = undefined;
  if (look.skirt && look.skirt > 0) {
    const sl = look.skirt;
    const upperWaist = part(cyl(0.17 * b, 0.19 * b, 0.14, 24, true), cloth);
    (upperWaist.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    upperWaist.scale.z = 0.82;
    upperWaist.position.y = 0.04;
    torso.add(upperWaist);

    const panelGeo = geo(`coatSide:${b.toFixed(2)}:${sl.toFixed(2)}`, () => new THREE.CylinderGeometry(0.17 * b, 0.24 * b, sl, 14, 1, true, -Math.PI * 0.42, Math.PI * 0.84));
    const backGeo = geo(`coatBack:${b.toFixed(2)}:${sl.toFixed(2)}`, () => new THREE.CylinderGeometry(0.18 * b, 0.26 * b, sl, 16, 1, true, Math.PI * 0.65, Math.PI * 0.7));

    const L = new THREE.Group();
    L.position.set(0.02 * b, 0.06, 0);
    const flapL = part(panelGeo, cloth);
    flapL.rotation.y = Math.PI * 0.42;
    flapL.position.y = -sl / 2;
    L.add(flapL);

    const R = new THREE.Group();
    R.position.set(-0.02 * b, 0.06, 0);
    const flapR = part(panelGeo, cloth);
    flapR.rotation.y = -Math.PI * 0.42;
    flapR.position.y = -sl / 2;
    R.add(flapR);

    const back = new THREE.Group();
    back.position.set(0, 0.06, -0.01);
    const flapB = part(backGeo, cloth);
    flapB.position.y = -sl / 2;
    back.add(flapB);

    torso.add(L, R, back);
    coat = { L, R, back };
  }

  let weapon: GearParts | null = null;
  let arsenal: Rig["arsenal"] = undefined;
  const off = look.offGear ? buildGear(look.offGear, look.outfit) : null;
  if (off) armL.end.add(off.group);
  let sheath: Rig["sheath"] = null;
  let loin: Rig["loin"] = undefined;
  const extra: THREE.MeshStandardMaterial[] = clawMat !== M.wrap ? [clawMat] : [];
  const parts = { torso, armR, armL, legR, legL, b };

  if (look.outfit === "ronin") {
    const keys: HeroWeaponMountKey[] = ["katana", "bo", "nunchaku", "kusari"];
    const built: Partial<Record<HeroWeaponMountKey, GearParts>> = {};
    for (const k of keys) {
      const g = buildGear(k, "ronin");
      if (g) built[k] = g;
    }
    arsenal = built;
    const activeKey: HeroWeaponMountKey = (keys.includes(look.gear as HeroWeaponMountKey) ? look.gear : "katana") as HeroWeaponMountKey;
    weapon = built[activeKey] ?? null;
    const ronin = roninKit(parts, look.accent, look.gear, look.cloak);
    extra.push(...ronin.extra);
    loin = ronin.loin;
    sheath = { back: ronin.mounts[activeKey].dock, mounts: ronin.mounts };
    if (weapon) sheath.back.add(weapon.group);
  } else {
    weapon = buildGear(look.gear, look.outfit);
    if (weapon) armR.end.add(weapon.group);
    if (look.gear === "katana" && look.shell && weapon) {
      // Slung across the carapace: the hilt rises behind the right shoulder so the
      // right hand can draw it, the tip rests near the left hip.
      const back = new THREE.Group();
      const dir = new THREE.Vector3(0.45, -0.85, -0.25).normalize();
      back.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
      back.position.set(-0.15 * b, 0.62, -0.34).addScaledVector(dir, -0.15);
      const lacquer = new THREE.MeshPhysicalMaterial({ color: 0x120a0a, roughness: 0.25, clearcoat: 1 });
      const scabbard = part(rbox(0.036, 0.055, 0.84, 0.014), lacquer);
      scabbard.position.z = 0.15 + 0.42;
      const throat = part(cyl(0.032, 0.032, 0.04, 14), M.steelWrap);
      throat.rotation.x = Math.PI / 2;
      throat.position.z = 0.17;
      const chape = part(cyl(0.03, 0.022, 0.05, 14), M.steelWrap);
      chape.rotation.x = Math.PI / 2;
      chape.position.z = 0.99;
      back.add(scabbard, throat, chape);
      torso.add(back);
      sheath = { back };
      back.add(weapon.group);
    }
    if (look.outfit === "tactical") extra.push(...tacticalKit(parts, look.accent, look.gear !== "katana" && look.gear !== "crossbow", seed));
    else if (look.outfit === "survivor") extra.push(...survivorKit(parts, look.accent, seed, look.shirt));
    else if (look.outfit) extra.push(...bossKit(look.outfit, parts, look.accent));
  }

  const capes: Cape[] = [];
  if (look.cloak !== undefined) {
    const c = makeCape(CLOAK(b, seed), look.cloak);
    torso.add(c.cape.mesh);
    capes.push(c.cape);
    extra.push(c.mat);
  }
  if (look.cape !== undefined) {
    const c = makeCape(RAG(b, seed), look.cape, 0.45);
    torso.add(c.cape.mesh);
    capes.push(c.cape);
    extra.push(c.mat);
  }

  return {
    root,
    body,
    torso,
    head,
    armL,
    armR,
    legL,
    legR,
    hipH,
    look,
    mats: [skin, cloth, accent, ...(pants ? [pants] : []), ...extra],
    glow: [eyes],
    weapon,
    off,
    sheath,
    arsenal,
    tails,
    chest,
    shoulders: { L: shoulderL, R: shoulderR },
    coat,
    loin,
    cur: restPose(),
    yaw: null,
    capes,
    ph: { target: 0, off: 0 },
  };
}

/** A four-legged hound. Its front legs use the arm limbs and its back legs the leg limbs. */
function buildBeast(look: Look): Rig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  root.scale.setScalar(look.scale);
  const fur = new THREE.MeshPhysicalMaterial({ color: look.cloth, roughness: 0.9, normalMap: charTex().fabric, normalScale: new THREE.Vector2(1.2, 1.2), sheen: 1, sheenRoughness: 0.7, sheenColor: new THREE.Color(look.cloth).lerp(new THREE.Color(0xffffff), 0.5) });
  const eyes = new THREE.MeshStandardMaterial({ color: look.eyes, emissive: look.eyes, emissiveIntensity: look.eyeGlow, toneMapped: false });
  const torso = new THREE.Group();
  body.add(torso);
  const chest = part(sphere(0.2), fur);
  chest.scale.set(0.95, 1.05, 1.1);
  chest.position.set(0, 0.02, 0.22);
  const trunk = part(capsule(0.15, 0.4), fur);
  trunk.rotation.x = Math.PI / 2;
  trunk.position.set(0, 0.0, -0.05);
  torso.add(chest, trunk);
  const neck = part(capsule(0.08, 0.12), fur);
  neck.position.set(0, 0.12, 0.38);
  neck.rotation.x = 0.8;
  torso.add(neck);
  const head = new THREE.Group();
  head.position.set(0, 0.16, 0.47);
  torso.add(head);
  const skull = part(sphere(0.11), fur);
  skull.scale.set(1, 0.9, 1.1);
  const snout = part(rbox(0.09, 0.08, 0.17, 0.03), fur);
  snout.position.set(0, -0.03, 0.13);
  const nose = part(sphere(0.022), new THREE.MeshPhysicalMaterial({ color: 0x0a0a0a, roughness: 0.2, clearcoat: 1 }));
  nose.position.set(0, -0.005, 0.22);
  head.add(skull, snout, nose);
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(sphere(0.016), eyes);
    e.position.set(s * 0.05, 0.03, 0.09);
    const ear = part(geo("ear", () => new THREE.ConeGeometry(0.03, 0.09, 10)), fur);
    ear.position.set(s * 0.06, 0.11, -0.02);
    head.add(e, ear);
  }
  const tail = part(taper(0.03, 0.015, 0.3), fur);
  tail.position.set(0, 0.06, -0.38);
  tail.rotation.x = -2.2;
  torso.add(tail);
  const armR = limb(torso, -0.1, -0.05, 0.05, 0.22, 0.035, 0.22, fur);
  const armL = limb(torso, 0.1, -0.05, 0.05, 0.22, 0.035, 0.22, fur);
  armR.upper.position.z = armL.upper.position.z = 0.28;
  const legR = limb(torso, -0.1, -0.05, 0.06, 0.22, 0.035, 0.22, fur);
  const legL = limb(torso, 0.1, -0.05, 0.06, 0.22, 0.035, 0.22, fur);
  legR.upper.position.z = legL.upper.position.z = -0.25;
  return { root, body, torso, head, armL, armR, legL, legR, hipH: 0.5, look, mats: [fur], glow: [eyes], weapon: null, off: null, sheath: null, tails: null, chest: null, cur: restPose(), yaw: null, capes: [], ph: { target: 0, off: 0 } };
}

// ---------- Posing ----------

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

export function mixPose(a: Pose, b: Partial<Pose>, k: number): Pose {
  const out = {
    ...a,
    armR: [...a.armR] as Pose["armR"],
    armL: [...a.armL] as Pose["armL"],
    legR: [...a.legR] as Pose["legR"],
    legL: [...a.legL] as Pose["legL"],
  };
  for (const key of Object.keys(b) as (keyof Pose)[]) {
    const v = b[key];
    if (v === undefined) continue;
    if (Array.isArray(v)) {
      const arr = out[key] as number[];
      for (let i = 0; i < 3; i++) arr[i] = lerp(arr[i], v[i], k);
    } else (out[key] as number) = lerp(out[key] as number, v as number, k);
  }
  return out;
}

/** Eases the rig towards a target pose with hierarchical damping and applies it to the bones. */
export function applyPose(rig: Rig, target: Pose, dt: number, rate = 20) {
  const kLimb = 1 - Math.exp(-dt * rate);
  const kCore = 1 - Math.exp(-dt * Math.min(rate, 14));
  const p = rig.cur;

  p.armR[0] = lerp(p.armR[0], target.armR[0], kLimb);
  p.armR[1] = lerp(p.armR[1], target.armR[1], kLimb);
  p.armR[2] = lerp(p.armR[2], target.armR[2], kLimb);
  p.armL[0] = lerp(p.armL[0], target.armL[0], kLimb);
  p.armL[1] = lerp(p.armL[1], target.armL[1], kLimb);
  p.armL[2] = lerp(p.armL[2], target.armL[2], kLimb);
  p.wrist = lerp(p.wrist, target.wrist, kLimb);
  p.wristL = lerp(p.wristL, target.wristL, kLimb);
  p.legs = lerp(p.legs, target.legs, kLimb);
  p.legOv = lerp(p.legOv, target.legOv, kLimb);
  p.legR[0] = lerp(p.legR[0], target.legR[0], kLimb);
  p.legR[1] = lerp(p.legR[1], target.legR[1], kLimb);
  p.legR[2] = lerp(p.legR[2], target.legR[2], kLimb);
  p.legL[0] = lerp(p.legL[0], target.legL[0], kLimb);
  p.legL[1] = lerp(p.legL[1], target.legL[1], kLimb);
  p.legL[2] = lerp(p.legL[2], target.legL[2], kLimb);
  p.drop = lerp(p.drop, target.drop, kLimb);
  p.head = lerp(p.head, target.head, kLimb);
  p.gearA = lerp(p.gearA, target.gearA, kLimb);
  p.look = lerp(p.look, target.look, kLimb);
  p.breath = lerp(p.breath, target.breath, kLimb);

  // Weighty torso posture settles slightly slower than agile arm strikes for fluid follow-through.
  p.lean = lerp(p.lean, target.lean, kCore);
  p.twist = lerp(p.twist, target.twist, kCore);
  p.sway = lerp(p.sway, target.sway, kCore);
  p.bank = lerp(p.bank, target.bank, kCore);
  p.crouch = lerp(p.crouch, target.crouch, kCore);

  // A running stride follows the leg cycle smoothly; sudden stance shifts bleed away cleanly.
  const jump = Math.atan2(Math.sin(target.phase - rig.ph.target), Math.cos(target.phase - rig.ph.target));
  if (Math.abs(jump) > 0.6) rig.ph.off -= jump;
  rig.ph.target = target.phase;
  rig.ph.off *= Math.exp(-dt * 12);
  p.phase = target.phase + rig.ph.off;
  p.spin = target.spin;
  p.roll = Math.abs(target.roll - p.roll) > 1 ? target.roll : lerp(p.roll, target.roll, kLimb);
  const beast = !!rig.look.beast;
  // Subtle double-frequency run bounce (peaks over mid-stance, dips on wide stride).
  const strideBounce = beast ? 0 : (Math.abs(Math.cos(p.phase)) * 0.036 - 0.016) * p.legs * (1 - p.legOv);
  const bodyY = rig.hipH + p.drop + strideBounce - p.crouch * (beast ? 0.15 : 0.32);
  for (const c of rig.capes) c.update(dt, rig.root.position, rig.root.rotation.y, Math.sin(p.phase) * p.legs, p.lean + p.roll, bodyY);

  rig.body.position.y = bodyY;
  rig.body.position.x = p.sway;
  rig.body.rotation.set(p.roll, p.spin, p.bank);
  rig.torso.rotation.set(beast ? 0 : p.lean, beast ? 0 : p.twist, beast ? 0 : -p.sway * 1.15);
  // The head stays level: it counters the torso's lean and twist like a real neck.
  rig.head.rotation.set(p.head - (beast ? 0 : p.lean * 0.55), p.look - (beast ? 0 : p.twist * 0.5), beast ? 0 : p.sway * 1.4);
  if (rig.chest) rig.chest.scale.y = (rig.look.head === "human" ? 0.92 : 1.08) * (1 + p.breath * 0.025);

  const s = Math.sin(p.phase);
  const c = Math.cos(p.phase);
  if (beast) {
    const a = p.legs;
    rig.armR.upper.rotation.x = s * a - p.crouch * 0.4;
    rig.armL.upper.rotation.x = -s * a - p.crouch * 0.4;
    rig.legR.upper.rotation.x = -s * a + p.crouch * 0.5;
    rig.legL.upper.rotation.x = s * a + p.crouch * 0.5;
    for (const l of [rig.armR, rig.armL, rig.legR, rig.legL]) l.lower.rotation.x = 0.3 + Math.max(0, -l.upper.rotation.x) * 0.8;
    rig.head.rotation.x = p.head - p.crouch * 0.3;
    rig.torso.rotation.x = p.lean + Math.sin(p.phase * 2) * a * 0.05;
    return;
  }

  // Stride: the swing leg lifts its knee and plants heel first; the stance leg straightens and rolls to the toe.
  const a = p.legs;
  const bend = p.crouch;
  const gaitHipR = s * a * 0.84 - bend * 1.0 - p.lean * 0.3;
  const gaitHipL = -s * a * 0.84 - bend * 1.0 - p.lean * 0.3;
  const gaitKneeR = bend * 1.7 + Math.max(0, c) * a * 1.24 + a * 0.1;
  const gaitKneeL = bend * 1.7 + Math.max(0, -c) * a * 1.24 + a * 0.1;

  const ov = p.legOv;
  const finHipR = lerp(gaitHipR, p.legR[0], ov);
  const finHipL = lerp(gaitHipL, p.legL[0], ov);
  const finKneeR = lerp(gaitKneeR, p.legR[1], ov);
  const finKneeL = lerp(gaitKneeL, p.legL[1], ov);

  rig.legR.upper.rotation.set(finHipR, 0, lerp(-p.sway * 0.55, p.legR[2], ov));
  rig.legL.upper.rotation.set(finHipL, 0, lerp(-p.sway * 0.55, p.legL[2], ov));
  rig.legR.lower.rotation.x = finKneeR;
  rig.legL.lower.rotation.x = finKneeL;
  // Ankles keep the feet roughly flat to the street when grounded; pointed slightly during aerial parkour.
  const ankleKeep = lerp(0.85, 0.25, ov);
  rig.legR.end.rotation.x = -(finHipR + finKneeR) * ankleKeep + bend * 0.4 * (1 - ov) + Math.max(0, -s) * a * 0.25 * (1 - ov) + ov * 0.28;
  rig.legL.end.rotation.x = -(finHipL + finKneeL) * ankleKeep + bend * 0.4 * (1 - ov) + Math.max(0, s) * a * 0.25 * (1 - ov) + ov * 0.28;

  // Articulated coat hems sweep clear of striding legs.
  if (rig.coat) {
    rig.coat.R.rotation.x = Math.min(0.18, finHipR * 0.85) - a * 0.12 - bend * 0.45;
    rig.coat.L.rotation.x = Math.min(0.18, finHipL * 0.85) - a * 0.12 - bend * 0.45;
    rig.coat.R.rotation.z = -a * 0.08 - bend * 0.1;
    rig.coat.L.rotation.z = a * 0.08 + bend * 0.1;
    rig.coat.back.rotation.x = a * 0.28 + Math.abs(s) * a * 0.1 + Math.max(0, p.lean) * 0.3;
  }

  // Articulated Ronin loincloth flaps follow each leg's forward thigh lift & crouch.
  if (rig.loin) {
    const liftR = Math.max(0, -finHipR);
    const liftL = Math.max(0, -finHipL);
    const frontMax = Math.max(liftR, liftL);
    rig.loin.F.rotation.x = -0.16 - frontMax * 0.88 - bend * 0.36 - Math.max(0, p.lean) * 0.22;
    rig.loin.R.rotation.x = -0.17 - Math.max(liftR * 0.96, frontMax * 0.45) - bend * 0.36 - Math.max(0, p.lean) * 0.2;
    rig.loin.R.rotation.z = -0.06 - liftR * 0.12 - bend * 0.08;
    rig.loin.L.rotation.x = -0.17 - Math.max(liftL * 0.96, frontMax * 0.45) - bend * 0.36 - Math.max(0, p.lean) * 0.2;
    rig.loin.L.rotation.z = 0.06 + liftL * 0.12 + bend * 0.08;
    const kickBack = Math.max(0, finHipR, finHipL);
    rig.loin.B.rotation.x = 0.18 + kickBack * 0.85 + a * 0.14 + Math.max(0, p.lean) * 0.26;
  }

  // Subtle shoulder clavicle elevation when arms swing overhead.
  if (rig.shoulders) {
    rig.shoulders.R.position.y = 0.525 + Math.max(0, -p.armR[0] - 1.1) * 0.022;
    rig.shoulders.L.position.y = 0.525 + Math.max(0, -p.armL[0] - 1.1) * 0.022;
  }

  rig.armR.upper.rotation.set(p.armR[0], 0, -p.armR[1]);
  rig.armR.lower.rotation.x = p.armR[2];
  rig.armL.upper.rotation.set(p.armL[0], 0, p.armL[1]);
  rig.armL.lower.rotation.x = p.armL[2];
  rig.armR.end.rotation.x = p.wrist;
  rig.armL.end.rotation.x = p.wristL;

  const w = rig.weapon;
  const stowed = !!(w && rig.sheath && w.group.parent === rig.sheath.back);
  if (w?.swing) w.swing.rotation.x = stowed ? 0.08 : p.gearA;
  if (w?.chain && w.weight) {
    const len = stowed ? 0.35 : Math.max(0.35, p.gearA);
    w.chain.scale.y = len;
    w.weight.position.set(0, -len, 0);
  }
}

/** Puts the main weapon in the right hand, or back in its scabbard / mount. */
export function holdWeapon(rig: Rig, inHand: boolean) {
  const w = rig.weapon;
  if (!w || !rig.sheath) return;
  const to = inHand ? rig.armR.end : rig.sheath.back;
  if (w.group.parent === to) return;
  to.add(w.group);
  w.group.position.set(0, 0, 0);
  w.group.quaternion.identity();
}

/** Switches Ren's active weapon cleanly in-place without rebuilding the rig or resetting cloth momentum. */
export function switchHeroWeapon(rig: Rig, weapon: HeroWeaponMountKey, inHand: boolean) {
  if (!rig.arsenal || !rig.sheath?.mounts) return false;
  const next = rig.arsenal[weapon];
  if (!next) return false;
  if (rig.weapon && rig.weapon !== next) {
    rig.weapon.group.removeFromParent();
  }
  rig.look.gear = weapon;
  rig.weapon = next;
  rig.sheath.back = rig.sheath.mounts[weapon].dock;
  for (const key of ["katana", "bo", "nunchaku", "kusari"] as const) {
    rig.sheath.mounts[key].prop.visible = key !== weapon;
  }
  holdWeapon(rig, inHand);
  return true;
}

/** Turns a model smoothly towards a heading (radians), returning the eased yaw. */
export function easeYaw(rig: Rig, want: number, dt: number, rate: number) {
  if (rig.yaw === null || dt <= 0) {
    rig.yaw = rig.yaw ?? want;
    return { yaw: rig.yaw, turn: 0 };
  }
  const diff = Math.atan2(Math.sin(want - rig.yaw), Math.cos(want - rig.yaw));
  const step = diff * (1 - Math.exp(-dt * rate));
  rig.yaw += step;
  return { yaw: rig.yaw, turn: step / dt };
}

/** Frees a character's own materials (shared geometry and materials stay cached). */
export function disposeRig(rig: Rig) {
  for (const c of rig.capes) c.dispose();
  const keep = new Set<THREE.Material>(Object.values(mats()));
  const freeTree = (node: THREE.Object3D) => {
    node.traverse((o) => {
      if (o.userData.own) (o as THREE.Mesh).geometry.dispose();
      const m = (o as THREE.Mesh).material;
      if (m && !Array.isArray(m) && !keep.has(m)) m.dispose();
    });
  };
  freeTree(rig.root);
  if (rig.arsenal) {
    for (const gear of Object.values(rig.arsenal)) {
      if (gear && !gear.group.parent) freeTree(gear.group);
    }
  }
}

/** Hit flash: tints the body bright for an instant. */
export function setFlash(rig: Rig, k: number) {
  for (const m of rig.mats) {
    m.emissive.setRGB(k * 0.9, k * 0.85, k * 0.8);
  }
}
