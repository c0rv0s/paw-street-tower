import {
  AutomationRules,
  Contract,
  Edge,
  EdgePriority,
  MarketShock,
  NodeInstance,
  ResourceId,
  SimState,
  StationZone,
  TechStageDef,
  TechStageId,
  TutorialState,
  TutorialStepId,
  UnlockGuideId,
  UpgradeId,
} from './types';
import { applyMarketTradeImpact, createInitialMarket, stepMarket } from './market';
import {
  BLUEPRINTS,
  CONTRACT_CLIENTS,
  MILESTONES,
  RESOURCES,
  SHOCK_TEMPLATES,
  TECH_STAGES,
  UPGRADES,
} from '../game/marginConfig';
import { TUTORIAL_STEP_ORDER, TUTORIAL_STEPS } from '../game/tutorialConfig';
import { simAudio } from './audio';

export const SIM_VERSION = 7;

export function createTutorialState(enabled: boolean): TutorialState {
  return {
    active: enabled,
    step: enabled ? 'BUILD_ORE' : 'COMPLETE',
    dismissed: false,
    showUnlockGuides: true,
    seenGuides: [],
    pendingGuides: [],
  };
}

export function hasTech(state: SimState, techId?: TechStageId): boolean {
  if (!techId) return true;
  return state.unlockedTechs?.includes(techId) ?? false;
}

export function isResourceUnlocked(state: SimState, resId: ResourceId): boolean {
  const def = RESOURCES[resId];
  return def ? hasTech(state, def.requiredTech) : false;
}

export function isBlueprintUnlocked(state: SimState, blueprintId: string): boolean {
  const bp = BLUEPRINTS[blueprintId];
  return bp ? hasTech(state, bp.requiredTech) : false;
}

export function getNextAvailableTech(state: SimState): TechStageDef | null {
  for (const stage of TECH_STAGES) {
    if (hasTech(state, stage.id)) continue;
    if (!stage.requires || hasTech(state, stage.requires)) {
      return stage;
    }
  }
  return null;
}

export const MAX_FLOORS = 20;
export const ROOMS_PER_FLOOR = 6;
export const YARD_LOTS_PER_WING = 6;
export const MAX_YARD_EXPANSIONS = 3; // Up to 18 outdoor lots (Main + West Annex + North Yard)!
export const YARD_EXPANSION_COST = 1100;
export const YARD_EXPANSION_COSTS = [1100, 4500];

export function getNextYardExpansionCost(yardExpansions = 1): number {
  const idx = Math.max(0, Math.min(YARD_EXPANSION_COSTS.length - 1, yardExpansions - 1));
  return YARD_EXPANSION_COSTS[idx] ?? 4500;
}

export interface BuildingSlotMeta {
  slotId: string;
  label: string; // e.g., "101", "204", "LOT 01", "LOT 12"
  zone: 'INDOOR' | 'OUTDOOR';
  floor: number; // 0 = Outdoor Yard, 1..N = Building Floor
  index: number; // 0..11 for yard, 0..5 for indoor
}

export function getYardSlots(yardExpansions = 1): BuildingSlotMeta[] {
  const count = Math.min(MAX_YARD_EXPANSIONS, Math.max(1, yardExpansions)) * YARD_LOTS_PER_WING;
  return Array.from({ length: count }, (_, i) => ({
    slotId: `Y${i + 1}`,
    label: `LOT ${String(i + 1).padStart(2, '0')}`,
    zone: 'OUTDOOR' as const,
    floor: 0,
    index: i,
  }));
}

export function getFloorSlots(floor: number): BuildingSlotMeta[] {
  return Array.from({ length: ROOMS_PER_FLOOR }, (_, i) => ({
    slotId: `F${floor}_R${i + 1}`,
    label: `${floor}0${i + 1}`,
    zone: 'INDOOR' as const,
    floor,
    index: i,
  }));
}

export function getSlotMeta(slotId: string): BuildingSlotMeta | null {
  if (slotId.startsWith('Y')) {
    const idx = parseInt(slotId.slice(1), 10) - 1;
    const maxLots = MAX_YARD_EXPANSIONS * YARD_LOTS_PER_WING;
    if (idx >= 0 && idx < maxLots) {
      return {
        slotId,
        label: `LOT ${String(idx + 1).padStart(2, '0')}`,
        zone: 'OUTDOOR',
        floor: 0,
        index: idx,
      };
    }
  }
  const m = /^F(\d+)_R(\d+)$/.exec(slotId);
  if (m) {
    const floor = parseInt(m[1], 10);
    const idx = parseInt(m[2], 10) - 1;
    if (floor >= 1 && idx >= 0 && idx < ROOMS_PER_FLOOR) {
      return { slotId, label: `${floor}0${idx + 1}`, zone: 'INDOOR', floor, index: idx };
    }
  }
  return null;
}

export function getSlotUnlockCost(slotId: string, state: SimState): number {
  const meta = getSlotMeta(slotId);
  if (!meta) return 200;
  if (meta.zone === 'OUTDOOR') {
    const yardUnlocked = state.unlockedSlots.filter((s) => s.startsWith('Y')).length;
    return Math.round(140 * Math.pow(1.42, Math.max(0, yardUnlocked - 2)));
  }
  const floorRoomsUnlocked = state.unlockedSlots.filter((s) =>
    s.startsWith(`F${meta.floor}_R`)
  ).length;
  const floorBase =
    meta.floor === 1 ? 180 : Math.round(300 * Math.pow(1.22, Math.min(meta.floor - 1, 19)));
  return Math.round(floorBase * Math.pow(1.38, Math.max(0, floorRoomsUnlocked - 1)));
}

const FLOOR_COSTS = [
  1400,   // Floor 2
  2800,   // Floor 3
  5000,   // Floor 4
  8200,   // Floor 5
  12500,  // Floor 6
  18000,  // Floor 7
  25000,  // Floor 8
  34000,  // Floor 9
  46000,  // Floor 10
  60000,  // Floor 11
  78000,  // Floor 12
  100000, // Floor 13
  128000, // Floor 14
  160000, // Floor 15
  200000, // Floor 16
  250000, // Floor 17
  310000, // Floor 18
  385000, // Floor 19
  475000, // Floor 20
];

export function getNextFloorCost(floorsUnlocked: number): number {
  const idx = Math.max(0, floorsUnlocked - 1);
  if (idx < FLOOR_COSTS.length) return FLOOR_COSTS[idx];
  return Math.round(475000 * Math.pow(1.24, idx - FLOOR_COSTS.length + 1));
}

export function getVisibleCatCount(node: NodeInstance): number {
  const bp = BLUEPRINTS[node.blueprintId];
  if (!bp) return 1;
  if (bp.kind === 'WAREHOUSE') return Math.min(3, Math.max(1, Math.ceil(node.level / 2)));
  return Math.min(6, Math.max(1, node.level));
}

export function defaultRules(): AutomationRules {
  return {
    enabled: true,
    maxBuyPrice: null,
    minSellPrice: null,
    minMargin: null,
    contractPriority: true,
    overclock: 1,
    aiManaged: false,
  };
}

export function hasUpgrade(state: SimState, id: UpgradeId): boolean {
  return state.upgrades?.includes(id) ?? false;
}

export function getNodeStorageCap(node: NodeInstance): number {
  const bp = BLUEPRINTS[node.blueprintId];
  if (!bp) return 20;
  return Math.round(bp.storageCapacity * (1 + (node.level - 1) * 0.55));
}

export function getNodeUpgradeCost(node: NodeInstance): number {
  const bp = BLUEPRINTS[node.blueprintId];
  if (!bp) return 100;
  return Math.round(bp.upgradeBaseCost * Math.pow(1.65, node.level - 1));
}

export function getEdgeUpgradeCost(edge: Edge): number {
  return Math.round(60 * Math.pow(1.7, edge.level - 1));
}

export function getEdgeCapacity(level: number, hasBulkFreight = false): number {
  const base = 1.6 * Math.pow(1.55, level - 1);
  return Number((hasBulkFreight ? base * 1.35 : base).toFixed(2));
}

export function getNodeOutputResource(node: NodeInstance): ResourceId | null {
  const bp = BLUEPRINTS[node.blueprintId];
  if (!bp) return null;
  if ((bp.kind === 'IMPORTER' || bp.kind === 'GENERATOR') && bp.resource) return bp.resource;
  if (bp.kind === 'PROCESSOR' && bp.recipe) return bp.recipe.output;
  return null;
}

export function getNodeInputResources(node: NodeInstance): ResourceId[] {
  const bp = BLUEPRINTS[node.blueprintId];
  if (!bp) return [];
  if (bp.kind === 'PROCESSOR' && bp.recipe) {
    return Object.keys(bp.recipe.inputs) as ResourceId[];
  }
  if ((bp.kind === 'SELLER' || bp.kind === 'AI_HUB') && bp.resource) {
    return [bp.resource];
  }
  if (bp.kind === 'WAREHOUSE') {
    return node.storedResource ? [node.storedResource] : [];
  }
  return [];
}

/**
 * Smart Auto-Routing Engine:
 * Automatically wires Courier Cat routes across all stations & floors!
 * - If one or more Catbox Storage units are assigned to resource R:
 *     Producers(R) -> Storage(R) -> Consumers(R)  [Storage acts strictly as intermediary hub!]
 * - Otherwise (no Storage assigned to R):
 *     Producers(R) -> Consumers(R) directly!
 * - Craft Desks & Sales Desks share NORMAL priority (2) by default so multiple destinations
 *   receive stock proportionally to their demand! (AI Hubs default to HIGH priority 3 so
 *   autopilot stays fueled, and players can customize any route's priority in the Inspector.)
 */
export function syncAutoRoutes(state: SimState): SimState {
  const existingByKey = new Map<string, Edge>();
  for (const e of state.edges) {
    existingByKey.set(`${e.fromId}|${e.toId}|${e.resource}`, e);
  }

  const hasBulk = hasUpgrade(state, 'BULK_FREIGHT');
  const nextEdges: Edge[] = [];
  let nextId = state.nextId;

  // Group producers, storages, and consumers by resource
  const producersByRes = new Map<ResourceId, NodeInstance[]>();
  const storagesByRes = new Map<ResourceId, NodeInstance[]>();
  const consumersByRes = new Map<ResourceId, NodeInstance[]>();

  const pushMap = (map: Map<ResourceId, NodeInstance[]>, r: ResourceId, n: NodeInstance) => {
    const arr = map.get(r) ?? [];
    arr.push(n);
    map.set(r, arr);
  };

  for (const node of state.nodes) {
    const bp = BLUEPRINTS[node.blueprintId];
    if (!bp) continue;

    const outRes = getNodeOutputResource(node);
    if (outRes) pushMap(producersByRes, outRes, node);

    if (bp.kind === 'WAREHOUSE' && node.storedResource) {
      pushMap(storagesByRes, node.storedResource, node);
    } else if (bp.kind === 'PROCESSOR' && bp.recipe) {
      for (const r of Object.keys(bp.recipe.inputs) as ResourceId[]) {
        pushMap(consumersByRes, r, node);
      }
    } else if ((bp.kind === 'SELLER' || bp.kind === 'AI_HUB') && bp.resource) {
      pushMap(consumersByRes, bp.resource, node);
    }
  }

  const allRes = new Set<ResourceId>([
    ...producersByRes.keys(),
    ...storagesByRes.keys(),
    ...consumersByRes.keys(),
  ]);

  const addOrKeepEdge = (
    from: NodeInstance,
    to: NodeInstance,
    resource: ResourceId,
    defaultPriority: EdgePriority
  ) => {
    if (from.id === to.id) return;
    const key = `${from.id}|${to.id}|${resource}`;
    const prev = existingByKey.get(key);
    if (prev) {
      nextEdges.push(prev);
    } else {
      nextEdges.push({
        id: `E${nextId++}`,
        fromId: from.id,
        toId: to.id,
        resource,
        capacityPerSec: getEdgeCapacity(1, hasBulk),
        level: 1,
        priority: defaultPriority,
        currentFlowPerSec: 0,
        congested: false,
      });
    }
  };

  for (const res of allRes) {
    const producers = producersByRes.get(res) ?? [];
    const storages = storagesByRes.get(res) ?? [];
    const consumers = consumersByRes.get(res) ?? [];

    const consumerPriority = (c: NodeInstance): EdgePriority => {
      const k = BLUEPRINTS[c.blueprintId]?.kind;
      // Keep AI Hubs on HIGH priority so autopilot stays fueled;
      // Craft Desks & Sales Desks both default to NORMAL (2) so supplies split proportionally!
      if (k === 'AI_HUB') return 3;
      return 2;
    };

    if (storages.length > 0) {
      // Intermediary buffer mode: Producers -> Storage -> Consumers
      for (const p of producers) {
        for (const s of storages) {
          addOrKeepEdge(p, s, res, 3);
        }
      }
      for (const s of storages) {
        for (const c of consumers) {
          addOrKeepEdge(s, c, res, consumerPriority(c));
        }
      }
    } else {
      // Direct mode: Producers -> Consumers
      for (const p of producers) {
        for (const c of consumers) {
          addOrKeepEdge(p, c, res, consumerPriority(c));
        }
      }
    }
  }

  return {
    ...state,
    edges: nextEdges,
    nextId,
  };
}

