import { SimState, TutorialStepId, UnlockGuideId } from '../engine/types';
import { BLUEPRINTS } from './marginConfig';

export interface TutorialStepDef {
  id: Exclude<TutorialStepId, 'COMPLETE'>;
  stepNum: number;
  title: string;
  body: string;
  tip?: string;
  actionLabel: string;
  /** If true, once completed the player gets a green "Continue" button so they can test sliders before advancing */
  confirmToAdvance?: boolean;
  confirmPrompt?: string;
  /** Highlight targets for visual beacons across 3D view, Inspector, and Sidebars */
  highlightBlueprintId?: string;
  highlightIndoorTab?: 'CRAFT' | 'SELL' | 'STORE' | 'AI';
  highlightRule?: 'MAX_BUY' | 'MIN_SELL' | 'UPGRADE';
  highlightContracts?: boolean;
  isComplete: (state: SimState) => boolean;
}

export const TUTORIAL_STEPS: TutorialStepDef[] = [
  {
    id: 'BUILD_ORE',
    stepNum: 1,
    title: 'Import Raw Ore in the Yard',
    body: 'Every supply chain starts in the Outdoor Yard. Click LOT 01 (+ BUILD) on the concrete yard pad, then build an Ore Loading Dock ($90).',
    tip: 'Importers buy raw materials at the live market price on the left ticker.',
    actionLabel: 'Select LOT 01',
    highlightBlueprintId: 'IMP_ORE',
    isComplete: (s) => s.nodes.some((n) => n.blueprintId === 'IMP_ORE'),
  },
  {
    id: 'BUILD_ENERGY',
    stepNum: 2,
    title: 'Add Grid Power to the Yard',
    body: 'Your forge also needs electricity. Click LOT 02 (+ BUILD) in the yard and place a Grid Power Sub ($85).',
    tip: 'Later in Stage 1 you can build a Micro-Reactor to generate fixed-cost power!',
    actionLabel: 'Select LOT 02',
    highlightBlueprintId: 'IMP_ENERGY',
    isComplete: (s) => s.nodes.some((n) => n.blueprintId === 'IMP_ENERGY'),
  },
  {
    id: 'BUILD_SMELTER',
    stepNum: 3,
    title: 'Build an Alloy Forge Inside',
    body: 'Now move indoors! Click Room 101 (+ BUILD), stay on the 2·CRAFT tab, and build an Alloy Forge Desk ($150).',
    tip: 'Courier cats auto-route Ore & Power straight from the yard into Room 101!',
    actionLabel: 'Select Room 101',
    highlightBlueprintId: 'PROC_SMELTER',
    highlightIndoorTab: 'CRAFT',
    isComplete: (s) => s.nodes.some((n) => n.blueprintId === 'PROC_SMELTER'),
  },
  {
    id: 'BUILD_SELLER',
    stepNum: 4,
    title: 'Open an Alloy Sales Desk',
    body: 'Time to make money! Click Room 102 (+ BUILD), switch to the 3·SELL tab, and build an Alloy Sales Desk ($110).',
    tip: 'Watch your courier cats carry Refined Alloy from Room 101 to Room 102!',
    actionLabel: 'Select Room 102',
    highlightBlueprintId: 'SELL_ALLOY',
    highlightIndoorTab: 'SELL',
    isComplete: (s) => s.nodes.some((n) => n.blueprintId === 'SELL_ALLOY'),
  },
  {
    id: 'SET_MAX_BUY',
    stepNum: 5,
    title: 'Set a Max Buy Price Cap',
    body: 'Raw material prices swing up and down! Select your Ore Loading Dock and check "Max Buy" in the right Inspector, then adjust the slider.',
    tip: 'When spot ORE rises above your cap, cats pause buying so you avoid overpriced spikes. Keep it near or slightly above Base ($4.00) for steady flow.',
    actionLabel: 'Select Ore Dock',
    confirmToAdvance: true,
    confirmPrompt: 'Max Buy is active! Try sliding the cap to see how it works, then click Next.',
    highlightRule: 'MAX_BUY',
    isComplete: (s) =>
      s.nodes.some(
        (n) => BLUEPRINTS[n.blueprintId]?.kind === 'IMPORTER' && n.rules.maxBuyPrice !== null
      ),
  },
  {
    id: 'SET_MIN_SELL',
    stepNum: 6,
    title: 'Set a Min Sell Price Floor',
    body: 'Protect your profit margins! Select your Alloy Sales Desk and check "Min Sell" in the Inspector to set a minimum spot selling price.',
    tip: 'Sales cats hold spot sales during price dips and dump when Alloy rebounds — and they STILL fulfill Client Contracts anytime!',
    actionLabel: 'Select Sales Desk',
    confirmToAdvance: true,
    confirmPrompt: 'Min Sell is active! Adjust your price floor (around $16–$19 works well), then click Next.',
    highlightRule: 'MIN_SELL',
    isComplete: (s) =>
      s.nodes.some(
        (n) => BLUEPRINTS[n.blueprintId]?.kind === 'SELLER' && n.rules.minSellPrice !== null
      ),
  },
  {
    id: 'ACCEPT_CONTRACT',
    stepNum: 7,
    title: 'Accept a Client Contract',
    body: 'Check the Client Contracts Board on the bottom-right. Click ACCEPT ORDER on an Alloy order to ship at a premium rate plus a cash bonus!',
    tip: 'Contracts bypass Min Sell floors and auto-fill from your Sales Desk. Watch the timer — missed contracts charge a penalty!',
    actionLabel: 'Highlight Contracts',
    highlightContracts: true,
    isComplete: (s) => s.contracts.some((c) => c.accepted) || s.stats.contractsCompleted >= 1,
  },
  {
    id: 'UPGRADE_STATION',
    stepNum: 8,
    title: 'Hire More Cats (Upgrade a Desk)',
    body: 'Select your Alloy Forge or Sales Desk and click UPGRADE Lv.2 in the Inspector to hire another cat and boost output +45%!',
    tip: 'Upgrading helps finish contracts faster and builds cash toward Stage 1 Research ($350) on the top-left!',
    actionLabel: 'Select Forge Desk',
    highlightRule: 'UPGRADE',
    isComplete: (s) => s.nodes.some((n) => n.level >= 2),
  },
];

