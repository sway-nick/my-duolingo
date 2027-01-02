import { t } from './i18n.js?v=437.0';

let currentWordKey = null;
let clickCount = 0;
let audioCtx = null;

function isAudioMuted() {
  return false;
}

function setSavedSilentMode(silent) {
  // pronunciation is always enabled
}

function isSfxMuted() {
  try {
    const directSfx = localStorage.getItem('myduo_sfx_muted');
    if (directSfx !== null) return directSfx === 'true';
    const user = JSON.parse(localStorage.getItem('myduo_current_user') || 'null');
    const userId = user && user.id ? String(user.id) : (localStorage.getItem('myduo_guest_device_id') || 'guest');
    const settings = JSON.parse(localStorage.getItem(`settings_${userId}`) || '{}');
    return Boolean(settings.sfxMuted);
  } catch (e) {
    return false;
  }
}

function setSavedSfxMuted(muted) {
  try {
    localStorage.setItem('myduo_sfx_muted', muted ? 'true' : 'false');
  } catch (e) {}
}

function getAudioContext() {
  if (!audioCtx && typeof window !== 'undefined') {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

function triggerHaptic(type = 'light') {
  if (typeof navigator !== 'undefined' && navigator.vibrate) {
    try {
      if (type === 'light') navigator.vibrate(10);
      else if (type === 'medium') navigator.vibrate(22);
      else if (type === 'success') navigator.vibrate([12, 35, 18]);
      else if (type === 'error') navigator.vibrate([30, 40, 30]);
    } catch (e) {}
  }
}

let lastSuccessSoundTime = 0;

/**
 * Plays a cute, sweet sparkling crystal bell chime upon correct answer (Web Audio API)
 */
function playSuccessSound() {
  triggerHaptic('success');
  if (isAudioMuted() || isSfxMuted()) return;
  const nowMs = Date.now();
  if (nowMs - lastSuccessSoundTime < 600) return;
  lastSuccessSoundTime = nowMs;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // Sweet sparkling crystal bell chord (whisper-soft volume): C6 (1046.5Hz) -> E6 (1318.5Hz) -> G6 (1567.98Hz) -> C7 (2093Hz)
    const notes = [
      { freq: 1046.5, delay: 0.00, vol: 0.02 },
      { freq: 1318.5, delay: 0.04, vol: 0.022 },
      { freq: 1567.98, delay: 0.08, vol: 0.025 },
      { freq: 2093.0, delay: 0.12, vol: 0.018 },
    ];

    notes.forEach(({ freq, delay, vol }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + delay);

      gain.gain.setValueAtTime(0.001, now + delay);
      gain.gain.linearRampToValueAtTime(vol, now + delay + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.45);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + delay);
      osc.stop(now + delay + 0.45);
    });
  } catch (e) {
    console.warn('Audio effect playback skipped:', e);
  }
}

/**
 * Plays a casino slot machine reel spinning / cascading ratchet sound (Web Audio API)
 */
function playCasinoRollSound() {
  if (isAudioMuted() || isSfxMuted()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const clickCount = 18;
    const interval = 0.045; // 45ms between clicks

    // Rapid slot machine mechanical ratchet reel ticks
    for (let i = 0; i < clickCount; i++) {
      const clickTime = now + i * interval;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      // Rising pitch like an accelerating/spinning mechanical slot machine wheel
      const freq = 420 + i * 42;
      osc.frequency.setValueAtTime(freq, clickTime);
      osc.frequency.exponentialRampToValueAtTime(freq + 60, clickTime + 0.03);

      gain.gain.setValueAtTime(0.001, clickTime);
      gain.gain.linearRampToValueAtTime(0.16, clickTime + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.001, clickTime + 0.035);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(clickTime);
      osc.stop(clickTime + 0.035);
    }
  } catch (e) {
    console.warn('Casino audio effect skipped:', e);
  }
}

/**
 * Plays a gentle, distinct error sound upon incorrect answer (Web Audio API)
 */
function playErrorSound() {
  if (typeof navigator !== 'undefined' && navigator.vibrate) {
    try {
      navigator.vibrate(200);
    } catch (e) {}
  }
  if (isAudioMuted() || isSfxMuted()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // Descending tone with rich harmonic buzz
    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();

    osc.type = 'sawtooth';

    // Descending frequency: 190Hz -> 95Hz
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.32);

    // Boosted volume: peak 0.28 (up from 0.12)
    gainNode.gain.setValueAtTime(0.01, now);
    gainNode.gain.linearRampToValueAtTime(0.28, now + 0.02);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc.connect(gainNode);
    gainNode.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.35);
  } catch (e) {
    console.warn('Audio error effect playback skipped:', e);
  }
}

/**
 * Plays a triumphant celebratory fanfare sound for podium prize achievements / round completion (Web Audio API)
 */
function playFanfareSound() {
  if (isAudioMuted() || isSfxMuted()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // Victory Fanfare: Triplet G4 -> C5 -> E5 -> G5 -> C6 Big Brass & Grand Chord
    const notes = [
      { f: 392.00, t: 0.00, d: 0.12, v: 0.18, type: 'triangle' },
      { f: 523.25, t: 0.11, d: 0.12, v: 0.20, type: 'triangle' },
      { f: 659.25, t: 0.22, d: 0.14, v: 0.22, type: 'triangle' },
      { f: 783.99, t: 0.35, d: 0.16, v: 0.24, type: 'triangle' },
      // Grand chord
      { f: 1046.50, t: 0.50, d: 1.00, v: 0.28, type: 'triangle' },
      { f: 523.25, t: 0.50, d: 1.00, v: 0.20, type: 'triangle' },
      { f: 659.25, t: 0.50, d: 1.00, v: 0.18, type: 'triangle' },
      { f: 783.99, t: 0.50, d: 1.00, v: 0.16, type: 'triangle' }
    ];

    notes.forEach(({ f, t, d, v, type }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type || 'triangle';
      osc.frequency.setValueAtTime(f, now + t);

      gain.gain.setValueAtTime(0.001, now + t);
      gain.gain.linearRampToValueAtTime(v, now + t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + t + d);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + t);
      osc.stop(now + t + d);
    });
  } catch (e) {
    console.warn('Fanfare audio effect skipped:', e);
  }
}

let cachedVoices = [];

function loadVoices() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      const list = window.speechSynthesis.getVoices();
      if (list && list.length > 0) {
        cachedVoices = list;
      }
    } catch (e) {}
  }
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  loadVoices();
  if (window.speechSynthesis.onvoiceschanged !== undefined) {
    window.speechSynthesis.onvoiceschanged = () => {
      loadVoices();
    };
  }
}

function getSavedVoiceAccent() {
  try {
    let resolved = 'us';
    const direct = localStorage.getItem('myduo_voice_accent');
    if (direct) {
      resolved = direct;
    } else {
      const gender = localStorage.getItem('myduo_voice_gender');
      if (gender === 'male' || gender === 'uk') {
        resolved = 'uk';
      } else {
        const user = JSON.parse(localStorage.getItem('myduo_current_user') || 'null');
        const userId = user && user.id ? String(user.id) : (localStorage.getItem('myduo_guest_device_id') || 'guest');
        const settings = JSON.parse(localStorage.getItem(`settings_${userId}`) || '{}');
        resolved = settings.voiceAccent || (settings.voiceGender === 'male' ? 'uk' : 'us');
      }
    }
    if (resolved === 'uk' || resolved === 'gb' || resolved === 'male') {
      if (!isCategoryAudioDownloaded('uk', 'Elementary') && !isVoicePackDownloaded('uk')) {
        return 'us';
      }
      return 'uk';
    }
    return 'us';
  } catch (e) {
    return 'us';
  }
}

function setSavedVoiceAccent(accent) {
  try {
    localStorage.setItem('myduo_voice_accent', accent);
    localStorage.setItem('myduo_voice_gender', accent === 'uk' ? 'male' : 'female');
  } catch (e) {}
}

function getSavedVoiceGender() {
  return getSavedVoiceAccent();
}

function setSavedVoiceGender(gender) {
  setSavedVoiceAccent(gender === 'male' || gender === 'uk' ? 'uk' : 'us');
}

const MALE_VOICE_KEYWORDS = [
  'google uk english male', 'microsoft david', 'david', 'microsoft guy', 'guy',
  'microsoft mark', 'mark', 'daniel', 'alex', 'george', 'arthur', 'fred',
  'ryan', 'oliver', 'stefan', 'thomas', 'matthew', 'james', 'john', 'richard',
  'brian', 'steven', 'tom', 'steve', 'martin', 'male', 'en-us-x-sfg#male',
  'en-us-x-tpf#male', 'en-us-x-iom#male'
];

const FEMALE_VOICE_KEYWORDS = [
  'microsoft zira', 'zira', 'microsoft jenny', 'jenny', 'samantha', 'victoria',
  'karen', 'aria', 'susan', 'catherine', 'fiona', 'hazel', 'moira', 'tessa', 'ava',
  'allison', 'kate', 'google us english', 'google uk english female', 'female',
  'en-us-x-sfg#female', 'en-us-x-tpf#female'
];

