import * as THREE from 'three';
import { CatBreed, NodeKind } from '../engine/types';

// Warm plum-brown outline color straight from Office Cat screenshots!
export const INK_COLOR = 0x6b4f60;

// Shared 3-band toon gradient with bright pastel shadow floor (never muddy!)
let cachedGradientMap: THREE.DataTexture | null = null;
export function getToonGradient(): THREE.DataTexture {
  if (cachedGradientMap) return cachedGradientMap;
  const colors = new Uint8Array([212, 238, 255]);
  const tex = new THREE.DataTexture(colors, 3, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  cachedGradientMap = tex;
  return tex;
}

const matCache = new Map<string, THREE.MeshToonMaterial>();
export function toonMat(color: number | string): THREE.MeshToonMaterial {
  const key = String(color);
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshToonMaterial({
      color: new THREE.Color(color),
      gradientMap: getToonGradient(),
    });
    matCache.set(key, m);
  }
  return m;
}

export const inkLineMat = new THREE.LineBasicMaterial({
  color: INK_COLOR,
  transparent: true,
  opacity: 0.55,
});

/**
 * Helper to create a cel-shaded box with crisp Office Cat plum-brown ink outlines.
 */
export function inkedBox(
  w: number,
  h: number,
  d: number,
  color: number | string,
  castShadow = true,
  outline = true
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, toonMat(color));
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  if (outline) {
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), inkLineMat);
    mesh.add(edges);
  }
  return mesh;
}

const BREED_COLORS: Record<
  CatBreed,
  { fur: number; outfit: number; accent: number }
> = {
  GINGER: { fur: 0xffb85c, outfit: 0x38bdf8, accent: 0xf59e0b },
  TUXEDO: { fur: 0x4b5568, outfit: 0xffffff, accent: 0xfde047 },
  CALICO: { fur: 0xfff8ee, outfit: 0xff70a6, accent: 0xfb923c },
  SIAMESE: { fur: 0xfff0d4, outfit: 0x60a5fa, accent: 0x8b624c },
  RAGDOLL: { fur: 0xffffff, outfit: 0xc084fc, accent: 0xb0c4de },
  PERSIAN: { fur: 0xfffbeb, outfit: 0xff758f, accent: 0xfef08a },
  VOID: { fur: 0x374151, outfit: 0x34d399, accent: 0x38bdf8 },
  TABBY: { fur: 0xf0be86, outfit: 0xfbbf24, accent: 0xb4733e },
};

export interface CatMeshRig {
  group: THREE.Group;
  body: THREE.Group;
  leftPaw: THREE.Mesh;
  rightPaw: THREE.Mesh;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  tail: THREE.Mesh;
  crate?: THREE.Mesh;
}

/**
 * Builds an adorable chubby round egg-shaped 3D Office Cat (matching the BBGR screenshots!)
 * with triangular ears, pink inner ears, tiny sweater/tie/hat/visor, little legs, paws, and wagging tail.
 */
