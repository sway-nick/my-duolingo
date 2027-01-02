// Firebase Integration for English Breakfast (Universal Web & Android Capacitor)
// Uses direct native Google Identity & Firestore REST APIs (100% reliable in all WebViews with zero CDN dependency)

import { getIsoWeekKey, getRecentWeekKeys, getIsoWeekStartMs, getIsoMonthKey, getIsoMonthStartMs, getRecentMonthKeys } from './weekKey.js?v=437.0';
import { isProActive } from './proState.js?v=437.0';

const DEFAULT_FIREBASE_CONFIG = {
  apiKey: "AIzaSyD_-Zrs0NEhIerHyg3S6jlNsXVt5RevABc",
  authDomain: "english-breakfast-181ba.firebaseapp.com",
  projectId: "english-breakfast-181ba",
  storageBucket: "english-breakfast-181ba.firebasestorage.app",
  messagingSenderId: "249517100642",
  appId: "1:249517100642:web:debbc62ac92f95b7b30b3b",
  measurementId: "G-J1YTNL2LZX"
};

function getFirebaseConfig() {
  try {
    const custom = localStorage.getItem('myduo_firebase_config');
    if (custom) {
      return { ...DEFAULT_FIREBASE_CONFIG, ...JSON.parse(custom) };
    }
  } catch (e) {}
  return DEFAULT_FIREBASE_CONFIG;
}

export function getFirestoreBase() {
  const config = getFirebaseConfig();
  if (typeof process !== 'undefined' && process.env && process.env.FIRESTORE_EMULATOR_HOST) {
    return `http://${process.env.FIRESTORE_EMULATOR_HOST}/v1/projects/${config.projectId}/databases/(default)/documents`;
  }
  if (config.firestoreBase) {
    return `${config.firestoreBase}/projects/${config.projectId}/databases/(default)/documents`;
  }
  return `https://firestore.googleapis.com/v1/projects/${config.projectId || DEFAULT_FIREBASE_CONFIG.projectId}/databases/(default)/documents`;
}

// For existing template literals
const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${DEFAULT_FIREBASE_CONFIG.projectId}/databases/(default)/documents`;

export function initFirebase() {
  return { config: getFirebaseConfig() };
}

// ----------------- AUTHENTICATION -----------------
const AUTH_BASE = 'https://identitytoolkit.googleapis.com/v1';

export async function sendEmailVerification(idToken = '') {
  const config = getFirebaseConfig();
  const token = idToken || (await getValidIdToken());
  if (!token) throw new Error('Не авторизован');
  const res = await fetch(`${AUTH_BASE}/accounts:sendOobCode?key=${config.apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      requestType: 'VERIFY_EMAIL',
      idToken: token
    })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) {
    throw new Error(data.error?.message || 'Ошибка отправки письма подтверждения');
  }
  return true;
}

export function isEmailVerified() {
  const fb = readJson(FB_USER_KEY);
  if (fb?.provider === 'google') return true;
  const { token } = getStoredToken();
  if (token) {
    try {
      const part = String(token).split('.')[1];
      if (part) {
        const b64 = part.replace(/-/g, '+').replace(/_/g, '/');
        const bin = atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, '='));
        const json = JSON.parse(bin);
        if (json.email_verified === true) return true;
      }
    } catch (e) {}
  }
  return false;
}

export async function checkAndRefreshEmailVerification() {
  await getValidIdToken({ force: true });
  const verified = isEmailVerified();
  if (verified && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('myduo:email_verified_updated', { detail: { verified: true } }));
  }
  return verified;
}

export async function registerWithEmail(email, password, name = '') {
  const config = getFirebaseConfig();
  const res = await fetch(`${AUTH_BASE}/accounts:signUp?key=${config.apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: email.trim(),
      password: password,
      returnSecureToken: true,
    }),
  });

  const data = await res.json();
  if (!res.ok || data.error) {
    const msg = data.error?.message || 'Ошибка регистрации';
    if (msg.includes('EMAIL_EXISTS')) {
      const err = new Error('Этот email уже зарегистрирован. Переключитесь на вкладку «Вход».');
      err.code = 'auth/email-already-in-use';
      throw err;
    }
    if (msg.includes('WEAK_PASSWORD')) {
      const err = new Error('Пароль слишком простой (минимум 6 символов).');
      err.code = 'auth/weak-password';
      throw err;
    }
    if (msg.includes('INVALID_EMAIL')) {
      const err = new Error('Некорректный адрес электронной почты.');
      err.code = 'auth/invalid-email';
      throw err;
    }
    throw new Error(msg);
  }

  const uid = data.localId;
  const idToken = data.idToken;
  const displayName = name.trim() || email.split('@')[0];

  // Update profile name
  if (displayName) {
    try {
      await fetch(`${AUTH_BASE}/accounts:update?key=${config.apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idToken: idToken,
          displayName: displayName,
          returnSecureToken: true,
        }),
      });
    } catch (e) {}
  }

  const user = {
    id: uid,
    name: displayName,
    email: email.trim(),
    avatar: '',
    provider: 'email',
    idToken: idToken,
    refreshToken: data.refreshToken || '',
    expiresAt: Date.now() + (parseInt(data.expiresIn || '3600', 10) * 1000)
  };

  localStorage.setItem('myduo_firebase_user', JSON.stringify(user));
  if (data.refreshToken) {
    try { localStorage.setItem('myduo_refresh_token', data.refreshToken); } catch (e) {}
  }
  // Automatically send email verification link upon registration
  sendEmailVerification(idToken).catch((e) => console.warn('sendEmailVerification:', e));
  return user;
}

export async function loginWithEmail(email, password) {
  const config = getFirebaseConfig();
  const res = await fetch(`${AUTH_BASE}/accounts:signInWithPassword?key=${config.apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: email.trim(),
      password: password,
      returnSecureToken: true,
    }),
  });

  const data = await res.json();
  if (!res.ok || data.error) {
    const msg = data.error?.message || 'Ошибка входа';
    if (msg.includes('EMAIL_NOT_FOUND') || msg.includes('INVALID_PASSWORD') || msg.includes('INVALID_LOGIN_CREDENTIALS')) {
      const err = new Error('Неверный email или пароль. Если у вас ещё нет аккаунта, перейдите на «Регистрацию».');
      err.code = 'auth/invalid-credential';
      throw err;
    }
    if (msg.includes('USER_DISABLED')) {
      const err = new Error('Этот аккаунт отключен.');
      err.code = 'auth/user-disabled';
      throw err;
    }
    throw new Error(msg);
  }

  const user = {
    id: data.localId,
    name: data.displayName || email.split('@')[0],
    email: data.email,
    avatar: '',
    provider: 'email',
    idToken: data.idToken,
    refreshToken: data.refreshToken || '',
    expiresAt: Date.now() + (parseInt(data.expiresIn || '3600', 10) * 1000)
  };

  localStorage.setItem('myduo_firebase_user', JSON.stringify(user));
  if (data.refreshToken) {
    try { localStorage.setItem('myduo_refresh_token', data.refreshToken); } catch (e) {}
  }
  return user;
}

export async function signInWithGoogleIdToken(googleIdToken = '', accessToken = '') {
  if (!googleIdToken && !accessToken) return null;
  try {
    const config = getFirebaseConfig();
    const body = {
      postBody: googleIdToken
        ? `id_token=${encodeURIComponent(googleIdToken)}&providerId=google.com`
        : `access_token=${encodeURIComponent(accessToken)}&providerId=google.com`,
      requestUri: 'http://localhost',
      returnIdpCredential: true,
      returnSecureToken: true,
    };
    const res = await fetch(`${AUTH_BASE}/accounts:signInWithIdp?key=${config.apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok || data.error) {
      console.warn('Firebase signInWithIdp error:', data.error);
      return null;
    }
    return data;
  } catch (err) {
    console.warn('Firebase IDP exchange error:', err);
    return null;
  }
}

export async function loginWithGoogle() {
  // 1. Native Android Bridge (Play Services Auth via AndroidAuthBridge)
  if (window.AndroidAuthBridge && typeof window.AndroidAuthBridge.signInWithGoogle === 'function') {
    const rawNativeUser = await new Promise((resolve, reject) => {
      let settled = false;
      const cleanup = () => {
        window.onNativeGoogleSignInSuccess = null;
        window.onNativeGoogleSignInFailure = null;
        window.onNativeGoogleSignInCancelled = null;
      };
      window.onNativeGoogleSignInSuccess = (userObj) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(userObj);
      };
      window.onNativeGoogleSignInFailure = (errObj) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error(errObj?.error || 'Ошибка входа через Google'));
      };
      window.onNativeGoogleSignInCancelled = () => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error('cancelled'));
      };

      try {
        window.AndroidAuthBridge.signInWithGoogle();
      } catch (err) {
        if (settled) return;
        settled = true;
        cleanup();
        reject(err);
      }
    });

    let firebaseIdToken = rawNativeUser.idToken || '';
    let firebaseUid = rawNativeUser.id || '';
    let refreshToken = '';
    let expiresAt = Date.now() + 3600 * 1000;

    // Exchange Google ID Token with Firebase REST API for full Firestore access
    if (rawNativeUser.idToken) {
      const fbRes = await signInWithGoogleIdToken(rawNativeUser.idToken);
      if (!fbRes || !fbRes.idToken) {
        throw new Error('Не удалось завершить облачную авторизацию Google. Проверьте интернет и попробуйте снова.');
      }
      firebaseIdToken = fbRes.idToken;
      firebaseUid = fbRes.localId || firebaseUid;
      refreshToken = fbRes.refreshToken || '';
      expiresAt = Date.now() + (parseInt(fbRes.expiresIn || '3600', 10) * 1000);
    }

    const email = (rawNativeUser.email || '').toLowerCase().trim();
    const name = rawNativeUser.name || (email ? email.split('@')[0] : 'User');
    const avatar = rawNativeUser.photoUrl || '';

    const user = {
      id: firebaseUid || String(Date.now()),
      name: name,
      email: email,
      avatar: avatar,
      provider: 'google',
      idToken: firebaseIdToken,
      refreshToken: refreshToken,
      expiresAt: expiresAt,
    };
    localStorage.setItem('myduo_firebase_user', JSON.stringify(user));
    if (refreshToken) {
      try { localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken); } catch (e) {}
    }
    return user;
  }

  // 2. Capacitor FirebaseAuthentication plugin fallback
  if (!window.Capacitor?.Plugins?.FirebaseAuthentication && (window.androidBridge || window.Capacitor)) {
    for (let i = 0; i < 15; i++) {
      await new Promise(r => setTimeout(r, 100));
      if (window.Capacitor?.Plugins?.FirebaseAuthentication) break;
    }
  }

  if (window.Capacitor?.Plugins?.FirebaseAuthentication) {
    let result;
    try {
      result = await window.Capacitor.Plugins.FirebaseAuthentication.signInWithGoogle();
    } catch (authErr) {
      console.warn('Initial Google Sign-In failed, clearing stale session and retrying:', authErr);
      try {
        await window.Capacitor.Plugins.FirebaseAuthentication.signOut();
      } catch (e) {}
      result = await window.Capacitor.Plugins.FirebaseAuthentication.signInWithGoogle();
    }

    const u = result.user || result;
    let idToken = result.credential?.idToken || u.idToken || '';
    if (!idToken && window.Capacitor?.Plugins?.FirebaseAuthentication?.getIdToken) {
      try {
        const tokenRes = await window.Capacitor.Plugins.FirebaseAuthentication.getIdToken();
        if (tokenRes?.token) idToken = tokenRes.token;
      } catch (e) {}
    }

    const user = {
      id: u.uid || u.id || String(Date.now()),
      name: u.displayName || u.name || (u.email ? u.email.split('@')[0] : 'User'),
      email: u.email || '',
      avatar: u.photoUrl || u.photoURL || '',
      provider: 'google',
      idToken: idToken,
    };
    localStorage.setItem('myduo_firebase_user', JSON.stringify(user));
    return user;
  }

  const isAndroid = !!(window.androidBridge || window.AndroidAuthBridge || window.Capacitor?.isNativePlatform?.() || window.Capacitor?.getPlatform?.() === 'android');
  if (isAndroid) {
    throw new Error('Google Sign-In настраивается на этом устройстве. Вы можете войти через Email и пароль.');
  }
  throw new Error('Для входа через Google в браузере используйте кнопку Google.');
}

export async function logoutFirebase() {
  deadRefreshToken = null;
  lastRefreshFailure = null;
  localStorage.removeItem('myduo_firebase_user');
  if (window.AndroidAuthBridge && typeof window.AndroidAuthBridge.signOutGoogle === 'function') {
    try {
      window.AndroidAuthBridge.signOutGoogle();
    } catch (e) {}
  }
  if (window.Capacitor?.Plugins?.FirebaseAuthentication) {
    try {
      await window.Capacitor.Plugins.FirebaseAuthentication.signOut();
    } catch (e) {
      console.warn('Native Firebase signOut note:', e);
    }
  }
}

