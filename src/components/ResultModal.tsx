import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CircleHelp, Play, RotateCcw } from 'lucide-react';
import victoryDioramaUrl from '../assets/images/victory_triumph_diorama.jpg';
import { LEVELS } from '../game/config';
import { getThreeStarComboTarget } from '../game/rules';
import type { RunOutcomeSnapshot } from '../game/types';
import { useMenuNavigation } from './useMenuNavigation';

// Précharge discrètement le diorama en arrière-plan pour un affichage instantané à la victoire.
if (typeof window !== 'undefined' && typeof Image !== 'undefined') {
  const preload = new Image();
  preload.decoding = 'async';
  preload.src = victoryDioramaUrl;
}

interface PauseModalProps {
  levelName: string;
  onResume: () => void;
  onRestart: () => void;
  onOpenHelp: () => void;
  onOpenSettings: () => void;
  onTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  levelName,
  onResume,
  onRestart,
  onOpenHelp,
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
      aria-modal="true"
      aria-labelledby="pause-dialog-title"
    >
      <div className="mil-panel w-full max-w-[312px] max-h-[92dvh] overflow-y-auto knafouf-scroll p-5 space-y-4 text-center">
        <div className="pb-3 border-b border-[#2e372a]">
          <h1
            id="pause-dialog-title"
            className="font-display text-xl text-[#e8cb7d] tracking-wider"
          >
            PAUSE
          </h1>
          <p className="text-xs font-arcade text-[#b8b19c] mt-1">{levelName}</p>
        </div>

        <div className="space-y-2">
          <button
            type="button"
            autoFocus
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
            onClick={onOpenHelp}
            className="arcade-btn mil-btn-steel w-full h-10 font-arcade font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <CircleHelp className="w-4 h-4 text-[#e8cb7d]" aria-hidden="true" />
            Manuel de terrain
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

interface CommendationStarProps {
  earned: boolean;
  index: number;
}

const CommendationStar: React.FC<CommendationStarProps> = ({ earned, index }) => {
  const gradId = `medalStarGrad-${index}`;
  return (
    <svg
      viewBox="0 0 32 32"
      className={`w-7 h-7 shrink-0 ${earned ? 'commendation-star-earned' : ''}`}
      style={earned ? { animationDelay: `${140 + index * 95}ms` } : undefined}
      aria-hidden="true"
    >
      {earned && (
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#fbf0c4" />
            <stop offset="52%" stopColor="#d9ad52" />
            <stop offset="100%" stopColor="#8b621c" />
          </linearGradient>
        </defs>
      )}
      <polygon
        points="16,2.2 20.1,10.9 29.6,12.1 22.6,18.7 24.4,28.2 16,23.6 7.6,28.2 9.4,18.7 2.4,12.1 11.9,10.9"
        fill={earned ? `url(#${gradId})` : '#171c15'}
        stroke={earned ? '#090b08' : '#3a4434'}
        strokeWidth={earned ? '2' : '1.4'}
        strokeLinejoin="miter"
      />
      {earned && (
        <polygon
          points="16,5.8 18.8,11.8 25.3,12.7 20.5,17.2 21.7,23.6 16,20.5"
          fill="#fff6d6"
          opacity="0.32"
        />
      )}
    </svg>
  );
};

function useCountUp(target: number, durationMs = 520): number {
  const [display, setDisplay] = useState(target);

  useEffect(() => {
    if (target <= 0) {
      setDisplay(0);
      return;
    }
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setDisplay(target);
      return;
    }

    let raf = 0;
    const start = performance.now();
    setDisplay(0);

    const step = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(target * eased));
      if (t < 1) {
        raf = window.requestAnimationFrame(step);
      }
    };
    raf = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(raf);
  }, [target, durationMs]);

  return display;
}

interface OutcomeModalProps {
  outcome: RunOutcomeSnapshot;
  reconCoinsBalance: number;
  hasAffordableSkill: boolean;
  onNextLevel: () => void;
  onRetry: () => void;
  onOpenSkills: () => void;
  onOpenPrep: () => void;
  onOpenHelp: () => void;
}

