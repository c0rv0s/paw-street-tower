import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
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

const basicMatCache = new Map<string, THREE.MeshBasicMaterial>();
export function basicMat(
  color: number | string,
  side: THREE.Side = THREE.FrontSide
): THREE.MeshBasicMaterial {
  const key = `${color}|${side}`;
  let m = basicMatCache.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color),
      side,
    });
    basicMatCache.set(key, m);
  }
  return m;
}

export const inkLineMat = new THREE.LineBasicMaterial({
  color: INK_COLOR,
  transparent: true,
  opacity: 0.55,
});

// Shared vertex-colored materials for cached baked cat heads/bodies
let catToonVertexMat: THREE.MeshToonMaterial | null = null;
let catBasicVertexMat: THREE.MeshBasicMaterial | null = null;
let catOutlineBackMat: THREE.MeshBasicMaterial | null = null;

function getCatToonVertexMat(): THREE.MeshToonMaterial {
  if (!catToonVertexMat) {
    catToonVertexMat = new THREE.MeshToonMaterial({
      vertexColors: true,
      gradientMap: getToonGradient(),
    });
  }
  return catToonVertexMat;
}

function getCatBasicVertexMat(): THREE.MeshBasicMaterial {
  if (!catBasicVertexMat) {
    catBasicVertexMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  }
  return catBasicVertexMat;
}

function getCatOutlineMat(): THREE.MeshBasicMaterial {
  if (!catOutlineBackMat) {
    catOutlineBackMat = new THREE.MeshBasicMaterial({
      color: INK_COLOR,
      side: THREE.BackSide,
    });
  }
  return catOutlineBackMat;
}

// Mark a geometry as permanently shared so disposeGroupGeometries never frees it!
function markShared<T extends THREE.BufferGeometry>(geo: T): T {
  geo.userData.shared = true;
  return geo;
}

// Shared low-poly smooth limb, crate & contact-shadow geometries (reused across ALL cats!)
let sharedLegGeo: THREE.BufferGeometry | null = null;
let sharedPawGeo: THREE.BufferGeometry | null = null;
let sharedTailGeo: THREE.BufferGeometry | null = null;
let sharedCrateGeo: THREE.BufferGeometry | null = null;
let sharedCrateEdges: THREE.BufferGeometry | null = null;
let sharedCatShadowGeo: THREE.BufferGeometry | null = null;
let sharedCatShadowMat: THREE.MeshBasicMaterial | null = null;
let sharedCarShadowGeo: THREE.BufferGeometry | null = null;

function getSharedLimbGeos() {
  if (!sharedLegGeo) {
    sharedLegGeo = markShared(new THREE.CapsuleGeometry(0.068, 0.14, 4, 8));
    sharedPawGeo = markShared(new THREE.SphereGeometry(0.075, 8, 6));
    sharedTailGeo = markShared(new THREE.CapsuleGeometry(0.055, 0.22, 4, 8));
    sharedCrateGeo = markShared(new THREE.BoxGeometry(0.36, 0.32, 0.36));
    sharedCrateEdges = markShared(new THREE.EdgesGeometry(sharedCrateGeo));
    const disc = new THREE.CircleGeometry(0.34, 14);
    disc.rotateX(-Math.PI / 2);
    sharedCatShadowGeo = markShared(disc);
    sharedCatShadowMat = new THREE.MeshBasicMaterial({
      color: 0x3b2d36,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    const carSh = new THREE.PlaneGeometry(1.62, 0.94);
    carSh.rotateX(-Math.PI / 2);
    sharedCarShadowGeo = markShared(carSh);
  }
  return {
    leg: sharedLegGeo,
    paw: sharedPawGeo!,
    tail: sharedTailGeo!,
    crate: sharedCrateGeo!,
    crateEdges: sharedCrateEdges!,
    catShadow: sharedCatShadowGeo!,
    catShadowMat: sharedCatShadowMat!,
    carShadow: sharedCarShadowGeo!,
  };
}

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
  shadow: THREE.Mesh;
  crate?: THREE.Mesh;
}

interface BakedCatTemplate {
  toonGeo: THREE.BufferGeometry;
  basicGeo: THREE.BufferGeometry;
  outlineGeo: THREE.BufferGeometry;
  whiskerGeo: THREE.BufferGeometry;
}

const catTemplateCache = new Map<string, BakedCatTemplate>();

function addColoredGeo(
  list: THREE.BufferGeometry[],
  geo: THREE.BufferGeometry,
  hexColor: number,
  pos?: [number, number, number],
  rot?: [number, number, number],
  scale?: [number, number, number]
) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  geo.dispose();
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(rot?.[0] ?? 0, rot?.[1] ?? 0, rot?.[2] ?? 0)
  );
  m.compose(
    new THREE.Vector3(pos?.[0] ?? 0, pos?.[1] ?? 0, pos?.[2] ?? 0),
    q,
    new THREE.Vector3(scale?.[0] ?? 1, scale?.[1] ?? 1, scale?.[2] ?? 1)
  );
  g.applyMatrix4(m);
  for (const attr of Object.keys(g.attributes)) {
    if (attr !== 'position' && attr !== 'normal') g.deleteAttribute(attr);
  }
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  const c = new THREE.Color(hexColor);
  const count = g.getAttribute('position').count;
  const cols = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    cols[i * 3] = c.r;
    cols[i * 3 + 1] = c.g;
    cols[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  list.push(g);
}