export function createChubbyCat(
  breed: CatBreed,
  role: NodeKind | 'COURIER' | 'AMBIENT',
  crateColor?: string
): CatMeshRig {
  const pal = BREED_COLORS[breed] ?? BREED_COLORS.GINGER;
  const group = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 0.08; // Slight lift so cute stubby legs show clearly underneath!
  group.add(body);

  // Cute stubby little legs!
  const legGeo = new THREE.CapsuleGeometry(0.068, 0.14, 10, 20);
  const leftLeg = new THREE.Mesh(legGeo, toonMat(pal.fur));
  leftLeg.position.set(-0.13, 0.04, 0.03);
  leftLeg.castShadow = true;
  const rightLeg = new THREE.Mesh(legGeo, toonMat(pal.fur));
  rightLeg.position.set(0.13, 0.04, 0.03);
  rightLeg.castShadow = true;
  body.add(leftLeg, rightLeg);

  // Chubby round egg torso/head merged silhouette (smooth high-res sphere!)
  const torso = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 32, 24),
    toonMat(pal.fur)
  );
  torso.scale.set(1.0, 1.12, 0.94);
  torso.position.y = 0.38;
  torso.castShadow = true;
  body.add(torso);

  // Little colorful office sweater / jacket band around belly
  const sweater = new THREE.Mesh(
    new THREE.CylinderGeometry(0.285, 0.305, 0.24, 36),
    toonMat(pal.outfit)
  );
  sweater.position.y = 0.25;
  sweater.castShadow = true;
  body.add(sweater);

  // Cute dark outline shell (smooth inverted back-side hull!)
  const outlineMat = new THREE.MeshBasicMaterial({
    color: INK_COLOR,
    side: THREE.BackSide,
  });
  const outlineHull = new THREE.Mesh(
    new THREE.SphereGeometry(0.345, 32, 24),
    outlineMat
  );
  outlineHull.scale.set(1.0, 1.12, 0.94);
  outlineHull.position.y = 0.38;
  body.add(outlineHull);

  // Pronounced Anime Cat Ears (flatter triangular silhouette + crisp BackSide ink outline + pink inner ears!)
  const makeAnimeEar = (side: -1 | 1) => {
    const earGroup = new THREE.Group();
    const earGeo = new THREE.ConeGeometry(0.145, 0.31, 3);
    const earMesh = new THREE.Mesh(earGeo, toonMat(pal.fur));
    earMesh.scale.set(1.05, 1.0, 0.55);
    earMesh.rotation.y = Math.PI; // flat face toward +Z front!
    earMesh.castShadow = true;

    // Crisp dark cel-outline hull around the ear
    const earOutline = new THREE.Mesh(
      new THREE.ConeGeometry(0.168, 0.345, 3),
      outlineMat
    );
    earOutline.scale.set(1.06, 1.01, 0.62);
    earOutline.rotation.y = Math.PI;
    earOutline.position.y = -0.005;

    // Soft pastel pink inner-ear triangle on the front face
    const innerEar = new THREE.Mesh(
      new THREE.ConeGeometry(0.088, 0.19, 3),
      new THREE.MeshBasicMaterial({ color: 0xffb3c6 })
    );
    innerEar.scale.set(0.95, 0.95, 0.32);
    innerEar.rotation.y = Math.PI;
    innerEar.position.set(0, -0.025, 0.045);

    earGroup.add(earMesh, earOutline, innerEar);
    earGroup.position.set(side * 0.21, 0.77, 0.02);
    earGroup.rotation.z = -side * 0.32;
    earGroup.rotation.x = 0.08;
    return earGroup;
  };
  body.add(makeAnimeEar(-1), makeAnimeEar(1));

  // Expressive anime eyes with bright white specular catchlights!
  const eyeGeo = new THREE.SphereGeometry(0.048, 16, 16);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x261d24 });
  const shineGeo = new THREE.SphereGeometry(0.017, 10, 10);
  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.scale.set(0.95, 1.15, 0.7);
  eyeL.position.set(-0.105, 0.515, 0.275);
  const shineL = new THREE.Mesh(shineGeo, shineMat);
  shineL.position.set(-0.118, 0.534, 0.305);

  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.scale.set(0.95, 1.15, 0.7);
  eyeR.position.set(0.105, 0.515, 0.275);
  const shineR = new THREE.Mesh(shineGeo, shineMat);
  shineR.position.set(0.092, 0.534, 0.305);
  body.add(eyeL, shineL, eyeR, shineR);

  // Rosy anime blush + tiny pink nose + cute whiskers
  const blushMat = new THREE.MeshBasicMaterial({ color: 0xff9eb5 });
  const blushL = new THREE.Mesh(new THREE.SphereGeometry(0.042, 14, 14), blushMat);
  blushL.scale.set(1.3, 0.6, 0.35);
  blushL.position.set(-0.18, 0.45, 0.25);
  const blushR = blushL.clone();
  blushR.position.x = 0.18;
  const nose = new THREE.Mesh(
    new THREE.SphereGeometry(0.028, 14, 14),
    new THREE.MeshBasicMaterial({ color: 0xfb7185 })
  );
  nose.position.set(0, 0.46, 0.298);
  body.add(blushL, blushR, nose);

  // Crisp anime cat whiskers (2 per cheek)
  const whiskerMat = new THREE.LineBasicMaterial({ color: INK_COLOR });
  for (const side of [-1, 1]) {
    for (const dy of [-0.02, 0.025]) {
      const wPts = [
        new THREE.Vector3(side * 0.22, 0.45 + dy, 0.24),
        new THREE.Vector3(side * 0.39, 0.44 + dy * 1.9, 0.21),
      ];
      const wLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(wPts), whiskerMat);
      body.add(wLine);
    }
  }

  // Role Headwear / Accessories (positioned cleanly between ears so anime ears stay proud!)
  if (role === 'IMPORTER' || role === 'GENERATOR') {
    const hat = new THREE.Mesh(
      new THREE.SphereGeometry(0.19, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2),
      toonMat(0xfacc15)
    );
    hat.position.set(0, 0.67, 0.02);
    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.032, 36),
      toonMat(0xeab308)
    );
    brim.position.set(0, 0.675, 0.06);
    body.add(hat, brim);
  } else if (role === 'PROCESSOR') {
    // Cute engineer goggles perched on forehead so Fab cats immediately read as makers/engineers!
    const goggleL = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.072, 0.05, 24),
      toonMat(0xbae6fd)
    );
    goggleL.rotation.x = Math.PI / 2;
    goggleL.position.set(-0.095, 0.65, 0.22);
    const goggleR = goggleL.clone();
    goggleR.position.x = 0.095;
    const strap = inkedBox(0.32, 0.045, 0.06, 0x475569, false, false);
    strap.position.set(0, 0.65, 0.19);
    body.add(strap, goggleL, goggleR);
  } else if (role === 'AI_HUB') {
    const visor = inkedBox(0.34, 0.105, 0.14, 0x38bdf8, false, true);
    visor.position.set(0, 0.515, 0.265);
    body.add(visor);
  } else if (role === 'SELLER') {
    // Sales Cat: crisp red necktie + sleek sales headset with mic!
    const tie = inkedBox(0.08, 0.19, 0.05, 0xef4444, false, false);
    tie.position.set(0, 0.28, 0.295);
    const earCup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.075, 0.06, 20),
      toonMat(0x334155)
    );
    earCup.rotation.z = Math.PI / 2;
    earCup.position.set(0.31, 0.49, 0.06);
    const micBoom = inkedBox(0.18, 0.025, 0.025, 0x334155, false, false);
    micBoom.position.set(0.22, 0.44, 0.24);
    micBoom.rotation.y = 0.45;
    body.add(tie, earCup, micBoom);
  }

  // Little front paws (animated typing/carrying!)
  const pawGeo = new THREE.SphereGeometry(0.075, 16, 16);
  const leftPaw = new THREE.Mesh(pawGeo, toonMat(pal.fur));
  leftPaw.position.set(-0.18, 0.26, 0.24);
  const rightPaw = new THREE.Mesh(pawGeo, toonMat(pal.fur));
  rightPaw.position.set(0.18, 0.26, 0.24);
  body.add(leftPaw, rightPaw);

  // Cute stubby tail behind (-Z)
  const tail = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.055, 0.22, 8, 16),
    toonMat(pal.accent)
  );
  tail.position.set(0, 0.24, -0.32);
  tail.rotation.x = -0.75;
  body.add(tail);

  // Optional cargo box held overhead for Courier Cats!
  let crate: THREE.Mesh | undefined;
  if (role === 'COURIER' && crateColor) {
    crate = inkedBox(0.36, 0.32, 0.36, crateColor, true, true);
    crate.position.set(0, 0.96, 0.08);
    body.add(crate);
    // Raise paws to hold box
    leftPaw.position.set(-0.2, 0.72, 0.12);
    rightPaw.position.set(0.2, 0.72, 0.12);
  }

  return { group, body, leftPaw, rightPaw, leftLeg, rightLeg, tail, crate };
}

