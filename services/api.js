import { getCurrentUser, getEffectiveUserId, getGuestId, getDeterministicUserId, getAuthToken, normalizeAvatarAssetUrl } from './authService.js?v=436.0';
import { isProActive, PRO_LIMITS, isPatternText } from './proState.js?v=436.0';
import { 
  syncLeaderboardScoreFirestore, 
  commitXpDeltaFirestore,
  reconcileWeeklyXpFirestore,
  reconcileAllTimeXpFirestore,
  reconcileMonthlyXpFirestore,
  getWeeklyLeaderboardFirestore,
  getAllTimeLeaderboardFirestore,
  getMonthlyLeaderboardFirestore,
  getUserWeeklyXpFirestore,
  saveUserProgressFirestore, 
  saveBulkProgressFirestore,
  loadUserProgressFirestore,
  saveUserProfileFirestore,
  saveUserSettingsFirestore,
  saveUserFavoritesFirestore,
  saveUserDeletedFavoritesFirestore,
  saveUserNotesFirestore,
  loadUserNotesFirestore,
  saveUserWordOverridesFirestore,
  saveUserAchievementsFirestore,
  saveUserCustomWordsFirestore,
  fetchSharedVocabularyUpdatesFirestore,
  fetchTopFavoritedWordsFirestore,
  saveUserAnalyticsFirestore,
  saveSessionFirestore,
  updateUserSessionSummaryFirestore,
  loadFullUserDataFirestore,
  mergeWordProgressEntry
} from './firebase.js?v=436.0';
import { getIsoWeekKey, getRecentWeekKeys, getIsoWeekStartMs, getIsoMonthKey, getTimeUntilMonthEnd } from './weekKey.js?v=436.0';
import { t, applyInterfaceDirection, getInterfaceLanguage, getWordTranslation, getWordNotes } from './i18n.js?v=436.0';
import { SUPPORTED_LOCALE_CODES } from '../config/locales.js?v=436.0';
import { validateDictionaryLemma, formatLemmaRejectMessage } from './lemmaGuard.js?v=436.0';

async function getHealth() {
  return { success: true, status: 'ok', engine: 'firebase' };
}

function getFirestoreUserId(userId = null) {
  const user = getCurrentUser();
  let fbUid = user?.firebaseUid ? String(user.firebaseUid) : '';

  // Migration: myduo_firebase_user.id always stores fbRes.localId (real Firebase UID).
  // Old auth code stored Google Sub ID in user.firebaseUid вЂ” detect and fix on the fly.
  try {
    const stored = localStorage.getItem('myduo_firebase_user');
    if (stored) {
      const fbData = JSON.parse(stored);
      const realFbUid = fbData?.id ? String(fbData.id) : '';
      // Google Sub IDs are purely numeric (e.g. 110531984537821932939).
      // Real Firebase UIDs contain letters (e.g. b9PUaf5jtthwQIOPvAdZJ1o5CBC3).
      const googleSubPattern = /^\d+$/;
      if (realFbUid && realFbUid !== fbUid) {
        // Prefer realFbUid if fbUid looks like a Google numeric Sub ID
        if (!fbUid || googleSubPattern.test(fbUid)) {
          fbUid = realFbUid;
          // Also patch the user object in localStorage so future calls are instant
          if (user && user.firebaseUid !== realFbUid) {
            try {
              user.firebaseUid = realFbUid;
              localStorage.setItem('myduo_current_user', JSON.stringify(user));
            } catch (e) {}
          }
        }
      }
    }
  } catch (e) {}

  if (!fbUid) return userId;
  const detId = user?.email ? getDeterministicUserId(user.email) : null;
  const effectiveId = getEffectiveUserId();
  if (!userId) return fbUid;
  const candidate = String(userId);
  if (
    candidate === fbUid ||
    candidate === String(user?.id || '') ||
    candidate === String(detId || '') ||
    candidate === String(effectiveId || '')
  ) {
    return fbUid;
  }
  return userId;
}

const MOCK_WORDS = [
  { id: '1', word: 'apple', transcription: '[ˈæp.əl]', translation: 'яблоко', category: 'Elementary', level: 'A1' },
  { id: '2', word: 'book', transcription: '[bʊk]', translation: 'книга', category: 'Elementary', level: 'A1' },
  { id: '3', word: 'journey', transcription: '[ˈdʒɜː.ni]', translation: 'путешествие', category: 'Intermediate', level: 'B1' },
  { id: '4', word: 'courage', transcription: '[ˈkʌr.ɪdʒ]', translation: 'смелость', category: 'Advanced', level: 'B2' },
  { id: '5', word: 'sunrise', transcription: '[ˈsʌn.raɪz]', translation: 'рассвет', category: 'Elementary', level: 'A2' },
  { id: '6', word: 'freedom', transcription: '[ˈfriː.dəm]', translation: 'свобода', category: 'Elementary', level: 'B1' },
  { id: '7', word: 'adventure', transcription: '[ədˈven.tʃər]', translation: 'приключение', category: 'Intermediate', level: 'B1' },
  { id: '8', word: 'friendship', transcription: '[ˈfrend.ʃɪp]', translation: 'дружба', category: 'Elementary', level: 'A2' },
];

let pendingProgressQueue = [];
let syncDebounceTimer = null;

function getLocalUsers() {
  try {
    const list = JSON.parse(localStorage.getItem('myduo_registered_users') || '[]');
    if (Array.isArray(list)) {
      list.forEach(u => { if (u && u.password) delete u.password; });
      return list;
    }
    return [];
  } catch (e) {
    return [];
  }
}

function saveLocalUser(user) {
  if (!user || !user.email) return;
  const safeUser = {
    id: user.id,
    email: user.email,
    name: user.name,
    avatar: user.avatar || ''
  };
  const users = getLocalUsers();
  const existingIdx = users.findIndex((u) => u.email.toLowerCase() === safeUser.email.toLowerCase());
  if (existingIdx >= 0) users[existingIdx] = { ...users[existingIdx], ...safeUser };
  else users.push(safeUser);
  users.forEach(u => { if (u && u.password) delete u.password; });
  localStorage.setItem('myduo_registered_users', JSON.stringify(users));
}

const WORDS_CACHE_VERSION = 'v433_fur_fix_7554';
const VOCAB_UPDATES_SYNC_TTL = 10 * 60 * 1000; // 10 minutes cooldown for /shared/vocabulary_updates
let _lastVocabUpdatesSyncAt = 0;

// ---------------------------------------------------------------------------
// Cloud Achievements Sync (Micro-rules, Tenses, Grammar Ref, Spoken, CEFR, etc.)
// Ensures ALL learning achievements survive app reinstall, updates, and device switches.
// ---------------------------------------------------------------------------
const ACHIEVEMENT_ARRAY_KEYS = [
  'myduo_microrules_done',
  'myduo_microrules_quiz_done',
  'myduo_microrules_unlocked',
  'myduo_tenses_done',
  'myduo_tenses_quiz_done',
  'myduo_tenses_unlocked',
  'myduo_grammar_ref_done',
  'myduo_spoken_practiced',
  'myduo_completed_collections',
  'myduo_cefr_exams_passed',
  'myduo_cefr_nudge_milestones',
];
const ACHIEVEMENT_NUM_ARRAY_KEYS = new Set([
  'myduo_microrules_done',
  'myduo_microrules_quiz_done',
  'myduo_microrules_unlocked',
]);
const ACHIEVEMENT_NUM_MAX_KEYS = [
  'myduo_spoken_unlocked_count',
  'myduo_milestone_highest_unlocked',
  'myduo_active_days_count',
];
const ACHIEVEMENT_BOOL_OR_KEYS = [
  'myduo_spoken_ad_unlocked',
  'myduo_story_0_unlocked',
  'myduo_story_2_ad_unlocked',
];
const ACHIEVEMENT_CUSTOM_COLLECTIONS_KEY = 'myduo_custom_collections';
const ACHIEVEMENT_TIME_BEST_PREFIX = 'myduo_time_best_';
const ACHIEVEMENT_STORY_DONE_RE = /^myduo_milestone_story_\d+_completed$/;
const ALL_ACHIEVEMENT_STORAGE_KEYS = new Set([
  ...ACHIEVEMENT_ARRAY_KEYS,
  ...ACHIEVEMENT_NUM_MAX_KEYS,
  ...ACHIEVEMENT_BOOL_OR_KEYS,
  ACHIEVEMENT_CUSTOM_COLLECTIONS_KEY,
]);

function isDynamicAchievementKey(key) {
  const k = String(key || '');
  return k.startsWith(ACHIEVEMENT_TIME_BEST_PREFIX) || ACHIEVEMENT_STORY_DONE_RE.test(k);
}

let _isRestoringAchievements = false;
let _achievementsSyncTimer = null;
let _lastPushedAchievementsJson = '';

function collectLocalAchievementsSnapshot() {
  const snap = {};
  if (typeof localStorage === 'undefined') return snap;
  for (const key of ACHIEVEMENT_ARRAY_KEYS) {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr) && arr.length > 0) {
          snap[key] = ACHIEVEMENT_NUM_ARRAY_KEYS.has(key)
            ? Array.from(new Set(arr.map(Number).filter(n => Number.isFinite(n))))
            : Array.from(new Set(arr.filter(v => v !== null && v !== undefined && v !== '')));
        }
      }
    } catch (_) {}
  }
  for (const key of ACHIEVEMENT_NUM_MAX_KEYS) {
    try {
      const n = Number(localStorage.getItem(key));
      if (Number.isFinite(n) && n > 0) snap[key] = n;
    } catch (_) {}
  }
  for (const key of ACHIEVEMENT_BOOL_OR_KEYS) {
    try {
      if (localStorage.getItem(key) === 'true') snap[key] = true;
    } catch (_) {}
  }
  try {
    const rawCols = localStorage.getItem(ACHIEVEMENT_CUSTOM_COLLECTIONS_KEY);
    if (rawCols) {
      const parsed = JSON.parse(rawCols);
      if (Array.isArray(parsed) && parsed.length > 0) {
        snap[ACHIEVEMENT_CUSTOM_COLLECTIONS_KEY] = parsed;
      }
    }
  } catch (_) {}
  // Collect dynamic achievement keys (Time Trainer best scores + completed Milestone Stories)
  try {
    const timeBest = {};
    const storiesDone = [];
    const len = typeof localStorage.length === 'number' ? localStorage.length : 0;
    for (let i = 0; i < len; i++) {
      const k = localStorage.key ? localStorage.key(i) : null;
      if (!k) continue;
      if (k.startsWith(ACHIEVEMENT_TIME_BEST_PREFIX)) {
        const n = Number(localStorage.getItem(k));
        if (Number.isFinite(n) && n > 0) timeBest[k] = n;
      } else if (ACHIEVEMENT_STORY_DONE_RE.test(k) && localStorage.getItem(k) === 'true') {
        storiesDone.push(k);
      }
    }
    if (Object.keys(timeBest).length > 0) snap._timeBest = timeBest;
    if (storiesDone.length > 0) snap._storiesDone = Array.from(new Set(storiesDone)).sort();
  } catch (_) {}
  return snap;
}

function hasAnyAchievements(snap) {
  return Boolean(snap && typeof snap === 'object' && Object.keys(snap).length > 0);
}

function mergeAchievementsSnapshots(localSnap = {}, cloudSnap = {}) {
  const local = (localSnap && typeof localSnap === 'object') ? localSnap : {};
  const cloud = (cloudSnap && typeof cloudSnap === 'object') ? cloudSnap : {};
  const merged = {};

  for (const key of ACHIEVEMENT_ARRAY_KEYS) {
    const lArr = Array.isArray(local[key]) ? local[key] : [];
    const cArr = Array.isArray(cloud[key]) ? cloud[key] : [];
    if (lArr.length === 0 && cArr.length === 0) continue;
    if (ACHIEVEMENT_NUM_ARRAY_KEYS.has(key)) {
      const set = new Set([...cArr, ...lArr].map(Number).filter(n => Number.isFinite(n)));
      if (set.size > 0) merged[key] = Array.from(set);
    } else {
      const seen = new Map();
      for (const v of [...cArr, ...lArr]) {
        if (v === null || v === undefined || v === '') continue;
        seen.set(String(v), v);
      }
      if (seen.size > 0) merged[key] = Array.from(seen.values());
    }
  }

  for (const key of ACHIEVEMENT_NUM_MAX_KEYS) {
    const maxVal = Math.max(Number(local[key]) || 0, Number(cloud[key]) || 0);
    if (maxVal > 0) merged[key] = maxVal;
  }

  for (const key of ACHIEVEMENT_BOOL_OR_KEYS) {
    if (local[key] === true || local[key] === 'true' || cloud[key] === true || cloud[key] === 'true') {
      merged[key] = true;
    }
  }

  const lCols = Array.isArray(local[ACHIEVEMENT_CUSTOM_COLLECTIONS_KEY]) ? local[ACHIEVEMENT_CUSTOM_COLLECTIONS_KEY] : [];
  const cCols = Array.isArray(cloud[ACHIEVEMENT_CUSTOM_COLLECTIONS_KEY]) ? cloud[ACHIEVEMENT_CUSTOM_COLLECTIONS_KEY] : [];
  if (lCols.length > 0 || cCols.length > 0) {
    const byId = new Map();
    for (const col of [...cCols, ...lCols]) {
      if (!col || typeof col !== 'object' || !col.id) continue;
      const prev = byId.get(col.id);
      if (!prev) {
        byId.set(col.id, { ...col, wordIds: Array.isArray(col.wordIds) ? Array.from(new Set(col.wordIds)) : [] });
      } else {
        const unionWords = Array.from(new Set([...(prev.wordIds || []), ...(Array.isArray(col.wordIds) ? col.wordIds : [])]));
        byId.set(col.id, { ...prev, ...col, wordIds: unionWords });
      }
    }
    if (byId.size > 0) merged[ACHIEVEMENT_CUSTOM_COLLECTIONS_KEY] = Array.from(byId.values());
  }

  // Merge Time Trainer best scores (max per mode)
  const lTime = (local._timeBest && typeof local._timeBest === 'object') ? local._timeBest : {};
  const cTime = (cloud._timeBest && typeof cloud._timeBest === 'object') ? cloud._timeBest : {};
  const allTimeKeys = new Set([...Object.keys(cTime), ...Object.keys(lTime)]);
  if (allTimeKeys.size > 0) {
    const mergedTime = {};
    for (const k of allTimeKeys) {
      if (!k.startsWith(ACHIEVEMENT_TIME_BEST_PREFIX)) continue;
      const v = Math.max(Number(lTime[k]) || 0, Number(cTime[k]) || 0);
      if (v > 0) mergedTime[k] = v;
    }
    if (Object.keys(mergedTime).length > 0) merged._timeBest = mergedTime;
  }

  // Merge completed Milestone Stories (set union)
  const lStories = Array.isArray(local._storiesDone) ? local._storiesDone : [];
  const cStories = Array.isArray(cloud._storiesDone) ? cloud._storiesDone : [];
  if (lStories.length > 0 || cStories.length > 0) {
    const set = new Set([...cStories, ...lStories].filter(k => ACHIEVEMENT_STORY_DONE_RE.test(String(k))));
    if (set.size > 0) merged._storiesDone = Array.from(set).sort();
  }

  return merged;
}

function applyAchievementsSnapshotToLocal(merged = {}) {
  if (typeof localStorage === 'undefined' || !merged || typeof merged !== 'object') return;
  _isRestoringAchievements = true;
  try {
    for (const key of ACHIEVEMENT_ARRAY_KEYS) {
      if (Array.isArray(merged[key]) && merged[key].length > 0) {
        localStorage.setItem(key, JSON.stringify(merged[key]));
      }
    }
    for (const key of ACHIEVEMENT_NUM_MAX_KEYS) {
      if (Number.isFinite(merged[key]) && merged[key] > 0) {
        localStorage.setItem(key, String(merged[key]));
      }
    }
    for (const key of ACHIEVEMENT_BOOL_OR_KEYS) {
      if (merged[key] === true) {
        localStorage.setItem(key, 'true');
      }
    }
    if (Array.isArray(merged[ACHIEVEMENT_CUSTOM_COLLECTIONS_KEY]) && merged[ACHIEVEMENT_CUSTOM_COLLECTIONS_KEY].length > 0) {
      localStorage.setItem(ACHIEVEMENT_CUSTOM_COLLECTIONS_KEY, JSON.stringify(merged[ACHIEVEMENT_CUSTOM_COLLECTIONS_KEY]));
    }
    if (merged._timeBest && typeof merged._timeBest === 'object') {
      for (const [k, v] of Object.entries(merged._timeBest)) {
        if (k.startsWith(ACHIEVEMENT_TIME_BEST_PREFIX) && Number.isFinite(v) && v > 0) {
          localStorage.setItem(k, String(v));
        }
      }
    }
    if (Array.isArray(merged._storiesDone)) {
      for (const k of merged._storiesDone) {
        if (ACHIEVEMENT_STORY_DONE_RE.test(String(k))) {
          localStorage.setItem(k, 'true');
        }
      }
    }
  } catch (_) {
  } finally {
    _isRestoringAchievements = false;
  }
}

function scheduleAchievementsCloudSync(immediate = false) {
  if (_isRestoringAchievements) return;
  const doPush = () => {
    try {
      const user = getCurrentUser();
      if (!user || !user.email || !user.id || String(user.id).startsWith('guest')) return;
      const firestoreUid = getFirestoreUserId(user.id);
      if (!firestoreUid || String(firestoreUid).startsWith('guest')) return;
      const snap = collectLocalAchievementsSnapshot();
      if (!hasAnyAchievements(snap)) return;
      const jsonStr = JSON.stringify(snap);
      if (!immediate && jsonStr === _lastPushedAchievementsJson) return;
      _lastPushedAchievementsJson = jsonStr;
      saveUserAchievementsFirestore(firestoreUid, snap).catch(() => {});
    } catch (_) {}
  };
  if (immediate) {
    clearTimeout(_achievementsSyncTimer);
    doPush();
  } else {
    clearTimeout(_achievementsSyncTimer);
    _achievementsSyncTimer = setTimeout(doPush, 2000);
  }
}

// Auto-watch localStorage writes to any achievement key so every view syncs to Firestore automatically
if (typeof window !== 'undefined' && typeof Storage !== 'undefined' && Storage.prototype && !Storage.prototype.__ebAchievementsSyncWrapped) {
  try {
    const _origSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      _origSetItem.call(this, key, value);
      if (!_isRestoringAchievements && this === window.localStorage && (ALL_ACHIEVEMENT_STORAGE_KEYS.has(String(key)) || isDynamicAchievementKey(key))) {
        scheduleAchievementsCloudSync(false);
      }
    };
    Storage.prototype.__ebAchievementsSyncWrapped = true;
  } catch (_) {}
}

function getActiveLang() {
  try {
    return getInterfaceLanguage();
  } catch (e) {
    return 'en';
  }
}

function isLangCompatibleWithCache(cachedLang, targetLang) {
  const normCached = cachedLang || 'ru';
  const normTarget = targetLang || 'ru';
  return normCached === normTarget;
}

/**
 * Strips unused 30+ foreign language keys from in-memory and localStorage word objects,
 * keeping only the base Russian/English fields and the currently active interface language.
 * Reduces RAM & localStorage payload from ~8.59 MB (QuotaExceededError) to ~0.9 MB.
 */
function projectWordsForActiveLanguage(words, activeLang) {
  if (!Array.isArray(words)) return words;
  const lang = activeLang || getActiveLang();
  const isBaseLang = lang === 'ru' || lang === 'en';
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (!w) continue;
    if (w.translations && typeof w.translations === 'object') {
      if (isBaseLang) {
        delete w.translations;
      } else {
        const activeTrans = w.translations[lang];
        w.translations = activeTrans ? { [lang]: activeTrans } : undefined;
        if (!w.translations) delete w.translations;
      }
    }
    if (w.all_notes && typeof w.all_notes === 'object') {
      if (lang === 'ru') {
        delete w.all_notes;
      } else {
        const activeNote = w.all_notes[lang];
        w.all_notes = activeNote ? { [lang]: activeNote } : undefined;
        if (!w.all_notes) delete w.all_notes;
      }
    }
  }
  return words;
}

let cachedWordsList = null;
let _cachedWordsActiveLang = null;
try {
  const cacheVer = localStorage.getItem('myduo_words_cache_ver');
  const cachedLang = localStorage.getItem('myduo_cached_words_lang') || 'ru';
  const currentLang = getActiveLang();
  const rawCache = localStorage.getItem('myduo_cached_words') || '';
  if (
    cacheVer === WORDS_CACHE_VERSION &&
    isLangCompatibleWithCache(cachedLang, currentLang) &&
    !rawCache.includes('\ufffd') &&
    !rawCache.includes('РїР»С‰Р°РґСЊ')
  ) {
    const initialCache = JSON.parse(rawCache || '[]');
    if (Array.isArray(initialCache) && initialCache.length >= 7217) {
      projectWordsForActiveLanguage(initialCache, currentLang);
      cachedWordsList = initialCache;
      _cachedWordsActiveLang = currentLang;
      try {
        applyMultilingualTranslations(cachedWordsList);
        applyUserNotes(cachedWordsList);
      } catch (e) {}
    }
  } else if (cacheVer !== WORDS_CACHE_VERSION) {
    localStorage.removeItem('myduo_cached_words');
    localStorage.setItem('myduo_words_cache_ver', WORDS_CACHE_VERSION);
  }
} catch (e) {}

function sanitizeTranscriptions(words) {
  if (!Array.isArray(words)) return;
  words.forEach((w) => {
    if (w) {
      if (typeof w.word === 'string' && /[\u00ad\u200b\ufeff]/.test(w.word)) {
        w.word = w.word.replace(/[\u00ad\u200b\ufeff]/g, '').trim();
      }
      let t = String(w.transcription || '').trim();
      if (t) {
        t = t.replace(/^[\/\[]/, '').replace(/[\/\]]$/, '');
        w.transcription = `/${t}/`;
      } else {
        w.transcription = '';
      }
    }
  });
}

function applyMultilingualTranslations(words) {
  if (!Array.isArray(words)) return;
  const lang = getActiveLang();
  words.forEach((w) => {
    if (w) {
      if (w.all_notes && typeof w.all_notes === 'object') {
        w.notes = w.all_notes[lang] || '';
      } else if (lang !== 'ru') {
        w.notes = '';
      }
    }
  });
}

if (typeof window !== 'undefined') {
  window.addEventListener('myduo:lang_changed', () => {
    const newLang = getActiveLang();
    cachedWordsList = null;
    _cachedWordsActiveLang = null;
    getWords(true).then((res) => {
      const list = Array.isArray(res) ? res : (res?.data || []);
      if (list.length > 0) {
        window.dispatchEvent(new CustomEvent('myduo_words_updated', { detail: list }));
      }
    }).catch(() => {});
  });
}

function getUserNotesLocal() {
  try {
    return JSON.parse(localStorage.getItem('myduo_user_notes') || '{}');
  } catch (e) {
    return {};
  }
}

function saveUserNote(wordId, wordText, noteText) {
  const notes = getUserNotesLocal();
  const cleanNote = String(noteText || '').trim();
  const cleanWord = String(wordText || '').toLowerCase().trim();
  const cleanId = wordId ? String(wordId) : '';

  if (cleanId) {
    if (cleanNote) notes[cleanId] = cleanNote;
    else delete notes[cleanId];
  }
  if (cleanWord) {
    if (cleanNote) notes[cleanWord] = cleanNote;
    else delete notes[cleanWord];
  }

  try {
    localStorage.setItem('myduo_user_notes', JSON.stringify(notes));
  } catch (e) {}

  if (cachedWordsList && Array.isArray(cachedWordsList)) {
    const target = cachedWordsList.find(
      (w) => (cleanId && String(w.id) === cleanId) || (cleanWord && w.word && w.word.toLowerCase() === cleanWord)
    );
    if (target) {
      target.user_note = cleanNote;
      if (cleanNote) target.notes = cleanNote;
    }
    try {
      localStorage.setItem('myduo_cached_words', JSON.stringify(cachedWordsList));
    } catch (e) {}
  }

  try {
    const user = getCurrentUser();
    const uId = user?.id || getEffectiveUserId();
    if (uId) {
      saveUserNotesFirestore(uId, notes).catch(() => {});
    }
  } catch (e) {}

  return notes;
}

/**
 * Returns the currently loaded in-memory word list snapshot (read-only reference).
 */
function getLoadedWordsSnapshot() {
  return Array.isArray(cachedWordsList) ? cachedWordsList : [];
}

/**
 * Returns the map of per-user word overrides (translation, category, notes) from localStorage.
 */
function getUserWordOverridesLocal() {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem('myduo_user_word_overrides');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
      }
    }
  } catch (e) {}
  return {};
}

/**
 * Applies the user's personal overrides (translation, category, notes) onto word objects in memory.
 */
function applyUserWordOverrides(words) {
  if (!Array.isArray(words)) return;
  const overrides = getUserWordOverridesLocal();
  if (!overrides || Object.keys(overrides).length === 0) return;
  const activeLang = getActiveLang();

  words.forEach((w) => {
    if (!w) return;
    const wId = w.id ? String(w.id) : '';
    const wText = w.word ? String(w.word).toLowerCase().trim() : '';
    const ov = (wId && overrides[wId]) || (wText && overrides[wText]);
    if (!ov || typeof ov !== 'object') return;

    if (ov.translations && typeof ov.translations === 'object') {
      w.user_translations = { ...(w.user_translations || {}), ...ov.translations };
      if (typeof ov.translations[activeLang] === 'string' && ov.translations[activeLang].trim()) {
        if (w._origTranslation === undefined) w._origTranslation = w.translation;
        w.translation = ov.translations[activeLang].trim();
      }
    } else if (typeof ov.translation === 'string' && ov.translation.trim()) {
      w.user_translation = ov.translation.trim();
      if (w._origTranslation === undefined) w._origTranslation = w.translation;
      w.translation = ov.translation.trim();
    }

    if (typeof ov.category === 'string' && ov.category.trim()) {
      if (w._origCategory === undefined) w._origCategory = w.category;
      w.user_category = ov.category.trim();
      w.category = ov.category.trim();
    }

    if (typeof ov.notes === 'string') {
      if (w._origNotes === undefined) w._origNotes = w.notes;
      const cleanNote = ov.notes.trim();
      if (cleanNote) {
        w.user_note = cleanNote;
        w.notes = cleanNote;
      }
    }
  });
}

/**
 * Saves personal edits (translation, category, notes) for a word strictly to the current
 * user's local storage and personal Firestore space (/users/{uid}/data/word_overrides & notes).
 * Never mutates the global/shared vocabulary.
 */
async function saveUserWordOverride({ id, word, translation, category, notes, lang } = {}) {
  const wId = id !== undefined && id !== null ? String(id).trim() : '';
  const cleanWord = word ? String(word).trim().toLowerCase() : '';
  const storageKey = wId || cleanWord;
  if (!storageKey) return { ok: false, override: null };

  const activeLang = lang || getActiveLang();
  const overrides = getUserWordOverridesLocal();
  const prev = (wId && overrides[wId]) || (cleanWord && overrides[cleanWord]) || {};

  const nextEntry = {
    word: cleanWord || prev.word || '',
    translations: {
      ...(prev.translations && typeof prev.translations === 'object' ? prev.translations : {})
    },
    updatedAt: Date.now()
  };

  if (typeof translation === 'string') {
    const cleanTrans = translation.trim();
    if (cleanTrans) {
      nextEntry.translation = cleanTrans;
      nextEntry.translations[activeLang] = cleanTrans;
    } else {
      delete nextEntry.translation;
      delete nextEntry.translations[activeLang];
    }
  } else if (prev.translation) {
    nextEntry.translation = prev.translation;
  }

  if (typeof category === 'string') {
    const cleanCat = category.trim();
    if (cleanCat) nextEntry.category = cleanCat;
  } else if (prev.category) {
    nextEntry.category = prev.category;
  }

  if (typeof notes === 'string') {
    const cleanNotes = notes.trim();
    if (cleanNotes) nextEntry.notes = cleanNotes;
  } else if (typeof prev.notes === 'string' && prev.notes.trim()) {
    nextEntry.notes = prev.notes.trim();
  }

  overrides[storageKey] = nextEntry;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('myduo_user_word_overrides', JSON.stringify(overrides));
    }
  } catch (e) {}

  // Keep myduo_user_notes synchronized for notes lookups
  if (typeof notes === 'string') {
    const notesMap = getUserNotesLocal();
    const cleanNote = notes.trim();
    if (cleanNote) {
      if (wId) notesMap[wId] = cleanNote;
      if (cleanWord) notesMap[cleanWord] = cleanNote;
    } else {
      if (wId) delete notesMap[wId];
      if (cleanWord) delete notesMap[cleanWord];
    }
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('myduo_user_notes', JSON.stringify(notesMap));
      }
    } catch (e) {}
    const uIdNotes = (typeof getCurrentUser === 'function' && getCurrentUser()?.uid) ||
      (typeof getEffectiveUserId === 'function' ? getEffectiveUserId() : '');
    if (uIdNotes && uIdNotes !== 'anonymous') {
      saveUserNotesFirestore(uIdNotes, notesMap).catch(() => {});
    }
  }

  const uId = (typeof getCurrentUser === 'function' && getCurrentUser()?.uid) ||
    (typeof getEffectiveUserId === 'function' ? getEffectiveUserId() : '');
  if (uId && uId !== 'anonymous') {
    saveUserWordOverridesFirestore(uId, overrides).catch(() => {});
  }

  if (cachedWordsList && Array.isArray(cachedWordsList)) {
    cachedWordsList.forEach((item) => {
      if (!item) return;
      const itemId = item.id ? String(item.id) : '';
      const itemWord = item.word ? String(item.word).trim().toLowerCase() : '';
      if ((wId && itemId === wId) || (cleanWord && itemWord === cleanWord)) {
        if (typeof notes === 'string' && !notes.trim()) {
          delete item.user_note;
          item.notes = item._origNotes !== undefined ? item._origNotes : '';
        }
      }
    });
    applyUserNotes(cachedWordsList);
  }

  return { ok: true, override: nextEntry };
}