function getPreferredVoice(gender = 'female') {
  loadVoices();
  const englishVoices = cachedVoices.filter(
    (v) => v.lang && (v.lang.toLowerCase().startsWith('en') || v.lang.toLowerCase().startsWith('en-'))
  );
  if (englishVoices.length === 0) {
    if (cachedVoices.length === 0) return null;
    return cachedVoices[0];
  }

  const target = (gender || 'female').toLowerCase();

  if (target === 'male' || target === 'uk') {
    // 1. Explicit male / British voice match by priority
    for (const kw of MALE_VOICE_KEYWORDS) {
      const found = englishVoices.find((v) => (v.name || '').toLowerCase().includes(kw));
      if (found) return found;
    }

    const ukVoice = englishVoices.find((v) => (v.lang || '').toLowerCase().includes('gb') || (v.lang || '').toLowerCase().includes('uk'));
    if (ukVoice) return ukVoice;

    return englishVoices[0];
  } else {
    // 1. Explicit female / US voice match by priority
    for (const kw of FEMALE_VOICE_KEYWORDS) {
      const found = englishVoices.find((v) => (v.name || '').toLowerCase().includes(kw));
      if (found) return found;
    }

    return englishVoices[0];
  }
}

let currentAudioPlayer = null;
const audioCache = new Map();

const CDN_AUDIO_BASE = 'https://cdn.jsdelivr.net/gh/sway-nick/my-duolingo@main/docs/assets/audio';
// High-speed CDN mirrors (jsDelivr, Fastly, Gcore, GitHub Pages, GitHub Raw).
// pages.dev removed to prevent regional ISP blocks / timeouts.
const CDN_AUDIO_MIRRORS = [
  CDN_AUDIO_BASE,
  'https://fastly.jsdelivr.net/gh/sway-nick/my-duolingo@main/docs/assets/audio',
  'https://gcore.jsdelivr.net/gh/sway-nick/my-duolingo@main/docs/assets/audio',
  'https://raw.githubusercontent.com/sway-nick/my-duolingo/main/docs/assets/audio',
];
const AUDIO_CACHE_NAME = 'myduo_audio_cache_v1';
const AUDIO_MIRROR_PREF_KEY = 'myduo_audio_mirror_pref';
// Anything smaller is an error/block page, not a real mp3.
const AUDIO_MIN_VALID_BYTES = 1000;
// A pack is considered installed only if at least this share of its files is really in CacheStorage.
const AUDIO_PACK_SUCCESS_THRESHOLD = 0.98;
const mirrorFailStreak = new Map();
const missingCdnUrls = new Set();

function getAudioUrls(text, isUk) {
  const cleanQuery = text.replace(/[^\w\s'-]/g, ' ').replace(/\s+/g, ' ').trim() || text.trim();
  const langCode = isUk ? 'en-GB' : 'en-US';
  const voiceType = isUk ? 1 : 2;
  const accentFolder = isUk ? 'uk' : 'us';

  const cleanFilename = text.toLowerCase().trim()
    .replace(/[^a-z0-9\s'-]/g, '')
    .replace(/\s+/g, '_');
  const localPath = `./assets/audio/${accentFolder}/${cleanFilename}.mp3`;
  const cdnPath = `${CDN_AUDIO_BASE}/${accentFolder}/${cleanFilename}.mp3`;

  return {
    local: localPath,
    cdn: cdnPath,
    primary: `https://translate.google.com/translate_tts?ie=UTF-8&tl=${langCode}&client=tw-ob&q=${encodeURIComponent(cleanQuery)}`,
    fallback: `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(cleanQuery)}&type=${voiceType}`,
    cleanQuery,
    langCode,
    cleanFilename,
    accentFolder,
  };
}

/**
 * Cache audio response in CacheStorage for instant subsequent offline playback
 */
async function cacheAudioOnline(url) {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    const cache = await caches.open(AUDIO_CACHE_NAME);
    const match = await cache.match(url);
    if (!match) {
      const resp = await fetch(url, { mode: 'cors' });
      if (resp.ok) {
        await cache.put(url, resp);
      }
    }
  } catch (e) {}
}

/**
 * Mirrors ordered by "last one that worked first". Mirrors that failed 3+ times in a row during this
 * session are skipped (so a blocked domain doesn't cost a timeout for every file).
 */
function getOrderedMirrors() {
  let pref = null;
  try { pref = localStorage.getItem(AUDIO_MIRROR_PREF_KEY); } catch (e) {}
  let list = CDN_AUDIO_MIRRORS.slice();
  if (pref && list.includes(pref)) list = [pref, ...list.filter((m) => m !== pref)];
  const healthy = list.filter((m) => (mirrorFailStreak.get(m) || 0) < 3);
  if (healthy.length > 0) return healthy;
  mirrorFailStreak.clear();
  return list;
}

/**
 * Fetches an audio file trying every CDN mirror in order. `cdnUrl` is the canonical URL (also used
 * as the CacheStorage key). A response is accepted only if it is a real audio payload (not an HTML
 * block page of an ISP / captive portal). Returns a clean audio/mpeg Response or null.
 */
async function fetchAudioFromMirrors(cdnUrl, timeoutMs = 7000) {
  if (missingCdnUrls.has(cdnUrl)) return null;
  const path = cdnUrl.startsWith(CDN_AUDIO_BASE) ? cdnUrl.slice(CDN_AUDIO_BASE.length) : null;
  const bases = path !== null ? getOrderedMirrors() : [null];
  let confirmed404Count = 0;
  for (const base of bases) {
    const url = base === null ? cdnUrl : base + path;
    let timer = null;
    let ok = false;
    let is404 = false;
    try {
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      if (ctrl) timer = setTimeout(() => ctrl.abort(), timeoutMs);
      const resp = await fetch(url, { mode: 'cors', signal: ctrl ? ctrl.signal : undefined });
      if (resp && resp.status === 404) {
        is404 = true;
        confirmed404Count += 1;
        if (base !== null) mirrorFailStreak.delete(base);
      } else if (resp && resp.ok) {
        const type = (resp.headers.get('content-type') || '').toLowerCase();
        if (!type.includes('text/') && !type.includes('json')) {
          const blob = await resp.blob();
          if (blob.size >= AUDIO_MIN_VALID_BYTES) {
            ok = true;
            if (base !== null) {
              mirrorFailStreak.delete(base);
              try { localStorage.setItem(AUDIO_MIRROR_PREF_KEY, base); } catch (e) {}
            }
            if (timer) clearTimeout(timer);
            return new Response(blob, { status: 200, headers: { 'Content-Type': 'audio/mpeg' } });
          }
        }
      }
    } catch (e) {
      // network error / timeout / CORS: try the next mirror
    }
    if (timer) clearTimeout(timer);
    if (is404) {
      // Mirror is reachable and confirmed file does not exist on CDN — don't stall across 4 mirrors
      if (confirmed404Count >= 1) {
        missingCdnUrls.add(cdnUrl);
        return null;
      }
      continue;
    }
    if (!ok && base !== null) mirrorFailStreak.set(base, (mirrorFailStreak.get(base) || 0) + 1);
  }
  return null;
}

function assignBlobToAudio(audioEl, blob) {
  if (!audioEl || !blob) return '';
  if (audioEl._activeBlobUrl) {
    try {
      URL.revokeObjectURL(audioEl._activeBlobUrl);
    } catch (e) {}
    audioEl._activeBlobUrl = null;
  }
  const blobUrl = URL.createObjectURL(blob);
  audioEl._activeBlobUrl = blobUrl;
  audioEl.src = blobUrl;
  return blobUrl;
}

/**
 * Plays audio from CacheStorage blob if available offline, otherwise downloads from the
 * first reachable CDN mirror (and caches it for next time)
 */
async function playAudioWithCacheFallback(targetAudio, cdnUrl, onFail, isStale = () => false, timeoutMs = 7000) {
  const hasCache = typeof window !== 'undefined' && 'caches' in window;
  try {
    let cache = null;
    let resp = null;
    if (hasCache) {
      cache = await caches.open(AUDIO_CACHE_NAME);
      resp = await cache.match(cdnUrl);
    }
    if (isStale()) return;
    if (!resp) {
      const fetched = await fetchAudioFromMirrors(cdnUrl, timeoutMs);
      if (fetched && cache) {
        try { await cache.put(cdnUrl, fetched.clone()); } catch (e) {}
      }
      // A newer word was requested while we were downloading: never play this stale audio
      if (isStale()) return;
      if (!fetched) { onFail(); return; }
      resp = fetched;
    }
    const blob = await resp.blob();
    if (isStale()) return;
    assignBlobToAudio(targetAudio, blob);
    targetAudio.currentTime = 0;
    trackPlayingAudio(targetAudio);
    const p = targetAudio.play();
    if (p !== undefined) p.catch((err) => { if (!isStale() && !(err && err.name === 'AbortError')) onFail(); });
  } catch (e) {
    if (!isStale()) onFail();
  }
}

/**
 * Background warm-up of CacheStorage for words that are not bundled in the APK, so the first
 * playback in a quiz does not wait for a network round-trip.
 */
const _warmingAudioUrls = new Set();
async function warmAudioCache(cdnUrl) {
  if (!cdnUrl || typeof window === 'undefined' || !('caches' in window)) return;
  if (_warmingAudioUrls.has(cdnUrl)) return;
  _warmingAudioUrls.add(cdnUrl);
  try {
    const cache = await caches.open(AUDIO_CACHE_NAME);
    if (await cache.match(cdnUrl)) return;
    const fetched = await fetchAudioFromMirrors(cdnUrl, 5000);
    if (fetched) await cache.put(cdnUrl, fetched);
  } catch (e) {
  } finally {
    _warmingAudioUrls.delete(cdnUrl);
  }
}

/**
 * Check if a pack is downloaded
 */
function isVoicePackDownloaded(accent = 'us') {
  if (accent === 'us' || accent === 'us_base') return true; // Pre-packaged in APK!
  try {
    return localStorage.getItem(`myduo_pack_${accent}_downloaded`) === 'true';
  } catch (e) {
    return false;
  }
}

/**
 * Check if audio for a specific category is already downloaded (or pre-packaged)
 */
function isCategoryAudioDownloaded(accent = 'us', category = 'Elementary') {
  const norm = String(category || '').toLowerCase().trim();
  const isUk = accent === 'uk' || accent === 'gb' || accent === 'male';
  const targetAccent = isUk ? 'uk' : 'us';
  if (norm.includes('elementary')) {
    // US Elementary is pre-packaged in APK; UK Elementary must be downloaded
    if (!isUk) return true;
  }

  try {
    return localStorage.getItem(`myduo_cat_downloaded_${targetAccent}_${norm}`) === 'true';
  } catch (e) {
    return false;
  }
}

/**
 * Ask the browser/WebView not to evict our CacheStorage under storage pressure.
 */
async function requestPersistentStorage() {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
      if (navigator.storage.persisted && await navigator.storage.persisted()) return true;
      return await navigator.storage.persist();
    }
  } catch (e) {}
  return false;
}

/**
 * Download voice pack in background with progress callback.
 * Only studio mp3 files from our CDN mirrors are stored (no TTS fallbacks). Throws if fewer than
 * AUDIO_PACK_SUCCESS_THRESHOLD of the files could be saved, so the UI can offer "Retry" and the
 * "downloaded" flag is never set for an incomplete pack. Already cached files are not re-downloaded.
 */
async function downloadVoicePack(accent = 'us', wordList = [], onProgress = () => {}) {
  if (typeof window === 'undefined' || !('caches' in window)) {
    throw new Error('Cache API not supported');
  }
  const words = Array.isArray(wordList) ? wordList : [];
  if (words.length === 0) return { downloaded: 0, total: 0, failed: [] };

  await requestPersistentStorage();
  const cache = await caches.open(AUDIO_CACHE_NAME);

  const isUk = accent === 'uk' || accent === 'gb' || accent === 'male';
  const targetAccent = isUk ? 'uk' : 'us';

  // Unique files only (different words may map to the same file name)
  const files = new Map();
  for (const w of words) {
    const wordText = typeof w === 'string' ? w : ((w && w.word) || '');
    if (!wordText) continue;
    const { cdn } = getAudioUrls(wordText, isUk);
    if (!files.has(cdn)) files.set(cdn, wordText);
  }
  const urls = Array.from(files.keys());
  const total = urls.length;
  if (total === 0) return { downloaded: 0, total: 0, failed: [] };

  let processed = 0;
  let saved = 0;
  let failed = [];

  const saveOne = async (cdn) => {
    try {
      if (await cache.match(cdn)) return true;
      const resp = await fetchAudioFromMirrors(cdn);
      if (resp) {
        await cache.put(cdn, resp);
        return true;
      }
    } catch (e) {}
    return false;
  };

  const runPass = async (list, batchSize, reportProgress) => {
    const stillFailed = [];
    for (let i = 0; i < list.length; i += batchSize) {
      const batch = list.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (cdn) => {
          const ok = await saveOne(cdn);
          if (ok) saved++; else stillFailed.push(cdn);
          if (reportProgress) {
            processed++;
            onProgress(Math.round((processed / total) * 100), processed, total);
          }
        })
      );
    }
    return stillFailed;
  };

  failed = await runPass(urls, 12, true);
  if (failed.length > 0) {
    // One slower retry pass for files that failed (flaky network / a mirror hiccup)
    failed = await runPass(failed, 4, false);
  }

  if (saved / total < AUDIO_PACK_SUCCESS_THRESHOLD) {
    throw new Error(`Voice pack incomplete: ${saved}/${total} files saved`);
  }

  localStorage.setItem(`myduo_pack_${targetAccent}_downloaded`, 'true');
  return { downloaded: saved, total, failed };
}

