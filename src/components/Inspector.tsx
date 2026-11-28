import React, { useMemo, useState } from 'react';
import {
  AutomationRules,
  Edge,
  EdgePriority,
  NodeBlueprint,
  NodeInstance,
  ResourceId,
  SimState,
} from '../engine/types';
import { BLUEPRINT_LIST, BLUEPRINTS, RESOURCE_LIST, RESOURCES } from '../game/marginConfig';
import {
  computeProcessorUnitMargin,
  getEdgeUpgradeCost,
  getNodeStorageCap,
  getNodeUpgradeCost,
  getSlotMeta,
  getSlotUnlockCost,
  getVisibleCatCount,
  hasTech,
  isBlueprintUnlocked,
  isResourceUnlocked,
} from '../engine/sim';

export interface InspectorTutorialHighlight {
  blueprintId?: string;
  indoorTab?: 'CRAFT' | 'SELL' | 'STORE' | 'AI';
  rule?: 'MAX_BUY' | 'MIN_SELL' | 'UPGRADE';
}

interface InspectorProps {
  state: SimState;
  selectedNode: NodeInstance | null;
  selectedSlotId: string | null;
  selectedEdge: Edge | null;
  tutorialHighlight?: InspectorTutorialHighlight | null;
  onUnlockSlot: (slotId: string) => void;
  onBuildInSlot: (blueprintId: string, slotId: string) => void;
  onUpgradeNode: (id: string) => void;
  onStartMoveNode: (id: string) => void;
  onDeleteNode: (id: string) => void;
  onSelectEdge: (edgeId: string) => void;
  onUpdateRules: (id: string, patch: Partial<AutomationRules>) => void;
  onSetWarehouseResource: (id: string, res: ResourceId) => void;
  onSetAllTradingAi: (enabled: boolean) => void;
  onUpgradeEdge: (id: string) => void;
  onSetEdgePriority: (id: string, priority: EdgePriority) => void;
  onOpenCouriersModal: () => void;
}

type IndoorTab = 'CRAFT' | 'SELL' | 'STORE' | 'AI';

const TIER_LABELS: Record<number, string> = {
  1: 'TIER 1 · BASIC PARTS',
  2: 'TIER 2 · ELECTRONICS',
  3: 'TIER 3 · PCs & DRONES',
  4: 'TIER 4 · DATACENTER & AI',
};

