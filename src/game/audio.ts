// Lumina-SFX-inspired Procedural Web Audio SFX Engine + MP3 Music Jukebox
// Features:
// 1. Heavy masculine leather military boot stomps (5-layer regiment cadence: sub heel thump, stiff leather slap, gravel grit, staggered squad echoes, iron shackle clink)
// 2. Title screen theme: Knafouf_theme.mp3 (public/Knafouf_theme.mp3)
// 3. 10 gameplay OST tracks from public/ost/ rotating across the 10 levels, with manual track cycling in the HUD
// 4. Punchy master-compressed SFX for chaos events, swipes, hazard flings, truck horns, UFO beams, wave slams & fever overdrive.

const BASE_URL = import.meta.env?.BASE_URL ?? '/';

const encodeAssetPath = (path: string): string =>
  `${BASE_URL}${path.split('/').map(encodeURIComponent).join('/')}`;

const TITLE_AUDIO_URL = encodeAssetPath('Knafouf_theme.mp3');

export interface MusicTrackDefinition {
  id: string;
  name: string;
  file: string;
}

// In-game OST (sources in ost/, copies served from public/ost/).
export const GAMEPLAY_TRACKS: MusicTrackDefinition[] = [
  { id: 'command_march', name: 'Command March', file: 'ost/command-march.mp3' },
  { id: 'desert_march', name: 'Desert March', file: 'ost/desert-march.mp3' },
  { id: 'highland_march', name: 'Highland March', file: 'ost/highland-march.mp3' },
  { id: 'iron_cadence', name: 'Iron Cadence', file: 'ost/iron-cadence.mp3' },
  { id: 'iron_march', name: 'Iron March', file: 'ost/iron-march.mp3' },
  { id: 'iron_march_ii', name: 'Iron March II', file: 'ost/iron-march-2.mp3' },
  { id: 'iron_vanguard', name: 'Iron Vanguard', file: 'ost/iron-vanguard.mp3' },
  { id: 'iron_vanguard_ii', name: 'Iron Vanguard II', file: 'ost/iron-vanguard-2.mp3' },
  { id: 'steel_march', name: 'Steel March', file: 'ost/steel-march.mp3' },
  { id: 'tactical_advance', name: 'Tactical Advance', file: 'ost/tactical-advance.mp3' },
];

class KnafoufAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private masterVol = 0.85;
  private musicVol = 0.9;
  private sfxVol = 0.8;
  private voiceVol = 0.75;
  private bootStepIndex = 0;
  private bootTimer = 0;
  private feverBeatTimer = 0;
  private feverBeatStep = 0;
  private lastAbsorbSoundTime = 0;

  // Title screen theme (Knafouf_theme.mp3)
  private titleAudio: HTMLAudioElement | null = null;
  private titleAudioWanted = false;

  // In-game OST playback (ost/*.mp3)
  private activeTrackIndex = 0;
  private gameplayAudio: HTMLAudioElement | null = null;
  private gameplayAudioTrackIndex = -1;
  private gameplayMusicWanted = false;
  private gameplayMusicPaused = false;

  private computeMasterTarget(): number {
    return this.muted ? 0 : Math.max(0, Math.min(1, this.masterVol)) * 0.74;
  }

  private computeSfxTarget(): number {
    return Math.max(0, Math.min(1, this.sfxVol)) * 0.55;
  }

  private computeHtmlMusicVolume(): number {
    if (this.muted) return 0;
    const master = Math.max(0, Math.min(1, this.masterVol));
    const music = Math.max(0, Math.min(1, this.musicVol));
    return master * music;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      // Studio-calibrated master limiter: glues cleanly without pumping or blasting
      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
      compressor.knee.setValueAtTime(16, this.ctx.currentTime);
      compressor.ratio.setValueAtTime(4.5, this.ctx.currentTime);
      compressor.attack.setValueAtTime(0.006, this.ctx.currentTime);
      compressor.release.setValueAtTime(0.14, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      const targetMaster = this.computeMasterTarget();
      this.masterGain.gain.setValueAtTime(0.001, this.ctx.currentTime);
      this.masterGain.gain.linearRampToValueAtTime(targetMaster, this.ctx.currentTime + 0.18);

      // Dedicated SFX Bus (boots, impacts, UI & event sounds)
      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.setValueAtTime(this.computeSfxTarget(), this.ctx.currentTime);

      this.sfxBus.connect(this.masterGain);
      this.masterGain.connect(compressor);
      compressor.connect(this.ctx.destination);

      this.createNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private get output(): AudioNode {
    return this.sfxBus ?? this.masterGain ?? this.ctx!.destination;
  }

  public applyAudioSettings(opts: {
    muted: boolean;
    masterVolume: number;
    musicVolume: number;
    sfxVolume: number;
    voiceVolume: number;
  }): void {
    this.muted = opts.muted;
    this.masterVol = Math.max(0, Math.min(1, opts.masterVolume));
    this.musicVol = Math.max(0, Math.min(1, opts.musicVolume));
    this.sfxVol = Math.max(0, Math.min(1, opts.sfxVolume));
    this.voiceVol = Math.max(0, Math.min(1, opts.voiceVolume));

    if (this.ctx) {
      const now = this.ctx.currentTime;
      if (this.masterGain) {
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(this.computeMasterTarget(), now, 0.03);
      }
      if (this.sfxBus) {
        this.sfxBus.gain.cancelScheduledValues(now);
        this.sfxBus.gain.setTargetAtTime(this.computeSfxTarget(), now, 0.03);
      }
    }

    const musicVolume = this.computeHtmlMusicVolume();
    for (const el of [this.titleAudio, this.gameplayAudio]) {
      if (!el) continue;
      el.volume = musicVolume;
      el.muted = this.muted || musicVolume <= 0.001;
    }
    // Reprend la lecture après une réactivation du son.
    this.playGameplayAudio();
    if (this.titleAudioWanted && this.titleAudio && this.titleAudio.paused) {
      this.startTitleAudio(false);
    }
  }

  public setMuted(muted: boolean): void {
    this.applyAudioSettings({
      muted,
      masterVolume: this.masterVol,
      musicVolume: this.musicVol,
      sfxVolume: this.sfxVol,
      voiceVolume: this.voiceVol,
    });
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private ensureTitleAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined') return null;
    if (!this.titleAudio) {
      const el = new Audio(TITLE_AUDIO_URL);
      el.preload = 'auto';
      el.loop = true;
      this.titleAudio = el;
    }
    return this.titleAudio;
  }

  private playElement(el: HTMLAudioElement): void {
    const volume = this.computeHtmlMusicVolume();
    el.volume = volume;
    el.muted = this.muted || volume <= 0.001;
    const p = el.play();
    if (p && typeof p.then === 'function') {
      p.catch(() => {});
    }
  }

  public startTitleAudio(forceRestart = false): void {
    const el = this.ensureTitleAudio();
    if (!el) return;
    this.titleAudioWanted = true;
    if (forceRestart) {
      el.currentTime = 0;
    }
    if (this.muted) {
      el.muted = true;
      return;
    }
    if (!forceRestart && !el.paused) return;
    this.playElement(el);
  }

  public tryResumePendingTitleAudio(): void {
    if (!this.titleAudioWanted || this.muted) return;
    const el = this.titleAudio;
    if (el && el.paused) this.startTitleAudio(false);
  }

  public tryResumePendingAudio(): void {
    this.tryResumePendingTitleAudio();
    this.playGameplayAudio();
  }

  public stopTitleAudio(): void {
    this.titleAudioWanted = false;
    if (this.titleAudio) {
      this.titleAudio.pause();
      this.titleAudio.currentTime = 0;
    }
  }

  private ensureGameplayAudio(trackIndex: number): HTMLAudioElement | null {
    if (typeof window === 'undefined') return null;
    const track = GAMEPLAY_TRACKS[trackIndex];
    if (!track) return null;
    if (!this.gameplayAudio) {
      const el = new Audio();
      el.preload = 'auto';
      el.loop = true;
      this.gameplayAudio = el;
    }
    if (this.gameplayAudioTrackIndex !== trackIndex) {
      this.gameplayAudioTrackIndex = trackIndex;
      this.gameplayAudio.src = encodeAssetPath(track.file);
      this.gameplayAudio.load();
    }
    return this.gameplayAudio;
  }

  private playGameplayAudio(): void {
    const el = this.gameplayAudio;
    if (!el || !this.gameplayMusicWanted || this.gameplayMusicPaused) return;
    const volume = this.computeHtmlMusicVolume();
    if (this.muted || volume <= 0.001) return;
    if (!el.paused) return;
    this.playElement(el);
  }

  private startGameplayTrack(trackIndex: number): void {
    this.gameplayMusicWanted = true;
    this.gameplayMusicPaused = false;
    const el = this.ensureGameplayAudio(trackIndex);
    if (!el) return;
    try {
      el.currentTime = 0;
    } catch {
      // Média pas encore chargé : la lecture démarre au début.
    }
    this.playGameplayAudio();
  }

  public selectTrackForLevel(levelId: number): MusicTrackDefinition {
    this.activeTrackIndex = ((levelId - 1) % GAMEPLAY_TRACKS.length + GAMEPLAY_TRACKS.length) % GAMEPLAY_TRACKS.length;
    this.startGameplayTrack(this.activeTrackIndex);
    return GAMEPLAY_TRACKS[this.activeTrackIndex];
  }

  public cycleNextTrack(): MusicTrackDefinition {
    this.activeTrackIndex = (this.activeTrackIndex + 1) % GAMEPLAY_TRACKS.length;
    this.startGameplayTrack(this.activeTrackIndex);
    return GAMEPLAY_TRACKS[this.activeTrackIndex];
  }

  public getActiveTrackName(): string {
    return GAMEPLAY_TRACKS[this.activeTrackIndex]?.name ?? GAMEPLAY_TRACKS[0].name;
  }

  public setGameplayMusicPaused(paused: boolean): void {
    this.gameplayMusicPaused = paused;
    const el = this.gameplayAudio;
    if (!el) return;
    if (paused) {
      el.pause();
    } else {
      this.playGameplayAudio();
    }
  }

  public stopGameplayMusic(): void {
    this.gameplayMusicWanted = false;
    this.gameplayMusicPaused = false;
    if (this.gameplayAudio) {
      this.gameplayAudio.pause();
      this.gameplayAudio.currentTime = 0;
    }
  }

  public resetMusic(): void {
    this.stopGameplayMusic();
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const length = this.ctx.sampleRate * 1.5;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  private ready(): boolean {
    return !this.muted && this.ctx !== null && this.ctx.state === 'running';
  }

  /**
   * Tick heavy masculine leather military boot cadence scaled by active Zemming horde size.
   */
  public tickMarchingBoots(dt: number, activeZemmings: number, feverActive: boolean, volumeScale = 1): void {
    if (!this.ready() || activeZemmings <= 0) return;

    const tempo = feverActive ? 0.165 : Math.max(0.21, 0.325 - Math.min(activeZemmings, 180) * 0.00055);
    this.bootTimer += dt;
    if (this.bootTimer >= tempo) {
      this.bootTimer -= tempo;
      const intensity = Math.min(1.2, 0.55 + activeZemmings / 75) * volumeScale;
      const isLeft = this.bootStepIndex % 2 === 0;
      this.playLeatherBootStomp(intensity, isLeft, activeZemmings);
      this.bootStepIndex++;
    }

    if (feverActive && volumeScale >= 0.8) {
      this.feverBeatTimer += dt;
      if (this.feverBeatTimer >= 0.17) {
        this.feverBeatTimer -= 0.17;
        this.playFeverBassPulse(this.feverBeatStep++);
      }
    }
  }

  /**
   * Lumina-SFX-style 5-Layer Heavy Masculine Leather Military Boot Regiment Stomp:
   * 1. Sub-impact boot heel drop (98Hz -> 28Hz)
   * 2. Hard stacked-leather heel strike click (310Hz resonant transient)
   * 3. Stiff leather sole slap & pavement grit crunch (bandpass 1080Hz + highpass 2400Hz)
   * 4. Staggered squad boot echoes (+28ms, +56ms) when horde >= 14 Zemmings
   * 5. Convict iron shackle / brass boot buckle rattle on downbeats
   */
  public playLeatherBootStomp(intensity = 0.9, leftFoot = true, squadSize = 20): void {
    if (!this.ready() || !this.ctx || !this.noiseBuffer) return;
    const baseNow = this.ctx.currentTime;

    const fireSingleBoot = (offsetSec: number, gainMult: number, pitchJitter: number) => {
      if (!this.ctx || !this.noiseBuffer) return;
      const t = baseNow + offsetSec;
      const vol = 0.28 * Math.min(1.3, Math.max(0.35, intensity)) * gainMult;

      // Layer 1: Deep masculine military heel thud
      const osc = this.ctx.createOscillator();
      const thudGain = this.ctx.createGain();
      const baseFreq = leftFoot ? 104 : 90;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(baseFreq * pitchJitter, t);
      osc.frequency.exponentialRampToValueAtTime(28, t + 0.088);
      thudGain.gain.setValueAtTime(vol * 1.55, t);
      thudGain.gain.exponentialRampToValueAtTime(0.001, t + 0.098);
      osc.connect(thudGain);
      thudGain.connect(this.output);
      osc.start(t);
      osc.stop(t + 0.105);

      // Layer 2: Hard stacked-leather heel knock transient
      const knock = this.ctx.createOscillator();
      const kGain = this.ctx.createGain();
      knock.type = 'square';
      knock.frequency.setValueAtTime((leftFoot ? 315 : 275) * pitchJitter, t);
      knock.frequency.exponentialRampToValueAtTime(115, t + 0.025);
      kGain.gain.setValueAtTime(vol * 0.42, t);
      kGain.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
      knock.connect(kGain);
      kGain.connect(this.output);
      knock.start(t);
      knock.stop(t + 0.034);

      // Layer 3: Stiff leather sole slap + asphalt gravel crunch
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const leatherFilter = this.ctx.createBiquadFilter();
      leatherFilter.type = 'bandpass';
      leatherFilter.frequency.setValueAtTime((leftFoot ? 1160 : 940) * pitchJitter, t);
      leatherFilter.Q.setValueAtTime(1.85, t);
      const slapGain = this.ctx.createGain();
      slapGain.gain.setValueAtTime(vol * 1.15, t);
      slapGain.gain.exponentialRampToValueAtTime(0.001, t + 0.056);
      noise.connect(leatherFilter);
      leatherFilter.connect(slapGain);
      slapGain.connect(this.output);
      noise.start(t, Math.random() * 0.75, 0.062);

      const grit = this.ctx.createBufferSource();
      grit.buffer = this.noiseBuffer;
      const gritHp = this.ctx.createBiquadFilter();
      gritHp.type = 'highpass';
      gritHp.frequency.setValueAtTime(2500, t);
      const gritGain = this.ctx.createGain();
      gritGain.gain.setValueAtTime(vol * 0.35, t);
      gritGain.gain.exponentialRampToValueAtTime(0.001, t + 0.034);
      grit.connect(gritHp);
      gritHp.connect(gritGain);
      gritGain.connect(this.output);
      grit.start(t, Math.random() * 0.75, 0.04);
    };

    // Main lead boot stomp
    fireSingleBoot(0, 1.0, 0.96 + Math.random() * 0.08);

    // Layer 4: Staggered marching regiment echoes when dozens of Zemmings march together!
    if (squadSize >= 14) {
      fireSingleBoot(0.028, 0.52, 0.91 + Math.random() * 0.14);
    }
    if (squadSize >= 38) {
      fireSingleBoot(0.056, 0.38, 0.88 + Math.random() * 0.16);
    }

    // Layer 5: Convict iron shackle / boot buckle metallic clink
    if (intensity > 0.5 && leftFoot) {
      const clink = this.ctx.createOscillator();
      const clinkGain = this.ctx.createGain();
      clink.type = 'square';
      clink.frequency.setValueAtTime(2680 + Math.random() * 440, baseNow + 0.012);
      clinkGain.gain.setValueAtTime(0.055 * intensity, baseNow + 0.012);
      clinkGain.gain.exponentialRampToValueAtTime(0.001, baseNow + 0.045);
      clink.connect(clinkGain);
      clinkGain.connect(this.output);
      clink.start(baseNow + 0.012);
      clink.stop(baseNow + 0.05);
    }
  }

  public playChaosEventAlert(category: string): void {
    if (!this.ready() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes =
      category === 'slippery_chaos'
        ? [520, 740, 420]
        : category === 'ufo_raid'
          ? [680, 960, 1280]
          : category === 'convoy_rush'
            ? [240, 320, 240]
            : [440, 587.33, 880];

    notes.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = category === 'slippery_chaos' ? 'sine' : 'sawtooth';
      const t = now + idx * 0.065;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.15, t + 0.06);
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(g);
      g.connect(this.output);
      osc.start(t);
      osc.stop(t + 0.15);
    });
  }

  public playAnimeKiBurst(): void {
    if (!this.ready() || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    // Rising Dragon Ball energy whoosh
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(220, now);
    filter.frequency.exponentialRampToValueAtTime(2800, now + 0.28);
    filter.Q.setValueAtTime(2.4, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.26, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.output);
    src.start(now, Math.random() * 0.4, 0.34);
  }

  public playAbsorb(combo: number, isGold: boolean): void {
    if (!this.ready() || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (!isGold && now - this.lastAbsorbSoundTime < 0.045) return;
    this.lastAbsorbSoundTime = now;

    const scale = [293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const noteIdx = Math.min(scale.length - 1, Math.floor(combo / 6));
    const freq = scale[noteIdx] * (isGold ? 1.5 : 1.0) * (0.98 + Math.random() * 0.04);

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = isGold ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq * 0.88, now);
    osc.frequency.exponentialRampToValueAtTime(freq * (isGold ? 1.55 : 1.28), now + 0.085);

    gain.gain.setValueAtTime(isGold ? 0.34 : 0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isGold ? 0.2 : 0.11));

    osc.connect(gain);
    gain.connect(this.output);
    osc.start(now);
    osc.stop(now + (isGold ? 0.21 : 0.12));

    if (isGold) {
      this.playCoinClink();
    }
  }

  public playSwipeWhoosh(speed = 1): void {
    if (!this.ready() || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(340, now);
    filter.frequency.exponentialRampToValueAtTime(1950 * Math.min(1.6, speed), now + 0.1);
    filter.Q.setValueAtTime(1.6, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.output);
    src.start(now, Math.random() * 0.5, 0.14);
  }

  public playHazardFling(type: string): void {
    if (!this.ready() || !this.ctx) return;
    const now = this.ctx.currentTime;

    const punch = this.ctx.createOscillator();
    const punchGain = this.ctx.createGain();
    punch.type = 'sawtooth';
    punch.frequency.setValueAtTime(type === 'truck' ? 150 : type === 'ufo' ? 580 : 260, now);
    punch.frequency.exponentialRampToValueAtTime(type === 'ufo' ? 110 : 760, now + 0.19);

    punchGain.gain.setValueAtTime(0.32, now);
    punchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);

    punch.connect(punchGain);
    punchGain.connect(this.output);
    punch.start(now);
    punch.stop(now + 0.22);

    this.playCoinClink();
  }

  public playTruckHorn(): void {
    if (!this.ready() || !this.ctx) return;
    const now = this.ctx.currentTime;
    [185, 233].forEach((freq) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(gain);
      gain.connect(this.output);
      osc.start(now);
      osc.stop(now + 0.31);
    });
  }

  public playUfoWarble(): void {
    if (!this.ready() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(680, now);
    lfo.frequency.setValueAtTime(15, now);
    lfoGain.gain.setValueAtTime(105, now);

    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

    osc.connect(gain);
    gain.connect(this.output);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.33);
    lfo.stop(now + 0.33);
  }

  public playWaveSlam(): void {
    if (!this.ready() || !this.ctx) return;
    const now = this.ctx.currentTime;

    const boom = this.ctx.createOscillator();
    const boomGain = this.ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(140, now);
    boom.frequency.exponentialRampToValueAtTime(32, now + 0.32);
    boomGain.gain.setValueAtTime(0.45, now);
    boomGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    boom.connect(boomGain);
    boomGain.connect(this.output);
    boom.start(now);
    boom.stop(now + 0.35);

    [392, 493.88, 587.33, 783.99].forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.032;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(g);
      g.connect(this.output);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  public playFeverStart(): void {
    if (!this.ready() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [440, 554.37, 659.25, 880, 1108.73];
    notes.forEach((f, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      const t = now + i * 0.042;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g);
      g.connect(this.output);
      osc.start(t);
      osc.stop(t + 0.29);
    });
  }

  private playFeverBassPulse(step: number): void {
    if (!this.ready() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const bassNotes = [110, 110, 146.8, 130.8, 110, 164.8, 146.8, 98];
    const freq = bassNotes[step % bassNotes.length];
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.13, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(this.output);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playCoinClink(): void {
    if (!this.ready() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1318.5, now);
    osc.frequency.setValueAtTime(1760, now + 0.055);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(g);
    g.connect(this.output);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playVictoryFanfare(): void {
    if (!this.ready() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.09;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.28, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.44);
      osc.connect(g);
      g.connect(this.output);
      osc.start(t);
      osc.stop(t + 0.46);
    });
  }

  public playDefeatSting(): void {
    if (!this.ready() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [349.23, 311.13, 277.18, 220];
    notes.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      const t = now + idx * 0.11;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      osc.connect(g);
      g.connect(this.output);
      osc.start(t);
      osc.stop(t + 0.34);
    });
  }

  public playUiClick(): void {
    if (!this.ready() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(940, now + 0.045);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g);
    g.connect(this.output);
    osc.start(now);
    osc.stop(now + 0.065);
  }
}

export const audioEngine = new KnafoufAudioEngine();
