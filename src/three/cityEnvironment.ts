import * as THREE from 'three';
import {
  createChubbyCat,
  createPuffyTree,
  createTinyCar,
  inkedBox,
  toonMat,
} from './catModels';
import { bakeStaticGroup } from './meshBatcher';

export interface CityVehicle {
  mesh: THREE.Group;
  axis: 'x' | 'z';
  dir: 1 | -1;
  min: number;
  max: number;
  speed: number;
}

export interface CityEnvironmentResult {
  group: THREE.Group;
  vehicles: CityVehicle[];
  fountainWater?: THREE.Mesh;
}

/**
 * Playable/viewable town map bounds — camera scroll & zoom are strictly clamped
 * inside these edges so the player never scrolls past the town or sees road ends / car spawns!
 */
export const TOWN_BOUNDS = {
  minX: -82,
  maxX: 72,
  minZ: -64,
  maxZ: 54,
};

/**
 * Pastel cherry-blossom / autumn-accent tree for park & street variety
 */
function createBlossomTree(
  scale = 1,
  crownA = 0xffb7d5,
  crownB = 0xffd6e7,
  castShadow = true
): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.22, 1.0, 16),
    toonMat(0x9c6e50)
  );
  trunk.position.y = 0.5;
  trunk.castShadow = castShadow;
  const c1 = new THREE.Mesh(new THREE.SphereGeometry(0.82, 22, 18), toonMat(crownA));
  c1.position.set(0, 1.42, 0);
  c1.castShadow = castShadow;
  const c2 = new THREE.Mesh(new THREE.SphereGeometry(0.58, 18, 14), toonMat(crownB));
  c2.position.set(-0.32, 1.72, 0.24);
  g.add(trunk, c1, c2);
  g.scale.setScalar(scale);
  return g;
}

/**
 * Cute low rounded bush with optional flower dots
 */
function createShrub(scale = 1, withFlowers = false): THREE.Group {
  const g = new THREE.Group();
  const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 12), toonMat(0x6cc264));
  b1.scale.set(1.25, 0.78, 1.1);
  b1.position.y = 0.28;
  const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 12), toonMat(0x8be072));
  b2.position.set(0.32, 0.24, 0.14);
  g.add(b1, b2);

  if (withFlowers) {
    const colors = [0xff758f, 0xfef08a, 0xc084fc, 0xfb923c];
    const pts: [number, number, number][] = [
      [-0.22, 0.52, 0.16],
      [0.14, 0.55, -0.1],
      [0.36, 0.44, 0.2],
      [-0.08, 0.48, -0.22],
    ];
    pts.forEach(([fx, fy, fz], i) => {
      const fl = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 8, 8),
        toonMat(colors[i % colors.length])
      );
      fl.position.set(fx, fy, fz);
      g.add(fl);
    });
  }
  g.scale.setScalar(scale);
  return g;
}

/**
 * Cute vintage city street lamp
 */
function createStreetLamp(): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.17, 0.28, 12),
    toonMat(0x475569)
  );
  base.position.y = 0.14;
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.07, 2.35, 10),
    toonMat(0x64748b)
  );
  pole.position.y = 1.3;
  const cap = new THREE.Mesh(
    new THREE.ConeGeometry(0.2, 0.16, 12),
    toonMat(0x475569)
  );
  cap.position.y = 2.66;
  const globe = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xfff8c5 })
  );
  globe.position.y = 2.48;
  g.add(base, pole, globe, cap);
  return g;
}

/**
 * Cozy wooden park bench
 */
function createParkBench(): THREE.Group {
  const g = new THREE.Group();
  const seat = inkedBox(1.5, 0.1, 0.48, 0xd49562, true, true);
  seat.position.y = 0.42;
  const back = inkedBox(1.5, 0.34, 0.08, 0xc98854, true, true);
  back.position.set(0, 0.66, -0.2);
  back.rotation.x = -0.15;
  const legL = inkedBox(0.1, 0.42, 0.44, 0x475569, false, false);
  legL.position.set(-0.58, 0.21, 0);
  const legR = legL.clone();
  legR.position.x = 0.58;
  g.add(seat, back, legL, legR);
  return g;
}

/**
 * Cute little sidewalk bus stop shelter
 */
function createBusStop(): THREE.Group {
  const g = new THREE.Group();
  const p1 = inkedBox(0.1, 1.9, 0.1, 0x475569, true, false);
  p1.position.set(-1.15, 0.95, -0.35);
  const p2 = p1.clone();
  p2.position.set(1.15, 0.95, -0.35);
  const roof = inkedBox(2.7, 0.14, 1.15, 0x38bdf8, true, true);
  roof.position.set(0, 1.96, 0);
  const backGlass = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 1.45, 0.06),
    new THREE.MeshToonMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.45 })
  );
  backGlass.position.set(0, 1.12, -0.35);
  const bench = inkedBox(1.7, 0.1, 0.4, 0xf59e0b, false, true);
  bench.position.set(0, 0.42, -0.12);
  const signPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 2.2, 10),
    toonMat(0x64748b)
  );
  signPole.position.set(1.6, 1.1, 0.2);
  const signTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 0.06, 16),
    toonMat(0xfbbf24)
  );
  signTop.rotation.x = Math.PI / 2;
  signTop.position.set(1.6, 2.15, 0.2);
  g.add(p1, p2, roof, backGlass, bench, signPole, signTop);
  return g;
}

interface BuildingSpec {
  w: number;
  h: number;
  d: number;
  bodyColor: number;
  trimColor: number;
  roofColor: number;
  windowColor?: number;
  awningColor?: number;
  floors: number;
  rooftopDetail?: 'GARDEN' | 'WATER_TOWER' | 'AC' | 'SIGN';
  castShadow?: boolean;
}

/**
 * Builds a clean, sunny pastel cel-shaded neighboring city building
 * matching Paw Street Tower's Office Cat storybook palette!
 */
