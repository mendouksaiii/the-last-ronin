import * as THREE from "three";
import { Cape, type CapeSpec } from "./cloak";
import { capsule, clothMat, cyl, geo, leatherMat, mats, part, rbox, sphere, type Gear, type Limb } from "./rig";

// Clothing and kit layered over the base body:
// 1. roninKit: Ren's landing-page warrior gear (crossed chest harness with brass buckles,
//    buckled waist sash & tattered loincloth, crimson bicep bands, weathered cloth arm/leg wraps,
//    dark elbow/knee pads, and brotherhood weapons strapped to the carapace).
// 2. tacticalKit: Clan ninja/foot gear (horned oni hood, faceplate, chest webbing, pauldrons).
// 3. survivorKit: Layered civilian jackets, lapels, scarves, satchels and backpacks.

/** Black armour plates: lacquered, a little scuffed. */
const armorMat = () => new THREE.MeshPhysicalMaterial({ color: 0x18191d, roughness: 0.34, metalness: 0.42, clearcoat: 0.65, clearcoatRoughness: 0.4 });
/** Worn leather straps and pouches. */
const redKit = (color: number) => {
  const m = leatherMat(color);
  m.roughness = 0.6;
  return m;
};

/** A hood: a sculpted partial sphere open at the face, draped low at the back of the neck. */
export function addHood(head: THREE.Object3D, m: THREE.MeshStandardMaterial, r: number, open = 0.95) {
  m.side = THREE.DoubleSide;
  const g = geo(`hood2:${r}:${open}`, () => new THREE.SphereGeometry(r, 28, 18, Math.PI / 2 + open, Math.PI * 2 - open * 2, 0, Math.PI * 0.7));
  const hood = part(g, m);
  hood.scale.set(1.06, 1.16, 1.18);
  hood.position.set(0, 0.032, -0.028);
  head.add(hood);
  // Subtle pointed ronin hood crown.
  const peak = part(sphere(r * 0.42), m);
  peak.scale.set(0.95, 0.78, 1.38);
  peak.position.set(0, 0.03 + r * 0.94, -0.035);
  head.add(peak);
  return hood;
}

/** The clan's horned red hood and black faceplate with glowing eye slits. */
export function oniHead(head: THREE.Object3D, accent: THREE.MeshStandardMaterial, eyes: THREE.MeshStandardMaterial) {
  addHood(head, accent, 0.165, 0.9);
  const horn = geo("horn", () => new THREE.ConeGeometry(0.024, 0.11, 12));
  const hornMat = armorMat();
  for (const s of [-1, 1]) {
    const h = part(horn, hornMat);
    h.position.set(s * 0.085, 0.165, 0.01);
    h.rotation.set(-0.25, 0, -s * 0.45);
    head.add(h);
  }
  const plate = new THREE.MeshPhysicalMaterial({ color: 0x0b0b0d, roughness: 0.22, metalness: 0.5, clearcoat: 1, clearcoatRoughness: 0.15 });
  const mask = part(sphere(0.112), plate);
  mask.scale.set(0.95, 1.12, 0.74);
  mask.position.set(0, -0.005, 0.05);
  head.add(mask);
  const brow = part(rbox(0.16, 0.03, 0.04, 0.01), plate);
  brow.position.set(0, 0.04, 0.12);
  head.add(brow);
  const line = new THREE.MeshStandardMaterial({ color: 0x9a0c16, emissive: 0x5a0408, roughness: 0.4 });
  const mid = part(rbox(0.012, 0.075, 0.01, 0.003), line);
  mid.position.set(0, 0.075, 0.128);
  head.add(mid);
  for (const s of [-1, 1]) {
    const cheek = part(rbox(0.01, 0.065, 0.01, 0.003), line);
    cheek.position.set(s * 0.05, -0.035, 0.122);
    cheek.rotation.z = s * 0.4;
    const slit = new THREE.Mesh(rbox(0.048, 0.012, 0.012, 0.004), eyes);
    slit.position.set(s * 0.038, 0.016, 0.131);
    slit.rotation.z = -s * 0.22;
    head.add(cheek, slit);
  }
}

/** A knitted beanie for street survivors. */
export function beanie(head: THREE.Object3D, m: THREE.MeshStandardMaterial) {
  const cap = part(geo("beanie", () => new THREE.SphereGeometry(0.132, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5)), m);
  cap.scale.set(1, 1.1, 1.06);
  cap.position.y = 0.02;
  const brim = part(geo("brim", () => new THREE.TorusGeometry(0.124, 0.022, 10, 28)), m);
  brim.rotation.x = Math.PI / 2;
  brim.position.y = 0.03;
  head.add(cap, brim);
}

interface Body {
  torso: THREE.Object3D;
  armR: Limb;
  armL: Limb;
  legR: Limb;
  legL: Limb;
  b: number;
}

export type HeroWeaponMountKey = "katana" | "bo" | "nunchaku" | "kusari";

export interface HeroWeaponMount {
  dock: THREE.Group;
  prop: THREE.Group;
}

export interface RoninKitResult {
  extra: THREE.MeshStandardMaterial[];
  loin: { F: THREE.Group; L: THREE.Group; R: THREE.Group; B: THREE.Group };
  mounts: Record<HeroWeaponMountKey, HeroWeaponMount>;
}

/**
 * Ren's landing-page warrior kit: crossed leather chest & shoulder harness with brass buckles,
 * dark cloth waist sash with buckled belt and articulated tattered loincloth, crimson bicep bands,
 * weathered tan cloth forearm/hand/thigh/shin wrappings, dark elbow & knee pads,
 * and brotherhood weapons strapped cleanly across the carapace and hips.
 */
