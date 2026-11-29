import { getSlotMeta } from '../engine/sim';

export const FLOOR_HEIGHT = 5.4;
export const ROOM_W = 7.4;
export const ROOM_D = 6.8;
export const YARD_PAD_W = 4.6;
export const YARD_PAD_D = 4.4;

// Expanded building footprint:
// Production cols at x = -7.4, +0.4, +8.2 (span -11.1 .. +11.9)
// East Amenity Wing (Meeting Room / Espresso Bar / Break Room) at x = 14.2 (span 12.0 .. 16.4)
// Twin Glass Elevators at x = 16.95 (span 16.45 .. 18.45 — clear of East Ave!)
export const BUILDING_MIN_X = -11.35;
export const BUILDING_MAX_X = 16.45;
export const BUILDING_CENTER_X = (BUILDING_MIN_X + BUILDING_MAX_X) / 2; // +2.55
export const BUILDING_W = BUILDING_MAX_X - BUILDING_MIN_X; // 27.8
export const BUILDING_D = 18.0; // z = -9.0 .. +9.0
export const AMENITY_CENTER_X = 14.2;
export const AMENITY_W = 4.3;

export interface SlotWorldPos {
  x: number;
  y: number;
  z: number;
  doorX: number;
  doorZ: number;
  isNorthRow: boolean;
  isOutdoor: boolean;
}

export const HALLWAY_Z = 0.0;
export const ELEVATOR_X = 16.8;
export const ELEVATOR_Z = HALLWAY_Z;
export const ELEVATOR_Z_NORTH = -1.25;
export const ELEVATOR_Z_SOUTH = 1.25;
export const LOBBY_DOOR_X = -11.3;
export const LOBBY_DOOR_Z = HALLWAY_Z;

/**
 * Maps any slotId ('Y1'..'Y12' or 'F1_R1'..'F20_R6') to its exact 3D world center & doorway.
 */
export function getSlotWorldPos(slotId: string): SlotWorldPos {
  const meta = getSlotMeta(slotId);
  if (!meta) {
    return { x: 0, y: 0, z: 0, doorX: 0, doorZ: 0, isNorthRow: true, isOutdoor: false };
  }

  if (meta.zone === 'OUTDOOR') {
    // Wing 3 (North Yard, LOT 13-18): greenbelt meadow directly North of West Annex!
    if (meta.index >= 12) {
      const sub = meta.index - 12; // 0..5
      const col = Math.floor(sub / 3); // 0, 1
      const row = sub % 3; // 0, 1, 2
      const x = -27.4 - col * 5.25; // -27.4, -32.65 (aligned cleanly with West Annex!)
      const z = -12.8 - row * 5.2; // -12.8, -18.0, -23.2 (clear of North Blvd curb -26.9!)
      return {
        x,
        y: 0,
        z,
        doorX: x + 2.3,
        doorZ: z,
        isNorthRow: false,
        isOutdoor: true,
      };
    }

    // Wing 1: cols 0 & 1 (LOT 01-06); Wing 2 (West Annex): cols 2 & 3 (LOT 07-12)
    const col = Math.floor(meta.index / 3); // 0, 1, 2, 3
    const row = meta.index % 3; // 0, 1, 2
    const annexGap = col >= 2 ? 1.1 : 0; // clean paved driving aisle between Wing 1 & West Annex
    const x = -15.8 - col * 5.25 - annexGap;
    const z = -5.2 + row * 5.2;
    return {
      x,
      y: 0,
      z,
      doorX: x + 2.3,
      doorZ: z,
      isNorthRow: false,
      isOutdoor: true,
    };
  }

  // Indoor floor: 6 spacious rooms (index 0..2 = North row, index 3..5 = South row)
  const isNorth = meta.index < 3;
  const col = meta.index % 3; // 0, 1, 2
  const x = -7.4 + col * 7.8;
  const z = isNorth ? -5.4 : 5.4;
  const y = (meta.floor - 1) * FLOOR_HEIGHT;

  return {
    x,
    y,
    z,
    doorX: x,
    doorZ: isNorth ? -2.0 : 2.0,
    isNorthRow: isNorth,
    isOutdoor: false,
  };
}

/**
 * Generates clean Manhattan walking waypoints for a 3D Courier Cat traveling
 * from slot A to slot B (via hallways, yard walkway, and Elevator if changing floors).
 */
