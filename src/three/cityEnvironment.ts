import * as THREE from 'three';
import {
  createChubbyCat,
  createPuffyTree,
  createTinyCar,
  inkedBox,
  toonMat,
} from './catModels';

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
 * Pastel cherry-blossom / autumn-accent tree for park & street variety
 */
function createBlossomTree(scale = 1, crownA = 0xffb7d5, crownB = 0xffd6e7): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.22, 1.0, 20),
    toonMat(0x9c6e50)
  );
  trunk.position.y = 0.5;
  trunk.castShadow = true;
  const c1 = new THREE.Mesh(new THREE.SphereGeometry(0.82, 28, 22), toonMat(crownA));
  c1.position.set(0, 1.42, 0);
  c1.castShadow = true;
  const c2 = new THREE.Mesh(new THREE.SphereGeometry(0.58, 24, 18), toonMat(crownB));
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
  const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.46, 20, 16), toonMat(0x6cc264));
  b1.scale.set(1.25, 0.78, 1.1);
  b1.position.y = 0.28;
  const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 14), toonMat(0x8be072));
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
        new THREE.SphereGeometry(0.085, 10, 10),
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
    new THREE.CylinderGeometry(0.13, 0.17, 0.28, 16),
    toonMat(0x475569)
  );
  base.position.y = 0.14;
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.07, 2.35, 12),
    toonMat(0x64748b)
  );
  pole.position.y = 1.3;
  const cap = new THREE.Mesh(
    new THREE.ConeGeometry(0.2, 0.16, 16),
    toonMat(0x475569)
  );
  cap.position.y = 2.66;
  const globe = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 16, 14),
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
    new THREE.CylinderGeometry(0.24, 0.24, 0.06, 20),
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
    castShadow = true,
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

  // Ground-floor door + optional cute striped cafe/shop awning on +Z & -X sides
  const door = inkedBox(1.15, 1.45, 0.08, 0x7c5c49, false, true);
  door.position.set(0, 0.32 + 0.75, d / 2 + 0.03);
  g.add(door);

  if (awningColor) {
    const awning = inkedBox(w * 0.72, 0.22, 0.85, awningColor, true, true);
    awning.position.set(0, 0.32 + 1.65, d / 2 + 0.42);
    awning.rotation.x = 0.22;
    g.add(awning);
  }

  // Crisp pastel windows across front (+Z), west (-X), and east (+X) faces
  const winMat = toonMat(windowColor);
  const frameMat = toonMat(0xffffff);
  const floorStep = h / Math.max(1, floors);
  const colsFront = Math.max(2, Math.floor(w / 1.9));
  const colsSide = Math.max(2, Math.floor(d / 1.9));

  for (let fl = 0; fl < floors; fl++) {
    const wy = 0.32 + fl * floorStep + floorStep * 0.56;
    // Skip ground-floor center door on front face
    for (let c = 0; c < colsFront; c++) {
      const wx = -w / 2 + ((c + 0.5) / colsFront) * w;
      if (fl === 0 && Math.abs(wx) < 0.95) continue;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.96, 0.06), frameMat);
      frame.position.set(wx, wy, d / 2 + 0.02);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.76, 0.08), winMat);
      pane.position.set(wx, wy, d / 2 + 0.03);
      g.add(frame, pane);
    }

    // West (-X) face windows (always facing the isometric camera on East-side buildings!)
    for (let c = 0; c < colsSide; c++) {
      const wz = -d / 2 + ((c + 0.5) / colsSide) * d;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.96, 0.96), frameMat);
      frame.position.set(-w / 2 - 0.02, wy, wz);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.76, 0.76), winMat);
      pane.position.set(-w / 2 - 0.03, wy, wz);
      g.add(frame, pane);
    }

    // East (+X) face windows (visible on West-side & South-side buildings!)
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
      new THREE.CylinderGeometry(0.04, 0.04, 1.0, 10),
      toonMat(0x64748b)
    );
    umbrellaPole.position.set(w * 0.22, ry + 0.5, d * 0.15);
    const umbrella = new THREE.Mesh(
      new THREE.ConeGeometry(0.72, 0.36, 16),
      toonMat(0xff758f)
    );
    umbrella.position.set(w * 0.22, ry + 1.05, d * 0.15);
    g.add(planter1, shrub, umbrellaPole, umbrella);
  } else if (rooftopDetail === 'WATER_TOWER') {
    const legs = inkedBox(0.95, 0.65, 0.95, 0x94a3b8, false, true);
    legs.position.set(-w * 0.2, ry + 0.32, -d * 0.18);
    const tank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.58, 0.62, 1.05, 24),
      toonMat(0xd4a373)
    );
    tank.position.set(-w * 0.2, ry + 1.15, -d * 0.18);
    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(0.68, 0.42, 24),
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

