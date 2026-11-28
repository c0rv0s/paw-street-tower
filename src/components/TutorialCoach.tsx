import React, { useState } from 'react';
import { SimState, UnlockGuideId } from '../engine/types';
import {
  TUTORIAL_STEPS,
  TutorialStepDef,
  UNLOCK_GUIDE_LIST,
  UNLOCK_GUIDES,
} from '../game/tutorialConfig';
import { hasTech } from '../engine/sim';

const CoachCatAvatar: React.FC<{ size?: number }> = ({ size = 34 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    className="coach-avatar"
    aria-hidden="true"
  >
    <rect x="2" y="2" width="60" height="60" rx="16" fill="#fef3c7" stroke="#f59e0b" strokeWidth="3" />
    <path d="M14 31 L12 11 L28 20 Z" fill="#f59e0b" stroke="#473322" strokeWidth="2.8" strokeLinejoin="round" />
    <path d="M50 31 L52 11 L36 20 Z" fill="#f59e0b" stroke="#473322" strokeWidth="2.8" strokeLinejoin="round" />
    <path d="M16 26 L15.5 16 L24 21 Z" fill="#f9a8d4" />
    <path d="M48 26 L48.5 16 L40 21 Z" fill="#f9a8d4" />
    <ellipse cx="32" cy="36" rx="20" ry="17" fill="#fbbf24" stroke="#473322" strokeWidth="2.8" />
    <ellipse cx="32" cy="40" rx="11" ry="8" fill="#fef9ec" />
    {/* Tiny professor glasses */}
    <circle cx="24" cy="34" r="5" fill="#ffffff" stroke="#473322" strokeWidth="2.2" />
    <circle cx="40" cy="34" r="5" fill="#ffffff" stroke="#473322" strokeWidth="2.2" />
    <line x1="29" y1="34" x2="35" y2="34" stroke="#473322" strokeWidth="2.2" />
    <circle cx="24.5" cy="34" r="2.2" fill="#2b2118" />
    <circle cx="40.5" cy="34" r="2.2" fill="#2b2118" />
    <circle cx="23.6" cy="33" r="0.9" fill="#ffffff" />
    <circle cx="39.6" cy="33" r="0.9" fill="#ffffff" />
    <polygon points="30,39 34,39 32,41.5" fill="#f472b6" />
    <path d="M28.5 42.5 Q30.5 44.5 32 42.5 Q33.5 44.5 35.5 42.5" fill="none" stroke="#473322" strokeWidth="1.9" strokeLinecap="round" />
    <polygon points="32,49 28.5,56 32,59 35.5,56" fill="#ef4444" stroke="#473322" strokeWidth="1.8" strokeLinejoin="round" />
  </svg>
);

export interface TutorialCoachProps {
  state: SimState;
  activeStep: TutorialStepDef | null;
  activeUnlockGuideId: UnlockGuideId | null;
  onFocusStepTarget: () => void;
  onAdvanceStep: () => void;
  onSkipTutorial: () => void;
  onAckGuide: (id: UnlockGuideId) => void;
  onDismissAllGuides: () => void;
  onOpenPlaybook: () => void;
  moveBannerVisible: boolean;
}

export const TutorialCoach: React.FC<TutorialCoachProps> = ({
  state,
  activeStep,
  activeUnlockGuideId,
  onFocusStepTarget,
  onAdvanceStep,
  onSkipTutorial,
  onAckGuide,
  onDismissAllGuides,
  onOpenPlaybook,
  moveBannerVisible,
}) => {
  const [minimized, setMinimized] = useState(false);

  // 1) Active Setup Tutorial Card
  if (activeStep) {
    const stepDone = activeStep.isComplete(state);
    const total = TUTORIAL_STEPS.length;
    const pct = Math.round(((activeStep.stepNum - (stepDone ? 0 : 1)) / total) * 100);

    if (minimized) {
      return (
        <button
          className="coach-pill"
          onClick={() => setMinimized(false)}
          title="Expand Tutorial Guide"
        >
          <span>🐱</span>
          <strong>
            Step {activeStep.stepNum}/{total}: {activeStep.title}
          </strong>
          <span className="coach-pill-open">OPEN</span>
        </button>
      );
    }

    return (
      <div className="coach-card">
        <div className="coach-head">
          <CoachCatAvatar size={34} />
          <div className="coach-head-txt">
            <div className="coach-badge-row">
              <span className="coach-badge">
                COACH WHISKERS · STEP {activeStep.stepNum} / {total}
              </span>
              <div className="coach-head-btns">
                <button
                  className="coach-icon-btn"
                  onClick={() => setMinimized(true)}
                  title="Minimize"
                >
                  −
                </button>
                <button
                  className="coach-icon-btn"
                  onClick={onSkipTutorial}
                  title="Skip Setup Tutorial"
                >
                  Skip
                </button>
              </div>
            </div>
            <div className="coach-title">{activeStep.title}</div>
          </div>
        </div>

        <div className="coach-progress-track">
          <div className="coach-progress-fill" style={{ width: `${Math.max(8, pct)}%` }} />
        </div>

        <p className="coach-body">{activeStep.body}</p>

        {activeStep.tip && <div className="coach-tip">💡 {activeStep.tip}</div>}

        {stepDone && activeStep.confirmToAdvance && (
          <div className="coach-done-banner">✓ {activeStep.confirmPrompt}</div>
        )}

        <div className="coach-actions">
          {stepDone && activeStep.confirmToAdvance ? (
            <button className="btn-primary coach-main-btn tutorial-pulse" onClick={onAdvanceStep}>
              CONTINUE →
            </button>
          ) : (
            <button className="btn-secondary coach-main-btn" onClick={onFocusStepTarget}>
              👉 {activeStep.actionLabel}
            </button>
          )}
          {activeStep.stepNum === total && (
            <button className="btn-xs" onClick={onAdvanceStep}>
              Finish
            </button>
          )}
        </div>
      </div>
    );
  }

  // 2) Contextual New-Unlock Guide Card
  if (activeUnlockGuideId) {
    const guide = UNLOCK_GUIDES[activeUnlockGuideId];
    if (!guide) return null;
    const queuedCount = state.tutorial.pendingGuides.length;

    return (
      <div className="coach-card unlock-mode">
        <div className="coach-head">
          <CoachCatAvatar size={34} />
          <div className="coach-head-txt">
            <div className="coach-badge-row">
              <span className="coach-badge unlock">✨ {guide.badge}</span>
              <div className="coach-head-btns">
                {queuedCount > 1 && (
                  <button className="coach-icon-btn" onClick={onDismissAllGuides}>
                    Clear All ({queuedCount})
                  </button>
                )}
              </div>
            </div>
            <div className="coach-title">{guide.title}</div>
          </div>
        </div>

        <p className="coach-body">{guide.summary}</p>

        <ul className="coach-bullets">
          {guide.bullets.map((b, i) => (
            <li key={i}>{b}</li>
          ))}
        </ul>

        <div className="coach-actions">
          <button
            className="btn-primary coach-main-btn"
            onClick={() => onAckGuide(activeUnlockGuideId)}
          >
            {queuedCount > 1 ? `GOT IT! (${queuedCount - 1} MORE) →` : 'GOT IT!'}
          </button>
          <button className="btn-xs" onClick={onOpenPlaybook}>
            Playbook
          </button>
        </div>
      </div>
    );
  }

  return null;
};

// --- GUIDE PLAYBOOK MODAL (re-open any unlocked guide or resume setup tutorial!) ---

interface GuidePlaybookModalProps {
  state: SimState;
  onRestartTutorial: () => void;
  onToggleUnlockGuides: (enabled: boolean) => void;
  onClose: () => void;
}

export const GuidePlaybookModal: React.FC<GuidePlaybookModalProps> = ({
  state,
  onRestartTutorial,
  onToggleUnlockGuides,
  onClose,
}) => {
  const isGuideRelevant = (id: UnlockGuideId): boolean => {
    if (
      state.tutorial.seenGuides.includes(id) ||
      state.tutorial.pendingGuides.includes(id)
    ) {
      return true;
    }
    switch (id) {
      case 'GUIDE_FIRST_RESEARCH':
      case 'GUIDE_MARKET_SHOCK':
      case 'GUIDE_WAREHOUSE':
        return true;
      case 'GUIDE_FLOOR_EXPANSION':
        return state.floorsUnlocked > 1 || hasTech(state, 'TECH_SILICON');
      case 'GUIDE_YARD_EXPANSION':
        return state.yardExpansions > 1 || hasTech(state, 'TECH_SILICON');
      case 'GUIDE_TECH_SILICON':
        return hasTech(state, 'TECH_SILICON');
      case 'GUIDE_TECH_POLYMER':
        return hasTech(state, 'TECH_POLYMER');
      case 'GUIDE_TECH_COMPUTERS':
        return hasTech(state, 'TECH_COMPUTERS');
      case 'GUIDE_TECH_QUANT_AI':
        return hasTech(state, 'TECH_QUANT_AI');
      case 'GUIDE_TECH_DATACENTER':
        return hasTech(state, 'TECH_DATACENTER');
      default:
        return false;
    }
  };

  const unlockedGuides = UNLOCK_GUIDE_LIST.filter((g) => isGuideRelevant(g.id));
  const hiddenCount = UNLOCK_GUIDE_LIST.length - unlockedGuides.length;
  const completedSteps = TUTORIAL_STEPS.filter((s) => s.isComplete(state)).length;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>🎓 COACH WHISKERS&apos; TOWER PLAYBOOK</span>
          <button className="btn-xs" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="playbook-toolbar">
          <label className="rule-toggle">
            <input
              type="checkbox"
              checked={state.tutorial.showUnlockGuides}
              onChange={(e) => onToggleUnlockGuides(e.target.checked)}
            />
            <span>
              <strong>Show live pop-up tips</strong> whenever new tech, shocks, or expansions unlock
            </span>
          </label>
          <button
            className="btn-secondary btn-xs"
            onClick={() => {
              onRestartTutorial();
              onClose();
            }}
          >
            {state.tutorial.active ? '🎯 Show Active Step' : '🔁 Re-open Setup Checklist'}
          </button>
        </div>

        <div className="rd-grid">
          {/* LEFT: STARTER SETUP CHECKLIST */}
          <div>
            <div className="sub-title" style={{ marginBottom: 8 }}>
              STARTER SETUP CHECKLIST ({completedSteps}/{TUTORIAL_STEPS.length})
            </div>
            <div className="upgrade-list">
              {TUTORIAL_STEPS.map((step) => {
                const done = step.isComplete(state);
                const isCurrent = state.tutorial.active && state.tutorial.step === step.id;
                return (
                  <div
                    key={step.id}
                    className={`upgrade-card ${done ? 'owned' : isCurrent ? 'next-tech' : ''}`}
                  >
                    <div className="u-top">
                      <strong>
                        {step.stepNum}. {step.title}
                      </strong>
                      <span className={done ? 'pos' : 'muted'}>
                        {done ? '✓ DONE' : isCurrent ? '● ACTIVE' : 'PENDING'}
                      </span>
                    </div>
                    <div className="u-desc">{step.body}</div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* RIGHT: UNLOCKED MECHANIC & TECH GUIDES */}
          <div>
            <div className="sub-title" style={{ marginBottom: 8 }}>
              UNLOCKED MECHANICS &amp; TECH GUIDES
            </div>
            <div className="upgrade-list">
              {unlockedGuides.map((g) => (
                <div key={g.id} className="upgrade-card">
                  <div className="u-top">
                    <strong>{g.title}</strong>
                    <span className="zone-badge">{g.badge}</span>
                  </div>
                  <div className="u-desc" style={{ marginBottom: 3 }}>
                    {g.summary}
                  </div>
                  <ul className="playbook-bullets">
                    {g.bullets.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                </div>
              ))}
              {hiddenCount > 0 && (
                <div className="muted" style={{ fontSize: 10, padding: '4px 2px' }}>
                  🔒 {hiddenCount} more unlock guide{hiddenCount > 1 ? 's' : ''} will appear here as you research higher Tech Stages!
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