function applyUserNotes(words) {
  if (!Array.isArray(words)) return;
  applyUserWordOverrides(words);
  const userNotes = getUserNotesLocal();
  if (!userNotes || Object.keys(userNotes).length === 0) return;
  words.forEach((w) => {
    if (!w) return;
    const wId = w.id ? String(w.id) : '';
    const wText = w.word ? String(w.word).toLowerCase().trim() : '';
    const personalNote = (wId && userNotes[wId]) || (wText && userNotes[wText]);
    if (personalNote) {
      w.user_note = personalNote;
      w.notes = personalNote;
    }
  });
}

const CURATED_NUMERAL_WORDS = new Set([
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty',
  'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety', 'hundred', 'thousand', 'million', 'billion',
  'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth',
  'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth', 'nineteenth', 'twentieth',
  'thirtieth', 'fortieth', 'fiftieth', 'sixtieth', 'seventieth', 'eightieth', 'ninetieth', 'hundredth', 'thousandth', 'millionth'
]);

/**
 * Applies remote `/shared/vocabulary_updates` entries onto `wordsList` in memory.
 * Uses direct object references (never numeric array indices) and verifies `word`
 * identity on ID hits so newly prepended entries can never shift subsequent updates.
 */
function applyRemoteVocabularyUpdates(wordsList, updates, currentLang = 'ru') {
  if (!Array.isArray(wordsList) || wordsList.length === 0 || !updates || typeof updates !== 'object') {
    return false;
  }

  const byId = new Map();
  const byWord = new Map();
  wordsList.forEach((w) => {
    if (!w) return;
    if (w.id !== undefined && w.id !== null) byId.set(String(w.id), w);
    if (w.word) byWord.set(String(w.word).toLowerCase().trim(), w);
  });
  const knownWordsSet = new Set(byWord.keys());

  const stalePtReg = /^(veado|usar roupas|jantar|espiga|único|couro|mundo|chão|trancar)$/i;
  const allowedCategories = ['Elementary', 'Intermediate', 'Advanced', 'Irregular verbs', 'Pattern'];
  const newEntriesToPrepend = [];
  const removedObjects = new Set();
  let hasChanges = false;

  Object.keys(updates).forEach((idKey) => {
    const u = updates[idKey];
    if (!u || !u.word) return;

    const cleanWord = String(u.word).toLowerCase().trim();
    if (!cleanWord) return;

    let existing = u.id !== undefined && u.id !== null ? byId.get(String(u.id)) : undefined;
    if (existing && existing.word && String(existing.word).toLowerCase().trim() !== cleanWord) {
      existing = undefined;
    }
    if (!existing) {
      existing = byWord.get(cleanWord);
    }

    if (u.removed === true || u.deleted === true) {
      if (existing && !removedObjects.has(existing)) {
        removedObjects.add(existing);
        hasChanges = true;
      }
      return;
    }

    const isCuratedNumeral = CURATED_NUMERAL_WORDS.has(cleanWord);

    if (existing) {
      let rowChanged = false;
      if (!isCuratedNumeral && u.translation && (existing.translation !== u.translation || !existing.translation || String(existing.translation).toLowerCase().trim() === cleanWord)) {
        existing.translation = u.translation;
        rowChanged = true;
      }
      if (!isCuratedNumeral && u.translations && typeof u.translations === 'object') {
        if (currentLang !== 'ru' && currentLang !== 'en' && u.translations[currentLang]) {
          let remoteVal = u.translations[currentLang];
          // Guard curated Brazilian Portuguese translations against stale remote regression
          if (currentLang === 'pt' && existing.translations?.pt) {
            if (stalePtReg.test(String(remoteVal).trim()) && !stalePtReg.test(String(existing.translations.pt).trim())) {
              remoteVal = existing.translations.pt;
            }
          }
          if (existing.translations?.[currentLang] !== remoteVal) {
            existing.translations = { ...(existing.translations || {}), [currentLang]: remoteVal };
            rowChanged = true;
          }
        }
      }
      if (u.transcription !== undefined && existing.transcription !== u.transcription) {
        existing.transcription = u.transcription;
        rowChanged = true;
      }
      if (u.category && existing.category !== u.category) {
        const cleanCat = String(u.category).trim();
        if (allowedCategories.some((c) => c.toLowerCase() === cleanCat.toLowerCase())) {
          existing.category = u.category;
          rowChanged = true;
        }
      }
      if (u.level && existing.level !== u.level) {
        existing.level = u.level;
        rowChanged = true;
      }
      if (u.excludeFromTraining !== undefined && existing.excludeFromTraining !== u.excludeFromTraining) {
        existing.excludeFromTraining = u.excludeFromTraining;
        rowChanged = true;
      }
      if (currentLang === 'ru' && typeof u.notes === 'string' && u.notes.trim()) {
        const cleanRemoteNote = u.notes.replace(/^[\s,，،、]+/, '').trim();
        if (existing._origNotes !== undefined) {
          if (existing._origNotes !== cleanRemoteNote) {
            existing._origNotes = cleanRemoteNote;
            rowChanged = true;
          }
        } else if (existing.notes !== cleanRemoteNote) {
          existing.notes = cleanRemoteNote;
          rowChanged = true;
        }
      } else if (currentLang !== 'ru' && u.all_notes && typeof u.all_notes === 'object' && typeof u.all_notes[currentLang] === 'string' && u.all_notes[currentLang].trim()) {
        const remoteNote = u.all_notes[currentLang].replace(/^[\s,，،、]+/, '').trim();
        if (existing.all_notes?.[currentLang] !== remoteNote) {
          existing.all_notes = { ...(existing.all_notes || {}), [currentLang]: remoteNote };
          if (existing._origNotes !== undefined) {
            existing._origNotes = remoteNote;
          } else {
            existing.notes = remoteNote;
          }
          rowChanged = true;
        }
      }
      if (rowChanged) hasChanges = true;
    } else {
      const wordTranslation = u.translation || '';
      if (!wordTranslation || wordTranslation.toLowerCase().trim() === cleanWord) {
        // Never insert incomplete words without a valid translation into conveyor
        return;
      }
      const targetCategory = u.category || 'Elementary';
      const lemmaCheck = validateDictionaryLemma(cleanWord, {
        category: targetCategory,
        translation: wordTranslation,
        knownWordsSet,
      });
      if (!lemmaCheck.valid) {
        // Critical Rule #3: Reject non-canonical OTA entries (regular plurals, 3rd-person singulars, conjugated past verbs)
        return;
      }
      const newEntry = {
        id: u.id || `w_${cleanWord}`,
        word: cleanWord,
        translation: wordTranslation,
        transcription: u.transcription || '',
        category: targetCategory,
        level: u.level || 'A2',
        zipf: u.zipf || 0,
      };
      if (currentLang !== 'ru' && currentLang !== 'en' && u.translations && u.translations[currentLang]) {
        newEntry.translations = { [currentLang]: u.translations[currentLang] };
      }
      newEntriesToPrepend.push(newEntry);
      byId.set(String(newEntry.id), newEntry);
      byWord.set(cleanWord, newEntry);
      knownWordsSet.add(cleanWord);
      hasChanges = true;
    }
  });

  if (removedObjects.size > 0) {
    const kept = wordsList.filter((w) => !removedObjects.has(w));
    wordsList.splice(0, wordsList.length, ...kept);
  }
  if (newEntriesToPrepend.length > 0) {
    wordsList.unshift(...newEntriesToPrepend);
  }
  return hasChanges;
}

let _syncUpdatesPromise = null;
async function syncRemoteVocabularyUpdates(force = false) {
  const now = Date.now();
  if (!force && _lastVocabUpdatesSyncAt > 0 && now - _lastVocabUpdatesSyncAt < VOCAB_UPDATES_SYNC_TTL) {
    return false;
  }
  if (_syncUpdatesPromise) {
    return _syncUpdatesPromise;
  }
  _syncUpdatesPromise = (async () => {
    try {
      const updates = await fetchSharedVocabularyUpdatesFirestore();
      _lastVocabUpdatesSyncAt = Date.now();
      if (!updates || Object.keys(updates).length === 0) return false;

      const currentLang = getActiveLang();

      if (!cachedWordsList || !Array.isArray(cachedWordsList) || !isLangCompatibleWithCache(_cachedWordsActiveLang, currentLang)) {
        try {
          const cachedLang = localStorage.getItem('myduo_cached_words_lang') || 'ru';
          if (isLangCompatibleWithCache(cachedLang, currentLang)) {
            cachedWordsList = JSON.parse(localStorage.getItem('myduo_cached_words') || '[]');
            _cachedWordsActiveLang = currentLang;
          } else {
            return false;
          }
        } catch (e) {
          return false;
        }
      }
      if (cachedWordsList.length === 0) return false;

      const hasChanges = applyRemoteVocabularyUpdates(cachedWordsList, updates, currentLang);

      if (hasChanges) {
        try {
          localStorage.setItem('myduo_cached_words', JSON.stringify(cachedWordsList));
          localStorage.setItem('myduo_words_cache_ver', WORDS_CACHE_VERSION);
          localStorage.setItem('myduo_cached_words_lang', currentLang);
        } catch (e) {}
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('myduo_words_updated', { detail: cachedWordsList }));
        }
      }
      return hasChanges;
    } catch (err) {
      console.warn('syncRemoteVocabularyUpdates warning:', err);
      return false;
    } finally {
      _syncUpdatesPromise = null;
    }
  })();
  return _syncUpdatesPromise;
}

async function getWords(forceRefresh = false) {
  const sortByZipf = (list) => {
    if (Array.isArray(list)) {
      list.sort((a, b) => (Number(b.zipf) || 0) - (Number(a.zipf) || 0));
    }
  };

  const currentLang = getActiveLang();

  // Background sync for latest vocabulary updates from Cloud Firestore (throttled & deduplicated)
  if (forceRefresh) {
    await syncRemoteVocabularyUpdates(true);
  } else {
    syncRemoteVocabularyUpdates(false).catch(() => {});
  }

  if (
    !forceRefresh &&
    cachedWordsList &&
    cachedWordsList.length > 0 &&
    isLangCompatibleWithCache(_cachedWordsActiveLang, currentLang)
  ) {
    sanitizeTranscriptions(cachedWordsList);
    applyMultilingualTranslations(cachedWordsList);
    applyUserNotes(cachedWordsList);
    sortByZipf(cachedWordsList);
    return { success: true, data: cachedWordsList };
  }

  // Check localStorage cache first for instant startup
  if (!forceRefresh) {
    try {
      const cacheVer = localStorage.getItem('myduo_words_cache_ver');
      const cachedLang = localStorage.getItem('myduo_cached_words_lang') || 'ru';
      const rawCache = localStorage.getItem('myduo_cached_words') || '';

      if (
        cacheVer === WORDS_CACHE_VERSION &&
        isLangCompatibleWithCache(cachedLang, currentLang) &&
        !rawCache.includes('\ufffd') &&
        !rawCache.includes('РїР»С‰Р°РґСЊ')
      ) {
        let localCached = JSON.parse(rawCache || '[]');
        const isBaseLang = currentLang === 'ru' || currentLang === 'en';
        const hasCorruptedTranslation = localCached.some(
          (w) => w && w.word && (!w.translation || String(w.translation).toLowerCase().trim() === String(w.word).toLowerCase().trim())
        );
        const hasValidLangData =
          !hasCorruptedTranslation &&
          Array.isArray(localCached) &&
          localCached.length >= 7217 &&
          (isBaseLang || localCached.some((w) => w && w.translations && w.translations[currentLang]));

        if (hasValidLangData) {
          projectWordsForActiveLanguage(localCached, currentLang);
          sanitizeTranscriptions(localCached);
          applyMultilingualTranslations(localCached);
          applyUserNotes(localCached);
          sortByZipf(localCached);
          cachedWordsList = localCached;
          _cachedWordsActiveLang = currentLang;
          return { success: true, data: cachedWordsList };
        }
      } else if (cacheVer !== WORDS_CACHE_VERSION) {
        localStorage.removeItem('myduo_cached_words');
        localStorage.setItem('myduo_words_cache_ver', WORDS_CACHE_VERSION);
      }
    } catch (e) {}
  }

  // Load static dictionary bundled with the app (prefer per-language sharded payload)
  try {
    let wordData = null;
    const rawLang = String(currentLang || 'ru').toLowerCase().trim().split(/[-_]/)[0];
    const shardLang = SUPPORTED_LOCALE_CODES.includes(rawLang) ? rawLang : 'ru';
    const dataPrefixes = ['./assets/data/', 'assets/data/', '/assets/data/'];

    for (const prefix of dataPrefixes) {
      try {
        const [baseRes, langRes] = await Promise.all([
          fetch(`${prefix}words_base.json`),
          fetch(`${prefix}words_lang/${shardLang}.json`),
        ]);
        if (baseRes && baseRes.ok && langRes && langRes.ok) {
          const [baseList, langMap] = await Promise.all([baseRes.json(), langRes.json()]);
          if (Array.isArray(baseList) && baseList.length > 0 && langMap && typeof langMap === 'object') {
            wordData = baseList.map((b) => {
              const entry = langMap[b.i];
              const trans = Array.isArray(entry) ? (entry[0] || '') : (entry || '');
              const note = Array.isArray(entry) ? (entry[1] || '') : '';
              return {
                id: b.i,
                word: b.w,
                translation: trans,
                transcription: b.p || '',
                level: b.l || '',
                category: b.c || '',
                ...(shardLang !== 'ru' && shardLang !== 'en' ? { translations: { [shardLang]: trans } } : {}),
                ...(note ? { notes: note, ...(shardLang !== 'ru' ? { all_notes: { [shardLang]: note } } : {}) } : {}),
              };
            });
            break;
          }
        }
      } catch (err) {}
    }

    if (!Array.isArray(wordData) || wordData.length === 0) {
      const pathsToTry = ['./assets/data/words.json', 'assets/data/words.json', '/assets/data/words.json'];
      for (const p of pathsToTry) {
        try {
          const response = await fetch(p);
          if (response.ok) {
            wordData = await response.json();
            if (Array.isArray(wordData) && wordData.length > 0) break;
          }
        } catch (err) {}
      }
    }

    if (Array.isArray(wordData) && wordData.length > 0) {
      let localCached = [];
      try {
        localCached = JSON.parse(localStorage.getItem('myduo_cached_words') || '[]');
      } catch (e) {}
      const bundleWordSet = new Set(wordData.map((w) => String(w.word || '').toLowerCase().trim()));
      const customLocal = localCached.filter((w) => {
        if (!w || !w.word || !String(w.id || '').startsWith('custom_')) return false;
        const cleanW = String(w.word).toLowerCase().trim();
        if (bundleWordSet.has(cleanW)) return false;
        return validateDictionaryLemma(cleanW, {
          category: w.category,
          translation: w.translation,
          knownWordsSet: bundleWordSet,
        }).valid;
      });
      if (customLocal.length > 0) {
        wordData.unshift(...customLocal);
      }

      // Project only the active language to reduce RAM & localStorage size by ~85% (~0.9 MB instead of 8.59 MB)
      projectWordsForActiveLanguage(wordData, currentLang);
      sanitizeTranscriptions(wordData);
      applyMultilingualTranslations(wordData);
      applyUserNotes(wordData);
      sortByZipf(wordData);
      cachedWordsList = wordData;
      _cachedWordsActiveLang = currentLang;
      try {
        localStorage.setItem('myduo_cached_words', JSON.stringify(wordData));
        localStorage.setItem('myduo_words_cache_ver', WORDS_CACHE_VERSION);
        localStorage.setItem('myduo_cached_words_lang', currentLang);
      } catch (e) {}
      if (forceRefresh) {
        syncRemoteVocabularyUpdates(true).catch(() => {});
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('myduo_words_updated', { detail: wordData }));
      }
      return { success: true, data: cachedWordsList };
    }
  } catch (error) {
    console.warn('Failed to load local words.json, using fallback', error);
  }

  const fallbackList = cachedWordsList || MOCK_WORDS;
  sanitizeTranscriptions(fallbackList);
  applyMultilingualTranslations(fallbackList);
  applyUserNotes(fallbackList);
  sortByZipf(fallbackList);
  return { success: true, data: fallbackList };
}

async function registerUser(email, password, name) {
  const cleanEmail = email.toLowerCase().trim();
  const deterministicId = getDeterministicUserId(cleanEmail);

  const newUser = {
    id: deterministicId,
    email: cleanEmail,
    name: name.trim(),
  };
  saveLocalUser(newUser);

  // Initialize brand new settings strictly for Elementary cards training
  const initialSettings = {
    userId: deterministicId,
    dailyGoal: 10,
    theme: 'light',
    level: 'Elementary',
    category: 'Elementary',
    preferredMethod: 'cards',
  };
  localStorage.setItem(`settings_${deterministicId}`, JSON.stringify(initialSettings));
  localStorage.setItem('myduo_dict_category', 'All');

  return {
    success: true,
    data: {
      user: { id: newUser.id, email: newUser.email, name: newUser.name },
      token: 'tok_' + newUser.id,
    },
  };
}

async function loginUser(email, password) {
  const cleanEmail = email.toLowerCase().trim();
  const deterministicId = getDeterministicUserId(cleanEmail);

  const localUsers = getLocalUsers();
  const found = localUsers.find((u) => u.email.toLowerCase() === cleanEmail);

  if (found) {
    return {
      success: true,
      data: {
        user: { id: found.id || deterministicId, email: found.email, name: found.name },
        token: 'tok_' + (found.id || deterministicId),
      },
    };
  }

  return {
    success: false,
    error: t('auth_err_failed') || 'User not found. Please log in with Email or Google.',
  };
}

async function googleAuthUser(email, name, avatar) {
  const cleanEmail = email.toLowerCase().trim();
  const cleanName = (name || cleanEmail.split('@')[0]).trim();
  const deterministicId = getDeterministicUserId(cleanEmail);

  const localUsers = getLocalUsers();
  let user = localUsers.find((u) => u.email.toLowerCase() === cleanEmail);
  if (!user) {
    user = {
      id: deterministicId,
      email: cleanEmail,
      name: cleanName,
    };
    saveLocalUser(user);
  }

  return {
    success: true,
    data: {
      user: { id: user.id || deterministicId, email: user.email, name: user.name || cleanName },
      token: 'tok_' + (user.id || deterministicId),
    },
  };
}

function getUserWeeklyXP(userId = null, weekKey = null) {
  const uId = userId || getEffectiveUserId();
  const wKey = weekKey || getIsoWeekKey();
  const key = `xp_${uId}_${wKey}`;
  let xp = Number(localStorage.getItem(key) || 0);

  const user = getCurrentUser();

  if (xp <= 0) {
    // Check deterministic user ID
    if (user && user.email) {
      const detId = getDeterministicUserId(user.email);
      if (detId && detId !== uId) {
        const detXp = Number(localStorage.getItem(`xp_${detId}_${wKey}`) || 0);
        if (detXp > xp) xp = detXp;
      }
    }

    // Check firebaseUid
    if (user && user.firebaseUid && user.firebaseUid !== uId) {
      const fbXp = Number(localStorage.getItem(`xp_${user.firebaseUid}_${wKey}`) || 0);
      if (fbXp > xp) xp = fbXp;
    }

    // Check guest ID for the same week
    const guestId = getGuestId();
    if (guestId && guestId !== uId) {
      const guestXp = Number(localStorage.getItem(`xp_${guestId}_${wKey}`) || 0);
      if (guestXp > xp) xp = guestXp;
    }

    if (xp > 0) {
      localStorage.setItem(key, String(xp));
    }
  }

  return Math.max(0, xp);
}

function getUserMonthlyXP(userId = null, monthKey = null) {
  const uId = userId || getEffectiveUserId();
  const mKey = monthKey || getIsoMonthKey();
  const key = `xp_${uId}_month_${mKey}`;

  let xp = typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  if (xp != null) {
    return Math.max(0, Number(xp || 0));
  }

  // Check deterministic user ID
  const user = getCurrentUser();
  if (user && user.email && typeof localStorage !== 'undefined') {
    const detId = getDeterministicUserId(user.email);
    if (detId && detId !== uId) {
      const detXp = localStorage.getItem(`xp_${detId}_month_${mKey}`);
      if (detXp != null) {
        const val = Math.max(0, Number(detXp));
        localStorage.setItem(key, String(val));
        return val;
      }
    }
  }

  // Check firebaseUid
  if (user && user.firebaseUid && user.firebaseUid !== uId && typeof localStorage !== 'undefined') {
    const fbXp = localStorage.getItem(`xp_${user.firebaseUid}_month_${mKey}`);
    if (fbXp != null) {
      const val = Math.max(0, Number(fbXp));
      localStorage.setItem(key, String(val));
      return val;
    }
  }

  // Check guest ID
  const guestId = getGuestId();
  if (guestId && guestId !== uId && typeof localStorage !== 'undefined') {
    const guestXp = localStorage.getItem(`xp_${guestId}_month_${mKey}`);
    if (guestXp != null) {
      const val = Math.max(0, Number(guestXp));
      localStorage.setItem(key, String(val));
      return val;
    }
  }

  return 0;
}

function checkAndApplyMonthlyLeaderboardReset(now = new Date()) {
  const currentMonthKey = getIsoMonthKey(now);
  const lastActiveMonth = typeof localStorage !== 'undefined'
    ? localStorage.getItem('myduo_leaderboard_month_key')
    : null;

  if (!lastActiveMonth) {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('cache_leaderboard_all');
      localStorage.removeItem('cache_leaderboard_time_all');
      localStorage.setItem('myduo_leaderboard_month_key', currentMonthKey);
    }
    return false;
  }

  if (lastActiveMonth !== currentMonthKey) {
    if (typeof localStorage !== 'undefined') {
      // 1. Purge all cached all-time / monthly leaderboard entries
      localStorage.removeItem('cache_leaderboard_all');
      localStorage.removeItem('cache_leaderboard_time_all');
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k && (k.startsWith('cache_leaderboard_all') || k.startsWith('cache_leaderboard_time_all'))) {
          localStorage.removeItem(k);
        }
      }

      // 2. Reset user's monthly XP to 0 for the new month
      const currentUserId = getEffectiveUserId();
      const guestId = getGuestId();
      localStorage.setItem(`xp_${currentUserId}_month_${currentMonthKey}`, '0');
      if (guestId && guestId !== currentUserId) {
        localStorage.setItem(`xp_${guestId}_month_${currentMonthKey}`, '0');
      }

      // 3. Mark force zero bots for the reset moment of this month
      localStorage.setItem(`myduo_leaderboard_force_zero_bots_${currentMonthKey}`, '1');

      // 4. Mark the new active month
      localStorage.setItem('myduo_leaderboard_month_key', currentMonthKey);
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('myduo:leaderboard_month_reset', {
        detail: { currentMonthKey, previousMonthKey: lastActiveMonth }
      }));
    }

    return true;
  }

  return false;
}

function resetMonthlyLeaderboard(monthKey = null) {
  const mKey = monthKey || getIsoMonthKey();
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem('cache_leaderboard_all');
    localStorage.removeItem('cache_leaderboard_time_all');
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && (k.startsWith('cache_leaderboard_all') || k.startsWith('cache_leaderboard_time_all'))) {
        localStorage.removeItem(k);
      }
    }
    const currentUserId = getEffectiveUserId();
    const guestId = getGuestId();
    localStorage.setItem(`xp_${currentUserId}_month_${mKey}`, '0');
    if (guestId && guestId !== currentUserId) {
      localStorage.setItem(`xp_${guestId}_month_${mKey}`, '0');
    }
    localStorage.setItem('myduo_leaderboard_month_key', mKey);
    localStorage.setItem(`myduo_leaderboard_force_zero_bots_${mKey}`, '1');
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('myduo:leaderboard_month_reset', {
      detail: { currentMonthKey: mKey }
    }));
  }
}

function addWeeklyXP(delta, userId = null, weekKey = null) {
  const uId = userId || getEffectiveUserId();
  const wKey = weekKey || getIsoWeekKey();
  const key = `xp_${uId}_${wKey}`;
  const current = getUserWeeklyXP(uId, wKey);
  const oldRank = getUserWeeklyRank(uId, wKey);
  const next = Math.max(0, current + delta);
  const effectiveDelta = next - current;
  localStorage.setItem(key, String(next));

  // Also update monthly score (only positive XP gains accumulate in Monthly League)
  const mKey = getIsoMonthKey();
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(`myduo_leaderboard_force_zero_bots_${mKey}`);
    const currentMonthXp = getUserMonthlyXP(uId, mKey);
    const nextMonthXp = Math.max(0, currentMonthXp + Math.max(0, delta));
    localStorage.setItem(`xp_${uId}_month_${mKey}`, String(nextMonthXp));

    const user = getCurrentUser();
    if (user && user.email) {
      const detId = getDeterministicUserId(user.email);
      if (detId && detId !== uId) {
        localStorage.setItem(`xp_${detId}_month_${mKey}`, String(nextMonthXp));
      }
    }
    if (user && user.firebaseUid && user.firebaseUid !== uId) {
      localStorage.setItem(`xp_${user.firebaseUid}_month_${mKey}`, String(nextMonthXp));
    }
  }

  // Sync to backend asynchronously via atomic commit increment
  const user = getCurrentUser();
  const userName = user && user.name ? user.name : (t('lead_guest_name') || 'Guest');
  const avatar = normalizeAvatarAssetUrl(localStorage.getItem(`avatar_${uId}`) || (user && user.avatar) || '');

  if (effectiveDelta !== 0) {
    commitXpDeltaFirestore(getFirestoreUserId(uId), wKey, effectiveDelta, userName, avatar).catch(() => {});
  }

  const newRank = getUserWeeklyRank(uId, wKey);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('myduo:xp_changed', { detail: { xp: next, delta } }));

    // Trigger celebration when reaching prize podium (top 4: 1st=💎, 2nd=🥇, 3rd=🥈, 4th=🥉)
    if (newRank && newRank <= 4 && delta > 0 && typeof sessionStorage !== 'undefined') {
      const bestCelebrated = Number(sessionStorage.getItem(`myduo_celebrated_rank_${wKey}_${uId}`) || 999);
      if (newRank < bestCelebrated || (!oldRank || oldRank > 4)) {
        sessionStorage.setItem(`myduo_celebrated_rank_${wKey}_${uId}`, String(newRank));
        window.dispatchEvent(new CustomEvent('myduo:podium_achieved', {
          detail: { rank: newRank, oldRank, xp: next }
        }));
      }
    }
  }

  return { currentXP: next, delta };
}

async function syncWeeklyXpApi(userId, weekKey, xp, name, avatar) {
  if (!userId) return;
  const cleanName = name || (t('lead_guest_name') || 'Guest');
  const cleanAvatar = avatar || '';
  const cleanXp = Math.max(0, Number(xp || 0));

  // Reconcile upwards only with Cloud Firestore
  try {
    reconcileWeeklyXpFirestore(getFirestoreUserId(userId), weekKey, cleanXp, cleanName, cleanAvatar).catch(() => {});
    reconcileMonthlyXpFirestore(getFirestoreUserId(userId), getIsoMonthKey(), getUserMonthlyXP(userId), cleanName, cleanAvatar).catch(() => {});
    reconcileAllTimeXpFirestore(getFirestoreUserId(userId), cleanName, cleanAvatar).catch(() => {});
  } catch (e) {}
}

