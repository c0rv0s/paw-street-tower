import React, { useState } from 'react';
import { SimState } from '../engine/types';
import {
  deleteSaveSlot,
  exportSaveJson,
  importSaveJson,
  listSaveSlots,
  SAVE_SLOT_IDS,
  SaveSlotId,
  SaveSlotRecord,
  saveToSlot,
} from '../engine/storage';
import { simAudio } from '../engine/audio';

interface SaveModalProps {
  state: SimState;
  onLoadState: (loaded: SimState) => void;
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
  onLoadState,
  onClose,
}) => {
  const [slots, setSlots] = useState<Record<SaveSlotId, SaveSlotRecord | null>>(() =>
    listSaveSlots()
  );
  const [slotNames, setSlotNames] = useState<Record<SaveSlotId, string>>(() => ({
    slot_1: slots.slot_1?.name ?? 'Main Foundry',
    slot_2: slots.slot_2?.name ?? 'Arbitrage Build',
    slot_3: slots.slot_3?.name ?? 'Sandbox Run',
  }));
  const [importText, setImportText] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const refreshSlots = () => setSlots(listSaveSlots());

  const handleSave = (slotId: SaveSlotId) => {
    saveToSlot(slotId, slotNames[slotId], state);
    refreshSlots();
    simAudio.upgrade();
    setFeedback(`Saved current factory to ${slotNames[slotId] || slotId}.`);
  };

  const handleLoad = (slotId: SaveSlotId) => {
    const rec = slots[slotId];
    if (!rec) return;
    simAudio.click();
    onLoadState(rec.state);
    onClose();
  };

  const handleDelete = (slotId: SaveSlotId) => {
    deleteSaveSlot(slotId);
    refreshSlots();
    simAudio.click();
    setFeedback(`Cleared ${slotId}.`);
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
    a.download = `margin-save-${Date.now()}.json`;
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
    simAudio.contractDone();
    onLoadState(loaded);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>LOCAL STORAGE SAVES // EXPORT & IMPORT</span>
          <button className="btn-xs" onClick={onClose}>
            ✕
          </button>
        </div>

        <p className="muted" style={{ margin: '0 0 10px 0' }}>
          Your current session autosaves every 5 seconds and on tab close. Use slots below to snapshot different factory layouts.
        </p>

        {feedback && <div className="modal-feedback">{feedback}</div>}

        <div className="slot-list">
          {SAVE_SLOT_IDS.map((slotId, idx) => {
            const rec = slots[slotId];
            return (
              <div key={slotId} className="slot-row">
                <div className="slot-top">
                  <input
                    className="slot-input"
                    value={slotNames[slotId]}
                    onChange={(e) =>
                      setSlotNames((prev) => ({ ...prev, [slotId]: e.target.value }))
                    }
                    placeholder={`Slot ${idx + 1} Name`}
                  />
                  <div className="slot-btns">
                    <button className="btn-primary btn-xs" onClick={() => handleSave(slotId)}>
                      {rec ? 'OVERWRITE' : 'SAVE'}
                    </button>
                    <button
                      className="btn-secondary btn-xs"
                      disabled={!rec}
                      onClick={() => handleLoad(slotId)}
                    >
                      LOAD
                    </button>
                    {rec && (
                      <button
                        className="btn-danger btn-xs"
                        onClick={() => handleDelete(slotId)}
                      >
                        DEL
                      </button>
                    )}
                  </div>
                </div>
                {rec ? (
                  <div className="slot-meta">
                    <span>
                      Cash: <b>${rec.summary.cash}</b>
                    </span>
                    <span className={rec.summary.netCashPerSec >= 0 ? 'pos' : 'neg'}>
                      {rec.summary.netCashPerSec >= 0 ? '+' : ''}${rec.summary.netCashPerSec}/s
                    </span>
                    <span>Nodes: {rec.summary.nodeCount}</span>
                    <span>Contracts: {rec.summary.contractsCompleted}</span>
                    <span className="muted">{fmtTime(rec.savedAt)}</span>
                  </div>
                ) : (
                  <div className="slot-meta muted">Empty slot</div>
                )}
              </div>
            );
          })}
        </div>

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
            rows={3}
            placeholder="Paste exported JSON save here to import..."
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
          />
          <button
            className="btn-primary btn-xs"
            disabled={!importText.trim()}
            onClick={handleImport}
          >
            IMPORT SAVE JSON
          </button>
        </div>
      </div>
    </div>
  );
};