/**
 * Builds visually distinct 3D Indoor Workstations:
 * - PROCESSOR (Fab/Craft): Steel-frame Maker Workbench + Overhead Mini Fab Press + Glowing Product Block + Workshop Stool
 * - SELLER (Sales/Trading): Sleek White & Gold Broker Desk + Dual Green Stock Chart Monitors + Stacks of Cash + Plush Coral Chair
 * - AI_HUB: Futuristic Holo Desk + Tall Glowing Server Rack Tower
 */
export function createWorkstationUnit(
  level: number,
  kind: NodeKind,
  accentColor: string,
  breed: CatBreed
): { unit: THREE.Group; catRig: CatMeshRig } {
  const unit = new THREE.Group();

  if (kind === 'PROCESSOR') {
    // --- FAB / CRAFT MAKER WORKBENCH ---
    // Round steel workshop stool
    const stoolTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.26, 0.09, 28),
      toonMat(0xf59e0b)
    );
    stoolTop.position.set(0, 0.27, -0.34);
    stoolTop.castShadow = true;
    const stoolLeg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.17, 0.25, 24),
      toonMat(0x475569)
    );
    stoolLeg.position.set(0, 0.12, -0.34);
    unit.add(stoolTop, stoolLeg);

    // Heavy steel-framed workbench with anti-static mat
    const benchColor = level >= 3 ? 0xe2e8f0 : 0x94a3b8;
    const top = inkedBox(1.32, 0.12, 0.78, 0xf2c894);
    top.position.set(0, 0.56, 0.24);
    const mat = inkedBox(0.92, 0.03, 0.52, 0x475569, false, false);
    mat.position.set(0, 0.63, 0.24);
    const legL = inkedBox(0.11, 0.54, 0.68, benchColor, true, true);
    legL.position.set(-0.58, 0.27, 0.24);
    const legR = legL.clone();
    legR.position.x = 0.58;
    unit.add(top, mat, legL, legR);

    // Mini Industrial Fabricator Arch / Press + glowing product cube on the workbench!
    const archL = inkedBox(0.11, 0.62, 0.14, 0x64748b);
    archL.position.set(-0.36, 0.92, 0.34);
    const archR = archL.clone();
    archR.position.x = 0.36;
    const archTop = inkedBox(0.86, 0.16, 0.24, accentColor);
    archTop.position.set(0, 1.24, 0.34);
    const pressHead = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.08, 0.22, 24),
      toonMat(0xe2e8f0)
    );
    pressHead.position.set(0, 1.08, 0.34);
    // Product cube being crafted in the middle of the mat!
    const workItem = inkedBox(0.24, 0.22, 0.24, accentColor, true, true);
    workItem.position.set(0, 0.75, 0.24);
    workItem.rotation.y = 0.35;
    unit.add(archL, archR, archTop, pressHead, workItem);

    // Extra side tool crate at Lv.2+
    if (level >= 2) {
      const toolBox = inkedBox(0.24, 0.18, 0.24, 0xfacc15);
      toolBox.position.set(-0.52, 0.71, 0.12);
      unit.add(toolBox);
    }
  } else if (kind === 'SELLER') {
    // --- SALES / TRADING BROKER DESK ---
    // Plush Coral-Red Executive Swivel Chair
    const seat = inkedBox(0.6, 0.11, 0.54, 0xff6b8b);
    seat.position.set(0, 0.24, -0.32);
    const backrest = inkedBox(0.6, 0.52, 0.12, 0xff6b8b);
    backrest.position.set(0, 0.52, -0.55);
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.2, 0.22, 24),
      toonMat(0xd97706)
    );
    stem.position.set(0, 0.11, -0.32);
    unit.add(seat, backrest, stem);

    // Sleek Polished White & Gold Sales Desk
    const deskTop = inkedBox(1.28, 0.1, 0.68, level >= 3 ? 0xffffff : 0xfff8eb);
    deskTop.position.set(0, 0.56, 0.24);
    const modestyPanel = inkedBox(1.16, 0.46, 0.08, 0xfef3c7, true, true);
    modestyPanel.position.set(0, 0.3, 0.52);
    const goldTrim = inkedBox(1.22, 0.06, 0.1, 0xfbbf24, false, false);
    goldTrim.position.set(0, 0.52, 0.54);
    unit.add(deskTop, modestyPanel, goldTrim);

    // Dual Green Stock-Market Ticker Monitors!
    const monL = inkedBox(0.46, 0.34, 0.06, 0x1e293b);
    monL.position.set(-0.24, 0.84, 0.36);
    monL.rotation.y = 0.2;
    const scrL = new THREE.Mesh(
      new THREE.PlaneGeometry(0.39, 0.26),
      new THREE.MeshBasicMaterial({ color: 0x4ade80 })
    );
    scrL.position.set(-0.24, 0.84, 0.325);
    scrL.rotation.y = Math.PI + 0.2;

    const monR = inkedBox(0.46, 0.34, 0.06, 0x1e293b);
    monR.position.set(0.24, 0.84, 0.36);
    monR.rotation.y = -0.2;
    const scrR = new THREE.Mesh(
      new THREE.PlaneGeometry(0.39, 0.26),
      new THREE.MeshBasicMaterial({ color: 0x86efac })
    );
    scrR.position.set(0.24, 0.84, 0.325);
    scrR.rotation.y = Math.PI - 0.2;
    unit.add(monL, scrL, monR, scrR);

    // Cute bright green Cash Stack + Product Display sample on desk!
    const cashStack = inkedBox(0.26, 0.12, 0.16, 0x22c55e, false, true);
    cashStack.position.set(-0.46, 0.67, 0.12);
    const sample = inkedBox(0.16, 0.16, 0.16, accentColor, false, true);
    sample.position.set(0.48, 0.69, 0.12);
    unit.add(cashStack, sample);
  } else {
    // --- AI HUB SERVER & HOLO TERMINAL ---
    const seat = inkedBox(0.58, 0.1, 0.52, 0x38bdf8);
    seat.position.set(0, 0.24, -0.32);
    const backrest = inkedBox(0.58, 0.48, 0.1, 0x0284c7);
    backrest.position.set(0, 0.5, -0.54);
    unit.add(seat, backrest);

    const top = inkedBox(1.24, 0.1, 0.66, 0xe0f2fe);
    top.position.set(0, 0.56, 0.24);
    const rack = inkedBox(0.34, 1.35, 0.48, 0x1e293b);
    rack.position.set(0.58, 0.68, 0.25);
    const led1 = inkedBox(0.22, 0.06, 0.04, 0x34d399, false, false);
    led1.position.set(0.58, 1.15, 0.0);
    const led2 = inkedBox(0.22, 0.06, 0.04, 0x38bdf8, false, false);
    led2.position.set(0.58, 0.98, 0.0);
    const holo = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.38, 0.04),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 })
    );
    holo.position.set(-0.08, 0.88, 0.34);
    unit.add(top, rack, led1, led2, holo);
  }

  // Place our chubby 3D Cat right in the seat facing the desk (+Z), little legs dangling forward!
  const catRig = createChubbyCat(breed, kind);
  catRig.group.position.set(0, 0.18, -0.26);
  catRig.leftLeg.position.set(-0.13, 0.09, 0.14);
  catRig.rightLeg.position.set(0.13, 0.09, 0.14);
  catRig.leftLeg.rotation.x = -0.85;
  catRig.rightLeg.rotation.x = -0.85;
  unit.add(catRig.group);

  return { unit, catRig };
}

