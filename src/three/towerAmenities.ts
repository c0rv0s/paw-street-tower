import * as THREE from 'three';
import { CatBreed } from '../engine/types';
import {
  basicMat,
  CatMeshRig,
  createChubbyCat,
  createPottedPlant,
  inkedBox,
  toonMat,
} from './catModels';
import {
  AMENITY_CENTER_X,
  AMENITY_W,
  BUILDING_CENTER_X,
  BUILDING_D,
  BUILDING_MIN_X,
  BUILDING_W,
  ROOM_D,
} from './layout';

export interface AnimatedSocialCat {
  rig: CatMeshRig;
  baseY: number;
  phase: number;
  mode: 'CHAT' | 'BARISTA' | 'LOUNGE' | 'PARTY';
}

export interface FloorAmenityResult {
  staticGroup: THREE.Group;
  cats: AnimatedSocialCat[];
}

export interface RooftopPartyResult {
  staticGroup: THREE.Group;
  dynamicGroup: THREE.Group;
  partyCats: AnimatedSocialCat[];
  poolWater: THREE.Mesh;
  floaties: THREE.Object3D[];
  partyBulbs: THREE.Mesh[];
}

const PASTRY_GLASS_MAT = new THREE.MeshToonMaterial({
  color: 0xe0f2fe,
  transparent: true,
  opacity: 0.5,
});

const GLASS_RAIL_MAT = new THREE.MeshToonMaterial({
  color: 0xbaf0ff,
  transparent: true,
  opacity: 0.38,
  depthWrite: false,
});

const POOL_WATER_MAT = new THREE.MeshToonMaterial({
  color: 0x38e8ff,
  transparent: true,
  opacity: 0.78,
});

/**
 * Adds crisp framed panoramic windows with white mullions & sunlit sky panes along
 * a floor's North, West, and South exterior walls!
 */
export function buildFloorWindows(fy: number): THREE.Group {
  const g = new THREE.Group();

  const addWindow = (x: number, y: number, z: number, w: number, h: number, rotY = 0) => {
    const wg = new THREE.Group();
    wg.position.set(x, y, z);
    wg.rotation.y = rotY;
    // Outer crisp cream frame
    const frame = inkedBox(w + 0.24, h + 0.24, 0.14, 0xffffff, false, false);
    // Sunlit sky glass pane
    const glass = inkedBox(w, h, 0.18, 0xa5e4ff, false, false);
    // Crisp window sill
    const sill = inkedBox(w + 0.34, 0.12, 0.26, 0xfff8e7, false, true);
    sill.position.y = -h / 2 - 0.1;
    // Center vertical mullion + horizontal transom bar
    const mullV = inkedBox(0.08, h + 0.04, 0.22, 0xffffff, false, false);
    const mullH = inkedBox(w + 0.04, 0.07, 0.22, 0xffffff, false, false);
    mullH.position.y = h * 0.12;
    wg.add(frame, glass, sill, mullV, mullH);
    g.add(wg);
  };

  // North exterior wall windows (one big double window behind every room + amenity suite!)
  for (const wx of [-7.4, 0.4, 8.2]) {
    addWindow(wx, fy + 1.55, -8.88, 3.6, 1.45, 0);
  }
  addWindow(AMENITY_CENTER_X, fy + 1.55, -8.88, 2.5, 1.45, 0);

  // West exterior wall windows flanking the lobby/hallway
  addWindow(BUILDING_MIN_X + 0.06, fy + 1.55, -5.4, 3.2, 1.45, Math.PI / 2);
  addWindow(BUILDING_MIN_X + 0.06, fy + 1.55, 5.4, 3.2, 1.45, Math.PI / 2);

  // Low South glass parapet accents (open view into rooms!)
  for (const wx of [-7.4, 0.4, 8.2, AMENITY_CENTER_X]) {
    const sill = inkedBox(wx === AMENITY_CENTER_X ? 2.6 : 4.2, 0.14, 0.32, 0xffffff, false, false);
    sill.position.set(wx, fy + 0.56, 8.92);
    g.add(sill);
  }

  return g;
}