function createCityBuilding(spec: BuildingSpec): THREE.Group {
  const g = new THREE.Group();
  const {
    w,
    h,
    d,
    bodyColor,
    trimColor,
    roofColor,
    windowColor = 0xbbe5fa,
    awningColor,
    floors,
    rooftopDetail = 'AC',
    castShadow = false,
  } = spec;

  // Ground plinth
  const plinth = inkedBox(w + 0.35, 0.32, d + 0.35, 0xe8e1d5, false, true);
  plinth.position.y = 0.16;
  g.add(plinth);

  // Main body
  const body = inkedBox(w, h, d, bodyColor, castShadow, true);
  body.position.y = 0.32 + h / 2;
  g.add(body);

  // Roof cornice trim & recessed rooftop slab
  const cornice = inkedBox(w + 0.32, 0.28, d + 0.32, trimColor, false, true);
  cornice.position.y = 0.32 + h + 0.12;
  const roofTop = inkedBox(w - 0.35, 0.16, d - 0.35, roofColor, false, false);
  roofTop.position.y = 0.32 + h + 0.28;
  g.add(cornice, roofTop);

  // Ground-floor door + optional cute striped cafe/shop awning on +Z side
  const door = inkedBox(1.15, 1.45, 0.08, 0x7c5c49, false, true);
  door.position.set(0, 0.32 + 0.75, d / 2 + 0.03);
  g.add(door);

  if (awningColor) {
    const awning = inkedBox(w * 0.72, 0.22, 0.85, awningColor, castShadow, true);
    awning.position.set(0, 0.32 + 1.65, d / 2 + 0.42);
    awning.rotation.x = 0.22;
    g.add(awning);
  }

  // Crisp pastel windows across front (+Z), west (-X), and east (+X) faces
  const winMat = toonMat(windowColor);
  const frameMat = toonMat(0xffffff);
  const floorStep = h / Math.max(1, floors);
  const colsFront = Math.max(2, Math.floor(w / 2.1));
  const colsSide = Math.max(2, Math.floor(d / 2.1));

  for (let fl = 0; fl < floors; fl++) {
    const wy = 0.32 + fl * floorStep + floorStep * 0.56;
    for (let c = 0; c < colsFront; c++) {
      const wx = -w / 2 + ((c + 0.5) / colsFront) * w;
      if (fl === 0 && Math.abs(wx) < 0.95) continue;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.96, 0.06), frameMat);
      frame.position.set(wx, wy, d / 2 + 0.02);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.76, 0.08), winMat);
      pane.position.set(wx, wy, d / 2 + 0.03);
      g.add(frame, pane);
    }

    for (let c = 0; c < colsSide; c++) {
      const wz = -d / 2 + ((c + 0.5) / colsSide) * d;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.96, 0.96), frameMat);
      frame.position.set(-w / 2 - 0.02, wy, wz);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.76, 0.76), winMat);
      pane.position.set(-w / 2 - 0.03, wy, wz);
      g.add(frame, pane);
    }

    for (let c = 0; c < colsSide; c++) {
      const wz = -d / 2 + ((c + 0.5) / colsSide) * d;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.96, 0.96), frameMat);
      frame.position.set(w / 2 + 0.02, wy, wz);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.76, 0.76), winMat);
      pane.position.set(w / 2 + 0.03, wy, wz);
      g.add(frame, pane);
    }
  }

  // Charming rooftop silhouette details
  const ry = 0.32 + h + 0.36;
  if (rooftopDetail === 'GARDEN') {
    const planter1 = inkedBox(w * 0.45, 0.34, 0.75, 0xd49562, false, true);
    planter1.position.set(-w * 0.16, ry + 0.17, -d * 0.18);
    const shrub = createShrub(0.72, true);
    shrub.position.set(-w * 0.16, ry + 0.3, -d * 0.18);
    const umbrellaPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 1.0, 8),
      toonMat(0x64748b)
    );
    umbrellaPole.position.set(w * 0.22, ry + 0.5, d * 0.15);
    const umbrella = new THREE.Mesh(
      new THREE.ConeGeometry(0.72, 0.36, 12),
      toonMat(0xff758f)
    );
    umbrella.position.set(w * 0.22, ry + 1.05, d * 0.15);
    g.add(planter1, shrub, umbrellaPole, umbrella);
  } else if (rooftopDetail === 'WATER_TOWER') {
    const legs = inkedBox(0.95, 0.65, 0.95, 0x94a3b8, false, true);
    legs.position.set(-w * 0.2, ry + 0.32, -d * 0.18);
    const tank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.58, 0.62, 1.05, 16),
      toonMat(0xd4a373)
    );
    tank.position.set(-w * 0.2, ry + 1.15, -d * 0.18);
    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(0.68, 0.42, 16),
      toonMat(0x64748b)
    );
    cap.position.set(-w * 0.2, ry + 1.88, -d * 0.18);
    g.add(legs, tank, cap);
  } else if (rooftopDetail === 'SIGN') {
    const signBox = inkedBox(Math.min(2.8, w * 0.6), 0.72, 0.22, trimColor, false, true);
    signBox.position.set(0, ry + 0.42, d * 0.25);
    const accent = inkedBox(Math.min(2.3, w * 0.48), 0.4, 0.26, 0xfff8c5, false, false);
    accent.position.set(0, ry + 0.42, d * 0.25);
    g.add(signBox, accent);
  } else {
    const ac1 = inkedBox(1.1, 0.55, 0.9, 0xdbe2ea, false, true);
    ac1.position.set(w * 0.18, ry + 0.28, -d * 0.15);
    const ac2 = inkedBox(0.75, 0.42, 0.7, 0xcbd5e1, false, true);
    ac2.position.set(-w * 0.22, ry + 0.21, d * 0.12);
    g.add(ac1, ac2);
  }

  return g;
}

/**
 * Helper to lay a zebra crosswalk strip across a road
 */
function addCrosswalk(
  parent: THREE.Group,
  cx: number,
  cz: number,
  orientation: 'EW' | 'NS'
) {
  const stripeMat = toonMat(0xfffdf7);
  for (let i = -2; i <= 2; i++) {
    const stripe =
      orientation === 'EW'
        ? new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.025, 0.42), stripeMat)
        : new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 1.5), stripeMat);
    if (orientation === 'EW') {
      stripe.position.set(cx, -0.005, cz + i * 0.72);
    } else {
      stripe.position.set(cx + i * 0.72, -0.005, cz);
    }
    parent.add(stripe);
  }
}

