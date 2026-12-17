import {
  DEFAULT_GAME_SETTINGS,
  DEFAULT_SAVE_DATA,
  INITIAL_SKILL_RANKS,
  LEVELS,
  MAX_EQUIPPED_QUESTS,
  QUEST_CATALOG,
  RESOLUTION_PRESETS,
  SKILL_NODES,
} from './config';
import type {
  ActiveQuestProgress,
  ComputedPlayerStats,
  GameSettings,
  LevelConfig,
  QuestConfig,
  ResolutionPresetConfig,
  ResolutionPresetId,
  RunHudSnapshot,
  RunOutcomeSnapshot,
  SaveData,
  SkillId,
  SkillNodeConfig,
  ViewportScaleMode,
} from './types';

export const SAVE_STORAGE_KEY = 'knafouf_save_v2';

// Réglages par défaut : 720p sur téléphone pour rester fluide, 1080p ailleurs.
function getDefaultSettingsForDevice(): GameSettings {
  const base: GameSettings = { ...DEFAULT_GAME_SETTINGS };
  try {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const coarse = window.matchMedia('(pointer: coarse)').matches;
      const touch = (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) || coarse;
      const shortestSide = Math.min(window.screen?.width ?? 9999, window.screen?.height ?? 9999);
      if (touch && shortestSide <= 500) {
        return { ...base, resolution: '720p' };
      }
    }
  } catch {
    // Ignore : on garde les réglages par défaut.
  }
  return base;
}

export function getLevelConfig(levelId: number): LevelConfig {
  return LEVELS.find((l) => l.id === levelId) ?? LEVELS[0];
}

export function getSkillNode(skillId: SkillId): SkillNodeConfig {
  const node = SKILL_NODES.find((s) => s.id === skillId);
  if (!node) {
    throw new Error(`Unknown skill: ${skillId}`);
  }
  return node;
}

export function getSkillUpgradeCost(skillId: SkillId, currentRank: number): number {
  const node = getSkillNode(skillId);
  if (currentRank >= node.maxRank) return 0;
  return Math.round(node.baseCost * Math.pow(node.costMultiplier, currentRank));
}

export function isSkillUnlocked(skillId: SkillId, ranks: Record<SkillId, number>): boolean {
  const node = getSkillNode(skillId);
  if (!node.requires) return true;
  const reqRank = node.requiresRank ?? 1;
  return (ranks[node.requires] ?? 0) >= reqRank;
}

export function canPurchaseSkill(save: SaveData, skillId: SkillId): boolean {
  const node = getSkillNode(skillId);
  const rank = save.skillRanks[skillId] ?? 0;
  if (rank >= node.maxRank) return false;
  if (!isSkillUnlocked(skillId, save.skillRanks)) return false;
  const cost = getSkillUpgradeCost(skillId, rank);
  return save.reconCoins >= cost;
}

export function hasAffordableSkillUpgrade(save: SaveData): boolean {
  return SKILL_NODES.some((node) => canPurchaseSkill(save, node.id));
}

export function purchaseSkill(save: SaveData, skillId: SkillId): SaveData {
  if (!canPurchaseSkill(save, skillId)) return save;
  const rank = save.skillRanks[skillId] ?? 0;
  const cost = getSkillUpgradeCost(skillId, rank);
  return {
    ...save,
    reconCoins: save.reconCoins - cost,
    skillRanks: {
      ...save.skillRanks,
      [skillId]: rank + 1,
    },
  };
}

export function computePlayerStats(ranks: Record<SkillId, number>): ComputedPlayerStats {
  const cadence = ranks.cadence ?? 0;
  const ironGrip = ranks.iron_grip ?? 0;
  const hazardBounty = ranks.hazard_bounty ?? 0;
  const skirtShockwave = ranks.skirt_shockwave ?? 0;
  const skirtMagnet = ranks.skirt_magnet ?? 0;
  const armoredBoots = ranks.armored_boots ?? 0;
  const reconMine = ranks.recon_mine ?? 0;
  const hyperFever = ranks.hyper_fever ?? 0;

  return {
    spawnRateMult: 1 + cadence * 0.12,
    zemmingSpeedMult: 1 + cadence * 0.05,
    flingForceMult: 1 + ironGrip * 0.25,
    swipeRadius: 1.55 * (1 + ironGrip * 0.22),
    barricadeOneShot: hazardBounty >= 1,
    hazardFlingBonusCoins: hazardBounty > 0 ? hazardBounty * 2 : 0,
    autoShockwaveEvery: skirtShockwave > 0 ? Math.max(30, 85 - skirtShockwave * 18) : 0,
    funnelWidthMult: 1 + skirtMagnet * 0.14,
    comboWindowSeconds: 2.6 + skirtMagnet * 0.45,
    windResistance: Math.min(0.75, armoredBoots * 0.16),
    coinGainMult: 1 + reconMine * 0.14,
    goldChance: 0.025 + reconMine * 0.012,
    maxMultiplierCap: 12 + hyperFever * 4,
    feverChargeMult: 1 + hyperFever * 0.18,
    feverDurationSec: 6.0 + hyperFever * 1.5,
  };
}