/**
 * Builds a cozy Indoor Catbox Storage Room (steel storage shelves + neatly stacked cardboard catboxes
 * + 1..3 chubby Ragdoll cats napping right on top of the boxes!).
 */
export function createIndoorStorageRoom(
  level: number,
  breed: CatBreed,
  accentColor: string
): { unit: THREE.Group; cats: CatMeshRig[] } {
  const unit = new THREE.Group();
  const cats: CatMeshRig[] = [];

  // Two tidy steel shelving racks along left & right walls of the storage room
  for (const sx of [-2.15, 2.15]) {
    const rackFrame = inkedBox(0.95, 1.55, 3.6, 0x94a3b8);
    rackFrame.position.set(sx, 0.78, -0.3);
    unit.add(rackFrame);
    for (const bz of [-1.25, -0.3, 0.65]) {
      const shelfBox = inkedBox(0.75, 0.45, 0.78, 0xe8bc8c);
      shelfBox.position.set(sx, 1.78, bz);
      unit.add(shelfBox);
    }
  }

  // Center pallet of giant cardboard catboxes + commodity ribbon!
  const b1 = inkedBox(1.35, 0.85, 1.25, 0xdba979);
  b1.position.set(-0.55, 0.43, 0.15);
  const b2 = inkedBox(1.3, 1.15, 1.2, 0xe8bc8c);
  b2.position.set(0.65, 0.58, -0.35);
  const b3 = inkedBox(0.95, 0.62, 0.9, accentColor);
  b3.position.set(-0.55, 1.16, 0.15);
  unit.add(b1, b2, b3);

  // 1..3 chubby Box Napper cats lounging on/beside the boxes!
  const catCount = Math.min(3, Math.max(1, Math.ceil(level / 2)));
  const spots: [number, number, number][] = [
    [0.65, 1.16, -0.35], // On top of the tallest cardboard box!
    [0.55, 0.0, 1.05],
    [-0.65, 0.0, 1.2],
  ];
  for (let i = 0; i < catCount; i++) {
    const rig = createChubbyCat(breed, 'WAREHOUSE');
    const [cx, cy, cz] = spots[i];
    rig.group.position.set(cx, cy, cz);
    rig.group.rotation.y = i === 0 ? 0.25 : -0.35;
    unit.add(rig.group);
    cats.push(rig);
  }

  return { unit, cats };
}

