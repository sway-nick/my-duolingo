import * as PIXI from 'pixi.js';
import { GAME_CONFIG } from '../config/game.config';
import { getEffectiveTowerStats } from '../config/towers.config';
import { GameEngine } from '../core/GameEngine';
import { MapConfig } from '../types/game.types';
import {
  drawBuildSlot,
  drawEnemySprite,
  drawHouseBase,
  drawPortal,
  drawStaticMapToContainer,
  drawTowerSprite,
} from './CartoonSpriteFactory';
import { EffectsLayer, LiveBeamDescriptor } from './EffectsLayer';

export interface RendererCallbacks {
  onSlotClick: (slotId: string) => void;
  onTowerClick: (towerUid: string) => void;
  onEmptyMapClick: () => void;
}

export class PixiRenderer {
  private app: PIXI.Application | null = null;
  private readonly hostEl: HTMLElement;
  private readonly engine: GameEngine;
  private readonly callbacks: RendererCallbacks;

  private stageRoot = new PIXI.Container();
  private mapSprite: PIXI.Sprite | null = null;
  private bakedMapTexture: PIXI.Texture | null = null;
  private rangeCircle = new PIXI.Graphics();
  private portalLayer = new PIXI.Container();
  private portalGraphics: PIXI.Graphics[] = [];
  private houseGraphic = new PIXI.Graphics();
  private slowMoOverlay = new PIXI.Graphics();

  private slotGraphics = new Map<string, PIXI.Graphics>();
  private towerGraphics = new Map<string, PIXI.Graphics>();
  private enemyGraphics = new Map<string, PIXI.Graphics>();
  private projectileGraphics = new Map<string, PIXI.Graphics>();

  private plotLayer = new PIXI.Container();
  private entityLayer = new PIXI.Container();
  private projectileLayer = new PIXI.Container();
  private effects = new EffectsLayer();

  private resizeObserver: ResizeObserver | null = null;
  private onWindowResize = () => this.fitViewport();
  private unsubscribers: Array<() => void> = [];
  private portalPhase = 0;
  private destroyed = false;

  constructor(hostEl: HTMLElement, engine: GameEngine, callbacks: RendererCallbacks) {
    this.hostEl = hostEl;
    this.engine = engine;
    this.callbacks = callbacks;
  }

  async init(): Promise<void> {
    const app = new PIXI.Application();
    await app.init({
      width: GAME_CONFIG.VIRTUAL_WIDTH,
      height: GAME_CONFIG.VIRTUAL_HEIGHT,
      antialias: true,
      backgroundColor: 0x0f172a,
      resolution: Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2),
      autoDensity: true,
      autoStart: false,
      powerPreference: 'high-performance',
    });
    app.ticker.stop();

    if (this.destroyed) {
      app.destroy(true, { children: true, texture: true });
      return;
    }

    this.app = app;
    const canvas = app.canvas;
    canvas.style.display = 'block';
    canvas.style.touchAction = 'manipulation';
    canvas.setAttribute('dir', 'ltr');
    this.hostEl.appendChild(canvas);

    this.stageRoot.eventMode = 'static';
    this.stageRoot.hitArea = new PIXI.Rectangle(
      -GAME_CONFIG.MAP_BLEED_X,
      -GAME_CONFIG.MAP_BLEED_Y,
      GAME_CONFIG.VIRTUAL_WIDTH + GAME_CONFIG.MAP_BLEED_X * 2,
      GAME_CONFIG.VIRTUAL_HEIGHT + GAME_CONFIG.MAP_BLEED_Y * 2
    );
    this.stageRoot.on('pointertap', () => {
      this.callbacks.onEmptyMapClick();
    });

    this.stageRoot.addChild(this.rangeCircle);
    this.stageRoot.addChild(this.plotLayer);
    this.stageRoot.addChild(this.portalLayer);
    this.stageRoot.addChild(this.houseGraphic);
    this.stageRoot.addChild(this.entityLayer);
    this.stageRoot.addChild(this.projectileLayer);
    this.stageRoot.addChild(this.effects.container);
    this.stageRoot.addChild(this.slowMoOverlay);

    app.stage.addChild(this.stageRoot);