const BOT_PROFILES = [
  { name: 'Alex Smith', avatar: './assets/avatars/avatar_1.webp' },
  { name: 'Elena Petrova', avatar: './assets/avatars/avatar_3.webp' },
  { name: 'Mark Davis', avatar: './assets/avatars/avatar_6.webp' },
  { name: 'Anna Novak', avatar: './assets/avatars/avatar_8.webp' },
  { name: 'Dmitry Kuznetsov', avatar: './assets/avatars/avatar_11.webp' },
  { name: 'Sophie Laurent', avatar: './assets/avatars/avatar_14.webp' },
  { name: 'John Doe', avatar: './assets/avatars/avatar_2.webp' },
  { name: 'Maria Ivanova', avatar: './assets/avatars/avatar_15.webp' },
  { name: 'Carlos Mendes', avatar: './assets/avatars/avatar_4.webp' },
  { name: 'Emma Watson', avatar: './assets/avatars/avatar_5.webp' },
  { name: 'Liam O\'Connor', avatar: './assets/avatars/avatar_7.webp' },
  { name: 'Yuki Tanaka', avatar: './assets/avatars/avatar_9.webp' },
  { name: 'Oliver Brown', avatar: './assets/avatars/avatar_10.webp' },
  { name: 'Chloe Dubois', avatar: './assets/avatars/avatar_12.webp' },
  { name: 'Lucas Silva', avatar: './assets/avatars/avatar_13.webp' },
  { name: 'Maximilian Becker', avatar: './assets/avatars/avatar_16.webp' },
  { name: 'Mia Andersen', avatar: './assets/avatars/avatar_1.webp' },
  { name: 'Noah Johnson', avatar: './assets/avatars/avatar_2.webp' },
  { name: 'Zoe Martin', avatar: './assets/avatars/avatar_3.webp' },
  { name: 'Artem Sokolov', avatar: './assets/avatars/avatar_4.webp' },
  { name: 'Isabella Rossi', avatar: './assets/avatars/avatar_5.webp' },
  { name: 'Viktor Orlov', avatar: './assets/avatars/avatar_6.webp' },
  { name: 'Hannah Schmidt', avatar: './assets/avatars/avatar_7.webp' },
  { name: 'Gabriel Santos', avatar: './assets/avatars/avatar_8.webp' },
  { name: 'Polina Smirnova', avatar: './assets/avatars/avatar_9.webp' },
  { name: 'Daniel Miller', avatar: './assets/avatars/avatar_10.webp' },
  { name: 'Laura Garcia', avatar: './assets/avatars/avatar_11.webp' },
  { name: 'Sergey Volkov', avatar: './assets/avatars/avatar_12.webp' },
  { name: 'Emily Clark', avatar: './assets/avatars/avatar_13.webp' },
  { name: 'Mateo Fernandez', avatar: './assets/avatars/avatar_14.webp' },
  { name: 'Alina Morozova', avatar: './assets/avatars/avatar_15.webp' },
  { name: 'William Taylor', avatar: './assets/avatars/avatar_16.webp' },
  { name: 'Camille Bernard', avatar: './assets/avatars/avatar_1.webp' },
  { name: 'Ivan Popov', avatar: './assets/avatars/avatar_2.webp' },
  { name: 'Freja Nielsen', avatar: './assets/avatars/avatar_3.webp' },
  { name: 'Ethan Wright', avatar: './assets/avatars/avatar_4.webp' },
  { name: 'Daria Lebedeva', avatar: './assets/avatars/avatar_5.webp' },
  { name: 'Leo Moreau', avatar: './assets/avatars/avatar_6.webp' },
  { name: 'Victoria Hall', avatar: './assets/avatars/avatar_7.webp' },
  { name: 'Ksenia Fedorova', avatar: './assets/avatars/avatar_8.webp' },
  { name: 'James Wilson', avatar: './assets/avatars/avatar_9.webp' },
  { name: 'Clara Meyer', avatar: './assets/avatars/avatar_10.webp' },
  { name: 'Ilya Kozlov', avatar: './assets/avatars/avatar_11.webp' },
  { name: 'Sara Lind', avatar: './assets/avatars/avatar_12.webp' },
  { name: 'Mason Evans', avatar: './assets/avatars/avatar_13.webp' },
  { name: 'Anastasia Romanova', avatar: './assets/avatars/avatar_14.webp' },
  { name: 'Hugo Lefebvre', avatar: './assets/avatars/avatar_15.webp' },
  { name: 'Evelyn Moore', avatar: './assets/avatars/avatar_16.webp' },
  { name: 'Mikhail Pavlov', avatar: './assets/avatars/avatar_1.webp' },
  { name: 'Olivia King', avatar: './assets/avatars/avatar_2.webp' },
  { name: 'Thomas Anderson', avatar: './assets/avatars/avatar_3.webp' },
  { name: 'Ekaterina Volkova', avatar: './assets/avatars/avatar_4.webp' },
  { name: 'Benjamin Lee', avatar: './assets/avatars/avatar_5.webp' },
  { name: 'Sofia Costa', avatar: './assets/avatars/avatar_6.webp' },
  { name: 'Andrey Semenov', avatar: './assets/avatars/avatar_7.webp' },
  { name: 'Charlotte Green', avatar: './assets/avatars/avatar_8.webp' },
  { name: 'Lucas Bianchi', avatar: './assets/avatars/avatar_9.webp' },
  { name: 'Valeria Tarasova', avatar: './assets/avatars/avatar_10.webp' },
  { name: 'Henry Adams', avatar: './assets/avatars/avatar_11.webp' },
  { name: 'Mila Jansen', avatar: './assets/avatars/avatar_12.webp' },
  { name: 'Denis Belov', avatar: './assets/avatars/avatar_13.webp' },
  { name: 'Amelia Baker', avatar: './assets/avatars/avatar_14.webp' },
  { name: 'Sebastian Wagner', avatar: './assets/avatars/avatar_15.webp' },
  { name: 'Kira Vasilyeva', avatar: './assets/avatars/avatar_16.webp' },
  { name: 'Jack Campbell', avatar: './assets/avatars/avatar_1.webp' },
  { name: 'Astrid Larsson', avatar: './assets/avatars/avatar_2.webp' },
  { name: 'Pavel Komarov', avatar: './assets/avatars/avatar_3.webp' },
  { name: 'Harper Scott', avatar: './assets/avatars/avatar_4.webp' },
  { name: 'Diego Romero', avatar: './assets/avatars/avatar_5.webp' },
  { name: 'Alisa Zaytseva', avatar: './assets/avatars/avatar_6.webp' },
  { name: 'Samuel Harris', avatar: './assets/avatars/avatar_7.webp' },
  { name: 'Elise Fontaine', avatar: './assets/avatars/avatar_8.webp' },
  { name: 'Timur Gusev', avatar: './assets/avatars/avatar_9.webp' },
  { name: 'Grace Turner', avatar: './assets/avatars/avatar_10.webp' },
  { name: 'Felix Weber', avatar: './assets/avatars/avatar_11.webp' },
  { name: 'Veronika Danilova', avatar: './assets/avatars/avatar_12.webp' },
  { name: 'Arthur Mitchell', avatar: './assets/avatars/avatar_13.webp' },
  { name: 'Lina Johansson', avatar: './assets/avatars/avatar_14.webp' },
  { name: 'Vadim Solovyov', avatar: './assets/avatars/avatar_15.webp' },
  { name: 'Scarlett Phillips', avatar: './assets/avatars/avatar_16.webp' },
  { name: 'Oscar Dupont', avatar: './assets/avatars/avatar_1.webp' },
  { name: 'Nadezhda Belyakova', avatar: './assets/avatars/avatar_2.webp' },
  { name: 'Julian Torres', avatar: './assets/avatars/avatar_3.webp' },
  { name: 'Maya Hoffmann', avatar: './assets/avatars/avatar_4.webp' },
  { name: 'Roman Kudryavtsev', avatar: './assets/avatars/avatar_5.webp' },
  { name: 'Lily Carter', avatar: './assets/avatars/avatar_6.webp' },
  { name: 'Matteo Ricci', avatar: './assets/avatars/avatar_7.webp' },
  { name: 'Yulia Antonova', avatar: './assets/avatars/avatar_8.webp' },
  { name: 'George Kelly', avatar: './assets/avatars/avatar_9.webp' },
  { name: 'Ines Ramos', avatar: './assets/avatars/avatar_10.webp' },
  { name: 'Grigoriy Melnikov', avatar: './assets/avatars/avatar_11.webp' },
  { name: 'Ruby Bennett', avatar: './assets/avatars/avatar_12.webp' },
  { name: 'Jonas Braun', avatar: './assets/avatars/avatar_13.webp' },
  { name: 'Svetlana Ponomareva', avatar: './assets/avatars/avatar_14.webp' },
  { name: 'Louis Leroy', avatar: './assets/avatars/avatar_15.webp' },
  { name: 'Eleanor Bailey', avatar: './assets/avatars/avatar_16.webp' },
  { name: 'Stanislav Borisov', avatar: './assets/avatars/avatar_1.webp' },
  { name: 'Eva Lund', avatar: './assets/avatars/avatar_2.webp' },
  { name: 'Leon Schmitt', avatar: './assets/avatars/avatar_3.webp' },
  { name: 'Tatiana Makarova', avatar: './assets/avatars/avatar_4.webp' }
];

function generateDynamicBots(weekKey) {
  const curWeekKey = getIsoWeekKey();
  const isPastWeek = Boolean(weekKey && (weekKey < curWeekKey));
  const now = new Date();
  let dayOfWeek = isPastWeek ? 7 : now.getUTCDay(); // 1 = Monday, 2 = Tuesday, ..., 7 = Sunday in UTC
  if (dayOfWeek === 0) dayOfWeek = 7;
  const currentMinutes = isPastWeek ? 1440 : (now.getUTCHours() * 60 + now.getUTCMinutes());

  function hashStr(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
    }
    return hash;
  }

  return BOT_PROFILES.map((bot, index) => {
    const userId = 'bot_' + (index + 1);
    const tier = index % 5;
    const maxDaily = [190, 140, 95, 60, 30][tier];
    const minDaily = [70, 40, 20, 5, 0][tier];

    let botXP = 0;
    for (let d = 1; d <= dayOfWeek; d++) {
      const daySeed = hashStr(`${weekKey}_${userId}_day_${d}`);
      const dayGain = minDaily + (daySeed % (maxDaily - minDaily + 1));
      if (dayGain <= 0) continue;

      // Number of training sessions today (1 to 4 sessions depending on tier and seed)
      const numSessions = tier === 0 ? (2 + (daySeed % 3)) : // 2..4 sessions for top leaders
                          tier <= 2 ? (1 + (daySeed % 3)) : // 1..3 sessions for mid tier
                          (1 + (daySeed % 2));              // 1..2 sessions for casual

      const slotSize = Math.floor(1440 / numSessions);
      let remainingXP = dayGain;

      for (let s = 0; s < numSessions; s++) {
        const sessSeed = hashStr(`${weekKey}_${userId}_d${d}_s${s}`);
        const isLast = (s === numSessions - 1);

        const basePortion = Math.floor(dayGain / numSessions);
        let sessionXP = isLast ? remainingXP : Math.max(5, Math.floor(basePortion * (0.8 + (sessSeed % 40) / 100)));
        sessionXP = Math.min(sessionXP, remainingXP);
        remainingXP -= sessionXP;

        // Session start time in minutes (0..1439 UTC)
        const slotStart = s * slotSize;
        const jitter = sessSeed % Math.max(10, slotSize - 15);
        const sessionMinute = slotStart + jitter;

        if (d < dayOfWeek) {
          botXP += sessionXP;
        } else {
          if (currentMinutes >= sessionMinute) {
            botXP += sessionXP;
          }
        }
      }
    }

    return {
      userId: userId,
      name: bot.name,
      avatar: bot.avatar,
      xp: botXP,
      isBot: true,
    };
  });
}

function generateMonthlyDynamicBots(monthKey = getIsoMonthKey(), now = new Date()) {
  const curMonthKey = getIsoMonthKey(now);
  const isPastMonth = Boolean(monthKey && monthKey < curMonthKey);
  const match = String(monthKey || '').match(/^(\d{4})-(\d{2})$/);
  const year = match ? parseInt(match[1], 10) : now.getUTCFullYear();
  const monthIdx = match ? parseInt(match[2], 10) - 1 : now.getUTCMonth();
  const daysInMonth = new Date(Date.UTC(year, monthIdx + 1, 0)).getUTCDate();
  const dayOfMonth = isPastMonth ? daysInMonth : Math.min(daysInMonth, now.getUTCDate());
  const currentMinutes = isPastMonth ? 1440 : (now.getUTCHours() * 60 + now.getUTCMinutes());

  function hashStr(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
    }
    return hash;
  }

  return BOT_PROFILES.map((bot, index) => {
    const userId = 'bot_' + (index + 1);
    const tier = index % 5;
    const maxDaily = [190, 140, 95, 60, 30][tier];
    const minDaily = [70, 40, 20, 5, 0][tier];

    let botXP = 0;
    for (let d = 1; d <= dayOfMonth; d++) {
      const daySeed = hashStr(`${monthKey}_${userId}_day_${d}`);
      const dayGain = minDaily + (daySeed % (maxDaily - minDaily + 1));
      if (dayGain <= 0) continue;

      const numSessions = tier === 0 ? (2 + (daySeed % 3)) :
                          tier <= 2 ? (1 + (daySeed % 3)) :
                          (1 + (daySeed % 2));
      const slotSize = Math.floor(1440 / numSessions);
      let remainingXP = dayGain;

      for (let s = 0; s < numSessions; s++) {
        const sessSeed = hashStr(`${monthKey}_${userId}_d${d}_s${s}`);
        const isLast = (s === numSessions - 1);
        const basePortion = Math.floor(dayGain / numSessions);
        let sessionXP = isLast ? remainingXP : Math.max(5, Math.floor(basePortion * (0.8 + (sessSeed % 40) / 100)));
        sessionXP = Math.min(sessionXP, remainingXP);
        remainingXP -= sessionXP;

        const slotStart = s * slotSize;
        const jitter = sessSeed % Math.max(10, slotSize - 15);
        const sessionMinute = slotStart + jitter;

        if (d < dayOfMonth) {
          botXP += sessionXP;
        } else if (currentMinutes >= sessionMinute) {
          botXP += sessionXP;
        }
      }
    }

    return {
      userId,
      name: bot.name,
      avatar: bot.avatar,
      xp: botXP,
      isBot: true,
    };
  });
}

function sortLeaderboardEntries(list) {
  return list.sort((a, b) => {
    const diff = Number((b && b.xp) || 0) - Number((a && a.xp) || 0);
    if (diff !== 0) return diff;
    if (a?.isCurrentUser) return -1;
    if (b?.isCurrentUser) return 1;
    if (a?.isBot && !b?.isBot) return 1;
    if (!a?.isBot && b?.isBot) return -1;
    return String(a?.userId || '').localeCompare(String(b?.userId || ''));
  });
}

function getCachedLeaderboard(weekKey = null, period = 'week') {
  const wKey = weekKey || getIsoWeekKey();
  const currentUser = getCurrentUser();
  const currentUserId = getEffectiveUserId();
  const userAvatar = localStorage.getItem(`avatar_${currentUserId}`) || (currentUser && currentUser.avatar) || '';
  const userName = currentUser && currentUser.name ? currentUser.name : (t('lead_guest_name') || 'Guest');

  const fbUid = currentUser?.firebaseUid ? String(currentUser.firebaseUid) : null;
  const detId = currentUser?.email ? getDeterministicUserId(currentUser.email) : null;
  const isMe = (u) => {
    if (!u || !u.userId) return false;
    const uidStr = String(u.userId);
    return uidStr === String(currentUserId) ||
      (fbUid && uidStr === fbUid) ||
      (detId && uidStr === detId);
  };

  if (period === 'all') {
    checkAndApplyMonthlyLeaderboardReset();
    const mKey = getIsoMonthKey();
    const isBotZero = typeof localStorage !== 'undefined' && localStorage.getItem(`myduo_leaderboard_force_zero_bots_${mKey}`) === '1';

    let rawList = [];
    try {
      const raw = localStorage.getItem(`cache_leaderboard_all_${mKey}`);
      if (raw) rawList = JSON.parse(raw);
    } catch (e) {}

    let realPlayers = (Array.isArray(rawList) ? rawList : []).filter((u) => u && u.userId && !String(u.userId).startsWith('bot_'));
    // Deduplicate any repeated entries of current user in realPlayers
    const myRealIndices = [];
    realPlayers.forEach((p, idx) => {
      if (isMe(p)) myRealIndices.push(idx);
    });
    if (myRealIndices.length > 1) {
      // Keep only first occurrence
      realPlayers = realPlayers.filter((p, idx) => !isMe(p) || idx === myRealIndices[0]);
    }

    const dynamicBots = generateMonthlyDynamicBots(mKey).map((bot) => ({
      userId: bot.userId,
      name: bot.name,
      avatar: bot.avatar,
      xp: isBotZero ? 0 : bot.xp,
      isBot: true,
    }));
    const combined = [...realPlayers, ...dynamicBots];

    const userScore = getUserMonthlyXP(currentUserId, mKey);

    const myIdx = combined.findIndex(isMe);
    if (myIdx >= 0) {
      combined[myIdx].xp = userScore;
      combined[myIdx].userId = currentUserId;
      combined[myIdx].name = userName;
      if (userAvatar) combined[myIdx].avatar = userAvatar;
      combined[myIdx].isCurrentUser = true;
    } else {
      combined.push({
        userId: currentUserId,
        name: userName,
        avatar: userAvatar,
        xp: userScore,
        isCurrentUser: true,
      });
    }

    sortLeaderboardEntries(combined);
    return { success: true, data: combined, period: 'all' };
  }

  const userXP = getUserWeeklyXP(currentUserId, wKey);
  let rawList = [];
  try {
    const raw = localStorage.getItem(`cache_leaderboard_${wKey}`);
    if (raw) rawList = JSON.parse(raw);
  } catch (e) {}

  let realPlayers = (Array.isArray(rawList) ? rawList : []).filter((u) => u && u.userId && !String(u.userId).startsWith('bot_'));
  // Deduplicate any repeated entries of current user in realPlayers
  const myRealIndices = [];
  realPlayers.forEach((p, idx) => {
    if (isMe(p)) myRealIndices.push(idx);
  });
  if (myRealIndices.length > 1) {
    // Keep only first occurrence
    realPlayers = realPlayers.filter((p, idx) => !isMe(p) || idx === myRealIndices[0]);
  }

  const dynamicBots = generateDynamicBots(wKey);
  const combined = [...realPlayers, ...dynamicBots];

  const myIdx = combined.findIndex(isMe);
  if (myIdx >= 0) {
    combined[myIdx].xp = userXP;
    combined[myIdx].userId = currentUserId;
    combined[myIdx].name = userName;
    if (userAvatar) combined[myIdx].avatar = userAvatar;
    combined[myIdx].isCurrentUser = true;
  } else {
    combined.push({
      userId: currentUserId,
      name: userName,
      avatar: userAvatar,
      xp: userXP,
      isCurrentUser: true,
    });
  }

  sortLeaderboardEntries(combined);

  return { success: true, data: combined, weekKey: wKey, userXP, period: 'week' };
}

function getUserWeeklyRank(userId = null, weekKey = null) {
  const currentUserId = userId || getEffectiveUserId();
  const res = getCachedLeaderboard(weekKey);
  const list = res.data || [];
  const myIdx = list.findIndex((u) => String(u.userId) === String(currentUserId));
  const userXP = getUserWeeklyXP(currentUserId, weekKey);
  if (userXP <= 0 || myIdx < 0) {
    return null;
  }
  return myIdx + 1;
}

function formatCompactXp(xp) {
  const num = Number(xp) || 0;
  if (num < 1000) return String(num);
  if (num < 1_000_000) {
    const kVal = num / 1000;
    const formatted = kVal >= 10 ? Math.round(kVal) : kVal.toFixed(1).replace(/\.0$/, '').replace('.', ',');
    return `${formatted}K`;
  }
  if (num < 1_000_000_000) {
    const mVal = num / 1_000_000;
    const formatted = mVal.toFixed(1).replace(/\.0$/, '').replace('.', ',');
    return `${formatted}M`;
  }
  const bVal = num / 1_000_000_000;
  const formatted = bVal.toFixed(1).replace(/\.0$/, '').replace('.', ',');
  return `${formatted}B`;
}

const LEADERBOARD_CACHE_TTL = 30 * 60 * 1000;

async function getLeaderboard(weekKey = null, period = 'week', force = false) {
  const wKey = weekKey || getIsoWeekKey();
  const currentUserId = getEffectiveUserId();
  const currentUser = getCurrentUser();
  const userAvatar = localStorage.getItem(`avatar_${currentUserId}`) || (currentUser && currentUser.avatar) || '';
  const userName = currentUser && currentUser.name ? currentUser.name : (t('lead_guest_name') || 'Guest');
  const fsUid = getFirestoreUserId(currentUserId);
  const isAuth = currentUser && currentUser.id && !String(currentUser.id).startsWith('guest') && fsUid;

  if (period === 'all') {
    checkAndApplyMonthlyLeaderboardReset();
    const mKey = getIsoMonthKey();
    const isBotZero = typeof localStorage !== 'undefined' && localStorage.getItem(`myduo_leaderboard_force_zero_bots_${mKey}`) === '1';
    const allCacheTimeKey = `cache_leaderboard_time_all_${mKey}`;
    const lastFetchedAll = parseInt(localStorage.getItem(allCacheTimeKey) || '0', 10);
    const isAllFresh = (Date.now() - lastFetchedAll) < LEADERBOARD_CACHE_TTL;
    if (!force && isAllFresh) {
      const cached = getCachedLeaderboard(wKey, 'all');
      if (cached && Array.isArray(cached.data) && cached.data.length > 0) {
        return cached;
      }
    }

    // Query partitioned monthly leaderboard (/leaderboards_monthly/{monthKey}/players)
    // so every player resets cleanly to 0 on the 1st of each calendar month UTC
    let fsPlayers = null;
    try {
      fsPlayers = await getMonthlyLeaderboardFirestore(mKey, 100);
    } catch (fsErr) {
      console.warn('Firestore monthly leaderboard query fallback:', fsErr);
    }

    const userScore = getUserMonthlyXP(currentUserId, mKey);

    if (fsPlayers && Array.isArray(fsPlayers)) {
      const validPlayers = fsPlayers.filter((p) => p && p.userId && !String(p.userId).startsWith('bot_'));
      const detId = currentUser?.email ? getDeterministicUserId(currentUser.email) : null;
      const fbUid = currentUser?.firebaseUid || null;

      const myIdx = validPlayers.findIndex((u) => (
        String(u.userId) === String(currentUserId) ||
        (fbUid && String(u.userId) === String(fbUid)) ||
        (detId && String(u.userId) === String(detId))
      ));

      if (myIdx >= 0) {
        validPlayers[myIdx].xp = Math.max(Number(validPlayers[myIdx].xp || 0), userScore);
        if (validPlayers[myIdx].xp > userScore && typeof localStorage !== 'undefined') {
          localStorage.setItem(`xp_${currentUserId}_month_${mKey}`, String(validPlayers[myIdx].xp));
        }
        validPlayers[myIdx].userId = currentUserId;
        validPlayers[myIdx].name = userName;
        if (userAvatar) validPlayers[myIdx].avatar = userAvatar;
        validPlayers[myIdx].isCurrentUser = true;
        validPlayers[myIdx].isPro = isProActive();
      } else {
        validPlayers.push({
          userId: currentUserId,
          name: userName,
          avatar: userAvatar,
          xp: userScore,
          isCurrentUser: true,
          isPro: isProActive(),
        });
      }

      const dynamicBots = generateMonthlyDynamicBots(mKey).map((bot) => ({
        userId: bot.userId,
        name: bot.name,
        avatar: bot.avatar,
        xp: isBotZero ? 0 : bot.xp,
        isBot: true,
      }));
      const combined = [...validPlayers, ...dynamicBots];
      sortLeaderboardEntries(combined);

      localStorage.removeItem('cache_leaderboard_all');
      localStorage.removeItem('cache_leaderboard_time_all');
      localStorage.setItem(`cache_leaderboard_all_${mKey}`, JSON.stringify(combined));
      localStorage.setItem(allCacheTimeKey, String(Date.now()));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('myduo:leaderboard_updated', { detail: { data: combined, period: 'all' } }));
      }

      if (isAuth) {
        reconcileMonthlyXpFirestore(fsUid, mKey, userScore, userName, userAvatar).catch(() => {});
        reconcileAllTimeXpFirestore(fsUid, userName, userAvatar).catch(() => {});
      }

      return getCachedLeaderboard(wKey, 'all');
    }

    if (isAuth) {
      reconcileMonthlyXpFirestore(fsUid, mKey, userScore, userName, userAvatar).catch(() => {});
      reconcileAllTimeXpFirestore(fsUid, userName, userAvatar).catch(() => {});
    }
    return getCachedLeaderboard(wKey, 'all');
  }

  // period === 'week'
  const curWeekKey = getIsoWeekKey();
  const isPastWeek = Boolean(wKey && (wKey < curWeekKey));
  const weekCacheTimeKey = `cache_leaderboard_time_${wKey}`;
  const lastFetchedWeek = parseInt(localStorage.getItem(weekCacheTimeKey) || '0', 10);
  // Completed past weeks are immutable only if fetched AFTER that week ended.
  // If fetched mid-week, it must refresh once when the week has ended.
  // Current active week uses 30-minute TTL.
  const weekEndMs = getIsoWeekStartMs(wKey) + 7 * 86400000;
  const isWeekFresh = isPastWeek
    ? (lastFetchedWeek >= weekEndMs)
    : ((Date.now() - lastFetchedWeek) < LEADERBOARD_CACHE_TTL);

  if (!force && isWeekFresh) {
    const cached = getCachedLeaderboard(wKey, 'week');
    if (cached && Array.isArray(cached.data) && cached.data.length > 0) {
      return cached;
    }
  }

  const userXP = getUserWeeklyXP(currentUserId, wKey);

  // 1. Query Cloud Firestore weekly leaderboard
  try {
    const fsPlayers = await getWeeklyLeaderboardFirestore(wKey, 100);
    if (fsPlayers && Array.isArray(fsPlayers) && fsPlayers.length > 0) {
      const validFsPlayers = fsPlayers.filter((p) => p && p.userId);
      const detId = currentUser?.email ? getDeterministicUserId(currentUser.email) : null;
      const fbUid = currentUser?.firebaseUid ? String(currentUser.firebaseUid) : null;
      const isMe = (u) => {
        if (!u || !u.userId) return false;
        const uidStr = String(u.userId);
        return uidStr === String(currentUserId) ||
          (fbUid && uidStr === fbUid) ||
          (detId && uidStr === detId);
      };

      const myIdx = validFsPlayers.findIndex(isMe);
      if (myIdx >= 0) {
        validFsPlayers[myIdx].xp = Math.max(Number(validFsPlayers[myIdx].xp || 0), userXP);
        validFsPlayers[myIdx].userId = currentUserId;
        validFsPlayers[myIdx].name = userName;
        if (userAvatar) validFsPlayers[myIdx].avatar = userAvatar;
        validFsPlayers[myIdx].isCurrentUser = true;
        validFsPlayers[myIdx].isPro = isProActive();
        // Purge any accidental duplicates of current user in validFsPlayers
        for (let i = validFsPlayers.length - 1; i >= 0; i--) {
          if (i !== myIdx && isMe(validFsPlayers[i])) {
            validFsPlayers.splice(i, 1);
          }
        }
      } else if (userXP > 0) {
        validFsPlayers.push({
          userId: currentUserId,
          name: userName,
          avatar: userAvatar,
          xp: userXP,
          isCurrentUser: true,
          isPro: isProActive(),
        });
      }

      const dynamicBots = generateDynamicBots(wKey);
      const combined = [...validFsPlayers, ...dynamicBots];
      sortLeaderboardEntries(combined);
      localStorage.setItem(`cache_leaderboard_${wKey}`, JSON.stringify(combined));
      localStorage.setItem(weekCacheTimeKey, String(Date.now()));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('myduo:leaderboard_updated', { detail: { data: combined, period: 'week' } }));
      }

      if (isAuth && userXP > 0) {
        reconcileWeeklyXpFirestore(fsUid, wKey, userXP, userName, userAvatar).catch(() => {});
      }

      return getCachedLeaderboard(wKey, 'week');
    }
  } catch (fsErr) {
    console.warn('Firestore weekly leaderboard query fallback:', fsErr);
  }

  if (isAuth && userXP > 0) {
    reconcileWeeklyXpFirestore(fsUid, wKey, userXP, userName, userAvatar).catch(() => {});
  }

  return getCachedLeaderboard(wKey, 'week');
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    try {
      const uId = getEffectiveUserId();
      const wKey = getIsoWeekKey();
      const xp = getUserWeeklyXP(uId, wKey);
      const user = getCurrentUser();
      syncWeeklyXpApi(uId, wKey, xp, user?.name, user?.avatar);
    } catch (e) {}
  });

  window.addEventListener('myduo:avatar_changed', (e) => {
    const uId = (e.detail && e.detail.userId) || getEffectiveUserId();
    const wKey = getIsoWeekKey();
    const currentXp = getUserWeeklyXP(uId, wKey);
    const user = getCurrentUser();
    const userName = user && user.name ? user.name : (t('lead_guest_name') || 'Guest');
    const avatar = (e.detail && typeof e.detail.avatar !== 'undefined')
      ? e.detail.avatar
      : localStorage.getItem(`avatar_${uId}`) || '';
    syncWeeklyXpApi(uId, wKey, currentXp, userName, avatar);
  });
}

