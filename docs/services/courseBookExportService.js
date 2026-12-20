import { TENSE_CONSTRUCTIONS, getLocalizedTenseConstruction } from '../components/favorites/tenseConstructionsData.js?v=433.0';
import { PASSIVE_MATRIX_CELLS, getPassiveMatrixStrings } from '../components/favorites/passiveMatrixData.js?v=433.0';
import { MICRO_RULES, getLocalizedMicroRule } from '../components/favorites/microRulesData.js?v=433.0';
import { PREPOSITIONS_GROUPS, PREPOSITIONS_META_I18N } from '../components/favorites/prepositionsData.js?v=433.0';
import { PRONOUNS_MATRIX, PRONOUNS_GROUPS, PRONOUNS_META_I18N } from '../components/favorites/pronounsData.js?v=433.0';
import { CONJUNCTIONS_SECTIONS, CONJUNCTIONS_META_I18N } from '../components/favorites/conjunctionsData.js?v=433.0';
import {
  IRREGULAR_VERB_PACKS,
  getIrregularPacksStrings,
  getLocalizedPackText,
  groupIrregularVerbsByPack,
} from '../components/favorites/irregularVerbsPacksData.js?v=433.0';
import { SPOKEN_ENGLISH_ITEMS, getLocalizedSpokenItem } from '../components/favorites/spokenEnglishData.js?v=433.0';
import { ANTONYMS_PAIRS, TRICKY_SOUNDS_PAIRS, CONFUSING_WORDS_PAIRS } from './confusablePairsData.js?v=433.0';
import { getWordTranslation, getInterfaceLanguage } from './i18n.js?v=433.0';
import { RTL_LOCALES } from '../config/locales.js?v=433.0';
import { getCourseBookStrings } from '../components/pro/courseBookI18n.js?v=433.0';

const GOOGLE_PLAY_URL = 'https://play.google.com/store/apps/details?id=com.englishbreakfast.app';
const GOOGLE_PLAY_QR_SVG = '<svg role="img" aria-label="Google Play QR" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 41 41" shape-rendering="crispEdges"><path fill="#ffffff" d="M0 0h41v41H0z"/><path stroke="#0f172a" d="M2 2.5h7m2 0h2m4 0h2m4 0h1m1 0h1m1 0h2m1 0h1m1 0h7M2 3.5h1m5 0h1m4 0h1m1 0h1m1 0h1m1 0h2m1 0h1m3 0h4m2 0h1m5 0h1M2 4.5h1m1 0h3m1 0h1m1 0h1m5 0h1m1 0h1m4 0h3m2 0h1m3 0h1m1 0h3m1 0h1M2 5.5h1m1 0h3m1 0h1m1 0h2m2 0h1m2 0h4m1 0h1m1 0h2m1 0h3m2 0h1m1 0h3m1 0h1M2 6.5h1m1 0h3m1 0h1m1 0h2m2 0h2m3 0h7m4 0h1m1 0h1m1 0h3m1 0h1M2 7.5h1m5 0h1m1 0h4m1 0h1m1 0h3m3 0h1m3 0h1m1 0h2m1 0h1m5 0h1M2 8.5h7m1 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h7M10 9.5h1m2 0h8m2 0h3m4 0h1M2 10.5h1m1 0h5m2 0h5m2 0h1m5 0h5m3 0h5M4 11.5h4m4 0h6m1 0h2m1 0h5m3 0h1m2 0h1m3 0h1M3 12.5h2m2 0h4m2 0h1m1 0h1m1 0h3m1 0h1m1 0h2m1 0h4m2 0h2m1 0h1m1 0h2M3 13.5h1m1 0h3m1 0h1m1 0h3m1 0h3m3 0h3m4 0h2m2 0h2m1 0h1m2 0h1M3 14.5h1m1 0h1m1 0h3m1 0h4m1 0h4m1 0h2m1 0h1m1 0h3m2 0h4m1 0h3M7 15.5h1m1 0h1m1 0h3m2 0h1m1 0h1m1 0h4m1 0h2m3 0h1m2 0h1M3 16.5h1m1 0h4m1 0h1m2 0h3m1 0h1m2 0h1m2 0h1m4 0h4m1 0h3m1 0h2M2 17.5h2m1 0h2m2 0h1m1 0h1m2 0h5m4 0h1m4 0h1m1 0h1m2 0h2m2 0h2M4 18.5h8m1 0h2m1 0h1m3 0h1m1 0h1m1 0h2m1 0h3m1 0h2m1 0h1m1 0h1M3 19.5h1m1 0h1m5 0h4m2 0h2m5 0h2m1 0h1m2 0h1m2 0h1m2 0h2M3 20.5h4m1 0h2m1 0h1m1 0h3m6 0h1m1 0h1m3 0h4m2 0h1m2 0h2M3 21.5h1m1 0h1m1 0h1m1 0h1m1 0h1m2 0h1m3 0h1m1 0h1m2 0h4m5 0h3m3 0h1M3 22.5h3m1 0h4m1 0h3m1 0h1m2 0h1m2 0h1m1 0h1m1 0h4m1 0h2m1 0h3M2 23.5h1m7 0h2m4 0h1m1 0h8m4 0h1m4 0h1M4 24.5h2m2 0h3m1 0h1m1 0h1m2 0h3m2 0h2m5 0h1m1 0h5m1 0h2M6 25.5h2m8 0h2m1 0h2m2 0h1m1 0h1m2 0h1m1 0h2m1 0h2m2 0h1M3 26.5h1m3 0h4m1 0h1m2 0h1m2 0h1m4 0h1m1 0h1m1 0h2m1 0h3m1 0h1m1 0h2M2 27.5h4m1 0h1m2 0h3m1 0h1m2 0h1m2 0h1m1 0h2m1 0h1m4 0h1m4 0h1M2 28.5h1m1 0h1m3 0h3m4 0h1m1 0h2m2 0h1m6 0h3m1 0h2m2 0h3M2 29.5h1m1 0h2m1 0h1m1 0h3m1 0h3m1 0h1m3 0h3m2 0h1m1 0h2m1 0h4M2 30.5h1m1 0h1m2 0h6m2 0h1m1 0h1m1 0h1m1 0h1m2 0h1m1 0h2m2 0h9M10 31.5h1m4 0h1m2 0h1m2 0h2m2 0h1m1 0h1m1 0h2m3 0h2m1 0h1M2 32.5h7m2 0h1m2 0h5m1 0h1m1 0h1m1 0h1m2 0h1m2 0h1m1 0h1m1 0h1m1 0h1m1 0h1M2 33.5h1m5 0h1m1 0h2m3 0h1m1 0h1m3 0h2m2 0h2m1 0h3m3 0h2m1 0h1M2 34.5h1m1 0h3m1 0h1m1 0h1m1 0h3m1 0h2m2 0h5m1 0h9m1 0h1m1 0h1M2 35.5h1m1 0h3m1 0h1m1 0h2m1 0h3m1 0h2m4 0h1m1 0h1m1 0h1m3 0h2m1 0h1m1 0h1m1 0h1M2 36.5h1m1 0h3m1 0h1m1 0h2m2 0h1m7 0h3m1 0h6m4 0h3M2 37.5h1m5 0h1m2 0h2m1 0h1m1 0h1m1 0h1m1 0h1m2 0h3m3 0h3m2 0h1m3 0h1M2 38.5h7m1 0h2m2 0h3m2 0h1m6 0h3m3 0h1m1 0h5"/></svg>';

