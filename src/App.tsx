import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  acceptContract,
  acknowledgeUnlockGuide,
  advanceTutorialStep,
  buildNodeInSlot,
  buyNewFloor,
  buyUpgrade,
  buyYardExpansion,
  createInitialState,
  deleteNode,
  dismissAllUnlockGuides,
  dismissTutorial,
  getNextAvailableTech,
  getNextFloorCost,
  getNextYardExpansionCost,
  getVisibleCatCount,
  hasTech,
  hasUpgrade,
  isResourceUnlocked,
  MAX_FLOORS,
  MAX_YARD_EXPANSIONS,
  moveOrSwapNode,
  repayDebt,
  restartTutorial,
  setAllTradingDesksAi,
  setEdgePriority,
  setWarehouseResource,
  stepSimulation,
  takeEmergencyLoan,
  toggleUnlockGuides,
  unlockBuildingSlot,
  unlockTechStage,
  updateNodeRules,
  upgradeEdge,
  upgradeNode,
} from './engine/sim';
import {
  autosaveSession,
  clearSimState,
  createNewSaveSlot,
  getActiveSlotId,
  loadSimState,
  saveSimState,
  setActiveSlotId,
} from './engine/storage';
import { BLUEPRINTS, RESOURCE_LIST, RESOURCES, UPGRADES } from './game/marginConfig';
import { TUTORIAL_STEPS, UNLOCK_GUIDES } from './game/tutorialConfig';
import { SimState } from './engine/types';
import { IsoOffice3D } from './components/IsoOffice3D';
import { Inspector, InspectorTutorialHighlight } from './components/Inspector';
import { Sparkline } from './components/Sparkline';
import { SaveModal } from './components/SaveModal';
import { UpgradesModal } from './components/UpgradesModal';
import { GuidePlaybookModal, TutorialCoach } from './components/TutorialCoach';
import { CouriersModal } from './components/CouriersModal';
import { simAudio } from './engine/audio';

const TICK_MS = 100;

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

function getDefaultSelection(st: SimState): { nodeId: string | null; slotId: string | null } {
  if (st.nodes.length === 0) {
    return { nodeId: null, slotId: null };
  }
  const preferred =
    st.nodes.find((n) => BLUEPRINTS[n.blueprintId]?.kind === 'PROCESSOR') ?? st.nodes[0];
  return { nodeId: preferred.id, slotId: preferred.slotId };
}