export const OutcomeModal: React.FC<OutcomeModalProps> = ({
  outcome,
  reconCoinsBalance,
  hasAffordableSkill,
  onNextLevel,
  onRetry,
  onOpenSkills,
  onOpenPrep,
  onOpenHelp,
}) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  useMenuNavigation({ containerRef: rootRef, active: true, onBack: onOpenPrep });

  const victory = outcome.victory;
  const hasNextLevel = victory && outcome.levelId < LEVELS.length;
  const nextLevel = hasNextLevel ? LEVELS.find((l) => l.id === outcome.levelId + 1) : null;
  const animatedScore = useCountUp(outcome.score, victory ? 560 : 320);
  const threeStarCombo = useMemo(() => getThreeStarComboTarget(outcome.quota), [outcome.quota]);

  const starCriterionNote = useMemo(() => {
    if (!victory) return null;
    if (outcome.starsEarned >= 3) {
      return `Maîtrise totale · Flow ${outcome.flowHealth}%`;
    }
    if (outcome.starsEarned === 2) {
      return `Objectif 3★ : Flow ≥ 80% & Combo ${threeStarCombo}`;
    }
    return `Objectif 2★ : garder le Flow ≥ 55%`;
  }, [victory, outcome.starsEarned, outcome.flowHealth, threeStarCombo]);

  const defeatDiagnostic = useMemo(() => {
    if (victory) return null;
    if (outcome.hazardsFlung === 0) {
      return 'Glissez directement sur les tempêtes, fourgons et barrages (2 coups) pour les éjecter avant qu’ils ne déciment la horde.';
    }
    if (outcome.absorbed >= Math.round(outcome.quota * 0.72)) {
      return `Plus que ${Math.max(1, outcome.quota - outcome.absorbed)} Zemmings avant la victoire : gardez l’ONDE pour balayer la dernière vague.`;
    }
    return 'Trop de Zemmings perdus ou de menaces actives ont vidé la jauge SURVIE · FLOW. Dégagez les obstacles dès leur apparition.';
  }, [victory, outcome.hazardsFlung, outcome.absorbed, outcome.quota]);

  return (
    <div
      ref={rootRef}
      className={`${
        victory ? 'victory-backdrop animate-victory-backdrop' : 'animate-screen-enter'
      } absolute inset-0 z-30 flex items-center justify-center p-3.5 overflow-hidden`}
      style={victory ? undefined : { background: 'rgba(10, 12, 9, 0.9)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="outcome-dialog-title"
    >
      <div
        className={
          victory
            ? 'commendation-panel relative w-full max-w-[352px] max-h-[93dvh] overflow-y-auto knafouf-scroll flex flex-col'
            : 'mil-panel w-full max-w-[344px] max-h-[92dvh] overflow-y-auto knafouf-scroll p-4 space-y-3.5'
        }
      >
        {victory ? (
          <>
            {/* Nano Banana Pixel-Art Victory Diorama */}
            <div className="relative w-full aspect-[16/9] bg-[#0c100b] overflow-hidden border-b border-[#3a3320] shrink-0">
              <img
                src={victoryDioramaUrl}
                width={1280}
                height={720}
                decoding="async"
                alt="La Géante victorieuse acclamée par la horde de Zemmings sous les projecteurs"
                className="w-full h-full object-cover object-top select-none"
                style={{ imageRendering: 'auto' }}
              />
              {/* Subtle grounded bottom gradient into dossier panel */}
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(12, 16, 11, 0.14) 0%, rgba(12, 16, 11, 0) 46%, rgba(19, 23, 17, 0.72) 84%, #131711 100%)',
                }}
              />
              {/* Corner Brass Rivets */}
              <span
                className="pointer-events-none absolute top-2 left-2 w-1.5 h-1.5 bg-[#d4a84f] border border-[#090b08]"
                aria-hidden="true"
              />
              <span
                className="pointer-events-none absolute top-2 right-2 w-1.5 h-1.5 bg-[#d4a84f] border border-[#090b08]"
                aria-hidden="true"
              />
            </div>

            {/* Editorial Title + Bespoke Brass Medals Header */}
            <div className="px-4 pt-2.5 pb-3 border-b border-[#283023] flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h1
                  id="outcome-dialog-title"
                  className="font-display text-[25px] leading-none tracking-wide text-[#f6f0dc]"
                  style={{ textShadow: '0 2px 0 #070906' }}
                >
                  VICTOIRE
                </h1>
                <p className="text-xs font-arcade font-semibold text-[#c4bca5] truncate mt-1">
                  Secteur {outcome.levelId} · {outcome.levelName}
                </p>
              </div>

              <div className="flex flex-col items-end shrink-0">
                <div
                  className="flex items-center gap-1"
                  role="img"
                  aria-label={`${outcome.starsEarned} étoiles sur 3`}
                >
                  {[1, 2, 3].map((s) => (
                    <CommendationStar key={s} index={s} earned={s <= outcome.starsEarned} />
                  ))}
                </div>
                {starCriterionNote && (
                  <span className="text-[10px] font-arcade text-[#a8a28e] mt-1 whitespace-nowrap">
                    {starCriterionNote}
                  </span>
                )}
              </div>
            </div>

            {/* Score Focal Line */}
            <div className="px-4 py-2.5 border-b border-[#252d20] flex items-baseline justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-arcade font-bold tracking-wider text-[#9aa392]">
                  SCORE FINAL
                </span>
                {outcome.isNewBest && (
                  <span className="px-1.5 py-0.5 text-[9.5px] font-arcade font-bold bg-[#282112] border border-[#b8892c] text-[#e8cb7d] leading-none">
                    NOUVEAU RECORD
                  </span>
                )}
              </div>
              <span className="font-mono-num text-xl font-bold text-[#f6f0dc] leading-none">
                {animatedScore.toLocaleString('fr-FR')}
              </span>
            </div>

            {/* 3-Column Tactical Telemetry (Zero Nested Boxes) */}
            <div className="grid grid-cols-3 divide-x divide-[#252d20] text-center py-2.5 border-b border-[#252d20]">
              <div className="px-2">
                <div className="text-[10px] font-arcade font-semibold text-[#8f9786]">QUOTA</div>
                <div className="font-mono-num text-sm font-bold text-[#f4eedc] mt-0.5">
                  {outcome.absorbed}/{outcome.quota}
                </div>
                <div className="text-[10px] font-mono-num text-[#8f9786]">
                  {Math.round(outcome.elapsedSeconds)}s
                </div>
              </div>

              <div className="px-2">
                <div className="text-[10px] font-arcade font-semibold text-[#8f9786]">
                  FLOW FINAL
                </div>
                <div className="font-mono-num text-sm font-bold text-[#8fc478] mt-0.5">
                  {outcome.flowHealth}%
                </div>
                <div className="text-[10px] font-arcade text-[#8f9786]">
                  Combo {outcome.maxCombo}
                </div>
              </div>

              <div className="px-2">
                <div className="text-[10px] font-arcade font-semibold text-[#8f9786]">MENACES</div>
                <div className="font-mono-num text-sm font-bold text-[#e8cb7d] mt-0.5">
                  {outcome.hazardsFlung}
                </div>
                <div className="text-[10px] font-arcade text-[#8f9786]">
                  {outcome.goldAbsorbed > 0 ? `${outcome.goldAbsorbed} VIP Or` : 'écartées'}
                </div>
              </div>
            </div>

            {/* ReconCOIN Commendation Pay Ledger */}
            <div className="px-4 py-2.5 bg-[#0e120d] border-b border-[#252d20] space-y-1 text-xs font-arcade">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-bold text-[#e8cb7d]">Solde ReconCOIN</span>
                <div className="flex items-baseline gap-2 font-mono-num">
                  <span className="text-sm font-bold text-[#e8cb7d]">
                    +{outcome.totalCoinsAwarded} RC
                  </span>
                  <span className="text-[10.5px] text-[#8d9484]">
                    (Total {reconCoinsBalance} RC)
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between text-[#b8b19c] text-[11px]">
                <span>Récolte terrain</span>
                <span className="font-mono-num">+{outcome.baseCoins} RC</span>
              </div>

              {outcome.levelBonusCoins > 0 && (
                <div className="flex items-center justify-between text-[#b8b19c] text-[11px]">
                  <span>Prime de secteur</span>
                  <span className="font-mono-num">+{outcome.levelBonusCoins} RC</span>
                </div>
              )}

              {outcome.completedQuests.map((q) => (
                <div
                  key={q.questId}
                  className="flex items-center justify-between gap-2 text-[#8fc478] text-[11px]"
                >
                  <span className="truncate">Contrat · {q.title}</span>
                  <span className="font-mono-num shrink-0">+{q.reward} RC</span>
                </div>
              ))}
            </div>

            {/* Action Deck */}
            <div className="p-3.5 space-y-2.5 bg-[#131711]">
              {outcome.unlockedNextLevel && nextLevel && (
                <div className="flex items-center justify-between gap-2 text-[11px] font-arcade px-2.5 py-1.5 bg-[#1b2116] border border-[#4a573d]">
                  <span className="text-[#c8c1ad]">Nouveau front ouvert</span>
                  <span className="font-bold text-[#e8cb7d] truncate">
                    Niv.{nextLevel.id} · {nextLevel.name}
                  </span>
                </div>
              )}

              {!hasNextLevel && (
                <div className="text-center text-xs font-arcade font-bold text-[#e8cb7d] py-1">
                  Campagne accomplie · Les 10 secteurs sont conquis
                </div>
              )}

              {hasNextLevel ? (
                <button
                  type="button"
                  autoFocus
                  data-start="true"
                  data-nav-item="true"
                  data-default-focus="true"
                  onClick={onNextLevel}
                  className="arcade-btn mil-btn-primary w-full h-11 font-display text-sm tracking-wider flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-[#12150f]" aria-hidden="true" />
                  SECTEUR SUIVANT · NIV. {outcome.levelId + 1}
                </button>
              ) : (
                <button
                  type="button"
                  autoFocus
                  data-start="true"
                  data-nav-item="true"
                  data-default-focus="true"
                  onClick={onRetry}
                  className="arcade-btn mil-btn-primary w-full h-11 font-display text-sm tracking-wider flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  REJOUER LE SECTEUR
                </button>
              )}

              <div className={`grid ${hasNextLevel ? 'grid-cols-3' : 'grid-cols-2'} gap-1.5`}>
                {hasNextLevel && (
                  <button
                    type="button"
                    data-nav-item="true"
                    onClick={onRetry}
                    className="arcade-btn mil-btn-steel h-9 px-2 font-arcade font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-[#c9c2ad]" aria-hidden="true" />
                    Rejouer
                  </button>
                )}

                <button
                  type="button"
                  data-nav-item="true"
                  onClick={onOpenSkills}
                  className="arcade-btn mil-btn-steel h-9 px-2 font-arcade font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
                  style={hasAffordableSkill ? { borderColor: '#b8892c' } : undefined}
                >
                  Talents
                  {hasAffordableSkill && (
                    <span className="px-1 py-0.5 text-[9px] font-mono-num font-bold bg-[#d4a84f] text-[#12150f] leading-none">
                      +1
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  data-nav-item="true"
                  onClick={onOpenPrep}
                  className="arcade-btn mil-btn-steel h-9 px-2 font-arcade font-bold text-xs flex items-center justify-center cursor-pointer"
                >
                  Secteurs
                </button>
              </div>
            </div>
          </>
        ) : (
          /* ===== DEFEAT SCREEN (FLOW BRISÉ) ===== */
          <>
            <div className="text-center space-y-1 pb-3 border-b border-[#2e372a]">
              <h1
                id="outcome-dialog-title"
                className="font-display text-2xl tracking-wide text-[#e04848]"
              >
                FLOW BRISÉ
              </h1>
              <p className="text-xs font-arcade text-[#b8b19c]">
                Secteur {outcome.levelId} · {outcome.levelName}
              </p>
            </div>

            {defeatDiagnostic && (
              <div className="mil-inset px-3 py-2 flex items-start justify-between gap-2.5 text-left">
                <p className="text-[11px] font-arcade text-[#d2cbb6] leading-snug">
                  {defeatDiagnostic}
                </p>
                <button
                  type="button"
                  data-nav-item="true"
                  onClick={onOpenHelp}
                  aria-label="Ouvrir le manuel de terrain"
                  className="arcade-btn mil-btn-steel h-7 px-2 text-[10px] font-arcade font-bold text-[#e8cb7d] flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <CircleHelp className="w-3 h-3" aria-hidden="true" />
                  Règles
                </button>
              </div>
            )}

            <div className="grid grid-cols-3 divide-x divide-[#2e372a] text-center py-1">
              <div className="px-1.5">
                <div className="text-[10px] font-arcade text-[#8d9484]">SCORE</div>
                <div className="font-mono-num text-sm font-bold text-[#f4eedc] mt-0.5">
                  {animatedScore.toLocaleString('fr-FR')}
                </div>
                {outcome.isNewBest && (
                  <div className="text-[10px] font-arcade font-bold text-[#e8cb7d]">RECORD</div>
                )}
              </div>

              <div className="px-1.5">
                <div className="text-[10px] font-arcade text-[#8d9484]">QUOTA</div>
                <div className="font-mono-num text-sm font-bold text-[#f4eedc] mt-0.5">
                  {outcome.absorbed}/{outcome.quota}
                </div>
                <div className="text-[10px] font-mono-num text-[#8d9484]">
                  {Math.round(outcome.elapsedSeconds)}s
                </div>
              </div>

              <div className="px-1.5">
                <div className="text-[10px] font-arcade text-[#8d9484]">MENACES</div>
                <div className="font-mono-num text-sm font-bold text-[#e8cb7d] mt-0.5">
                  {outcome.hazardsFlung}
                </div>
                <div className="text-[10px] font-arcade text-[#8d9484]">
                  Combo {outcome.maxCombo}
                </div>
              </div>
            </div>

            <div className="mil-inset p-3 space-y-1 text-xs font-arcade">
              <div className="flex items-baseline justify-between text-[#e8cb7d] font-bold text-sm">
                <span>Solde ReconCOIN</span>
                <div className="flex items-baseline gap-2 font-mono-num">
                  <span>+{outcome.totalCoinsAwarded} RC</span>
                  <span className="text-[10.5px] font-normal text-[#8d9484]">
                    (Total {reconCoinsBalance} RC)
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between text-[#b8b19c] text-[11px]">
                <span>Récolte terrain</span>
                <span className="font-mono-num">+{outcome.baseCoins} RC</span>
              </div>
              {outcome.completedQuests.map((q) => (
                <div
                  key={q.questId}
                  className="flex items-center justify-between gap-2 text-[#8fc478] text-[11px]"
                >
                  <span className="truncate">Contrat · {q.title}</span>
                  <span className="font-mono-num shrink-0">+{q.reward} RC</span>
                </div>
              ))}
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                autoFocus
                data-start="true"
                data-nav-item="true"
                data-default-focus="true"
                onClick={onRetry}
                className="arcade-btn mil-btn-primary w-full h-11 font-display text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                RÉESSAYER
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-nav-item="true"
                  onClick={onOpenSkills}
                  className="arcade-btn mil-btn-steel h-10 font-arcade font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  style={hasAffordableSkill ? { borderColor: '#b8892c' } : undefined}
                >
                  Talents
                  {hasAffordableSkill && (
                    <span className="px-1 py-0.5 text-[9px] font-mono-num font-bold bg-[#d4a84f] text-[#12150f] leading-none">
                      +1
                    </span>
                  )}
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
          </>
        )}
      </div>
    </div>
  );
};
