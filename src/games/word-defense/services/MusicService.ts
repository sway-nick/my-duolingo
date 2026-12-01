import { HostBridge, MapId } from '../types/game.types';

export const BASE_MUSIC_GAIN = 0.16;
const DUCK_MULTIPLIER = 0.25;

type LeadInstrument = 'flute' | 'ocarina' | 'oud' | 'celesta' | 'accordion' | 'marimba';
type ArpInstrument = 'lute' | 'harp' | 'oud_arp' | 'chime' | 'oompah' | 'banjo_chop';
type DrumType = 'folk' | 'water' | 'darbuka' | 'snow' | 'polka' | 'western';
type VoiceKind = LeadInstrument | 'lute' | 'harp' | 'pad' | 'banjo';

export type MusicTrackId = 'meadow' | 'river' | 'canyon' | 'frost';

export interface MusicTrackSpec {
  id: MusicTrackId;
  bpm: number;
  leadInst: LeadInstrument;
  arpInst: ArpInstrument;
  drumType: DrumType;
  chords: readonly (readonly number[])[];
  lead: readonly (readonly [number, number, number])[];
}

function midi(n: number): number {
  return 440 * Math.pow(2, (n - 69) / 12);
}

const N = {
  A2: 45,
  Bb2: 46,
  C3: 48,
  D3: 50,
  Eb3: 51,
  E3: 52,
  F3: 53,
  Fs3: 54,
  G3: 55,
  A3: 57,
  Bb3: 58,
  B3: 59,
  C4: 60,
  Cs4: 61,
  D4: 62,
  Eb4: 63,
  E4: 64,
  F4: 65,
  Fs4: 66,
  G4: 67,
  Gs4: 68,
  A4: 69,
  Bb4: 70,
  B4: 71,
  C5: 72,
  Cs5: 73,
  D5: 74,
  Eb5: 75,
  E5: 76,
  F5: 77,
  Fs5: 78,
  G5: 79,
  Gs5: 80,
  A5: 81,
  Bb5: 82,
  B5: 83,
  C6: 84,
  D6: 86,
  E6: 88,
} as const;