export const App: React.FC = () => {
  const [state, setState] = useState<SimState>(() => loadSimState() ?? createInitialState());
  const stateRef = useRef(state);
  stateRef.current = state;

  const [activeSlotId, setActiveSlotIdState] = useState<string | null>(() => getActiveSlotId());
  const [viewedFloor, setViewedFloor] = useState<number | 'ALL' | 'ROOFTOP'>(1);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    () => getDefaultSelection(state).nodeId
  );
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(
    () => getDefaultSelection(state).slotId
  );
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [movingFromNodeId, setMovingFromNodeId] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [showSaves, setShowSaves] = useState(false);
  const [showUpgrades, setShowUpgrades] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [showCouriers, setShowCouriers] = useState(false);

  const contractsPanelRef = useRef<HTMLDivElement>(null);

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

  // Autosave session + active slot every 5s and beforeunload
  useEffect(() => {
    const t = setInterval(() => autosaveSession(stateRef.current), 5000);
    const onUnload = () => autosaveSession(stateRef.current);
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
        setShowGuide(false);
        setShowCouriers(false);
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

  // --- Active Tutorial Step & Contextual Unlock Guide ---
  const activeTutorialStep = useMemo(() => {
    const tut = state.tutorial;
    if (!tut || !tut.active || tut.dismissed || tut.step === 'COMPLETE') return null;
    return TUTORIAL_STEPS.find((s) => s.id === tut.step) ?? null;
  }, [state.tutorial]);

  const activeUnlockGuideId = useMemo(() => {
    if (activeTutorialStep) return null;
    const tut = state.tutorial;
    if (!tut || !tut.showUnlockGuides || tut.pendingGuides.length === 0) return null;
    return tut.pendingGuides[0];
  }, [activeTutorialStep, state.tutorial]);

  const activeUnlockGuide = activeUnlockGuideId ? UNLOCK_GUIDES[activeUnlockGuideId] : null;

  // Compute live target highlights for 3D scene, Inspector, and Contracts
  const tutorialTargets = useMemo(() => {
    if (!activeTutorialStep) {
      return {
        slotId: null as string | null,
        nodeId: null as string | null,
        inspector: null as InspectorTutorialHighlight | null,
        highlightContracts: false,
      };
    }

    const occupied = new Set(state.nodes.map((n) => n.slotId));
    const pickEmptySlot = (preferred: string[], prefix: string) => {
      for (const s of preferred) {
        if (state.unlockedSlots.includes(s) && !occupied.has(s)) return s;
      }
      return (
        state.unlockedSlots.find((s) => s.startsWith(prefix) && !occupied.has(s)) ?? null
      );
    };

    let slotId: string | null = null;
    let nodeId: string | null = null;

    switch (activeTutorialStep.id) {
      case 'BUILD_ORE':
        slotId = pickEmptySlot(['Y1', 'Y2', 'Y3'], 'Y');
        break;
      case 'BUILD_ENERGY':
        slotId = pickEmptySlot(['Y2', 'Y1', 'Y3'], 'Y');
        break;
      case 'BUILD_SMELTER':
        slotId = pickEmptySlot(['F1_R1', 'F1_R2', 'F1_R3'], 'F1_R');
        break;
      case 'BUILD_SELLER':
        slotId = pickEmptySlot(['F1_R2', 'F1_R1', 'F1_R3'], 'F1_R');
        break;
      case 'SET_MAX_BUY': {
        const imp =
          state.nodes.find((n) => n.blueprintId === 'IMP_ORE') ??
          state.nodes.find((n) => BLUEPRINTS[n.blueprintId]?.kind === 'IMPORTER');
        nodeId = imp?.id ?? null;
        break;
      }
      case 'SET_MIN_SELL': {
        const sell =
          state.nodes.find((n) => n.blueprintId === 'SELL_ALLOY') ??
          state.nodes.find((n) => BLUEPRINTS[n.blueprintId]?.kind === 'SELLER');
        nodeId = sell?.id ?? null;
        break;
      }
      case 'UPGRADE_STATION': {
        const target =
          state.nodes.find((n) => n.blueprintId === 'PROC_SMELTER') ??
          state.nodes.find((n) => n.blueprintId === 'SELL_ALLOY') ??
          state.nodes[0];
        nodeId = target?.id ?? null;
        break;
      }
      default:
        break;
    }

    const inspector: InspectorTutorialHighlight | null =
      activeTutorialStep.highlightBlueprintId ||
      activeTutorialStep.highlightIndoorTab ||
      activeTutorialStep.highlightRule
        ? {
            blueprintId: activeTutorialStep.highlightBlueprintId,
            indoorTab: activeTutorialStep.highlightIndoorTab,
            rule: activeTutorialStep.highlightRule,
          }
        : null;

    return {
      slotId,
      nodeId,
      inspector,
      highlightContracts: Boolean(activeTutorialStep.highlightContracts),
    };
  }, [activeTutorialStep, state.nodes, state.unlockedSlots]);

  const handleFocusStepTarget = () => {
    if (!activeTutorialStep) return;
    if (tutorialTargets.slotId) {
      setViewedFloor(1);
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      setSelectedSlotId(tutorialTargets.slotId);
      simAudio.click();
    } else if (tutorialTargets.nodeId) {
      const targetNode = state.nodes.find((n) => n.id === tutorialTargets.nodeId);
      if (targetNode) {
        setViewedFloor(targetNode.floor === 0 ? 1 : targetNode.floor);
        setSelectedNodeId(targetNode.id);
        setSelectedSlotId(targetNode.slotId);
        setSelectedEdgeId(null);
        simAudio.click();
      }
    } else if (tutorialTargets.highlightContracts) {
      contractsPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      simAudio.click();
    }
  };

  const handleReset = () => {
    if (
      !window.confirm(
        'Start a fresh Paw Street Tower with the setup tutorial? (Your saved slots stay safe!)'
      )
    ) {
      return;
    }
    clearSimState();
    setActiveSlotId(null);
    setActiveSlotIdState(null);
    const fresh = createInitialState();
    saveSimState(fresh);
    setState(fresh);
    setViewedFloor(1);
    setSelectedNodeId(null);
    setSelectedSlotId(null);
    setSelectedEdgeId(null);
    setMovingFromNodeId(null);
  };

  const handleLoadState = (loaded: SimState, slotId: string | null) => {
    saveSimState(loaded);
    setActiveSlotId(slotId);
    setActiveSlotIdState(slotId);
    setState(loaded);
    setViewedFloor(1);
    const defSel = getDefaultSelection(loaded);
    setSelectedNodeId(defSel.nodeId);
    setSelectedSlotId(defSel.slotId);
    setSelectedEdgeId(null);
    setMovingFromNodeId(null);
  };

  const handleStartNewGameInSlot = (slotName: string, skipTutorial: boolean) => {
    // 1) Safely preserve current run before starting a brand-new game in a new slot!
    if (activeSlotId) {
      autosaveSession(stateRef.current);
    } else if (stateRef.current.nodes.length > 0) {
      createNewSaveSlot('Previous Tower', stateRef.current, false);
    }

    // 2) Create fresh state, bind it to a brand-new save slot, and switch to it
    const fresh = createInitialState({ skipTutorial });
    const created = createNewSaveSlot(slotName, fresh, true);
    saveSimState(fresh);
    setActiveSlotIdState(created.slotId);
    setState(fresh);
    setViewedFloor(1);
    const defSel = getDefaultSelection(fresh);
    setSelectedNodeId(defSel.nodeId);
    setSelectedSlotId(defSel.slotId);
    setSelectedEdgeId(null);
    setMovingFromNodeId(null);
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
  const guideHighlight = activeUnlockGuide?.highlightTarget ?? null;
  const jammedRouteCount = state.edges.filter((e) => e.congested).length;

  const handleUpgradeAllJammed = () => {
    setState((prev) => {
      let next = prev;
      const jammed = prev.edges
        .filter((e) => e.congested)
        .sort((a, b) => a.level - b.level);
      for (const e of jammed) {
        next = upgradeEdge(next, e.id);
      }
      return next;
    });
  };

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
          <div className="kpi kpi-curve">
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
            className={`btn-xs btn-fixed-research ${affordableResearchCount > 0 ? 'btn-primary' : ''}`}
            onClick={() => setShowUpgrades(true)}
            title="Research New Tech Stages & Office Perks"
          >
            🔬 RESEARCH {affordableResearchCount > 0 ? `(${affordableResearchCount})` : ''}
          </button>

          <button
            className={`btn-xs btn-fixed-routes ${jammedRouteCount > 0 ? 'btn-warn' : ''}`}
            onClick={() => setShowCouriers(true)}
            title="Manage & Upgrade Courier Cat Delivery Routes"
          >
            🐾 {jammedRouteCount > 0 ? `${jammedRouteCount} JAM` : 'ROUTES'}
          </button>

          <button
            className="btn-xs"
            onClick={() => setShowGuide(true)}
            title="Open Coach Whiskers Tutorial & Unlock Playbook"
          >
            🎓 GUIDE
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
      <div
        className={`shock-banner ${state.activeShock ? 'active' : 'calm'} ${
          guideHighlight === 'MARKET_BANNER' ? 'tutorial-pulse' : ''
        }`}
      >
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
              <div
                className={`next-tech-card ${
                  guideHighlight === 'NEXT_TECH' ? 'tutorial-pulse' : ''
                }`}
              >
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
              {canSeeFloorExpansion && state.floorsUnlocked < MAX_FLOORS && (
                <button
                  className={`btn-secondary floor-buy-btn ${
                    guideHighlight === 'FLOOR_BUY' ? 'tutorial-pulse' : ''
                  }`}
                  disabled={state.cash < nextFloorCost}
                  onClick={handleBuyFloor}
                >
                  + BUILD FLOOR {state.floorsUnlocked + 1} (${nextFloorCost.toLocaleString()})
                </button>
              )}

              {canSeeYardExpansion && (() => {
                const curYard = state.yardExpansions ?? 1;
                const yCost = getNextYardExpansionCost(curYard);
                const nextYardLabel = curYard === 1 ? 'WEST YARD' : 'NORTH YARD';
                const firstNewLot = curYard === 1 ? 'Y7' : 'Y13';
                return (
                  <button
                    className={`btn-secondary floor-buy-btn ${
                      guideHighlight === 'YARD_BUY' ? 'tutorial-pulse' : ''
                    }`}
                    disabled={state.cash < yCost}
                    onClick={() => {
                      if (state.cash < yCost) return;
                      setState((s) => buyYardExpansion(s));
                      setViewedFloor(1);
                      setSelectedNodeId(null);
                      setSelectedEdgeId(null);
                      setSelectedSlotId(firstNewLot);
                    }}
                  >
                    + EXPAND {nextYardLabel} (+6 LOTS · ${yCost.toLocaleString()})
                  </button>
                );
              })()}

              {state.floorsUnlocked >= MAX_FLOORS && (
                <button
                  className={`floor-btn rooftop-party ${viewedFloor === 'ROOFTOP' ? 'active' : ''}`}
                  onClick={() => setViewedFloor('ROOFTOP')}
                >
                  <span>🌴 ROOFTOP PARTY</span>
                  <span className="floor-badge">BAR & POOL</span>
                </button>
              )}

              {state.floorsUnlocked > 1 && (
                <button
                  className={`floor-btn tower-all ${viewedFloor === 'ALL' ? 'active' : ''}`}
                  onClick={() => setViewedFloor('ALL')}
                >
                  <span>🏙️ ALL FLOORS</span>
                  <span className="floor-badge">{state.floorsUnlocked}F</span>
                </button>
              )}

              {state.floorsUnlocked >= 5 && state.floorsUnlocked < MAX_FLOORS && (
                <div className="rooftop-teaser">
                  🌴 Reach Floor {MAX_FLOORS} to unlock the Rooftop Sky-Bar & Pool Deck!
                </div>
              )}

              {Array.from(
                { length: state.floorsUnlocked },
                (_, idx) => state.floorsUnlocked - idx
              ).map((f) => {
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
              })}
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
                    <div className="m-name-col" title={`${def.name} (${def.short})`}>
                      <div className="m-name">
                        <span
                          className="swatch"
                          style={{ backgroundColor: def.color }}
                        />
                        <b>{def.short}</b>
                        <span className="m-tier">T{def.tier}</span>
                      </div>
                      <span className="m-fullname">{def.name}</span>
                    </div>
                    <Sparkline
                      data={m.history}
                      color={def.color}
                      width={52}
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

        {/* CENTER: TRUE 3D ISOMETRIC OFFICE CAT TOWER + COACH WHISKERS OVERLAY */}
        <main className="board-wrap">
          <IsoOffice3D
            state={state}
            viewedFloor={viewedFloor}
            selectedNodeId={selectedNodeId}
            selectedSlotId={selectedSlotId}
            selectedEdgeId={selectedEdgeId}
            movingFromNodeId={movingFromNodeId}
            tutorialHighlightSlotId={tutorialTargets.slotId}
            tutorialHighlightNodeId={tutorialTargets.nodeId}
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

          <TutorialCoach
            state={state}
            activeStep={activeTutorialStep}
            activeUnlockGuideId={activeUnlockGuideId}
            onFocusStepTarget={handleFocusStepTarget}
            onAdvanceStep={() => setState((s) => advanceTutorialStep(s))}
            onSkipTutorial={() => setState((s) => dismissTutorial(s))}
            onAckGuide={(id) => setState((s) => acknowledgeUnlockGuide(s, id))}
            onDismissAllGuides={() => setState((s) => dismissAllUnlockGuides(s))}
            onOpenPlaybook={() => setShowGuide(true)}
            moveBannerVisible={Boolean(movingFromNodeId)}
          />
        </main>

        {/* RIGHT COLUMN: PINNED INSPECTOR / STAGE BUILDER + CONTRACTS + LOG */}
        <aside className="sidebar-right">
          <Inspector
            state={state}
            selectedNode={selectedNode}
            selectedSlotId={selectedSlotId}
            selectedEdge={selectedEdge}
            tutorialHighlight={tutorialTargets.inspector}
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
            onOpenCouriersModal={() => setShowCouriers(true)}
          />

          <div
            ref={contractsPanelRef}
            className={`panel contracts-panel ${
              tutorialTargets.highlightContracts ? 'tutorial-panel-focus' : ''
            }`}
          >
            <div className="panel-title">CLIENT CONTRACTS BOARD</div>
            {state.contracts.length === 0 ? (
              <div className="muted">Waiting for next feline client order...</div>
            ) : (
              <div className="contract-list">
                {state.contracts.map((c, idx) => {
                  const res = RESOURCES[c.resource];
                  const pct = Math.min(100, (c.deliveredQty / c.requiredQty) * 100);
                  const pulseAccept =
                    tutorialTargets.highlightContracts && !c.accepted && idx === 0;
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
                        Ship{' '}
                        <b>
                          {c.requiredQty} {res.name} ({res.short})
                        </b>{' '}
                        @ <b className="pos">${c.pricePerUnit.toFixed(1)}/u</b>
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
                          className={`btn-primary btn-sm ${
                            pulseAccept ? 'tutorial-pulse' : ''
                          }`}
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
          activeSlotId={activeSlotId}
          onActiveSlotChange={setActiveSlotIdState}
          onLoadState={handleLoadState}
          onStartNewGameInSlot={handleStartNewGameInSlot}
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

      {showGuide && (
        <GuidePlaybookModal
          state={state}
          onRestartTutorial={() => setState((s) => restartTutorial(s))}
          onToggleUnlockGuides={(enabled) => setState((s) => toggleUnlockGuides(s, enabled))}
          onClose={() => setShowGuide(false)}
        />
      )}

      {showCouriers && (
        <CouriersModal
          state={state}
          onUpgradeEdge={(id) => setState((s) => upgradeEdge(s, id))}
          onSetEdgePriority={(id, prio) => setState((s) => setEdgePriority(s, id, prio))}
          onUpgradeAllJammed={handleUpgradeAllJammed}
          onFocusNode={(nodeId) => {
            const n = state.nodes.find((x) => x.id === nodeId);
            if (!n) return;
            setViewedFloor(n.floor === 0 ? 1 : n.floor);
            setSelectedNodeId(n.id);
            setSelectedSlotId(n.slotId);
            setSelectedEdgeId(null);
          }}
          onClose={() => setShowCouriers(false)}
        />
      )}
    </div>
  );
};

export default App;