function getLocalDateStr(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function recordStudyDay(userId) {
  if (!userId) return;
  try {
    const today = getLocalDateStr(new Date());
    const key = `study_dates_${userId}`;
    const dates = JSON.parse(localStorage.getItem(key) || '[]');
    if (!dates.includes(today)) {
      dates.push(today);
      localStorage.setItem(key, JSON.stringify(dates));
    }
  } catch (e) {}
}

function getUserStudyDaysCount(userId = null) {
  const uId = userId || getEffectiveUserId();
  const datesSet = new Set();
  try {
    const storedDates = JSON.parse(localStorage.getItem(`study_dates_${uId}`) || '[]');
    if (Array.isArray(storedDates)) {
      storedDates.forEach((d) => {
        if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
          datesSet.add(d);
        }
      });
    }
  } catch (e) {}
  try {
    const localProg = JSON.parse(localStorage.getItem(`progress_${uId}`) || '{}');
    if (localProg && typeof localProg === 'object') {
      Object.values(localProg).forEach((p) => {
        if (!p || typeof p !== 'object') return;
        for (const field of ['lastPracticed', 'masteredAt', 'lastReviewedAt']) {
          const ts = p[field];
          if (typeof ts === 'number' && ts > 0) {
            datesSet.add(getLocalDateStr(new Date(ts)));
          }
        }
      });
    }
  } catch (e) {}
  return datesSet.size;
}

function calculateUserStreak(userId, localProg = {}) {
  const datesSet = new Set();

  // 1. Collect from stored study_dates list
  try {
    const storedDates = JSON.parse(localStorage.getItem(`study_dates_${userId}`) || '[]');
    if (Array.isArray(storedDates)) {
      storedDates.forEach((d) => {
        if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
          datesSet.add(d);
        }
      });
    }
  } catch (e) {}

  // 2. Collect from all word progress timestamps (lastPracticed, masteredAt)
  if (localProg && typeof localProg === 'object') {
    Object.values(localProg).forEach((p) => {
      if (p && p.lastPracticed && typeof p.lastPracticed === 'number' && p.lastPracticed > 0) {
        datesSet.add(getLocalDateStr(new Date(p.lastPracticed)));
      }
      if (p && p.masteredAt && typeof p.masteredAt === 'number' && p.masteredAt > 0) {
        datesSet.add(getLocalDateStr(new Date(p.masteredAt)));
      }
    });
  }

  // 3. Collect from legacy streak_data if available
  try {
    const legacy = JSON.parse(localStorage.getItem('streak_data') || '{}');
    if (legacy && legacy.lastStudyDate && /^\d{4}-\d{2}-\d{2}$/.test(legacy.lastStudyDate)) {
      datesSet.add(legacy.lastStudyDate);
    }
  } catch (e) {}

  if (datesSet.size === 0) {
    return 0;
  }

  // Persist merged unique dates
  try {
    localStorage.setItem(`study_dates_${userId}`, JSON.stringify(Array.from(datesSet).sort()));
  } catch (e) {}

  const today = getLocalDateStr(new Date());
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = getLocalDateStr(yesterdayDate);

  // If user hasn't studied today and hasn't studied yesterday, streak is broken
  if (!datesSet.has(today) && !datesSet.has(yesterday)) {
    return 0;
  }

  // Count consecutive days going backwards from anchor (today if studied today, else yesterday)
  let currentCheckDate = new Date();
  if (!datesSet.has(today)) {
    currentCheckDate.setDate(currentCheckDate.getDate() - 1);
  }

  let streak = 0;
  while (true) {
    const checkStr = getLocalDateStr(currentCheckDate);
    if (datesSet.has(checkStr)) {
      streak += 1;
      currentCheckDate.setDate(currentCheckDate.getDate() - 1);
    } else {
      break;
    }
  }

  return streak;
}

function getUserProgress() {
  const userId = getEffectiveUserId();
  const key = `progress_${userId}`;
  return JSON.parse(localStorage.getItem(key) || '{}');
}

async function saveProgress(wordId, isCorrect, method = 'cards', options = {}) {
  const userId = getEffectiveUserId();
  recordStudyDay(userId);

  const key = `progress_${userId}`;
  const local = JSON.parse(localStorage.getItem(key) || '{}');
  if (!local[wordId]) {
    local[wordId] = {
      correct: 0,
      error: 0,
      quizCorrect: 0,
      pairsCorrect: 0,
      inputCorrect: 0,
      seenInCards: false,
      hardCount: 0,
      mastered: false,
      masteredAt: null,
      lastPracticed: 0,
    };
  }

  const prog = local[wordId];
  prog.lastPracticed = Date.now();
  prog.lastReviewedAt = Date.now();
  let autoFavorited = false;

  // Calculate XP change based on mode and correctness
  let xpDelta = 0;

  if (options && options.isFavPractice) {
    if (typeof window !== 'undefined' && (method === 'quiz' || method === 'pairs' || method === 'input')) {
      window._favPracticeCompletedNonCardWord = true;
    }
    if (method === 'blocks') {
      prog.roundBlocksDone = true;
    } else if (isCorrect) {
      prog.correct = (prog.correct || 0) + 1;
      if (method === 'input') {
        prog.inputCorrect = (prog.inputCorrect || 0) + 1;
        prog.needsTestRepeat = false;
        prog.mastered = true;
        if (!prog.masteredAt) {
          prog.masteredAt = Date.now();
        }
        prog.stage = 'mastered';
        prog.lastReviewedAt = Date.now();
        // Confirm Spoken English item completion only after passing final Test (input)
        const strId = String(wordId || '');
        if (strId.startsWith('spoken_') && typeof localStorage !== 'undefined') {
          try {
            const spokenNumId = Number(strId.slice('spoken_'.length));
            if (Number.isFinite(spokenNumId)) {
              const rawSpoken = localStorage.getItem('myduo_spoken_practiced');
              const parsedSpoken = rawSpoken ? JSON.parse(rawSpoken) : [];
              const spokenSet = new Set(Array.isArray(parsedSpoken) ? parsedSpoken.map(Number) : []);
              spokenSet.add(spokenNumId);
              localStorage.setItem('myduo_spoken_practiced', JSON.stringify([...spokenSet]));
            }
          } catch (_) {}
        }
      }
    } else {
      prog.error = (prog.error || 0) + 1;
      if (method === 'quiz') {
        prog.quizMistakes = (prog.quizMistakes || 0) + 1;
        prog.roundQuizMistakes = (prog.roundQuizMistakes || 0) + 1;
        prog.roundBlocksDone = false;
      } else if (method === 'pairs') {
        prog.pairsMistakes = (prog.pairsMistakes || 0) + 1;
        prog.roundPairsMistakes = (prog.roundPairsMistakes || 0) + 1;
        prog.roundBlocksDone = false;
      } else if (method === 'input') {
        prog.inputMistakes = (prog.inputMistakes || 0) + 1;
        prog.roundInputMistakes = (prog.roundInputMistakes || 0) + 1;
        prog.needsTestRepeat = true;
        prog.roundBlocksDone = false;
      }
    }
    if (options.isAntonymsPractice && method === 'pairs' && isCorrect && (options.roundComplete || options.perfectRound)) {
      xpDelta = 5; // +5 XP for completing a set of pairs in Antonyms
    } else if (options.isIrregularPractice || options.isBuiltInCollectionPractice) {
      if (method === 'quiz') {
        xpDelta = isCorrect ? (options.skipXp ? 0 : 1) : -5;
      } else if (method === 'pairs') {
        if (isCorrect) {
          if (options.roundComplete || options.perfectRound) {
            xpDelta = 5; // +5 XP for completing a set of pairs in Irregular verbs
          }
        } else {
          xpDelta = -5; // -5 XP for mistake or timeout in Irregular verbs pairs
        }
      } else if (method === 'input') {
        if (isCorrect) {
          xpDelta = options.secondChanceFix ? -1 : 3;
        } else if (options.shieldUsed) {
          xpDelta = 0;
        } else if (options.isOfflineFallback) {
          xpDelta = -10;
        } else if (typeof options.penaltyOverride === 'number') {
          xpDelta = options.penaltyOverride;
        } else {
          xpDelta = -20;
        }
      }
    } else {
      xpDelta = 0; // Practice in Favorites does NOT change XP at all
    }
  } else if (method === 'cards_learn') {
    prog.seenInCards = true;
    prog.roundCardsDone = true;
    prog.roundQuizDone = false;
    prog.roundPairsDone = false;
    prog.roundTestDone = false;
    prog.roundBlocksDone = false;
    delete prog.roundQuizMistakes;
    delete prog.roundPairsMistakes;
    delete prog.roundInputMistakes;
    prog.stage = 'quiz';
    prog.quizCorrect = 0;
    prog.lastReviewedAt = Date.now();
  } else if (method === 'cards_repeat_round') {
    prog.seenInCards = true;
    prog.roundCardsDone = true;
    prog.roundBlocksDone = false;
    delete prog.roundQuizMistakes;
    delete prog.roundPairsMistakes;
    delete prog.roundInputMistakes;
    prog.stage = 'quiz';
    prog.quizCorrect = 0;
    prog.pairsCorrect = 0;
  } else if (method === 'cards_know') {
    prog.known = true;
    prog.mastered = true;
    prog.seenInCards = true;
    prog.lastReviewedAt = Date.now();
    prog.roundCardsDone = false;
    prog.roundQuizDone = false;
    prog.roundPairsDone = false;
    prog.roundTestDone = false;
    prog.stage = 'mastered';
  } else if (method === 'cards') {
    prog.seenInCards = true;
    prog.roundCardsDone = true;
    if (!isCorrect) {
      prog.hardCount = (prog.hardCount || 0) + 1;
      if (prog.hardCount >= 3) {
        await toggleFavoriteApi(wordId, true);
        autoFavorited = true;
      }
    }
  } else if (method === 'quiz') {
    if (isCorrect) {
      prog.correct = (prog.correct || 0) + 1;
      const favList = typeof getUserFavorites === 'function' ? getUserFavorites() : [];
      const favSet = new Set((favList || []).map(String));
      const isReviewWord = isWordMastered(prog) || favSet.has(String(wordId));

      if (isReviewWord) {
        // Review words (Favorites and Mastered) require only 1 successful check in Quiz!
        prog.roundQuizDone = true;
      } else {
        if (options && options.isSingleRemaining) {
          // If this is the last/only remaining word, advance to next mode after exactly 1 check!
          prog.quizCorrect = Math.max(prog.quizCorrect || 0, 4);
          prog.stage = 'pairs';
          prog.roundQuizDone = true;
        } else {
          prog.quizCorrect = (prog.quizCorrect || 0) + 1;
          if (prog.quizCorrect >= 4) {
            prog.stage = 'pairs';
            prog.roundQuizDone = true;
          }
        }
      }
      xpDelta = (options && options.skipXp) ? 0 : 1; // +1 XP (or 0 if fallback) for correct quiz answer
    } else {
      prog.error = (prog.error || 0) + 1;
      prog.quizMistakes = (prog.quizMistakes || 0) + 1;
      prog.roundQuizMistakes = (prog.roundQuizMistakes || 0) + 1;
      xpDelta = -5; // -5 XP for wrong quiz answer
    }
  } else if (method === 'pairs') {
    if (isCorrect) {
      prog.correct = (prog.correct || 0) + 1;
      if (isWordMastered(prog)) {
        prog.roundPairsDone = true;
      } else {
        prog.pairsCorrect = (prog.pairsCorrect || 0) + 1;
        if (prog.pairsCorrect >= 1) {
          prog.stage = 'test';
          prog.roundPairsDone = true;
        }
      }
      if (options && (options.roundComplete || options.perfectRound)) {
        xpDelta = 5; // +5 XP for completing a set of pairs
      }
    } else {
      prog.error = (prog.error || 0) + 1;
      prog.pairsMistakes = (prog.pairsMistakes || 0) + 1;
      prog.roundPairsMistakes = (prog.roundPairsMistakes || 0) + 1;
      xpDelta = -5; // -5 XP for mistake in pairs
    }
  } else if (method === 'blocks') {
    prog.roundBlocksDone = true;
    xpDelta = 0; // No XP bonus or penalty for word blocks prep stage
  } else if (method === 'input') {
    if (isCorrect) {
      if (options && options.secondChanceFix) {
        // Second chance fix: deduct 1 point as penalty instead of 5, mark that clean repetition is needed
        xpDelta = -1;
        prog.inputMistakes = (prog.inputMistakes || 0) + 1;
        prog.needsTestRepeat = true;
        if (options && options.isSingleRemaining) {
          prog.inputCorrect = Math.max(prog.inputCorrect || 0, 1);
          prog.needsTestRepeat = false;
          prog.mastered = true;
          if (!prog.masteredAt) prog.masteredAt = Date.now();
          prog.stage = 'mastered';
          prog.roundTestDone = true;
        }
      } else {
        prog.correct = (prog.correct || 0) + 1;
        prog.inputCorrect = (prog.inputCorrect || 0) + 1;
        // Clean first-try or successful error repetition: 1 correct input is enough to master!
        prog.needsTestRepeat = false;
        prog.mastered = true;
        if (!prog.masteredAt) {
          prog.masteredAt = Date.now();
        }
        prog.stage = 'mastered';
        prog.roundTestDone = true;
        xpDelta = 3; // +3 XP for correct word typing
      }
    } else {
      prog.error = (prog.error || 0) + 1;
      prog.inputMistakes = (prog.inputMistakes || 0) + 1;
      prog.roundInputMistakes = (prog.roundInputMistakes || 0) + 1;
      // Mistake occurred: word MUST be drilled in Word Blocks & repeated in this round!
      prog.needsTestRepeat = true;
      prog.mastered = false;
      prog.roundTestDone = false;
      prog.roundBlocksDone = false;
      if (prog.inputMistakes >= 2) {
        await toggleFavoriteApi(wordId, true);
        autoFavorited = true;
      }
      if (options && options.shieldUsed) {
        xpDelta = 0; // Shield used: penalty eliminated by AdMob rewarded video!
      } else if (options && options.isOfflineFallback) {
        xpDelta = -10; // Graceful offline/ad-unavailable fallback: -10 XP instead of -20 XP
      } else if (options && typeof options.penaltyOverride === 'number') {
        xpDelta = options.penaltyOverride;
      } else {
        xpDelta = -20; // Major mistake standard penalty: -20 XP
      }
    }
  }

  let xpInfo = null;
  if (xpDelta !== 0) {
    xpInfo = addWeeklyXP(xpDelta, userId);
  }

  localStorage.setItem(key, JSON.stringify(local));

  // Progress is batched: saved instantaneously to localStorage on each word,
  // and synced to Cloud Firestore in bulk at the end of completed training stages
  // (Cards, Quiz, Pairs, Test) or on app pause/background/round finish.
  pendingProgressQueue.push({
    route: 'progress',
    action: 'progress',
    userId,
    wordId,
    isCorrect,
    method,
    quizCorrect: prog.quizCorrect || 0,
    pairsCorrect: prog.pairsCorrect || 0,
    inputCorrect: prog.inputCorrect || 0,
    seenInCards: prog.seenInCards || false,
    hardCount: prog.hardCount || 0,
    mastered: prog.mastered || false,
    masteredAt: prog.masteredAt || null,
    lastPracticed: prog.lastPracticed,
    xpDelta,
  });

  hasPendingCloudSync = true;

  if (options && (options.roundComplete || options.batchComplete)) {
    try {
      flushProgressQueue();
      pushUserDataToCloud(userId, null, true);
    } catch (e) {}
  }

  return { ...prog, autoFavorited };
}

let hasPendingCloudSync = false;
let autoSyncInterval = null;
const cloudHydratedUids = new Set();
let cloudSyncInFlightCount = 0;
const cloudSyncSnapshots = new Map();

function getCloudSyncSnapshot(uid) {
  const key = String(uid || '');
  if (!cloudSyncSnapshots.has(key)) {
    cloudSyncSnapshots.set(key, {});
  }
  return cloudSyncSnapshots.get(key);
}

function syncCloudSectionIfChanged(uid, sectionKey, serializedValue, writeFn) {
  const snap = getCloudSyncSnapshot(uid);
  if (snap[sectionKey] === serializedValue) return false;
  snap[sectionKey] = serializedValue;
  try {
    const p = writeFn();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        if (snap[sectionKey] === serializedValue) delete snap[sectionKey];
      });
    }
  } catch (e) {
    if (snap[sectionKey] === serializedValue) delete snap[sectionKey];
  }
  return true;
}

function mergeWordProgressMaps(...maps) {
  const result = {};
  for (const map of maps) {
    if (!map || typeof map !== 'object') continue;
    for (const [k, v] of Object.entries(map)) {
      if (!v || typeof v !== 'object') continue;
      result[k] = mergeWordProgressEntry(result[k], v);
    }
  }
  return result;
}

function isCloudHydratedForUid(uid) {
  return Boolean(uid && cloudHydratedUids.has(String(uid)));
}

function resetCloudHydrationStateForTests() {
  cloudHydratedUids.clear();
  cloudSyncSnapshots.clear();
  cloudSyncInFlightCount = 0;
}

async function flushProgressQueue() {
  if (pendingProgressQueue.length === 0) return;
  const batch = [...pendingProgressQueue];
  pendingProgressQueue = [];

  // Compact bulk progress sync: avoid writing individual /users/{uid}/progress/{wordId} docs
  // (which multiply writes and cause thousands of reads on every cloud load).
  // All word progress is stored atomically in /users/{uid}/data/progress via saveBulkProgressFirestore.
  const touchedUserIds = new Set();
  for (const item of batch) {
    if (item && item.userId && !String(item.userId).startsWith('guest_')) {
      touchedUserIds.add(String(item.userId));
    }
  }
  for (const uId of touchedUserIds) {
    try {
      const firestoreUid = getFirestoreUserId(uId);
      if (!firestoreUid || String(firestoreUid).startsWith('guest')) continue;
      if (!cloudHydratedUids.has(String(firestoreUid)) || cloudSyncInFlightCount > 0) continue;
      const progress = JSON.parse(localStorage.getItem(`progress_${uId}`) || '{}');
      if (progress && typeof progress === 'object' && Object.keys(progress).length > 0) {
        const serialized = JSON.stringify(progress);
        syncCloudSectionIfChanged(firestoreUid, 'progress', serialized, () =>
          saveBulkProgressFirestore(firestoreUid, progress)
        );
      }
    } catch (e) {
      console.warn('Failed to flush bulk progress to Firestore:', e);
    }
  }
}


async function fetchUserDataFromCloud(userId = null, weekKey = null) {
  const user = getCurrentUser();
  if (!user || !user.email || !user.id || String(user.id).startsWith('guest')) {
    return null;
  }
  const uId = userId || user.id;
  if (!uId || String(uId).startsWith('guest')) return null;

  const wKey = weekKey || getIsoWeekKey();
  const detId = user && user.email ? getDeterministicUserId(user.email) : null;
  const fbUid = user && (user.firebaseUid || (user.id && user.id !== detId ? user.id : null));
  // Use Firebase UID as primary Firestore path (subcollections require auth.uid == userId)
  const firestoreUid = getFirestoreUserId(uId);

  // Fetch real-time progress, XP and data from Cloud Firestore (deduplicated: loadFullUserDataFirestore already includes progress & weeklyXpMap)
  cloudSyncInFlightCount += 1;
  try {
    const hasDistinctFbUid = Boolean(fbUid && fbUid !== uId && fbUid !== detId && fbUid !== firestoreUid);
    const hasDistinctDetId = Boolean(detId && detId !== firestoreUid && detId !== fbUid);
    const [fullDoc, fbDoc, detDoc] = await Promise.all([
      loadFullUserDataFirestore(firestoreUid).catch(() => null),
      hasDistinctFbUid ? loadFullUserDataFirestore(fbUid).catch(() => null) : Promise.resolve(null),
      hasDistinctDetId ? loadFullUserDataFirestore(detId).catch(() => null) : Promise.resolve(null)
    ]);
    const prog1 = fullDoc?.progress || {};
    const prog2 = {};
    const progFb = fbDoc?.progress || {};
    const xp1 = (fullDoc && fullDoc.weeklyXpMap && wKey in fullDoc.weeklyXpMap)
      ? fullDoc.weeklyXpMap[wKey]
      : (fullDoc ? 0 : await getUserWeeklyXpFirestore(firestoreUid, wKey).catch(() => 0));
    const xp2 = 0;
    const xpFb = (fbDoc && fbDoc.weeklyXpMap && wKey in fbDoc.weeklyXpMap)
      ? fbDoc.weeklyXpMap[wKey]
      : 0;

    const progKey = `progress_${uId}`;
    const localProg = JSON.parse(localStorage.getItem(progKey) || '{}');
    const mergedProg = mergeWordProgressMaps(
      fbDoc?.progress,
      detDoc?.progress,
      fullDoc?.progress,
      progFb,
      prog2,
      prog1,
      localProg
    );

    if (fullDoc !== null) {
      cloudHydratedUids.add(String(firestoreUid));
      const mergedKeysCount = Object.keys(mergedProg).length;
      const mergedMasteredCount = Object.values(mergedProg).filter(isWordMastered).length;
      const remoteBulkKeys = Number(fullDoc.bulkProgressKeyCount || 0);
      const remoteBulkMastered = Number(fullDoc.bulkProgressMasteredCount || 0);
      const needsLegacyMergeStamp = !fullDoc.legacyProgressMerged;
      const mergedProgJson = mergedKeysCount > 0 ? JSON.stringify(mergedProg) : '';
      if (mergedKeysCount > 0 && (needsLegacyMergeStamp || mergedKeysCount > remoteBulkKeys || mergedMasteredCount > remoteBulkMastered)) {
        syncCloudSectionIfChanged(firestoreUid, 'progress', mergedProgJson, () =>
          saveBulkProgressFirestore(firestoreUid, mergedProg)
        );
      } else if (mergedProgJson) {
        getCloudSyncSnapshot(firestoreUid).progress = mergedProgJson;
      }
    }

    const deletedFavs = getDeletedFavoritesSet(uId);

    // Sync remote deleted favorites from Firestore into local deleted set
    const remoteDeleted = [
      ...(Array.isArray(fullDoc?.deletedFavorites) ? fullDoc.deletedFavorites : []),
      ...(Array.isArray(fbDoc?.deletedFavorites) ? fbDoc.deletedFavorites : [])
    ];
    remoteDeleted.forEach(id => {
      const sid = String(id).trim();
      if (sid) {
        deletedFavs.add(sid);
        recordDeletedFavorite(sid, uId);
      }
    });

    const sanitizeFavArray = (arr) => {
      if (!Array.isArray(arr)) return [];
      return arr
        .map(id => String(id).trim())
        .filter(id => id && !deletedFavs.has(id));
    };

    const isDevAccount = Boolean(user?.email && (
      user.email.toLowerCase().includes('lipniagov') ||
      user.email.toLowerCase().includes('sway1976')
    ));
    let devLegacyFavs = [];
    if (isDevAccount) {
      const devUids = ['b9Puaf5jtthwQlOPvAdZJ1o5CBC3', '6pJq8Z2hmWQre5NpY5AjhfDhPIG2'];
      for (const devUid of devUids) {
        if (devUid !== firestoreUid && devUid !== fbUid) {
          const devDoc = await loadFullUserDataFirestore(devUid).catch(() => null);
          if (devDoc?.favorites && Array.isArray(devDoc.favorites)) {
            devLegacyFavs.push(...devDoc.favorites);
          }
        }
      }
    }

    const guestId = getGuestId();
    const mergedFavsSet = new Set([
      ...sanitizeFavArray(fullDoc?.favorites),
      ...sanitizeFavArray(fbDoc?.favorites),
      ...sanitizeFavArray(detDoc?.favorites),
      ...sanitizeFavArray(devLegacyFavs),
      ...sanitizeFavArray(JSON.parse(localStorage.getItem(`favs_${uId}`) || '[]')),
      ...(detId ? sanitizeFavArray(JSON.parse(localStorage.getItem(`favs_${detId}`) || '[]')) : []),
      ...(fbUid ? sanitizeFavArray(JSON.parse(localStorage.getItem(`favs_${fbUid}`) || '[]')) : []),
      ...(guestId ? sanitizeFavArray(JSON.parse(localStorage.getItem(`favs_${guestId}`) || '[]')) : []),
      ...sanitizeFavArray(JSON.parse(localStorage.getItem('dl_favorites') || '[]')),
      ...sanitizeFavArray(JSON.parse(localStorage.getItem('favorites') || '[]')),
      ...sanitizeFavArray(JSON.parse(localStorage.getItem('favs_guest') || '[]'))
    ]);

    let foundAvatar = fbDoc?.profile?.avatar || fullDoc?.profile?.avatar || detDoc?.profile?.avatar || user?.avatar || '';

    if (foundAvatar) {
      localStorage.setItem(`avatar_${uId}`, foundAvatar);
      localStorage.setItem('avatar_guest', foundAvatar);
      if (fbUid) localStorage.setItem(`avatar_${fbUid}`, foundAvatar);
      if (detId) localStorage.setItem(`avatar_${detId}`, foundAvatar);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('myduo:avatar_changed', { detail: { avatar: foundAvatar } }));
      }
    }

    localStorage.setItem(progKey, JSON.stringify(mergedProg));

    // Merge weekly XP from Firestore and local (strictly for current weekKey, no all-time or calcXp fallback)
    const xpKey = `xp_${uId}_${wKey}`;
    const localXp = getUserWeeklyXP(uId, wKey);
    let finalFirestoreXp = Math.max(localXp, Number(xp1 || 0), Number(xp2 || 0), Number(xpFb || 0));

    if (finalFirestoreXp > localXp) {
      localStorage.setItem(xpKey, String(finalFirestoreXp));
      localStorage.removeItem('xp');
      if (detId && detId !== uId) {
        localStorage.setItem(`xp_${detId}_${wKey}`, String(finalFirestoreXp));
      }
      if (fbUid && fbUid !== uId) {
        localStorage.setItem(`xp_${fbUid}_${wKey}`, String(finalFirestoreXp));
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('myduo:xp_changed', { detail: { xp: finalFirestoreXp, delta: 0 } }));
      }
    }

    // Reconcile upwards only
    reconcileWeeklyXpFirestore(getFirestoreUserId(uId), wKey, finalFirestoreXp, user?.name || 'User', foundAvatar || user?.avatar || '').catch(() => {});
    reconcileAllTimeXpFirestore(getFirestoreUserId(uId), user?.name || 'User', foundAvatar || user?.avatar || '').catch(() => {});

    if (fbUid && fbUid !== uId) {
      const fbFavs = sanitizeFavArray(JSON.parse(localStorage.getItem(`favs_${fbUid}`) || '[]'));
      fbFavs.forEach(id => mergedFavsSet.add(String(id)));
    }

    const mergedFavs = Array.from(mergedFavsSet)
      .map(String)
      .map(s => s.trim())
      .filter(id => id && !deletedFavs.has(id));

    localStorage.setItem(`favs_${uId}`, JSON.stringify(mergedFavs));
    if (detId && detId !== uId) {
      localStorage.setItem(`favs_${detId}`, JSON.stringify(mergedFavs));
    }
    if (fbUid && fbUid !== uId) {
      localStorage.setItem(`favs_${fbUid}`, JSON.stringify(mergedFavs));
    }
    const firestoreSyncUid = fbUid || firestoreUid;
    if (firestoreSyncUid && !String(firestoreSyncUid).startsWith('guest_')) {
      saveUserFavoritesFirestore(firestoreSyncUid, mergedFavs).catch(() => {});
      if (deletedFavs && deletedFavs.size > 0) {
        saveUserDeletedFavoritesFirestore(firestoreSyncUid, Array.from(deletedFavs)).catch(() => {});
      }
    }

    const activeLocalLang = localStorage.getItem('myduo_interface_lang');
    const mergedSettings = {
      ...(fbDoc?.settings || {}),
      ...(detDoc?.settings || {}),
      ...(fullDoc?.settings || {}),
      ...(JSON.parse(localStorage.getItem(`settings_${uId}`) || '{}'))
    };
    if (activeLocalLang) {
      mergedSettings.interfaceLang = activeLocalLang;
    }
    if (Object.keys(mergedSettings).length > 0) {
      localStorage.setItem(`settings_${uId}`, JSON.stringify(mergedSettings));
      if (fbUid && fbUid !== uId) {
        localStorage.setItem(`settings_${fbUid}`, JSON.stringify(mergedSettings));
      }
      if (mergedSettings.theme) {
        if (mergedSettings.theme === 'notebook') mergedSettings.theme = 'light';
        localStorage.setItem('myduo_theme', mergedSettings.theme);
        if (typeof document !== 'undefined' && typeof document.querySelector === 'function') {
          const app = document.querySelector('.mobile-app');
          if (document.body && document.body.classList) {
            document.body.classList.remove('dark-theme');
          }
          if (app) app.classList.remove('dark-theme');
          if (mergedSettings.theme === 'dark') {
            document.body.classList.add('dark-theme');
            if (app) app.classList.add('dark-theme');
          }
        }
      }
      if (mergedSettings.interfaceLang) {
        const oldLang = localStorage.getItem('myduo_interface_lang');
        localStorage.setItem('myduo_interface_lang', mergedSettings.interfaceLang);
        try {
          applyInterfaceDirection(mergedSettings.interfaceLang);
        } catch (e) {}
        if (oldLang !== mergedSettings.interfaceLang && typeof window !== 'undefined') {
          window.dispatchEvent(new Event('myduo:lang_changed'));
        }
      }
      if (mergedSettings.voiceAccent) {
        const isUkDownloaded = localStorage.getItem('myduo_cat_downloaded_uk_elementary') === 'true'
          || localStorage.getItem('myduo_pack_uk_downloaded') === 'true';
        const resolvedAccent = (mergedSettings.voiceAccent === 'uk' && !isUkDownloaded) ? 'us' : mergedSettings.voiceAccent;
        mergedSettings.voiceAccent = resolvedAccent;
        localStorage.setItem('myduo_voice_accent', resolvedAccent);
      }
      if (typeof mergedSettings.sfxMuted !== 'undefined') {
        localStorage.setItem('myduo_sfx_muted', String(mergedSettings.sfxMuted));
      }
      if (Array.isArray(mergedSettings.downloadedCategories)) {
        mergedSettings.downloadedCategories.forEach(cat => {
          localStorage.setItem(`myduo_cat_downloaded_us_${cat}`, 'true');
        });
      }
    }

    // 1. Sync User Notes
    const localNotes = getUserNotesLocal();
    const remoteNotes = { ...(detDoc?.notes || {}), ...(fullDoc?.notes || {}) };
    const mergedNotes = { ...remoteNotes, ...localNotes };
    if (Object.keys(mergedNotes).length > 0) {
      localStorage.setItem('myduo_user_notes', JSON.stringify(mergedNotes));
      saveUserNotesFirestore(uId, mergedNotes).catch(() => {});
      if (cachedWordsList && Array.isArray(cachedWordsList)) {
        applyUserNotes(cachedWordsList);
      }
    }

    // 1b. Merge Personal Word Overrides
    const cloudOverrides = (fullDoc?.wordOverrides && typeof fullDoc.wordOverrides === 'object' && !Array.isArray(fullDoc.wordOverrides)) ? fullDoc.wordOverrides : {};
    const localOverrides = getUserWordOverridesLocal();
    const mergedOverrides = { ...localOverrides };
    Object.keys(cloudOverrides).forEach((k) => {
      const cOv = cloudOverrides[k];
      if (!cOv || typeof cOv !== 'object') return;
      const lOv = localOverrides[k];
      if (!lOv || ((cOv.updatedAt || 0) >= (lOv.updatedAt || 0))) {
        mergedOverrides[k] = {
          ...lOv,
          ...cOv,
          translations: { ...(lOv?.translations || {}), ...(cOv.translations || {}) }
        };
      } else {
        mergedOverrides[k] = {
          ...cOv,
          ...lOv,
          translations: { ...(cOv.translations || {}), ...(lOv?.translations || {}) }
        };
      }
    });
    if (Object.keys(mergedOverrides).length > 0) {
      localStorage.setItem('myduo_user_word_overrides', JSON.stringify(mergedOverrides));
      saveUserWordOverridesFirestore(uId, mergedOverrides).catch(() => {});
      if (cachedWordsList && Array.isArray(cachedWordsList)) {
        applyUserWordOverrides(cachedWordsList);
      }
    }

    // 2. Sync Custom Words
    const remoteCustomWords = Array.isArray(fullDoc?.customWords) ? fullDoc.customWords : (Array.isArray(detDoc?.customWords) ? detDoc.customWords : []);
    if (remoteCustomWords.length > 0 || (cachedWordsList && cachedWordsList.some(w => String(w.id || '').startsWith('custom_')))) {
      if (!cachedWordsList || !Array.isArray(cachedWordsList)) {
        try {
          cachedWordsList = JSON.parse(localStorage.getItem('myduo_cached_words') || '[]');
        } catch (e) {
          cachedWordsList = [];
        }
      }
      const builtinWordSet = new Set(
        cachedWordsList
          .filter((w) => w && w.word && !String(w.id || '').startsWith('custom_'))
          .map((w) => String(w.word).toLowerCase().trim())
      );
      const isAllowedCustomLemma = (w) =>
        Boolean(w && w.word) &&
        validateDictionaryLemma(w.word, {
          category: w.category,
          translation: w.translation,
          knownWordsSet: builtinWordSet,
        }).valid;

      let prunedLocalCustom = false;
      const filteredCached = cachedWordsList.filter((w) => {
        if (!w || !String(w.id || '').startsWith('custom_')) return true;
        if (isAllowedCustomLemma(w)) return true;
        prunedLocalCustom = true;
        return false;
      });
      if (prunedLocalCustom) {
        cachedWordsList = filteredCached;
      }

      const existingCustomIds = new Set(cachedWordsList.filter(w => String(w.id || '').startsWith('custom_')).map(w => String(w.id)));
      const existingCustomWords = new Set(cachedWordsList.filter(w => String(w.id || '').startsWith('custom_')).map(w => String(w.word || '').toLowerCase()));
      
      let addedAny = prunedLocalCustom;
      remoteCustomWords.forEach(rcw => {
        if (!isAllowedCustomLemma(rcw)) return;
        if (!existingCustomIds.has(String(rcw.id)) && !existingCustomWords.has(String(rcw.word || '').toLowerCase())) {
          cachedWordsList.unshift(rcw);
          existingCustomIds.add(String(rcw.id));
          existingCustomWords.add(String(rcw.word || '').toLowerCase());
          addedAny = true;
        }
      });

      const allCustomWords = cachedWordsList.filter(w => String(w.id || '').startsWith('custom_'));
      if (allCustomWords.length > 0) {
        saveUserCustomWordsFirestore(uId, allCustomWords).catch(() => {});
      }
      if (addedAny) {
        try {
          localStorage.setItem('myduo_cached_words', JSON.stringify(cachedWordsList));
        } catch (e) {}
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('myduo_words_updated', { detail: cachedWordsList }));
        }
      }
    }

    // 3. Sync Learning Achievements (Micro-rules, Tenses, Grammar Ref, Spoken, CEFR, Collections, Milestones)
    const cloudAchievements = mergeAchievementsSnapshots(detDoc?.achievements || {}, fullDoc?.achievements || {});
    const localAchievements = collectLocalAchievementsSnapshot();
    const mergedAchievements = mergeAchievementsSnapshots(localAchievements, cloudAchievements);
    if (hasAnyAchievements(mergedAchievements)) {
      applyAchievementsSnapshotToLocal(mergedAchievements);
      const mergedAchJson = JSON.stringify(mergedAchievements);
      if (mergedAchJson !== JSON.stringify(cloudAchievements)) {
        _lastPushedAchievementsJson = mergedAchJson;
        saveUserAchievementsFirestore(uId, mergedAchievements).catch(() => {});
      } else {
        _lastPushedAchievementsJson = mergedAchJson;
      }
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('myduo:cloud_synced', { detail: { userId: uId, xp: finalFirestoreXp } }));
      window.dispatchEvent(new CustomEvent('myduo:achievements_synced', { detail: mergedAchievements }));
      window.dispatchEvent(new CustomEvent('myduo:xp_changed', { detail: { xp: finalFirestoreXp } }));
      window.dispatchEvent(new CustomEvent('myduo:progress_updated', { detail: { userId: uId, progress: mergedProg } }));
      window.dispatchEvent(new CustomEvent('myduo_favorites_updated', { detail: mergedFavs }));
    }
  } catch (fsErr) {
    console.warn('Firestore progress & XP load error:', fsErr);
  } finally {
    cloudSyncInFlightCount = Math.max(0, cloudSyncInFlightCount - 1);
  }

  return null;
}

