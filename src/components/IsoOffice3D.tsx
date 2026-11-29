import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Edge, NodeInstance, SimState } from '../engine/types';
import { BLUEPRINTS, RESOURCES } from '../game/marginConfig';
import {
  getFloorSlots,
  getNodeStorageCap,
  getSlotMeta,
  getSlotUnlockCost,
  getVisibleCatCount,
  getYardSlots,
  MAX_FLOORS,
} from '../engine/sim';
import {
  buildCourierWaypoints,
  BUILDING_CENTER_X,
  BUILDING_D,
  BUILDING_MAX_X,
  BUILDING_MIN_X,
  BUILDING_W,
  ELEVATOR_X,
  ELEVATOR_Z_NORTH,
  ELEVATOR_Z_SOUTH,
  FLOOR_HEIGHT,
  getSlotWorldPos,
  HALLWAY_Z,
  ROOM_D,
  ROOM_W,
  YARD_PAD_D,
  YARD_PAD_W,
} from '../three/layout';
import {
  AnimatedSocialCat,
  buildFloorAmenityWing,
  buildFloorWindows,
  buildRooftopPartyDeck,
} from '../three/towerAmenities';
import {
  basicMat,
  CatMeshRig,
  createChubbyCat,
  createIndoorStorageRoom,
  createOutdoorFacility,
  createPottedPlant,
  createPuffyTree,
  createTinyCar,
  createWorkstationUnit,
  inkedBox,
  toonMat,
} from '../three/catModels';
import { createCityEnvironment, TOWN_BOUNDS } from '../three/cityEnvironment';
import { bakeStaticGroup, disposeGroupGeometries } from '../three/meshBatcher';

// Shared static geometries & materials for click hitboxes, selection highlights, and glass shafts
// (zero per-room/per-click allocations or GPU memory leaks!)
function makeSharedGeo<T extends THREE.BufferGeometry>(g: T): T {
  g.userData.shared = true;
  return g;
}

const SHARED_HIT_MAT = new THREE.MeshBasicMaterial({
  transparent: true,
  opacity: 0,
  depthWrite: false,
});
const SHARED_ROOM_HIT_GEO = makeSharedGeo(
  new THREE.BoxGeometry(ROOM_W - 0.18, 1.35, ROOM_D - 0.18)
);
const SHARED_PAD_HIT_TALL_GEO = makeSharedGeo(
  new THREE.BoxGeometry(YARD_PAD_W - 0.12, 2.4, YARD_PAD_D - 0.12)
);
const SHARED_PAD_HIT_SHORT_GEO = makeSharedGeo(
  new THREE.BoxGeometry(YARD_PAD_W - 0.12, 0.9, YARD_PAD_D - 0.12)
);
const SHARED_COURIER_PICK_GEO = makeSharedGeo(
  new THREE.CylinderGeometry(0.52, 0.52, 1.35, 8)
);
const SHARED_ROOM_SEL_GEO = makeSharedGeo(
  new THREE.BoxGeometry(ROOM_W + 0.25, 0.14, ROOM_D + 0.25)
);
const SHARED_PAD_SEL_GEO = makeSharedGeo(
  new THREE.BoxGeometry(YARD_PAD_W + 0.3, 0.15, YARD_PAD_D + 0.3)
);
const SHARED_SEL_MAT = new THREE.MeshBasicMaterial({
  color: 0x0284c7,
  transparent: true,
  opacity: 0.45,
});
const SHARED_MOVE_MAT = new THREE.MeshBasicMaterial({
  color: 0x10b981,
  transparent: true,
  opacity: 0.55,
});
const SHARED_SHAFT_GLASS_MAT = new THREE.MeshToonMaterial({
  color: 0xbae6fd,
  transparent: true,
  opacity: 0.36,
});

export interface IsoOffice3DProps {
  state: SimState;
  viewedFloor: number | 'ALL' | 'ROOFTOP';
  selectedNodeId: string | null;
  selectedSlotId: string | null;
  selectedEdgeId: string | null;
  movingFromNodeId: string | null;
  tutorialHighlightSlotId?: string | null;
  tutorialHighlightNodeId?: string | null;
  onSelectSlot: (slotId: string) => void;
  onSelectNode: (nodeId: string) => void;
  onSelectEdge: (edgeId: string) => void;
  onUnlockSlot: (slotId: string) => void;
  onCompleteMove: (nodeId: string, targetSlotId: string) => void;
  onCancelMove: () => void;
}

interface AnimatedWorkCat {
  rig: CatMeshRig;
  nodeId: string;
  phase: number;
  baseY: number;
  isOutdoor: boolean;
}

interface AnimatedCourier {
  key: string;
  rig: CatMeshRig;
  edgeId: string;
  waypoints: THREE.Vector3[];
  totalDist: number;
  progress: number; // 0 (at source) .. 1 (at destination)
  dir: 1 | -1; // +1 = outbound delivering box, -1 = running back empty-handed
  carrying: boolean;
  speed: number;
}

interface AmbientCat {
  rig: CatMeshRig;
  floorY: number;
  minX: number;
  maxX: number;
  z: number;
  t: number;
  speed: number;
  dir: number;
}

interface AnimatedMoverCat {
  rig: CatMeshRig;
  nodeId: string;
  waypoints: THREE.Vector3[];
  totalDist: number;
  offset: number; // slight stagger when multiple cats carry boxes for the same move
}

interface ProjectedTag {
  key: string;
  worldPos: THREE.Vector3;
  kind: 'NODE' | 'EMPTY' | 'LOCKED' | 'EDGE';
  slotId?: string;
  nodeId?: string;
  edgeId?: string;
}

