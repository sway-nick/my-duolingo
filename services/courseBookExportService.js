import { TENSE_CONSTRUCTIONS, getLocalizedTenseConstruction } from '../components/favorites/tenseConstructionsData.js?v=433.0';
import { getTenseConstructionsStrings } from '../components/favorites/grammarUiTranslations.js?v=433.0';
import { ACTIVE_MATRIX_EXAMPLES, formatColorCodedFormulaHtml } from '../components/favorites/TenseConstructionsView.js?v=433.0';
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
import { getWordTranslation, getWordNotes, getInterfaceLanguage } from './i18n.js?v=433.0';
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

function renderTwoColTable(cellsHtmlArr = [], tableClass = 'grid-table') {
  const cells = (Array.isArray(cellsHtmlArr) ? cellsHtmlArr : []).filter(Boolean);
  if (cells.length === 0) return '';
  const rows = [];
  for (let i = 0; i < cells.length; i += 2) {
    const left = cells[i];
    const right = cells[i + 1] || '';
    rows.push(`<tr><td class="grid-cell">${left}</td><td class="grid-cell">${right}</td></tr>`);
  }
  return `<table class="${tableClass}"><tbody>${rows.join('')}</tbody></table>`;
}

function renderFlowGroupBlock({ title, badge = '', subtitle = '', items = [] }) {
  const safeItems = (Array.isArray(items) ? items : []).filter(Boolean);
  return `
    <div class="group-block">
      <div class="group-head">
        <span class="card-title">${escapeHtml(title)}</span>
        ${badge ? `<span class="badge">${escapeHtml(badge)}</span>` : ''}
        ${subtitle ? `<p class="group-subtitle">${escapeHtml(subtitle)}</p>` : ''}
      </div>
      ${safeItems.length > 0 ? renderTwoColTable(safeItems, 'items-table') : ''}
    </div>
  `;
}