/**
 * Builds 2 themed non-production Amenity Rooms on the East Wing of EVERY floor
 * (Meeting Room, Espresso Bar, Break Room, Lobby Reception, Catnap Arcade, Zen Tea Studio)
 * complete with detailed pastel furniture and ambient socializing cats!
 */
export function buildFloorAmenityWing(floor: number, fy: number, includeCats: boolean): FloorAmenityResult {
  const staticGroup = new THREE.Group();
  const cats: AnimatedSocialCat[] = [];

  const spawnSocialCat = (
    breed: CatBreed,
    wx: number,
    wz: number,
    rotY: number,
    mode: AnimatedSocialCat['mode'],
    phase: number
  ) => {
    if (!includeCats) return;
    const rig = createChubbyCat(breed, 'AMBIENT');
    rig.group.position.set(wx, fy + 0.14, wz);
    rig.group.rotation.y = rotY;
    cats.push({ rig, baseY: fy + 0.14, phase, mode });
  };

  // Partition wall separating Production Col 2 from the East Amenity Wing
  for (const isNorth of [true, false]) {
    const rz = isNorth ? -5.4 : 5.4;
    const wallSep = inkedBox(0.22, 1.9, ROOM_D, 0xb5ebe2, true, true);
    wallSep.position.set(AMENITY_CENTER_X - AMENITY_W / 2 - 0.06, fy + 0.95, rz);
    const wallCap = inkedBox(0.28, 0.12, ROOM_D + 0.06, 0xffffff, false, true);
    wallCap.position.set(AMENITY_CENTER_X - AMENITY_W / 2 - 0.06, fy + 1.94, rz);
    // Exterior East wall with a nice corner window!
    const eastWall = inkedBox(0.26, isNorth ? 2.5 : 1.0, ROOM_D, 0xa8e6dc, true, true);
    eastWall.position.set(AMENITY_CENTER_X + AMENITY_W / 2 + 0.05, fy + (isNorth ? 1.25 : 0.5), rz);
    // Open hallway glass-framed entrance
    const hallZ = isNorth ? -2.0 : 2.0;
    const hH = isNorth ? 1.6 : 0.72;
    const segL = inkedBox(1.2, hH, 0.2, 0xa8e6dc, true, true);
    segL.position.set(AMENITY_CENTER_X - 1.5, fy + hH / 2, hallZ);
    const segR = inkedBox(1.2, hH, 0.2, 0xa8e6dc, true, true);
    segR.position.set(AMENITY_CENTER_X + 1.5, fy + hH / 2, hallZ);
    staticGroup.add(wallSep, wallCap, eastWall, segL, segR);
  }

  // Helper: Espresso Bar & Cat Café (can go in NE or SE suite)
  const buildEspressoBar = (cz: number, isNorth: boolean) => {
    const fl = inkedBox(AMENITY_W, 0.1, ROOM_D, 0xfef3dc, false, true);
    fl.position.set(AMENITY_CENTER_X, fy + 0.05, cz);
    // Warm oak espresso counter
    const counter = inkedBox(2.9, 0.92, 0.85, 0xb87a4b, true, true);
    counter.position.set(AMENITY_CENTER_X, fy + 0.52, cz + (isNorth ? -1.4 : 1.4));
    const counterTop = inkedBox(3.05, 0.1, 0.95, 0xfff8eb, false, true);
    counterTop.position.set(AMENITY_CENTER_X, fy + 1.0, cz + (isNorth ? -1.4 : 1.4));
    // Shiny chrome espresso machine + little coffee cups
    const machine = inkedBox(0.95, 0.58, 0.55, 0x94a3b8, true, true);
    machine.position.set(AMENITY_CENTER_X - 0.65, fy + 1.34, cz + (isNorth ? -1.4 : 1.4));
    const steamAccent = inkedBox(0.85, 0.16, 0.58, 0xf59e0b, false, false);
    steamAccent.position.set(AMENITY_CENTER_X - 0.65, fy + 1.52, cz + (isNorth ? -1.4 : 1.4));
    // Pastry glass display dome
    const pastryCase = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.45, 0.55),
      PASTRY_GLASS_MAT
    );
    pastryCase.position.set(AMENITY_CENTER_X + 0.72, fy + 1.28, cz + (isNorth ? -1.4 : 1.4));
    const donut1 = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.055, 8, 12), toonMat(0xf472b6));
    donut1.rotation.x = Math.PI / 2;
    donut1.position.set(AMENITY_CENTER_X + 0.55, fy + 1.12, cz + (isNorth ? -1.4 : 1.4));
    const donut2 = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.055, 8, 12), toonMat(0xfbbf24));
    donut2.rotation.x = Math.PI / 2;
    donut2.position.set(AMENITY_CENTER_X + 0.9, fy + 1.12, cz + (isNorth ? -1.4 : 1.4));
    staticGroup.add(fl, counter, counterTop, machine, steamAccent, pastryCase, donut1, donut2);

    // 3 cute café barstools + bistro table
    for (const sx of [-0.95, 0, 0.95]) {
      const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.55, 10), toonMat(0xf97316));
      stool.position.set(AMENITY_CENTER_X + sx, fy + 0.35, cz + (isNorth ? -0.45 : 0.45));
      staticGroup.add(stool);
    }
    const bistroTop = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.08, 14), toonMat(0xffffff));
    bistroTop.position.set(AMENITY_CENTER_X - 0.7, fy + 0.72, cz + (isNorth ? 1.45 : -1.45));
    const bistroLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 0.65, 10), toonMat(0x475569));
    bistroLeg.position.set(AMENITY_CENTER_X - 0.7, fy + 0.38, cz + (isNorth ? 1.45 : -1.45));
    const plant = createPottedPlant();
    plant.position.set(AMENITY_CENTER_X + 1.45, fy + 0.1, cz + (isNorth ? 2.1 : -2.1));
    staticGroup.add(bistroTop, bistroLeg, plant);

    spawnSocialCat('CALICO', AMENITY_CENTER_X, cz + (isNorth ? -2.25 : 2.25), isNorth ? 0 : Math.PI, 'BARISTA', floor * 1.1);
    spawnSocialCat('TABBY', AMENITY_CENTER_X - 0.7, cz + (isNorth ? 0.6 : -0.6), isNorth ? Math.PI : 0, 'CHAT', floor * 1.7 + 1);
  };

  // Helper: Glass Boardroom / Meeting Room
  const buildMeetingRoom = (cz: number, isNorth: boolean) => {
    const fl = inkedBox(AMENITY_W, 0.1, ROOM_D, 0xe8f4fc, false, true);
    fl.position.set(AMENITY_CENTER_X, fy + 0.05, cz);
    const rug = inkedBox(3.4, 0.03, 4.8, 0xbae6fd, false, false);
    rug.position.set(AMENITY_CENTER_X, fy + 0.11, cz);
    // Long polished conference table
    const table = inkedBox(1.55, 0.12, 3.6, 0x8b5e3c, true, true);
    table.position.set(AMENITY_CENTER_X, fy + 0.76, cz);
    const leg1 = inkedBox(0.7, 0.68, 0.25, 0x475569, false, false);
    leg1.position.set(AMENITY_CENTER_X, fy + 0.4, cz - 1.2);
    const leg2 = leg1.clone();
    leg2.position.z = cz + 1.2;
    // Presentation monitor on West partition wall showing rising green stonks (keeps North window clear!)
    const tv = inkedBox(2.2, 1.1, 0.12, 0x1e293b);
    tv.rotation.y = Math.PI / 2;
    tv.position.set(AMENITY_CENTER_X - AMENITY_W / 2 + 0.12, fy + 1.32, cz);
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 0.84),
      basicMat(0x22c55e, THREE.DoubleSide)
    );
    screen.rotation.y = Math.PI / 2;
    screen.position.set(AMENITY_CENTER_X - AMENITY_W / 2 + 0.19, fy + 1.32, cz);
    staticGroup.add(fl, rug, table, leg1, leg2, tv, screen);

    // 4 meeting chairs flanking table
    for (const cx of [-1.15, 1.15]) {
      for (const dz of [-0.95, 0.95]) {
        const chair = inkedBox(0.56, 0.56, 0.56, 0x0ea5e9, false, true);
        chair.position.set(AMENITY_CENTER_X + cx, fy + 0.38, cz + dz);
        staticGroup.add(chair);
      }
    }
    spawnSocialCat('TUXEDO', AMENITY_CENTER_X - 1.15, cz - 0.95, Math.PI / 2, 'CHAT', floor * 1.3);
    spawnSocialCat('SIAMESE', AMENITY_CENTER_X + 1.15, cz + 0.95, -Math.PI / 2, 'CHAT', floor * 2.1 + 0.8);
  };

  // Helper: Cozy Break Room & Kitchenette
  const buildBreakRoom = (cz: number, isNorth: boolean) => {
    const fl = inkedBox(AMENITY_W, 0.1, ROOM_D, 0xfdf2f8, false, true);
    fl.position.set(AMENITY_CENTER_X, fy + 0.05, cz);
    // Pastel mint fridge + microwave counter
    const fridge = inkedBox(0.95, 1.75, 0.85, 0x6ee7b7, true, true);
    fridge.position.set(AMENITY_CENTER_X - 1.3, fy + 0.95, cz + (isNorth ? -2.4 : 2.4));
    const snackCounter = inkedBox(1.7, 0.88, 0.78, 0xfff8eb, true, true);
    snackCounter.position.set(AMENITY_CENTER_X + 0.45, fy + 0.5, cz + (isNorth ? -2.4 : 2.4));
    const micro = inkedBox(0.68, 0.42, 0.46, 0x475569, false, true);
    micro.position.set(AMENITY_CENTER_X + 0.45, fy + 1.15, cz + (isNorth ? -2.4 : 2.4));
    // Plush pastel L-couch & coffee table
    const sofaSeat = inkedBox(2.5, 0.45, 0.92, 0xf9a8d4, true, true);
    sofaSeat.position.set(AMENITY_CENTER_X + 0.25, fy + 0.34, cz + (isNorth ? 1.55 : -1.55));
    const sofaBack = inkedBox(2.5, 0.55, 0.25, 0xf472b6, true, true);
    sofaBack.position.set(AMENITY_CENTER_X + 0.25, fy + 0.72, cz + (isNorth ? 1.95 : -1.95));
    const coffeeTbl = inkedBox(1.5, 0.34, 0.75, 0xd4a373, false, true);
    coffeeTbl.position.set(AMENITY_CENTER_X + 0.25, fy + 0.28, cz + (isNorth ? 0.35 : -0.35));
    // Cute cat scratching tower!
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.4, 10), toonMat(0xd4a373));
    post.position.set(AMENITY_CENTER_X - 1.4, fy + 0.8, cz + (isNorth ? 0.5 : -0.5));
    const perch = inkedBox(0.85, 0.14, 0.85, 0xfef08a, false, true);
    perch.position.set(AMENITY_CENTER_X - 1.4, fy + 1.52, cz + (isNorth ? 0.5 : -0.5));
    staticGroup.add(fl, fridge, snackCounter, micro, sofaSeat, sofaBack, coffeeTbl, post, perch);

    spawnSocialCat('RAGDOLL', AMENITY_CENTER_X + 0.25, cz + (isNorth ? 1.3 : -1.3), isNorth ? Math.PI : 0, 'LOUNGE', floor * 1.9);
  };

  // Helper: Lobby Reception / Zen Garden Suite
  const buildLobbyOrZen = (cz: number, isNorth: boolean, isLobby: boolean) => {
    const fl = inkedBox(AMENITY_W, 0.1, ROOM_D, isLobby ? 0xfff8e7 : 0xecfdf5, false, true);
    fl.position.set(AMENITY_CENTER_X, fy + 0.05, cz);
    staticGroup.add(fl);

    if (isLobby) {
      const desk = inkedBox(2.6, 0.95, 0.85, 0xf59e0b, true, true);
      desk.position.set(AMENITY_CENTER_X, fy + 0.52, cz - 0.8);
      const top = inkedBox(2.75, 0.12, 0.95, 0xffffff, false, true);
      top.position.set(AMENITY_CENTER_X, fy + 1.02, cz - 0.8);
      const logoPlaque = inkedBox(2.2, 0.85, 0.12, 0xfbbf24);
      logoPlaque.rotation.y = Math.PI / 2;
      logoPlaque.position.set(AMENITY_CENTER_X - AMENITY_W / 2 + 0.12, fy + 1.35, cz);
      const p1 = createPottedPlant();
      p1.position.set(AMENITY_CENTER_X - 1.5, fy + 0.1, cz - 2.4);
      const p2 = createPottedPlant();
      p2.position.set(AMENITY_CENTER_X + 1.5, fy + 0.1, cz - 2.4);
      const sofa = inkedBox(2.4, 0.48, 0.85, 0x38bdf8, true, true);
      sofa.position.set(AMENITY_CENTER_X, fy + 0.34, cz + 1.6);
      staticGroup.add(desk, top, logoPlaque, p1, p2, sofa);
      spawnSocialCat('PERSIAN', AMENITY_CENTER_X, cz - 1.65, 0, 'BARISTA', 0.5);
    } else {
      // Zen Tea & Bonsai Room!
      const tatami = inkedBox(3.4, 0.06, 4.4, 0xd9f99d, false, true);
      tatami.position.set(AMENITY_CENTER_X, fy + 0.12, cz);
      const lowTable = inkedBox(1.5, 0.36, 1.5, 0x92400e, true, true);
      lowTable.position.set(AMENITY_CENTER_X, fy + 0.32, cz);
      const teapot = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), toonMat(0x10b981));
      teapot.position.set(AMENITY_CENTER_X, fy + 0.62, cz);
      const bonsai = createPottedPlant();
      bonsai.position.set(AMENITY_CENTER_X - 1.35, fy + 0.14, cz + (isNorth ? -2.2 : 2.2));
      const bonsai2 = createPottedPlant();
      bonsai2.position.set(AMENITY_CENTER_X + 1.35, fy + 0.14, cz + (isNorth ? 2.2 : -2.2));
      staticGroup.add(tatami, lowTable, teapot, bonsai, bonsai2);
      spawnSocialCat('GINGER', AMENITY_CENTER_X + 1.05, cz, -Math.PI / 2, 'LOUNGE', floor * 1.4);
    }
  };

  if (floor === 1) {
    buildLobbyOrZen(-5.4, true, true);
    buildEspressoBar(5.4, false);
  } else if (floor % 3 === 2) {
    buildMeetingRoom(-5.4, true);
    buildBreakRoom(5.4, false);
  } else if (floor % 3 === 0) {
    buildEspressoBar(-5.4, true);
    buildLobbyOrZen(5.4, false, false);
  } else {
    buildBreakRoom(-5.4, true);
    buildMeetingRoom(5.4, false);
  }

  return { staticGroup, cats };
}