export function computeProcessorUnitMargin(
  node: NodeInstance,
  state: SimState
): number {
  const bp = BLUEPRINTS[node.blueprintId];
  if (!bp || !bp.recipe) return 0;
  let inputCost = 0;
  for (const [resId, qty] of Object.entries(bp.recipe.inputs)) {
    const r = resId as ResourceId;
    inputCost += (state.market[r]?.price ?? 0) * (qty ?? 0);
  }
  const outputVal =
    (state.market[bp.recipe.output]?.price ?? 0) * bp.recipe.outputQty;
  const oc = Math.max(1, Math.min(2, node.rules.overclock ?? 1));
  const wingSpeed = hasUpgrade(state, 'OFFICE_WING_2') ? 1.15 : 1;
  const speedMult = (1 + (node.level - 1) * 0.45) * oc * wingSpeed;
  const leanMult =
    (hasUpgrade(state, 'LEAN_OPS') ? 0.72 : 1) *
    (hasUpgrade(state, 'OFFICE_WING_1') ? 0.9 : 1);
  const overheadPerCraft =
    bp.recipe.operatingCostPerSec *
    (1 + (node.level - 1) * 0.25) *
    oc *
    oc *
    leanMult *
    (bp.recipe.cycleSeconds / speedMult);
  return outputVal - inputCost - overheadPerCraft;
}

function addLog(
  state: SimState,
  text: string,
  tone: 'info' | 'good' | 'warn' | 'bad' = 'info'
) {
  state.logs = [
    {
      id: state.nextId++,
      timeSec: Math.floor(state.simTimeSec),
      text,
      tone,
    },
    ...state.logs,
  ].slice(0, 36);
}

function rollShock(nextId: number, unlockedTechs: TechStageId[] = []): MarketShock {
  const allowed = SHOCK_TEMPLATES.filter((tpl) => {
    const req = RESOURCES[tpl.resource]?.requiredTech;
    return !req || unlockedTechs.includes(req);
  });
  const pool = allowed.length > 0 ? allowed : SHOCK_TEMPLATES.slice(0, 3);
  const tpl = pool[Math.floor(Math.random() * pool.length)];
  return {
    id: `SHK-${nextId}`,
    title: tpl.title,
    description: tpl.description,
    resource: tpl.resource,
    priceMultiplier: tpl.priceMultiplier,
    remainingSec: tpl.durationSec,
    totalSec: tpl.durationSec,
  };
}

function spawnContract(state: SimState): Contract {
  const sellable: ResourceId[] = ['ALLOY'];
  const builtBps = new Set(state.nodes.map((n) => n.blueprintId));
  if (hasTech(state, 'TECH_SILICON')) {
    sellable.push('WAFER');
    if (builtBps.has('PROC_FAB') || builtBps.has('PROC_WAFER') || state.cash > 700) {
      sellable.push('CHIP');
    }
    if (builtBps.has('GEN_REACTOR')) sellable.push('ENERGY');
  }
  if (hasTech(state, 'TECH_POLYMER')) {
    sellable.push('CASING', 'COMPOSITE', 'BATTERY');
    if (builtBps.has('PROC_CIRCUIT') || state.cash > 1400) sellable.push('CIRCUIT');
  }
  if (hasTech(state, 'TECH_COMPUTERS')) {
    sellable.push('COMPUTER', 'DRONE');
  }
  if (hasTech(state, 'TECH_DATACENTER')) {
    sellable.push('SERVER_RACK');
    if (builtBps.has('PROC_QUANTUM') || state.cash > 12000) sellable.push('QUANTUM');
    if (builtBps.has('PROC_AI_CORE') || state.cash > 22000) sellable.push('AI_CORE');
  }

  const resId = sellable[Math.floor(Math.random() * sellable.length)];
  const def = RESOURCES[resId];
  const tierScale =
    def.tier === 0 ? 1.4 : def.tier === 1 ? 1 : def.tier === 2 ? 0.6 : def.tier === 3 ? 0.35 : 0.2;
  const requiredQty = Math.max(4, Math.round((15 + Math.random() * 20) * tierScale));
  const brokerBonus = hasUpgrade(state, 'CONTRACT_DESK');
  const durationSec = Math.round((58 + requiredQty * 1.7) * (brokerBonus ? 1.2 : 1));
  const pricePerUnit = Number((def.basePrice * (1.22 + Math.random() * 0.16)).toFixed(2));
  const bonusCash = Math.round(
    requiredQty * def.basePrice * 0.35 * (brokerBonus ? 1.25 : 1)
  );
  const penaltyCash = Math.round(requiredQty * def.basePrice * 0.25);
  const client = CONTRACT_CLIENTS[Math.floor(Math.random() * CONTRACT_CLIENTS.length)];

  return {
    id: `CTR-${state.nextId++}`,
    client,
    resource: resId,
    requiredQty,
    deliveredQty: 0,
    pricePerUnit,
    bonusCash,
    penaltyCash,
    remainingSec: durationSec,
    totalSec: durationSec,
    accepted: false,
  };
}

// Precomputed reverse recipe graph: outputResource -> inputResources[]
const RECIPE_INPUTS_BY_OUTPUT: Partial<Record<ResourceId, ResourceId[]>> = (() => {
  const map: Partial<Record<ResourceId, ResourceId[]>> = {};
  for (const bp of Object.values(BLUEPRINTS)) {
    if (bp.kind === 'PROCESSOR' && bp.recipe) {
      map[bp.recipe.output] = Object.keys(bp.recipe.inputs) as ResourceId[];
    }
  }
  return map;
})();

function collectTransitiveInputs(res: ResourceId, out: Set<ResourceId>) {
  if (out.has(res)) return;
  out.add(res);
  const inputs = RECIPE_INPUTS_BY_OUTPUT[res];
  if (!inputs) return;
  for (const inp of inputs) {
    collectTransitiveInputs(inp, out);
  }
}