/**
 * Builds the entire sunny, breathable pastel neighborhood surrounding Paw Street Tower:
 * - "Paw Park" behind the building (pond, fountain, walking paths, benches, cherry blossoms, lounging cats)
 * - East & West cross streets with crosswalks & cruising city cars
 * - Airy pastel city blocks off to the East, West (safely clear of 12-lot yard annex), and North skyline
 * - Low, cozy promenade shops across the South street so the camera never feels blocked or claustrophobic!
 */
export function createCityEnvironment(): CityEnvironmentResult {
  const group = new THREE.Group();
  const vehicles: CityVehicle[] = [];

  // =========================================================================
  // 1) CITY ROAD NETWORK (Cross Streets + North Boulevard + Crosswalks)
  // =========================================================================
  // East Cross Street (x = 20.5)
  const eastRoad = inkedBox(4.4, 0.1, 96, 0xb0bac8, false, false);
  eastRoad.position.set(20.5, -0.072, -4);
  group.add(eastRoad);
  for (let sz = -46; sz <= 38; sz += 3.6) {
    if (Math.abs(sz - 13.0) < 3.4 || Math.abs(sz - -29.0) < 3.4) continue;
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, 1.8), toonMat(0xfffdf7));
    dash.position.set(20.5, -0.01, sz);
    group.add(dash);
  }

  // West Cross Street (x = -41.5 — safely clear of West Yard Annex sidewalk at -37.75!)
  const westRoad = inkedBox(4.4, 0.1, 96, 0xb0bac8, false, false);
  westRoad.position.set(-41.5, -0.072, -4);
  group.add(westRoad);
  for (let sz = -46; sz <= 38; sz += 3.6) {
    if (Math.abs(sz - 13.0) < 3.4 || Math.abs(sz - -29.0) < 3.4) continue;
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, 1.8), toonMat(0xfffdf7));
    dash.position.set(-41.5, -0.01, sz);
    group.add(dash);
  }

  // North Parkside Boulevard (z = -29.0, behind Paw Park)
  const northRoad = inkedBox(136, 0.1, 4.2, 0xb0bac8, false, false);
  northRoad.position.set(-4, -0.073, -29.0);
  group.add(northRoad);
  for (let sx = -62; sx <= 54; sx += 3.6) {
    if (Math.abs(sx - 20.5) < 3.2 || Math.abs(sx - -41.5) < 3.2) continue;
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.02, 0.2), toonMat(0xfffdf7));
    dash.position.set(sx, -0.01, -29.0);
    group.add(dash);
  }

  // Crisp zebra crosswalks at key pedestrian crossings
  addCrosswalk(group, -8.2, 13.0, 'EW'); // Front lobby crossing
  addCrosswalk(group, 17.5, 13.0, 'EW'); // East intersection west leg
  addCrosswalk(group, 20.5, 9.8, 'NS'); // East intersection north leg
  addCrosswalk(group, 20.5, 16.2, 'NS'); // East intersection south leg

  // =========================================================================
  // 2) "PAW PARK" BEHIND THE BUILDING (z ∈ [-11.5, -26.2], x ∈ [-23, +16.5])
  // =========================================================================
  // Lush soft-emerald park lawn pad with gentle stone curb
  const parkLawn = inkedBox(38.5, 0.09, 14.2, 0xbfe893, false, true);
  parkLawn.position.set(-3.2, -0.055, -18.8);
  group.add(parkLawn);

  // Warm cream pebble walking paths forming an airy park loop + entrance from office!
  const pathMat = 0xf4ead6;
  const pathNorth = inkedBox(31.5, 0.06, 1.8, pathMat, false, false);
  pathNorth.position.set(-3.2, -0.005, -23.6);
  const pathSouth = inkedBox(31.5, 0.06, 1.8, pathMat, false, false);
  pathSouth.position.set(-3.2, -0.005, -13.6);
  const pathWest = inkedBox(1.8, 0.06, 11.4, pathMat, false, false);
  pathWest.position.set(-18.1, -0.005, -18.6);
  const pathEast = inkedBox(1.8, 0.06, 11.4, pathMat, false, false);
  pathEast.position.set(11.7, -0.005, -18.6);
  // Connector walk from behind the office straight into the park
  const pathEntry = inkedBox(2.2, 0.06, 3.8, pathMat, false, false);
  pathEntry.position.set(1.2, -0.005, -11.8);
  group.add(pathNorth, pathSouth, pathWest, pathEast, pathEntry);

  // Sparkling circular turquoise park pond + tiered stone fountain!
  const pondRim = new THREE.Mesh(
    new THREE.CylinderGeometry(4.35, 4.55, 0.24, 48),
    toonMat(0xe5ddd0)
  );
  pondRim.position.set(-2.5, 0.06, -18.6);
  const pondWater = new THREE.Mesh(
    new THREE.CylinderGeometry(3.95, 3.95, 0.2, 48),
    toonMat(0x7dd3fc)
  );
  pondWater.position.set(-2.5, 0.1, -18.6);

  // Tiered pastel stone fountain in pond center
  const fBase = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.35, 0.45, 32),
    toonMat(0xf5efe6)
  );
  fBase.position.set(-2.5, 0.35, -18.6);
  const fStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.38, 1.1, 24),
    toonMat(0xf5efe6)
  );
  fStem.position.set(-2.5, 0.95, -18.6);
  const fBowl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 0.45, 0.32, 32),
    toonMat(0xfffdf8)
  );
  fBowl.position.set(-2.5, 1.35, -18.6);
  const fountainWater = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 20, 16),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
  );
  fountainWater.scale.set(1.1, 1.45, 1.1);
  fountainWater.position.set(-2.5, 1.75, -18.6);
  group.add(pondRim, pondWater, fBase, fStem, fBowl, fountainWater);

  // Cute lily pads floating on the pond
  for (const [lx, lz] of [
    [-4.6, -17.3],
    [-0.5, -17.0],
    [-4.1, -20.2],
    [-0.3, -19.8],
  ]) {
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.04, 18),
      toonMat(0x4ade80)
    );
    pad.position.set(lx, 0.21, lz);
    group.add(pad);
  }

  // Park benches facing the pond
  const benchCoords: [number, number, number][] = [
    [-2.5, -14.7, Math.PI],
    [-2.5, -22.5, 0],
    [-8.6, -18.6, Math.PI / 2],
    [3.8, -18.6, -Math.PI / 2],
  ];
  for (const [bx, bz, rotY] of benchCoords) {
    const b = createParkBench();
    b.position.set(bx, 0.02, bz);
    b.rotation.y = rotY;
    group.add(b);
  }

  // Two cute park cats enjoying the sunny afternoon!
  const parkCat1 = createChubbyCat('GINGER', 'AMBIENT');
  parkCat1.group.position.set(-1.3, 0.04, -14.9);
  parkCat1.group.rotation.y = Math.PI - 0.35;
  const parkCat2 = createChubbyCat('RAGDOLL', 'AMBIENT');
  parkCat2.group.position.set(5.2, 0.04, -17.4);
  parkCat2.group.rotation.y = -0.8;
  group.add(parkCat1.group, parkCat2.group);

  // Cozy Park Pavilion / Gazebo on the quiet West end of Paw Park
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
      new THREE.CylinderGeometry(0.09, 0.09, 2.0, 12),
      toonMat(0xfffdf8)
    );
    pillar.position.set(
      -13.6 + Math.cos(ang) * 1.95,
      1.12,
      -18.6 + Math.sin(ang) * 1.95
    );
    group.add(pillar);
  }

  // Park trees (mix of lush puffy green & pastel cherry blossom!) + flower shrubs
  const parkTrees: [number, number, number, boolean][] = [
    [-20.8, -14.0, 1.1, false],
    [-20.6, -23.4, 1.15, true],
    [-10.5, -24.8, 1.0, false],
    [4.5, -24.8, 1.15, true],
    [13.8, -23.5, 1.05, false],
    [14.2, -14.2, 1.1, true],
    [8.2, -16.8, 0.95, false],
    [-8.8, -14.6, 0.92, true],
  ];
  for (const [tx, tz, sc, isBlossom] of parkTrees) {
    const tr = isBlossom ? createBlossomTree(sc) : createPuffyTree(sc);
    tr.position.set(tx, 0, tz);
    group.add(tr);
  }

  const shrubCoords: [number, number, number][] = [
    [-6.6, -15.2, 0.95],
    [1.6, -15.2, 0.9],
    [-6.8, -22.2, 1.0],
    [2.0, -22.2, 0.95],
    [8.2, -20.5, 0.9],
    [-16.4, -14.8, 0.85],
    [-16.4, -22.4, 0.85],
  ];
  for (const [sx, sz, sc] of shrubCoords) {
    const sh = createShrub(sc, true);
    sh.position.set(sx, 0.02, sz);
    group.add(sh);
  }

  // =========================================================================
  // 3) FRONT STREET SIDEWALK DETAILS & LOW SOUTH CITY PROMENADE
  // =========================================================================
  // Bus Stop right on the front sidewalk
  const busStop = createBusStop();
  busStop.position.set(5.2, 0.02, 10.0);
  group.add(busStop);

  // Street lamps along the front avenue & flanking the park paths
  const lampCoords: [number, number][] = [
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
  ];
  for (const [lx, lz] of lampCoords) {
    const lamp = createStreetLamp();
    lamp.position.set(lx, 0, lz);
    group.add(lamp);
  }

  // South Sidewalk Promenade across the front street (split cleanly around East/West cross streets!)
  const southWalkMain = inkedBox(57.6, 0.12, 4.2, 0xffe8cb, false, true);
  southWalkMain.position.set(-10.5, -0.06, 17.3);
  const southWalkEast = inkedBox(24.0, 0.12, 4.2, 0xffe8cb, false, true);
  southWalkEast.position.set(34.7, -0.06, 17.3);
  group.add(southWalkMain, southWalkEast);

  // Two cute LOW single-story neighborhood shops across the street (never blocking our tower!)
  const southShopA = createCityBuilding({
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
  });
  southShopA.position.set(-14.5, 0, 23.2);
  southShopA.rotation.y = Math.PI; // Face toward the street!
  group.add(southShopA);

  const southShopB = createCityBuilding({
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
  });
  southShopB.position.set(10.5, 0, 23.4);
  southShopB.rotation.y = Math.PI;
  group.add(southShopB);

  // Open green lawn & flowering shrubs between the two south shops so the front view stays airy!
  for (const [sx, sz] of [
    [-4.5, 19.6],
    [-0.5, 19.8],
    [3.5, 19.6],
    [-22.5, 19.5],
    [16.5, 19.5],
  ]) {
    const sh = createShrub(1.05, true);
    sh.position.set(sx, 0, sz);
    group.add(sh);
  }
  for (const [tx, tz, sc, blossom] of [
    [-26.5, 22.0, 1.05, true],
    [-5.5, 24.0, 0.95, false],
    [2.5, 24.2, 1.0, true],
    [28.5, 21.8, 1.1, false],
  ] as [number, number, number, boolean][]) {
    const tr = blossom ? createBlossomTree(sc) : createPuffyTree(sc);
    tr.position.set(tx, 0, tz);
    group.add(tr);
  }

  // =========================================================================
  // 4) EAST CITY BLOCK (Across East Cross Street, x ≥ 23.2 — Airy & Spaced!)
  // =========================================================================
  const eastSidewalk = inkedBox(24, 0.12, 36.5, 0xffe8cb, false, true);
  eastSidewalk.position.set(34.7, -0.06, -7.8);
  group.add(eastSidewalk);

  // Cozy 2-story Peach Cat Café on the corner (x = 28.5, z = 4.2)
  const eastCafe = createCityBuilding({
    w: 7.4,
    h: 4.2,
    d: 6.4,
    bodyColor: 0xffd8be,
    trimColor: 0xfffdf7,
    roofColor: 0xf2a679,
    awningColor: 0x34d399,
    floors: 2,
    rooftopDetail: 'GARDEN',
  });
  eastCafe.position.set(29.0, 0, 4.2);
  group.add(eastCafe);

  // Airy 3-story Sky-Blue Boutique Office (x = 29.8, z = -6.8)
  const eastBlue = createCityBuilding({
    w: 8.2,
    h: 6.8,
    d: 7.2,
    bodyColor: 0xdbeafe,
    trimColor: 0xffffff,
    roofColor: 0x93c5fd,
    floors: 3,
    rooftopDetail: 'WATER_TOWER',
  });
  eastBlue.position.set(29.8, 0, -6.8);
  group.add(eastBlue);

  // Sunny 3-story Butter-Yellow Corner Apartments overlooking Paw Park (x = 29.2, z = -18.5)
  const eastYellow = createCityBuilding({
    w: 7.8,
    h: 7.6,
    d: 7.4,
    bodyColor: 0xfef3c7,
    trimColor: 0xffffff,
    roofColor: 0xfcd34d,
    floors: 3,
    rooftopDetail: 'GARDEN',
  });
  eastYellow.position.set(29.2, 0, -18.5);
  group.add(eastYellow);

  // Taller Pastel Lavender Backdrop Tower set further East (x = 41.2, z = -11.5)
  const eastBack = createCityBuilding({
    w: 9.0,
    h: 11.2,
    d: 8.4,
    bodyColor: 0xe9d5ff,
    trimColor: 0xffffff,
    roofColor: 0xc084fc,
    floors: 5,
    rooftopDetail: 'AC',
    castShadow: false,
  });
  eastBack.position.set(41.2, 0, -11.5);
  group.add(eastBack);

  // Mint Mid-Rise set back East-South (x = 40.5, z = 2.5)
  const eastMint = createCityBuilding({
    w: 8.2,
    h: 7.0,
    d: 7.6,
    bodyColor: 0xd1fae5,
    trimColor: 0xffffff,
    roofColor: 0x6ee7b7,
    floors: 3,
    rooftopDetail: 'AC',
    castShadow: false,
  });
  eastMint.position.set(40.5, 0, 2.5);
  group.add(eastMint);

  // East block corner trees & plaza shrubs for breathing room
  for (const [tx, tz, sc, blossom] of [
    [24.4, -1.2, 0.95, false],
    [24.4, -12.6, 1.0, true],
    [35.2, -1.0, 1.05, false],
    [35.8, -22.5, 1.05, true],
  ] as [number, number, number, boolean][]) {
    const tr = blossom ? createBlossomTree(sc) : createPuffyTree(sc);
    tr.position.set(tx, 0, tz);
    group.add(tr);
  }

  // =========================================================================
  // 5) NORTH SKYLINE BACKDROP (Across North Parkside Blvd, z ≈ -36..-40)
  // =========================================================================
  const northWalkMain = inkedBox(57.6, 0.12, 12.5, 0xffe8cb, false, true);
  northWalkMain.position.set(-10.5, -0.06, -37.5);
  const northWalkEast = inkedBox(24.0, 0.12, 12.5, 0xffe8cb, false, true);
  northWalkEast.position.set(34.7, -0.06, -37.5);
  group.add(northWalkMain, northWalkEast);

  const skylineSpecs: { x: number; z: number; spec: BuildingSpec }[] = [
    {
      x: -29.5,
      z: -37.5,
      spec: {
        w: 8.5,
        h: 9.2,
        d: 7.5,
        bodyColor: 0xfde2e4,
        trimColor: 0xffffff,
        roofColor: 0xf9a8d4,
        floors: 4,
        rooftopDetail: 'WATER_TOWER',
        castShadow: false,
      },
    },
    {
      x: -16.5,
      z: -38.0,
      spec: {
        w: 9.2,
        h: 12.4,
        d: 8.0,
        bodyColor: 0xe0f2fe,
        trimColor: 0xffffff,
        roofColor: 0x7dd3fc,
        floors: 5,
        rooftopDetail: 'AC',
        castShadow: false,
      },
    },
    {
      x: -2.0,
      z: -37.2,
      spec: {
        w: 8.4,
        h: 8.4,
        d: 7.4,
        bodyColor: 0xfff1d6,
        trimColor: 0xffffff,
        roofColor: 0xfbbf24,
        floors: 4,
        rooftopDetail: 'GARDEN',
        castShadow: false,
      },
    },
    {
      x: 11.8,
      z: -38.2,
      spec: {
        w: 9.0,
        h: 11.5,
        d: 8.2,
        bodyColor: 0xdcfce7,
        trimColor: 0xffffff,
        roofColor: 0x4ade80,
        floors: 5,
        rooftopDetail: 'SIGN',
        castShadow: false,
      },
    },
    {
      x: 29.5,
      z: -37.5,
      spec: {
        w: 8.8,
        h: 10.2,
        d: 7.8,
        bodyColor: 0xffedd5,
        trimColor: 0xffffff,
        roofColor: 0xfb923c,
        floors: 4,
        rooftopDetail: 'WATER_TOWER',
        castShadow: false,
      },
    },
  ];
  for (const item of skylineSpecs) {
    const b = createCityBuilding(item.spec);
    b.position.set(item.x, 0, item.z);
    group.add(b);
  }

  for (const [tx, tz, sc, blossom] of [
    [-23.2, -33.2, 1.05, true],
    [-9.2, -33.2, 1.1, false],
    [4.8, -33.2, 1.0, true],
    [17.5, -33.2, 1.05, false],
  ] as [number, number, number, boolean][]) {
    const tr = blossom ? createBlossomTree(sc) : createPuffyTree(sc);
    tr.position.set(tx, 0, tz);
    group.add(tr);
  }

  // =========================================================================
  // 6) FAR WEST BLOCK (x ≤ -44 — safely past expanded 12-lot West Yard!)
  // =========================================================================
  const westWalk = inkedBox(14, 0.12, 34, 0xffe8cb, false, true);
  westWalk.position.set(-51.0, -0.06, -6.5);
  group.add(westWalk);

  const westLoftA = createCityBuilding({
    w: 7.6,
    h: 5.8,
    d: 7.4,
    bodyColor: 0xfee2d5,
    trimColor: 0xfffdf7,
    roofColor: 0xe76f51,
    floors: 3,
    rooftopDetail: 'WATER_TOWER',
    castShadow: false,
  });
  westLoftA.position.set(-50.5, 0, 2.5);
  group.add(westLoftA);

  const westLoftB = createCityBuilding({
    w: 8.0,
    h: 8.2,
    d: 7.8,
    bodyColor: 0xe0e7ff,
    trimColor: 0xffffff,
    roofColor: 0x818cf8,
    floors: 4,
    rooftopDetail: 'GARDEN',
    castShadow: false,
  });
  westLoftB.position.set(-50.8, 0, -11.5);
  group.add(westLoftB);

  for (const [tx, tz, sc] of [
    [-45.2, -4.5, 1.05],
    [-45.2, -20.5, 1.1],
    [-45.2, 8.5, 0.95],
  ] as [number, number, number][]) {
    const tr = createPuffyTree(sc);
    tr.position.set(tx, 0, tz);
    group.add(tr);
  }

  // =========================================================================
  // 7) CRUISING NEIGHBORHOOD TRAFFIC (Yellow Taxi + Mint Van on Cross & North Roads!)
  // =========================================================================
  const yellowTaxi = createTinyCar(0xfacc15);
  yellowTaxi.position.set(19.5, 0, -28);
  yellowTaxi.rotation.y = -Math.PI / 2; // Facing +Z
  group.add(yellowTaxi);
  vehicles.push({
    mesh: yellowTaxi,
    axis: 'z',
    dir: 1,
    min: -42,
    max: 32,
    speed: 4.0,
  });

  const coralCar = createTinyCar(0xf472b6);
  coralCar.position.set(21.5, 0, 24);
  coralCar.rotation.y = Math.PI / 2; // Facing -Z
  group.add(coralCar);
  vehicles.push({
    mesh: coralCar,
    axis: 'z',
    dir: -1,
    min: -42,
    max: 32,
    speed: 3.4,
  });

  const northVan = createTinyCar(0x34d399);
  northVan.position.set(-28, 0, -28.0);
  group.add(northVan);
  vehicles.push({
    mesh: northVan,
    axis: 'x',
    dir: 1,
    min: -48,
    max: 44,
    speed: 3.8,
  });

  return { group, vehicles, fountainWater };
}
