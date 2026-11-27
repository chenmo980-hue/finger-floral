/**
 * Procedural Web Audio synthesizer for tactile nail salon sound effects
 * AND three atmospheric light-music background themes (樱花林间 / 静谧午后 / 沙龙派对).
 * Zero external audio dependencies; unlocks cleanly on first user interaction.
 */

export type BgmTrackId = 'sakura-grove' | 'serene-afternoon' | 'salon-party';

export interface BgmTrackMeta {
  id: BgmTrackId;
  name: string;
  subtitle: string;
  tempoLabel: string;
  instrumentsLabel: string;
  bpm: number;
}

export const BGM_TRACKS: BgmTrackMeta[] = [
  {
    id: 'sakura-grove',
    name: '樱花林间',
    subtitle: '风铃竖琴与暖弦铺底，春日窗畔轻风拂面',
    tempoLabel: '76 BPM',
    instrumentsLabel: '八音盒 · 竖琴 · 暖弦',
    bpm: 76,
  },
  {
    id: 'serene-afternoon',
    name: '静谧午后',
    subtitle: '慵懒暖调电钢七和弦，适合沉浸细绘美甲',
    tempoLabel: '66 BPM',
    instrumentsLabel: '暖电钢 · 柔贝斯 · 轻沙锤',
    bpm: 66,
  },
  {
    id: 'salon-party',
    name: '沙龙派对',
    subtitle: '轻快法式波萨诺瓦律动，点亮欢愉沙龙氛围',
    tempoLabel: '108 BPM',
    instrumentsLabel: '马林巴 · 尼龙弦 · 轻爵士鼓',
    bpm: 108,
  },
];

const AUDIO_PREFS_KEY = 'nail_atelier_audio_prefs_v1';

interface StoredAudioPrefs {
  muted?: boolean;
  bgmEnabled?: boolean;
  bgmTrack?: BgmTrackId;
  bgmVolume?: number;
}