function renderTenseMatrixLandscapeSheet(s, lang, chapterNum, extraBottomHtml = '', rotateLandscape = false) {
  const tcStrings = getTenseConstructionsStrings(lang) || {};
  const byId = new Map(TENSE_CONSTRUCTIONS.map((tc) => [tc.id, tc]));
  const aspects = [
    {
      key: 'simple',
      label: 'Simple',
      sub: tcStrings.simpleSubtitle || '',
      pos: 'S + V1 / V-s / V2',
      neg: "S + don't / didn't / won't + V1",
      ques: 'Do / Did / Will + S + V1?',
      markers: ['every day', 'always', 'yesterday', 'tomorrow'],
    },
    {
      key: 'continuous',
      label: 'Continuous',
      sub: tcStrings.continuousSubtitle || '',
      pos: 'S + be + V-ing',
      neg: 'S + be + not + V-ing',
      ques: 'Be + S + V-ing?',
      markers: ['now', 'at the moment', 'while', 'at 5 PM'],
    },
    {
      key: 'perfect',
      label: 'Perfect',
      sub: tcStrings.perfectSubtitle || '',
      pos: 'S + have / has / had + V3',
      neg: "S + haven't / hasn't / hadn't + V3",
      ques: 'Have / Has / Had + S + V3?',
      markers: ['already', 'just', 'yet', 'by that time'],
    },
    {
      key: 'perfect_continuous',
      label: 'Perfect Continuous',
      sub: tcStrings.perfectContinuousSubtitle || '',
      pos: 'S + have / had + been + V-ing',
      neg: "S + haven't / hadn't + been + V-ing",
      ques: 'Have / Had + S + been + V-ing?',
      markers: ['for 2 hours', 'since morning', 'how long'],
    },
  ];
  const rows = [
    { time: 'present', label: tcStrings.presentRow || 'Present', auxBadges: 'do/does · am/is/are · have/has' },
    { time: 'past', label: tcStrings.pastRow || 'Past', auxBadges: 'did · was/were · had' },
    { time: 'future', label: tcStrings.futureRow || 'Future', auxBadges: 'will · will be · will have' },
  ];
  const specials = TENSE_CONSTRUCTIONS.filter((tc) => tc.group === 'special');

  const headerCells = aspects.map((a) => `
    <th class="tm-colhead">
      <div class="tm-aspect-title">${escapeHtml(a.label)}</div>
      ${a.sub ? `<div class="tm-aspect-sub">${escapeHtml(a.sub)}</div>` : ''}
      <div class="tm-th-formulas" dir="ltr">
        <div><span class="tm-sign-pos">(+)</span> ${formatColorCodedFormulaHtml(a.pos, { interactiveVerbs: false })}</div>
        <div><span class="tm-sign-neg">(-)</span> ${formatColorCodedFormulaHtml(a.neg, { interactiveVerbs: false })}</div>
        <div><span class="tm-sign-ques">(?)</span> ${formatColorCodedFormulaHtml(a.ques, { interactiveVerbs: false })}</div>
      </div>
    </th>
  `).join('');

  const bodyRows = rows.map((r) => `
    <tr>
      <td class="tm-rowhead">
        <div class="tm-row-label">${escapeHtml(r.label)}</div>
        <div class="tm-row-badges" dir="ltr">${formatColorCodedFormulaHtml(r.auxBadges, { interactiveVerbs: false })}</div>
      </td>
      ${aspects.map((a) => {
        const id = `${r.time}_${a.key}`;
        const item = byId.get(id);
        if (!item) return '<td></td>';
        const f = item.formula && typeof item.formula === 'object' ? item.formula : {};
        const ex = ACTIVE_MATRIX_EXAMPLES[id] || {};
        return `
          <td class="tm-cell">
            <div class="tm-cell-head" dir="ltr">
              <span class="tm-cell-title">${escapeHtml(item.title)}</span>
              ${item.level ? `<span class="badge-sm">${escapeHtml(item.level)}</span>` : ''}
            </div>
            <div class="tm-formula" dir="ltr"><span class="tm-sign-pos">(+)</span> ${formatColorCodedFormulaHtml(f.pos || '', { interactiveVerbs: false })}</div>
            <div class="tm-formula" dir="ltr"><span class="tm-sign-neg">(-)</span> ${formatColorCodedFormulaHtml(f.neg || '', { interactiveVerbs: false })}</div>
            <div class="tm-formula" dir="ltr"><span class="tm-sign-ques">(?)</span> ${formatColorCodedFormulaHtml(f.ques || '', { interactiveVerbs: false })}</div>
            ${(ex.pos || ex.neg || ex.ques) ? `
              <div class="tm-ex-wrap" dir="ltr">
                ${ex.pos ? `<div class="tm-ex"><span class="tm-sign-pos">(+)</span> ${escapeHtml(ex.pos)}</div>` : ''}
                ${ex.neg ? `<div class="tm-ex"><span class="tm-sign-neg">(-)</span> ${escapeHtml(ex.neg)}</div>` : ''}
                ${ex.ques ? `<div class="tm-ex"><span class="tm-sign-ques">(?)</span> ${escapeHtml(ex.ques)}</div>` : ''}
              </div>
            ` : ''}
          </td>
        `;
      }).join('')}
    </tr>
  `).join('');

  const markersRow = `
    <tr>
      <td class="tm-rowhead">${escapeHtml(tcStrings.markersRow || 'Markers')}</td>
      ${aspects.map((a) => `<td class="tm-markers" dir="ltr">${escapeHtml(a.markers.join(', '))}</td>`).join('')}
    </tr>
  `;

  const specialsStrip = specials.length > 0 ? `
    <div class="tm-special-strip">
      <strong>${escapeHtml(tcStrings.filterSpecial || 'Special')}${tcStrings.specialSubtitle ? ` · ${escapeHtml(tcStrings.specialSubtitle)}` : ''}:</strong>
      <div class="chips-wrap" style="margin-top: 3px;">
        ${specials.map((sp) => `<span class="chip" dir="ltr"><strong>${escapeHtml(sp.title)}:</strong> ${formatColorCodedFormulaHtml(sp.formula?.pos || '', { interactiveVerbs: false })}</span>`).join(' ')}
      </div>
    </div>
  ` : '';

  const sheetClass = rotateLandscape
    ? 'book-chapter landscape-sheet landscape-rotated'
    : 'book-chapter landscape-sheet';

  return `
    <section class="${sheetClass}">
      <div class="landscape-rot-frame">
        <div class="landscape-rot-inner">
          <h2 class="chapter-title" style="margin-bottom: 6px;">${chapterNum}. ${escapeHtml(s.book_sec_tenses)} — ${escapeHtml(tcStrings.tabMatrix || 'Matrix')}</h2>
          <table class="tense-matrix-table">
            <thead>
              <tr>
                <th class="tm-rowhead"></th>
                ${headerCells}
              </tr>
            </thead>
            <tbody>
              ${bodyRows}
              ${markersRow}
            </tbody>
          </table>
          ${specialsStrip}
          ${extraBottomHtml}
        </div>
      </div>
    </section>
  `;
}

