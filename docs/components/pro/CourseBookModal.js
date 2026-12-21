import { getInterfaceLanguage } from '../../services/i18n.js?v=433.0';
import { RTL_LOCALES } from '../../config/locales.js?v=433.0';
import { isProActive } from '../../services/proState.js?v=433.0';
import { ProService } from '../../services/proService.js?v=433.0';
import { getWords, getUserFavorites } from '../../services/api.js?v=433.0';
import { getCurrentUser } from '../../services/authService.js?v=433.0';
import { getCourseBookStrings } from './courseBookI18n.js?v=433.0';
import { buildCourseBookHtml, exportCourseBookPdf } from '../../services/courseBookExportService.js?v=433.0';
import { getAllCollectionsSummary, getCollectionWords } from '../../services/collectionsService.js?v=433.0';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function openCourseBookModal(options = {}) {
  if (typeof document === 'undefined') return Promise.resolve('closed');
  if (document.getElementById('eb-course-book-modal')) return Promise.resolve('closed');

  const lang = getInterfaceLanguage() || 'en';
  const baseLang = String(lang).toLowerCase().split(/[-_]/)[0];
  const isRtl = RTL_LOCALES.has(baseLang);
  const s = getCourseBookStrings(lang);
  const isPro = isProActive();

  let allWords = Array.isArray(options.allWords)
    ? options.allWords
    : (Array.isArray(options.allWords?.data) ? options.allWords.data : []);
  if (allWords.length === 0) {
    try {
      const res = await getWords();
      allWords = Array.isArray(res) ? res : (Array.isArray(res?.data) ? res.data : []);
    } catch (_) {
      allWords = [];
    }
  }

  let favoriteWords = [];
  try {
    const favIds = getUserFavorites();
    const favSet = new Set(Array.isArray(favIds) ? favIds.map(String) : []);
    favoriteWords = (allWords || []).filter((w) => w && w.id != null && favSet.has(String(w.id)));
  } catch (_) {
    favoriteWords = [];
  }

  let userName = '';
  try {
    const user = getCurrentUser();
    if (user && user.id && user.id !== 'guest' && !String(user.id).startsWith('guest_')) {
      userName = user.name || (user.email ? user.email.split('@')[0] : '');
    }
  } catch (_) {}

  if (typeof window !== 'undefined' && window.trackScreen) {
    window.trackScreen('course_pdf_modal', 'CourseBookModal');
  }
  if (typeof window !== 'undefined' && window.trackEvent) {
    window.trackEvent('course_pdf_open', { is_pro: isPro });
  }

  const sectionDefs = [
    { key: 'tenses', label: s.book_sec_tenses, checked: true, disabled: false },
    { key: 'microrules', label: s.book_sec_microrules, checked: true, disabled: false },
    { key: 'reference', label: s.book_sec_reference, checked: true, disabled: false },
    { key: 'irregular', label: s.book_sec_irregular, checked: true, disabled: false },
    { key: 'spoken', label: s.book_sec_spoken, checked: true, disabled: false },
    { key: 'pairs', label: s.book_sec_pairs, checked: true, disabled: false },
    {
      key: 'favorites',
      label: `${s.book_sec_favorites} (${favoriteWords.length})`,
      checked: favoriteWords.length > 0,
      disabled: favoriteWords.length === 0,
    },
  ];

  const EXCLUDED_DUP_COLS = new Set(['antonyms', 'tricky_sounds', 'confusing_words']);
  let colSummary = { customCollections: [], builtinCollections: [] };
  try {
    colSummary = getAllCollectionsSummary(allWords) || colSummary;
  } catch (_) {}

  const folderDefs = [];
  for (const col of (colSummary.customCollections || [])) {
    if (!col || !col.id) continue;
    const icon = col.icon || '📘';
    const title = col.title || col.id;
    const count = Number(col.count || 0);
    folderDefs.push({
      id: col.id,
      icon,
      title,
      label: `${icon} ${title} (${count})`,
      checked: count > 0,
      disabled: count === 0,
    });
  }
  for (const col of (colSummary.builtinCollections || [])) {
    if (!col || !col.id || EXCLUDED_DUP_COLS.has(col.id)) continue;
    const icon = col.icon || '📂';
    const title = col.title || col.id;
    const count = Number(col.count || 0);
    folderDefs.push({
      id: col.id,
      icon,
      title,
      label: `${icon ? `${icon} ` : ''}${title} (${count})`,
      checked: false,
      disabled: count === 0,
    });
  }
  const folderById = new Map(folderDefs.map((f) => [f.id, f]));

  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.id = 'eb-course-book-modal';
    overlay.dir = isRtl ? 'rtl' : 'ltr';
    overlay.style.cssText = [
      'position:fixed',
      'inset:0',
      'z-index:10040',
      'background:rgba(15,23,42,0.72)',
      'backdrop-filter:blur(6px)',
      'display:flex',
      'align-items:center',
      'justify-content:center',
      'padding:16px',
    ].join(';');

    overlay.innerHTML = `
      <div style="width:100%;max-width:440px;background:var(--card-bg,#ffffff);color:var(--text-main,#0f172a);border:1px solid var(--border-color,rgba(148,163,184,0.28));border-radius:20px;padding:20px 18px;box-shadow:0 24px 48px rgba(0,0,0,0.28);position:relative;max-height:86vh;display:flex;flex-direction:column;overflow:hidden;">
        <button type="button" id="eb-book-close-btn" aria-label="Close" style="position:absolute;top:12px;${isRtl ? 'left' : 'right'}:12px;width:32px;height:32px;border-radius:50%;border:none;background:rgba(148,163,184,0.2);color:var(--text-main,#0f172a);font-size:18px;cursor:pointer;display:flex;align-items:center;justify-content:center;z-index:2;">✕</button>

        <div style="flex-shrink:0;">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;padding-inline-end:32px;">
            <span style="font-size:22px;line-height:1;">📄</span>
            <h2 style="margin:0;font-size:19px;font-weight:800;line-height:1.25;">${escapeHtml(s.book_modal_title)}</h2>
            <span style="padding:3px 8px;border-radius:999px;background:linear-gradient(135deg,#f59e0b,#ea580c);color:#fff;font-size:11px;font-weight:800;">PRO</span>
          </div>

          <p style="margin:0 0 12px;font-size:13px;line-height:1.4;color:var(--text-muted,#64748b);">
            ${escapeHtml(s.book_modal_desc)}
          </p>

          ${!isPro ? `
            <div style="margin:0 0 12px;padding:10px 12px;border-radius:12px;background:rgba(245,158,11,0.14);border:1px solid rgba(245,158,11,0.35);font-size:12.5px;font-weight:600;line-height:1.4;">
              🔒 ${escapeHtml(s.book_pro_locked_hint)}
            </div>
          ` : ''}
        </div>

        <div id="eb-book-sections" style="display:flex;flex-direction:column;gap:8px;flex:1 1 auto;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;margin-bottom:14px;padding-inline-end:4px;">
          ${sectionDefs.map((sec) => {
            const isDisabled = !isPro || sec.disabled;
            return `
              <label style="display:flex;align-items:center;gap:10px;padding:9px 11px;border-radius:12px;border:1px solid var(--border-color,rgba(148,163,184,0.25));background:var(--bg-hover,rgba(148,163,184,0.08));cursor:${isDisabled ? 'default' : 'pointer'};opacity:${sec.disabled ? '0.55' : '1'};font-size:13.5px;font-weight:600;flex-shrink:0;">
                <input type="checkbox" data-book-sec="${escapeHtml(sec.key)}" ${sec.checked ? 'checked' : ''} ${isDisabled ? 'disabled' : ''} style="width:17px;height:17px;accent-color:#ea580c;flex-shrink:0;" />
                <span style="flex:1;">${escapeHtml(sec.label)}</span>
                ${!isPro ? '<span style="font-size:12px;">🔒</span>' : ''}
              </label>
            `;
          }).join('')}
          ${folderDefs.map((col) => {
            const isDisabled = !isPro || col.disabled;
            return `
              <label style="display:flex;align-items:center;gap:10px;padding:9px 11px;border-radius:12px;border:1px solid var(--border-color,rgba(148,163,184,0.25));background:var(--bg-hover,rgba(148,163,184,0.08));cursor:${isDisabled ? 'default' : 'pointer'};opacity:${col.disabled ? '0.55' : '1'};font-size:13.5px;font-weight:600;flex-shrink:0;">
                <input type="checkbox" data-book-col="${escapeHtml(col.id)}" data-col-title="${escapeHtml(col.title)}" data-col-icon="${escapeHtml(col.icon)}" ${col.checked ? 'checked' : ''} ${isDisabled ? 'disabled' : ''} style="width:17px;height:17px;accent-color:#ea580c;flex-shrink:0;" />
                <span style="flex:1;">${escapeHtml(col.label)}</span>
                ${!isPro ? '<span style="font-size:12px;">🔒</span>' : ''}
              </label>
            `;
          }).join('')}
        </div>

        <div style="flex-shrink:0;">
          <div id="eb-book-status" style="display:none;margin-bottom:10px;padding:8px 10px;border-radius:10px;font-size:12.5px;font-weight:600;text-align:center;background:rgba(239,68,68,0.14);"></div>

          ${isPro ? `
            <button type="button" id="eb-book-export-btn" class="primary-button btn-orange" style="width:100%;min-height:46px;border-radius:18px !important;font-size:15px;font-weight:800;border:none;cursor:pointer;background:linear-gradient(135deg,#f59e0b,#ea580c);color:#fff;box-shadow:0 6px 16px rgba(234,88,12,0.35);">
              📄 ${escapeHtml(s.book_btn_export)}
            </button>
          ` : `
            <button type="button" id="eb-book-unlock-pro-btn" class="primary-button btn-orange" style="width:100%;min-height:46px;border-radius:18px !important;font-size:15px;font-weight:800;border:none;cursor:pointer;background:linear-gradient(135deg,#f59e0b,#ea580c);color:#fff;box-shadow:0 6px 16px rgba(234,88,12,0.35);margin-bottom:9px;">
              ⭐ ${escapeHtml(s.book_btn_unlock_pro)}
            </button>
            <button type="button" id="eb-book-preview-btn" class="secondary-button" style="width:100%;min-height:42px;border-radius:18px !important;font-size:14px;font-weight:700;cursor:pointer;">
              📄 ${escapeHtml(s.book_btn_preview)}
            </button>
          `}
        </div>
      </div>
    `;

    let closed = false;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        finish('closed');
      }
    };
    const finish = (outcome) => {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', onKeyDown);
      overlay.remove();
      resolve(outcome);
    };
    document.addEventListener('keydown', onKeyDown);

    overlay.querySelector('#eb-book-close-btn')?.addEventListener('click', () => finish('closed'));
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) finish('closed');
    });

    const showErr = (msg) => {
      const el = overlay.querySelector('#eb-book-status');
      if (!el) return;
      el.textContent = msg;
      el.style.display = 'block';
    };

    const runExport = async (btn, isPreviewOnly) => {
      if (!btn || btn.disabled) return;
      const sections = {};
      const selectedCollections = [];
      let selectedCount = 0;
      if (!isPreviewOnly) {
        let checkedCoreCount = 0;
        overlay.querySelectorAll('input[data-book-sec]').forEach((cb) => {
          const key = cb.getAttribute('data-book-sec');
          const checked = Boolean(cb.checked && !cb.disabled);
          sections[key] = checked;
          if (checked) checkedCoreCount++;
        });
        overlay.querySelectorAll('input[data-book-col]').forEach((cb) => {
          if (!cb.checked || cb.disabled) return;
          const colId = cb.getAttribute('data-book-col');
          if (!colId) return;
          const def = folderById.get(colId);
          const words = getCollectionWords(colId, allWords);
          if (Array.isArray(words) && words.length > 0) {
            selectedCollections.push({
              id: colId,
              title: def?.title || cb.getAttribute('data-col-title') || colId,
              icon: def?.icon || cb.getAttribute('data-col-icon') || '',
              words,
            });
          }
        });
        selectedCount = checkedCoreCount + selectedCollections.length;
        if (selectedCount === 0) {
          showErr(s.book_select_one);
          return;
        }
      }

      btn.disabled = true;
      const prevHtml = btn.innerHTML;
      btn.textContent = `⏳ ${s.book_generating}`;
      try {
        const html = buildCourseBookHtml({
          lang,
          sections,
          selectedCollections,
          allWords,
          favoriteWords,
          userName,
          isPreviewOnly,
        });
        if (typeof window !== 'undefined' && window.trackEvent) {
          window.trackEvent('course_pdf_export', {
            is_preview: isPreviewOnly,
            sections_count: isPreviewOnly ? 5 : selectedCount,
          });
        }
        await exportCourseBookPdf(
          html,
          isPreviewOnly ? 'English_Breakfast_Course_Preview' : 'English_Breakfast_Course'
        );
      } finally {
        if (!closed && btn.isConnected) {
          btn.disabled = false;
          btn.innerHTML = prevHtml;
        }
      }
    };

    overlay.querySelector('#eb-book-export-btn')?.addEventListener('click', (e) => {
      runExport(e.currentTarget, false);
    });

    overlay.querySelector('#eb-book-preview-btn')?.addEventListener('click', (e) => {
      runExport(e.currentTarget, true);
    });

    overlay.querySelector('#eb-book-unlock-pro-btn')?.addEventListener('click', () => {
      finish('paywall');
      ProService.openPaywall('course_pdf');
    });

    document.body.appendChild(overlay);
  });
}