function pushUserDataToCloud(userId = null, weekKey = null, immediate = false) {
  const user = getCurrentUser();
  if (!user || !user.email || !user.id || String(user.id).startsWith('guest')) {
    return;
  }
  const uId = userId || user.id;
  if (!uId || String(uId).startsWith('guest')) return;

  const doSync = async () => {
    const wKey = weekKey || getIsoWeekKey();
    const firestoreUid = getFirestoreUserId(uId);
    if (!firestoreUid || String(firestoreUid).startsWith('guest')) return;
    if (!cloudHydratedUids.has(String(firestoreUid)) || cloudSyncInFlightCount > 0) {
      return;
    }

    const progress = JSON.parse(localStorage.getItem(`progress_${uId}`) || '{}');
    const favorites = JSON.parse(localStorage.getItem(`favs_${uId}`) || '[]');
    const weeklyXp = getUserWeeklyXP(uId, wKey);
    const settings = JSON.parse(localStorage.getItem(`settings_${uId}`) || '{}');
    const avatar = localStorage.getItem(`avatar_${uId}`) || '';
    const userName = user && user.name ? user.name : (user.email.split('@')[0] || t('lead_student_default') || 'Student');

    // 100% Cloud Firestore sync using Firebase UID (dirty-checked per section to avoid redundant writes)
    hasPendingCloudSync = false;
    try {
      syncCloudSectionIfChanged(
        firestoreUid,
        'profile',
        JSON.stringify({ name: userName, avatar }),
        () => saveUserProfileFirestore(firestoreUid, { name: userName, avatar })
      );

      if (weeklyXp > 0) {
        syncCloudSectionIfChanged(
          firestoreUid,
          `weeklyXp_${wKey}`,
          `${weeklyXp}|${userName}|${avatar}`,
          () => reconcileWeeklyXpFirestore(firestoreUid, wKey, weeklyXp, userName, avatar)
        );
      }

      const allTimeKey = `${weeklyXp}|${getUserMonthlyXP(uId)}|${userName}|${avatar}`;
      syncCloudSectionIfChanged(
        firestoreUid,
        'alltimeXp',
        allTimeKey,
        () => reconcileAllTimeXpFirestore(firestoreUid, userName, avatar)
      );

      const delFavsList = Array.from(getDeletedFavoritesSet(uId));
      if (favorites.length > 0 || delFavsList.length > 0) {
        syncCloudSectionIfChanged(
          firestoreUid,
          'favorites',
          JSON.stringify(favorites),
          () => saveUserFavoritesFirestore(firestoreUid, favorites)
        );
      }
      if (delFavsList.length > 0) {
        syncCloudSectionIfChanged(
          firestoreUid,
          'deletedFavorites',
          JSON.stringify(delFavsList),
          () => saveUserDeletedFavoritesFirestore(firestoreUid, delFavsList)
        );
      }

      syncCloudSectionIfChanged(
        firestoreUid,
        'settings',
        JSON.stringify(settings),
        () => saveUserSettingsFirestore(firestoreUid, settings)
      );

      if (progress && typeof progress === 'object' && Object.keys(progress).length > 0) {
        syncCloudSectionIfChanged(
          firestoreUid,
          'progress',
          JSON.stringify(progress),
          () => saveBulkProgressFirestore(firestoreUid, progress)
        );
      }

      const localNotes = getUserNotesLocal();
      if (Object.keys(localNotes).length > 0) {
        syncCloudSectionIfChanged(
          firestoreUid,
          'notes',
          JSON.stringify(localNotes),
          () => saveUserNotesFirestore(firestoreUid, localNotes)
        );
      }

      const localOverrides = getUserWordOverridesLocal();
      if (Object.keys(localOverrides).length > 0) {
        syncCloudSectionIfChanged(
          firestoreUid,
          'wordOverrides',
          JSON.stringify(localOverrides),
          () => saveUserWordOverridesFirestore(firestoreUid, localOverrides)
        );
      }

      const localAchievements = collectLocalAchievementsSnapshot();
      if (hasAnyAchievements(localAchievements)) {
        const achJson = JSON.stringify(localAchievements);
        _lastPushedAchievementsJson = achJson;
        syncCloudSectionIfChanged(
          firestoreUid,
          'achievements',
          achJson,
          () => saveUserAchievementsFirestore(firestoreUid, localAchievements)
        );
      }

      if (cachedWordsList && Array.isArray(cachedWordsList)) {
        const customOnly = cachedWordsList.filter(w => String(w.id || '').startsWith('custom_'));
        if (customOnly.length > 0) {
          syncCloudSectionIfChanged(
            firestoreUid,
            'customWords',
            JSON.stringify(customOnly),
            () => saveUserCustomWordsFirestore(firestoreUid, customOnly)
          );
        }
      }
    } catch (fsErr) {
      console.warn('Firestore sync failed:', fsErr);
    }
  };

  if (immediate) {
    clearTimeout(syncDebounceTimer);
    doSync();
  } else {
    clearTimeout(syncDebounceTimer);
    syncDebounceTimer = setTimeout(doSync, 400);
  }
}

if (typeof window !== 'undefined') {
  if (!autoSyncInterval) {
    autoSyncInterval = setInterval(() => {
      const curUser = getCurrentUser();
      if (!curUser || !curUser.email || !curUser.id || String(curUser.id).startsWith('guest')) {
        hasPendingCloudSync = false;
        return;
      }
      if (hasPendingCloudSync) {
        flushProgressQueue();
        pushUserDataToCloud(null, null, true);
      }
    }, 180000);
    // In Node.js environment (e.g. unit tests), prevent timer from keeping event loop alive
    if (typeof autoSyncInterval?.unref === 'function') {
      autoSyncInterval.unref();
    }
  }
  window.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      flushProgressQueue();
      pushUserDataToCloud(null, null, true);
    }
  });
  window.addEventListener('pagehide', () => {
    flushProgressQueue();
    pushUserDataToCloud(null, null, true);
  });
  window.addEventListener('beforeunload', () => {
    flushProgressQueue();
    pushUserDataToCloud(null, null, true);
  });
  window.addEventListener('myduo:pre_logout', () => {
    flushProgressQueue();
    pushUserDataToCloud(null, null, true);
    cloudHydratedUids.clear();
    cloudSyncSnapshots.clear();
  });
  if (typeof document !== 'undefined') {
    document.addEventListener('pause', () => {
      flushProgressQueue();
      pushUserDataToCloud(null, null, true);
    });
  }
}

function getDeletedFavoritesSet(userId = null) {
  const uId = userId || getEffectiveUserId();
  const user = getCurrentUser();
  const detId = user && user.email ? getDeterministicUserId(user.email) : null;
  const fbUid = user && user.firebaseUid ? user.firebaseUid : null;
  const guestId = getGuestId();

  const set = new Set();
  const keys = [
    uId ? `favs_deleted_${uId}` : null,
    detId ? `favs_deleted_${detId}` : null,
    fbUid ? `favs_deleted_${fbUid}` : null,
    guestId ? `favs_deleted_${guestId}` : null,
    'favs_deleted'
  ].filter(Boolean);

  keys.forEach(k => {
    try {
      const raw = localStorage.getItem(k);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) {
          arr.forEach(id => {
            const sid = String(id).trim();
            if (sid) set.add(sid);
          });
        }
      }
    } catch (e) {}
  });

  return set;
}

function recordDeletedFavorite(wordId, userId = null) {
  const sid = String(wordId).trim();
  if (!sid) return;
  const uId = userId || getEffectiveUserId();
  const user = getCurrentUser();
  const detId = user && user.email ? getDeterministicUserId(user.email) : null;
  const fbUid = user && user.firebaseUid ? user.firebaseUid : null;
  const guestId = getGuestId();

  const targetKeys = Array.from(new Set([
    uId ? `favs_deleted_${uId}` : null,
    detId ? `favs_deleted_${detId}` : null,
    fbUid ? `favs_deleted_${fbUid}` : null,
    guestId ? `favs_deleted_${guestId}` : null,
    'favs_deleted'
  ].filter(Boolean)));

  targetKeys.forEach(k => {
    try {
      const list = JSON.parse(localStorage.getItem(k) || '[]');
      const set = new Set(Array.isArray(list) ? list.map(String) : []);
      set.add(sid);
      localStorage.setItem(k, JSON.stringify(Array.from(set)));
    } catch (e) {}
  });
}

function unrecordDeletedFavorite(wordId, userId = null) {
  const sid = String(wordId).trim();
  if (!sid) return;
  const uId = userId || getEffectiveUserId();
  const user = getCurrentUser();
  const detId = user && user.email ? getDeterministicUserId(user.email) : null;
  const fbUid = user && user.firebaseUid ? user.firebaseUid : null;
  const guestId = getGuestId();

  const targetKeys = Array.from(new Set([
    uId ? `favs_deleted_${uId}` : null,
    detId ? `favs_deleted_${detId}` : null,
    fbUid ? `favs_deleted_${fbUid}` : null,
    guestId ? `favs_deleted_${guestId}` : null,
    'favs_deleted'
  ].filter(Boolean)));

  targetKeys.forEach(k => {
    try {
      const list = JSON.parse(localStorage.getItem(k) || '[]');
      if (Array.isArray(list) && list.length > 0) {
        const set = new Set(list.map(String));
        set.delete(sid);
        localStorage.setItem(k, JSON.stringify(Array.from(set)));
      }
    } catch (e) {}
  });
}

function getUserFavorites() {
  const userId = getEffectiveUserId();
  const key = `favs_${userId}`;
  let favs = null;
  try {
    const raw = localStorage.getItem(key);
    if (raw !== null) {
      favs = JSON.parse(raw);
    }
  } catch (e) {}

  const deletedSet = getDeletedFavoritesSet(userId);

  // If the key was never initialized in localStorage or is empty, merge from guest/other profiles
  if (!Array.isArray(favs) || favs.length === 0) {
    const merged = new Set();
    try {
      const user = getCurrentUser();
      if (user && user.email) {
        const detId = getDeterministicUserId(user.email);
        if (detId && detId !== userId) {
          const detFavs = JSON.parse(localStorage.getItem(`favs_${detId}`) || '[]');
          if (Array.isArray(detFavs)) detFavs.forEach(id => {
            const sid = String(id).trim();
            if (sid && !deletedSet.has(sid)) merged.add(sid);
          });
        }
      }

      if (user && user.firebaseUid && user.firebaseUid !== userId) {
        const fbFavs = JSON.parse(localStorage.getItem(`favs_${user.firebaseUid}`) || '[]');
        if (Array.isArray(fbFavs)) fbFavs.forEach(id => {
          const sid = String(id).trim();
          if (sid && !deletedSet.has(sid)) merged.add(sid);
        });
      }

      const guestId = getGuestId();
      if (guestId && guestId !== userId) {
        const guestFavs = JSON.parse(localStorage.getItem(`favs_${guestId}`) || '[]');
        if (Array.isArray(guestFavs)) guestFavs.forEach(id => {
          const sid = String(id).trim();
          if (sid && !deletedSet.has(sid)) merged.add(sid);
        });
      }

      const legacyKeys = ['favs_guest', 'dl_favorites', 'favorites', 'myduo_favorites', 'favs'];
      legacyKeys.forEach(k => {
        const arr = JSON.parse(localStorage.getItem(k) || '[]');
        if (Array.isArray(arr)) arr.forEach(id => {
          const sid = String(id).trim();
          if (sid && !deletedSet.has(sid)) merged.add(sid);
        });
      });
    } catch (e) {}

    favs = Array.from(merged).filter(id => id && !deletedSet.has(id));
    try {
      localStorage.setItem(key, JSON.stringify(favs));
    } catch (e) {}
  }

  const cleanFavs = (Array.isArray(favs) ? favs : [])
    .map(id => String(id).trim())
    .filter(id => id && !deletedSet.has(id));

  return cleanFavs;
}

async function toggleFavoriteApi(wordId, isFavorite) {
  const userId = getEffectiveUserId();
  const wordIdStr = String(wordId).trim();
  if (!wordIdStr) return;

  const user = getCurrentUser();
  const detId = user && user.email ? getDeterministicUserId(user.email) : null;
  const fbUid = user && user.firebaseUid ? user.firebaseUid : null;
  const guestId = getGuestId();

  let favs = getUserFavorites();
  const shouldBeFavorite = typeof isFavorite === 'boolean' ? isFavorite : !favs.includes(wordIdStr);

  if (shouldBeFavorite) {
    if (!favs.includes(wordIdStr)) {
      if (!isProActive() && favs.length >= PRO_LIMITS.FREE_FAVORITES_MAX) {
        if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
          window.dispatchEvent(new CustomEvent('eb:pro-paywall', { detail: { reason: 'favorites_limit' } }));
        }
        return { blocked: 'favorites_limit' };
      }
      unrecordDeletedFavorite(wordIdStr, userId);
      favs.push(wordIdStr);
    } else {
      unrecordDeletedFavorite(wordIdStr, userId);
    }
  } else {
    recordDeletedFavorite(wordIdStr, userId);
    favs = favs.filter(id => String(id).trim() !== wordIdStr);

    // Deep purge across all legacy, guest, and variant localStorage keys
    const purgeKeys = new Set([
      'favs_guest',
      'dl_favorites',
      'favorites',
      'myduo_favorites',
      'favs',
      guestId ? `favs_${guestId}` : null
    ].filter(Boolean));

    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && (k.startsWith('favs_') || k.startsWith('favorites_')) && !k.includes('deleted')) {
          purgeKeys.add(k);
        }
      }
    } catch (e) {}

    purgeKeys.forEach(k => {
      try {
        const raw = localStorage.getItem(k);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            const filtered = parsed.filter(id => String(id).trim() !== wordIdStr);
            localStorage.setItem(k, JSON.stringify(filtered));
          }
        }
      } catch (e) {}
    });
  }

  // Save the updated list to primary user key and aliases
  const serialized = JSON.stringify(favs);
  localStorage.setItem(`favs_${userId}`, serialized);
  if (detId && detId !== userId) localStorage.setItem(`favs_${detId}`, serialized);
  if (fbUid && fbUid !== userId) localStorage.setItem(`favs_${fbUid}`, serialized);

  // Dispatch UI update
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('myduo_favorites_updated', { detail: favs }));
  }

  // Synchronize to Firestore only via Firebase UID (required by security rules: request.auth.uid == userId)
  const fsUid = fbUid || getFirestoreUserId(userId);
  if (fsUid && !String(fsUid).startsWith('guest_')) {
    try {
      saveUserFavoritesFirestore(fsUid, favs).catch(() => {});
      saveUserDeletedFavoritesFirestore(fsUid, Array.from(getDeletedFavoritesSet(userId))).catch(() => {});
    } catch (e) {}
  }

  pushUserDataToCloud(userId);
}

async function clearAllFavoritesApi() {
  const userId = getEffectiveUserId();
  const user = getCurrentUser();
  const detId = user && user.email ? getDeterministicUserId(user.email) : null;
  const fbUid = user && user.firebaseUid ? user.firebaseUid : null;
  const guestId = getGuestId();

  const currentFavs = getUserFavorites();
  currentFavs.forEach(id => recordDeletedFavorite(id, userId));

  localStorage.setItem(`favs_${userId}`, JSON.stringify([]));
  if (detId && detId !== userId) localStorage.setItem(`favs_${detId}`, JSON.stringify([]));
  if (fbUid && fbUid !== userId) localStorage.setItem(`favs_${fbUid}`, JSON.stringify([]));
  if (guestId && guestId !== userId) localStorage.setItem(`favs_${guestId}`, JSON.stringify([]));

  const legacyKeys = ['favs_guest', 'dl_favorites', 'favorites', 'myduo_favorites', 'favs'];
  legacyKeys.forEach(k => {
    try { localStorage.setItem(k, JSON.stringify([])); } catch (e) {}
  });

  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && (k.startsWith('favs_') || k.startsWith('favorites_')) && !k.includes('deleted')) {
        localStorage.setItem(k, JSON.stringify([]));
      }
    }
  } catch (e) {}

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('myduo_favorites_updated', { detail: [] }));
  }

  const fsUid = fbUid || getFirestoreUserId(userId);
  if (fsUid && !String(fsUid).startsWith('guest_')) {
    try {
      saveUserFavoritesFirestore(fsUid, []).catch(() => {});
      saveUserDeletedFavoritesFirestore(fsUid, Array.from(getDeletedFavoritesSet(userId))).catch(() => {});
    } catch (e) {}
  }

  pushUserDataToCloud(userId);
}

function isFallbackWordId(id) {
  if (id === null || id === undefined) return true;
  const s = String(id);
  return s.startsWith('w_') || s.startsWith('fav_') || s === 'def';
}

let isSyncingPending = false;
async function syncPendingWidgetFavorites() {
  if (isSyncingPending || !window.AndroidWidgetBridge) return;
  isSyncingPending = true;
  try {
    // 1. Process pending unfavorites
    if (typeof window.AndroidWidgetBridge.getPendingUnfavorites === 'function') {
      const pendingStr = window.AndroidWidgetBridge.getPendingUnfavorites();
      if (pendingStr && pendingStr.length > 2) {
        const pendingArr = JSON.parse(pendingStr);
        if (Array.isArray(pendingArr) && pendingArr.length > 0) {
          for (const id of pendingArr) {
            if (isFallbackWordId(id)) {
              if (typeof window.AndroidWidgetBridge.removePendingUnfavorite === 'function') {
                window.AndroidWidgetBridge.removePendingUnfavorite(id);
              }
              continue;
            }
            try {
              await toggleFavoriteApi(id, false);
              if (typeof window.AndroidWidgetBridge.removePendingUnfavorite === 'function') {
                window.AndroidWidgetBridge.removePendingUnfavorite(id);
              }
            } catch (err) {
              console.warn('[Widget] Failed to sync unfavorite id:', id, err);
            }
          }
        }
      }
    }

    // 2. Process pending favorites
    if (typeof window.AndroidWidgetBridge.getPendingFavorites === 'function') {
      const pendingFavStr = window.AndroidWidgetBridge.getPendingFavorites();
      if (pendingFavStr && pendingFavStr.length > 2) {
        const pendingFavArr = JSON.parse(pendingFavStr);
        if (Array.isArray(pendingFavArr) && pendingFavArr.length > 0) {
          for (const id of pendingFavArr) {
            if (isFallbackWordId(id)) {
              if (typeof window.AndroidWidgetBridge.removePendingFavorite === 'function') {
                window.AndroidWidgetBridge.removePendingFavorite(id);
              }
              continue;
            }
            try {
              await toggleFavoriteApi(id, true);
              if (typeof window.AndroidWidgetBridge.removePendingFavorite === 'function') {
                window.AndroidWidgetBridge.removePendingFavorite(id);
              }
            } catch (err) {
              console.warn('[Widget] Failed to sync favorite id:', id, err);
            }
          }
        }
      }
    }
  } catch (e) {
    console.warn('[Widget] Error syncing pending favorites:', e);
  } finally {
    isSyncingPending = false;
  }
}

if (typeof window !== 'undefined') {
  window.syncPendingWidgetFavorites = syncPendingWidgetFavorites;
}

function syncFavoritesToNativeWidget(wordsList = null) {
  try {
    if (!window.AndroidWidgetBridge || typeof window.AndroidWidgetBridge.syncFavorites !== 'function') return;
    let allWords = wordsList || window.__allWordsList || (typeof cachedWordsList !== 'undefined' ? cachedWordsList : null) || [];
    if (!Array.isArray(allWords) || allWords.length === 0) {
      try {
        allWords = JSON.parse(localStorage.getItem('myduo_cached_words') || '[]');
      } catch (e) {}
    }
    if (!Array.isArray(allWords) || allWords.length === 0) {
      return; // Never overwrite widget with empty list while words are still loading
    }
    const favIds = getUserFavorites();
    const favSet = new Set((favIds || []).map(String));
    let favWords = allWords.filter(w => favSet.has(String(w.id)) || (w.word && favSet.has(String(w.word))));
    const hasFavorites = favWords.length > 0;
    let exportWords = [];

    if (hasFavorites) {
      exportWords = favWords.map(w => ({
        id: String(w.id || w.word),
        word: w.word || '',
        transcription: w.transcription || w.transcription_ipa || '',
        translation: typeof getWordTranslation === 'function' ? getWordTranslation(w) : (w.translation || w.translation_ru || ''),
        level: w.category || w.level || 'ELEMENTARY',
        example: (w.example || getWordNotes(w, null, { hideItNotes: true }) || '').trim(),
        isFavorite: true
      }));
    } else {
      // User has no favorites: pass words from user's selected category in sequential order
      const selectedCat = (typeof getUserSettings === 'function' ? getUserSettings()?.category : null)
        || localStorage.getItem('myduo_dict_category')
        || 'Elementary';

      const catWords = (allWords || []).filter(w => {
        const wCat = (w.category || w.level || '').toLowerCase().trim();
        const sCat = selectedCat.toLowerCase().trim();
        return sCat === 'all' || sCat === 'все категории' || wCat === sCat;
      });

      // Pick a diverse daily sliding window of 100 words to cover the full dictionary without SharedPreferences bloat
      const fullList = catWords.length > 0 ? catWords : (allWords || []);
      let fallbackList = fullList;
      if (fullList.length > 100) {
        const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / (1000 * 60 * 60 * 24));
        const offset = (dayOfYear * 37) % (fullList.length - 100);
        fallbackList = fullList.slice(offset, offset + 100);
      }
      exportWords = fallbackList.map(w => ({
        id: String(w.id || w.word),
        word: w.word || '',
        transcription: w.transcription || w.transcription_ipa || '',
        translation: typeof getWordTranslation === 'function' ? getWordTranslation(w) : (w.translation || w.translation_ru || ''),
        level: w.category || w.level || 'ELEMENTARY',
        example: (w.example || getWordNotes(w, null, { hideItNotes: true }) || '').trim(),
        isFavorite: false
      }));
    }

    const payload = {
      hasFavorites: hasFavorites,
      words: exportWords
    };
    window.AndroidWidgetBridge.syncFavorites(JSON.stringify(payload));
  } catch (e) {
    console.warn('[Widget] Sync favorites error:', e);
  }
}

function isWordMastered(prog) {
  if (!prog) return false;
  return Boolean(
    prog.mastered === true ||
    prog.known === true ||
    (prog.inputCorrect !== undefined && Number(prog.inputCorrect) >= 1 && !prog.needsTestRepeat)
  );
}