export function roninKit({ torso, armR, armL, legR, legL, b }: Body, accentColor: number, equipped: Gear = "katana", cloakColor?: number): RoninKitResult {
  const M = mats();
  const padMat = new THREE.MeshPhysicalMaterial({ color: 0x1c1e23, roughness: 0.46, metalness: 0.28, clearcoat: 0.2 });
  const wrapCloth = clothMat(0x7c7362);
  wrapCloth.normalScale.set(0.9, 0.9);
  const darkWrap = clothMat(0x18171a);
  const bandCloth = clothMat(accentColor);
  const leather = leatherMat(0x211813);
  const brass = new THREE.MeshStandardMaterial({ color: 0x9c7b43, metalness: 0.85, roughness: 0.36 });
  const chainIron = new THREE.MeshStandardMaterial({ color: 0x363a42, metalness: 0.9, roughness: 0.36 });
  const extra: THREE.MeshStandardMaterial[] = [padMat, wrapCloth, darkWrap, bandCloth, leather, brass, chainIron];

  if (cloakColor !== undefined) {
    // Folded charcoal Ronin cowl-collar draped over the top shell rim & traps into the cloak.
    const collarMat = clothMat(cloakColor);
    const collar = part(geo(`roninCollar:${b.toFixed(2)}`, () => new THREE.TorusGeometry(0.165, 0.056, 12, 28, Math.PI * 1.48)), collarMat);
    collar.rotation.set(Math.PI / 2 + 0.1, 0, Math.PI * 0.76);
    collar.scale.set(1.22 * b, 1.32, 0.94);
    collar.position.set(0, 0.72, -0.045);
    const collarFold = part(geo(`roninCollarFold:${b.toFixed(2)}`, () => new THREE.TorusGeometry(0.158, 0.04, 10, 24, Math.PI * 1.24)), collarMat);
    collarFold.rotation.set(Math.PI / 2 + 0.22, 0, Math.PI * 0.88);
    collarFold.scale.set(1.18 * b, 1.26, 0.88);
    collarFold.position.set(0, 0.695, -0.075);
    torso.add(collar, collarFold);
    extra.push(collarMat);
  }

  // 1. Crossed Oiled-Leather Chest & Shoulder Harness with Weathered Brass Buckles & Rivets.
  for (const side of [-1, 1]) {
    const chestStrap = part(rbox(0.052, 0.58, 0.02, 0.006), leather);
    chestStrap.position.set(0, 0.34, 0.176);
    chestStrap.rotation.z = side * 0.56;
    const shoulderArch = part(rbox(0.056, 0.17, 0.15, 0.012), leather);
    shoulderArch.position.set(side * 0.132 * b, 0.555, 0.02);
    shoulderArch.rotation.set(0.32, 0, -side * 0.2);
    const chestBuckle = part(rbox(0.064, 0.048, 0.026, 0.006), brass);
    chestBuckle.position.set(side * 0.074 * b, 0.435, 0.184);
    chestBuckle.rotation.z = -side * 0.48;
    const rivet = part(cyl(0.011, 0.011, 0.016, 10), brass);
    rivet.rotation.x = Math.PI / 2;
    rivet.position.set(side * 0.115 * b, 0.52, 0.11);
    const flankStrap = part(rbox(0.052, 0.044, 0.29, 0.008), leather);
    flankStrap.position.set(side * 0.222 * b, 0.22, -0.02);
    torso.add(chestStrap, shoulderArch, chestBuckle, rivet, flankStrap);
  }
  // Back shell harness cross-strap & lower shell cinch.
  const backStrap = part(rbox(0.4 * b, 0.048, 0.038, 0.01), leather);
  backStrap.position.set(0, 0.24, -0.325);
  const backDiag = part(rbox(0.052, 0.64, 0.026, 0.008), leather);
  backDiag.position.set(0, 0.36, -0.35);
  backDiag.rotation.z = 0.52;
  torso.add(backStrap, backDiag);

  // 2. Layered Charcoal Waist Sash, Buckled Leather Belt & Shredded Ragged Loincloth.
  const sash = part(cyl(0.188 * b, 0.204 * b, 0.13, 28), darkWrap);
  sash.scale.z = 0.88;
  sash.position.y = 0.078;
  const sashKnot = part(sphere(0.055), darkWrap);
  sashKnot.scale.set(1.28, 0.88, 0.88);
  sashKnot.position.set(-0.018, 0.07, 0.172 * b);
  const waistBelt = part(cyl(0.194 * b, 0.198 * b, 0.054, 28), leather);
  waistBelt.scale.z = 0.9;
  waistBelt.position.y = 0.072;
  const beltBuckle = part(rbox(0.072, 0.062, 0.028, 0.008), brass);
  beltBuckle.position.set(0.058 * b, 0.074, 0.178 * b);
  beltBuckle.rotation.y = 0.28;
  torso.add(sash, sashKnot, waistBelt, beltBuckle);

  // Articulated front, side-front & back ragged loincloth strips with forked tattered tips.
  const makeStrip = (w: number, h: number, zRoll = 0) => {
    const grp = new THREE.Group();
    const flap = part(rbox(w, h, 0.014, 0.004), darkWrap);
    flap.position.set(0, -h * 0.5, 0);
    flap.rotation.z = zRoll;
    const tipA = part(rbox(w * 0.42, 0.085, 0.012, 0.003), darkWrap);
    tipA.position.set(zRoll * 0.15 - w * 0.2, -h - 0.032, 0.004);
    tipA.rotation.z = zRoll * 1.4 - 0.14;
    const tipB = part(rbox(w * 0.36, 0.065, 0.012, 0.003), darkWrap);
    tipB.position.set(zRoll * 0.15 + w * 0.22, -h - 0.02, 0.004);
    tipB.rotation.z = zRoll * 1.4 + 0.18;
    grp.add(flap, tipA, tipB);
    return grp;
  };
  const loinF = makeStrip(0.09, 0.26, -0.05);
  loinF.position.set(0, 0.06, 0.16 * b);
  const loinL = makeStrip(0.062, 0.24, 0.08);
  loinL.position.set(0.052 * b, 0.06, 0.15 * b);
  const loinR = makeStrip(0.06, 0.22, -0.08);
  loinR.position.set(-0.052 * b, 0.06, 0.15 * b);
  const loinB = new THREE.Group();
  loinB.position.set(0, 0.06, -0.16 * b);
  for (const [bx, bw, bh, bz] of [
    [0, 0.1, 0.25, 0],
    [-0.056 * b, 0.06, 0.21, 0.008],
    [0.056 * b, 0.06, 0.21, 0.008],
  ] as const) {
    const strip = makeStrip(bw, bh, bx > 0 ? 0.06 : bx < 0 ? -0.06 : 0.03);
    strip.position.set(bx, 0, bz);
    loinB.add(strip);
  }
  torso.add(loinF, loinL, loinR, loinB);
  const loin = { F: loinF, L: loinL, R: loinR, B: loinB };

  // 3. Arms: Crimson Bicep Bands, Dark Slate Elbow Pads, Layered Bandage Forearm & Knuckle Wraps.
  for (const [arm, side] of [[armR, -1], [armL, 1]] as const) {
    // Tight crimson cloth band around muscular upper arm (scarred shoulders/delts stay exposed).
    const bicepBand = part(cyl(0.078 * b, 0.074 * b, 0.074, 18), bandCloth);
    bicepBand.position.y = -0.132;
    const bicepFold = part(geo(`bfold:${b.toFixed(2)}`, () => new THREE.TorusGeometry(0.076 * b, 0.012, 8, 20)), bandCloth);
    bicepFold.rotation.x = Math.PI / 2;
    bicepFold.position.y = -0.11;
    const bandTail = part(rbox(0.022, 0.065, 0.008, 0.002), bandCloth);
    bandTail.position.set(side * 0.074 * b, -0.175, -0.018);
    bandTail.rotation.z = side * 0.18;
    arm.upper.add(bicepBand, bicepFold, bandTail);

    // Dark contoured elbow pad on back of joint + strap.
    const elbowPad = part(sphere(0.062 * b), padMat);
    elbowPad.scale.set(0.98, 1.08, 0.68);
    elbowPad.position.set(0, -0.01, -0.045 * b);
    arm.lower.add(elbowPad);

    // Layered weathered bandage forearm wraps from mid-forearm down to wrist with spiral folds.
    const forearmWrap = part(cyl(0.064 * b, 0.052 * b, 0.165, 18), wrapCloth);
    forearmWrap.position.y = -0.188;
    const wrapTab = part(rbox(0.02, 0.068, 0.008, 0.002), wrapCloth);
    wrapTab.position.set(side * 0.056 * b, -0.135, -0.018);
    wrapTab.rotation.z = side * 0.24;
    arm.lower.add(forearmWrap, wrapTab);
    for (let r = 0; r < 4; r++) {
      const ring = part(
        geo(`awrap:${b.toFixed(2)}:${r}`, () => new THREE.TorusGeometry((0.06 - r * 0.0032) * b, 0.0095, 7, 18)),
        wrapCloth,
      );
      ring.rotation.x = Math.PI / 2 + (r % 2 ? 0.11 : -0.11);
      ring.position.y = -0.12 - r * 0.042;
      arm.lower.add(ring);
    }

    // Wrist/knuckle bandage wrap over palm leaving muscular turtle fingers & thumb bare.
    const wristCuff = part(cyl(0.051 * b, 0.05 * b, 0.055, 16), wrapCloth);
    wristCuff.position.y = 0.012;
    const palmWrap = part(rbox(0.08 * b, 0.074, 0.042, 0.015), wrapCloth);
    palmWrap.position.set(side * 0.002, -0.04, 0.002);
    arm.end.add(wristCuff, palmWrap);
  }

  // 4. Legs: Thigh Wraps, Dark Iron Knee Pads, Shin/Ankle/Instep Cloth Wraps.
  for (const [leg, side] of [[legR, -1], [legL, 1]] as const) {
    const thighWrap = part(cyl(0.1 * b, 0.094 * b, 0.14, 18), wrapCloth);
    thighWrap.position.y = -0.22;
    const thighStrap = part(cyl(0.102 * b, 0.102 * b, 0.026, 18), leather);
    thighStrap.position.y = -0.175;
    leg.upper.add(thighWrap, thighStrap);
    if (side === -1) {
      const pouch = part(rbox(0.046, 0.1, 0.072, 0.012), leather);
      pouch.position.set(-0.094 * b, -0.22, 0);
      leg.upper.add(pouch);
    }

    // Dark contoured knee pad with dual leather backing straps.
    const kneePad = part(sphere(0.08 * b), padMat);
    kneePad.scale.set(1.04, 1.12, 0.72);
    kneePad.position.set(0, -0.02, 0.052);
    const kneeStrap = part(cyl(0.078 * b, 0.076 * b, 0.04, 18), leather);
    kneeStrap.position.y = -0.025;
    leg.lower.add(kneePad, kneeStrap);

    // Layered dirty cloth wraps on lower shin, ankle & top instep of the clawed foot.
    const shinWrap = part(cyl(0.072 * b, 0.06 * b, 0.23, 18), wrapCloth);
    shinWrap.position.y = -0.338;
    const shinTab = part(rbox(0.022, 0.075, 0.009, 0.002), wrapCloth);
    shinTab.position.set(side * 0.068 * b, -0.245, -0.02);
    shinTab.rotation.z = side * 0.22;
    leg.lower.add(shinWrap, shinTab);
    for (let r = 0; r < 4; r++) {
      const ring = part(
        geo(`lwrap:${b.toFixed(2)}:${r}`, () => new THREE.TorusGeometry((0.069 - r * 0.0032) * b, 0.0105, 7, 18)),
        wrapCloth,
      );
      ring.rotation.x = Math.PI / 2 + (r % 2 ? -0.09 : 0.09);
      ring.position.y = -0.238 - r * 0.056;
      leg.lower.add(ring);
    }
    const ankleWrap = part(cyl(0.06 * b, 0.064 * b, 0.08, 16), wrapCloth);
    ankleWrap.position.set(0, 0.012, 0.004);
    const instepWrap = part(rbox(0.106 * b, 0.044, 0.11, 0.02), wrapCloth);
    instepWrap.position.set(0, -0.022, 0.036);
    instepWrap.rotation.x = 0.18;
    leg.end.add(ankleWrap, instepWrap);
  }

  // 5. Carried Brotherhood Weapons & Heavy Forged Iron Chain on Carapace & Hips.
  // Heavy forged gunmetal chain draped boldly across the upper carapace shoulder & down to the waist.
  const linkGeo = geo("roninChainLink2", () => new THREE.TorusGeometry(0.027, 0.009, 7, 14));
  const linkCount = 14;
  for (let i = 0; i < linkCount; i++) {
    const t = i / (linkCount - 1);
    const link = part(linkGeo, chainIron);
    const lx = (-0.07 + t * 0.36) * b;
    const ly = 0.695 - Math.pow(t, 1.32) * 0.63;
    const lz = -0.265 - Math.sin(t * Math.PI) * 0.145;
    link.position.set(lx, ly, lz);
    link.rotation.set(0.5 + t * 0.8, i % 2 ? 0.35 : 1.45, -0.35);
    torso.add(link);
  }
  // Hanging hip chain swag near left-rear waist.
  for (let i = 0; i < 4; i++) {
    const hipLink = part(linkGeo, chainIron);
    hipLink.scale.setScalar(0.82);
    hipLink.position.set((0.23 - i * 0.018) * b, 0.08 - i * 0.036, -0.15 - i * 0.01);
    hipLink.rotation.set(0.3, i % 2 ? 0.2 : 1.4, 0.25);
    torso.add(hipLink);
  }

  // A. Katana Scabbard + Live Dock (top-right shoulder -> bottom-left hip).
  const katanaMount = new THREE.Group();
  const dir = new THREE.Vector3(0.45, -0.85, -0.25).normalize();
  katanaMount.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
  katanaMount.position.set(-0.16 * b, 0.63, -0.37).addScaledVector(dir, -0.15);
  const lacquer = new THREE.MeshPhysicalMaterial({ color: 0x120a0a, roughness: 0.25, clearcoat: 1 });
  extra.push(lacquer);
  const scabbard = part(rbox(0.036, 0.055, 0.84, 0.014), lacquer);
  scabbard.position.z = 0.57;
  const throat = part(cyl(0.032, 0.032, 0.04, 14), M.steelWrap);
  throat.rotation.x = Math.PI / 2;
  throat.position.z = 0.17;
  const chape = part(cyl(0.03, 0.022, 0.05, 14), M.steelWrap);
  chape.rotation.x = Math.PI / 2;
  chape.position.z = 0.99;
  katanaMount.add(scabbard, throat, chape);
  const katanaProp = new THREE.Group();
  const tsuba = part(cyl(0.044, 0.044, 0.012, 16), M.steelWrap);
  tsuba.rotation.x = Math.PI / 2;
  tsuba.position.z = 0.14;
  const kGrip = part(rbox(0.03, 0.034, 0.25, 0.01), darkWrap);
  kGrip.position.z = 0.01;
  katanaProp.add(tsuba, kGrip);
  katanaProp.visible = equipped !== "katana";
  const katanaDock = new THREE.Group();
  katanaMount.add(katanaProp, katanaDock);
  torso.add(katanaMount);

  // B. Long oak Bo Staff mount angled cleanly behind left shoulder -> right hip (forms an X with katana).
  const boMount = new THREE.Group();
  boMount.position.set(0.15 * b, 0.35, -0.38);
  boMount.rotation.set(-0.04, 0, -0.26);
  const boLoop = part(rbox(0.068, 0.055, 0.068, 0.012), leather);
  boMount.add(boLoop);
  const boProp = new THREE.Group();
  const staff = part(cyl(0.021, 0.021, 1.62, 12), M.wood);
  const topCap = part(cyl(0.024, 0.024, 0.08, 12), M.iron);
  topCap.position.y = 0.79;
  const botCap = part(cyl(0.024, 0.024, 0.08, 12), M.iron);
  botCap.position.y = -0.79;
  const boGrip = part(cyl(0.023, 0.023, 0.24, 12), darkWrap);
  boProp.add(staff, topCap, botCap, boGrip);
  boProp.visible = equipped !== "bo";
  const boDock = new THREE.Group();
  boDock.rotation.z = Math.PI / 2;
  boDock.position.y = 0.26;
  boDock.scale.setScalar(0.88);
  boMount.add(boProp, boDock);
  torso.add(boMount);

  // C. Hanging Nunchaku off the left-rear waist harness (visible outside cloak edge).
  const nunMount = new THREE.Group();
  nunMount.position.set(0.24 * b, 0.11, -0.13);
  nunMount.rotation.set(0.08, 0.28, -0.06);
  const nunRing = part(geo("nunChain", () => new THREE.TorusGeometry(0.025, 0.005, 6, 12)), chainIron);
  nunRing.position.set(0, -0.02, 0);
  nunMount.add(nunRing);
  const nunProp = new THREE.Group();
  const stickA = part(cyl(0.017, 0.019, 0.28, 10), M.wood);
  stickA.position.set(-0.026, -0.18, 0);
  stickA.rotation.z = -0.08;
  const stickB = part(cyl(0.017, 0.019, 0.28, 10), M.wood);
  stickB.position.set(0.026, -0.22, -0.015);
  stickB.rotation.z = 0.07;
  nunProp.add(stickA, stickB);
  nunProp.visible = equipped !== "nunchaku";
  const nunDock = new THREE.Group();
  nunDock.rotation.x = Math.PI / 2;
  nunDock.position.set(0, -0.04, 0);
  nunDock.scale.setScalar(0.9);
  nunMount.add(nunProp, nunDock);
  torso.add(nunMount);

  // D. Coiled Kusari-fundo clipped cleanly at the right-rear waist harness.
  const kusMount = new THREE.Group();
  kusMount.position.set(-0.23 * b, 0.11, -0.13);
  kusMount.rotation.set(0.08, -0.28, 0.06);
  const kusRing = part(geo("kusRing", () => new THREE.TorusGeometry(0.022, 0.005, 6, 12)), chainIron);
  kusRing.position.set(0, -0.02, 0);
  kusMount.add(kusRing);
  const kusProp = new THREE.Group();
  const kusCoil = part(geo("kusPropCoil", () => new THREE.TorusGeometry(0.042, 0.01, 8, 18)), M.iron);
  kusCoil.rotation.y = Math.PI / 2;
  kusCoil.position.y = -0.05;
  const kusDrop = part(cyl(0.006, 0.006, 0.22, 6), M.iron);
  kusDrop.position.y = -0.16;
  const kusWeight = part(rbox(0.055, 0.085, 0.055, 0.012), M.iron);
  kusWeight.position.y = -0.27;
  kusProp.add(kusCoil, kusDrop, kusWeight);
  kusProp.visible = equipped !== "kusari";
  const kusDock = new THREE.Group();
  kusDock.position.set(0, -0.04, 0);
  kusDock.scale.setScalar(0.72);
  kusMount.add(kusProp, kusDock);
  torso.add(kusMount);

  return {
    extra,
    loin,
    mounts: {
      katana: { dock: katanaDock, prop: katanaProp },
      bo: { dock: boDock, prop: boProp },
      nunchaku: { dock: nunDock, prop: nunProp },
      kusari: { dock: kusDock, prop: kusProp },
    },
  };
}