function renderPlayCtaBox(s, { includeQr = true, extraStyle = '' } = {}) {
  const styleAttr = extraStyle ? ` style="${extraStyle}"` : '';
  const textBlock = `
    <div class="cta-qr-body">
      <strong>📱 ${escapeHtml(s.book_open_app_cta)}</strong>
      <div class="small muted">${escapeHtml(s.book_play_cta)}</div>
      <div class="tiny mono" dir="ltr">${GOOGLE_PLAY_URL}</div>
    </div>
  `;
  if (!includeQr) {
    return `<div class="cta-box avoid-break"${styleAttr}>${textBlock}</div>`;
  }
  return `
    <div class="cta-box cta-with-qr avoid-break"${styleAttr}>
      <div class="cta-qr-wrap">${GOOGLE_PLAY_QR_SVG}</div>
      ${textBlock}
    </div>
  `;
}

function escapeHtml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function pickLocalized(map, lang = 'en') {
  if (map == null) return '';
  if (typeof map === 'string') return map;
  if (typeof map !== 'object') return String(map);
  const raw = String(lang || 'en').toLowerCase().trim();
  const base = raw.split(/[-_]/)[0];
  return map[raw] ?? map[base] ?? map.en ?? map.ru ?? '';
}

function buildWordMap(allWords = []) {
  const map = new Map();
  if (!Array.isArray(allWords)) return map;
  for (const w of allWords) {
    const key = String(w?.word || '').trim().toLowerCase();
    if (key && !map.has(key)) {
      map.set(key, w);
    }
  }
  return map;
}

function formatTranslation(wordObj, lang) {
  if (!wordObj) return '';
  const tr = getWordTranslation(wordObj, lang);
  if (Array.isArray(tr)) return tr.filter(Boolean).join(' — ');
  return String(tr || '');
}

function renderTensesChapter(s, lang, chapterNum) {
  const passiveStrings = getPassiveMatrixStrings(lang);
  const cardsHtml = TENSE_CONSTRUCTIONS.map((tc) => {
    const loc = getLocalizedTenseConstruction(tc, lang) || {};
    const f = tc.formula && typeof tc.formula === 'object' ? tc.formula : {};
    const markers = Array.isArray(tc.markers) ? tc.markers.join(', ') : '';
    const examples = Array.isArray(loc.examples) ? loc.examples.slice(0, 2) : [];
    return `
      <div class="card avoid-break">
        <div class="card-head">
          <span class="card-title" dir="ltr">${escapeHtml(tc.title)}</span>
          ${tc.level ? `<span class="badge">${escapeHtml(tc.level)}</span>` : ''}
        </div>
        ${loc.subtitle ? `<div class="muted small">${escapeHtml(loc.subtitle)}</div>` : ''}
        <div class="formula-box" dir="ltr">
          ${f.pos ? `<div><strong>+</strong> ${escapeHtml(f.pos)}</div>` : ''}
          ${f.neg ? `<div><strong>−</strong> ${escapeHtml(f.neg)}</div>` : ''}
          ${f.ques ? `<div><strong>?</strong> ${escapeHtml(f.ques)}</div>` : ''}
        </div>
        ${loc.purpose ? `<p class="body-text">${escapeHtml(loc.purpose)}</p>` : ''}
        ${markers ? `<div class="markers-line"><span class="muted small">Markers:</span> <span dir="ltr">${escapeHtml(markers)}</span></div>` : ''}
        ${examples.length > 0 ? `
          <div class="examples-list">
            ${examples.map((ex) => `
              <div class="ex-row">
                <span class="en-text" dir="ltr">${escapeHtml(ex.en)}</span>
                ${ex.tr ? `<span class="tr-text"> — ${escapeHtml(ex.tr)}</span>` : ''}
              </div>
            `).join('')}
          </div>
        ` : ''}
      </div>
    `;
  }).join('');

  const passiveRows = Object.values(PASSIVE_MATRIX_CELLS).map((cell) => {
    if (!cell) return '';
    if (cell.notUsed) {
      return `
        <tr>
          <td dir="ltr"><strong>${escapeHtml(cell.title)}</strong></td>
          <td colspan="2" class="muted">${escapeHtml(passiveStrings.notUsedBadge || '—')}</td>
        </tr>
      `;
    }
    return `
      <tr>
        <td dir="ltr"><strong>${escapeHtml(cell.title)}</strong></td>
        <td dir="ltr"><code>${escapeHtml(cell.pos)}</code></td>
        <td><div dir="ltr">${escapeHtml(cell.example || '')}</div></td>
      </tr>
    `;
  }).join('');

  return `
    <section class="book-chapter">
      <h2 class="chapter-title">${chapterNum}. ${escapeHtml(s.book_sec_tenses)}</h2>
      <div class="two-col-grid">${cardsHtml}</div>
      <div class="subsection avoid-break" style="margin-top: 14px;">
        <h3 class="sub-title">${escapeHtml(passiveStrings.passiveVoiceBtn || 'Passive Voice')}</h3>
        <p class="muted small">${escapeHtml(passiveStrings.passiveHint || '')}</p>
        <table class="book-table">
          <thead>
            <tr>
              <th>Tense</th>
              <th>${escapeHtml(s.book_formula_col)}</th>
              <th>${escapeHtml(s.book_example_col)}</th>
            </tr>
          </thead>
          <tbody>${passiveRows}</tbody>
        </table>
      </div>
    </section>
  `;
}

