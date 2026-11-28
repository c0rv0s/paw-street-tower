import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  acceptContract,
  buildNodeInSlot,
  buyNewFloor,
  buyUpgrade,
  buyYardExpansion,
  createInitialState,
  deleteNode,
  getNextAvailableTech,
  getNextFloorCost,
  getVisibleCatCount,
  hasTech,
  hasUpgrade,
  isResourceUnlocked,
  MAX_FLOORS,
  MAX_YARD_EXPANSIONS,
  moveOrSwapNode,
  repayDebt,
  setAllTradingDesksAi,
  setEdgePriority,
  setWarehouseResource,
  stepSimulation,
  takeEmergencyLoan,
  unlockBuildingSlot,
  unlockTechStage,
  updateNodeRules,
  upgradeEdge,
  upgradeNode,
  YARD_EXPANSION_COST,
} from './engine/sim';
import { clearSimState, loadSimState, saveSimState } from './engine/storage';
import { RESOURCE_LIST, RESOURCES, UPGRADES } from './game/marginConfig';
import { SimState } from './engine/types';
import { IsoOffice3D } from './components/IsoOffice3D';
import { Inspector } from './components/Inspector';
import { Sparkline } from './components/Sparkline';
import { SaveModal } from './components/SaveModal';
import { UpgradesModal } from './components/UpgradesModal';
import { simAudio } from './engine/audio';

const TICK_MS = 100;

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

