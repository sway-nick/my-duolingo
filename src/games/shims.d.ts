declare module '*.css' {
  const content: string;
  export default content;
}

declare module './dist/word-defense.bundle.js' {
  import type { HostBridge } from './word-defense/types/game.types';
  export function mountWordDefense(
    container: HTMLElement,
    host: HostBridge
  ): { unmount: () => void; handleBackButton: () => boolean };
}