function runPredictiveAiAutopilot(state: SimState) {
  const aiTier = state.activeAiTier;
  if (aiTier === 0) return;

  const wingSpeed = hasUpgrade(state, 'OFFICE_WING_2') ? 1.15 : 1;

  // 1) Map accepted active contracts -> every resource directly OR upstream required to fulfill them!
  interface ContractDemandInfo {
    minTimeSec: number;
    targetRes: ResourceId;
    urgent: boolean;
    isDirect: boolean;
  }
  const contractDemand = new Map<ResourceId, ContractDemandInfo>();
  for (const c of state.contracts) {
    if (!c.accepted || c.deliveredQty >= c.requiredQty) continue;
    const remQty = c.requiredQty - c.deliveredQty;
    const urgent = c.remainingSec <= 50 || remQty / Math.max(1, c.remainingSec) > 0.35;
    const needed = new Set<ResourceId>();
    collectTransitiveInputs(c.resource, needed);
    for (const r of needed) {
      const isDirect = r === c.resource;
      const prev = contractDemand.get(r);
      if (
        !prev ||
        (urgent && !prev.urgent) ||
        c.remainingSec < prev.minTimeSec
      ) {
        contractDemand.set(r, {
          minTimeSec: c.remainingSec,
          targetRes: c.resource,
          urgent: urgent || Boolean(prev?.urgent),
          isDirect: isDirect || Boolean(prev?.isDirect),
        });
      }
    }
  }

  // 2) Aggregate connected Catbox Storage fill, supply/demand rates, and downstream starvation per resource
  const whStock = new Map<ResourceId, number>();
  const whCap = new Map<ResourceId, number>();
  const demandRate = new Map<ResourceId, number>();
  const supplyRate = new Map<ResourceId, number>();
  const starvedCraftOrAi = new Set<ResourceId>();
  const activeCraftOrAiNeeds = new Set<ResourceId>();

  for (const n of state.nodes) {
    if (!n.rules.enabled || n.moving) continue;
    const bp = BLUEPRINTS[n.blueprintId];
    if (!bp) continue;

    if (bp.kind === 'WAREHOUSE' && n.storedResource) {
      const r = n.storedResource;
      whStock.set(r, (whStock.get(r) ?? 0) + (n.inventory[r] ?? 0));
      whCap.set(r, (whCap.get(r) ?? 0) + getNodeStorageCap(n));
    } else if ((bp.kind === 'IMPORTER' || bp.kind === 'GENERATOR') && bp.resource && bp.baseRate) {
      const r = bp.resource;
      const mult = bp.kind === 'GENERATOR' ? 0.5 : 0.45;
      supplyRate.set(r, (supplyRate.get(r) ?? 0) + bp.baseRate * (1 + (n.level - 1) * mult));
    } else if (bp.kind === 'PROCESSOR' && bp.recipe) {
      const oc = Math.max(1, Math.min(2, n.rules.overclock ?? 1));
      const speedMult = (1 + (n.level - 1) * 0.45) * oc * wingSpeed;
      const effCycle = bp.recipe.cycleSeconds / speedMult;
      const outR = bp.recipe.output;
      supplyRate.set(outR, (supplyRate.get(outR) ?? 0) + bp.recipe.outputQty / effCycle);

      for (const [inKey, qty] of Object.entries(bp.recipe.inputs)) {
        const inR = inKey as ResourceId;
        const req = qty ?? 1;
        demandRate.set(inR, (demandRate.get(inR) ?? 0) + req / effCycle);
        activeCraftOrAiNeeds.add(inR);
        if ((n.inventory[inR] ?? 0) < req) {
          starvedCraftOrAi.add(inR);
        }
      }
    } else if (bp.kind === 'AI_HUB' && bp.resource) {
      const r = bp.resource;
      const fuelDur = (bp.aiFuelDurationSec ?? 22) * (1 + (n.level - 1) * 0.35);
      demandRate.set(r, (demandRate.get(r) ?? 0) + 1 / fuelDur);
      activeCraftOrAiNeeds.add(r);
      if ((n.inventory[r] ?? 0) < 1 && n.progress < 0.4) {
        starvedCraftOrAi.add(r);
      }
    }
  }

  // 3) Compute smart demand-, storage-, contract-, and shock-aware limits for each AI-managed desk!
  for (const node of state.nodes) {
    if (!node.rules.aiManaged) {
      node.aiNote = undefined;
      continue;
    }
    const bp = BLUEPRINTS[node.blueprintId];
    if (!bp || !bp.resource) continue;
    if (bp.kind !== 'IMPORTER' && bp.kind !== 'SELLER') continue;

    const res = bp.resource;
    const def = RESOURCES[res];
    const m = state.market[res];
    const hist = m.history;
    const mean =
      hist.length > 0
        ? hist.reduce((acc, v) => acc + v, 0) / hist.length
        : def.basePrice;
    const variance =
      hist.length > 1
        ? hist.reduce((acc, v) => acc + (v - mean) * (v - mean), 0) / hist.length
        : def.volatility * def.volatility;
    const std = Math.sqrt(Math.max(0.01, variance));

    const ownCap = getNodeStorageCap(node);
    const ownStock = node.inventory[res] ?? 0;
    const extCap = whCap.get(res) ?? 0;
    const extStock = whStock.get(res) ?? 0;
    const hasStorageHub = extCap > 0;
    const fillRatio = Math.min(1, (ownStock + extStock) / Math.max(1, ownCap + extCap));

    const cInfo = contractDemand.get(res);
    const isStarved = starvedCraftOrAi.has(res);
    const hasCraftDemand = activeCraftOrAiNeeds.has(res);
    const dem = demandRate.get(res) ?? 0;
    const sup = Math.max(0.1, supplyRate.get(res) ?? 0.1);
    const demandPressure = dem / sup; // > 1.0 means downstream wants more than current supply

    const activeShockForRes =
      state.activeShock && state.activeShock.resource === res ? state.activeShock : null;
    const upcomingShockForRes =
      aiTier >= 2 &&
      state.upcomingShock &&
      state.upcomingShock.resource === res &&
      state.nextShockInSec <= 28
        ? state.upcomingShock
        : null;

    if (bp.kind === 'IMPORTER') {
      // Factor in rolling average, combined silo+storage fill, and downstream demand pressure
      const demandBoost = Math.max(0, Math.min(0.85, (demandPressure - 0.65) * 0.9)) * std;
      let targetBuy = mean - 0.15 * std + (0.38 - fillRatio) * 1.1 * std + demandBoost;
      let note =
        hasStorageHub && fillRatio > 0.72
          ? `Quant: Storage ${Math.round(fillRatio * 100)}% — waiting for dip <= $${targetBuy.toFixed(2)}`
          : `Quant: Dip buy <= $${targetBuy.toFixed(2)}`;

      if (isStarved && fillRatio < 0.28) {
        targetBuy = Math.max(targetBuy, m.price * 1.08);
        note = `Quant: Feeding starved desks (<= $${targetBuy.toFixed(2)})`;
      } else if (fillRatio < 0.18) {
        targetBuy = Math.max(targetBuy, m.price * 1.05);
        note = `Quant: Restocking low buffer`;
      }

      // Contract demand override: pay more when an accepted contract depends on this raw input!
      if (cInfo && fillRatio < 0.58) {
        const cShort = RESOURCES[cInfo.targetRes].short;
        if (cInfo.urgent || isStarved) {
          targetBuy = Math.max(targetBuy, m.price * 1.18, def.basePrice * 1.45);
          note = `AI: Urgent ${cShort} contract — paying up!`;
        } else {
          targetBuy = Math.max(targetBuy, m.price * 1.06, def.basePrice * 1.18);
          note = `AI: Supplying ${cShort} contract (<= $${targetBuy.toFixed(2)})`;
        }
      }

      if (aiTier >= 2) {
        if (upcomingShockForRes && upcomingShockForRes.priceMultiplier > 1.1) {
          targetBuy = Math.max(targetBuy, def.basePrice * 1.2, m.price * 1.15);
          note = `Oracle: Pre-buying before ${upcomingShockForRes.title}!`;
        } else if (upcomingShockForRes && upcomingShockForRes.priceMultiplier < 0.85) {
          if (cInfo?.urgent || (isStarved && fillRatio < 0.15)) {
            targetBuy = Math.max(targetBuy, m.price * 1.05);
            note = `Oracle: Buying for urgent demand before dip`;
          } else {
            targetBuy = fillRatio < 0.15 ? m.price : def.basePrice * 0.78;
            note = `Oracle: Waiting for ${upcomingShockForRes.title} dip`;
          }
        } else if (activeShockForRes && activeShockForRes.priceMultiplier < 0.85) {
          targetBuy = Math.max(def.basePrice * 0.94, m.price * 1.08);
          note = `Oracle: Scooping crash bargain!`;
        } else if (activeShockForRes && activeShockForRes.priceMultiplier > 1.1) {
          if (cInfo?.urgent && fillRatio < 0.35) {
            targetBuy = Math.max(targetBuy, m.price * 1.08);
            note = `Oracle: Buying through spike for ${RESOURCES[cInfo.targetRes].short} order!`;
          } else if (isStarved && fillRatio < 0.12) {
            targetBuy = Math.max(def.basePrice * 1.25, m.price * 1.04);
            note = `Oracle: Minimum restock during spike`;
          } else {
            targetBuy = fillRatio < 0.12 ? def.basePrice * 1.2 : def.basePrice * 1.05;
            note = `Oracle: Throttling buy during spike`;
          }
        }
      }

      const clamped = Math.max(def.minPrice, Math.min(def.maxPrice, targetBuy));
      node.rules.maxBuyPrice = Number(clamped.toFixed(2));
      node.aiNote = note;
    } else if (bp.kind === 'SELLER') {
      let targetSell = mean + 0.25 * std - Math.max(0, fillRatio - 0.65) * 1.8 * std;
      let note = `Quant: Peak sell >= $${targetSell.toFixed(2)}`;

      if (fillRatio > 0.85) {
        targetSell = Math.min(targetSell, m.price * 0.98);
        note = hasStorageHub ? `Quant: Clearing full storage` : `Quant: Clearing full room`;
      }

      // If an accepted contract needs this item (directly or as an upstream ingredient!),
      // hold cheap spot sales so 100% of supply goes to contracts & upstream crafting!
      // (Direct contracts bypass Min Sell automatically via contractPriority.)
      if (cInfo && fillRatio < 0.88) {
        const cShort = RESOURCES[cInfo.targetRes].short;
        if (cInfo.urgent || !cInfo.isDirect) {
          targetSell = def.maxPrice;
          note = `AI: Holding spot sales for ${cShort} contract!`;
        } else {
          targetSell = Math.max(targetSell, mean + 1.1 * std);
          note = `AI: Prioritizing ${cShort} contract`;
        }
      } else if (isStarved && hasCraftDemand && fillRatio < 0.65) {
        // Don't dump intermediate parts cheap while downstream Craft/AI desks are starved!
        targetSell = Math.max(targetSell, mean + 1.15 * std, m.price * 1.12);
        note = `AI: Saving ${def.short} for starved Craft/AI`;
      }

      if (aiTier >= 2) {
        if (upcomingShockForRes && upcomingShockForRes.priceMultiplier > 1.1) {
          targetSell =
            fillRatio > 0.92
              ? m.price
              : Math.max(targetSell, def.basePrice * (upcomingShockForRes.priceMultiplier * 0.82));
          note = `Oracle: Holding stock for ${upcomingShockForRes.title}!`;
        } else if (activeShockForRes && activeShockForRes.priceMultiplier > 1.1) {
          if (!cInfo?.urgent || fillRatio > 0.85) {
            targetSell = def.basePrice * (1 + (activeShockForRes.priceMultiplier - 1) * 0.55);
            note = `Oracle: Dumping into spike peak!`;
          }
        } else if (upcomingShockForRes && upcomingShockForRes.priceMultiplier < 0.85) {
          if (!cInfo && !isStarved) {
            targetSell = def.minPrice;
            note = `Oracle: Liquidating before crash!`;
          }
        } else if (activeShockForRes && activeShockForRes.priceMultiplier < 0.85) {
          targetSell =
            fillRatio > 0.9 ? m.price : Math.max(targetSell, def.basePrice * 0.96);
          note = `Oracle: Holding through crash`;
        }
      }

      const clamped = Math.max(def.minPrice, Math.min(def.maxPrice, targetSell));
      node.rules.minSellPrice = Number(clamped.toFixed(2));
      node.aiNote = note;
    }
  }
}