    this.bindEngineEvents();
    this.setupResize();
  }

  loadMap(map: MapConfig): void {
    if (!this.app) return;

    // Clear previous entities/slots
    this.clearDynamicDisplay();

    // Bake static map into one GPU texture for 60 FPS mobile performance
    if (this.mapSprite) {
      this.stageRoot.removeChild(this.mapSprite);
      this.mapSprite.destroy();
      this.mapSprite = null;
    }
    if (this.bakedMapTexture) {
      this.bakedMapTexture.destroy(true);
      this.bakedMapTexture = null;
    }

    const bleedX = GAME_CONFIG.MAP_BLEED_X;
    const bleedY = GAME_CONFIG.MAP_BLEED_Y;
    this.app.renderer.background.color = map.palette.grassBg;

    const staticContainer = drawStaticMapToContainer(map, bleedX, bleedY);
    this.bakedMapTexture = this.app.renderer.generateTexture({
      target: staticContainer,
      frame: new PIXI.Rectangle(
        -bleedX,
        -bleedY,
        GAME_CONFIG.VIRTUAL_WIDTH + bleedX * 2,
        GAME_CONFIG.VIRTUAL_HEIGHT + bleedY * 2
      ),
      resolution: Math.min(this.app.renderer.resolution || 1, 1.5),
    });
    staticContainer.destroy({ children: true });

    this.mapSprite = new PIXI.Sprite(this.bakedMapTexture);
    this.mapSprite.x = -bleedX;
    this.mapSprite.y = -bleedY;
    this.stageRoot.addChildAt(this.mapSprite, 0);

    // Create interactive tower build slots
    for (const slot of map.slots) {
      const g = new PIXI.Graphics();
      g.x = slot.x * GAME_CONFIG.VIRTUAL_WIDTH;
      g.y = slot.y * GAME_CONFIG.VIRTUAL_HEIGHT;
      g.eventMode = 'static';
      g.cursor = 'pointer';
      g.hitArea = new PIXI.Circle(0, 0, 26);
      g.on('pointertap', (ev) => {
        ev.stopPropagation();
        this.callbacks.onSlotClick(slot.id);
      });
      drawBuildSlot(g, false);
      this.plotLayer.addChild(g);
      this.slotGraphics.set(slot.id, g);
    }

    // Position unique Portals (for 1, 2, or 3 entrance maps) & shared House
    const allPaths = map.paths?.length ? map.paths : [map.waypoints];
    const uniqueEntrances: Array<{ x: number; y: number }> = [];
    for (const p of allPaths) {
      if (!p || p.length === 0) continue;
      const ex = p[0].x * GAME_CONFIG.VIRTUAL_WIDTH;
      const ey = p[0].y * GAME_CONFIG.VIRTUAL_HEIGHT;
      if (!uniqueEntrances.some((u) => Math.hypot(u.x - ex, u.y - ey) < 12)) {
        uniqueEntrances.push({ x: ex, y: ey });
      }
    }
    for (const ent of uniqueEntrances) {
      const pg = new PIXI.Graphics();
      pg.x = ent.x;
      pg.y = ent.y;
      this.portalLayer.addChild(pg);
      this.portalGraphics.push(pg);
    }

    const mainPath = allPaths[0] || map.waypoints;
    const lastWp = mainPath[mainPath.length - 1];
    this.houseGraphic.x = lastWp.x * GAME_CONFIG.VIRTUAL_WIDTH;
    this.houseGraphic.y = lastWp.y * GAME_CONFIG.VIRTUAL_HEIGHT;
    drawHouseBase(this.houseGraphic, this.engine.state.baseHp, this.engine.state.maxBaseHp);

    this.fitViewport();
  }

  private bindEngineEvents(): void {
    const bus = this.engine.bus;
    this.unsubscribers.push(
      bus.on('combat:explosion', ({ x, y, radius, color }) => {
        this.effects.spawnExplosion(x, y, radius, color);
      }),
      bus.on('combat:hit', ({ x, y, color }) => {
        this.effects.spawnHit(x, y, color);
      }),
      bus.on('combat:lightning', ({ points, color }) => {
        this.effects.spawnLightning(points, color);
      }),
      bus.on('combat:beam', ({ x1, y1, x2, y2, color, width, thickness }) => {
        const w =
          Number.isFinite(width) && width > 0
            ? width
            : Number.isFinite(thickness) && thickness > 0
              ? thickness
              : 3.5;
        this.effects.spawnBeam(x1, y1, x2, y2, color ?? 0xe879f9, w);
        this.effects.spawnHit(x2, y2, 0xf0abfc);
      }),
      bus.on('combat:pulse', ({ x, y, radius, color }) => {
        this.effects.spawnPulse(x, y, radius, color);
      }),
      bus.on('enemy:killed', ({ enemy }) => {
        this.effects.spawnFloatingText(enemy.x, enemy.y - 16, `+${enemy.killGold}🪙`, '#fde047');
      }),
      bus.on('base:damaged', ({ baseHp, maxBaseHp }) => {
        drawHouseBase(this.houseGraphic, baseHp, maxBaseHp);
        this.effects.spawnFloatingText(this.houseGraphic.x, this.houseGraphic.y - 38, '-1 ❤️', '#ef4444');
      }),
      bus.on('boss:towerStruck', ({ boss, x, y, destroyed }) => {
        if (boss) {
          this.effects.spawnBeam(boss.x, boss.y - 8, x, y, 0xf43f5e, 6);
          this.effects.spawnBeam(boss.x, boss.y - 8, x, y, 0xfef08a, 2.5);
        }
        this.effects.spawnExplosion(x, y, destroyed ? 54 : 38, 0xf43f5e);
        this.effects.spawnExplosion(x, y, destroyed ? 34 : 24, 0xf97316);
        this.effects.spawnFloatingText(x, y - 24, destroyed ? '💥' : '💥 -1', '#f43f5e');
      }),
      bus.on('word:correct', ({ goldAwarded }) => {
        this.effects.spawnFloatingText(
          GAME_CONFIG.VIRTUAL_WIDTH * 0.5,
          GAME_CONFIG.VIRTUAL_HEIGHT * 0.16,
          `+${goldAwarded} 🪙`,
          '#fde047'
        );
      })
    );
  }

  renderFrame(dt: number): void {
    if (!this.app || this.destroyed) return;
    const state = this.engine.state;
    const map = this.engine.getMapConfig();

    const safeDt = dt > 0 ? dt : 0;
    if (safeDt > 0) {
      this.portalPhase += safeDt;
    }
    this.portalGraphics.forEach((pg, idx) => {
      drawPortal(pg, map.palette.portalColor, this.portalPhase + idx * 0.9);
    });

    // Slow-Mo visual vignette when Word Modal is active
    this.slowMoOverlay.clear();
    if (state.isWordModalOpen) {
      const bleedX = GAME_CONFIG.MAP_BLEED_X;
      const bleedY = GAME_CONFIG.MAP_BLEED_Y;
      this.slowMoOverlay
        .rect(
          -bleedX,
          -bleedY,
          GAME_CONFIG.VIRTUAL_WIDTH + bleedX * 2,
          GAME_CONFIG.VIRTUAL_HEIGHT + bleedY * 2
        )
        .fill({ color: 0x0ea5e9, alpha: 0.14 });
      this.slowMoOverlay
        .rect(0, 0, GAME_CONFIG.VIRTUAL_WIDTH, GAME_CONFIG.VIRTUAL_HEIGHT)
        .stroke({ width: 6, color: 0x38bdf8, alpha: 0.5 });
    }

    // Update build slots visibility & selection
    const occupiedSlots = new Set(state.towers.map((t) => t.slotId));
    for (const [slotId, g] of this.slotGraphics) {
      const occupied = occupiedSlots.has(slotId);
      g.visible = !occupied;
      if (!occupied) {
        drawBuildSlot(g, state.selectedSlotId === slotId);
      }
    }

    // Range preview circle for selected tower
    this.rangeCircle.clear();
    if (state.selectedTowerUid) {
      const selTower = state.towers.find((t) => t.uid === state.selectedTowerUid);
      if (selTower) {
        const stats = getEffectiveTowerStats(selTower.defId, selTower.level);
        this.rangeCircle
          .circle(selTower.x, selTower.y, stats.range)
          .fill({ color: 0x38bdf8, alpha: 0.12 })
          .stroke({ width: 2, color: 0x38bdf8, alpha: 0.75 });
      }
    }

    // Sync towers
    const liveTowerUids = new Set<string>();
    for (const tower of state.towers) {
      liveTowerUids.add(tower.uid);
      let g = this.towerGraphics.get(tower.uid);
      if (!g) {
        g = new PIXI.Graphics();
        g.x = tower.x;
        g.y = tower.y;
        g.eventMode = 'static';
        g.cursor = 'pointer';
        g.hitArea = new PIXI.Circle(0, -6, 26);
        const uid = tower.uid;
        g.on('pointertap', (ev) => {
          ev.stopPropagation();
          this.callbacks.onTowerClick(uid);
        });
        this.entityLayer.addChild(g);
        this.towerGraphics.set(tower.uid, g);
      }
      drawTowerSprite(g, tower, state.selectedTowerUid === tower.uid);
    }
    for (const [uid, g] of this.towerGraphics) {
      if (!liveTowerUids.has(uid)) {
        this.entityLayer.removeChild(g);
        g.destroy();
        this.towerGraphics.delete(uid);
      }
    }

    // Sync enemies
    const liveEnemyUids = new Set<string>();
    for (const e of state.enemies) {
      liveEnemyUids.add(e.uid);
      let g = this.enemyGraphics.get(e.uid);
      if (!g) {
        g = new PIXI.Graphics();
        this.entityLayer.addChild(g);
        this.enemyGraphics.set(e.uid, g);
      }
      g.x = e.x;
      g.y = e.y;
      drawEnemySprite(g, e);
    }
    for (const [uid, g] of this.enemyGraphics) {
      if (!liveEnemyUids.has(uid)) {
        this.entityLayer.removeChild(g);
        g.destroy();
        this.enemyGraphics.delete(uid);
      }
    }

    // Sync projectiles
    const liveProjUids = new Set<string>();
    for (const p of state.projectiles) {
      if (!p.active) continue;
      liveProjUids.add(p.uid);
      let g = this.projectileGraphics.get(p.uid);
      if (!g) {
        g = new PIXI.Graphics();
        this.projectileLayer.addChild(g);
        this.projectileGraphics.set(p.uid, g);
      }
      g.clear();
      g.circle(0, 0, p.radius).fill(p.color).stroke({ width: 1.5, color: 0x0f172a });
      g.x = p.x;
      g.y = p.y;
    }
    for (const [uid, g] of this.projectileGraphics) {
      if (!liveProjUids.has(uid)) {
        this.projectileLayer.removeChild(g);
        g.destroy();
        this.projectileGraphics.delete(uid);
      }
    }

    const liveEnemyByUid = new Map<string, (typeof state.enemies)[number]>();
    for (const e of state.enemies) {
      if (e.hp > 0) liveEnemyByUid.set(e.uid, e);
    }
    const liveBeams: LiveBeamDescriptor[] = [];
    for (const tower of state.towers) {
      if (tower.defId !== 'arcane_beam') continue;
      const targetUid = tower.beamTargetUid || tower.targetUid;
      const target = targetUid ? liveEnemyByUid.get(targetUid) : undefined;
      if (!target) continue;
      liveBeams.push({
        x1: tower.x,
        y1: tower.y - 44,
        x2: target.x,
        y2: target.y - 6,
        color: 0xe879f9,
        rampRatio: Math.max(0, Math.min(1, (tower.beamRampTime || 0) / 4.0)),
      });
    }

    this.effects.update(safeDt, liveBeams, this.portalPhase);
    this.app.renderer.render(this.app.stage);
  }

  private clearDynamicDisplay(): void {
    this.effects.clear();
    for (const g of this.portalGraphics) g.destroy();
    this.portalGraphics = [];
    this.portalLayer.removeChildren();
    for (const g of this.slotGraphics.values()) g.destroy();
    this.slotGraphics.clear();
    for (const g of this.towerGraphics.values()) g.destroy();
    this.towerGraphics.clear();
    for (const g of this.enemyGraphics.values()) g.destroy();
    this.enemyGraphics.clear();
    for (const g of this.projectileGraphics.values()) g.destroy();
    this.projectileGraphics.clear();
    this.plotLayer.removeChildren();
    this.entityLayer.removeChildren();
    this.projectileLayer.removeChildren();
  }

  private setupResize(): void {
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.fitViewport());
      this.resizeObserver.observe(this.hostEl);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', this.onWindowResize);
    }
    this.fitViewport();
  }

  fitViewport(): void {
    if (!this.app) return;
    const rect = this.hostEl.getBoundingClientRect();
    const fallbackW = typeof window !== 'undefined' ? window.innerWidth : GAME_CONFIG.VIRTUAL_WIDTH;
    const fallbackH = typeof window !== 'undefined' ? window.innerHeight : GAME_CONFIG.VIRTUAL_HEIGHT;
    const availW = Math.max(240, rect.width || fallbackW);
    const availH = Math.max(320, rect.height || fallbackH);
    const scale = Math.min(availW / GAME_CONFIG.VIRTUAL_WIDTH, availH / GAME_CONFIG.VIRTUAL_HEIGHT);

    this.app.renderer.resize(Math.ceil(availW), Math.ceil(availH));
    this.stageRoot.scale.set(scale);
    this.stageRoot.x = (availW - GAME_CONFIG.VIRTUAL_WIDTH * scale) / 2;
    this.stageRoot.y = (availH - GAME_CONFIG.VIRTUAL_HEIGHT * scale) / 2;
  }

  destroy(): void {
    this.destroyed = true;
    for (const unsub of this.unsubscribers) unsub();
    this.unsubscribers = [];
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', this.onWindowResize);
    }
    this.clearDynamicDisplay();
    this.effects.destroy();
    if (this.mapSprite) {
      this.mapSprite.destroy();
      this.mapSprite = null;
    }
    if (this.bakedMapTexture) {
      this.bakedMapTexture.destroy(true);
      this.bakedMapTexture = null;
    }
    if (this.app) {
      const canvas = this.app.canvas;
      this.app.destroy(true, { children: true, texture: true });
      if (canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas);
      this.app = null;
    }
  }
}