/**
 * Verifies that a category flagged as "downloaded" really has its files in CacheStorage
 * (the browser may evict the cache while localStorage survives). Clears the stale flag and returns
 * false if fewer than AUDIO_PACK_SUCCESS_THRESHOLD of the files are present.
 */
async function verifyCategoryAudioInCache(accent = 'us', category = 'Elementary', wordList = []) {
  if (!isCategoryAudioDownloaded(accent, category)) return false;
  const norm = String(category || '').toLowerCase().trim();
  const isUk = accent === 'uk' || accent === 'gb' || accent === 'male';
  const targetAccent = isUk ? 'uk' : 'us';
  if (!isUk && norm.includes('elementary')) return true; // bundled in the APK
  if (typeof window === 'undefined' || !('caches' in window)) return true; // cannot verify

  const words = Array.isArray(wordList) ? wordList : [];
  if (words.length === 0) return true;
  try {
    const cache = await caches.open(AUDIO_CACHE_NAME);
    const have = new Set((await cache.keys()).map((r) => r.url));
    const wanted = new Set();
    for (const w of words) {
      const wordText = typeof w === 'string' ? w : ((w && w.word) || '');
      if (wordText) wanted.add(getAudioUrls(wordText, isUk).cdn);
    }
    if (wanted.size === 0) return true;
    let present = 0;
    wanted.forEach((u) => { if (have.has(u)) present++; });
    if (present / wanted.size >= AUDIO_PACK_SUCCESS_THRESHOLD) return true;
    try {
      localStorage.removeItem(`myduo_cat_downloaded_${targetAccent}_${norm}`);
      localStorage.removeItem(`myduo_pack_${targetAccent}_downloaded`);
    } catch (e) {}
    return false;
  } catch (e) {
    return true;
  }
}

/**
 * Download voice pack for a specific category
 */
async function downloadCategoryVoicePack(accent = 'us', category = 'Pattern', wordList = [], onProgress = () => {}) {
  const norm = String(category || '').toLowerCase().trim();
  const isUk = accent === 'uk' || accent === 'gb' || accent === 'male';
  const targetAccent = isUk ? 'uk' : 'us';
  const res = await downloadVoicePack(targetAccent, wordList, onProgress);
  try {
    localStorage.setItem(`myduo_cat_downloaded_${targetAccent}_${norm}`, 'true');
  } catch (e) {}
  return res;
}

/**
 * Preloads audio in the background so that clicking or flipping cards has 0ms latency.
 */
function preloadWordAudio(text, voiceAccentOverride = null) {
  if (!text || typeof window === 'undefined') return;
  try {
    const accent = voiceAccentOverride || getSavedVoiceAccent();
    const isUk = accent === 'uk' || accent === 'gb' || accent === 'male';
    const { local, cdn, cleanQuery } = getAudioUrls(text, isUk);
    const cacheKey = `${cleanQuery}_${isUk ? 'uk' : 'us'}`;

    if (audioCache.has(cacheKey)) return;

    const audio = new Audio();
    audio.preload = 'auto';
    // Word is not bundled in the APK -> warm CacheStorage from CDN in the background
    audio.addEventListener('error', () => { warmAudioCache(cdn); }, { once: true });
    audio.src = local;

    if (audioCache.size > 80) {
      const firstKey = audioCache.keys().next().value;
      audioCache.delete(firstKey);
    }
    audioCache.set(cacheKey, audio);
  } catch (e) {}
}

let sharedWordAudioPlayer = null;
let currentPlayingWordAudio = null;
let activeAutoplayAudio = null;
const activeWordAudioElements = new Set();

function trackPlayingAudio(audio) {
  currentPlayingWordAudio = audio;
  if (!audio) return;
  activeWordAudioElements.add(audio);
  const clear = () => {
    activeWordAudioElements.delete(audio);
    if (currentPlayingWordAudio === audio) {
      currentPlayingWordAudio = null;
    }
  };
  audio.addEventListener('ended', clear, { once: true });
  audio.addEventListener('pause', clear, { once: true });
  audio.addEventListener('error', clear, { once: true });
}