// Удаляет все Firestore-документы пользователя перед удалением аккаунта.
// Использует REST API напрямую, без Firebase SDK.
export async function deleteAllUserFirestoreData(userId, idToken) {
  const config = getFirebaseConfig();
  const authHeader = idToken ? { 'Authorization': `Bearer ${idToken}` } : {};
  const headers = { 'Content-Type': 'application/json', ...authHeader };

  // Вспомогательная функция: DELETE одного документа по URL
  async function delDoc(url) {
    try {
      await fetch(`${url}?key=${config.apiKey}`, { method: 'DELETE', headers });
    } catch (e) {
      console.warn('deleteAllUserFirestoreData: failed to delete', url, e);
    }
  }

  // Вспомогательная функция: список всех документов в подколлекции и их удаление
  async function delSubcollection(subcollPath) {
    try {
      let pageToken = '';
      do {
        const listUrl = `${getFirestoreBase()}${subcollPath}?pageSize=300${pageToken ? '&pageToken=' + pageToken : ''}&key=${config.apiKey}`;
        const res = await fetch(listUrl, { headers });
        if (!res.ok) break;
        const data = await res.json();
        const docs = data.documents || [];
        await Promise.all(docs.map((doc) => {
          const docUrl = `https://firestore.googleapis.com/v1/${doc.name}`;
          return fetch(`${docUrl}?key=${config.apiKey}`, { method: 'DELETE', headers }).catch(() => {});
        }));
        pageToken = data.nextPageToken || '';
      } while (pageToken);
    } catch (e) {
      console.warn('deleteAllUserFirestoreData: subcollection error', subcollPath, e);
    }
  }

  const uid = encodeURIComponent(userId);

  // 1. Удаляем подколлекцию progress/* (индивидуальные записи по словам)
  await delSubcollection(`/users/${uid}/progress`);

  // 2. Удаляем подколлекцию settings/*
  await delSubcollection(`/users/${uid}/settings`);

  // 3. Удаляем подколлекцию data/* (favorites, notes, custom_words, weekly_xp_*, progress bulk)
  await delSubcollection(`/users/${uid}/data`);

  // 4. Удаляем подколлекцию sessions/* и analytics/*
  await delSubcollection(`/users/${uid}/sessions`);
  await delSubcollection(`/users/${uid}/analytics`);

  // 5. Удаляем корневой документ users/{uid}
  await delDoc(`${getFirestoreBase()}/users/${uid}`);

  // 6. Удаляем all-time leaderboard документ
  await delDoc(`${getFirestoreBase()}/leaderboard_alltime/${uid}`);

  // 7. Обнуляем и удаляем записи в leaderboards за последние 8 недель
  try {
    const weekKeys = getRecentWeekKeys(8);
    for (const wKey of weekKeys) {
      // 1) Сначала обнуляем счёт (разрешено правилами create/update)
      const zeroUrl = `${getFirestoreBase()}/leaderboards/${encodeURIComponent(wKey)}/players/${uid}?key=${config.apiKey}`;
      try {
        await fetch(zeroUrl, {
          method: 'PATCH',
          headers,
          body: JSON.stringify({
            fields: {
              userId: { stringValue: String(userId) },
              name: { stringValue: 'Deleted' },
              xp: { integerValue: '0' },
              updatedAt: { integerValue: String(Date.now()) }
            }
          })
        });
      } catch (e) {}
      // 2) Затем удаляем документ недели полностью
      await delDoc(`${getFirestoreBase()}/leaderboards/${encodeURIComponent(wKey)}/players/${uid}`);
      // 3) Удаляем личную недельную копию в users/{uid}/data
      await delDoc(`${getFirestoreBase()}/users/${uid}/data/weekly_xp_${encodeURIComponent(wKey)}`);
    }
  } catch (e) {
    console.warn('deleteAllUserFirestoreData: leaderboard cleanup error', e);
  }

  // 8. Удаляем записи в месячной лиге за последние 4 месяца
  try {
    const monthKeys = getRecentMonthKeys(4);
    for (const mKey of monthKeys) {
      await delDoc(`${getFirestoreBase()}/leaderboards_monthly/${encodeURIComponent(mKey)}/players/${uid}`);
    }
  } catch (e) {
    console.warn('deleteAllUserFirestoreData: monthly leaderboard cleanup error', e);
  }

  // 8. Очищаем локальные кэши рейтингов
  try {
    localStorage.removeItem('cache_leaderboard_all');
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && (k.startsWith('cache_leaderboard_') || k.startsWith(`xp_${uid}_`))) {
        localStorage.removeItem(k);
      }
    }
  } catch (e) {}
}

export async function deleteCurrentUserAccount() {
  const stored = localStorage.getItem('myduo_firebase_user');
  let fbUser = null;
  try {
    if (stored) fbUser = JSON.parse(stored);
  } catch (e) {}

  let curUser = null;
  try {
    const rawCur = localStorage.getItem('myduo_user') || localStorage.getItem('myduo_current_user');
    if (rawCur) curUser = JSON.parse(rawCur);
  } catch (e) {}

  const config = getFirebaseConfig();

  // idToken живёт 1 час — принудительно берём свежий (refreshToken или нативный плагин).
  let idToken = fbUser?.idToken || curUser?.idToken || '';
  try {
    const fresh = await getValidIdToken({ force: true });
    if (fresh) idToken = fresh;
  } catch (e) {
    console.warn('deleteCurrentUserAccount: token refresh failed, trying with stored token', e);
  }

  // 1. Удаляем все данные из Firestore ПЕРЕД удалением аккаунта,
  //    пока idToken ещё валиден и правила разрешают write для этого uid.
  const effectiveUid = getEffectiveFirestoreUid();
  const userId = effectiveUid || fbUser?.id || fbUser?.localId || fbUser?.uid || curUser?.firebaseUid || curUser?.id || '';
  if (userId && !String(userId).startsWith('guest')) {
    try {
      await deleteAllUserFirestoreData(userId, idToken);
    } catch (e) {
      console.warn('deleteCurrentUserAccount: Firestore cleanup error (non-fatal):', e);
    }
  }

  // Также проверяем альтернативный ID из локального профиля (если отличается от Firebase UID)
  try {
    const otherId = curUser?.id;
    if (otherId && otherId !== userId && !String(otherId).startsWith('guest')) {
      await deleteAllUserFirestoreData(otherId, idToken);
    }
  } catch (e) {}

  // 2. Удаляем Firebase Auth аккаунт
  if (idToken) {
    const res = await fetch(`${AUTH_BASE}/accounts:delete?key=${config.apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      console.warn('deleteCurrentUserAccount: Firebase returned error:', errData?.error?.message || res.status);
    }
  }
  localStorage.removeItem('myduo_firebase_user');
  localStorage.removeItem('myduo_user');
  localStorage.removeItem('myduo_current_user');
  localStorage.removeItem('myduo_auth_token');
  localStorage.removeItem('myduo_refresh_token');
}


export function subscribeToAuthState(callback) {
  try {
    const stored = localStorage.getItem('myduo_firebase_user');
    if (stored) {
      callback(JSON.parse(stored));
    } else {
      callback(null);
    }
  } catch (e) {
    callback(null);
  }
  return () => {};
}

// ----------------- FIRESTORE (PROGRESS, LEADERBOARD, WORDS) -----------------

function getFirestoreUrl(path) {
  const config = getFirebaseConfig();
  const sep = path.includes('?') ? '&' : '?';
  return `${getFirestoreBase()}${path}${sep}key=${config.apiKey}`;
}

// ----------------- ТОКЕНЫ И ИДЕНТИФИКАТОРЫ ПОЛЬЗОВАТЕЛЯ -----------------
// Firebase ID-токен живёт 1 час. Раньше просроченный токен молча отбрасывался:
// запрос уходил без Authorization, правила Firestore видели request.auth == null
// и отвечали 403, а данные (прогресс, XP, лидерборд) не сохранялись в облаке.
// Теперь токен обновляется по refreshToken (или через нативный плагин) ДО отправки запроса.

const FB_USER_KEY = 'myduo_firebase_user';
const CUR_USER_KEY = 'myduo_current_user';
const AUTH_TOKEN_KEY = 'myduo_auth_token';
const REFRESH_TOKEN_KEY = 'myduo_refresh_token';
const SECURETOKEN_URL = 'https://securetoken.googleapis.com/v1/token';
const TOKEN_SKEW_MS = 60 * 1000;
const SYNC_NOTICE_COOLDOWN_MS = 60 * 1000;

let refreshInFlight = null;
// null | 'network' (временно, токен не трогаем) | 'permanent' (сессия мертва, нужен повторный вход)
let lastRefreshFailure = null;
let deadRefreshToken = null;
const lastSyncNoticeAt = {};

function readJson(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

// Извлекает реальный Firebase Auth UID пользователя для запросов в Firestore.
// Гарантирует совпадение с request.auth.uid в Security Rules даже если вызывающий код
// передал локальный/детерминированный ID (например sway1976_591919916_...).
export function getEffectiveFirestoreUid(providedId = null) {
  // 1. Если передан валидный Firebase UID (буквы+цифры, длина >= 20, без подчёркиваний, не чисто числовой Google Sub)
  if (providedId && typeof providedId === 'string' && providedId.length >= 20 && !providedId.includes('_') && !/^\d+$/.test(providedId)) {
    return providedId;
  }
  // 2. Смотрим myduo_firebase_user.id
  const fb = readJson(FB_USER_KEY);
  if (fb && fb.id && typeof fb.id === 'string' && fb.id.length >= 20 && !fb.id.includes('_') && !/^\d+$/.test(fb.id)) {
    return fb.id;
  }
  // 3. Смотрим myduo_current_user.firebaseUid
  const cur = readJson(CUR_USER_KEY);
  if (cur?.firebaseUid && typeof cur.firebaseUid === 'string' && !cur.firebaseUid.includes('_') && !/^\d+$/.test(cur.firebaseUid)) {
    return cur.firebaseUid;
  }
  // 4. Достаем user_id / sub напрямую из полезной нагрузки JWT-токена (100% совпадение с request.auth.uid)
  const { token } = getStoredToken();
  if (token) {
    try {
      const part = String(token).split('.')[1];
      if (part) {
        const b64 = part.replace(/-/g, '+').replace(/_/g, '/');
        const bin = atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, '='));
        const json = JSON.parse(bin);
        if (json.user_id && typeof json.user_id === 'string' && json.user_id.length >= 20) {
          return json.user_id;
        }
        if (json.sub && typeof json.sub === 'string' && json.sub.length >= 20 && !/^\d+$/.test(json.sub)) {
          return json.sub;
        }
      }
    } catch (e) {}
  }

  // 5. Strictly validate candidate before returning — NEVER return guest IDs or dummy strings
  const candidate = fb?.id || cur?.firebaseUid || providedId || '';
  if (candidate && typeof candidate === 'string' && candidate.length >= 20 && !candidate.includes('_') && !candidate.startsWith('guest') && !/^\d+$/.test(candidate)) {
    return candidate;
  }
  return '';
}

// Время истечения (мс) из поля exp JWT; 0, если прочитать не удалось.
function getJwtExpiryMs(token) {
  try {
    const part = String(token).split('.')[1];
    if (!part) return 0;
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, '='));
    const json = decodeURIComponent(
      bin.split('').map((c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0')).join('')
    );
    const exp = Number(JSON.parse(json).exp);
    return exp ? exp * 1000 : 0;
  } catch (e) {
    return 0;
  }
}

function getStoredToken() {
  const fb = readJson(FB_USER_KEY) || {};
  const cur = readJson(CUR_USER_KEY) || {};
  let token = fb.idToken || cur.idToken || '';
  if (!token) {
    try { token = localStorage.getItem(AUTH_TOKEN_KEY) || ''; } catch (e) {}
  }
  // 'tok_...' — локальный служебный токен старых версий, не Firebase
  if (!token || token.startsWith('tok_')) return { token: '', expiresAt: 0 };
  const expiresAt = (fb.idToken === token && Number(fb.expiresAt)) || getJwtExpiryMs(token) || 0;
  return { token, expiresAt };
}

function hasFirebaseSession() {
  const fb = readJson(FB_USER_KEY);
  const cur = readJson(CUR_USER_KEY);
  return !!(
    (fb && (fb.idToken || fb.refreshToken)) ||
    (cur && (cur.idToken || cur.refreshToken)) ||
    localStorage.getItem(REFRESH_TOKEN_KEY)
  );
}

// Кладём свежий токен во ВСЕ места, откуда его читают остальные части приложения.
function persistFreshToken(idToken, refreshToken, expiresAt) {
  deadRefreshToken = null;
  lastRefreshFailure = null;
  const fb = readJson(FB_USER_KEY) || {};
  fb.idToken = idToken;
  if (refreshToken) fb.refreshToken = refreshToken;
  fb.expiresAt = expiresAt;
  try { localStorage.setItem(FB_USER_KEY, JSON.stringify(fb)); } catch (e) {}

  const cur = readJson(CUR_USER_KEY) || {};
  if (cur) {
    cur.idToken = idToken;
    if (refreshToken) cur.refreshToken = refreshToken;
    try { localStorage.setItem(CUR_USER_KEY, JSON.stringify(cur)); } catch (e) {}
  }
  try { localStorage.setItem(AUTH_TOKEN_KEY, idToken); } catch (e) {}
  if (refreshToken) {
    try { localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken); } catch (e) {}
  }
  notifySyncRecovered();
}

async function doRefreshIdToken() {
  lastRefreshFailure = null;
  const fb = readJson(FB_USER_KEY) || {};
  const cur = readJson(CUR_USER_KEY) || {};
  let refreshToken = fb.refreshToken || cur.refreshToken || '';
  if (!refreshToken) {
    try { refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY) || ''; } catch (e) {}
  }

  // 1. Email / Google (web, AndroidAuthBridge): обновление через securetoken
  if (refreshToken) {
    if (refreshToken === deadRefreshToken) {
      lastRefreshFailure = 'permanent';
      return null;
    }
    try {
      const res = await fetch(`${SECURETOKEN_URL}?key=${getFirebaseConfig().apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(refreshToken)}`,
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.id_token) {
        const expiresAt = Date.now() + parseInt(data.expires_in || '3600', 10) * 1000;
        persistFreshToken(data.id_token, data.refresh_token || refreshToken, expiresAt);
        return data.id_token;
      }
      // 400: TOKEN_EXPIRED / USER_DISABLED / USER_NOT_FOUND / INVALID_REFRESH_TOKEN — сессия мертва
      if (res.status >= 400 && res.status < 500) {
        deadRefreshToken = refreshToken;
        lastRefreshFailure = 'permanent';
      } else {
        lastRefreshFailure = 'network';
      }
      console.warn('Firebase token refresh rejected:', data?.error?.message || res.status);
    } catch (e) {
      lastRefreshFailure = 'network';
      console.warn('Firebase token refresh failed (network):', e);
    }
  }

  // 2. Capacitor FirebaseAuthentication: refreshToken в localStorage нет, просим плагин
  const plugin = typeof window !== 'undefined' ? window.Capacitor?.Plugins?.FirebaseAuthentication : null;
  if (plugin && typeof plugin.getIdToken === 'function') {
    try {
      const r = await plugin.getIdToken({ forceRefresh: true });
      if (r && r.token) {
        const expiresAt = getJwtExpiryMs(r.token) || Date.now() + 3600 * 1000;
        persistFreshToken(r.token, '', expiresAt);
        lastRefreshFailure = null;
        return r.token;
      }
    } catch (e) {
      console.warn('Capacitor getIdToken failed:', e);
      lastRefreshFailure = lastRefreshFailure || 'network';
    }
  }

  if (!lastRefreshFailure) lastRefreshFailure = 'permanent'; // обновить нечем
  return null;
}

// Обновление токена «в один поток»: параллельные запросы ждут один и тот же refresh.
export function refreshIdToken() {
  if (!refreshInFlight) {
    refreshInFlight = doRefreshIdToken().finally(() => { refreshInFlight = null; });
  }
  return refreshInFlight;
}

// Возвращает действующий ID-токен (при необходимости обновляет) либо null.
export async function getValidIdToken({ force = false } = {}) {
  const { token, expiresAt } = getStoredToken();
  if (!force && token && (!expiresAt || Date.now() < expiresAt - TOKEN_SKEW_MS)) return token;

  const fresh = await refreshIdToken();
  if (fresh) return fresh;

  // Обновить не удалось: если старый токен ещё формально жив — используем его до конца
  if (!force && token && expiresAt && Date.now() < expiresAt) return token;
  return null;
}

let appCheckConfig = {
  enabled: false,
  siteKey: '', // reCAPTCHA v3 site key for web
  playIntegrityProjectId: '',
  isAndroid: false
};
let appCheckTokenCache = null;

export function configureAppCheck(options = {}) {
  appCheckConfig = { ...appCheckConfig, ...options };
}

export async function getAppCheckToken() {
  if (!appCheckConfig.enabled) return null;
  if (appCheckTokenCache && appCheckTokenCache.expiresAt > Date.now() + 60000) {
    return appCheckTokenCache.token;
  }
  const config = getFirebaseConfig();
  try {
    if (appCheckConfig.isAndroid && typeof window !== 'undefined' && window.Capacitor?.Plugins?.PlayIntegrity) {
      const integrityResult = await window.Capacitor.Plugins.PlayIntegrity.requestIntegrityToken();
      if (integrityResult?.token) {
        const exchangeUrl = `https://content-firebaseappcheck.googleapis.com/v1/projects/${config.projectId}/apps/${config.appId}:exchangePlayIntegrityToken?key=${config.apiKey}`;
        const res = await fetch(exchangeUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ playIntegrityToken: integrityResult.token })
        });
        if (res.ok) {
          const data = await res.json();
          const ttlMs = (parseInt(data.ttl, 10) || 3600) * 1000;
          appCheckTokenCache = { token: data.token, expiresAt: Date.now() + ttlMs };
          return data.token;
        }
      }
    }

    if (typeof window !== 'undefined' && window.grecaptcha && appCheckConfig.siteKey) {
      const recaptchaToken = await new Promise((resolve) => {
        window.grecaptcha.ready(async () => {
          try {
            const tok = await window.grecaptcha.execute(appCheckConfig.siteKey, { action: 'firestore' });
            resolve(tok);
          } catch (e) {
            resolve(null);
          }
        });
      });

      if (recaptchaToken) {
        const exchangeUrl = `https://content-firebaseappcheck.googleapis.com/v1/projects/${config.projectId}/apps/${config.appId}:exchangeRecaptchaV3Token?key=${config.apiKey}`;
        const res = await fetch(exchangeUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ recaptchaV3Token: recaptchaToken })
        });
        if (res.ok) {
          const data = await res.json();
          const ttlMs = (parseInt(data.ttl, 10) || 3600) * 1000;
          appCheckTokenCache = { token: data.token, expiresAt: Date.now() + ttlMs };
          return data.token;
        }
      }
    }
  } catch (err) {
    console.warn('App Check token fetch error:', err);
  }
  return null;
}

