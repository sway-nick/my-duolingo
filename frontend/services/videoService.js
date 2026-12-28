/**
 * Video OTA (Over-The-Air) Service
 * Allows replacing, adding, removing, reordering, and toggling ALL app videos
 * (daily cat playlist + weekly meme sequence) dynamically over the air
 * without rebuilding APK/AAB or requiring Google Play review.
 */

const VIDEO_CACHE_NAME = 'myduo-video-cache-v1';
const MANIFEST_URLS = [
  'https://raw.githubusercontent.com/sway-nick/my-duolingo/main/frontend/assets/video/ota_manifest.json',
  'https://cdn.jsdelivr.net/gh/sway-nick/my-duolingo@main/frontend/assets/video/ota_manifest.json',
  'https://sway-nick.github.io/my-duolingo/assets/video/ota_manifest.json',
];
const VIDEO_BASE_URLS = [
  'https://raw.githubusercontent.com/sway-nick/my-duolingo/main/frontend/assets/video/',
  'https://cdn.jsdelivr.net/gh/sway-nick/my-duolingo@main/frontend/assets/video/',
  'https://sway-nick.github.io/my-duolingo/assets/video/',
];
const WEEKLY_MEME_CONFIG_KEY = 'ota_weekly_meme_config_v1';
const DAILY_PLAYLIST_KEY = 'ota_video_playlist_v1';
const DEFAULT_DAILY_PLAYLIST = [
  'cat1.mp4',
  'cat2.mp4',
  'cat3.mp4',
  'cat4.mp4',
  'cat5.mp4',
  'cat6.mp4',
];
const DEFAULT_WEEKLY_MEME_CONFIG = {
  enabled: true,
  video: 'meme_christmas.mp4',
  secondVideo: null,
  showTop4Cut: true,
  top4DurationMs: 2600,
};

const cachedBlobUrls = new Map();

const ALLOWED_OTA_VIDEO_HOSTS = new Set([
  'raw.githubusercontent.com',
  'cdn.jsdelivr.net',
  'sway-nick.github.io',
  'objects.githubusercontent.com',
  'firebasestorage.googleapis.com',
]);

function isAllowedExternalUrl(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed.startsWith('https://')) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && ALLOWED_OTA_VIDEO_HOSTS.has(parsed.hostname.toLowerCase());
  } catch (e) {
    return false;
  }
}

function isExternalUrl(value) {
  return isAllowedExternalUrl(value);
}

function sanitizePlaylist(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    if (/^https?:\/\//i.test(trimmed)) {
      if (!isAllowedExternalUrl(trimmed)) continue;
    } else {
      const isValidExt = /\.(mp4|webm|mov)(\?.*)?$/i.test(trimmed);
      if (!isValidExt || trimmed.includes('..') || trimmed.includes('\\')) continue;
    }
    seen.add(trimmed);
    out.push(trimmed);
  }
  return out;
}

function sanitizeWeeklyMemeConfig(raw) {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_WEEKLY_MEME_CONFIG };
  }
  const enabled = typeof raw.enabled === 'boolean' ? raw.enabled : DEFAULT_WEEKLY_MEME_CONFIG.enabled;
  const video = (typeof raw.video === 'string' && raw.video.trim().length > 0)
    ? raw.video.trim()
    : DEFAULT_WEEKLY_MEME_CONFIG.video;
  const secondVideo = (typeof raw.secondVideo === 'string' && raw.secondVideo.trim().length > 0)
    ? raw.secondVideo.trim()
    : null;
  const showTop4Cut = typeof raw.showTop4Cut === 'boolean' ? raw.showTop4Cut : DEFAULT_WEEKLY_MEME_CONFIG.showTop4Cut;
  const parsedDuration = Number(raw.top4DurationMs);
  const top4DurationMs = Number.isFinite(parsedDuration)
    ? Math.min(10000, Math.max(500, Math.round(parsedDuration)))
    : DEFAULT_WEEKLY_MEME_CONFIG.top4DurationMs;

  return { enabled, video, secondVideo, showTop4Cut, top4DurationMs };
}

