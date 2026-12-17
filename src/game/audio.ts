// Lumina-SFX-inspired Multi-Layer Procedural Web Audio Engine + 5-Track Dynamic Jukebox + Epic Anime Title Score
// Features:
// 1. Heavy masculine leather military boot stomps (5-layer regiment cadence: sub heel thump, stiff leather slap, gravel grit, staggered squad echoes, iron shackle clink)
// 2. Uploaded Title vocal intro MP3 + Unique Epic Anime Taiko/Brass Title Music underscore
// 3. 5 distinct multi-section gameplay music tracks rotating across levels so gameplay never feels repetitive!
// 4. Punchy master-compressed SFX for chaos events, swipes, hazard flings, truck horns, UFO beams, wave slams & fever overdrive.

const TITLE_AUDIO_URL = '/assets/aistudio/knafouf_a76a2c04.mp3';

// Step format: [leadFreqHz, bassFreqHz, chordFreqHz, beats, drumFlags (1=kick, 2=snare, 4=hat)]
type MusicStep = [number, number, number, number, number];

export interface MusicTrackDefinition {
  id: string;
  name: string;
  baseBeatSec: number;
  feverBeatSec: number;
  leadWave: OscillatorType;
  bassWave: OscillatorType;
  steps: MusicStep[];
}

// Track 0: La Marche Knafouf — Extended Marseillaise-inspired heroic brass march + triumphal bridge
const TRACK_MARSEILLAISE: MusicTrackDefinition = {
  id: 'marseillaise',
  name: 'La Marche Knafouf',
  baseBeatSec: 0.34,
  feverBeatSec: 0.275,
  leadWave: 'sawtooth',
  bassWave: 'triangle',
  steps: [
    // Section A: Heroic pickup & call
    [293.66, 0, 0, 0.35, 2],
    [293.66, 0, 0, 0.65, 0],
    [293.66, 146.83, 0, 0.35, 2],
    [392.0, 196.0, 293.66, 1.0, 1],
    [392.0, 146.83, 293.66, 1.0, 2],
    [440.0, 220.0, 329.63, 1.0, 1],
    [440.0, 146.83, 329.63, 1.0, 2],
    [587.33, 196.0, 392.0, 1.5, 1 | 4],
    [493.88, 146.83, 0, 0.5, 2],
    [392.0, 196.0, 293.66, 0.75, 1],
    [392.0, 0, 0, 0.25, 2],
    [493.88, 146.83, 392.0, 0.75, 4],
    [392.0, 0, 0, 0.25, 2],
    [329.63, 130.81, 261.63, 1.0, 1],
    [523.25, 196.0, 329.63, 1.75, 2 | 4],
    [440.0, 146.83, 0, 0.75, 1],
    [369.99, 0, 0, 0.25, 2],
    [392.0, 196.0, 293.66, 1.5, 1 | 2],
    [0, 146.83, 0, 0.5, 4],
    // Section B: Rising march counter-melody
    [392.0, 196.0, 293.66, 0.5, 1],
    [440.0, 146.83, 329.63, 0.5, 2],
    [493.88, 196.0, 392.0, 0.5, 1],
    [523.25, 130.81, 329.63, 1.25, 2 | 4],
    [587.33, 146.83, 369.99, 0.75, 1],
    [659.25, 164.81, 392.0, 1.0, 2],
    [587.33, 146.83, 369.99, 1.0, 1 | 4],
    [523.25, 130.81, 329.63, 0.75, 2],
    [493.88, 146.83, 293.66, 0.75, 1],
    [440.0, 146.83, 293.66, 1.5, 2 | 4],
    // Section C: Auxiliary drums & brass fanfare bridge
    [293.66, 146.83, 220.0, 0.5, 1 | 2],
    [392.0, 196.0, 293.66, 0.5, 2],
    [493.88, 146.83, 392.0, 0.5, 1 | 4],
    [587.33, 196.0, 392.0, 1.0, 1 | 2],
    [783.99, 196.0, 493.88, 1.0, 1 | 4],
    [659.25, 164.81, 392.0, 0.75, 2],
    [587.33, 146.83, 369.99, 0.75, 1],
    [523.25, 130.81, 329.63, 0.75, 2],
    [440.0, 146.83, 293.66, 0.75, 1 | 2],
    [392.0, 196.0, 293.66, 1.75, 1 | 2 | 4],
  ],
};