/**
 * Builds the celebratory 20th-Floor ROOFTOP SKY-BAR & POOL PARTY DECK!
 * Unlocked automatically once all 20 floors are constructed!
 */
export function buildRooftopPartyDeck(roofY: number): RooftopPartyResult {
  const staticGroup = new THREE.Group();
  const dynamicGroup = new THREE.Group();
  const partyCats: AnimatedSocialCat[] = [];
  const floaties: THREE.Object3D[] = [];
  const partyBulbs: THREE.Mesh[] = [];

  // 1. Sun-drenched warm teak timber rooftop terrace + crisp white parapet border
  const deckSlab = inkedBox(BUILDING_W + 0.6, 0.45, BUILDING_D + 0.6, 0xd4a373, true, true);
  deckSlab.position.set(BUILDING_CENTER_X, roofY - 0.12, 0);
  const deckBorder = inkedBox(BUILDING_W + 1.0, 0.28, BUILDING_D + 1.0, 0xfffdf5, true, true);
  deckBorder.position.set(BUILDING_CENTER_X, roofY - 0.34, 0);
  staticGroup.add(deckSlab, deckBorder);

  // Subtle plank stripes on the deck
  for (let px = BUILDING_MIN_X + 1.2; px < BUILDING_MIN_X + BUILDING_W - 0.5; px += 2.2) {
    const plank = inkedBox(0.08, 0.02, BUILDING_D - 0.4, 0xbc8a5f, false, false);
    plank.position.set(px, roofY + 0.12, 0);
    staticGroup.add(plank);
  }

  // Translucent glass rooftop safety railings + steel posts
  const railN = new THREE.Mesh(new THREE.BoxGeometry(BUILDING_W, 1.05, 0.12), GLASS_RAIL_MAT);
  railN.position.set(BUILDING_CENTER_X, roofY + 0.65, -BUILDING_D / 2);
  const railS = railN.clone();
  railS.position.z = BUILDING_D / 2;
  const railW = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.05, BUILDING_D), GLASS_RAIL_MAT);
  railW.position.set(BUILDING_MIN_X, roofY + 0.65, 0);
  const railE = railW.clone();
  railE.position.x = BUILDING_MIN_X + BUILDING_W;
  dynamicGroup.add(railN, railS, railW, railE);

  // 2. SPARKLING TURQUOISE INFINITY POOL (West/South-West terrace!)
  const poolX = -4.2;
  const poolZ = 1.6;
  const poolW = 10.6;
  const poolD = 7.4;

  const poolRim = inkedBox(poolW + 1.0, 0.42, poolD + 1.0, 0xfffdf8, true, true);
  poolRim.position.set(poolX, roofY + 0.22, poolZ);
  const poolBed = inkedBox(poolW, 0.25, poolD, 0x0284c7, false, true);
  poolBed.position.set(poolX, roofY + 0.18, poolZ);
  staticGroup.add(poolRim, poolBed);

  const poolWater = new THREE.Mesh(
    new THREE.BoxGeometry(poolW - 0.1, 0.18, poolD - 0.1),
    POOL_WATER_MAT
  );
  poolWater.position.set(poolX, roofY + 0.36, poolZ);
  dynamicGroup.add(poolWater);

  // Cute Pink Flamingo Floatie & Yellow Duck Floatie bobbing in the pool!
  const flamingo = new THREE.Group();
  const flamRing = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.24, 10, 18), toonMat(0xff6b9d));
  flamRing.rotation.x = Math.PI / 2;
  const flamNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.8, 10), toonMat(0xff6b9d));
  flamNeck.position.set(0.55, 0.45, 0);
  const flamHead = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), toonMat(0xff6b9d));
  flamHead.position.set(0.55, 0.9, 0);
  const flamBeak = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.26, 8), toonMat(0x1e293b));
  flamBeak.rotation.z = -Math.PI / 2;
  flamBeak.position.set(0.76, 0.86, 0);
  flamingo.add(flamRing, flamNeck, flamHead, flamBeak);
  flamingo.position.set(poolX - 2.1, roofY + 0.56, poolZ - 0.7);
  dynamicGroup.add(flamingo);
  floaties.push(flamingo);

  const ducky = new THREE.Group();
  const duckRing = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.2, 10, 16), toonMat(0xfde047));
  duckRing.rotation.x = Math.PI / 2;
  const duckHead = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), toonMat(0xfde047));
  duckHead.position.set(-0.4, 0.42, 0);
  const duckBill = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.16), toonMat(0xf97316));
  duckBill.position.set(-0.62, 0.38, 0);
  ducky.add(duckRing, duckHead, duckBill);
  ducky.position.set(poolX + 2.3, roofY + 0.54, poolZ + 1.1);
  dynamicGroup.add(ducky);
  floaties.push(ducky);

  // Striped sun loungers & beach umbrellas alongside the pool!
  const umbrellaColors = [0xfb7185, 0x38bdf8, 0xfbbf24];
  [-8.0, -4.2, -0.4].forEach((lx, i) => {
    const lounger = inkedBox(1.3, 0.22, 2.35, 0xffffff, true, true);
    lounger.position.set(lx, roofY + 0.26, -5.2);
    const cushion = inkedBox(1.1, 0.12, 2.1, umbrellaColors[i], false, true);
    cushion.position.set(lx, roofY + 0.42, -5.2);
    const headrest = inkedBox(1.1, 0.42, 0.6, umbrellaColors[i], false, true);
    headrest.position.set(lx, roofY + 0.62, -6.05);
    headrest.rotation.x = 0.45;
    staticGroup.add(lounger, cushion, headrest);

    if (i !== 1) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 8), toonMat(0xfef3c7));
      pole.position.set(lx + 1.0, roofY + 1.3, -5.6);
      const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.55, 0.65, 8), toonMat(umbrellaColors[i]));
      canopy.position.set(lx + 1.0, roofY + 2.55, -5.6);
      canopy.castShadow = true;
      staticGroup.add(pole, canopy);
    }
  });

  // 3. VIBEY SKY-BAR PAVILION & STRING LIGHTS (East side of rooftop!)
  const barX = 9.2;
  const barZ = -3.2;

  // Pergola timber beams & pillars
  for (const px of [barX - 4.4, barX + 4.4]) {
    for (const pz of [barZ - 3.4, barZ + 3.4]) {
      const post = inkedBox(0.32, 3.2, 0.32, 0x7c4a2d, true, true);
      post.position.set(px, roofY + 1.7, pz);
      staticGroup.add(post);
    }
  }
  for (let bz = barZ - 3.4; bz <= barZ + 3.5; bz += 1.7) {
    const beam = inkedBox(9.4, 0.18, 0.22, 0x925736, true, true);
    beam.position.set(barX, roofY + 3.32, bz);
    staticGroup.add(beam);
  }
  const barRoofStrip = inkedBox(9.2, 0.12, 3.4, 0xfef3c7, true, true);
  barRoofStrip.position.set(barX, roofY + 3.45, barZ - 1.7);
  staticGroup.add(barRoofStrip);

  // Glowing neon Sky-Bar counter & bottles
  const barCounter = inkedBox(6.2, 1.08, 1.05, 0x334155, true, true);
  barCounter.position.set(barX, roofY + 0.64, barZ - 0.9);
  const barTop = inkedBox(6.5, 0.14, 1.25, 0xfef3c7, false, true);
  barTop.position.set(barX, roofY + 1.22, barZ - 0.9);
  const neonUnder = new THREE.Mesh(
    new THREE.BoxGeometry(6.1, 0.14, 0.1),
    basicMat(0xf472b6)
  );
  neonUnder.position.set(barX, roofY + 1.08, barZ - 0.34);
  const neonSign = inkedBox(4.2, 0.72, 0.16, 0x0f172a);
  neonSign.position.set(barX, roofY + 2.65, barZ - 3.3);
  const neonTextBar = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.42, 0.2), basicMat(0x38bdf8));
  neonTextBar.position.set(barX, roofY + 2.65, barZ - 3.25);
  staticGroup.add(barCounter, barTop, neonSign);
  dynamicGroup.add(neonUnder, neonTextBar);

  // Colorful cocktail barstools & glowing festoon string bulbs!
  for (let sx = barX - 2.4; sx <= barX + 2.5; sx += 1.2) {
    const stoolSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.18, 10), toonMat(0xfb7185));
    stoolSeat.position.set(sx, roofY + 0.72, barZ + 0.35);
    const stoolLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 0.64, 8), toonMat(0x475569));
    stoolLeg.position.set(sx, roofY + 0.38, barZ + 0.35);
    staticGroup.add(stoolSeat, stoolLeg);
  }

  const bulbColors = [0xfef08a, 0xf9a8d4, 0x67e8f9, 0xa7f3d0];
  for (let i = 0; i < 10; i++) {
    const t = i / 9;
    const bx = -1.2 + t * 14.5;
    const bz = -6.8 + Math.sin(t * Math.PI) * 1.4;
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 8, 8),
      basicMat(bulbColors[i % bulbColors.length])
    );
    bulb.position.set(bx, roofY + 3.15 - Math.sin(t * Math.PI) * 0.45, bz);
    dynamicGroup.add(bulb);
    partyBulbs.push(bulb);
  }

  // 4. DJ BOOTH & GLOWING DANCE FLOOR (South-East Terrace!)
  const djX = 9.5;
  const djZ = 4.6;
  const danceFloor = inkedBox(6.8, 0.08, 4.8, 0x312e81, false, true);
  danceFloor.position.set(djX, roofY + 0.14, djZ);
  staticGroup.add(danceFloor);

  const tileColors = [0xf472b6, 0x38bdf8, 0xfbbf24, 0x34d399];
  for (let tx = 0; tx < 4; tx++) {
    for (let tz = 0; tz < 3; tz++) {
      const tile = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 0.04, 1.3),
        basicMat(tileColors[(tx + tz) % tileColors.length])
      );
      tile.position.set(djX - 2.3 + tx * 1.55, roofY + 0.2, djZ - 1.4 + tz * 1.45);
      dynamicGroup.add(tile);
      partyBulbs.push(tile);
    }
  }

  const djDeck = inkedBox(2.8, 1.05, 0.95, 0x1e293b, true, true);
  djDeck.position.set(djX + 2.6, roofY + 0.64, djZ);
  djDeck.rotation.y = Math.PI / 2;
  const spkL = inkedBox(0.95, 1.85, 0.95, 0x0f172a, true, true);
  spkL.position.set(djX + 2.8, roofY + 1.05, djZ - 2.0);
  const spkR = spkL.clone();
  spkR.position.z = djZ + 2.0;
  staticGroup.add(djDeck, spkL, spkR);

  // Tropical Rooftop Palm Trees in planter boxes!
  const addPalm = (px: number, pz: number) => {
    const pot = inkedBox(1.1, 0.75, 1.1, 0xfff8eb, true, true);
    pot.position.set(px, roofY + 0.48, pz);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 2.8, 8), toonMat(0x9c6e50));
    trunk.position.set(px, roofY + 2.1, pz);
    staticGroup.add(pot, trunk);
    for (let f = 0; f < 6; f++) {
      const ang = (f / 6) * Math.PI * 2;
      const frond = inkedBox(1.5, 0.1, 0.45, 0x22c55e, true, false);
      frond.position.set(px + Math.cos(ang) * 0.75, roofY + 3.45, pz + Math.sin(ang) * 0.75);
      frond.rotation.y = -ang;
      frond.rotation.z = -0.35;
      staticGroup.add(frond);
    }
  };
  addPalm(-9.8, -7.2);
  addPalm(-9.8, 7.2);
  addPalm(14.8, -7.2);
  addPalm(14.8, 7.2);

  // 5. 8 HAPPY PARTY CATS (Bartender, DJ, Poolside Loungers & Dancers!)
  const partySpecs: [CatBreed, number, number, number, AnimatedSocialCat['mode']][] = [
    ['TUXEDO', barX, barZ - 2.0, 0, 'BARISTA'],
    ['CALICO', barX - 1.2, barZ + 1.05, Math.PI, 'CHAT'],
    ['GINGER', barX + 1.2, barZ + 1.05, Math.PI, 'CHAT'],
    ['VOID', djX + 3.4, djZ, -Math.PI / 2, 'PARTY'],
    ['TABBY', djX - 0.8, djZ - 0.7, Math.PI / 3, 'PARTY'],
    ['SIAMESE', djX + 0.6, djZ + 0.9, -Math.PI / 4, 'PARTY'],
    ['PERSIAN', -8.0, -4.6, 0, 'LOUNGE'],
    ['RAGDOLL', -0.4, -4.6, 0, 'LOUNGE'],
  ];
  partySpecs.forEach(([breed, cx, cz, rotY, mode], idx) => {
    const rig = createChubbyCat(breed, 'AMBIENT');
    rig.group.position.set(cx, roofY + 0.18, cz);
    rig.group.rotation.y = rotY;
    dynamicGroup.add(rig.group);
    partyCats.push({ rig, baseY: roofY + 0.18, phase: idx * 0.95, mode });
  });

  return { staticGroup, dynamicGroup, partyCats, poolWater, floaties, partyBulbs };
}
