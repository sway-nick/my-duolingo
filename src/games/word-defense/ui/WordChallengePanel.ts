import { GameEngine } from '../core/GameEngine';
import { WordDefenseStrings } from '../i18n/wordDefenseI18n';
import { HostBridge, WordCardOption, WordChallengeBatch } from '../types/game.types';
import {
  hyphenateTextForLocale,
  isLocaleHyphenated,
  isLocaleRtl,
  normalizeBaseLocale,
} from '../utils/syllableHyphenator';

export interface WordPanelCallbacks {
  onClose: () => void;
  onCorrect: (option: WordCardOption, goldAwarded: number) => void;
  onWrong: () => void;
}

export class WordChallengePanel {
  private readonly host: HostBridge;
  private readonly engine: GameEngine;
  private readonly callbacks: WordPanelCallbacks;
  private strings: WordDefenseStrings;

  private backdropEl: HTMLElement | null = null;
  private batch: WordChallengeBatch | null = null;
  private selectedIdx = 0; // first card by default
  private typedValue = '';
  private lastRewardToast = '';
  private rewardToastTimer: ReturnType<typeof setTimeout> | null = null;
  private keydownHandler: ((e: KeyboardEvent) => void) | null = null;

  constructor(
    host: HostBridge,
    engine: GameEngine,
    strings: WordDefenseStrings,
    callbacks: WordPanelCallbacks
  ) {
    this.host = host;
    this.engine = engine;
    this.strings = strings;
    this.callbacks = callbacks;
  }

  setStrings(strings: WordDefenseStrings): void {
    this.strings = strings;
  }

  isOpen(): boolean {
    return Boolean(this.backdropEl);
  }

  open(): void {
    if (this.backdropEl) return;
    this.engine.setWordModalOpen(true);
    this.batch = this.engine.generateWordBatch();
    this.selectedIdx = 0;
    this.typedValue = '';

    this.backdropEl = document.createElement('div');
    this.backdropEl.className = 'wd-word-modal-backdrop';
    document.body.appendChild(this.backdropEl);

    this.keydownHandler = (e: KeyboardEvent) => {
      if (!this.backdropEl) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        this.close();
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        this.handleSubmit();
        return;
      }
      // If system keyboard input is NOT focused, handle desktop hardware typing directly
      const activeTag = document.activeElement?.tagName;
      if (activeTag !== 'INPUT') {
        if (e.key === 'Backspace') {
          e.preventDefault();
          this.typedValue = this.typedValue.slice(0, -1);
          this.syncInputDisplay();
        } else if (/^[a-zA-Z]$/.test(e.key)) {
          e.preventDefault();
          this.typedValue += e.key.toLowerCase();
          this.syncInputDisplay();
        }
      }
    };
    window.addEventListener('keydown', this.keydownHandler);