export const MAP_MUSIC_TRACKS: Record<MusicTrackId, MusicTrackSpec> = {
  meadow: {
    id: 'meadow',
    bpm: 112,
    leadInst: 'flute',
    arpInst: 'lute',
    drumType: 'folk',
    chords: [
      [N.G3, N.B3, N.D4, N.G4],
      [N.D3, N.A3, N.D4, N.Fs4],
      [N.E3, N.B3, N.E4, N.G4],
      [N.C3, N.G3, N.C4, N.E4],
      [N.G3, N.B3, N.D4, N.G4],
      [N.E3, N.B3, N.E4, N.G4],
      [N.C3, N.G3, N.D4, N.Fs4],
      [N.G3, N.B3, N.D4, N.G4],
    ],
    lead: [
      [0, N.G4, 2], [2, N.A4, 1], [3, N.B4, 2], [5, N.D5, 3],
      [8, N.E5, 2], [10, N.D5, 2], [12, N.B4, 2], [14, N.A4, 2],
      [16, N.G4, 2], [18, N.B4, 2], [20, N.E5, 3], [23, N.D5, 1],
      [24, N.C5, 2], [26, N.B4, 2], [28, N.A4, 4],
      [32, N.G4, 2], [34, N.B4, 1], [35, N.D5, 2], [37, N.G5, 3],
      [40, N.Fs5, 2], [42, N.E5, 2], [44, N.D5, 2], [46, N.B4, 2],
      [48, N.C5, 2], [50, N.E5, 2], [52, N.D5, 2], [54, N.A4, 2],
      [56, N.B4, 2], [58, N.A4, 2], [60, N.G4, 4],
    ],
  },
  river: {
    id: 'river',
    bpm: 96,
    leadInst: 'ocarina',
    arpInst: 'harp',
    drumType: 'water',
    chords: [
      [N.D3, N.A3, N.D4, N.Fs4, N.A4],
      [N.G3, N.D4, N.G4, N.B4, N.D5],
      [N.E3, N.B3, N.E4, N.Gs4, N.B4],
      [N.A3, N.E4, N.A4, N.Cs5, N.E5],
      [N.B3, N.Fs4, N.B4, N.D5, N.Fs5],
      [N.G3, N.D4, N.G4, N.B4, N.D5],
      [N.E3, N.B3, N.E4, N.G4, N.B4],
      [N.A3, N.E4, N.A4, N.D5, N.Fs5],
    ],
    lead: [
      [0, N.Fs5, 3], [3, N.E5, 1], [4, N.D5, 4],
      [8, N.B4, 2], [10, N.D5, 2], [12, N.G5, 4],
      [16, N.Fs5, 2], [18, N.E5, 2], [20, N.Gs4, 2], [22, N.B4, 2],
      [24, N.A4, 3], [27, N.Cs5, 1], [28, N.E5, 4],
      [32, N.Fs5, 2], [34, N.A5, 2], [36, N.G5, 2], [38, N.Fs5, 2],
      [40, N.D5, 3], [43, N.B4, 1], [44, N.G5, 4],
      [48, N.E5, 2], [50, N.D5, 2], [52, N.B4, 2], [54, N.D5, 2],
      [56, N.E5, 4], [60, N.D5, 4],
    ],
  },
  canyon: {
    id: 'canyon',
    bpm: 142,
    leadInst: 'marimba',
    arpInst: 'banjo_chop',
    drumType: 'western',
    chords: [
      [N.G3, N.D4, N.G4, N.B4, N.D5],
      [N.C4, N.G3, N.E4, N.G4, N.C5],
      [N.G3, N.D4, N.G4, N.B4, N.D5],
      [N.D4, N.A3, N.Fs4, N.A4, N.D5],
      [N.G3, N.D4, N.G4, N.B4, N.D5],
      [N.C4, N.G3, N.E4, N.G4, N.C5],
      [N.D4, N.A3, N.Fs4, N.A4, N.D5],
      [N.G3, N.D4, N.G4, N.B4, N.D5],
    ],
    lead: [
      [0, N.B4, 1], [1, N.D5, 1], [2, N.G5, 2], [4, N.E5, 1], [5, N.D5, 1], [6, N.B4, 2],
      [8, N.C5, 1], [9, N.E5, 1], [10, N.G5, 2], [12, N.E5, 2], [14, N.C5, 2],
      [16, N.D5, 1], [17, N.B4, 1], [18, N.G4, 2], [20, N.B4, 1], [21, N.D5, 1], [22, N.G5, 2],
      [24, N.Fs5, 2], [26, N.E5, 1], [27, N.D5, 1], [28, N.A4, 2], [30, N.D5, 2],
      [32, N.G5, 2], [34, N.G5, 1], [35, N.A5, 1], [36, N.B5, 2], [38, N.G5, 2],
      [40, N.E5, 1], [41, N.G5, 1], [42, N.C6, 2], [44, N.A5, 2], [46, N.G5, 2],
      [48, N.Fs5, 1], [49, N.G5, 1], [50, N.A5, 2], [52, N.Fs5, 1], [53, N.E5, 1], [54, N.D5, 2],
      [56, N.G5, 2], [58, N.D5, 1], [59, N.B4, 1], [60, N.G5, 3], [63, N.D5, 1],
    ],
  },
  frost: {
    id: 'frost',
    bpm: 88,
    leadInst: 'celesta',
    arpInst: 'chime',
    drumType: 'snow',
    chords: [
      [N.A3, N.C4, N.E4, N.B4],
      [N.F3, N.A3, N.C4, N.E4],
      [N.D3, N.F3, N.A3, N.E4],
      [N.E3, N.B3, N.E4, N.Gs4],
      [N.A3, N.C4, N.E4, N.B4],
      [N.G3, N.B3, N.D4, N.E4],
      [N.F3, N.A3, N.C4, N.G4],
      [N.E3, N.B3, N.D4, N.Gs4],
    ],
    lead: [
      [0, N.A5, 2], [2, N.E5, 2], [4, N.B5, 2], [6, N.E5, 2],
      [8, N.C6, 3], [11, N.B5, 1], [12, N.A5, 2], [14, N.F5, 2],
      [16, N.D5, 2], [18, N.E5, 2], [20, N.F5, 2], [22, N.A5, 2],
      [24, N.Gs5, 4], [28, N.E5, 4],
      [32, N.A5, 2], [34, N.C6, 2], [36, N.E6, 3], [39, N.D6, 1],
      [40, N.B5, 2], [42, N.G5, 2], [44, N.D5, 4],
      [48, N.F5, 2], [50, N.G5, 2], [52, N.A5, 2], [54, N.C6, 2],
      [56, N.B5, 4], [60, N.E5, 4],
    ],
  },
};