// Track 1: Shonen Overdrive — Naruto/Dragon Ball anime battle rock in D minor pentatonic
const TRACK_SHONEN_ROCK: MusicTrackDefinition = {
  id: 'shonen_rock',
  name: 'Shonen Overdrive',
  baseBeatSec: 0.21,
  feverBeatSec: 0.175,
  leadWave: 'square',
  bassWave: 'sawtooth',
  steps: [
    // Riff A (intense driving anime intro)
    [587.33, 146.83, 293.66, 0.5, 1 | 4],
    [0, 146.83, 0, 0.5, 4],
    [659.25, 146.83, 293.66, 0.5, 2 | 4],
    [698.46, 146.83, 0, 0.5, 1 | 4],
    [880.0, 174.61, 349.23, 1.0, 1 | 2],
    [783.99, 174.61, 0, 0.5, 4],
    [698.46, 164.81, 329.63, 0.5, 2 | 4],
    [659.25, 130.81, 261.63, 1.0, 1 | 4],
    [587.33, 116.54, 233.08, 0.5, 2],
    [523.25, 116.54, 0, 0.5, 1 | 4],
    [587.33, 130.81, 261.63, 1.0, 2 | 4],
    [440.0, 130.81, 0, 1.0, 1],
    // Riff B (soaring DBZ guitar chorus!)
    [880.0, 116.54, 349.23, 1.0, 1 | 4],
    [783.99, 116.54, 0, 0.5, 2],
    [880.0, 130.81, 392.0, 0.5, 1 | 4],
    [1046.5, 130.81, 392.0, 1.5, 2 | 4],
    [880.0, 146.83, 440.0, 0.5, 1],
    [783.99, 146.83, 0, 0.5, 2 | 4],
    [698.46, 116.54, 349.23, 0.5, 1],
    [659.25, 116.54, 329.63, 1.0, 2 | 4],
    [587.33, 130.81, 293.66, 0.5, 1],
    [659.25, 130.81, 0, 0.5, 2],
    [698.46, 146.83, 349.23, 1.0, 1 | 2],
    [880.0, 146.83, 440.0, 1.0, 1 | 4],
    // Breakdown drum fill + power climb
    [587.33, 146.83, 0, 0.5, 1 | 2],
    [659.25, 164.81, 0, 0.5, 2],
    [698.46, 174.61, 0, 0.5, 1 | 2],
    [783.99, 196.0, 0, 0.5, 2],
    [880.0, 220.0, 440.0, 1.0, 1 | 2 | 4],
    [1174.66, 146.83, 587.33, 1.5, 1 | 4],
    [0, 146.83, 0, 0.5, 2],
  ],
};

// Track 2: French Touch Funk — Bouncy Parisian electro-funk in C minor / Eb major
const TRACK_FRENCH_FUNK: MusicTrackDefinition = {
  id: 'french_funk',
  name: 'French Touch Funk',
  baseBeatSec: 0.24,
  feverBeatSec: 0.195,
  leadWave: 'sawtooth',
  bassWave: 'square',
  steps: [
    [523.25, 130.81, 311.13, 0.5, 1 | 4],
    [0, 130.81, 0, 0.5, 4],
    [622.25, 155.56, 392.0, 0.5, 2 | 4],
    [587.33, 0, 0, 0.5, 4],
    [523.25, 130.81, 311.13, 0.5, 1 | 4],
    [466.16, 116.54, 0, 0.5, 4],
    [392.0, 130.81, 311.13, 1.0, 2 | 4],
    [466.16, 116.54, 293.66, 0.5, 1 | 4],
    [523.25, 130.81, 0, 0.5, 4],
    [622.25, 174.61, 349.23, 0.5, 2 | 4],
    [698.46, 174.61, 0, 0.5, 4],
    [783.99, 196.0, 392.0, 1.0, 1 | 4],
    [698.46, 174.61, 0, 0.5, 2 | 4],
    [622.25, 155.56, 0, 0.5, 4],
    // Funky B section filter stabs
    [783.99, 155.56, 311.13, 0.5, 1 | 4],
    [783.99, 155.56, 0, 0.5, 4],
    [698.46, 174.61, 349.23, 0.5, 2 | 4],
    [622.25, 174.61, 0, 0.5, 4],
    [523.25, 130.81, 311.13, 0.5, 1 | 4],
    [622.25, 155.56, 0, 0.5, 4],
    [698.46, 174.61, 349.23, 1.0, 2 | 4],
    [932.33, 196.0, 466.16, 0.75, 1 | 4],
    [783.99, 174.61, 0, 0.75, 2 | 4],
    [622.25, 155.56, 311.13, 0.5, 1],
    [523.25, 130.81, 311.13, 1.0, 2 | 4],
  ],
};