export function migrateSimState(raw: unknown): SimState | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Partial<SimState>;
  if (!Array.isArray(s.nodes) || !Array.isArray(s.edges) || !s.market) return null;

  const freshMarket = createInitialMarket(RESOURCES);
  const mergedMarket = { ...freshMarket, ...s.market } as SimState['market'];

  // Assign any legacy nodes without a valid slotId into yard pads or office rooms cleanly
  const usedSlots = new Set<string>();
  const unlockedSlots = new Set<string>(
    Array.isArray(s.unlockedSlots) && s.unlockedSlots.length > 0
      ? s.unlockedSlots
      : ['Y1', 'Y2', 'F1_R1', 'F1_R2']
  );

  let floorsUnlocked = Math.max(1, s.floorsUnlocked ?? 1);
  let yardExpansions = Math.max(1, s.yardExpansions ?? 1);

  const allocSlot = (zone: StationZone): { slotId: string; floor: number } => {
    if (zone === 'OUTDOOR' || zone === 'BOTH') {
      const maxLots = MAX_YARD_EXPANSIONS * YARD_LOTS_PER_WING;
      for (let i = 1; i <= maxLots; i++) {
        const sid = `Y${i}`;
        if (!usedSlots.has(sid)) {
          usedSlots.add(sid);
          unlockedSlots.add(sid);
          yardExpansions = Math.max(yardExpansions, Math.ceil(i / YARD_LOTS_PER_WING));
          return { slotId: sid, floor: 0 };
        }
      }
    }
    for (let f = 1; f <= MAX_FLOORS; f++) {
      for (let r = 1; r <= ROOMS_PER_FLOOR; r++) {
        const sid = `F${f}_R${r}`;
        if (!usedSlots.has(sid)) {
          usedSlots.add(sid);
          unlockedSlots.add(sid);
          floorsUnlocked = Math.max(floorsUnlocked, f);
          return { slotId: sid, floor: f };
        }
      }
    }
    return { slotId: 'F1_R1', floor: 1 };
  };

  const migratedNodes: NodeInstance[] = s.nodes
    .filter((n) => Boolean(BLUEPRINTS[n.blueprintId]))
    .map((n) => {
      const bp = BLUEPRINTS[n.blueprintId];
      let slotId = n.slotId;
      let floor = n.floor;
      const validMeta = slotId ? getSlotMeta(slotId) : null;
      if (!validMeta || usedSlots.has(slotId)) {
        const assigned = allocSlot(bp.zone);
        slotId = assigned.slotId;
        floor = assigned.floor;
      } else {
        usedSlots.add(slotId);
        unlockedSlots.add(slotId);
        floor = validMeta.floor;
        if (validMeta.floor > floorsUnlocked) floorsUnlocked = validMeta.floor;
        if (validMeta.zone === 'OUTDOOR') {
          yardExpansions = Math.max(
            yardExpansions,
            Math.floor(validMeta.index / YARD_LOTS_PER_WING) + 1
          );
        }
      }
      let storedResource = n.storedResource ?? null;
      if (bp.kind === 'WAREHOUSE' && !storedResource) {
        // Infer stored resource from legacy incoming edges or inventory
        const invKey = Object.keys(n.inventory ?? {}).find(
          (k) => (n.inventory?.[k as ResourceId] ?? 0) > 0.05
        ) as ResourceId | undefined;
        const incEdge = (s.edges ?? []).find((e) => e.toId === n.id);
        storedResource = invKey ?? incEdge?.resource ?? 'ALLOY';
      }
      return {
        ...n,
        slotId,
        floor,
        storedResource,
        rules: {
          ...defaultRules(),
          ...(n.rules ?? {}),
          overclock: n.rules?.overclock ?? 1,
          aiManaged: n.rules?.aiManaged ?? false,
        },
      };
    });

  const validNodeIds = new Set(migratedNodes.map((n) => n.id));
  const nodeByIdMig = new Map(migratedNodes.map((n) => [n.id, n]));
  const upgrades: UpgradeId[] = Array.isArray(s.upgrades) ? s.upgrades : [];
  const hasBulk = upgrades.includes('BULK_FREIGHT');
  const needsProportionalPrioMigration = (s.version ?? 0) < 7;

  const migratedEdges: Edge[] = s.edges
    .filter(
      (e) =>
        validNodeIds.has(e.fromId) &&
        validNodeIds.has(e.toId) &&
        Boolean(RESOURCES[e.resource])
    )
    .map((e) => {
      let prio = (e.priority ?? 2) as EdgePriority;
      if (needsProportionalPrioMigration) {
        // Migrate old auto-assigned Craft=3 / Seller=1 priorities to balanced NORMAL (2)
        // so competing Craft & Trading desks split supplies proportionally!
        const toNode = nodeByIdMig.get(e.toId);
        const toKind = toNode ? BLUEPRINTS[toNode.blueprintId]?.kind : null;
        if (toKind === 'PROCESSOR' || toKind === 'SELLER') {
          prio = 2;
        }
      }
      return {
        ...e,
        priority: prio,
        capacityPerSec: e.capacityPerSec || getEdgeCapacity(e.level ?? 1, hasBulk),
      };
    });

  const nextId = typeof s.nextId === 'number' ? s.nextId : 100;

  // Infer unlocked tech stages for legacy saves so players never lose access to stations they already built
  const techSet = new Set<TechStageId>(
    Array.isArray(s.unlockedTechs) ? s.unlockedTechs : []
  );
  for (const n of migratedNodes) {
    const req = BLUEPRINTS[n.blueprintId]?.requiredTech;
    if (req) techSet.add(req);
  }
  // Ensure prerequisite chain is complete if a higher tech was inferred
  const orderedIds: TechStageId[] = [
    'TECH_SILICON',
    'TECH_POLYMER',
    'TECH_COMPUTERS',
    'TECH_QUANT_AI',
    'TECH_DATACENTER',
  ];
  let highestIdx = -1;
  orderedIds.forEach((id, idx) => {
    if (techSet.has(id)) highestIdx = idx;
  });
  for (let i = 0; i <= highestIdx; i++) techSet.add(orderedIds[i]);
  const unlockedTechs = Array.from(techSet);

  // Migrate or initialize tutorial & contextual unlock guide state
  let migratedTutorial: TutorialState;
  if (s.tutorial && typeof s.tutorial === 'object') {
    migratedTutorial = {
      active: Boolean(s.tutorial.active),
      step: (s.tutorial.step ?? 'COMPLETE') as TutorialStepId,
      dismissed: Boolean(s.tutorial.dismissed),
      showUnlockGuides: s.tutorial.showUnlockGuides ?? true,
      seenGuides: Array.isArray(s.tutorial.seenGuides) ? s.tutorial.seenGuides : [],
      pendingGuides: Array.isArray(s.tutorial.pendingGuides) ? s.tutorial.pendingGuides : [],
    };
  } else if (migratedNodes.length > 0 || (s.simTimeSec ?? 0) > 10) {
    // Existing player save: skip setup tutorial & mark already-unlocked guides as seen
    const seen: UnlockGuideId[] = [];
    if (unlockedTechs.includes('TECH_SILICON')) {
      seen.push('GUIDE_FIRST_RESEARCH', 'GUIDE_TECH_SILICON');
    }
    if (unlockedTechs.includes('TECH_POLYMER')) seen.push('GUIDE_TECH_POLYMER');
    if (unlockedTechs.includes('TECH_COMPUTERS')) seen.push('GUIDE_TECH_COMPUTERS');
    if (unlockedTechs.includes('TECH_QUANT_AI')) seen.push('GUIDE_TECH_QUANT_AI');
    if (unlockedTechs.includes('TECH_DATACENTER')) seen.push('GUIDE_TECH_DATACENTER');
    if (floorsUnlocked >= 2) seen.push('GUIDE_FLOOR_EXPANSION');
    if (yardExpansions >= 2) seen.push('GUIDE_YARD_EXPANSION');
    if (migratedNodes.some((n) => n.blueprintId === 'WAREHOUSE')) seen.push('GUIDE_WAREHOUSE');
    migratedTutorial = {
      active: false,
      step: 'COMPLETE',
      dismissed: false,
      showUnlockGuides: true,
      seenGuides: seen,
      pendingGuides: [],
    };
  } else {
    migratedTutorial = createTutorialState(true);
  }

  const migrated: SimState = {
    version: SIM_VERSION,
    tick: s.tick ?? 0,
    simTimeSec: s.simTimeSec ?? 0,
    speed: s.speed ?? 1,
    cash: typeof s.cash === 'number' ? s.cash : 480,
    debt: typeof s.debt === 'number' ? s.debt : 0,
    netCashPerSec: s.netCashPerSec ?? 0,
    activeAiTier: s.activeAiTier ?? 0,
    floorsUnlocked,
    yardExpansions,
    unlockedSlots: Array.from(unlockedSlots),
    unlockedTechs,
    nodes: migratedNodes,
    edges: migratedEdges,
    market: mergedMarket,
    activeShock: s.activeShock && RESOURCES[s.activeShock.resource] ? s.activeShock : null,
    upcomingShock:
      s.upcomingShock && RESOURCES[s.upcomingShock.resource]
        ? s.upcomingShock
        : rollShock(nextId, unlockedTechs),
    nextShockInSec: s.nextShockInSec ?? 22,
    contracts: Array.isArray(s.contracts)
      ? s.contracts.filter((c) => Boolean(RESOURCES[c.resource]))
      : [],
    nextContractInSec: s.nextContractInSec ?? 12,
    upgrades,
    completedMilestones: Array.isArray(s.completedMilestones) ? s.completedMilestones : [],
    telemetry:
      Array.isArray(s.telemetry) && s.telemetry.length > 0
        ? s.telemetry
        : [{ timeSec: 0, cash: s.cash ?? 480, netPerSec: 0 }],
    stats: {
      sessionStartMs: s.stats?.sessionStartMs ?? Date.now(),
      elapsedSimSec: s.stats?.elapsedSimSec ?? 0,
      peakCashPerSec: s.stats?.peakCashPerSec ?? 0,
      peakCash: s.stats?.peakCash ?? (s.cash ?? 480),
      contractsCompleted: s.stats?.contractsCompleted ?? 0,
      contractsFailed: s.stats?.contractsFailed ?? 0,
      totalRevenue: s.stats?.totalRevenue ?? 0,
      totalExpenses: s.stats?.totalExpenses ?? 0,
      nodesBuilt: s.stats?.nodesBuilt ?? migratedNodes.length,
    },
    logs: Array.isArray(s.logs) ? s.logs : [],
    tutorial: migratedTutorial,
    nextId: nextId + 1,
  };

  return syncAutoRoutes(migrated);
}

export function createInitialState(options?: { skipTutorial?: boolean }): SimState {
  const market = createInitialMarket(RESOURCES);
  const skipTutorial = Boolean(options?.skipTutorial);

  let nodes: NodeInstance[] = [];
  let edges: Edge[] = [];
  let startCash = 960;

  if (skipTutorial) {
    // Quick-Start mode: classic pre-built Alloy starter pipeline
    startCash = 520;
    const nOre: NodeInstance = {
      id: 'N1',
      blueprintId: 'IMP_ORE',
      label: 'Ore Loading Dock',
      slotId: 'Y1',
      floor: 0,
      x: 0,
      y: 0,
      level: 1,
      inventory: { ORE: 6 },
      progress: 0,
      rules: defaultRules(),
      status: 'OPTIMAL',
      statusDetail: 'Importing',
      utilization: 1,
      netCashPerSec: 0,
      lastFlowRate: 0,
    };

    const nEnergy: NodeInstance = {
      id: 'N2',
      blueprintId: 'IMP_ENERGY',
      label: 'Grid Power Sub',
      slotId: 'Y2',
      floor: 0,
      x: 0,
      y: 1,
      level: 1,
      inventory: { ENERGY: 6 },
      progress: 0,
      rules: defaultRules(),
      status: 'OPTIMAL',
      statusDetail: 'Importing',
      utilization: 1,
      netCashPerSec: 0,
      lastFlowRate: 0,
    };

    const nSmelter: NodeInstance = {
      id: 'N3',
      blueprintId: 'PROC_SMELTER',
      label: 'Alloy Forge Suite',
      slotId: 'F1_R1',
      floor: 1,
      x: 1,
      y: 0,
      level: 1,
      inventory: { ORE: 4, ENERGY: 2, ALLOY: 1 },
      progress: 0,
      rules: defaultRules(),
      status: 'OPTIMAL',
      statusDetail: 'Crafting',
      utilization: 1,
      netCashPerSec: 0,
      lastFlowRate: 0,
    };

    const nSeller: NodeInstance = {
      id: 'N4',
      blueprintId: 'SELL_ALLOY',
      label: 'Alloy Sales Suite',
      slotId: 'F1_R2',
      floor: 1,
      x: 2,
      y: 0,
      level: 1,
      inventory: { ALLOY: 1 },
      progress: 0,
      rules: defaultRules(),
      status: 'OPTIMAL',
      statusDetail: 'Selling',
      utilization: 1,
      netCashPerSec: 0,
      lastFlowRate: 0,
    };

    nodes = [nOre, nEnergy, nSmelter, nSeller];
    edges = [
      {
        id: 'E1',
        fromId: 'N1',
        toId: 'N3',
        resource: 'ORE',
        capacityPerSec: getEdgeCapacity(1),
        level: 1,
        priority: 2,
        currentFlowPerSec: 0,
        congested: false,
      },
      {
        id: 'E2',
        fromId: 'N2',
        toId: 'N3',
        resource: 'ENERGY',
        capacityPerSec: getEdgeCapacity(1),
        level: 1,
        priority: 2,
        currentFlowPerSec: 0,
        congested: false,
      },
      {
        id: 'E3',
        fromId: 'N3',
        toId: 'N4',
        resource: 'ALLOY',
        capacityPerSec: getEdgeCapacity(1),
        level: 1,
        priority: 2,
        currentFlowPerSec: 0,
        congested: false,
      },
    ];
  }

  const state: SimState = {
    version: SIM_VERSION,
    tick: 0,
    simTimeSec: 0,
    speed: 1,
    cash: startCash,
    debt: 0,
    netCashPerSec: 0,
    activeAiTier: 0,
    floorsUnlocked: 1,
    yardExpansions: 1,
    unlockedSlots: ['Y1', 'Y2', 'Y3', 'F1_R1', 'F1_R2', 'F1_R3'],
    unlockedTechs: [],
    nodes,
    edges,
    market,
    activeShock: null,
    upcomingShock: rollShock(19, []),
    nextShockInSec: skipTutorial ? 22 : 68,
    contracts: [],
    nextContractInSec: 12,
    upgrades: [],
    completedMilestones: [],
    telemetry: [{ timeSec: 0, cash: startCash, netPerSec: 0 }],
    stats: {
      sessionStartMs: Date.now(),
      elapsedSimSec: 0,
      peakCashPerSec: 0,
      peakCash: startCash,
      contractsCompleted: 0,
      contractsFailed: 0,
      totalRevenue: 0,
      totalExpenses: 0,
      nodesBuilt: nodes.length,
    },
    logs: [],
    tutorial: createTutorialState(!skipTutorial),
    nextId: 25,
  };

  const c1 = spawnContract(state);
  const c2 = spawnContract(state);
  if (!skipTutorial) {
    // Give generous starter deadlines so contracts are fresh & ready when player finishes building!
    c1.requiredQty = 14;
    c1.remainingSec = 140;
    c1.totalSec = 140;
    c1.bonusCash = Math.round(14 * RESOURCES.ALLOY.basePrice * 0.4);
    c2.requiredQty = 18;
    c2.remainingSec = 155;
    c2.totalSec = 155;
    c2.bonusCash = Math.round(18 * RESOURCES.ALLOY.basePrice * 0.4);
  }
  state.contracts.push(c1, c2);
  addLog(
    state,
    skipTutorial
      ? 'PAW STREET TOWER OPEN! Click Room 103 or Lot 03 to build, or upgrade rooms to hire more cats!'
      : 'WELCOME TO PAW STREET TOWER! Follow Coach Whiskers to build your starter Alloy pipeline!',
    'info'
  );

  return state;
}