/**
 * Returns the active daily video playlist.
 * Uses OTA-synced playlist from localStorage if valid and non-empty,
 * otherwise falls back to fallbackPlaylist (or bundled defaults).
 */
export function getDailyVideoPlaylist(fallbackPlaylist = DEFAULT_DAILY_PLAYLIST) {
  const safeFallback = sanitizePlaylist(fallbackPlaylist);
  const baseFallback = safeFallback.length > 0 ? safeFallback : [...DEFAULT_DAILY_PLAYLIST];
  if (typeof localStorage === 'undefined') {
    return baseFallback;
  }
  try {
    const stored = localStorage.getItem(DAILY_PLAYLIST_KEY);
    if (!stored) return baseFallback;
    const parsed = JSON.parse(stored);
    const cleaned = sanitizePlaylist(parsed);
    return cleaned.length > 0 ? cleaned : baseFallback;
  } catch (e) {
    return baseFallback;
  }
}

/**
 * Returns the active weekly meme sequence configuration.
 * Reads OTA-synced config from localStorage if available, otherwise returns defaults.
 */
export function getWeeklyMemeConfig() {
  if (typeof localStorage === 'undefined') {
    return { ...DEFAULT_WEEKLY_MEME_CONFIG };
  }
  try {
    const stored = localStorage.getItem(WEEKLY_MEME_CONFIG_KEY);
    if (!stored) return { ...DEFAULT_WEEKLY_MEME_CONFIG };
    const parsed = JSON.parse(stored);
    return sanitizeWeeklyMemeConfig(parsed);
  } catch (e) {
    return { ...DEFAULT_WEEKLY_MEME_CONFIG };
  }
}

/**
 * Returns playable URL for a video file.
 * If an OTA updated version exists in CacheStorage, returns its blob URL.
 * Otherwise returns local bundled path 'assets/video/' + filename.
 */
export async function resolveVideoUrl(filename) {
  if (!filename) return '';
  if (filename.startsWith('blob:')) {
    return filename;
  }
  if (/^https?:\/\//i.test(filename)) {
    return isAllowedExternalUrl(filename) ? filename : '';
  }

  // Check in-memory cached blob URL
  if (cachedBlobUrls.has(filename)) {
    return cachedBlobUrls.get(filename);
  }

  // Check CacheStorage for OTA video
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(VIDEO_CACHE_NAME);
      const cacheKey = `ota_video_${filename}`;
      const matched = await cache.match(cacheKey);
      if (matched) {
        const blob = await matched.blob();
        if (blob && blob.size > 1000) {
          const blobUrl = URL.createObjectURL(blob);
          cachedBlobUrls.set(filename, blobUrl);
          return blobUrl;
        }
      }
    } catch (e) {
      console.warn('Error reading video from cache:', e);
    }
  }

  return 'assets/video/' + filename;
}

async function fetchValidVideoResponse(filename, remoteVer, customUrl) {
  const safeCustomUrl = isAllowedExternalUrl(customUrl) ? customUrl : null;
  const candidates = safeCustomUrl
    ? [safeCustomUrl]
    : VIDEO_BASE_URLS.map((base) => `${base}${encodeURIComponent(filename)}?v=${remoteVer}`);

  for (const url of candidates) {
    try {
      const res = await fetch(url);
      if (!res || !res.ok) continue;
      const contentType = res.headers && typeof res.headers.get === 'function'
        ? (res.headers.get('content-type') || '')
        : '';
      if (contentType.toLowerCase().includes('text/html')) continue;
      const buf = await res.arrayBuffer();
      if (!buf || buf.byteLength <= 1000) continue;
      return new Response(buf, {
        status: 200,
        headers: { 'Content-Type': contentType || 'video/mp4' },
      });
    } catch (e) {}
  }
  return null;
}