// Track 3: Poursuite Synthwave — 80s arcade turbo chase in A minor
const TRACK_SYNTHWAVE: MusicTrackDefinition = {
  id: 'synthwave',
  name: 'Poursuite Turbo 84',
  baseBeatSec: 0.22,
  feverBeatSec: 0.18,
  leadWave: 'sawtooth',
  bassWave: 'sawtooth',
  steps: [
    [440.0, 110.0, 261.63, 0.5, 1 | 4],
    [523.25, 110.0, 0, 0.5, 4],
    [659.25, 110.0, 329.63, 0.5, 2 | 4],
    [523.25, 110.0, 0, 0.5, 4],
    [783.99, 87.31, 261.63, 1.0, 1 | 4],
    [659.25, 87.31, 0, 0.5, 2 | 4],
    [587.33, 98.0, 293.66, 0.5, 4],
    [659.25, 98.0, 293.66, 1.0, 1 | 4],
    [523.25, 98.0, 0, 0.5, 2 | 4],
    [493.88, 82.41, 246.94, 0.5, 4],
    [440.0, 110.0, 261.63, 1.0, 1 | 2],
    [0, 110.0, 0, 0.5, 4],
    [659.25, 110.0, 0, 0.5, 4],
    // Soaring synth lead lift
    [880.0, 87.31, 349.23, 1.0, 1 | 4],
    [783.99, 87.31, 0, 0.5, 2 | 4],
    [659.25, 130.81, 329.63, 0.5, 4],
    [783.99, 130.81, 329.63, 1.0, 1 | 4],
    [659.25, 98.0, 293.66, 0.5, 2 | 4],
    [587.33, 98.0, 0, 0.5, 4],
    [523.25, 110.0, 261.63, 0.5, 1 | 4],
    [587.33, 110.0, 0, 0.5, 4],
    [659.25, 82.41, 329.63, 1.0, 2 | 4],
    [880.0, 110.0, 440.0, 1.0, 1 | 2 | 4],
  ],
};

// Track 4: Apothéose Impériale — Grand orchestral-metal boss anthem in E minor -> G major
const TRACK_APOTHEOSIS: MusicTrackDefinition = {
  id: 'apotheosis',
  name: 'Apothéose Impériale',
  baseBeatSec: 0.25,
  feverBeatSec: 0.2,
  leadWave: 'sawtooth',
  bassWave: 'sawtooth',
  steps: [
    [329.63, 82.41, 246.94, 0.5, 1 | 2],
    [329.63, 82.41, 0, 0.5, 4],
    [493.88, 82.41, 329.63, 1.0, 1 | 4],
    [440.0, 98.0, 293.66, 0.5, 2],
    [392.0, 98.0, 0, 0.5, 4],
    [493.88, 130.81, 329.63, 1.0, 1 | 2],
    [587.33, 146.83, 369.99, 1.0, 1 | 4],
    [659.25, 164.81, 392.0, 1.5, 1 | 2 | 4],
    [587.33, 146.83, 0, 0.5, 2],
    [783.99, 196.0, 493.88, 1.0, 1 | 4],
    [739.99, 146.83, 440.0, 0.5, 2],
    [659.25, 130.81, 392.0, 0.5, 1 | 4],
    [587.33, 146.83, 369.99, 1.0, 2 | 4],
    // Grand Marseillaise-infused brass finale chord!
    [587.33, 146.83, 293.66, 0.35, 2],
    [587.33, 146.83, 0, 0.35, 2],
    [783.99, 196.0, 493.88, 1.0, 1 | 2 | 4],
    [880.0, 220.0, 523.25, 1.0, 1 | 4],
    [1174.66, 196.0, 587.33, 1.5, 1 | 2 | 4],
    [987.77, 146.83, 493.88, 0.5, 2],
    [783.99, 196.0, 392.0, 1.5, 1 | 2 | 4],
  ],
};