function renderMicroRuleCard(mr, lv, lang) {
  const loc = getLocalizedMicroRule(mr, lang) || {};
  const examples = Array.isArray(loc.examples) ? loc.examples.slice(0, 2) : [];
  let tableHtml = '';
  if (loc.table && Array.isArray(loc.table.headers) && Array.isArray(loc.table.rows)) {
    tableHtml = `
      <table class="book-table compact-table" style="margin: 6px 0;">
        <thead><tr>${loc.table.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead>
        <tbody>${loc.table.rows.map((r) => `<tr>${r.map((cell) => `<td dir="ltr">${escapeHtml(cell)}</td>`).join('')}</tr>`).join('')}</tbody>
      </table>
    `;
  }
  return `
    <div class="card avoid-break">
      <div class="card-head">
        <span class="card-title">#${escapeHtml(mr.id)} ${escapeHtml(loc.title || '')}</span>
        <span class="badge">${escapeHtml(lv)}</span>
      </div>
      ${loc.rule ? `<p class="body-text">${escapeHtml(loc.rule)}</p>` : ''}
      ${tableHtml}
      ${examples.length > 0 ? `
        <div class="examples-list">
          ${examples.map((ex) => `
            <div class="ex-row">
              <span class="en-text" dir="ltr">${escapeHtml(ex.en)}</span>
              ${ex.tr ? `<span class="tr-text"> — ${escapeHtml(ex.tr)}</span>` : ''}
            </div>
          `).join('')}
        </div>
      ` : ''}
    </div>
  `;
}