function getBakedCatTemplate(
  breed: CatBreed,
  role: NodeKind | 'COURIER' | 'AMBIENT'
): BakedCatTemplate {
  const key = `${breed}|${role}`;
  const cached = catTemplateCache.get(key);
  if (cached) return cached;

  const pal = BREED_COLORS[breed] ?? BREED_COLORS.GINGER;
  const toonList: THREE.BufferGeometry[] = [];
  const basicList: THREE.BufferGeometry[] = [];
  const outlineList: THREE.BufferGeometry[] = [];

  // Smooth, low-poly chubby egg torso + sweater (14x10 sphere = 4x fewer tris, still super cute!)
  addColoredGeo(
    toonList,
    new THREE.SphereGeometry(0.32, 14, 10),
    pal.fur,
    [0, 0.38, 0],
    undefined,
    [1.0, 1.12, 0.94]
  );
  addColoredGeo(
    toonList,
    new THREE.CylinderGeometry(0.285, 0.305, 0.24, 14),
    pal.outfit,
    [0, 0.25, 0]
  );

  // BackSide cel outline shell for torso + both anime ears!
  addColoredGeo(
    outlineList,
    new THREE.SphereGeometry(0.345, 14, 10),
    INK_COLOR,
    [0, 0.38, 0],
    undefined,
    [1.0, 1.12, 0.94]
  );

  // Pronounced Anime Cat Ears (left & right, flat triangular silhouette + pink inner ear!)
  for (const side of [-1, 1] as const) {
    const earRot: [number, number, number] = [0.08, Math.PI, -side * 0.32];
    const earPos: [number, number, number] = [side * 0.21, 0.77, 0.02];

    addColoredGeo(
      toonList,
      new THREE.ConeGeometry(0.145, 0.31, 3),
      pal.fur,
      earPos,
      earRot,
      [1.05, 1.0, 0.55]
    );
    addColoredGeo(
      outlineList,
      new THREE.ConeGeometry(0.168, 0.345, 3),
      INK_COLOR,
      [side * 0.21, 0.765, 0.02],
      earRot,
      [1.06, 1.01, 0.62]
    );
    addColoredGeo(
      basicList,
      new THREE.ConeGeometry(0.088, 0.19, 3),
      0xffb3c6,
      [side * 0.205, 0.745, 0.062],
      earRot,
      [0.95, 0.95, 0.32]
    );
  }

  // Expressive anime eyes + catchlights + blush + tiny pink nose (all merged into 1 basic mesh!)
  for (const side of [-1, 1] as const) {
    addColoredGeo(
      basicList,
      new THREE.SphereGeometry(0.048, 8, 6),
      0x261d24,
      [side * 0.105, 0.515, 0.275],
      undefined,
      [0.95, 1.15, 0.7]
    );
    addColoredGeo(
      basicList,
      new THREE.SphereGeometry(0.017, 6, 5),
      0xffffff,
      [side * 0.105 - 0.013, 0.534, 0.305]
    );
    addColoredGeo(
      basicList,
      new THREE.SphereGeometry(0.042, 7, 5),
      0xff9eb5,
      [side * 0.18, 0.45, 0.25],
      undefined,
      [1.3, 0.6, 0.35]
    );
  }
  addColoredGeo(basicList, new THREE.SphereGeometry(0.028, 7, 5), 0xfb7185, [0, 0.46, 0.298]);

  // Role Headwear / Accessories (baked right into the cached body mesh!)
  if (role === 'IMPORTER' || role === 'GENERATOR') {
    addColoredGeo(
      toonList,
      new THREE.SphereGeometry(0.19, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      0xfacc15,
      [0, 0.67, 0.02]
    );
    addColoredGeo(
      toonList,
      new THREE.CylinderGeometry(0.22, 0.22, 0.032, 14),
      0xeab308,
      [0, 0.675, 0.06]
    );
  } else if (role === 'PROCESSOR') {
    addColoredGeo(toonList, new THREE.BoxGeometry(0.32, 0.045, 0.06), 0x475569, [0, 0.65, 0.19]);
    for (const side of [-1, 1] as const) {
      addColoredGeo(
        toonList,
        new THREE.CylinderGeometry(0.072, 0.072, 0.05, 10),
        0xbae6fd,
        [side * 0.095, 0.65, 0.22],
        [Math.PI / 2, 0, 0]
      );
    }
  } else if (role === 'AI_HUB') {
    addColoredGeo(toonList, new THREE.BoxGeometry(0.34, 0.105, 0.14), 0x38bdf8, [0, 0.515, 0.265]);
  } else if (role === 'SELLER') {
    addColoredGeo(toonList, new THREE.BoxGeometry(0.08, 0.19, 0.05), 0xef4444, [0, 0.28, 0.295]);
    addColoredGeo(
      toonList,
      new THREE.CylinderGeometry(0.075, 0.075, 0.06, 10),
      0x334155,
      [0.31, 0.49, 0.06],
      [0, 0, Math.PI / 2]
    );
    addColoredGeo(
      toonList,
      new THREE.BoxGeometry(0.18, 0.025, 0.025),
      0x334155,
      [0.22, 0.44, 0.24],
      [0, 0.45, 0]
    );
  }

  // Merge all 4 whiskers into 1 single LineSegments BufferGeometry!
  const whiskerPts: number[] = [];
  for (const side of [-1, 1]) {
    for (const dy of [-0.02, 0.025]) {
      whiskerPts.push(
        side * 0.22,
        0.45 + dy,
        0.24,
        side * 0.39,
        0.44 + dy * 1.9,
        0.21
      );
    }
  }
  const whiskerGeo = markShared(new THREE.BufferGeometry());
  whiskerGeo.setAttribute('position', new THREE.Float32BufferAttribute(whiskerPts, 3));

  const toonGeo = markShared(mergeGeometries(toonList, false)!);
  const basicGeo = markShared(mergeGeometries(basicList, false)!);
  const outlineGeo = markShared(mergeGeometries(outlineList, false)!);
  for (const g of toonList) g.dispose();
  for (const g of basicList) g.dispose();
  for (const g of outlineList) g.dispose();

  const tpl: BakedCatTemplate = { toonGeo, basicGeo, outlineGeo, whiskerGeo };
  catTemplateCache.set(key, tpl);
  return tpl;
}

/**
 * Builds an adorable chubby round egg-shaped 3D Office Cat using cached baked body geometry
 * (only 8 tiny draw calls & ~650 tris per cat instead of 26 draw calls & 6,000 tris!).
 */
export function createChubbyCat(
  breed: CatBreed,
  role: NodeKind | 'COURIER' | 'AMBIENT',
  crateColor?: string
): CatMeshRig {
  const pal = BREED_COLORS[breed] ?? BREED_COLORS.GINGER;
  const tpl = getBakedCatTemplate(breed, role);
  const limbs = getSharedLimbGeos();
  const furMat = toonMat(pal.fur);

  const group = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 0.08;
  group.add(body);

  // Grounded 60 FPS contact shadow right beneath the cat's feet (never lags or detaches!)
  const shadow = new THREE.Mesh(limbs.catShadow, limbs.catShadowMat);
  shadow.position.set(0, 0.025, 0);
  shadow.renderOrder = 1;
  group.add(shadow);

  // Baked static head/torso/ears/sweater/accessories + facial features + outline + whiskers
  // (Cats use crisp grounded contact shadows instead of directional shadow-map lag!)
  const bodyMesh = new THREE.Mesh(tpl.toonGeo, getCatToonVertexMat());
  bodyMesh.castShadow = false;
  const faceMesh = new THREE.Mesh(tpl.basicGeo, getCatBasicVertexMat());
  const outlineMesh = new THREE.Mesh(tpl.outlineGeo, getCatOutlineMat());
  const whiskers = new THREE.LineSegments(tpl.whiskerGeo, inkLineMat);
  body.add(bodyMesh, faceMesh, outlineMesh, whiskers);

  // Articulated stubby legs (shared geometry)
  const leftLeg = new THREE.Mesh(limbs.leg, furMat);
  leftLeg.position.set(-0.13, 0.04, 0.03);
  const rightLeg = new THREE.Mesh(limbs.leg, furMat);
  rightLeg.position.set(0.13, 0.04, 0.03);
  body.add(leftLeg, rightLeg);

  // Articulated paws (shared geometry)
  const leftPaw = new THREE.Mesh(limbs.paw, furMat);
  leftPaw.position.set(-0.18, 0.26, 0.24);
  const rightPaw = new THREE.Mesh(limbs.paw, furMat);
  rightPaw.position.set(0.18, 0.26, 0.24);
  body.add(leftPaw, rightPaw);

  // Articulated wagging tail (shared geometry)
  const tail = new THREE.Mesh(limbs.tail, toonMat(pal.accent));
  tail.position.set(0, 0.24, -0.32);
  tail.rotation.x = -0.75;
  body.add(tail);

  // Optional cargo box held overhead for Courier Cats!
  let crate: THREE.Mesh | undefined;
  if (role === 'COURIER' && crateColor) {
    crate = new THREE.Mesh(limbs.crate, toonMat(crateColor));
    crate.castShadow = false;
    crate.add(new THREE.LineSegments(limbs.crateEdges, inkLineMat));
    crate.position.set(0, 0.96, 0.08);
    body.add(crate);
    leftPaw.position.set(-0.2, 0.72, 0.12);
    rightPaw.position.set(0.2, 0.72, 0.12);
  }

  return { group, body, leftPaw, rightPaw, leftLeg, rightLeg, tail, shadow, crate };
}

/**
 * Builds visually distinct 3D Indoor Workstations (returns separate static furnitureGroup so the
 * caller can batch ALL room furniture across the whole building into 1 draw call, plus the animated catRig!).
 */
export function createWorkstationUnit(
  level: number,
  kind: NodeKind,
  accentColor: string,
  breed: CatBreed
): { furniture: THREE.Group; catRig: CatMeshRig } {
  const furniture = new THREE.Group();

  if (kind === 'PROCESSOR') {
    const stoolTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.26, 0.09, 14),
      toonMat(0xf59e0b)
    );
    stoolTop.position.set(0, 0.27, -0.34);
    stoolTop.castShadow = true;
    const stoolLeg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.17, 0.25, 12),
      toonMat(0x475569)
    );
    stoolLeg.position.set(0, 0.12, -0.34);
    furniture.add(stoolTop, stoolLeg);

    const benchColor = level >= 3 ? 0xe2e8f0 : 0x94a3b8;
    const top = inkedBox(1.32, 0.12, 0.78, 0xf2c894);
    top.position.set(0, 0.56, 0.24);
    const mat = inkedBox(0.92, 0.03, 0.52, 0x475569, false, false);
    mat.position.set(0, 0.63, 0.24);
    const legL = inkedBox(0.11, 0.54, 0.68, benchColor, true, true);
    legL.position.set(-0.58, 0.27, 0.24);
    const legR = legL.clone();
    legR.position.x = 0.58;
    furniture.add(top, mat, legL, legR);

    const archL = inkedBox(0.11, 0.62, 0.14, 0x64748b);
    archL.position.set(-0.36, 0.92, 0.34);
    const archR = archL.clone();
    archR.position.x = 0.36;
    const archTop = inkedBox(0.86, 0.16, 0.24, accentColor);
    archTop.position.set(0, 1.24, 0.34);
    const pressHead = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.08, 0.22, 12),
      toonMat(0xe2e8f0)
    );
    pressHead.position.set(0, 1.08, 0.34);
    const workItem = inkedBox(0.24, 0.22, 0.24, accentColor, true, true);
    workItem.position.set(0, 0.75, 0.24);
    workItem.rotation.y = 0.35;
    furniture.add(archL, archR, archTop, pressHead, workItem);

    if (level >= 2) {
      const toolBox = inkedBox(0.24, 0.18, 0.24, 0xfacc15);
      toolBox.position.set(-0.52, 0.71, 0.12);
      furniture.add(toolBox);
    }
  } else if (kind === 'SELLER') {
    const seat = inkedBox(0.6, 0.11, 0.54, 0xff6b8b);
    seat.position.set(0, 0.24, -0.32);
    const backrest = inkedBox(0.6, 0.52, 0.12, 0xff6b8b);
    backrest.position.set(0, 0.52, -0.55);
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.2, 0.22, 12),
      toonMat(0xd97706)
    );
    stem.position.set(0, 0.11, -0.32);
    furniture.add(seat, backrest, stem);

    const deskTop = inkedBox(1.28, 0.1, 0.68, level >= 3 ? 0xffffff : 0xfff8eb);
    deskTop.position.set(0, 0.56, 0.24);
    const modestyPanel = inkedBox(1.16, 0.46, 0.08, 0xfef3c7, true, true);
    modestyPanel.position.set(0, 0.3, 0.52);
    const goldTrim = inkedBox(1.22, 0.06, 0.1, 0xfbbf24, false, false);
    goldTrim.position.set(0, 0.52, 0.54);
    furniture.add(deskTop, modestyPanel, goldTrim);

    const monL = inkedBox(0.46, 0.34, 0.06, 0x1e293b);
    monL.position.set(-0.24, 0.84, 0.36);
    monL.rotation.y = 0.2;
    const scrL = new THREE.Mesh(
      new THREE.PlaneGeometry(0.39, 0.26),
      basicMat(0x4ade80)
    );
    scrL.position.set(-0.24, 0.84, 0.325);
    scrL.rotation.y = Math.PI + 0.2;

    const monR = inkedBox(0.46, 0.34, 0.06, 0x1e293b);
    monR.position.set(0.24, 0.84, 0.36);
    monR.rotation.y = -0.2;
    const scrR = new THREE.Mesh(
      new THREE.PlaneGeometry(0.39, 0.26),
      basicMat(0x86efac)
    );
    scrR.position.set(0.24, 0.84, 0.325);
    scrR.rotation.y = Math.PI - 0.2;
    furniture.add(monL, scrL, monR, scrR);

    const cashStack = inkedBox(0.26, 0.12, 0.16, 0x22c55e, false, true);
    cashStack.position.set(-0.46, 0.67, 0.12);
    const sample = inkedBox(0.16, 0.16, 0.16, accentColor, false, true);
    sample.position.set(0.48, 0.69, 0.12);
    furniture.add(cashStack, sample);
  } else {
    const seat = inkedBox(0.58, 0.1, 0.52, 0x38bdf8);
    seat.position.set(0, 0.24, -0.32);
    const backrest = inkedBox(0.58, 0.48, 0.1, 0x0284c7);
    backrest.position.set(0, 0.5, -0.54);
    furniture.add(seat, backrest);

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
      basicMat(0x38bdf8)
    );
    holo.position.set(-0.08, 0.88, 0.34);
    furniture.add(top, rack, led1, led2, holo);
  }

  const catRig = createChubbyCat(breed, kind);
  catRig.group.position.set(0, 0.18, -0.26);
  catRig.shadow.visible = false; // Seated on swivel chair/stool (chair casts baked shadow on floor!)
  catRig.leftLeg.position.set(-0.13, 0.09, 0.14);
  catRig.rightLeg.position.set(0.13, 0.09, 0.14);
  catRig.leftLeg.rotation.x = -0.85;
  catRig.rightLeg.rotation.x = -0.85;

  return { furniture, catRig };
}

