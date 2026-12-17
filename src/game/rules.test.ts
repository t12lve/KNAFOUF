import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GAMEPLAY_TRACKS } from './audio';
import { DEFAULT_SAVE_DATA, INITIAL_SKILL_RANKS, LEVELS } from './config';
import { CHAOS_EVENT_CATEGORIES, CHAOS_EVENTS, pickNextChaosEvent } from './events';
import {
  calculateMultiplier,
  calculateWaveIndex,
  calculateZemmingPoints,
  canPurchaseSkill,
  computePlayerStats,
  computeRenderResolution,
  createActiveQuestProgress,
  evaluateActiveQuests,
  finalizeRunOutcome,
  getSkillUpgradeCost,
  getThreeStarComboTarget,
  hasAffordableSkillUpgrade,
  isSkillUnlocked,
  normalizeGameSettings,
  purchaseSkill,
  validateQuestSelection,
} from './rules';
import type { RunHudSnapshot, SaveData } from './types';

test('10 levels exist with strictly increasing quota and escalating difficulty', () => {
  assert.equal(LEVELS.length, 10);
  for (let i = 1; i < LEVELS.length; i++) {
    assert.ok(LEVELS[i].quota > LEVELS[i - 1].quota, `Level ${i + 1} quota should exceed level ${i}`);
    assert.ok(
      LEVELS[i].baseSpawnRate > LEVELS[i - 1].baseSpawnRate,
      `Level ${i + 1} spawn rate should increase`,
    );
    assert.ok(
      LEVELS[i].hazardInterval < LEVELS[i - 1].hazardInterval,
      `Level ${i + 1} hazard interval should tighten`,
    );
  }
});

test('skill tree prerequisite gating and nerfed ReconCOIN economy work cleanly', () => {
  // Starter player (20 RC) must NOT be able to insta-buy Tier 1 upgrades without playing!
  assert.equal(DEFAULT_SAVE_DATA.reconCoins, 20);
  assert.equal(canPurchaseSkill(DEFAULT_SAVE_DATA, 'cadence'), false);

  const startSave: SaveData = {
    ...DEFAULT_SAVE_DATA,
    reconCoins: 250,
    skillRanks: { ...INITIAL_SKILL_RANKS },
  };

  assert.equal(isSkillUnlocked('cadence', startSave.skillRanks), true);
  assert.equal(isSkillUnlocked('iron_grip', startSave.skillRanks), false);
  assert.equal(canPurchaseSkill(startSave, 'iron_grip'), false);

  const cost1 = getSkillUpgradeCost('cadence', 0);
  assert.equal(cost1, 85);
  const afterCadence = purchaseSkill(startSave, 'cadence');
  assert.equal(afterCadence.skillRanks.cadence, 1);
  assert.equal(afterCadence.reconCoins, 165);
  assert.equal(isSkillUnlocked('iron_grip', afterCadence.skillRanks), true);

  const afterGrip = purchaseSkill(afterCadence, 'iron_grip');
  assert.equal(afterGrip.skillRanks.iron_grip, 1);
  assert.equal(afterGrip.reconCoins, 50);

  const baseStats = computePlayerStats(INITIAL_SKILL_RANKS);
  assert.equal(baseStats.hazardFlingBonusCoins, 0);

  const stats = computePlayerStats(afterGrip.skillRanks);
  assert.ok(stats.spawnRateMult > 1.1);
  assert.ok(stats.flingForceMult > 1.2);
});

test('combo multiplier and fever overdrive double score properly', () => {
  assert.equal(calculateMultiplier(0, 12, false), 1);
  assert.equal(calculateMultiplier(24, 12, false), 3);
  assert.equal(calculateMultiplier(24, 12, true), 6);
  assert.equal(calculateMultiplier(500, 12, false), 12);
  assert.equal(calculateMultiplier(500, 20, true), 40);

  assert.equal(calculateZemmingPoints(4, false, false), 40);
  assert.equal(calculateZemmingPoints(4, true, false), 200);
  assert.equal(calculateZemmingPoints(4, false, true), 60);
});

test('quest selection validation enforces budget, level requirement, and max count', () => {
  assert.equal(validateQuestSelection(['q_starter_wave', 'q_bouncer'], 20, 1).ok, true);
  assert.equal(validateQuestSelection(['q_ufo_hunter'], 500, 1).ok, false); // requires level 3
  assert.equal(validateQuestSelection(['q_bouncer', 'q_combo_king'], 40, 1).ok, false); // cost 55 > 40
  assert.equal(
    validateQuestSelection(
      ['q_starter_wave', 'q_bouncer', 'q_combo_king', 'q_fever_rush'],
      999,
      5,
    ).ok,
    false, // max 3
  );
});