// Оставлена для совместимости с вызывающим кодом (`headers: getAuthHeaders()`).
// Авторизацию окончательно выставляет firestoreFetch — он же обновляет токен.
function getAuthHeaders() {
  const headers = { 'Content-Type': 'application/json' };
  const { token, expiresAt } = getStoredToken();
  if (token && (!expiresAt || Date.now() < expiresAt - TOKEN_SKEW_MS)) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (appCheckTokenCache?.token) {
    headers['X-Firebase-AppCheck'] = appCheckTokenCache.token;
  }
  return headers;
}

// Событие для UI. Только для вошедших пользователей и не чаще 1 раза в минуту.
function reportSyncIssue(kind, status) {
  if (typeof window === 'undefined' || !hasFirebaseSession()) return;
  const now = Date.now();
  if (now - (lastSyncNoticeAt[kind] || 0) < SYNC_NOTICE_COOLDOWN_MS) return;
  lastSyncNoticeAt[kind] = now;
  try {
    window.dispatchEvent(new CustomEvent('myduo:sync-issue', { detail: { kind, status } }));
  } catch (e) {}
}

function notifySyncRecovered() {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent('myduo:sync-recovered'));
  } catch (e) {}
}

const FIRESTORE_WRITE_METHODS = new Set(['PATCH', 'PUT', 'POST', 'DELETE']);

export async function firestoreFetch(url, options = {}) {
  const { skipSyncIssue = false, ...fetchInit } = options || {};
  const method = String(fetchInit.method || 'GET').toUpperCase();
  const isQuery = url.includes(':runQuery');
  const isWrite = !isQuery && FIRESTORE_WRITE_METHODS.has(method);

  const send = (token) => {
    const headers = { 'Content-Type': 'application/json', ...(fetchInit.headers || {}) };
    delete headers.Authorization;
    delete headers.authorization;
    if (token) headers.Authorization = `Bearer ${token}`;
    return fetch(url, { ...fetchInit, headers });
  };

  let token = await getValidIdToken();
  if (isWrite && !skipSyncIssue && !token && hasFirebaseSession()) {
    if (lastRefreshFailure === 'network') {
      return {
        ok: false,
        status: 0,
        text: async () => 'network_refresh_failed',
        json: async () => ({}),
      };
    }
    if (lastRefreshFailure === 'permanent') {
      reportSyncIssue('relogin', 401);
      return {
        ok: false,
        status: 401,
        text: async () => 'permanent_auth_refresh_failed',
        json: async () => ({}),
      };
    }
  }

  let res = await send(token);

  // Firestore REST API при невалидном или истекшем токене отвечает 401 или 403 (PERMISSION_DENIED):
  // выполняем одну принудительную попытку обновления токена и повтор запроса.
  if ((res.status === 401 || res.status === 403) && token) {
    const fresh = await getValidIdToken({ force: true });
    if (fresh && fresh !== token) {
      token = fresh;
      res = await send(fresh);
    }
  }

  // Публичные чтения (GET) могут работать и без токена
  if ((res.status === 401 || res.status === 403) && !isWrite && token) {
    const publicRes = await send(null);
    if (publicRes.ok) {
      res = publicRes;
    }
  }

  if (isWrite && !skipSyncIssue && token && res.ok) {
    notifySyncRecovered();
  }

  if (isWrite && !skipSyncIssue && (res.status === 401 || res.status === 403)) {
    if ((!token || lastRefreshFailure === 'permanent') && lastRefreshFailure !== 'network') {
      reportSyncIssue('relogin', res.status);
    } else if (lastRefreshFailure !== 'network') {
      reportSyncIssue('denied', res.status);
    }
  }

  return res;
}

export async function saveUserProgressFirestore(userId, wordId, progressObj) {
  if (!userId || !wordId) return;
  const uid = getEffectiveFirestoreUid(userId);
  if (!uid) return;
  try {
    const url = getFirestoreUrl(`/users/${encodeURIComponent(uid)}/progress/${encodeURIComponent(wordId)}`);
    const fields = toFirestoreFields({
      ...progressObj,
      updatedAt: Date.now()
    });

    await firestoreFetch(url, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ fields }),
    });
  } catch (err) {
    console.warn('Firestore progress save failed:', err);
  }
}

const STAGE_RANK = { new: 0, quiz: 1, pairs: 2, test: 3, mastered: 4 };
const PROGRESS_BLOAT_KEYS = new Set([
  'userId',
  'route',
  'action',
  'method',
  'isCorrect',
  'xpDelta',
  'wordId',
  'updatedAt',
]);
const MAX_PROGRESS_SHARD_BYTES = 650000;
const HARD_PROGRESS_DOC_BYTES = 850000;

function stripProgressBloat(entry) {
  if (!entry || typeof entry !== 'object') return {};
  const clean = {};
  for (const [k, v] of Object.entries(entry)) {
    if (!PROGRESS_BLOAT_KEYS.has(k)) {
      clean[k] = v;
    }
  }
  return clean;
}

function getUtf8ByteLength(str) {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str).length;
  }
  if (typeof Buffer !== 'undefined') {
    return Buffer.byteLength(str, 'utf8');
  }
  return str.length * 2;
}

export function compactWordProgressEntry(entry) {
  if (!entry || typeof entry !== 'object') return {};
  const out = {};
  for (const [k, v] of Object.entries(entry)) {
    if (PROGRESS_BLOAT_KEYS.has(k)) continue;
    if (v === 0 || v === false || v === null || v === undefined) continue;
    if (k === 'stage' && v === 'new') continue;
    out[k] = v;
  }
  return out;
}

export function compactProgressMap(progressMap) {
  const out = {};
  if (!progressMap || typeof progressMap !== 'object') return out;
  for (const [wordId, entry] of Object.entries(progressMap)) {
    const clean = compactWordProgressEntry(entry);
    if (Object.keys(clean).length > 0) {
      out[wordId] = clean;
    }
  }
  return out;
}

export function mergeWordProgressEntry(a, b) {
  const objA = stripProgressBloat(a);
  const objB = stripProgressBloat(b);
  const known = Boolean(objA.known || objB.known);
  const inputCorrect = Math.max(Number(objA.inputCorrect) || 0, Number(objB.inputCorrect) || 0);
  const mastered = Boolean(objA.mastered || objB.mastered || known);
  const seenInCards = Boolean(objA.seenInCards || objB.seenInCards || mastered);
  const rankA = STAGE_RANK[objA.stage] || 0;
  const rankB = STAGE_RANK[objB.stage] || 0;
  const bestStage = mastered
    ? 'mastered'
    : (rankB >= rankA ? (objB.stage || objA.stage || 'new') : (objA.stage || 'new'));
  const mAtA = Number(objA.masteredAt) || 0;
  const mAtB = Number(objB.masteredAt) || 0;
  const masteredAt = (mAtA && mAtB) ? Math.min(mAtA, mAtB) : (mAtA || mAtB || null);

  const merged = {
    ...objA,
    ...objB,
    correct: Math.max(Number(objA.correct) || 0, Number(objB.correct) || 0),
    error: Math.max(Number(objA.error) || 0, Number(objB.error) || 0),
    quizCorrect: Math.max(Number(objA.quizCorrect) || 0, Number(objB.quizCorrect) || 0),
    pairsCorrect: Math.max(Number(objA.pairsCorrect) || 0, Number(objB.pairsCorrect) || 0),
    inputCorrect,
    hardCount: Math.max(Number(objA.hardCount) || 0, Number(objB.hardCount) || 0),
    quizMistakes: Math.max(Number(objA.quizMistakes) || 0, Number(objB.quizMistakes) || 0),
    pairsMistakes: Math.max(Number(objA.pairsMistakes) || 0, Number(objB.pairsMistakes) || 0),
    inputMistakes: Math.max(Number(objA.inputMistakes) || 0, Number(objB.inputMistakes) || 0),
    lastPracticed: Math.max(Number(objA.lastPracticed) || 0, Number(objB.lastPracticed) || 0),
    lastReviewedAt: Math.max(Number(objA.lastReviewedAt) || 0, Number(objB.lastReviewedAt) || 0),
    lastReviewed: Math.max(Number(objA.lastReviewed) || 0, Number(objB.lastReviewed) || 0),
    seenInCards,
    known,
    mastered,
    masteredAt,
    stage: bestStage,
    needsTestRepeat: mastered ? false : Boolean(objB.needsTestRepeat ?? objA.needsTestRepeat),
  };
  return merged;
}

async function fetchAllProgressSubcollectionDocs(uid, authHeaders) {
  const config = getFirebaseConfig();
  const docs = [];
  let pageToken = '';
  let pages = 0;
  const MAX_PAGES = 50; // up to 15,000 word docs
  do {
    let pageUrl = `${getFirestoreBase()}/users/${encodeURIComponent(uid)}/progress?pageSize=300&key=${config.apiKey}`;
    if (pageToken) {
      pageUrl += `&pageToken=${encodeURIComponent(pageToken)}`;
    }
    const res = await firestoreFetch(pageUrl, { headers: authHeaders }).catch(() => null);
    if (!res || !res.ok) break;
    const data = await res.json().catch(() => null);
    if (!data) break;
    if (Array.isArray(data.documents)) {
      docs.push(...data.documents);
    }
    pageToken = data.nextPageToken || '';
    pages += 1;
  } while (pageToken && pages < MAX_PAGES);
  return docs;
}

export async function saveBulkProgressFirestore(userId, progressMap) {
  if (!userId || !progressMap || typeof progressMap !== 'object') return;
  if (Object.keys(progressMap).length === 0) return;
  const uid = getEffectiveFirestoreUid(userId);
  if (!uid) return;
  try {
    const compacted = compactProgressMap(progressMap);
    const entries = Object.entries(compacted);
    if (entries.length === 0) return;

    const shards = [];
    let current = {};
    let estBytes = 2;
    for (const [k, v] of entries) {
      const entryJson = JSON.stringify(v);
      const addedBytes = k.length + entryJson.length + 5;
      if (Object.keys(current).length > 0 && estBytes + addedBytes > MAX_PROGRESS_SHARD_BYTES) {
        shards.push(current);
        current = {};
        estBytes = 2;
      }
      current[k] = v;
      estBytes += addedBytes;
    }
    if (Object.keys(current).length > 0) {
      shards.push(current);
    }

    // Refine shards against exact UTF-8 byte length so no single doc ever approaches 900KB
    const finalShards = [];
    for (const shard of shards) {
      const json = JSON.stringify(shard);
      if (getUtf8ByteLength(json) <= HARD_PROGRESS_DOC_BYTES) {
        finalShards.push({ map: shard, json });
      } else {
        const subEntries = Object.entries(shard);
        let sub = {};
        for (const [k, v] of subEntries) {
          sub[k] = v;
          const subJson = JSON.stringify(sub);
          if (getUtf8ByteLength(subJson) > MAX_PROGRESS_SHARD_BYTES && Object.keys(sub).length > 1) {
            delete sub[k];
            finalShards.push({ map: sub, json: JSON.stringify(sub) });
            sub = { [k]: v };
          }
        }
        if (Object.keys(sub).length > 0) {
          const subJson = JSON.stringify(sub);
          if (getUtf8ByteLength(subJson) <= HARD_PROGRESS_DOC_BYTES) {
            finalShards.push({ map: sub, json: subJson });
          }
        }
      }
    }

    const now = Date.now();
    await Promise.all(
      finalShards.map((shardObj, idx) => {
        const docName = idx === 0 ? 'progress' : `progress_${idx}`;
        const url = getFirestoreUrl(`/users/${encodeURIComponent(uid)}/data/${docName}`);
        const fields = {
          progressJson: { stringValue: shardObj.json },
          updatedAt: { integerValue: String(now) }
        };
        if (idx === 0) {
          fields.shardCount = { integerValue: String(finalShards.length) };
          fields.legacyMerged = { booleanValue: true };
        } else {
          fields.shardIndex = { integerValue: String(idx) };
        }
        return firestoreFetch(url, {
          method: 'PATCH',
          headers: getAuthHeaders(),
          body: JSON.stringify({ fields }),
        });
      })
    );
  } catch (err) {
    console.warn('Firestore bulk progress save failed:', err);
  }
}

