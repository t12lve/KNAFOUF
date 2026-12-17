import React, { useRef, useState } from 'react';
import { ArrowLeft, Lock } from 'lucide-react';
import { SKILL_NODES } from '../game/config';
import {
  canPurchaseSkill,
  getSkillNode,
  getSkillUpgradeCost,
  isSkillUnlocked,
} from '../game/rules';
import type { SaveData, SkillId } from '../game/types';
import { useMenuNavigation } from './useMenuNavigation';

interface SkillTreeModalProps {
  save: SaveData;
  onBuySkill: (skillId: SkillId) => void;
  onBack: () => void;
}

const BRANCH_COLORS: Record<string, string> = {
  core: '#d4a84f',
  force: '#c94a3d',
  flow: '#8fa876',
  fortune: '#c8a96e',
};

const BRANCH_NAMES: Record<string, string> = {
  core: 'Commandement',
  force: 'Assaut',
  flow: 'Cadence',
  fortune: 'Intendance',
};

const TIER_ROWS: Array<Array<SkillId | null>> = [
  [null, 'cadence', null],
  ['iron_grip', 'skirt_magnet', 'recon_mine'],
  ['hazard_bounty', 'armored_boots', 'hyper_fever'],
  [null, 'skirt_shockwave', null],
];

const CONNECTIONS: Array<[SkillId, SkillId]> = [
  ['cadence', 'iron_grip'],
  ['cadence', 'skirt_magnet'],
  ['cadence', 'recon_mine'],
  ['iron_grip', 'hazard_bounty'],
  ['skirt_magnet', 'armored_boots'],
  ['recon_mine', 'hyper_fever'],
  ['armored_boots', 'skirt_shockwave'],
];

function gridCellCenter(col: number, row: number): { x: number; y: number } {
  const x = (col + 0.5) * (100 / 3);
  const y = 14 + row * 24;
  return { x, y };
}

