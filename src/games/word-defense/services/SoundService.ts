import { HostBridge } from '../types/game.types';

export type SoundEventId =
  | 'word_correct'
  | 'word_wrong'
  | 'shoot_archer'
  | 'shoot_cannon'
  | 'shoot_magic'
  | 'shoot_lightning'
  | 'hit_explosion'
  | 'tower_build'
  | 'tower_upgrade'
  | 'coin_collect'
  | 'base_hit'
  | 'boss_tower_blast'
  | 'boss_defeat'
  | 'victory'
  | 'defeat';

export class SoundService {
  private readonly host: HostBridge;
  private ctx: AudioContext | null = null;
  private localEnabled = true;
  private lastShootSoundAt = 0;

  constructor(host: HostBridge, enabled = true) {
    this.host = host;
    this.localEnabled = enabled;
  }

  setEnabled(enabled: boolean): void {
    this.localEnabled = enabled;
  }

  private canPlay(): boolean {
    if (!this.localEnabled) return false;
    if (this.host.isSfxMuted?.()) return false;
    return typeof window !== 'undefined';
  }

  private getCtx(): AudioContext | null {
    if (!this.canPlay()) return null;
    if (!this.ctx) {
      const Ctor = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (Ctor) {
        try {
          this.ctx = new Ctor();
        } catch {
          return null;
        }
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  play(event: SoundEventId): void {
    const nowMs = Date.now();
    if (event.startsWith('shoot_')) {
      if (nowMs - this.lastShootSoundAt < 110) return;
      this.lastShootSoundAt = nowMs;
    }

    const ctx = this.getCtx();
    if (!ctx) return;

    try {
      const t0 = ctx.currentTime;
      switch (event) {
        case 'word_correct':
          this.tone(ctx, 523.25, 0.09, t0, 0.06, 'triangle');
          this.tone(ctx, 659.25, 0.09, t0 + 0.05, 0.06, 'triangle');
          this.tone(ctx, 783.99, 0.16, t0 + 0.1, 0.07, 'sine');
          this.host.triggerHaptic?.('success');
          break;
        case 'word_wrong':
          this.tone(ctx, 210, 0.12, t0, 0.06, 'sawtooth');
          this.tone(ctx, 165, 0.14, t0 + 0.08, 0.05, 'sawtooth');
          this.host.triggerHaptic?.('error');
          break;
        case 'shoot_archer':
          this.sweep(ctx, 780, 320, 0.06, t0, 0.025, 'triangle');
          break;
        case 'shoot_cannon':
          this.sweep(ctx, 170, 58, 0.13, t0, 0.05, 'sawtooth');
          break;
        case 'shoot_magic':
          this.sweep(ctx, 620, 920, 0.09, t0, 0.028, 'sine');
          break;
        case 'shoot_lightning':
          this.sweep(ctx, 1180, 340, 0.08, t0, 0.03, 'square');
          break;
        case 'hit_explosion':
          this.sweep(ctx, 130, 45, 0.14, t0, 0.04, 'triangle');
          break;
        case 'tower_build':
          this.tone(ctx, 330, 0.07, t0, 0.05, 'triangle');
          this.tone(ctx, 494, 0.1, t0 + 0.05, 0.05, 'triangle');
          this.host.triggerHaptic?.('medium');
          break;
        case 'tower_upgrade':
          this.tone(ctx, 440, 0.08, t0, 0.05, 'triangle');
          this.tone(ctx, 554, 0.08, t0 + 0.06, 0.05, 'triangle');
          this.tone(ctx, 659, 0.12, t0 + 0.12, 0.06, 'sine');
          this.host.triggerHaptic?.('medium');
          break;
        case 'coin_collect':
          this.tone(ctx, 987.77, 0.06, t0, 0.04, 'sine');
          this.tone(ctx, 1318.51, 0.12, t0 + 0.04, 0.045, 'sine');
          break;
        case 'base_hit':
          this.sweep(ctx, 220, 75, 0.22, t0, 0.08, 'sawtooth');
          this.host.triggerHaptic?.('error');
          break;
        case 'boss_tower_blast':
          this.sweep(ctx, 240, 42, 0.28, t0, 0.085, 'sawtooth');
          this.sweep(ctx, 130, 36, 0.24, t0 + 0.04, 0.06, 'triangle');
          this.host.triggerHaptic?.('error');
          break;
        case 'boss_defeat':
          this.tone(ctx, 392, 0.12, t0, 0.07, 'triangle');
          this.tone(ctx, 523.25, 0.14, t0 + 0.1, t0 ? 0.07 : 0.07, 'triangle');
          this.tone(ctx, 783.99, 0.24, t0 + 0.2, 0.08, 'sine');
          break;
        case 'victory':
          [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
            this.tone(ctx, freq, 0.18, t0 + i * 0.09, 0.065, 'triangle');
          });
          break;
        case 'defeat':
          [349.23, 311.13, 277.18, 220].forEach((freq, i) => {
            this.tone(ctx, freq, 0.2, t0 + i * 0.11, 0.06, 'sawtooth');
          });
          break;
      }
    } catch {
      // Ignore audio errors on restricted devices
    }
  }

  private tone(
    ctx: AudioContext,
    freq: number,
    dur: number,
    start: number,
    vol: number,
    type: OscillatorType
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(vol, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur);
  }

  private sweep(
    ctx: AudioContext,
    fromFreq: number,
    toFreq: number,
    dur: number,
    start: number,
    vol: number,
    type: OscillatorType
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(fromFreq, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, toFreq), start + dur);
    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur);
  }

  dispose(): void {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