function isProgressShardDocName(docName) {
  return docName === 'progress' || /^progress_\d+$/.test(docName);
}

export async function loadUserProgressFirestore(userId, preloadedDataDocs = null) {
  if (!userId) return {};
  const uid = getEffectiveFirestoreUid(userId);
  if (!uid) return {};
  const combinedMap = {};
  try {
    const authHeaders = getAuthHeaders();
    const dataColRes = Array.isArray(preloadedDataDocs)
      ? null
      : await firestoreFetch(getFirestoreUrl(`/users/${encodeURIComponent(uid)}/data`), { headers: authHeaders }).catch(() => null);

    const docs = Array.isArray(preloadedDataDocs)
      ? preloadedDataDocs
      : (dataColRes && dataColRes.ok ? ((await dataColRes.json().catch(() => null))?.documents || []) : []);

    let legacyProgressMerged = false;
    if (Array.isArray(docs) && docs.length > 0) {
      const progDocs = docs.filter(d => isProgressShardDocName(d.name ? d.name.split('/').pop() : ''));
      for (const progDoc of progDocs) {
        if (progDoc?.fields?.legacyMerged?.booleanValue === true) {
          legacyProgressMerged = true;
        }
        if (progDoc?.fields?.progressJson?.stringValue) {
          try {
            const bulk = JSON.parse(progDoc.fields.progressJson.stringValue);
            if (bulk && typeof bulk === 'object') {
              for (const [k, v] of Object.entries(bulk)) {
                combinedMap[k] = mergeWordProgressEntry(combinedMap[k], v);
              }
            }
          } catch (e) {}
        }
      }
    }

    // Skip legacy /users/{uid}/progress/* subcollection reads once /data/progress is stamped legacyMerged: true
    const subDocs = legacyProgressMerged
      ? []
      : await fetchAllProgressSubcollectionDocs(uid, authHeaders).catch(() => []);

    if (Array.isArray(subDocs)) {
      for (const doc of subDocs) {
        const id = doc.name.split('/').pop();
        const obj = {};
        for (const [k, f] of Object.entries(doc.fields || {})) {
          if (PROGRESS_BLOAT_KEYS.has(k)) continue;
          if ('stringValue' in f) obj[k] = f.stringValue;
          else if ('integerValue' in f) obj[k] = Number(f.integerValue);
          else if ('doubleValue' in f) obj[k] = Number(f.doubleValue);
          else if ('booleanValue' in f) obj[k] = f.booleanValue;
        }
        combinedMap[id] = mergeWordProgressEntry(combinedMap[id], obj);
      }
    }
  } catch (err) {
    console.warn('Firestore progress load failed:', err);
  }
  return combinedMap;
}

let pendingLeaderboardIncrementsCount = 0;

export function hasPendingLeaderboardIncrements() {
  return pendingLeaderboardIncrementsCount > 0;
}

async function sendCommitXpDeltaSingle(userId, weekKey, weeklyDelta, userName, userAvatar) {
  const uid = getEffectiveFirestoreUid(userId);
  if (!uid) return { success: false, reason: 'not_authenticated' };

  const delta = Math.round(Number(weeklyDelta) || 0);

  const cleanName = (userName != null) ? String(userName).slice(0, 50) : 'Гость';
  const cleanAvatar = (userAvatar != null) ? String(userAvatar) : '';
  const nowMs = Date.now();
  const expireAtIso = new Date(nowMs + 35 * 86400000).toISOString();

  // In totalXp go strictly positive increments (penalties do not reduce totalXp)
  const totalDelta = Math.max(0, delta);

  const config = getFirebaseConfig();
  const projectId = config.projectId || DEFAULT_FIREBASE_CONFIG.projectId;
  const dbDocPrefix = `projects/${projectId}/databases/(default)/documents`;

  const weeklyDocPath = `${dbDocPrefix}/leaderboards/${encodeURIComponent(weekKey)}/players/${encodeURIComponent(uid)}`;
  const alltimeDocPath = `${dbDocPrefix}/leaderboard_alltime/${encodeURIComponent(uid)}`;
  const userWeeklyDocPath = `${dbDocPrefix}/users/${encodeURIComponent(uid)}/data/weekly_xp_${encodeURIComponent(weekKey)}`;
  const monthKey = getIsoMonthKey();
  const monthStartMs = getIsoMonthStartMs(monthKey);
  const monthlyDocPath = `${dbDocPrefix}/leaderboards_monthly/${encodeURIComponent(monthKey)}/players/${encodeURIComponent(uid)}`;
  const expireAtMonthlyIso = new Date(nowMs + 70 * 86400000).toISOString();

  const weekStartMs = getIsoWeekStartMs(weekKey);

  const proStatus = Boolean(isProActive());

  const writes = [
    // 1. Weekly leaderboard player doc:
    // Update metadata, weekKey, weekStartMs, isPro and apply atomic increment on xp with server timestamp
    {
      update: {
        name: weeklyDocPath,
        fields: {
          userId: { stringValue: String(uid) },
          name: { stringValue: cleanName },
          avatar: { stringValue: cleanAvatar },
          weekKey: { stringValue: String(weekKey) },
          weekStartMs: { integerValue: String(weekStartMs) },
          expireAt: { timestampValue: expireAtIso },
          isPro: { booleanValue: proStatus }
        }
      },
      updateMask: {
        fieldPaths: ['userId', 'name', 'avatar', 'weekKey', 'weekStartMs', 'expireAt', 'isPro']
      },
      updateTransforms: [
        {
          fieldPath: 'updatedAt',
          setToServerValue: 'REQUEST_TIME'
        },
        {
          fieldPath: 'xp',
          increment: { integerValue: String(delta) }
        }
      ]
    },
    // 2. Personal weekly copy: users/{uid}/data/weekly_xp_{week}
    {
      update: {
        name: userWeeklyDocPath,
        fields: {
          name: { stringValue: cleanName },
          avatar: { stringValue: cleanAvatar },
          updatedAt: { integerValue: String(nowMs) }
        }
      },
      updateMask: {
        fieldPaths: ['name', 'avatar', 'updatedAt']
      },
      updateTransforms: [
        {
          fieldPath: 'xp',
          increment: { integerValue: String(delta) }
        }
      ]
    },
    // 3. All-time global leaderboard doc:
    // ALWAYS includes totalXp transform (even when delta <= 0, totalDelta = 0)
    // so leaderboard_alltime document contains totalXp upon creation and preserves isPro
    {
      update: {
        name: alltimeDocPath,
        fields: {
          userId: { stringValue: String(uid) },
          name: { stringValue: cleanName },
          avatar: { stringValue: cleanAvatar },
          isPro: { booleanValue: proStatus }
        }
      },
      updateMask: {
        fieldPaths: ['userId', 'name', 'avatar', 'isPro']
      },
      updateTransforms: [
        {
          fieldPath: 'updatedAt',
          setToServerValue: 'REQUEST_TIME'
        },
        {
          fieldPath: 'totalXp',
          increment: { integerValue: String(totalDelta) }
        }
      ]
    },
    // 4. Monthly league leaderboard doc (/leaderboards_monthly/{monthKey}/players/{uid}):
    // Resets automatically each calendar month (YYYY-MM UTC) for all players
    {
      update: {
        name: monthlyDocPath,
        fields: {
          userId: { stringValue: String(uid) },
          name: { stringValue: cleanName },
          avatar: { stringValue: cleanAvatar },
          monthKey: { stringValue: String(monthKey) },
          monthStartMs: { integerValue: String(monthStartMs) },
          expireAt: { timestampValue: expireAtMonthlyIso },
          isPro: { booleanValue: proStatus }
        }
      },
      updateMask: {
        fieldPaths: ['userId', 'name', 'avatar', 'monthKey', 'monthStartMs', 'expireAt', 'isPro']
      },
      updateTransforms: [
        {
          fieldPath: 'updatedAt',
          setToServerValue: 'REQUEST_TIME'
        },
        {
          fieldPath: 'xp',
          increment: { integerValue: String(totalDelta) }
        }
      ]
    }
  ];

  const commitUrl = `${getFirestoreBase()}:commit?key=${config.apiKey}`;

  pendingLeaderboardIncrementsCount++;
  try {
    let res = await firestoreFetch(commitUrl, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ writes })
    });

    // Fallback for transitional environments where server rules do not yet support leaderboards_monthly:
    if (res.status === 403 && writes.length > 3) {
      const noMonthlyWrites = writes.slice(0, 3);
      const retryMonthlyRes = await firestoreFetch(commitUrl, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ writes: noMonthlyWrites })
      });
      if (retryMonthlyRes.ok) {
        res = retryMonthlyRes;
      }
    }

    // Fallback for transitional environments where server rules do not yet support leaderboard_alltime:
    // Retry with weekly-only writes so weekly XP sync is not blocked!
    if (res.status === 403 && writes.length > 2) {
      const weeklyOnlyWrites = writes.slice(0, 2);
      const retryRes = await firestoreFetch(commitUrl, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ writes: weeklyOnlyWrites })
      });
      if (retryRes.ok) {
        res = retryRes;
      }
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.warn('Firestore atomic commit delta failed:', res.status, errText);
      if (res.status === 403 && typeof window !== 'undefined') {
        const kind = !isEmailVerified() ? 'email_not_verified' : 'permission_denied';
        window.dispatchEvent(new CustomEvent('myduo:sync-issue', {
          detail: {
            kind,
            status: 403,
            message: kind === 'email_not_verified'
              ? 'Для участия в рейтинге подтвердите email. Проверьте ваш почтовый ящик.'
              : 'Ошибка синхронизации рейтинга: доступ ограничен.'
          }
        }));
      }
      return { success: false, status: res.status, error: errText };
    }
    const data = await res.json().catch(() => ({}));
    return { success: true, data, acceptedDelta: delta };
  } catch (err) {
    console.warn('Firestore atomic commit delta exception:', err);
    return { success: false, error: err.message };
  } finally {
    pendingLeaderboardIncrementsCount = Math.max(0, pendingLeaderboardIncrementsCount - 1);
  }
}

export async function commitXpDeltaFirestore(userId, weekKey, weeklyDelta, userName, userAvatar) {
  if (!userId || !weekKey) return { success: false, reason: 'missing_args' };
  const uid = getEffectiveFirestoreUid(userId);
  if (!uid) return { success: false, reason: 'not_authenticated' };

  const delta = Math.round(Number(weeklyDelta) || 0);
  if (delta === 0) {
    return sendCommitXpDeltaSingle(uid, weekKey, 0, userName, userAvatar);
  }

  // Single write limit in firestore.rules is 1000 per atomic commit (no more than 1000 XP per session).
  const clampedDelta = delta > 1000 ? 1000 : (delta < -1000 ? -1000 : delta);
  return sendCommitXpDeltaSingle(uid, weekKey, clampedDelta, userName, userAvatar);
}

const activeWeeklyReconciles = new Map();
const activeAllTimeReconciles = new Map();
const activeMonthlyReconciles = new Map();

export async function reconcileWeeklyXpFirestore(userId, weekKey, localXp, userName, userAvatar) {
  if (!userId || !weekKey) return null;
  const uid = getEffectiveFirestoreUid(userId);
  if (!uid) return null;

  const key = `${uid}_${weekKey}`;
  if (activeWeeklyReconciles.has(key)) {
    return activeWeeklyReconciles.get(key);
  }

  const promise = (async () => {
    if (hasPendingLeaderboardIncrements()) {
      return { skipped: true, reason: 'pending_increments' };
    }

    const cleanLocalXp = Math.max(0, Math.round(Number(localXp) || 0));

    let serverXp = 0;
    try {
      const config = getFirebaseConfig();
      const docUrl = `${getFirestoreBase()}/leaderboards/${encodeURIComponent(weekKey)}/players/${encodeURIComponent(uid)}?key=${config.apiKey}`;
      const res = await firestoreFetch(docUrl, { headers: getAuthHeaders() });
      if (res.ok) {
        const data = await res.json();
        serverXp = Number(data.fields?.xp?.integerValue || data.fields?.xp?.doubleValue || 0);
      } else if (res.status === 404) {
        serverXp = 0;
      } else {
        return null;
      }
    } catch (e) {
      return null;
    }

    if (cleanLocalXp > serverXp) {
      const diff = cleanLocalXp - serverXp;
      const commitRes = await commitXpDeltaFirestore(uid, weekKey, diff, userName, userAvatar);
      if (!commitRes || !commitRes.success) {
        return { reconciled: false, localXp: cleanLocalXp, serverXp, error: commitRes?.error || 'commit_failed' };
      }
      const acceptedDelta = commitRes.acceptedDelta !== undefined ? commitRes.acceptedDelta : Math.min(diff, 1000);
      const newServerXp = serverXp + acceptedDelta;
      return { reconciled: true, localXp: cleanLocalXp, serverXp: newServerXp };
    } else if (serverXp > cleanLocalXp) {
      try {
        localStorage.setItem(`xp_${uid}_${weekKey}`, String(serverXp));
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('myduo:xp_changed', { detail: { xp: serverXp, delta: 0 } }));
        }
      } catch (e) {}
      return { reconciled: true, localXp: serverXp, serverXp };
    }

    return { reconciled: false, localXp: cleanLocalXp, serverXp };
  })();

  activeWeeklyReconciles.set(key, promise);
  try {
    return await promise;
  } finally {
    activeWeeklyReconciles.delete(key);
  }
}