export const SkillTreeModal: React.FC<SkillTreeModalProps> = ({ save, onBuySkill, onBack }) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [selectedId, setSelectedId] = useState<SkillId>('cadence');

  useMenuNavigation({ containerRef: rootRef, active: true, onBack });

  const selectedNode = getSkillNode(selectedId);
  const currentRank = save.skillRanks[selectedId] ?? 0;
  const unlocked = isSkillUnlocked(selectedId, save.skillRanks);
  const maxed = currentRank >= selectedNode.maxRank;
  const nextCost = getSkillUpgradeCost(selectedId, currentRank);
  const affordable = canPurchaseSkill(save, selectedId);
  const branchCol = BRANCH_COLORS[selectedNode.branch];

  return (
    <div
      ref={rootRef}
      className="animate-screen-enter absolute inset-0 z-30 flex flex-col safe-top safe-bottom px-3.5 mil-grid-bg"
      role="dialog"
      aria-label="Arbre de talents"
    >
      {/* Tactical Header */}
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#2e372a] mb-2.5">
        <button
          type="button"
          data-nav-item="true"
          onClick={onBack}
          aria-label="Retour au menu"
          className="arcade-btn mil-btn-steel h-9 px-3 flex items-center gap-1.5 text-xs font-arcade font-bold cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Retour
        </button>

        <h1 className="font-display text-sm text-[#e8cb7d] tracking-wider">TALENTS</h1>

        <div className="hud-anchor h-9 px-3 flex items-center gap-1.5" style={{ borderColor: '#b8892c' }}>
          <span className="font-mono-num text-sm font-bold text-[#e8cb7d]" data-testid="skills-coins">
            {save.reconCoins}
          </span>
          <span className="text-[10px] font-arcade font-bold text-[#9aa392]">RC</span>
        </div>
      </div>

      {/* Tactical Schematic 4-Tier × 3-Column Grid */}
      <div className="mil-inset relative flex-1 min-h-[290px] mb-2.5 p-2.5 flex flex-col justify-between overflow-hidden">
        <div className="relative z-10 grid grid-cols-3 text-center pb-1 pointer-events-none">
          <span className="text-[10px] font-arcade font-bold tracking-widest text-[#c97268]">ASSAUT</span>
          <span className="text-[10px] font-arcade font-bold tracking-widest text-[#9cb588]">CADENCE</span>
          <span className="text-[10px] font-arcade font-bold tracking-widest text-[#d4b679]">INTENDANCE</span>
        </div>

        {/* Crisp Technical Conduit Lines */}
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {CONNECTIONS.map(([fromId, toId]) => {
            const fromNode = SKILL_NODES.find((n) => n.id === fromId)!;
            const toNode = SKILL_NODES.find((n) => n.id === toId)!;
            const p1 = gridCellCenter(fromNode.gridCol, fromNode.gridRow);
            const p2 = gridCellCenter(toNode.gridCol, toNode.gridRow);
            const active = (save.skillRanks[fromId] ?? 0) >= (toNode.requiresRank ?? 1);
            return (
              <line
                key={`${fromId}-${toId}`}
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={active ? '#d4a84f' : '#2f382b'}
                strokeWidth={active ? '1.3' : '0.9'}
                strokeDasharray={active ? undefined : '2 2'}
              />
            );
          })}
        </svg>

        <div className="relative z-10 flex-1 grid grid-rows-4 gap-2">
          {TIER_ROWS.map((row, rowIdx) => (
            <div key={rowIdx} className="grid grid-cols-3 gap-2 items-center justify-items-center">
              {row.map((skillId, colIdx) => {
                if (!skillId) {
                  return <div key={colIdx} aria-hidden="true" />;
                }
                const node = getSkillNode(skillId);
                const rank = save.skillRanks[node.id] ?? 0;
                const nodeUnlocked = isSkillUnlocked(node.id, save.skillRanks);
                const isSelected = node.id === selectedId;
                const col = BRANCH_COLORS[node.branch];
                const canAfford = canPurchaseSkill(save, node.id);

                return (
                  <button
                    key={node.id}
                    type="button"
                    data-nav-item="true"
                    data-default-focus={node.id === 'cadence' ? 'true' : undefined}
                    onClick={() => setSelectedId(node.id)}
                    aria-label={`${node.name}, rang ${rank} sur ${node.maxRank}`}
                    aria-pressed={isSelected}
                    className="arcade-btn w-full max-w-[104px] py-1.5 px-1.5 flex flex-col items-center gap-0.5 cursor-pointer"
                    style={{
                      background: isSelected ? '#283123' : nodeUnlocked ? '#192017' : '#121611',
                      border: `1.5px solid ${isSelected ? '#ebe4d1' : nodeUnlocked ? col : '#2e372a'}`,
                      borderRadius: '2px',
                      boxShadow: canAfford ? '0 0 0 1px #d4a84f, 0 2px 0 #080a07' : '0 2px 0 #080a07',
                      opacity: nodeUnlocked ? 1 : 0.58,
                    }}
                  >
                    <div className="flex items-center gap-1">
                      {!nodeUnlocked && <Lock className="w-3 h-3 text-[#7e8777]" aria-hidden="true" />}
                      <span className="font-mono-num text-[10.5px] font-bold text-[#e8cb7d]">
                        {rank}/{node.maxRank}
                      </span>
                    </div>
                    <span className="font-arcade font-bold text-[10px] leading-tight text-center text-[#f4eedc] line-clamp-2">
                      {node.name}
                    </span>
                    <div className="flex items-center gap-0.5 mt-0.5" aria-hidden="true">
                      {Array.from({ length: node.maxRank }).map((_, idx) => (
                        <span
                          key={idx}
                          className="w-2.5 h-1"
                          style={{
                            background: idx < rank ? col : '#2b3327',
                          }}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Inspector Panel */}
      <div className="mil-panel p-3 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5">
              <h2 className="font-arcade font-bold text-sm text-[#f4eedc]">{selectedNode.name}</h2>
              <span className="text-[11px] font-arcade font-semibold" style={{ color: branchCol }}>
                · {BRANCH_NAMES[selectedNode.branch]}
              </span>
            </div>
            <p className="text-xs text-[#b8b19c] mt-0.5">{selectedNode.shortDesc}</p>
          </div>
          <span className="font-mono-num text-xs font-bold text-[#e8cb7d] shrink-0">
            {currentRank}/{selectedNode.maxRank}
          </span>
        </div>

        <div className="flex items-center justify-between text-xs font-arcade pt-2 border-t border-[#2e372a]">
          <span className="text-[#9aa392]">
            Actuel : <strong className="text-[#ebe4d1]">{selectedNode.effectPerRankLabel(currentRank)}</strong>
          </span>
          {!maxed && (
            <span className="text-[#8fc478] font-bold">
              Suivant : {selectedNode.effectPerRankLabel(currentRank + 1)}
            </span>
          )}
        </div>

        <button
          type="button"
          data-nav-item="true"
          disabled={!affordable}
          onClick={() => onBuySkill(selectedId)}
          className={`arcade-btn w-full h-11 font-display text-sm flex items-center justify-center cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
            maxed ? 'mil-btn-steel' : 'mil-btn-primary'
          }`}
        >
          {maxed
            ? 'NIVEAU MAXIMUM'
            : !unlocked
              ? 'TALENT PRÉCÉDENT REQUIS'
              : `AMÉLIORER · ${nextCost} RC`}
        </button>
      </div>
    </div>
  );
};