function getSharedWordAudioPlayer() {
  if (!sharedWordAudioPlayer && typeof window !== 'undefined') {
    sharedWordAudioPlayer = new Audio();
    sharedWordAudioPlayer.preload = 'auto';
  }
  return sharedWordAudioPlayer;
}

// Every speakWord() call gets its own generation number. Any asynchronous step of an older
// request (CDN download, remote TTS URL, fallback chain) checks it before playing, so a word that
// finished downloading late can never be heard on top of the next quiz word.
let speakGeneration = 0;
let activeSpeakWatchdogId = null;
let wordAudioPending = false;
// If studio audio has not started within this time after the request, it is abandoned and the
// word is spoken with instant device TTS instead (no "word heard 3-7 seconds later" effect).
const SPEAK_MAX_LATENCY_MS = 2500;
let nativeWordTtsActive = false;
let nativeWordTtsUtteranceId = null;
let nativeWordTtsFallbackTimer = null;

function clearNativeWordTtsState() {
  nativeWordTtsActive = false;
  nativeWordTtsUtteranceId = null;
  if (nativeWordTtsFallbackTimer) {
    clearTimeout(nativeWordTtsFallbackTimer);
    nativeWordTtsFallbackTimer = null;
  }
}

function abortAudioElement(el) {
  if (!el) return;
  try {
    el.onerror = null;
    el.pause();
    try { el.currentTime = 0; } catch (_) {}
    if (el === sharedWordAudioPlayer) {
      el.removeAttribute('src');
      if (typeof el.load === 'function') el.load();
    }
  } catch (e) {}
}

/**
 * Drops word audio that is still being fetched (not yet audible), e.g. when the quiz moves to the
 * next card. Audio that is already playing is left to finish naturally.
 */
function cancelPendingWordSpeech() {
  speakGeneration += 1;
  wordAudioPending = false;
  if (activeSpeakWatchdogId) {
    clearTimeout(activeSpeakWatchdogId);
    activeSpeakWatchdogId = null;
  }
}

/**
 * Stops whatever word audio is currently audible (studio mp3, Web Speech, native TTS started by
 * speakWord) without touching SFX.
 * NOTE: Does NOT increment speakGeneration so speakWord() can call it right after setting gen.
 */
function stopWordPlayback() {
  wordAudioPending = false;
  if (activeSpeakWatchdogId) {
    clearTimeout(activeSpeakWatchdogId);
    activeSpeakWatchdogId = null;
  }
  clearNativeWordTtsState();
  if (typeof window === 'undefined') return;
  if ('speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch (e) {}
  }
  try {
    if (window.AndroidAudioBridge && typeof window.AndroidAudioBridge.stopSpeech === 'function') {
      window.AndroidAudioBridge.stopSpeech();
    }
  } catch (e) {}
  for (const el of activeWordAudioElements) {
    abortAudioElement(el);
  }
  activeWordAudioElements.clear();
  if (currentPlayingWordAudio) {
    abortAudioElement(currentPlayingWordAudio);
    currentPlayingWordAudio = null;
  }
  if (sharedWordAudioPlayer) {
    abortAudioElement(sharedWordAudioPlayer);
  }
  try {
    for (const cachedEl of audioCache.values()) {
      if (cachedEl && !cachedEl.paused) {
        abortAudioElement(cachedEl);
      }
    }
  } catch (e) {}
}

function speakWithSpeechSynthesis(text, lang, isTurtleMode, gender) {
  if (typeof window === 'undefined') return;
  // Android WebView usually has no Web Speech voices: prefer the native TTS bridge
  if (window.AndroidAudioBridge && typeof window.AndroidAudioBridge.speakText === 'function') {
    try {
      const utteranceId = 'tts_word_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      clearNativeWordTtsState();
      nativeWordTtsActive = true;
      nativeWordTtsUtteranceId = utteranceId;

      const prevHandler = typeof window.onNativeTtsComplete === 'function' ? window.onNativeTtsComplete : null;
      window.onNativeTtsComplete = (doneId) => {
        if (!doneId || doneId === utteranceId) {
          clearNativeWordTtsState();
          if (window.onNativeTtsComplete) {
            window.onNativeTtsComplete = prevHandler && prevHandler !== window.onNativeTtsComplete ? prevHandler : null;
          }
        } else if (prevHandler) {
          try { prevHandler(doneId); } catch (_) {}
        }
      };

      const safetyMs = Math.max(2500, String(text || '').length * 160);
      nativeWordTtsFallbackTimer = setTimeout(() => {
        if (nativeWordTtsUtteranceId === utteranceId) {
          clearNativeWordTtsState();
        }
      }, safetyMs);

      const started = window.AndroidAudioBridge.speakText(
        text,
        lang || 'en-US',
        utteranceId,
        isTurtleMode ? 0.6 : 0.9
      );
      if (started) {
        return;
      }
      clearNativeWordTtsState();
    } catch (e) {
      clearNativeWordTtsState();
    }
  }
  if (!('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang || 'en-US';

    const voice = getPreferredVoice(gender);
    if (voice) {
      utterance.voice = voice;
      if (voice.lang) utterance.lang = voice.lang;
    }

    if (gender === 'male' || gender === 'uk') {
      utterance.pitch = 0.95;
      utterance.rate = isTurtleMode ? 0.45 : 0.88;
    } else {
      utterance.pitch = 1.02;
      utterance.rate = isTurtleMode ? 0.45 : 0.90;
    }

    window.speechSynthesis.speak(utterance);
  } catch (e) {}
}

/**
 * Speaks the given text exclusively with high-definition studio cloud audio,
 * supporting British and American accents without any dual-voice overlap.
 */
function speakWord(text, wordId = null, lang = null, voiceAccentOverride = null, forcePlay = false) {
  if (!text || (isAudioMuted() && !forcePlay)) {
    return false;
  }

  // 1. New request: invalidate all pending async playback of previous words and silence them
  speakGeneration += 1;
  const gen = speakGeneration;
  const isStale = () => gen !== speakGeneration;
  stopWordPlayback();
  wordAudioPending = true;

  // 2. Track consecutive clicks for Turtle Mode (🐢 slow speed on every 3rd playback: 3, 6, 9...)
  try {
    const user = JSON.parse(localStorage.getItem('myduo_current_user') || 'null');
    const userId = user && user.id ? String(user.id) : (localStorage.getItem('myduo_guest_device_id') || 'guest');
    const audioKey = `myduo_audio_clicks_${userId}`;
    localStorage.setItem(audioKey, String(Number(localStorage.getItem(audioKey) || 0) + 1));
  } catch (e) {}

  const key = wordId || text;
  if (currentWordKey === key) {
    clickCount += 1;
  } else {
    currentWordKey = key;
    clickCount = 1;
  }

  const isTurtleMode = clickCount > 0 && (clickCount % 3 === 0);
  const accent = voiceAccentOverride || getSavedVoiceAccent();
  const isUk = accent === 'uk' || accent === 'gb' || accent === 'male';
  const targetLang = lang || (isUk ? 'en-GB' : 'en-US');

  const { local, cdn, primary, fallback, cleanQuery } = getAudioUrls(text, isUk);
  const cacheKey = `${cleanQuery}_${isUk ? 'uk' : 'us'}`;
  const cachedAudio = audioCache.get(cacheKey);
  const player = getSharedWordAudioPlayer();

  const target = cachedAudio || player;

  // 3. Latency watchdog: slow studio audio is replaced by instant TTS instead of playing late.
  //    MUST be cleared both when HTMLAudio playback starts AND when Stage 4 ttsFallback runs
  //    (otherwise the watchdog fires mid-sentence and restarts TTS from the beginning!).
  let audioStarted = false;
  const speakStartedAt = Date.now();
  const clearWatchdogAndListeners = () => {
    if (activeSpeakWatchdogId) {
      clearTimeout(activeSpeakWatchdogId);
      activeSpeakWatchdogId = null;
    }
    if (target) {
      target.removeEventListener('playing', markAudioStarted);
      target.removeEventListener('timeupdate', markAudioStarted);
    }
  };
  const markAudioStarted = () => {
    if (isStale()) {
      clearWatchdogAndListeners();
      return;
    }
    wordAudioPending = false;
    audioStarted = true;
    clearWatchdogAndListeners();
  };

  const ttsFallback = () => {
    if (isStale() || audioStarted) return;
    wordAudioPending = false;
    audioStarted = true;
    clearWatchdogAndListeners();
    speakWithSpeechSynthesis(text, targetLang, isTurtleMode, isUk ? 'uk' : 'us');
  };

  if (!target) {
    ttsFallback();
    return isTurtleMode;
  }

  target.addEventListener('playing', markAudioStarted);
  target.addEventListener('timeupdate', markAudioStarted);
  activeSpeakWatchdogId = setTimeout(() => {
    activeSpeakWatchdogId = null;
    if (isStale() || audioStarted) {
      clearWatchdogAndListeners();
      return;
    }
    if (target.currentTime > 0 && !target.paused && !target.ended) {
      markAudioStarted();
      return;
    }
    wordAudioPending = false;
    audioStarted = true;
    speakGeneration += 1; // abandon the slow chain of this request
    clearWatchdogAndListeners();
    abortAudioElement(target);
    speakWithSpeechSynthesis(text, targetLang, isTurtleMode, isUk ? 'uk' : 'us');
  }, SPEAK_MAX_LATENCY_MS);

  // 4. Fallback chain: 0 = local (APK) -> 1 = CacheStorage / CDN mirrors -> 2 = Google TTS ->
  //    3 = Youdao -> 4 = device TTS. Each stage fails at most once (play() rejection and the
  //    'error' event of the same stage don't skip a stage).
  let stage = 0;
  const failAt = (s) => (err) => {
    if (err && err.name === 'AbortError') return;
    if (stage !== s || isStale() || audioStarted) return;
    stage = s + 1;
    runStage();
  };
  const playRemote = (url) => {
    const remainingMs = SPEAK_MAX_LATENCY_MS - (Date.now() - speakStartedAt);
    if (remainingMs < 800) {
      target.onerror = null;
      ttsFallback();
      return;
    }
    target.src = url;
    target.currentTime = 0;
    trackPlayingAudio(target);
    const p = target.play();
    if (p !== undefined) {
      p.then(() => { if (!isStale()) markAudioStarted(); }).catch(failAt(stage));
    }
  };
  const runStage = () => {
    if (isStale() || audioStarted) return;
    target.onerror = failAt(stage);
    if (stage === 1) {
      playAudioWithCacheFallback(target, cdn, failAt(1), isStale, 1200);
    } else if (stage === 2) {
      playRemote(primary);
    } else if (stage === 3) {
      playRemote(fallback);
    } else if (stage >= 4) {
      target.onerror = null;
      ttsFallback();
    }
  };

  try {
    target.playbackRate = isTurtleMode ? 0.62 : 1.0;
    if (target === player) {
      player.src = local;
    }
    try { target.currentTime = 0; } catch (e) {}
    trackPlayingAudio(target);
    target.onerror = failAt(0);
    const playPromise = target.play();
    if (playPromise !== undefined) {
      playPromise.then(() => { if (!isStale()) markAudioStarted(); }).catch(failAt(0));
    }
  } catch (e) {
    ttsFallback();
  }

  return isTurtleMode;
}

let coinAudio = null;

function getCoinAudio() {
  if (!coinAudio && typeof window !== 'undefined') {
    try {
      coinAudio = new Audio('./assets/audio/coin.mp3');
      coinAudio.preload = 'auto';
    } catch (e) {
      console.warn('Failed to initialize coin audio:', e);
    }
  }
  return coinAudio;
}

/**
 * Plays the exact metallic coin sound provided by user (coin.mp3)
 */
function playCoinDropSound() {
  if (isAudioMuted() || isSfxMuted()) return;
  try {
    const audio = getCoinAudio();
    if (audio) {
      audio.currentTime = 0;
      audio.volume = 0.4;
      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise.catch((e) => {
          console.warn('Coin audio play prevented:', e);
        });
      }
    }
  } catch (e) {
    console.warn('Coin drop sound skipped:', e);
  }
}