export function stepSimulation(prev: SimState, dtSec: number): SimState {
  const nextTick = prev.tick + 1;
  const recordHistory = nextTick % 10 === 0;

  // Only clone arrays that are actually mutated on this tick (huge GC reduction at 2x/4x speed!)
  const nextMarket = {} as SimState['market'];
  for (const key in prev.market) {
    const rId = key as ResourceId;
    const v = prev.market[rId];
    nextMarket[rId] = recordHistory ? { ...v, history: [...v.history] } : { ...v };
  }

  const cloneRules = prev.activeAiTier > 0 && nextTick % 5 === 0;
  const state: SimState = {
    ...prev,
    tick: nextTick,
    simTimeSec: prev.simTimeSec + dtSec,
    nodes: prev.nodes.map((n) => ({
      ...n,
      inventory: { ...n.inventory },
      rules: cloneRules ? { ...n.rules } : n.rules,
      moving: n.moving ? { ...n.moving } : null,
    })),
    edges: prev.edges.map((e) => ({ ...e })),
    market: nextMarket,
    activeShock: prev.activeShock ? { ...prev.activeShock } : null,
    upcomingShock: prev.upcomingShock ? { ...prev.upcomingShock } : null,
    contracts: prev.contracts.map((c) => ({ ...c })),
    completedMilestones: recordHistory ? [...prev.completedMilestones] : prev.completedMilestones,
    telemetry: recordHistory ? [...prev.telemetry] : prev.telemetry,
    stats: { ...prev.stats, elapsedSimSec: prev.stats.elapsedSimSec + dtSec },
    logs: prev.logs,
    tutorial: prev.tutorial,
  };

  const nodeMap = new Map<string, NodeInstance>();
  for (const n of state.nodes) nodeMap.set(n.id, n);

  const algoMult = hasUpgrade(state, 'ALGO_TRADING') ? 0.6 : 1;
  const leanMult =
    (hasUpgrade(state, 'LEAN_OPS') ? 0.72 : 1) *
    (hasUpgrade(state, 'OFFICE_WING_1') ? 0.9 : 1);
  const wingSpeed = hasUpgrade(state, 'OFFICE_WING_2') ? 1.15 : 1;

  let tickCashDelta = 0;

  // 1. Market Shocks
  if (state.activeShock) {
    state.activeShock.remainingSec -= dtSec;
    if (state.activeShock.remainingSec <= 0) {
      addLog(state, `MARKET CALMED: ${state.activeShock.title} ended.`, 'info');
      state.activeShock = null;
      state.upcomingShock = rollShock(state.nextId++, state.unlockedTechs);
      state.nextShockInSec = 26 + Math.random() * 20;
    }
  } else {
    state.nextShockInSec -= dtSec;
    if (state.nextShockInSec <= 0) {
      const next = state.upcomingShock ?? rollShock(state.nextId++, state.unlockedTechs);
      state.activeShock = next;
      state.upcomingShock = null;
      addLog(state, `SHOCK: ${next.title} — ${next.description}`, 'warn');
      simAudio.shock();
    }
  }

  // 2. Market step
  stepMarket(state.market, RESOURCES, state.activeShock, dtSec, recordHistory);

  // 2.5. Advance any active Room Moves (cats carrying boxes between rooms!)
  let anyMoveFinished = false;
  for (const node of state.nodes) {
    if (!node.moving) continue;
    node.moving.progress += dtSec / Math.max(0.5, node.moving.durationSec);
    node.status = 'MOVING';
    const pct = Math.min(99, Math.round(node.moving.progress * 100));
    const destLabel = getSlotMeta(node.moving.toSlotId)?.label ?? node.moving.toSlotId;
    node.statusDetail = `Moving to ${destLabel} (${pct}%)`;
    node.utilization = node.utilization * 0.85;
    node.netCashPerSec = node.netCashPerSec * 0.85;
    node.lastFlowRate = 0;

    if (node.moving.progress >= 1) {
      node.moving = null;
      node.status = 'IDLE';
      node.statusDetail = 'Unpacked!';
      anyMoveFinished = true;
      addLog(state, `${node.label} finished moving into ${destLabel}!`, 'good');
      simAudio.place();
    }
  }

  // 3. Edges by Priority with Proportional Water-Filling Distribution!
  // Within each priority tier (3 -> 2 -> 1), outgoing routes from the same (source, resource)
  // split available inventory proportionally to each active destination's demand rate
  // (so e.g. Wafer Storage feeds both Chip Fab and Wafer Trading Desk simultaneously!).
  const getEdgeDemandWeight = (edge: Edge, to: NodeInstance): number => {
    const bp = BLUEPRINTS[to.blueprintId];
    if (!bp || !to.rules.enabled) return 0;
    if (bp.kind === 'PROCESSOR' && bp.recipe) {
      const reqQty = bp.recipe.inputs[edge.resource] ?? 1;
      const oc = Math.max(1, Math.min(2, to.rules.overclock ?? 1));
      const speedMult = (1 + (to.level - 1) * 0.45) * oc * wingSpeed;
      const effectiveCycle = bp.recipe.cycleSeconds / speedMult;
      return Math.max(0.05, reqQty / Math.max(0.1, effectiveCycle));
    }
    if (bp.kind === 'SELLER') {
      const rate = (bp.baseRate ?? 1.2) * (1 + (to.level - 1) * 0.45) * wingSpeed;
      return Math.max(0.05, rate);
    }
    // WAREHOUSE / AI_HUB fill proportionally to their courier link capacity
    return Math.max(0.1, edge.capacityPerSec);
  };

  // Auto-upgrade live in-memory sessions from v6 -> v7 (normalizing old Craft=3/Seller=1 auto-priorities!)
  if ((state.version ?? 0) < SIM_VERSION) {
    state.version = SIM_VERSION;
    for (const e of state.edges) {
      const toNode = nodeMap.get(e.toId);
      const toKind = toNode ? BLUEPRINTS[toNode.blueprintId]?.kind : null;
      if (toKind === 'PROCESSOR' || toKind === 'SELLER') {
        e.priority = 2;
      }
    }
  }

  // Smooth decay for per-edge throughput display (prevents 0/1 flicker between discrete craft completions)
  for (const edge of state.edges) {
    edge.currentFlowPerSec = edge.currentFlowPerSec * 0.72;
    if (edge.currentFlowPerSec < 0.005) edge.currentFlowPerSec = 0;
    edge.congested = false;
  }

  for (const prio of [3, 2, 1] as const) {
    // Group active edges in this priority tier by (fromId|resource)
    const groups = new Map<string, Edge[]>();
    for (const edge of state.edges) {
      if ((edge.priority ?? 2) !== prio) continue;
      const from = nodeMap.get(edge.fromId);
      const to = nodeMap.get(edge.toId);
      if (!from || !to || from.moving || to.moving) continue;
      const key = `${edge.fromId}|${edge.resource}`;
      const list = groups.get(key);
      if (list) list.push(edge);
      else groups.set(key, [edge]);
    }

    for (const edgesInGroup of groups.values()) {
      const sample = edgesInGroup[0];
      const from = nodeMap.get(sample.fromId);
      if (!from) continue;

      let remaining = from.inventory[sample.resource] ?? 0;
      if (remaining <= 0.0001) continue;

      const startAvail = remaining;

      interface EdgeAlloc {
        edge: Edge;
        to: NodeInstance;
        weight: number;
        maxByCap: number;
        maxBySpace: number;
        cap: number;
        allocated: number;
      }

      const allocs: EdgeAlloc[] = [];
      for (const edge of edgesInGroup) {
        const to = nodeMap.get(edge.toId);
        if (!to) continue;
        const weight = getEdgeDemandWeight(edge, to);
        if (weight <= 0) continue;
        const toCap = getNodeStorageCap(to);
        const toCur = to.inventory[edge.resource] ?? 0;
        const maxBySpace = Math.max(0, toCap - toCur);
        const maxByCap = edge.capacityPerSec * dtSec;
        const cap = Math.min(maxBySpace, maxByCap);
        if (cap <= 0.0001) continue;
        allocs.push({
          edge,
          to,
          weight,
          maxByCap,
          maxBySpace,
          cap,
          allocated: 0,
        });
      }

      if (allocs.length === 0) continue;

      // Iterative proportional water-filling: if one destination hits its buffer or courier cap,
      // redistribute the unused share proportionally among the remaining uncapped destinations!
      let active = allocs;
      for (let iter = 0; iter < 6 && remaining > 0.0001 && active.length > 0; iter++) {
        const totalWeight = active.reduce((sum, a) => sum + a.weight, 0);
        if (totalWeight <= 0) break;

        let spent = 0;
        const stillOpen: EdgeAlloc[] = [];
        for (const a of active) {
          const share = (remaining * a.weight) / totalWeight;
          const headroom = a.cap - a.allocated;
          if (share >= headroom - 1e-6) {
            a.allocated += headroom;
            spent += headroom;
          } else {
            a.allocated += share;
            spent += share;
            stillOpen.push(a);
          }
        }
        remaining = Math.max(0, remaining - spent);
        if (stillOpen.length === active.length) break;
        active = stillOpen;
      }

      // Apply transfers & update flow / congestion indicators
      let totalMoved = 0;
      for (const a of allocs) {
        if (a.allocated > 0.0001) {
          a.to.inventory[sample.resource] =
            (a.to.inventory[sample.resource] ?? 0) + a.allocated;
          totalMoved += a.allocated;
        }
        const instantRate = a.allocated / dtSec;
        a.edge.currentFlowPerSec = a.edge.currentFlowPerSec + instantRate * 0.28;
        a.edge.congested =
          startAvail > a.maxByCap * 1.2 &&
          a.maxBySpace > a.maxByCap * 0.5 &&
          a.allocated >= a.maxByCap * 0.98;
      }
      if (totalMoved > 0.0001) {
        from.inventory[sample.resource] = Math.max(0, startAvail - totalMoved);
      }
    }
  }

  // 4. AI Hubs first
  let highestAiTier: 0 | 1 | 2 = 0;
  for (const node of state.nodes) {
    const bp = BLUEPRINTS[node.blueprintId];
    if (!bp || bp.kind !== 'AI_HUB' || !bp.resource || !bp.aiTier) continue;
    if (node.moving) continue;
    let nodeCashDelta = 0;

    if (!node.rules.enabled) {
      node.status = 'RULE_PAUSED';
      node.statusDetail = 'AI Offline';
      node.utilization = node.utilization * 0.8;
      node.netCashPerSec = node.netCashPerSec * 0.8;
      continue;
    }

    const fuelDuration = (bp.aiFuelDurationSec ?? 20) * (1 + (node.level - 1) * 0.35);
    if (node.progress <= 0.001) {
      const availFuel = node.inventory[bp.resource] ?? 0;
      if (availFuel >= 0.999) {
        node.inventory[bp.resource] = Math.max(0, availFuel - 1);
        node.progress = 1;
      }
    }

    if (node.progress > 0.001) {
      const opCost = (bp.operatingCostPerSec ?? 2) * leanMult * dtSec;
      state.cash -= opCost;
      state.stats.totalExpenses += opCost;
      nodeCashDelta -= opCost;
      node.progress = Math.max(0, node.progress - dtSec / fuelDuration);
      if (bp.aiTier > highestAiTier) highestAiTier = bp.aiTier;
      node.status = 'OPTIMAL';
      node.statusDetail =
        bp.aiTier === 2
          ? `Oracle AI Active (${Math.round(node.progress * 100)}%)`
          : `Quant AI Active (${Math.round(node.progress * 100)}%)`;
      node.utilization = node.utilization * 0.85 + 0.15;
    } else {
      node.status = 'STARVED_INPUT';
      node.statusDetail = `Needs 1 ${RESOURCES[bp.resource].short}`;
      node.utilization = node.utilization * 0.85;
    }

    node.netCashPerSec = node.netCashPerSec * 0.85 + (nodeCashDelta / dtSec) * 0.15;
    tickCashDelta += nodeCashDelta;
  }
  state.activeAiTier = highestAiTier;

  if (state.tick % 5 === 0) {
    runPredictiveAiAutopilot(state);
  }

  // 5. All other stations
  for (const node of state.nodes) {
    const bp = BLUEPRINTS[node.blueprintId];
    if (!bp || bp.kind === 'AI_HUB') continue;
    if (node.moving) continue;
    const cap = getNodeStorageCap(node);
    let nodeCashDelta = 0;
    let instantUtil = 0;

    if (!node.rules.enabled) {
      node.status = 'RULE_PAUSED';
      node.statusDetail = 'Cats on Break';
      node.utilization = node.utilization * 0.8;
      node.netCashPerSec = node.netCashPerSec * 0.8;
      node.lastFlowRate = 0;
      continue;
    }

    if (bp.kind === 'IMPORTER' && bp.resource && bp.baseRate) {
      const res = bp.resource;
      const spot = state.market[res].price;
      const cur = node.inventory[res] ?? 0;
      const space = Math.max(0, cap - cur);
      const rate = bp.baseRate * (1 + (node.level - 1) * 0.45);
      const wantQty = Math.min(space, rate * dtSec);

      if (node.rules.maxBuyPrice !== null && spot > node.rules.maxBuyPrice) {
        node.status = 'RULE_PAUSED';
        node.statusDetail = `Spot $${spot.toFixed(2)} > Max $${node.rules.maxBuyPrice.toFixed(2)}`;
      } else if (space <= 0.05) {
        node.status = 'BLOCKED_OUTPUT';
        node.statusDetail = 'Silo Full';
      } else {
        const affordableQty = state.cash > 0 ? state.cash / Math.max(0.01, spot) : 0;
        const bought = Math.min(wantQty, affordableQty);
        if (bought <= 0.0001) {
          node.status = 'NO_CASH';
          node.statusDetail = 'Need Cash';
        } else {
          const cost = bought * spot;
          state.cash -= cost;
          state.stats.totalExpenses += cost;
          nodeCashDelta -= cost;
          node.inventory[res] = cur + bought;
          applyMarketTradeImpact(state.market, RESOURCES, res, bought * algoMult);
          instantUtil = bought / (rate * dtSec);
          node.lastFlowRate = bought / dtSec;
          node.status = instantUtil < 0.85 ? 'NO_CASH' : 'OPTIMAL';
          node.statusDetail = `Buying @ $${spot.toFixed(2)}`;
        }
      }
    } else if (bp.kind === 'GENERATOR' && bp.resource && bp.baseRate) {
      const res = bp.resource;
      const cur = node.inventory[res] ?? 0;
      const space = Math.max(0, cap - cur);
      const rate = bp.baseRate * (1 + (node.level - 1) * 0.5);
      const genQty = Math.min(space, rate * dtSec);

      if (space <= 0.05) {
        node.status = 'BLOCKED_OUTPUT';
        node.statusDetail = 'Power Full';
      } else {
        const opCost =
          (bp.operatingCostPerSec ?? 1.5) *
          (1 + (node.level - 1) * 0.3) *
          leanMult *
          dtSec;
        state.cash -= opCost;
        state.stats.totalExpenses += opCost;
        nodeCashDelta -= opCost;
        node.inventory[res] = cur + genQty;
        instantUtil = genQty / (rate * dtSec);
        node.lastFlowRate = genQty / dtSec;
        node.status = 'OPTIMAL';
        node.statusDetail = `Powering ${rate.toFixed(1)}/s`;
      }
    } else if (bp.kind === 'PROCESSOR' && bp.recipe) {
      const recipe = bp.recipe;
      const oc = Math.max(1, Math.min(2, node.rules.overclock ?? 1));
      const speedMult = (1 + (node.level - 1) * 0.45) * oc * wingSpeed;
      const effectiveCycle = recipe.cycleSeconds / speedMult;
      const margin = computeProcessorUnitMargin(node, state);

      if (node.rules.minMargin !== null && margin < node.rules.minMargin) {
        node.status = 'RULE_PAUSED';
        node.statusDetail = `Margin $${margin.toFixed(1)} < $${node.rules.minMargin.toFixed(1)}`;
      } else {
        const outCur = node.inventory[recipe.output] ?? 0;
        if (outCur + recipe.outputQty > cap + 0.001) {
          node.status = 'BLOCKED_OUTPUT';
          node.statusDetail = `${RESOURCES[recipe.output].short} Full`;
        } else {
          let missingInput: ResourceId | null = null;
          for (const [resId, reqQty] of Object.entries(recipe.inputs)) {
            const r = resId as ResourceId;
            if ((node.inventory[r] ?? 0) < (reqQty ?? 0)) {
              missingInput = r;
              break;
            }
          }

          if (missingInput) {
            node.status = 'STARVED_INPUT';
            node.statusDetail = `Need ${RESOURCES[missingInput].short}`;
          } else {
            const overhead =
              recipe.operatingCostPerSec *
              (1 + (node.level - 1) * 0.25) *
              oc *
              oc *
              leanMult *
              dtSec;
            state.cash -= overhead;
            state.stats.totalExpenses += overhead;
            nodeCashDelta -= overhead;

            node.progress += dtSec / effectiveCycle;
            instantUtil = 1;
            if (node.progress >= 1) {
              node.progress -= 1;
              for (const [resId, reqQty] of Object.entries(recipe.inputs)) {
                const r = resId as ResourceId;
                node.inventory[r] = Math.max(0, (node.inventory[r] ?? 0) - (reqQty ?? 0));
              }
              node.inventory[recipe.output] = outCur + recipe.outputQty;
            }
            node.lastFlowRate = recipe.outputQty / effectiveCycle;
            node.status = 'OPTIMAL';
            const ocTag = oc > 1.01 ? ` ${Math.round(oc * 100)}%` : '';
            node.statusDetail = `Margin ${margin >= 0 ? '+' : ''}$${margin.toFixed(1)}/u${ocTag}`;
          }
        }
      }
    } else if (bp.kind === 'WAREHOUSE') {
      let totalStored = 0;
      for (const qty of Object.values(node.inventory)) {
        totalStored += qty ?? 0;
      }
      const fee = totalStored * (bp.holdingFeePerUnitSec ?? 0.014) * leanMult * dtSec;
      if (fee > 0) {
        state.cash -= fee;
        state.stats.totalExpenses += fee;
        nodeCashDelta -= fee;
      }
      instantUtil = Math.min(1, totalStored / cap);
      node.status = totalStored > 0.1 ? 'OPTIMAL' : 'IDLE';
      const storedTag = node.storedResource ? RESOURCES[node.storedResource].short : 'UNSET';
      node.statusDetail = !node.storedResource
        ? 'Pick Stored Item'
        : totalStored > 0.1
        ? `${storedTag}: ${totalStored.toFixed(0)}/${cap}u`
        : `${storedTag} Buffer Ready`;
    } else if (bp.kind === 'SELLER' && bp.resource && bp.baseRate) {
      const res = bp.resource;
      const cur = node.inventory[res] ?? 0;
      const rate = bp.baseRate * (1 + (node.level - 1) * 0.45) * wingSpeed;
      const maxSell = Math.min(cur, rate * dtSec);

      if (cur <= 0.001) {
        node.status = 'STARVED_INPUT';
        node.statusDetail = `Awaiting ${RESOURCES[res].short}`;
      } else {
        let soldQty = 0;
        let revenue = 0;
        let soldToContract = false;

        if (node.rules.contractPriority) {
          const activeContract = state.contracts.find(
            (c) => c.accepted && c.resource === res && c.deliveredQty < c.requiredQty
          );
          if (activeContract) {
            const needed = activeContract.requiredQty - activeContract.deliveredQty;
            const deliver = Math.min(maxSell, needed);
            if (deliver > 0.0001) {
              activeContract.deliveredQty += deliver;
              node.inventory[res] = cur - deliver;
              const rev = deliver * activeContract.pricePerUnit;
              revenue += rev;
              soldQty += deliver;
              soldToContract = true;

              if (activeContract.deliveredQty >= activeContract.requiredQty - 0.001) {
                revenue += activeContract.bonusCash;
                state.stats.contractsCompleted += 1;
                addLog(
                  state,
                  `CONTRACT DONE (${activeContract.client}): +$${activeContract.bonusCash}!`,
                  'good'
                );
                simAudio.contractDone();
                state.contracts = state.contracts.filter((c) => c.id !== activeContract.id);
              }
            }
          }
        }

        const remMax = maxSell - soldQty;
        const spot = state.market[res].price;
        if (remMax > 0.0001) {
          if (node.rules.minSellPrice !== null && spot < node.rules.minSellPrice) {
            if (!soldToContract) {
              node.status = 'RULE_PAUSED';
              node.statusDetail = `Hold < $${node.rules.minSellPrice.toFixed(1)}`;
            }
          } else {
            node.inventory[res] = Math.max(0, (node.inventory[res] ?? 0) - remMax);
            revenue += remMax * spot;
            soldQty += remMax;
            applyMarketTradeImpact(state.market, RESOURCES, res, -remMax * algoMult);
          }
        }

        if (soldQty > 0.0001) {
          state.cash += revenue;
          state.stats.totalRevenue += revenue;
          nodeCashDelta += revenue;
          instantUtil = soldQty / (rate * dtSec);
          node.lastFlowRate = soldQty / dtSec;
          node.status = 'OPTIMAL';
          node.statusDetail = soldToContract
            ? `Shipping Contract`
            : `Selling @ $${spot.toFixed(1)}`;
        }
      }
    }

    node.utilization = node.utilization * 0.85 + instantUtil * 0.15;
    node.netCashPerSec = node.netCashPerSec * 0.85 + (nodeCashDelta / dtSec) * 0.15;
    tickCashDelta += nodeCashDelta;
  }

  // 6. Debt interest
  if (state.debt > 0) {
    const rate = hasUpgrade(state, 'CREDIT_PRIME') ? 0.0015 : 0.003;
    const interest = state.debt * rate * dtSec;
    state.cash -= interest;
    state.stats.totalExpenses += interest;
    tickCashDelta -= interest;
  }

  // 7. Contracts
  const expiredIds: string[] = [];
  for (const c of state.contracts) {
    c.remainingSec -= dtSec;
    if (c.remainingSec <= 0) {
      expiredIds.push(c.id);
      if (c.accepted) {
        state.cash -= c.penaltyCash;
        state.stats.totalExpenses += c.penaltyCash;
        state.stats.contractsFailed += 1;
        tickCashDelta -= c.penaltyCash;
        addLog(state, `CONTRACT MISSED (${c.client}): -$${c.penaltyCash}!`, 'bad');
        simAudio.warn();
      }
    }
  }
  if (expiredIds.length > 0) {
    state.contracts = state.contracts.filter((c) => !expiredIds.includes(c.id));
  }

  state.nextContractInSec -= dtSec;
  if (state.nextContractInSec <= 0) {
    if (state.contracts.length < 4) {
      state.contracts.push(spawnContract(state));
    }
    state.nextContractInSec = 16 + Math.random() * 14;
  }

  // 8. Telemetry & Milestones
  state.netCashPerSec = state.netCashPerSec * 0.88 + (tickCashDelta / dtSec) * 0.12;
  if (state.netCashPerSec > state.stats.peakCashPerSec) {
    state.stats.peakCashPerSec = state.netCashPerSec;
  }
  if (state.cash > state.stats.peakCash) {
    state.stats.peakCash = state.cash;
  }

  if (state.tick % 10 === 0) {
    for (const m of MILESTONES) {
      if (!state.completedMilestones.includes(m.id) && m.check(state)) {
        state.completedMilestones.push(m.id);
        state.cash += m.rewardCash;
        state.stats.totalRevenue += m.rewardCash;
        addLog(state, `MILESTONE: ${m.title} — +$${m.rewardCash}!`, 'good');
        simAudio.contractDone();
      }
    }

    state.telemetry.push({
      timeSec: Math.round(state.simTimeSec),
      cash: Number(state.cash.toFixed(2)),
      netPerSec: Number(state.netCashPerSec.toFixed(2)),
    });
    if (state.telemetry.length > 90) {
      state.telemetry.shift();
    }
  }

  const stepped = anyMoveFinished ? syncAutoRoutes(state) : state;
  return stepped.tick % 5 === 0 ? evaluateTutorialProgress(stepped) : stepped;
}