/**
 * Builds a cozy Indoor Catbox Storage Room (returns static furniture group + animated Ragdoll cats!)
 */
export function createIndoorStorageRoom(
  level: number,
  breed: CatBreed,
  accentColor: string
): { furniture: THREE.Group; cats: CatMeshRig[] } {
  const furniture = new THREE.Group();
  const cats: CatMeshRig[] = [];

  for (const sx of [-2.15, 2.15]) {
    const rackFrame = inkedBox(0.95, 1.55, 3.6, 0x94a3b8);
    rackFrame.position.set(sx, 0.78, -0.3);
    furniture.add(rackFrame);
    for (const bz of [-1.25, -0.3, 0.65]) {
      const shelfBox = inkedBox(0.75, 0.45, 0.78, 0xe8bc8c);
      shelfBox.position.set(sx, 1.78, bz);
      furniture.add(shelfBox);
    }
  }

  const b1 = inkedBox(1.35, 0.85, 1.25, 0xdba979);
  b1.position.set(-0.55, 0.43, 0.15);
  const b2 = inkedBox(1.3, 1.15, 1.2, 0xe8bc8c);
  b2.position.set(0.65, 0.58, -0.35);
  const b3 = inkedBox(0.95, 0.62, 0.9, accentColor);
  b3.position.set(-0.55, 1.16, 0.15);
  furniture.add(b1, b2, b3);

  const catCount = Math.min(3, Math.max(1, Math.ceil(level / 2)));
  const spots: [number, number, number][] = [
    [0.65, 1.16, -0.35],
    [0.55, 0.0, 1.05],
    [-0.65, 0.0, 1.2],
  ];
  for (let i = 0; i < catCount; i++) {
    const rig = createChubbyCat(breed, 'WAREHOUSE');
    const [cx, cy, cz] = spots[i];
    rig.group.position.set(cx, cy, cz);
    rig.group.rotation.y = i === 0 ? 0.25 : -0.35;
    cats.push(rig);
  }

  return { furniture, cats };
}