/**
 * Plays a mechanical stopwatch ticking sound (Web Audio API)
 */
function playStopwatchTickSound(isUrgent = false) {
  if (isAudioMuted() || isSfxMuted()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isUrgent ? 'sawtooth' : 'triangle';
    const freq = isUrgent ? 1100 : 820;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.45, now + 0.035);

    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(isUrgent ? 0.24 : 0.16, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.035);
  } catch (e) {
    console.warn('Tick audio skipped:', e);
  }
}

/**
 * Plays a funny comic synthesized fart sound upon pairs timeout failure (Web Audio API)
 */
function playFartSound() {
  if (isAudioMuted() || isSfxMuted()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Low frequency carrier oscillator
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(108, now);
    osc.frequency.linearRampToValueAtTime(76, now + 0.18);
    osc.frequency.linearRampToValueAtTime(88, now + 0.35);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.68);

    // 2. LFO for fluttering/rippling vibration effect
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sawtooth';
    lfo.frequency.setValueAtTime(32, now);
    lfo.frequency.linearRampToValueAtTime(22, now + 0.68);
    lfoGain.gain.setValueAtTime(42, now);
    lfo.connect(osc.frequency);

    // 3. Lowpass filter with juicy resonance
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(480, now);
    filter.frequency.exponentialRampToValueAtTime(140, now + 0.68);
    filter.Q.setValueAtTime(4.2, now);

    oscGain.gain.setValueAtTime(0.01, now);
    oscGain.gain.linearRampToValueAtTime(0.48, now + 0.04);
    oscGain.gain.linearRampToValueAtTime(0.38, now + 0.35);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.68);

    osc.connect(filter);
    filter.connect(oscGain);
    oscGain.connect(ctx.destination);

    lfo.start(now);
    osc.start(now);
    lfo.stop(now + 0.68);
    osc.stop(now + 0.68);
  } catch (e) {
    console.warn('Fart audio effect skipped:', e);
  }
}

function isWordAudioPlaying() {
  if (wordAudioPending || nativeWordTtsActive) {
    return true;
  }
  for (const el of activeWordAudioElements) {
    if (el && !el.paused && !el.ended) {
      return true;
    }
  }
  if (currentPlayingWordAudio && !currentPlayingWordAudio.paused && !currentPlayingWordAudio.ended && currentPlayingWordAudio.currentTime > 0) {
    return true;
  }
  const player = sharedWordAudioPlayer;
  if (player && !player.paused && !player.ended && player.currentTime > 0) {
    return true;
  }
  if (activeAutoplayAudio && !activeAutoplayAudio.paused && !activeAutoplayAudio.ended && activeAutoplayAudio.currentTime > 0) {
    return true;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    if (window.speechSynthesis.speaking) return true;
  }
  return false;
}

function resetAudioCounter() {
  currentWordKey = null;
  clickCount = 0;
}

let sharedAutoplayAudio = null;

function getAutoplayAudio() {
  if (!sharedAutoplayAudio && typeof window !== 'undefined') {
    try {
      sharedAutoplayAudio = new Audio();
      sharedAutoplayAudio.preload = 'auto';
    } catch (e) {}
  }
  return sharedAutoplayAudio;
}

/**
 * Primes and unlocks audio context and speech synthesis during user gesture (e.g. tapping "Слушать")
 */
function primeAudioForAutoplay() {
  if (typeof window === 'undefined') return;
  try {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume();
    }
  } catch (e) {}

  try {
    const audio = getAutoplayAudio();
    if (audio) {
      audio.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
      const p = audio.play();
      if (p !== undefined) {
        p.then(() => {
          audio.pause();
          audio.currentTime = 0;
        }).catch(() => {});
      }
    }
  } catch (e) {}

  if ('speechSynthesis' in window) {
    try {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
      const u = new SpeechSynthesisUtterance(' ');
      u.volume = 0.01;
      window.speechSynthesis.speak(u);
    } catch (e) {}
  }
}

function stopAllAudio() {
  // Invalidate any pending (still downloading) word playback so it can't start later
  speakGeneration += 1;
  if (currentPlayingWordAudio) {
    try {
      currentPlayingWordAudio.pause();
    } catch (e) {}
  }
  nativeWordTtsActive = false;
  if (activeAutoplayAudio) {
    try {
      activeAutoplayAudio.pause();
      activeAutoplayAudio.currentTime = 0;
    } catch (e) {}
    activeAutoplayAudio = null;
  }
  if (sharedAutoplayAudio) {
    try {
      sharedAutoplayAudio.pause();
      sharedAutoplayAudio.currentTime = 0;
    } catch (e) {}
  }
  if (sharedWordAudioPlayer) {
    try {
      sharedWordAudioPlayer.pause();
      sharedWordAudioPlayer.currentTime = 0;
    } catch (e) {}
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      if (window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel();
      }
    } catch (e) {}
  }
  if (typeof window !== 'undefined' && window.AndroidAudioBridge && typeof window.AndroidAudioBridge.stopSpeech === 'function') {
    try {
      window.AndroidAudioBridge.stopSpeech();
    } catch (e) {}
  }
}

/**
 * Intelligently scores and selects the most natural, human-sounding neural voice
 * for the target language, heavily prioritizing Neural/Natural voices (Edge Natural, Chrome Google Neural, Apple Siri)
 * and filtering out robotic legacy desktop voices (like Microsoft Irina / Pavel SAPI).
 */
