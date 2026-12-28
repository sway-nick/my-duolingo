import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

function readText(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

test('Wave 3 Word Defense: single rAF, pause frame guard, accumulator clamp, effects clear, SaveService flush, no shoes plural', () => {
  const panel = readText('src/games/word-defense/ui/WordChallengePanel.ts');
  const openSection = panel.slice(panel.indexOf('open(): void'), panel.indexOf('private render(): void'));
  const renderSection = panel.slice(panel.indexOf('private render(): void'));
  assert.ok(openSection.includes("this.backdropEl.addEventListener('click'"), 'Backdrop click listener must be bound once in open()');
  assert.ok(!renderSection.includes("this.backdropEl.addEventListener('click'"), 'render() must not re-attach backdrop click listeners');

  const renderer = readText('src/games/word-defense/rendering/PixiRenderer.ts');
  assert.ok(renderer.includes('autoStart: false'), 'PixiRenderer must disable duplicate Pixi autoStart ticker');
  assert.ok(renderer.includes('app.ticker.stop()'), 'PixiRenderer must stop internal Pixi ticker');
  assert.ok(renderer.includes('this.app.renderer.render(this.app.stage)'), 'PixiRenderer must render stage explicitly');
  assert.ok(renderer.includes('this.effects.clear()'), 'clearDynamicDisplay must clear effects on map load/restart');
  assert.ok(!renderer.includes('Math.max(0.016, dt)'), 'renderFrame must not advance animations when dt === 0');

  const loop = readText('src/games/word-defense/core/GameLoop.ts');
  assert.ok(loop.includes('pausedFrameRendered'), 'GameLoop must avoid 60 FPS redraws while paused');
  assert.ok(loop.includes('substeps >= 6 && this.accumulator > step'), 'GameLoop must clamp leftover accumulator after max substeps');

  const saveSvc = readText('src/games/word-defense/services/SaveService.ts');
  const disposeSection = saveSvc.slice(saveSvc.indexOf('dispose(): void'));
  assert.ok(disposeSection.includes('saveCloudGameData'), 'SaveService.dispose must flush pending cloud save');

  const wordSvc = readText('src/games/word-defense/services/WordService.ts');
  assert.ok(!wordSvc.includes("'shoes'"), 'WordService BASIC_FALLBACK_WORDS must not contain disallowed plural shoes');
  assert.ok(wordSvc.includes("'shoe'"), 'WordService BASIC_FALLBACK_WORDS must use canonical lemma shoe');
});

test('Wave 3 Frontend leaks, offline Service Worker, Error Boundary, i18n fallback & lemmaGuard -ed check', async () => {
  const favView = readText('frontend/components/favorites/FavoritesView.js');
  assert.ok(favView.includes("removeEventListener('resize', window._favStickyResizeHandler)"), 'FavoritesView must remove previous resize listener');

  const appLayout = readText('frontend/components/layout/AppLayout.js');
  assert.ok(appLayout.includes("removeEventListener('keydown', _drawerKeydownHandler)"), 'AppLayout must deduplicate document keydown listener');

  const sw = readText('frontend/sw.js');
  assert.ok(sw.includes("addEventListener('fetch'"), 'sw.js must implement a real fetch handler for offline support');
  assert.ok(sw.includes('myduo-video-cache-v1'), 'sw.js must preserve OTA video cache during activate cleanup');

  const indexHtml = readText('frontend/index.html');
  assert.ok(!indexHtml.includes('no-cache, no-store, must-revalidate'), 'index.html must not block PWA caching with no-store meta');
  assert.ok(indexHtml.includes("window.addEventListener('unhandledrejection'"), 'index.html must register global unhandledrejection boundary');
  assert.ok(indexHtml.includes("window.addEventListener('offline'"), 'index.html must register offline status indicator');

  // Verify lemmaGuard rejects common regular past-tense -ed verbs in non-Russian locales
  const { validateDictionaryLemma } = await import('../frontend/services/lemmaGuard.js');
  for (const [inflected, base] of [['walked', 'walk'], ['played', 'play'], ['studied', 'study'], ['worked', 'work']]) {
    const res = validateDictionaryLemma(inflected, { category: 'Elementary', translation: 'en past' });
    assert.equal(res.valid, false, `lemmaGuard must reject "${inflected}" regardless of UI locale`);
    assert.equal(res.suggestedBase, base, `lemmaGuard must suggest "${base}" for "${inflected}"`);
  }

  // Verify i18n per-key English fallback & WIDGET_TRANSLATIONS param interpolation
  const i18nSrc = readText('frontend/services/i18n.js');
  assert.ok(i18nSrc.includes("if (code !== 'en' && !translations['en'])"), 'ensureLocaleLoaded must background-load en fallback');
  assert.ok(i18nSrc.includes('return applyParams(WIDGET_TRANSLATIONS[lang][key])'), 'WIDGET_TRANSLATIONS must apply {param} interpolation');
});

test('Wave 3 Gate 1b does not silently skip HTTP 404', () => {
  const gates = readText('tests/release_quality_gates.test.mjs');
  assert.ok(!gates.includes('res.statusCode === 404'), 'Gate 1b must fail on HTTP 404 for app-ads.txt');
  assert.ok(!gates.includes('rootRes.statusCode === 404'), 'Gate 1b must fail on HTTP 404 for root homepage');
});