/**
 * Builds the Outdoor Industrial Paw-Print Silo / Micro-Reactor / Box Yard structure
 * (separates static structure for global batching from animated spinner & cats!)
 */
export function createOutdoorFacility(
  kind: NodeKind,
  level: number,
  accentColor: string,
  breed: CatBreed
): { structure: THREE.Group; cats: CatMeshRig[]; spinner?: THREE.Object3D } {
  const structure = new THREE.Group();
  const cats: CatMeshRig[] = [];
  let spinner: THREE.Object3D | undefined;

  if (kind === 'GENERATOR') {
    const base = inkedBox(2.4, 0.55, 2.4, 0xdbe2ea);
    base.position.set(0, 0.28, -0.25);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2),
      toonMat(0xfef08a)
    );
    dome.position.set(0, 0.55, -0.25);
    dome.castShadow = true;

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.02, 0.09, 10, 24),
      toonMat(0x38bdf8)
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.85, -0.25);
    spinner = ring;

    structure.add(base, dome);
  } else if (kind === 'WAREHOUSE') {
    const b1 = inkedBox(1.4, 0.95, 1.3, 0xdba979);
    b1.position.set(-0.7, 0.48, -0.35);
    const b2 = inkedBox(1.3, 1.25, 1.2, 0xe8bc8c);
    b2.position.set(0.75, 0.63, -0.45);
    const b3 = inkedBox(1.0, 0.72, 0.95, 0xc9925d);
    b3.position.set(-0.65, 1.31, -0.35);
    structure.add(b1, b2, b3);
  } else {
    const base = inkedBox(2.5, 0.85, 2.1, 0xf07a7a);
    base.position.set(0, 0.43, -0.45);
    const garage = inkedBox(1.1, 0.6, 0.08, 0x7b717e, false, true);
    garage.position.set(0, 0.32, 0.62);

    const siloHeight = 1.45 + Math.min(1.0, (level - 1) * 0.22);
    const silo = new THREE.Mesh(
      new THREE.CylinderGeometry(0.86, 0.9, siloHeight, 24),
      toonMat(0xfff9eb)
    );
    silo.position.set(0, 0.85 + siloHeight / 2, -0.45);
    silo.castShadow = true;

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 0.95, 0.24, 24),
      toonMat(accentColor)
    );
    cap.position.set(0, 0.85 + siloHeight + 0.1, -0.45);
    cap.castShadow = true;

    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.91, 0.91, 0.28, 24),
      toonMat(accentColor)
    );
    band.position.set(0, 0.85 + siloHeight * 0.55, -0.45);

    structure.add(base, garage, silo, cap, band);
  }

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
      rig.group.position.set(0.75, 1.26, -0.45);
    } else {
      rig.group.position.set(sx, 0, sz);
    }
    rig.group.rotation.y = i % 2 === 0 ? 0.35 : -0.35;
    cats.push(rig);
  }

  return { structure, cats, spinner };
}