// --- Building & Station Mutation Helpers ---

export function unlockBuildingSlot(state: SimState, slotId: string): SimState {
  if (state.unlockedSlots.includes(slotId)) return state;
  const meta = getSlotMeta(slotId);
  if (!meta) return state;
  if (meta.floor > state.floorsUnlocked) return state;
  const cost = getSlotUnlockCost(slotId, state);
  if (state.cash < cost) {
    simAudio.warn();
    return state;
  }
  simAudio.contractDone();
  return evaluateTutorialProgress({
    ...state,
    cash: state.cash - cost,
    unlockedSlots: [...state.unlockedSlots, slotId],
    stats: {
      ...state.stats,
      totalExpenses: state.stats.totalExpenses + cost,
    },
    logs: [
      {
        id: state.nextId,
        timeSec: Math.floor(state.simTimeSec),
        text: `RENOVATED ${meta.zone === 'OUTDOOR' ? 'YARD ' : 'ROOM '}${meta.label}! Ready for cats.`,
        tone: 'good' as const,
      },
      ...state.logs,
    ].slice(0, 36),
    nextId: state.nextId + 1,
  });
}

export function buyYardExpansion(state: SimState): SimState {
  const cur = state.yardExpansions ?? 1;
  if (cur >= MAX_YARD_EXPANSIONS) return state;
  const cost = getNextYardExpansionCost(cur);
  if (state.cash < cost) {
    simAudio.warn();
    return state;
  }
  simAudio.contractDone();
  const nextExp = cur + 1;
  const newSlots = nextExp === 2 ? ['Y7', 'Y8'] : ['Y13', 'Y14'];
  const logMsg =
    nextExp === 2
      ? 'WEST YARD EXPANDED! Lots 07–12 added (Lots 07 & 08 paved and ready)!'
      : 'NORTH YARD EXPANDED! Lots 13–18 added (Lots 13 & 14 paved and ready)!';
  return evaluateTutorialProgress({
    ...state,
    cash: state.cash - cost,
    yardExpansions: nextExp,
    unlockedSlots: Array.from(new Set([...state.unlockedSlots, ...newSlots])),
    stats: {
      ...state.stats,
      totalExpenses: state.stats.totalExpenses + cost,
    },
    logs: [
      {
        id: state.nextId,
        timeSec: Math.floor(state.simTimeSec),
        text: logMsg,
        tone: 'good' as const,
      },
      ...state.logs,
    ].slice(0, 36),
    nextId: state.nextId + 1,
  });
}