export async function reconcileAllTimeXpFirestore(userId, userName, userAvatar) {
  if (!userId) return null;
  const uid = getEffectiveFirestoreUid(userId);
  if (!uid) return null;

  if (activeAllTimeReconciles.has(uid)) {
    return activeAllTimeReconciles.get(uid);
  }

  const promise = (async () => {
    if (hasPendingLeaderboardIncrements()) {
      return { skipped: true, reason: 'pending_increments' };
    }

    const cleanName = (userName != null) ? String(userName).slice(0, 50) : 'Гость';
    const cleanAvatar = (userAvatar != null) ? String(userAvatar) : '';

    let totalLocalXp = 0;
    try {
      const prefix = `xp_${uid}_`;
      const weekKeyRe = /^xp_.*_\d{4}-W\d{2}$/;
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(prefix) && weekKeyRe.test(k)) {
          totalLocalXp += Number(localStorage.getItem(k) || 0);
        }
      }
    } catch (e) {}

    const config = getFirebaseConfig();
    const projectId = config.projectId || DEFAULT_FIREBASE_CONFIG.projectId;
    const alltimeDocName = `projects/${projectId}/databases/(default)/documents/leaderboard_alltime/${encodeURIComponent(uid)}`;
    const docUrl = `${getFirestoreBase()}/leaderboard_alltime/${encodeURIComponent(uid)}?key=${config.apiKey}`;

    let docExists = false;
    let serverTotalXp = 0;
    try {
      const res = await firestoreFetch(docUrl, { headers: getAuthHeaders() });
      if (res.ok) {
        docExists = true;
        const data = await res.json();
        serverTotalXp = Number(data.fields?.totalXp?.integerValue || data.fields?.totalXp?.doubleValue || 0);
      } else if (res.status === 404) {
        docExists = false;
        serverTotalXp = 0;
      } else {
        return null;
      }
    } catch (e) {
      return null;
    }

    if (!docExists) {
      if (totalLocalXp <= 0) return null;

      const initialTotalXp = totalLocalXp;
      const createWriteAlltime = {
        update: {
          name: alltimeDocName,
          fields: {
            userId: { stringValue: String(uid) },
            name: { stringValue: cleanName },
            avatar: { stringValue: cleanAvatar },
            totalXp: { integerValue: String(initialTotalXp) },
            isPro: { booleanValue: Boolean(isProActive()) }
          }
        },
        updateMask: {
          fieldPaths: ['userId', 'name', 'avatar', 'totalXp', 'isPro']
        },
        updateTransforms: [
          {
            fieldPath: 'updatedAt',
            setToServerValue: 'REQUEST_TIME'
          }
        ]
      };

      pendingLeaderboardIncrementsCount++;
      try {
        const commitUrl = `${getFirestoreBase()}:commit?key=${config.apiKey}`;
        const cRes = await firestoreFetch(commitUrl, {
          method: 'POST',
          headers: getAuthHeaders(),
          body: JSON.stringify({ writes: [createWriteAlltime] })
        });
        if (!cRes.ok) return { reconciled: false, totalXp: serverTotalXp };
      } finally {
        pendingLeaderboardIncrementsCount = Math.max(0, pendingLeaderboardIncrementsCount - 1);
      }
      return { reconciled: true, totalXp: initialTotalXp };
    } else {
      // Document exists: reconcile UPWARDS only, step capped at 1000
      if (totalLocalXp > serverTotalXp) {
        const chunk = Math.min(totalLocalXp - serverTotalXp, 1000);
        const incWriteAlltime = {
          update: {
            name: alltimeDocName,
            fields: {
              userId: { stringValue: String(uid) },
              name: { stringValue: cleanName },
              avatar: { stringValue: cleanAvatar },
              isPro: { booleanValue: Boolean(isProActive()) }
            }
          },
          updateMask: {
            fieldPaths: ['userId', 'name', 'avatar', 'isPro']
          },
          updateTransforms: [
            {
              fieldPath: 'updatedAt',
              setToServerValue: 'REQUEST_TIME'
            },
            {
              fieldPath: 'totalXp',
              increment: { integerValue: String(chunk) }
            }
          ]
        };

        pendingLeaderboardIncrementsCount++;
        try {
          const commitUrl = `${getFirestoreBase()}:commit?key=${config.apiKey}`;
          const cRes = await firestoreFetch(commitUrl, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({ writes: [incWriteAlltime] })
          });
          if (!cRes.ok) {
            const errText = await cRes.text().catch(() => '');
            return { reconciled: false, totalXp: serverTotalXp, error: errText };
          }
        } finally {
          pendingLeaderboardIncrementsCount = Math.max(0, pendingLeaderboardIncrementsCount - 1);
        }
        return { reconciled: true, totalXp: serverTotalXp + chunk };
      }

      return { reconciled: false, totalXp: serverTotalXp };
    }
  })();

  activeAllTimeReconciles.set(uid, promise);
  try {
    return await promise;
  } finally {
    activeAllTimeReconciles.delete(uid);
  }
}

export async function reconcileMonthlyXpFirestore(userId, monthKey, localXp, userName, userAvatar) {
  if (!userId || !monthKey) return null;
  const uid = getEffectiveFirestoreUid(userId);
  if (!uid) return null;

  const key = `${uid}_${monthKey}`;
  if (activeMonthlyReconciles.has(key)) {
    return activeMonthlyReconciles.get(key);
  }

  const promise = (async () => {
    if (hasPendingLeaderboardIncrements()) {
      return { skipped: true, reason: 'pending_increments' };
    }

    const cleanLocalXp = Math.max(0, Math.round(Number(localXp) || 0));
    const cleanName = (userName != null) ? String(userName).slice(0, 50) : 'Гость';
    const cleanAvatar = (userAvatar != null) ? String(userAvatar) : '';

    const config = getFirebaseConfig();
    const projectId = config.projectId || DEFAULT_FIREBASE_CONFIG.projectId;
    const docUrl = `${getFirestoreBase()}/leaderboards_monthly/${encodeURIComponent(monthKey)}/players/${encodeURIComponent(uid)}?key=${config.apiKey}`;

    let serverXp = 0;
    try {
      const res = await firestoreFetch(docUrl, { headers: getAuthHeaders() });
      if (res.ok) {
        const data = await res.json();
        serverXp = Number(data.fields?.xp?.integerValue || data.fields?.xp?.doubleValue || 0);
      } else if (res.status === 404) {
        serverXp = 0;
      } else {
        return null;
      }
    } catch (e) {
      return null;
    }

    if (cleanLocalXp > serverXp) {
      const diff = Math.min(cleanLocalXp - serverXp, 1000);
      const monthStartMs = getIsoMonthStartMs(monthKey);
      const nowMs = Date.now();
      const expireAtMonthlyIso = new Date(nowMs + 70 * 86400000).toISOString();
      const monthlyDocName = `projects/${projectId}/databases/(default)/documents/leaderboards_monthly/${encodeURIComponent(monthKey)}/players/${encodeURIComponent(uid)}`;
      const incWrite = {
        update: {
          name: monthlyDocName,
          fields: {
            userId: { stringValue: String(uid) },
            name: { stringValue: cleanName },
            avatar: { stringValue: cleanAvatar },
            monthKey: { stringValue: String(monthKey) },
            monthStartMs: { integerValue: String(monthStartMs) },
            expireAt: { timestampValue: expireAtMonthlyIso },
            isPro: { booleanValue: Boolean(isProActive()) }
          }
        },
        updateMask: {
          fieldPaths: ['userId', 'name', 'avatar', 'monthKey', 'monthStartMs', 'expireAt', 'isPro']
        },
        updateTransforms: [
          {
            fieldPath: 'updatedAt',
            setToServerValue: 'REQUEST_TIME'
          },
          {
            fieldPath: 'xp',
            increment: { integerValue: String(diff) }
          }
        ]
      };

      pendingLeaderboardIncrementsCount++;
      try {
        const commitUrl = `${getFirestoreBase()}:commit?key=${config.apiKey}`;
        const cRes = await firestoreFetch(commitUrl, {
          method: 'POST',
          headers: getAuthHeaders(),
          body: JSON.stringify({ writes: [incWrite] })
        });
        if (!cRes.ok) {
          const errText = await cRes.text().catch(() => '');
          return { reconciled: false, localXp: cleanLocalXp, serverXp, error: errText };
        }
      } finally {
        pendingLeaderboardIncrementsCount = Math.max(0, pendingLeaderboardIncrementsCount - 1);
      }
      return { reconciled: true, localXp: cleanLocalXp, serverXp: serverXp + diff };
    } else if (serverXp > cleanLocalXp) {
      try {
        localStorage.setItem(`xp_${uid}_month_${monthKey}`, String(serverXp));
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('myduo:xp_changed', { detail: { xp: serverXp, delta: 0 } }));
        }
      } catch (e) {}
      return { reconciled: true, localXp: serverXp, serverXp };
    }

    return { reconciled: false, localXp: cleanLocalXp, serverXp };
  })();

  activeMonthlyReconciles.set(key, promise);
  try {
    return await promise;
  } finally {
    activeMonthlyReconciles.delete(key);
  }
}

export async function syncLeaderboardScoreFirestore(userId, weekKey, xp, userName, userAvatar) {
  if (!userId || !weekKey) return;
  const uid = getEffectiveFirestoreUid(userId);
  if (!uid) return;
  const cleanName = (userName != null) ? String(userName).slice(0, 50) : 'Гость';
  const cleanAvatar = (userAvatar != null) ? String(userAvatar) : '';
  await reconcileWeeklyXpFirestore(uid, weekKey, xp, cleanName, cleanAvatar).catch(() => {});
  reconcileAllTimeXpFirestore(uid, cleanName, cleanAvatar).catch(() => {});
}

export async function getUserWeeklyXpFirestore(userId, weekKey) {
  if (!userId || !weekKey) return 0;
  const uid = getEffectiveFirestoreUid(userId);
  if (!uid) return 0;

  // Try personal user data collection (listing collection never 404s)
  try {
    const colUrl = getFirestoreUrl(`/users/${encodeURIComponent(uid)}/data`);
    const res = await firestoreFetch(colUrl, { headers: getAuthHeaders() });
    if (res.ok) {
      const colData = await res.json();
      const docs = Array.isArray(colData.documents) ? colData.documents : [];
      const targetName = `weekly_xp_${weekKey}`;
      const doc = docs.find(d => (d.name ? d.name.split('/').pop() : '') === targetName);
      if (doc?.fields?.xp) {
        return Number(doc.fields.xp.integerValue || doc.fields.xp.doubleValue || 0);
      }
    }
  } catch (e) {}

  return 0;
}

export async function getWeeklyLeaderboardFirestore(weekKey, limitCount = 100) {
  if (!weekKey) return null;

  // 1. Primary query: structuredQuery via :runQuery ordered by xp DESCENDING
  try {
    const url = getFirestoreUrl(`/leaderboards/${encodeURIComponent(weekKey)}:runQuery`);
    const queryBody = {
      structuredQuery: {
        from: [{ collectionId: 'players' }],
        orderBy: [{ field: { fieldPath: 'xp' }, direction: 'DESCENDING' }],
        limit: Math.max(10, limitCount + 10) // Buffer for filtered deleted players
      }
    };

    const res = await firestoreFetch(url, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(queryBody)
    });

    if (res.ok) {
      const data = await res.json();
      const docs = (Array.isArray(data) ? data : [])
        .map(item => item && item.document)
        .filter(Boolean);

      if (docs.length > 0) {
        const players = docs.map((doc) => {
          const obj = {};
          for (const [k, f] of Object.entries(doc.fields || {})) {
            if ('stringValue' in f) obj[k] = f.stringValue;
            else if ('integerValue' in f) obj[k] = Number(f.integerValue);
            else if ('doubleValue' in f) obj[k] = Number(f.doubleValue);
            else if ('booleanValue' in f) obj[k] = f.booleanValue;
          }
          return obj;
        });

        const validPlayers = players.filter(p => {
          if (!p || !p.userId) return false;
          if (p.name === 'Deleted') return false;
          if (Number(p.xp || 0) <= 0) return false;
          return true;
        });

        validPlayers.sort((a, b) => (Number(b.xp) || 0) - (Number(a.xp) || 0));
        return validPlayers.slice(0, limitCount);
      }
    }
  } catch (err) {
    console.warn('Distributed Firestore weekly leaderboard runQuery warning:', err);
  }

  return null;
}

export async function getMonthlyLeaderboardFirestore(monthKey = getIsoMonthKey(), limitCount = 100) {
  if (!monthKey) return null;

  try {
    const url = getFirestoreUrl(`/leaderboards_monthly/${encodeURIComponent(monthKey)}:runQuery`);
    const queryBody = {
      structuredQuery: {
        from: [{ collectionId: 'players' }],
        orderBy: [{ field: { fieldPath: 'xp' }, direction: 'DESCENDING' }],
        limit: Math.max(10, limitCount + 10)
      }
    };

    const res = await firestoreFetch(url, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(queryBody)
    });

    if (res.ok) {
      const data = await res.json();
      const docs = (Array.isArray(data) ? data : [])
        .map(item => item && item.document)
        .filter(Boolean);

      if (docs.length > 0) {
        const players = docs.map((doc) => {
          const obj = {};
          for (const [k, f] of Object.entries(doc.fields || {})) {
            if ('stringValue' in f) obj[k] = f.stringValue;
            else if ('integerValue' in f) obj[k] = Number(f.integerValue);
            else if ('doubleValue' in f) obj[k] = Number(f.doubleValue);
            else if ('booleanValue' in f) obj[k] = f.booleanValue;
          }
          return obj;
        });

        const validPlayers = players.filter(p => {
          if (!p || !p.userId) return false;
          if (p.name === 'Deleted') return false;
          if (Number(p.xp || 0) <= 0) return false;
          return true;
        });

        validPlayers.sort((a, b) => (Number(b.xp) || 0) - (Number(a.xp) || 0));
        return validPlayers.slice(0, limitCount);
      }
      return [];
    }
  } catch (err) {
    console.warn('Distributed Firestore monthly leaderboard runQuery warning:', err);
  }

  return null;
}

export async function getAllTimeLeaderboardFirestore(limitCount = 100) {
  try {
    const url = getFirestoreUrl(':runQuery');
    const queryBody = {
      structuredQuery: {
        from: [{ collectionId: 'leaderboard_alltime' }],
        orderBy: [{ field: { fieldPath: 'totalXp' }, direction: 'DESCENDING' }],
        limit: Math.max(10, limitCount + 10)
      }
    };

    const res = await firestoreFetch(url, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(queryBody)
    });

    if (res.ok) {
      const data = await res.json();
      const docs = (Array.isArray(data) ? data : [])
        .map(item => item && item.document)
        .filter(Boolean);

      if (docs.length > 0) {
        const players = docs.map((doc) => {
          const obj = {};
          for (const [k, f] of Object.entries(doc.fields || {})) {
            if ('stringValue' in f) obj[k] = f.stringValue;
            else if ('integerValue' in f) obj[k] = Number(f.integerValue);
            else if ('doubleValue' in f) obj[k] = Number(f.doubleValue);
            else if ('booleanValue' in f) obj[k] = f.booleanValue;
          }
          obj.xp = Number(obj.totalXp != null ? obj.totalXp : (obj.xp || 0));
          return obj;
        });

        const validPlayers = players.filter(p => {
          if (!p || !p.userId) return false;
          if (p.name === 'Deleted') return false;
          if (Number(p.xp || 0) <= 0) return false;
          return true;
        });

        validPlayers.sort((a, b) => (Number(b.xp) || 0) - (Number(a.xp) || 0));
        return validPlayers.slice(0, limitCount);
      }
    }
  } catch (err) {
    console.warn('Distributed Firestore all-time leaderboard runQuery warning:', err);
  }

  return null;
}