/**
 * Cute potted office plant (low-poly smooth!)
 */
export function createPottedPlant(): THREE.Group {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.34, 12), toonMat(0xd98a5f));
  pot.position.y = 0.17;
  pot.castShadow = true;
  const leaf1 = new THREE.Mesh(new THREE.SphereGeometry(0.27, 10, 8), toonMat(0x52b788));
  leaf1.position.set(0, 0.52, 0);
  leaf1.castShadow = true;
  const leaf2 = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), toonMat(0x74c69d));
  leaf2.position.set(0.14, 0.66, 0.08);
  g.add(pot, leaf1, leaf2);
  return g;
}

/**
 * Cute pastel puffy outdoor tree (low-poly smooth!)
 */
export function createPuffyTree(scale = 1, castShadow = true): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.0, 10), toonMat(0xb5855e));
  trunk.position.y = 0.5;
  trunk.castShadow = castShadow;
  const crown1 = new THREE.Mesh(new THREE.SphereGeometry(0.85, 14, 10), toonMat(0x7fd16b));
  crown1.position.set(0, 1.45, 0);
  crown1.castShadow = castShadow;
  const crown2 = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 9), toonMat(0xa8e67e));
  crown2.position.set(0.35, 1.75, 0.22);
  g.add(trunk, crown1, crown2);
  g.scale.setScalar(scale);
  return g;
}

/**
 * Tiny cute cartoon car for the street (uses grounded undercarriage shadow so it never lags!)
 */
export function createTinyCar(color: number): THREE.Group {
  const g = new THREE.Group();
  const limbs = getSharedLimbGeos();
  const body = inkedBox(1.5, 0.45, 0.82, color, false, true);
  body.position.y = 0.32;
  const cabin = inkedBox(0.85, 0.38, 0.72, 0xfffdf8, false, true);
  cabin.position.set(-0.08, 0.68, 0);
  const wheelGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.14, 12);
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
  const carShadow = new THREE.Mesh(limbs.carShadow, limbs.catShadowMat);
  carShadow.position.set(0, 0.025, 0);
  g.add(body, cabin, carShadow);
  return g;
}