function getMasteredWordsCount() {
  try {
    const localProg = getUserProgress();
    let count = 0;
    for (const prog of Object.values(localProg || {})) {
      if (isWordMastered(prog)) count++;
    }
    return count;
  } catch (e) {
    return 0;
  }
}

function isWordLearning(prog) {
  if (!prog || isWordMastered(prog)) return false;
  return Boolean(prog.seenInCards === true);
}

function getWordStage(prog) {
  if (!prog) return 'new';
  if (isWordMastered(prog)) return 'mastered';
  if ((prog.pairsCorrect || 0) >= 1) return 'test';
  if ((prog.quizCorrect || 0) >= 4) return 'pairs';
  if (prog.seenInCards) return 'quiz';
  return 'new';
}

// Standalone functional grammar words (prepositions, articles, deictic pronouns)
// taught in Grammar/Sentences modules; excluded from vocabulary training conveyor
const FUNCTIONAL_GRAMMAR_WORDS = new Set([
  'the', 'it', 'this', 'that', 'these', 'those', 'its',
  'in', 'at', 'into', 'on', 'upon', 'of', 'from', 'for', 'with', 'by', 'than', 'as'
]);

function isIrregularVerbWord(w) {
  if (!w) return false;
  const cat = String(w.category || '').toLowerCase().trim();
  return cat.includes('irregular');
}

function isPatternWord(w) {
  if (!w) return false;
  const cat = String(w.category || '').toLowerCase().trim();
  return cat.includes('pattern');
}

function isExcludedFromConveyor(w) {
  if (!w) return true;
  if (w.excludeFromTraining === true) return true;
  if (isIrregularVerbWord(w)) return true;
  const cleanWord = String(w.word || '').toLowerCase().trim();
  return FUNCTIONAL_GRAMMAR_WORDS.has(cleanWord);
}

function getQueueForCards(words, progress, favorites = null) {
  if (!words || words.length === 0) return [];
  const favs = favorites !== null ? favorites : (typeof getUserFavorites === 'function' ? getUserFavorites() : []);
  const favSet = new Set((favs || []).map(String));
  const allowPattern = words.every((w) => isPatternWord(w));

  // Count unmastered words already accepted into the learning batch this round
  const pickedInRound = words.filter((w) => {
    if (isExcludedFromConveyor(w)) return false;
    if (!allowPattern && isPatternWord(w)) return false;
    const p = progress[w.id] || progress[String(w.id)];
    return !favSet.has(String(w.id)) && p && p.roundCardsDone === true && !isWordMastered(p);
  });

  const totalUnmastered = words.filter((w) => {
    if (isExcludedFromConveyor(w)) return false;
    if (!allowPattern && isPatternWord(w)) return false;
    const p = progress[w.id] || progress[String(w.id)];
    return !favSet.has(String(w.id)) && (!p || !isWordMastered(p));
  });

  const targetCount = Math.min(5, totalUnmastered.length);

  // If target quota (5 unmastered words) is already selected, Cards intake is done!
  if (pickedInRound.length >= targetCount && targetCount > 0) {
    return [];
  }

  // Candidate unmastered words that have NOT yet been accepted
  const candidates = words.filter((w) => {
    if (isExcludedFromConveyor(w)) return false;
    if (!allowPattern && isPatternWord(w)) return false;
    const p = progress[w.id] || progress[String(w.id)];
    if (favSet.has(String(w.id))) return false;
    if (p && isWordMastered(p)) return false;
    return !p || p.roundCardsDone !== true;
  });

  // Sort candidate intake strictly by Zipf frequency descending (most frequent first)
  candidates.sort((a, b) => (Number(b.zipf) || 0) - (Number(a.zipf) || 0));

  return candidates;
}

function prepareTrainingBatch(categoryWords, userProgress, favorites = [], pickedWords = []) {
  if (!categoryWords || categoryWords.length === 0) return [];

  const favSet = new Set((favorites || []).map(String));
  const allowPattern = categoryWords.every((w) => isPatternWord(w));

  // 1. Gather up to 5 base words (ONLY NEW / UNMASTERED words, NEVER Favorites!):
  let baseWords = [];
  if (Array.isArray(pickedWords) && pickedWords.length > 0) {
    baseWords = pickedWords.slice(0, 5);
  } else {
    // Filter out any word that is in favorites or already mastered
    const candidateNewWords = categoryWords.filter((w) => {
      if (isExcludedFromConveyor(w)) return false;
      if (!allowPattern && isPatternWord(w)) return false;
      const p = userProgress[w.id] || userProgress[String(w.id)];
      return !favSet.has(String(w.id)) && (!p || !isWordMastered(p));
    });

    // Split candidate new words into those with pending round cards vs unstarted
    const pendingInRound = candidateNewWords.filter((w) => {
      const p = userProgress[w.id] || userProgress[String(w.id)];
      return p && p.roundCardsDone;
    });

    const unstarted = candidateNewWords.filter((w) => {
      const p = userProgress[w.id] || userProgress[String(w.id)];
      return !p || !p.seenInCards;
    });
    unstarted.sort((a, b) => (Number(b.zipf) || 0) - (Number(a.zipf) || 0));

    // Combine to form baseWords (up to 5)
    const baseWordsSet = new Set();
    for (const w of [...pendingInRound, ...unstarted]) {
      if (baseWords.length >= 5) break;
      const idStr = String(w.id);
      if (!baseWordsSet.has(idStr)) {
        baseWordsSet.add(idStr);
        baseWords.push(w);
      }
    }

    // If still empty (e.g. all non-favorite words are mastered), fallback to any unmastered words
    if (baseWords.length === 0) {
      const remainingUnmastered = candidateNewWords.slice(0, 5);
      baseWords.push(...remainingUnmastered);
    }
  }

  if (baseWords.length === 0) {
    return [];
  }

  const baseIds = new Set(baseWords.map((w) => String(w.id)));

  // Word pool for review words (favorites and mastered):
  // STRICTLY within categoryWords! Words from other categories must NEVER be mixed into the conveyor.
  const reviewWordPool = categoryWords.filter((w) => !isExcludedFromConveyor(w) && (allowPattern || !isPatternWord(w)));

  // 2. Pick up to 3 oldest Favorites (LRU by lastReviewedAt / lastPracticed ascending)
  let injectedFavs = [];
  if (favorites && favorites.length > 0) {
    const candidateFavs = reviewWordPool.filter((w) => {
      return favSet.has(String(w.id)) && !baseIds.has(String(w.id));
    });
    candidateFavs.sort((a, b) => {
      const pA = userProgress[a.id] || userProgress[String(a.id)];
      const pB = userProgress[b.id] || userProgress[String(b.id)];
      const tA = pA ? (pA.lastReviewedAt || pA.lastPracticed || 0) : 0;
      const tB = pB ? (pB.lastReviewedAt || pB.lastPracticed || 0) : 0;
      return tA - tB;
    });
    injectedFavs = candidateFavs.slice(0, 3);
  }

  const combinedIds = new Set([...baseIds, ...injectedFavs.map((w) => String(w.id))]);

  // 3. Pick oldest Mastered words (LRU by lastReviewedAt / lastPracticed / masteredAt ascending)
  // Quota: 2 words + shortfall from favorites if favorites < 3 (total review words up to 5)
  const neededMastered = Math.max(0, 5 - injectedFavs.length);
  let injectedMastered = [];
  if (neededMastered > 0) {
    const candidateMastered = reviewWordPool.filter((w) => {
      const p = userProgress[w.id] || userProgress[String(w.id)];
      return p && isWordMastered(p) && !combinedIds.has(String(w.id));
    });
    candidateMastered.sort((a, b) => {
      const pA = userProgress[a.id] || userProgress[String(a.id)];
      const pB = userProgress[b.id] || userProgress[String(b.id)];
      const tA = pA ? (pA.lastReviewedAt || pA.lastPracticed || pA.masteredAt || 0) : 0;
      const tB = pB ? (pB.lastReviewedAt || pB.lastPracticed || pB.masteredAt || 0) : 0;
      return tA - tB;
    });
    injectedMastered = candidateMastered.slice(0, neededMastered);
  }

  const bonusWords = [...injectedFavs, ...injectedMastered];

  // Up to 10 words in conveyor: up to 5 base (new words) + up to 5 review (3 favs + 2 mastered)
  return [...baseWords, ...bonusWords].slice(0, 10);
}

function getCategoryBatchKey(categoryWords) {
  if (Array.isArray(categoryWords) && categoryWords.length > 0 && categoryWords[0] && categoryWords[0].category) {
    return String(categoryWords[0].category).trim().toLowerCase().replace(/[^a-z0-9_]+/gi, '_');
  }
  return 'default';
}

function getActiveConveyorBatch(categoryWords, userProgress, favorites = []) {
  if (!Array.isArray(categoryWords) || categoryWords.length === 0) {
    return [];
  }
  const userId = getEffectiveUserId();
  const catKey = getCategoryBatchKey(categoryWords);
  const storageKey = `conveyor_batch_${userId}_${catKey}`;
  const raw = localStorage.getItem(storageKey);
  let batchIds = [];
  try {
    batchIds = raw ? JSON.parse(raw) : [];
  } catch (e) {
    batchIds = [];
  }

  // Index ONLY category words - never resolve words outside the active category
  const wordMap = new Map();
  categoryWords.forEach((w) => wordMap.set(String(w.id), w));

  if (Array.isArray(batchIds) && batchIds.length > 0) {
    const resolved = batchIds.map((id) => wordMap.get(String(id))).filter(Boolean);
    
    // Check if the resolved batch still has uncompleted words in this round
    const hasActiveWords = resolved.some((w) => {
      const p = userProgress[w.id] || userProgress[String(w.id)];
      if (!p) return true; // not even opened in cards
      if (!p.roundCardsDone) return true; // needs cards
      if (isWordMastered(p)) {
        return !p.roundTestDone;
      }
      return !p.roundTestDone && ((p.inputCorrect || 0) < 1 || p.needsTestRepeat);
    });

    if (hasActiveWords && resolved.length > 0) {
      return resolved;
    } else {
      clearActiveConveyorBatch(categoryWords);
    }
  }

  const freshBatch = prepareTrainingBatch(categoryWords, userProgress, favorites);
  if (freshBatch.length > 0) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(freshBatch.map((w) => String(w.id))));
    } catch (e) {}
  }
  return freshBatch;
}

function clearActiveConveyorBatch(categoryWordsOrKey = null, preserveProgress = false) {
  const userId = getEffectiveUserId();
  try {
    // 1. Remove legacy un-scoped batch key
    localStorage.removeItem(`conveyor_batch_${userId}`);

    // 2. Remove category-specific key or all category conveyor keys
    if (typeof categoryWordsOrKey === 'string') {
      localStorage.removeItem(`conveyor_batch_${userId}_${categoryWordsOrKey}`);
    } else if (Array.isArray(categoryWordsOrKey)) {
      const catKey = getCategoryBatchKey(categoryWordsOrKey);
      localStorage.removeItem(`conveyor_batch_${userId}_${catKey}`);
    } else {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k && k.startsWith(`conveyor_batch_${userId}`)) {
          localStorage.removeItem(k);
        }
      }
    }

    if (preserveProgress) {
      return;
    }

    // 3. Clear round flags in user progress
    const key = `progress_${userId}`;
    const local = JSON.parse(localStorage.getItem(key) || '{}');
    let changed = false;
    const targetIds = Array.isArray(categoryWordsOrKey)
      ? new Set(categoryWordsOrKey.map((w) => String(w.id)))
      : null;

    Object.entries(local).forEach(([id, p]) => {
      if (targetIds && !targetIds.has(String(id))) return;
      if (p.roundCardsDone || p.roundQuizDone || p.roundPairsDone || p.roundTestDone || p.roundBlocksDone || p.roundInputMistakes) {
        delete p.roundCardsDone;
        delete p.roundQuizDone;
        delete p.roundPairsDone;
        delete p.roundTestDone;
        delete p.roundBlocksDone;
        delete p.roundQuizMistakes;
        delete p.roundPairsMistakes;
        delete p.roundInputMistakes;
        changed = true;
      }
    });
    if (changed) {
      localStorage.setItem(key, JSON.stringify(local));
    }
  } catch (e) {}
}

function getQueueForQuiz(words, progress, favorites = null) {
  const favs = favorites !== null ? favorites : (typeof getUserFavorites === 'function' ? getUserFavorites() : []);
  const batch = getActiveConveyorBatch(words, progress, favs);
  if (!batch || batch.length === 0) return [];
  const favSet = new Set((favs || []).map(String));

  return batch.filter((w) => {
    const p = progress[w.id] || progress[String(w.id)];
    const isFav = favSet.has(String(w.id));
    const isMastered = p && isWordMastered(p);

    // Review words (Favorites and Mastered) connect directly into Quiz:
    if (isFav || isMastered) {
      return p ? p.roundQuizDone !== true : true;
    }

    if (!p) return false;
    // New words must have completed Cards first
    if (p.roundCardsDone !== true) return false;
    return (p.quizCorrect || 0) < 4 && p.roundQuizDone !== true;
  });
}

function getQueueForPairs(words, progress, favorites = null) {
  const favs = favorites !== null ? favorites : (typeof getUserFavorites === 'function' ? getUserFavorites() : []);
  const batch = getActiveConveyorBatch(words, progress, favs);
  if (!batch || batch.length === 0) return [];
  const favSet = new Set((favs || []).map(String));

  return batch.filter((w) => {
    const p = progress[w.id] || progress[String(w.id)];
    if (!p) return false;
    const isFav = favSet.has(String(w.id));
    const isMastered = isWordMastered(p);

    if (isFav || isMastered) {
      return p.roundQuizDone === true && p.roundPairsDone !== true;
    }

    // New words must have completed Cards first
    if (p.roundCardsDone !== true) return false;
    return (p.quizCorrect || 0) >= 4 && (p.pairsCorrect || 0) < 1 && p.roundPairsDone !== true;
  });
}

function getQueueForTest(words, progress, favorites = null) {
  const favs = favorites !== null ? favorites : (typeof getUserFavorites === 'function' ? getUserFavorites() : []);
  const batch = getActiveConveyorBatch(words, progress, favs);
  if (!batch || batch.length === 0) return [];
  const favSet = new Set((favs || []).map(String));

  return batch.filter((w) => {
    const p = progress[w.id] || progress[String(w.id)];
    if (!p) return false;
    const isFav = favSet.has(String(w.id));
    const isMastered = isWordMastered(p);

    if (isFav || isMastered) {
      return p.roundPairsDone === true && p.roundTestDone !== true;
    }

    return Boolean(
      p.roundCardsDone === true &&
      (p.pairsCorrect || 0) >= 1 &&
      ((p.inputCorrect || 0) < 1 || p.needsTestRepeat === true) &&
      p.roundTestDone !== true
    );
  });
}

function isWordProblematicForBlocks(word, prog) {
  if (!word || !prog) return false;
  if (prog.roundBlocksDone === true) return false;
  if (isWordMastered(prog)) return false;
  const hadRoundMistake = (prog.roundQuizMistakes && prog.roundQuizMistakes > 0) ||
                          (prog.roundPairsMistakes && prog.roundPairsMistakes > 0) ||
                          (prog.roundInputMistakes && prog.roundInputMistakes > 0);
  const hadGeneralMistake = (prog.quizMistakes && prog.quizMistakes > 0) ||
                            (prog.pairsMistakes && prog.pairsMistakes > 0) ||
                            (prog.inputMistakes && prog.inputMistakes > 0);
  const hadAnyMistakeInCurrentProgress = Boolean(
    prog.error && prog.error > 0 &&
    ((prog.quizCorrect && prog.quizCorrect > 0) ||
     (prog.pairsCorrect && prog.pairsCorrect > 0) ||
     (prog.inputCorrect && prog.inputCorrect > 0) ||
     prog.needsTestRepeat === true)
  );
  return Boolean(hadRoundMistake || hadGeneralMistake || hadAnyMistakeInCurrentProgress);
}

async function getUserStats(customWords = null) {
  const userId = getEffectiveUserId();
  const localProg = getUserProgress();

  let wordsList = customWords;
  if (!wordsList || wordsList.length === 0) {
    if (cachedWordsList && cachedWordsList.length > 0) {
      wordsList = cachedWordsList;
    } else {
      const allWordsRes = await getWords();
      wordsList = allWordsRes.data || MOCK_WORDS;
    }
  }

  let masteredCount = 0;
  let learningCount = 0;
  let totalAttempted = 0;
  let correct = 0;
  let errors = 0;

  const categoryMap = {};

  const normalizeStatsCategory = (rawCat, level) => {
    const c = String(rawCat || '').toLowerCase().trim();
    if (c.includes('irregular')) return 'Irregular verbs';
    if (c.includes('pattern')) return 'Pattern';
    if (c.includes('advanced') || String(level || '').toLowerCase().includes('advanced')) return 'Advanced';
    if (c.includes('intermediate') || String(level || '').toLowerCase().includes('intermediate')) return 'Intermediate';
    return 'Elementary';
  };

  wordsList.forEach((w) => {
    const cat = normalizeStatsCategory(w.category, w.level);
    if (!categoryMap[cat]) {
      categoryMap[cat] = { total: 0, learned: 0 };
    }
    categoryMap[cat].total += 1;
    const prog = localProg[w.id] || localProg[String(w.id)];
    if (isWordMastered(prog)) {
      categoryMap[cat].learned += 1;
    }
  });

  Object.entries(localProg).forEach(([wordId, prog]) => {
    correct += prog.correct || 0;
    errors += prog.error || 0;
    if (isWordMastered(prog)) {
      masteredCount += 1;
    } else if (isWordLearning(prog)) {
      learningCount += 1;
    }
    totalAttempted += 1;
  });

  const accuracy = correct + errors > 0 ? Math.round((correct / (correct + errors)) * 100) : 0;

  const getCategoryOrderIndex = (catName) => {
    const clean = String(catName || '').toLowerCase().trim();
    if (clean.includes('elementary')) return 0;
    if (clean.includes('irregular')) return 1;
    if (clean.includes('pattern')) return 2;
    if (clean.includes('intermediate')) return 3;
    if (clean.includes('advanced')) return 4;
    return 999;
  };

  const categoryBreakdown = Object.entries(categoryMap)
    .map(([category, stats]) => ({
      category,
      total: stats.total,
      learned: stats.learned,
    }))
    .sort((a, b) => {
      const diff = getCategoryOrderIndex(a.category) - getCategoryOrderIndex(b.category);
      if (diff !== 0) return diff;
      return a.category.localeCompare(b.category);
    });

  // Clean any old legacy stats cache to prevent cross-device deviation
  try {
    localStorage.removeItem('myduo_cached_cloud_stats');
  } catch (e) {}

  // Word of the Day: show instantly from date-hash (zero delay).
  // Fire background fetch; caller receives the promise to patch only the WOTD block when ready.
  const wordOfTheDay = getGlobalWordOfTheDay(wordsList, null);

  const wotdBackgroundPromise = Promise.resolve(null);

  const streakDays = calculateUserStreak(userId, localProg);

  return {
    totalWords: wordsList.length,
    masteredCount,
    learningCount,
    totalAttempted,
    totalAnswers: correct + errors,
    correctAnswers: correct,
    accuracy,
    streakDays,
    categoryBreakdown,
    wordOfTheDay,
    wordsList,               // needed for background WOTD patch
    wotdBackgroundPromise,   // resolves to real cloudWordOfTheDayId (or null)
  };
}

async function getUserSettings() {
  const userId = getEffectiveUserId();
  const key = `settings_${userId}`;
  const saved = localStorage.getItem(key);
  const activeLang = getInterfaceLanguage();
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (parsed.dailyGoal === 20 || !parsed.dailyGoal) {
        parsed.dailyGoal = 10;
      }
      return {
        userId,
        dailyGoal: 10,
        theme: 'light',
        level: 'Elementary',
        category: 'Elementary',
        preferredMethod: 'cards',
        ...parsed,
        interfaceLang: activeLang,
      };
    } catch (e) {}
  }
  return {
    userId,
    dailyGoal: 10,
    theme: 'light',
    level: 'Elementary',
    category: 'Elementary',
    preferredMethod: 'cards',
    interfaceLang: activeLang,
  };
}

async function saveUserSettings(settings) {
  const userId = getEffectiveUserId();
  const cat = (settings.category && settings.category !== 'All' && settings.category !== 'Все категории')
    ? settings.category
    : 'Elementary';

  // Primary source of truth for language is active selection in localStorage or explicit override
  const activeLocalLang = localStorage.getItem('myduo_interface_lang');
  let currentLang = (settings && settings.interfaceLang && settings.interfaceLang !== 'undefined')
    ? settings.interfaceLang
    : (activeLocalLang || getInterfaceLanguage());
  localStorage.setItem('myduo_interface_lang', currentLang);

  const currentTheme = localStorage.getItem('myduo_theme') || 'light';
  const currentAccent = localStorage.getItem('myduo_voice_accent') || 'us';
  const currentSfx = localStorage.getItem('myduo_sfx_muted') === 'true';

  // Collect downloaded category audio flags
  const downloadedCats = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('myduo_cat_downloaded_') && localStorage.getItem(k) === 'true') {
        const parts = k.split('_');
        const catName = parts.slice(4).join('_');
        if (catName && !downloadedCats.includes(catName)) {
          downloadedCats.push(catName);
        }
      }
    }
  } catch (e) {}

  const payload = {
    dailyGoal: 10,
    theme: currentTheme,
    voiceAccent: currentAccent,
    sfxMuted: currentSfx,
    downloadedCategories: downloadedCats,
    ...settings,
    interfaceLang: currentLang,
    preferredMethod: settings.preferredMethod || 'cards',
    category: cat,
    level: cat,
    userId,
  };

  const key = `settings_${userId}`;
  localStorage.setItem(key, JSON.stringify(payload));
  if (payload.theme) localStorage.setItem('myduo_theme', payload.theme);
  if (payload.interfaceLang) localStorage.setItem('myduo_interface_lang', payload.interfaceLang);
  if (payload.voiceAccent) localStorage.setItem('myduo_voice_accent', payload.voiceAccent);
  if (typeof payload.sfxMuted !== 'undefined') localStorage.setItem('myduo_sfx_muted', String(payload.sfxMuted));

  // Sync to Cloud Firestore
  try {
    saveUserSettingsFirestore(userId, payload).catch(() => {});
    const user = getCurrentUser();
    if (user?.firebaseUid && user.firebaseUid !== userId) {
      saveUserSettingsFirestore(user.firebaseUid, payload).catch(() => {});
    }
  } catch (e) {}

  pushUserDataToCloud(userId);
  return payload;
}

function resetWordsProgressForPractice(words) {
  const userId = getEffectiveUserId();
  const progressKey = `progress_${userId}`;
  const localProg = JSON.parse(localStorage.getItem(progressKey) || '{}');
  if (Array.isArray(words)) {
    words.forEach((w) => {
      const id = w.id || w;
      localProg[id] = {
        ...(localProg[id] || {}),
        seenInCards: true,
        quizCorrect: 4,
        pairsCorrect: 0,
        inputCorrect: 0,
        mastered: false,
      };
    });
  }
  localStorage.setItem(progressKey, JSON.stringify(localProg));
  return localProg;
}

// Baseline snapshot of words most frequently added to Favorites by real players in Firestore
// (id -> number of distinct real players who favorited the word).
// Updated dynamically once per 24h in the background via fetchTopFavoritedWordsFirestore().
const REAL_PLAYERS_TOP_FAVORITE_COUNTS = {
  '5': 19, '15': 17, '10': 14, '18': 14, '19': 14, '60': 14, '93': 13, '4': 11, '22': 11,
  '3': 10, '51': 10, '97': 10, '27': 9, '36': 9, '8': 8, '45': 8, '48': 8, '96': 8,
  '44': 7, '76': 7, '34': 6, '42': 6, '43': 6, '59': 6, '61': 6, '68': 6, '110': 6,
  '127': 6, '137': 6, '40': 5, '41': 5, '52': 5, '77': 5, '79': 5, '82': 5, '99': 5,
  '100': 5, '138': 5, '158': 5, '185': 5, '46': 4, '53': 4, '57': 4, '72': 4, '90': 4,
  '105': 4, '108': 4, '139': 4, '154': 4, '254': 4, '520': 4, '32': 3, '35': 3, '37': 3,
  '54': 3, '63': 3, '66': 3, '78': 3, '102': 3, '104': 3, '129': 3, '133': 3, '226': 3,
  '261': 3, '383': 3, '430': 3, '463': 3, '478': 3, '494': 3, '504': 3, '1370': 3,
  '1555': 3, '1834': 3, '2057': 3, '4542': 3, '4709': 3, '4810': 3, '4959': 3, '14': 2,
  '20': 2, '21': 2, '23': 2, '28': 2, '55': 2, '70': 2, '74': 2, '75': 2, '80': 2,
  '81': 2, '83': 2
};

// Range size of top-favorited words from which the Golden Card Word of the Day rotates daily
const WOTD_TOP_FAVORITES_RANGE = 60;
const WOTD_TOP_FAVORITES_CACHE_KEY = 'myduo_wotd_top_favorites_v1';

const WOTD_STOP_WORDS = new Set([
  'with', 'from', 'into', 'than', 'then', 'that', 'this', 'them', 'they',
  'over', 'some', 'such', 'what', 'when', 'were', 'have', 'been', 'will',
  'your', 'more', 'most', 'only', 'also', 'very', 'just', 'much', 'quite',
  'being', 'unless', 'neither', 'except', 'each', 'both', 'same', 'other',
  'another', 'between', 'through', 'during', 'before', 'after', 'above',
  'below', 'under', 'again', 'further', 'once', 'here', 'there', 'where',
  'why', 'how', 'all', 'any', 'few', 'own', 'too', 'can', 'should', 'now'
]);

function getMergedTopFavoriteCounts() {
  const merged = { ...REAL_PLAYERS_TOP_FAVORITE_COUNTS };
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(WOTD_TOP_FAVORITES_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.counts && typeof parsed.counts === 'object') {
          for (const [wid, cnt] of Object.entries(parsed.counts)) {
            const num = Number(cnt) || 0;
            if (num > 0) {
              merged[wid] = Math.max(merged[wid] || 0, num);
            }
          }
        }
      }
    }
  } catch (e) {}
  return merged;
}

function getGlobalWordOfTheDay(wordsList, cloudWordId = null) {
  if (!wordsList || wordsList.length === 0) return null;

  // 1. Filter quality words of the day:
  // - No patterns (category includes 'pattern')
  // - No irregular verbs (category includes 'irregular')
  // - No narrow IT / Idioms categories
  // - No words shorter than 4 letters or longer than 13 letters
  // - Exclude phrases with spaces/slashes and pure service/stop words
  const eligible = wordsList.filter((w) => {
    if (!w || isExcludedFromConveyor(w)) return false;
    const cat = String(w.category || '').toLowerCase().trim();
    if (cat.includes('pattern')) return false;
    if (cat.includes('irregular')) return false;
    if (cat.includes('it') || cat.includes('idiom')) return false;

    const text = String(w.word || '').trim();
    if (!text || text.includes(' ') || text.includes('/')) return false;

    const cleanLetters = text.replace(/[^a-zA-Z]/g, '');
    if (cleanLetters.length < 4 || cleanLetters.length > 13) return false;
    if (text.length < 4 || text.length > 13) return false;

    const lower = text.toLowerCase();
    if (WOTD_STOP_WORDS.has(lower)) return false;
    return true;
  });

  const basePool = eligible.length > 0 ? eligible : wordsList;

  // 2. Select the top range (Top 60) of words most frequently added to Favorites by real players
  const favCounts = getMergedTopFavoriteCounts();
  const favoritedCandidates = basePool
    .filter((w) => (favCounts[String(w.id)] || 0) > 0)
    .sort((a, b) => {
      const cntDiff = (favCounts[String(b.id)] || 0) - (favCounts[String(a.id)] || 0);
      if (cntDiff !== 0) return cntDiff;
      return (Number(a.id) || 0) - (Number(b.id) || 0);
    })
    .slice(0, WOTD_TOP_FAVORITES_RANGE);

  const activePool = favoritedCandidates.length > 0 ? favoritedCandidates : basePool;

  // 3. Sort active top-favorites pool by ID ascending, then build a deterministic shuffled cycle
  //    so that consecutive UTC days step through the entire top-favorites range without repeats
  //    and never get stuck on a single word.
  const sorted = [...activePool].sort((a, b) => {
    const idA = Number(a.id) || 0;
    const idB = Number(b.id) || 0;
    if (idA !== idB) return idA - idB;
    return String(a.word || '').localeCompare(String(b.word || ''));
  });

  const cycle = [...sorted];
  let seed = 2166136261;
  for (let i = cycle.length - 1; i > 0; i--) {
    seed ^= (Number(cycle[i].id) || i) + i * 16777619;
    seed = Math.imul(seed, 16777619) >>> 0;
    const j = seed % (i + 1);
    const tmp = cycle[i];
    cycle[i] = cycle[j];
    cycle[j] = tmp;
  }

  // 4. Standardized UTC calendar day number (increments by +1 every 24h at 00:00 UTC)
  const now = new Date();
  const utcMidnightMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const utcDayNumber = Math.floor(utcMidnightMs / 86400000);

  const idx = Math.abs(utcDayNumber) % cycle.length;
  return cycle[idx];
}

