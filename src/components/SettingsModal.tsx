import React, { useRef } from 'react';
import { RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import { RESOLUTION_PRESETS, VIEWPORT_SCALE_OPTIONS } from '../game/config';
import type { GameSettings, ResolutionPresetId, ViewportScaleMode } from '../game/types';
import { useMenuNavigation } from './useMenuNavigation';

interface SettingsModalProps {
  settings: GameSettings;
  muted: boolean;
  renderBufferSize: { width: number; height: number };
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onToggleMute: () => void;
  onResetDefaults: () => void;
  onClose: () => void;
}

interface VolumeSliderRowProps {
  id: string;
  label: string;
  value: number;
  disabledVisual: boolean;
  onChange: (next: number) => void;
}

const VolumeSliderRow: React.FC<VolumeSliderRowProps> = ({
  id,
  label,
  value,
  disabledVisual,
  onChange,
}) => {
  const pct = Math.round(value * 100);
  return (
    <div className={`space-y-1 ${disabledVisual ? 'opacity-50' : ''}`}>
      <div className="flex items-center justify-between text-xs font-arcade">
        <label htmlFor={id} className="font-semibold text-[#e3dcc8]">
          {label}
        </label>
        <span className="font-mono-num text-[11px] font-bold text-[#e8cb7d] w-10 text-right">
          {pct}%
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={0}
        max={100}
        step={5}
        value={pct}
        onChange={(e) => onChange(Number(e.target.value) / 100)}
        className="mil-slider"
        style={{
          background: `linear-gradient(to right, #bf9236 0%, #bf9236 ${pct}%, #10140f ${pct}%, #10140f 100%)`,
        }}
      />
    </div>
  );
};

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  muted,
  renderBufferSize,
  onUpdateSettings,
  onToggleMute,
  onResetDefaults,
  onClose,
}) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  useMenuNavigation({ containerRef: rootRef, active: true, onBack: onClose });

  const handleResolution = (presetId: ResolutionPresetId) => {
    onUpdateSettings({ resolution: presetId });
  };

  const handleViewportScale = (scale: ViewportScaleMode) => {
    onUpdateSettings({ viewportScale: scale });
  };

  return (
    <div
      ref={rootRef}
      className="animate-screen-enter absolute inset-0 z-40 flex items-center justify-center p-4"
      style={{ background: 'rgba(10, 12, 9, 0.9)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Paramètres audio et résolution"
    >
      <div className="mil-panel w-full max-w-[348px] max-h-[90dvh] flex flex-col overflow-hidden">
        {/* Sharp Military Dialog Header */}
        <div className="px-4 py-3 border-b border-[#2e372a] bg-[#131811] flex items-center justify-between">
          <h2 className="font-display text-base text-[#e8cb7d] tracking-wider">PARAMÈTRES</h2>
          <button
            type="button"
            data-nav-item="true"
            onClick={onClose}
            aria-label="Fermer les paramètres"
            className="arcade-btn mil-btn-steel w-8 h-8 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4 text-[#ebe4d1]" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Tactical Controls Body */}
        <div className="p-4 space-y-4 overflow-y-auto knafouf-scroll">
          {/* Audio Mix Section */}
          <section className="space-y-2.5" aria-label="Réglages audio">
            <div className="flex items-center justify-between pb-1.5 border-b border-[#2e372a]">
              <h3 className="text-[11px] font-arcade font-bold tracking-widest text-[#9aa392] uppercase">
                AUDIO
              </h3>
              <button
                type="button"
                data-nav-item="true"
                aria-pressed={muted}
                onClick={onToggleMute}
                className={`arcade-btn h-7 px-2.5 text-[11px] font-arcade font-bold flex items-center gap-1.5 cursor-pointer ${
                  muted ? 'mil-btn-crimson' : 'mil-btn-steel'
                }`}
              >
                {muted ? (
                  <>
                    <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                    Muet
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5 text-[#e8cb7d]" aria-hidden="true" />
                    Son actif
                  </>
                )}
              </button>
            </div>

            <div className="mil-inset p-3 space-y-3">
              <VolumeSliderRow
                id="setting-vol-master"
                label="Volume général"
                value={settings.masterVolume}
                disabledVisual={muted}
                onChange={(v) => onUpdateSettings({ masterVolume: v })}
              />
              <VolumeSliderRow
                id="setting-vol-music"
                label="Musique"
                value={settings.musicVolume}
                disabledVisual={muted}
                onChange={(v) => onUpdateSettings({ musicVolume: v })}
              />
              <VolumeSliderRow
                id="setting-vol-sfx"
                label="Effets (SFX)"
                value={settings.sfxVolume}
                disabledVisual={muted}
                onChange={(v) => onUpdateSettings({ sfxVolume: v })}
              />
              <VolumeSliderRow
                id="setting-vol-voice"
                label="Voix d’intro"
                value={settings.voiceVolume}
                disabledVisual={muted}
                onChange={(v) => onUpdateSettings({ voiceVolume: v })}
              />
            </div>
          </section>

          {/* Resolution & Display Section */}
          <section className="space-y-2.5" aria-label="Réglages de résolution">
            <div className="flex items-center justify-between pb-1.5 border-b border-[#2e372a]">
              <h3 className="text-[11px] font-arcade font-bold tracking-widest text-[#9aa392] uppercase">
                RÉSOLUTION
              </h3>
              <span
                className="font-mono-num text-[11px] text-[#b8b19c]"
                data-testid="settings-render-res"
              >
                {renderBufferSize.width}×{renderBufferSize.height} px
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {RESOLUTION_PRESETS.map((preset) => {
                const active = settings.resolution === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    data-nav-item="true"
                    aria-pressed={active}
                    onClick={() => handleResolution(preset.id)}
                    className={`arcade-btn px-2.5 py-2 text-left cursor-pointer border transition-colors ${
                      active
                        ? 'bg-[#2a2d1d] border-[#d4a84f] text-[#f5e6b3]'
                        : 'bg-[#10140f] border-[#2e372a] text-[#b8b19c] hover:border-[#53604b]'
                    }`}
                    style={{ borderRadius: '2px' }}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono-num text-xs font-bold">{preset.label}</span>
                      <span
                        className={`text-[10px] font-arcade font-bold ${
                          active ? 'text-[#e8cb7d]' : 'text-[#6c7565]'
                        }`}
                      >
                        {preset.tag}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="space-y-1.5 pt-1">
              <div className="text-xs font-arcade font-semibold text-[#e3dcc8]">
                Cadre d’affichage
              </div>
              <div className="grid grid-cols-3 border border-[#3f4a39] bg-[#10140f]" style={{ borderRadius: '2px' }}>
                {VIEWPORT_SCALE_OPTIONS.map((opt, idx) => {
                  const active = settings.viewportScale === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-nav-item="true"
                      aria-pressed={active}
                      onClick={() => handleViewportScale(opt.id)}
                      className={`h-8 text-[11px] font-arcade font-bold cursor-pointer transition-colors ${
                        idx > 0 ? 'border-l border-[#2e372a]' : ''
                      } ${
                        active
                          ? 'bg-[#2a2d1d] text-[#e8cb7d]'
                          : 'text-[#8d9484] hover:text-[#ebe4d1]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        </div>

        {/* Footer Controls */}
        <div className="px-4 py-3 border-t border-[#2e372a] bg-[#131811] flex items-center gap-2">
          <button
            type="button"
            data-nav-item="true"
            onClick={onResetDefaults}
            className="arcade-btn mil-btn-steel h-10 px-3 font-arcade font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Défaut
          </button>

          <button
            type="button"
            data-nav-item="true"
            data-default-focus="true"
            onClick={onClose}
            className="arcade-btn mil-btn-primary flex-1 h-10 font-display text-sm tracking-wider cursor-pointer"
          >
            FERMER
          </button>
        </div>
      </div>
    </div>
  );
};