export const IsoOffice3D: React.FC<IsoOffice3DProps> = ({
  state,
  viewedFloor,
  selectedNodeId,
  selectedSlotId,
  selectedEdgeId,
  movingFromNodeId,
  tutorialHighlightSlotId,
  tutorialHighlightNodeId,
  onSelectSlot,
  onSelectNode,
  onSelectEdge,
  onUnlockSlot,
  onCompleteMove,
  onCancelMove,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const overlayRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const lastTagPosRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const overlayDirtyRef = useRef(true);
  const courierMemRef = useRef<Map<string, { progress: number; dir: 1 | -1; carrying: boolean }>>(
    new Map()
  );
  const [showLabels, setShowLabels] = useState(true);

  const stateRef = useRef(state);
  stateRef.current = state;

  // Cached lookup maps rebuilt only when React receives new nodes/edges (zero allocations inside 60fps loop!)
  const nodeMap = useMemo(() => {
    const m = new Map<string, NodeInstance>();
    for (const n of state.nodes) m.set(n.id, n);
    return m;
  }, [state.nodes]);

  const edgeMap = useMemo(() => {
    const m = new Map<string, Edge>();
    for (const e of state.edges) m.set(e.id, e);
    return m;
  }, [state.edges]);

  const nodeMapRef = useRef(nodeMap);
  nodeMapRef.current = nodeMap;
  const edgeMapRef = useRef(edgeMap);
  edgeMapRef.current = edgeMap;
  const propsRef = useRef({
    viewedFloor,
    selectedNodeId,
    selectedSlotId,
    selectedEdgeId,
    movingFromNodeId,
    onSelectSlot,
    onSelectNode,
    onSelectEdge,
    onUnlockSlot,
    onCompleteMove,
    onCancelMove,
  });
  propsRef.current = {
    viewedFloor,
    selectedNodeId,
    selectedSlotId,
    selectedEdgeId,
    movingFromNodeId,
    onSelectSlot,
    onSelectNode,
    onSelectEdge,
    onUnlockSlot,
    onCompleteMove,
    onCancelMove,
  };

  const camCtrlRef = useRef({
    targetX: -2.0,
    targetY: 1.5,
    targetZ: 0.2,
    zoom: 1.0,
    yaw: Math.PI / 4,
  });
  const [zoomPct, setZoomPct] = useState(100);

  // Strictly clamp camera zoom & pan target so the screen never scrolls past the town edge or road ends!
  const clampCamera = () => {
    const c = camCtrlRef.current;
    const el = mountRef.current;
    const w = Math.max(1, el?.clientWidth ?? 960);
    const h = Math.max(1, el?.clientHeight ?? 720);
    const aspect = w / h;
    const frustum = 23;
    const mapW = TOWN_BOUNDS.maxX - TOWN_BOUNDS.minX;
    const mapD = TOWN_BOUNDS.maxZ - TOWN_BOUNDS.minZ;
    const cosY = Math.abs(Math.cos(c.yaw));
    const sinY = Math.abs(Math.sin(c.yaw));

    // Compute dynamic minimum zoom so even wide viewports can never zoom out past the town edges
    // (Allow wider zoom-out in ALL FLOORS view for tall 7..20-floor skyscrapers!)
    const unitReachX = cosY * (frustum * aspect) * 0.5 + sinY * (frustum * 0.5 * 1.58);
    const unitReachZ = sinY * (frustum * aspect) * 0.5 + cosY * (frustum * 0.5 * 1.58);
    const isTallAllView =
      propsRef.current.viewedFloor === 'ALL' && stateRef.current.floorsUnlocked > 6;
    const minZoomFloor = isTallAllView ? 0.19 : 0.52;
    const minZoomForMap = isTallAllView
      ? minZoomFloor
      : Math.max(minZoomFloor, (unitReachX * 2) / mapW, (unitReachZ * 2) / mapD);
    c.zoom = Math.min(2.1, Math.max(minZoomForMap, c.zoom));

    const reachX = unitReachX / c.zoom;
    const reachZ = unitReachZ / c.zoom;

    // Account for elevated targetY shifting the ground ray, while ALWAYS keeping the tower itself pannable!
    const clampedElevY = Math.min(c.targetY, 16);
    const groundShiftX = -Math.sin(c.yaw) * clampedElevY * (34 / 28);
    const groundShiftZ = -Math.cos(c.yaw) * clampedElevY * (34 / 28);

    const minTX = Math.min(-16, TOWN_BOUNDS.minX + reachX - groundShiftX);
    const maxTX = Math.max(20, TOWN_BOUNDS.maxX - reachX - groundShiftX);
    const minTZ = Math.min(-12, TOWN_BOUNDS.minZ + reachZ - groundShiftZ);
    const maxTZ = Math.max(12, TOWN_BOUNDS.maxZ - reachZ - groundShiftZ);

    c.targetX =
      minTX <= maxTX
        ? Math.min(maxTX, Math.max(minTX, c.targetX))
        : (minTX + maxTX) * 0.5;
    c.targetZ =
      minTZ <= maxTZ
        ? Math.min(maxTZ, Math.max(minTZ, c.targetZ))
        : (minTZ + maxTZ) * 0.5;
  };

  // Structural fingerprint — EXCLUDES selection/move UI state so clicking a room NEVER rebuilds 3D meshes!
  const structureKey = useMemo(() => {
    const nodeSig = state.nodes
      .map(
        (n) =>
          `${n.id}:${n.blueprintId}:${n.slotId}:${n.level}:${n.storedResource ?? ''}:${
            n.moving ? `M:${n.moving.fromSlotId}->${n.moving.toSlotId}` : ''
          }`
      )
      .join('|');
    const edgeSig = state.edges
      .map((e) => `${e.id}:${e.fromId}->${e.toId}:${e.resource}:${e.level}`)
      .join('|');
    const slotSig = state.unlockedSlots.slice().sort().join(',');
    return `${state.floorsUnlocked}#${state.yardExpansions ?? 1}#${viewedFloor}#${slotSig}#${nodeSig}#${edgeSig}`;
  }, [
    state.floorsUnlocked,
    state.yardExpansions,
    state.unlockedSlots,
    state.nodes,
    state.edges,
    viewedFloor,
  ]);

  // Compute list of floating 2D screen-projected tags for current view
  const overlayItems = useMemo(() => {
    const items: ProjectedTag[] = [];
    const nodeBySlot = new Map<string, NodeInstance>();
    for (const n of state.nodes) nodeBySlot.set(n.slotId, n);

    const visibleFloors =
      viewedFloor === 'ROOFTOP'
        ? []
        : viewedFloor === 'ALL'
        ? Array.from({ length: state.floorsUnlocked }, (_, i) => i + 1)
        : [Math.min(viewedFloor, state.floorsUnlocked)];

    // Outdoor yard pads: place badge along the front-bottom edge so the silo/reactor & cats stay clear!
    if (viewedFloor === 1 || viewedFloor === 'ALL') {
      for (const slot of getYardSlots(state.yardExpansions ?? 1)) {
        const pos = getSlotWorldPos(slot.slotId);
        const node = nodeBySlot.get(slot.slotId);
        const unlocked = state.unlockedSlots.includes(slot.slotId);
        items.push({
          key: `slot:${slot.slotId}`,
          worldPos: new THREE.Vector3(pos.x + 0.35, 0.55, pos.z + 2.15),
          kind: node ? 'NODE' : unlocked ? 'EMPTY' : 'LOCKED',
          slotId: slot.slotId,
          nodeId: node?.id,
        });
      }
    }

    // Indoor floor rooms: pin EVERY room label to its OUTSIDE exterior wall!
    // North row (101-103) -> outside North wall top edge; South row (104-106) -> outside South wall edge.
    // Leaves both the cats AND the central hallway 100% open and unobstructed!
    for (const f of visibleFloors) {
      for (const slot of getFloorSlots(f)) {
        const pos = getSlotWorldPos(slot.slotId);
        const node = nodeBySlot.get(slot.slotId);
        const unlocked = state.unlockedSlots.includes(slot.slotId);
        const tagZ = pos.isNorthRow ? pos.z - 3.95 : pos.z + 3.75;
        const tagY = pos.isNorthRow ? pos.y + 2.7 : pos.y + 0.45;
        items.push({
          key: `slot:${slot.slotId}`,
          worldPos: new THREE.Vector3(pos.x, tagY, tagZ),
          kind: node ? 'NODE' : unlocked ? 'EMPTY' : 'LOCKED',
          slotId: slot.slotId,
          nodeId: node?.id,
        });
      }
    }

    // Only show a single floating route pill when a specific Courier Cat / route is explicitly selected
    const nodeMap = new Map<string, NodeInstance>();
    for (const n of state.nodes) nodeMap.set(n.id, n);

    for (const edge of state.edges) {
      if (edge.id !== selectedEdgeId) continue;
      const from = nodeMap.get(edge.fromId);
      const to = nodeMap.get(edge.toId);
      if (!from || !to) continue;
      const pts = buildCourierWaypoints(from.slotId, to.slotId, viewedFloor);
      if (pts.length < 2) continue;
      const mid = pts[Math.floor(pts.length / 2)];
      items.push({
        key: `edge:${edge.id}`,
        worldPos: new THREE.Vector3(mid.x, mid.y + 1.35, mid.z),
        kind: 'EDGE',
        edgeId: edge.id,
      });
    }

    return items;
  }, [
    state.floorsUnlocked,
    state.yardExpansions,
    state.unlockedSlots,
    state.nodes,
    state.edges,
    viewedFloor,
    selectedNodeId,
    selectedEdgeId,
  ]);

  const overlayItemsRef = useRef(overlayItems);
  overlayItemsRef.current = overlayItems;
  useEffect(() => {
    overlayDirtyRef.current = true;
  }, [overlayItems, showLabels]);

  // Three.js scene/group refs
  const threeRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.OrthographicCamera;
    renderer: THREE.WebGLRenderer;
    dynamicGroup: THREE.Group;
    highlightGroup: THREE.Group;
    pickables: THREE.Object3D[];
    workCats: AnimatedWorkCat[];
    couriers: AnimatedCourier[];
    moverCats: AnimatedMoverCat[];
    ambientCats: AmbientCat[];
    socialCats: AnimatedSocialCat[];
    rooftopPoolWater: THREE.Mesh | null;
    rooftopFloaties: THREE.Object3D[];
    rooftopBulbs: THREE.Mesh[];
    spinners: THREE.Object3D[];
    elevatorCars: THREE.Mesh[];
  } | null>(null);

  // Center camera smoothly when switching viewedFloor
  useEffect(() => {
    const c = camCtrlRef.current;
    if (viewedFloor === 'ROOFTOP') {
      c.targetX = BUILDING_CENTER_X;
      c.targetY = stateRef.current.floorsUnlocked * FLOOR_HEIGHT + 1.2;
      c.targetZ = 0.0;
      c.zoom = 0.86;
    } else if (viewedFloor === 'ALL') {
      const fCount = stateRef.current.floorsUnlocked;
      const midY = ((fCount - 1) * FLOOR_HEIGHT) / 2 + 1.8;
      c.targetX = 0.2;
      c.targetY = midY;
      c.targetZ = 0.2;
      c.zoom = Math.max(0.2, Math.min(0.92, 4.9 / Math.max(5.5, fCount + 2.0)));
    } else {
      c.targetY = (viewedFloor - 1) * FLOOR_HEIGHT + 1.3;
      c.targetX = viewedFloor === 1 ? -1.8 : BUILDING_CENTER_X;
      c.targetZ = 0.2;
    }
    clampCamera();
    setZoomPct(Math.round(c.zoom * 100));
  }, [viewedFloor]);

  // 1) Initialize Three.js Renderer, Isometric Camera, Lighting, and Static Campus Grounds ONCE
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xdcf3be); // Bright sunny pastel lawn sky

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    const aspect = w / h;
    const frustum = 23;

    const camera = new THREE.OrthographicCamera(
      (-frustum * aspect) / 2,
      (frustum * aspect) / 2,
      frustum / 2,
      -frustum / 2,
      -240,
      380
    );

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(w, h);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.toneMapping = THREE.NoToneMapping;
    container.appendChild(renderer.domElement);

    // Bright, crisp sunlit Office Cat lighting (static 2048x2048 shadows baked on build = 0ms/frame!)
    const ambient = new THREE.AmbientLight(0xffffff, 0.55);
    scene.add(ambient);

    const hemi = new THREE.HemisphereLight(0xffffff, 0xfff0d4, 1.35);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfffaf0, 1.25);
    sun.position.set(62, 185, 56);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -56;
    sun.shadow.camera.right = 56;
    sun.shadow.camera.top = 104;
    sun.shadow.camera.bottom = -56;
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 330;
    sun.shadow.bias = -0.0005;
    scene.add(sun);

    // --- STATIC WORLD CAMPUS GROUNDS & SURROUNDING PASTEL CITY (BATCHED INTO ~8 DRAW CALLS!) ---
    const staticGroup = new THREE.Group();
    scene.add(staticGroup);

    const campusBuild = new THREE.Group();

    // Bright cheerful spring meadow lawn (generous backdrop around the extended city)
    const grass = new THREE.Mesh(
      new THREE.PlaneGeometry(340, 340),
      toonMat(0xd1eb9e)
    );
    grass.rotation.x = -Math.PI / 2;
    grass.position.y = -0.08;
    grass.receiveShadow = true;
    campusBuild.add(grass);

    // Sunny cream-peach sidewalk around expanded building, amenity wing & outdoor yard
    const sidewalk = inkedBox(46.0, 0.14, 21.0, 0xffe8cb, false, true);
    sidewalk.position.set(-4.6, -0.06, 0.0);
    campusBuild.add(sidewalk);

    // Clean bright concrete industrial yard slab (West Lot)
    const yardSlab = inkedBox(11.6, 0.16, 16.6, 0xebe8e1, false, true);
    yardSlab.position.set(-18.45, -0.02, 0.0);
    campusBuild.add(yardSlab);

    // Front asphalt street extending past TOWN_BOUNDS (dashes skip every cross-street intersection!)
    const street = inkedBox(212, 0.1, 4.4, 0xb0bac8, false, false);
    street.position.set(-5, -0.07, 13.0);
    campusBuild.add(street);

    const nsRoadXs = [-68.5, -41.5, 20.5, 50.5];
    for (let sx = -104; sx <= 94; sx += 3.6) {
      if (nsRoadXs.some((nx) => Math.abs(sx - nx) < 3.4)) continue;
      const dash = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.02, 0.2), toonMat(0xfffdf7));
      dash.position.set(sx, -0.01, 13.0);
      campusBuild.add(dash);
    }

    // Campus edge trees framing the office & yard (all clear of expanded Amenity Wing, West Annex & North Yard!)
    const treeCoords: [number, number, number][] = [
      [-38.2, -7.8, 1.05],
      [-38.4, 1.5, 0.95],
      [-38.0, 8.2, 1.0],
      [14.6, -11.4, 1.0],
    ];
    for (const [tx, tz, sc] of treeCoords) {
      const tree = createPuffyTree(sc);
      tree.position.set(tx, 0, tz);
      campusBuild.add(tree);
    }

    staticGroup.add(bakeStaticGroup(campusBuild, { disposeSource: true }));

    // Airy surrounding neighborhood (already baked into ~4 static draw calls + baked cars!)
    const cityEnv = createCityEnvironment();
    staticGroup.add(cityEnv.group);

    // Two cute animated street cars cruising back & forth along Main Street (baked into 2 draw calls each!)
    const carRed = bakeStaticGroup(createTinyCar(0xef5b5b), { disposeSource: true });
    carRed.position.set(-24, 0, 12.0);
    staticGroup.add(carRed);

    const carMint = bakeStaticGroup(createTinyCar(0x4ea8de), { disposeSource: true });
    carMint.position.set(24, 0, 14.0);
    carMint.rotation.y = Math.PI;
    staticGroup.add(carMint);

    // Dynamic building/cats group + fast independent selection highlight group
    const dynamicGroup = new THREE.Group();
    const highlightGroup = new THREE.Group();
    scene.add(dynamicGroup, highlightGroup);

    threeRef.current = {
      scene,
      camera,
      renderer,
      dynamicGroup,
      highlightGroup,
      pickables: [],
      workCats: [],
      couriers: [],
      moverCats: [],
      ambientCats: [],
      socialCats: [],
      rooftopPoolWater: null,
      rooftopFloaties: [],
      rooftopBulbs: [],
      spinners: [],
      elevatorCars: [],
    };
    clampCamera();
    setZoomPct(Math.round(camCtrlRef.current.zoom * 100));

    // --- MOUSE PAN / ZOOM / ROTATE / RAYCAST CLICK ---
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let dragMode: 'NONE' | 'PAN' | 'ROTATE' = 'NONE';
    let dragStart = { x: 0, y: 0, tx: 0, ty: 0, tz: 0, yaw: 0 };
    let dragMoved = false;

    const onPointerDown = (e: PointerEvent) => {
      dragMoved = false;
      dragStart = {
        x: e.clientX,
        y: e.clientY,
        tx: camCtrlRef.current.targetX,
        ty: camCtrlRef.current.targetY,
        tz: camCtrlRef.current.targetZ,
        yaw: camCtrlRef.current.yaw,
      };
      if (e.button === 2) {
        dragMode = 'ROTATE';
      } else if (e.button === 0 || e.button === 1) {
        dragMode = 'PAN';
      }
    };

    let lastHoverCheckMs = 0;

    const onPointerMove = (e: PointerEvent) => {
      if (dragMode === 'NONE') {
        // Throttled live hover cursor feedback (20 Hz max -> zero mouse-move jank!)
        const nowMs = performance.now();
        if (nowMs - lastHoverCheckMs < 50) return;
        lastHoverCheckMs = nowMs;
        if (threeRef.current && e.target === renderer.domElement) {
          const rect = renderer.domElement.getBoundingClientRect();
          pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
          raycaster.setFromCamera(pointer, camera);
          const hits = raycaster
            .intersectObjects(threeRef.current.pickables, false)
            .filter((h) => h.object instanceof THREE.Mesh);
          renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
        }
        return;
      }
      const dx = e.clientX - dragStart.x;
      const dy = e.clientY - dragStart.y;
      if (Math.hypot(dx, dy) > 10) dragMoved = true;
      if (!dragMoved) return;

      if (dragMode === 'ROTATE') {
        camCtrlRef.current.yaw = dragStart.yaw - dx * 0.006;
        clampCamera();
        setZoomPct(Math.round(camCtrlRef.current.zoom * 100));
        return;
      }

      // Pan along camera right & ground-projected forward vectors, clamped strictly inside TOWN_BOUNDS
      const c = camCtrlRef.current;
      const worldPerPx = frustum / Math.max(1, container.clientHeight) / c.zoom;
      const right = new THREE.Vector3(Math.cos(c.yaw), 0, -Math.sin(c.yaw));
      const fwd = new THREE.Vector3(-Math.sin(c.yaw), 0, -Math.cos(c.yaw));
      c.targetX = dragStart.tx - (right.x * dx - fwd.x * dy * 1.4) * worldPerPx;
      c.targetZ = dragStart.tz - (right.z * dx - fwd.z * dy * 1.4) * worldPerPx;
      clampCamera();
    };

    const onPointerUp = (e: PointerEvent) => {
      // Ignore pointerups that did not originate on the 3D canvas (e.g. clicking HTML badges/buttons!)
      if (dragMode === 'NONE') return;
      const wasClick = !dragMoved && e.button === 0;
      const wasRightClick = !dragMoved && e.button === 2;
      dragMode = 'NONE';

      if (wasRightClick && propsRef.current.movingFromNodeId) {
        propsRef.current.onCancelMove();
        return;
      }

      if (wasClick && threeRef.current) {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster
          .intersectObjects(threeRef.current.pickables, false)
          .filter((h) => h.object instanceof THREE.Mesh && h.object.visible);
        if (hits.length > 0) {
          // If in MOVE ROOM mode, clicking any valid room/pad completes the move/swap!
          if (propsRef.current.movingFromNodeId) {
            const slotHit = hits.find((h) => h.object.userData?.pickType === 'SLOT');
            if (slotHit) {
              propsRef.current.onCompleteMove(
                propsRef.current.movingFromNodeId,
                slotHit.object.userData.slotId as string
              );
            } else {
              propsRef.current.onCancelMove();
            }
            return;
          }

          const courierHit = hits.find((h) => h.object.userData?.pickType === 'COURIER');
          const obj = (courierHit ?? hits[0]).object;
          if (obj.userData?.pickType === 'COURIER' || obj.userData?.pickType === 'EDGE') {
            propsRef.current.onSelectEdge(obj.userData.edgeId as string);
          } else if (obj.userData?.pickType === 'SLOT') {
            const slotId = obj.userData.slotId as string;
            const st = stateRef.current;
            const node = st.nodes.find((n) => n.slotId === slotId);
            if (node) {
              propsRef.current.onSelectNode(node.id);
            } else {
              propsRef.current.onSelectSlot(slotId);
            }
          }
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = Math.exp(-e.deltaY * 0.0013);
      camCtrlRef.current.zoom = camCtrlRef.current.zoom * factor;
      clampCamera();
      setZoomPct(Math.round(camCtrlRef.current.zoom * 100));
    };

    const onContext = (e: MouseEvent) => e.preventDefault();

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });
    renderer.domElement.addEventListener('contextmenu', onContext);

    const onResize = () => {
      if (!container) return;
      const nw = Math.max(1, container.clientWidth);
      const nh = Math.max(1, container.clientHeight);
      const asp = nw / nh;
      camera.left = (-frustum * asp) / 2;
      camera.right = (frustum * asp) / 2;
      camera.top = frustum / 2;
      camera.bottom = -frustum / 2;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
      clampCamera();
      overlayDirtyRef.current = true;
      setZoomPct(Math.round(camCtrlRef.current.zoom * 100));
    };
    const resizeObs = new ResizeObserver(onResize);
    resizeObs.observe(container);

    // --- 60 FPS ANIMATION & DIRTY-FLAGGED PROJECTION LOOP ---
    let rafId = 0;
    let lastTime = performance.now();
    let prevZoom = -1;
    let prevCamSig = '';
    const tmpVec = new THREE.Vector3();

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const t = now * 0.001;
      const st = stateRef.current;
      const simMult = st.speed === 0 ? 0 : Math.min(2.5, 0.7 + st.speed * 0.45);

      // Update Isometric Camera position from target + yaw + zoom
      const c = camCtrlRef.current;
      const camSig = `${c.targetX.toFixed(3)}|${c.targetY.toFixed(3)}|${c.targetZ.toFixed(3)}|${c.zoom.toFixed(4)}|${c.yaw.toFixed(4)}`;
      const cameraMoved = camSig !== prevCamSig;
      if (cameraMoved) {
        prevCamSig = camSig;
        const dist = 34;
        const elev = 28;
        camera.position.set(
          c.targetX + Math.sin(c.yaw) * dist,
          c.targetY + elev,
          c.targetZ + Math.cos(c.yaw) * dist
        );
        camera.lookAt(c.targetX, c.targetY, c.targetZ);
        if (c.zoom !== prevZoom) {
          prevZoom = c.zoom;
          camera.zoom = c.zoom;
          camera.updateProjectionMatrix();
        }
      }

      // Street cars & neighborhood city traffic cruising (wrapping outside camera bounds)!
      carRed.position.x += dt * 4.2;
      if (carRed.position.x > 88) carRed.position.x = -98;
      carMint.position.x -= dt * 3.6;
      if (carMint.position.x < -98) carMint.position.x = 88;

      for (const v of cityEnv.vehicles) {
        if (v.axis === 'x') {
          v.mesh.position.x += dt * v.speed * v.dir;
          if (v.dir > 0 && v.mesh.position.x > v.max) v.mesh.position.x = v.min;
          if (v.dir < 0 && v.mesh.position.x < v.min) v.mesh.position.x = v.max;
        } else {
          v.mesh.position.z += dt * v.speed * v.dir;
          if (v.dir > 0 && v.mesh.position.z > v.max) v.mesh.position.z = v.min;
          if (v.dir < 0 && v.mesh.position.z < v.min) v.mesh.position.z = v.max;
        }
      }

      // Gentle sparkling fountain water bob in Paw Park!
      if (cityEnv.fountainWater) {
        cityEnv.fountainWater.scale.y = 1.35 + Math.sin(t * 5.2) * 0.2;
        cityEnv.fountainWater.position.y = 1.72 + Math.sin(t * 5.2) * 0.05;
      }

      const ctx = threeRef.current;
      if (ctx) {
        const nodeMap = nodeMapRef.current;
        const edgeMap = edgeMapRef.current;

        // Animate working cats inside rooms & outdoor facilities (hide cats when "Cats On Duty" is turned off!)
        for (const wc of ctx.workCats) {
          const node = nodeMap.get(wc.nodeId);
          if (!node) continue;
          const onDuty = Boolean(node.rules.enabled);
          wc.rig.group.visible = onDuty;
          if (!onDuty) continue;
          const phase = t * 6.5 * (simMult || 0.25) + wc.phase;
          if (node.status === 'OPTIMAL' && st.speed > 0) {
            wc.rig.body.position.y = 0.08 + Math.abs(Math.sin(phase * 0.7)) * 0.06;
            wc.rig.body.rotation.z = Math.sin(phase * 0.5) * 0.04;
            wc.rig.leftPaw.position.y = 0.26 + Math.max(0, Math.sin(phase * 2.2)) * 0.09;
            wc.rig.rightPaw.position.y = 0.26 + Math.max(0, Math.sin(phase * 2.2 + Math.PI)) * 0.09;
            wc.rig.tail.rotation.y = Math.sin(phase * 1.1) * 0.45;
            if (!wc.isOutdoor) {
              // Happy swinging feet in swivel chair!
              wc.rig.leftLeg.rotation.x = -0.85 + Math.sin(phase * 1.3) * 0.25;
              wc.rig.rightLeg.rotation.x = -0.85 + Math.sin(phase * 1.3 + Math.PI) * 0.25;
            } else {
              // Little outdoor shuffling steps
              wc.rig.leftLeg.rotation.x = Math.sin(phase * 1.5) * 0.32;
              wc.rig.rightLeg.rotation.x = -Math.sin(phase * 1.5) * 0.32;
            }
          } else if (
            node.status === 'STARVED_INPUT' ||
            node.status === 'BLOCKED_OUTPUT' ||
            node.status === 'NO_CASH'
          ) {
            // Worried little hop!
            wc.rig.body.position.y = 0.08 + Math.abs(Math.sin(t * 7 + wc.phase)) * 0.14;
            wc.rig.body.rotation.z = Math.sin(t * 10 + wc.phase) * 0.09;
          } else {
            // Sleepy breathing tilt
            wc.rig.body.position.y = 0.08 + Math.sin(t * 1.8 + wc.phase) * 0.02;
            wc.rig.body.rotation.z = 0.12 + Math.sin(t * 1.5 + wc.phase) * 0.03;
          }
        }

        // Spin outdoor reactor rings
        for (const sp of ctx.spinners) {
          sp.rotation.z += dt * 1.8 * (simMult || 0.3);
        }

        // Animate Twin Glass Elevator cars gliding smoothly (all the way up to the 20F Rooftop Party Deck!)
        if (ctx.elevatorCars.length > 0 && st.floorsUnlocked > 1) {
          const roofExtra = st.floorsUnlocked >= MAX_FLOORS ? FLOOR_HEIGHT : 0;
          const maxH = (st.floorsUnlocked - 1) * FLOOR_HEIGHT + roofExtra;
          ctx.elevatorCars.forEach((car, idx) => {
            const phase = idx === 0 ? t * 0.52 : t * 0.52 + Math.PI;
            const elevProgress = (Math.sin(phase) + 1) * 0.5;
            car.position.y = 1.05 + elevProgress * maxH;
          });
        }

        // Animate 3D Courier Cats on continuous round-trips (deliver box -> run back empty -> pick up next!)
        for (const courier of ctx.couriers) {
          const edge = edgeMap.get(courier.edgeId);
          if (!edge || courier.waypoints.length < 2) continue;

          const hasFlow = edge.currentFlowPerSec > 0.015;
          const speedBoost = Math.min(2.2, 0.85 + edge.currentFlowPerSec * 0.42);
          const paused = st.speed === 0;

          // Never randomly vanish mid-hallway! If paused at source with no flow, wait patiently at source.
          let isMoving = false;
          if (!paused) {
            if (courier.dir === 1 && courier.progress <= 0.001 && !courier.carrying) {
              if (hasFlow) {
                courier.carrying = true;
                isMoving = true;
              }
            } else {
              isMoving = true;
            }
          }

          if (isMoving) {
            // Return trip runs slightly peppier!
            const tripSpeed = courier.carrying ? courier.speed * speedBoost : courier.speed * speedBoost * 1.15;
            const deltaP = (dt * tripSpeed * simMult) / Math.max(1, courier.totalDist);
            courier.progress += deltaP * courier.dir;

            if (courier.dir === 1 && courier.progress >= 1) {
              // Arrived at destination desk: drop off box and run back!
              courier.progress = 1;
              courier.dir = -1;
              courier.carrying = false;
            } else if (courier.dir === -1 && courier.progress <= 0) {
              // Returned to source: pick up next box if flowing, else wait neatly at source
              courier.progress = 0;
              courier.dir = 1;
              courier.carrying = hasFlow;
            }
          }

          // Persist state so clicks never reset cat positions
          courierMemRef.current.set(courier.key, {
            progress: courier.progress,
            dir: courier.dir,
            carrying: courier.carrying,
          });

          // Show/hide cargo box + raise/lower paws cleanly!
          if (courier.rig.crate) {
            courier.rig.crate.visible = courier.carrying;
          }
          if (courier.carrying) {
            courier.rig.leftPaw.position.set(-0.2, 0.72, 0.12);
            courier.rig.rightPaw.position.set(0.2, 0.72, 0.12);
          } else {
            courier.rig.leftPaw.position.set(-0.18, 0.26, 0.24);
            courier.rig.rightPaw.position.set(0.18, 0.26, 0.24);
          }

          // Always keep cat visible on its route!
          courier.rig.group.visible = true;
          const pickChild = courier.rig.group.getObjectByName('courier-pick');
          if (pickChild) pickChild.visible = true;

          // Interpolate position along waypoints
          let targetDist = courier.progress * courier.totalDist;
          for (let i = 0; i < courier.waypoints.length - 1; i++) {
            const p0 = courier.waypoints[i];
            const p1 = courier.waypoints[i + 1];
            const seg = p0.distanceTo(p1);
            if (targetDist <= seg || i === courier.waypoints.length - 2) {
              const alpha = seg > 0.001 ? Math.min(1, targetDist / seg) : 0;
              courier.rig.group.position.lerpVectors(p0, p1, alpha);

              // Face exact travel direction (forward when dir=+1, backward when dir=-1)
              const dx = (p1.x - p0.x) * courier.dir;
              const dz = (p1.z - p0.z) * courier.dir;
              if (Math.hypot(dx, dz) > 0.01) {
                courier.rig.group.rotation.y = Math.atan2(dx, dz);
              }

              if (isMoving) {
                const stride = t * 16 + courier.progress * 30;
                courier.rig.body.position.y = 0.08 + Math.abs(Math.sin(stride)) * 0.12;
                courier.rig.body.rotation.z = Math.sin(stride) * 0.09;
                courier.rig.leftLeg.rotation.x = Math.sin(stride) * 0.65;
                courier.rig.rightLeg.rotation.x = -Math.sin(stride) * 0.65;
                courier.rig.tail.rotation.y = Math.sin(stride * 0.7) * 0.45;
              } else {
                // Waiting calmly at source
                courier.rig.body.position.y = 0.08 + Math.sin(t * 2.4) * 0.02;
                courier.rig.body.rotation.z = 0;
                courier.rig.leftLeg.rotation.x = 0;
                courier.rig.rightLeg.rotation.x = 0;
              }
              break;
            }
            targetDist -= seg;
          }
        }

        // Animate 3D Moving Cats carrying cardboard moving boxes between rooms!
        for (const mc of ctx.moverCats) {
          const node = nodeMap.get(mc.nodeId);
          if (!node?.moving || mc.waypoints.length < 2) {
            mc.rig.group.visible = false;
            continue;
          }
          mc.rig.group.visible = true;
          const p = Math.min(1, Math.max(0, node.moving.progress * 1.18 - mc.offset));
          let targetDist = p * mc.totalDist;
          for (let i = 0; i < mc.waypoints.length - 1; i++) {
            const p0 = mc.waypoints[i];
            const p1 = mc.waypoints[i + 1];
            const seg = p0.distanceTo(p1);
            if (targetDist <= seg || i === mc.waypoints.length - 2) {
              const alpha = seg > 0.001 ? Math.min(1, targetDist / seg) : 0;
              mc.rig.group.position.lerpVectors(p0, p1, alpha);
              const dx = p1.x - p0.x;
              const dz = p1.z - p0.z;
              if (Math.hypot(dx, dz) > 0.01) {
                mc.rig.group.rotation.y = Math.atan2(dx, dz);
              }
              const stride = t * 15 + mc.offset * 12;
              mc.rig.body.position.y = 0.08 + Math.abs(Math.sin(stride)) * 0.13;
              mc.rig.body.rotation.z = Math.sin(stride) * 0.1;
              mc.rig.leftLeg.rotation.x = Math.sin(stride) * 0.65;
              mc.rig.rightLeg.rotation.x = -Math.sin(stride) * 0.65;
              break;
            }
            targetDist -= seg;
          }
        }

        // Animate silly ambient roaming hallway cats!
        for (const ac of ctx.ambientCats) {
          ac.t += dt * ac.speed * ac.dir;
          if (ac.t > 1) {
            ac.t = 1;
            ac.dir = -1;
          } else if (ac.t < 0) {
            ac.t = 0;
            ac.dir = 1;
          }
          const x = ac.minX + (ac.maxX - ac.minX) * ac.t;
          ac.rig.group.position.set(x, ac.floorY, ac.z);
          ac.rig.group.rotation.y = ac.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
          const step = t * 11 + ac.minX;
          ac.rig.body.position.y = 0.08 + Math.abs(Math.sin(step)) * 0.07;
          ac.rig.body.rotation.z = Math.sin(step) * 0.06;
          ac.rig.leftLeg.rotation.x = Math.sin(step) * 0.55;
          ac.rig.rightLeg.rotation.x = -Math.sin(step) * 0.55;
          ac.rig.tail.rotation.y = Math.sin(t * 6) * 0.4;
        }

        // Animate Amenity Room & 20th-Floor Rooftop Party cats!
        for (const sc of ctx.socialCats) {
          const p = t * 5.0 + sc.phase;
          if (sc.mode === 'PARTY') {
            sc.rig.body.position.y = 0.08 + Math.abs(Math.sin(p * 1.45)) * 0.16;
            sc.rig.body.rotation.z = Math.sin(p * 1.1) * 0.14;
            sc.rig.leftPaw.position.y = 0.36 + Math.abs(Math.sin(p * 1.45)) * 0.22;
            sc.rig.rightPaw.position.y = 0.36 + Math.abs(Math.cos(p * 1.45)) * 0.22;
            sc.rig.tail.rotation.y = Math.sin(p * 1.6) * 0.6;
          } else if (sc.mode === 'BARISTA') {
            sc.rig.body.position.y = 0.08 + Math.abs(Math.sin(p * 0.9)) * 0.05;
            sc.rig.leftPaw.position.y = 0.28 + Math.max(0, Math.sin(p * 1.8)) * 0.1;
            sc.rig.rightPaw.position.y = 0.28 + Math.max(0, Math.sin(p * 1.8 + 1.5)) * 0.1;
            sc.rig.tail.rotation.y = Math.sin(p * 0.8) * 0.35;
          } else if (sc.mode === 'CHAT') {
            sc.rig.body.position.y = 0.08 + Math.abs(Math.sin(p * 0.7)) * 0.04;
            sc.rig.body.rotation.z = Math.sin(p * 0.65) * 0.06;
            sc.rig.tail.rotation.y = Math.sin(p * 0.9) * 0.4;
          } else {
            // LOUNGE
            sc.rig.body.position.y = 0.08 + Math.sin(p * 0.45) * 0.02;
            sc.rig.body.rotation.z = 0.08 + Math.sin(p * 0.35) * 0.03;
            sc.rig.tail.rotation.y = Math.sin(p * 0.5) * 0.35;
          }
        }

        // Gentle sparkling infinity pool shimmer, bobbing flamingo/duck floaties & pulsing party lights!
        if (ctx.rooftopPoolWater) {
          ctx.rooftopPoolWater.position.y =
            st.floorsUnlocked * FLOOR_HEIGHT + 0.36 + Math.sin(t * 2.6) * 0.035;
        }
        ctx.rooftopFloaties.forEach((fl, idx) => {
          fl.position.y =
            st.floorsUnlocked * FLOOR_HEIGHT + 0.55 + Math.sin(t * 2.2 + idx * 2.1) * 0.06;
          fl.rotation.y = Math.sin(t * 0.6 + idx * 1.7) * 0.35;
        });
        ctx.rooftopBulbs.forEach((bulb, idx) => {
          const pulse = 0.86 + 0.26 * Math.sin(t * 4.5 + idx * 0.8);
          bulb.scale.setScalar(pulse);
        });
      }

      renderer.render(scene, camera);

      // Project 3D room/pad/edge anchors ONLY when camera moved or overlay list changed!
      // Uses exact fixed tag dimensions so ZERO DOM reflows happen at 60 FPS!
      if (cameraMoved || overlayDirtyRef.current) {
        overlayDirtyRef.current = false;
        const cw = container.clientWidth;
        const ch = container.clientHeight;
        for (const item of overlayItemsRef.current) {
          const el = overlayRefs.current.get(item.key);
          if (!el) continue;
          tmpVec.copy(item.worldPos).project(camera);
          const sx = (tmpVec.x * 0.5 + 0.5) * cw;
          const sy = (-tmpVec.y * 0.5 + 0.5) * ch;
          const halfW =
            item.kind === 'NODE'
              ? 89
              : item.kind === 'EMPTY' || item.kind === 'LOCKED'
              ? 59
              : (el.offsetWidth || 80) * 0.5;
          const halfH = item.kind === 'NODE' ? 19 : 12;
          const ix = Math.round(sx - halfW);
          const iy = Math.round(sy - halfH);
          const prev = lastTagPosRef.current.get(item.key);
          if (!prev || prev.x !== ix || prev.y !== iy) {
            el.style.left = `${ix}px`;
            el.style.top = `${iy}px`;
            lastTagPosRef.current.set(item.key, { x: ix, y: iy });
          }
        }
      }
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('contextmenu', onContext);
      disposeGroupGeometries(staticGroup);
      disposeGroupGeometries(dynamicGroup);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      threeRef.current = null;
    };
  }, []);

  // 2) Rebuild 3D Building Floors, Rooms, Cats, & Furniture ONLY when structureKey changes
  //    (ALL static architecture, furniture, silos & props are baked into ~5 draw calls!)
  useEffect(() => {
    const ctx = threeRef.current;
    if (!ctx) return;

    // Properly dispose old non-shared GPU buffers before clearing (ZERO VRAM leaks!)
    disposeGroupGeometries(ctx.dynamicGroup);
    while (ctx.dynamicGroup.children.length > 0) {
      ctx.dynamicGroup.remove(ctx.dynamicGroup.children[0]);
    }
    ctx.pickables = [];
    ctx.workCats = [];
    ctx.couriers = [];
    ctx.moverCats = [];
    ctx.ambientCats = [];
    ctx.socialCats = [];
    ctx.rooftopPoolWater = null;
    ctx.rooftopFloaties = [];
    ctx.rooftopBulbs = [];
    ctx.spinners = [];
    ctx.elevatorCars = [];

    const st = stateRef.current;
    const nodeBySlot = new Map<string, NodeInstance>();
    const nodeById = new Map<string, NodeInstance>();
    for (const n of st.nodes) {
      nodeBySlot.set(n.slotId, n);
      nodeById.set(n.id, n);
    }

    // Collect EVERY static floor, wall, desk, silo, monitor, rug, crate, and plant here -> bake once!
    const staticBuild = new THREE.Group();

    const visibleFloors =
      viewedFloor === 'ROOFTOP'
        ? []
        : viewedFloor === 'ALL'
        ? Array.from({ length: st.floorsUnlocked }, (_, i) => i + 1)
        : [Math.min(viewedFloor, st.floorsUnlocked)];

    // If viewing Floor 2+ cutaway OR the 20F Rooftop Party Deck, render a sunlit windowed facade below it!
    const facadeFloors =
      viewedFloor === 'ROOFTOP'
        ? st.floorsUnlocked
        : viewedFloor !== 'ALL' && viewedFloor > 1
        ? viewedFloor - 1
        : 0;

    if (facadeFloors > 0) {
      const lowerH = facadeFloors * FLOOR_HEIGHT;
      const towerBase = inkedBox(BUILDING_W, lowerH, BUILDING_D, 0xfff0a3, true, true);
      towerBase.position.set(BUILDING_CENTER_X, lowerH / 2 - 0.1, 0.0);
      staticBuild.add(towerBase);

      for (let lf = 0; lf < facadeFloors; lf++) {
        const wy = lf * FLOOR_HEIGHT + 2.6;
        // Crisp floor cornice trim band
        const band = inkedBox(BUILDING_W + 0.25, 0.24, BUILDING_D + 0.25, 0xfffdf5, false, true);
        band.position.set(BUILDING_CENTER_X, (lf + 1) * FLOOR_HEIGHT - 0.12, 0);
        staticBuild.add(band);

        // Framed South facade windows
        for (const wx of [-7.4, 0.4, 8.2, 14.2]) {
          const wW = wx > 12 ? 2.6 : 4.2;
          const frame = inkedBox(wW + 0.24, 1.85, 0.12, 0xffffff, false, false);
          frame.position.set(wx, wy, BUILDING_D / 2 + 0.04);
          const win = inkedBox(wW, 1.55, 0.16, 0xa5e4ff, false, false);
          win.position.set(wx, wy, BUILDING_D / 2 + 0.06);
          staticBuild.add(frame, win);
        }
        // Framed West & East facade windows
        for (const wz of [-5.4, 5.4]) {
          const winW = inkedBox(0.16, 1.55, 3.4, 0xa5e4ff, false, false);
          winW.position.set(BUILDING_MIN_X - 0.05, wy, wz);
          const winE = inkedBox(0.16, 1.55, 3.4, 0xa5e4ff, false, false);
          winE.position.set(BUILDING_MAX_X + 0.05, wy, wz);
          staticBuild.add(winW, winE);
        }
      }
    }

    // --- BUILD VISIBLE OFFICE FLOORS (EXPANDED ROOMS + WINDOWS + EAST AMENITY WING!) ---
    for (const f of visibleFloors) {
      const fy = (f - 1) * FLOOR_HEIGHT;
      const floorGroup = new THREE.Group();
      staticBuild.add(floorGroup);

      const slab = inkedBox(BUILDING_W + 0.2, 0.36, BUILDING_D + 0.2, 0xfff0a3, true, true);
      slab.position.set(BUILDING_CENTER_X, fy - 0.18, 0.0);
      floorGroup.add(slab);

      const hall = inkedBox(BUILDING_W - 0.7, 0.08, 3.85, 0xffd7ab, false, true);
      hall.position.set(BUILDING_CENTER_X, fy + 0.02, HALLWAY_Z);
      const elevLanding = inkedBox(1.55, 0.08, 5.1, 0xffe0ba, false, true);
      elevLanding.position.set(BUILDING_MAX_X - 0.55, fy + 0.025, HALLWAY_Z);
      floorGroup.add(hall, elevLanding);

      const backWallN = inkedBox(BUILDING_W, 2.75, 0.34, 0xa8e6dc, true, true);
      backWallN.position.set(BUILDING_CENTER_X, fy + 1.38, -BUILDING_D / 2 + 0.17);
      const capN = inkedBox(BUILDING_W + 0.16, 0.16, 0.44, 0xffffff, false, true);
      capN.position.set(BUILDING_CENTER_X, fy + 2.8, -BUILDING_D / 2 + 0.17);
      floorGroup.add(backWallN, capN);

      const backWallW1 = inkedBox(0.34, 2.75, 7.1, 0xa8e6dc, true, true);
      backWallW1.position.set(BUILDING_MIN_X + 0.17, fy + 1.38, -5.35);
      const backWallW2 = inkedBox(0.34, 2.75, 7.1, 0xa8e6dc, true, true);
      backWallW2.position.set(BUILDING_MIN_X + 0.17, fy + 1.38, 5.35);
      floorGroup.add(backWallW1, backWallW2);

      const frontLip = inkedBox(BUILDING_W, 0.52, 0.28, 0xfff0a3, true, true);
      frontLip.position.set(BUILDING_CENTER_X, fy + 0.26, BUILDING_D / 2 - 0.14);
      floorGroup.add(frontLip);

      // Framed sunlit glass windows along North, West & South exterior walls!
      floorGroup.add(buildFloorWindows(fy));

      // Non-production Character Amenity Wing (Meeting Room / Espresso Bar / Break Room / Lobby / Zen Tea)
      const includeSocialCats = viewedFloor !== 'ALL' || f === 1 || f >= st.floorsUnlocked - 3;
      const amenity = buildFloorAmenityWing(f, fy, includeSocialCats);
      floorGroup.add(amenity.staticGroup);
      for (const sc of amenity.cats) {
        ctx.dynamicGroup.add(sc.rig.group);
        ctx.socialCats.push(sc);
      }

      const rug = inkedBox(2.5, 0.05, 2.4, 0x95d5b2, false, true);
      rug.position.set(-9.5, fy + 0.07, HALLWAY_Z);
      const plantLobby = createPottedPlant();
      plantLobby.position.set(-10.4, fy + 0.08, -1.45);
      floorGroup.add(rug, plantLobby);

      // Silly ambient hallway cats strolling around!
      const ambBreed = f % 2 === 1 ? 'CALICO' : 'SIAMESE';
      const ambRig = createChubbyCat(ambBreed, 'AMBIENT');
      ctx.dynamicGroup.add(ambRig.group);
      ctx.ambientCats.push({
        rig: ambRig,
        floorY: fy + 0.08,
        minX: -9.8,
        maxX: 15.1,
        z: HALLWAY_Z + (f % 2 === 0 ? 0.5 : -0.5),
        t: (f * 0.37) % 1,
        speed: 0.075,
        dir: 1,
      });

      // Build the 6 modular Office Rooms on this floor
      for (const slot of getFloorSlots(f)) {
        const pos = getSlotWorldPos(slot.slotId);
        const node = nodeBySlot.get(slot.slotId);
        const unlocked = st.unlockedSlots.includes(slot.slotId);
        const bp = node ? BLUEPRINTS[node.blueprintId] : null;

        const roomGroup = new THREE.Group();
        roomGroup.position.set(pos.x, fy, pos.z);
        floorGroup.add(roomGroup);

        let floorColor = 0x8a8182;
        if (unlocked && !node) {
          floorColor = 0xfffcf2;
        } else if (bp) {
          floorColor =
            bp.kind === 'SELLER'
              ? 0xbcf4e4
              : bp.kind === 'AI_HUB'
              ? 0xd9f0ff
              : bp.kind === 'WAREHOUSE'
              ? 0xf3eadc
              : 0xffebd1;
        }

        const roomFloor = inkedBox(ROOM_W, 0.1, ROOM_D, floorColor, false, true);
        roomFloor.position.y = 0.05;
        roomGroup.add(roomFloor);

        if (bp?.kind === 'SELLER') {
          const salesRug = inkedBox(ROOM_W - 1.2, 0.03, ROOM_D - 1.4, 0xfef08a, false, false);
          salesRug.position.y = 0.11;
          roomGroup.add(salesRug);
          const sign = inkedBox(2.4, 0.9, 0.1, 0x1e293b);
          sign.rotation.y = Math.PI / 2;
          sign.position.set(-ROOM_W / 2 + 0.18, 1.32, 0);
          const ticker = new THREE.Mesh(
            new THREE.PlaneGeometry(2.1, 0.6),
            basicMat(0x4ade80, THREE.DoubleSide)
          );
          ticker.rotation.y = Math.PI / 2;
          ticker.position.set(-ROOM_W / 2 + 0.24, 1.32, 0);
          roomGroup.add(sign, ticker);
        } else if (bp?.kind === 'PROCESSOR') {
          const stripe = inkedBox(2.4, 0.03, 0.24, 0xf59e0b, false, false);
          stripe.position.set(0, 0.11, pos.isNorthRow ? 2.95 : -2.95);
          roomGroup.add(stripe);
        }

        // Shared invisible click-hitbox strictly inside this room (added directly to dynamicGroup!)
        const hitBox = new THREE.Mesh(SHARED_ROOM_HIT_GEO, SHARED_HIT_MAT);
        hitBox.position.set(pos.x, fy + 0.72, pos.z);
        hitBox.userData = { pickType: 'SLOT', slotId: slot.slotId };
        ctx.dynamicGroup.add(hitBox);
        ctx.pickables.push(hitBox);

        const partWallL = inkedBox(0.22, 1.9, ROOM_D, 0xb5ebe2, true, true);
        partWallL.position.set(-ROOM_W / 2, 0.95, 0);
        const partCapL = inkedBox(0.28, 0.12, ROOM_D + 0.06, 0xffffff, false, true);
        partCapL.position.set(-ROOM_W / 2, 1.94, 0);
        roomGroup.add(partWallL, partCapL);

        const hallSideZ = pos.isNorthRow ? ROOM_D / 2 : -ROOM_D / 2;
        const wallH = pos.isNorthRow ? 1.65 : 0.72;
        const doorSegL = inkedBox(2.6, wallH, 0.2, 0xa8e6dc, true, true);
        doorSegL.position.set(-2.4, wallH / 2, hallSideZ);
        const doorSegR = inkedBox(2.6, wallH, 0.2, 0xa8e6dc, true, true);
        doorSegR.position.set(2.4, wallH / 2, hallSideZ);
        roomGroup.add(doorSegL, doorSegR);

        // Room interior contents (static furniture -> roomGroup/staticBuild, animated cats -> dynamicGroup!)
        if (!unlocked) {
          const c1 = inkedBox(1.0, 0.8, 1.0, 0xc99a6b);
          c1.position.set(-1.1, 0.45, -0.5);
          const c2 = inkedBox(0.85, 0.65, 0.85, 0xb58355);
          c2.position.set(0.95, 0.38, 0.6);
          c2.rotation.y = 0.4;
          roomGroup.add(c1, c2);
        } else if (!node) {
          const p = createPottedPlant();
          p.position.set(-2.5, 0.1, -2.2);
          roomGroup.add(p);
        } else if (node.moving) {
          const m1 = inkedBox(0.95, 0.72, 0.9, 0xdba979);
          m1.position.set(-1.0, 0.46, -0.4);
          const m2 = inkedBox(0.85, 0.62, 0.85, 0xe8bc8c);
          m2.position.set(0.6, 0.41, 0.3);
          m2.rotation.y = 0.3;
          const m3 = inkedBox(0.65, 0.52, 0.65, 0xc9925d);
          m3.position.set(-0.9, 1.08, -0.4);
          roomGroup.add(m1, m2, m3);
        } else if (bp && bp.kind === 'WAREHOUSE') {
          const resAccent = node.storedResource
            ? RESOURCES[node.storedResource].color
            : bp.color;
          const { furniture, cats } = createIndoorStorageRoom(node.level, bp.catBreed, resAccent);
          furniture.position.y = 0.1;
          roomGroup.add(furniture);
          const catHolder = new THREE.Group();
          catHolder.position.set(pos.x, fy + 0.1, pos.z);
          cats.forEach((rig, idx) => {
            catHolder.add(rig.group);
            ctx.workCats.push({
              rig,
              nodeId: node.id,
              phase: idx * 1.3 + slot.index,
              baseY: 0,
              isOutdoor: true,
            });
          });
          ctx.dynamicGroup.add(catHolder);
        } else if (bp) {
          const catCount = getVisibleCatCount(node);
          const deskSlots: [number, number][] = [
            [-2.3, -1.65],
            [0.0, -1.65],
            [2.3, -1.65],
            [-2.3, 1.55],
            [0.0, 1.55],
            [2.3, 1.55],
          ];
          const rotY = pos.isNorthRow ? 0 : Math.PI;
          for (let i = 0; i < catCount; i++) {
            const [dx, dz] = deskSlots[i];
            const { furniture, catRig } = createWorkstationUnit(
              node.level,
              bp.kind,
              bp.color,
              bp.catBreed
            );
            furniture.position.set(dx, 0.1, dz);
            furniture.rotation.y = rotY;
            roomGroup.add(furniture);

            const catPivot = new THREE.Group();
            catPivot.position.set(pos.x + dx, fy + 0.1, pos.z + dz);
            catPivot.rotation.y = rotY;
            catPivot.add(catRig.group);
            ctx.dynamicGroup.add(catPivot);
            ctx.workCats.push({
              rig: catRig,
              nodeId: node.id,
              phase: i * 1.15 + slot.index * 0.7,
              baseY: 0.16,
              isOutdoor: false,
            });
          }

          if (node.level >= 2) {
            const plant = createPottedPlant();
            plant.position.set(3.05, 0.1, -2.75);
            roomGroup.add(plant);
          }
          if (node.level >= 3 && bp.kind !== 'SELLER') {
            const board = inkedBox(2.2, 1.1, 0.1, 0xfffdf8);
            board.rotation.y = Math.PI / 2;
            board.position.set(-ROOM_W / 2 + 0.18, 1.28, 0);
            const chart = new THREE.Mesh(
              new THREE.PlaneGeometry(1.75, 0.75),
              basicMat(bp.color, THREE.DoubleSide)
            );
            chart.rotation.y = Math.PI / 2;
            chart.position.set(-ROOM_W / 2 + 0.24, 1.28, 0);
            roomGroup.add(board, chart);
          }
        }
      }
    }

    // --- 20TH-FLOOR ROOFTOP SKY-BAR & POOL PARTY DECK! ---
    const hasRooftop = st.floorsUnlocked >= MAX_FLOORS;
    if (hasRooftop && (viewedFloor === 'ALL' || viewedFloor === 'ROOFTOP')) {
      const roofY = st.floorsUnlocked * FLOOR_HEIGHT;
      const rooftop = buildRooftopPartyDeck(roofY);
      staticBuild.add(rooftop.staticGroup);
      ctx.dynamicGroup.add(rooftop.dynamicGroup);
      ctx.socialCats.push(...rooftop.partyCats);
      ctx.rooftopPoolWater = rooftop.poolWater;
      ctx.rooftopFloaties = rooftop.floaties;
      ctx.rooftopBulbs = rooftop.partyBulbs;
    }

    // --- TWIN GLASS ELEVATOR SHAFTS AT EAST END OF HALLWAY (EXTEND TO ROOFTOP AT 20F!) ---
    const totalShaftH = Math.max(1, st.floorsUnlocked) * FLOOR_HEIGHT + (hasRooftop ? 3.5 : 0);
    const elevatorZs = [ELEVATOR_Z_NORTH, ELEVATOR_Z_SOUTH];
    const carColors = [0xfef08a, 0xa7f3d0];
    const shaftCenterX = ELEVATOR_X + 0.45; // 17.25 -> cleanly clear of East Ave curb (18.3)!

    const bankRoof = inkedBox(2.05, 0.26, 5.05, 0x9ec4be);
    bankRoof.position.set(shaftCenterX, totalShaftH + 0.12, HALLWAY_Z);
    const dividerPillar = inkedBox(0.32, totalShaftH, 0.32, 0x94a3b8);
    dividerPillar.position.set(shaftCenterX, totalShaftH / 2, HALLWAY_Z);
    staticBuild.add(bankRoof, dividerPillar);

    elevatorZs.forEach((ez, idx) => {
      const shaftGlass = new THREE.Mesh(
        new THREE.BoxGeometry(1.85, totalShaftH, 2.15),
        SHARED_SHAFT_GLASS_MAT
      );
      shaftGlass.position.set(shaftCenterX, totalShaftH / 2, ez);

      const motorCap = inkedBox(1.4, 0.42, 1.5, 0xcbd5e1);
      motorCap.position.set(shaftCenterX, totalShaftH + 0.44, ez);
      staticBuild.add(motorCap);

      const elevCar = inkedBox(1.5, 1.9, 1.65, carColors[idx], false, true);
      const initY =
        idx === 1 && st.floorsUnlocked > 1
          ? 1.05 + (st.floorsUnlocked - 1) * FLOOR_HEIGHT
          : 1.05;
      elevCar.position.set(shaftCenterX, initY, ez);

      ctx.dynamicGroup.add(shaftGlass, elevCar);
      ctx.elevatorCars.push(elevCar);
    });

    // --- BUILD OUTDOOR INDUSTRIAL YARD PADS (LOT 01-06 + West Annex LOT 07-12 + North Yard LOT 13-18!) ---
    if (viewedFloor === 1 || viewedFloor === 'ALL') {
      const yardExp = st.yardExpansions ?? 1;
      if (yardExp >= 2) {
        const annexSidewalk = inkedBox(13.6, 0.13, 21.0, 0xffe8cb, false, true);
        annexSidewalk.position.set(-31.2, -0.065, 0.0);
        const annexSlab = inkedBox(11.6, 0.16, 16.6, 0xebe8e1, false, true);
        annexSlab.position.set(-30.05, -0.02, 0.0);
        const connector = inkedBox(1.8, 0.15, 16.2, 0xe2ddd4, false, false);
        connector.position.set(-24.25, -0.025, 0.0);
        staticBuild.add(annexSidewalk, annexSlab, connector);
      }
      if (yardExp >= 3) {
        // Wing 3: North Yard paved right into the North-West meadow (LOT 13-18)!
        const northSidewalk = inkedBox(13.6, 0.13, 16.4, 0xffe8cb, false, true);
        northSidewalk.position.set(-31.2, -0.065, -18.4);
        const northSlab = inkedBox(11.6, 0.16, 15.8, 0xebe8e1, false, true);
        northSlab.position.set(-30.05, -0.02, -18.0);
        const northConnector = inkedBox(11.6, 0.15, 2.2, 0xe2ddd4, false, false);
        northConnector.position.set(-30.05, -0.025, -9.4);
        const northLane = inkedBox(1.8, 0.15, 16.8, 0xe2ddd4, false, false);
        northLane.position.set(-24.25, -0.025, -17.5);
        staticBuild.add(northSidewalk, northSlab, northConnector, northLane);
      } else {
        // Lush greenbelt trees standing in the future North Yard meadow until player buys Expansion 3!
        const meadowTrees: [number, number, number][] = [
          [-28.5, -11.4, 1.0],
          [-27.5, -18.5, 1.15],
          [-34.0, -15.5, 1.05],
          [-33.5, -23.5, 1.1],
          [-26.5, -24.2, 0.95],
        ];
        for (const [tx, tz, sc] of meadowTrees) {
          const mt = createPuffyTree(sc);
          mt.position.set(tx, 0, tz);
          staticBuild.add(mt);
        }
      }

      for (const slot of getYardSlots(yardExp)) {
        const pos = getSlotWorldPos(slot.slotId);
        const node = nodeBySlot.get(slot.slotId);
        const unlocked = st.unlockedSlots.includes(slot.slotId);
        const bp = node ? BLUEPRINTS[node.blueprintId] : null;

        const padGroup = new THREE.Group();
        padGroup.position.set(pos.x, 0.06, pos.z);
        staticBuild.add(padGroup);

        const padColor = !unlocked ? 0x9c9694 : !node ? 0xfaf6ee : 0xf2eee6;
        const pad = inkedBox(YARD_PAD_W, 0.12, YARD_PAD_D, padColor, false, true);
        pad.position.y = 0.06;
        padGroup.add(pad);

        const padHit = new THREE.Mesh(
          node ? SHARED_PAD_HIT_TALL_GEO : SHARED_PAD_HIT_SHORT_GEO,
          SHARED_HIT_MAT
        );
        padHit.position.set(pos.x, node ? 1.31 : 0.56, pos.z);
        padHit.userData = { pickType: 'SLOT', slotId: slot.slotId };
        ctx.dynamicGroup.add(padHit);
        ctx.pickables.push(padHit);

        const stripe = inkedBox(0.22, 0.03, YARD_PAD_D - 0.4, 0xfacc15, false, false);
        stripe.position.set(YARD_PAD_W / 2 - 0.2, 0.13, 0);
        padGroup.add(stripe);

        if (!unlocked) {
          const cone = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.62, 12), toonMat(0xf97316));
          cone.position.set(-0.7, 0.42, 0.3);
          const cone2 = cone.clone();
          cone2.position.set(0.7, 0.42, -0.4);
          padGroup.add(cone, cone2);
        } else if (node?.moving) {
          const crate = inkedBox(1.2, 0.85, 1.1, 0xdba979);
          crate.position.set(0, 0.54, 0);
          padGroup.add(crate);
        } else if (node && bp) {
          const { structure, cats, spinner } = createOutdoorFacility(
            bp.kind,
            node.level,
            bp.color,
            bp.catBreed
          );
          structure.position.y = 0.12;
          padGroup.add(structure);
          if (spinner) {
            spinner.position.set(pos.x, 1.03, pos.z - 0.25);
            ctx.dynamicGroup.add(spinner);
            ctx.spinners.push(spinner);
          }
          const yardCatHolder = new THREE.Group();
          yardCatHolder.position.set(pos.x, 0.18, pos.z);
          cats.forEach((rig, idx) => {
            yardCatHolder.add(rig.group);
            ctx.workCats.push({
              rig,
              nodeId: node.id,
              phase: idx * 1.4 + slot.index,
              baseY: 0,
              isOutdoor: true,
            });
          });
          ctx.dynamicGroup.add(yardCatHolder);
        }
      }
    }

    // Bake ALL static building floors, walls, furniture, desks, silos & props into ~5 draw calls!
    ctx.dynamicGroup.add(bakeStaticGroup(staticBuild, { disposeSource: true }));

    // --- ANIMATED 3D MOVING CATS CARRYING CARDBOARD BOXES BETWEEN ROOMS! ---
    for (const node of st.nodes) {
      if (!node.moving) continue;
      const bp = BLUEPRINTS[node.blueprintId];
      if (!bp) continue;
      const rawPts = buildCourierWaypoints(node.moving.fromSlotId, node.moving.toSlotId, viewedFloor);
      if (rawPts.length < 2) continue;

      let totalDist = 0;
      for (let i = 0; i < rawPts.length - 1; i++) {
        totalDist += Math.hypot(
          rawPts[i + 1].x - rawPts[i].x,
          rawPts[i + 1].y - rawPts[i].y,
          rawPts[i + 1].z - rawPts[i].z
        );
      }

      const moverCount = Math.min(3, getVisibleCatCount(node));
      for (let mi = 0; mi < moverCount; mi++) {
        const rig = createChubbyCat(bp.catBreed, 'COURIER', '#d4a373');
        rig.group.scale.setScalar(0.95);
        ctx.dynamicGroup.add(rig.group);
        ctx.moverCats.push({
          rig,
          nodeId: node.id,
          waypoints: rawPts.map((p) => new THREE.Vector3(p.x, p.y + 0.08, p.z)),
          totalDist,
          offset: mi * 0.09,
        });
      }
    }

    // --- ANIMATED 3D COURIER CATS (SHARED CACHED CAT RIGS & HITBOXES!) ---
    for (const edge of st.edges) {
      const from = nodeById.get(edge.fromId);
      const to = nodeById.get(edge.toId);
      if (!from || !to) continue;

      const rawPts = buildCourierWaypoints(from.slotId, to.slotId, viewedFloor);
      if (rawPts.length < 2) continue;

      let totalDist = 0;
      for (let i = 0; i < rawPts.length - 1; i++) {
        const dx = rawPts[i + 1].x - rawPts[i].x;
        const dy = rawPts[i + 1].y - rawPts[i].y;
        const dz = rawPts[i + 1].z - rawPts[i].z;
        totalDist += Math.hypot(dx, dy, dz);
      }

      const resColor = RESOURCES[edge.resource]?.color ?? '#38bdf8';

      const pairCount = edge.level >= 2 ? 2 : 1;
      const courierCount = pairCount * 2;
      const breeds = ['TABBY', 'GINGER', 'CALICO', 'SIAMESE'] as const;

      for (let ci = 0; ci < courierCount; ci++) {
        const key = `${edge.id}:${ci}`;
        const saved = courierMemRef.current.get(key);
        const isOutbound = ci % 2 === 0;
        const pairIdx = Math.floor(ci / 2);
        const phaseOffset = pairCount > 1 ? pairIdx * 0.5 : 0;
        const initProgress = saved
          ? saved.progress
          : isOutbound
          ? phaseOffset
          : 1 - phaseOffset;
        const initDir: 1 | -1 = saved ? saved.dir : isOutbound ? 1 : -1;
        const initCarrying = saved ? saved.carrying : isOutbound;

        const rig = createChubbyCat(breeds[ci % breeds.length], 'COURIER', resColor);
        rig.group.scale.setScalar(0.88);
        if (rig.crate) rig.crate.visible = initCarrying;

        const catPick = new THREE.Mesh(SHARED_COURIER_PICK_GEO, SHARED_HIT_MAT);
        catPick.name = 'courier-pick';
        catPick.position.y = 0.68;
        catPick.userData = { pickType: 'COURIER', edgeId: edge.id };
        rig.group.add(catPick);
        ctx.pickables.push(catPick);

        ctx.dynamicGroup.add(rig.group);
        ctx.couriers.push({
          key,
          rig,
          edgeId: edge.id,
          waypoints: rawPts.map((p) => new THREE.Vector3(p.x, p.y + 0.08, p.z)),
          totalDist,
          progress: initProgress,
          dir: initDir,
          carrying: initCarrying,
          speed: 3.4,
        });
      }
    }

    ctx.renderer.shadowMap.needsUpdate = true;
    overlayDirtyRef.current = true;
  }, [structureKey]);

  // 3) Ultra-fast Selection & Move-Target Highlight Overlay (~0.05ms per click, ZERO tower rebuilds!)
  useEffect(() => {
    const ctx = threeRef.current;
    if (!ctx) return;

    while (ctx.highlightGroup.children.length > 0) {
      ctx.highlightGroup.remove(ctx.highlightGroup.children[0]);
    }

    const st = stateRef.current;
    const nodeBySlot = new Map<string, NodeInstance>();
    const nodeById = new Map<string, NodeInstance>();
    for (const n of st.nodes) {
      nodeBySlot.set(n.slotId, n);
      nodeById.set(n.id, n);
    }

    const movingFromNode = movingFromNodeId ? nodeById.get(movingFromNodeId) : null;
    const movingFromZone = movingFromNode
      ? BLUEPRINTS[movingFromNode.blueprintId]?.zone ?? null
      : null;

    const visibleFloors =
      viewedFloor === 'ROOFTOP'
        ? []
        : viewedFloor === 'ALL'
        ? Array.from({ length: st.floorsUnlocked }, (_, i) => i + 1)
        : [Math.min(viewedFloor, st.floorsUnlocked)];

    for (const f of visibleFloors) {
      const fy = (f - 1) * FLOOR_HEIGHT;
      for (const slot of getFloorSlots(f)) {
        const node = nodeBySlot.get(slot.slotId);
        const unlocked = st.unlockedSlots.includes(slot.slotId);
        const isSelected =
          slot.slotId === selectedSlotId || (node && node.id === selectedNodeId);
        const isMoveTarget =
          Boolean(movingFromNode) &&
          unlocked &&
          (movingFromZone === 'INDOOR' || movingFromZone === 'BOTH') &&
          slot.slotId !== movingFromNode?.slotId &&
          !node?.moving &&
          (!node ||
            BLUEPRINTS[node.blueprintId]?.zone === 'BOTH' ||
            BLUEPRINTS[node.blueprintId]?.zone ===
              getSlotMeta(movingFromNode!.slotId)?.zone);
        if (isSelected || isMoveTarget) {
          const pos = getSlotWorldPos(slot.slotId);
          const border = new THREE.Mesh(
            SHARED_ROOM_SEL_GEO,
            isMoveTarget ? SHARED_MOVE_MAT : SHARED_SEL_MAT
          );
          border.position.set(pos.x, fy + 0.14, pos.z);
          ctx.highlightGroup.add(border);
        }
      }
    }

    if (viewedFloor === 1 || viewedFloor === 'ALL') {
      for (const slot of getYardSlots(st.yardExpansions ?? 1)) {
        const node = nodeBySlot.get(slot.slotId);
        const unlocked = st.unlockedSlots.includes(slot.slotId);
        const isSelected =
          slot.slotId === selectedSlotId || (node && node.id === selectedNodeId);
        const isYardMoveTarget =
          Boolean(movingFromNode) &&
          unlocked &&
          (movingFromZone === 'OUTDOOR' || movingFromZone === 'BOTH') &&
          slot.slotId !== movingFromNode?.slotId &&
          !node?.moving &&
          (!node ||
            BLUEPRINTS[node.blueprintId]?.zone === 'BOTH' ||
            BLUEPRINTS[node.blueprintId]?.zone ===
              getSlotMeta(movingFromNode!.slotId)?.zone);
        if (isSelected || isYardMoveTarget) {
          const pos = getSlotWorldPos(slot.slotId);
          const border = new THREE.Mesh(
            SHARED_PAD_SEL_GEO,
            isYardMoveTarget ? SHARED_MOVE_MAT : SHARED_SEL_MAT
          );
          border.position.set(pos.x, 0.2, pos.z);
          ctx.highlightGroup.add(border);
        }
      }
    }
  }, [
    selectedSlotId,
    selectedNodeId,
    movingFromNodeId,
    viewedFloor,
    structureKey,
  ]);

  const zoomBy = (mult: number) => {
    camCtrlRef.current.zoom = camCtrlRef.current.zoom * mult;
    clampCamera();
    setZoomPct(Math.round(camCtrlRef.current.zoom * 100));
  };

  const rotateBy = (deltaRad: number) => {
    camCtrlRef.current.yaw += deltaRad;
    clampCamera();
    setZoomPct(Math.round(camCtrlRef.current.zoom * 100));
  };

  const resetCamera = () => {
    camCtrlRef.current = {
      targetX:
        viewedFloor === 'ROOFTOP'
          ? BUILDING_CENTER_X
          : viewedFloor === 1
          ? -1.8
          : viewedFloor === 'ALL'
          ? 0.2
          : BUILDING_CENTER_X,
      targetY:
        viewedFloor === 'ROOFTOP'
          ? state.floorsUnlocked * FLOOR_HEIGHT + 1.2
          : viewedFloor === 'ALL'
          ? ((state.floorsUnlocked - 1) * FLOOR_HEIGHT) / 2 + 1.8
          : (viewedFloor - 1) * FLOOR_HEIGHT + 1.3,
      targetZ: 0.2,
      zoom:
        viewedFloor === 'ROOFTOP'
          ? 0.86
          : viewedFloor === 'ALL'
          ? Math.max(0.2, Math.min(0.92, 4.9 / Math.max(5.5, state.floorsUnlocked + 2.0)))
          : 0.88,
      yaw: Math.PI / 4,
    };
    clampCamera();
    setZoomPct(Math.round(camCtrlRef.current.zoom * 100));
  };

  const movingNode = movingFromNodeId ? nodeMap.get(movingFromNodeId) : null;
  const movingZone = movingNode ? BLUEPRINTS[movingNode.blueprintId]?.zone ?? null : null;

  return (
    <div className="iso-viewport">
      {/* 3D WebGL Canvas Mount */}
      <div ref={mountRef} className="iso-canvas-mount" />

      {/* Move / Swap Mode Banner */}
      {movingNode && (
        <div className="board-banner">
          <span>
            📦 MOVING <strong>{movingNode.label}</strong> — Click any highlighted{' '}
            {movingZone === 'OUTDOOR' ? 'outdoor lot' : 'room (any floor!)'} to move or swap for FREE
          </span>
          <button className="btn-xs" onClick={onCancelMove}>
            Cancel
          </button>
        </div>
      )}

      {/* Crisp 2D Screen-Projected Room & Route Badges (anchored on room doorway/edge, never covering cats!) */}
      <div className="iso-overlay-layer" style={{ display: showLabels ? undefined : 'none' }}>
        {overlayItems.map((item) => {
          if (item.kind === 'NODE' && item.nodeId) {
            const node = nodeMap.get(item.nodeId);
            if (!node) return null;
            const bp = BLUEPRINTS[node.blueprintId];
            const meta = getSlotMeta(node.slotId);
            const cats = getVisibleCatCount(node);
            const isSel = node.id === selectedNodeId;
            const isMoveTarget =
              Boolean(movingNode) &&
              node.id !== movingNode?.id &&
              !node.moving &&
              (movingZone === 'BOTH' || movingZone === meta?.zone) &&
              (bp?.zone === 'BOTH' || bp?.zone === getSlotMeta(movingNode!.slotId)?.zone);
            const isWarehouse = bp?.kind === 'WAREHOUSE';
            const storedRes =
              isWarehouse && node.storedResource ? RESOURCES[node.storedResource] : null;
            const whCap = isWarehouse ? getNodeStorageCap(node) : 0;
            const whTotal = isWarehouse
              ? Object.values(node.inventory).reduce((sum, v) => sum + (v ?? 0), 0)
              : 0;
            const whFillPct =
              isWarehouse && whCap > 0 ? Math.min(100, Math.round((whTotal / whCap) * 100)) : 0;
            const tagAccentColor = isMoveTarget
              ? '#10b981'
              : storedRes?.color ?? bp?.color;

            const moodIcon = node.moving
              ? '📦'
              : node.status === 'STARVED_INPUT'
              ? '❓'
              : node.status === 'BLOCKED_OUTPUT'
              ? '📦!'
              : node.status === 'NO_CASH'
              ? '💸'
              : node.status === 'RULE_PAUSED' || (node.status === 'IDLE' && !isWarehouse)
              ? '💤'
              : null;

            const roleEmoji =
              bp?.kind === 'SELLER'
                ? '💰'
                : bp?.kind === 'PROCESSOR'
                ? '⚙️'
                : bp?.kind === 'AI_HUB'
                ? '⚡'
                : bp?.kind === 'WAREHOUSE'
                ? '📦'
                : bp?.kind === 'GENERATOR'
                ? '🔋'
                : '🚚';

            const isTutorialTarget =
              Boolean(tutorialHighlightNodeId) &&
              node.id === tutorialHighlightNodeId &&
              !isSel;

            return (
              <div
                key={item.key}
                ref={(el) => {
                  if (el) overlayRefs.current.set(item.key, el);
                  else {
                    overlayRefs.current.delete(item.key);
                    lastTagPosRef.current.delete(item.key);
                  }
                }}
                className={`iso-tag node-tag role-${bp?.kind.toLowerCase() ?? 'other'} ${
                  isSel ? 'selected' : ''
                } ${isMoveTarget ? 'target-valid' : ''} ${
                  isTutorialTarget ? 'tutorial-pulse' : ''
                }`}
                style={{ borderColor: tagAccentColor }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (movingNode) {
                    if (isMoveTarget) onCompleteMove(movingNode.id, node.slotId);
                    else onCancelMove();
                  } else {
                    onSelectNode(node.id);
                  }
                }}
              >
                <div className="iso-tag-top">
                  {isTutorialTarget && <span className="tut-tag-star">★</span>}
                  <span
                    className="room-num"
                    style={{ backgroundColor: storedRes?.color ?? bp?.color }}
                  >
                    {roleEmoji} {meta?.label}
                  </span>
                  {isWarehouse ? (
                    <span className="storage-tag-label">
                      Storage{' '}
                      {storedRes ? (
                        <span
                          className="ticker-pill"
                          style={{ backgroundColor: storedRes.color }}
                        >
                          {storedRes.short}
                        </span>
                      ) : (
                        <span className="muted">?</span>
                      )}
                    </span>
                  ) : (
                    <span className="tag-name">{node.label}</span>
                  )}
                  {node.rules.aiManaged && state.activeAiTier > 0 && (
                    <span className="tag-ai">AI</span>
                  )}
                  {moodIcon && <span className="tag-mood">{moodIcon}</span>}
                </div>
                <div className="iso-tag-sub">
                  {node.moving ? (
                    <span style={{ color: '#b45309' }}>
                      Moving... {Math.round(node.moving.progress * 100)}%
                    </span>
                  ) : isWarehouse ? (
                    <>
                      <span>
                        {Math.round(whTotal)} / {whCap}u
                      </span>
                      <span
                        style={{
                          color:
                            whFillPct >= 95
                              ? '#dc2626'
                              : whFillPct >= 80
                              ? '#d97706'
                              : '#15803d',
                        }}
                      >
                        {whFillPct}% full
                      </span>
                    </>
                  ) : (
                    <>
                      <span>🐱×{cats} · Lv.{node.level}</span>
                      <span className={node.netCashPerSec >= 0 ? 'pos' : 'neg'}>
                        {node.netCashPerSec >= 0 ? '+' : '-'}${Math.abs(node.netCashPerSec).toFixed(1)}/s
                      </span>
                    </>
                  )}
                </div>
              </div>
            );
          }

          if (item.kind === 'EMPTY' && item.slotId) {
            const meta = getSlotMeta(item.slotId);
            const isSel = item.slotId === selectedSlotId;
            const isMoveTarget =
              Boolean(movingNode) && (movingZone === 'BOTH' || meta?.zone === movingZone);
            const isTutorialTarget =
              Boolean(tutorialHighlightSlotId) &&
              item.slotId === tutorialHighlightSlotId &&
              !isSel;
            return (
              <div
                key={item.key}
                ref={(el) => {
                  if (el) overlayRefs.current.set(item.key, el);
                  else {
                    overlayRefs.current.delete(item.key);
                    lastTagPosRef.current.delete(item.key);
                  }
                }}
                className={`iso-tag empty-tag ${isSel ? 'selected' : ''} ${
                  isMoveTarget ? 'target-valid' : ''
                } ${isTutorialTarget ? 'tutorial-pulse' : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  if (movingNode) {
                    if (isMoveTarget) onCompleteMove(movingNode.id, item.slotId!);
                    else onCancelMove();
                  } else {
                    onSelectSlot(item.slotId!);
                  }
                }}
              >
                {isTutorialTarget && <span className="tut-tag-star">★</span>}
                <span className="room-num empty">{meta?.label}</span>
                <span>{isMoveTarget ? '📦 MOVE HERE' : '+ BUILD'}</span>
              </div>
            );
          }

          if (item.kind === 'LOCKED' && item.slotId) {
            const meta = getSlotMeta(item.slotId);
            const cost = getSlotUnlockCost(item.slotId, state);
            const canAfford = state.cash >= cost;
            return (
              <div
                key={item.key}
                ref={(el) => {
                  if (el) overlayRefs.current.set(item.key, el);
                  else {
                    overlayRefs.current.delete(item.key);
                    lastTagPosRef.current.delete(item.key);
                  }
                }}
                className={`iso-tag locked-tag ${canAfford ? 'affordable' : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  if (canAfford) {
                    onUnlockSlot(item.slotId!);
                    onSelectSlot(item.slotId!);
                  } else {
                    onSelectSlot(item.slotId!);
                  }
                }}
              >
                <span>🔧 {meta?.label}</span>
                <strong>${cost.toLocaleString()}</strong>
              </div>
            );
          }

          if (item.kind === 'EDGE' && item.edgeId) {
            const edge = edgeMap.get(item.edgeId);
            if (!edge) return null;
            const res = RESOURCES[edge.resource];
            const isSel = edge.id === selectedEdgeId;
            return (
              <div
                key={item.key}
                ref={(el) => {
                  if (el) overlayRefs.current.set(item.key, el);
                  else {
                    overlayRefs.current.delete(item.key);
                    lastTagPosRef.current.delete(item.key);
                  }
                }}
                className={`iso-tag edge-tag ${isSel ? 'selected' : ''} ${
                  edge.congested ? 'congested' : ''
                }`}
                style={{ borderColor: edge.congested ? '#ef4444' : res.color }}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectEdge(edge.id);
                }}
              >
                {edge.priority === 3 ? '▲ ' : edge.priority === 1 ? '▼ ' : ''}
                <b style={{ color: res.color }}>{res.short}</b>{' '}
                {edge.currentFlowPerSec.toFixed(1)}/{edge.capacityPerSec.toFixed(1)}
              </div>
            );
          }

          return null;
        })}
      </div>

      {/* Floating Isometric Camera Controls */}
      <div className="camera-hud">
        <button className="btn-xs" onClick={() => zoomBy(0.84)} title="Zoom Out">
          −
        </button>
        <span className="camera-zoom-lbl">{zoomPct}%</span>
        <button className="btn-xs" onClick={() => zoomBy(1.19)} title="Zoom In">
          +
        </button>
        <button className="btn-xs" onClick={() => rotateBy(-Math.PI / 6)} title="Rotate Left">
          ⟲
        </button>
        <button className="btn-xs" onClick={() => rotateBy(Math.PI / 6)} title="Rotate Right">
          ⟳
        </button>
        <button className="btn-xs" onClick={resetCamera} title="Reset Camera">
          FIT
        </button>
        <button
          className="btn-xs"
          onClick={() => setShowLabels((v) => !v)}
          title="Toggle floating room tags"
        >
          {showLabels ? 'TAGS ON' : 'TAGS OFF'}
        </button>
        <span className="camera-hint">
          Drag to pan · Right-drag to rotate · Scroll to zoom
        </span>
      </div>
    </div>
  );
};
