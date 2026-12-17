import React, { useEffect, useRef, useState } from 'react';
import { Music, Pause, Volume2, VolumeX, Zap } from 'lucide-react';
import type { FloatingCallout, LevelConfig, RunHudSnapshot } from '../game/types';

interface GameHudProps {
  level: LevelConfig;
  hud: RunHudSnapshot;
  callouts: FloatingCallout[];
  muted: boolean;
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
            <span>ZEMMINGS</span>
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

        <div className="w-[36%]">
          <div className="flex items-center justify-between text-[10px] font-arcade font-bold text-[#ebe4d1] arcade-stroke-sm mb-0.5">
            <span className={lowFlow ? 'text-[#ef4444]' : 'text-[#c9c2ad]'}>FLOW</span>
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
              {hud.feverActive ? `FEVER ${hud.feverTimeLeft.toFixed(1)}s` : 'FEVER'}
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
          aria-label="Déclencher Onde de Jupe"
          className={`arcade-btn pointer-events-auto h-10 px-3 font-display text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap shrink-0 ${
            shockReady ? 'mil-btn-primary' : 'mil-btn-steel'
          }`}
        >
          <Zap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          {shockReady ? 'ONDE' : `${hud.shockwaveCharge}%`}
        </button>
      </div>
    </div>
  );
};