function renderPronounsMatrixTable(lang) {
  const pronMeta = pickLocalized(PRONOUNS_META_I18N, lang);
  const h = PRONOUNS_MATRIX.headers || {};
  const cols = ['person', 'subject', 'object', 'possessiveDep', 'possessiveAbs', 'reflexive'];
  return `
    <div class="subsection avoid-break">
      <h3 class="sub-title">${escapeHtml(pronMeta?.matrixTitle || pronMeta?.tileTitle || 'Pronouns')}</h3>
      <table class="book-table compact-table">
        <thead>
          <tr>${cols.map((c) => `<th>${escapeHtml(pickLocalized(h[c], lang) || c)}</th>`).join('')}</tr>
        </thead>
        <tbody>
          ${(PRONOUNS_MATRIX.rows || []).map((row) => `
            <tr>
              <td>${escapeHtml(pickLocalized(row.personLabel, lang))}</td>
              <td dir="ltr"><strong>${escapeHtml(row.subject?.word || '')}</strong><div class="tiny muted">${escapeHtml(pickLocalized(row.subject?.tr, lang))}</div></td>
              <td dir="ltr"><strong>${escapeHtml(row.object?.word || '')}</strong></td>
              <td dir="ltr"><strong>${escapeHtml(row.possessiveDep?.word || '')}</strong></td>
              <td dir="ltr"><strong>${escapeHtml(row.possessiveAbs?.word || '')}</strong></td>
              <td dir="ltr"><strong>${escapeHtml(row.reflexive?.word || '')}</strong></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function renderIrregularPackCard(pack, lang, wordMap, maxVerbs = Infinity) {
  const title = getLocalizedPackText(pack.title, lang);
  const mnemonic = getLocalizedPackText(pack.mnemonic, lang);
  const hasPackWords = Array.isArray(pack.words) && pack.words.length > 0;
  const rows = hasPackWords
    ? pack.words.slice(0, maxVerbs).map((w) => {
        const tr = formatTranslation(w, lang);
        return `<div class="pair-line"><strong dir="ltr">${escapeHtml(w.word)}</strong>${tr ? ` <span class="muted">— ${escapeHtml(tr)}</span>` : ''}</div>`;
      }).join('')
    : (pack.verbs || []).slice(0, maxVerbs).map((v) => {
        const match = wordMap.get(String(v).toLowerCase());
        const tr = match ? formatTranslation(match, lang) : '';
        return `<div class="pair-line"><strong dir="ltr">${escapeHtml(match ? match.word : v)}</strong>${tr ? ` <span class="muted">— ${escapeHtml(tr)}</span>` : ''}</div>`;
      }).join('');

  return `
    <div class="card avoid-break">
      <div class="card-head">
        <span class="card-title">${escapeHtml(title)}</span>
        <span class="badge">${escapeHtml(pack.cefr || '')} · ${escapeHtml(pack.patternBadge || '')}</span>
      </div>
      ${mnemonic ? `<p class="muted tiny">${escapeHtml(mnemonic)}</p>` : ''}
      <div class="two-col-mini">${rows}</div>
    </div>
  `;
}

function renderSpokenCard(item, idx, lang) {
  const loc = getLocalizedSpokenItem(item, lang);
  const expl = pickLocalized(loc.explanations, lang);
  return `
    <div class="card avoid-break">
      <div class="card-head">
        <span class="card-title" dir="ltr">#${idx + 1} ${escapeHtml(loc.spoken)}</span>
        <span class="badge-sm" dir="ltr">${escapeHtml(loc.formal)}</span>
      </div>
      ${loc.example ? `<div class="en-text small" dir="ltr">${escapeHtml(loc.example)}</div>` : ''}
      ${expl ? `<div class="muted tiny">${escapeHtml(expl)}</div>` : ''}
    </div>
  `;
}

function renderPairsBlocks(lang, allWords, limits = null) {
  const wordMap = buildWordMap(allWords);
  const trFor = (w) => {
    const found = wordMap.get(String(w).toLowerCase().trim());
    return found ? formatTranslation(found, lang) : '';
  };

  const antList = limits ? ANTONYMS_PAIRS.slice(0, limits.antonyms) : ANTONYMS_PAIRS;
  const trickyList = limits ? TRICKY_SOUNDS_PAIRS.slice(0, limits.tricky) : TRICKY_SOUNDS_PAIRS;
  const twinList = limits ? CONFUSING_WORDS_PAIRS.slice(0, limits.twins) : CONFUSING_WORDS_PAIRS;

  const antonymRows = antList.map(([a, b], idx) => {
    const trA = trFor(a);
    const trB = trFor(b);
    return `
      <div class="pair-chip avoid-break">
        <div class="pair-chip-head" dir="ltr">
          <span class="muted tiny">#${idx + 1}</span>
          <strong>${escapeHtml(a)}</strong> ↔ <strong>${escapeHtml(b)}</strong>
        </div>
        ${(trA || trB) ? `<div class="tiny muted">${escapeHtml(trA)} ↔ ${escapeHtml(trB)}</div>` : ''}
      </div>
    `;
  }).join('');

  const trickyRows = trickyList.map(([a, b, ipa]) => `
    <div class="pair-chip avoid-break">
      <div class="pair-chip-head" dir="ltr">
        <strong>${escapeHtml(a)}</strong> / <strong>${escapeHtml(b)}</strong>
        ${ipa ? `<span class="badge-sm">${escapeHtml(ipa)}</span>` : ''}
      </div>
      <div class="tiny muted">${escapeHtml(trFor(a))} • ${escapeHtml(trFor(b))}</div>
    </div>
  `).join('');

  const twinRows = twinList.map(([a, b]) => `
    <div class="pair-chip avoid-break">
      <div class="pair-chip-head" dir="ltr"><strong>${escapeHtml(a)}</strong> / <strong>${escapeHtml(b)}</strong></div>
      <div class="tiny muted">${escapeHtml(trFor(a))} • ${escapeHtml(trFor(b))}</div>
    </div>
  `).join('');

  return `
    <h3 class="sub-title">⚖️ Antonyms (${ANTONYMS_PAIRS.length})</h3>
    <div class="two-col-grid">${antonymRows}</div>
    <h3 class="sub-title" style="margin-top: 12px;">🎧 Tricky Sounds (${TRICKY_SOUNDS_PAIRS.length})</h3>
    <div class="two-col-grid">${trickyRows}</div>
    <h3 class="sub-title" style="margin-top: 12px;">👯 Look-Alike Twins (${CONFUSING_WORDS_PAIRS.length})</h3>
    <div class="two-col-grid">${twinRows}</div>
  `;
}

function renderPreviewBook(s, lang, allWords = [], userName = '') {
  const passiveStrings = getPassiveMatrixStrings(lang);
  const dateStr = new Date().toISOString().slice(0, 10);
  const tocLabels = [
    { label: s.book_sec_tenses, pro: false },
    { label: s.book_sec_microrules, pro: true },
    { label: s.book_sec_reference, pro: true },
    { label: s.book_sec_irregular, pro: true },
    { label: s.book_sec_spoken, pro: true },
    { label: s.book_sec_pairs, pro: true },
    { label: s.book_sec_favorites, pro: true },
  ];

  // Page 1: Cover + Full Table of Contents
  const page1Cover = `
    <section class="cover-page">
      <div class="preview-banner">${escapeHtml(s.book_preview_badge)}</div>
      <div><span class="cover-brand">☕ ENGLISH BREAKFAST PRO</span></div>
      <h1 class="cover-title">${escapeHtml(s.book_footer)}</h1>
      ${userName ? `<p class="cover-meta">${escapeHtml(s.book_prepared_for)}: <strong>${escapeHtml(userName)}</strong></p>` : ''}
      <p class="cover-meta">${escapeHtml(dateStr)} · ${escapeHtml(lang.toUpperCase())}</p>

      <div class="toc-box">
        <h2 class="sub-title" style="margin-top:0;">${escapeHtml(s.book_toc)}</h2>
        <ol class="toc-list">
          ${tocLabels.map((item) => `<li>${escapeHtml(item.label)}${item.pro ? ' <span class="badge-sm">PRO</span>' : ''}</li>`).join('')}
        </ol>
      </div>

      ${renderPlayCtaBox(s, { includeQr: true })}
    </section>
  `;

  // Page 2: Tenses & Passive Matrix Cheat Sheet
  const activeRows = TENSE_CONSTRUCTIONS.map((tc) => {
    const loc = getLocalizedTenseConstruction(tc, lang) || {};
    const f = tc.formula && typeof tc.formula === 'object' ? tc.formula : {};
    const ex0 = Array.isArray(loc.examples) && loc.examples[0] ? loc.examples[0] : null;
    return `
      <tr>
        <td dir="ltr"><strong>${escapeHtml(tc.title)}</strong> <span class="badge-sm">${escapeHtml(tc.level || '')}</span></td>
        <td dir="ltr"><code>${escapeHtml(f.pos || '')}</code></td>
        <td>
          ${ex0 ? `<div dir="ltr">${escapeHtml(ex0.en)}</div>` : ''}
          ${loc.subtitle ? `<div class="muted tiny">${escapeHtml(loc.subtitle)}</div>` : ''}
        </td>
      </tr>
    `;
  }).join('');

  const passiveShort = Object.values(PASSIVE_MATRIX_CELLS)
    .filter((c) => c && !c.notUsed)
    .map((c) => `<span class="chip" dir="ltr"><strong>${escapeHtml(c.title)}:</strong> ${escapeHtml(c.pos)}</span>`)
    .join(' ');

  const page2Tenses = `
    <section class="book-chapter">
      <h2 class="chapter-title">1. ${escapeHtml(s.book_sec_tenses)}</h2>
      <table class="book-table compact-table">
        <thead>
          <tr>
            <th>Tense</th>
            <th>${escapeHtml(s.book_formula_col)}</th>
            <th>${escapeHtml(s.book_example_col)}</th>
          </tr>
        </thead>
        <tbody>${activeRows}</tbody>
      </table>
      <div class="subsection avoid-break" style="margin-top: 10px;">
        <h3 class="sub-title">${escapeHtml(passiveStrings.passiveVoiceBtn || 'Passive Voice')}</h3>
        <div class="chips-wrap">${passiveShort}</div>
      </div>
    </section>
  `;

  // Page 3: Curated Grammar Micro-Rules (6 cards including 2 with tables)
  const preferredIds = [1, 2, 3, 4, 10, 12];
  const byId = new Map(MICRO_RULES.map((mr) => [Number(mr.id), mr]));
  let pickedMicro = preferredIds.map((id) => byId.get(id)).filter(Boolean);
  if (pickedMicro.length < 6) {
    const seen = new Set(pickedMicro.map((m) => m.id));
    for (const mr of MICRO_RULES) {
      if (!seen.has(mr.id)) {
        pickedMicro.push(mr);
        seen.add(mr.id);
      }
      if (pickedMicro.length >= 6) break;
    }
  }
  const page3Micro = `
    <section class="book-chapter">
      <h2 class="chapter-title">2. ${escapeHtml(s.book_sec_microrules)}</h2>
      <div class="two-col-grid">
        ${pickedMicro.map((mr) => renderMicroRuleCard(mr, mr.level || 'A1', lang)).join('')}
      </div>
    </section>
  `;

  // Page 4: Pronouns 8x5 Matrix + Irregular Verbs (first 2 packs, up to 12 verbs each)
  const groupedIrreg = groupIrregularVerbsByPack(allWords).slice(0, 2);
  const wordMap = buildWordMap(allWords);
  const page4RefAndIrreg = `
    <section class="book-chapter">
      <h2 class="chapter-title">3. ${escapeHtml(s.book_sec_reference)}</h2>
      ${renderPronounsMatrixTable(lang)}
      <h2 class="chapter-title" style="margin-top: 14px;">4. ${escapeHtml(s.book_sec_irregular)}</h2>
      <div class="stack-list">
        ${groupedIrreg.map((pack) => renderIrregularPackCard(pack, lang, wordMap, 12)).join('')}
      </div>
    </section>
  `;

  // Page 5: Spoken English (4 items) + Antonyms (6) & Confusable Pairs (4+4) + Final CTA + Footer
  const page5SpokenAndPairs = `
    <section class="book-chapter">
      <h2 class="chapter-title">5. ${escapeHtml(s.book_sec_spoken)}</h2>
      <div class="two-col-grid">
        ${SPOKEN_ENGLISH_ITEMS.slice(0, 4).map((item, idx) => renderSpokenCard(item, idx, lang)).join('')}
      </div>
      <h2 class="chapter-title" style="margin-top: 10px;">6. ${escapeHtml(s.book_sec_pairs)}</h2>
      ${renderPairsBlocks(lang, allWords, { antonyms: 6, tricky: 4, twins: 4 })}
      ${renderPlayCtaBox(s, { includeQr: true, extraStyle: 'margin-top: 8px;' })}
      <div class="print-footer">☕ ${escapeHtml(s.book_footer)}</div>
    </section>
  `;

  return page1Cover + page2Tenses + page3Micro + page4RefAndIrreg + page5SpokenAndPairs;
}

function renderMicroRulesChapter(s, lang, chapterNum) {
  const levels = ['A1', 'A2', 'B1', 'B2', 'C1'];
  const byLevel = new Map(levels.map((lv) => [lv, []]));
  for (const mr of MICRO_RULES) {
    const lv = byLevel.has(mr.level) ? mr.level : 'B2';
    byLevel.get(lv).push(mr);
  }

  const sectionsHtml = levels
    .map((lv) => {
      const list = byLevel.get(lv) || [];
      if (list.length === 0) return '';
      const itemsHtml = list.map((mr) => renderMicroRuleCard(mr, lv, lang)).join('');
      return `
        <div class="level-block">
          <h3 class="sub-title">${escapeHtml(lv)} (${list.length})</h3>
          <div class="two-col-grid">${itemsHtml}</div>
        </div>
      `;
    })
    .join('');

  return `
    <section class="book-chapter">
      <h2 class="chapter-title">${chapterNum}. ${escapeHtml(s.book_sec_microrules)}</h2>
      ${sectionsHtml}
    </section>
  `;
}

function renderReferenceChapter(s, lang, chapterNum) {
  const prepMeta = pickLocalized(PREPOSITIONS_META_I18N, lang);
  const conjMeta = pickLocalized(CONJUNCTIONS_META_I18N, lang);

  const prepHtml = PREPOSITIONS_GROUPS.map((g) => `
    <div class="card avoid-break">
      <div class="card-head">
        <span class="card-title">${escapeHtml(pickLocalized(g.title, lang))}</span>
        <span class="badge">${escapeHtml(g.cefr || '')}</span>
      </div>
      <div class="mini-list">
        ${(g.items || []).map((it) => `
          <div class="mini-item">
            <strong dir="ltr">${escapeHtml(it.word)}</strong> — ${escapeHtml(pickLocalized(it.tr, lang))}
            ${it.example ? `<div class="tiny muted" dir="ltr">${escapeHtml(it.example)}</div>` : ''}
          </div>
        `).join('')}
      </div>
    </div>
  `).join('');

  const pronTableHtml = renderPronounsMatrixTable(lang);

  const pronGroupsHtml = PRONOUNS_GROUPS.map((g) => `
    <div class="card avoid-break">
      <div class="card-head">
        <span class="card-title">${escapeHtml(pickLocalized(g.title, lang))}</span>
        <span class="badge">${escapeHtml(g.cefr || '')}</span>
      </div>
      <div class="mini-list">
        ${(g.items || []).map((it) => `
          <div class="mini-item">
            <strong dir="ltr">${escapeHtml(it.word)}</strong> — ${escapeHtml(pickLocalized(it.tr, lang))}
          </div>
        `).join('')}
      </div>
    </div>
  `).join('');

  const conjGroups = [];
  for (const sec of CONJUNCTIONS_SECTIONS) {
    if (Array.isArray(sec.groups)) {
      for (const g of sec.groups) conjGroups.push(g);
    } else {
      conjGroups.push(sec);
    }
  }
  const conjHtml = conjGroups.map((g) => `
    <div class="card avoid-break">
      <div class="card-head">
        <span class="card-title">${escapeHtml(pickLocalized(g.title, lang))}</span>
        ${g.cefr ? `<span class="badge">${escapeHtml(g.cefr)}</span>` : ''}
      </div>
      <div class="mini-list">
        ${(g.items || []).map((it) => `
          <div class="mini-item">
            <strong dir="ltr">${escapeHtml(it.word)}</strong> — ${escapeHtml(pickLocalized(it.tr, lang))}
          </div>
        `).join('')}
      </div>
    </div>
  `).join('');

  return `
    <section class="book-chapter">
      <h2 class="chapter-title">${chapterNum}. ${escapeHtml(s.book_sec_reference)}</h2>
      <h3 class="sub-title">${escapeHtml(prepMeta?.hubTitle || prepMeta?.tileTitle || 'Prepositions')}</h3>
      <div class="two-col-grid">${prepHtml}</div>
      ${pronTableHtml}
      <div class="two-col-grid" style="margin-top: 10px;">${pronGroupsHtml}</div>
      <h3 class="sub-title" style="margin-top: 14px;">${escapeHtml(conjMeta?.hubTitle || conjMeta?.tileTitle || 'Conjunctions')}</h3>
      <div class="two-col-grid">${conjHtml}</div>
    </section>
  `;
}

function renderIrregularChapter(s, lang, allWords, chapterNum) {
  const ui = getIrregularPacksStrings(lang);
  const grouped = groupIrregularVerbsByPack(allWords);
  const wordMap = buildWordMap(allWords);
  const packsHtml = grouped.map((pack) => renderIrregularPackCard(pack, lang, wordMap)).join('');

  return `
    <section class="book-chapter">
      <h2 class="chapter-title">${chapterNum}. ${escapeHtml(s.book_sec_irregular)}</h2>
      ${ui.introDiff ? `<p class="muted small">${escapeHtml(ui.introDiff)}</p>` : ''}
      <div class="stack-list">${packsHtml}</div>
    </section>
  `;
}

function renderSpokenChapter(s, lang, chapterNum) {
  const itemsHtml = SPOKEN_ENGLISH_ITEMS.map((item, idx) => renderSpokenCard(item, idx, lang)).join('');

  return `
    <section class="book-chapter">
      <h2 class="chapter-title">${chapterNum}. ${escapeHtml(s.book_sec_spoken)}</h2>
      <div class="two-col-grid">${itemsHtml}</div>
    </section>
  `;
}

function renderPairsChapter(s, lang, allWords, chapterNum) {
  return `
    <section class="book-chapter">
      <h2 class="chapter-title">${chapterNum}. ${escapeHtml(s.book_sec_pairs)}</h2>
      ${renderPairsBlocks(lang, allWords, null)}
    </section>
  `;
}

function renderFavoritesChapter(s, lang, favoriteWords, chapterNum) {
  const rows = (favoriteWords || []).map((w) => {
    const tr = formatTranslation(w, lang);
    const ipa = String(w.transcription || '').replace(/^\/+|\/+$/g, '').trim();
    return `
      <div class="pair-chip avoid-break">
        <div class="pair-chip-head" dir="ltr">
          <strong>${escapeHtml(w.word || '')}</strong>
          ${ipa ? `<span class="muted tiny">[${escapeHtml(ipa)}]</span>` : ''}
        </div>
        ${tr ? `<div class="tiny muted">${escapeHtml(tr)}</div>` : ''}
      </div>
    `;
  }).join('');

  return `
    <section class="book-chapter">
      <h2 class="chapter-title">${chapterNum}. ${escapeHtml(s.book_sec_favorites)} (${favoriteWords.length})</h2>
      <div class="two-col-grid">${rows}</div>
    </section>
  `;
}

export function buildCourseBookHtml({
  lang = null,
  sections = {},
  allWords = [],
  favoriteWords = [],
  userName = '',
  isPreviewOnly = false,
} = {}) {
  const effectiveLang = String(lang || getInterfaceLanguage() || 'en').toLowerCase().trim();
  const baseLang = effectiveLang.split(/[-_]/)[0];
  const isRtl = RTL_LOCALES.has(baseLang);
  const s = getCourseBookStrings(effectiveLang);
  const normalizedWords = Array.isArray(allWords)
    ? allWords
    : (Array.isArray(allWords?.data) ? allWords.data : []);

  const selected = {
    tenses: sections.tenses !== false,
    microrules: sections.microrules !== false,
    reference: sections.reference !== false,
    irregular: sections.irregular !== false,
    spoken: sections.spoken !== false,
    pairs: sections.pairs !== false,
    favorites: Boolean(sections.favorites && Array.isArray(favoriteWords) && favoriteWords.length > 0),
  };

  let bodyHtml = '';
  if (isPreviewOnly) {
    bodyHtml = renderPreviewBook(s, effectiveLang, normalizedWords, userName);
  } else {
    const chapters = [];
    let num = 1;
    const tocItems = [];
    const pushChapter = (label, renderFn) => {
      tocItems.push(label);
      chapters.push(renderFn(num));
      num++;
    };

    if (selected.tenses) pushChapter(s.book_sec_tenses, (n) => renderTensesChapter(s, effectiveLang, n));
    if (selected.microrules) pushChapter(s.book_sec_microrules, (n) => renderMicroRulesChapter(s, effectiveLang, n));
    if (selected.reference) pushChapter(s.book_sec_reference, (n) => renderReferenceChapter(s, effectiveLang, n));
    if (selected.irregular) pushChapter(s.book_sec_irregular, (n) => renderIrregularChapter(s, effectiveLang, normalizedWords, n));
    if (selected.spoken) pushChapter(s.book_sec_spoken, (n) => renderSpokenChapter(s, effectiveLang, n));
    if (selected.pairs) pushChapter(s.book_sec_pairs, (n) => renderPairsChapter(s, effectiveLang, normalizedWords, n));
    if (selected.favorites) pushChapter(`${s.book_sec_favorites} (${favoriteWords.length})`, (n) => renderFavoritesChapter(s, effectiveLang, favoriteWords, n));

    const dateStr = new Date().toISOString().slice(0, 10);
    const coverHtml = `
      <section class="cover-page">
        <div class="cover-brand">☕ ENGLISH BREAKFAST PRO</div>
        <h1 class="cover-title">${escapeHtml(s.book_footer)}</h1>
        ${userName ? `<p class="cover-meta">${escapeHtml(s.book_prepared_for)}: <strong>${escapeHtml(userName)}</strong></p>` : ''}
        <p class="cover-meta">${escapeHtml(dateStr)} · ${escapeHtml(effectiveLang.toUpperCase())}</p>

        <div class="toc-box">
          <h2 class="sub-title" style="margin-top:0;">${escapeHtml(s.book_toc)}</h2>
          <ol class="toc-list">
            ${tocItems.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}
          </ol>
        </div>

        ${renderPlayCtaBox(s, { includeQr: true })}
      </section>
    `;

    bodyHtml = coverHtml + chapters.join('\n');
  }

  return `<!DOCTYPE html>
<html lang="${escapeHtml(baseLang)}" dir="${isRtl ? 'rtl' : 'ltr'}">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(s.book_footer)}</title>
  <style>
    @page { size: A4 portrait; margin: 14mm 13mm 16mm 13mm; }
    * { box-sizing: border-box; }
    html, body {
      margin: 0; padding: 0;
      background: #ffffff; color: #0f172a;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans", Arial, sans-serif;
      font-size: 10pt; line-height: 1.42;
      -webkit-print-color-adjust: exact; print-color-adjust: exact;
    }
    .cover-page {
      padding: 18mm 6mm 10mm;
      border: 1.5px solid #e2e8f0;
      border-radius: 12px;
    }
    .cover-brand {
      display: inline-block; padding: 4px 12px; border-radius: 999px;
      background: #ea580c; color: #ffffff; font-weight: 800; font-size: 9pt; letter-spacing: 0.6px;
    }
    .cover-title { font-size: 22pt; margin: 12px 0 8px; line-height: 1.2; color: #0f172a; }
    .cover-meta { margin: 2px 0; color: #475569; font-size: 10pt; }
    .toc-box {
      margin: 18px 0; padding: 14px 16px;
      background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 10px;
    }
    .toc-list { margin: 8px 0 0; padding-inline-start: 20px; }
    .toc-list li { margin: 5px 0; font-weight: 600; }
    .cta-box {
      margin-top: 16px; padding: 10px 14px;
      background: #fff7ed; border: 1px solid #fdba74; border-radius: 8px; color: #7c2d12;
      font-size: 9.5pt;
    }
    .cta-with-qr { display: flex; align-items: center; gap: 14px; }
    .cta-qr-wrap {
      width: 84px; height: 84px; flex-shrink: 0; padding: 4px;
      background: #ffffff; border: 1px solid #fdba74; border-radius: 8px;
      display: flex; align-items: center; justify-content: center;
    }
    .cta-qr-wrap svg { width: 100%; height: 100%; display: block; }
    .cta-qr-body { flex: 1; min-width: 0; }
    .book-chapter { break-before: page; page-break-before: always; padding-top: 2mm; }
    .chapter-title {
      font-size: 15pt; font-weight: 800; margin: 0 0 10px; padding-bottom: 5px;
      border-bottom: 2px solid #ea580c; color: #0f172a;
    }
    .sub-title { font-size: 11.5pt; font-weight: 700; margin: 8px 0 6px; color: #1e293b; }
    .two-col-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 7px 10px; }
    .two-col-mini { display: grid; grid-template-columns: 1fr 1fr; gap: 3px 10px; margin-top: 4px; }
    .stack-list { display: flex; flex-direction: column; gap: 8px; }
    .card {
      border: 1px solid #cbd5e1; border-radius: 8px; padding: 7px 9px; background: #ffffff;
    }
    .avoid-break { break-inside: avoid; page-break-inside: avoid; }
    .card-head { display: flex; justify-content: space-between; align-items: baseline; gap: 6px; margin-bottom: 3px; }
    .card-title { font-weight: 700; font-size: 10pt; color: #0f172a; }
    .badge, .badge-sm {
      display: inline-block; padding: 1px 6px; border-radius: 999px;
      background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe;
      font-size: 8pt; font-weight: 700; white-space: nowrap;
    }
    .formula-box {
      background: #f8fafc; border-radius: 6px; padding: 4px 7px; margin: 4px 0;
      font-family: ui-monospace, Consolas, monospace; font-size: 8.5pt; color: #1e293b;
    }
    .body-text { margin: 3px 0; font-size: 9pt; color: #1e293b; }
    .markers-line { margin: 3px 0; font-size: 8.5pt; color: #334155; }
    .examples-list { margin-top: 4px; border-top: 1px dashed #e2e8f0; padding-top: 4px; }
    .ex-row { font-size: 8.5pt; margin: 2px 0; }
    .en-text { font-weight: 600; color: #0f172a; }
    .tr-text { color: #475569; }
    .muted { color: #475569; }
    .small { font-size: 9pt; }
    .tiny { font-size: 8pt; }
    .mono { font-family: ui-monospace, Consolas, monospace; }
    .book-table { width: 100%; border-collapse: collapse; font-size: 8.8pt; }
    .book-table th, .book-table td {
      border: 1px solid #cbd5e1; padding: 4px 6px; text-align: start; vertical-align: top;
    }
    .book-table th { background: #f1f5f9; font-weight: 700; }
    .compact-table { font-size: 8.2pt; }
    .compact-table th, .compact-table td { padding: 3px 5px; }
    .mini-list { display: flex; flex-direction: column; gap: 3px; }
    .mini-item { font-size: 8.5pt; }
    .pair-line { font-size: 8.5pt; }
    .pair-chip {
      border: 1px solid #e2e8f0; border-radius: 6px; padding: 4px 7px; background: #ffffff;
    }
    .pair-chip-head { font-size: 9pt; }
    .preview-banner {
      display: inline-block; padding: 3px 10px; border-radius: 999px;
      background: #fef3c7; color: #92400e; border: 1px solid #fcd34d;
      font-size: 8pt; font-weight: 800; margin-bottom: 6px;
    }
    .preview-heading { font-size: 14pt; margin: 0 0 8px; }
    .chips-wrap { display: flex; flex-wrap: wrap; gap: 4px; }
    .chip {
      display: inline-block; padding: 2px 6px; border: 1px solid #cbd5e1;
      border-radius: 6px; font-size: 8pt; background: #f8fafc;
    }
    .print-footer {
      margin-top: 8px; padding-top: 5px; border-top: 1px solid #e2e8f0;
      font-size: 8pt; color: #64748b; text-align: center;
      break-before: avoid; page-break-before: avoid;
    }
  </style>
</head>
<body>
  ${bodyHtml}
  ${isPreviewOnly ? '' : `<div class="print-footer">☕ ${escapeHtml(s.book_footer)}</div>`}
</body>
</html>`;
}

export async function exportCourseBookPdf(html, jobName = 'English_Breakfast_Course') {
  if (!html || typeof html !== 'string') {
    return { ok: false, mode: 'empty' };
  }

  if (
    typeof window !== 'undefined' &&
    window.AndroidPrintBridge &&
    typeof window.AndroidPrintBridge.printHtmlDocument === 'function'
  ) {
    try {
      const ok = Boolean(window.AndroidPrintBridge.printHtmlDocument(html, jobName));
      return { ok, mode: 'android_print' };
    } catch (err) {
      console.warn('AndroidPrintBridge failed, falling back to web print:', err);
    }
  }

  if (typeof document === 'undefined' || !document.body) {
    return { ok: false, mode: 'no_dom' };
  }

  return new Promise((resolve) => {
    const iframe = document.createElement('iframe');
    iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      try { iframe.remove(); } catch (_) {}
    };

    document.body.appendChild(iframe);
    const frameDoc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!frameDoc) {
      cleanup();
      resolve({ ok: false, mode: 'no_frame_doc' });
      return;
    }

    frameDoc.open();
    frameDoc.write(html);
    frameDoc.close();

    setTimeout(() => {
      try {
        const win = iframe.contentWindow;
        if (win && typeof win.addEventListener === 'function') {
          win.addEventListener('afterprint', cleanup, { once: true });
        }
        win?.focus?.();
        win?.print?.();
      } catch (err) {
        console.warn('Web print error:', err);
      }
      setTimeout(cleanup, 60000);
      resolve({ ok: true, mode: 'web_print' });
    }, 120);
  });
}
