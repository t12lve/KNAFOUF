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
const INTRO_CLIP_URL = encodeAssetPath('knafouf.mp3');

// Volume des musiques MP3 : niveau confortable (environ -6 dBFS au réglage par défaut),
// indépendant du compresseur réservé aux SFX.
const MUSIC_OUTPUT_TRIM = 0.65;
// Le clip d'intro knafouf.mp3 est plus fort que les musiques (~ -15 dB moyen contre ~ -18 dB) :
// on l'atténue pour rester confortable.
const INTRO_CLIP_TRIM = 0.6;
// Sécurité : si le clip d'intro ne se termine pas (erreur réseau, etc.), l'OST démarre quand même.
const INTRO_CLIP_FALLBACK_MS = 14000;
const INTRO_CLIP_NAME = 'Intro Knafouf';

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

  // Clip d'intro knafouf.mp3 : démarre au clic sur JOUER, l'OST du niveau enchaîne à sa fin.
  private introClipAudio: HTMLAudioElement | null = null;
  private introClipRouted = false;
  private introClipGain: GainNode | null = null;
  private introActive = false;
  private introClipFallbackTimer: number | null = null;

  // Musiques MP3 routees dans Web Audio (volume controlable aussi sur iOS)
  private mediaMusicGain: GainNode | null = null;
  private titleRouted = false;
  private gameplayRouted = false;
  private mediaFadeFactor = 1;
  private mediaFadeTimer: number | null = null;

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
    return master * music * MUSIC_OUTPUT_TRIM;
  }

  private computeMediaMusicGain(): number {
    return this.computeHtmlMusicVolume() * this.mediaFadeFactor;
  }

  private applyMediaGain(): void {
    if (this.ctx && this.mediaMusicGain) {
      this.mediaMusicGain.gain.setValueAtTime(this.computeMediaMusicGain(), this.ctx.currentTime);
    }
  }

  /**
   * Route un element HTMLAudioElement dans le graphe Web Audio.
   * Indispensable sur iOS : le volume d'un media HTML y est en lecture seule.
   */
  private connectMediaElement(el: HTMLAudioElement, kind: 'title' | 'gameplay'): boolean {
    if (!this.ctx || !this.mediaMusicGain) return false;
    if (kind === 'title' && this.titleRouted) return true;
    if (kind === 'gameplay' && this.gameplayRouted) return true;
    try {
      const source = this.ctx.createMediaElementSource(el);
      source.connect(this.mediaMusicGain);
      if (kind === 'title') this.titleRouted = true;
      else this.gameplayRouted = true;
      el.volume = 1;
      el.muted = false;
      return true;
    } catch {
      return false;
    }
  }

  /** Route le clip d'intro via son propre gain (atténué) puis le bus musique. */
  private connectIntroClip(el: HTMLAudioElement): boolean {
    if (!this.ctx || !this.mediaMusicGain || !this.introClipGain) return false;
    if (this.introClipRouted) return true;
    try {
      const source = this.ctx.createMediaElementSource(el);
      source.connect(this.introClipGain);
      this.introClipRouted = true;
      el.volume = 1;
      el.muted = false;
      return true;
    } catch {
      return false;
    }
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

      // Bus des musiques MP3 : GainNode dedie relie directement a la sortie.
      // (Le compresseur est reserve aux SFX ; sur iOS el.volume est en lecture seule.)
      this.mediaMusicGain = this.ctx.createGain();
      this.mediaMusicGain.gain.setValueAtTime(this.computeMediaMusicGain(), this.ctx.currentTime);
      this.mediaMusicGain.connect(this.ctx.destination);
      // Gain attenue du clip d'intro (knafouf.mp3), branche sur le bus musique.
      this.introClipGain = this.ctx.createGain();
      this.introClipGain.gain.setValueAtTime(INTRO_CLIP_TRIM, this.ctx.currentTime);
      this.introClipGain.connect(this.mediaMusicGain);
      if (this.titleAudio) this.connectMediaElement(this.titleAudio, 'title');
      if (this.gameplayAudio) this.connectMediaElement(this.gameplayAudio, 'gameplay');
      if (this.introClipAudio) this.connectIntroClip(this.introClipAudio);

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
    // Pistes routees dans Web Audio : le gain est pilote par mediaMusicGain.
    this.applyMediaGain();
    if (this.titleAudio && !this.titleRouted) {
      this.titleAudio.volume = musicVolume;
      this.titleAudio.muted = this.muted || musicVolume <= 0.001;
    }
    if (this.gameplayAudio && !this.gameplayRouted) {
      this.gameplayAudio.volume = musicVolume;
      this.gameplayAudio.muted = this.muted || musicVolume <= 0.001;
    }
    if (this.introClipAudio && !this.introClipRouted) {
      this.introClipAudio.volume = musicVolume * INTRO_CLIP_TRIM;
      this.introClipAudio.muted = this.muted || musicVolume <= 0.001;
    }
    // Reprend la lecture apres une reactivation du son.
    this.resumeActivePlayback();
  }

  private resumeActivePlayback(): void {
    // Aucune reprise pendant un fondu de fin de partie (sinon un clic relancerait le clip terminé).
    if (this.mediaFadeTimer !== null) return;
    if (this.introActive) {
      const el = this.introClipAudio;
      if (el && el.paused && !this.gameplayMusicPaused && !this.muted) {
        this.applyMediaGain();
        this.playElement(el, this.introClipRouted);
      }
      return;
    }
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
      this.connectMediaElement(el, 'title');
    }
    return this.titleAudio;
  }

  private playElement(el: HTMLAudioElement, routed: boolean): Promise<void> | null {
    if (routed) {
      el.volume = 1;
      el.muted = false;
    } else {
      const trim = el === this.introClipAudio ? INTRO_CLIP_TRIM : 1;
      const volume = this.computeHtmlMusicVolume() * trim;
      el.volume = volume;
      el.muted = this.muted || volume <= 0.001;
    }
    const p = el.play();
    if (p && typeof p.then === 'function') {
      p.catch(() => {});
      return p;
    }
    return null;
  }

  public startTitleAudio(forceRestart = false): void {
    if (this.introActive) return;
    const el = this.ensureTitleAudio();
    if (!el) return;
    this.titleAudioWanted = true;
    if (forceRestart) {
      el.currentTime = 0;
    }
    if (this.muted) {
      if (!this.titleRouted) el.muted = true;
      return;
    }
    if (!forceRestart && !el.paused) return;
    this.applyMediaGain();
    this.playElement(el, this.titleRouted);
  }

  public tryResumePendingTitleAudio(): void {
    if (!this.titleAudioWanted || this.muted) return;
    const el = this.titleAudio;
    if (el && el.paused) this.startTitleAudio(false);
  }

  public tryResumePendingAudio(): void {
    this.tryResumePendingTitleAudio();
    this.resumeActivePlayback();
  }

  public stopTitleAudio(): void {
    this.titleAudioWanted = false;
    if (this.titleAudio) {
      this.titleAudio.pause();
      this.titleAudio.currentTime = 0;
      if (!this.titleRouted) this.titleAudio.volume = this.computeHtmlMusicVolume();
    }
  }

  private ensureIntroClipAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined') return null;
    if (!this.introClipAudio) {
      const el = new Audio(INTRO_CLIP_URL);
      el.preload = 'auto';
      el.loop = false;
      el.addEventListener('ended', this.onIntroClipEnded);
      this.introClipAudio = el;
      this.connectIntroClip(el);
    }
    return this.introClipAudio;
  }

  private onIntroClipEnded = (): void => {
    if (!this.introActive || this.mediaFadeTimer !== null) return;
    // Fin du clip d'intro : l'OST du niveau enchaîne.
    this.startGameplayTrack(this.activeTrackIndex);
  };

  private ensureGameplayAudio(trackIndex: number): HTMLAudioElement | null {
    if (typeof window === 'undefined') return null;
    const track = GAMEPLAY_TRACKS[trackIndex];
    if (!track) return null;
    if (!this.gameplayAudio) {
      const el = new Audio();
      el.preload = 'auto';
      el.loop = true;
      this.gameplayAudio = el;
      this.connectMediaElement(el, 'gameplay');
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
    if (!el.paused) {
      // Lecture deja en cours (ex. fondu annule par un changement de piste) : on restaure le volume.
      if (this.gameplayRouted) this.applyMediaGain();
      else el.volume = volume;
      return;
    }
    this.applyMediaGain();
    this.playElement(el, this.gameplayRouted);
  }

  private cancelIntroFallback(): void {
    if (this.introClipFallbackTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.introClipFallbackTimer);
    }
    this.introClipFallbackTimer = null;
  }

  private cancelMediaFade(): void {
    if (this.mediaFadeTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.mediaFadeTimer);
    }
    this.mediaFadeTimer = null;
  }

  private activeMusicElement(): HTMLAudioElement | null {
    return this.introActive ? this.introClipAudio : this.gameplayAudio;
  }

  private isActiveMusicRouted(): boolean {
    return this.introActive ? this.introClipRouted : this.gameplayRouted;
  }

  /**
   * Lance la musique d'un niveau. Si withIntroClip est vrai (clic sur JOUER / LANCER),
   * le clip d'intro knafouf.mp3 demarre immediatement ; l'OST du niveau enchaine a sa fin.
   */
  public startRunMusic(levelId: number, withIntroClip = false): MusicTrackDefinition {
    const index = ((levelId - 1) % GAMEPLAY_TRACKS.length + GAMEPLAY_TRACKS.length) % GAMEPLAY_TRACKS.length;
    this.activeTrackIndex = index;
    if (!withIntroClip) {
      this.startGameplayTrack(index);
      return GAMEPLAY_TRACKS[index];
    }
    this.stopGameplayMusic();
    const el = this.ensureIntroClipAudio();
    if (!el || typeof window === 'undefined') {
      this.startGameplayTrack(index);
      return GAMEPLAY_TRACKS[index];
    }
    this.titleAudioWanted = false;
    this.introActive = true;
    this.mediaFadeFactor = 1;
    this.applyMediaGain();
    try {
      el.currentTime = 0;
    } catch {
      // Media pas encore charge : la lecture demarre au debut.
    }
    const p = this.playElement(el, this.introClipRouted);
    if (p) {
      p.catch(() => {
        if (this.introActive && this.introClipAudio === el) {
          this.startGameplayTrack(index);
        }
      });
    }
    this.cancelIntroFallback();
    this.introClipFallbackTimer = window.setTimeout(() => {
      this.introClipFallbackTimer = null;
      if (this.introActive && this.mediaFadeTimer === null) {
        this.startGameplayTrack(index);
      }
    }, INTRO_CLIP_FALLBACK_MS);
    return GAMEPLAY_TRACKS[index];
  }

  /** Coupe la musique active (OST ou clip d'intro) en fondu descendant, sans arret sec. */
  public fadeOutGameplayMusic(durationMs = 1400): void {
    this.cancelIntroFallback();
    this.cancelMediaFade();
    const el = this.activeMusicElement();
    const routed = this.isActiveMusicRouted();
    const trim = this.introActive ? INTRO_CLIP_TRIM : 1;
    if (!el || el.paused || typeof window === 'undefined') {
      this.stopGameplayMusic();
      return;
    }
    this.gameplayMusicWanted = false;
    this.gameplayMusicPaused = false;
    const startedAt = Date.now();
    const duration = Math.max(1, durationMs);
    this.mediaFadeTimer = window.setInterval(() => {
      const current = this.activeMusicElement();
      if (!current) {
        this.cancelMediaFade();
        return;
      }
      const progress = Math.min(1, (Date.now() - startedAt) / duration);
      this.mediaFadeFactor = (1 - progress) * (1 - progress);
      this.applyMediaGain();
      if (!routed) {
        current.volume = Math.max(0, Math.min(1, this.computeHtmlMusicVolume() * trim * this.mediaFadeFactor));
      }
      if (progress >= 1) {
        this.cancelMediaFade();
        current.pause();
        current.currentTime = 0;
        if (!routed) current.volume = this.computeHtmlMusicVolume() * trim;
        this.introActive = false;
        this.mediaFadeFactor = 1;
        this.applyMediaGain();
      }
    }, 30);
  }

  private startGameplayTrack(trackIndex: number): void {
    const wasIntro = this.introActive;
    this.cancelIntroFallback();
    this.cancelMediaFade();
    this.introActive = false;
    if (wasIntro && this.introClipAudio) {
      // Changement de piste ou fin du clip d'intro : knafouf.mp3 laisse la place a l'OST.
      this.introClipAudio.pause();
      this.introClipAudio.currentTime = 0;
      if (!this.introClipRouted) {
        this.introClipAudio.volume = this.computeHtmlMusicVolume() * INTRO_CLIP_TRIM;
      }
    }
    this.mediaFadeFactor = 1;
    this.gameplayMusicWanted = true;
    this.gameplayMusicPaused = false;
    const el = this.ensureGameplayAudio(trackIndex);
    if (!el) return;
    this.applyMediaGain();
    try {
      el.currentTime = 0;
    } catch {
      // Media pas encore charge : la lecture demarre au debut.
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
    if (this.introActive) return INTRO_CLIP_NAME;
    return GAMEPLAY_TRACKS[this.activeTrackIndex]?.name ?? GAMEPLAY_TRACKS[0].name;
  }

  public setGameplayMusicPaused(paused: boolean): void {
    this.gameplayMusicPaused = paused;
    const el = this.activeMusicElement();
    if (!el) return;
    if (paused) {
      el.pause();
      return;
    }
    if (this.introActive) {
      this.applyMediaGain();
      this.playElement(el, this.introClipRouted);
    } else {
      this.playGameplayAudio();
    }
  }

  public stopGameplayMusic(): void {
    this.cancelIntroFallback();
    this.cancelMediaFade();
    this.gameplayMusicWanted = false;
    this.gameplayMusicPaused = false;
    this.introActive = false;
    this.mediaFadeFactor = 1;
    this.applyMediaGain();
    if (this.gameplayAudio) {
      this.gameplayAudio.pause();
      this.gameplayAudio.currentTime = 0;
      if (!this.gameplayRouted) this.gameplayAudio.volume = this.computeHtmlMusicVolume();
    }
    if (this.introClipAudio) {
      this.introClipAudio.pause();
      this.introClipAudio.currentTime = 0;
      if (!this.introClipRouted) {
        this.introClipAudio.volume = this.computeHtmlMusicVolume() * INTRO_CLIP_TRIM;
      }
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

  /** Petite fanfare jouée quand une quête ReconCOIN est validée en pleine partie. */
  public playQuestCompleteFanfare(): void {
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

  /**
   * Fanfare de victoire épique (~6 s) : roulement de taikos, appel de cuivres,
   * thème héroïque en do majeur, crash de cymbales et accord final prolongé.
   */
  public playVictoryFanfare(): void {
    if (!this.ready() || !this.ctx) return;
    const ctx = this.ctx;
    const out = this.output;
    const t0 = ctx.currentTime + 0.03;

    const taiko = (at: number, vol = 0.5, pitch = 1) => {
      if (!ctx) return;
      const t = t0 + at;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(150 * pitch, t);
      osc.frequency.exponentialRampToValueAtTime(38 * pitch, t + 0.16);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.28);
      if (this.noiseBuffer) {
        const skin = ctx.createBufferSource();
        skin.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(520, t);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(vol * 0.35, t);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
        skin.connect(bp);
        bp.connect(ng);
        ng.connect(out);
        skin.start(t, Math.random() * 0.2, 0.1);
      }
    };

    const crash = (at: number, vol = 0.3, decay = 1.6) => {
      if (!ctx || !this.noiseBuffer) return;
      const t = t0 + at;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(5200, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      src.connect(hp);
      hp.connect(g);
      g.connect(out);
      src.start(t);
      src.stop(t + decay + 0.05);
    };

    const brass = (freq: number, at: number, dur: number, vol = 0.26) => {
      if (!ctx) return;
      const t = t0 + at;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.setValueAtTime(1.1, t);
      filter.frequency.setValueAtTime(720, t);
      filter.frequency.exponentialRampToValueAtTime(3600, t + 0.05);
      filter.frequency.exponentialRampToValueAtTime(1900, t + Math.max(0.12, dur * 0.85));
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.022);
      g.gain.setValueAtTime(vol * 0.88, t + Math.max(0.05, dur * 0.7));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      [0.996, 1.005, 0.5].forEach((ratio, idx) => {
        if (!ctx) return;
        const osc = ctx.createOscillator();
        osc.type = idx === 2 ? 'triangle' : 'sawtooth';
        osc.frequency.setValueAtTime(freq * ratio, t);
        osc.connect(filter);
        osc.start(t);
        osc.stop(t + dur + 0.03);
      });
      filter.connect(g);
      g.connect(out);
    };

    const bass = (freq: number, at: number, dur: number, vol = 0.34) => {
      if (!ctx) return;
      const t = t0 + at;
      const osc = ctx.createOscillator();
      const sub = ctx.createOscillator();
      const g = ctx.createGain();
      const lp = ctx.createBiquadFilter();
      osc.type = 'sawtooth';
      sub.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      sub.frequency.setValueAtTime(freq, t);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(420, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(lp);
      lp.connect(g);
      sub.connect(g);
      g.connect(out);
      osc.start(t);
      sub.start(t);
      osc.stop(t + dur + 0.03);
      sub.stop(t + dur + 0.03);
    };

    const bell = (freq: number, at: number, vol = 0.1, dur = 0.5) => {
      if (!ctx) return;
      const t = t0 + at;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    };

    // 1) Montée : roulement de taikos et appel de cuivres
    taiko(0.0, 0.46, 0.85);
    taiko(0.14, 0.3, 0.95);
    taiko(0.26, 0.36, 1.0);
    taiko(0.38, 0.42, 1.05);
    taiko(0.48, 0.48, 1.1);
    taiko(0.56, 0.54, 1.12);
    taiko(0.64, 0.6, 1.15);
    taiko(0.71, 0.68, 1.18);
    brass(392.0, 0.0, 0.18, 0.18);
    brass(523.25, 0.16, 0.18, 0.2);
    brass(659.25, 0.32, 0.18, 0.22);
    brass(783.99, 0.48, 0.34, 0.26);

    // 2) Thème héroïque (do majeur) : cuivres, basses et taikos
    const beat = 0.36;
    const b0 = 0.86;
    crash(b0, 0.22, 1.5);
    taiko(b0, 0.66, 0.9);
    bass(130.81, b0, beat * 1.9, 0.34);
    // C : E5 - G5 - C6
    brass(659.25, b0, beat * 0.8, 0.27);
    brass(783.99, b0 + beat, beat * 0.8, 0.28);
    brass(1046.5, b0 + beat * 2, beat * 1.9, 0.31);
    brass(783.99, b0 + beat * 2, beat * 1.9, 0.16);
    taiko(b0 + beat * 2, 0.62, 0.96);
    // F : accord F (F4 A4 C5) sous le C6 tenu
    bass(174.61, b0 + beat * 2, beat * 1.9, 0.32);
    brass(349.23, b0 + beat * 2, beat * 1.9, 0.13);
    brass(440.0, b0 + beat * 2, beat * 1.9, 0.13);
    brass(523.25, b0 + beat * 2, beat * 1.9, 0.13);
    // G : A5 - B5 - C6 (montée vers la finale)
    bass(196.0, b0 + beat * 4, beat * 3.6, 0.33);
    brass(392.0, b0 + beat * 4, beat * 1.8, 0.14);
    brass(493.88, b0 + beat * 4, beat * 1.8, 0.14);
    brass(587.33, b0 + beat * 4, beat * 1.8, 0.14);
    taiko(b0 + beat * 4, 0.58, 0.92);
    brass(880.0, b0 + beat * 4, beat * 0.8, 0.27);
    brass(987.77, b0 + beat * 5, beat * 0.8, 0.29);
    brass(1046.5, b0 + beat * 6, beat * 0.8, 0.31);
    taiko(b0 + beat * 6, 0.6, 0.98);

    // 3) Apothéose finale : accord de do majeur tenu + crash + timbales + cloches
    const fin = b0 + beat * 7;
    crash(fin, 0.36, 2.6);
    taiko(fin, 0.9, 0.8);
    taiko(fin + 0.07, 0.55, 0.9);
    taiko(fin + 0.14, 0.62, 0.95);
    taiko(fin + 0.21, 0.7, 1.0);
    bass(65.41, fin, 2.3, 0.36);
    bass(130.81, fin, 2.1, 0.26);
    brass(523.25, fin, 1.9, 0.2);
    brass(659.25, fin, 1.9, 0.2);
    brass(783.99, fin, 1.9, 0.22);
    brass(1046.5, fin, 1.9, 0.32);
    brass(261.63, fin, 1.7, 0.14);
    brass(392.0, fin, 1.7, 0.14);
    // Étincelles cristallines
    bell(1046.5, fin + 0.22, 0.09, 0.6);
    bell(1318.51, fin + 0.34, 0.09, 0.6);
    bell(1567.98, fin + 0.46, 0.1, 0.65);
    bell(2093.0, fin + 0.58, 0.11, 0.8);
    bell(1318.51, fin + 0.78, 0.07, 0.6);
    bell(1567.98, fin + 0.9, 0.07, 0.65);
    bell(2093.0, fin + 1.02, 0.09, 0.9);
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