export function calculateMultiplier(
  combo: number,
  maxMultiplierCap: number,
  feverActive: boolean,
): number {
  const tier = 1 + Math.floor(combo / 12);
  const capped = Math.min(maxMultiplierCap, Math.max(1, tier));
  return feverActive ? capped * 2 : capped;
}

export function calculateZemmingPoints(
  multiplier: number,
  isGold: boolean,
  isWaveSurge: boolean,
): number {
  const base = isGold ? 50 : 10;
  const surgeMult = isWaveSurge ? 1.5 : 1;
  return Math.round(base * multiplier * surgeMult);
}

export function calculateWaveIndex(absorbed: number, quota: number, totalWaves: number): number {
  if (quota <= 0) return 1;
  const ratio = Math.min(0.9999, Math.max(0, absorbed / quota));
  return Math.min(totalWaves, Math.floor(ratio * totalWaves) + 1);
}

export function getAvailableQuestsForLevel(levelId: number): QuestConfig[] {
  return QUEST_CATALOG.filter((q) => q.minLevel <= levelId);
}

export function calculateQuestBundleCost(questIds: string[]): number {
  let total = 0;
  for (const id of questIds) {
    const q = QUEST_CATALOG.find((item) => item.id === id);
    if (q) total += q.cost;
  }
  return total;
}

export function validateQuestSelection(
  questIds: string[],
  reconCoins: number,
  levelId: number,
): { ok: boolean; totalCost: number; reason?: string } {
  const uniqueIds = Array.from(new Set(questIds));
  if (uniqueIds.length > MAX_EQUIPPED_QUESTS) {
    return {
      ok: false,
      totalCost: 0,
      reason: `Maximum ${MAX_EQUIPPED_QUESTS} quêtes par partie.`,
    };
  }
  let totalCost = 0;
  for (const id of uniqueIds) {
    const q = QUEST_CATALOG.find((item) => item.id === id);
    if (!q || q.minLevel > levelId) {
      return { ok: false, totalCost: 0, reason: 'Quête indisponible pour ce niveau.' };
    }
    totalCost += q.cost;
  }
  if (totalCost > reconCoins) {
    return { ok: false, totalCost, reason: 'ReconCOIN insuffisants.' };
  }
  return { ok: true, totalCost };
}

export function createActiveQuestProgress(questIds: string[]): ActiveQuestProgress[] {
  const result: ActiveQuestProgress[] = [];
  for (const id of Array.from(new Set(questIds)).slice(0, MAX_EQUIPPED_QUESTS)) {
    const q = QUEST_CATALOG.find((item) => item.id === id);
    if (!q) continue;
    result.push({
      questId: q.id,
      title: q.title,
      type: q.type,
      current: 0,
      target: q.target,
      reward: q.reward,
      completed: false,
    });
  }
  return result;
}

export interface RunQuestMetrics {
  absorbed: number;
  hazardsFlung: number;
  ufosFlung: number;
  trucksFlung: number;
  maxCombo: number;
  feversTriggered: number;
  goldAbsorbed: number;
}

export function evaluateActiveQuests(
  quests: ActiveQuestProgress[],
  metrics: RunQuestMetrics,
): { updated: ActiveQuestProgress[]; newlyCompleted: ActiveQuestProgress[] } {
  const newlyCompleted: ActiveQuestProgress[] = [];
  const updated = quests.map((q) => {
    let val = q.current;
    switch (q.type) {
      case 'absorb_total':
        val = metrics.absorbed;
        break;
      case 'fling_hazards':
        val = metrics.hazardsFlung;
        break;
      case 'fling_ufos':
        val = metrics.ufosFlung;
        break;
      case 'fling_trucks':
        val = metrics.trucksFlung;
        break;
      case 'reach_combo':
        val = metrics.maxCombo;
        break;
      case 'trigger_fever':
        val = metrics.feversTriggered;
        break;
      case 'collect_gold':
        val = metrics.goldAbsorbed;
        break;
    }
    const clamped = Math.min(q.target, val);
    const nowDone = clamped >= q.target;
    const next: ActiveQuestProgress = {
      ...q,
      current: clamped,
      completed: q.completed || nowDone,
    };
    if (!q.completed && nowDone) {
      newlyCompleted.push(next);
    }
    return next;
  });
  return { updated, newlyCompleted };
}