export function buyNewFloor(state: SimState): SimState {
  if (state.floorsUnlocked >= MAX_FLOORS) return state;
  const cost = getNextFloorCost(state.floorsUnlocked);
  if (state.cash < cost) {
    simAudio.warn();
    return state;
  }
  const nextFloor = state.floorsUnlocked + 1;
  const firstRoom = `F${nextFloor}_R1`;
  const secondRoom = `F${nextFloor}_R2`;
  simAudio.contractDone();
  return evaluateTutorialProgress({
    ...state,
    cash: state.cash - cost,
    floorsUnlocked: nextFloor,
    unlockedSlots: Array.from(new Set([...state.unlockedSlots, firstRoom, secondRoom])),
    stats: {
      ...state.stats,
      totalExpenses: state.stats.totalExpenses + cost,
    },
    logs: [
      {
        id: state.nextId,
        timeSec: Math.floor(state.simTimeSec),
        text: `CONSTRUCTED FLOOR ${nextFloor}! Rooms ${nextFloor}01 & ${nextFloor}02 open + Elevator extended!`,
        tone: 'good' as const,
      },
      ...state.logs,
    ].slice(0, 36),
    nextId: state.nextId + 1,
  });
}

export function buildNodeInSlot(
  state: SimState,
  blueprintId: string,
  slotId: string
): SimState {
  const bp = BLUEPRINTS[blueprintId];
  const meta = getSlotMeta(slotId);
  if (!bp || !meta) return state;
  if (!state.unlockedSlots.includes(slotId)) {
    simAudio.warn();
    return state;
  }
  // Ensure slot isn't occupied
  if (state.nodes.some((n) => n.slotId === slotId)) {
    simAudio.warn();
    return state;
  }
  if (state.cash < bp.buildCost) {
    simAudio.warn();
    return state;
  }
  const rules = defaultRules();
  if ((bp.kind === 'IMPORTER' || bp.kind === 'SELLER') && state.activeAiTier > 0) {
    rules.aiManaged = true;
  }
  const newNode: NodeInstance = {
    id: `N${state.nextId}`,
    blueprintId,
    label: bp.name,
    slotId,
    floor: meta.floor,
    x: meta.index,
    y: meta.floor,
    level: 1,
    storedResource: bp.kind === 'WAREHOUSE' ? 'ALLOY' : undefined,
    inventory: {},
    progress: 0,
    rules,
    status: 'IDLE',
    statusDetail: 'Ready',
    utilization: 0,
    netCashPerSec: 0,
    lastFlowRate: 0,
  };
  simAudio.place();
  return evaluateTutorialProgress(
    syncAutoRoutes({
      ...state,
      cash: state.cash - bp.buildCost,
      nextId: state.nextId + 1,
      nodes: [...state.nodes, newNode],
      stats: {
        ...state.stats,
        nodesBuilt: state.stats.nodesBuilt + 1,
        totalExpenses: state.stats.totalExpenses + bp.buildCost,
      },
    })
  );
}

export function setWarehouseResource(
  state: SimState,
  nodeId: string,
  resource: ResourceId
): SimState {
  simAudio.click();
  const next: SimState = {
    ...state,
    nodes: state.nodes.map((n) =>
      n.id === nodeId ? { ...n, storedResource: resource } : n
    ),
  };
  return syncAutoRoutes(next);
}

/**
 * Free room move or swap!
 * - Moving to an empty unlocked slot of the same zone packs up the room and walks cats there.
 * - Moving to an occupied slot of the same zone makes BOTH teams pack up and swap rooms!
 * - Both rooms stay non-operational while moving.
 */
export function moveOrSwapNode(
  state: SimState,
  nodeId: string,
  targetSlotId: string
): SimState {
  const node = state.nodes.find((n) => n.id === nodeId);
  if (!node || node.moving) return state;
  if (node.slotId === targetSlotId) return state;
  if (!state.unlockedSlots.includes(targetSlotId)) {
    simAudio.warn();
    return state;
  }

  const bp = BLUEPRINTS[node.blueprintId];
  const fromMeta = getSlotMeta(node.slotId);
  const toMeta = getSlotMeta(targetSlotId);
  if (!bp || !fromMeta || !toMeta) return state;

  // Keep Indoor desks inside rooms and Outdoor silos/reactors in the yard (zone === 'BOTH' fits anywhere!)
  if (bp.zone !== 'BOTH' && bp.zone !== toMeta.zone) {
    simAudio.warn();
    return state;
  }

  const occupant = state.nodes.find((n) => n.slotId === targetSlotId);
  if (occupant?.moving) {
    simAudio.warn();
    return state;
  }
  if (occupant) {
    const occBp = BLUEPRINTS[occupant.blueprintId];
    if (occBp && occBp.zone !== 'BOTH' && occBp.zone !== fromMeta.zone) {
      simAudio.warn();
      return state;
    }
  }

  const crossFloor = fromMeta.floor !== toMeta.floor;
  const durationSec = crossFloor ? 6.0 : 4.2;
  const origSlotId = node.slotId;

  simAudio.click();

  const updatedNodes = state.nodes.map((n) => {
    if (n.id === node.id) {
      return {
        ...n,
        slotId: targetSlotId,
        floor: toMeta.floor,
        x: toMeta.index,
        y: toMeta.floor,
        status: 'MOVING' as const,
        statusDetail: `Moving to ${toMeta.label} (0%)`,
        moving: {
          fromSlotId: origSlotId,
          toSlotId: targetSlotId,
          progress: 0,
          durationSec,
        },
      };
    }
    if (occupant && n.id === occupant.id) {
      return {
        ...n,
        slotId: origSlotId,
        floor: fromMeta.floor,
        x: fromMeta.index,
        y: fromMeta.floor,
        status: 'MOVING' as const,
        statusDetail: `Moving to ${fromMeta.label} (0%)`,
        moving: {
          fromSlotId: targetSlotId,
          toSlotId: origSlotId,
          progress: 0,
          durationSec,
        },
      };
    }
    return n;
  });

  const logText = occupant
    ? `SWAPPING ROOMS: ${node.label} (${fromMeta.label}) ↔ ${occupant.label} (${toMeta.label})!`
    : `MOVING: ${node.label} packing up from ${fromMeta.label} → ${toMeta.label}!`;

  return syncAutoRoutes({
    ...state,
    nodes: updatedNodes,
    logs: [
      {
        id: state.nextId,
        timeSec: Math.floor(state.simTimeSec),
        text: logText,
        tone: 'info' as const,
      },
      ...state.logs,
    ].slice(0, 36),
    nextId: state.nextId + 1,
  });
}

export function setAllTradingDesksAi(state: SimState, enabled: boolean): SimState {
  simAudio.click();
  return {
    ...state,
    nodes: state.nodes.map((n) => {
      const bp = BLUEPRINTS[n.blueprintId];
      if (!bp || (bp.kind !== 'IMPORTER' && bp.kind !== 'SELLER')) return n;
      return {
        ...n,
        rules: {
          ...n.rules,
          aiManaged: enabled,
        },
        aiNote: enabled ? n.aiNote : undefined,
      };
    }),
  };
}

export function upgradeNode(state: SimState, nodeId: string): SimState {
  const node = state.nodes.find((n) => n.id === nodeId);
  if (!node) return state;
  const cost = getNodeUpgradeCost(node);
  if (state.cash < cost) {
    simAudio.warn();
    return state;
  }
  simAudio.upgrade();
  return evaluateTutorialProgress({
    ...state,
    cash: state.cash - cost,
    nodes: state.nodes.map((n) => (n.id === nodeId ? { ...n, level: n.level + 1 } : n)),
    stats: {
      ...state.stats,
      totalExpenses: state.stats.totalExpenses + cost,
    },
  });
}

export function deleteNode(state: SimState, nodeId: string): SimState {
  const node = state.nodes.find((n) => n.id === nodeId);
  if (!node) return state;
  const bp = BLUEPRINTS[node.blueprintId];
  const refund = bp ? Math.round(bp.buildCost * 0.5) : 0;
  simAudio.click();
  return syncAutoRoutes({
    ...state,
    cash: state.cash + refund,
    nodes: state.nodes.filter((n) => n.id !== nodeId),
    edges: state.edges.filter((e) => e.fromId !== nodeId && e.toId !== nodeId),
  });
}

export function upgradeEdge(state: SimState, edgeId: string): SimState {
  const edge = state.edges.find((e) => e.id === edgeId);
  if (!edge) return state;
  const cost = getEdgeUpgradeCost(edge);
  if (state.cash < cost) {
    simAudio.warn();
    return state;
  }
  simAudio.upgrade();
  const nextLevel = edge.level + 1;
  const hasBulk = hasUpgrade(state, 'BULK_FREIGHT');
  return {
    ...state,
    cash: state.cash - cost,
    edges: state.edges.map((e) =>
      e.id === edgeId
        ? { ...e, level: nextLevel, capacityPerSec: getEdgeCapacity(nextLevel, hasBulk) }
        : e
    ),
  };
}

export function setEdgePriority(
  state: SimState,
  edgeId: string,
  priority: EdgePriority
): SimState {
  simAudio.click();
  return {
    ...state,
    edges: state.edges.map((e) => (e.id === edgeId ? { ...e, priority } : e)),
  };
}

export function deleteEdge(state: SimState, edgeId: string): SimState {
  simAudio.click();
  return {
    ...state,
    edges: state.edges.filter((e) => e.id !== edgeId),
  };
}

export function updateNodeRules(
  state: SimState,
  nodeId: string,
  patch: Partial<AutomationRules>
): SimState {
  return evaluateTutorialProgress({
    ...state,
    nodes: state.nodes.map((n) =>
      n.id === nodeId ? { ...n, rules: { ...n.rules, ...patch } } : n
    ),
  });
}

export function acceptContract(state: SimState, contractId: string): SimState {
  simAudio.click();
  return evaluateTutorialProgress({
    ...state,
    contracts: state.contracts.map((c) =>
      c.id === contractId ? { ...c, accepted: true } : c
    ),
  });
}

