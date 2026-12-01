import * as PIXI from 'pixi.js';
import { GAME_CONFIG } from '../config/game.config';

interface ParticleItem {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  radius: number;
  color: number;
}

interface BeamEffect {
  points: Array<{ x: number; y: number }>;
  life: number;
  maxLife: number;
  color: number;
  width: number;
}

interface RingEffect {
  x: number;
  y: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: number;
}

interface FloatingTextEffect {
  textObj: PIXI.Text;
  vy: number;
  life: number;
  maxLife: number;
}

export class EffectsLayer {
  readonly container = new PIXI.Container();
  private readonly fxGraphics = new PIXI.Graphics();
  private readonly particles: ParticleItem[] = [];
  private readonly beams: BeamEffect[] = [];
  private readonly rings: RingEffect[] = [];
  private readonly texts: FloatingTextEffect[] = [];

  constructor() {
    this.container.addChild(this.fxGraphics);
  }

  spawnExplosion(x: number, y: number, radius: number, color: number): void {
    this.rings.push({ x, y, maxRadius: radius, life: 0.28, maxLife: 0.28, color });
    this.spawnParticles(x, y, color, 8, 90);
  }

  spawnHit(x: number, y: number, color: number): void {
    this.spawnParticles(x, y, color, 4, 65);
  }

  spawnLightning(points: Array<{ x: number; y: number }>, color: number): void {
    if (points.length < 2) return;
    this.beams.push({ points, life: 0.16, maxLife: 0.16, color, width: 3 });
  }

  spawnBeam(x1: number, y1: number, x2: number, y2: number, color: number, width: number): void {
    this.beams.push({
      points: [{ x: x1, y: y1 }, { x: x2, y: y2 }],
      life: 0.14,
      maxLife: 0.14,
      color,
      width,
    });
  }

  spawnPulse(x: number, y: number, radius: number, color: number): void {
    this.rings.push({ x, y, maxRadius: radius, life: 0.25, maxLife: 0.25, color });
  }

  spawnFloatingText(x: number, y: number, label: string, color = '#fde047'): void {
    if (this.texts.length >= 16) {
      const oldest = this.texts.shift()!;
      this.container.removeChild(oldest.textObj);
      oldest.textObj.destroy();
    }
    const textObj = new PIXI.Text({
      text: label,
      style: {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: 15,
        fontWeight: '800',
        fill: color,
        stroke: { color: '#0f172a', width: 3 },
      },
    });
    textObj.anchor.set(0.5);
    textObj.x = x;
    textObj.y = y;
    this.container.addChild(textObj);
    this.texts.push({ textObj, vy: -34, life: 0.9, maxLife: 0.9 });
  }

  private spawnParticles(x: number, y: number, color: number, count: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= GAME_CONFIG.MAX_PARTICLES) {
        this.particles.shift();
      }
      const angle = Math.random() * Math.PI * 2;
      const mag = speed * (0.4 + Math.random() * 0.7);
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * mag,
        vy: Math.sin(angle) * mag,
        life: 0.35 + Math.random() * 0.18,
        maxLife: 0.5,
        radius: 2.5 + Math.random() * 2.5,
        color,
      });
    }
  }

  update(dt: number): void {
    const g = this.fxGraphics;
    g.clear();

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const alpha = Math.max(0, p.life / p.maxLife);
      g.circle(p.x, p.y, p.radius * alpha).fill({ color: p.color, alpha });
    }

    // Update rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.rings.splice(i, 1);
        continue;
      }
      const t = 1 - r.life / r.maxLife;
      const curR = r.maxRadius * (0.25 + 0.75 * t);
      g.circle(r.x, r.y, curR).stroke({ width: 3 * (1 - t) + 1, color: r.color, alpha: 1 - t });
    }

    // Update beams / jagged lightning
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.beams.splice(i, 1);
        continue;
      }
      const alpha = Math.max(0, b.life / b.maxLife);
      g.moveTo(b.points[0].x, b.points[0].y);
      for (let k = 1; k < b.points.length; k++) {
        const prev = b.points[k - 1];
        const cur = b.points[k];
        const midX = (prev.x + cur.x) * 0.5 + (Math.random() - 0.5) * 10;
        const midY = (prev.y + cur.y) * 0.5 + (Math.random() - 0.5) * 10;
        g.lineTo(midX, midY);
        g.lineTo(cur.x, cur.y);
      }
      g.stroke({ width: b.width, color: b.color, alpha, cap: 'round', join: 'round' });
    }

    // Update floating texts
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const ft = this.texts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        this.container.removeChild(ft.textObj);
        ft.textObj.destroy();
        this.texts.splice(i, 1);
        continue;
      }
      ft.textObj.y += ft.vy * dt;
      ft.textObj.alpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
    }
  }

  destroy(): void {
    this.particles.length = 0;
    this.beams.length = 0;
    this.rings.length = 0;
    for (const ft of this.texts) {
      ft.textObj.destroy();
    }
    this.texts.length = 0;
    this.fxGraphics.destroy();
    this.container.destroy({ children: true });
  }
}