export const GAMEPLAY_TRACKS: MusicTrackDefinition[] = [
  TRACK_MARSEILLAISE,
  TRACK_SHONEN_ROCK,
  TRACK_FRENCH_FUNK,
  TRACK_SYNTHWAVE,
  TRACK_APOTHEOSIS,
];

// Unique Epic Anime Taiko + Heroic Brass Title Screen Score (E minor -> D -> C -> B7 epic chord progression)
const TITLE_EPIC_SEQUENCE: MusicStep[] = [
  [329.63, 82.41, 246.94, 1.0, 1 | 2],
  [392.0, 82.41, 246.94, 0.5, 1],
  [493.88, 82.41, 329.63, 1.5, 1 | 4],
  [440.0, 73.42, 293.66, 1.0, 1 | 2],
  [392.0, 73.42, 293.66, 0.5, 4],
  [587.33, 73.42, 369.99, 1.5, 1 | 2],
  [523.25, 65.41, 329.63, 1.0, 1 | 4],
  [493.88, 65.41, 329.63, 0.5, 2],
  [659.25, 65.41, 392.0, 1.5, 1 | 2 | 4],
  [587.33, 61.74, 369.99, 0.75, 1 | 2],
  [493.88, 61.74, 311.13, 0.75, 2],
  [739.99, 61.74, 493.88, 1.5, 1 | 2 | 4],
  // Shonen heroic climax!
  [659.25, 82.41, 392.0, 0.5, 1 | 2],
  [783.99, 82.41, 493.88, 0.5, 1],
  [987.77, 82.41, 659.25, 1.5, 1 | 2 | 4],
  [880.0, 73.42, 587.33, 0.5, 2],
  [783.99, 65.41, 523.25, 1.0, 1 | 4],
  [659.25, 61.74, 493.88, 1.5, 1 | 2],
];

class KnafoufAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private musicEchoSend: GainNode | null = null;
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

  // Title MP3 vocal clip state
  private titleAudio: HTMLAudioElement | null = null;
  private titleAudioWanted = false;
  private titleAudioStarted = false;
  private titleMusicIdx = 0;
  private titleMusicTimer = 0;

  // Multi-track gameplay music state
  private activeTrackIndex = 0;
  private musicStepIdx = 0;
  private musicStepTimer = 0;

  private computeMasterTarget(): number {
    return this.muted ? 0 : Math.max(0, Math.min(1, this.masterVol)) * 0.74;
  }

  private computeMusicTarget(): number {
    return Math.max(0, Math.min(1, this.musicVol)) * 0.96;
  }

  private computeSfxTarget(): number {
    return Math.max(0, Math.min(1, this.sfxVol)) * 0.55;
  }

  private computeVoiceTarget(): number {
    return Math.max(0, Math.min(1, this.masterVol * this.voiceVol * 0.54));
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

      // Dedicated Music Bus (prominent, rich & front-and-center!) + warm hall echo send
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.setValueAtTime(this.computeMusicTarget(), this.ctx.currentTime);

      const delay = this.ctx.createDelay(0.5);
      delay.delayTime.setValueAtTime(0.165, this.ctx.currentTime);
      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.setValueAtTime(2200, this.ctx.currentTime);
      const delayFeedback = this.ctx.createGain();
      delayFeedback.gain.setValueAtTime(0.24, this.ctx.currentTime);
      const delayWet = this.ctx.createGain();
      delayWet.gain.setValueAtTime(0.24, this.ctx.currentTime);

      this.musicEchoSend = this.ctx.createGain();
      this.musicEchoSend.gain.setValueAtTime(1.0, this.ctx.currentTime);
      this.musicEchoSend.connect(delay);
      delay.connect(delayFilter);
      delayFilter.connect(delayFeedback);
      delayFeedback.connect(delay);
      delayFilter.connect(delayWet);
      delayWet.connect(this.musicBus);

      // Dedicated SFX Bus (calibrated below Music Bus so boots & pops NEVER drown out the score!)
      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.setValueAtTime(this.computeSfxTarget(), this.ctx.currentTime);

      this.musicBus.connect(this.masterGain);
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

  private get musicOutput(): AudioNode {
    return this.musicBus ?? this.masterGain ?? this.ctx!.destination;
  }

  public getMixDiagnostics(): {
    contextState: string;
    musicBusGain: number;
    sfxBusGain: number;
    masterGain: number;
    activeTrack: string;
    musicStepIdx: number;
    titleMusicIdx: number;
  } {
    return {
      contextState: this.ctx?.state ?? 'uninitialized',
      musicBusGain: this.musicBus?.gain.value ?? 0,
      sfxBusGain: this.sfxBus?.gain.value ?? 0,
      masterGain: this.masterGain?.gain.value ?? 0,
      activeTrack: this.getActiveTrackName(),
      musicStepIdx: this.musicStepIdx,
      titleMusicIdx: this.titleMusicIdx,
    };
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
      if (this.musicBus) {
        this.musicBus.gain.cancelScheduledValues(now);
        this.musicBus.gain.setTargetAtTime(this.computeMusicTarget(), now, 0.03);
      }
      if (this.sfxBus) {
        this.sfxBus.gain.cancelScheduledValues(now);
        this.sfxBus.gain.setTargetAtTime(this.computeSfxTarget(), now, 0.03);
      }
    }

    if (this.titleAudio) {
      const voiceTarget = this.computeVoiceTarget();
      this.titleAudio.volume = voiceTarget;
      this.titleAudio.muted = this.muted || voiceTarget <= 0.001;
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
      const voiceTarget = this.computeVoiceTarget();
      el.volume = voiceTarget;
      el.muted = this.muted || voiceTarget <= 0.001;
      this.titleAudio = el;
    }
    return this.titleAudio;
  }

  public startTitleAudio(forceRestart = false): void {
    const el = this.ensureTitleAudio();
    if (!el) return;
    this.titleAudioWanted = true;
    if (forceRestart) {
      el.currentTime = 0;
      this.titleAudioStarted = false;
      this.titleMusicIdx = 0;
      this.titleMusicTimer = 0;
    }
    if (this.muted) return;
    if (!forceRestart && this.titleAudioStarted && !el.paused) return;

    const voiceTarget = this.computeVoiceTarget();
    el.volume = voiceTarget;
    el.muted = this.muted || voiceTarget <= 0.001;
    const p = el.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        this.titleAudioStarted = true;
      }).catch(() => {
        this.titleAudioStarted = false;
      });
    } else {
      this.titleAudioStarted = true;
    }
  }

  public tryResumePendingTitleAudio(): void {
    if (!this.titleAudioWanted || this.muted || this.titleAudioStarted) return;
    this.startTitleAudio(false);
  }

  public stopTitleAudio(): void {
    this.titleAudioWanted = false;
    this.titleAudioStarted = false;
    if (this.titleAudio) {
      this.titleAudio.pause();
      this.titleAudio.currentTime = 0;
    }
  }

  public selectTrackForLevel(levelId: number): MusicTrackDefinition {
    this.activeTrackIndex = ((levelId - 1) % GAMEPLAY_TRACKS.length + GAMEPLAY_TRACKS.length) % GAMEPLAY_TRACKS.length;
    this.musicStepIdx = 0;
    this.musicStepTimer = 0;
    return GAMEPLAY_TRACKS[this.activeTrackIndex];
  }

  public cycleNextTrack(): MusicTrackDefinition {
    this.activeTrackIndex = (this.activeTrackIndex + 1) % GAMEPLAY_TRACKS.length;
    this.musicStepIdx = 0;
    this.musicStepTimer = 0;
    return GAMEPLAY_TRACKS[this.activeTrackIndex];
  }

  public getActiveTrackName(): string {
    return GAMEPLAY_TRACKS[this.activeTrackIndex]?.name ?? 'La Marche Knafouf';
  }

  public resetMusic(): void {
    this.musicStepIdx = 0;
    this.musicStepTimer = 0;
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
   * Rich 3-voice detuned brass/supersaw synth note routed to dedicated Music Bus + hall echo send.
   */
  private playMusicLeadVoice(
    freq: number,
    now: number,
    noteSec: number,
    wave: OscillatorType,
    volume: number,
    bright: boolean,
  ): void {
    if (!this.ctx || freq <= 0) return;

    const oscA = this.ctx.createOscillator();
    const oscB = this.ctx.createOscillator();
    const oscSub = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    oscA.type = wave;
    oscB.type = wave === 'square' ? 'sawtooth' : wave;
    oscSub.type = 'triangle';

    oscA.frequency.setValueAtTime(freq * 0.996, now);
    oscB.frequency.setValueAtTime(freq * 1.0055, now);
    oscSub.frequency.setValueAtTime(bright ? freq * 2 : freq * 0.5, now);

    // Expressive brass-horn filter swell
    filter.type = 'lowpass';
    filter.Q.setValueAtTime(1.8, now);
    filter.frequency.setValueAtTime(bright ? 950 : 680, now);
    filter.frequency.exponentialRampToValueAtTime(bright ? 3600 : 2850, now + 0.035);
    filter.frequency.exponentialRampToValueAtTime(bright ? 1650 : 1250, now + Math.max(0.08, noteSec * 0.9));

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.016);
    gain.gain.setValueAtTime(volume * 0.86, now + Math.max(0.03, noteSec * 0.72));
    gain.gain.exponentialRampToValueAtTime(0.001, now + Math.max(0.05, noteSec * 0.98));

    oscA.connect(filter);
    oscB.connect(filter);
    oscSub.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicOutput);
    if (this.musicEchoSend) {
      gain.connect(this.musicEchoSend);
    }

    const stopAt = now + noteSec + 0.02;
    oscA.start(now);
    oscB.start(now);
    oscSub.start(now);
    oscA.stop(stopAt);
    oscB.stop(stopAt);
    oscSub.stop(stopAt);
  }

  /**
   * Warm 2-note orchestral harmony pad (root + fifth) routed to Music Bus.
   */
  private playMusicChordPad(chordFreq: number, now: number, noteSec: number, volume: number): void {
    if (!this.ctx || chordFreq <= 0) return;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1750, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + Math.max(0.08, noteSec * 0.95));

    [1.0, 1.498].forEach((ratio) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(chordFreq * ratio, now);
      osc.connect(filter);
      osc.start(now);
      osc.stop(now + noteSec + 0.02);
    });

    filter.connect(gain);
    gain.connect(this.musicOutput);
  }

  /**
   * Fat layered sub + mid bassline routed to Music Bus.
   */
  private playMusicBassVoice(
    bassFreq: number,
    now: number,
    noteSec: number,
    wave: OscillatorType,
    volume: number,
  ): void {
    if (!this.ctx || bassFreq <= 0) return;

    const sub = this.ctx.createOscillator();
    const mid = this.ctx.createOscillator();
    const bFilter = this.ctx.createBiquadFilter();
    const bGain = this.ctx.createGain();

    sub.type = 'sine';
    mid.type = wave;
    sub.frequency.setValueAtTime(bassFreq, now);
    mid.frequency.setValueAtTime(bassFreq * 2, now);

    bFilter.type = 'lowpass';
    bFilter.frequency.setValueAtTime(640, now);

    const dur = Math.min(0.32, Math.max(0.11, noteSec * 0.9));
    bGain.gain.setValueAtTime(0.001, now);
    bGain.gain.linearRampToValueAtTime(volume, now + 0.01);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    sub.connect(bGain);
    mid.connect(bFilter);
    bFilter.connect(bGain);
    bGain.connect(this.musicOutput);

    sub.start(now);
    mid.start(now);
    sub.stop(now + dur + 0.02);
    mid.stop(now + dur + 0.02);
  }

  /**
   * Unique & Epic WWII-Military Anime Taiko/Brass Title Screen Score!
   * Ducks gracefully to 52% while the user's uploaded intro MP3 plays, then swells to 100%.
   */
  public tickTitleEpicMusic(dt: number): void {
    if (!this.ready() || !this.ctx) return;
    this.titleMusicTimer -= dt;
    if (this.titleMusicTimer > 0) return;

    const [leadFreq, bassFreq, chordFreq, beats, drumFlags] =
      TITLE_EPIC_SEQUENCE[this.titleMusicIdx % TITLE_EPIC_SEQUENCE.length];
    this.titleMusicIdx = (this.titleMusicIdx + 1) % TITLE_EPIC_SEQUENCE.length;

    const noteSec = beats * 0.34;
    this.titleMusicTimer = noteSec;
    const now = this.ctx.currentTime;

    const mp3Active = this.titleAudio !== null && !this.titleAudio.paused && !this.titleAudio.ended;
    const duck = mp3Active ? 0.52 : 1.0;

    if (leadFreq > 0) {
      this.playMusicLeadVoice(leadFreq, now, noteSec, 'sawtooth', 0.24 * duck, false);
    }
    if (chordFreq > 0) {
      this.playMusicChordPad(chordFreq, now, noteSec, 0.14 * duck);
    }
    if (bassFreq > 0) {
      this.playMusicBassVoice(bassFreq, now, noteSec, 'sawtooth', 0.28 * duck);
    }

    this.triggerDrumFlags(drumFlags, now, 0.95 * duck);
  }

  /**
   * Ticks the active track from the 5-track dynamic gameplay jukebox on the dedicated Music Bus.
   */
  public tickGameplayMusic(dt: number, feverActive: boolean): void {
    if (!this.ready() || !this.ctx) return;

    const track = GAMEPLAY_TRACKS[this.activeTrackIndex] ?? TRACK_MARSEILLAISE;
    const beatDuration = feverActive ? track.feverBeatSec : track.baseBeatSec;
    this.musicStepTimer -= dt;
    if (this.musicStepTimer > 0) return;

    const [leadFreq, bassFreq, chordFreq, beats, drumFlags] =
      track.steps[this.musicStepIdx % track.steps.length];
    this.musicStepIdx = (this.musicStepIdx + 1) % track.steps.length;
    const noteSec = beats * beatDuration;
    this.musicStepTimer = noteSec;

    const now = this.ctx.currentTime;

    if (leadFreq > 0) {
      this.playMusicLeadVoice(
        leadFreq,
        now,
        noteSec,
        track.leadWave,
        feverActive ? 0.29 : 0.24,
        feverActive,
      );
    }

    if (chordFreq > 0) {
      this.playMusicChordPad(chordFreq, now, noteSec, feverActive ? 0.17 : 0.135);
    }

    if (bassFreq > 0) {
      this.playMusicBassVoice(bassFreq, now, noteSec, track.bassWave, feverActive ? 0.30 : 0.26);
    }

    this.triggerDrumFlags(drumFlags, now, feverActive ? 1.15 : 0.95);
  }

  private triggerDrumFlags(flags: number, now: number, scale: number): void {
    if (!this.ctx) return;

    // Bit 1: Punchy Military Kick / Taiko routed to Music Bus
    if (flags & 1) {
      const kick = this.ctx.createOscillator();
      const kGain = this.ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(148, now);
      kick.frequency.exponentialRampToValueAtTime(40, now + 0.095);
      kGain.gain.setValueAtTime(0.32 * scale, now);
      kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      kick.connect(kGain);
      kGain.connect(this.musicOutput);
      kick.start(now);
      kick.stop(now + 0.13);
    }

    // Bit 2: Crisp Military Field Snare (shell body + tight snares)
    if ((flags & 2) && this.noiseBuffer) {
      const body = this.ctx.createOscillator();
      const bodyGain = this.ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(210, now);
      body.frequency.exponentialRampToValueAtTime(125, now + 0.045);
      bodyGain.gain.setValueAtTime(0.14 * scale, now);
      bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      body.connect(bodyGain);
      bodyGain.connect(this.musicOutput);
      body.start(now);
      body.stop(now + 0.06);

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2350, now);
      bp.Q.setValueAtTime(1.2, now);
      const sGain = this.ctx.createGain();
      sGain.gain.setValueAtTime(0.16 * scale, now);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      src.connect(bp);
      bp.connect(sGain);
      sGain.connect(this.musicOutput);
      src.start(now, Math.random() * 0.6, 0.09);
    }

    // Bit 4: Tight Hi-Hat
    if ((flags & 4) && this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(6800, now);
      const hGain = this.ctx.createGain();
      hGain.gain.setValueAtTime(0.08 * scale, now);
      hGain.gain.exponentialRampToValueAtTime(0.001, now + 0.036);
      src.connect(hp);
      hp.connect(hGain);
      hGain.connect(this.musicOutput);
      src.start(now, Math.random() * 0.7, 0.04);
    }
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