export function getThreeStarComboTarget(quota: number): number {
  return Math.min(90, Math.round(quota * 0.38));
}

export function calculateVictoryStars(flowHealth: number, maxCombo: number, quota: number): number {
  let stars = 1;
  if (flowHealth >= 55) stars += 1;
  if (flowHealth >= 80 && maxCombo >= getThreeStarComboTarget(quota)) {
    stars += 1;
  }
  return Math.min(3, stars);
}

export function finalizeRunOutcome(
  save: SaveData,
  level: LevelConfig,
  hud: RunHudSnapshot,
  victory: boolean,
  elapsedSeconds: number,
  stats: ComputedPlayerStats,
): { nextSave: SaveData; outcome: RunOutcomeSnapshot } {
  const completedQuests = hud.activeQuests.filter((q) => q.completed);
  const questBonusCoins = completedQuests.reduce((acc, q) => acc + q.reward, 0);
  const levelBonusCoins = victory
    ? Math.round(level.completionReward * stats.coinGainMult)
    : 0;
  const baseCoins = Math.round(hud.coinsEarned);
  const totalCoinsAwarded = baseCoins + levelBonusCoins + questBonusCoins;

  const prevBest = save.bestScores[level.id] ?? 0;
  const isNewBest = hud.score > prevBest;
  const bestScore = Math.max(prevBest, hud.score);

  const starsEarned = victory
    ? calculateVictoryStars(hud.flowHealth, hud.maxCombo, level.quota)
    : 0;
  const prevStars = save.levelStars[level.id] ?? 0;

  const unlockedNextLevel =
    victory && level.id === save.highestUnlockedLevel && level.id < LEVELS.length;

  const nextSave: SaveData = {
    ...save,
    reconCoins: save.reconCoins + totalCoinsAwarded,
    highestUnlockedLevel: unlockedNextLevel
      ? Math.min(LEVELS.length, save.highestUnlockedLevel + 1)
      : save.highestUnlockedLevel,
    bestScores: {
      ...save.bestScores,
      [level.id]: bestScore,
    },
    levelStars: {
      ...save.levelStars,
      [level.id]: Math.max(prevStars, starsEarned),
    },
    totalZemmingsAbsorbed: save.totalZemmingsAbsorbed + hud.absorbed,
    tutorialCompleted:
      save.tutorialCompleted || victory || (hud.hazardsFlung >= 2 && hud.absorbed >= 45),
  };

  const outcome: RunOutcomeSnapshot = {
    victory,
    levelId: level.id,
    levelName: level.name,
    score: hud.score,
    bestScore,
    isNewBest,
    starsEarned,
    absorbed: hud.absorbed,
    quota: level.quota,
    flowHealth: Math.round(hud.flowHealth),
    maxCombo: hud.maxCombo,
    hazardsFlung: hud.hazardsFlung,
    goldAbsorbed: hud.goldAbsorbed,
    feversTriggered: hud.feversTriggered,
    elapsedSeconds,
    baseCoins,
    levelBonusCoins,
    questBonusCoins,
    totalCoinsAwarded,
    completedQuests,
    unlockedNextLevel,
  };

  return { nextSave, outcome };
}

function clampUnit(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(1, Math.max(0, Math.round(value * 100) / 100));
}

const VALID_RESOLUTIONS = new Set<ResolutionPresetId>(['540p', '720p', '1080p', '1440p']);
const VALID_SCALES = new Set<ViewportScaleMode>(['compact', 'standard', 'full']);

export function getResolutionPreset(presetId: ResolutionPresetId): ResolutionPresetConfig {
  return RESOLUTION_PRESETS.find((p) => p.id === presetId) ?? RESOLUTION_PRESETS[2];
}

