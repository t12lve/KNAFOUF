import React, { useRef } from 'react';
import { Play, RotateCcw, Star } from 'lucide-react';
import { LEVELS } from '../game/config';
import type { RunOutcomeSnapshot } from '../game/types';
import { useMenuNavigation } from './useMenuNavigation';

interface PauseModalProps {
  levelName: string;
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  levelName,
  onResume,
  onRestart,
  onOpenSettings,
  onTitle,
}) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  useMenuNavigation({ containerRef: rootRef, active: true, onBack: onResume });

  return (
    <div
      ref={rootRef}
      className="animate-screen-enter absolute inset-0 z-30 flex items-center justify-center p-5"
      style={{ background: 'rgba(10, 12, 9, 0.88)' }}
      role="dialog"
      aria-label="Jeu en pause"
    >
      <div className="mil-panel w-full max-w-[312px] max-h-[92dvh] overflow-y-auto knafouf-scroll p-5 space-y-4 text-center">
        <div className="pb-3 border-b border-[#2e372a]">
          <h2 className="font-display text-xl text-[#e8cb7d] tracking-wider">PAUSE</h2>
          <p className="text-xs font-arcade text-[#b8b19c] mt-1">{levelName}</p>
        </div>

        <div className="space-y-2">
          <button
            type="button"
            data-nav-item="true"
            data-default-focus="true"
            onClick={onResume}
            className="arcade-btn mil-btn-primary w-full h-11 font-display text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-[#12150f]" aria-hidden="true" />
            REPRENDRE
          </button>

          <button
            type="button"
            data-nav-item="true"
            onClick={onRestart}
            className="arcade-btn mil-btn-steel w-full h-10 font-arcade font-bold text-sm flex items-center justify-center cursor-pointer"
          >
            Recommencer
          </button>

          <button
            type="button"
            data-nav-item="true"
            onClick={onOpenSettings}
            className="arcade-btn mil-btn-steel w-full h-10 font-arcade font-bold text-sm flex items-center justify-center cursor-pointer"
          >
            Paramètres
          </button>

          <button
            type="button"
            data-nav-item="true"
            onClick={onTitle}
            className="arcade-btn mil-inset w-full h-10 font-arcade font-bold text-sm text-[#b8b19c] flex items-center justify-center cursor-pointer hover:text-[#f4eedc]"
          >
            Menu Principal
          </button>
        </div>
      </div>
    </div>
  );
};

interface OutcomeModalProps {
  outcome: RunOutcomeSnapshot;
  onNextLevel: () => void;
  onRetry: () => void;
  onOpenSkills: () => void;
  onOpenPrep: () => void;
}

// Étincelles déterministes de la célébration de victoire (positions et dérives fixes).
const VICTORY_SPARKS = Array.from({ length: 18 }, (_, i) => ({
  left: 6 + ((i * 37) % 88),
  top: 8 + ((i * 53) % 80),
  dx: (i % 2 === 0 ? 1 : -1) * (22 + ((i * 29) % 74)),
  dy: -(26 + ((i * 41) % 92)),
  delay: (i * 133) % 1400,
  size: 4 + (i % 3) * 2,
  color: ['#ffe08a', '#ffd166', '#4ade80', '#ffffff'][i % 4],
}));