/**
 * Builds the Outdoor Industrial Paw-Print Silo / Micro-Reactor / Box Yard structure
 * (inspired directly by the silo factory screenshot `/tmp/oc2_f2.jpg`!).
 */
export function createOutdoorFacility(
  kind: NodeKind,
  level: number,
  accentColor: string,
  breed: CatBreed
): { unit: THREE.Group; cats: CatMeshRig[]; spinner?: THREE.Object3D } {
  const unit = new THREE.Group();
  const cats: CatMeshRig[] = [];
  let spinner: THREE.Object3D | undefined;

  if (kind === 'GENERATOR') {
    // Glowing Micro-Reactor Dome + Containment Base (silky smooth 64-seg circles!)
    const base = inkedBox(2.4, 0.55, 2.4, 0xdbe2ea);
    base.position.set(0, 0.28, -0.25);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 48, 32, 0, Math.PI * 2, 0, Math.PI / 2),
      toonMat(0xfef08a)
    );
    dome.position.set(0, 0.55, -0.25);
    dome.castShadow = true;

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.02, 0.09, 20, 64),
      toonMat(0x38bdf8)
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.85, -0.25);
    spinner = ring;

    unit.add(base, dome, ring);
  } else if (kind === 'WAREHOUSE') {
    // Stacked giant cardboard catboxes!
    const b1 = inkedBox(1.4, 0.95, 1.3, 0xdba979);
    b1.position.set(-0.7, 0.48, -0.35);
    const b2 = inkedBox(1.3, 1.25, 1.2, 0xe8bc8c);
    b2.position.set(0.75, 0.63, -0.45);
    const b3 = inkedBox(1.0, 0.72, 0.95, 0xc9925d);
    b3.position.set(-0.65, 1.31, -0.35);
    unit.add(b1, b2, b3);
  } else {
    // Chunky Bright Cream & Coral Paw-Print Silo (perfectly round 64-segment cylinders!)
    const base = inkedBox(2.5, 0.85, 2.1, 0xf07a7a);
    base.position.set(0, 0.43, -0.45);
    const garage = inkedBox(1.1, 0.6, 0.08, 0x7b717e, false, true);
    garage.position.set(0, 0.32, 0.62);

    const siloHeight = 1.45 + Math.min(1.0, (level - 1) * 0.22);
    const silo = new THREE.Mesh(
      new THREE.CylinderGeometry(0.86, 0.9, siloHeight, 64),
      toonMat(0xfff9eb)
    );
    silo.position.set(0, 0.85 + siloHeight / 2, -0.45);
    silo.castShadow = true;

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 0.95, 0.24, 64),
      toonMat(accentColor)
    );
    cap.position.set(0, 0.85 + siloHeight + 0.1, -0.45);
    cap.castShadow = true;

    // Accent commodity band around silo
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.91, 0.91, 0.28, 64),
      toonMat(accentColor)
    );
    band.position.set(0, 0.85 + siloHeight * 0.55, -0.45);

    unit.add(base, garage, silo, cap, band);
  }

  // Spawn 1..6 hard-hatted Yard Cats (1 per level!) bustling around the facility!
  const catCount = kind === 'WAREHOUSE' ? Math.min(3, Math.ceil(level / 2)) : Math.min(6, level);
  const spots = [
    [-1.1, 1.05],
    [0.0, 1.2],
    [1.1, 1.05],
    [-1.4, 0.15],
    [1.4, 0.15],
    [0.5, 1.35],
  ];
  for (let i = 0; i < catCount; i++) {
    const rig = createChubbyCat(breed, kind);
    const [sx, sz] = spots[i];
    if (kind === 'WAREHOUSE' && i === 0) {
      // Ragdoll cat sitting happily right on top of the cardboard box!
      rig.group.position.set(0.75, 1.26, -0.45);
    } else {
      rig.group.position.set(sx, 0, sz);
    }
    rig.group.rotation.y = (i % 2 === 0 ? 0.35 : -0.35);
    unit.add(rig.group);
    cats.push(rig);
  }

  return { unit, cats, spinner };
}