function extractCachedFilename(request) {
  const rawKey = typeof request === 'string' ? request : (request && request.url ? request.url : '');
  const marker = 'ota_video_';
  const idx = rawKey.indexOf(marker);
  if (idx === -1) return null;
  const tail = rawKey.slice(idx + marker.length);
  if (!tail) return null;
  try {
    return decodeURIComponent(tail);
  } catch (e) {
    return tail;
  }
}

/**
 * Checks remote OTA manifest (with CDN fallbacks), downloads newer/new videos,
 * atomically updates daily playlist & weekly meme config, and prunes stale cache entries.
 */
export async function syncRemoteVideos() {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { updated: false, failedFiles: [] };
  }

  try {
    // 1. Best-effort load of local bundled manifest so bundled videos aren't re-downloaded
    let localManifest = null;
    try {
      const localRes = await fetch(`assets/video/ota_manifest.json?t=${Date.now()}`);
      if (localRes && localRes.ok) {
        localManifest = await localRes.json();
      }
    } catch (e) {}
    const bundledVersions = (localManifest && localManifest.versions && typeof localManifest.versions === 'object')
      ? localManifest.versions
      : {};

    // 2. Fetch remote OTA manifest across CDN mirrors
    let manifest = null;
    for (const baseUrl of MANIFEST_URLS) {
      try {
        const res = await fetch(`${baseUrl}?t=${Date.now()}`, { cache: 'no-store' });
        if (!res || !res.ok) continue;
        const parsed = await res.json();
        if (parsed && parsed.versions && typeof parsed.versions === 'object') {
          manifest = parsed;
          break;
        }
      } catch (e) {}
    }

    if (!manifest) {
      manifest = localManifest;
    }

    if (!manifest || !manifest.versions || typeof manifest.versions !== 'object') {
      return { updated: false, failedFiles: [] };
    }

    const sanitizedPlaylist = sanitizePlaylist(manifest.playlist);
    const weeklyCfg = (manifest.weeklyMeme && typeof manifest.weeklyMeme === 'object')
      ? sanitizeWeeklyMemeConfig(manifest.weeklyMeme)
      : null;

    // 3. Build target versions map (include playlist / weeklyMeme refs if omitted from versions)
    const targetVersions = { ...manifest.versions };
    const extraRefs = [...sanitizedPlaylist];
    if (weeklyCfg) {
      if (weeklyCfg.video) extraRefs.push(weeklyCfg.video);
      if (weeklyCfg.secondVideo) extraRefs.push(weeklyCfg.secondVideo);
    }
    for (const ref of extraRefs) {
      if (isExternalUrl(ref)) continue;
      if (targetVersions[ref] === undefined && !bundledVersions[ref]) {
        targetVersions[ref] = 1;
      }
    }

    // 4. Download missing/newer video files into CacheStorage
    const failedFiles = new Set();
    let updated = false;
    const cache = (typeof caches !== 'undefined') ? await caches.open(VIDEO_CACHE_NAME) : null;

    if (cache) {
      const customUrls = (manifest.urls && typeof manifest.urls === 'object') ? manifest.urls : {};

      for (const [filename, remoteVer] of Object.entries(targetVersions)) {
        if (isExternalUrl(filename)) continue;
        const storedVerRaw = (typeof localStorage !== 'undefined')
          ? localStorage.getItem(`ota_video_ver_${filename}`)
          : null;
        const localVer = storedVerRaw !== null
          ? parseInt(storedVerRaw || '0', 10)
          : Number(bundledVersions[filename] || 0);

        if (Number(remoteVer) > localVer) {
          console.log(`📥 [OTA Video] New version available for ${filename} (v${remoteVer} > v${localVer}). Downloading...`);
          const validRes = await fetchValidVideoResponse(filename, remoteVer, customUrls[filename]);
          if (validRes) {
            const cacheKey = `ota_video_${filename}`;
            await cache.put(cacheKey, validRes);
            if (typeof localStorage !== 'undefined') {
              try { localStorage.setItem(`ota_video_ver_${filename}`, String(remoteVer)); } catch (e) {}
            }
            if (cachedBlobUrls.has(filename)) {
              try { URL.revokeObjectURL(cachedBlobUrls.get(filename)); } catch (e) {}
              cachedBlobUrls.delete(filename);
            }
            updated = true;
            console.log(`✅ [OTA Video] ${filename} updated to v${remoteVer} successfully!`);
          } else {
            failedFiles.add(filename);
            console.warn(`[OTA Video] Download failed for ${filename}`);
          }
        }
      }
    }

    const isVideoAvailable = async (filename) => {
      if (!filename) return false;
      if (isExternalUrl(filename)) return true;
      if (failedFiles.has(filename)) return false;
      if (bundledVersions[filename]) return true;
      if (!cache) return false;
      try {
        const matched = await cache.match(`ota_video_${filename}`);
        return Boolean(matched);
      } catch (e) {
        return false;
      }
    };

    // 5. Atomically persist daily playlist (only entries verified available)
    if (Array.isArray(manifest.playlist) && typeof localStorage !== 'undefined') {
      const availableList = [];
      for (const item of sanitizedPlaylist) {
        if (await isVideoAvailable(item)) {
          availableList.push(item);
        }
      }
      if (availableList.length > 0) {
        const nextJson = JSON.stringify(availableList);
        const prevJson = localStorage.getItem(DAILY_PLAYLIST_KEY);
        if (nextJson !== prevJson) {
          try {
            localStorage.setItem(DAILY_PLAYLIST_KEY, nextJson);
            updated = true;
          } catch (e) {}
        }
      }
    }

    // 6. Atomically persist weekly meme configuration when disabled or all referenced videos exist
    if (weeklyCfg && typeof localStorage !== 'undefined') {
      const primaryOk = !weeklyCfg.enabled || (await isVideoAvailable(weeklyCfg.video));
      const secondaryOk = !weeklyCfg.enabled || !weeklyCfg.secondVideo || (await isVideoAvailable(weeklyCfg.secondVideo));
      if (primaryOk && secondaryOk) {
        const nextJson = JSON.stringify(weeklyCfg);
        const prevJson = localStorage.getItem(WEEKLY_MEME_CONFIG_KEY);
        if (nextJson !== prevJson) {
          try {
            localStorage.setItem(WEEKLY_MEME_CONFIG_KEY, nextJson);
            updated = true;
          } catch (e) {}
        }
      }
    }

    // 7. Prune stale OTA-cached videos no longer referenced by manifest
    if (cache && typeof cache.keys === 'function') {
      const activeFiles = new Set([
        ...Object.keys(targetVersions),
        ...sanitizedPlaylist,
        ...(weeklyCfg ? [weeklyCfg.video, weeklyCfg.secondVideo] : []),
      ].filter(Boolean));
      try {
        const keys = await cache.keys();
        for (const req of keys) {
          const fname = extractCachedFilename(req);
          if (fname && !activeFiles.has(fname)) {
            await cache.delete(req);
            if (cachedBlobUrls.has(fname)) {
              try { URL.revokeObjectURL(cachedBlobUrls.get(fname)); } catch (e) {}
              cachedBlobUrls.delete(fname);
            }
            if (typeof localStorage !== 'undefined') {
              try { localStorage.removeItem(`ota_video_ver_${fname}`); } catch (e) {}
            }
          }
        }
      } catch (e) {}
    }

    if (updated && typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
      window.dispatchEvent(new CustomEvent('ota-videos-updated'));
    }

    return { updated, failedFiles: Array.from(failedFiles) };
  } catch (err) {
    console.warn('[OTA Video] Sync error:', err);
    return { updated: false, failedFiles: [] };
  }
}