test('quest evaluation detects newly completed contracts and finalizeRunOutcome awards nerfed ReconCOIN & unlocks next level', () => {
  const quests = createActiveQuestProgress(['q_starter_wave', 'q_bouncer']);
  const evalRes = evaluateActiveQuests(quests, {
    absorbed: 140,
    hazardsFlung: 13,
    ufosFlung: 0,
    trucksFlung: 0,
    maxCombo: 45,
    feversTriggered: 1,
    goldAbsorbed: 2,
  });

  assert.equal(evalRes.newlyCompleted.length, 2);
  assert.equal(evalRes.updated.every((q) => q.completed), true);

  const hud: RunHudSnapshot = {
    score: 12450,
    absorbed: 140,
    quota: 140,
    wave: 3,
    totalWaves: 3,
    combo: 45,
    multiplier: 4,
    maxCombo: 62,
    flowHealth: 86,
    feverMeter: 50,
    feverActive: false,
    feverTimeLeft: 0,
    shockwaveCharge: 100,
    coinsEarned: 16,
    hazardsFlung: 13,
    ufosFlung: 0,
    trucksFlung: 0,
    goldAbsorbed: 2,
    feversTriggered: 1,
    activeZemmingCount: 40,
    activeQuests: evalRes.updated,
    waveBanner: null,
    activeEvent: null,
    musicTrackName: 'Command March',
  };

  const stats = computePlayerStats(INITIAL_SKILL_RANKS);
  const { nextSave, outcome } = finalizeRunOutcome(
    DEFAULT_SAVE_DATA,
    LEVELS[0],
    hud,
    true,
    42.5,
    stats,
  );

  assert.equal(outcome.victory, true);
  assert.equal(outcome.unlockedNextLevel, true);
  assert.equal(nextSave.highestUnlockedLevel, 2);
  assert.equal(outcome.questBonusCoins, 73); // 18 + 55
  assert.equal(outcome.levelBonusCoins, 25);
  assert.equal(outcome.totalCoinsAwarded, 16 + 25 + 73);
  assert.equal(nextSave.reconCoins, DEFAULT_SAVE_DATA.reconCoins + outcome.totalCoinsAwarded);
  assert.equal(outcome.starsEarned, 3);
  assert.equal(outcome.flowHealth, 86);
  assert.equal(outcome.goldAbsorbed, 2);
  assert.equal(nextSave.tutorialCompleted, true);
  assert.equal(hasAffordableSkillUpgrade(DEFAULT_SAVE_DATA), false);
  assert.equal(hasAffordableSkillUpgrade(nextSave), true);
  assert.equal(getThreeStarComboTarget(140), 53);
  assert.equal(calculateWaveIndex(70, 140, 3), 2);
});

test('52 unique loufoque chaos events cover all 8 categories and picker avoids repeats', () => {
  assert.ok(CHAOS_EVENTS.length >= 50, `Expected at least 50 events, got ${CHAOS_EVENTS.length}`);
  const ids = new Set(CHAOS_EVENTS.map((e) => e.id));
  const titles = new Set(CHAOS_EVENTS.map((e) => e.title));
  assert.equal(ids.size, CHAOS_EVENTS.length, 'Event IDs must be unique');
  assert.equal(titles.size, CHAOS_EVENTS.length, 'Event titles must be unique');

  for (const cat of CHAOS_EVENT_CATEGORIES) {
    const count = CHAOS_EVENTS.filter((e) => e.category === cat).length;
    assert.ok(count >= 5, `Category ${cat} should have at least 5 events`);
  }

  const recent = CHAOS_EVENTS.slice(0, 50).map((e) => e.id);
  const picked = pickNextChaosEvent(recent, () => 0);
  assert.ok(!recent.includes(picked.id), 'Picker should select a non-recent event when available');
});

test('jukebox provides 10 distinct gameplay OST tracks served from public/ost', () => {
  assert.equal(GAMEPLAY_TRACKS.length, 10);
  const trackIds = new Set(GAMEPLAY_TRACKS.map((t) => t.id));
  const trackFiles = new Set(GAMEPLAY_TRACKS.map((t) => t.file));
  assert.equal(trackIds.size, 10);
  assert.equal(trackFiles.size, 10);
  const publicDir = fileURLToPath(new URL('../../public/', import.meta.url));
  for (const track of GAMEPLAY_TRACKS) {
    assert.ok(track.name.length > 0, 'Track name should not be empty');
    assert.match(track.file, /^ost\/[a-z0-9-]+\.mp3$/);
    assert.ok(existsSync(publicDir + track.file), `Missing OST file public/${track.file}`);
  }
});

test('game settings normalization clamps volumes and validates resolution/scale presets', () => {
  const normalized = normalizeGameSettings({
    masterVolume: 1.8,
    musicVolume: -0.4,
    sfxVolume: 0.456,
    voiceVolume: Number.NaN,
    resolution: 'invalid' as unknown as '1080p',
    viewportScale: 'giant' as unknown as 'standard',
  });
  assert.equal(normalized.masterVolume, 1);
  assert.equal(normalized.musicVolume, 0);
  assert.equal(normalized.sfxVolume, 0.46);
  assert.equal(normalized.voiceVolume, 0.75);
  assert.equal(normalized.resolution, '1080p');
  assert.equal(normalized.viewportScale, 'standard');
});

test('render resolution presets scale internal pixel buffers monotonically', () => {
  const r540 = computeRenderResolution(486, 864, '540p', 2, false);
  const r720 = computeRenderResolution(486, 864, '720p', 2, false);
  const r1080 = computeRenderResolution(486, 864, '1080p', 2, false);
  const r1440 = computeRenderResolution(486, 864, '1440p', 2, false);

  assert.ok(r540.bufferWidth < r720.bufferWidth);
  assert.ok(r720.bufferWidth < r1080.bufferWidth);
  assert.ok(r1080.bufferWidth < r1440.bufferWidth);

  const sw1440 = computeRenderResolution(486, 864, '1440p', 2, true);
  assert.ok(sw1440.pixelRatio <= 1.35, 'Software WebGL keeps pixelRatio safely bounded');
});