function renderTensesChapter(s, lang, chapterNum, rotateLandscape = false) {
  const passiveStrings = getPassiveMatrixStrings(lang);
  const cardsArr = TENSE_CONSTRUCTIONS.map((tc) => {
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
  });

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
    ${renderTenseMatrixLandscapeSheet(s, lang, chapterNum, '', rotateLandscape)}
    <section class="book-chapter portrait-sheet">
      <h2 class="chapter-title">${chapterNum}. ${escapeHtml(s.book_sec_tenses)}</h2>
      ${renderTwoColTable(cardsArr, 'grid-table')}
      <div class="subsection avoid-break" style="margin-top: 12px;">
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
  const verbItems = hasPackWords
    ? pack.words.slice(0, maxVerbs).map((w) => {
        const tr = formatTranslation(w, lang);
        return `<div class="pair-line flow-item"><strong dir="ltr">${escapeHtml(w.word)}</strong>${tr ? ` <span class="muted">— ${escapeHtml(tr)}</span>` : ''}</div>`;
      })
    : (pack.verbs || []).slice(0, maxVerbs).map((v) => {
        const match = wordMap.get(String(v).toLowerCase());
        const tr = match ? formatTranslation(match, lang) : '';
        return `<div class="pair-line flow-item"><strong dir="ltr">${escapeHtml(match ? match.word : v)}</strong>${tr ? ` <span class="muted">— ${escapeHtml(tr)}</span>` : ''}</div>`;
      });

  return renderFlowGroupBlock({
    title,
    badge: `${pack.cefr || ''} · ${pack.patternBadge || ''}`.trim(),
    subtitle: mnemonic || '',
    items: verbItems,
  });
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
  });

  const trickyRows = trickyList.map(([a, b, ipa]) => `
    <div class="pair-chip avoid-break">
      <div class="pair-chip-head" dir="ltr">
        <strong>${escapeHtml(a)}</strong> / <strong>${escapeHtml(b)}</strong>
        ${ipa ? `<span class="badge-sm">${escapeHtml(ipa)}</span>` : ''}
      </div>
      <div class="tiny muted">${escapeHtml(trFor(a))} • ${escapeHtml(trFor(b))}</div>
    </div>
  `);

  const twinRows = twinList.map(([a, b]) => `
    <div class="pair-chip avoid-break">
      <div class="pair-chip-head" dir="ltr"><strong>${escapeHtml(a)}</strong> / <strong>${escapeHtml(b)}</strong></div>
      <div class="tiny muted">${escapeHtml(trFor(a))} • ${escapeHtml(trFor(b))}</div>
    </div>
  `);

  return `
    <h3 class="sub-title">⚖️ Antonyms (${ANTONYMS_PAIRS.length})</h3>
    ${renderTwoColTable(antonymRows, 'grid-table pair-grid-table')}
    <h3 class="sub-title" style="margin-top: 12px;">🎧 Tricky Sounds (${TRICKY_SOUNDS_PAIRS.length})</h3>
    ${renderTwoColTable(trickyRows, 'grid-table pair-grid-table')}
    <h3 class="sub-title" style="margin-top: 12px;">👯 Look-Alike Twins (${CONFUSING_WORDS_PAIRS.length})</h3>
    ${renderTwoColTable(twinRows, 'grid-table pair-grid-table')}
  `;
}