export const OutcomeModal: React.FC<OutcomeModalProps> = ({
  outcome,
  onNextLevel,
  onRetry,
  onOpenSkills,
  onOpenPrep,
}) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  useMenuNavigation({ containerRef: rootRef, active: true, onBack: onOpenPrep });

  const victory = outcome.victory;
  const hasNextLevel = victory && outcome.levelId < LEVELS.length;

  return (
    <div
      ref={rootRef}
      className={`${
        victory ? 'victory-overlay animate-victory-overlay' : 'animate-screen-enter'
      } absolute inset-0 z-30 flex items-center justify-center p-4 overflow-hidden`}
      style={victory ? undefined : { background: 'rgba(10, 12, 9, 0.9)' }}
      role="dialog"
      aria-label={victory ? 'Victoire' : 'Fin de partie'}
    >
      {victory && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <div className="victory-rays" />
          <div className="victory-ring victory-ring-1" />
          <div className="victory-ring victory-ring-2" />
          <div className="victory-flash" />
          {VICTORY_SPARKS.map((spark, i) => (
            <span
              key={i}
              className="victory-spark"
              style={
                {
                  left: `${spark.left}%`,
                  top: `${spark.top}%`,
                  width: `${spark.size}px`,
                  height: `${spark.size}px`,
                  background: spark.color,
                  boxShadow: `0 0 12px 3px ${spark.color}`,
                  animationDelay: `${spark.delay}ms`,
                  '--dx': `${spark.dx}px`,
                  '--dy': `${spark.dy}px`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      <div
        className={
          victory
            ? 'victory-panel relative w-full max-w-[340px] max-h-[92dvh] overflow-y-auto knafouf-scroll p-4 space-y-3.5'
            : 'mil-panel w-full max-w-[340px] max-h-[92dvh] overflow-y-auto knafouf-scroll p-4 space-y-3.5'
        }
      >
        <div
          className={`text-center space-y-1 pb-2.5 border-b ${
            victory ? 'border-[#6b5320]' : 'border-[#2e372a]'
          }`}
        >
          {victory ? (
            <>
              <div className="victory-kicker font-arcade font-bold">
                SECTEUR {outcome.levelId} CONQUIS
              </div>
              <h2 className="victory-title font-display">VICTOIRE</h2>
            </>
          ) : (
            <h2 className="font-display text-2xl tracking-wide text-[#dc2626]">FLOW BRISÉ</h2>
          )}
          <p className="text-xs font-arcade text-[#b8b19c]">
            Niveau {outcome.levelId} · {outcome.levelName}
          </p>

          {victory && (
            <div className="flex items-center justify-center gap-2 pt-1.5" aria-label={`${outcome.starsEarned} étoiles sur 3`}>
              {[1, 2, 3].map((s) => {
                const earned = s <= outcome.starsEarned;
                return (
                  <Star
                    key={s}
                    className={`${earned ? 'victory-star ' : ''}w-7 h-7 ${
                      earned ? 'text-[#ffd166] fill-[#ffd166]' : 'text-[#4a4030] fill-[#1b1710]'
                    }`}
                    style={earned ? { animationDelay: `${650 + s * 140}ms` } : undefined}
                    aria-hidden="true"
                  />
                );
              })}
            </div>
          )}
        </div>

        {/* Hairline-Divided Tabular Debriefing Strip (Zero Nested Boxes) */}
        <div className="grid grid-cols-3 divide-x divide-[#2e372a] text-center py-1">
          <div className="px-1.5">
            <div className="text-[10px] font-arcade text-[#8d9484]">SCORE</div>
            <div className="font-mono-num text-sm font-bold text-[#f4eedc] mt-0.5">
              {outcome.score.toLocaleString('fr-FR')}
            </div>
            {outcome.isNewBest && (
              <div className="text-[10px] font-arcade font-bold text-[#e8cb7d]">RECORD</div>
            )}
          </div>

          <div className="px-1.5">
            <div className="text-[10px] font-arcade text-[#8d9484]">ENCAISSÉS</div>
            <div className="font-mono-num text-sm font-bold text-[#f4eedc] mt-0.5">
              {outcome.absorbed}/{outcome.quota}
            </div>
            <div className="text-[10px] font-mono-num text-[#8d9484]">
              {Math.round(outcome.elapsedSeconds)}s
            </div>
          </div>

          <div className="px-1.5">
            <div className="text-[10px] font-arcade text-[#8d9484]">MAX COMBO</div>
            <div className="font-mono-num text-sm font-bold text-[#e8cb7d] mt-0.5">
              {outcome.maxCombo}
            </div>
            <div className="text-[10px] font-arcade text-[#8d9484]">
              {outcome.hazardsFlung} écartés
            </div>
          </div>
        </div>

        {/* ReconCOIN Payout Ledger */}
        <div className="mil-inset p-3 space-y-1 text-xs font-arcade">
          <div className="flex items-center justify-between text-[#e8cb7d] font-bold text-sm">
            <span>Solde ReconCOIN</span>
            <span className="font-mono-num">+{outcome.totalCoinsAwarded} RC</span>
          </div>
          <div className="flex items-center justify-between text-[#b8b19c] text-[11px]">
            <span>Récoltés en partie</span>
            <span className="font-mono-num">+{outcome.baseCoins}</span>
          </div>
          {outcome.levelBonusCoins > 0 && (
            <div className="flex items-center justify-between text-[#b8b19c] text-[11px]">
              <span>Prime de secteur</span>
              <span className="font-mono-num">+{outcome.levelBonusCoins}</span>
            </div>
          )}
          {outcome.questBonusCoins > 0 && (
            <div className="flex items-center justify-between text-[#8fc478] text-[11px]">
              <span>Quêtes réussies ({outcome.completedQuests.length})</span>
              <span className="font-mono-num">+{outcome.questBonusCoins}</span>
            </div>
          )}
        </div>

        {outcome.unlockedNextLevel && (
          <p className="text-center text-xs font-arcade font-bold text-[#e8cb7d]">
            Secteur {outcome.levelId + 1} débloqué
          </p>
        )}

        {/* Primary & Secondary Military Controls */}
        <div className="space-y-2 pt-1">
          {hasNextLevel ? (
            <button
              type="button"
              data-start="true"
              data-nav-item="true"
              data-default-focus="true"
              onClick={onNextLevel}
              className="arcade-btn mil-btn-primary victory-cta w-full h-11 font-display text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-[#12150f]" aria-hidden="true" />
              NIVEAU SUIVANT
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              data-nav-item="true"
              data-default-focus="true"
              onClick={onRetry}
              className="arcade-btn mil-btn-primary w-full h-11 font-display text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              REJOUER
            </button>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-nav-item="true"
              onClick={onOpenSkills}
              className="arcade-btn mil-btn-steel h-10 font-arcade font-bold text-xs flex items-center justify-center cursor-pointer"
            >
              Talents
            </button>

            <button
              type="button"
              data-nav-item="true"
              onClick={onOpenPrep}
              className="arcade-btn mil-btn-steel h-10 font-arcade font-bold text-xs flex items-center justify-center cursor-pointer"
            >
              Niveaux & Quêtes
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