export class MusicService {
  private readonly host: HostBridge;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private dryBus: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;

  private localEnabled: boolean;
  private ducked = false;
  private paused = false;
  private activeMapId: MapId | null = null;
  private step = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private unlockBound = false;
  private hiddenByVisibility = false;

  private readonly onVisibilityChange = () => {
    if (typeof document === 'undefined') return;
    if (document.hidden) {
      this.hiddenByVisibility = true;
      this.clearLoop();
      this.fadeMasterTo(0.0001, 0.03);
      if (this.ctx && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    } else if (this.hiddenByVisibility) {
      this.hiddenByVisibility = false;
      if (this.activeMapId && !this.paused && this.canPlay()) {
        this.ensureCtx();
        this.fadeMasterTo(this.getTargetGain(), 0.12);
        this.startLoop();
      }
    }
  };

  private readonly onUserGestureUnlock = () => {
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx.state === 'running') {
      this.detachUnlockListeners();
    }
  };

  constructor(host: HostBridge, enabled = true) {
    this.host = host;
    this.localEnabled = enabled;
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onVisibilityChange);
    }
  }

  isEnabled(): boolean {
    return this.localEnabled;
  }

  canPlay(): boolean {
    if (!this.localEnabled) return false;
    if (this.host.isSfxMuted?.()) return false;
    return typeof window !== 'undefined';
  }

  unlock(): void {
    if (!this.canPlay()) return;
    this.ensureCtx();
  }

  playMap(mapId: MapId): void {
    this.clearLoop();
    this.activeMapId = mapId;
    this.paused = false;
    this.step = 0;

    if (!this.canPlay()) return;
    if (typeof document !== 'undefined' && document.hidden) return;

    const ctx = this.ensureCtx();
    if (!ctx || !this.master) return;

    const now = ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(0.0001, now);
    this.master.gain.linearRampToValueAtTime(this.getTargetGain(), now + 0.25);

    this.tick();
    this.startLoop();
  }

  pause(): void {
    this.paused = true;
    this.clearLoop();
    this.fadeMasterTo(0.0001, 0.04);
  }

  resume(): void {
    this.paused = false;
    if (!this.activeMapId || !this.canPlay()) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    this.ensureCtx();
    this.fadeMasterTo(this.getTargetGain(), 0.08);
    this.clearLoop();
    this.startLoop();
  }

  stop(): void {
    this.clearLoop();
    this.activeMapId = null;
    this.paused = false;
    this.ducked = false;
    this.fadeMasterTo(0.0001, 0.04);
  }

  setDucked(ducked: boolean): void {
    this.ducked = ducked;
    if (!this.paused && this.canPlay()) {
      this.fadeMasterTo(this.getTargetGain(), 0.08);
    }
  }

  setEnabled(enabled: boolean): void {
    this.localEnabled = enabled;
    if (!this.canPlay()) {
      this.clearLoop();
      this.fadeMasterTo(0.0001, 0.04);
      return;
    }
    if (this.activeMapId && !this.paused) {
      if (typeof document !== 'undefined' && document.hidden) return;
      this.ensureCtx();
      this.fadeMasterTo(this.getTargetGain(), 0.12);
      this.clearLoop();
      this.startLoop();
    }
  }

  dispose(): void {
    this.stop();
    this.detachUnlockListeners();
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.master = null;
      this.dryBus = null;
      this.noiseBuf = null;
    }
  }

  private getTrack(mapId: MapId): MusicTrackSpec {
    return mapId === 'citadel' ? MAP_MUSIC_TRACKS.frost : MAP_MUSIC_TRACKS[mapId];
  }

  private getTargetGain(): number {
    return this.ducked ? BASE_MUSIC_GAIN * DUCK_MULTIPLIER : BASE_MUSIC_GAIN;
  }

  private fadeMasterTo(target: number, timeConstant: number): void {
    if (this.master && this.ctx) {
      try {
        this.master.gain.setTargetAtTime(target, this.ctx.currentTime, timeConstant);
      } catch {
        // Ignore restricted audio state
      }
    }
  }

  private attachUnlockListeners(): void {
    if (this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = true;
    window.addEventListener('pointerdown', this.onUserGestureUnlock, { passive: true });
    window.addEventListener('keydown', this.onUserGestureUnlock, { passive: true });
  }

  private detachUnlockListeners(): void {
    if (!this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = false;
    window.removeEventListener('pointerdown', this.onUserGestureUnlock);
    window.removeEventListener('keydown', this.onUserGestureUnlock);
  }

  private ensureCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (!Ctor) return null;
      try {
        const ctx: AudioContext = new Ctor();
        const master = ctx.createGain();
        master.gain.value = 0.0001;

        const warmth = ctx.createBiquadFilter();
        warmth.type = 'lowpass';
        warmth.frequency.value = 3400;
        warmth.Q.value = 0.6;

        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.ratio.value = 3;

        const dryBus = ctx.createGain();
        dryBus.gain.value = 1;

        const delay = ctx.createDelay(1.0);
        delay.delayTime.value = 0.31;
        const delayLp = ctx.createBiquadFilter();
        delayLp.type = 'lowpass';
        delayLp.frequency.value = 1900;
        const fb = ctx.createGain();
        fb.gain.value = 0.28;
        const wet = ctx.createGain();
        wet.gain.value = 0.26;

        dryBus.connect(master);
        dryBus.connect(delay);
        delay.connect(delayLp);
        delayLp.connect(fb);
        fb.connect(delay);
        delayLp.connect(wet);
        wet.connect(master);

        master.connect(warmth);
        warmth.connect(comp);
        comp.connect(ctx.destination);

        const len = Math.max(1, Math.floor(ctx.sampleRate * 0.25));
        const noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

        this.ctx = ctx;
        this.master = master;
        this.dryBus = dryBus;
        this.noiseBuf = noiseBuf;
      } catch {
        return null;
      }
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
      this.attachUnlockListeners();
    } else {
      this.detachUnlockListeners();
    }
    return this.ctx;
  }

  private startLoop(): void {
    if (!this.activeMapId || this.timer) return;
    const track = this.getTrack(this.activeMapId);
    const stepMs = (60 / track.bpm / 2) * 1000;
    this.timer = setInterval(() => this.tick(), stepMs);
  }

  private clearLoop(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private tick(): void {
    if (!this.activeMapId || this.paused || !this.ctx || !this.dryBus) return;
    if (this.ctx.state !== 'running') return;

    const track = this.getTrack(this.activeMapId);
    const stepDur = 60 / track.bpm / 2;
    const t = this.ctx.currentTime + 0.02;
    const s = this.step % 64;
    const bar = Math.floor(s / 8);
    const stepInBar = s % 8;
    const chord = track.chords[bar];

    // 1. Lead voice
    const leadGate = track.leadInst === 'marimba' ? 0.8 : track.leadInst === 'accordion' ? 0.82 : 0.94;
    for (const [noteStep, nMidi, lenSteps] of track.lead) {
      if (noteStep === s) {
        this.playVoice(track.leadInst, midi(nMidi), t, lenSteps * stepDur * leadGate);
      }
    }

    // 2. Arpeggio / chord accompaniment
    if (track.arpInst === 'harp') {
      const arpNote = chord[stepInBar % chord.length];
      this.playVoice('harp', midi(arpNote), t, stepDur * 1.4, 0.14);
      if (stepInBar === 0) {
        this.playVoice('pad', midi(chord[0] + 12), t, stepDur * 7.5, 0.09);
      }
    } else if (track.arpInst === 'lute') {
      if (stepInBar % 2 === 0) {
        const idx = Math.floor(stepInBar / 2) % chord.length;
        this.playVoice('lute', midi(chord[idx]), t, stepDur * 1.6, 0.14);
      }
    } else if (track.arpInst === 'oud_arp') {
      if (stepInBar === 0 || stepInBar === 3 || stepInBar === 6) {
        const idx = stepInBar === 0 ? 1 : stepInBar === 3 ? 2 : 3;
        this.playVoice('lute', midi(chord[idx % chord.length]), t, stepDur * 1.3, 0.14);
      }
    } else if (track.arpInst === 'banjo_chop') {
      if (stepInBar === 2 || stepInBar === 6) {
        for (const c of chord.slice(2)) {
          this.playVoice('banjo', midi(c), t, stepDur * 0.68, 0.065);
        }
      }
    } else if (track.arpInst === 'oompah') {
      if (stepInBar === 2 || stepInBar === 6) {
        for (const c of chord.slice(2)) {
          this.playVoice('accordion', midi(c), t, stepDur * 0.72, 0.055);
        }
      }
    } else if (track.arpInst === 'chime') {
      if (stepInBar === 0) {
        for (const c of chord) {
          this.playVoice('pad', midi(c), t, stepDur * 7.8, 0.055);
        }
      }
      if (stepInBar === 4 || stepInBar === 6) {
        this.playVoice('celesta', midi(chord[(stepInBar / 2) % chord.length] + 12), t, stepDur * 2.2, 0.08);
      }
    }

    // 3. Warm Bass
    if (track.drumType === 'western') {
      if (stepInBar === 0 || stepInBar === 4 || stepInBar === 7) {
        const raw =
          stepInBar === 4
            ? chord[1] - 12
            : stepInBar === 7
              ? chord[0] - 5
              : chord[0] - 12;
        const bNote = raw < 43 ? raw + 12 : raw;
        this.playBass(midi(bNote), t, stepDur * (stepInBar === 7 ? 0.75 : 1.45), 0.2);
      }
    } else if (track.drumType === 'polka') {
      if (stepInBar === 0 || stepInBar === 4) {
        const raw = (stepInBar === 0 ? chord[0] : chord[1]) - 12;
        const bNote = raw < 43 ? raw + 12 : raw;
        this.playBass(midi(bNote), t, stepDur * 1.45, 0.2);
      }
    } else if (track.drumType === 'darbuka') {
      if (stepInBar === 0 || stepInBar === 3 || stepInBar === 4 || stepInBar === 6) {
        this.playBass(midi(chord[0] - 12), t, stepDur * (stepInBar === 4 ? 1.5 : 1.1), 0.18);
      }
    } else if (stepInBar === 0 || stepInBar === 4) {
      const bNote = stepInBar === 0 ? chord[0] - 12 : chord[1] - 12;
      this.playBass(midi(bNote), t, stepDur * 3.2, 0.16);
    }

    // 4. Soft Percussion
    this.playDrum(track.drumType, stepInBar, t);

    this.step = (this.step + 1) % 64;
  }

  private playVoice(kind: VoiceKind, freq: number, t: number, dur: number, gainOverride?: number): void {
    const ctx = this.ctx;
    const dest = this.dryBus;
    if (!ctx || !dest) return;

    if (kind === 'flute' || kind === 'ocarina') {
      const vol = gainOverride ?? (kind === 'flute' ? 0.2 : 0.17);
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoG = ctx.createGain();
      const g = ctx.createGain();
      const h2G = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2, t);
      h2G.gain.value = kind === 'flute' ? 0.18 : 0.08;

      lfo.frequency.value = 5.2;
      lfoG.gain.value = freq * 0.006;
      lfo.connect(lfoG);
      lfoG.connect(osc.frequency);

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + Math.min(0.06, dur * 0.2));
      g.gain.setValueAtTime(vol * 0.85, t + Math.max(0.06, dur * 0.72));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      osc.connect(g);
      osc2.connect(h2G);
      h2G.connect(g);
      g.connect(dest);

      lfo.start(t);
      osc.start(t);
      osc2.start(t);
      lfo.stop(t + dur + 0.04);
      osc.stop(t + dur + 0.04);
      osc2.stop(t + dur + 0.04);
    } else if (kind === 'lute' || kind === 'harp' || kind === 'oud') {
      const vol = gainOverride ?? (kind === 'oud' ? 0.22 : 0.16);
      const osc = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc.type = kind === 'oud' ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(kind === 'oud' ? freq * 0.992 : freq, t);
      if (kind === 'oud') {
        osc.frequency.exponentialRampToValueAtTime(freq, t + 0.035);
      }

      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(kind === 'harp' ? 3200 : 2400, t);
      flt.frequency.exponentialRampToValueAtTime(480, t + Math.min(dur, 0.36));

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.18, dur));

      osc.connect(flt);
      flt.connect(g);
      g.connect(dest);
      osc.start(t);
      osc.stop(t + Math.max(0.22, dur + 0.04));
    } else if (kind === 'marimba') {
      const vol = gainOverride ?? 0.22;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const g1 = ctx.createGain();
      const g2 = ctx.createGain();

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, t);
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 4, t);

      g1.gain.setValueAtTime(0.0001, t);
      g1.gain.linearRampToValueAtTime(vol, t + 0.006);
      g1.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.14, dur * 1.15));

      g2.gain.setValueAtTime(0.0001, t);
      g2.gain.linearRampToValueAtTime(vol * 0.35, t + 0.005);
      g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);

      osc1.connect(g1);
      g1.connect(dest);
      osc2.connect(g2);
      g2.connect(dest);
      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + Math.max(0.18, dur * 1.25));
      osc2.stop(t + 0.12);
    } else if (kind === 'banjo') {
      const vol = gainOverride ?? 0.08;
      const osc = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(2800, t);
      flt.frequency.exponentialRampToValueAtTime(650, t + Math.max(0.06, dur));

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.06, dur));

      osc.connect(flt);
      flt.connect(g);
      g.connect(dest);
      osc.start(t);
      osc.stop(t + Math.max(0.09, dur + 0.02));
    } else if (kind === 'accordion') {
      const vol = gainOverride ?? 0.17;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc1.type = 'sawtooth';
      osc1.frequency.setValueAtTime(freq, t);
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 1.004, t);

      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(2400, t);
      flt.Q.value = 1.2;

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.012);
      g.gain.setValueAtTime(vol * 0.85, t + Math.max(0.02, dur * 0.72));
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.06, dur));

      osc1.connect(flt);
      osc2.connect(flt);
      flt.connect(g);
      g.connect(dest);
      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + Math.max(0.09, dur + 0.03));
      osc2.stop(t + Math.max(0.09, dur + 0.03));
    } else if (kind === 'celesta') {
      const vol = gainOverride ?? 0.18;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const g1 = ctx.createGain();
      const g2 = ctx.createGain();

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, t);
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 3, t);

      g1.gain.setValueAtTime(0.0001, t);
      g1.gain.linearRampToValueAtTime(vol, t + 0.01);
      g1.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.55, dur * 1.6));

      g2.gain.setValueAtTime(0.0001, t);
      g2.gain.linearRampToValueAtTime(vol * 0.22, t + 0.008);
      g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);

      osc1.connect(g1);
      g1.connect(dest);
      osc2.connect(g2);
      g2.connect(dest);
      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + Math.max(0.6, dur * 1.7));
      osc2.stop(t + 0.26);
    } else if (kind === 'pad') {
      const vol = gainOverride ?? 0.08;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const g = ctx.createGain();
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, t);
      osc2.frequency.setValueAtTime(freq * 1.003, t);

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.22);
      g.gain.setValueAtTime(vol * 0.9, t + Math.max(0.25, dur - 0.25));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      osc1.connect(g);
      osc2.connect(g);
      g.connect(dest);
      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + dur + 0.05);
      osc2.stop(t + dur + 0.05);
    }
  }

  private playBass(freq: number, t: number, dur: number, vol: number): void {
    const ctx = this.ctx;
    const dest = this.dryBus;
    if (!ctx || !dest) return;
    const osc = ctx.createOscillator();
    const flt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    flt.type = 'lowpass';
    flt.frequency.value = 340;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(flt);
    flt.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.04);
  }

  private playDrum(type: DrumType, stepInBar: number, t: number): void {
    if (type === 'folk') {
      if (stepInBar === 0 || stepInBar === 4) this.kick(t, 130, 52, 0.14);
      if (stepInBar % 2 === 1) this.shaker(t, 0.025);
      if (stepInBar === 2 || stepInBar === 6) this.shaker(t, 0.04);
    } else if (type === 'water') {
      if (stepInBar === 0) this.kick(t, 110, 48, 0.1);
      if (stepInBar === 3 || stepInBar === 7) this.shaker(t, 0.02);
    } else if (type === 'darbuka') {
      if (stepInBar === 0 || stepInBar === 3) this.kick(t, 165, 58, 0.19);
      if (stepInBar === 2 || stepInBar === 4 || stepInBar === 6 || stepInBar === 7) {
        this.kick(t, 340, 140, 0.09, 0.07);
      }
    } else if (type === 'snow') {
      if (stepInBar === 0) this.kick(t, 95, 42, 0.12);
      if (stepInBar === 4) this.shaker(t, 0.018);
    } else if (type === 'western') {
      if (stepInBar === 0 || stepInBar === 4) this.kick(t, 145, 52, 0.16, 0.11);
      if (stepInBar === 2 || stepInBar === 6) this.shaker(t, 0.065, 2900);
      if (stepInBar === 1 || stepInBar === 3 || stepInBar === 5 || stepInBar === 7) {
        this.kick(t, 920, 760, 0.045, 0.03);
      }
    } else if (type === 'polka') {
      if (stepInBar === 0 || stepInBar === 4) this.kick(t, 155, 55, 0.17, 0.12);
      if (stepInBar === 2 || stepInBar === 6) {
        this.kick(t, 280, 130, 0.07, 0.06);
        this.shaker(t, 0.055);
      }
      if (stepInBar % 2 === 1) this.shaker(t, 0.024);
    }
  }

  private kick(t: number, f1: number, f2: number, vol: number, len = 0.14): void {
    const ctx = this.ctx;
    const dest = this.dryBus;
    if (!ctx || !dest) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f1, t);
    osc.frequency.exponentialRampToValueAtTime(f2, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    osc.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + len + 0.03);
  }

  private shaker(t: number, vol: number, freq = 6200): void {
    const ctx = this.ctx;
    const dest = this.dryBus;
    if (!ctx || !dest || !this.noiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = freq;
    bp.Q.value = 2.0;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
    src.connect(bp);
    bp.connect(g);
    g.connect(dest);
    src.start(t);
    src.stop(t + 0.065);
  }
}