export function buildCourierWaypoints(
  fromSlotId: string,
  toSlotId: string,
  visibleFloor: number | 'ALL' | 'ROOFTOP'
): { x: number; y: number; z: number }[] {
  if (visibleFloor === 'ROOFTOP') return [];
  const a = getSlotWorldPos(fromSlotId);
  const b = getSlotWorldPos(toSlotId);
  const aFloor = a.isOutdoor ? 1 : Math.round(a.y / FLOOR_HEIGHT) + 1;
  const bFloor = b.isOutdoor ? 1 : Math.round(b.y / FLOOR_HEIGHT) + 1;

  const yardLaneX = -13.0;
  const northAisleX = -24.25; // Paved lane between Wing 1 & West Annex -> connects North Yard (LOT 13-18) cleanly!

  const pushOutdoorExit = (pts: { x: number; y: number; z: number }[], p: SlotWorldPos) => {
    if (p.z < -10) {
      pts.push({ x: northAisleX, y: 0, z: p.doorZ });
      pts.push({ x: northAisleX, y: 0, z: HALLWAY_Z });
      pts.push({ x: yardLaneX, y: 0, z: HALLWAY_Z });
    } else {
      pts.push({ x: yardLaneX, y: 0, z: p.doorZ });
      pts.push({ x: yardLaneX, y: 0, z: HALLWAY_Z });
    }
  };

  const pushOutdoorEntry = (pts: { x: number; y: number; z: number }[], p: SlotWorldPos) => {
    if (p.z < -10) {
      pts.push({ x: yardLaneX, y: 0, z: HALLWAY_Z });
      pts.push({ x: northAisleX, y: 0, z: HALLWAY_Z });
      pts.push({ x: northAisleX, y: 0, z: p.doorZ });
    } else {
      pts.push({ x: yardLaneX, y: 0, z: HALLWAY_Z });
      pts.push({ x: yardLaneX, y: 0, z: p.doorZ });
    }
  };

  if (aFloor === bFloor) {
    if (visibleFloor !== 'ALL' && visibleFloor !== aFloor) return [];
    const floorY = (aFloor - 1) * FLOOR_HEIGHT;
    const pts: { x: number; y: number; z: number }[] = [
      { x: a.x, y: floorY, z: a.z },
      { x: a.doorX, y: floorY, z: a.doorZ },
    ];
    if (a.isOutdoor && !b.isOutdoor) {
      pushOutdoorExit(pts, a);
      pts.push({ x: LOBBY_DOOR_X, y: 0, z: HALLWAY_Z });
    } else if (!a.isOutdoor && b.isOutdoor) {
      pts.push({ x: a.doorX, y: floorY, z: HALLWAY_Z });
      pts.push({ x: LOBBY_DOOR_X, y: 0, z: HALLWAY_Z });
      pushOutdoorEntry(pts, b);
    } else if (a.isOutdoor && b.isOutdoor) {
      if (a.z < -10 && b.z < -10) {
        pts.push({ x: northAisleX, y: 0, z: a.doorZ });
        pts.push({ x: northAisleX, y: 0, z: b.doorZ });
      } else {
        pushOutdoorExit(pts, a);
        pushOutdoorEntry(pts, b);
      }
    } else {
      pts.push({ x: a.doorX, y: floorY, z: HALLWAY_Z });
      pts.push({ x: b.doorX, y: floorY, z: HALLWAY_Z });
    }
    pts.push({ x: b.doorX, y: floorY, z: b.doorZ });
    pts.push({ x: b.x, y: floorY, z: b.z });
    return pts;
  }

  const yA = (aFloor - 1) * FLOOR_HEIGHT;
  const yB = (bFloor - 1) * FLOOR_HEIGHT;
  // Split cross-floor traffic cleanly across our Twin Glass Elevators!
  const elevZ =
    a.isNorthRow || (!a.isOutdoor && b.isNorthRow)
      ? ELEVATOR_Z_NORTH
      : ELEVATOR_Z_SOUTH;

  if (visibleFloor === 'ALL') {
    const pts: { x: number; y: number; z: number }[] = [
      { x: a.x, y: yA, z: a.z },
      { x: a.doorX, y: yA, z: a.doorZ },
    ];
    if (a.isOutdoor) {
      pushOutdoorExit(pts, a);
    }
    pts.push({ x: a.doorX, y: yA, z: HALLWAY_Z });
    pts.push({ x: ELEVATOR_X - 0.7, y: yA, z: HALLWAY_Z });
    pts.push({ x: ELEVATOR_X, y: yA, z: elevZ });
    pts.push({ x: ELEVATOR_X, y: yB, z: elevZ });
    pts.push({ x: ELEVATOR_X - 0.7, y: yB, z: HALLWAY_Z });
    if (b.isOutdoor) {
      pushOutdoorEntry(pts, b);
    } else {
      pts.push({ x: b.doorX, y: yB, z: HALLWAY_Z });
    }
    pts.push({ x: b.doorX, y: yB, z: b.doorZ });
    pts.push({ x: b.x, y: yB, z: b.z });
    return pts;
  }

  if (visibleFloor === aFloor) {
    const pts = [
      { x: a.x, y: yA, z: a.z },
      { x: a.doorX, y: yA, z: a.doorZ },
    ];
    if (a.isOutdoor) {
      pushOutdoorExit(pts, a);
    } else {
      pts.push({ x: a.doorX, y: yA, z: HALLWAY_Z });
    }
    pts.push({ x: ELEVATOR_X - 0.7, y: yA, z: HALLWAY_Z });
    pts.push({ x: ELEVATOR_X, y: yA, z: elevZ });
    return pts;
  }

  if (visibleFloor === bFloor) {
    const pts = [
      { x: ELEVATOR_X, y: yB, z: elevZ },
      { x: ELEVATOR_X - 0.7, y: yB, z: HALLWAY_Z },
    ];
    if (b.isOutdoor) {
      pushOutdoorEntry(pts, b);
    } else {
      pts.push({ x: b.doorX, y: yB, z: HALLWAY_Z });
    }
    pts.push({ x: b.doorX, y: yB, z: b.doorZ });
    pts.push({ x: b.x, y: yB, z: b.z });
    return pts;
  }

  return [];
}