export async function saveUserProfileFirestore(userId, profileData) {
  if (!userId) return;
  const uid = getEffectiveFirestoreUid(userId);
  if (!uid) return;
  try {
    const fields = {};
    const maskPaths = ['updatedAt'];
    for (const [k, v] of Object.entries(profileData || {})) {
      if (k === 'email') continue; // Private sensitive field: never store on public user document
      if (typeof v === 'number') {
        fields[k] = { integerValue: String(Math.round(v)) };
        maskPaths.push(k);
      } else if (typeof v === 'boolean') {
        fields[k] = { booleanValue: v };
        maskPaths.push(k);
      } else if (typeof v === 'string') {
        fields[k] = { stringValue: v };
        maskPaths.push(k);
      } else if (Array.isArray(v)) {
        fields[k] = { arrayValue: { values: v.map(item => ({ stringValue: String(item) })) } };
        maskPaths.push(k);
      }
    }
    fields.updatedAt = { integerValue: String(Date.now()) };

    const maskParams = maskPaths.map(p => `updateMask.fieldPaths=${encodeURIComponent(p)}`).join('&');
    const url = getFirestoreUrl(`/users/${encodeURIComponent(uid)}?${maskParams}`);

    await firestoreFetch(url, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ fields }),
    });
  } catch (err) {
    console.warn('Firestore profile save failed:', err);
  }
}

export async function saveUserSettingsFirestore(userId, settingsObj) {
  if (!userId) return;
  const uid = getEffectiveFirestoreUid(userId);
  if (!uid) return;
  try {
    const url = getFirestoreUrl(`/users/${encodeURIComponent(uid)}/settings/general`);
    const fields = {};
    for (const [k, v] of Object.entries(settingsObj || {})) {
      if (typeof v === 'number') fields[k] = { integerValue: String(Math.round(v)) };
      else if (typeof v === 'boolean') fields[k] = { booleanValue: v };
      else if (typeof v === 'string') fields[k] = { stringValue: v };
    }
    fields.updatedAt = { integerValue: String(Date.now()) };

    await firestoreFetch(url, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ fields }),
    });
  } catch (err) {
    console.warn('Firestore settings save failed:', err);
  }
}

export async function saveUserFavoritesFirestore(userId, favoritesArray) {
  if (!userId) return;
  const uid = getEffectiveFirestoreUid(userId);
  if (!uid) return;
  try {
    const cleanArr = Array.isArray(favoritesArray)
      ? favoritesArray.map(id => String(id).trim()).filter(Boolean)
      : [];
    const arr = cleanArr.map(id => ({ stringValue: id }));
    const fields = {
      favorites: arr.length > 0 ? { arrayValue: { values: arr } } : { arrayValue: {} },
      items: arr.length > 0 ? { arrayValue: { values: arr } } : { arrayValue: {} },
      updatedAt: { integerValue: String(Date.now()) }
    };

    const url = getFirestoreUrl(`/users/${encodeURIComponent(uid)}/data/favorites?updateMask.fieldPaths=favorites&updateMask.fieldPaths=items&updateMask.fieldPaths=updatedAt`);

    const res = await firestoreFetch(url, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ fields }),
    });
    if (!res.ok) {
      console.warn('Firestore favorites save failed HTTP', res.status, await res.text());
    }

    // Keep root user doc favorites fields synchronized as well
    try {
      const rootUrl = getFirestoreUrl(`/users/${encodeURIComponent(uid)}?updateMask.fieldPaths=favorites&updateMask.fieldPaths=favorite_words&updateMask.fieldPaths=updatedAt`);
      await firestoreFetch(rootUrl, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          fields: {
            favorites: arr.length > 0 ? { arrayValue: { values: arr } } : { arrayValue: {} },
            favorite_words: arr.length > 0 ? { arrayValue: { values: arr } } : { arrayValue: {} },
            updatedAt: { integerValue: String(Date.now()) }
          }
        })
      });
    } catch (rootErr) {}
  } catch (err) {
    console.warn('Firestore favorites save failed:', err);
  }
}

export async function saveUserDeletedFavoritesFirestore(userId, deletedFavoritesArray) {
  if (!userId) return;
  const uid = getEffectiveFirestoreUid(userId);
  if (!uid) return;
  try {
    const cleanArr = Array.isArray(deletedFavoritesArray)
      ? deletedFavoritesArray.map(id => String(id).trim()).filter(Boolean)
      : [];
    const arr = cleanArr.map(id => ({ stringValue: id }));
    const fields = {
      deletedFavorites: arr.length > 0 ? { arrayValue: { values: arr } } : { arrayValue: {} },
      updatedAt: { integerValue: String(Date.now()) }
    };

    const url = getFirestoreUrl(`/users/${encodeURIComponent(uid)}/data/deleted_favorites?updateMask.fieldPaths=deletedFavorites&updateMask.fieldPaths=updatedAt`);

    const res = await firestoreFetch(url, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ fields }),
    });
    if (!res.ok) {
      console.warn('Firestore deleted_favorites save failed HTTP', res.status);
    }
  } catch (err) {
    console.warn('Firestore deleted_favorites save failed:', err);
  }
}

export async function saveUserNotesFirestore(userId, notesMap) {
  if (!userId) return;
  const uid = getEffectiveFirestoreUid(userId);
  if (!uid) return;
  const cleanNotes = notesMap && typeof notesMap === 'object' ? notesMap : {};
  const notesStr = JSON.stringify(cleanNotes);
  const notesBytes = typeof TextEncoder !== 'undefined'
    ? new TextEncoder().encode(notesStr).length
    : Buffer.byteLength(notesStr, 'utf8');
  if (notesBytes > 900000) {
    const errMsg = `Размер заметок (${notesBytes} байт) превышает лимит Firestore (900 000 байт). Сохранение отменено.`;
    console.error(errMsg);
    if (typeof window !== 'undefined') {
      try {
        window.dispatchEvent(new CustomEvent('myduo:sync-issue', { detail: { kind: 'notes_save', message: errMsg } }));
      } catch (e) {}
    }
    throw new Error(errMsg);
  }

  try {
    const url = getFirestoreUrl(`/users/${encodeURIComponent(uid)}/data/notes`);
    const fields = {
      notesJson: { stringValue: notesStr },
      updatedAt: { integerValue: String(Date.now()) }
    };

    const res = await firestoreFetch(url, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ fields }),
    });
    if (!res.ok) {
      const errMsg = `Ошибка сохранения заметок в Firestore: HTTP ${res.status}`;
      console.error(errMsg);
      if (typeof window !== 'undefined') {
        try {
          window.dispatchEvent(new CustomEvent('myduo:sync-issue', { detail: { kind: 'notes_save', status: res.status, message: errMsg } }));
        } catch (e) {}
      }
      throw new Error(errMsg);
    }
  } catch (err) {
    console.error('Firestore notes save failed:', err);
    if (typeof window !== 'undefined') {
      try {
        window.dispatchEvent(new CustomEvent('myduo:sync-issue', { detail: { kind: 'notes_save', message: err.message } }));
      } catch (e) {}
    }
    throw err;
  }
}

export async function loadUserNotesFirestore(userId) {
  if (!userId) return {};
  const uid = getEffectiveFirestoreUid(userId);
  if (!uid) return {};
  try {
    const colUrl = getFirestoreUrl(`/users/${encodeURIComponent(uid)}/data`);
    const res = await firestoreFetch(colUrl, { headers: getAuthHeaders() }).catch(() => null);
    if (!res || !res.ok) return {};
    const colData = await res.json();
    const docs = Array.isArray(colData.documents) ? colData.documents : [];
    const doc = docs.find(d => (d.name ? d.name.split('/').pop() : '') === 'notes');
    if (doc?.fields?.notesJson?.stringValue) {
      return JSON.parse(doc.fields.notesJson.stringValue);
    }
  } catch (err) {
    console.warn('Firestore notes load failed:', err);
  }
  return {};
}

/**
 * Persists the user's personal word overrides (translation, category, notes)
 * to Firestore at /users/{uid}/data/word_overrides inside wordsJson.
 */
export async function saveUserWordOverridesFirestore(userId, overridesMap) {
  const uid = getEffectiveFirestoreUid(userId);
  if (!uid) return false;
  try {
    const headers = await getAuthHeaders();
    if (!headers || !headers.Authorization) return false;
    const url = getFirestoreUrl(`/users/${encodeURIComponent(uid)}/data/word_overrides`);
    const payload = {
      fields: {
        wordsJson: {
          stringValue: JSON.stringify(overridesMap && typeof overridesMap === 'object' ? overridesMap : {})
        }
      }
    };
    const res = await firestoreFetch(url, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...headers
      },
      body: JSON.stringify(payload)
    });
    return Boolean(res && res.ok !== false);
  } catch (err) {
    console.warn('Firestore word overrides save failed:', err);
    return false;
  }
}

/**
 * Persists all user learning achievements (micro-rules, tenses, grammar reference,
 * spoken English, completed collections, CEFR exams, milestones, custom collections)
 * to Firestore at /users/{uid}/data/achievements inside progressJson.
 */
export async function saveUserAchievementsFirestore(userId, achievementsObj) {
  if (!userId || !achievementsObj || typeof achievementsObj !== 'object') return false;
  const uid = getEffectiveFirestoreUid(userId);
  if (!uid) return false;
  try {
    const headers = getAuthHeaders();
    const jsonStr = JSON.stringify(achievementsObj);
    if (jsonStr.length > 850000) {
      console.warn('Firestore achievements payload too large, skipping:', jsonStr.length);
      return false;
    }
    const url = getFirestoreUrl(`/users/${encodeURIComponent(uid)}/data/achievements?updateMask.fieldPaths=progressJson&updateMask.fieldPaths=updatedAt`);
    const payload = {
      fields: {
        progressJson: { stringValue: jsonStr },
        updatedAt: { integerValue: String(Date.now()) }
      }
    };
    const res = await firestoreFetch(url, {
      method: 'PATCH',
      headers,
      body: JSON.stringify(payload)
    });
    return Boolean(res && res.ok !== false);
  } catch (err) {
    console.warn('Firestore achievements save failed:', err);
    return false;
  }
}

/**
 * Persists isolated mini-game progress under /users/{uid}/data/{docId}
 * (strictly separated from learning progress and XP).
 */
export async function saveUserGameDataFirestore(userId, docId, payloadObj) {
  if (!userId || !docId || !payloadObj || typeof payloadObj !== 'object') return false;
  const uid = getEffectiveFirestoreUid(userId);
  if (!uid) return false;
  const safeDoc = String(docId).replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeDoc) return false;
  try {
    const headers = getAuthHeaders();
    const jsonStr = JSON.stringify(payloadObj);
    if (jsonStr.length > 850000) return false;
    const url = getFirestoreUrl(`/users/${encodeURIComponent(uid)}/data/${encodeURIComponent(safeDoc)}?updateMask.fieldPaths=progressJson&updateMask.fieldPaths=updatedAt`);
    const body = {
      fields: {
        progressJson: { stringValue: jsonStr },
        updatedAt: { integerValue: String(Date.now()) }
      }
    };
    const res = await firestoreFetch(url, {
      method: 'PATCH',
      headers,
      body: JSON.stringify(body)
    });
    return Boolean(res && res.ok !== false);
  } catch {
    return false;
  }
}

export async function loadUserGameDataFirestore(userId, docId) {
  if (!userId || !docId) return null;
  const uid = getEffectiveFirestoreUid(userId);
  if (!uid) return null;
  const safeDoc = String(docId).replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeDoc) return null;
  try {
    const headers = getAuthHeaders();
    const url = getFirestoreUrl(`/users/${encodeURIComponent(uid)}/data/${encodeURIComponent(safeDoc)}`);
    const res = await firestoreFetch(url, { headers });
    if (!res || !res.ok) return null;
    const doc = await res.json().catch(() => null);
    const jsonStr = doc?.fields?.progressJson?.stringValue;
    if (!jsonStr || typeof jsonStr !== 'string') return null;
    return JSON.parse(jsonStr);
  } catch {
    return null;
  }
}

export async function saveUserCustomWordsFirestore(userId, wordsArray) {
  if (!userId) return;
  const uid = getEffectiveFirestoreUid(userId);
  if (!uid) return;
  const cleanWords = Array.isArray(wordsArray) ? wordsArray : [];
  const wordsStr = JSON.stringify(cleanWords);
  const wordsBytes = typeof TextEncoder !== 'undefined'
    ? new TextEncoder().encode(wordsStr).length
    : Buffer.byteLength(wordsStr, 'utf8');
  if (wordsBytes > 900000) {
    const errMsg = `Размер словаря (${wordsBytes} байт) превышает лимит Firestore (900 000 байт). Сохранение отменено.`;
    console.error(errMsg);
    if (typeof window !== 'undefined') {
      try {
        window.dispatchEvent(new CustomEvent('myduo:sync-issue', { detail: { kind: 'custom_words_save', message: errMsg } }));
      } catch (e) {}
    }
    throw new Error(errMsg);
  }

  try {
    const url = getFirestoreUrl(`/users/${encodeURIComponent(uid)}/data/custom_words`);
    const fields = {
      wordsJson: { stringValue: wordsStr },
      count: { integerValue: String(cleanWords.length) },
      updatedAt: { integerValue: String(Date.now()) }
    };

    const res = await firestoreFetch(url, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ fields }),
    });
    if (!res.ok) {
      const errMsg = `Ошибка сохранения пользовательских слов в Firestore: HTTP ${res.status}`;
      console.error(errMsg);
      if (typeof window !== 'undefined') {
        try {
          window.dispatchEvent(new CustomEvent('myduo:sync-issue', { detail: { kind: 'custom_words_save', status: res.status, message: errMsg } }));
        } catch (e) {}
      }
      throw new Error(errMsg);
    }
  } catch (err) {
    console.error('Firestore custom words save failed:', err);
    if (typeof window !== 'undefined') {
      try {
        window.dispatchEvent(new CustomEvent('myduo:sync-issue', { detail: { kind: 'custom_words_save', message: err.message } }));
      } catch (e) {}
    }
    throw err;
  }
}

