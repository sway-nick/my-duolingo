import { GAME_CONFIG } from '../config/game.config';

export class GameLoop {
  private rafId: number | null = null;
  private lastTime = 0;
  private accumulator = 0;
  private running = false;
  private paused = false;
  private pausedFrameRendered = false;
  private visibilityListener: (() => void) | null = null;

  private readonly onFixedUpdate: (dt: number) => void;
  private readonly onRender: (alpha: number, effectiveDt: number) => void;
  private readonly getTimeScale: () => number;
  private readonly onAutoPause?: () => void;

  constructor(
    onFixedUpdate: (dt: number) => void,
    onRender: (alpha: number, effectiveDt: number) => void,
    getTimeScale: () => number,
    onAutoPause?: () => void
  ) {
    this.onFixedUpdate = onFixedUpdate;
    this.onRender = onRender;
    this.getTimeScale = getTimeScale;
    this.onAutoPause = onAutoPause;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.paused = false;
    this.lastTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.accumulator = 0;

    if (typeof document !== 'undefined' && !this.visibilityListener) {
      this.visibilityListener = () => {
        if (document.hidden && this.running && !this.paused) {
          this.pause();
          this.onAutoPause?.();
        }
      };
      document.addEventListener('visibilitychange', this.visibilityListener);
    }

    const tick = (now: number) => {
      if (!this.running) return;
      const rawDt = Math.min(GAME_CONFIG.MAX_FRAME_DT, Math.max(0, (now - this.lastTime) / 1000));
      this.lastTime = now;

      if (!this.paused) {
        this.pausedFrameRendered = false;
        const scale = Math.max(0, this.getTimeScale());
        const scaledDt = rawDt * scale;
        this.accumulator += scaledDt;
        const step = GAME_CONFIG.FIXED_DT;
        let substeps = 0;
        while (this.accumulator >= step && substeps < 6) {
          this.onFixedUpdate(step);
          this.accumulator -= step;
          substeps++;
        }
        if (substeps >= 6 && this.accumulator > step) {
          this.accumulator = 0;
        }
        this.onRender(this.accumulator / step, scaledDt);
      } else if (!this.pausedFrameRendered) {
        this.pausedFrameRendered = true;
        this.onRender(0, 0);
      }

      if (typeof requestAnimationFrame !== 'undefined') {
        this.rafId = requestAnimationFrame(tick);
      }
    };

    if (typeof requestAnimationFrame !== 'undefined') {
      this.rafId = requestAnimationFrame(tick);
    }
  }

  pause(): void {
    this.paused = true;
    this.pausedFrameRendered = false;
  }

  resume(): void {
    this.paused = false;
    this.pausedFrameRendered = false;
    this.lastTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.accumulator = 0;
  }

  isPaused(): boolean {
    return this.paused;
  }

  stop(): void {
    this.running = false;
    if (this.rafId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.visibilityListener && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.visibilityListener);
      this.visibilityListener = null;
    }
  }

  destroy(): void {
    this.stop();
  }
}