function getPreferredVoiceForTargetLang(langCode = 'ru', fullLang = 'ru-RU', preferredGender = 'female') {
  loadVoices();
  const voices = (typeof window !== 'undefined' && window.speechSynthesis && window.speechSynthesis.getVoices().length > 0)
    ? window.speechSynthesis.getVoices()
    : cachedVoices;

  if (!voices || voices.length === 0) return { voice: null, isRobotic: false };

  const targetCode = (langCode || 'ru').toLowerCase().trim();
  const fullCode = (fullLang || 'ru-RU').toLowerCase().trim();
  const targetGender = (preferredGender || 'female').toLowerCase();

  const candidates = voices.filter(v => {
    if (!v.lang) return false;
    const l = v.lang.toLowerCase().replace('_', '-');
    return l === fullCode || l.startsWith(targetCode + '-') || l === targetCode;
  });

  if (candidates.length === 0) return { voice: null, isRobotic: false };

  function scoreVoice(v) {
    const name = (v.name || '').toLowerCase();
    const l = (v.lang || '').toLowerCase().replace('_', '-');
    let pts = 0;

    // 1. Extreme bonus for Modern Neural / Natural voices (Edge Natural, Windows 11 Neural, Chrome Neural)
    if (name.includes('natural')) pts += 160;
    if (name.includes('neural')) pts += 140;
    if (name.includes('online')) pts += 120;

    // 2. High bonus for Google Cloud / Android Speech Services / Apple Siri / Yandex
    if (name.includes('google')) pts += 100;
    if (name.includes('premium') || name.includes('enhanced')) pts += 80;
    if (name.includes('siri') || name.includes('yandex') || name.includes('alisa')) pts += 70;

    // 3. Gender matching bonus
    const isMaleKeyword = name.includes('dmitriy') || name.includes('david') || name.includes('pavel') || name.includes('guy') || name.includes('filipp') || name.includes('maxim') || name.includes('male');
    const isFemaleKeyword = name.includes('svetlana') || name.includes('daria') || name.includes('zira') || name.includes('irina') || name.includes('tatyana') || name.includes('milena') || name.includes('alena') || name.includes('female');

    if (targetGender === 'male' || targetGender === 'uk') {
      if (isMaleKeyword) pts += 40;
      if (isFemaleKeyword) pts -= 20;
    } else {
      if (isFemaleKeyword) pts += 40;
      if (isMaleKeyword) pts -= 20;
    }

    // 4. Heavy penalty for legacy robotic SAPI / Desktop synthesizer voices (Irina, Pavel, etc.)
    if (name.includes('desktop') || name.includes('irina') || name.includes('pavel') || name.includes('sapi')) {
      pts -= 90;
    }

    // 5. Exact locale match bonus
    if (l === fullCode) pts += 15;
    if (v.default) pts += 5;

    return pts;
  }

  candidates.sort((a, b) => scoreVoice(b) - scoreVoice(a));
  const bestVoice = candidates[0];
  const isRobotic = scoreVoice(bestVoice) <= 0;

  return { voice: bestVoice, isRobotic };
}

/**
 * Speaks arbitrary text in specified language (e.g. 'ru', 'uk', 'en') and returns a Promise that resolves ONLY when speech completely ends.
 */