export async function fetchSharedVocabularyUpdatesFirestore() {
  const config = getFirebaseConfig();
  const url = `${getFirestoreBase()}/shared/vocabulary_updates?key=${config.apiKey}`;
  try {
    const res = await fetch(url);
    if (!res.ok) return {};
    const data = await res.json();
    if (data.fields?.updatesJson?.stringValue) {
      return JSON.parse(data.fields.updatesJson.stringValue) || {};
    }
  } catch (err) {
    console.warn('fetchSharedVocabularyUpdatesFirestore failed:', err);
  }
  return {};
}

export async function saveSharedVocabularyUpdatesFirestore(newUpdatesMap) {
  if (!newUpdatesMap || Object.keys(newUpdatesMap).length === 0) return;
  const config = getFirebaseConfig();
  const current = await fetchSharedVocabularyUpdatesFirestore();
  Object.keys(newUpdatesMap).forEach(k => {
    if (newUpdatesMap[k]) current[k] = newUpdatesMap[k];
  });

  const url = `${getFirestoreBase()}/shared/vocabulary_updates?key=${config.apiKey}`;
  try {
    await firestoreFetch(url, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({
        fields: {
          updatesJson: { stringValue: JSON.stringify(current) },
          updatedAt: { integerValue: String(Date.now()) },
          totalCount: { integerValue: String(Object.keys(current).length) }
        }
      })
    });
  } catch (e) {}
}

export async function fetchTopFavoritedWordsFirestore(maxPlayers = 45) {
  try {
    const players = await getAllTimeLeaderboardFirestore(maxPlayers);
    if (!Array.isArray(players) || players.length === 0) return null;

    const uids = Array.from(
      new Set(
        players
          .map(p => (p && p.userId ? String(p.userId).trim() : ''))
          .filter(uid => uid && !uid.startsWith('guest'))
      )
    ).slice(0, maxPlayers);

    if (uids.length === 0) return null;

    const config = getFirebaseConfig();
    const base = getFirestoreBase();
    const favCounts = {};

    const batchSize = 15;
    for (let i = 0; i < uids.length; i += batchSize) {
      const batch = uids.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (uid) => {
          try {
            const url = `${base}/users/${encodeURIComponent(uid)}?key=${config.apiKey}`;
            const res = await fetch(url);
            if (!res.ok) return;
            const doc = await res.json();
            const favValues =
              doc?.fields?.favorites?.arrayValue?.values ||
              doc?.fields?.favorite_words?.arrayValue?.values ||
              [];
            if (!Array.isArray(favValues) || favValues.length === 0) return;
            const seenForPlayer = new Set();
            for (const v of favValues) {
              const wid = String(v?.stringValue || v?.integerValue || '').trim();
              if (wid && /^\d+$/.test(wid) && !seenForPlayer.has(wid)) {
                seenForPlayer.add(wid);
                favCounts[wid] = (favCounts[wid] || 0) + 1;
              }
            }
          } catch (e) {}
        })
      );
    }

    return Object.keys(favCounts).length > 0 ? favCounts : null;
  } catch (err) {
    console.warn('fetchTopFavoritedWordsFirestore warning:', err);
    return null;
  }
}

function toFirestoreValue(val) {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    if (Number.isInteger(val)) return { integerValue: String(val) };
    return { doubleValue: Number(val.toFixed(2)) };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (Array.isArray(val)) {
    return {
      arrayValue: {
        values: val.map(item => toFirestoreValue(item))
      }
    };
  }
  if (typeof val === 'object') {
    const fields = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) fields[k] = toFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function toFirestoreFields(obj) {
  const fields = {};
  for (const [k, v] of Object.entries(obj || {})) {
    if (v !== undefined) {
      fields[k] = toFirestoreValue(v);
    }
  }
  return fields;
}

export async function saveSessionFirestore(sessionId, sessionData, keepalive = false) {
  if (!sessionId || !sessionData) return;
  const uid = getEffectiveFirestoreUid(sessionData.userId);
  if (!uid) return; // Guest or unauthenticated - skip to avoid 403!
  try {
    const url = getFirestoreUrl(`/users/${encodeURIComponent(uid)}/sessions/${encodeURIComponent(sessionId)}`);
    const fields = toFirestoreFields({
      ...sessionData,
      userId: uid,
      updatedAt: Date.now()
    });

    const fetchOptions = {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ fields })
    };
    if (keepalive && typeof fetchOptions === 'object') {
      fetchOptions.keepalive = true;
    }

    await firestoreFetch(url, fetchOptions);
  } catch (err) {
    console.warn('Firestore session tracking save failed:', err);
  }
}

export async function updateUserSessionSummaryFirestore(userId, summaryData, keepalive = false) {
  if (!userId || !summaryData) return;
  const uid = getEffectiveFirestoreUid(userId);
  if (!uid) return; // Guest or unauthenticated - skip to avoid 403!
  try {
    const cleanData = { ...summaryData, updatedAt: Date.now() };
    const fields = toFirestoreFields(cleanData);
    const maskParams = Object.keys(cleanData)
      .map(k => `updateMask.fieldPaths=${encodeURIComponent(k)}`)
      .join('&');
    const path = `/users/${encodeURIComponent(uid)}${maskParams ? '?' + maskParams : ''}`;
    const url = getFirestoreUrl(path);

    const fetchOptions = {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ fields })
    };
    if (keepalive) {
      fetchOptions.keepalive = true;
    }

    await firestoreFetch(url, fetchOptions);
  } catch (err) {
    console.warn('Firestore user session summary update failed:', err);
  }
}

export async function saveUserAnalyticsFirestore(userId, analyticsObj) {
  if (!userId) return;
  const uid = getEffectiveFirestoreUid(userId);
  if (!uid) return; // Guest or unauthenticated - skip to avoid 403!
  try {
    const timestamp = Date.now();
    const url = getFirestoreUrl(`/users/${encodeURIComponent(uid)}/analytics/${encodeURIComponent(uid + '_' + timestamp)}`);
    const fields = toFirestoreFields({
      userId: String(uid),
      timestamp: timestamp,
      ...(analyticsObj || {})
    });

    await firestoreFetch(url, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ fields }),
    });
  } catch (err) {
    console.warn('Firestore analytics save failed:', err);
  }
}

const activeFullUserLoads = new Map();

export async function loadFullUserDataFirestore(userId) {
  if (!userId) return null;
  const uid = getEffectiveFirestoreUid(userId);
  if (!uid) return null;
  if (activeFullUserLoads.has(uid)) {
    return activeFullUserLoads.get(uid);
  }
  const loadPromise = (async () => {
    try {
      const config = getFirebaseConfig();
      const authHeaders = getAuthHeaders();
      const fetchAllDataDocs = async () => {
        let docs = [];
        let pageToken = '';
        do {
          let pageUrl = `${getFirestoreBase()}/users/${encodeURIComponent(uid)}/data?pageSize=100&key=${config.apiKey}`;
          if (pageToken) {
            pageUrl += `&pageToken=${encodeURIComponent(pageToken)}`;
          }
          const res = await firestoreFetch(pageUrl, { headers: authHeaders }).catch(() => null);
          if (!res || !res.ok) break;
          const data = await res.json().catch(() => null);
          if (!data) break;
          if (Array.isArray(data.documents)) {
            docs.push(...data.documents);
          }
          pageToken = data.nextPageToken || '';
        } while (pageToken);
        return docs;
      };

      // Fetch /users/{uid}, /users/{uid}/data, and /users/{uid}/settings ONCE in parallel.
      // Legacy /users/{uid}/progress/* subcollection is only queried if /data/progress is not yet stamped legacyMerged: true.
      const [userDocRes, dataDocs, setDocRes] = await Promise.all([
        firestoreFetch(getFirestoreUrl(`/users/${encodeURIComponent(uid)}`), { headers: authHeaders }).catch(() => null),
        fetchAllDataDocs().catch(() => []),
        firestoreFetch(getFirestoreUrl(`/users/${encodeURIComponent(uid)}/settings`), { headers: authHeaders }).catch(() => null),
      ]);

      let progress = {};
      let bulkProgressKeyCount = 0;
      let bulkProgressMasteredCount = 0;
      let legacyProgressMerged = false;
      let userProfile = {};
      let favorites = [];
      let deletedFavorites = [];
      let hasExplicitFavDoc = false;
      let notes = {};
      let customWords = [];
      let wordOverrides = {};
      let achievements = null;
      let weeklyXpMap = {};

      // Parse all documents in /users/{uid}/data (favorites, deleted_favorites, notes, custom_words, progress, weekly_xp_*)
      // This avoids 404 Not Found network errors and eliminates duplicate /data fetches!
      if (Array.isArray(dataDocs) && dataDocs.length > 0) {
        try {
          const docs = dataDocs;
          for (const doc of docs) {
            const docName = doc.name ? doc.name.split('/').pop() : '';
            if (docName === 'deleted_favorites') {
              if (doc.fields?.deletedFavorites?.arrayValue?.values) {
                const sub = doc.fields.deletedFavorites.arrayValue.values.map(v => v.stringValue || '').filter(Boolean);
                deletedFavorites.push(...sub);
              }
            } else if (docName === 'favorites') {
              if (doc.fields) {
                hasExplicitFavDoc = true;
                if (doc.fields.favorites?.arrayValue?.values) {
                  const subFavs = doc.fields.favorites.arrayValue.values.map(v => v.stringValue || v.integerValue || v.doubleValue || '').filter(Boolean);
                  favorites.push(...subFavs);
                } else if (doc.fields.items?.arrayValue?.values) {
                  const subFavs = doc.fields.items.arrayValue.values.map(v => v.stringValue || v.integerValue || v.doubleValue || '').filter(Boolean);
                  favorites.push(...subFavs);
                }
              }
            } else if (docName === 'notes') {
              if (doc.fields?.notesJson?.stringValue) {
                try {
                  notes = JSON.parse(doc.fields.notesJson.stringValue);
                } catch (e) {}
              }
            } else if (docName === 'custom_words') {
              if (doc.fields?.wordsJson?.stringValue) {
                try {
                  const parsed = JSON.parse(doc.fields.wordsJson.stringValue);
                  if (Array.isArray(parsed)) customWords = parsed;
                } catch (e) {}
              }
            } else if (docName === 'word_overrides') {
              if (doc.fields?.wordsJson?.stringValue) {
                try {
                  const parsed = JSON.parse(doc.fields.wordsJson.stringValue);
                  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                    wordOverrides = parsed;
                  }
                } catch (e) {}
              }
            } else if (isProgressShardDocName(docName)) {
              if (doc.fields?.legacyMerged?.booleanValue === true) {
                legacyProgressMerged = true;
              }
              if (doc.fields?.progressJson?.stringValue) {
                try {
                  const bulk = JSON.parse(doc.fields.progressJson.stringValue);
                  if (bulk && typeof bulk === 'object') {
                    bulkProgressKeyCount += Object.keys(bulk).length;
                    for (const [k, v] of Object.entries(bulk)) {
                      const prevMastered = Boolean(progress[k]?.mastered);
                      const merged = mergeWordProgressEntry(progress[k], v);
                      progress[k] = merged;
                      if (!prevMastered && merged.mastered) bulkProgressMasteredCount += 1;
                    }
                  }
                } catch (e) {}
              }
            } else if (docName === 'achievements') {
              if (doc.fields?.progressJson?.stringValue) {
                try {
                  const parsed = JSON.parse(doc.fields.progressJson.stringValue);
                  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                    achievements = parsed;
                  }
                } catch (e) {}
              }
            } else if (docName.startsWith('weekly_xp_')) {
              const wk = docName.slice('weekly_xp_'.length);
              if (wk && doc.fields?.xp) {
                weeklyXpMap[wk] = Number(doc.fields.xp.integerValue || doc.fields.xp.doubleValue || 0);
              }
            }
          }
        } catch (e) {}
      }

      const subDocs = legacyProgressMerged
        ? []
        : await fetchAllProgressSubcollectionDocs(uid, authHeaders).catch(() => []);

      if (Array.isArray(subDocs) && subDocs.length > 0) {
        try {
          for (const doc of subDocs) {
            const id = doc.name.split('/').pop();
            const obj = {};
            for (const [k, f] of Object.entries(doc.fields || {})) {
              if (PROGRESS_BLOAT_KEYS.has(k)) continue;
              if ('stringValue' in f) obj[k] = f.stringValue;
              else if ('integerValue' in f) obj[k] = Number(f.integerValue);
              else if ('doubleValue' in f) obj[k] = Number(f.doubleValue);
              else if ('booleanValue' in f) obj[k] = f.booleanValue;
            }
            progress[id] = mergeWordProgressEntry(progress[id], obj);
          }
        } catch (e) {}
      }

      if (userDocRes && userDocRes.ok) {
        const data = await userDocRes.json();
        if (data.fields) {
          for (const [k, f] of Object.entries(data.fields)) {
            if ('stringValue' in f) userProfile[k] = f.stringValue;
            else if ('integerValue' in f) userProfile[k] = Number(f.integerValue);
            else if ('booleanValue' in f) userProfile[k] = f.booleanValue;
          }
          if (!hasExplicitFavDoc) {
            if (data.fields.favorites?.arrayValue?.values) {
              const rFavs = data.fields.favorites.arrayValue.values.map(v => v.stringValue || v.integerValue || v.doubleValue || '').filter(Boolean);
              favorites.push(...rFavs);
            } else if (data.fields.favorite_words?.arrayValue?.values) {
              const rFavs = data.fields.favorite_words.arrayValue.values.map(v => v.stringValue || v.integerValue || v.doubleValue || '').filter(Boolean);
              favorites.push(...rFavs);
            }
          }
        }
      }
      favorites = Array.from(new Set(favorites.map(String)));

      let settings = null;
      if (setDocRes && setDocRes.ok) {
        try {
          const data = await setDocRes.json();
          const docs = Array.isArray(data.documents) ? data.documents : [];
          const genDoc = docs.find(d => (d.name ? d.name.split('/').pop() : '') === 'general');
          if (genDoc && genDoc.fields) {
            settings = {};
            for (const [k, f] of Object.entries(genDoc.fields)) {
              if ('stringValue' in f) settings[k] = f.stringValue;
              else if ('integerValue' in f) settings[k] = Number(f.integerValue);
              else if ('booleanValue' in f) settings[k] = f.booleanValue;
            }
          }
        } catch (e) {}
      }

      return {
        progress,
        bulkProgressKeyCount,
        bulkProgressMasteredCount,
        legacyProgressMerged,
        profile: userProfile,
        favorites,
        deletedFavorites: Array.from(new Set(deletedFavorites.map(String))),
        settings,
        notes,
        customWords,
        wordOverrides,
        achievements,
        weeklyXpMap
      };
    } catch (err) {
      console.warn('Load full Firestore user data failed:', err);
      return null;
    } finally {
      activeFullUserLoads.delete(uid);
    }
  })();
  activeFullUserLoads.set(uid, loadPromise);
  return loadPromise;
}

