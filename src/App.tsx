import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { PrepScreen } from './components/PrepScreen';
import { OutcomeModal, PauseModal } from './components/ResultModal';
import { SettingsModal } from './components/SettingsModal';
import { SkillTreeModal } from './components/SkillTreeModal';
import { TitleScreen } from './components/TitleScreen';
import { ZemmingHordeBackground } from './components/ZemmingHordeBackground';
import { audioEngine, GAMEPLAY_TRACKS } from './game/audio';
import { DEFAULT_GAME_SETTINGS, LEVELS } from './game/config';
import { KnafoufEngine } from './game/engine';
import {
  computePlayerStats,
  finalizeRunOutcome,
  getLevelConfig,
  loadSaveData,
  normalizeGameSettings,
  persistSaveData,
  purchaseSkill,
  validateQuestSelection,
} from './game/rules';
import type {
  FloatingCallout,
  GameScreenState,
  GameSettings,
  LevelConfig,
  RunHudSnapshot,
  RunOutcomeSnapshot,
  SaveData,
  SkillId,
} from './game/types';

const INITIAL_HUD: RunHudSnapshot = {
  score: 0,
  absorbed: 0,
  quota: LEVELS[0].quota,
  wave: 1,
  totalWaves: LEVELS[0].waves,
  combo: 0,
  multiplier: 1,
  maxCombo: 0,
  flowHealth: 100,
  feverMeter: 0,
  feverActive: false,
  feverTimeLeft: 0,
  shockwaveCharge: 35,
  coinsEarned: 0,
  hazardsFlung: 0,
  ufosFlung: 0,
  trucksFlung: 0,
  goldAbsorbed: 0,
  feversTriggered: 0,
  activeZemmingCount: 0,
  activeQuests: [],
  waveBanner: null,
  activeEvent: null,
  musicTrackName: GAMEPLAY_TRACKS[0].name,
};

