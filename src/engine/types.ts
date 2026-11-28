export type ResourceId =
  | 'ORE'
  | 'ENERGY'
  | 'SILICON'
  | 'POLYMER'
  | 'ALLOY'
  | 'WAFER'
  | 'CASING'
  | 'COMPOSITE'
  | 'CHIP'
  | 'CIRCUIT'
  | 'BATTERY'
  | 'COMPUTER'
  | 'DRONE'
  | 'SERVER_RACK'
  | 'QUANTUM'
  | 'AI_CORE';

export type TechStageId =
  | 'TECH_SILICON'
  | 'TECH_POLYMER'
  | 'TECH_COMPUTERS'
  | 'TECH_QUANT_AI'
  | 'TECH_DATACENTER';

export interface TechStageDef {
  id: TechStageId;
  order: number;
  name: string;
  cost: number;
  requires?: TechStageId;
  unlocksSummary: string;
  description: string;
}

export interface ResourceDef {
  id: ResourceId;
  name: string;
  short: string;
  color: string;
  tier: 0 | 1 | 2 | 3 | 4;
  requiredTech?: TechStageId;
  basePrice: number;
  minPrice: number;
  maxPrice: number;
  volatility: number;
  elasticity: number;
}

export type NodeKind =
  | 'IMPORTER'
  | 'GENERATOR'
  | 'PROCESSOR'
  | 'WAREHOUSE'
  | 'SELLER'
  | 'AI_HUB';

export type StationZone = 'INDOOR' | 'OUTDOOR' | 'BOTH';

export type CatBreed =
  | 'GINGER'
  | 'TUXEDO'
  | 'CALICO'
  | 'SIAMESE'
  | 'RAGDOLL'
  | 'PERSIAN'
  | 'VOID'
  | 'TABBY';

export type NodeStatus =
  | 'OPTIMAL'
  | 'STARVED_INPUT'
  | 'BLOCKED_OUTPUT'
  | 'NO_CASH'
  | 'RULE_PAUSED'
  | 'MOVING'
  | 'IDLE';

export interface Recipe {
  inputs: Partial<Record<ResourceId, number>>;
  output: ResourceId;
  outputQty: number;
  cycleSeconds: number;
  operatingCostPerSec: number;
}

export interface NodeBlueprint {
  id: string;
  name: string;
  catTitle: string;
  catBreed: CatBreed;
  zone: StationZone;
  kind: NodeKind;
  /** Pipeline stage for super clear UI grouping: 1=Supply/Buffer, 2=Craft/Fab, 3=Sell, 4=AI */
  pipelineStage: 1 | 2 | 3 | 4;
  tier: 0 | 1 | 2 | 3 | 4;
  requiredTech?: TechStageId;
  color: string;
  buildCost: number;
  upgradeBaseCost: number;
  resource?: ResourceId;
  baseRate?: number;
  operatingCostPerSec?: number;
  aiTier?: 1 | 2;
  aiFuelDurationSec?: number;
  recipe?: Recipe;
  storageCapacity: number;
  holdingFeePerUnitSec?: number;
}

export interface AutomationRules {
  enabled: boolean;
  maxBuyPrice: number | null;
  minSellPrice: number | null;
  minMargin: number | null;
  contractPriority: boolean;
  overclock: number;
  aiManaged: boolean;
}

export interface NodeMoveState {
  fromSlotId: string;
  toSlotId: string;
  progress: number; // 0..1
  durationSec: number;
}

export interface NodeInstance {
  id: string;
  blueprintId: string;
  label: string;
  slotId: string;
  floor: number;
  x: number;
  y: number;
  level: number;
  /** For WAREHOUSE: which commodity this storage unit buffers & routes as intermediary */
  storedResource?: ResourceId | null;
  /** Non-null while cats are carrying boxes & moving rooms (non-operational!) */
  moving?: NodeMoveState | null;
  inventory: Partial<Record<ResourceId, number>>;
  progress: number;
  rules: AutomationRules;
  status: NodeStatus;
  statusDetail: string;
  aiNote?: string;
  utilization: number;
  netCashPerSec: number;
  lastFlowRate: number;
}

export type EdgePriority = 1 | 2 | 3;

