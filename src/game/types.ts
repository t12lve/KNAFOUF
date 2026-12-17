export type GameScreenState = 'title' | 'prep' | 'skills' | 'playing' | 'paused' | 'gameover';

export type HazardType = 'storm' | 'truck' | 'ufo' | 'barricade' | 'plasma';

export type ChaosEventCategory =
  | 'crosswind'
  | 'headwind'
  | 'convoy_rush'
  | 'ufo_raid'
  | 'barricade_wall'
  | 'vortex_chaos'
  | 'slippery_chaos'
  | 'distraction_lure';

export interface ChaosEventConfig {
  id: string;
  title: string;
  subtitle: string;
  category: ChaosEventCategory;
  duration: number;
  intensity: number;
  accentColor: string;
  badge: string;
}

export interface ActiveChaosEventSnapshot {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  accentColor: string;
  timeLeft: number;
  duration: number;
}

export type PropTheme =
  | 'prison'
  | 'highway'
  | 'alien'
  | 'paris'
  | 'tropical'
  | 'factory'
  | 'cosmic'
  | 'volcano'
  | 'cyber'
  | 'apotheosis';

export interface LevelConfig {
  id: number; // 1..10
  name: string;
  subtitle: string;
  quota: number; // Total Zemmings needed to clear level
  waves: number; // Wave milestones inside the level
  baseSpawnRate: number; // Zemmings per second
  zemmingSpeed: number; // World units / sec
  hazardInterval: number; // Seconds between hazards
  maxConcurrentHazards: number;
  hazardSpeedScale: number;
  hazards: HazardType[];
  flowDrainRate: number; // Drain per lost Zemming
  completionReward: number; // ReconCOIN base reward
  difficultyStars: number; // 1..5
  propTheme: PropTheme;
  // 4-color ShaderGradient palette (hex strings)
  palette: [string, string, string, string];
  roadTint: string;
  accentHex: string;
}

export type SkillId =
  | 'cadence'
  | 'iron_grip'
  | 'hazard_bounty'
  | 'skirt_shockwave'
  | 'skirt_magnet'
  | 'armored_boots'
  | 'recon_mine'
  | 'hyper_fever';

export interface SkillNodeConfig {
  id: SkillId;
  name: string;
  shortDesc: string;
  branch: 'core' | 'force' | 'flow' | 'fortune';
  maxRank: number;
  baseCost: number;
  costMultiplier: number;
  requires?: SkillId;
  requiresRank?: number;
  gridCol: number; // 0, 1, 2
  gridRow: number; // 0, 1, 2, 3
  effectPerRankLabel: (rank: number) => string;
}

export interface ComputedPlayerStats {
  spawnRateMult: number;
  zemmingSpeedMult: number;
  flingForceMult: number;
  swipeRadius: number;
  barricadeOneShot: boolean;
  hazardFlingBonusCoins: number;
  autoShockwaveEvery: number; // 0 = disabled, otherwise every N absorbed Zemmings
  funnelWidthMult: number;
  comboWindowSeconds: number;
  windResistance: number; // 0..0.75
  coinGainMult: number;
  goldChance: number;
  maxMultiplierCap: number;
  feverChargeMult: number;
  feverDurationSec: number;
}

export type QuestObjectiveType =
  | 'absorb_total'
  | 'fling_hazards'
  | 'fling_ufos'
  | 'fling_trucks'
  | 'reach_combo'
  | 'trigger_fever'
  | 'collect_gold';

export interface QuestConfig {
  id: string;
  title: string;
  description: string;
  type: QuestObjectiveType;
  target: number;
  cost: number; // ReconCOIN buy-in (0 = free contract)
  reward: number; // ReconCOIN payout on completion
  minLevel: number;
}

export interface ActiveQuestProgress {
  questId: string;
  title: string;
  type: QuestObjectiveType;
  current: number;
  target: number;
  reward: number;
  completed: boolean;
}

export type ResolutionPresetId = '540p' | '720p' | '1080p' | '1440p';

export type ViewportScaleMode = 'compact' | 'standard' | 'full';

export interface ResolutionPresetConfig {
  id: ResolutionPresetId;
  label: string;
  tag: string;
  renderScale: number;
  pixelRatioCap: number;
}

export interface GameSettings {
  masterVolume: number; // 0..1
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  voiceVolume: number; // 0..1
  resolution: ResolutionPresetId;
  viewportScale: ViewportScaleMode;
}

export interface SaveData {
  reconCoins: number;
  highestUnlockedLevel: number; // 1..10
  bestScores: Record<number, number>;
  levelStars: Record<number, number>; // 1..3
  skillRanks: Record<SkillId, number>;
  totalZemmingsAbsorbed: number;
  muted: boolean;
  tutorialCompleted: boolean;
  settings: GameSettings;
}

export interface FloatingCallout {
  id: number;
  text: string;
  subtext?: string;
  xPct: number; // 0..100 inside vertical playfield
  yPct: number; // 0..100 inside vertical playfield
  color: string;
  scale: number;
  createdAt: number;
}

export interface RunHudSnapshot {
  score: number;
  absorbed: number;
  quota: number;
  wave: number;
  totalWaves: number;
  combo: number;
  multiplier: number;
  maxCombo: number;
  flowHealth: number; // 0..100
  feverMeter: number; // 0..100
  feverActive: boolean;
  feverTimeLeft: number;
  shockwaveCharge: number; // 0..100
  coinsEarned: number;
  hazardsFlung: number;
  ufosFlung: number;
  trucksFlung: number;
  goldAbsorbed: number;
  feversTriggered: number;
  activeZemmingCount: number;
  activeQuests: ActiveQuestProgress[];
  waveBanner: string | null;
  activeEvent: ActiveChaosEventSnapshot | null;
  musicTrackName: string;
}

export interface RunOutcomeSnapshot {
  victory: boolean;
  levelId: number;
  levelName: string;
  score: number;
  bestScore: number;
  isNewBest: boolean;
  starsEarned: number; // 0..3
  absorbed: number;
  quota: number;
  flowHealth: number;
  maxCombo: number;
  hazardsFlung: number;
  goldAbsorbed: number;
  feversTriggered: number;
  elapsedSeconds: number;
  baseCoins: number;
  levelBonusCoins: number;
  questBonusCoins: number;
  totalCoinsAwarded: number;
  completedQuests: ActiveQuestProgress[];
  unlockedNextLevel: boolean;
}