function loadAudioPrefs(): StoredAudioPrefs {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(AUDIO_PREFS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as StoredAudioPrefs;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function persistAudioPrefs(prefs: StoredAudioPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AUDIO_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

/** MIDI note number -> frequency in Hz */
function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

class SalonAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private lastBrushTime = 0;
  private noiseBuffer: AudioBuffer | null = null;

  // Background Music state & bus
  private bgmEnabled = true;
  private bgmTrack: BgmTrackId = 'sakura-grove';
  private bgmVolume = 0.55;
  private bgmMasterGain: GainNode | null = null;
  private bgmFilter: BiquadFilterNode | null = null;
  private bgmSchedulerId: number | null = null;
  private bgmNextNoteTime = 0;
  private bgmStep = 0;
  private bgmPlaying = false;

  constructor() {
    const prefs = loadAudioPrefs();
    if (typeof prefs.muted === 'boolean') this.muted = prefs.muted;
    if (typeof prefs.bgmEnabled === 'boolean') this.bgmEnabled = prefs.bgmEnabled;
    if (
      prefs.bgmTrack === 'sakura-grove' ||
      prefs.bgmTrack === 'serene-afternoon' ||
      prefs.bgmTrack === 'salon-party'
    ) {
      this.bgmTrack = prefs.bgmTrack;
    }
    if (typeof prefs.bgmVolume === 'number' && !Number.isNaN(prefs.bgmVolume)) {
      this.bgmVolume = Math.max(0, Math.min(1, prefs.bgmVolume));
    }
  }

  private savePrefs(): void {
    persistAudioPrefs({
      muted: this.muted,
      bgmEnabled: this.bgmEnabled,
      bgmTrack: this.bgmTrack,
      bgmVolume: this.bgmVolume,
    });
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(val: boolean): void {
    this.muted = val;
    this.savePrefs();
    this.syncBgmGain();
    if (this.muted) {
      this.stopBgmScheduler();
    } else if (this.bgmEnabled && this.ctx) {
      this.startBgmScheduler();
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    if (!this.muted) {
      this.playClick();
      if (this.bgmEnabled) {
        this.ensureBgmRunning();
      }
    }
    return this.muted;
  }

  public getBgmTrack(): BgmTrackId {
    return this.bgmTrack;
  }

  public isBgmEnabled(): boolean {
    return this.bgmEnabled;
  }

  public getBgmVolume(): number {
    return this.bgmVolume;
  }

  public setBgmTrack(track: BgmTrackId): void {
    const changed = this.bgmTrack !== track;
    this.bgmTrack = track;
    this.bgmEnabled = true;
    if (this.muted) {
      this.muted = false;
    }
    this.savePrefs();

    const ctx = this.ensureContext(true);
    if (!ctx) return;
    this.ensureBgmBus(ctx);

    if (changed) {
      // Soft crossfade dip & restart phrase cleanly on bar 1
      this.bgmStep = 0;
      this.bgmNextNoteTime = ctx.currentTime + 0.08;
      if (this.bgmMasterGain) {
        const now = ctx.currentTime;
        this.bgmMasterGain.gain.cancelScheduledValues(now);
        this.bgmMasterGain.gain.setTargetAtTime(0.001, now, 0.04);
        this.bgmMasterGain.gain.setTargetAtTime(this.effectiveBgmGain(), now + 0.09, 0.16);
      }
    }
    this.startBgmScheduler();
  }

  public setBgmEnabled(enabled: boolean): void {
    this.bgmEnabled = enabled;
    this.savePrefs();
    if (!enabled) {
      if (this.bgmMasterGain && this.ctx) {
        this.bgmMasterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.08);
      }
      this.stopBgmScheduler();
    } else if (!this.muted) {
      this.ensureBgmRunning();
    }
  }

  public setBgmVolume(vol: number): void {
    this.bgmVolume = Math.max(0, Math.min(1, vol));
    this.savePrefs();
    this.syncBgmGain();
  }

  /** Call on user gestures (e.g., entering the salon or clicking settings) to unlock & start BGM */
  public ensureBgmRunning(): void {
    if (this.muted || !this.bgmEnabled) return;
    const ctx = this.ensureContext(true);
    if (!ctx) return;
    this.ensureBgmBus(ctx);
    this.syncBgmGain();
    this.startBgmScheduler();
  }

  private effectiveBgmGain(): number {
    if (this.muted || !this.bgmEnabled) return 0.0001;
    // Keep BGM comfortably tucked beneath brush & chime SFX
    return Math.max(0.0001, this.bgmVolume * 0.34);
  }

  private syncBgmGain(): void {
    if (!this.bgmMasterGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.bgmMasterGain.gain.setTargetAtTime(this.effectiveBgmGain(), now, 0.09);
  }

  private ensureContext(allowWhenUnmutedOnly = false): AudioContext | null {
    if (this.muted && !allowWhenUnmutedOnly) return null;
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 0.4);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.015) * 0.65;
      }
      this.noiseBuffer = buffer;
    }
    return this.ctx;
  }

  private ensureBgmBus(ctx: AudioContext): void {
    if (this.bgmMasterGain && this.bgmFilter) return;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);

    // Warm salon acoustic low-pass filter so synth tones sound silky, never harsh
    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(2800, ctx.currentTime);
    lpf.Q.setValueAtTime(0.6, ctx.currentTime);

    // Gentle spatial room echo (single lush delay feedback loop)
    const delay = ctx.createDelay(0.6);
    delay.delayTime.setValueAtTime(0.28, ctx.currentTime);

    const feedback = ctx.createGain();
    feedback.gain.setValueAtTime(0.24, ctx.currentTime);

    const wetFilter = ctx.createBiquadFilter();
    wetFilter.type = 'lowpass';
    wetFilter.frequency.setValueAtTime(1650, ctx.currentTime);

    const wetGain = ctx.createGain();
    wetGain.gain.setValueAtTime(0.28, ctx.currentTime);

    // Dry path
    lpf.connect(master);
    // Wet ambient shimmer path
    lpf.connect(delay);
    delay.connect(wetFilter);
    wetFilter.connect(feedback);
    feedback.connect(delay);
    wetFilter.connect(wetGain);
    wetGain.connect(master);

    master.connect(ctx.destination);
    this.bgmMasterGain = master;
    this.bgmFilter = lpf;
  }

  private startBgmScheduler(): void {
    if (this.bgmPlaying || !this.ctx || this.muted || !this.bgmEnabled) return;
    this.bgmPlaying = true;
    this.bgmNextNoteTime = Math.max(this.bgmNextNoteTime, this.ctx.currentTime + 0.06);
    this.syncBgmGain();

    const lookaheadMs = 75;
    const scheduleAheadSec = 0.22;

    this.bgmSchedulerId = window.setInterval(() => {
      if (!this.ctx || this.muted || !this.bgmEnabled || !this.bgmFilter) {
        this.stopBgmScheduler();
        return;
      }
      if (this.ctx.state !== 'running') return;

      // Catch up cleanly if tab was backgrounded
      if (this.bgmNextNoteTime < this.ctx.currentTime - 0.5) {
        this.bgmNextNoteTime = this.ctx.currentTime + 0.05;
      }

      while (this.bgmNextNoteTime < this.ctx.currentTime + scheduleAheadSec) {
        this.scheduleBgmStep(this.ctx, this.bgmFilter, this.bgmStep, this.bgmNextNoteTime);
        const stepDur = this.getStepDurationSeconds();
        this.bgmNextNoteTime += stepDur;
        this.bgmStep = (this.bgmStep + 1) % 64;
      }
    }, lookaheadMs);
  }

  private stopBgmScheduler(): void {
    this.bgmPlaying = false;
    if (this.bgmSchedulerId !== null) {
      window.clearInterval(this.bgmSchedulerId);
      this.bgmSchedulerId = null;
    }
  }

  private getStepDurationSeconds(): number {
    // 1 step = 1 eighth note (half beat)
    if (this.bgmTrack === 'sakura-grove') return 60 / 76 / 2;
    if (this.bgmTrack === 'serene-afternoon') return 60 / 66 / 2;
    return 60 / 108 / 2;
  }

  /** Helper: play a warm melodic/harmonic voice into the BGM bus */
  private playBgmVoice(
    ctx: AudioContext,
    dest: AudioNode,
    midi: number,
    time: number,
    duration: number,
    velocity: number,
    type: OscillatorType,
    attack = 0.025,
    detuneCents = 0
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(midiToFreq(midi), time);
    if (detuneCents !== 0) {
      osc.detune.setValueAtTime(detuneCents, time);
    }
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(velocity, time + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(time);
    osc.stop(time + duration + 0.03);
  }

  /** Helper: soft brushed shaker/rim percussion for subtle rhythmic warmth */
  private playBgmBrushHit(
    ctx: AudioContext,
    dest: AudioNode,
    time: number,
    volume: number,
    freq: number,
    dur = 0.055
  ): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, time);
    filter.Q.setValueAtTime(1.8, time);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(time, Math.random() * 0.15, dur + 0.01);
  }

  private scheduleBgmStep(
    ctx: AudioContext,
    dest: AudioNode,
    step: number,
    time: number
  ): void {
    if (this.bgmTrack === 'sakura-grove') {
      this.scheduleSakuraGrove(ctx, dest, step, time);
    } else if (this.bgmTrack === 'serene-afternoon') {
      this.scheduleSereneAfternoon(ctx, dest, step, time);
    } else {
      this.scheduleSalonParty(ctx, dest, step, time);
    }
  }

  /**
   * Theme 1: 樱花林间 (Sakura Grove) — 76 BPM, D major pentatonic add9
   * Floating harp arpeggios, warm spring pad, and delicate wind-chime bell sparkles.
   */
  private scheduleSakuraGrove(
    ctx: AudioContext,
    dest: AudioNode,
    step: number,
    time: number
  ): void {
    const bar = Math.floor(step / 8) % 8; // 8-bar poetic phrase (64 eighth-notes)
    const beatInBar = step % 8;

    // 8-bar progression: Dmaj9 - Bm7 - Gmaj9 - Asus4 - Dmaj9 - F#m7 - Gmaj9 - A6
    const chords: number[][] = [
      [50, 57, 61, 66], // Dmaj9
      [47, 54, 57, 62], // Bm7
      [43, 50, 54, 59], // Gmaj9
      [45, 52, 57, 62], // Asus4
      [50, 57, 61, 66], // Dmaj9
      [42, 49, 52, 57], // F#m7
      [43, 50, 54, 59], // Gmaj9
      [45, 52, 57, 61], // A6
    ];

    const chord = chords[bar];

    // Warm silky sustained pad at the start of each bar
    if (beatInBar === 0) {
      chord.forEach((n, idx) => {
        this.playBgmVoice(
          ctx,
          dest,
          n,
          time + idx * 0.03,
          3.2,
          idx === 0 ? 0.11 : 0.065,
          'sine',
          0.35,
          idx % 2 === 0 ? -4 : 4
        );
      });
    }

    // Flowing harp arpeggio pattern across 8 eighth notes
    const arpIdx = [0, 1, 2, 3, 2, 1, 3, 2][beatInBar];
    const arpNote = chord[arpIdx] + (beatInBar >= 4 ? 12 : 0);
    if (beatInBar !== 5) {
      this.playBgmVoice(ctx, dest, arpNote, time, 1.35, 0.075, 'triangle', 0.015);
    }

    // Poetic sakura bell melody (celesta/music-box overtones)
    const melodyMap: Record<number, number> = {
      0: 78, // F#5
      2: 81, // A5
      4: 76, // E5
      6: 74, // D5
      8: 78,
      11: 74,
      14: 71, // B4
      16: 74,
      18: 76,
      20: 78,
      24: 76,
      28: 73, // C#5
      32: 78,
      34: 81,
      36: 86, // D6
      38: 81,
      40: 78,
      44: 76,
      48: 74,
      50: 76,
      52: 78,
      56: 76,
      60: 74,
    };
    const mel = melodyMap[step];
    if (mel !== undefined) {
      this.playBgmVoice(ctx, dest, mel, time, 1.8, 0.085, 'sine', 0.01);
      // Soft bell harmonic shimmer an octave up
      this.playBgmVoice(ctx, dest, mel + 12, time + 0.008, 0.75, 0.022, 'sine', 0.008);
    }
  }

  /**
   * Theme 2: 静谧午后 (Serene Afternoon) — 66 BPM, F major 9 Lo-Fi Café Piano
   * Warm Rhodes-like electric piano voicings, mellow deep bass, and soft brushed pulse.
   */
  private scheduleSereneAfternoon(
    ctx: AudioContext,
    dest: AudioNode,
    step: number,
    time: number
  ): void {
    const bar = Math.floor(step / 8) % 8;
    const beatInBar = step % 8;
    // Slight cozy Lo-Fi swing on off-beat eighth notes
    const swingOffset = beatInBar % 2 === 1 ? 0.028 : 0;
    const t = time + swingOffset;

    // Fmaj9 - Dm9 - Gm9 - C13 - Am7 - Dm9 - Bbmaj9 - C9sus4
    const chords: number[][] = [
      [53, 57, 60, 64, 67], // Fmaj9
      [50, 53, 57, 60, 64], // Dm9
      [55, 58, 62, 65, 69], // Gm9
      [48, 55, 58, 62, 64], // C9
      [57, 60, 64, 67, 71], // Am9
      [50, 57, 60, 64, 67], // Dm11
      [46, 53, 57, 60, 62], // Bbmaj9
      [48, 53, 55, 58, 62], // C9sus4
    ];
    const roots = [41, 38, 43, 36, 45, 38, 46, 36];
    const chord = chords[bar];
    const root = roots[bar];

    // Rhodes electric piano gentle rolled chord on beat 1 & syncopated beat 3.5
    if (beatInBar === 0 || beatInBar === 5) {
      const vel = beatInBar === 0 ? 0.072 : 0.048;
      const dur = beatInBar === 0 ? 2.6 : 1.5;
      chord.forEach((n, idx) => {
        const strum = idx * 0.024;
        this.playBgmVoice(ctx, dest, n, t + strum, dur, vel, 'sine', 0.018);
        // Warm Rhodes tine 2nd harmonic
        this.playBgmVoice(ctx, dest, n + 12, t + strum, 0.35, vel * 0.24, 'triangle', 0.01);
      });
    }

    // Mellow upright bass pulse
    if (beatInBar === 0 || beatInBar === 4) {
      this.playBgmVoice(
        ctx,
        dest,
        beatInBar === 0 ? root : root + 7,
        t,
        1.5,
        0.13,
        'sine',
        0.03
      );
    }

    // Gentle sleepy café lead notes
    const leadMap: Record<number, number> = {
      2: 72, // C5
      3: 74, // D5
      6: 69, // A4
      10: 69,
      12: 72,
      14: 67, // G4
      18: 69,
      20: 70, // Bb4
      22: 69,
      26: 67,
      30: 64, // E4
      34: 72,
      36: 76, // E5
      38: 74,
      42: 72,
      46: 69,
      50: 70,
      52: 69,
      54: 67,
      58: 65, // F4
      62: 67,
    };
    const lead = leadMap[step];
    if (lead !== undefined) {
      this.playBgmVoice(ctx, dest, lead, t, 1.2, 0.068, 'triangle', 0.02);
    }

    // Whisper-soft jazz brush texture on beats 2 & 4
    if (beatInBar === 2 || beatInBar === 6) {
      this.playBgmBrushHit(ctx, dest, t, 0.016, 2600, 0.075);
    }
  }

  /**
   * Theme 3: 沙龙派对 (Salon Party) — 108 BPM, C major chic Parisian Bossa-Nova Lounge
   * Crisp marimba/nylon syncopation, lively bassline, playful sparkle melody, and light rim groove.
   */
  private scheduleSalonParty(
    ctx: AudioContext,
    dest: AudioNode,
    step: number,
    time: number
  ): void {
    const bar = Math.floor(step / 8) % 8;
    const beatInBar = step % 8;

    // Cmaj7 - Am9 - Dm9 - G13 - Em7 - A7b9-soft(A7) - Dm9 - G9
    const chords: number[][] = [
      [60, 64, 67, 71], // Cmaj7
      [57, 60, 64, 67], // Am7
      [53, 57, 60, 64], // Dm9
      [55, 59, 62, 65], // G7
      [59, 62, 67, 71], // Em7
      [57, 61, 64, 67], // A7
      [53, 57, 60, 64], // Dm9
      [55, 59, 62, 69], // G9
    ];
    const roots = [48, 45, 50, 43, 52, 45, 50, 43];
    const chord = chords[bar];
    const root = roots[bar];

    // Classic bossa-nova syncopated comping rhythm: beats 0, 3, 6
    if (beatInBar === 0 || beatInBar === 3 || beatInBar === 6) {
      const dur = beatInBar === 3 ? 0.42 : 0.28;
      chord.forEach((n, idx) => {
        this.playBgmVoice(ctx, dest, n, time + idx * 0.012, dur, 0.055, 'triangle', 0.01);
      });
    }

    // Bouncy bossa bass (root on 0, fifth on 3 & 4, octave lift on 7)
    if (beatInBar === 0) {
      this.playBgmVoice(ctx, dest, root, time, 0.55, 0.13, 'sine', 0.012);
    } else if (beatInBar === 3 || beatInBar === 4) {
      this.playBgmVoice(ctx, dest, root + 7, time, 0.38, 0.1, 'sine', 0.012);
    } else if (beatInBar === 7) {
      this.playBgmVoice(ctx, dest, root + 5, time, 0.24, 0.08, 'sine', 0.01);
    }

    // Chic marimba / boutique lounge melody
    const partyMel: Record<number, number> = {
      0: 76, // E5
      2: 79, // G5
      3: 81, // A5
      5: 79,
      8: 76,
      10: 74, // D5
      12: 72, // C5
      16: 74,
      18: 77, // F5
      19: 79,
      21: 77,
      24: 74,
      26: 76,
      28: 79,
      32: 83, // B5
      34: 81,
      35: 79,
      37: 76,
      40: 79,
      42: 76,
      44: 73, // C#5
      48: 74,
      50: 77,
      52: 81,
      54: 79,
      56: 76,
      58: 74,
      60: 72,
    };
    const m = partyMel[step];
    if (m !== undefined) {
      this.playBgmVoice(ctx, dest, m, time, 0.42, 0.085, 'sine', 0.008);
      this.playBgmVoice(ctx, dest, m + 12, time, 0.14, 0.025, 'triangle', 0.005);
    }

    // Light bossa shaker + soft rim-click groove
    if (beatInBar % 2 === 0) {
      this.playBgmBrushHit(ctx, dest, time, 0.014, 4200, 0.04);
    } else {
      this.playBgmBrushHit(ctx, dest, time, 0.008, 4800, 0.03);
    }
    if (beatInBar === 0 || beatInBar === 3 || beatInBar === 6) {
      // Soft woodblock rim tap
      this.playBgmVoice(ctx, dest, 92, time, 0.035, 0.024, 'triangle', 0.002);
    }
  }

  /** Soft glassy tap when picking colors, tools, or fingers */
  public playClick(pitchMultiplier = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.bgmEnabled && !this.bgmPlaying) {
      this.ensureBgmRunning();
    }
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520 * pitchMultiplier, now);
    osc.frequency.exponentialRampToValueAtTime(780 * pitchMultiplier, now + 0.055);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  /** Gentle ceramic bottle dip sound when selecting a nail polish */
  public playDip(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.06);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  /** Silky soft brush stroke swish modulated by drag speed */
  public playBrushSwish(speedNormalized: number, isRemover = false, isGlitter = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    if (now - this.lastBrushTime < 0.065) return;
    this.lastBrushTime = now;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const clamped = Math.min(1, Math.max(0.15, speedNormalized));
    filter.frequency.setValueAtTime(
      isRemover ? 1350 + clamped * 600 : isGlitter ? 3200 + clamped * 1200 : 1800 + clamped * 900,
      now
    );
    filter.Q.setValueAtTime(isGlitter ? 2.4 : 1.4, now);

    const gain = ctx.createGain();
    const peak = (isRemover ? 0.045 : 0.032) * (0.45 + clamped * 0.7);
    gain.gain.setValueAtTime(0.0005, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.085);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now, Math.random() * 0.15, 0.09);

    if (isGlitter && Math.random() < 0.45) {
      const shimmer = ctx.createOscillator();
      const sGain = ctx.createGain();
      shimmer.type = 'sine';
      shimmer.frequency.setValueAtTime(1600 + Math.random() * 1400, now);
      sGain.gain.setValueAtTime(0.0005, now);
      sGain.gain.linearRampToValueAtTime(0.025, now + 0.01);
      sGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.09);
      shimmer.connect(sGain);
      sGain.connect(ctx.destination);
      shimmer.start(now);
      shimmer.stop(now + 0.1);
    }
  }

  /** Whisper-soft pneumatic cosmetic airbrush mist hiss modulated by density & pressure */
  public playAirbrushMist(intensity: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    if (now - this.lastBrushTime < 0.072) return;
    this.lastBrushTime = now;

    const clamped = Math.min(1, Math.max(0.12, intensity));
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(2100 + clamped * 900, now);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(3400 + clamped * 1400, now);
    bp.Q.setValueAtTime(0.85, now);

    const gain = ctx.createGain();
    const peak = 0.012 + clamped * 0.024;
    gain.gain.setValueAtTime(0.0004, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.024);
    gain.gain.exponentialRampToValueAtTime(0.0004, now + 0.095);

    src.connect(hp);
    hp.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    src.start(now, Math.random() * 0.18, 0.1);
  }

  /** Delicate crystal bell chime when placing a charm or pearl */
  public playCharmPlace(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [1046.5, 1318.5, 1567.98];
    const base = notes[Math.floor(Math.random() * notes.length)];
    [1, 1.5].forEach((mult, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base * mult, now + idx * 0.03);
      gain.gain.setValueAtTime(0.001, now + idx * 0.03);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.075 : 0.045, now + idx * 0.03 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0006, now + idx * 0.03 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.03);
      osc.stop(now + idx * 0.03 + 0.3);
    });
  }

  /** Subtle nail-file trim swish when changing nail shape */
  public playShapeTrim(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.09);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.06, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.13);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  /** Warm UV lamp curing hum + crystalline seal chime */
  public playUvCure(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Gentle warm harmonic pad during 1.4s cure
    [293.66, 440, 587.33].forEach((freq) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0005, now);
      gain.gain.linearRampToValueAtTime(0.032, now + 0.25);
      gain.gain.linearRampToValueAtTime(0.025, now + 1.15);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 1.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 1.5);
    });

    // Completion sparkle chime at 1.3s
    const chimeNotes = [880, 1174.66, 1396.91, 1760];
    chimeNotes.forEach((freq, i) => {
      const t = now + 1.25 + i * 0.06;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0005, t);
      gain.gain.linearRampToValueAtTime(0.055, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0006, t + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  /** Celebratory boutique fanfare on completing an order */
  public playOrderComplete(stars: 1 | 2 | 3): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const melody =
      stars === 3
        ? [523.25, 659.25, 783.99, 1046.5, 1318.51]
        : stars === 2
          ? [523.25, 659.25, 783.99, 1046.5]
          : [440, 523.25, 659.25];

    melody.forEach((freq, i) => {
      const t = now + i * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.08, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }

  /** Crisp brass storefront wind chime when a customer pushes open the French glass door */
  public playWindChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const chimeFreqs = [1318.51, 1567.98, 1975.53, 2349.32, 2637.02];
    chimeFreqs.forEach((freq, idx) => {
      const t = now + idx * 0.075 + Math.random() * 0.015;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0005, t);
      gain.gain.linearRampToValueAtTime(0.052 - idx * 0.006, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0004, t + 0.72);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.76);
    });
  }

  /** Bright sakura coin chime on checkout or upgrade purchase */
  public playCoinChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [987.77, 1318.51, 1760].forEach((freq, idx) => {
      const t = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0008, t);
      gain.gain.linearRampToValueAtTime(0.07, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0006, t + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.35);
    });
  }
}

export const salonAudio = new SalonAudioEngine();