export const App: React.FC = () => {
  const [state, setState] = useState<SimState>(() => loadSimState() ?? createInitialState());
  const stateRef = useRef(state);
  stateRef.current = state;

  const [viewedFloor, setViewedFloor] = useState<number | 'ALL'>(1);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>('N3');
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>('F1_R1');
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [movingFromNodeId, setMovingFromNodeId] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [showSaves, setShowSaves] = useState(false);
  const [showUpgrades, setShowUpgrades] = useState(false);

  // Fixed-timestep simulation loop
  useEffect(() => {
    if (state.speed === 0) return;
    const interval = setInterval(() => {
      setState((prev) => {
        let next = prev;
        for (let i = 0; i < prev.speed; i++) {
          next = stepSimulation(next, TICK_MS / 1000);
        }
        return next;
      });
    }, TICK_MS);
    return () => clearInterval(interval);
  }, [state.speed]);

  // Autosave every 5s + beforeunload
  useEffect(() => {
    const t = setInterval(() => saveSimState(stateRef.current), 5000);
    const onUnload = () => saveSimState(stateRef.current);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      clearInterval(t);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'Escape') {
        setMovingFromNodeId(null);
        setShowSaves(false);
        setShowUpgrades(false);
      } else if (e.key === ' ') {
        e.preventDefault();
        setState((s) => ({ ...s, speed: s.speed === 0 ? 1 : 0 }));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const selectedNode = useMemo(
    () => state.nodes.find((n) => n.id === selectedNodeId) ?? null,
    [state.nodes, selectedNodeId]
  );

  const selectedEdge = useMemo(
    () => state.edges.find((e) => e.id === selectedEdgeId) ?? null,
    [state.edges, selectedEdgeId]
  );

  const totalCats = useMemo(
    () => state.nodes.reduce((sum, n) => sum + getVisibleCatCount(n), 0),
    [state.nodes]
  );

  const unlockedResources = useMemo(
    () => RESOURCE_LIST.filter((rId) => isResourceUnlocked(state, rId)),
    [state.unlockedTechs]
  );

  const nextTech = useMemo(() => getNextAvailableTech(state), [state.unlockedTechs]);
  const aiUnlocked = hasTech(state, 'TECH_QUANT_AI');

  // Show Floor 2 construction once player unlocks Stage 1 OR expands 4+ indoor rooms on Floor 1
  const floor1RoomsUnlocked = state.unlockedSlots.filter((s) => s.startsWith('F1_R')).length;
  const yardLotsUnlocked = state.unlockedSlots.filter((s) => s.startsWith('Y')).length;
  const canSeeFloorExpansion =
    state.floorsUnlocked > 1 || hasTech(state, 'TECH_SILICON') || floor1RoomsUnlocked >= 4;
  const canSeeYardExpansion =
    (state.yardExpansions ?? 1) < MAX_YARD_EXPANSIONS &&
    (hasTech(state, 'TECH_SILICON') || yardLotsUnlocked >= 4);

  const affordableResearchCount = useMemo(() => {
    let count = 0;
    if (nextTech && state.cash >= nextTech.cost) count += 1;
    count += UPGRADES.filter(
      (u) =>
        !hasUpgrade(state, u.id) &&
        hasTech(state, u.requiredTech) &&
        state.cash >= u.cost
    ).length;
    return count;
  }, [state.cash, state.upgrades, state.unlockedTechs, nextTech]);

  const handleReset = () => {
    if (!window.confirm('Build a fresh Paw Street Tower? (Manual save slots stay safe)')) {
      return;
    }
    clearSimState();
    const fresh = createInitialState();
    setState(fresh);
    setViewedFloor(1);
    setSelectedNodeId('N3');
    setSelectedSlotId('F1_R1');
    setSelectedEdgeId(null);
  };

  const handleLoadState = (loaded: SimState) => {
    saveSimState(loaded);
    setState(loaded);
    setViewedFloor(1);
    setSelectedNodeId(loaded.nodes[0]?.id ?? null);
    setSelectedSlotId(loaded.nodes[0]?.slotId ?? null);
    setSelectedEdgeId(null);
  };

  const handleBuyFloor = () => {
    const nextFloorNum = state.floorsUnlocked + 1;
    const cost = getNextFloorCost(state.floorsUnlocked);
    setState((s) => buyNewFloor(s));
    if (state.cash >= cost && state.floorsUnlocked < MAX_FLOORS) {
      setViewedFloor(nextFloorNum);
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      setSelectedSlotId(`F${nextFloorNum}_R1`);
    }
  };

  const toggleMute = () => {
    simAudio.muted = !muted;
    setMuted(!muted);
  };

  const hasForecast = hasUpgrade(state, 'INSIDER_FORECAST') || state.activeAiTier >= 2;
  const creditAmt = hasUpgrade(state, 'CREDIT_PRIME') ? 1500 : 500;
  const nextFloorCost = getNextFloorCost(state.floorsUnlocked);

  return (
    <div className="app-shell">
      {/* TOP DESKTOP TYCOON BAR */}
      <header className="topbar">
        <div className="brand">
          <span className="brand-paw">🐾</span>
          <span className="brand-mark">PAW STREET TOWER</span>
          <span className="brand-tag">3D CAT OFFICE</span>
        </div>

        <div className="kpi-strip">
          <div className="kpi">
            <span className="kpi-lbl">TREASURY</span>
            <span className={`kpi-val ${state.cash < 50 ? 'neg' : ''}`}>
              ${Math.floor(state.cash).toLocaleString()}
            </span>
          </div>
          <div className="kpi">
            <span className="kpi-lbl">PROFIT / SEC</span>
            <span className={`kpi-val ${state.netCashPerSec >= 0 ? 'pos' : 'neg'}`}>
              {state.netCashPerSec >= 0 ? '+' : '-'}${Math.abs(state.netCashPerSec).toFixed(1)}/s
            </span>
          </div>
          <div className="kpi">
            <span className="kpi-lbl">CURVE</span>
            <Sparkline
              data={state.telemetry.map((t) => t.cash)}
              color="#16a34a"
              width={82}
              height={22}
            />
          </div>
          <div className="kpi">
            <span className="kpi-lbl">CAT STAFF</span>
            <span className="kpi-val">🐱 {totalCats}</span>
          </div>
          {aiUnlocked && (
            <div className="kpi">
              <span className="kpi-lbl">AI AUTOPILOT</span>
              <span
                className={`ai-pill ${
                  state.activeAiTier === 2
                    ? 'tier2'
                    : state.activeAiTier === 1
                    ? 'tier1'
                    : 'off'
                }`}
              >
                {state.activeAiTier === 2
                  ? 'ORACLE T2'
                  : state.activeAiTier === 1
                  ? 'QUANT T1'
                  : 'OFFLINE'}
              </span>
            </div>
          )}
          <div className="kpi">
            <span className="kpi-lbl">ORDERS</span>
            <span className="kpi-val">
              {state.stats.contractsCompleted}
              {state.stats.contractsFailed > 0 && (
                <span className="neg"> / -{state.stats.contractsFailed}</span>
              )}
            </span>
          </div>
          <div className="kpi">
            <span className="kpi-lbl">TIME</span>
            <span className="kpi-val">{formatDuration(state.stats.elapsedSimSec)}</span>
          </div>
        </div>

        <div className="controls">
          <button
            className={`btn-xs ${affordableResearchCount > 0 ? 'btn-primary' : ''}`}
            onClick={() => setShowUpgrades(true)}
            title="Research New Tech Stages & Office Perks"
          >
            🔬 RESEARCH {affordableResearchCount > 0 ? `(${affordableResearchCount})` : ''}
          </button>

          <button className="btn-xs" onClick={() => setShowSaves(true)}>
            SAVES
          </button>

          {state.debt > 0 ? (
            <button
              className="btn-warn btn-xs"
              onClick={() => setState((s) => repayDebt(s))}
            >
              PAY ${state.debt}
            </button>
          ) : (
            <button
              className="btn-xs"
              onClick={() => setState((s) => takeEmergencyLoan(s))}
            >
              +${creditAmt}
            </button>
          )}

          <div className="speed-group">
            {([0, 1, 2, 4] as const).map((spd) => (
              <button
                key={spd}
                className={`btn-speed ${state.speed === spd ? 'active' : ''}`}
                onClick={() => setState((s) => ({ ...s, speed: spd }))}
              >
                {spd === 0 ? '❚❚' : `${spd}x`}
              </button>
            ))}
          </div>

          <button className="btn-xs" onClick={toggleMute}>
            {muted ? 'MUTE' : 'SFX'}
          </button>
          <button className="btn-xs" onClick={handleReset}>
            RESET
          </button>
        </div>
      </header>

      {/* FIXED-HEIGHT MARKET TICKER */}
      <div className={`shock-banner ${state.activeShock ? 'active' : 'calm'}`}>
        {state.activeShock ? (
          <>
            <strong>⚡ MARKET SHOCK: {state.activeShock.title}</strong>
            <span className="shock-desc">{state.activeShock.description}</span>
            <span className="shock-timer">{Math.ceil(state.activeShock.remainingSec)}s</span>
          </>
        ) : hasForecast && state.upcomingShock ? (
          <>
            <strong className="forecast-lbl">
              🔮 PREDICTIVE FORECAST ({Math.max(1, Math.ceil(state.nextShockInSec))}s):{' '}
              {state.upcomingShock.title}
            </strong>
            <span className="shock-desc">{state.upcomingShock.description}</span>
          </>
        ) : (
          <>
            <strong>📰 PAW STREET MARKET FEED: STEADY</strong>
            <span className="shock-desc">
              {nextTech
                ? `Next goal: Research "${nextTech.name}" ($${nextTech.cost.toLocaleString()}) to unlock ${nextTech.unlocksSummary}!`
                : 'All tech stages researched! Expand floors and scale your Cat Megacorp!'}
            </span>
          </>
        )}
      </div>

      {/* WIDE DESKTOP 3-COLUMN WORKSPACE */}
      <div className="workspace">
        {/* LEFT COLUMN: NEXT RESEARCH + TOWER FLOORS + UNLOCKED MARKET TICKER */}
        <aside className="sidebar-left tower-left">
          <div className="panel floor-panel">
            {nextTech && (
              <div className="next-tech-card">
                <div className="next-tech-lbl">NEXT RESEARCH</div>
                <div className="next-tech-name">{nextTech.name}</div>
                <div className="next-tech-sub">{nextTech.unlocksSummary}</div>
                <button
                  className="btn-primary btn-sm"
                  disabled={state.cash < nextTech.cost}
                  onClick={() => setState((s) => unlockTechStage(s, nextTech.id))}
                >
                  🔬 UNLOCK (${nextTech.cost.toLocaleString()})
                </button>
              </div>
            )}

            <div className="panel-title" style={{ marginTop: nextTech ? 10 : 0 }}>
              🏢 TOWER FLOORS ({state.floorsUnlocked}/{MAX_FLOORS})
            </div>

            <div className="floor-list">
              {state.floorsUnlocked > 1 && (
                <button
                  className={`floor-btn tower-all ${viewedFloor === 'ALL' ? 'active' : ''}`}
                  onClick={() => setViewedFloor('ALL')}
                >
                  <span>🏙️ ALL FLOORS</span>
                  <span className="floor-badge">{state.floorsUnlocked}F</span>
                </button>
              )}

              {Array.from({ length: state.floorsUnlocked }, (_, idx) => state.floorsUnlocked - idx).map(
                (f) => {
                  const floorNodes = state.nodes.filter((n) =>
                    f === 1 ? n.floor <= 1 : n.floor === f
                  );
                  const floorCats = floorNodes.reduce((s, n) => s + getVisibleCatCount(n), 0);
                  return (
                    <button
                      key={f}
                      className={`floor-btn ${viewedFloor === f ? 'active' : ''}`}
                      onClick={() => setViewedFloor(f)}
                    >
                      <span>
                        <strong>F{f}</strong> {f === 1 ? 'Lobby + Yard' : `Floor ${f}`}
                      </span>
                      <span className="floor-badge">🐱 {floorCats}</span>
                    </button>
                  );
                }
              )}

              {canSeeFloorExpansion && state.floorsUnlocked < MAX_FLOORS && (
                <button
                  className="btn-secondary floor-buy-btn"
                  disabled={state.cash < nextFloorCost}
                  onClick={handleBuyFloor}
                >
                  + BUILD FLOOR {state.floorsUnlocked + 1} (${nextFloorCost.toLocaleString()})
                </button>
              )}

              {canSeeYardExpansion && (
                <button
                  className="btn-secondary floor-buy-btn"
                  disabled={state.cash < YARD_EXPANSION_COST}
                  onClick={() => {
                    if (state.cash < YARD_EXPANSION_COST) return;
                    setState((s) => buyYardExpansion(s));
                    setViewedFloor(1);
                    setSelectedNodeId(null);
                    setSelectedEdgeId(null);
                    setSelectedSlotId('Y7');
                  }}
                >
                  + EXPAND WEST YARD (+6 LOTS · ${YARD_EXPANSION_COST.toLocaleString()})
                </button>
              )}
            </div>
          </div>

          <div className="panel market-panel">
            <div className="panel-title">
              LIVE MARKETS ({unlockedResources.length} UNLOCKED)
            </div>
            <div className="market-list">
              {unlockedResources.map((rId) => {
                const def = RESOURCES[rId];
                const m = state.market[rId];
                const pctVsBase = ((m.price - def.basePrice) / def.basePrice) * 100;
                const isShocked = state.activeShock?.resource === rId;
                return (
                  <div
                    key={rId}
                    className={`market-row ${isShocked ? 'shocked' : ''}`}
                  >
                    <div className="m-name">
                      <span
                        className="swatch"
                        style={{ backgroundColor: def.color }}
                      />
                      <b>{def.short}</b>
                      <span className="m-tier">T{def.tier}</span>
                    </div>
                    <Sparkline
                      data={m.history}
                      color={def.color}
                      width={58}
                      height={16}
                      refLine={def.basePrice}
                    />
                    <div className="m-price">
                      <span>${m.price >= 100 ? m.price.toFixed(0) : m.price.toFixed(2)}</span>
                      <small className={pctVsBase >= 0 ? 'pos' : 'neg'}>
                        {pctVsBase >= 0 ? '+' : ''}
                        {pctVsBase.toFixed(0)}%
                      </small>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>

        {/* CENTER: TRUE 3D ISOMETRIC OFFICE CAT TOWER */}
        <main className="board-wrap">
          <IsoOffice3D
            state={state}
            viewedFloor={viewedFloor}
            selectedNodeId={selectedNodeId}
            selectedSlotId={selectedSlotId}
            selectedEdgeId={selectedEdgeId}
            movingFromNodeId={movingFromNodeId}
            onSelectSlot={(slotId) => {
              setSelectedSlotId(slotId);
              setSelectedNodeId(null);
              setSelectedEdgeId(null);
            }}
            onSelectNode={(nodeId) => {
              const n = state.nodes.find((x) => x.id === nodeId);
              setSelectedNodeId(nodeId);
              setSelectedSlotId(n?.slotId ?? null);
              setSelectedEdgeId(null);
            }}
            onSelectEdge={(edgeId) => {
              setSelectedEdgeId(edgeId);
              setSelectedNodeId(null);
              setSelectedSlotId(null);
            }}
            onUnlockSlot={(slotId) => setState((s) => unlockBuildingSlot(s, slotId))}
            onCompleteMove={(nodeId, targetSlotId) => {
              setState((s) => moveOrSwapNode(s, nodeId, targetSlotId));
              setMovingFromNodeId(null);
              setSelectedNodeId(nodeId);
              setSelectedSlotId(targetSlotId);
            }}
            onCancelMove={() => setMovingFromNodeId(null)}
          />
        </main>

        {/* RIGHT COLUMN: PINNED INSPECTOR / STAGE BUILDER + CONTRACTS + LOG */}
        <aside className="sidebar-right">
          <Inspector
            state={state}
            selectedNode={selectedNode}
            selectedSlotId={selectedSlotId}
            selectedEdge={selectedEdge}
            onUnlockSlot={(slotId) => setState((s) => unlockBuildingSlot(s, slotId))}
            onBuildInSlot={(bpId, slotId) => {
              setState((s) => {
                const next = buildNodeInSlot(s, bpId, slotId);
                const created = next.nodes.find((n) => n.slotId === slotId);
                if (created) setSelectedNodeId(created.id);
                return next;
              });
            }}
            onUpgradeNode={(id) => setState((s) => upgradeNode(s, id))}
            onStartMoveNode={(id) => setMovingFromNodeId(id)}
            onDeleteNode={(id) => {
              const n = state.nodes.find((x) => x.id === id);
              setState((s) => deleteNode(s, id));
              if (movingFromNodeId === id) setMovingFromNodeId(null);
              setSelectedNodeId(null);
              setSelectedSlotId(n?.slotId ?? null);
            }}
            onSelectEdge={(edgeId) => {
              setSelectedEdgeId(edgeId);
              setSelectedNodeId(null);
              setSelectedSlotId(null);
            }}
            onUpdateRules={(id, patch) =>
              setState((s) => updateNodeRules(s, id, patch))
            }
            onSetWarehouseResource={(id, res) =>
              setState((s) => setWarehouseResource(s, id, res))
            }
            onSetAllTradingAi={(enabled) =>
              setState((s) => setAllTradingDesksAi(s, enabled))
            }
            onUpgradeEdge={(id) => setState((s) => upgradeEdge(s, id))}
            onSetEdgePriority={(id, prio) =>
              setState((s) => setEdgePriority(s, id, prio))
            }
          />

          <div className="panel contracts-panel">
            <div className="panel-title">CLIENT CONTRACTS BOARD</div>
            {state.contracts.length === 0 ? (
              <div className="muted">Waiting for next feline client order...</div>
            ) : (
              <div className="contract-list">
                {state.contracts.map((c) => {
                  const res = RESOURCES[c.resource];
                  const pct = Math.min(100, (c.deliveredQty / c.requiredQty) * 100);
                  return (
                    <div
                      key={c.id}
                      className={`contract-card ${c.accepted ? 'accepted' : ''}`}
                      style={{ borderLeftColor: res.color }}
                    >
                      <div className="c-top">
                        <strong>{c.client}</strong>
                        <span className="c-timer">{Math.ceil(c.remainingSec)}s</span>
                      </div>
                      <div className="c-body">
                        Ship <b>{c.requiredQty} {res.short}</b> @{' '}
                        <b className="pos">${c.pricePerUnit.toFixed(1)}/u</b>
                      </div>
                      <div className="c-meta">
                        <span className="pos">Bonus +${c.bonusCash}</span>
                        <span className="neg">Penalty -${c.penaltyCash}</span>
                      </div>
                      {c.accepted ? (
                        <div className="c-prog-wrap">
                          <div className="util-track">
                            <div
                              className="util-fill"
                              style={{ width: `${pct}%`, backgroundColor: res.color }}
                            />
                          </div>
                          <span className="c-prog-txt">
                            {c.deliveredQty.toFixed(1)} / {c.requiredQty}
                          </span>
                        </div>
                      ) : (
                        <button
                          className="btn-primary btn-sm"
                          onClick={() => setState((s) => acceptContract(s, c.id))}
                        >
                          ACCEPT ORDER
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="panel log-panel">
            <div className="panel-title">OFFICE CHATTER &amp; LOG</div>
            <div className="log-list">
              {state.logs.slice(0, 8).map((l) => (
                <div key={l.id} className={`log-line ${l.tone}`}>
                  <span className="log-t">[{formatDuration(l.timeSec)}]</span> {l.text}
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>

      {showSaves && (
        <SaveModal
          state={state}
          onLoadState={handleLoadState}
          onClose={() => setShowSaves(false)}
        />
      )}

      {showUpgrades && (
        <UpgradesModal
          state={state}
          onUnlockTech={(id) => setState((s) => unlockTechStage(s, id))}
          onBuyUpgrade={(id) => setState((s) => buyUpgrade(s, id))}
          onClose={() => setShowUpgrades(false)}
        />
      )}
    </div>
  );
};

export default App;
