import { SimState } from './types';
import { migrateSimState } from './sim';

const AUTOSAVE_KEY = 'margin_sim_save_v1'; // Keep key so existing player progress auto-migrates!
const SLOT_PREFIX = 'margin_sim_slot_';

export const SAVE_SLOT_IDS = ['slot_1', 'slot_2', 'slot_3'] as const;
export type SaveSlotId = (typeof SAVE_SLOT_IDS)[number];

export interface SaveSlotRecord {
  slotId: SaveSlotId;
  name: string;
  savedAt: number;
  summary: {
    cash: number;
    netCashPerSec: number;
    nodeCount: number;
    contractsCompleted: number;
    elapsedSimSec: number;
  };
  state: SimState;
}

export function saveSimState(state: SimState): void {
  try {
    localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export function loadSimState(): SimState | null {
  try {
    const raw = localStorage.getItem(AUTOSAVE_KEY);
    if (!raw) return null;
    return migrateSimState(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function clearSimState(): void {
  try {
    localStorage.removeItem(AUTOSAVE_KEY);
  } catch {
    // Ignore
  }
}

export function saveToSlot(slotId: SaveSlotId, name: string, state: SimState): SaveSlotRecord {
  const record: SaveSlotRecord = {
    slotId,
    name: name.trim() || `Factory ${slotId.replace('slot_', '#')}`,
    savedAt: Date.now(),
    summary: {
      cash: Math.round(state.cash),
      netCashPerSec: Number(state.netCashPerSec.toFixed(1)),
      nodeCount: state.nodes.length,
      contractsCompleted: state.stats.contractsCompleted,
      elapsedSimSec: Math.floor(state.stats.elapsedSimSec),
    },
    state,
  };
  try {
    localStorage.setItem(`${SLOT_PREFIX}${slotId}`, JSON.stringify(record));
  } catch {
    // Ignore quota errors
  }
  return record;
}

export function listSaveSlots(): Record<SaveSlotId, SaveSlotRecord | null> {
  const result = {} as Record<SaveSlotId, SaveSlotRecord | null>;
  for (const id of SAVE_SLOT_IDS) {
    try {
      const raw = localStorage.getItem(`${SLOT_PREFIX}${id}`);
      if (!raw) {
        result[id] = null;
        continue;
      }
      const parsed = JSON.parse(raw) as SaveSlotRecord;
      const migrated = migrateSimState(parsed?.state);
      result[id] = migrated ? { ...parsed, state: migrated } : null;
    } catch {
      result[id] = null;
    }
  }
  return result;
}

export function deleteSaveSlot(slotId: SaveSlotId): void {
  try {
    localStorage.removeItem(`${SLOT_PREFIX}${slotId}`);
  } catch {
    // Ignore
  }
}

export function exportSaveJson(state: SimState): string {
  return JSON.stringify(state, null, 2);
}

export function importSaveJson(rawJson: string): SimState | null {
  try {
    return migrateSimState(JSON.parse(rawJson));
  } catch {
    return null;
  }
}