/**
 * Cute potted office plant (Office Cat corner decor!)
 */
export function createPottedPlant(): THREE.Group {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.34, 32), toonMat(0xd98a5f));
  pot.position.y = 0.17;
  pot.castShadow = true;
  const leaf1 = new THREE.Mesh(new THREE.SphereGeometry(0.27, 24, 20), toonMat(0x52b788));
  leaf1.position.set(0, 0.52, 0);
  leaf1.castShadow = true;
  const leaf2 = new THREE.Mesh(new THREE.SphereGeometry(0.19, 24, 20), toonMat(0x74c69d));
  leaf2.position.set(0.14, 0.66, 0.08);
  g.add(pot, leaf1, leaf2);
  return g;
}

/**
 * Cute pastel puffy outdoor tree
 */
export function createPuffyTree(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.0, 28), toonMat(0xb5855e));
  trunk.position.y = 0.5;
  trunk.castShadow = true;
  const crown1 = new THREE.Mesh(new THREE.SphereGeometry(0.85, 36, 28), toonMat(0x7fd16b));
  crown1.position.set(0, 1.45, 0);
  crown1.castShadow = true;
  const crown2 = new THREE.Mesh(new THREE.SphereGeometry(0.62, 32, 24), toonMat(0xa8e67e));
  crown2.position.set(0.35, 1.75, 0.22);
  g.add(trunk, crown1, crown2);
  g.scale.setScalar(scale);
  return g;
}

/**
 * Tiny cute cartoon car for the street in front of the building (like `/tmp/oc1_f2.jpg`!)
 */
export function createTinyCar(color: number): THREE.Group {
  const g = new THREE.Group();
  const body = inkedBox(1.5, 0.45, 0.82, color);
  body.position.y = 0.32;
  const cabin = inkedBox(0.85, 0.38, 0.72, 0xfffdf8);
  cabin.position.set(-0.08, 0.68, 0);
  const wheelGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.14, 28);
  const wheelMat = toonMat(0x334155);
  for (const [wx, wz] of [
    [-0.45, 0.42],
    [0.45, 0.42],
    [-0.45, -0.42],
    [0.45, -0.42],
  ]) {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.rotation.x = Math.PI / 2;
    w.position.set(wx, 0.17, wz);
    g.add(w);
  }
  g.add(body, cabin);
  return g;
}