export interface Edge {
  id: string;
  fromId: string;
  toId: string;
  resource: ResourceId;
  capacityPerSec: number;
  level: number;
  priority: EdgePriority;
  currentFlowPerSec: number;
  congested: boolean;
}

export interface MarketCommodityState {
  id: ResourceId;
  price: number;
  history: number[];
  demandPressure: number;
  trend: number;
}

export interface MarketShock {
  id: string;
  title: string;
  description: string;
  resource: ResourceId;
  priceMultiplier: number;
  remainingSec: number;
  totalSec: number;
}

export interface Contract {
  id: string;
  client: string;
  resource: ResourceId;
  requiredQty: number;
  deliveredQty: number;
  pricePerUnit: number;
  bonusCash: number;
  penaltyCash: number;
  remainingSec: number;
  totalSec: number;
  accepted: boolean;
}

export type UpgradeId =
  | 'BULK_FREIGHT'
  | 'ALGO_TRADING'
  | 'LEAN_OPS'
  | 'INSIDER_FORECAST'
  | 'CONTRACT_DESK'
  | 'CREDIT_PRIME'
  | 'OFFICE_WING_1'
  | 'OFFICE_WING_2';

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  cost: number;
  requiredTech?: TechStageId;
  description: string;
}

export interface MilestoneDef {
  id: string;
  title: string;
  description: string;
  rewardCash: number;
  check: (state: SimState) => boolean;
}

export interface TelemetryPoint {
  timeSec: number;
  cash: number;
  netPerSec: number;
}

export interface SessionStats {
  sessionStartMs: number;
  elapsedSimSec: number;
  peakCashPerSec: number;
  peakCash: number;
  contractsCompleted: number;
  contractsFailed: number;
  totalRevenue: number;
  totalExpenses: number;
  nodesBuilt: number;
}

export type TutorialStepId =
  | 'BUILD_ORE'
  | 'BUILD_ENERGY'
  | 'BUILD_SMELTER'
  | 'BUILD_SELLER'
  | 'SET_MAX_BUY'
  | 'SET_MIN_SELL'
  | 'ACCEPT_CONTRACT'
  | 'UPGRADE_STATION'
  | 'COMPLETE';

export type UnlockGuideId =
  | 'GUIDE_FIRST_RESEARCH'
  | 'GUIDE_MARKET_SHOCK'
  | 'GUIDE_WAREHOUSE'
  | 'GUIDE_FLOOR_EXPANSION'
  | 'GUIDE_YARD_EXPANSION'
  | 'GUIDE_TECH_SILICON'
  | 'GUIDE_TECH_POLYMER'
  | 'GUIDE_TECH_COMPUTERS'
  | 'GUIDE_TECH_QUANT_AI'
  | 'GUIDE_TECH_DATACENTER';

export interface TutorialState {
  active: boolean;
  step: TutorialStepId;
  dismissed: boolean;
  showUnlockGuides: boolean;
  seenGuides: UnlockGuideId[];
  pendingGuides: UnlockGuideId[];
}

export interface SimState {
  version: number;
  tick: number;
  simTimeSec: number;
  speed: 0 | 1 | 2 | 4;
  cash: number;
  debt: number;
  netCashPerSec: number;
  activeAiTier: 0 | 1 | 2;
  floorsUnlocked: number;
  /** 1 = 6 outdoor lots (LOT 01-06), 2 = 12 outdoor lots (LOT 01-12) */
  yardExpansions: number;
  unlockedSlots: string[];
  /** Progressively researched tech stages (empty at start = ultra clean Alloy starter!) */
  unlockedTechs: TechStageId[];
  nodes: NodeInstance[];
  edges: Edge[];
  market: Record<ResourceId, MarketCommodityState>;
  activeShock: MarketShock | null;
  upcomingShock: MarketShock | null;
  nextShockInSec: number;
  contracts: Contract[];
  nextContractInSec: number;
  upgrades: UpgradeId[];
  completedMilestones: string[];
  telemetry: TelemetryPoint[];
  stats: SessionStats;
  logs: { id: number; timeSec: number; text: string; tone: 'info' | 'good' | 'warn' | 'bad' }[];
  tutorial: TutorialState;
  nextId: number;
}