async function transcribeAudio(audioBlob, mimeType, expectedWord) {
  if (!audioBlob) {
    return {
      transcribed: '',
      isCorrect: false,
      score: null,
      feedback: '',
      timings: { totalClientMs: 0 },
    };
  }

  return new Promise((resolve) => {
    const t0 = Date.now();
    const reader = new FileReader();
    reader.onloadend = async () => {
      try {
        const base64Data = (reader.result || '').split(',')[1];
        if (!base64Data) {
          return resolve({
            transcribed: '',
            isCorrect: false,
            score: null,
            feedback: '',
            timings: { totalClientMs: Date.now() - t0 },
          });
        }

        const idToken = getAuthToken() || '';
        const response = await fetch(`${GAS_SCANNER_URL}?route=transcribe`, {
          method: 'POST',
          headers: {
            'Content-Type': 'text/plain;charset=utf-8',
          },
          body: JSON.stringify({
            action: 'transcribe',
            audioBase64: base64Data,
            mimeType: mimeType || 'audio/webm',
            expectedWord: expectedWord || '',
            idToken,
          }),
        });
        const json = await response.json();
        const data = json && json.data ? json.data : json;
        if (data && typeof data === 'object') {
          if (!data.timings) data.timings = {};
          data.timings.totalClientMs = Date.now() - t0;
        }
        resolve(data);
      } catch (err) {
        console.warn('Backend transcribeAudio error:', err);
        resolve({
          transcribed: '',
          isCorrect: false,
          score: null,
          feedback: '',
          timings: { totalClientMs: Date.now() - t0 },
        });
      }
    };
    reader.onerror = () => {
      resolve({
        transcribed: '',
        isCorrect: false,
        score: null,
        feedback: '',
        timings: { totalClientMs: Date.now() - t0 },
      });
    };
    reader.readAsDataURL(audioBlob);
  });
}

async function transcribePingAudio(audioBlob, mimeType, expectedWord) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const reader = new FileReader();
    reader.onloadend = async () => {
      try {
        const base64Data = (reader.result || '').split(',')[1];
        const idToken = getAuthToken() || '';
        const response = await fetch(`${GAS_SCANNER_URL}?route=transcribeping`, {
          method: 'POST',
          headers: {
            'Content-Type': 'text/plain;charset=utf-8',
          },
          body: JSON.stringify({
            action: 'transcribePing',
            audioBase64: base64Data || '',
            mimeType: mimeType || 'audio/webm',
            expectedWord: expectedWord || '',
            idToken,
          }),
        });
        const json = await response.json();
        const data = json && json.data ? json.data : json;
        if (data && typeof data === 'object') {
          data.totalClientMs = Date.now() - t0;
        }
        resolve(data);
      } catch (err) {
        resolve({
          success: false,
          error: err.message,
          totalClientMs: Date.now() - t0,
        });
      }
    };
    reader.onerror = () => {
      resolve({
        success: false,
        error: 'FileReader error',
        totalClientMs: Date.now() - t0,
      });
    };
    reader.readAsDataURL(audioBlob);
  });
}

let _wotdFavoritesSyncInFlight = false;