function speakTextInLangAsync(text, langCode = 'ru') {
  return new Promise((resolve) => {
    if (!text || typeof window === 'undefined') {
      return resolve();
    }

    stopAllAudio();

    // Sanitize punctuation for TTS: do NOT pronounce signs (commas, brackets, dashes, slashes, etc.)
    // Convert brackets, slashes, and standalone dashes into commas/dots so TTS naturally breathes and pauses without vocalizing sign names
    let clean = String(text);
    // 0. Normalize dotted a.m./p.m. and hour-word + AM/PM so TTS treats it as a single time unit without sentence-break pause
    clean = clean.replace(/\b([ap])\.\s*m\.?/gi, (_, ap) => `${ap.toUpperCase()}M`);
    const ttsHourMap = {
      one: '1', two: '2', three: '3', four: '4', five: '5', six: '6',
      seven: '7', eight: '8', nine: '9', ten: '10', eleven: '11', twelve: '12',
    };
    clean = clean.replace(
      /\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+(AM|PM)\b/gi,
      (_, word, period) => `${ttsHourMap[word.toLowerCase()]} ${period.toUpperCase()}`,
    );
    // 1. Remove quotes and decorative marks
    clean = clean.replace(/["'«»`“”„]/g, '');
    // 2. Replace slashes, semicolons, colons, vertical bars with commas for natural pause (avoids saying "дробь" / "слэш")
    clean = clean.replace(/[\/\\;:|]/g, ', ');
    // 3. Replace standalone dashes or em-dashes (surrounded by spaces) with comma for natural pause (avoids saying "тире")
    // while preserving word-internal hyphens like "кем-то", "кое-кто", "из-за"
    clean = clean.replace(/\s+[-–—]+\s+/g, ', ');
    clean = clean.replace(/(^|\s)[-–—]+/g, '$1, ');
    clean = clean.replace(/[-–—]+(\s|$)/g, ', $1');
    // 4. Replace brackets/parentheses with commas so speech engine pauses naturally around explanations without saying "скобка"
    clean = clean.replace(/[\(\)\[\]\{\}]/g, ', ');
    // 5. Remove symbols that could be vocalized as words
    clean = clean.replace(/[_*~^#@<>=+]/g, ' ');
    // 6. Clean up duplicate punctuation and spacing
    clean = clean.replace(/\s+([,.:!?])/g, '$1');
    clean = clean.replace(/,\s*,+/g, ',');
    clean = clean.replace(/\.\s*\.+/g, '.');
    clean = clean.replace(/,\s*\./g, '.');
    clean = clean.replace(/\.\s*,/g, '.');
    clean = clean.replace(/[!?]\s*,\s*/g, ' ');
    // 7. Ensure space after punctuation
    clean = clean.replace(/,([^\s])/g, ', $1');
    clean = clean.replace(/\.([^\s])/g, '. $1');
    // 8. Trim leading/trailing punctuation and whitespace
    clean = clean.replace(/^[\s,.-]+|[\s,.-]+$/g, '').trim();
    clean = clean.replace(/\s+/g, ' ');

    if (!clean) return resolve();

    const spokenText = clean;

    const BCP47_LANG_MAP = {
      ru: 'ru-RU',
      uk: 'uk-UA',
      en: 'en-US',
      de: 'de-DE',
      es: 'es-MX',
      fr: 'fr-FR',
      pl: 'pl-PL',
      tr: 'tr-TR',
      it: 'it-IT',
      ro: 'ro-RO',
      bg: 'bg-BG',
      hu: 'hu-HU',
      el: 'el-GR',
      da: 'da-DK',
      lv: 'lv-LV',
      lt: 'lt-LT',
      pt: 'pt-BR',
      sk: 'sk-SK',
      sl: 'sl-SI',
      fi: 'fi-FI',
      hr: 'hr-HR',
      cs: 'cs-CZ',
      sv: 'sv-SE',
      et: 'et-EE',
      hi: 'hi-IN',
      bn: 'bn-BD',
      ar: 'ar-SA',
      fa: 'fa-IR',
      ur: 'ur-PK',
      id: 'id-ID',
      vi: 'vi-VN',
      th: 'th-TH',
      ko: 'ko-KR',
      ja: 'ja-JP',
      zh: 'zh-CN',
      kk: 'kk-KZ',
    };
    const normLang = String(langCode || 'ru').toLowerCase().trim();
    const fullLang = BCP47_LANG_MAP[normLang] || (normLang.includes('-') ? normLang : `${normLang}-${normLang.toUpperCase()}`);

    let resolved = false;
    let resumeInterval = null;

    const finish = () => {
      if (!resolved) {
        resolved = true;
        if (resumeInterval) {
          clearInterval(resumeInterval);
          resumeInterval = null;
        }
        window.__activeSpeechUtterance = null;
        if (window.__activeSpeechTimer) {
          clearTimeout(window.__activeSpeechTimer);
          window.__activeSpeechTimer = null;
        }
        setTimeout(resolve, 350); // 350ms guaranteed natural cadence gap
      }
    };

    function playNetworkTts(onFail = null) {
      if (resolved) return;
      try {
        const audio = getAutoplayAudio() || new Audio();
        activeAutoplayAudio = audio;
        audio.playbackRate = 1.0;

        // Primary online TTS: Google Translate modern TTS provides natural neural cloud voice
        const googleUrl1 = `https://translate.google.com/translate_tts?ie=UTF-8&tl=${encodeURIComponent(normLang)}&client=gtx&q=${encodeURIComponent(spokenText)}`;
        const googleUrl2 = `https://translate.google.com/translate_tts?ie=UTF-8&tl=${encodeURIComponent(normLang)}&client=tw-ob&q=${encodeURIComponent(spokenText)}`;

        let triedFallback = false;
        audio.src = googleUrl1;
        audio.currentTime = 0;

        const maxDurationMs = Math.max(5000, spokenText.length * 220);
        const fallbackTimer = setTimeout(finish, maxDurationMs);
        window.__activeSpeechTimer = fallbackTimer;

        audio.onended = () => {
          clearTimeout(fallbackTimer);
          finish();
        };

        const tryFallbackOrFinish = () => {
          if (!triedFallback) {
            triedFallback = true;
            try {
              audio.src = googleUrl2;
              audio.currentTime = 0;
              const p2 = audio.play();
              if (p2 !== undefined) {
                p2.catch(() => {
                  clearTimeout(fallbackTimer);
                  if (typeof onFail === 'function') onFail();
                  else finish();
                });
              }
            } catch (e) {
              clearTimeout(fallbackTimer);
              if (typeof onFail === 'function') onFail();
              else finish();
            }
          } else {
            clearTimeout(fallbackTimer);
            if (typeof onFail === 'function') onFail();
            else finish();
          }
        };

        audio.onerror = tryFallbackOrFinish;

        const p = audio.play();
        if (p !== undefined) {
          p.catch(tryFallbackOrFinish);
        }
      } catch (e) {
        if (typeof onFail === 'function') onFail();
        else finish();
      }
    }

    function speakWithSynthesis(voice) {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        return playNetworkTts();
      }
      try {
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }

        const utterance = new SpeechSynthesisUtterance(spokenText);
        utterance.lang = fullLang;
        utterance.rate = 1.0; // Steady, natural, unhurried cadence matching normal human speech
        utterance.pitch = (gender === 'male' || gender === 'uk') ? 0.98 : 1.0;
        if (voice) {
          utterance.voice = voice;
          if (voice.lang) utterance.lang = voice.lang;
        }

        // Global reference to prevent Chrome garbage-collection bug
        window.__activeSpeechUtterance = utterance;

        utterance.onend = finish;
        utterance.onerror = () => {
          if (resumeInterval) {
            clearInterval(resumeInterval);
            resumeInterval = null;
          }
          if (window.__activeSpeechTimer) {
            clearTimeout(window.__activeSpeechTimer);
            window.__activeSpeechTimer = null;
          }
          window.__activeSpeechUtterance = null;
          playNetworkTts();
        };

        // iOS keep-alive while speech synthesis runs
        resumeInterval = setInterval(() => {
          if (window.speechSynthesis && window.speechSynthesis.paused) {
            window.speechSynthesis.resume();
          }
        }, 200);

        const expectedMs = Math.max(3500, spokenText.length * 180);
        window.__activeSpeechTimer = setTimeout(finish, expectedMs);

        window.speechSynthesis.speak(utterance);
      } catch (e) {
        playNetworkTts();
      }
    }

    // 1. Primary Native Android TTS Bridge (Android APK: 100% offline, native OS Google Speech Services, works with screen off)
    if (typeof window !== 'undefined' && window.AndroidAudioBridge && typeof window.AndroidAudioBridge.speakText === 'function') {
      const utteranceId = 'tts_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
      let handled = false;
      const finishNative = () => {
        if (!handled) {
          handled = true;
          window.onNativeTtsComplete = null;
          if (window.__activeSpeechTimer) {
            clearTimeout(window.__activeSpeechTimer);
            window.__activeSpeechTimer = null;
          }
          setTimeout(resolve, 350);
        }
      };

      window.onNativeTtsComplete = (doneId) => {
        if (!doneId || doneId === utteranceId) {
          finishNative();
        }
      };

      const expectedMs = Math.max(3500, spokenText.length * 200);
      window.__activeSpeechTimer = setTimeout(finishNative, expectedMs);

      try {
        const started = window.AndroidAudioBridge.speakText(spokenText, normLang, utteranceId);
        if (started) return;
      } catch (e) {
        console.warn('Native TTS bridge call failed, falling back:', e);
      }
    }

    const gender = getSavedVoiceGender();
    const { voice: matchedVoice, isRobotic } = getPreferredVoiceForTargetLang(normLang, fullLang, gender);

    // If only legacy robotic desktop synthesizer voices (like Windows Microsoft Irina) are installed,
    // play Google Cloud neural online audio first so speech sounds human and warm!
    // If offline, it smoothly falls back to local synthesis.
    if (isRobotic) {
      playNetworkTts(() => {
        speakWithSynthesis(matchedVoice);
      });
      return;
    }

    // Web Speech API fallback (browsers)
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      speakWithSynthesis(matchedVoice);
      return;
    }

    // No voice in local list and no speech synthesis, use network TTS
    playNetworkTts();
  });
}

/**
 * Speaks an English word asynchronously and returns a Promise ONLY when speech completely ends.
 * Supports customizable playback speed (e.g. 0.80 for 1st repetition, 0.90 for 2nd repetition).
 */
function speakWordAsync(text, isUk = null, speedRate = 1.0) {
  return new Promise(async (resolve) => {
    if (!text || typeof window === 'undefined') return resolve();

    stopAllAudio();

    const targetSpeed = Number(speedRate) || 1.0;
    const accent = isUk !== null ? (isUk ? 'uk' : 'us') : getSavedVoiceAccent();
    const isUkAccent = accent === 'uk' || accent === 'gb' || accent === 'male';
    const langCode = isUkAccent ? 'en-GB' : 'en-US';
    const { local, cdn } = getAudioUrls(text, isUkAccent);

    let resolved = false;
    let resumeInterval = null;

    const finish = () => {
      if (!resolved) {
        resolved = true;
        if (resumeInterval) {
          clearInterval(resumeInterval);
          resumeInterval = null;
        }
        if (activeAutoplayAudio === audio) {
          activeAutoplayAudio = null;
        }
        window.__activeSpeechUtterance = null;
        if (window.__activeSpeechTimer) {
          clearTimeout(window.__activeSpeechTimer);
          window.__activeSpeechTimer = null;
        }
        setTimeout(resolve, 150);
      }
    };

    function speakViaNativeAndroidTts() {
      if (resolved) return true;
      if (typeof window !== 'undefined' && window.AndroidAudioBridge && typeof window.AndroidAudioBridge.speakText === 'function') {
        const utteranceId = 'tts_en_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
        window.onNativeTtsComplete = (doneId) => {
          if (!doneId || doneId === utteranceId) {
            window.onNativeTtsComplete = null;
            finish();
          }
        };
        const safetyMs = Math.max(2500, text.length * 180);
        window.__activeSpeechTimer = setTimeout(finish, safetyMs);
        try {
          const started = window.AndroidAudioBridge.speakText(text, langCode, utteranceId, targetSpeed);
          if (started) return true;
        } catch (e) {
          console.warn('Native English TTS failed:', e);
        }
      }
      return false;
    }

    function playSpeechFallback() {
      clearTimeout(maxTimer);
      if (typeof window !== 'undefined' && window.AndroidAudioBridge) {
        if (speakViaNativeAndroidTts()) return;
      }
      if ('speechSynthesis' in window) {
        try {
          if (window.speechSynthesis.paused) {
            window.speechSynthesis.resume();
          }
          const utterance = new SpeechSynthesisUtterance(text);
          utterance.lang = langCode;
          utterance.rate = targetSpeed;
          window.__activeSpeechUtterance = utterance;
          utterance.onend = finish;
          utterance.onerror = finish;

          resumeInterval = setInterval(() => {
            if (window.speechSynthesis && window.speechSynthesis.paused) {
              window.speechSynthesis.resume();
            }
          }, 200);

          const synthTimeout = setTimeout(finish, Math.max(2500, text.length * 180));
          window.__activeSpeechTimer = synthTimeout;

          window.speechSynthesis.speak(utterance);
        } catch (e) {
          finish();
        }
      } else {
        finish();
      }
    }

    const maxTimer = setTimeout(() => {
      if (typeof window !== 'undefined' && window.AndroidAudioBridge) {
        if (speakViaNativeAndroidTts()) return;
      }
      finish();
    }, 4500);
    window.__activeSpeechTimer = maxTimer;

    const audio = getAutoplayAudio() || new Audio();
    activeAutoplayAudio = audio;
    audio.playbackRate = targetSpeed;

    audio.onended = () => {
      clearTimeout(maxTimer);
      finish();
    };

    // Level 1: Check downloaded voice packs in device CacheStorage (100% offline studio quality)
    let cachedBlob = null;
    const hasCache = typeof window !== 'undefined' && 'caches' in window;
    if (hasCache) {
      try {
        const cache = await caches.open(AUDIO_CACHE_NAME);
        const match = (await cache.match(cdn)) || (await cache.match(local));
        if (match) {
          const blob = await match.blob();
          if (blob && blob.size >= AUDIO_MIN_VALID_BYTES) {
            cachedBlob = blob;
          }
        }
      } catch (e) {}
    }

    if (cachedBlob) {
      assignBlobToAudio(audio, cachedBlob);
      audio.currentTime = 0;
      audio.onerror = () => {
        if (typeof window !== 'undefined' && window.AndroidAudioBridge) {
          if (speakViaNativeAndroidTts()) return;
        }
        playSpeechFallback();
      };
      const pCached = audio.play();
      if (pCached !== undefined) {
        pCached.catch(() => {
          if (typeof window !== 'undefined' && window.AndroidAudioBridge) {
            if (speakViaNativeAndroidTts()) return;
          }
          playSpeechFallback();
        });
      }
      return;
    }

    // Level 2 & 3: Try local bundled APK file -> then fast jsDelivr CDN -> then Native TTS
    let stageLock = false;
    let triedCdn = false;

    const handleStageError = async () => {
      if (stageLock || resolved) return;
      stageLock = true;
      setTimeout(() => { stageLock = false; }, 50);

      // Level 3: Fetch studio mp3 from fast CDN mirrors with 1.5s timeout
      if (!triedCdn) {
        triedCdn = true;
        try {
          const fetched = await fetchAudioFromMirrors(cdn, 1500);
          if (fetched && !resolved) {
            if (hasCache) {
              try {
                const cache = await caches.open(AUDIO_CACHE_NAME);
                await cache.put(cdn, fetched.clone());
              } catch (_) {}
            }
            const blob = await fetched.blob();
            if (blob && blob.size >= AUDIO_MIN_VALID_BYTES && !resolved) {
              assignBlobToAudio(audio, blob);
              audio.currentTime = 0;
              audio.playbackRate = targetSpeed;
              const pMirr = audio.play();
              if (pMirr !== undefined) pMirr.catch(handleStageError);
              return;
            }
          }
        } catch (_) {}
      }

      // Level 4: Immediate native Android TTS fallback
      if (typeof window !== 'undefined' && window.AndroidAudioBridge) {
        if (speakViaNativeAndroidTts()) return;
      }
      playSpeechFallback();
    };

    audio.onerror = handleStageError;
    audio.src = local;
    audio.currentTime = 0;

    const p = audio.play();
    if (p !== undefined) {
      p.catch(handleStageError);
    }
  });
}

let activeWakeLock = null;

/**
 * Requests a screen wake lock to prevent the mobile screen from sleeping/locking during card autoplay.
 */
async function requestScreenWakeLock() {
  if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
  try {
    if (!activeWakeLock || activeWakeLock.released) {
      activeWakeLock = await navigator.wakeLock.request('screen');
      activeWakeLock.addEventListener('release', () => {
        activeWakeLock = null;
      });
    }
  } catch (err) {}
}

/**
 * Releases the screen wake lock when autoplay stops or finishes.
 */
function releaseScreenWakeLock() {
  if (activeWakeLock) {
    try {
      activeWakeLock.release();
    } catch (e) {}
    activeWakeLock = null;
  }
}

// Automatically re-acquire wake lock if page visibility returns while autoplay or mini-game is active
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && typeof window !== 'undefined' && (window.__favsAutoplayRunning || window.__gameKeepScreenOn)) {
      requestScreenWakeLock();
    }
  });
}

