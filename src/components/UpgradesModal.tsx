import React from 'react';
import { SimState, TechStageId, UpgradeId } from '../engine/types';
import { MILESTONES, TECH_STAGES, UPGRADES } from '../game/marginConfig';
import { getNextAvailableTech, hasTech, hasUpgrade } from '../engine/sim';

interface UpgradesModalProps {
  state: SimState;
  onUnlockTech: (id: TechStageId) => void;
  onBuyUpgrade: (id: UpgradeId) => void;
  onClose: () => void;
}

export const UpgradesModal: React.FC<UpgradesModalProps> = ({
  state,
  onUnlockTech,
  onBuyUpgrade,
  onClose,
}) => {
  const nextTech = getNextAvailableTech(state);

  // Only show completed tech stages + the ONE next stage so players aren't overwhelmed!
  const visibleTechs = TECH_STAGES.filter(
    (t) => hasTech(state, t.id) || (nextTech && t.id === nextTech.id)
  );
  const remainingCount = TECH_STAGES.length - visibleTechs.length;

  // Only show office upgrades relevant to currently researched tech stages
  const visibleUpgrades = UPGRADES.filter(
    (u) => hasUpgrade(state, u.id) || hasTech(state, u.requiredTech)
  );

  // Show completed milestones + next 2 uncompleted milestones
  const completedM = MILESTONES.filter((m) => state.completedMilestones.includes(m.id));
  const pendingM = MILESTONES.filter((m) => !state.completedMilestones.includes(m.id)).slice(0, 2);
  const visibleMilestones = [...pendingM, ...completedM];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>🔬 RESEARCH TECH TREE &amp; OFFICE PERKS (CASH: ${Math.floor(state.cash).toLocaleString()})</span>
          <button className="btn-xs" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="rd-grid">
          {/* LEFT: PROGRESSIVE TECH TREE (ONE STAGE AT A TIME) */}
          <div>
            <div className="sub-title" style={{ marginBottom: 8 }}>
              TECH RESEARCH (UNLOCKS NEW MARKETS &amp; DESKS)
            </div>
            <div className="upgrade-list">
              {visibleTechs.map((t) => {
                const owned = hasTech(state, t.id);
                const canAfford = state.cash >= t.cost;
                return (
                  <div
                    key={t.id}
                    className={`upgrade-card ${owned ? 'owned' : 'next-tech'}`}
                  >
                    <div className="u-top">
                      <strong>{t.name}</strong>
                      {owned ? (
                        <span className="pos">✓ RESEARCHED</span>
                      ) : (
                        <button
                          className="btn-primary btn-xs"
                          disabled={!canAfford}
                          onClick={() => onUnlockTech(t.id)}
                        >
                          RESEARCH ${t.cost.toLocaleString()}
                        </button>
                      )}
                    </div>
                    <div className="u-unlocks">{t.unlocksSummary}</div>
                    <div className="u-desc">{t.description}</div>
                  </div>
                );
              })}

              {remainingCount > 0 && (
                <div className="muted" style={{ fontSize: 10, padding: '4px 2px' }}>
                  🔒 {remainingCount} more advanced tech stage{remainingCount > 1 ? 's' : ''} will reveal as you progress.
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: OFFICE PERKS + ACTIVE MILESTONES */}
          <div>
            <div className="sub-title" style={{ marginBottom: 8 }}>
              OFFICE PERKS
            </div>
            <div className="upgrade-list" style={{ marginBottom: 14 }}>
              {visibleUpgrades.map((u) => {
                const owned = hasUpgrade(state, u.id);
                const canAfford = state.cash >= u.cost;
                return (
                  <div key={u.id} className={`upgrade-card ${owned ? 'owned' : ''}`}>
                    <div className="u-top">
                      <strong>{u.name}</strong>
                      {owned ? (
                        <span className="pos">✓ OWNED</span>
                      ) : (
                        <button
                          className="btn-primary btn-xs"
                          disabled={!canAfford}
                          onClick={() => onBuyUpgrade(u.id)}
                        >
                          BUY ${u.cost.toLocaleString()}
                        </button>
                      )}
                    </div>
                    <div className="u-desc">{u.description}</div>
                  </div>
                );
              })}
            </div>

            <div className="sub-title" style={{ marginBottom: 8 }}>
              CORPORATE MILESTONES (AUTO-GRANTED)
            </div>
            <div className="upgrade-list">
              {visibleMilestones.map((m) => {
                const done = state.completedMilestones.includes(m.id);
                return (
                  <div key={m.id} className={`upgrade-card ${done ? 'owned' : ''}`}>
                    <div className="u-top">
                      <strong>{m.title}</strong>
                      <span className={done ? 'pos' : 'bp-cost'}>
                        {done ? '✓ CLAIMED' : `+$${m.rewardCash.toLocaleString()}`}
                      </span>
                    </div>
                    <div className="u-desc">{m.description}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