export function unlockTechStage(state: SimState, techId: TechStageId): SimState {
  const def = TECH_STAGES.find((t) => t.id === techId);
  if (!def || hasTech(state, techId)) return state;
  if (def.requires && !hasTech(state, def.requires)) {
    simAudio.warn();
    return state;
  }
  if (state.cash < def.cost) {
    simAudio.warn();
    return state;
  }
  simAudio.contractDone();
  const nextTechs = [...state.unlockedTechs, techId];
  return evaluateTutorialProgress({
    ...state,
    cash: state.cash - def.cost,
    unlockedTechs: nextTechs,
    stats: {
      ...state.stats,
      totalExpenses: state.stats.totalExpenses + def.cost,
    },
    logs: [
      {
        id: state.nextId,
        timeSec: Math.floor(state.simTimeSec),
        text: `RESEARCHED ${def.name}: ${def.unlocksSummary}!`,
        tone: 'good' as const,
      },
      ...state.logs,
    ].slice(0, 36),
    nextId: state.nextId + 1,
  });
}

export function buyUpgrade(state: SimState, upgradeId: UpgradeId): SimState {
  const def = UPGRADES.find((u) => u.id === upgradeId);
  if (!def || hasUpgrade(state, upgradeId) || state.cash < def.cost) {
    simAudio.warn();
    return state;
  }
  simAudio.contractDone();
  const nextUpgrades = [...state.upgrades, upgradeId];
  const hasBulk = nextUpgrades.includes('BULK_FREIGHT');
  return {
    ...state,
    cash: state.cash - def.cost,
    upgrades: nextUpgrades,
    edges:
      upgradeId === 'BULK_FREIGHT'
        ? state.edges.map((e) => ({
            ...e,
            capacityPerSec: getEdgeCapacity(e.level, hasBulk),
          }))
        : state.edges,
    stats: {
      ...state.stats,
      totalExpenses: state.stats.totalExpenses + def.cost,
    },
    logs: [
      {
        id: state.nextId,
        timeSec: Math.floor(state.simTimeSec),
        text: `OFFICE UPGRADE: ${def.name}`,
        tone: 'good' as const,
      },
      ...state.logs,
    ].slice(0, 36),
    nextId: state.nextId + 1,
  };
}

export function takeEmergencyLoan(state: SimState): SimState {
  const amount = hasUpgrade(state, 'CREDIT_PRIME') ? 1500 : 500;
  const rateStr = hasUpgrade(state, 'CREDIT_PRIME') ? '0.15%/s' : '0.3%/s';
  simAudio.click();
  return {
    ...state,
    cash: state.cash + amount,
    debt: state.debt + amount,
    logs: [
      {
        id: state.nextId,
        timeSec: Math.floor(state.simTimeSec),
        text: `CREDIT DRAWN: +$${amount} (${rateStr} interest)`,
        tone: 'warn' as const,
      },
      ...state.logs,
    ].slice(0, 36),
    nextId: state.nextId + 1,
  };
}

export function repayDebt(state: SimState): SimState {
  if (state.debt <= 0 || state.cash <= 0) return state;
  const pay = Math.min(state.debt, Math.floor(state.cash));
  if (pay <= 0) return state;
  simAudio.upgrade();
  return {
    ...state,
    cash: state.cash - pay,
    debt: state.debt - pay,
  };
}

// --- Interactive Tutorial & Contextual Unlock Coach ---

export function evaluateTutorialProgress(state: SimState, playSound = true): SimState {
  const tut = state.tutorial ?? createTutorialState(false);
  let active = tut.active;
  let step: TutorialStepId = tut.step;
  const dismissed = tut.dismissed;
  const showUnlockGuides = tut.showUnlockGuides ?? true;
  const seenGuides = [...(tut.seenGuides ?? [])];
  const pendingGuides = [...(tut.pendingGuides ?? [])];
  let changed = false;
  let completedNow = false;
  let stepAdvanced = false;
  let nextContracts = state.contracts;
  let nextId = state.nextId;

  // 1) Advance onboarding steps reactively as the player completes them
  if (active && !dismissed && step !== 'COMPLETE') {
    for (let guard = 0; guard < TUTORIAL_STEPS.length; guard++) {
      const def = TUTORIAL_STEPS.find((d) => d.id === step);
      if (!def) break;
      const done = def.isComplete(state);
      if (!done) break;

      const idx = TUTORIAL_STEP_ORDER.indexOf(step);
      const nextStep = TUTORIAL_STEP_ORDER[idx + 1] ?? 'COMPLETE';

      // For slider steps (Max Buy / Min Sell), let the player play with the slider and click Next,
      // UNLESS they already completed a subsequent step on their own!
      if (def.confirmToAdvance && nextStep !== 'COMPLETE') {
        const nextDef = TUTORIAL_STEPS.find((d) => d.id === nextStep);
        if (!nextDef || !nextDef.isComplete(state)) {
          break;
        }
      }

      step = nextStep;
      changed = true;
      stepAdvanced = true;
      if (step === 'COMPLETE') {
        active = false;
        completedNow = true;
        break;
      }
    }

    // Guarantee a fresh Alloy contract is on the board when on ACCEPT_CONTRACT
    if (step === 'ACCEPT_CONTRACT') {
      const hasOpenAlloy = nextContracts.some(
        (c) => !c.accepted && c.resource === 'ALLOY' && c.remainingSec > 25
      );
      if (!hasOpenAlloy) {
        const fresh = spawnContract({ ...state, nextId });
        fresh.resource = 'ALLOY';
        fresh.requiredQty = 14;
        fresh.pricePerUnit = Number((RESOURCES.ALLOY.basePrice * 1.28).toFixed(2));
        fresh.bonusCash = Math.round(14 * RESOURCES.ALLOY.basePrice * 0.4);
        fresh.penaltyCash = Math.round(14 * RESOURCES.ALLOY.basePrice * 0.2);
        fresh.remainingSec = 130;
        fresh.totalSec = 130;
        nextContracts = [fresh, ...nextContracts].slice(0, 4);
        nextId += 1;
        changed = true;
      }
    }
  }

  // 2) Queue contextual guides whenever new features / tech stages unlock!
  if (showUnlockGuides) {
    const queueGuide = (id: UnlockGuideId) => {
      if (!seenGuides.includes(id) && !pendingGuides.includes(id)) {
        pendingGuides.push(id);
        changed = true;
      }
    };

    const onboardingFinished = !active || dismissed || step === 'COMPLETE';

    // Tech stage unlock guides (fire immediately upon researching each stage!)
    if (hasTech(state, 'TECH_SILICON')) {
      if (!seenGuides.includes('GUIDE_FIRST_RESEARCH')) {
        seenGuides.push('GUIDE_FIRST_RESEARCH');
        const idx = pendingGuides.indexOf('GUIDE_FIRST_RESEARCH');
        if (idx >= 0) pendingGuides.splice(idx, 1);
        changed = true;
      }
      queueGuide('GUIDE_TECH_SILICON');
    }
    if (hasTech(state, 'TECH_POLYMER')) queueGuide('GUIDE_TECH_POLYMER');
    if (hasTech(state, 'TECH_COMPUTERS')) queueGuide('GUIDE_TECH_COMPUTERS');
    if (hasTech(state, 'TECH_QUANT_AI')) queueGuide('GUIDE_TECH_QUANT_AI');
    if (hasTech(state, 'TECH_DATACENTER')) queueGuide('GUIDE_TECH_DATACENTER');

    // First Catbox Storage built
    if (state.nodes.some((n) => n.blueprintId === 'WAREHOUSE')) {
      queueGuide('GUIDE_WAREHOUSE');
    }

    if (onboardingFinished) {
      // First time player can afford Stage 1 Tech
      if (!hasTech(state, 'TECH_SILICON') && state.cash >= 350 && state.nodes.length >= 4) {
        queueGuide('GUIDE_FIRST_RESEARCH');
      }

      // First live Market Shock
      if (state.activeShock) {
        queueGuide('GUIDE_MARKET_SHOCK');
      }

      // Multi-floor expansion becomes available
      const floor1Rooms = state.unlockedSlots.filter((s) => s.startsWith('F1_R')).length;
      if (state.floorsUnlocked > 1 || hasTech(state, 'TECH_SILICON') || floor1Rooms >= 4) {
        queueGuide('GUIDE_FLOOR_EXPANSION');
      }

      // West Yard 12-lot expansion becomes available
      const yardLots = state.unlockedSlots.filter((s) => s.startsWith('Y')).length;
      if (
        (state.yardExpansions ?? 1) < MAX_YARD_EXPANSIONS &&
        (hasTech(state, 'TECH_SILICON') || yardLots >= 4)
      ) {
        queueGuide('GUIDE_YARD_EXPANSION');
      }
    }
  }

  if (!changed) return state;

  if (playSound) {
    if (completedNow) simAudio.contractDone();
    else if (stepAdvanced) simAudio.upgrade();
  }

  const nextLogs = completedNow
    ? [
        {
          id: nextId++,
          timeSec: Math.floor(state.simTimeSec),
          text: 'TUTORIAL COMPLETE! Coach Whiskers will pop in with tips whenever new tech or expansions unlock.',
          tone: 'good' as const,
        },
        ...state.logs,
      ].slice(0, 36)
    : state.logs;

  return {
    ...state,
    contracts: nextContracts,
    logs: nextLogs,
    nextId,
    tutorial: {
      active,
      step,
      dismissed,
      showUnlockGuides,
      seenGuides,
      pendingGuides,
    },
  };
}

export function advanceTutorialStep(state: SimState): SimState {
  const tut = state.tutorial;
  if (!tut || !tut.active || tut.step === 'COMPLETE') return state;
  const idx = TUTORIAL_STEP_ORDER.indexOf(tut.step);
  const nextStep = TUTORIAL_STEP_ORDER[idx + 1] ?? 'COMPLETE';
  const done = nextStep === 'COMPLETE';
  if (done) simAudio.contractDone();
  else simAudio.upgrade();

  const updated: SimState = {
    ...state,
    tutorial: {
      ...tut,
      active: !done,
      step: nextStep,
    },
    logs: done
      ? [
          {
            id: state.nextId,
            timeSec: Math.floor(state.simTimeSec),
            text: 'TUTORIAL COMPLETE! Coach Whiskers will pop in whenever new tech or expansions unlock.',
            tone: 'good' as const,
          },
          ...state.logs,
        ].slice(0, 36)
      : state.logs,
    nextId: done ? state.nextId + 1 : state.nextId,
  };
  return evaluateTutorialProgress(updated, false);
}

export function dismissTutorial(state: SimState): SimState {
  simAudio.click();
  return evaluateTutorialProgress(
    {
      ...state,
      tutorial: {
        ...state.tutorial,
        active: false,
        dismissed: true,
      },
    },
    false
  );
}

export function restartTutorial(state: SimState): SimState {
  simAudio.click();
  // Jump right to the first incomplete setup step (or Step 1 if everything is already done)
  const firstIncomplete =
    TUTORIAL_STEPS.find((s) => !s.isComplete(state))?.id ?? 'BUILD_ORE';
  return {
    ...state,
    tutorial: {
      ...state.tutorial,
      active: true,
      dismissed: false,
      step: firstIncomplete,
    },
  };
}

export function acknowledgeUnlockGuide(state: SimState, guideId: UnlockGuideId): SimState {
  simAudio.click();
  const seen = state.tutorial.seenGuides.includes(guideId)
    ? state.tutorial.seenGuides
    : [...state.tutorial.seenGuides, guideId];
  return {
    ...state,
    tutorial: {
      ...state.tutorial,
      seenGuides: seen,
      pendingGuides: state.tutorial.pendingGuides.filter((id) => id !== guideId),
    },
  };
}

export function dismissAllUnlockGuides(state: SimState): SimState {
  simAudio.click();
  const seen = Array.from(
    new Set([...state.tutorial.seenGuides, ...state.tutorial.pendingGuides])
  );
  return {
    ...state,
    tutorial: {
      ...state.tutorial,
      seenGuides: seen,
      pendingGuides: [],
    },
  };
}

export function toggleUnlockGuides(state: SimState, enabled: boolean): SimState {
  simAudio.click();
  return {
    ...state,
    tutorial: {
      ...state.tutorial,
      showUnlockGuides: enabled,
      pendingGuides: enabled ? state.tutorial.pendingGuides : [],
    },
  };
}