export function normalizeGameSettings(input?: Partial<GameSettings> | null): GameSettings {
  const src = input && typeof input === 'object' ? input : {};
  const resolution =
    typeof src.resolution === 'string' && VALID_RESOLUTIONS.has(src.resolution as ResolutionPresetId)
      ? (src.resolution as ResolutionPresetId)
      : DEFAULT_GAME_SETTINGS.resolution;
  const viewportScale =
    typeof src.viewportScale === 'string' && VALID_SCALES.has(src.viewportScale as ViewportScaleMode)
      ? (src.viewportScale as ViewportScaleMode)
      : DEFAULT_GAME_SETTINGS.viewportScale;

  return {
    masterVolume: clampUnit(src.masterVolume, DEFAULT_GAME_SETTINGS.masterVolume),
    musicVolume: clampUnit(src.musicVolume, DEFAULT_GAME_SETTINGS.musicVolume),
    sfxVolume: clampUnit(src.sfxVolume, DEFAULT_GAME_SETTINGS.sfxVolume),
    voiceVolume: clampUnit(src.voiceVolume, DEFAULT_GAME_SETTINGS.voiceVolume),
    resolution,
    viewportScale,
  };
}

export function computeRenderResolution(
  containerWidth: number,
  containerHeight: number,
  presetId: ResolutionPresetId,
  devicePixelRatio: number,
  isSoftwareGl: boolean,
): { width: number; height: number; pixelRatio: number; bufferWidth: number; bufferHeight: number } {
  const preset = getResolutionPreset(presetId);
  const safeW = Math.max(240, Math.round(containerWidth));
  const safeH = Math.max(400, Math.round(containerHeight));
  const width = Math.max(180, Math.round(safeW * preset.renderScale));
  const height = Math.max(320, Math.round(safeH * preset.renderScale));

  const dpr = Math.max(1, Number.isFinite(devicePixelRatio) ? devicePixelRatio : 1);
  // Keep software WebGL snappy while still reflecting user resolution choice distinctly
  const maxAllowedPr = isSoftwareGl ? Math.min(preset.pixelRatioCap, 1.35) : preset.pixelRatioCap;
  const pixelRatio =
    preset.pixelRatioCap < 1
      ? preset.pixelRatioCap
      : Math.max(1, Math.min(Math.max(dpr, preset.pixelRatioCap), maxAllowedPr));

  return {
    width,
    height,
    pixelRatio,
    bufferWidth: Math.max(1, Math.round(width * pixelRatio)),
    bufferHeight: Math.max(1, Math.round(height * pixelRatio)),
  };
}

export function loadSaveData(): SaveData {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return {
        ...DEFAULT_SAVE_DATA,
        skillRanks: { ...INITIAL_SKILL_RANKS },
        settings: getDefaultSettingsForDevice(),
      };
    }
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_SAVE_DATA,
        skillRanks: { ...INITIAL_SKILL_RANKS },
        settings: getDefaultSettingsForDevice(),
      };
    }
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      reconCoins:
        typeof parsed.reconCoins === 'number' && Number.isFinite(parsed.reconCoins)
          ? Math.max(0, Math.round(parsed.reconCoins))
          : DEFAULT_SAVE_DATA.reconCoins,
      highestUnlockedLevel:
        typeof parsed.highestUnlockedLevel === 'number'
          ? Math.min(LEVELS.length, Math.max(1, Math.round(parsed.highestUnlockedLevel)))
          : 1,
      bestScores: parsed.bestScores && typeof parsed.bestScores === 'object' ? parsed.bestScores : {},
      levelStars: parsed.levelStars && typeof parsed.levelStars === 'object' ? parsed.levelStars : {},
      skillRanks: {
        ...INITIAL_SKILL_RANKS,
        ...(parsed.skillRanks ?? {}),
      },
      totalZemmingsAbsorbed:
        typeof parsed.totalZemmingsAbsorbed === 'number' ? parsed.totalZemmingsAbsorbed : 0,
      muted: Boolean(parsed.muted),
      tutorialCompleted:
        typeof parsed.tutorialCompleted === 'boolean'
          ? parsed.tutorialCompleted
          : typeof parsed.totalZemmingsAbsorbed === 'number' && parsed.totalZemmingsAbsorbed >= 140,
      settings: normalizeGameSettings(parsed.settings),
    };
  } catch {
    return {
      ...DEFAULT_SAVE_DATA,
      skillRanks: { ...INITIAL_SKILL_RANKS },
      settings: getDefaultSettingsForDevice(),
    };
  }
}

export function persistSaveData(save: SaveData): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(save));
    }
  } catch {
    // Ignore storage quota / private mode failures
  }
}
