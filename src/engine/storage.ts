import { SimState } from './types';
import { migrateSimState } from './sim';

const AUTOSAVE_KEY = 'margin_sim_save_v1'; // Preserved so existing sessions load seamlessly
const ACTIVE_SLOT_KEY = 'paw_tower_active_slot_v1';
const SLOT_INDEX_KEY = 'paw_tower_slot_index_v2';
const SLOT_PREFIX = 'margin_sim_slot_';
const LEGACY_SLOT_IDS = ['slot_1', 'slot_2', 'slot_3'];

export type SaveSlotId = string;

export interface SaveSlotSummary {
  cash: number;
  netCashPerSec: number;
  nodeCount: number;
  contractsCompleted: number;
  elapsedSimSec: number;
  floorsUnlocked?: number;
  techCount?: number;
}

export interface SaveSlotRecord {
  slotId: SaveSlotId;
  name: string;
  savedAt: number;
  summary: SaveSlotSummary;
  state: SimState;
}

function buildSummary(state: SimState): SaveSlotSummary {
  return {
    cash: Math.round(state.cash),
    netCashPerSec: Number(state.netCashPerSec.toFixed(1)),
    nodeCount: state.nodes.length,
    contractsCompleted: state.stats.contractsCompleted,
    elapsedSimSec: Math.floor(state.stats.elapsedSimSec),
    floorsUnlocked: state.floorsUnlocked,
    techCount: state.unlockedTechs?.length ?? 0,
  };
}

function readSlotIndex(): string[] {
  try {
    const raw = localStorage.getItem(SLOT_INDEX_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((x): x is string => typeof x === 'string');
      }
    }
  } catch {
    // Ignore storage read errors
  }

  // First-time migration from legacy fixed slots (slot_1..3)
  const migrated: string[] = [];
  try {
    for (const id of LEGACY_SLOT_IDS) {
      if (localStorage.getItem(`${SLOT_PREFIX}${id}`)) {
        migrated.push(id);
      }
    }
    if (migrated.length > 0) {
      localStorage.setItem(SLOT_INDEX_KEY, JSON.stringify(migrated));
    }
  } catch {
    // Ignore
  }
  return migrated;
}

function writeSlotIndex(ids: string[]): void {
  try {
    localStorage.setItem(SLOT_INDEX_KEY, JSON.stringify(Array.from(new Set(ids))));
  } catch {
    // Ignore quota errors
  }
}

export function getActiveSlotId(): string | null {
  try {
    const id = localStorage.getItem(ACTIVE_SLOT_KEY);
    if (!id) return null;
    if (!localStorage.getItem(`${SLOT_PREFIX}${id}`)) return null;
    return id;
  } catch {
    return null;
  }
}

export function setActiveSlotId(slotId: string | null): void {
  try {
    if (!slotId) {
      localStorage.removeItem(ACTIVE_SLOT_KEY);
    } else {
      localStorage.setItem(ACTIVE_SLOT_KEY, slotId);
    }
  } catch {
    // Ignore
  }
}

export function saveSimState(state: SimState): void {
  try {
    localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

/** Autosaves active session AND keeps the bound active slot up to date so switching slots never loses progress. */
export function autosaveSession(state: SimState): void {
  saveSimState(state);
  const activeId = getActiveSlotId();
  if (!activeId) return;
  try {
    const raw = localStorage.getItem(`${SLOT_PREFIX}${activeId}`);
    if (!raw) return;
    const prev = JSON.parse(raw) as Partial<SaveSlotRecord>;
    const updated: SaveSlotRecord = {
      slotId: activeId,
      name: prev.name || 'Paw Street Tower',
      savedAt: Date.now(),
      summary: buildSummary(state),
      state,
    };
    localStorage.setItem(`${SLOT_PREFIX}${activeId}`, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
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

export function getSaveSlot(slotId: string): SaveSlotRecord | null {
  try {
    const raw = localStorage.getItem(`${SLOT_PREFIX}${slotId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SaveSlotRecord;
    const migrated = migrateSimState(parsed?.state);
    if (!migrated) return null;
    return {
      ...parsed,
      slotId,
      summary: parsed.summary ?? buildSummary(migrated),
      state: migrated,
    };
  } catch {
    return null;
  }
}

export function listSaveSlots(): SaveSlotRecord[] {
  const index = readSlotIndex();
  // Also discover any orphaned legacy slot keys just in case
  const allIds = Array.from(new Set([...index, ...LEGACY_SLOT_IDS]));
  const records: SaveSlotRecord[] = [];
  const validIds: string[] = [];

  for (const id of allIds) {
    const rec = getSaveSlot(id);
    if (rec) {
      records.push(rec);
      validIds.push(id);
    }
  }

  if (validIds.length !== index.length) {
    writeSlotIndex(validIds);
  }

  // Sort most recently saved first
  records.sort((a, b) => b.savedAt - a.savedAt);
  return records;
}

export function saveToSlot(slotId: SaveSlotId, name: string, state: SimState): SaveSlotRecord {
  const cleanName = name.trim() || 'Paw Street Tower';
  const record: SaveSlotRecord = {
    slotId,
    name: cleanName,
    savedAt: Date.now(),
    summary: buildSummary(state),
    state,
  };
  try {
    localStorage.setItem(`${SLOT_PREFIX}${slotId}`, JSON.stringify(record));
    const index = readSlotIndex();
    if (!index.includes(slotId)) {
      writeSlotIndex([slotId, ...index]);
    }
  } catch {
    // Ignore quota errors
  }
  return record;
}

export function createNewSaveSlot(
  name: string,
  state: SimState,
  makeActive = true
): SaveSlotRecord {
  const existing = listSaveSlots();
  const nextNum = existing.length + 1;
  const slotId = `slot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const finalName = name.trim() || `Tower Save #${nextNum}`;
  const rec = saveToSlot(slotId, finalName, state);
  if (makeActive) {
    setActiveSlotId(slotId);
  }
  return rec;
}

export function renameSaveSlot(slotId: SaveSlotId, newName: string): SaveSlotRecord | null {
  const existing = getSaveSlot(slotId);
  if (!existing) return null;
  const cleanName = newName.trim() || existing.name;
  const updated: SaveSlotRecord = {
    ...existing,
    name: cleanName,
  };
  try {
    localStorage.setItem(`${SLOT_PREFIX}${slotId}`, JSON.stringify(updated));
  } catch {
    // Ignore
  }
  return updated;
}

export function deleteSaveSlot(slotId: SaveSlotId): void {
  try {
    localStorage.removeItem(`${SLOT_PREFIX}${slotId}`);
    const nextIdx = readSlotIndex().filter((id) => id !== slotId);
    writeSlotIndex(nextIdx);
    if (getActiveSlotId() === slotId) {
      setActiveSlotId(null);
    }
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
