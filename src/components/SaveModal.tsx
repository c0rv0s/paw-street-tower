import React, { useState } from 'react';
import { SimState } from '../engine/types';
import {
  createNewSaveSlot,
  deleteSaveSlot,
  exportSaveJson,
  importSaveJson,
  listSaveSlots,
  renameSaveSlot,
  SaveSlotId,
  SaveSlotRecord,
  saveToSlot,
  setActiveSlotId,
} from '../engine/storage';
import { simAudio } from '../engine/audio';

interface SaveModalProps {
  state: SimState;
  activeSlotId: string | null;
  onActiveSlotChange: (slotId: string | null) => void;
  onLoadState: (loaded: SimState, slotId: string | null) => void;
  onStartNewGameInSlot: (slotName: string, skipTutorial: boolean) => void;
  onClose: () => void;
}

function fmtTime(ts: number): string {
  const d = new Date(ts);
  return `${d.toLocaleDateString()} ${d.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

export const SaveModal: React.FC<SaveModalProps> = ({
  state,
  activeSlotId,
  onActiveSlotChange,
  onLoadState,
  onStartNewGameInSlot,
  onClose,
}) => {
  const [slots, setSlots] = useState<SaveSlotRecord[]>(() => listSaveSlots());
  const [nameEdits, setNameEdits] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const s of listSaveSlots()) map[s.slotId] = s.name;
    return map;
  });
  const [newSaveName, setNewSaveName] = useState(() => `Tower Save #${listSaveSlots().length + 1}`);
  const [newGameName, setNewGameName] = useState(() => `New Tower #${listSaveSlots().length + 1}`);
  const [withTutorial, setWithTutorial] = useState(true);
  const [importText, setImportText] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const refreshSlots = () => {
    const next = listSaveSlots();
    setSlots(next);
    setNameEdits((prev) => {
      const updated = { ...prev };
      for (const rec of next) {
        if (updated[rec.slotId] === undefined) updated[rec.slotId] = rec.name;
      }
      return updated;
    });
    setNewSaveName(`Tower Save #${next.length + 1}`);
    setNewGameName(`New Tower #${next.length + 1}`);
  };

  const activeRec = slots.find((s) => s.slotId === activeSlotId) ?? null;

  const handleSaveToNewSlot = () => {
    // Keep any previous active slot safely preserved at its last saved moment,
    // and branch/snapshot current state into a brand-new active slot!
    const created = createNewSaveSlot(newSaveName, state, true);
    onActiveSlotChange(created.slotId);
    refreshSlots();
    simAudio.upgrade();
    setFeedback(`Saved current tower to new slot "${created.name}"!`);
  };

  const handleStartNewGame = () => {
    simAudio.contractDone();
    onStartNewGameInSlot(newGameName.trim() || `New Tower #${slots.length + 1}`, !withTutorial);
    onClose();
  };

  const handleOverwriteSlot = (slotId: SaveSlotId) => {
    const label = nameEdits[slotId] ?? slots.find((s) => s.slotId === slotId)?.name ?? 'Tower Save';
    const rec = saveToSlot(slotId, label, state);
    setActiveSlotId(slotId);
    onActiveSlotChange(slotId);
    refreshSlots();
    simAudio.upgrade();
    setFeedback(`Updated slot "${rec.name}" with current tower.`);
  };

  const handleCommitRename = (slotId: SaveSlotId) => {
    const nextName = nameEdits[slotId];
    if (nextName === undefined) return;
    const prev = slots.find((s) => s.slotId === slotId);
    if (!prev || nextName.trim() === prev.name) return;
    renameSaveSlot(slotId, nextName);
    refreshSlots();
  };

  const handleLoad = (slotId: SaveSlotId) => {
    const rec = slots.find((s) => s.slotId === slotId);
    if (!rec) return;
    // Flush current active slot before switching away so no progress is lost!
    if (activeSlotId && activeSlotId !== slotId) {
      const curRec = slots.find((s) => s.slotId === activeSlotId);
      if (curRec) {
        saveToSlot(activeSlotId, nameEdits[activeSlotId] ?? curRec.name, state);
      }
    }
    setActiveSlotId(slotId);
    onActiveSlotChange(slotId);
    simAudio.click();
    onLoadState(rec.state, slotId);
    onClose();
  };

  const handleDelete = (slotId: SaveSlotId) => {
    const rec = slots.find((s) => s.slotId === slotId);
    deleteSaveSlot(slotId);
    if (activeSlotId === slotId) {
      onActiveSlotChange(null);
    }
    refreshSlots();
    simAudio.click();
    setFeedback(`Deleted save slot "${rec?.name ?? slotId}".`);
  };

  const handleCopyExport = async () => {
    const json = exportSaveJson(state);
    try {
      await navigator.clipboard.writeText(json);
      simAudio.click();
      setFeedback('Copied save JSON to clipboard!');
    } catch {
      setImportText(json);
      setFeedback('Clipboard blocked — save JSON placed in the box below.');
    }
  };

  const handleDownloadExport = () => {
    const json = exportSaveJson(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `paw-street-tower-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    simAudio.click();
    setFeedback('Downloaded .json save file.');
  };

  const handleImport = () => {
    const loaded = importSaveJson(importText);
    if (!loaded) {
      simAudio.warn();
      setFeedback('Invalid save JSON. Make sure you pasted the full exported string.');
      return;
    }
    const created = createNewSaveSlot(`Imported Tower #${slots.length + 1}`, loaded, true);
    onActiveSlotChange(created.slotId);
    simAudio.contractDone();
    onLoadState(loaded, created.slotId);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>💾 SAVE SLOTS // NEW GAMES, SNAPSHOTS &amp; BACKUPS</span>
          <button className="btn-xs" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="save-status-bar">
          <span>
            {activeRec ? (
              <>
                Current Slot: <strong className="pos">{activeRec.name}</strong> (autosaves every 5s)
              </>
            ) : (
              <>
                Current Session: <strong>Quick Autosave</strong> (not linked to a named slot yet)
              </>
            )}
          </span>
          <span className="muted">{slots.length} saved slot{slots.length === 1 ? '' : 's'}</span>
        </div>

        {feedback && <div className="modal-feedback">{feedback}</div>}

        {/* TWO PRIMARY ACTIONS: SAVE TO NEW SLOT + START NEW GAME IN NEW SLOT */}
        <div className="save-quick-grid">
          <div className="save-action-box">
            <div className="sub-title">💾 SAVE CURRENT GAME TO NEW SLOT</div>
            <div className="u-desc">
              Snapshot your current tower into a brand-new slot at any time without overwriting old saves.
            </div>
            <div className="save-inline-row">
              <input
                className="slot-input"
                value={newSaveName}
                onChange={(e) => setNewSaveName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveToNewSlot();
                }}
                placeholder="New slot name..."
              />
              <button className="btn-primary btn-xs" onClick={handleSaveToNewSlot}>
                + SAVE NEW SLOT
              </button>
            </div>
          </div>

          <div className="save-action-box fresh">
            <div className="sub-title">✨ START NEW GAME IN NEW SLOT</div>
            <div className="u-desc">
              Creates a fresh tower in a new slot (your current run stays safely preserved!).
            </div>
            <div className="save-inline-row">
              <input
                className="slot-input"
                value={newGameName}
                onChange={(e) => setNewGameName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleStartNewGame();
                }}
                placeholder="New game slot name..."
              />
              <button className="btn-secondary btn-xs" onClick={handleStartNewGame}>
                ✨ NEW GAME
              </button>
            </div>
            <label className="rule-toggle" style={{ marginTop: 4, fontSize: 10 }}>
              <input
                type="checkbox"
                checked={withTutorial}
                onChange={(e) => setWithTutorial(e.target.checked)}
              />
              <span>Start empty with Guided Setup Tutorial (uncheck for pre-built starter)</span>
            </label>
          </div>
        </div>

        {/* DYNAMIC LIST OF ALL SAVED SLOTS */}
        <div className="sub-title" style={{ marginBottom: 6 }}>
          YOUR SAVE SLOTS
        </div>
        {slots.length === 0 ? (
          <div className="slot-empty-state">
            No saved slots yet! Use <b>+ SAVE NEW SLOT</b> above to snapshot your tower, or{' '}
            <b>✨ NEW GAME</b> to start another run.
          </div>
        ) : (
          <div className="slot-list">
            {slots.map((rec) => {
              const isActive = rec.slotId === activeSlotId;
              return (
                <div key={rec.slotId} className={`slot-row ${isActive ? 'active-slot' : ''}`}>
                  <div className="slot-top">
                    {isActive && <span className="slot-active-pill">ACTIVE</span>}
                    <input
                      className="slot-input"
                      value={nameEdits[rec.slotId] ?? rec.name}
                      onChange={(e) =>
                        setNameEdits((prev) => ({ ...prev, [rec.slotId]: e.target.value }))
                      }
                      onBlur={() => handleCommitRename(rec.slotId)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleCommitRename(rec.slotId);
                      }}
                      placeholder="Slot Name"
                    />
                    <div className="slot-btns">
                      <button
                        className="btn-primary btn-xs"
                        onClick={() => handleOverwriteSlot(rec.slotId)}
                        title="Overwrite this slot with your current game"
                      >
                        SAVE
                      </button>
                      <button
                        className="btn-secondary btn-xs"
                        disabled={isActive}
                        onClick={() => handleLoad(rec.slotId)}
                        title={isActive ? 'Currently loaded' : 'Switch to this saved game'}
                      >
                        {isActive ? 'LOADED' : 'LOAD'}
                      </button>
                      <button
                        className="btn-danger btn-xs"
                        onClick={() => handleDelete(rec.slotId)}
                      >
                        DEL
                      </button>
                    </div>
                  </div>
                  <div className="slot-meta">
                    <span>
                      Cash: <b>${rec.summary.cash.toLocaleString()}</b>
                    </span>
                    <span className={rec.summary.netCashPerSec >= 0 ? 'pos' : 'neg'}>
                      {rec.summary.netCashPerSec >= 0 ? '+' : '-'}$
                      {Math.abs(rec.summary.netCashPerSec)}/s
                    </span>
                    <span>Stations: {rec.summary.nodeCount}</span>
                    {rec.summary.floorsUnlocked !== undefined && (
                      <span>Floors: {rec.summary.floorsUnlocked}F</span>
                    )}
                    {rec.summary.techCount !== undefined && (
                      <span>Tech: {rec.summary.techCount}/5</span>
                    )}
                    <span>Orders: {rec.summary.contractsCompleted}</span>
                    <span className="muted" style={{ marginLeft: 'auto' }}>
                      {fmtTime(rec.savedAt)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="export-section">
          <div className="sub-title">BACKUP / SHARE JSON</div>
          <div className="export-btns">
            <button className="btn-secondary btn-xs" onClick={handleCopyExport}>
              COPY SAVE JSON
            </button>
            <button className="btn-secondary btn-xs" onClick={handleDownloadExport}>
              DOWNLOAD .JSON
            </button>
          </div>
          <textarea
            className="import-box"
            rows={2}
            placeholder="Paste exported JSON save here to import into a new slot..."
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
          />
          <button
            className="btn-primary btn-xs"
            disabled={!importText.trim()}
            onClick={handleImport}
          >
            IMPORT INTO NEW SLOT
          </button>
        </div>
      </div>
    </div>
  );
};