/** Tactical gear of the clan, after the concept art: black fatigues with red kit. */
export function tacticalKit({ torso, armR, armL, legR, legL, b }: Body, accentColor: number, swordOnBack: boolean, seed: number) {
  const M = mats();
  const armor = armorMat();
  const red = redKit(accentColor);
  const black = leatherMat(0x141416);
  const scarfMat = clothMat(0x22252b);

  const scarf = part(geo("scarf", () => new THREE.TorusGeometry(0.1, 0.05, 12, 28)), scarfMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.scale.set(1.15 * b, 1, 1.4);
  scarf.position.set(0, 0.62, 0.0);
  const drape = part(sphere(0.075), scarfMat);
  drape.scale.set(1.4, 0.9, 0.7);
  drape.position.set(0, 0.57, 0.12 * b);
  torso.add(scarf, drape);

  const panel = part(rbox(0.3 * b, 0.14, 0.04, 0.012), black);
  panel.position.set(0, 0.29, 0.125 * b);
  torso.add(panel);
  for (let i = 0; i < 4; i++) {
    const x = (-0.105 + i * 0.07) * b;
    const pouch = part(rbox(0.058 * b, 0.11, 0.05, 0.012), red);
    pouch.position.set(x, 0.28, 0.155 * b);
    const flap = part(rbox(0.06 * b, 0.03, 0.054, 0.008), red);
    flap.position.set(x, 0.33, 0.157 * b);
    torso.add(pouch, flap);
  }
  for (const [z, rot] of [[0.165, -0.62], [-0.165, 0.62]] as const) {
    const strap = part(rbox(0.045, 0.66, 0.018, 0.006), red);
    strap.position.set(0.01, 0.4, z * b);
    strap.rotation.z = rot;
    torso.add(strap);
  }
  const buckle = part(rbox(0.05, 0.04, 0.02, 0.005), M.steelWrap);
  buckle.position.set(-0.05, 0.47, 0.18 * b);
  buckle.rotation.z = -0.62;
  torso.add(buckle);
  const hipPouch = part(rbox(0.06, 0.08, 0.05, 0.012), red);
  hipPouch.position.set(0.17 * b, 0.05, 0.05);
  torso.add(hipPouch);

  const pack = part(rbox(0.26 * b, 0.3, 0.12, 0.03), black);
  pack.position.set(0, 0.36, -0.15 * b - 0.05);
  const packStrap = part(rbox(0.27 * b, 0.03, 0.125, 0.006), red);
  packStrap.position.set(0, 0.42, -0.15 * b - 0.05);
  torso.add(pack, packStrap);
  if (swordOnBack) {
    const sword = new THREE.Group();
    sword.position.set(0.02, 0.38, -0.15 * b - 0.135);
    sword.rotation.z = 0.55 + ((seed % 5) - 2) * 0.03;
    const sheath = part(rbox(0.038, 0.78, 0.03, 0.012), new THREE.MeshPhysicalMaterial({ color: 0x0c0c0e, roughness: 0.25, clearcoat: 1 }));
    sheath.position.y = -0.05;
    const tsuba = part(cyl(0.04, 0.04, 0.012, 18), M.iron);
    tsuba.position.y = 0.35;
    const grip = part(cyl(0.017, 0.017, 0.24, 12), red);
    grip.position.y = 0.48;
    const pommel = part(sphere(0.02), M.iron);
    pommel.position.y = 0.61;
    sword.add(sheath, tsuba, grip, pommel);
    torso.add(sword);
  }

  for (const a of [armR, armL]) {
    const p1 = part(sphere(0.1 * b), armor);
    p1.scale.set(1.15, 0.72, 1.15);
    p1.position.y = 0.02;
    const p2 = part(sphere(0.092 * b), armor);
    p2.scale.set(1.1, 0.55, 1.1);
    p2.position.y = -0.05;
    const band = part(cyl(0.074 * b, 0.074 * b, 0.045, 20), red);
    band.position.y = -0.14;
    a.upper.add(p1, p2, band);
    const guard = part(rbox(0.078 * b, 0.17, 0.08 * b, 0.025), armor);
    guard.position.y = -0.13;
    a.lower.add(guard);
  }

  const holster = part(rbox(0.05, 0.17, 0.1, 0.015), black);
  holster.position.set(-0.09 * b, -0.22, 0);
  const thighStrap = part(cyl(0.094 * b, 0.092 * b, 0.03, 20), red);
  thighStrap.position.y = -0.2;
  legR.upper.add(holster, thighStrap);
  const cargo = part(rbox(0.04, 0.13, 0.11, 0.015), black);
  cargo.position.set(0.092 * b, -0.24, 0);
  legL.upper.add(cargo);
  for (const l of [legR, legL]) {
    const pad = part(sphere(0.07 * b), armor);
    pad.scale.set(1, 0.95, 0.7);
    pad.position.set(0, -0.02, 0.045);
    l.lower.add(pad);
    const trim = part(cyl(0.069 * b, 0.069 * b, 0.025, 20), red);
    trim.position.y = 0.14;
    const sole = part(rbox(0.105 * b, 0.022, 0.27, 0.008), red);
    sole.position.set(0, -0.07, 0.06);
    l.end.add(trim, sole);
  }
  return [armor, red, black, scarfMat];
}

/** Layered street clothes for human civilians & quest givers: jacket lapels, shirt, scarf, satchel or pack. */
export function survivorKit({ torso, b }: Body, scarfColor: number, seed: number, shirtColor = 0xc8c0b4) {
  const out: THREE.MeshStandardMaterial[] = [];
  const shirtMat = clothMat(shirtColor);
  out.push(shirtMat);

  // Inner shirt/sweater chest V-panel & collar lapels so jackets read as real layered clothing.
  const innerChest = part(rbox(0.1 * b, 0.28, 0.04, 0.015), shirtMat);
  innerChest.position.set(0, 0.44, 0.108 * b);
  torso.add(innerChest);

  if (seed % 2 === 0) {
    const scarfMat = clothMat(scarfColor);
    const scarf = part(geo("scarfThin", () => new THREE.TorusGeometry(0.082, 0.032, 12, 28)), scarfMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.scale.set(1.05 * b, 1, 1.28);
    scarf.position.set(0, 0.625, 0.006);
    const tail = part(rbox(0.055, 0.23, 0.02, 0.008), scarfMat);
    tail.position.set(0.045, 0.49, 0.14 * b);
    tail.rotation.z = 0.08;
    torso.add(scarf, tail);
    out.push(scarfMat);
  }

  const bag = Math.floor(seed / 5) % 3;
  if (bag === 0) {
    const packMat = leatherMat(0x4a3a2a);
    const pack = part(rbox(0.24 * b, 0.28, 0.12, 0.035), packMat);
    pack.position.set(0, 0.37, -0.14 * b - 0.05);
    const rollMat = clothMat(0x5a5040);
    const roll = part(capsule(0.048, 0.2), rollMat);
    roll.rotation.z = Math.PI / 2;
    roll.position.set(0, 0.55, -0.14 * b - 0.05);
    torso.add(pack, roll);
    out.push(packMat, rollMat);
  } else if (bag === 1) {
    const bagMat = leatherMat(0x3a2c22);
    const strap = part(rbox(0.032, 0.6, 0.015, 0.005), bagMat);
    strap.position.set(0, 0.32, 0.135 * b);
    strap.rotation.z = -0.6;
    const satchel = part(rbox(0.21, 0.16, 0.07, 0.02), bagMat);
    satchel.position.set(0.19 * b, 0.03, 0.05);
    torso.add(strap, satchel);
    out.push(bagMat);
  }
  return out;
}

/** Custom composite armor, robes, and signature silhouettes for the five generals. */
export function bossKit(style: "ox" | "bell" | "tide" | "mask" | "genryu", { torso, armR, armL, legR, legL, b }: Body, accentColor: number) {
  const M = mats();
  const extra: THREE.MeshStandardMaterial[] = [];

  switch (style) {
    case "ox": {
      // Heavy iron samurai chest do, tiered bronze-trimmed o-sode pauldrons, giant shimenawa rope belt, spiked gauntlets.
      const ironPlate = new THREE.MeshPhysicalMaterial({ color: 0x1e2024, roughness: 0.34, metalness: 0.65, clearcoat: 0.45 });
      const bronze = new THREE.MeshStandardMaterial({ color: 0xb88632, metalness: 0.88, roughness: 0.28 });
      const crimson = clothMat(0x7c1218);
      const hemp = new THREE.MeshStandardMaterial({ color: 0x9e8c66, roughness: 0.9 });
      extra.push(ironPlate, bronze, crimson, hemp);

      // Layered iron cuirass plates + central bull crest medallion.
      const chestPlate = part(rbox(0.42 * b, 0.34, 0.28 * b, 0.045), ironPlate);
      chestPlate.position.set(0, 0.37, 0.02);
      const collarRim = part(rbox(0.32 * b, 0.055, 0.24 * b, 0.02), bronze);
      collarRim.position.set(0, 0.54, 0.03);
      const bullPlate = part(cyl(0.065, 0.065, 0.03, 18), bronze);
      bullPlate.rotation.x = Math.PI / 2;
      bullPlate.position.set(0, 0.41, 0.165 * b);
      torso.add(chestPlate, collarRim, bullPlate);
      for (let i = 0; i < 3; i++) {
        const lame = part(rbox((0.39 - i * 0.02) * b, 0.068, 0.26 * b, 0.02), ironPlate);
        lame.position.set(0, 0.18 + i * 0.075, 0.025);
        const trim = part(rbox((0.4 - i * 0.02) * b, 0.014, 0.265 * b, 0.004), bronze);
        trim.position.set(0, 0.15 + i * 0.075, 0.026);
        torso.add(lame, trim);
      }

      // Towering braided shimenawa rope belt with crimson waist cords.
      const ropeRing = part(geo(`oxRope:${b.toFixed(2)}`, () => new THREE.TorusGeometry(0.195 * b, 0.042, 10, 24)), hemp);
      ropeRing.rotation.x = Math.PI / 2;
      ropeRing.scale.z = 0.86;
      ropeRing.position.y = 0.085;
      const knot = part(sphere(0.065), hemp);
      knot.scale.set(1.3, 0.95, 0.9);
      knot.position.set(0, 0.085, 0.175 * b);
      torso.add(ropeRing, knot);
      for (const s of [-1, 1]) {
        const tassel = part(rbox(0.05, 0.22, 0.025, 0.008), crimson);
        tassel.position.set(s * 0.07 * b, -0.05, 0.17 * b);
        tassel.rotation.z = s * 0.14;
        torso.add(tassel);
      }

      // Massive 3-tier iron o-sode shoulder pauldrons & spiked gauntlets.
      for (const [arm, s] of [[armR, -1], [armL, 1]] as const) {
        for (let t = 0; t < 3; t++) {
          const sode = part(rbox(0.15 * b, 0.085, 0.19 * b, 0.018), t === 0 ? bronze : ironPlate);
          sode.position.set(s * (0.045 + t * 0.014) * b, 0.045 - t * 0.068, 0);
          sode.rotation.z = s * (-0.36 - t * 0.06);
          arm.upper.add(sode);
        }
        const vambrace = part(cyl(0.072 * b, 0.06 * b, 0.19, 12), ironPlate);
        vambrace.position.y = -0.14;
        arm.lower.add(vambrace);
        for (let sp = 0; sp < 3; sp++) {
          const spike = part(cyl(0.004, 0.016, 0.048, 8), bronze);
          spike.position.set(s * 0.072 * b, -0.08 - sp * 0.055, 0);
          spike.rotation.z = -s * Math.PI / 2;
          arm.lower.add(spike);
        }
      }
      for (const l of [legR, legL]) {
        const greave = part(cyl(0.076 * b, 0.062 * b, 0.28, 12), ironPlate);
        greave.position.y = -0.24;
        const knee = part(rbox(0.11 * b, 0.11, 0.07, 0.02), bronze);
        knee.position.set(0, -0.02, 0.055 * b);
        l.lower.add(greave, knee);
      }
      break;
    }

    case "bell": {
      // Warrior-abbot vestments: asymmetrical saffron-crimson kesa stole, giant prayer beads (juzu), twin bronze bell pauldrons.
      const saffron = clothMat(0xc46e18);
      const crimson = clothMat(0x7c141c);
      const woodBead = new THREE.MeshPhysicalMaterial({ color: 0x3b2214, roughness: 0.42, clearcoat: 0.3 });
      const bellBronze = new THREE.MeshStandardMaterial({ color: 0xb58d3d, metalness: 0.86, roughness: 0.24 });
      extra.push(saffron, crimson, woodBead, bellBronze);

      // Draped asymmetrical saffron kesa stole across chest and left shoulder + gold clasp ring.
      const stole = part(rbox(0.14 * b, 0.64, 0.34 * b, 0.03), saffron);
      stole.position.set(0.05 * b, 0.37, 0.01);
      stole.rotation.z = -0.58;
      const clasp = part(geo("bellClasp", () => new THREE.TorusGeometry(0.045, 0.012, 10, 20)), bellBronze);
      clasp.position.set(-0.08 * b, 0.46, 0.185 * b);
      const obi = part(cyl(0.185 * b, 0.195 * b, 0.14, 24), crimson);
      obi.scale.z = 0.86;
      obi.position.y = 0.09;
      torso.add(stole, clasp, obi);

      // Oversized prayer beads (juzu) hanging in an oval across the chest.
      const beadGeo = sphere(0.032);
      const beadCount = 14;
      for (let i = 0; i < beadCount; i++) {
        const a = (i / beadCount) * Math.PI * 2;
        const bx = Math.sin(a) * 0.16 * b;
        const by = 0.38 + Math.cos(a) * 0.21;
        const bz = (Math.cos(a) > 0 ? 0.165 : -0.155) * b + (i === 7 ? 0.02 : 0);
        const bead = part(beadGeo, i % 4 === 0 ? bellBronze : woodBead);
        bead.position.set(bx, by, bz);
        torso.add(bead);
      }

      // Twin bronze temple-bell shoulder guards + suspended miniature clapper bells.
      for (const [arm, s] of [[armR, -1], [armL, 1]] as const) {
        const bellDome = part(cyl(0.055 * b, 0.125 * b, 0.16, 18), bellBronze);
        bellDome.position.set(s * 0.04 * b, 0.02, 0);
        bellDome.rotation.z = s * -0.35;
        const lip = part(geo(`bellLip:${b.toFixed(2)}`, () => new THREE.TorusGeometry(0.122 * b, 0.014, 8, 18)), bellBronze);
        lip.rotation.x = Math.PI / 2;
        lip.position.set(s * 0.068 * b, -0.052, 0);
        lip.rotation.y = s * -0.35;
        const cuff = part(cyl(0.064 * b, 0.056 * b, 0.15, 14), M.wrap);
        cuff.position.y = -0.15;
        arm.upper.add(bellDome, lip);
        arm.lower.add(cuff);
      }
      for (const l of [legR, legL]) {
        const wrap = part(cyl(0.072 * b, 0.06 * b, 0.24, 14), M.wrap);
        wrap.position.y = -0.25;
        l.lower.add(wrap);
      }
      break;
    }

    case "tide": {
      // Pirate admiral longcoat: wide high collar, fringed brass epaulets, crossed sea-bandoliers, compass clasp, coiled iron chain.
      const navyCoat = clothMat(0x162534);
      const seaCrimson = clothMat(accentColor);
      const brass = new THREE.MeshStandardMaterial({ color: 0xd4a43e, metalness: 0.88, roughness: 0.24 });
      const leather = leatherMat(0x281c16);
      extra.push(navyCoat, seaCrimson, brass, leather);

      // High dramatic flared naval collar framing back & sides of head.
      const hiCollar = part(geo(`tideCollar:${b.toFixed(2)}`, () => new THREE.CylinderGeometry(0.16 * b, 0.13 * b, 0.15, 22, 1, true, Math.PI * 0.22, Math.PI * 1.56)), seaCrimson);
      (hiCollar.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
      hiCollar.position.set(0, 0.65, -0.015);
      hiCollar.rotation.y = Math.PI;
      torso.add(hiCollar);

      // Crossed sea bandoliers + brass compass medallion + dual naval sash buckles.
      for (const s of [-1, 1]) {
        const strap = part(rbox(0.044, 0.58, 0.02, 0.006), leather);
        strap.position.set(0, 0.35, 0.16 * b);
        strap.rotation.z = s * 0.52;
        const lapel = part(rbox(0.055, 0.28, 0.022, 0.006), seaCrimson);
        lapel.position.set(s * 0.095 * b, 0.44, 0.135 * b);
        lapel.rotation.set(-0.08, s * 0.22, s * 0.18);
        torso.add(strap, lapel);
      }
      const compass = part(cyl(0.046, 0.046, 0.024, 18), brass);
      compass.rotation.x = Math.PI / 2;
      compass.position.set(0, 0.36, 0.17 * b);
      const sash = part(cyl(0.18 * b, 0.195 * b, 0.12, 24), seaCrimson);
      sash.scale.z = 0.84;
      sash.position.y = 0.08;
      torso.add(compass, sash);

      // Brass-fringed admiral epaulets & cuffed sea sleeves.
      for (const [arm, s] of [[armR, -1], [armL, 1]] as const) {
        const pad = part(rbox(0.14 * b, 0.036, 0.11 * b, 0.012), navyCoat);
        pad.position.set(s * 0.045 * b, 0.055, 0);
        pad.rotation.z = s * -0.18;
        const rim = part(rbox(0.15 * b, 0.022, 0.118 * b, 0.006), brass);
        rim.position.set(s * 0.05 * b, 0.068, 0);
        rim.rotation.z = s * -0.18;
        const cuff = part(cyl(0.062 * b, 0.066 * b, 0.09, 16), seaCrimson);
        cuff.position.y = -0.22;
        arm.upper.add(pad, rim);
        arm.lower.add(cuff);
      }
      for (const l of [legR, legL]) {
        const bootTop = part(cyl(0.076 * b, 0.07 * b, 0.08, 16), leather);
        bootTop.position.y = -0.14;
        l.lower.add(bootTop);
      }
      break;
    }

    case "mask": {
      // Kabuki phantom assassin: high pointed collar, diamond-gold vest trim, crimson obi with twin back streamers, forearm dagger holsters.
      const silkBlack = clothMat(0x141218);
      const crimson = clothMat(0xa01424);
      const gold = new THREE.MeshStandardMaterial({ color: 0xd6aa48, metalness: 0.9, roughness: 0.2 });
      const leather = leatherMat(0x1a141a);
      extra.push(silkBlack, crimson, gold, leather);

      // Tall split theatre collar + crimson chest diamond stole.
      const collar = part(geo(`maskCollar:${b.toFixed(2)}`, () => new THREE.CylinderGeometry(0.175 * b, 0.125 * b, 0.18, 20, 1, true, Math.PI * 0.25, Math.PI * 1.5)), crimson);
      (collar.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
      collar.position.set(0, 0.66, -0.02);
      collar.rotation.y = Math.PI;
      const bib = part(rbox(0.16 * b, 0.34, 0.03, 0.008), crimson);
      bib.position.set(0, 0.38, 0.15 * b);
      const trim = part(rbox(0.175 * b, 0.36, 0.02, 0.006), gold);
      trim.position.set(0, 0.38, 0.145 * b);
      torso.add(collar, trim, bib);

      // Broad crimson obi sash + twin flying ribbon streamers behind hips.
      const obi = part(cyl(0.178 * b, 0.185 * b, 0.14, 24), crimson);
      obi.scale.z = 0.86;
      obi.position.y = 0.08;
      const obiGold = part(rbox(0.065, 0.055, 0.025, 0.008), gold);
      obiGold.position.set(0, 0.085, 0.165 * b);
      torso.add(obi, obiGold);
      for (const s of [-1, 1]) {
        const ribbon = part(rbox(0.048, 0.44, 0.012, 0.003), crimson);
        ribbon.position.set(s * 0.09 * b, -0.1, -0.18 * b);
        ribbon.rotation.set(0.24, 0, s * 0.18);
        torso.add(ribbon);
      }

      // Sleek layered shoulder caps + forearm kunai sheaths.
      for (const [arm, s] of [[armR, -1], [armL, 1]] as const) {
        const cap = part(rbox(0.13 * b, 0.09, 0.14 * b, 0.02), silkBlack);
        cap.position.set(s * 0.025 * b, 0.02, 0);
        cap.rotation.z = s * -0.28;
        const trimEdge = part(rbox(0.135 * b, 0.02, 0.145 * b, 0.005), gold);
        trimEdge.position.set(s * 0.028 * b, -0.015, 0);
        trimEdge.rotation.z = s * -0.28;
        const sheath = part(rbox(0.045, 0.2, 0.045, 0.01), leather);
        sheath.position.set(s * 0.05 * b, -0.15, 0);
        arm.upper.add(cap, trimEdge);
        arm.lower.add(sheath);
      }
      break;
    }

    case "genryu": {
      // Sword Saint: grandmaster charcoal kimono & haori war vest, gilded camellia crest, kusazuri hip tassets, lacquered hip scabbard.
      const haori = clothMat(0x201f24);
      const ivory = clothMat(0xd6cfc2);
      const gold = new THREE.MeshStandardMaterial({ color: 0xc99c3e, metalness: 0.88, roughness: 0.22 });
      const armor = armorMat();
      const lacquer = new THREE.MeshPhysicalMaterial({ color: 0x160c0c, roughness: 0.2, clearcoat: 1 });
      extra.push(haori, ivory, gold, armor, lacquer);

      // Crossed kimono inner collar (ivory) + outer haori lapel borders.
      for (const s of [-1, 1]) {
        const inner = part(rbox(0.055, 0.34, 0.022, 0.006), ivory);
        inner.position.set(s * 0.032 * b, 0.45, 0.135 * b);
        inner.rotation.z = s * 0.34;
        const outer = part(rbox(0.07, 0.44, 0.026, 0.008), haori);
        outer.position.set(s * 0.092 * b, 0.38, 0.142 * b);
        outer.rotation.z = s * 0.12;
        torso.add(inner, outer);
      }
      // Gilded clan crest medallion on chest + back.
      for (const zSign of [1, -1]) {
        const mon = part(cyl(0.05, 0.05, 0.015, 20), gold);
        mon.rotation.x = Math.PI / 2;
        mon.position.set(0, 0.45, zSign * 0.158 * b);
        torso.add(mon);
      }

      // Broad braided obi & layered lacquered kusazuri skirt armor tassets.
      const obi = part(cyl(0.18 * b, 0.188 * b, 0.12, 24), ivory);
      obi.scale.z = 0.86;
      obi.position.y = 0.09;
      torso.add(obi);
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
        const tx = Math.sin(ang) * 0.19 * b;
        const tz = Math.cos(ang) * 0.16 * b;
        const tasset = part(rbox(0.14 * b, 0.22, 0.022, 0.006), armor);
        tasset.position.set(tx, -0.05, tz);
        tasset.rotation.y = ang;
        tasset.rotation.x = -0.14;
        const tTrim = part(rbox(0.145 * b, 0.022, 0.026, 0.004), gold);
        tTrim.position.set(tx * 1.02, -0.15, tz * 1.02);
        tTrim.rotation.y = ang;
        tTrim.rotation.x = -0.14;
        torso.add(tasset, tTrim);
      }

      // Lacquered scabbard (saya) carried cleanly at his left hip.
      const scabbardGrp = new THREE.Group();
      scabbardGrp.position.set(0.2 * b, 0.06, -0.04);
      scabbardGrp.rotation.set(-0.32, 0.14, -0.1);
      const saya = part(rbox(0.032, 0.046, 0.96, 0.012), lacquer);
      saya.position.z = -0.12;
      const kojiri = part(cyl(0.024, 0.02, 0.05, 12), gold);
      kojiri.rotation.x = Math.PI / 2;
      kojiri.position.z = -0.6;
      scabbardGrp.add(saya, kojiri);
      torso.add(scabbardGrp);

      // Samurai kote bracers & greaves.
      for (const [arm, s] of [[armR, -1], [armL, 1]] as const) {
        const shoulderPlate = part(rbox(0.13 * b, 0.12, 0.15 * b, 0.018), armor);
        shoulderPlate.position.set(s * 0.03 * b, 0.02, 0);
        shoulderPlate.rotation.z = s * -0.32;
        const kote = part(cyl(0.06 * b, 0.05 * b, 0.18, 14), armor);
        kote.position.y = -0.14;
        const trim = part(cyl(0.062 * b, 0.062 * b, 0.02, 14), gold);
        trim.position.y = -0.07;
        arm.upper.add(shoulderPlate);
        arm.lower.add(kote, trim);
      }
      for (const l of [legR, legL]) {
        const suneate = part(cyl(0.07 * b, 0.058 * b, 0.25, 14), armor);
        suneate.position.y = -0.24;
        l.lower.add(suneate);
      }
      break;
    }
  }
  return extra;
}

/** The hero's straight-draping black Ronin cloak, tailored to shoulder width while covering the shell. */
export const CLOAK = (b: number, seed: number): CapeSpec => ({
  top: 0.765,
  length: 1.26,
  rNeck: 0.19,
  rShoulder: 0.355 * b,
  rHem: 0.365 * b,
  sx: 1.0,
  cz: -0.07,
  wrapNeck: Math.PI * 1.18,
  wrapBody: Math.PI * 0.64,
  tatter: 0.09,
  seed,
  flatBack: true,
  backZ: -0.32,
});

/** The clan's tattered red cloth, hanging from one shoulder down the back. */
export const RAG = (b: number, seed: number): CapeSpec => ({
  top: 0.6,
  length: 0.95,
  rNeck: 0.15,
  rShoulder: 0.27 * b,
  rHem: 0.33 * b,
  sx: 1.1,
  cz: -0.02,
  wrapNeck: Math.PI * 0.9,
  wrapBody: Math.PI * 0.5,
  tatter: 0.2,
  seed,
});

export function makeCape(spec: CapeSpec, color: number, sideways = 0) {
  const m = clothMat(color);
  m.side = THREE.DoubleSide;
  const cape = new Cape(spec, m);
  cape.mesh.rotation.y = sideways;
  return { cape, mat: m };
}
