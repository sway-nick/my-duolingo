import { GameEngine } from './core/GameEngine';
import { getGameStrings } from './i18n/wordDefenseI18n';
import { GameScene } from './scenes/GameScene';
import { MenuScene } from './scenes/MenuScene';
import { SaveService } from './services/SaveService';
import { MusicService } from './services/MusicService';
import { SoundService } from './services/SoundService';
import { WordService } from './services/WordService';
import { ProgressSystem } from './systems/ProgressSystem';
import { WordChallengeSystem } from './systems/WordChallengeSystem';
import { HostBridge } from './types/game.types';
// @ts-ignore - esbuild bundles CSS as text
import wordDefenseCss from './styles/word-defense.css';

export interface MountedGameHandle {
  unmount: () => void;
  handleBackButton: () => boolean;
}

function injectStylesOnce(): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById('wd-game-styles')) return;
  const styleEl = document.createElement('style');
  styleEl.id = 'wd-game-styles';
  styleEl.textContent = wordDefenseCss;
  document.head.appendChild(styleEl);
}

export function mountWordDefense(container: HTMLElement, host: HostBridge): MountedGameHandle {
  injectStylesOnce();
  if (typeof document !== 'undefined') {
    document.documentElement.classList.add('wd-active-screen');
    document.body?.classList.add('wd-active-screen');
  }

  const root = document.createElement('div');
  root.className = 'wd-root';
  container.innerHTML = '';
  container.appendChild(root);

  let strings = getGameStrings(host.getInterfaceLanguage());
  const saveService = new SaveService(host);
  const progressSystem = new ProgressSystem(saveService);
  const wordService = new WordService(host);
  const wordChallengeSystem = new WordChallengeSystem(wordService);
  const soundService = new SoundService(host, progressSystem.getData().settings.soundEnabled);
  const musicService = new MusicService(host, progressSystem.getData().settings.soundEnabled);
  const engine = new GameEngine(wordChallengeSystem, progressSystem);

  let activeScene: 'menu' | 'battle' = 'menu';
  let gameScene: GameScene | null = null;

  const menuScene = new MenuScene(strings, progressSystem, {
    onPlayMap: async (mapId) => {
      activeScene = 'battle';
      musicService.unlock();
      if (typeof document !== 'undefined') {
        document.documentElement.classList.add('wd-battle-active');
        document.body?.classList.add('wd-battle-active');
      }
      root.innerHTML = '';
      if (gameScene) gameScene.destroy();
      gameScene = new GameScene(host, engine, progressSystem, soundService, musicService, strings, {
        onBackToMenu: () => {
          showMenu();
        },
      });
      root.appendChild(gameScene.el);
      await gameScene.start(mapId, 'menu');
    },
    onExitToApp: () => {
      host.trackEvent?.('word_defense_exit', { from_scene: activeScene });
      host.onExitToApp();
    },
    onSettingsChanged: () => {
      const enabled = progressSystem.getData().settings.soundEnabled;
      soundService.setEnabled(enabled);
      musicService.setEnabled(enabled);
    },
  });

  function showMenu(): void {
    musicService.stop();
    if (gameScene) {
      gameScene.destroy();
      gameScene = null;
    }
    activeScene = 'menu';
    if (typeof document !== 'undefined') {
      document.documentElement.classList.remove('wd-battle-active');
      document.body?.classList.remove('wd-battle-active');
    }
    root.innerHTML = '';
    menuScene.setStrings(strings);
    menuScene.render();
    root.appendChild(menuScene.el);
    host.trackScreen?.('word_defense_menu', 'GameScreen');
  }

  // Hydrate cloud save non-blockingly and re-render menu if still on menu
  progressSystem
    .hydrateCloud()
    .then(() => {
      const enabled = progressSystem.getData().settings.soundEnabled;
      soundService.setEnabled(enabled);
      musicService.setEnabled(enabled);
      if (activeScene === 'menu') menuScene.render();
    })
    .catch(() => {});

  const onLangChanged = () => {
    strings = getGameStrings(host.getInterfaceLanguage());
    if (activeScene === 'menu') menuScene.setStrings(strings);
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('myduo:lang_changed', onLangChanged);
  }

  host.trackEvent?.('word_defense_opened', { locale: host.getInterfaceLanguage() });
  host.setKeepScreenOn?.(true);
  host.lockPortraitOrientation?.(true);
  showMenu();

  return {
    handleBackButton: () => {
      if (activeScene === 'battle' && gameScene) {
        if (gameScene.handleBackButton()) return true;
        showMenu();
        return true;
      }
      return false;
    },
    unmount: () => {
      host.setKeepScreenOn?.(false);
      host.lockPortraitOrientation?.(false);
      if (typeof window !== 'undefined') {
        window.removeEventListener('myduo:lang_changed', onLangChanged);
      }
      if (gameScene) {
        gameScene.destroy();
        gameScene = null;
      }
      engine.destroy();
      musicService.dispose();
      soundService.dispose();
      saveService.dispose();
      root.remove();
      if (typeof document !== 'undefined') {
        document.documentElement.classList.remove('wd-active-screen');
        document.documentElement.classList.remove('wd-battle-active');
        document.body?.classList.remove('wd-active-screen');
        document.body?.classList.remove('wd-battle-active');
      }
    },
  };
}