function addBlockSidewalk(
  parent: THREE.Group,
  xMin: number,
  xMax: number,
  zMin: number,
  zMax: number
) {
  const w = xMax - xMin;
  const d = zMax - zMin;
  if (w <= 0 || d <= 0) return;
  const pad = inkedBox(w, 0.12, d, 0xffe8cb, false, true);
  pad.position.set((xMin + xMax) / 2, -0.06, (zMin + zMax) / 2);
  parent.add(pad);
}

/**
 * Builds the extended, breathable pastel neighborhood surrounding Paw Street Tower:
 * - "Paw Park" behind the building (pond, fountain, pavilion, paths, benches, cherry blossoms, lounging cats)
 * - Full multi-block city road grid extending cleanly past TOWN_BOUNDS so road ends & car spawns stay offscreen!
 * - Spaced-out pastel cafés, apartments, boutique offices, and low south neighborhood shops
 */
export function createCityEnvironment(): CityEnvironmentResult {
  const group = new THREE.Group();
  const vehicles: CityVehicle[] = [];

  // Road centers (all 4.4 wide -> +/-2.2 half-width)
  const NS_ROADS = [-68.5, -41.5, 20.5, 50.5];
  const EW_ROADS = [-52.0, -29.0, 13.0, 36.0]; // Note: z=13.0 Main Street is rendered in IsoOffice3D

  // =========================================================================
  // 1) EXTENDED CITY ROAD GRID (Past TOWN_BOUNDS so ends are NEVER visible!)
  // =========================================================================
  const dashMat = toonMat(0xfffdf7);

  // North-South avenues (z from -90 to +82)
  for (const rx of NS_ROADS) {
    const road = inkedBox(4.4, 0.1, 172, 0xb0bac8, false, false);
    road.position.set(rx, -0.072, -4);
    group.add(road);
    for (let sz = -84; sz <= 76; sz += 3.6) {
      if (EW_ROADS.some((ez) => Math.abs(sz - ez) < 3.4)) continue;
      const dash = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, 1.8), dashMat);
      dash.position.set(rx, -0.01, sz);
      group.add(dash);
    }
  }

  // Additional East-West avenues (North Parkside Blvd, Outer North Ave, Outer South Ave)
  for (const rz of [-52.0, -29.0, 36.0]) {
    const road = inkedBox(212, 0.1, 4.2, 0xb0bac8, false, false);
    road.position.set(-5, -0.073, rz);
    group.add(road);
    for (let sx = -104; sx <= 94; sx += 3.6) {
      if (NS_ROADS.some((nx) => Math.abs(sx - nx) < 3.4)) continue;
      const dash = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.02, 0.2), dashMat);
      dash.position.set(sx, -0.01, rz);
      group.add(dash);
    }
  }

  // Crisp zebra crosswalks at central intersections
  addCrosswalk(group, -8.2, 13.0, 'EW');
  addCrosswalk(group, 17.5, 13.0, 'EW');
  addCrosswalk(group, 20.5, 9.8, 'NS');
  addCrosswalk(group, 20.5, 16.2, 'NS');
  addCrosswalk(group, -38.5, 13.0, 'EW');
  addCrosswalk(group, 20.5, -25.8, 'NS');

  // =========================================================================
  // 2) "PAW PARK" BEHIND THE BUILDING (z ∈ [-11.7, -25.9], x ∈ [-22.4, +16.0])
  // =========================================================================
  const parkLawn = inkedBox(38.5, 0.09, 14.2, 0xbfe893, false, true);
  parkLawn.position.set(-3.2, -0.055, -18.8);
  group.add(parkLawn);

  // Warm cream pebble walking paths forming an airy park loop + entrance from office
  const pathMat = 0xf4ead6;
  const pathNorth = inkedBox(31.5, 0.06, 1.8, pathMat, false, false);
  pathNorth.position.set(-3.2, -0.005, -23.6);
  const pathSouth = inkedBox(31.5, 0.06, 1.8, pathMat, false, false);
  pathSouth.position.set(-3.2, -0.005, -13.6);
  const pathWest = inkedBox(1.8, 0.06, 11.4, pathMat, false, false);
  pathWest.position.set(-18.1, -0.005, -18.6);
  const pathEast = inkedBox(1.8, 0.06, 11.4, pathMat, false, false);
  pathEast.position.set(11.7, -0.005, -18.6);
  const pathEntry = inkedBox(2.2, 0.06, 3.8, pathMat, false, false);
  pathEntry.position.set(1.2, -0.005, -11.8);
  group.add(pathNorth, pathSouth, pathWest, pathEast, pathEntry);

  // Sparkling circular turquoise park pond + tiered stone fountain
  const pondRim = new THREE.Mesh(
    new THREE.CylinderGeometry(4.35, 4.55, 0.24, 40),
    toonMat(0xe5ddd0)
  );
  pondRim.position.set(-2.5, 0.06, -18.6);
  const pondWater = new THREE.Mesh(
    new THREE.CylinderGeometry(3.95, 3.95, 0.2, 40),
    toonMat(0x7dd3fc)
  );
  pondWater.position.set(-2.5, 0.1, -18.6);

  const fBase = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.35, 0.45, 28),
    toonMat(0xf5efe6)
  );
  fBase.position.set(-2.5, 0.35, -18.6);
  const fStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.38, 1.1, 20),
    toonMat(0xf5efe6)
  );
  fStem.position.set(-2.5, 0.95, -18.6);
  const fBowl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 0.45, 0.32, 28),
    toonMat(0xfffdf8)
  );
  fBowl.position.set(-2.5, 1.35, -18.6);
  const fountainWater = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
  );
  fountainWater.scale.set(1.1, 1.45, 1.1);
  fountainWater.position.set(-2.5, 1.75, -18.6);
  fountainWater.userData.noBatch = true;
  group.add(pondRim, pondWater, fBase, fStem, fBowl);

  for (const [lx, lz] of [
    [-4.6, -17.3],
    [-0.5, -17.0],
    [-4.1, -20.2],
    [-0.3, -19.8],
  ]) {
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.04, 16),
      toonMat(0x4ade80)
    );
    pad.position.set(lx, 0.21, lz);
    group.add(pad);
  }

  for (const [bx, bz, rotY] of [
    [-2.5, -14.7, Math.PI],
    [-2.5, -22.5, 0],
    [-8.6, -18.6, Math.PI / 2],
    [3.8, -18.6, -Math.PI / 2],
  ] as [number, number, number][]) {
    const b = createParkBench();
    b.position.set(bx, 0.02, bz);
    b.rotation.y = rotY;
    group.add(b);
  }

  const parkCat1 = createChubbyCat('GINGER', 'AMBIENT');
  parkCat1.group.position.set(-1.3, 0.04, -14.9);
  parkCat1.group.rotation.y = Math.PI - 0.35;
  const parkCat2 = createChubbyCat('RAGDOLL', 'AMBIENT');
  parkCat2.group.position.set(5.2, 0.04, -17.4);
  parkCat2.group.rotation.y = -0.8;
  group.add(parkCat1.group, parkCat2.group);

  // Park Pavilion / Gazebo
  const pavBase = new THREE.Mesh(
    new THREE.CylinderGeometry(2.3, 2.5, 0.24, 6),
    toonMat(0xf5e6cf)
  );
  pavBase.position.set(-13.6, 0.12, -18.6);
  const pavRoof = new THREE.Mesh(
    new THREE.ConeGeometry(2.75, 1.35, 6),
    toonMat(0xf4a261)
  );
  pavRoof.position.set(-13.6, 2.7, -18.6);
  pavRoof.castShadow = true;
  group.add(pavBase, pavRoof);
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 2.0, 10),
      toonMat(0xfffdf8)
    );
    pillar.position.set(
      -13.6 + Math.cos(ang) * 1.95,
      1.12,
      -18.6 + Math.sin(ang) * 1.95
    );
    group.add(pillar);
  }

  // Park trees & shrubs + West Greenbelt meadow behind the West Yard Annex
  const parkTrees: [number, number, number, boolean][] = [
    [-20.8, -14.0, 1.1, false],
    [-20.6, -23.4, 1.15, true],
    [-10.5, -24.8, 1.0, false],
    [4.5, -24.8, 1.15, true],
    [13.8, -23.5, 1.05, false],
    [14.2, -14.2, 1.1, true],
    [8.2, -16.8, 0.95, false],
    [-8.8, -14.6, 0.92, true],
    // Quiet greenbelt trees behind West Yard Annex (-37..-24, -24..-14)
    [-27.5, -18.5, 1.15, false],
    [-34.0, -15.5, 1.05, true],
    [-33.5, -23.5, 1.1, false],
    [-26.5, -24.2, 0.95, true],
  ];
  for (const [tx, tz, sc, isBlossom] of parkTrees) {
    const tr = isBlossom ? createBlossomTree(sc) : createPuffyTree(sc);
    tr.position.set(tx, 0, tz);
    group.add(tr);
  }

  for (const [sx, sz, sc] of [
    [-6.6, -15.2, 0.95],
    [1.6, -15.2, 0.9],
    [-6.8, -22.2, 1.0],
    [2.0, -22.2, 0.95],
    [8.2, -20.5, 0.9],
    [-16.4, -14.8, 0.85],
    [-16.4, -22.4, 0.85],
    [-30.5, -19.5, 1.0],
  ] as [number, number, number][]) {
    const sh = createShrub(sc, true);
    sh.position.set(sx, 0.02, sz);
    group.add(sh);
  }

  // =========================================================================
  // 3) FRONT AVENUE DETAILS & SOUTH PROMENADE NEIGHBORHOOD (z ∈ [15.2, 33.8])
  // =========================================================================
  const busStop = createBusStop();
  busStop.position.set(5.2, 0.02, 10.0);
  group.add(busStop);

  for (const [lx, lz] of [
    [-22.0, 10.3],
    [-10.8, 10.3],
    [1.2, 10.3],
    [14.8, 10.3],
    [17.8, -6.5],
    [17.8, -18.6],
    [-11.0, -12.5],
    [6.0, -12.5],
    [-11.0, -24.7],
    [6.0, -24.7],
  ] as [number, number][]) {
    const lamp = createStreetLamp();
    lamp.position.set(lx, 0, lz);
    group.add(lamp);
  }

  // South Central Block (x ∈ [-39.3, +18.3], z ∈ [15.2, 33.8]) — low, airy neighborhood shops!
  addBlockSidewalk(group, -39.3, 18.3, 15.2, 19.6);
  addBlockSidewalk(group, -39.3, 18.3, 29.8, 33.8);

  const southNearBuildings: { x: number; z: number; rotY?: number; spec: BuildingSpec }[] = [
    {
      x: -31.5,
      z: 24.4,
      rotY: Math.PI,
      spec: {
        w: 7.4,
        h: 2.5,
        d: 5.6,
        bodyColor: 0xfef3c7,
        trimColor: 0xffffff,
        roofColor: 0xfbbf24,
        awningColor: 0xfb7185,
        floors: 1,
        rooftopDetail: 'GARDEN',
      },
    },
    {
      x: -14.5,
      z: 24.0,
      rotY: Math.PI,
      spec: {
        w: 7.4,
        h: 2.35,
        d: 5.4,
        bodyColor: 0xffe5d9,
        trimColor: 0xffffff,
        roofColor: 0xf4a261,
        awningColor: 0x6ee7b7,
        floors: 1,
        rooftopDetail: 'SIGN',
        castShadow: true,
      },
    },
    {
      x: -2.0,
      z: 24.4,
      rotY: Math.PI,
      spec: {
        w: 7.8,
        h: 2.55,
        d: 5.5,
        bodyColor: 0xfdf2f8,
        trimColor: 0xffffff,
        roofColor: 0xf472b6,
        awningColor: 0xfb7185,
        floors: 1,
        rooftopDetail: 'GARDEN',
        castShadow: true,
      },
    },
    {
      x: 10.5,
      z: 24.2,
      rotY: Math.PI,
      spec: {
        w: 6.8,
        h: 2.25,
        d: 5.2,
        bodyColor: 0xe0f2fe,
        trimColor: 0xffffff,
        roofColor: 0x7dd3fc,
        awningColor: 0xfbbf24,
        floors: 1,
        rooftopDetail: 'GARDEN',
        castShadow: true,
      },
    },
  ];
  for (const item of southNearBuildings) {
    const b = createCityBuilding(item.spec);
    b.position.set(item.x, 0, item.z);
    if (item.rotY) b.rotation.y = item.rotY;
    group.add(b);
  }

  // Sidewalk café patio umbrellas & bistro tables in front of the South shops + East bakery!
  const addPatioSet = (px: number, pz: number, umbrellaColor: number) => {
    const tblTop = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.08, 12), toonMat(0xffffff));
    tblTop.position.set(px, 0.72, pz);
    const tblLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 0.7, 8), toonMat(0x475569));
    tblLeg.position.set(px, 0.36, pz);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.0, 8), toonMat(0xfffbeb));
    pole.position.set(px, 1.0, pz);
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.45, 8), toonMat(umbrellaColor));
    canopy.position.set(px, 2.05, pz);
    group.add(tblTop, tblLeg, pole, canopy);
  };
  addPatioSet(-16.2, 18.0, 0x34d399);
  addPatioSet(-12.8, 18.0, 0xfbbf24);
  addPatioSet(-3.8, 18.0, 0xfb7185);
  addPatioSet(-0.2, 18.0, 0x38bdf8);
  addPatioSet(9.2, 18.0, 0xfbbf24);
  addPatioSet(24.4, 4.2, 0x34d399);
  addPatioSet(24.4, 1.4, 0xf472b6);

  // Cute parked pastel cars along side streets for lived-in neighborhood feel!
  const parkedSpecs: [number, number, number, number][] = [
    [-25.5, 16.4, 0xfbbf24, 0],
    [14.2, 16.4, 0xa78bfa, Math.PI],
    [24.0, -14.0, 0x34d399, -Math.PI / 2],
    [-45.0, 2.5, 0xfb7185, Math.PI / 2],
  ];
  for (const [cx, cz, col, rot] of parkedSpecs) {
    const pc = createTinyCar(col);
    pc.position.set(cx, 0, cz);
    pc.rotation.y = rot;
    group.add(pc);
  }

  for (const [sx, sz] of [
    [-7.8, 19.6],
    [3.8, 19.6],
    [-22.5, 20.0],
    [16.0, 20.0],
  ]) {
    const sh = createShrub(1.05, true);
    sh.position.set(sx, 0, sz);
    group.add(sh);
  }
  for (const [tx, tz, sc, blossom] of [
    [-23.5, 24.6, 1.05, true],
    [-8.2, 25.0, 0.95, false],
    [4.4, 25.2, 1.0, true],
    [-36.5, 22.5, 1.0, false],
  ] as [number, number, number, boolean][]) {
    const tr = blossom ? createBlossomTree(sc) : createPuffyTree(sc);
    tr.position.set(tx, 0, tz);
    group.add(tr);
  }

  // South-East Corner Block (x ∈ [22.7, 48.3], z ∈ [15.2, 33.8])
  addBlockSidewalk(group, 22.7, 48.3, 15.2, 33.8);
  const seBuildings: { x: number; z: number; rotY?: number; spec: BuildingSpec }[] = [
    {
      x: 29.5,
      z: 23.0,
      rotY: Math.PI,
      spec: {
        w: 7.4,
        h: 3.8,
        d: 6.2,
        bodyColor: 0xd1fae5,
        trimColor: 0xffffff,
        roofColor: 0x34d399,
        awningColor: 0xf472b6,
        floors: 2,
        rooftopDetail: 'GARDEN',
      },
    },
    {
      x: 41.2,
      z: 24.5,
      rotY: Math.PI,
      spec: {
        w: 7.8,
        h: 4.5,
        d: 6.6,
        bodyColor: 0xfde2e4,
        trimColor: 0xffffff,
        roofColor: 0xfb7185,
        floors: 2,
        rooftopDetail: 'AC',
      },
    },
  ];
  for (const item of seBuildings) {
    const b = createCityBuilding(item.spec);
    b.position.set(item.x, 0, item.z);
    if (item.rotY) b.rotation.y = item.rotY;
    group.add(b);
  }

  // South-West Corner Block (x ∈ [-66.3, -43.7], z ∈ [15.2, 33.8])
  addBlockSidewalk(group, -66.3, -43.7, 15.2, 33.8);
  const swBldA = createCityBuilding({
    w: 7.6,
    h: 3.6,
    d: 6.4,
    bodyColor: 0xe0e7ff,
    trimColor: 0xffffff,
    roofColor: 0x818cf8,
    awningColor: 0xfbbf24,
    floors: 2,
    rooftopDetail: 'SIGN',
  });
  swBldA.position.set(-50.5, 0, 23.8);
  swBldA.rotation.y = Math.PI;
  const swBldB = createCityBuilding({
    w: 7.2,
    h: 4.2,
    d: 6.2,
    bodyColor: 0xffedd5,
    trimColor: 0xffffff,
    roofColor: 0xfb923c,
    floors: 2,
    rooftopDetail: 'GARDEN',
  });
  swBldB.position.set(-60.5, 0, 25.0);
  swBldB.rotation.y = Math.PI;
  group.add(swBldA, swBldB);

  // =========================================================================
  // 4) OUTER SOUTH SUBURBAN RING (Across Outer South Ave, z ∈ [38.2, 58])
  // =========================================================================
  addBlockSidewalk(group, -66.3, -43.7, 38.2, 54.5);
  addBlockSidewalk(group, -39.3, 18.3, 38.2, 54.5);
  addBlockSidewalk(group, 22.7, 48.3, 38.2, 54.5);
  addBlockSidewalk(group, 52.7, 78.0, 38.2, 54.5);

  const outerSouthRow: [number, number, number, number, number][] = [
    [-55.5, 45.2, 7.6, 3.6, 0xfef3c7],
    [-31.0, 45.0, 7.4, 3.2, 0xdbeafe],
    [-16.5, 45.4, 7.8, 3.8, 0xffd8be],
    [-2.0, 44.8, 7.2, 3.0, 0xdcfce7],
    [11.5, 45.5, 7.6, 3.6, 0xe9d5ff],
    [30.5, 45.2, 7.8, 4.0, 0xffe5d9],
    [42.2, 45.6, 7.4, 3.8, 0xe0f2fe],
    [61.5, 45.0, 8.0, 4.4, 0xfef3c7],
  ];
  outerSouthRow.forEach(([bx, bz, bw, bh, col], i) => {
    const b = createCityBuilding({
      w: bw,
      h: bh,
      d: 6.2,
      bodyColor: col,
      trimColor: 0xffffff,
      roofColor: 0xcbd5e1,
      floors: 2,
      rooftopDetail: i % 2 === 0 ? 'GARDEN' : 'AC',
    });
    b.position.set(bx, 0, bz);
    b.rotation.y = Math.PI;
    group.add(b);
  });

  // =========================================================================
  // 5) EAST CITY BLOCK (x ∈ [22.7, 48.3], z ∈ [-26.8, +10.8]) + FAR EAST RING
  // =========================================================================
  addBlockSidewalk(group, 22.7, 48.3, -26.8, 10.8);

  const eastBuildings: { x: number; z: number; spec: BuildingSpec }[] = [
    {
      x: 29.0,
      z: 4.2,
      spec: {
        w: 7.4,
        h: 4.2,
        d: 6.4,
        bodyColor: 0xffd8be,
        trimColor: 0xfffdf7,
        roofColor: 0xf2a679,
        awningColor: 0x34d399,
        floors: 2,
        rooftopDetail: 'GARDEN',
        castShadow: true,
      },
    },
    {
      x: 29.8,
      z: -6.8,
      spec: {
        w: 8.2,
        h: 6.8,
        d: 7.2,
        bodyColor: 0xdbeafe,
        trimColor: 0xffffff,
        roofColor: 0x93c5fd,
        floors: 3,
        rooftopDetail: 'WATER_TOWER',
        castShadow: true,
      },
    },
    {
      x: 29.2,
      z: -18.5,
      spec: {
        w: 7.8,
        h: 7.6,
        d: 7.4,
        bodyColor: 0xfef3c7,
        trimColor: 0xffffff,
        roofColor: 0xfcd34d,
        floors: 3,
        rooftopDetail: 'GARDEN',
        castShadow: true,
      },
    },
    {
      x: 41.2,
      z: -11.5,
      spec: {
        w: 8.8,
        h: 10.8,
        d: 8.2,
        bodyColor: 0xe9d5ff,
        trimColor: 0xffffff,
        roofColor: 0xc084fc,
        floors: 5,
        rooftopDetail: 'AC',
      },
    },
    {
      x: 40.8,
      z: 2.5,
      spec: {
        w: 8.0,
        h: 6.8,
        d: 7.4,
        bodyColor: 0xd1fae5,
        trimColor: 0xffffff,
        roofColor: 0x6ee7b7,
        floors: 3,
        rooftopDetail: 'AC',
      },
    },
    {
      x: 41.0,
      z: -21.8,
      spec: {
        w: 7.8,
        h: 8.4,
        d: 6.8,
        bodyColor: 0xfde2e4,
        trimColor: 0xffffff,
        roofColor: 0xf9a8d4,
        floors: 4,
        rooftopDetail: 'WATER_TOWER',
      },
    },
  ];
  for (const item of eastBuildings) {
    const b = createCityBuilding(item.spec);
    b.position.set(item.x, 0, item.z);
    group.add(b);
  }

  // Far East Outer Neighborhood (across Far East Ave x = 50.5 -> x ∈ [52.7, 78])
  addBlockSidewalk(group, 52.7, 78.0, -26.8, 10.8);
  addBlockSidewalk(group, 52.7, 78.0, 15.2, 33.8);
  addBlockSidewalk(group, 52.7, 78.0, -49.8, -31.2);

  const farEastSpecs: [number, number, number, number, number, number][] = [
    [60.5, 4.0, 8.2, 6.2, 7.0, 0xfff1d6],
    [61.5, -8.5, 8.8, 9.6, 7.6, 0xe0f2fe],
    [60.8, -20.5, 8.4, 8.2, 7.2, 0xdcfce7],
    [71.8, -2.5, 8.2, 8.8, 7.4, 0xfde2e4],
    [71.5, -16.0, 8.4, 11.2, 7.6, 0xe0e7ff],
    [60.5, 23.5, 8.0, 5.2, 6.8, 0xffedd5],
    [71.5, 24.5, 7.8, 6.0, 6.8, 0xd1fae5],
    [61.2, -39.5, 8.6, 10.4, 7.8, 0xe9d5ff],
    [72.2, -40.5, 8.4, 9.0, 7.4, 0xfef3c7],
  ];
  farEastSpecs.forEach(([bx, bz, bw, bh, bd, col], i) => {
    const b = createCityBuilding({
      w: bw,
      h: bh,
      d: bd,
      bodyColor: col,
      trimColor: 0xffffff,
      roofColor: 0x94a3b8,
      floors: Math.max(2, Math.round(bh / 2.2)),
      rooftopDetail: i % 3 === 0 ? 'GARDEN' : i % 3 === 1 ? 'WATER_TOWER' : 'AC',
    });
    b.position.set(bx, 0, bz);
    group.add(b);
  });

  // =========================================================================
  // 6) NORTH SKYLINE & OUTER NORTH RING (z ∈ [-49.8, -31.2] & z ∈ [-74, -54.2])
  // =========================================================================
  addBlockSidewalk(group, -66.3, -43.7, -49.8, -31.2);
  addBlockSidewalk(group, -39.3, 18.3, -49.8, -31.2);
  addBlockSidewalk(group, 22.7, 48.3, -49.8, -31.2);
  // Outer North row across Outer North Ave (z = -52)
  addBlockSidewalk(group, -66.3, -43.7, -70.0, -54.2);
  addBlockSidewalk(group, -39.3, 18.3, -70.0, -54.2);
  addBlockSidewalk(group, 22.7, 48.3, -70.0, -54.2);
  addBlockSidewalk(group, 52.7, 78.0, -70.0, -54.2);

  const skylineSpecs: { x: number; z: number; spec: BuildingSpec }[] = [
    // Mid-North block (z ≈ -39)
    {
      x: -55.0,
      z: -39.5,
      spec: {
        w: 8.8,
        h: 9.4,
        d: 7.6,
        bodyColor: 0xe0e7ff,
        trimColor: 0xffffff,
        roofColor: 0x818cf8,
        floors: 4,
        rooftopDetail: 'GARDEN',
      },
    },
    {
      x: -30.5,
      z: -39.5,
      spec: {
        w: 8.6,
        h: 9.2,
        d: 7.6,
        bodyColor: 0xfde2e4,
        trimColor: 0xffffff,
        roofColor: 0xf9a8d4,
        floors: 4,
        rooftopDetail: 'WATER_TOWER',
      },
    },
    {
      x: -16.8,
      z: -40.2,
      spec: {
        w: 9.2,
        h: 12.2,
        d: 8.0,
        bodyColor: 0xe0f2fe,
        trimColor: 0xffffff,
        roofColor: 0x7dd3fc,
        floors: 5,
        rooftopDetail: 'AC',
      },
    },
    {
      x: -2.0,
      z: -39.2,
      spec: {
        w: 8.4,
        h: 8.4,
        d: 7.4,
        bodyColor: 0xfff1d6,
        trimColor: 0xffffff,
        roofColor: 0xfbbf24,
        floors: 4,
        rooftopDetail: 'GARDEN',
      },
    },
    {
      x: 11.8,
      z: -40.2,
      spec: {
        w: 9.0,
        h: 11.4,
        d: 8.2,
        bodyColor: 0xdcfce7,
        trimColor: 0xffffff,
        roofColor: 0x4ade80,
        floors: 5,
        rooftopDetail: 'SIGN',
      },
    },
    {
      x: 29.8,
      z: -39.5,
      spec: {
        w: 8.6,
        h: 10.0,
        d: 7.6,
        bodyColor: 0xffedd5,
        trimColor: 0xffffff,
        roofColor: 0xfb923c,
        floors: 4,
        rooftopDetail: 'WATER_TOWER',
      },
    },
    {
      x: 41.5,
      z: -40.5,
      spec: {
        w: 8.2,
        h: 11.8,
        d: 7.6,
        bodyColor: 0xdbeafe,
        trimColor: 0xffffff,
        roofColor: 0x60a5fa,
        floors: 5,
        rooftopDetail: 'AC',
      },
    },
    // Outer North Skyline Ring (z ≈ -61)
    {
      x: -55.0,
      z: -61.5,
      spec: {
        w: 9.0,
        h: 10.8,
        d: 8.0,
        bodyColor: 0xffedd5,
        trimColor: 0xffffff,
        roofColor: 0xfb923c,
        floors: 5,
        rooftopDetail: 'AC',
      },
    },
    {
      x: -31.5,
      z: -62.0,
      spec: {
        w: 9.4,
        h: 13.0,
        d: 8.2,
        bodyColor: 0xd1fae5,
        trimColor: 0xffffff,
        roofColor: 0x34d399,
        floors: 6,
        rooftopDetail: 'WATER_TOWER',
      },
    },
    {
      x: -14.5,
      z: -61.2,
      spec: {
        w: 8.8,
        h: 10.2,
        d: 7.8,
        bodyColor: 0xfef3c7,
        trimColor: 0xffffff,
        roofColor: 0xfbbf24,
        floors: 4,
        rooftopDetail: 'GARDEN',
      },
    },
    {
      x: 3.5,
      z: -62.2,
      spec: {
        w: 9.4,
        h: 13.4,
        d: 8.2,
        bodyColor: 0xe9d5ff,
        trimColor: 0xffffff,
        roofColor: 0xc084fc,
        floors: 6,
        rooftopDetail: 'AC',
      },
    },
    {
      x: 33.5,
      z: -61.5,
      spec: {
        w: 9.0,
        h: 11.6,
        d: 8.0,
        bodyColor: 0xfde2e4,
        trimColor: 0xffffff,
        roofColor: 0xf472b6,
        floors: 5,
        rooftopDetail: 'GARDEN',
      },
    },
    {
      x: 62.5,
      z: -61.0,
      spec: {
        w: 8.8,
        h: 10.8,
        d: 7.8,
        bodyColor: 0xe0f2fe,
        trimColor: 0xffffff,
        roofColor: 0x38bdf8,
        floors: 5,
        rooftopDetail: 'AC',
      },
    },
  ];
  for (const item of skylineSpecs) {
    const b = createCityBuilding(item.spec);
    b.position.set(item.x, 0, item.z);
    group.add(b);
  }

  // =========================================================================
  // 7) WEST & FAR-WEST BLOCKS (Safely clear of 12-Lot West Yard Annex!)
  // =========================================================================
  addBlockSidewalk(group, -66.3, -43.7, -26.8, 10.8);
  addBlockSidewalk(group, -92.0, -70.7, -26.8, 10.8);
  addBlockSidewalk(group, -92.0, -70.7, 15.2, 33.8);
  addBlockSidewalk(group, -92.0, -70.7, -49.8, -31.2);
  addBlockSidewalk(group, -92.0, -70.7, -70.0, -54.2);
  addBlockSidewalk(group, -92.0, -70.7, 38.2, 54.5);

  const westSpecs: { x: number; z: number; spec: BuildingSpec }[] = [
    {
      x: -50.5,
      z: 3.5,
      spec: {
        w: 7.6,
        h: 5.8,
        d: 7.2,
        bodyColor: 0xfee2d5,
        trimColor: 0xfffdf7,
        roofColor: 0xe76f51,
        awningColor: 0x38bdf8,
        floors: 3,
        rooftopDetail: 'WATER_TOWER',
      },
    },
    {
      x: -51.0,
      z: -10.5,
      spec: {
        w: 8.0,
        h: 8.2,
        d: 7.6,
        bodyColor: 0xe0e7ff,
        trimColor: 0xffffff,
        roofColor: 0x818cf8,
        floors: 4,
        rooftopDetail: 'GARDEN',
      },
    },
    {
      x: -59.8,
      z: -20.5,
      spec: {
        w: 7.8,
        h: 7.2,
        d: 7.2,
        bodyColor: 0xd1fae5,
        trimColor: 0xffffff,
        roofColor: 0x34d399,
        floors: 3,
        rooftopDetail: 'AC',
      },
    },
    {
      x: -60.2,
      z: -2.0,
      spec: {
        w: 7.6,
        h: 6.4,
        d: 7.2,
        bodyColor: 0xfef3c7,
        trimColor: 0xffffff,
        roofColor: 0xfbbf24,
        floors: 3,
        rooftopDetail: 'SIGN',
      },
    },
    // Far-West outer row (across x = -68.5)
    {
      x: -78.5,
      z: 2.5,
      spec: {
        w: 8.2,
        h: 7.0,
        d: 7.6,
        bodyColor: 0xfde2e4,
        trimColor: 0xffffff,
        roofColor: 0xf9a8d4,
        floors: 3,
        rooftopDetail: 'GARDEN',
      },
    },
    {
      x: -79.2,
      z: -13.5,
      spec: {
        w: 8.6,
        h: 9.6,
        d: 8.0,
        bodyColor: 0xe0f2fe,
        trimColor: 0xffffff,
        roofColor: 0x7dd3fc,
        floors: 4,
        rooftopDetail: 'WATER_TOWER',
      },
    },
    {
      x: -78.8,
      z: 24.0,
      spec: {
        w: 8.0,
        h: 5.2,
        d: 7.0,
        bodyColor: 0xdcfce7,
        trimColor: 0xffffff,
        roofColor: 0x4ade80,
        floors: 2,
        rooftopDetail: 'AC',
      },
    },
    {
      x: -79.0,
      z: -39.5,
      spec: {
        w: 8.6,
        h: 10.2,
        d: 7.8,
        bodyColor: 0xe9d5ff,
        trimColor: 0xffffff,
        roofColor: 0xc084fc,
        floors: 5,
        rooftopDetail: 'AC',
      },
    },
    {
      x: -79.2,
      z: -61.5,
      spec: {
        w: 8.8,
        h: 11.0,
        d: 8.0,
        bodyColor: 0xdbeafe,
        trimColor: 0xffffff,
        roofColor: 0x60a5fa,
        floors: 5,
        rooftopDetail: 'WATER_TOWER',
      },
    },
    {
      x: -78.6,
      z: 45.2,
      spec: {
        w: 7.8,
        h: 4.2,
        d: 6.4,
        bodyColor: 0xffe5d9,
        trimColor: 0xffffff,
        roofColor: 0xf4a261,
        floors: 2,
        rooftopDetail: 'GARDEN',
      },
    },
  ];
  for (const item of westSpecs) {
    const b = createCityBuilding(item.spec);
    b.position.set(item.x, 0, item.z);
    group.add(b);
  }

  // Airy boulevard trees woven between outer city blocks
  const cityTrees: [number, number, number, boolean][] = [
    [24.4, -1.2, 0.95, false],
    [24.4, -12.6, 1.0, true],
    [35.2, -1.0, 1.05, false],
    [35.8, -22.5, 1.05, true],
    [55.5, -2.2, 1.0, false],
    [55.5, -14.5, 1.05, true],
    [55.5, 29.0, 1.0, false],
    [-23.2, -33.2, 1.05, true],
    [-9.2, -33.2, 1.1, false],
    [4.8, -33.2, 1.0, true],
    [17.5, -33.2, 1.05, false],
    [-46.2, -33.2, 1.05, true],
    [-45.2, -4.5, 1.05, false],
    [-45.2, -20.5, 1.1, true],
    [-45.2, 8.5, 0.95, false],
    [-73.5, -5.5, 1.05, true],
    [-73.5, 18.5, 1.0, false],
    [-23.5, 44.5, 1.0, true],
    [4.5, 44.5, 1.05, false],
    [36.5, 29.5, 1.0, true],
  ];
  for (const [tx, tz, sc, blossom] of cityTrees) {
    const tr = blossom ? createBlossomTree(sc, 0xffb7d5, 0xffd6e7, false) : createPuffyTree(sc);
    tr.position.set(tx, 0, tz);
    group.add(tr);
  }

  // Bake ALL ~4,500 static city meshes (buildings, windows, roads, dashes, park, trees) into ~4 draw calls!
  const bakedCity = bakeStaticGroup(group, { disposeSource: true });
  bakedCity.add(fountainWater);

  // =========================================================================
  // 8) CRUISING NEIGHBORHOOD TRAFFIC (Each car baked into 2 draw calls!)
  // =========================================================================
  const makeBakedCar = (color: number) => bakeStaticGroup(createTinyCar(color), { disposeSource: true });

  const yellowTaxi = makeBakedCar(0xfacc15);
  yellowTaxi.position.set(19.5, 0, -28);
  yellowTaxi.rotation.y = -Math.PI / 2;
  bakedCity.add(yellowTaxi);
  vehicles.push({
    mesh: yellowTaxi,
    axis: 'z',
    dir: 1,
    min: -82,
    max: 74,
    speed: 4.0,
  });

  const coralCar = makeBakedCar(0xf472b6);
  coralCar.position.set(21.5, 0, 24);
  coralCar.rotation.y = Math.PI / 2;
  bakedCity.add(coralCar);
  vehicles.push({
    mesh: coralCar,
    axis: 'z',
    dir: -1,
    min: -82,
    max: 74,
    speed: 3.4,
  });

  const westCar = makeBakedCar(0x818cf8);
  westCar.position.set(-40.5, 0, -18);
  westCar.rotation.y = -Math.PI / 2;
  bakedCity.add(westCar);
  vehicles.push({
    mesh: westCar,
    axis: 'z',
    dir: 1,
    min: -82,
    max: 74,
    speed: 3.6,
  });

  const northVan = makeBakedCar(0x34d399);
  northVan.position.set(-28, 0, -28.0);
  bakedCity.add(northVan);
  vehicles.push({
    mesh: northVan,
    axis: 'x',
    dir: 1,
    min: -98,
    max: 88,
    speed: 3.8,
  });

  const southSedan = makeBakedCar(0xfb923c);
  southSedan.position.set(22, 0, 35.0);
  southSedan.rotation.y = Math.PI;
  bakedCity.add(southSedan);
  vehicles.push({
    mesh: southSedan,
    axis: 'x',
    dir: -1,
    min: -98,
    max: 88,
    speed: 3.5,
  });

  return { group: bakedCity, vehicles, fountainWater };
}
