import React, { useRef, useState } from 'react';
import { ArrowLeft, Check, Lock, Play, Star } from 'lucide-react';
import { LEVELS, MAX_EQUIPPED_QUESTS } from '../game/config';
import {
  calculateQuestBundleCost,
  getAvailableQuestsForLevel,
  validateQuestSelection,
} from '../game/rules';
import type { HazardType, LevelConfig, SaveData } from '../game/types';
import { useMenuNavigation } from './useMenuNavigation';

interface PrepScreenProps {
  save: SaveData;
  selectedLevelId: number;
  selectedQuestIds: string[];
  onSelectLevel: (level: LevelConfig) => void;
  onToggleQuest: (questId: string) => void;
  onLaunchRun: () => void;
  onBack: () => void;
}

const HAZARD_LABELS: Record<HazardType, string> = {
  storm: 'Tempête',
  truck: 'Camion',
  ufo: 'OVNI',
  barricade: 'Barrage',
  plasma: 'Orage Plasma',
};

export const PrepScreen: React.FC<PrepScreenProps> = ({
  save,
  selectedLevelId,
  selectedQuestIds,
  onSelectLevel,
  onToggleQuest,
  onLaunchRun,
  onBack,
}) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [tab, setTab] = useState<'levels' | 'quests'>('levels');

  useMenuNavigation({ containerRef: rootRef, active: true, onBack });

  const activeLevel = LEVELS.find((l) => l.id === selectedLevelId) ?? LEVELS[0];
  const availableQuests = getAvailableQuestsForLevel(activeLevel.id);
  const validEquipped = selectedQuestIds.filter((id) =>
    availableQuests.some((q) => q.id === id),
  );
  const totalCost = calculateQuestBundleCost(validEquipped);
  const validation = validateQuestSelection(validEquipped, save.reconCoins, activeLevel.id);

  return (
    <div
      ref={rootRef}
      className="animate-screen-enter absolute inset-0 z-30 flex flex-col safe-top safe-bottom px-3.5 mil-grid-bg"
      role="dialog"
      aria-label="Préparation de partie"
    >
      {/* Tactical Top Bar */}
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

        <h1 className="font-display text-sm text-[#e8cb7d] tracking-wider">DÉPLOIEMENT</h1>

        <div className="hud-anchor h-9 px-3 flex items-center gap-1.5" style={{ borderColor: '#b8892c' }}>
          <span className="font-mono-num text-sm font-bold text-[#e8cb7d]" data-testid="prep-coins">
            {save.reconCoins}
          </span>
          <span className="text-[10px] font-arcade font-bold text-[#9aa392]">RC</span>
        </div>
      </div>

      {/* Selected Stage Tactical Briefing */}
      <div className="mil-panel p-3 mb-2.5 space-y-2">
        <div className="flex h-1.5 overflow-hidden border border-[#0b0d09]">
          {activeLevel.palette.map((c, idx) => (
            <div key={idx} className="flex-1" style={{ backgroundColor: c }} />
          ))}
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <div className="min-w-0">
            <div className="font-arcade font-bold text-sm text-[#f4eedc] truncate">
              Secteur {activeLevel.id} · {activeLevel.name}
            </div>
            <p className="text-[11px] text-[#b8b19c] truncate">{activeLevel.subtitle}</p>
          </div>
          <div className="text-right shrink-0 font-mono-num">
            <div className="text-xs font-bold text-[#e8cb7d]">Quota {activeLevel.quota}</div>
            <div className="text-[10px] text-[#8d9484]">
              Record {(save.bestScores[activeLevel.id] ?? 0).toLocaleString('fr-FR')}
            </div>
          </div>
        </div>
        <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#2e372a] text-[11px]">
          <span className="text-[#d68076] font-arcade font-semibold truncate">
            Menaces : {activeLevel.hazards.map((h) => HAZARD_LABELS[h]).join(' · ')}
          </span>
          <span className="font-mono-num font-bold text-[#8fc478] shrink-0">
            +{activeLevel.completionReward} RC
          </span>
        </div>
      </div>

      {/* Sharp Segmented Tab Switch */}
      <div
        className="grid grid-cols-2 gap-1 p-1 mb-2.5 mil-inset"
        role="tablist"
        aria-label="Sections de préparation"
      >
        <button
          type="button"
          role="tab"
          data-nav-item="true"
          aria-selected={tab === 'levels'}
          onClick={() => setTab('levels')}
          className="arcade-btn h-8 font-arcade font-bold text-xs flex items-center justify-center cursor-pointer whitespace-nowrap"
          style={{
            background: tab === 'levels' ? '#2a3325' : 'transparent',
            color: tab === 'levels' ? '#e8cb7d' : '#8d9484',
            border: tab === 'levels' ? '1.5px solid #b8892c' : '1.5px solid transparent',
            borderRadius: '1px',
          }}
        >
          Niveaux ({save.highestUnlockedLevel}/10)
        </button>

        <button
          type="button"
          role="tab"
          data-nav-item="true"
          aria-selected={tab === 'quests'}
          onClick={() => setTab('quests')}
          className="arcade-btn h-8 font-arcade font-bold text-xs flex items-center justify-center cursor-pointer whitespace-nowrap"
          style={{
            background: tab === 'quests' ? '#243121' : 'transparent',
            color: tab === 'quests' ? '#8fc478' : '#8d9484',
            border: tab === 'quests' ? '1.5px solid #5f8a4e' : '1.5px solid transparent',
            borderRadius: '1px',
          }}
        >
          Quêtes ({validEquipped.length}/{MAX_EQUIPPED_QUESTS})
        </button>
      </div>

      {/* Scrollable Selection List */}
      <div className="flex-1 overflow-y-auto knafouf-scroll pr-0.5">
        {tab === 'levels' ? (
          <div className="grid grid-cols-2 gap-2 pb-2">
            {LEVELS.map((lvl) => {
              const unlocked = lvl.id <= save.highestUnlockedLevel;
              const isSelected = lvl.id === activeLevel.id;
              const stars = save.levelStars[lvl.id] ?? 0;
              return (
                <button
                  key={lvl.id}
                  type="button"
                  data-nav-item="true"
                  disabled={!unlocked}
                  onClick={() => onSelectLevel(lvl)}
                  aria-pressed={isSelected}
                  className={`arcade-btn text-left p-2.5 ${
                    unlocked ? 'cursor-pointer' : 'opacity-45 cursor-not-allowed'
                  }`}
                  style={{
                    background: isSelected ? '#252d21' : '#161b14',
                    border: isSelected ? '1.5px solid #d4a84f' : '1px solid #2e372a',
                    borderRadius: '2px',
                    boxShadow: isSelected ? '0 3px 0 #080a07' : '0 2px 0 #080a07',
                  }}
                >
                  <div className="flex h-1 overflow-hidden mb-1.5">
                    {lvl.palette.map((c, i) => (
                      <div key={i} className="flex-1" style={{ backgroundColor: c }} />
                    ))}
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-display text-xs text-[#e8cb7d]">NIV.{lvl.id}</span>
                    {!unlocked ? (
                      <Lock className="w-3.5 h-3.5 text-[#7e8777]" aria-hidden="true" />
                    ) : (
                      <div className="flex items-center gap-0.5" aria-label={`${stars} étoiles`}>
                        {[1, 2, 3].map((s) => (
                          <Star
                            key={s}
                            className={`w-3 h-3 ${
                              s <= stars ? 'text-[#d4a84f] fill-[#d4a84f]' : 'text-[#394234]'
                            }`}
                            aria-hidden="true"
                          />
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="font-arcade font-bold text-xs text-[#f4eedc] truncate mt-0.5">
                    {lvl.name}
                  </div>
                  <div className="text-[11px] text-[#9aa392] font-mono-num mt-0.5">
                    {lvl.quota} Zemmings
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="space-y-2 pb-2">
            <p className="px-2.5 py-1.5 mil-inset text-[11px] font-arcade text-[#c9c2ad] leading-snug">
              Misez jusqu’à {MAX_EQUIPPED_QUESTS} contrats : validez l’objectif en cours de manche
              pour empocher la prime <strong className="text-[#8fc478]">RC</strong>, même sans finir
              le secteur.
            </p>
            {availableQuests.map((q) => {
              const selected = validEquipped.includes(q.id);
              const projectedCost = selected ? totalCost - q.cost : totalCost + q.cost;
              const canSelect =
                selected ||
                (validEquipped.length < MAX_EQUIPPED_QUESTS && projectedCost <= save.reconCoins);

              return (
                <button
                  key={q.id}
                  type="button"
                  data-nav-item="true"
                  disabled={!canSelect}
                  onClick={() => onToggleQuest(q.id)}
                  aria-pressed={selected}
                  className={`arcade-btn w-full text-left p-2.5 flex items-center justify-between gap-2.5 ${
                    canSelect ? 'cursor-pointer' : 'opacity-45 cursor-not-allowed'
                  }`}
                  style={{
                    background: selected ? '#1f2c1c' : '#161b14',
                    border: selected ? '1.5px solid #7ca868' : '1px solid #2e372a',
                    borderRadius: '2px',
                    boxShadow: '0 2px 0 #080a07',
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-arcade font-bold text-xs text-[#f4eedc] truncate">
                        {q.title}
                      </span>
                      {selected && (
                        <Check className="w-3.5 h-3.5 text-[#8fc478] shrink-0" aria-hidden="true" />
                      )}
                    </div>
                    <p className="text-[11px] text-[#b8b19c] mt-0.5 leading-snug">
                      {q.description}
                    </p>
                  </div>

                  <div className="text-right shrink-0 font-mono-num">
                    <div className="text-xs font-bold text-[#8fc478]">+{q.reward} RC</div>
                    <div className="text-[11px] text-[#e8cb7d]">
                      {q.cost === 0 ? 'Gratuit' : `${q.cost} RC`}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Launch Trigger */}
      <div className="pt-2.5 mt-1 border-t border-[#2e372a] space-y-1.5">
        {!validation.ok && validation.reason && (
          <p className="text-xs text-[#ef4444] text-center font-arcade">{validation.reason}</p>
        )}
        <button
          type="button"
          data-start="true"
          data-nav-item="true"
          data-default-focus="true"
          disabled={!validation.ok}
          onClick={onLaunchRun}
          className="arcade-btn mil-btn-primary w-full h-11 font-display text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          <Play className="w-4 h-4 fill-[#12150f]" aria-hidden="true" />
          LANCER NIV. {activeLevel.id}
          {totalCost > 0 ? ` (-${totalCost} RC)` : ''}
        </button>
      </div>
    </div>
  );
};