/**
 * Legacy Safari silent audio anchor removed: App is built for Android
 * and uses native Android BackgroundAudioService and WakeLock.
 */
function startSilentAudioAnchor() {}
function stopSilentAudioAnchor() {}

/**
 * Interfaces with native Android foreground service bridge if running in APK
 */
function startNativeBackgroundPlayback(word = '', translation = '') {
  if (typeof window !== 'undefined' && window.AndroidAudioBridge && typeof window.AndroidAudioBridge.startBackgroundMode === 'function') {
    try {
      window.AndroidAudioBridge.startBackgroundMode(String(word || ''), String(translation || ''));
    } catch (e) {}
  }
}

function updateNativeBackgroundPlayback(word = '', translation = '', isPlaying = true) {
  if (typeof window !== 'undefined' && window.AndroidAudioBridge && typeof window.AndroidAudioBridge.updateNotification === 'function') {
    try {
      window.AndroidAudioBridge.updateNotification(String(word || ''), String(translation || ''), Boolean(isPlaying));
    } catch (e) {}
  }
}

function stopNativeBackgroundPlayback() {
  if (typeof window !== 'undefined' && window.AndroidAudioBridge && typeof window.AndroidAudioBridge.stopBackgroundMode === 'function') {
    try {
      window.AndroidAudioBridge.stopBackgroundMode();
    } catch (e) {}
  }
}

let mediaSessionHandlersRegistered = false;

function setupMediaSessionHandlers() {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
  if (mediaSessionHandlersRegistered) return;
  mediaSessionHandlersRegistered = true;

  try {
    navigator.mediaSession.setActionHandler('play', () => {
      if (typeof window.onBackgroundAudioToggle === 'function') {
        window.onBackgroundAudioToggle(true);
      }
    });
    navigator.mediaSession.setActionHandler('pause', () => {
      if (typeof window.onBackgroundAudioToggle === 'function') {
        window.onBackgroundAudioToggle(false);
      }
    });
    navigator.mediaSession.setActionHandler('nexttrack', () => {
      if (typeof window.onBackgroundAudioNext === 'function') {
        window.onBackgroundAudioNext();
      }
    });
    navigator.mediaSession.setActionHandler('previoustrack', () => {
      if (typeof window.onBackgroundAudioPrev === 'function') {
        window.onBackgroundAudioPrev();
      }
    });
  } catch (e) {}
}

/**
 * Updates MediaSession status for mobile background audio priority, lock screen widget, and headphones controls
 */
function updateMediaSessionStatus(isPlaying, currentWord = null, translationText = '') {
  if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
    try {
      setupMediaSessionHandlers();
      if (isPlaying) {
        navigator.mediaSession.playbackState = 'playing';
        if (currentWord && currentWord.word) {
          const artistText = translationText || currentWord.translation || 'English Breakfast';
          let artworkList = [
            { src: 'assets/icons/icon-192x192.png', sizes: '192x192', type: 'image/png' },
            { src: 'favicon.png', sizes: '512x512', type: 'image/png' },
          ];
          try {
            const loc = window.location.href;
            const baseUrl = loc.substring(0, loc.lastIndexOf('/') + 1);
            artworkList = [
              { src: new URL('assets/icons/icon-192x192.png', baseUrl).href, sizes: '192x192', type: 'image/png' },
              { src: new URL('favicon.png', baseUrl).href, sizes: '512x512', type: 'image/png' },
            ];
          } catch (e) {}
          navigator.mediaSession.metadata = new MediaMetadata({
            title: currentWord.word,
            artist: artistText,
            album: 'English Breakfast • ' + (t('favorites') || 'Favorites'),
            artwork: artworkList,
          });
        }
      } else {
        navigator.mediaSession.playbackState = 'paused';
      }
    } catch (e) {}
  }
}

const playAudio = speakWord;

export const AudioService = {
  cancelPendingWordSpeech,
  stopWordPlayback,
  speakWord,
  speakWordAsync,
  speakTextInLangAsync,
  stopAllAudio,
  playAudio,
  preloadWordAudio,
  resetAudioCounter,
  playSuccessSound,
  playErrorSound,
  playCasinoRollSound,
  playCoinDropSound,
  playFanfareSound,
  playStopwatchTickSound,
  playFartSound,
  setSavedVoiceGender,
  getSavedVoiceGender,
  setSavedVoiceAccent,
  getSavedVoiceAccent,
  isAudioMuted,
  setSavedSilentMode,
  isSfxMuted,
  setSavedSfxMuted,
  isWordAudioPlaying,
  requestScreenWakeLock,
  releaseScreenWakeLock,
  startSilentAudioAnchor,
  stopSilentAudioAnchor,
  startNativeBackgroundPlayback,
  updateNativeBackgroundPlayback,
  stopNativeBackgroundPlayback,
  setupMediaSessionHandlers,
  updateMediaSessionStatus,
  primeAudioForAutoplay,
  triggerHaptic,
  isVoicePackDownloaded,
  isCategoryAudioDownloaded,
  downloadVoicePack,
  downloadCategoryVoicePack,
  verifyCategoryAudioInCache,
  requestPersistentStorage,
};

export default AudioService;

export {
  speakWord,
  cancelPendingWordSpeech,
  stopWordPlayback,
  speakWordAsync,
  speakTextInLangAsync,
  stopAllAudio,
  playAudio,
  preloadWordAudio,
  resetAudioCounter,
  playSuccessSound,
  playErrorSound,
  playCasinoRollSound,
  playCoinDropSound,
  playFanfareSound,
  playStopwatchTickSound,
  playFartSound,
  setSavedVoiceGender,
  getSavedVoiceGender,
  setSavedVoiceAccent,
  getSavedVoiceAccent,
  isAudioMuted,
  setSavedSilentMode,
  isSfxMuted,
  setSavedSfxMuted,
  isWordAudioPlaying,
  requestScreenWakeLock,
  releaseScreenWakeLock,
  startSilentAudioAnchor,
  stopSilentAudioAnchor,
  startNativeBackgroundPlayback,
  updateNativeBackgroundPlayback,
  stopNativeBackgroundPlayback,
  setupMediaSessionHandlers,
  updateMediaSessionStatus,
  primeAudioForAutoplay,
  triggerHaptic,
  isVoicePackDownloaded,
  isCategoryAudioDownloaded,
  downloadVoicePack,
  downloadCategoryVoicePack,
  verifyCategoryAudioInCache,
  requestPersistentStorage,
};
