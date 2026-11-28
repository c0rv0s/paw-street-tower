import { getSlotMeta } from '../engine/sim';

export const FLOOR_HEIGHT = 5.0;
export const ROOM_W = 6.6;
export const ROOM_D = 6.0;
export const YARD_PAD_W = 4.6;
export const YARD_PAD_D = 4.4;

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
export const ELEVATOR_X = 12.5;
export const ELEVATOR_Z = HALLWAY_Z;
export const ELEVATOR_Z_NORTH = -1.25;
export const ELEVATOR_Z_SOUTH = 1.25;
export const LOBBY_DOOR_X = -9.6;
export const LOBBY_DOOR_Z = HALLWAY_Z;

/**
 * Maps any slotId ('Y1'..'Y6' or 'F1_R1'..'F6_R6') to its exact 3D world center & doorway.
 */
export function getSlotWorldPos(slotId: string): SlotWorldPos {
  const meta = getSlotMeta(slotId);
  if (!meta) {
    return { x: 0, y: 0, z: 0, doorX: 0, doorZ: 0, isNorthRow: true, isOutdoor: false };
  }

  if (meta.zone === 'OUTDOOR') {
    // Wing 1: cols 0 & 1 (LOT 01-06); Wing 2 (West Annex): cols 2 & 3 (LOT 07-12)
    const col = Math.floor(meta.index / 3); // 0, 1, 2, 3
    const row = meta.index % 3; // 0, 1, 2
    const annexGap = col >= 2 ? 1.2 : 0; // clean paved driving aisle between Wing 1 & West Annex
    const x = -14.2 - col * 5.4 - annexGap;
    const z = -5.0 + row * 5.0;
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
  const x = -5.4 + col * 6.8;
  const z = isNorth ? -4.6 : 4.6;
  const y = (meta.floor - 1) * FLOOR_HEIGHT;

  return {
    x,
    y,
    z,
    doorX: x,
    doorZ: isNorth ? -1.6 : 1.6,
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
  visibleFloor: number | 'ALL'
): { x: number; y: number; z: number }[] {
  const a = getSlotWorldPos(fromSlotId);
  const b = getSlotWorldPos(toSlotId);
  const aFloor = a.isOutdoor ? 1 : Math.round(a.y / FLOOR_HEIGHT) + 1;
  const bFloor = b.isOutdoor ? 1 : Math.round(b.y / FLOOR_HEIGHT) + 1;

  const yardLaneX = -11.3;

  if (aFloor === bFloor) {
    if (visibleFloor !== 'ALL' && visibleFloor !== aFloor) return [];
    const floorY = (aFloor - 1) * FLOOR_HEIGHT;
    const pts: { x: number; y: number; z: number }[] = [
      { x: a.x, y: floorY, z: a.z },
      { x: a.doorX, y: floorY, z: a.doorZ },
    ];
    if (a.isOutdoor && !b.isOutdoor) {
      pts.push({ x: yardLaneX, y: 0, z: a.doorZ });
      pts.push({ x: yardLaneX, y: 0, z: HALLWAY_Z });
      pts.push({ x: LOBBY_DOOR_X, y: 0, z: HALLWAY_Z });
    } else if (!a.isOutdoor && b.isOutdoor) {
      pts.push({ x: a.doorX, y: floorY, z: HALLWAY_Z });
      pts.push({ x: LOBBY_DOOR_X, y: 0, z: HALLWAY_Z });
      pts.push({ x: yardLaneX, y: 0, z: HALLWAY_Z });
      pts.push({ x: yardLaneX, y: 0, z: b.doorZ });
    } else if (a.isOutdoor && b.isOutdoor) {
      pts.push({ x: yardLaneX, y: 0, z: a.doorZ });
      pts.push({ x: yardLaneX, y: 0, z: b.doorZ });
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
      pts.push({ x: yardLaneX, y: 0, z: a.doorZ });
      pts.push({ x: yardLaneX, y: 0, z: HALLWAY_Z });
    }
    pts.push({ x: a.doorX, y: yA, z: HALLWAY_Z });
    pts.push({ x: ELEVATOR_X - 0.6, y: yA, z: HALLWAY_Z });
    pts.push({ x: ELEVATOR_X, y: yA, z: elevZ });
    pts.push({ x: ELEVATOR_X, y: yB, z: elevZ });
    pts.push({ x: ELEVATOR_X - 0.6, y: yB, z: HALLWAY_Z });
    if (b.isOutdoor) {
      pts.push({ x: yardLaneX, y: 0, z: HALLWAY_Z });
      pts.push({ x: yardLaneX, y: 0, z: b.doorZ });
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
      pts.push({ x: yardLaneX, y: 0, z: a.doorZ });
      pts.push({ x: yardLaneX, y: 0, z: HALLWAY_Z });
    } else {
      pts.push({ x: a.doorX, y: yA, z: HALLWAY_Z });
    }
    pts.push({ x: ELEVATOR_X - 0.6, y: yA, z: HALLWAY_Z });
    pts.push({ x: ELEVATOR_X, y: yA, z: elevZ });
    return pts;
  }

  if (visibleFloor === bFloor) {
    const pts = [
      { x: ELEVATOR_X, y: yB, z: elevZ },
      { x: ELEVATOR_X - 0.6, y: yB, z: HALLWAY_Z },
    ];
    if (b.isOutdoor) {
      pts.push({ x: yardLaneX, y: 0, z: HALLWAY_Z });
      pts.push({ x: yardLaneX, y: 0, z: b.doorZ });
    } else {
      pts.push({ x: b.doorX, y: yB, z: HALLWAY_Z });
    }
    pts.push({ x: b.doorX, y: yB, z: b.doorZ });
    pts.push({ x: b.x, y: yB, z: b.z });
    return pts;
  }

  return [];
}