export async function redeemPromoCodeFirestore(userId, codeHash) {
  const uid = getEffectiveFirestoreUid(userId);
  if (!uid) return { ok: false, reason: 'not_authenticated' };
  const cleanHash = String(codeHash || '').trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(cleanHash)) return { ok: false, reason: 'invalid' };

  const config = getFirebaseConfig();
  if (!config || !config.apiKey) return { ok: false, reason: 'unavailable' };

  const authHeaders = getAuthHeaders();
  if (!authHeaders.Authorization) return { ok: false, reason: 'not_authenticated' };

  try {
    const promoUrl = getFirestoreUrl(`/promo_codes/${encodeURIComponent(cleanHash)}`);
    const checkRes = await firestoreFetch(promoUrl, { headers: authHeaders });
    if (!checkRes.ok) {
      return { ok: false, reason: 'invalid' };
    }
    const promoDoc = await checkRes.json();
    const fields = promoDoc?.fields || {};
    const isActive = Boolean(fields.active?.booleanValue);
    const uses = Number(fields.uses?.integerValue ?? 0);
    const maxUses = Number(fields.maxUses?.integerValue ?? 0);
    const expiresAtStr = fields.expiresAt?.timestampValue || null;
    if (!isActive || uses >= maxUses) {
      return { ok: false, reason: 'invalid' };
    }
    if (expiresAtStr && Date.now() >= Date.parse(expiresAtStr)) {
      return { ok: false, reason: 'expired' };
    }

    const projectId = config.projectId || DEFAULT_FIREBASE_CONFIG.projectId;
    const dbDocPrefix = `projects/${projectId}/databases/(default)/documents`;
    const promoPath = `${dbDocPrefix}/promo_codes/${encodeURIComponent(cleanHash)}`;
    const redemptionPath = `${dbDocPrefix}/promo_redemptions/${encodeURIComponent(cleanHash)}_${encodeURIComponent(uid)}`;
    const entitlementPath = `${dbDocPrefix}/users/${encodeURIComponent(uid)}/entitlements/pro`;

    const writes = [
      {
        transform: {
          document: promoPath,
          fieldTransforms: [
            { fieldPath: 'uses', increment: { integerValue: '1' } }
          ]
        },
        currentDocument: { exists: true }
      },
      {
        update: {
          name: redemptionPath,
          fields: {
            uid: { stringValue: String(uid) },
            codeHash: { stringValue: cleanHash }
          }
        },
        currentDocument: { exists: false },
        updateTransforms: [
          { fieldPath: 'redeemedAt', setToServerValue: 'REQUEST_TIME' }
        ]
      },
      {
        update: {
          name: entitlementPath,
          fields: {
            source: { stringValue: 'promo' },
            codeHash: { stringValue: cleanHash }
          }
        },
        currentDocument: { exists: false },
        updateTransforms: [
          { fieldPath: 'grantedAt', setToServerValue: 'REQUEST_TIME' }
        ]
      }
    ];

    const commitUrl = `${getFirestoreBase()}:commit?key=${config.apiKey}`;
    const commitRes = await firestoreFetch(commitUrl, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ writes })
    });

    if (!commitRes.ok) {
      return { ok: false, reason: 'invalid' };
    }
    return { ok: true };
  } catch (err) {
    console.warn('redeemPromoCodeFirestore error:', err);
    return { ok: false, reason: 'error' };
  }
}

export async function fetchProEntitlementFirestore(userId) {
  const uid = getEffectiveFirestoreUid(userId);
  if (!uid) return null;
  const authHeaders = getAuthHeaders();
  if (!authHeaders.Authorization) return null;
  try {
    const url = getFirestoreUrl(`/users/${encodeURIComponent(uid)}/entitlements/pro`);
    const res = await firestoreFetch(url, { headers: authHeaders });
    if (!res.ok) return null;
    const doc = await res.json();
    const fields = doc?.fields;
    if (!fields) return null;
    return {
      active: true,
      source: fields.source?.stringValue === 'promo' ? 'promo' : 'play',
      tokenHash: fields.codeHash?.stringValue || null,
    };
  } catch (_) {
    return null;
  }
}

export async function recordSiteVisitFirestore() {
  if (typeof window === 'undefined') return { recorded: false };
  try {
    if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('eb_visit_counted_session') === '1') {
      return { recorded: false, reason: 'already_counted_in_session' };
    }

    const isAndroidApp = Boolean(
      window.androidBridge ||
      (window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform()) ||
      (window.Capacitor && typeof window.Capacitor.getPlatform === 'function' && window.Capacitor.getPlatform() === 'android') ||
      (typeof document !== 'undefined' && document.documentElement && document.documentElement.classList.contains('is-android-app'))
    );

    const uniqueKey = isAndroidApp ? 'eb_app_visitor_unique_v1' : 'eb_web_visitor_unique_v1';
    let isNewUnique = true;
    try {
      if (typeof localStorage !== 'undefined' && localStorage.getItem(uniqueKey) === '1') {
        isNewUnique = false;
      }
    } catch (_) {}

    const config = getFirebaseConfig();
    const projectId = config.projectId || DEFAULT_FIREBASE_CONFIG.projectId;
    const statsDocPath = `projects/${projectId}/databases/(default)/documents/site_stats/global`;

    const webVisitInc = isAndroidApp ? '0' : '1';
    const webUniqueInc = (!isAndroidApp && isNewUnique) ? '1' : '0';
    const appVisitInc = isAndroidApp ? '1' : '0';
    const appUniqueInc = (isAndroidApp && isNewUnique) ? '1' : '0';

    const writes = [
      {
        transform: {
          document: statsDocPath,
          fieldTransforms: [
            { fieldPath: 'totalVisits', increment: { integerValue: webVisitInc } },
            { fieldPath: 'uniqueVisitors', increment: { integerValue: webUniqueInc } },
            { fieldPath: 'appVisits', increment: { integerValue: appVisitInc } },
            { fieldPath: 'appUniqueVisitors', increment: { integerValue: appUniqueInc } },
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }
          ]
        }
      }
    ];

    const commitUrl = `${getFirestoreBase()}:commit?key=${config.apiKey}`;
    const res = await firestoreFetch(commitUrl, {
      method: 'POST',
      skipSyncIssue: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ writes })
    });

    if (!res.ok) {
      return { recorded: false, status: res.status };
    }

    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem('eb_visit_counted_session', '1');
      }
      if (isNewUnique && typeof localStorage !== 'undefined') {
        localStorage.setItem(uniqueKey, '1');
      }
    } catch (_) {}

    return { recorded: true, isAndroidApp, isNewUnique };
  } catch (err) {
    return { recorded: false, error: err?.message || String(err) };
  }
}

export async function getSiteStatsSummaryFirestore() {
  const result = {
    webTotalVisits: 0,
    webUniqueVisitors: 0,
    appTotalVisits: 0,
    appUniqueVisitors: 0,
    lastVisitIso: null,
    totalPlayers: 0,
    active24h: 0,
    active7d: 0,
    active30d: 0,
    weeklyPlayers: 0,
    weekKey: getIsoWeekKey()
  };

  try {
    const statsUrl = getFirestoreUrl('/site_stats/global');
    const statsRes = await firestoreFetch(statsUrl, { method: 'GET', cache: 'no-store' });
    if (statsRes.ok) {
      const doc = await statsRes.json();
      const f = doc?.fields || {};
      result.webTotalVisits = Number(f.totalVisits?.integerValue || 0);
      result.webUniqueVisitors = Number(f.uniqueVisitors?.integerValue || 0);
      result.appTotalVisits = Number(f.appVisits?.integerValue || 0);
      result.appUniqueVisitors = Number(f.appUniqueVisitors?.integerValue || 0);
      result.lastVisitIso = f.updatedAt?.timestampValue || doc?.updateTime || null;
    }
  } catch (_) {}

  try {
    let pageToken = '';
    const now = Date.now();
    for (let page = 0; page < 15; page++) {
      const q = `?pageSize=120${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`;
      const url = getFirestoreUrl(`/leaderboard_alltime${q}`);
      const res = await firestoreFetch(url, { method: 'GET', cache: 'no-store' });
      if (!res.ok) break;
      const data = await res.json();
      const docs = data?.documents || [];
      result.totalPlayers += docs.length;
      for (const d of docs) {
        const tsStr = d?.fields?.updatedAt?.timestampValue || d?.updateTime;
        const ts = tsStr ? Date.parse(tsStr) : 0;
        if (ts > 0) {
          const age = now - ts;
          if (age <= 86400000) result.active24h++;
          if (age <= 7 * 86400000) result.active7d++;
          if (age <= 30 * 86400000) result.active30d++;
        }
      }
      if (!data?.nextPageToken) break;
      pageToken = data.nextPageToken;
    }
  } catch (_) {}

  try {
    const wk = result.weekKey;
    const wkUrl = getFirestoreUrl(`/leaderboards/${encodeURIComponent(wk)}/players?pageSize=120`);
    const wkRes = await firestoreFetch(wkUrl, { method: 'GET', cache: 'no-store' });
    if (wkRes.ok) {
      const wkData = await wkRes.json();
      result.weeklyPlayers = (wkData?.documents || []).length;
    }
  } catch (_) {}

  return result;
}

export async function getGa4CountryReportFirestore() {
  try {
    const url = getFirestoreUrl('/site_stats/ga4_report');
    const res = await firestoreFetch(url, { method: 'GET', cache: 'no-store' });
    if (!res.ok) return null;
    const doc = await res.json();
    const f = doc?.fields || {};
    const rawJson = f.reportJson?.stringValue;
    if (!rawJson) return null;
    const parsed = JSON.parse(rawJson);
    return {
      ...parsed,
      updatedAt: f.updatedAt?.timestampValue || doc?.updateTime || parsed.generatedAt || null,
    };
  } catch (_) {
    return null;
  }
}

export async function fetchDailyNewsFirestore(countryOrLocale) {
  try {
    const raw = String(countryOrLocale || 'US').trim();
    const cleanId = /^[a-zA-Z]{2}$/.test(raw) ? raw.toUpperCase() : raw.toLowerCase().split(/[-_]/)[0];
    const url = getFirestoreUrl(`/daily_news/${encodeURIComponent(cleanId)}`);
    const res = await firestoreFetch(url, { method: 'GET' });
    if (!res.ok) return null;
    const doc = await res.json();
    const f = doc?.fields || {};
    const rawJson = f.articlesJson?.stringValue;
    if (!rawJson) return null;
    const articles = JSON.parse(rawJson);
    if (!Array.isArray(articles) || articles.length === 0) return null;
    return {
      country: f.country?.stringValue || cleanId,
      locale: f.locale?.stringValue || '',
      date: f.date?.stringValue || '',
      generatedAt: f.generatedAt?.timestampValue || f.generatedAt?.stringValue || doc?.updateTime || null,
      articles,
    };
  } catch (_) {
    return null;
  }
}

export async function reportActiveNewsLocaleFirestore(country, locale) {
  try {
    const cleanCountry = String(country || 'US').trim().toUpperCase().slice(0, 2);
    const cleanLocale = String(locale || 'en').toLowerCase().split(/[-_]/)[0];
    if (!/^[A-Z]{2}$/.test(cleanCountry) || !/^[a-z]{2}$/.test(cleanLocale)) return false;
    const pairId = `${cleanCountry}_${cleanLocale}`;
    const config = getFirebaseConfig();
    const base = getFirestoreBase();
    const docPath = `projects/${config.projectId}/databases/(default)/documents/news_active_locales/${encodeURIComponent(pairId)}`;
    const url = `${base}:commit?key=${encodeURIComponent(config.apiKey)}`;
    const res = await firestoreFetch(url, {
      method: 'POST',
      skipSyncIssue: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        writes: [
          {
            update: {
              name: docPath,
              fields: {
                country: { stringValue: cleanCountry },
                locale: { stringValue: cleanLocale },
              },
            },
            updateTransforms: [
              {
                fieldPath: 'lastActiveAt',
                setToServerValue: 'REQUEST_TIME',
              },
            ],
          },
        ],
      }),
    });
    return res.ok;
  } catch (_) {
    return false;
  }
}

export async function getStoryPollCountsFirestore(pollId) {
  try {
    const cleanId = String(pollId || '').trim();
    if (!/^[a-z0-9_]{3,60}$/.test(cleanId)) return null;
    const url = getFirestoreUrl(`/story_polls/${encodeURIComponent(cleanId)}`);
    const res = await firestoreFetch(url, { method: 'GET', skipSyncIssue: true, cache: 'no-store' });
    if (!res.ok) return null;
    const doc = await res.json();
    const f = doc?.fields || {};
    return {
      opt_0: Math.max(0, Number(f.opt_0?.integerValue || 0)),
      opt_1: Math.max(0, Number(f.opt_1?.integerValue || 0)),
      opt_2: Math.max(0, Number(f.opt_2?.integerValue || 0)),
      opt_3: Math.max(0, Number(f.opt_3?.integerValue || 0)),
    };
  } catch (_) {
    return null;
  }
}

export async function submitStoryPollVoteFirestore(pollId, optionIndex) {
  try {
    const cleanId = String(pollId || '').trim();
    const idx = Number(optionIndex);
    if (!/^[a-z0-9_]{3,60}$/.test(cleanId) || !Number.isInteger(idx) || idx < 0 || idx > 3) {
      return null;
    }
    const config = getFirebaseConfig();
    const projectId = config.projectId || DEFAULT_FIREBASE_CONFIG.projectId;
    const docPath = `projects/${projectId}/databases/(default)/documents/story_polls/${encodeURIComponent(cleanId)}`;
    const base = getFirestoreBase();
    const commitUrl = `${base}:commit?key=${encodeURIComponent(config.apiKey)}`;
    const fieldTransforms = [0, 1, 2, 3].map((i) => ({
      fieldPath: `opt_${i}`,
      increment: { integerValue: i === idx ? '1' : '0' },
    }));
    fieldTransforms.push({ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' });

    const res = await firestoreFetch(commitUrl, {
      method: 'POST',
      skipSyncIssue: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        writes: [
          {
            transform: {
              document: docPath,
              fieldTransforms,
            },
          },
        ],
      }),
    });
    if (!res.ok) return null;
    return await getStoryPollCountsFirestore(cleanId);
  } catch (_) {
    return null;
  }
}