async function getCloudWordOfTheDayId(userId) {
  try {
    if (typeof localStorage !== 'undefined' && !_wotdFavoritesSyncInFlight) {
      const now = new Date();
      const todayUtc = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-${String(now.getUTCDate()).padStart(2, '0')}`;
      let needsSync = true;
      try {
        const raw = localStorage.getItem(WOTD_TOP_FAVORITES_CACHE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.dateUtc === todayUtc && parsed.counts) {
            needsSync = false;
          }
        }
      } catch (e) {}

      if (needsSync && typeof fetchTopFavoritedWordsFirestore === 'function') {
        _wotdFavoritesSyncInFlight = true;
        Promise.resolve()
          .then(() => fetchTopFavoritedWordsFirestore(45))
          .then((cloudCounts) => {
            if (cloudCounts && typeof cloudCounts === 'object' && Object.keys(cloudCounts).length > 0) {
              const merged = { ...REAL_PLAYERS_TOP_FAVORITE_COUNTS };
              for (const [wid, cnt] of Object.entries(cloudCounts)) {
                const num = Number(cnt) || 0;
                if (num > 0) {
                  merged[wid] = Math.max(merged[wid] || 0, num);
                }
              }
              try {
                localStorage.setItem(
                  WOTD_TOP_FAVORITES_CACHE_KEY,
                  JSON.stringify({
                    dateUtc: todayUtc,
                    updatedAt: Date.now(),
                    counts: merged,
                  })
                );
              } catch (e) {}
            }
          })
          .catch(() => {})
          .finally(() => {
            _wotdFavoritesSyncInFlight = false;
          });
      }
    }
  } catch (e) {}
  return null;
}

// Safe weekly cleanup helper (preserves valid XP)
function runWeeklyXpCleanup() {
  // No-op: preserves legitimate user weekly XP and prevents destructive resets
}

// ----------------- FIRESTORE SESSION & USAGE TRACKING -----------------

let _sessionGeoCache = null;
let _sessionHeartbeatTimer = null;
let _lastHiddenTimestamp = 0;

async function fetchGeoLocation() {
  if (_sessionGeoCache) return _sessionGeoCache;
  try {
    const cached = localStorage.getItem('myduo_cached_geo');
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Date.now() - (parsed.timestamp || 0) < 86400000) { // 24h cache
        _sessionGeoCache = parsed.data;
        return _sessionGeoCache;
      }
    }
  } catch (e) {}

  try {
    const geoRes = await fetch('https://ipapi.co/json/').then((r) => r.json());
    if (geoRes) {
      let location = 'Unknown Location';
      const country = geoRes.country_name || '';
      const city = geoRes.city || '';
      if (country || city) {
        location = [country, city].filter(Boolean).join(', ');
      }
      _sessionGeoCache = {
        location,
        ipAddress: geoRes.ip || '',
        country: geoRes.country_name || '',
        city: geoRes.city || ''
      };
      localStorage.setItem('myduo_cached_geo', JSON.stringify({
        timestamp: Date.now(),
        data: _sessionGeoCache
      }));
      return _sessionGeoCache;
    }
  } catch (err) {
    console.warn('Silent geolocation fetch failed:', err);
  }
  return { location: 'Unknown Location', ipAddress: '', country: '', city: '' };
}

function getAttributionData() {
  let attribution = {
    utm_source: '',
    utm_medium: '',
    utm_campaign: '',
    utm_content: '',
    utm_term: '',
    gclid: '',
    fbclid: '',
    referrer: (typeof document !== 'undefined' && document.referrer) || '',
    firstSeenAt: Date.now(),
  };

  try {
    const saved = localStorage.getItem('myduo_attribution');
    if (saved) {
      attribution = { ...attribution, ...JSON.parse(saved) };
    }

    if (typeof window !== 'undefined' && window.location && window.location.search) {
      const params = new URLSearchParams(window.location.search);
      const utm_source = params.get('utm_source') || params.get('source') || '';
      const utm_medium = params.get('utm_medium') || params.get('medium') || '';
      const utm_campaign = params.get('utm_campaign') || params.get('campaign') || '';
      const utm_content = params.get('utm_content') || params.get('content') || '';
      const utm_term = params.get('utm_term') || params.get('term') || '';
      const gclid = params.get('gclid') || '';
      const fbclid = params.get('fbclid') || '';

      if (utm_source || utm_campaign || gclid || fbclid || utm_medium) {
        attribution = {
          ...attribution,
          utm_source: utm_source || attribution.utm_source,
          utm_medium: utm_medium || attribution.utm_medium,
          utm_campaign: utm_campaign || attribution.utm_campaign,
          utm_content: utm_content || attribution.utm_content,
          utm_term: utm_term || attribution.utm_term,
          gclid: gclid || attribution.gclid,
          fbclid: fbclid || attribution.fbclid,
          referrer: (typeof document !== 'undefined' && document.referrer) || attribution.referrer,
        };
        localStorage.setItem('myduo_attribution', JSON.stringify(attribution));
      }
    } else if (!saved) {
      localStorage.setItem('myduo_attribution', JSON.stringify(attribution));
    }
  } catch (e) {}

  return attribution;
}

function getClientEnvironmentMetrics() {
  let deviceType = 'Desktop';
  const ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
  if (/Mobi|Android|iPhone|iPad|iPod/i.test(ua)) {
    if (/Tablet|iPad/i.test(ua)) {
      deviceType = 'Tablet';
    } else {
      deviceType = 'Mobile';
    }
  }

  let os = 'Unknown OS';
  if (/Android/i.test(ua)) os = 'Android';
  else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (ua.indexOf('Win') !== -1) os = 'Windows';
  else if (ua.indexOf('Mac') !== -1) os = 'macOS';
  else if (ua.indexOf('Linux') !== -1) os = 'Linux';
  else if (ua.indexOf('X11') !== -1) os = 'UNIX';

  let browser = 'Unknown Browser';
  if (ua.indexOf('Chrome') !== -1 && ua.indexOf('Chromium') === -1 && ua.indexOf('Edg') === -1) browser = 'Chrome';
  else if (ua.indexOf('Safari') !== -1 && ua.indexOf('Chrome') === -1) browser = 'Safari';
  else if (ua.indexOf('Firefox') !== -1) browser = 'Firefox';
  else if (ua.indexOf('Edg') !== -1) browser = 'Edge';
  else if (ua.indexOf('OPR') !== -1 || ua.indexOf('Opera') !== -1) browser = 'Opera';

  const language = (typeof navigator !== 'undefined' && (navigator.language || (navigator.languages && navigator.languages[0]))) || 'ru';
  const timezone = (typeof Intl !== 'undefined' && Intl.DateTimeFormat().resolvedOptions().timeZone) || 'UTC';
  const resolution = (typeof window !== 'undefined' && window.screen) ? `${window.screen.width}x${window.screen.height}` : '0x0';
  const rawReferrer = (typeof document !== 'undefined' && document.referrer) || '';
  const cores = (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) ? `${navigator.hardwareConcurrency} cores` : '';
  const ram = (typeof navigator !== 'undefined' && navigator.deviceMemory) ? `${navigator.deviceMemory} GB` : '';

  const isNative = typeof window !== 'undefined' && !!(window.Capacitor?.isNativePlatform?.());
  const isPwa = typeof window !== 'undefined' && ((window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || (window.navigator && window.navigator.standalone === true));
  const appMode = isNative ? 'Android App (Capacitor)' : (isPwa ? 'PWA (App)' : 'Browser Tab');
  const platform = isNative ? 'android' : 'web';

  const attr = getAttributionData();

  return {
    deviceType,
    os,
    browser,
    language,
    timezone,
    resolution,
    referrer: attr.referrer || rawReferrer || 'direct',
    utmSource: attr.utm_source || 'organic',
    utmMedium: attr.utm_medium || '',
    utmCampaign: attr.utm_campaign || 'direct',
    utmContent: attr.utm_content || '',
    utmTerm: attr.utm_term || '',
    gclid: attr.gclid || '',
    fbclid: attr.fbclid || '',
    cores,
    ram,
    appMode,
    platform
  };
}

function getWordsStudiedCount(userId) {
  try {
    const raw = localStorage.getItem(`progress_${userId}`);
    if (!raw) return 0;
    const progress = JSON.parse(raw);
    let count = 0;
    for (const id of Object.keys(progress)) {
      const p = progress[id];
      if (p && (p.stage > 0 || p.timesPracticed > 0 || p.correctCount > 0 || p.masteredAt)) {
        count++;
      }
    }
    return count;
  } catch (e) {
    return 0;
  }
}

function ensureActiveSession(userId) {
  if (typeof window === 'undefined') return;
  const now = Date.now();

  if (!window._appSessionId || window._sessionUserId !== userId) {
    window._sessionUserId = userId;
    window._appSessionStartTime = now;
    window._sessionLastTick = now;
    window._sessionAccumulatedSeconds = 0;
    window._appSessionId = `sess_${userId}_${now}`;

    // Increment total user session count
    const sessCountKey = `myduo_session_count_${userId}`;
    const totalSessions = Number(localStorage.getItem(sessCountKey) || 0) + 1;
    localStorage.setItem(sessCountKey, String(totalSessions));
  }
}

function tickSessionActiveTime() {
  if (typeof window === 'undefined') return 0;
  const now = Date.now();
  const lastTick = window._sessionLastTick || now;
  window._sessionLastTick = now;

  // Only accumulate if document was visible or small interval (< 120s)
  const deltaMs = now - lastTick;
  if (deltaMs > 0 && deltaMs < 120000) {
    const deltaSec = Math.round(deltaMs / 1000);
    window._sessionAccumulatedSeconds = (window._sessionAccumulatedSeconds || 0) + deltaSec;

    // Increment persistent total usage time for this user
    const userId = window._sessionUserId || getEffectiveUserId();
    const totalTimeKey = `myduo_total_usage_seconds_${userId}`;
    const currentTotal = Number(localStorage.getItem(totalTimeKey) || 0) + deltaSec;
    localStorage.setItem(totalTimeKey, String(currentTotal));
  }
  return window._sessionAccumulatedSeconds || 0;
}

let _lastSessionSummarySentAt = 0;
let _lastSessionSummaryClosingAt = 0;
const SESSION_SUMMARY_ACTIVE_THROTTLE_MS = 180000; // 3 minutes between active updates
const SESSION_SUMMARY_CLOSING_DEDUPE_MS = 15000; // 15s dedupe for visibilitychange + pagehide + beforeunload bursts

async function sendUserAnalytics(isClosing = false, customStatus = null) {
  const currentUser = getCurrentUser();
  if (!currentUser || !currentUser.email || !currentUser.id || String(currentUser.id).startsWith('guest')) {
    return;
  }
  const currentUserId = currentUser.id;
  ensureActiveSession(currentUserId);
  tickSessionActiveTime();

  const now = Date.now();
  if (isClosing) {
    if (now - _lastSessionSummaryClosingAt < SESSION_SUMMARY_CLOSING_DEDUPE_MS) return;
    _lastSessionSummaryClosingAt = now;
  } else {
    if (now - _lastSessionSummarySentAt < SESSION_SUMMARY_ACTIVE_THROTTLE_MS) return;
  }
  _lastSessionSummarySentAt = now;

  const sessionStartTime = window._appSessionStartTime || now;
  const sessionId = window._appSessionId || `sess_${currentUserId}_${now}`;
  const durationSec = Math.max(1, window._sessionAccumulatedSeconds || Math.round((now - sessionStartTime) / 1000));

  const totalTimeKey = `myduo_total_usage_seconds_${currentUserId}`;
  const totalUserUsageSeconds = Number(localStorage.getItem(totalTimeKey) || durationSec);
  const sessCountKey = `myduo_session_count_${currentUserId}`;
  const totalUserSessions = Number(localStorage.getItem(sessCountKey) || 1);

  try {
    // Detailed session telemetry is handled by Firebase Analytics / GA4 (analyticsService.js).
    // Keep only the lightweight aggregated usage summary on /users/{userId} (throttled) to avoid
    // unbounded /users/{userId}/sessions/* subcollection growth and quota burn.
    const attr = getAttributionData();
    updateUserSessionSummaryFirestore(currentUserId, {
      lastActiveAt: now,
      lastActiveIso: new Date(now).toISOString(),
      totalActiveSeconds: totalUserUsageSeconds,
      totalActiveMinutes: Number((totalUserUsageSeconds / 60).toFixed(2)),
      sessionCount: totalUserSessions,
      lastSessionId: sessionId,
      campaign: attr.utm_campaign || 'direct',
      source: attr.utm_source || 'organic',
      medium: attr.utm_medium || '',
      referrer: attr.referrer || 'direct',
      gclid: attr.gclid || '',
      fbclid: attr.fbclid || '',
    }, isClosing);
  } catch (e) {
    console.warn('Failed to save session analytics in Firestore:', e);
  }
}

let _analyticsDebounceTimer = null;
function sendUserAnalyticsDebounced(delay = 1000) {
  if (_analyticsDebounceTimer) clearTimeout(_analyticsDebounceTimer);
  _analyticsDebounceTimer = setTimeout(() => {
    sendUserAnalytics(false, 'active');
  }, delay);
}

function trackRoundCompleted(targetUserId) {
  try {
    const uid = targetUserId || getEffectiveUserId();
    const roundKey = `myduo_rounds_count_${uid}`;
    const current = Number(localStorage.getItem(roundKey) || 0) + 1;
    localStorage.setItem(roundKey, String(current));
    sendUserAnalyticsDebounced(500);
  } catch (e) {}
}

// Automatically trigger on page load & initialize session lifecycle
try {
  runWeeklyXpCleanup();
  if (typeof window !== 'undefined') {
    ensureActiveSession(getEffectiveUserId());
    sendUserAnalytics(false, 'active');

    // Heartbeat timer disabled: analytics sent on session events and round completions to conserve quota

    if (!window._sessionListenersInitialized) {
      window._sessionListenersInitialized = true;
      window._tabSwitchCount = 0;

      window.addEventListener('myduo:auth_changed', () => {
        // Finalize old session and start new user session
        sendUserAnalytics(true, 'completed');
        window._appSessionId = null;
        ensureActiveSession(getEffectiveUserId());
        sendUserAnalytics(false, 'active');
      });

      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          window._tabSwitchCount = (window._tabSwitchCount || 0) + 1;
          _lastHiddenTimestamp = Date.now();
          sendUserAnalytics(true, 'paused');
        } else {
          // If returning after > 5 minutes in background, start a fresh session
          if (_lastHiddenTimestamp && (Date.now() - _lastHiddenTimestamp > 300000)) {
            window._appSessionId = null;
            ensureActiveSession(getEffectiveUserId());
          } else {
            window._sessionLastTick = Date.now();
          }
          sendUserAnalytics(false, 'active');
        }
      });

      window.addEventListener('pagehide', () => {
        sendUserAnalytics(true, 'completed');
      });

      window.addEventListener('beforeunload', () => {
        sendUserAnalytics(true, 'completed');
      });
    }
  }
} catch (e) {}

async function addCustomWord({ word, translation, category, notes, backgroundSync = false }) {
  const cleanW = String(word || '').replace(/[\u00ad\u200b\ufeff]/g, '').trim();
  if (!isProActive() && isPatternText(cleanW)) {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
      window.dispatchEvent(new CustomEvent('eb:pro-paywall', { detail: { reason: 'custom_pattern' } }));
    }
    return { blocked: 'custom_pattern' };
  }
  let cleanTrans = String(translation || '').replace(/[\u00ad\u200b\ufeff]/g, '').trim();
  const isMultiWord = cleanW.split(/\s+/).filter(Boolean).length >= 2;
  const cleanCat = isMultiWord ? 'Pattern' : String(category || 'Общие').trim();
  const cleanNotes = String(notes || '').trim();

  let uiLang = 'en';
  try {
    uiLang = getInterfaceLanguage() || 'en';
  } catch (e) {}

  if (!cachedWordsList || !Array.isArray(cachedWordsList)) {
    try {
      cachedWordsList = JSON.parse(localStorage.getItem('myduo_cached_words') || '[]');
    } catch (e) {
      cachedWordsList = [];
    }
  }
  const knownWordsSet = new Set(
    (cachedWordsList || [])
      .filter((w) => w && w.word && !String(w.id || '').startsWith('custom_'))
      .map((w) => String(w.word).toLowerCase().trim())
  );
  const lemmaCheck = validateDictionaryLemma(cleanW, {
    category: cleanCat,
    translation: cleanTrans,
    knownWordsSet,
  });
  if (!lemmaCheck.valid) {
    throw new Error(formatLemmaRejectMessage(uiLang, cleanW, lemmaCheck.suggestedBase));
  }

  // If translation was left empty or equals the word itself, auto-resolve with suggestTranslations
  if (!backgroundSync && (!cleanTrans || cleanTrans.toLowerCase() === cleanW.toLowerCase())) {
    try {
      const suggested = await suggestTranslations(cleanW);
      if (suggested && Array.isArray(suggested.suggestions) && suggested.suggestions[0]) {
        cleanTrans = suggested.suggestions[0];
      }
    } catch (e) {}
  }

  const localWord = {
    id: `custom_${Date.now()}`,
    word: cleanW,
    translation: cleanTrans,
    translations: { [uiLang]: cleanTrans },
    category: cleanCat,
    level: (cleanCat === 'Pattern' || cleanCat === 'Irregular verbs') ? '' : 'A2',
    transcription: '',
    notes: cleanNotes,
    zipf: 0,
  };

  let lang = 'en';
  try {
    lang = getInterfaceLanguage();
  } catch (e) {}

  const payload = {
    action: 'addword',
    route: 'addword',
    source: 'manual',
    userId: typeof getEffectiveUserId === 'function' ? getEffectiveUserId() : 'guest',
    word: cleanW,
    translation: cleanTrans,
    category: cleanCat,
    notes: cleanNotes,
    lang,
    language: lang,
  };

  let savedWord = localWord;
  const sendRemoteAddWord = async () => {
    const idToken = getAuthToken() || '';
    payload.idToken = idToken;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 35000);
    try {
      const response = await fetch(`${GAS_SCANNER_URL}?route=addword`, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      const json = await response.json();
      return json;
    } finally {
      clearTimeout(timeoutId);
    }
  };

  if (backgroundSync) {
    sendRemoteAddWord().catch(() => {});
  } else {
    try {
      const json = await sendRemoteAddWord();
      if (json && json.success && json.data && json.data.word) {
        savedWord = json.data.word;
      } else if (json && json.success === false) {
        throw new Error(json.error || 'Слово или фраза отклонена сервером.');
      }
    } catch (netErr) {
      if (netErr.message && netErr.message.includes('отклонена')) throw netErr;
      console.warn('Network error during addCustomWord, saving locally:', netErr);
    }
  }

  if (isMultiWord) {
    savedWord = { ...savedWord, category: 'Pattern', level: '', transcription: '' };
  }

  if (!cachedWordsList || !Array.isArray(cachedWordsList)) {
    try {
      cachedWordsList = JSON.parse(localStorage.getItem('myduo_cached_words') || '[]');
    } catch (e) {
      cachedWordsList = [];
    }
  }

  const idx = cachedWordsList.findIndex(
    (w) => String(w.id) === String(savedWord.id) || (w.word && w.word.toLowerCase() === savedWord.word.toLowerCase())
  );
  if (idx >= 0) {
    cachedWordsList[idx] = { ...cachedWordsList[idx], ...savedWord };
    savedWord = cachedWordsList[idx];
  } else {
    cachedWordsList.unshift(savedWord);
  }

  // Save personal note to notes map (User personal database in Firestore)
  if (cleanNotes) {
    saveUserNote(savedWord.id, cleanW, cleanNotes);
  }

  try {
    localStorage.setItem('myduo_cached_words', JSON.stringify(cachedWordsList));
  } catch (e) {}
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('myduo_words_updated', { detail: cachedWordsList }));
  }

  return { word: savedWord };
}

async function batchAddCustomWords(words = []) {
  if (!Array.isArray(words) || words.length === 0) {
    return { addedCount: 0, words: [] };
  }

  let batchLang = 'en';
  try {
    batchLang = getInterfaceLanguage() || 'en';
  } catch (e) {}

  if (!cachedWordsList || !Array.isArray(cachedWordsList)) {
    try {
      cachedWordsList = JSON.parse(localStorage.getItem('myduo_cached_words') || '[]');
    } catch (e) {
      cachedWordsList = [];
    }
  }
  const knownWordsSet = new Set(
    (cachedWordsList || [])
      .filter((w) => w && w.word && !String(w.id || '').startsWith('custom_'))
      .map((w) => String(w.word).toLowerCase().trim())
  );
  const byLowerWord = new Map(
    (cachedWordsList || [])
      .filter((w) => w && w.word)
      .map((w) => [String(w.word).toLowerCase().trim(), w])
  );

  const resolvedExistingWords = [];
  const formattedWords = [];
  words.forEach((w, idx) => {
    const cleanWord = String(w.word || '').trim().toLowerCase();
    const cleanTrans = String(w.translation || '').trim().toLowerCase();
    const isMultiWord = cleanWord.split(/\s+/).filter(Boolean).length >= 2;
    const finalCat = isMultiWord ? 'Pattern' : String(w.category || 'Общие').trim();
    const lemmaCheck = validateDictionaryLemma(cleanWord, {
      category: finalCat,
      translation: cleanTrans,
      knownWordsSet,
    });
    if (!lemmaCheck.valid) {
      if (lemmaCheck.suggestedBase && byLowerWord.has(lemmaCheck.suggestedBase)) {
        resolvedExistingWords.push(byLowerWord.get(lemmaCheck.suggestedBase));
      }
      return;
    }
    formattedWords.push({
      id: w.id || `custom_${Date.now()}_${idx}`,
      word: cleanWord,
      translation: cleanTrans,
      translations: { ...(w.translations || {}), [batchLang]: cleanTrans },
      category: finalCat,
      level: (finalCat === 'Pattern' || finalCat === 'Irregular verbs') ? '' : String(w.level || 'A2').trim(),
      transcription: finalCat === 'Pattern' ? '' : String(w.transcription || '').trim(),
      context: String(w.context || w.original || '').trim(),
      notes: String(w.notes || '').trim(),
      zipf: parseFloat(w.zipf) || 0,
    });
  });

  if (formattedWords.length === 0) {
    return { addedCount: resolvedExistingWords.length, words: resolvedExistingWords };
  }

  const payload = {
    action: 'batchadd',
    route: 'batchadd',
    source: 'scanner',
    lang: batchLang,
    userId: typeof getEffectiveUserId === 'function' ? getEffectiveUserId() : 'guest',
    words: formattedWords,
  };

  let savedWords = formattedWords;
  try {
    const idToken = getAuthToken() || '';
    payload.idToken = idToken;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000);

    const response = await fetch(`${GAS_SCANNER_URL}?route=batchadd`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    const json = await response.json();
    if (json && json.success && json.data && Array.isArray(json.data.words)) {
      savedWords = json.data.words.map((w) => {
        const isMulti = String(w && w.word || '').trim().split(/\s+/).filter(Boolean).length >= 2;
        return isMulti ? { ...w, category: 'Pattern', level: '', transcription: '' } : w;
      });
    }
  } catch (err) {
    console.warn('Network error during batchAddCustomWords, saving locally:', err);
  }

  if (!cachedWordsList || !Array.isArray(cachedWordsList)) {
    try {
      cachedWordsList = JSON.parse(localStorage.getItem('myduo_cached_words') || '[]');
    } catch (e) {
      cachedWordsList = [];
    }
  }

  savedWords.forEach((sw) => {
    const idx = cachedWordsList.findIndex(
      (w) => String(w.id) === String(sw.id) || (w.word && w.word.toLowerCase() === sw.word.toLowerCase())
    );
    if (idx >= 0) {
      cachedWordsList[idx] = { ...cachedWordsList[idx], ...sw };
    } else {
      cachedWordsList.unshift(sw);
    }
    if (sw.notes) {
      saveUserNote(sw.id, sw.word, sw.notes);
    }
  });

  try {
    localStorage.setItem('myduo_cached_words', JSON.stringify(cachedWordsList));
  } catch (e) {}

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('myduo_words_updated', { detail: cachedWordsList }));
  }

  return { addedCount: savedWords.length, words: savedWords };
}

const GAS_SCANNER_URL = 'https://script.google.com/macros/s/AKfycbwnXMvc0F37phkEvq7fEXcqLoFCVrAUYrC88d09pjDjer039oDmsciF-u18mZbuhngjxQ/exec';

async function recognizeTextNative(base64Image) {
  if (typeof window === 'undefined' || !window.AndroidOcrBridge || typeof window.AndroidOcrBridge.recognizeText !== 'function') {
    throw new Error('Native OCR bridge unavailable');
  }

  return new Promise((resolve, reject) => {
    const callbackId = 'ocr_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
    const timer = setTimeout(() => {
      if (window.__ocrPending && window.__ocrPending[callbackId]) {
        delete window.__ocrPending[callbackId];
      }
      reject(new Error('Native OCR timeout'));
    }, 15000);

    if (!window.__ocrPending) window.__ocrPending = {};
    window.__ocrPending[callbackId] = (payload) => {
      clearTimeout(timer);
      delete window.__ocrPending[callbackId];
      if (payload && payload.success && typeof payload.text === 'string' && payload.text.trim()) {
        resolve(payload.text.trim());
      } else {
        reject(new Error(payload?.error || 'Native OCR returned empty text'));
      }
    };

    window.__onAndroidOcrResult = (data) => {
      if (data && data.callbackId && window.__ocrPending && window.__ocrPending[data.callbackId]) {
        window.__ocrPending[data.callbackId](data);
      }
    };

    try {
      window.AndroidOcrBridge.recognizeText(base64Image, callbackId);
    } catch (e) {
      clearTimeout(timer);
      if (window.__ocrPending) delete window.__ocrPending[callbackId];
      reject(e);
    }
  });
}

async function scanDocumentImage(payloadInput, mimeType = 'image/jpeg') {
  let lang = 'en';
  try {
    const stored = getInterfaceLanguage();
    if (stored && typeof stored === 'string') {
      lang = stored.toLowerCase().split(/[-_]/)[0] || 'en';
    }
  } catch (e) {}

  let payload = {
    action: 'scanimage',
    route: 'scanimage',
    lang: lang,
  };

  if (typeof payloadInput === 'object' && payloadInput !== null) {
    if (payloadInput.text) payload.text = String(payloadInput.text).trim();
    if (payloadInput.imageBase64) payload.imageBase64 = String(payloadInput.imageBase64).trim();
    if (payloadInput.mimeType) payload.mimeType = payloadInput.mimeType || 'image/jpeg';
  } else if (typeof payloadInput === 'string') {
    if (payloadInput.startsWith('data:image')) {
      payload.imageBase64 = payloadInput.split(',')[1] || payloadInput;
      payload.mimeType = mimeType || 'image/jpeg';
    } else if (payloadInput.length > 500) {
      payload.imageBase64 = payloadInput.trim();
      payload.mimeType = mimeType || 'image/jpeg';
    } else {
      payload.text = payloadInput.trim();
    }
  }

  let fallbackFullText = payload.text || '';

  // If on Android and image is provided, try fast on-device ML Kit OCR first
  if (payload.imageBase64 && !payload.text && typeof window !== 'undefined' && window.AndroidOcrBridge && typeof window.AndroidOcrBridge.recognizeText === 'function') {
    try {
      const recognized = await recognizeTextNative(payload.imageBase64);
      if (recognized && recognized.length >= 20) {
        payload.text = recognized;
        fallbackFullText = recognized;
        payload.modelUsed = 'android-mlkit';
        // Omit heavy base64 image when on-device OCR extracted full book text
        delete payload.imageBase64;
      } else if (recognized && recognized.length >= 4) {
        fallbackFullText = recognized;
      }
    } catch (ocrErr) {
      console.warn('Native ML Kit OCR fallback to Gemini Vision:', ocrErr);
    }
  }

  let resJson = null;
  try {
    const idToken = getAuthToken() || '';
    payload.idToken = idToken;
    const response = await fetch(`${GAS_SCANNER_URL}?route=scanimage`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
    });
    resJson = await response.json();
  } catch (err) {
    console.warn('Backend scanimage fetch error:', err);
  }

  if (resJson && resJson.success && resJson.data && Array.isArray(resJson.data.lemmas) && resJson.data.lemmas.length > 0) {
    return await enrichAndTranslateScanResult(resJson.data, lang, fallbackFullText);
  }

  // Graceful offline / client fallback for text paste or on-device OCR text
  const textToExtract = payload.text || fallbackFullText;
  if (textToExtract && textToExtract.trim().length >= 2) {
    try {
      console.log('Using client-side fast text lemma extractor fallback...');
      const fallbackData = await clientSideExtractTextLemmas(textToExtract, lang);
      return await enrichAndTranslateScanResult(fallbackData, lang, textToExtract);
    } catch (fallbackErr) {
      console.warn('Client fallback error:', fallbackErr);
    }
  }

  if (resJson && resJson.data) {
    return await enrichAndTranslateScanResult(resJson.data, lang, fallbackFullText);
  }

  let errMsg = resJson?.error || 'Не удалось распознать слова с фото или текста';
  throw new Error(errMsg);
}

function cleanScannedBookText(rawText) {
  if (!rawText || typeof rawText !== 'string') return '';
  let text = rawText
    // Rejoin hyphenated words split across line breaks (e.g. "impor-\ntant" -> "important")
    .replace(/([a-zA-Z]{2,})-\r?\n\s*([a-z]{2,})/g, '$1$2');

  const lines = text.split(/\r?\n/);
  const cleanedLines = [];
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      if (cleanedLines.length > 0 && cleanedLines[cleanedLines.length - 1] !== '') {
        cleanedLines.push('');
      }
      continue;
    }
    // Strip standalone page numbers or page headers/footers like "Page 42", "- 42 -", "124"
    if (/^(?:page\s*)?\d{1,4}$/i.test(trimmed) || /^[-–—•·\s]*\d{1,4}[-–—•·\s]*$/.test(trimmed)) {
      continue;
    }
    cleanedLines.push(trimmed);
  }
  return cleanedLines.join('\n').trim();
}

async function enrichAndTranslateScanResult(data, lang = 'en', fallbackFullText = '') {
  if (!data || typeof data !== 'object') return data;
  const targetLang = (lang || 'en').toLowerCase().split(/[-_]/)[0] || 'en';

  let rawFullText = data.detected_text || fallbackFullText || data.detected_text_snippet || '';
  if (Array.isArray(data.lemmas) && data.lemmas.length > 0 && rawFullText.length < 220) {
    const parts = [];
    if (rawFullText.trim()) parts.push(rawFullText.trim());
    const combinedLower = () => parts.join(' ').toLowerCase();
    for (const item of data.lemmas) {
      const ctx = String(item?.context || '').trim();
      if (ctx && ctx.length > 8 && !combinedLower().includes(ctx.toLowerCase())) {
        parts.push(ctx.endsWith('.') || ctx.endsWith('!') || ctx.endsWith('?') ? ctx : `${ctx}.`);
      }
    }
    rawFullText = parts.join(' ');
  }
  data.detected_text = cleanScannedBookText(rawFullText);
  if (!data.detected_text_snippet && data.detected_text) {
    data.detected_text_snippet = data.detected_text.slice(0, 120);
  }

  if (!Array.isArray(data.lemmas) || data.lemmas.length === 0) {
    return data;
  }

  // Ensure local static dictionary (with 36 locales + IPA transcriptions) is loaded if possible
  if (!cachedWordsList && typeof loadStaticWords === 'function') {
    try {
      await loadStaticWords();
    } catch (e) {}
  }

  const dictMap = new Map();
  if (Array.isArray(cachedWordsList)) {
    for (const entry of cachedWordsList) {
      if (entry && entry.word) {
        const key = String(entry.word).trim().toLowerCase();
        if (!dictMap.has(key)) dictMap.set(key, entry);
      }
    }
  }

  // Languages that legitimately use Cyrillic script
  const cyrillicLangs = new Set(['ru', 'uk', 'bg', 'kk']);
  const hasCyrillicRe = /[а-яёіїєґўА-ЯЁІЇЄҐЎ]/;
  const strictlyRussianCharsRe = /[ыъэёЫЪЭЁ]/;

  const indicesNeedingTranslation = [];

  for (let i = 0; i < data.lemmas.length; i++) {
    const item = data.lemmas[i];
    if (!item || !item.word) continue;
    const key = String(item.word).trim().toLowerCase();
    const localEntry = dictMap.get(key);

    if (localEntry) {
      if (!item.transcription && localEntry.transcription) {
        item.transcription = localEntry.transcription;
      }
      if ((!item.category || item.category === 'Elementary' || item.category === 'Общие') && localEntry.category) {
        item.category = localEntry.category;
      }
    }

    let currentTr = String(item.translation || '').trim();
    const localTr = localEntry
      ? String(
          (localEntry.translations && localEntry.translations[targetLang]) ||
          (targetLang === 'ru' ? localEntry.translation : '') ||
          localEntry[`translation_${targetLang}`] ||
          ''
        ).trim()
      : '';

    // Check if the backend returned Russian when the interface language is NOT Russian
    let isWrongLanguage = false;
    if (!currentTr) {
      isWrongLanguage = true;
    } else if (targetLang !== 'en' && currentTr.toLowerCase() === key) {
      isWrongLanguage = true;
    } else if (!cyrillicLangs.has(targetLang) && hasCyrillicRe.test(currentTr)) {
      isWrongLanguage = true;
    } else if (targetLang === 'uk' && strictlyRussianCharsRe.test(currentTr)) {
      isWrongLanguage = true;
    }

    if (isWrongLanguage) {
      if (localTr) {
        item.translation = localTr.split(/[,،]/)[0].trim();
      } else {
        indicesNeedingTranslation.push(i);
      }
    }
  }

  if (indicesNeedingTranslation.length > 0) {
    const gtxLang = targetLang === 'zh' ? 'zh-CN' : targetLang;
    try {
      // Batch translate all lemmas needing translation in a single request
      const queryLines = indicesNeedingTranslation.map((idx) => data.lemmas[idx].word).join('\n');
      const gtxUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${encodeURIComponent(gtxLang)}&dt=t&q=${encodeURIComponent(queryLines)}`;
      const res = await fetch(gtxUrl).then((r) => r.json());
      if (res && Array.isArray(res[0])) {
        const combined = res[0].map((part) => (part && part[0] ? String(part[0]) : '')).join('');
        const translatedLines = combined.split(/\r?\n/);
        if (translatedLines.length === indicesNeedingTranslation.length) {
          for (let j = 0; j < indicesNeedingTranslation.length; j++) {
            const tr = translatedLines[j].trim().toLowerCase();
            if (tr) {
              data.lemmas[indicesNeedingTranslation[j]].translation = tr;
            }
          }
        } else {
          await Promise.all(
            indicesNeedingTranslation.map(async (idx) => {
              const w = data.lemmas[idx].word;
              try {
                const singleUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${encodeURIComponent(gtxLang)}&dt=t&q=${encodeURIComponent(w)}`;
                const sRes = await fetch(singleUrl).then((r) => r.json());
                if (sRes && sRes[0] && sRes[0][0] && sRes[0][0][0]) {
                  data.lemmas[idx].translation = String(sRes[0][0][0]).trim().toLowerCase();
                }
              } catch (e) {}
            })
          );
        }
      }
    } catch (err) {
      console.warn('Batch translation enrichment error:', err);
    }
  }

  return data;
}

async function clientSideExtractTextLemmas(rawText, lang = 'ru') {
  const cleanedText = cleanScannedBookText(rawText);
  if (!cachedWordsList && typeof loadStaticWords === 'function') {
    try {
      await loadStaticWords();
    } catch (e) {}
  }

  const dictMap = new Map();
  if (Array.isArray(cachedWordsList)) {
    for (const entry of cachedWordsList) {
      if (entry && entry.word) {
        const k = String(entry.word).trim().toLowerCase();
        if (!dictMap.has(k)) dictMap.set(k, entry);
      }
    }
  }

  const irregularToBase = {
    went: 'go', gone: 'go', saw: 'see', seen: 'see', took: 'take', taken: 'take',
    came: 'come', gave: 'give', given: 'give', found: 'find', thought: 'think',
    told: 'tell', became: 'become', left: 'leave', felt: 'feel', brought: 'bring',
    began: 'begin', begun: 'begin', kept: 'keep', held: 'hold', wrote: 'write',
    written: 'write', stood: 'stand', heard: 'hear', Met: 'meet', met: 'meet',
    ran: 'run', paid: 'pay', sat: 'sit', spoke: 'speak', spoken: 'speak',
    lain: 'lie', led: 'lead', read: 'read', grew: 'grow', grown: 'grow',
    lost: 'lose', fell: 'fall', fallen: 'fall', sent: 'send', built: 'build',
    understood: 'understand', drew: 'draw', drawn: 'draw', broke: 'break', broken: 'break',
    spent: 'spend', cut: 'cut', rose: 'rise', risen: 'rise', drove: 'drive',
    driven: 'drive', bought: 'buy', wore: 'wear', worn: 'wear', chose: 'choose',
    chosen: 'choose', sought: 'seek', threw: 'throw', thrown: 'throw', caught: 'catch',
    dealt: 'deal', taught: 'teach', sold: 'sell', fought: 'fight', Ate: 'eat',
    ate: 'eat', eaten: 'eat', sang: 'sing', sung: 'sing', flew: 'fly', flown: 'fly',
    forgot: 'forget', forgotten: 'forget', swore: 'swear', sworn: 'swear',
    stole: 'steal', stolen: 'steal', shook: 'shake', shaken: 'shake',
    hid: 'hide', hidden: 'hide', rode: 'ride', ridden: 'ride',
    children: 'child', men: 'man', women: 'woman', feet: 'foot', teeth: 'tooth', mice: 'mouse',
  };

  function toBaseLemma(wordLower) {
    if (dictMap.has(wordLower)) return wordLower;
    if (irregularToBase[wordLower]) return irregularToBase[wordLower];
    if (wordLower.length > 5 && wordLower.endsWith('ies')) {
      const cand = wordLower.slice(0, -3) + 'y';
      if (dictMap.has(cand)) return cand;
      return cand;
    }
    if (wordLower.length > 5 && wordLower.endsWith('ves')) {
      const cand1 = wordLower.slice(0, -3) + 'f';
      const cand2 = wordLower.slice(0, -3) + 'fe';
      if (dictMap.has(cand1)) return cand1;
      if (dictMap.has(cand2)) return cand2;
    }
    if (wordLower.length > 5 && wordLower.endsWith('ing')) {
      const stem = wordLower.slice(0, -3);
      if (dictMap.has(stem)) return stem;
      if (dictMap.has(stem + 'e')) return stem + 'e';
      if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
        const single = stem.slice(0, -1);
        if (dictMap.has(single)) return single;
      }
      if (stem.length >= 4) return stem;
    }
    if (wordLower.length > 4 && wordLower.endsWith('ed')) {
      const stem = wordLower.slice(0, -2);
      if (dictMap.has(stem)) return stem;
      if (dictMap.has(stem + 'e')) return stem + 'e';
      if (wordLower.endsWith('ied') && wordLower.length > 5) {
        const yCand = wordLower.slice(0, -3) + 'y';
        if (dictMap.has(yCand)) return yCand;
      }
      if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
        const single = stem.slice(0, -1);
        if (dictMap.has(single)) return single;
      }
      if (stem.length >= 4) return stem;
    }
    if (wordLower.length > 4 && wordLower.endsWith('es')) {
      const stem = wordLower.slice(0, -2);
      if (dictMap.has(stem)) return stem;
      if (dictMap.has(wordLower.slice(0, -1))) return wordLower.slice(0, -1);
    }
    if (wordLower.length > 3 && wordLower.endsWith('s') && !wordLower.endsWith('ss') && !wordLower.endsWith('us') && !wordLower.endsWith('is')) {
      const stem = wordLower.slice(0, -1);
      if (dictMap.has(stem) || stem.length >= 4) return stem;
    }
    return wordLower;
  }

  const lines = cleanedText.split(/[\r\n]+/).map((l) => l.trim()).filter(Boolean);
  const avgWordsPerLine = lines.length > 0
    ? lines.reduce((sum, l) => sum + l.split(/\s+/).length, 0) / lines.length
    : 0;
  const isProseBookPage = avgWordsPerLine > 4.5 || cleanedText.length > 180;

  const items = [];
  const seen = new Set();

  const stopWords = new Set([
    'the', 'and', 'for', 'that', 'this', 'with', 'you', 'your', 'yours', 'are', 'was', 'were',
    'have', 'has', 'had', 'from', 'they', 'them', 'their', 'what', 'when', 'where', 'which',
    'who', 'whom', 'whose', 'will', 'would', 'could', 'should', 'shall', 'may', 'might', 'must',
    'about', 'into', 'onto', 'upon', 'over', 'under', 'between', 'through', 'during', 'before',
    'after', 'above', 'below', 'but', 'not', 'only', 'also', 'very', 'just', 'more', 'most',
    'other', 'some', 'such', 'no', 'nor', 'too', 'can', 'her', 'his', 'him', 'she', 'he', 'it',
    'its', 'our', 'ours', 'out', 'all', 'any', 'both', 'each', 'few', 'many', 'much', 'own',
    'same', 'so', 'than', 'then', 'there', 'these', 'those', 'been', 'being', 'did', 'does',
    'doing', 'done', 'get', 'got', 'here', 'how', 'now', 'off', 'once', 'one', 'two', 'three',
    'said', 'say', 'says', 'like', 'back', 'even', 'still', 'way', 'well', 'down', 'make', 'made'
  ]);

  if (!isProseBookPage) {
    for (let rawLine of lines) {
      let line = rawLine.replace(/^[\d\.\-\*\#\>\•\·\s]+/, '').trim();
      if (!line || line.length < 2) continue;
      let original = line;
      let clean = line.replace(/^[^\w\s'\/]+|[^\w\s'\/]+$/g, '').trim();
      if (!clean) continue;
      let lemma = clean.replace(/^(?:to|a|an|the)\s+/i, '').trim().toLowerCase();
      if (!lemma || lemma.length < 2 || seen.has(lemma)) continue;
      seen.add(lemma);
      items.push({ word: lemma, original, context: original });
      if (items.length >= 40) break;
    }
  } else {
    const sentences = cleanedText.split(/(?<=[.!?])\s+|\r?\n+/).map((s) => s.trim()).filter(Boolean);
    for (const sentence of sentences) {
      const rawTokens = sentence.match(/[a-zA-Z]+(?:'[a-zA-Z]+)?/g) || [];
      for (const token of rawTokens) {
        if (token.includes("'")) continue;
        const lower = token.toLowerCase();
        if (lower.length < 3 || stopWords.has(lower)) continue;
        const base = toBaseLemma(lower);
        if (base.length < 3 || stopWords.has(base) || seen.has(base)) continue;
        seen.add(base);
        items.push({
          word: base,
          original: token,
          context: sentence.slice(0, 140),
        });
        if (items.length >= 35) break;
      }
      if (items.length >= 35) break;
    }
  }

  const targetLang = (lang || 'en').toLowerCase().split(/[-_]/)[0] || 'en';
  const lemmas = items.map((item) => {
    const tokens = item.word.split(/\s+/).filter(Boolean);
    const localEntry = dictMap.get(item.word);
    let cat = localEntry?.category || 'Elementary';
    if (tokens.length === 3 && (item.word.includes('/') || item.original.includes('/'))) {
      cat = 'Irregular verbs';
    } else if (tokens.length >= 2) {
      cat = 'Pattern';
    }
    const localTr = localEntry
      ? String(
          (localEntry.translations && localEntry.translations[targetLang]) ||
          (targetLang === 'ru' ? localEntry.translation : '') ||
          localEntry[`translation_${targetLang}`] ||
          ''
        ).trim()
      : '';
    const levelGuess = item.word.length >= 9 ? 'B2' : item.word.length >= 6 ? 'B1' : 'A2';

    return {
      word: item.word,
      original: item.original,
      translation: localTr ? localTr.split(/[,،]/)[0].trim() : '',
      transcription: localEntry?.transcription || '',
      level: levelGuess,
      category: cat,
      context: item.context,
    };
  });

  return {
    detected_text: cleanedText,
    detected_text_snippet: cleanedText.slice(0, 120),
    lemmas: lemmas,
    modelUsed: 'client-fallback',
  };
}

async function suggestTranslations(word) {
  if (!word || String(word).trim().length < 2) {
    return { suggestions: [], category: 'Общие', transcription: '' };
  }
  const clean = String(word).trim().toLowerCase();

  let targetLang = 'ru';
  try {
    const stored = getInterfaceLanguage();
    if (stored && typeof stored === 'string') {
      const code = stored.toLowerCase().split(/[-_]/)[0];
      if (code !== 'en') {
        targetLang = code;
      }
    }
  } catch (e) {}

  try {
    // 1. Check local cached words first (0ms instantaneous)
    if (cachedWordsList && Array.isArray(cachedWordsList)) {
      const match = cachedWordsList.find((w) => w.word && w.word.toLowerCase() === clean);
      if (match) {
        let tVal = (match.translations && match.translations[targetLang]) || (targetLang === 'ru' ? match.translation : '') || '';
        if (tVal) {
          const parts = tVal.split(/[,;\/]/).map((s) => s.trim().toLowerCase()).filter(Boolean);
          const unique = Array.from(new Set([tVal.toLowerCase(), ...parts]));
          return {
            suggestions: unique.slice(0, 4),
            category: match.category || 'Общие',
            transcription: match.transcription || '',
          };
        }
      }
    }

    // 2. High-speed Google Translate API (gtx client) - instant, unblocked, supports multiple synonyms
    const gtxUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${targetLang}&dt=t&dt=at&q=${encodeURIComponent(clean)}`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4000);

    const res = await fetch(gtxUrl, { signal: controller.signal }).then((r) => r.json());
    clearTimeout(timeoutId);

    const suggestions = [];
    if (res && res[0] && res[0][0] && res[0][0][0]) {
      const mainTrans = String(res[0][0][0]).trim().toLowerCase();
      if (mainTrans && mainTrans !== clean) {
        suggestions.push(mainTrans);
      }
    }

    // Dictionary synonyms from res[1]
    if (res && Array.isArray(res[1])) {
      res[1].forEach((group) => {
        if (group && Array.isArray(group[1])) {
          group[1].forEach((syn) => {
            const cleanSyn = String(syn || '').trim().toLowerCase();
            if (cleanSyn && cleanSyn !== clean && !suggestions.includes(cleanSyn) && cleanSyn.length <= 30) {
              suggestions.push(cleanSyn);
            }
          });
        }
      });
    }

    // Alternative variants from res[5]
    if (res && Array.isArray(res[5])) {
      res[5].forEach((item) => {
        if (item && Array.isArray(item[2])) {
          item[2].forEach((synGroup) => {
            const cleanSyn = String(synGroup[0] || '').trim().toLowerCase();
            if (cleanSyn && cleanSyn !== clean && !suggestions.includes(cleanSyn) && cleanSyn.length <= 30) {
              suggestions.push(cleanSyn);
            }
          });
        }
      });
    }

    if (suggestions.length > 0) {
      return {
        suggestions: suggestions.slice(0, 4),
        category: 'Общие',
        transcription: '',
      };
    }
  } catch (e) {
    console.warn('Google Translate suggestions fallback:', e);
  }

  // 3. Fallback: MyMemory API
  try {
    const myMemoryUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(clean)}&langpair=en|${targetLang}`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);
    const mmRes = await fetch(myMemoryUrl, { signal: controller.signal }).then((r) => r.json());
    clearTimeout(timeoutId);

    if (mmRes && mmRes.responseData && mmRes.responseData.translatedText) {
      const rawMain = String(mmRes.responseData.translatedText || '').trim().toLowerCase();
      const suggestions = [];
      if (rawMain && rawMain !== clean && rawMain.length <= 40 && !rawMain.includes('mymemory')) {
        suggestions.push(rawMain);
      }
      if (Array.isArray(mmRes.matches)) {
        mmRes.matches.forEach((m) => {
          if (m.translation && typeof m.translation === 'string') {
            const t = m.translation.trim().toLowerCase();
            if (t && t !== clean && t.length <= 30 && !suggestions.includes(t) && !t.includes('mymemory') && !t.includes('http')) {
              suggestions.push(t);
            }
          }
        });
      }
      if (suggestions.length > 0) {
        return {
          suggestions: suggestions.slice(0, 4),
          category: 'Общие',
          transcription: '',
        };
      }
    }
  } catch (err) {
    console.warn('MyMemory fallback error:', err);
  }

  return { suggestions: [], category: 'Общие', transcription: '' };
}

const ApiService = {
  suggestTranslations,
  addCustomWord,
  batchAddCustomWords,
  scanDocumentImage,
  recognizeTextNative,
  sendUserAnalytics,
  getHealth,
  getWords,
  registerUser,
  loginUser,
  googleAuthUser,
  saveProgress,
  getUserProgress,
  getUserStudyDaysCount,
  getUserFavorites,
  isWordMastered,
  getMasteredWordsCount,
  isWordLearning,
  getWordStage,
  getQueueForCards,
  getQueueForQuiz,
  getQueueForPairs,
  getQueueForTest,
  isWordProblematicForBlocks,
  prepareTrainingBatch,
  getActiveConveyorBatch,
  clearActiveConveyorBatch,
  flushProgressQueue,
  toggleFavoriteApi,
  clearAllFavoritesApi,
  getUserStats,
  getGlobalWordOfTheDay,
  getUserSettings,
  saveUserSettings,
  resetWordsProgressForPractice,
  getEffectiveUserId,
  getLeaderboard,
  getCachedLeaderboard,
  getUserWeeklyXP,
  addWeeklyXP,
  getUserWeeklyRank,
  formatCompactXp,
  getIsoWeekKey,
  fetchUserDataFromCloud,
  pushUserDataToCloud,
  mergeWordProgressMaps,
  isCloudHydratedForUid,
  resetCloudHydrationStateForTests,
  collectLocalAchievementsSnapshot,
  mergeAchievementsSnapshots,
  applyAchievementsSnapshotToLocal,
  scheduleAchievementsCloudSync,
  transcribeAudio,
  transcribePingAudio,
  getCloudWordOfTheDayId,
  trackRoundCompleted,
  sendUserAnalyticsDebounced,
  getLoadedWordsSnapshot,
  getUserWordOverridesLocal,
  saveUserWordOverride,
};

async function submitSurveyFeedbackApi(data = {}) {
  try {
    const user = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
    const userId = user && user.id ? String(user.id) : (localStorage.getItem('myduo_guest_device_id') || 'guest');
    const email = user ? (user.email || '') : '';
    const name = user ? (user.name || '') : '';
    const lang = (typeof getInterfaceLanguage === 'function' ? getInterfaceLanguage() : 'en') || 'en';

    const payload = {
      route: 'feedback',
      userId,
      email,
      name,
      rating: data.rating !== undefined ? data.rating : '',
      feature: data.feature || '',
      feedbackText: data.text || '',
      language: lang,
      deviceType: typeof navigator !== 'undefined' ? (navigator.userAgentData?.platform || navigator.platform || 'Android') : 'Android',
      os: 'Android/Web',
      appVersion: '1.0.34',
      activeDays: data.activeDays !== undefined ? data.activeDays : 1,
      stage: data.stage || 'manual'
    };

    fetch(`${GAS_SCANNER_URL}?route=feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    }).catch((err) => {
      console.warn('[Feedback] GAS sync warning:', err);
    });

    if (typeof window !== 'undefined' && window.trackEvent) {
      window.trackEvent('survey_feedback_recorded', {
        rating: data.rating,
        feature: data.feature,
        hasText: Boolean(data.text),
        activeDays: payload.activeDays,
        stage: payload.stage
      });
    }
  } catch (e) {
    console.warn('[Feedback] Submit error:', e);
  }
}

export default ApiService;

function syncProToLeaderboard() {
  const currentUserId = getEffectiveUserId();
  const fsUid = getFirestoreUserId(currentUserId);
  const currentUser = getCurrentUser();
  const isAuth = currentUser && currentUser.id && !String(currentUser.id).startsWith('guest') && fsUid;
  if (!isAuth) return;
  const wKey = getIsoWeekKey();
  const userName = currentUser && currentUser.name ? currentUser.name : 'Гость';
  const userAvatar = localStorage.getItem(`avatar_${currentUserId}`) || (currentUser && currentUser.avatar) || '';
  commitXpDeltaFirestore(fsUid, wKey, 0, userName, userAvatar).catch(() => {});
  reconcileAllTimeXpFirestore(fsUid, userName, userAvatar).catch(() => {});
}
if (typeof window !== 'undefined') {
  window.syncProToLeaderboard = syncProToLeaderboard;
}

export {
  ApiService,
  suggestTranslations,
  addCustomWord,
  batchAddCustomWords,
  scanDocumentImage,
  recognizeTextNative,
  sendUserAnalytics,
  getHealth,
  getWords,
  registerUser,
  loginUser,
  googleAuthUser,
  saveProgress,
  getUserProgress,
  getUserStudyDaysCount,
  getUserFavorites,
  isWordMastered,
  getMasteredWordsCount,
  isWordLearning,
  getWordStage,
  getQueueForCards,
  getQueueForQuiz,
  getQueueForPairs,
  getQueueForTest,
  isWordProblematicForBlocks,
  prepareTrainingBatch,
  getActiveConveyorBatch,
  clearActiveConveyorBatch,
  flushProgressQueue,
  toggleFavoriteApi,
  clearAllFavoritesApi,
  syncPendingWidgetFavorites,
  syncFavoritesToNativeWidget,
  getUserStats,
  getGlobalWordOfTheDay,
  getUserSettings,
  saveUserSettings,
  resetWordsProgressForPractice,
  getEffectiveUserId,
  getLeaderboard,
  getCachedLeaderboard,
  getUserWeeklyXP,
  addWeeklyXP,
  getUserWeeklyRank,
  formatCompactXp,
  getIsoWeekKey,
  getRecentWeekKeys,
  getIsoMonthKey,
  getTimeUntilMonthEnd,
  checkAndApplyMonthlyLeaderboardReset,
  getUserMonthlyXP,
  resetMonthlyLeaderboard,
  fetchUserDataFromCloud,
  pushUserDataToCloud,
  mergeWordProgressMaps,
  isCloudHydratedForUid,
  resetCloudHydrationStateForTests,
  collectLocalAchievementsSnapshot,
  mergeAchievementsSnapshots,
  applyAchievementsSnapshotToLocal,
  scheduleAchievementsCloudSync,
  transcribeAudio,
  transcribePingAudio,
  getCloudWordOfTheDayId,
  trackRoundCompleted,
  sendUserAnalyticsDebounced,
  getUserNotesLocal,
  getLoadedWordsSnapshot,
  getUserWordOverridesLocal,
  saveUserWordOverride,
  saveUserNote,
  submitSurveyFeedbackApi,
  syncProToLeaderboard,
  isIrregularVerbWord,
  isPatternWord,
  isExcludedFromConveyor,
  applyRemoteVocabularyUpdates,
  FUNCTIONAL_GRAMMAR_WORDS,
};

export { getWordTranslation, getWordNotes } from './i18n.js?v=436.0';