function renderPreviewBook(s, lang, allWords = [], userName = '', rotateLandscape = false) {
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

  // Page 2: Horizontal A4 Landscape 3×4 Color-Coded Tense Matrix + compact Passive strip
  const passiveShort = Object.values(PASSIVE_MATRIX_CELLS)
    .filter((c) => c && !c.notUsed)
    .map((c) => `<span class="chip" dir="ltr"><strong>${escapeHtml(c.title)}:</strong> ${escapeHtml(c.pos)}</span>`)
    .join(' ');
  const passiveStripHtml = `
    <div class="tm-special-strip" style="margin-top: 5px;">
      <strong>${escapeHtml(passiveStrings.passiveVoiceBtn || 'Passive Voice')}:</strong>
      <div class="chips-wrap" style="margin-top: 3px;">${passiveShort}</div>
    </div>
  `;
  const page2Tenses = renderTenseMatrixLandscapeSheet(s, lang, 1, passiveStripHtml, rotateLandscape);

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
    <section class="book-chapter portrait-sheet">
      <h2 class="chapter-title">2. ${escapeHtml(s.book_sec_microrules)}</h2>
      ${renderTwoColTable(pickedMicro.map((mr) => renderMicroRuleCard(mr, mr.level || 'A1', lang)), 'grid-table')}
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
      ${renderTwoColTable(SPOKEN_ENGLISH_ITEMS.slice(0, 4).map((item, idx) => renderSpokenCard(item, idx, lang)), 'grid-table')}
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
      const itemsArr = list.map((mr) => renderMicroRuleCard(mr, lv, lang));
      return `
        <div class="level-block">
          <h3 class="sub-title">${escapeHtml(lv)} (${list.length})</h3>
          ${renderTwoColTable(itemsArr, 'grid-table')}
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

  const prepHtml = PREPOSITIONS_GROUPS.map((g) =>
    renderFlowGroupBlock({
      title: pickLocalized(g.title, lang),
      badge: g.cefr || '',
      items: (g.items || []).map(
        (it) => `<div class="flow-item"><strong dir="ltr">${escapeHtml(it.word)}</strong> — ${escapeHtml(pickLocalized(it.tr, lang))}${it.example ? `<div class="tiny muted" dir="ltr">${escapeHtml(it.example)}</div>` : ''}</div>`
      ),
    })
  ).join('');

  const pronTableHtml = renderPronounsMatrixTable(lang);

  const pronGroupsHtml = PRONOUNS_GROUPS.map((g) =>
    renderFlowGroupBlock({
      title: pickLocalized(g.title, lang),
      badge: g.cefr || '',
      items: (g.items || []).map(
        (it) => `<div class="flow-item"><strong dir="ltr">${escapeHtml(it.word)}</strong> — ${escapeHtml(pickLocalized(it.tr, lang))}</div>`
      ),
    })
  ).join('');

  const conjGroups = [];
  for (const sec of CONJUNCTIONS_SECTIONS) {
    if (Array.isArray(sec.groups)) {
      for (const g of sec.groups) conjGroups.push(g);
    } else {
      conjGroups.push(sec);
    }
  }
  const conjHtml = conjGroups.map((g) =>
    renderFlowGroupBlock({
      title: pickLocalized(g.title, lang),
      badge: g.cefr || '',
      items: (g.items || []).map(
        (it) => `<div class="flow-item"><strong dir="ltr">${escapeHtml(it.word)}</strong> — ${escapeHtml(pickLocalized(it.tr, lang))}</div>`
      ),
    })
  ).join('');

  return `
    <section class="book-chapter">
      <h2 class="chapter-title">${chapterNum}. ${escapeHtml(s.book_sec_reference)}</h2>
      <h3 class="sub-title">${escapeHtml(prepMeta?.hubTitle || prepMeta?.tileTitle || 'Prepositions')}</h3>
      <div class="stack-list">${prepHtml}</div>
      ${pronTableHtml}
      <div class="stack-list" style="margin-top: 8px;">${pronGroupsHtml}</div>
      <h3 class="sub-title" style="margin-top: 12px;">${escapeHtml(conjMeta?.hubTitle || conjMeta?.tileTitle || 'Conjunctions')}</h3>
      <div class="stack-list">${conjHtml}</div>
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
  const itemsArr = SPOKEN_ENGLISH_ITEMS.map((item, idx) => renderSpokenCard(item, idx, lang));

  return `
    <section class="book-chapter">
      <h2 class="chapter-title">${chapterNum}. ${escapeHtml(s.book_sec_spoken)}</h2>
      ${renderTwoColTable(itemsArr, 'grid-table')}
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
  });

  return `
    <section class="book-chapter">
      <h2 class="chapter-title">${chapterNum}. ${escapeHtml(s.book_sec_favorites)} (${favoriteWords.length})</h2>
      ${renderTwoColTable(rows, 'grid-table pair-grid-table')}
    </section>
  `;
}

function renderWordCollectionChapter(col, lang, chapterNum) {
  const words = Array.isArray(col?.words) ? col.words : [];
  const showNotes = col && (col.id === 'idioms' || col.id === 'phrasal_verbs' || col.id === 'it_terms' || col.id === 'finance_terms');
  const rows = words.map((w) => {
    const tr = formatTranslation(w, lang);
    const ipa = String(w?.transcription || '').replace(/^\/+|\/+$/g, '').trim();
    const note = showNotes
      ? String(getWordNotes(w, lang, {
          hideItNotes: col.id !== 'it_terms',
          hideFinanceNotes: col.id !== 'finance_terms',
        }) || '').trim()
      : '';
    return `
      <div class="pair-chip avoid-break">
        <div class="pair-chip-head" dir="ltr">
          <strong>${escapeHtml(w?.word || '')}</strong>
          ${ipa ? `<span class="muted tiny">[${escapeHtml(ipa)}]</span>` : ''}
        </div>
        ${tr ? `<div class="tiny muted">${escapeHtml(tr)}</div>` : ''}
        ${note ? `<div class="tiny muted" style="margin-top:2px;">${escapeHtml(note)}</div>` : ''}
      </div>
    `;
  });
  const titlePrefix = col?.icon ? `${escapeHtml(col.icon)} ` : '';
  return `
    <section class="book-chapter">
      <h2 class="chapter-title">${chapterNum}. ${titlePrefix}${escapeHtml(col?.title || '')} (${words.length})</h2>
      ${renderTwoColTable(rows, 'grid-table pair-grid-table')}
    </section>
  `;
}

export function buildCourseBookHtml({
  lang = null,
  sections = {},
  selectedCollections = [],
  allWords = [],
  favoriteWords = [],
  userName = '',
  isPreviewOnly = false,
  rotateLandscapeSheet = null,
} = {}) {
  const isAndroidPrintEnv =
    typeof window !== 'undefined' &&
    (
      Boolean(window.AndroidPrintBridge && typeof window.AndroidPrintBridge.printHtmlDocument === 'function') ||
      (typeof navigator !== 'undefined' && /Android/i.test(String(navigator.userAgent || '')))
    );
  const shouldRotateLandscape =
    typeof rotateLandscapeSheet === 'boolean' ? rotateLandscapeSheet : isAndroidPrintEnv;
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
    bodyHtml = renderPreviewBook(s, effectiveLang, normalizedWords, userName, shouldRotateLandscape);
  } else {
    const chapters = [];
    let num = 1;
    const tocItems = [];
    const pushChapter = (label, renderFn) => {
      tocItems.push(label);
      chapters.push(renderFn(num));
      num++;
    };

    if (selected.tenses) pushChapter(s.book_sec_tenses, (n) => renderTensesChapter(s, effectiveLang, n, shouldRotateLandscape));
    if (selected.microrules) pushChapter(s.book_sec_microrules, (n) => renderMicroRulesChapter(s, effectiveLang, n));
    if (selected.reference) pushChapter(s.book_sec_reference, (n) => renderReferenceChapter(s, effectiveLang, n));
    if (selected.irregular) pushChapter(s.book_sec_irregular, (n) => renderIrregularChapter(s, effectiveLang, normalizedWords, n));
    if (selected.spoken) pushChapter(s.book_sec_spoken, (n) => renderSpokenChapter(s, effectiveLang, n));
    if (selected.pairs) pushChapter(s.book_sec_pairs, (n) => renderPairsChapter(s, effectiveLang, normalizedWords, n));
    if (selected.favorites) pushChapter(`${s.book_sec_favorites} (${favoriteWords.length})`, (n) => renderFavoritesChapter(s, effectiveLang, favoriteWords, n));
    for (const col of (Array.isArray(selectedCollections) ? selectedCollections : [])) {
      if (col && Array.isArray(col.words) && col.words.length > 0) {
        pushChapter(`${col.title} (${col.words.length})`, (n) => renderWordCollectionChapter(col, effectiveLang, n));
      }
    }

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
    @page { size: A4 portrait; margin: 12mm 11mm 14mm 11mm; }
    @page landscape-sheet { size: A4 landscape; margin: 8mm 9mm 9mm 9mm; }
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
    .landscape-sheet {
      page: landscape-sheet;
      break-before: page; page-break-before: always;
      break-after: page; page-break-after: always;
      padding-top: 0;
    }
    .portrait-sheet { page: auto; break-before: page; page-break-before: always; }
    .landscape-rot-frame, .landscape-rot-inner { display: block; width: 100%; }
    .landscape-sheet.landscape-rotated {
      page: auto;
      break-before: page; page-break-before: always;
      break-after: page; page-break-after: always;
      padding: 0; margin: 0;
    }
    .landscape-sheet.landscape-rotated .landscape-rot-frame {
      position: relative;
      width: 186mm;
      height: 266mm;
      margin: 0 auto;
      overflow: hidden;
    }
    .landscape-sheet.landscape-rotated .landscape-rot-inner {
      position: absolute;
      top: 0;
      left: 186mm;
      width: 266mm;
      height: 186mm;
      transform-origin: 0 0;
      transform: rotate(90deg);
    }
    .landscape-sheet.landscape-rotated .chapter-title {
      font-size: 13.5pt; margin-bottom: 5px; padding-bottom: 3px;
    }
    .landscape-sheet.landscape-rotated .tense-matrix-table {
      font-size: 7.9pt; line-height: 1.24;
    }
    .landscape-sheet.landscape-rotated .tense-matrix-table th,
    .landscape-sheet.landscape-rotated .tense-matrix-table td {
      padding: 4.5px 5.5px;
    }
    .landscape-sheet.landscape-rotated .tm-aspect-title { font-size: 9pt; }
    .landscape-sheet.landscape-rotated .tm-aspect-sub { font-size: 7.2pt; }
    .landscape-sheet.landscape-rotated .tm-th-formulas { font-size: 7pt; }
    .landscape-sheet.landscape-rotated .tm-row-label { font-size: 8.6pt; }
    .landscape-sheet.landscape-rotated .tm-row-badges { font-size: 7pt; }
    .landscape-sheet.landscape-rotated .tm-cell-title { font-size: 8.6pt; }
    .landscape-sheet.landscape-rotated .tm-formula { font-size: 7.5pt; }
    .landscape-sheet.landscape-rotated .tm-ex { font-size: 7.3pt; }
    .landscape-sheet.landscape-rotated .tm-markers { font-size: 7.4pt; }
    .landscape-sheet.landscape-rotated .tm-special-strip {
      font-size: 7.6pt; padding: 4px 7px; margin-top: 5px;
    }
    .tense-matrix-table {
      width: 100%; border-collapse: collapse; table-layout: fixed;
      font-size: 7.4pt; line-height: 1.24;
    }
    .tense-matrix-table th, .tense-matrix-table td {
      border: 1px solid #cbd5e1; padding: 4px 5px;
      text-align: start; vertical-align: top; word-wrap: break-word;
    }
    .tense-matrix-table thead { display: table-header-group; }
    .tense-matrix-table tr { break-inside: avoid; page-break-inside: avoid; }
    .tm-rowhead { width: 12%; background: #f8fafc; font-weight: 700; color: #0f172a; }
    .tm-colhead { width: 22%; background: #f1f5f9; }
    .tm-aspect-title { font-size: 8.5pt; font-weight: 800; color: #0f172a; }
    .tm-aspect-sub { font-size: 6.9pt; font-weight: 600; color: #475569; margin: 1px 0 2px; }
    .tm-th-formulas {
      font-family: ui-monospace, Consolas, monospace; font-size: 6.7pt;
      font-weight: 600; color: #1e293b; border-top: 1px dashed #cbd5e1; padding-top: 2px;
    }
    .tm-row-label { font-size: 8pt; font-weight: 800; margin-bottom: 2px; }
    .tm-row-badges { font-size: 6.7pt; line-height: 1.3; font-weight: 600; color: #334155; }
    .tm-cell { background: #ffffff; }
    .tm-cell-head {
      display: flex; justify-content: space-between; align-items: baseline; gap: 4px;
      margin-bottom: 2px;
    }
    .tm-cell-title { font-weight: 800; font-size: 8pt; color: #0f172a; }
    .tm-formula {
      font-family: ui-monospace, Consolas, monospace; font-size: 7pt;
      color: #0f172a; margin: 1px 0;
    }
    .tm-ex-wrap {
      margin-top: 3px; padding-top: 2px; border-top: 1px dashed #e2e8f0;
    }
    .tm-ex { font-size: 6.9pt; color: #334155; margin: 1px 0; }
    .tm-markers { font-size: 7pt; color: #475569; font-style: italic; background: #f8fafc; }
    .tm-sign-pos { color: #15803d; font-weight: 800; }
    .tm-sign-neg { color: #dc2626; font-weight: 800; }
    .tm-sign-ques { color: #2563eb; font-weight: 800; }
    .tc-tok-time {
      color: #c2410c; background: rgba(234, 88, 12, 0.12);
      padding: 0 2px; border-radius: 3px; font-weight: 700;
    }
    .tc-tok-cont {
      color: #0369a1; background: rgba(14, 165, 233, 0.13);
      padding: 0 2px; border-radius: 3px; font-weight: 700;
    }
    .tc-tok-perf {
      color: #047857; background: rgba(16, 185, 129, 0.13);
      padding: 0 2px; border-radius: 3px; font-weight: 700;
    }
    .tc-verb-link-badge {
      color: #7e22ce; background: rgba(168, 85, 247, 0.14);
      border: 1px solid rgba(168, 85, 247, 0.35);
      padding: 0 3px; border-radius: 3px; font-weight: 800; font-size: 6.8pt;
    }
    .tm-special-strip {
      margin-top: 6px; padding: 5px 8px;
      background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px;
      font-size: 7.4pt; break-inside: avoid; page-break-inside: avoid;
    }
    .chapter-title {
      font-size: 15pt; font-weight: 800; margin: 0 0 10px; padding-bottom: 5px;
      border-bottom: 2px solid #ea580c; color: #0f172a;
      break-after: avoid; page-break-after: avoid;
    }
    .sub-title {
      font-size: 11.5pt; font-weight: 700; margin: 8px 0 6px; color: #1e293b;
      break-after: avoid; page-break-after: avoid;
    }
    .grid-table {
      width: calc(100% + 14px); margin: -4px -7px 4px;
      border-collapse: separate; border-spacing: 7px 6px; table-layout: fixed;
    }
    .pair-grid-table {
      width: calc(100% + 12px); margin: -2px -6px 4px;
      border-spacing: 6px 4px;
    }
    .grid-table tr, .items-table tr { break-inside: avoid; page-break-inside: avoid; }
    .grid-cell { width: 50%; vertical-align: top; padding: 0; }
    .group-block {
      border: 1px solid #cbd5e1; border-radius: 8px; padding: 6px 8px;
      margin-bottom: 8px; background: #ffffff;
    }
    .group-head {
      display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap;
      gap: 4px 8px; padding-bottom: 4px; margin-bottom: 4px;
      border-bottom: 1px solid #e2e8f0;
      break-after: avoid; page-break-after: avoid;
    }
    .group-subtitle { width: 100%; margin: 0; font-size: 8pt; color: #475569; }
    .items-table { width: 100%; border-collapse: collapse; table-layout: fixed; }
    .items-table .grid-cell {
      width: 50%; padding: 2px 6px 2px 0; vertical-align: top;
      border-bottom: 1px dotted #e2e8f0;
    }
    .items-table .grid-cell:last-child { padding-right: 0; padding-left: 6px; }
    .items-table tr:last-child .grid-cell { border-bottom: none; }
    .flow-item { font-size: 8.4pt; line-height: 1.35; }
    .stack-list { display: block; }
    .stack-list > * { margin-bottom: 8px; }
    .card {
      border: 1px solid #cbd5e1; border-radius: 8px; padding: 7px 9px; background: #ffffff;
    }
    .avoid-break { break-inside: avoid; page-break-inside: avoid; }
    .card-head {
      display: flex; justify-content: space-between; align-items: baseline; gap: 6px; margin-bottom: 3px;
      break-after: avoid; page-break-after: avoid;
    }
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
    .book-table thead { display: table-header-group; }
    .book-table tr { break-inside: avoid; page-break-inside: avoid; }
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