export const TUTORIAL_STEP_ORDER: TutorialStepId[] = [
  'BUILD_ORE',
  'BUILD_ENERGY',
  'BUILD_SMELTER',
  'BUILD_SELLER',
  'SET_MAX_BUY',
  'SET_MIN_SELL',
  'ACCEPT_CONTRACT',
  'UPGRADE_STATION',
  'COMPLETE',
];

export interface UnlockGuideDef {
  id: UnlockGuideId;
  badge: string;
  title: string;
  summary: string;
  bullets: string[];
  highlightTarget?: 'NEXT_TECH' | 'FLOOR_BUY' | 'YARD_BUY' | 'MARKET_BANNER';
  /** Order shown in the Playbook modal */
  playbookOrder: number;
}

export const UNLOCK_GUIDES: Record<UnlockGuideId, UnlockGuideDef> = {
  GUIDE_FIRST_RESEARCH: {
    id: 'GUIDE_FIRST_RESEARCH',
    badge: 'RESEARCH READY',
    title: 'Unlock Stage 1 Tech ($350)!',
    summary:
      'You have enough cash to research Stage 1: Silicon & Microchips! Click UNLOCK ($350) in the top-left Next Research box (or open 🔬 RESEARCH in the top bar).',
    bullets: [
      'Tech Stages progressively unlock higher-margin product lines & office upgrades.',
      'Check the 🔬 RESEARCH window anytime for Office Perks & Milestone bonuses.',
    ],
    highlightTarget: 'NEXT_TECH',
    playbookOrder: 1,
  },
  GUIDE_MARKET_SHOCK: {
    id: 'GUIDE_MARKET_SHOCK',
    badge: 'MARKET EVENT',
    title: 'Market Shock Incoming!',
    summary:
      'A temporary Market Shock just hit the top ticker! Prices swing sharply for ~30 seconds — huge opportunity if you react.',
    bullets: [
      'Crash (-40% to -45%): Raise Max Buy or build Catbox Storage (📦BOX) to hoard cheap raw goods.',
      'Spike (+55% to +80%): Lower Max Buy on inputs, or dump stockpiled outputs at your Sales Desk!',
      'Buy "Catnip News Wire" in 🔬 RESEARCH to forecast shocks before they hit.',
    ],
    highlightTarget: 'MARKET_BANNER',
    playbookOrder: 2,
  },
  GUIDE_WAREHOUSE: {
    id: 'GUIDE_WAREHOUSE',
    badge: 'STORAGE HUB',
    title: 'Using Catbox Storage Buffers',
    summary:
      'Catbox Storage can be built indoors (📦BOX tab) or outdoors and acts as an automatic intermediary buffer hub.',
    bullets: [
      'Select your Catbox Storage and choose which commodity to store in the Inspector.',
      'Producers deliver to Storage first, and all desks needing that item pull from Storage automatically.',
      'Pair with Max Buy / Min Sell to stockpile dips and ride out Market Shocks!',
    ],
    playbookOrder: 3,
  },
  GUIDE_FLOOR_EXPANSION: {
    id: 'GUIDE_FLOOR_EXPANSION',
    badge: 'TOWER EXPANSION',
    title: 'Multi-Floor Tower Unlocked!',
    summary:
      'You can now construct additional floors (up to 15 floors!) using + BUILD FLOOR in the left Tower panel.',
    bullets: [
      'Each new floor adds 6 more office rooms and extends the Glass Elevator automatically.',
      'Courier cats ride the elevator seamlessly between floors, and you can Move/Swap rooms across floors for free!',
      'Use ALL FLOORS on the left to watch your whole tower run at once.',
    ],
    highlightTarget: 'FLOOR_BUY',
    playbookOrder: 4,
  },
  GUIDE_YARD_EXPANSION: {
    id: 'GUIDE_YARD_EXPANSION',
    badge: 'YARD EXPANSION',
    title: 'West Yard Annex Available (+6 Lots)',
    summary:
      'Running tight on outdoor space? Click + EXPAND WEST YARD ($1,100) in the left Tower panel to double your outdoor yard to 12 lots (LOT 07–LOT 12)!',
    bullets: [
      'Expanding immediately paves LOT 07 & LOT 08 ready for building, with LOT 09–LOT 12 unlockable as needed.',
      'Great for extra raw importers, Micro-Reactors, Energy Trading Desks, or outdoor Catbox Storage.',
    ],
    highlightTarget: 'YARD_BUY',
    playbookOrder: 5,
  },
  GUIDE_TECH_SILICON: {
    id: 'GUIDE_TECH_SILICON',
    badge: 'STAGE 1 UNLOCKED',
    title: 'Silicon, Wafers & Microchips',
    summary:
      'Stage 1 opens your first two-tier electronics chain plus independent yard power!',
    bullets: [
      'Yard: Build Silicon Yard Bay (SIL) — and optional Yard Micro-Reactor ($650) for fixed-cost brownout-proof power.',
      'Craft chain: Wafer Slicer Desk (2 SIL + 1 NRG → WFR) → Microchip Fab Desk (2 WFR + 1 NRG → CHP).',
      'Sell Wafers early or share them with Microchips (same-priority desks split supplies proportionally — click any courier cat to set HIGH or OVERFLOW priority!).',
    ],
    playbookOrder: 6,
  },
  GUIDE_TECH_POLYMER: {
    id: 'GUIDE_TECH_POLYMER',
    badge: 'STAGE 2 UNLOCKED',
    title: 'Polymers, Boards & Batteries',
    summary:
      'Stage 2 adds component assembly — building the parts you will need for PCs & Drones.',
    bullets: [
      'Yard: Add a Polymer Tank Bay (PLY) to supply plastic & composite desks.',
      'Craft: Chassis Mold Bench (PLY + ORE), Carbon Lab (PLY + NRG), Battery Cell Desk (ALY + PLY + NRG), and Logic Board Bench (CHP + ALY).',
      'Tip: Use Catnip Overclock & "Pause if Margin <" in Craft inspectors, and Move/Swap Rooms (free) to tidy up your floors.',
    ],
    playbookOrder: 7,
  },
  GUIDE_TECH_COMPUTERS: {
    id: 'GUIDE_TECH_COMPUTERS',
    badge: 'STAGE 3 UNLOCKED',
    title: 'CatBook PCs & Courier Drones',
    summary:
      'Stage 3 combines your Tier 2 components into flagship consumer hardware!',
    bullets: [
      'CatBook PC Desk (PCB + CSG + BAT → PC) — high-profit flagship AND future fuel for Stage 4 AI!',
      'Drone Studio Desk (PCB + BAT + CMP → DRN) — massive payout on Client Contracts.',
      'Tip: Drop a Catbox Storage on Logic Boards (PCB) or Batteries (BAT) to smooth multi-desk demand.',
    ],
    playbookOrder: 8,
  },
  GUIDE_TECH_QUANT_AI: {
    id: 'GUIDE_TECH_QUANT_AI',
    badge: 'STAGE 4 UNLOCKED',
    title: 'Quant Cat AI Autopilot!',
    summary:
      'You unlocked the ⚡AI room tab! Let Quant Cat dynamically tune Buy & Sell price limits for you.',
    bullets: [
      'Click any empty indoor room → open the new ⚡AI tab → build a Quant AI Desk (T1).',
      'Keep it fueled with CatBook PCs (courier cats auto-prioritize AI Hubs first!).',
      'Click AUTO-AI ALL DESKS inside the Quant AI inspector (or toggle AI Auto-Price per desk) to auto-tune Buy/Sell limits using prices, Storage fullness, factory demand, and active Contracts!',
    ],
    playbookOrder: 9,
  },
  GUIDE_TECH_DATACENTER: {
    id: 'GUIDE_TECH_DATACENTER',
    badge: 'STAGE 5 UNLOCKED',
    title: 'Datacenter, Quantum & Oracle AI',
    summary:
      'Welcome to endgame Paw Street! Build mega-margin Datacenter hardware and unlock Shock-Predicting Oracle AI.',
    bullets: [
      'Chain: Server Rack Suite (2 PC + CMP + 2 NRG) → Quantum Cryo Lab (SRV + DRN) → Neural AI Suite (QTM + PC + 2 NRG → AIC).',
      'Build the Oracle AI Core (T2) from the ⚡AI tab and fuel it with Oracle AI Cores (AIC).',
      'Oracle T2 predicts upcoming Market Shocks automatically — pre-buying cheap inputs, hoarding before spikes, and dumping before crashes!',
    ],
    playbookOrder: 10,
  },
};

export const UNLOCK_GUIDE_LIST: UnlockGuideDef[] = Object.values(UNLOCK_GUIDES).sort(
  (a, b) => a.playbookOrder - b.playbookOrder
);