    this.render();
  }

  private render(): void {
    if (!this.backdropEl || !this.batch) return;
    const str = this.strings;
    const streak = this.engine.state.streak;
    const useCustomKb =
      Boolean(this.host.renderEnglishKeyboard) &&
      (this.host.isCustomKeyboardEnabled ? this.host.isCustomKeyboardEnabled() : true);

    const baseLocale = normalizeBaseLocale(this.host.getInterfaceLanguage());
    const rtl = isLocaleRtl(baseLocale);
    const hyphenClass = isLocaleHyphenated(baseLocale) ? '' : ' is-no-hyphens';

    const cardsHtml = this.batch.options
      .map((opt, idx) => {
        const isSel = idx === this.selectedIdx;
        const favStar = opt.isFavorite ? '★ ' : '';
        const lenLabel = str.lettersCount.replace('{n}', String(opt.length));
        const promptHtml = this.escapeHtml(hyphenateTextForLocale(opt.promptTranslation, baseLocale));
        return `
          <button type="button" class="wd-word-card ${isSel ? 'is-selected' : ''}" data-wd-card="${idx}">
            <span class="wd-word-reward">+${opt.rewardGold} 🪙</span>
            <span class="wd-word-prompt${hyphenClass}" lang="${this.escapeAttr(baseLocale)}" dir="${rtl ? 'rtl' : 'ltr'}">${favStar}${promptHtml}</span>
            <span class="wd-word-len">${lenLabel}</span>
          </button>
        `;
      })
      .join('');

    this.backdropEl.innerHTML = `
      <div class="wd-word-modal" role="dialog" aria-modal="true">
        <div class="wd-word-modal-head">
          <div style="font-weight:900; font-size:15px;">🪙 ${str.goldModalTitle}</div>
          <span class="wd-slowmo-badge">⏳ ${str.slowMoBadge}</span>
        </div>

        ${
          this.lastRewardToast
            ? `<div class="wd-reward-toast">${this.escapeHtml(this.lastRewardToast)}</div>`
            : ''
        }

        ${
          streak > 0
            ? `<div style="font-size:12px; font-weight:800; color:#ea580c; text-align:center;">🔥 ${str.streakLabel}: ${streak}</div>`
            : ''
        }

        <div class="wd-word-cards-2">${cardsHtml}</div>

        <div class="wd-input-bar" dir="ltr">
          <input
            type="text"
            id="wd-word-input"
            class="wd-word-input"
            dir="ltr"
            autocomplete="off"
            autocapitalize="none"
            spellcheck="false"
            placeholder="${this.escapeAttr(str.typePlaceholder)}"
            value="${this.escapeAttr(this.typedValue)}"
            ${useCustomKb ? 'readonly' : ''}
          />
          <button type="button" id="wd-word-check-btn" class="wd-check-btn">${str.checkBtn}</button>
        </div>

        <div id="wd-kb-mount"></div>

        <button type="button" id="wd-word-close-btn" class="wd-back-battle-btn">
          ⚔️ ${str.backToBattle}
        </button>
      </div>
    `;

    this.backdropEl.querySelectorAll('[data-wd-card]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-wd-card'));
        if (!Number.isNaN(idx)) {
          this.selectedIdx = idx;
          const clickedOpt = this.batch?.options[idx];
          this.typedValue = clickedOpt?.hintRevealed
            ? clickedOpt.english.trim().charAt(0).toLowerCase()
            : '';
          this.render();
        }
      });
    });

    const inputEl = this.backdropEl.querySelector('#wd-word-input') as HTMLInputElement | null;
    if (inputEl && !useCustomKb) {
      inputEl.addEventListener('input', () => {
        this.typedValue = inputEl.value;
      });
      setTimeout(() => inputEl.focus(), 30);
    }

    this.backdropEl.querySelector('#wd-word-check-btn')?.addEventListener('click', () => {
      this.handleSubmit();
    });
    this.backdropEl.querySelector('#wd-word-close-btn')?.addEventListener('click', () => {
      this.close();
    });
    this.backdropEl.addEventListener('click', (e) => {
      if (e.target === this.backdropEl) this.close();
    });

    const kbMount = this.backdropEl.querySelector('#wd-kb-mount') as HTMLElement | null;
    if (kbMount && this.host.renderEnglishKeyboard) {
      this.host.renderEnglishKeyboard(kbMount, {
        showSymbolsRow: false,
        onChar: (ch) => {
          if (ch === ' ') return;
          this.typedValue += ch;
          this.syncInputDisplay();
        },
        onBackspace: () => {
          this.typedValue = this.typedValue.slice(0, -1);
          this.syncInputDisplay();
        },
        onToggleMode: () => {
          this.render();
        },
      });
    }
  }

  private syncInputDisplay(): void {
    const inputEl = this.backdropEl?.querySelector('#wd-word-input') as HTMLInputElement | null;
    if (inputEl) {
      inputEl.value = this.typedValue;
    }
  }

  private handleSubmit(): void {
    if (!this.batch) return;
    const option = this.batch.options[this.selectedIdx];
    if (!option) return;

    const res = this.engine.submitWordAnswer(option, this.typedValue);
    if (res.correct) {
      this.callbacks.onCorrect(option, res.goldAwarded);
      this.lastRewardToast = this.strings.correctToast.replace('{gold}', String(res.goldAwarded));
      if (this.rewardToastTimer) clearTimeout(this.rewardToastTimer);
      this.rewardToastTimer = setTimeout(() => {
        this.lastRewardToast = '';
        if (this.backdropEl) {
          const toastEl = this.backdropEl.querySelector('.wd-reward-toast');
          if (toastEl) toastEl.remove();
        }
      }, 1500);
      // Immediately refresh 2 cards so user can keep translating or return to battle
      this.batch = this.engine.generateWordBatch();
      this.selectedIdx = 0;
      this.typedValue = '';
      this.render();
    } else {
      this.callbacks.onWrong();
      this.typedValue = res.hintFirstLetter || '';
      this.syncInputDisplay();
      const inputEl = this.backdropEl?.querySelector('#wd-word-input') as HTMLInputElement | null;
      if (inputEl) {
        inputEl.classList.remove('is-wrong');
        void inputEl.offsetWidth;
        inputEl.classList.add('is-wrong');
      }
    }
  }

  close(): void {
    if (this.rewardToastTimer) {
      clearTimeout(this.rewardToastTimer);
      this.rewardToastTimer = null;
    }
    this.lastRewardToast = '';
    if (this.keydownHandler) {
      window.removeEventListener('keydown', this.keydownHandler);
      this.keydownHandler = null;
    }
    if (this.backdropEl) {
      this.backdropEl.remove();
      this.backdropEl = null;
    }
    this.engine.setWordModalOpen(false);
    this.callbacks.onClose();
  }

  private escapeHtml(s: string): string {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  private escapeAttr(s: string): string {
    return this.escapeHtml(s).replace(/"/g, '&quot;');
  }
}