export default function App() {
  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const [screen, setScreen] = useState<GameScreenState>('title');
  const [selectedLevelId, setSelectedLevelId] = useState<number>(() => {
    const loaded = loadSaveData();
    return Math.min(LEVELS.length, Math.max(1, loaded.highestUnlockedLevel));
  });
  const [selectedQuestIds, setSelectedQuestIds] = useState<string[]>(['q_starter_wave']);
  const [hud, setHud] = useState<RunHudSnapshot>(INITIAL_HUD);
  const [callouts, setCallouts] = useState<FloatingCallout[]>([]);
  const [outcome, setOutcome] = useState<RunOutcomeSnapshot | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [renderBufferSize, setRenderBufferSize] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<KnafoufEngine | null>(null);
  const saveRef = useRef(save);
  const selectedLevelIdRef = useRef(selectedLevelId);
  const screenRef = useRef(screen);
  const settingsOpenRef = useRef(settingsOpen);

  saveRef.current = save;
  selectedLevelIdRef.current = selectedLevelId;
  screenRef.current = screen;
  settingsOpenRef.current = settingsOpen;

  const selectedLevel = useMemo(() => getLevelConfig(selectedLevelId), [selectedLevelId]);
  const playerStats = useMemo(() => computePlayerStats(save.skillRanks), [save.skillRanks]);
  const playerStatsRef = useRef(playerStats);
  playerStatsRef.current = playerStats;

  // Sync save to localStorage and live audio mix settings
  useEffect(() => {
    persistSaveData(save);
    audioEngine.applyAudioSettings({
      muted: save.muted,
      masterVolume: save.settings.masterVolume,
      musicVolume: save.settings.musicVolume,
      sfxVolume: save.settings.sfxVolume,
      voiceVolume: save.settings.voiceVolume,
    });
  }, [save]);

  // Sync live 3D internal resolution & viewport scale
  useEffect(() => {
    const syncRes = () => {
      if (!engineRef.current) return;
      const size = engineRef.current.setResolutionPreset(save.settings.resolution);
      setRenderBufferSize(size);
    };
    syncRes();
    const rafId = window.requestAnimationFrame(syncRes);
    return () => window.cancelAnimationFrame(rafId);
  }, [save.settings.resolution, save.settings.viewportScale]);

  // Mirror state machine to document.body.dataset.state
  useEffect(() => {
    const bodyState =
      screen === 'playing'
        ? 'playing'
        : screen === 'paused'
          ? 'paused'
          : screen === 'gameover'
            ? 'gameover'
            : 'title';
    document.body.dataset.state = bodyState;
  }, [screen]);

  // Auto-prune floating callouts after 950ms
  useEffect(() => {
    if (callouts.length === 0) return;
    const id = window.setInterval(() => {
      const now = performance.now();
      setCallouts((prev) => prev.filter((c) => now - c.createdAt < 950));
    }, 180);
    return () => window.clearInterval(id);
  }, [callouts.length]);

  // Unlock Web Audio eagerly on ANY first user interaction (even if ?autostart=1 skipped title!)
  useEffect(() => {
    const unlockAny = (e: Event) => {
      audioEngine.unlock();
      // Clic direct sur JOUER / LANCER ou Entrée/Espace au titre : on débloque l'audio
      // sans lancer le thème du titre, le clip d'intro knafouf.mp3 démarre au clic.
      const target = e.target as HTMLElement | null;
      if (target && typeof target.closest === 'function' && target.closest('[data-start="true"]')) {
        return;
      }
      if (e.type === 'keydown' && screenRef.current === 'title') {
        const code = (e as KeyboardEvent).code;
        if (code === 'Enter' || code === 'Space') return;
      }
      audioEngine.tryResumePendingAudio();
    };
    window.addEventListener('pointerdown', unlockAny, { passive: true });
    window.addEventListener('keydown', unlockAny, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockAny);
      window.removeEventListener('keydown', unlockAny);
    };
  }, []);

  // iOS Safari : bloque le pincement et le double-tap zoom sur toute la page.
  useEffect(() => {
    const preventZoom = (e: Event) => e.preventDefault();
    document.addEventListener('gesturestart', preventZoom, { passive: false });
    document.addEventListener('gesturechange', preventZoom, { passive: false });
    document.addEventListener('dblclick', preventZoom, { passive: false });
    return () => {
      document.removeEventListener('gesturestart', preventZoom);
      document.removeEventListener('gesturechange', preventZoom);
      document.removeEventListener('dblclick', preventZoom);
    };
  }, []);

  // Le thème du titre démarre sur l'écran titre (ou au premier clic via unlockAny).
  // Au lancement d'une partie, knafouf.mp3 sert de clip d'intro puis l'OST du niveau enchaîne.
  useEffect(() => {
    if (screen === 'title') {
      audioEngine.startTitleAudio(false);
    }
  }, [screen]);

  const launchLevelRun = useCallback(
    (levelId: number, questIds: string[], deductQuestCost: boolean, withIntroClip = false) => {
      audioEngine.unlock();
      audioEngine.stopTitleAudio();
      audioEngine.resetMusic();
      audioEngine.playUiClick();

      const lvl = getLevelConfig(levelId);
      const currentSave = saveRef.current;
      let questsToRun = questIds;

      if (deductQuestCost) {
        const validation = validateQuestSelection(questIds, currentSave.reconCoins, lvl.id);
        if (!validation.ok) {
          questsToRun = [];
        } else if (validation.totalCost > 0) {
          const nextSave: SaveData = {
            ...currentSave,
            reconCoins: currentSave.reconCoins - validation.totalCost,
          };
          saveRef.current = nextSave;
          setSave(nextSave);
        }
      }

      const stats = computePlayerStats(saveRef.current.skillRanks);
      setOutcome(null);
      setCallouts([]);
      setScreen('playing');
      document.body.dataset.state = 'playing';

      engineRef.current?.startRun(lvl, stats, questsToRun, withIntroClip);
    },
    [],
  );

  // Mount Three.js engine strictly ONCE inside isolated ref container
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const initialLvl = getLevelConfig(selectedLevelIdRef.current);
    const initialStats = computePlayerStats(saveRef.current.skillRanks);

    const engine = new KnafoufEngine(mount, initialLvl, initialStats, {
      onHudUpdate: (snap) => {
        setHud(snap);
      },
      onCallout: (c) => {
        setCallouts((prev) => [...prev.slice(-6), c]);
      },
      onRunEnd: (victory, snap, elapsedSeconds) => {
        const lvl = getLevelConfig(selectedLevelIdRef.current);
        const { nextSave, outcome: runOutcome } = finalizeRunOutcome(
          saveRef.current,
          lvl,
          snap,
          victory,
          elapsedSeconds,
          playerStatsRef.current,
        );
        saveRef.current = nextSave;
        setSave(nextSave);
        setOutcome(runOutcome);
        setScreen('gameover');
        document.body.dataset.state = 'gameover';
      },
    });

    engineRef.current = engine;
    const initialSize = engine.setResolutionPreset(saveRef.current.settings.resolution);
    setRenderBufferSize(initialSize);

    // Support ?autostart=1 to skip straight to gameplay
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      launchLevelRun(selectedLevelIdRef.current, ['q_starter_wave'], false);
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [launchLevelRun]);

  // Global keyboard shortcuts (Enter/Space on Title, Escape/P Pause, M Mute)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (settingsOpenRef.current) {
        if (e.code === 'Escape') {
          e.preventDefault();
          setSettingsOpen(false);
        }
        return;
      }

      if (e.code === 'KeyM') {
        setSave((prev) => ({ ...prev, muted: !prev.muted }));
        return;
      }

      if (screenRef.current === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        const active = document.activeElement as HTMLElement | null;
        if (active && active.tagName === 'BUTTON' && active.dataset.start !== 'true') {
          return;
        }
        e.preventDefault();
        launchLevelRun(selectedLevelIdRef.current, selectedQuestIds, true, true);
        return;
      }

      if (screenRef.current === 'playing' && (e.code === 'Escape' || e.code === 'KeyP')) {
        e.preventDefault();
        engineRef.current?.setPaused(true);
        setScreen('paused');
        return;
      }

      if (screenRef.current === 'paused' && (e.code === 'Escape' || e.code === 'KeyP')) {
        e.preventDefault();
        engineRef.current?.setPaused(false);
        setScreen('playing');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [launchLevelRun, selectedQuestIds]);

  const handleSelectLevel = (lvl: LevelConfig) => {
    audioEngine.unlock();
    audioEngine.playUiClick();
    setSelectedLevelId(lvl.id);
    engineRef.current?.applyLevelVisuals(lvl, false);
  };

  const handleToggleQuest = (questId: string) => {
    audioEngine.unlock();
    audioEngine.playUiClick();
    setSelectedQuestIds((prev) =>
      prev.includes(questId) ? prev.filter((id) => id !== questId) : [...prev, questId],
    );
  };

  const handleBuySkill = (skillId: SkillId) => {
    audioEngine.unlock();
    const updated = purchaseSkill(save, skillId);
    if (updated !== save) {
      audioEngine.playCoinClink();
      setSave(updated);
    }
  };

  const handleToggleMute = () => {
    audioEngine.unlock();
    setSave((prev) => ({ ...prev, muted: !prev.muted }));
  };

  const handleOpenSettings = () => {
    audioEngine.unlock();
    audioEngine.playUiClick();
    if (engineRef.current) {
      setRenderBufferSize(engineRef.current.getRenderBufferSize());
    }
    setSettingsOpen(true);
  };

  const handleUpdateSettings = (patch: Partial<GameSettings>) => {
    audioEngine.unlock();
    setSave((prev) => ({
      ...prev,
      settings: normalizeGameSettings({ ...prev.settings, ...patch }),
    }));
  };

  const handleResetSettings = () => {
    audioEngine.unlock();
    audioEngine.playUiClick();
    setSave((prev) => ({
      ...prev,
      muted: false,
      settings: { ...DEFAULT_GAME_SETTINGS },
    }));
  };

  const handleBackToTitle = () => {
    audioEngine.unlock();
    audioEngine.playUiClick();
    setSettingsOpen(false);
    setScreen('title');
    engineRef.current?.setShowcaseMode(selectedLevel);
  };

  const handleNextLevel = () => {
    const nextId = Math.min(LEVELS.length, selectedLevelId + 1);
    setSelectedLevelId(nextId);
    launchLevelRun(nextId, ['q_starter_wave'], false);
  };

  const cabinetHeightClass =
    save.settings.viewportScale === 'compact'
      ? 'sm:max-h-[82dvh]'
      : save.settings.viewportScale === 'full'
        ? 'sm:max-h-[100dvh]'
        : 'sm:max-h-[96dvh]';

  return (
    <>
      {/* Fond de page : horde massive de Zemmings floutés vers un point hors écran */}
      <ZemmingHordeBackground />
      <main className="app-shell relative z-10 flex items-center justify-center overflow-hidden">
      {/* Strict Vertical Portrait Military Field Viewport (9:16 on desktop, full-bleed on mobile) */}
      <div
        className={`relative h-full w-full sm:w-auto sm:aspect-[9/16] ${cabinetHeightClass} overflow-hidden`}
        data-viewport-scale={save.settings.viewportScale}
        style={{
          border: save.settings.viewportScale === 'full' ? 'none' : '2px solid #3c4536',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.85)',
        }}
      >
        {/* Dedicated Isolated Three.js WebGL Canvas Mount */}
        <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

        {/* Title Screen */}
        {screen === 'title' && (
          <TitleScreen
            save={save}
            selectedLevel={selectedLevel}
            equippedQuestCount={selectedQuestIds.length}
            onQuickPlay={() => launchLevelRun(selectedLevelId, selectedQuestIds, true, true)}
            onOpenPrep={() => {
              audioEngine.unlock();
              audioEngine.playUiClick();
              setScreen('prep');
            }}
            onOpenSkills={() => {
              audioEngine.unlock();
              audioEngine.playUiClick();
              setScreen('skills');
            }}
            onOpenSettings={handleOpenSettings}
            onToggleMute={handleToggleMute}
            onReplayTitleAudio={() => {
              audioEngine.unlock();
              if (save.muted) {
                setSave((prev) => ({ ...prev, muted: false }));
                audioEngine.setMuted(false);
              }
              audioEngine.startTitleAudio(true);
            }}
          />
        )}

        {/* Pre-Run Environment & ReconCOIN Quest Prep */}
        {screen === 'prep' && (
          <PrepScreen
            save={save}
            selectedLevelId={selectedLevelId}
            selectedQuestIds={selectedQuestIds}
            onSelectLevel={handleSelectLevel}
            onToggleQuest={handleToggleQuest}
            onLaunchRun={() => launchLevelRun(selectedLevelId, selectedQuestIds, true, true)}
            onBack={handleBackToTitle}
          />
        )}

        {/* Skill Tree Meta Progression */}
        {screen === 'skills' && (
          <SkillTreeModal
            save={save}
            onBuySkill={handleBuySkill}
            onBack={handleBackToTitle}
          />
        )}

        {/* Live Gameplay HUD */}
        {(screen === 'playing' || screen === 'paused') && (
          <GameHud
            level={selectedLevel}
            hud={hud}
            callouts={callouts}
            muted={save.muted}
            onToggleMute={handleToggleMute}
            onCycleMusicTrack={() => {
              audioEngine.unlock();
              audioEngine.playUiClick();
              engineRef.current?.cycleMusicTrack();
            }}
            onPause={() => {
              audioEngine.playUiClick();
              engineRef.current?.setPaused(true);
              setScreen('paused');
            }}
            onTriggerShockwave={() => {
              engineRef.current?.triggerManualShockwave();
            }}
          />
        )}

        {/* Pause Modal */}
        {screen === 'paused' && !settingsOpen && (
          <PauseModal
            levelName={`Niveau ${selectedLevel.id} · ${selectedLevel.name}`}
            onResume={() => {
              audioEngine.playUiClick();
              engineRef.current?.setPaused(false);
              setScreen('playing');
            }}
            onRestart={() => launchLevelRun(selectedLevelId, ['q_starter_wave'], false)}
            onOpenSettings={handleOpenSettings}
            onTitle={handleBackToTitle}
          />
        )}

        {/* Victory / Game Over Outcome Modal */}
        {screen === 'gameover' && outcome && (
          <OutcomeModal
            outcome={outcome}
            onNextLevel={handleNextLevel}
            onRetry={() => launchLevelRun(selectedLevelId, ['q_starter_wave'], false)}
            onOpenSkills={() => {
              audioEngine.playUiClick();
              setScreen('skills');
              engineRef.current?.setShowcaseMode(selectedLevel);
            }}
            onOpenPrep={() => {
              audioEngine.playUiClick();
              setScreen('prep');
              engineRef.current?.setShowcaseMode(selectedLevel);
            }}
          />
        )}

        {/* Audio & Resolution Settings Modal */}
        {settingsOpen && (
          <SettingsModal
            settings={save.settings}
            muted={save.muted}
            renderBufferSize={renderBufferSize}
            onUpdateSettings={handleUpdateSettings}
            onToggleMute={handleToggleMute}
            onResetDefaults={handleResetSettings}
            onClose={() => {
              audioEngine.playUiClick();
              setSettingsOpen(false);
            }}
          />
        )}
        </div>
      </main>

      {/* Téléphones en paysage : le jeu est vertical, on invite à tourner l'appareil */}
      <div className="rotate-notice" role="status" aria-live="polite">
        <div className="flex flex-col items-center gap-3">
          <svg
            viewBox="0 0 64 64"
            className="w-14 h-14"
            aria-hidden="true"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="20" y="6" width="24" height="46" rx="5" fill="#171c15" stroke="#d4a84f" strokeWidth="3" />
            <rect x="27" y="11" width="10" height="2.5" fill="#d4a84f" />
            <circle cx="32" cy="45.5" r="2.2" fill="#d4a84f" />
            <path d="M48 16 A19 19 0 0 1 51 43" stroke="#e8cb7d" strokeWidth="3" />
            <path d="M51 35 L51 44 L42 42" stroke="#e8cb7d" strokeWidth="3" />
          </svg>
          <p className="font-display text-lg text-[#e8cb7d] tracking-wider">TOURNE TON TÉLÉPHONE</p>
          <p className="text-xs font-arcade text-[#b8b19c]">KNAFOUF se joue en mode portrait.</p>
        </div>
      </div>
    </>
  );
}