export const Inspector: React.FC<InspectorProps> = ({
  state,
  selectedNode,
  selectedSlotId,
  selectedEdge,
  tutorialHighlight,
  onUnlockSlot,
  onBuildInSlot,
  onUpgradeNode,
  onStartMoveNode,
  onDeleteNode,
  onSelectEdge,
  onUpdateRules,
  onSetWarehouseResource,
  onSetAllTradingAi,
  onUpgradeEdge,
  onSetEdgePriority,
  onOpenCouriersModal,
}) => {
  const [indoorTab, setIndoorTab] = useState<IndoorTab>('CRAFT');
  const aiUnlocked = hasTech(state, 'TECH_QUANT_AI');

  // Set of all resources currently produced/imported somewhere on campus + owned counts per blueprint!
  const { producedOnCampus, builtCounts } = useMemo(() => {
    const set = new Set<ResourceId>();
    const counts = new Map<string, number>();
    for (const n of state.nodes) {
      counts.set(n.blueprintId, (counts.get(n.blueprintId) ?? 0) + 1);
      const bp = BLUEPRINTS[n.blueprintId];
      if (!bp) continue;
      if ((bp.kind === 'IMPORTER' || bp.kind === 'GENERATOR') && bp.resource) {
        set.add(bp.resource);
      } else if (bp.kind === 'PROCESSOR' && bp.recipe) {
        set.add(bp.recipe.output);
      }
    }
    return { producedOnCampus: set, builtCounts: counts };
  }, [state.nodes]);

  // 1) COURIER CAT / AUTO-ROUTE INSPECTOR
  if (selectedEdge) {
    const from = state.nodes.find((n) => n.id === selectedEdge.fromId);
    const to = state.nodes.find((n) => n.id === selectedEdge.toId);
    const res = RESOURCES[selectedEdge.resource];
    const upgCost = getEdgeUpgradeCost(selectedEdge);
    const prio = selectedEdge.priority ?? 2;

    return (
      <div className="panel inspector">
        <div className="panel-title">🐾 COURIER CAT ROUTE // Lv.{selectedEdge.level}</div>
        <div className="stage-guide">
          Auto-routed! Click any walking courier cat in the hallway to inspect its current trip.
        </div>
        <div className="insp-kv">
          <span>CARGO</span>
          <strong style={{ color: res.color }}>
            {res.name} ({res.short})
          </strong>
        </div>
        <div className="insp-kv">
          <span>ROUTE</span>
          <strong>
            {from ? `${getSlotMeta(from.slotId)?.label} ${from.label}` : '?'} →{' '}
            {to ? `${getSlotMeta(to.slotId)?.label} ${to.label}` : '?'}
          </strong>
        </div>
        <div className="insp-kv">
          <span>THROUGHPUT</span>
          <strong>
            {selectedEdge.currentFlowPerSec.toFixed(2)} / {selectedEdge.capacityPerSec.toFixed(2)} u/s
          </strong>
        </div>

        <div className="rules-section" style={{ marginTop: 8 }}>
          <div className="sub-title">DELIVERY PRIORITY</div>
          <div className="prio-row">
            {([
              [3, '▲ HIGH'],
              [2, 'NORMAL'],
              [1, '▼ OVERFLOW'],
            ] as [EdgePriority, string][]).map(([pVal, lbl]) => (
              <button
                key={pVal}
                className={`tab-btn ${prio === pVal ? 'active' : ''}`}
                onClick={() => onSetEdgePriority(selectedEdge.id, pVal)}
              >
                {lbl}
              </button>
            ))}
          </div>
          <div className="rule-hint" style={{ whiteSpace: 'normal' }}>
            Same-priority routes split stock proportionally by demand. HIGH feeds first; OVERFLOW carries leftover stock.
          </div>
        </div>

        <div className={`alert-box ${selectedEdge.congested ? 'visible' : 'hidden'}`}>
          {selectedEdge.congested
            ? 'COURIER JAM! Upgrade to speed up & add a 2nd courier cat.'
            : 'HALLWAY CLEAR — Courier cats moving smoothly.'}
        </div>
        <div className="insp-actions">
          <button
            className="btn-primary"
            disabled={state.cash < upgCost}
            onClick={() => onUpgradeEdge(selectedEdge.id)}
          >
            UPGRADE COURIERS Lv.{selectedEdge.level + 1} (${upgCost})
          </button>
          <button className="btn-secondary" onClick={onOpenCouriersModal}>
            🐾 VIEW ALL COURIER ROUTES
          </button>
        </div>
      </div>
    );
  }

  // 2) EMPTY OR LOCKED ROOM / OUTDOOR LOT INSPECTOR (Stage-organized builder!)
  if (!selectedNode && selectedSlotId) {
    const meta = getSlotMeta(selectedSlotId);
    if (meta) {
      const unlocked = state.unlockedSlots.includes(selectedSlotId);
      if (!unlocked) {
        const cost = getSlotUnlockCost(selectedSlotId, state);
        return (
          <div className="panel inspector">
            <div className="panel-title">
              🔧 {meta.zone === 'OUTDOOR' ? `OUTDOOR ${meta.label}` : `ROOM ${meta.label}`} (LOCKED)
            </div>
            <p className="muted" style={{ marginTop: 0 }}>
              {meta.zone === 'OUTDOOR'
                ? 'Step 1 (Supply): Pave this outdoor lot to import raw materials, generate power, or buffer boxes.'
                : `Steps 2 & 3 (Craft / Sell): Renovate Room ${meta.label} on Floor ${meta.floor} to fit up to 6 cat desks!`}
            </p>
            <button
              className="btn-primary"
              style={{ width: '100%', padding: '10px' }}
              disabled={state.cash < cost}
              onClick={() => onUnlockSlot(selectedSlotId)}
            >
              🔧 RENOVATE {meta.label} (${cost.toLocaleString()})
            </button>
          </div>
        );
      }

      // Unlocked & empty OUTDOOR YARD LOT -> clearly organized Step 1 Supply + Buffer
      if (meta.zone === 'OUTDOOR') {
        const outdoorUnlocked = BLUEPRINT_LIST.filter(
          (bp) => (bp.zone === 'OUTDOOR' || bp.zone === 'BOTH') && isBlueprintUnlocked(state, bp.id)
        );
        const supplyBps = outdoorUnlocked.filter(
          (bp) => bp.kind === 'IMPORTER' || bp.kind === 'GENERATOR'
        );
        const utilityBps = outdoorUnlocked.filter(
          (bp) => bp.kind === 'WAREHOUSE' || bp.kind === 'SELLER'
        );

        const renderYardCard = (bp: NodeBlueprint) => {
          const canAfford = state.cash >= bp.buildCost;
          const isTutTarget = tutorialHighlight?.blueprintId === bp.id;
          const res = bp.resource ? RESOURCES[bp.resource] : null;
          const resLabel = res ? `${res.name} (${res.short})` : '';
          const ownedCount = builtCounts.get(bp.id) ?? 0;
          return (
            <button
              key={bp.id}
              className={`bp-card ${isTutTarget ? 'tutorial-pulse' : ''}`}
              disabled={!canAfford}
              style={{ borderLeftColor: bp.color }}
              onClick={() => onBuildInSlot(bp.id, selectedSlotId)}
            >
              <div className="bp-top">
                <strong className="bp-name-row">
                  {bp.name}
                  {res && (
                    <span className="ticker-pill" style={{ backgroundColor: res.color }}>
                      {res.short}
                    </span>
                  )}
                  {ownedCount > 0 && <span className="owned-pill">×{ownedCount}</span>}
                </strong>
                <span className="bp-cost">${bp.buildCost.toLocaleString()}</span>
              </div>
              <div className="bp-desc">
                {bp.kind === 'IMPORTER'
                  ? `Step 1 Supply · Buys ${resLabel} @ spot (${bp.baseRate}/s)`
                  : bp.kind === 'GENERATOR'
                  ? `Step 1 Power · Makes ${resLabel} @ $${bp.operatingCostPerSec}/s fixed`
                  : bp.kind === 'SELLER'
                  ? `Step 3 Sell · Sells ${resLabel} (${bp.baseRate}/s)`
                  : `Storage Buffer · Holds ${bp.storageCapacity}u of any chosen item`}
              </div>
            </button>
          );
        };

        return (
          <div className="panel inspector">
            <div className="panel-title">
              🏗️ BUILD ON OUTDOOR {meta.label}
            </div>
            <div className="stage-guide">
              <b>STEP 1 · SUPPLY</b> — Bring raw materials in here, then route them indoors to Craft Desks.
            </div>

            <div className="stage-group-lbl">RAW SUPPLY &amp; POWER</div>
            <div className="bp-list" style={{ marginBottom: 8 }}>
              {supplyBps.map(renderYardCard)}
            </div>

            {utilityBps.length > 0 && (
              <>
                <div className="stage-group-lbl">STORAGE &amp; EXPORT</div>
                <div className="bp-list">{utilityBps.map(renderYardCard)}</div>
              </>
            )}
          </div>
        );
      }

      // Unlocked & empty INDOOR ROOM -> Clean Pipeline Stage Tabs (2·CRAFT / 3·SELL / BOX / AI)
      const activeTab: IndoorTab = !aiUnlocked && indoorTab === 'AI' ? 'CRAFT' : indoorTab;
      const indoorUnlocked = BLUEPRINT_LIST.filter(
        (bp) => (bp.zone === 'INDOOR' || bp.zone === 'BOTH') && isBlueprintUnlocked(state, bp.id)
      );

      const craftByTier = new Map<number, NodeBlueprint[]>();
      if (activeTab === 'CRAFT') {
        for (const bp of indoorUnlocked.filter((b) => b.kind === 'PROCESSOR')) {
          const arr = craftByTier.get(bp.tier) ?? [];
          arr.push(bp);
          craftByTier.set(bp.tier, arr);
        }
      }

      const sellList =
        activeTab === 'SELL'
          ? indoorUnlocked
              .filter((b) => b.kind === 'SELLER')
              .sort((a, b) => {
                const aMade = a.resource && producedOnCampus.has(a.resource) ? 1 : 0;
                const bMade = b.resource && producedOnCampus.has(b.resource) ? 1 : 0;
                if (bMade !== aMade) return bMade - aMade;
                return a.buildCost - b.buildCost;
              })
          : [];

      const storeList =
        activeTab === 'STORE' ? indoorUnlocked.filter((b) => b.kind === 'WAREHOUSE') : [];

      const aiList =
        activeTab === 'AI' ? indoorUnlocked.filter((b) => b.kind === 'AI_HUB') : [];

      return (
        <div className="panel inspector">
          <div className="panel-title">✨ ASSIGN ROOM {meta.label}</div>

          <div
            className="tab-row"
            style={{ gridTemplateColumns: aiUnlocked ? 'repeat(4, 1fr)' : 'repeat(3, 1fr)' }}
          >
            <button
              className={`tab-btn ${activeTab === 'CRAFT' ? 'active' : ''} ${
                tutorialHighlight?.indoorTab === 'CRAFT' && activeTab !== 'CRAFT'
                  ? 'tutorial-pulse'
                  : ''
              }`}
              onClick={() => setIndoorTab('CRAFT')}
            >
              2·CRAFT
            </button>
            <button
              className={`tab-btn ${activeTab === 'SELL' ? 'active' : ''} ${
                tutorialHighlight?.indoorTab === 'SELL' && activeTab !== 'SELL'
                  ? 'tutorial-pulse'
                  : ''
              }`}
              onClick={() => setIndoorTab('SELL')}
            >
              3·SELL
            </button>
            <button
              className={`tab-btn ${activeTab === 'STORE' ? 'active' : ''}`}
              onClick={() => setIndoorTab('STORE')}
            >
              📦BOX
            </button>
            {aiUnlocked && (
              <button
                className={`tab-btn ${activeTab === 'AI' ? 'active' : ''}`}
                onClick={() => setIndoorTab('AI')}
              >
                ⚡AI
              </button>
            )}
          </div>

          <div className="stage-guide">
            {activeTab === 'CRAFT'
              ? 'Step 2: Turns raw supplies or parts into higher-value products.'
              : activeTab === 'SELL'
              ? 'Step 3: Sells crafted items for cash & fulfills Client Contracts.'
              : activeTab === 'STORE'
              ? 'Intermediary Buffer: Automatically collects a chosen item & supplies all desks needing it.'
              : 'Autopilot: Feed PCs or AI Cores to auto-manage all Buy/Sell limits.'}
          </div>

          {activeTab === 'CRAFT' && (
            <div className="bp-list">
              {[1, 2, 3, 4].map((tier) => {
                const list = craftByTier.get(tier);
                if (!list || list.length === 0) return null;
                return (
                  <React.Fragment key={tier}>
                    <div className="stage-group-lbl">{TIER_LABELS[tier]}</div>
                    {list.map((bp) => {
                      const canAfford = state.cash >= bp.buildCost;
                      const inputs = bp.recipe ? (Object.keys(bp.recipe.inputs) as ResourceId[]) : [];
                      const missing = inputs.filter((r) => !producedOnCampus.has(r));
                      const ready = missing.length === 0;
                      const isTutTarget = tutorialHighlight?.blueprintId === bp.id;
                      const outRes = bp.recipe ? RESOURCES[bp.recipe.output] : null;
                      const ownedCount = builtCounts.get(bp.id) ?? 0;
                      return (
                        <button
                          key={bp.id}
                          className={`bp-card ${isTutTarget ? 'tutorial-pulse' : ''}`}
                          disabled={!canAfford}
                          style={{ borderLeftColor: bp.color }}
                          onClick={() => onBuildInSlot(bp.id, selectedSlotId)}
                        >
                          <div className="bp-top">
                            <strong className="bp-name-row">
                              {bp.name}
                              {outRes && (
                                <span
                                  className="ticker-pill"
                                  style={{ backgroundColor: outRes.color }}
                                >
                                  {outRes.short}
                                </span>
                              )}
                              {ownedCount > 0 && <span className="owned-pill">×{ownedCount}</span>}
                            </strong>
                            <span className="bp-cost">${bp.buildCost.toLocaleString()}</span>
                          </div>
                          {bp.recipe && outRes && (
                            <div className="bp-recipe-row">
                              <span className="bp-desc">
                                {Object.entries(bp.recipe.inputs)
                                  .map(([r, q]) => {
                                    const d = RESOURCES[r as ResourceId];
                                    return `${q} ${d.short}`;
                                  })
                                  .join(' + ')}
                                {' ➔ '}
                                <b>
                                  {bp.recipe.outputQty} {outRes.name} ({outRes.short})
                                </b>
                              </span>
                              <span className={`ready-pill ${ready ? 'ok' : 'wait'}`}>
                                {ready
                                  ? '✓ READY'
                                  : `Need ${missing.map((r) => RESOURCES[r].short).join(',')}`}
                              </span>
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </React.Fragment>
                );
              })}
            </div>
          )}

          {activeTab === 'SELL' && (
            <div className="bp-list">
              {sellList.map((bp) => {
                const canAfford = state.cash >= bp.buildCost;
                const isMade = bp.resource ? producedOnCampus.has(bp.resource) : false;
                const isTutTarget = tutorialHighlight?.blueprintId === bp.id;
                const sellRes = bp.resource ? RESOURCES[bp.resource] : null;
                const ownedCount = builtCounts.get(bp.id) ?? 0;
                return (
                  <button
                    key={bp.id}
                    className={`bp-card ${isTutTarget ? 'tutorial-pulse' : ''}`}
                    disabled={!canAfford}
                    style={{ borderLeftColor: bp.color }}
                    onClick={() => onBuildInSlot(bp.id, selectedSlotId)}
                  >
                    <div className="bp-top">
                      <strong className="bp-name-row">
                        {bp.name}
                        {sellRes && (
                          <span
                            className="ticker-pill"
                            style={{ backgroundColor: sellRes.color }}
                          >
                            {sellRes.short}
                          </span>
                        )}
                        {ownedCount > 0 && <span className="owned-pill">×{ownedCount}</span>}
                      </strong>
                      <span className="bp-cost">${bp.buildCost.toLocaleString()}</span>
                    </div>
                    <div className="bp-recipe-row">
                      <span className="bp-desc">
                        Sells{' '}
                        <b>
                          {sellRes ? `${sellRes.name} (${sellRes.short})` : ''}
                        </b>{' '}
                        ({bp.baseRate}/s)
                      </span>
                      {isMade && <span className="ready-pill ok">★ YOU MAKE THIS</span>}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {activeTab === 'STORE' && (
            <div className="bp-list">
              {storeList.map((bp) => {
                const canAfford = state.cash >= bp.buildCost;
                const ownedCount = builtCounts.get(bp.id) ?? 0;
                return (
                  <button
                    key={bp.id}
                    className="bp-card"
                    disabled={!canAfford}
                    style={{ borderLeftColor: bp.color }}
                    onClick={() => onBuildInSlot(bp.id, selectedSlotId)}
                  >
                    <div className="bp-top">
                      <strong className="bp-name-row">
                        {bp.name} (Indoor Room)
                        {ownedCount > 0 && <span className="owned-pill">×{ownedCount}</span>}
                      </strong>
                      <span className="bp-cost">${bp.buildCost.toLocaleString()}</span>
                    </div>
                    <div className="bp-desc">
                      Stores {bp.storageCapacity}u of any chosen commodity — acts as auto-routing hub!
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {activeTab === 'AI' && (
            <div className="bp-list">
              {aiList.map((bp) => {
                const canAfford = state.cash >= bp.buildCost;
                const ownedCount = builtCounts.get(bp.id) ?? 0;
                return (
                  <button
                    key={bp.id}
                    className="bp-card"
                    disabled={!canAfford}
                    style={{ borderLeftColor: bp.color }}
                    onClick={() => onBuildInSlot(bp.id, selectedSlotId)}
                  >
                    <div className="bp-top">
                      <strong className="bp-name-row">
                        {bp.name}
                        {ownedCount > 0 && <span className="owned-pill">×{ownedCount}</span>}
                      </strong>
                      <span className="bp-cost">${bp.buildCost.toLocaleString()}</span>
                    </div>
                    <div className="bp-desc">
                      Fuel: 1 {bp.resource ? RESOURCES[bp.resource].name : ''} · Auto-tunes all Buy/Sell limits!
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      );
    }
  }

  // 3) NOTHING SELECTED
  if (!selectedNode) {
    return (
      <div className="panel inspector empty">
        <div className="panel-title">PAW STREET TOWER GUIDE</div>
        <div className="tip-box" style={{ marginTop: 0 }}>
          <strong>3-STEP PIPELINE:</strong>
          <br /><b>1 · SUPPLY</b> (Outdoor Yard) — Import raw Ore &amp; Power.
          <br /><b>2 · CRAFT</b> (Office Room) — Turn supplies into Alloys, Wafers, Chips, PCs.
          <br /><b>3 · SELL</b> (Sales Room) — Ship finished goods for cash &amp; Contracts.
        </div>
        <p className="muted" style={{ marginTop: 8 }}>
          Click any <b>+ BUILD HERE</b> room or <b>🔧 UNLOCK</b> pad to expand, or research the next Tech Stage on the left!
        </p>
      </div>
    );
  }

  // 4) OCCUPIED ROOM / FACILITY INSPECTOR
  const bp = BLUEPRINTS[selectedNode.blueprintId];
  const meta = getSlotMeta(selectedNode.slotId);
  const upgCost = getNodeUpgradeCost(selectedNode);
  const cap = getNodeStorageCap(selectedNode);
  const nextCap = Math.round(bp.storageCapacity * (1 + selectedNode.level * 0.55));
  const resDef = bp.resource ? RESOURCES[bp.resource] : null;
  const storedResDef = selectedNode.storedResource
    ? RESOURCES[selectedNode.storedResource]
    : null;
  const outResDef = bp.recipe ? RESOURCES[bp.recipe.output] : null;
  const spotPrice = bp.resource ? state.market[bp.resource].price : null;
  const unitMargin =
    bp.kind === 'PROCESSOR' ? computeProcessorUnitMargin(selectedNode, state) : null;
  const oc = selectedNode.rules.overclock ?? 1;
  const aiActiveHere = selectedNode.rules.aiManaged && state.activeAiTier > 0;
  const catCount = getVisibleCatCount(selectedNode);
  const nextCatBonus = catCount < 6 && bp.kind !== 'WAREHOUSE' ? ' (+1 🐱)' : '';
  const stageBadge =
    bp.kind === 'WAREHOUSE'
      ? '📦 STORAGE'
      : bp.pipelineStage === 1
      ? 'STEP 1 · SUPPLY'
      : bp.pipelineStage === 2
      ? 'STEP 2 · CRAFT'
      : bp.pipelineStage === 3
      ? 'STEP 3 · SELL'
      : '⚡ AI HUB';

  const relatedEdges = state.edges.filter(
    (e) => e.fromId === selectedNode.id || e.toId === selectedNode.id
  );

  // Storage fullness calculations (for WAREHOUSE dedicated card)
  let totalStoredUnits = 0;
  const otherStoredEntries: [ResourceId, number][] = [];
  if (bp.kind === 'WAREHOUSE') {
    for (const [rKey, qty] of Object.entries(selectedNode.inventory)) {
      const val = qty ?? 0;
      totalStoredUnits += val;
      if (val > 0.05 && rKey !== selectedNode.storedResource) {
        otherStoredEntries.push([rKey as ResourceId, val]);
      }
    }
  }
  const storageFillPct =
    bp.kind === 'WAREHOUSE' ? Math.min(100, Math.round((totalStoredUnits / Math.max(1, cap)) * 100)) : 0;
  const storageBarColor =
    storageFillPct >= 95
      ? '#ef4444'
      : storageFillPct >= 80
      ? '#f59e0b'
      : storedResDef?.color ?? '#64748b';

  const headerTitle =
    bp.kind === 'WAREHOUSE'
      ? `${meta?.label} · Storage ${storedResDef ? storedResDef.short : '(Unset)'}`
      : `${meta?.label} · ${selectedNode.label}`;

  return (
    <div className="panel inspector">
      <div className="panel-title insp-head-row">
        <span style={{ borderLeft: `4px solid ${storedResDef?.color ?? bp.color}`, paddingLeft: 7 }}>
          {headerTitle}
        </span>
        <span className="zone-badge">
          {stageBadge} · Lv.{selectedNode.level}
        </span>
      </div>

      {/* Clear item/recipe subtitle so tickers & item names are always connected */}
      {bp.kind === 'PROCESSOR' && bp.recipe && outResDef && (
        <div className="insp-item-banner">
          <span>
            Crafts{' '}
            <strong style={{ color: outResDef.color }}>
              {outResDef.name} ({outResDef.short})
            </strong>
            {' ← '}
            {Object.entries(bp.recipe.inputs)
              .map(([r, q]) => {
                const d = RESOURCES[r as ResourceId];
                return `${q} ${d.name} (${d.short})`;
              })
              .join(' + ')}
          </span>
        </div>
      )}
      {(bp.kind === 'SELLER' || bp.kind === 'IMPORTER' || bp.kind === 'GENERATOR') && resDef && (
        <div className="insp-item-banner">
          <span>
            {bp.kind === 'SELLER' ? 'Sells' : bp.kind === 'GENERATOR' ? 'Generates' : 'Imports'}{' '}
            <strong style={{ color: resDef.color }}>
              {resDef.name} ({resDef.short})
            </strong>
            {' · Stock: '}
            <b>
              {(selectedNode.inventory[resDef.id] ?? 0).toFixed(1)}/{cap}u
            </b>
          </span>
        </div>
      )}

      {bp.kind === 'WAREHOUSE' ? (
        <div className="storage-hero-card">
          <div className="storage-hero-top">
            <span className="storage-hero-lbl">STORAGE FULLNESS</span>
            <strong className="storage-hero-qty">
              {totalStoredUnits.toFixed(1)} / {cap} u{' '}
              <span
                className="storage-pct-pill"
                style={{ backgroundColor: storageBarColor }}
              >
                {storageFillPct}% FULL
              </span>
            </strong>
          </div>
          <div className="storage-bar-track">
            <div
              className="storage-bar-fill"
              style={{ width: `${storageFillPct}%`, backgroundColor: storageBarColor }}
            />
          </div>
          <div className="storage-hero-meta">
            <span>
              Item:{' '}
              {storedResDef ? (
                <strong style={{ color: storedResDef.color }}>
                  {storedResDef.name} ({storedResDef.short})
                </strong>
              ) : (
                <strong>Pick below</strong>
              )}
            </span>
            <span className={selectedNode.netCashPerSec < -0.005 ? 'neg' : 'muted'}>
              Fee: {selectedNode.netCashPerSec < -0.005 ? `-$${Math.abs(selectedNode.netCashPerSec).toFixed(2)}/s` : 'Free'}
            </span>
          </div>
          {otherStoredEntries.length > 0 && (
            <div className="storage-other-note">
              Leftover stock:{' '}
              {otherStoredEntries
                .map(([r, q]) => `${q.toFixed(1)} ${RESOURCES[r].short}`)
                .join(', ')}
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="insp-grid">
            <div className="insp-stat">
              <span className="lbl">NET CASH/S</span>
              <strong className={selectedNode.netCashPerSec >= 0 ? 'pos' : 'neg'}>
                {selectedNode.netCashPerSec >= 0 ? '+' : '-'}${Math.abs(selectedNode.netCashPerSec).toFixed(2)}/s
              </strong>
            </div>
            <div className="insp-stat">
              <span className="lbl">WORK RATE</span>
              <strong>{Math.round(selectedNode.utilization * 100)}%</strong>
            </div>
            <div className="insp-stat">
              <span className="lbl">ROOM CAP</span>
              <strong>{cap} u · 🐱×{catCount}</strong>
            </div>
            {unitMargin !== null && (
              <div className="insp-stat">
                <span className="lbl">UNIT MARGIN</span>
                <strong className={unitMargin >= 0 ? 'pos' : 'neg'}>
                  {unitMargin >= 0 ? '+' : '-'}${Math.abs(unitMargin).toFixed(2)}
                </strong>
              </div>
            )}
          </div>

          <div className="insp-status">
            STATUS: <strong>{selectedNode.status}</strong> — {selectedNode.statusDetail}
          </div>
        </>
      )}

      {relatedEdges.length > 0 && (
        <div className="inline-routes-section">
          <div className="inline-routes-head">
            <span className="sub-title">🐾 COURIER ROUTES ({relatedEdges.length})</span>
            <button className="inline-routes-all" onClick={onOpenCouriersModal}>
              ALL ROUTES ↗
            </button>
          </div>
          <div className="inline-route-list">
            {relatedEdges.map((e) => {
              const isOut = e.fromId === selectedNode.id;
              const other = state.nodes.find((n) => n.id === (isOut ? e.toId : e.fromId));
              const eRes = RESOURCES[e.resource];
              const eUpgCost = getEdgeUpgradeCost(e);
              const prio = (e.priority ?? 2) as EdgePriority;
              const nextPrio: EdgePriority = prio === 2 ? 3 : prio === 3 ? 1 : 2;
              const prioLbl = prio === 3 ? '▲ HIGH' : prio === 1 ? '▼ LOW' : 'NORM';
              const otherSlot = other ? getSlotMeta(other.slotId)?.label : '';
              return (
                <div
                  key={e.id}
                  className={`inline-route-row ${e.congested ? 'jam' : ''}`}
                >
                  <div className="ir-top">
                    <button
                      className="ir-name-btn"
                      onClick={() => onSelectEdge(e.id)}
                      title={`Inspect route: ${eRes.name} (${eRes.short}) ${isOut ? 'to' : 'from'} ${other?.label ?? ''}`}
                    >
                      <span className="ir-dir">{isOut ? '→' : '←'}</span>
                      <span
                        className="ticker-pill"
                        style={{ backgroundColor: eRes.color }}
                      >
                        {eRes.short}
                      </span>
                      <span className="ir-partner">
                        {otherSlot} {other?.label ?? '?'}
                      </span>
                    </button>
                    <span className={`ir-flow ${e.congested ? 'neg' : 'muted'}`}>
                      {e.congested
                        ? 'JAM!'
                        : `${e.currentFlowPerSec.toFixed(1)}/${e.capacityPerSec.toFixed(1)}/s`}
                    </span>
                  </div>
                  <div className="ir-controls">
                    <button
                      className={`ir-prio-btn prio-${prio}`}
                      onClick={() => onSetEdgePriority(e.id, nextPrio)}
                      title="Click to cycle delivery priority: NORM → HIGH → LOW"
                    >
                      {prioLbl}
                    </button>
                    <button
                      className="btn-primary ir-upg-btn"
                      disabled={state.cash < eUpgCost}
                      onClick={() => onUpgradeEdge(e.id)}
                      title={`Upgrade courier speed (+55%) & add extra cats at Lv.2+`}
                    >
                      Lv.{e.level} → Lv.{e.level + 1} (${eUpgCost})
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="rules-section">
        <div className="sub-title">
          {bp.kind === 'WAREHOUSE'
            ? 'STORAGE BUFFER ITEM (AUTO-HUB)'
            : aiUnlocked
            ? 'AUTOMATION & PREDICTIVE AI'
            : 'DESK RULES & LIMITS'}
        </div>

        <label className="rule-toggle">
          <input
            type="checkbox"
            checked={selectedNode.rules.enabled}
            onChange={(e) =>
              onUpdateRules(selectedNode.id, { enabled: e.target.checked })
            }
          />
          <span>Cats On Duty</span>
        </label>

        {bp.kind === 'WAREHOUSE' && (
          <div className="rule-control">
            <div className="rule-hint" style={{ whiteSpace: 'normal' }}>
              Pick which item to store here. All producers of this item will deliver here first, and all desks needing it will pull from here!
            </div>
            <div className="storage-res-grid">
              {RESOURCE_LIST.filter((r) => isResourceUnlocked(state, r)).map((rId) => {
                const def = RESOURCES[rId];
                const active = selectedNode.storedResource === rId;
                return (
                  <button
                    key={rId}
                    className={`storage-res-btn ${active ? 'active' : ''}`}
                    style={{
                      borderColor: active ? def.color : undefined,
                      backgroundColor: active ? `${def.color}22` : undefined,
                    }}
                    onClick={() => onSetWarehouseResource(selectedNode.id, rId)}
                    title={`${def.name} (${def.short})`}
                  >
                    <span className="storage-res-top">
                      <span className="swatch" style={{ backgroundColor: def.color }} />
                      <strong>{def.short}</strong>
                    </span>
                    <span className="storage-res-name">{def.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {bp.kind === 'AI_HUB' && resDef && (
          <div className="rule-control">
            <div className="ai-callout">
              {bp.aiTier === 2
                ? 'ORACLE T2: Predicts Market Shocks, reads Storage & downstream demand, and bids up / holds stock automatically to finish active Contracts!'
                : 'QUANT T1: Auto-tunes Buy/Sell limits using live prices, Storage fullness, downstream factory demand, and active Client Contracts.'}
            </div>
            <div className="rule-hint">
              Consumes <b>1 {resDef.name}</b> every{' '}
              {Math.round((bp.aiFuelDurationSec ?? 20) * (1 + (selectedNode.level - 1) * 0.35))}s.
            </div>
            <div className="ai-bulk-row">
              <button className="btn-primary btn-xs" onClick={() => onSetAllTradingAi(true)}>
                AUTO-AI ALL DESKS
              </button>
              <button className="btn-secondary btn-xs" onClick={() => onSetAllTradingAi(false)}>
                ALL MANUAL
              </button>
            </div>
          </div>
        )}

        {bp.kind === 'IMPORTER' && resDef && spotPrice !== null && (
          <div className="rule-control">
            {aiUnlocked && (
              <>
                <label className="rule-toggle ai-toggle-row">
                  <input
                    type="checkbox"
                    checked={selectedNode.rules.aiManaged}
                    onChange={(e) =>
                      onUpdateRules(selectedNode.id, { aiManaged: e.target.checked })
                    }
                  />
                  <span>
                    <b>AI Auto-Price</b>{' '}
                    {state.activeAiTier === 0
                      ? '(Needs fueled AI Desk)'
                      : state.activeAiTier === 2
                      ? '(Oracle T2)'
                      : '(Quant T1)'}
                  </span>
                </label>
                {aiActiveHere && selectedNode.aiNote && (
                  <div className="ai-live-note">{selectedNode.aiNote}</div>
                )}
              </>
            )}

            <div
              className={`rule-limit-box ${
                tutorialHighlight?.rule === 'MAX_BUY'
                  ? selectedNode.rules.maxBuyPrice === null
                    ? 'tutorial-highlight-box tutorial-pulse'
                    : 'tutorial-highlight-box done'
                  : ''
              }`}
            >
              <label className="rule-toggle">
                <input
                  type="checkbox"
                  disabled={aiActiveHere}
                  checked={selectedNode.rules.maxBuyPrice !== null}
                  onChange={(e) =>
                    onUpdateRules(selectedNode.id, {
                      maxBuyPrice: e.target.checked ? Number(resDef.basePrice.toFixed(2)) : null,
                    })
                  }
                />
                <span>
                  Max Buy:{' '}
                  <b>
                    {selectedNode.rules.maxBuyPrice !== null
                      ? `$${selectedNode.rules.maxBuyPrice.toFixed(2)}`
                      : 'OFF'}
                  </b>
                </span>
              </label>
              {selectedNode.rules.maxBuyPrice !== null && (
                <input
                  type="range"
                  disabled={aiActiveHere}
                  min={resDef.minPrice}
                  max={resDef.maxPrice}
                  step={0.25}
                  value={selectedNode.rules.maxBuyPrice}
                  onChange={(e) =>
                    onUpdateRules(selectedNode.id, { maxBuyPrice: Number(e.target.value) })
                  }
                />
              )}
              <div className="rule-hint">
                {resDef.short} Spot: ${spotPrice.toFixed(2)} (Base ${resDef.basePrice.toFixed(2)})
              </div>
            </div>
          </div>
        )}

        {bp.kind === 'SELLER' && resDef && spotPrice !== null && (
          <>
            <label className="rule-toggle">
              <input
                type="checkbox"
                checked={selectedNode.rules.contractPriority}
                onChange={(e) =>
                  onUpdateRules(selectedNode.id, { contractPriority: e.target.checked })
                }
              />
              <span>Ship to Contracts First</span>
            </label>

            <div className="rule-control">
              {aiUnlocked && (
                <>
                  <label className="rule-toggle ai-toggle-row">
                    <input
                      type="checkbox"
                      checked={selectedNode.rules.aiManaged}
                      onChange={(e) =>
                        onUpdateRules(selectedNode.id, { aiManaged: e.target.checked })
                      }
                    />
                    <span>
                      <b>AI Auto-Price</b>{' '}
                      {state.activeAiTier === 0
                        ? '(Needs fueled AI Desk)'
                        : state.activeAiTier === 2
                        ? '(Oracle T2)'
                        : '(Quant T1)'}
                    </span>
                  </label>
                  {aiActiveHere && selectedNode.aiNote && (
                    <div className="ai-live-note">{selectedNode.aiNote}</div>
                  )}
                </>
              )}

              <div
                className={`rule-limit-box ${
                  tutorialHighlight?.rule === 'MIN_SELL'
                    ? selectedNode.rules.minSellPrice === null
                      ? 'tutorial-highlight-box tutorial-pulse'
                      : 'tutorial-highlight-box done'
                    : ''
                }`}
              >
                <label className="rule-toggle">
                  <input
                    type="checkbox"
                    disabled={aiActiveHere}
                    checked={selectedNode.rules.minSellPrice !== null}
                    onChange={(e) =>
                      onUpdateRules(selectedNode.id, {
                        minSellPrice: e.target.checked ? Number(resDef.basePrice.toFixed(2)) : null,
                      })
                    }
                  />
                  <span>
                    Min Sell:{' '}
                    <b>
                      {selectedNode.rules.minSellPrice !== null
                        ? `$${selectedNode.rules.minSellPrice.toFixed(2)}`
                        : 'OFF'}
                    </b>
                  </span>
                </label>
                {selectedNode.rules.minSellPrice !== null && (
                  <input
                    type="range"
                    disabled={aiActiveHere}
                    min={resDef.minPrice}
                    max={resDef.maxPrice}
                    step={Math.max(0.5, Number((resDef.basePrice * 0.02).toFixed(1)))}
                    value={selectedNode.rules.minSellPrice}
                    onChange={(e) =>
                      onUpdateRules(selectedNode.id, { minSellPrice: Number(e.target.value) })
                    }
                  />
                )}
                <div className="rule-hint">
                  {resDef.short} Spot: ${spotPrice.toFixed(2)} (Base ${resDef.basePrice.toFixed(2)})
                </div>
              </div>
            </div>
          </>
        )}

        {bp.kind === 'PROCESSOR' && (
          <>
            <div className="rule-control">
              <div className="rule-toggle" style={{ justifyContent: 'space-between' }}>
                <span>Catnip Overclock: <b>{Math.round(oc * 100)}%</b></span>
                <span className="muted">Cost {(oc * oc).toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={1}
                max={2}
                step={0.1}
                value={oc}
                onChange={(e) =>
                  onUpdateRules(selectedNode.id, { overclock: Number(e.target.value) })
                }
              />
            </div>

            <div className="rule-control">
              <label className="rule-toggle">
                <input
                  type="checkbox"
                  checked={selectedNode.rules.minMargin !== null}
                  onChange={(e) =>
                    onUpdateRules(selectedNode.id, {
                      minMargin: e.target.checked ? 0 : null,
                    })
                  }
                />
                <span>
                  Pause if Margin &lt;{' '}
                  <b>
                    {selectedNode.rules.minMargin !== null
                      ? `$${selectedNode.rules.minMargin.toFixed(1)}`
                      : 'OFF'}
                  </b>
                </span>
              </label>
              {selectedNode.rules.minMargin !== null && (
                <input
                  type="range"
                  min={-15}
                  max={120}
                  step={1}
                  value={selectedNode.rules.minMargin}
                  onChange={(e) =>
                    onUpdateRules(selectedNode.id, { minMargin: Number(e.target.value) })
                  }
                />
              )}
            </div>
          </>
        )}
      </div>

      <div className="insp-actions">
        <button
          className={`btn-primary ${
            tutorialHighlight?.rule === 'UPGRADE' ? 'tutorial-pulse' : ''
          }`}
          disabled={state.cash < upgCost || Boolean(selectedNode.moving)}
          onClick={() => onUpgradeNode(selectedNode.id)}
        >
          {bp.kind === 'WAREHOUSE'
            ? `EXPAND STORAGE Lv.${selectedNode.level + 1} (+${nextCap - cap}u) ($${upgCost.toLocaleString()})`
            : `UPGRADE Lv.${selectedNode.level + 1}${nextCatBonus} ($${upgCost.toLocaleString()})`}
        </button>
        <button
          className="btn-secondary"
          disabled={Boolean(selectedNode.moving)}
          onClick={() => onStartMoveNode(selectedNode.id)}
        >
          {selectedNode.moving
            ? `📦 MOVING (${Math.round(selectedNode.moving.progress * 100)}%)...`
            : '📦 MOVE / SWAP ROOM (FREE)'}
        </button>
        <button
          className="btn-danger"
          onClick={() => onDeleteNode(selectedNode.id)}
        >
          VACATE ROOM (+${Math.round(bp.buildCost * 0.5)})
        </button>
      </div>
    </div>
  );
};
