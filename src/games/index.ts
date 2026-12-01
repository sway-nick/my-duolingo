import type { HostBridge } from './word-defense/types/game.types';

let activeHandle: { unmount: () => void; handleBackButton: () => boolean } | null = null;

export async function mountGamesTab(container: HTMLElement, host: HostBridge): Promise<void> {
  unmountGamesTab();
  // Lazy-load the Word Defense + PixiJS v8 bundle only when the user actually opens Games
  // @ts-expect-error External runtime ESM bundle built into frontend/games/dist/word-defense.bundle.js
  const mod = (await import('./dist/word-defense.bundle.js')) as typeof import('./word-defense/index');
  activeHandle = mod.mountWordDefense(container, host);
}

export function handleGamesBackButton(): boolean {
  if (activeHandle && typeof activeHandle.handleBackButton === 'function') {
    return activeHandle.handleBackButton();
  }
  return false;
}

export function unmountGamesTab(): void {
  if (activeHandle) {
    try {
      activeHandle.unmount();
    } catch (err) {
      console.error('[Games] Failed to unmount cleanly:', err);
    }
    activeHandle = null;
  }
}
