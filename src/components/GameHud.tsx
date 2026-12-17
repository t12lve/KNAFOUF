import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Music, Pause, Volume2, VolumeX, X, Zap } from 'lucide-react';
import type { FloatingCallout, LevelConfig, RunHudSnapshot } from '../game/types';

interface GameHudProps {
  level: LevelConfig;
  hud: RunHudSnapshot;
  callouts: FloatingCallout[];
  muted: boolean;
  coachingActive: boolean;
  onDismissCoaching: () => void;
  onCompleteCoaching: () => void;
  onToggleMute: () => void;
  onCycleMusicTrack: () => void;
  onPause: () => void;
  onTriggerShockwave: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  level,
  hud,
  callouts,
  muted,
  coachingActive,
  onDismissCoaching,
  onCompleteCoaching,
  onToggleMute,
  onCycleMusicTrack,
  onPause,
  onTriggerShockwave,
}) => {
  const quotaPct = Math.min(100, Math.round((hud.absorbed / Math.max(1, hud.quota)) * 100));
  const shockReady = hud.shockwaveCharge >= 100;
  const lowFlow = hud.flowHealth < 35;

  const [ghostFlow, setGhostFlow] = useState(hud.flowHealth);
  const prevMultRef = useRef(hud.multiplier);
  const [multBump, setMultBump] = useState(false);
  const [trackToast, setTrackToast] = useState<string | null>(null);

  // Live First-Run Contextual Coach Timers
  const [swipeStageUnlocked, setSwipeStageUnlocked] = useState(false);
  const [flowStageDone, setFlowStageDone] = useState(false);
  const [ondePromptSeen, setOndePromptSeen] = useState(false);
  const [showOndePrompt, setShowOndePrompt] = useState(false);

  const isTouchDevice = useMemo(() => {
    try {
      return (
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(pointer: coarse)').matches
      );
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    if (!coachingActive) return;
    const id = window.setTimeout(() => {
      setSwipeStageUnlocked(true);
    }, 2200);
    return () => window.clearTimeout(id);
  }, [coachingActive]);

  const swipedEnough = hud.hazardsFlung >= 2;
  const inFlowStage = coachingActive && (swipedEnough || hud.flowHealth < 86) && !flowStageDone;

  useEffect(() => {
    if (!inFlowStage) return;
    const id = window.setTimeout(() => {
      setFlowStageDone(true);
      onCompleteCoaching();
    }, 6200);
    return () => window.clearTimeout(id);
  }, [inFlowStage, onCompleteCoaching]);

  useEffect(() => {
    if (!coachingActive && !flowStageDone) return;
    if (shockReady && !ondePromptSeen) {
      setOndePromptSeen(true);
      setShowOndePrompt(true);
    }
  }, [coachingActive, flowStageDone, shockReady, ondePromptSeen]);

  useEffect(() => {
    if (!showOndePrompt) return;
    if (!shockReady) {
      setShowOndePrompt(false);
      return;
    }
    const id = window.setTimeout(() => setShowOndePrompt(false), 6500);
    return () => window.clearTimeout(id);
  }, [showOndePrompt, shockReady]);

  useEffect(() => {
    if (hud.flowHealth >= ghostFlow) {
      setGhostFlow(hud.flowHealth);
      return;
    }
    const id = window.setTimeout(() => setGhostFlow(hud.flowHealth), 260);
    return () => window.clearTimeout(id);
  }, [hud.flowHealth, ghostFlow]);

  useEffect(() => {
    if (hud.multiplier > prevMultRef.current) {
      setMultBump(true);
      const id = window.setTimeout(() => setMultBump(false), 200);
      prevMultRef.current = hud.multiplier;
      return () => window.clearTimeout(id);
    }
    prevMultRef.current = hud.multiplier;
  }, [hud.multiplier]);

  useEffect(() => {
    if (!trackToast) return;
    const id = window.setTimeout(() => setTrackToast(null), 1900);
    return () => window.clearTimeout(id);
  }, [trackToast]);

  const handleTrackSwitch = () => {
    onCycleMusicTrack();
    setTrackToast(hud.musicTrackName);
  };

  useEffect(() => {
    if (trackToast !== null) {
      setTrackToast(hud.musicTrackName);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hud.musicTrackName]);

  // Compute current contextual coach step for first-time players
  let coachStep:
    | {
        stepTag: string;
        title: string;
        detail: string;
        accent: string;
        showSwipeGuide?: boolean;
      }
    | null = null;

  if (coachingActive && !flowStageDone) {
    if (!swipeStageUnlocked && hud.hazardsFlung === 0 && hud.flowHealth >= 86) {
      coachStep = {
        stepTag: 'ÉTAPE 1/3 · OBJECTIF',
        title: `Escortez ${hud.quota} Zemmings vers la Géante`,
        detail: 'La horde monte toute seule en haut de la piste — préparez-vous à ouvrir la voie.',
        accent: '#e8cb7d',
      };
    } else if (!swipedEnough && hud.flowHealth >= 86) {
      coachStep = {
        stepTag: `ÉTAPE 2/3 · GESTE (${Math.min(2, hud.hazardsFlung)}/2)`,
        title: isTouchDevice
          ? 'Glissez du doigt sur les obstacles !'
          : 'Balayez les obstacles à la souris (ou ← →) !',
        detail:
          'Éjectez tempêtes, camions, OVNI et barrages (2 coups). Glissez aussi près des égarés pour les recentrer.',
        accent: '#e8cb7d',
        showSwipeGuide: true,
      };
    } else {
      coachStep = {
        stepTag: 'ÉTAPE 3/3 · SURVIE',
        title: 'Protégez la jauge SURVIE · FLOW',
        detail:
          'Chaque Zemming perdu ou menace laissée active vide le FLOW. S’il tombe à 0%, le secteur est perdu !',
        accent: lowFlow ? '#f87171' : '#8fc478',
      };
    }
  }

  return (
    <div className="absolute inset-0 z-10 pointer-events-none select-none overflow-hidden">
      {/* Diegetic vignette for Hyper-Fever (brass) or Critical Low Flow (crimson) */}
      {(hud.feverActive || lowFlow) && (
        <div
          className="absolute inset-0 pointer-events-none transition-opacity duration-200"
          style={{
            boxShadow: hud.feverActive
              ? 'inset 0 0 36px rgba(212, 168, 79, 0.55)'
              : 'inset 0 0 42px rgba(185, 28, 28, 0.68)',
          }}
        />
      )}

      {/* Measured top contrast scrim */}
      <div
        className="absolute inset-x-0 top-0 h-28 pointer-events-none"
        style={{
          background:
            'linear-gradient(to bottom, rgba(11, 14, 10, 0.9) 0%, rgba(11, 14, 10, 0.44) 62%, rgba(11, 14, 10, 0) 100%)',
        }}
      />

      {/* Top Safe-Area Corner Cluster (Score Left · Tactical Controls Right) */}
      <div className="relative safe-top px-3 flex items-start justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <span
              className="font-mono-num text-[26px] font-bold text-[#f4eedc] arcade-stroke leading-none tracking-tight"
              data-testid="hud-score"
            >
              {hud.score.toLocaleString('fr-FR')}
            </span>

            {/* Stamped Military Multiplier Tag */}
            <span
              className={`px-1.5 py-0.5 font-display text-xs leading-none ${
                multBump ? 'animate-score-bump' : ''
              }`}
              style={{
                background: hud.feverActive
                  ? '#7ca868'
                  : hud.multiplier >= 6
                    ? '#b91c1c'
                    : hud.multiplier >= 3
                      ? '#d4a84f'
                      : '#262f23',
                color: hud.feverActive || hud.multiplier >= 3 ? '#10130e' : '#e8cb7d',
                border: '1.5px solid #090b08',
                boxShadow: '0 2px 0 #090b08',
              }}
              data-testid="hud-multiplier"
            >
              ×{hud.multiplier}
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] font-arcade font-bold text-[#ded6c0] arcade-stroke-sm">
            <span className="text-[#e8cb7d]">Niv.{level.id}</span>
            <span aria-hidden="true" className="text-[#6e7767]">/</span>
            <span>
              Vague {hud.wave}/{hud.totalWaves}
            </span>
            <span aria-hidden="true" className="text-[#6e7767]">/</span>
            <span className="text-[#e8cb7d] font-mono-num">+{hud.coinsEarned} RC</span>
          </div>
        </div>

        {/* Top-Right Sharp Utility Controls */}
        <div className="flex flex-col items-end gap-1 pointer-events-auto">
          <div className="flex items-center gap-1">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                handleTrackSwitch();
              }}
              title={`Piste : ${hud.musicTrackName}`}
              aria-label={`Changer la musique (${hud.musicTrackName})`}
              className="arcade-btn hud-anchor w-9 h-9 flex items-center justify-center text-[#c9c2ad] cursor-pointer"
            >
              <Music className="w-4 h-4" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={muted ? 'Activer le son' : 'Couper le son'}
              className="arcade-btn hud-anchor w-9 h-9 flex items-center justify-center text-[#ebe4d1] cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4 text-[#dc2626]" /> : <Volume2 className="w-4 h-4 text-[#e8cb7d]" />}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              aria-label="Mettre en pause"
              className="arcade-btn hud-anchor w-9 h-9 flex items-center justify-center text-[#ebe4d1] cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          {trackToast && (
            <div className="animate-event-in px-2 py-0.5 bg-[#141813]/95 border border-[#53604b] text-[10px] font-arcade font-bold text-[#e8cb7d] whitespace-nowrap">
              {trackToast}
            </div>
          )}
        </div>
      </div>

      {/* Sharp Dual Military Telemetry Bars: Zemmings Quota + Flow Integrity */}
      <div className="relative px-3 pt-1.5 flex items-center gap-2.5">
        <div className="flex-1">
          <div className="flex items-center justify-between text-[10px] font-arcade font-bold text-[#ebe4d1] arcade-stroke-sm mb-0.5">
            <span>OBJECTIF · QUOTA</span>
            <span className="font-mono-num text-[#e8cb7d]" data-testid="hud-absorbed">
              {hud.absorbed}/{hud.quota}
            </span>
          </div>
          <div
            className="relative h-2.5 overflow-hidden"
            style={{
              background: '#0e110c',
              border: '1.5px solid #3c4636',
              boxShadow: '0 2px 0 rgba(0,0,0,0.65)',
            }}
          >
            <div
              className="h-full transition-[width] duration-150"
              style={{
                width: `${quotaPct}%`,
                background: hud.feverActive ? '#7ca868' : '#d4a84f',
              }}
            />
            {Array.from({ length: Math.max(0, hud.totalWaves - 1) }).map((_, i) => (
              <div
                key={i}
                className="absolute top-0 bottom-0 w-[1.5px] bg-[#0b0d09]"
                style={{ left: `${((i + 1) / hud.totalWaves) * 100}%` }}
                aria-hidden="true"
              />
            ))}
          </div>
        </div>

        <div className="w-[38%]">
          <div className="flex items-center justify-between text-[10px] font-arcade font-bold text-[#ebe4d1] arcade-stroke-sm mb-0.5">
            <span className={lowFlow ? 'text-[#ef4444]' : 'text-[#c9c2ad]'}>
              {lowFlow ? 'FLOW CRITIQUE' : 'SURVIE · FLOW'}
            </span>
            <span className="font-mono-num">{hud.flowHealth}%</span>
          </div>
          <div
            className="relative h-2.5 overflow-hidden"
            style={{
              background: '#0e110c',
              border: `1.5px solid ${lowFlow ? '#dc2626' : '#3c4636'}`,
              boxShadow: '0 2px 0 rgba(0,0,0,0.65)',
            }}
          >
            <div
              className="absolute inset-y-0 left-0 transition-[width] duration-300"
              style={{ width: `${ghostFlow}%`, background: '#991b1b' }}
            />
            <div
              className="relative h-full transition-[width] duration-100"
              style={{
                width: `${hud.flowHealth}%`,
                background:
                  hud.flowHealth > 55 ? '#7ca868' : hud.flowHealth > 30 ? '#d97706' : '#dc2626',
              }}
            />
          </div>
        </div>
      </div>

      {/* Inline Quests Readout */}
      {hud.activeQuests.length > 0 && (
        <div className="relative px-3 pt-1 flex flex-wrap gap-x-3 gap-y-0.5">
          {hud.activeQuests.map((q) => (
            <div
              key={q.questId}
              className={`text-[10px] font-arcade font-bold arcade-stroke-sm ${
                q.completed ? 'text-[#8fc478]' : 'text-[#ded6c0]/90'
              }`}
            >
              {q.completed ? 'OK ' : ''}
              {q.title}{' '}
              <span className="font-mono-num text-[#e8cb7d]">
                {q.current}/{q.target}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Non-Blocking Live First-Run Contextual Coach (docked cleanly above bottom rail so Giantess stays 100% visible) */}
      {coachStep && !hud.activeEvent && (
        <div className="absolute left-3 right-3 bottom-16 z-20 pointer-events-none animate-event-in">
          <div
            className="px-2.5 py-2 flex items-start justify-between gap-2"
            style={{
              background: 'rgba(14, 18, 13, 0.93)',
              border: `1.5px solid ${coachStep.accent}`,
              boxShadow: '0 3px 0 rgba(7, 9, 6, 0.95)',
            }}
          >
            <div className="min-w-0 space-y-0.5">
              <div
                className="text-[9.5px] font-mono-num font-bold tracking-wider"
                style={{ color: coachStep.accent }}
              >
                {coachStep.stepTag}
              </div>
              <div className="font-arcade font-bold text-xs text-[#f4eedc] leading-snug">
                {coachStep.title}
              </div>
              <p className="text-[11px] text-[#c7c0ac] leading-snug">{coachStep.detail}</p>
            </div>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onDismissCoaching();
              }}
              aria-label="Masquer les conseils"
              className="pointer-events-auto arcade-btn mil-inset w-6 h-6 flex items-center justify-center text-[#9aa392] hover:text-[#f4eedc] cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Diegetic Animated Swipe Trail Hint across Playfield (Step 2 only, 100% click-through) */}
      {coachStep?.showSwipeGuide && !hud.waveBanner && (
        <div
          className="absolute inset-x-6 top-[56%] -translate-y-1/2 pointer-events-none flex flex-col items-center gap-1"
          aria-hidden="true"
        >
          <svg viewBox="0 0 240 44" className="w-56 h-11 overflow-visible">
            <defs>
              <linearGradient id="hudCoachSwipeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#e8cb7d" stopOpacity="0" />
                <stop offset="55%" stopColor="#e8cb7d" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#fff3c4" stopOpacity="1" />
              </linearGradient>
            </defs>
            <path
              d="M 28 26 Q 120 10 212 24"
              fill="none"
              stroke="#090b08"
              strokeWidth="7"
              strokeLinecap="round"
              opacity="0.55"
            />
            <path
              d="M 28 26 Q 120 10 212 24"
              fill="none"
              stroke="url(#hudCoachSwipeGrad)"
              strokeWidth="3.5"
              strokeDasharray="8 5"
              strokeLinecap="round"
            />
            <g className="hud-coach-puck">
              <circle cx="40" cy="24" r="9" fill="#e8cb7d" stroke="#090b08" strokeWidth="2" />
              <path d="M 37 21 L 43 24 L 37 27 Z" fill="#12150f" />
            </g>
          </svg>
        </div>
      )}

      {/* Field Alert Ticker (docked cleanly above bottom rail, sharp steel borders) */}
      {hud.activeEvent && (
        <div
          className="absolute left-3 right-3 bottom-16 z-20 pointer-events-none"
          data-testid="hud-chaos-event"
        >
          <div
            className="animate-event-in px-2.5 py-1.5"
            style={{
              background: 'rgba(15, 19, 14, 0.94)',
              border: '1.5px solid #b91c1c',
              boxShadow: '0 3px 0 #090b08',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="px-1.5 py-0.5 text-[9px] font-display text-[#f8f3e6] bg-[#b91c1c] leading-none shrink-0">
                  {hud.activeEvent.badge}
                </span>
                <span className="font-arcade font-bold text-xs text-[#f4eedc] truncate">
                  {hud.activeEvent.title}
                </span>
              </div>
              <span className="font-mono-num text-[10px] font-bold text-[#e8cb7d] shrink-0">
                {hud.activeEvent.timeLeft.toFixed(1)}s
              </span>
            </div>
            <p className="text-[10px] text-[#b8b19c] leading-tight mt-0.5 truncate">
              {hud.activeEvent.subtitle}
            </p>
            <div className="h-1 bg-[#232a20] overflow-hidden mt-1">
              <div
                className="h-full transition-[width] duration-100"
                style={{
                  width: `${Math.max(0, Math.min(100, (hud.activeEvent.timeLeft / Math.max(0.1, hud.activeEvent.duration)) * 100))}%`,
                  background: '#d4a84f',
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* One-Time Contextual Pointer when ONDE reaches 100% */}
      {showOndePrompt && !hud.activeEvent && (
        <div className="absolute right-3 bottom-14 z-20 pointer-events-none animate-event-in">
          <div
            className="px-2.5 py-1.5 text-right"
            style={{
              background: 'rgba(15, 19, 14, 0.95)',
              border: '1.5px solid #d4a84f',
              boxShadow: '0 3px 0 #090b08',
            }}
          >
            <div className="font-arcade font-bold text-[11px] text-[#e8cb7d]">
              ONDE DE JUPE PRÊTE !
            </div>
            <div className="text-[10px] text-[#d6cfb8]">
              {isTouchDevice ? 'Touchez ONDE' : 'Cliquez ONDE ou [ESPACE]'} pour tout balayer
            </div>
          </div>
        </div>
      )}

      {/* Wave Milestone Banner */}
      {hud.waveBanner && (
        <div className="absolute left-1/2 top-[41%] -translate-x-1/2 -translate-y-1/2 text-center w-[90%]">
          <div className="font-display text-lg text-[#e8cb7d] arcade-stroke tracking-wider">
            {hud.waveBanner}
          </div>
        </div>
      )}

      {/* Floating Dopamine Callouts */}
      {callouts.map((c) => (
        <div
          key={c.id}
          className="animate-callout absolute text-center pointer-events-none"
          style={{
            left: `${c.xPct}%`,
            top: `${c.yPct}%`,
          }}
        >
          <div
            className="font-display text-sm arcade-stroke whitespace-nowrap"
            style={{ color: c.color, transform: `scale(${c.scale})` }}
          >
            {c.text}
          </div>
          {c.subtext && (
            <div className="font-arcade font-bold text-[11px] text-[#f4eedc] arcade-stroke-sm whitespace-nowrap">
              {c.subtext}
            </div>
          )}
        </div>
      ))}

      {/* Bottom Scrim */}
      <div
        className="absolute inset-x-0 bottom-0 h-20 pointer-events-none"
        style={{
          background:
            'linear-gradient(to top, rgba(11, 14, 10, 0.9) 0%, rgba(11, 14, 10, 0.36) 55%, rgba(11, 14, 10, 0) 100%)',
        }}
      />

      {/* Bottom Safe-Area Action Rail: Fever Gauge + Shockwave Trigger */}
      <div className="absolute inset-x-0 bottom-0 safe-bottom px-3 flex items-end justify-between gap-2.5">
        <div className="flex-1">
          <div className="flex items-center justify-between text-[11px] font-arcade font-bold arcade-stroke-sm mb-1">
            <span className={hud.feverActive ? 'text-[#8fc478]' : 'text-[#e8cb7d]'}>
              {hud.feverActive ? `FEVER ×2 · ${hud.feverTimeLeft.toFixed(1)}s` : 'FEVER ×2'}
            </span>
            <span className="font-mono-num text-[#f4eedc]">
              {hud.combo > 0 ? `COMBO ${hud.combo}` : `${hud.feverMeter}%`}
            </span>
          </div>
          <div
            className="h-3 overflow-hidden"
            style={{
              background: '#0e110c',
              border: `1.5px solid ${hud.feverActive ? '#7ca868' : '#3c4636'}`,
              boxShadow: '0 2px 0 rgba(0,0,0,0.75)',
            }}
          >
            <div
              className="h-full transition-[width] duration-100"
              style={{
                width: `${hud.feverMeter}%`,
                background: hud.feverActive ? '#7ca868' : '#c98e2f',
              }}
            />
          </div>
        </div>

        <button
          type="button"
          tabIndex={-1}
          disabled={!shockReady}
          onClick={(e) => {
            e.currentTarget.blur();
            onTriggerShockwave();
          }}
          aria-label={
            shockReady
              ? 'Déclencher Onde de Jupe — balaie toutes les menaces'
              : `Onde de Jupe en charge : ${hud.shockwaveCharge}%`
          }
          className={`arcade-btn pointer-events-auto h-10 px-3 font-display text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed whitespace-nowrap shrink-0 ${
            shockReady ? 'mil-btn-primary' : 'mil-btn-steel'
          }`}
        >
          <Zap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          {shockReady ? (
            <span>
              ONDE <span className="hidden sm:inline font-arcade text-[10px]">[ESPACE]</span>
            </span>
          ) : (
            <span className="font-mono-num">ONDE {hud.shockwaveCharge}%</span>
          )}
        </button>
      </div>
    </div>
  );
};
