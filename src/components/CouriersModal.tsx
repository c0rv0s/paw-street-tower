import React, { useMemo, useState } from 'react';
import { Edge, EdgePriority, SimState } from '../engine/types';
import { RESOURCES } from '../game/marginConfig';
import { getEdgeUpgradeCost, getSlotMeta } from '../engine/sim';

interface CouriersModalProps {
  state: SimState;
  onUpgradeEdge: (edgeId: string) => void;
  onSetEdgePriority: (edgeId: string, priority: EdgePriority) => void;
  onUpgradeAllJammed: () => void;
  onFocusNode: (nodeId: string) => void;
  onClose: () => void;
}

export const CouriersModal: React.FC<CouriersModalProps> = ({
  state,
  onUpgradeEdge,
  onSetEdgePriority,
  onUpgradeAllJammed,
  onFocusNode,
  onClose,
}) => {
  const [filter, setFilter] = useState<'ALL' | 'JAMMED'>('ALL');

  const nodeMap = useMemo(() => {
    const m = new Map(state.nodes.map((n) => [n.id, n]));
    return m;
  }, [state.nodes]);

  const jammedEdges = useMemo(
    () => state.edges.filter((e) => e.congested),
    [state.edges]
  );

  const jammedTotalCost = useMemo(
    () => jammedEdges.reduce((sum, e) => sum + getEdgeUpgradeCost(e), 0),
    [jammedEdges]
  );

  const displayedEdges = useMemo(() => {
    const base = filter === 'JAMMED' ? jammedEdges : state.edges;
    // Sort jammed routes first, then by utilization descending
    return [...base].sort((a, b) => {
      if (a.congested !== b.congested) return a.congested ? -1 : 1;
      const utilA = a.currentFlowPerSec / Math.max(0.01, a.capacityPerSec);
      const utilB = b.currentFlowPerSec / Math.max(0.01, b.capacityPerSec);
      return utilB - utilA;
    });
  }, [filter, jammedEdges, state.edges]);

  const renderNodeLink = (nodeId: string) => {
    const n = nodeMap.get(nodeId);
    if (!n) return <span>?</span>;
    const slot = getSlotMeta(n.slotId)?.label ?? n.slotId;
    return (
      <button
        className="courier-node-link"
        onClick={() => {
          onFocusNode(n.id);
          onClose();
        }}
        title={`Jump to ${slot} · ${n.label}`}
      >
        <b>{slot}</b> {n.label}
      </button>
    );
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>
            🐾 COURIER CAT LOGISTICS ({state.edges.length} ACTIVE ROUTES · CASH: $
            {Math.floor(state.cash).toLocaleString()})
          </span>
          <button className="btn-xs" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="playbook-toolbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              className={`tab-btn ${filter === 'ALL' ? 'active' : ''}`}
              style={{ padding: '4px 10px' }}
              onClick={() => setFilter('ALL')}
            >
              ALL ROUTES ({state.edges.length})
            </button>
            <button
              className={`tab-btn ${filter === 'JAMMED' ? 'active' : ''}`}
              style={{ padding: '4px 10px' }}
              onClick={() => setFilter('JAMMED')}
            >
              ⚠️ JAMMED ({jammedEdges.length})
            </button>
          </div>

          {jammedEdges.length > 0 ? (
            <button
              className="btn-primary btn-xs"
              disabled={state.cash < getEdgeUpgradeCost(jammedEdges[0])}
              onClick={onUpgradeAllJammed}
              title="Upgrades as many jammed routes as your current treasury can afford"
            >
              ⚡ UPGRADE JAMMED (${jammedTotalCost.toLocaleString()})
            </button>
          ) : (
            <span className="pos" style={{ fontSize: 10.5, fontWeight: 800 }}>
              ✓ All hallways flowing smoothly!
            </span>
          )}
        </div>

        <p className="muted" style={{ margin: '0 0 8px 0', fontSize: 10.5 }}>
          Upgrading a route boosts courier carry speed (+55% per level) and adds extra courier cats at Lv.2+. Same-priority routes from the same source split supplies proportionally by demand.
        </p>

        {displayedEdges.length === 0 ? (
          <div className="slot-empty-state">
            {filter === 'JAMMED'
              ? 'No congested courier routes right now!'
              : 'No courier routes yet — build supply, craft, and sales stations to start deliveries.'}
          </div>
        ) : (
          <div className="courier-modal-list">
            {displayedEdges.map((edge: Edge) => {
              const res = RESOURCES[edge.resource];
              const upgCost = getEdgeUpgradeCost(edge);
              const prio = (edge.priority ?? 2) as EdgePriority;
              const pct = Math.min(
                100,
                Math.round((edge.currentFlowPerSec / Math.max(0.01, edge.capacityPerSec)) * 100)
              );
              return (
                <div
                  key={edge.id}
                  className={`courier-modal-row ${edge.congested ? 'jammed' : ''}`}
                  style={{ borderLeftColor: edge.congested ? '#ef4444' : res.color }}
                >
                  <div className="cm-route-info">
                    <div className="cm-route-top">
                      <span className="ticker-pill" style={{ backgroundColor: res.color }}>
                        {res.short}
                      </span>
                      <span className="cm-res-name">{res.name}</span>
                      <span className="zone-badge">Lv.{edge.level}</span>
                      {edge.congested && <span className="jam-pill">⚠️ JAMMED</span>}
                    </div>
                    <div className="cm-endpoints">
                      {renderNodeLink(edge.fromId)}
                      <span className="cm-arrow">➔</span>
                      {renderNodeLink(edge.toId)}
                    </div>
                    <div className="cm-flow-row">
                      <div className="util-track" style={{ flex: 1 }}>
                        <div
                          className="util-fill"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: edge.congested ? '#ef4444' : res.color,
                          }}
                        />
                      </div>
                      <span className="cm-flow-txt">
                        {edge.currentFlowPerSec.toFixed(2)} / {edge.capacityPerSec.toFixed(2)} u/s
                      </span>
                    </div>
                  </div>

                  <div className="cm-controls">
                    <div className="cm-prio-btns">
                      {([
                        [3, '▲ HIGH'],
                        [2, 'NORM'],
                        [1, '▼ LOW'],
                      ] as [EdgePriority, string][]).map(([pVal, lbl]) => (
                        <button
                          key={pVal}
                          className={`tab-btn cm-prio-btn ${prio === pVal ? 'active' : ''}`}
                          onClick={() => onSetEdgePriority(edge.id, pVal)}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                    <button
                      className="btn-primary btn-xs"
                      disabled={state.cash < upgCost}
                      onClick={() => onUpgradeEdge(edge.id)}
                    >
                      UPGRADE Lv.{edge.level + 1} (${upgCost.toLocaleString()})
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
