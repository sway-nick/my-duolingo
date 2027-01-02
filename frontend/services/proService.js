import {
  PRO_KEYS,
  PRO_LIMITS,
  isProActive,
  setEntitlement,
  clearEntitlement,
  getEntitlement,
} from './proState.js?v=436.0';
import { getEffectiveUserId } from './authService.js?v=436.0';
import { redeemPromoCodeFirestore, fetchProEntitlementFirestore } from './firebase.js?v=436.0';

export const PRO_PRODUCT_ID = 'eb_pro_lifetime';

async function sha256Hex(input) {
  const str = String(input || '');
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
      const data = new TextEncoder().encode(str);
      const hashBuffer = await crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(hashBuffer))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch (_) {}
  // Fallback deterministic non-crypto hash for environments without SubtleCrypto
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function getBillingPlugin() {
  if (typeof window === 'undefined' || !window.Capacitor || !window.Capacitor.Plugins) {
    return null;
  }
  return window.Capacitor.Plugins.Billing || null;
}

function isNative() {
  try {
    if (typeof window === 'undefined' || !window.Capacitor) return false;
    if (typeof window.Capacitor.isNativePlatform === 'function') {
      return Boolean(window.Capacitor.isNativePlatform());
    }
    if (typeof window.Capacitor.getPlatform === 'function') {
      return window.Capacitor.getPlatform() !== 'web';
    }
    return false;
  } catch (_) {
    return false;
  }
}

const OFFER_CACHE_TTL_MS = 10 * 60 * 1000;
const FIRESTORE_REVALIDATE_MIN_INTERVAL_MS = 5 * 60 * 1000;

function isBillingUnavailableError(code, msg) {
  const n = Number(code);
  return n === 3 || n === -2 || /billing unavailable|feature not supported/i.test(String(msg || ''));
}

function isProductUnavailableError(code, msg) {
  const n = Number(code);
  return (
    n === 4 ||
    /unfetched:(NO_ELIGIBLE_OFFER|PRODUCT_NOT_FOUND|INVALID_PRODUCT_ID_FORMAT)|item unavailable/i.test(String(msg || ''))
  );
}

function isUnavailableForPurchase(code, msg) {
  return isBillingUnavailableError(code, msg) || isProductUnavailableError(code, msg);
}

function classifyUnavailableReason(code, msg) {
  const n = Number(code);
  const text = String(msg || '');
  if (n === -2 || /feature not supported/i.test(text)) return 'feature_not_supported';
  if (/unfetched:NO_ELIGIBLE_OFFER/i.test(text)) return 'no_eligible_offer';
  if (/unfetched:PRODUCT_NOT_FOUND/i.test(text)) return 'product_not_found';
  if (/unfetched:INVALID_PRODUCT_ID_FORMAT/i.test(text)) return 'invalid_product_id';
  if (n === 4 || /item unavailable/i.test(text)) return 'item_unavailable';
  return 'billing_unavailable';
}

function isTransientBillingCode(code) {
  const n = Number(code);
  return n === -1 || n === 2 || n === 6 || n === 12;
}

function pickBestOffer(offers) {
  if (!Array.isArray(offers) || offers.length === 0) return null;
  const valid = offers.filter((o) => o && typeof o === 'object');
  if (valid.length === 0) return null;
  const withToken = valid.filter((o) => Boolean(o.offerToken));
  const pool = withToken.length > 0 ? withToken : valid;
  let best = pool[0];
  for (let i = 1; i < pool.length; i++) {
    const cur = pool[i];
    const curMicros = Number(cur.priceMicros ?? 0);
    const bestMicros = Number(best.priceMicros ?? 0);
    if (curMicros > 0 && (bestMicros <= 0 || curMicros < bestMicros)) {
      best = cur;
    }
  }
  return best;
}

function formatPriceFromMicros(micros, currency, referenceFormattedPrice) {
  const amount = Number(micros) / 1_000_000;
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const ref = String(referenceFormattedPrice || '').trim();
  const tplMatch = ref.match(/^([^\d]*)(\d[\d.,\s\u00A0\u202F]*\d|\d)([^\d]*)$/);
  if (tplMatch) {
    const [, prefix, numStr, suffix] = tplMatch;
    const decMatch = numStr.match(/([.,])(\d{1,2})$/);
    if (decMatch) {
      const decSep = decMatch[1];
      const fracLen = decMatch[2].length;
      const intRef = numStr.slice(0, numStr.length - decMatch[0].length);
      const grpMatch = intRef.match(/\d([^\d])\d{3}$/);
      const grpSep = grpMatch ? grpMatch[1] : (decSep === '.' ? ',' : '\u00A0');
      const [intPart, fracPart] = amount.toFixed(fracLen).split('.');
      const groupedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, grpSep);
      return `${prefix}${groupedInt}${decSep}${fracPart}${suffix}`;
    }
    if (Number.isInteger(amount)) {
      const grpMatch = numStr.match(/\d([.,\s\u00A0\u202F])\d{3}\b/);
      const grpSep = grpMatch ? grpMatch[1] : '';
      const intPart = String(Math.round(amount));
      const groupedInt = grpSep ? intPart.replace(/\B(?=(\d{3})+(?!\d))/g, grpSep) : intPart;
      return `${prefix}${groupedInt}${suffix}`;
    }
  }

  if (!currency) return null;
  try {
    const opts = { style: 'currency', currency: String(currency) };
    if (Number.isInteger(amount) && ref && !/[.,]\d/.test(ref)) {
      opts.minimumFractionDigits = 0;
      opts.maximumFractionDigits = 0;
    }
    return new Intl.NumberFormat(undefined, opts).format(amount);
  } catch (_) {
    return null;
  }
}

function resolveFullFormattedPrice({ bestOffer, offers, details, formattedPrice, priceMicros, fullPriceMicros, currency }) {
  if (!(fullPriceMicros > priceMicros && priceMicros > 0)) {
    return null;
  }
  if (bestOffer?.fullFormattedPrice && bestOffer.fullFormattedPrice !== formattedPrice) {
    return bestOffer.fullFormattedPrice;
  }
  if (Array.isArray(offers)) {
    const matchingFullOffer = offers.find(
      (o) => o && Number(o.priceMicros) === fullPriceMicros && o.formattedPrice && o.formattedPrice !== formattedPrice
    );
    if (matchingFullOffer) {
      return matchingFullOffer.formattedPrice;
    }
  }
  if (
    details?.fullFormattedPrice &&
    Number(details.fullPriceMicros ?? 0) === fullPriceMicros &&
    details.fullFormattedPrice !== formattedPrice
  ) {
    return details.fullFormattedPrice;
  }
  if (
    Number(details?.priceMicros ?? 0) === fullPriceMicros &&
    details?.formattedPrice &&
    details.formattedPrice !== formattedPrice
  ) {
    return details.formattedPrice;
  }
  const formatted = formatPriceFromMicros(fullPriceMicros, currency, formattedPrice);
  if (formatted && formatted !== formattedPrice) {
    return formatted;
  }
  return null;
}

class ProServiceImpl {
  constructor() {
    this._initialized = false;
    this._initPromise = null;
    this._listenerHandle = null;
    this._cachedOffer = null;
    this._cachedOfferAt = 0;
    this._billingUnavailable = false;
    this._lastBillingCode = 0;
    this._unavailableReason = null;
    this._lastOfferError = null;
    this._hasPendingPurchase = false;
    this._ackInFlight = new Set();
    this._ackedTokens = new Set();
    this._unackedTokens = new Set();
    this._lastFirestoreCheckAt = 0;
    this._offerPromise = null;
    this._revalidatePromise = null;
    this._bindLogoutCleanup();
  }

  isNativePlatform() {
    return isNative();
  }

  isBillingUnavailable() {
    return Boolean(this._billingUnavailable);
  }

  getUnavailableReason() {
    return this._unavailableReason;
  }

  hasPendingPurchase() {
    return Boolean(this._hasPendingPurchase);
  }

  clearCachedOffer() {
    this._cachedOffer = null;
    this._cachedOfferAt = 0;
  }

  getCachedOffer() {
    if (!this._cachedOffer || !this._cachedOffer.formattedPrice) {
      this.clearCachedOffer();
      return null;
    }
    if (this._cachedOfferAt > 0 && (Date.now() - this._cachedOfferAt) >= OFFER_CACHE_TTL_MS) {
      this.clearCachedOffer();
      return null;
    }
    return this._cachedOffer;
  }

  _bindLogoutCleanup() {
    if (this._logoutListenerBound) return;
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    this._logoutListenerBound = true;
    window.addEventListener('myduo:pre_logout', () => {
      const current = getEntitlement();
      if (current && current.source === 'promo') {
        clearEntitlement();
      }
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem(PRO_KEYS.PROMO_REDEEMED);
        }
      } catch (_) {}
    });
    window.addEventListener('eb:pro-changed', () => {
      try {
        if (typeof window.setAnalyticsUserProperty === 'function') {
          window.setAnalyticsUserProperty('is_pro', isProActive() ? 'true' : 'false');
        }
        if (typeof window.syncProToLeaderboard === 'function') {
          window.syncProToLeaderboard();
        }
      } catch (_) {}
    });
    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      document.addEventListener('visibilitychange', () => {
        if (
          document.visibilityState === 'visible' &&
          this._initialized &&
          isNative() &&
          (!this.isPro() || this._unackedTokens.size > 0 || this._hasPendingPurchase)
        ) {
          this.revalidate().catch(() => {});
        }
      });
    }
  }

  isPro() {
    return isProActive();
  }

  onChange(cb) {
    if (typeof cb !== 'function' || typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
      return () => {};
    }
    const handler = (ev) => {
      cb(Boolean(ev?.detail?.active ?? this.isPro()));
    };
    window.addEventListener('eb:pro-changed', handler);
    return () => window.removeEventListener('eb:pro-changed', handler);
  }

  async init() {
    if (this._initialized) return true;
    if (this._initPromise) return this._initPromise;

    this._initPromise = (async () => {
      if (typeof window !== 'undefined') {
        window.ProService = this;
      }

      const Billing = getBillingPlugin();
      if (!Billing || !isNative()) {
        this._initialized = true;
        return false;
      }

      try {
        if (typeof Billing.addListener === 'function' && !this._listenerHandle) {
          this._listenerHandle = await Billing.addListener('purchaseUpdated', (payload) => {
            this._handlePurchaseUpdate(payload).catch(() => {});
          });
        }
        const initRes = await Billing.init();
        if (initRes && (initRes.billingUnavailable || isBillingUnavailableError(initRes.responseCode, initRes.debugMessage))) {
          const code = Number(initRes.responseCode);
          this._billingUnavailable = true;
          this._lastBillingCode = Number.isFinite(code) ? code : 3;
          this._unavailableReason = classifyUnavailableReason(this._lastBillingCode, initRes.debugMessage);
        } else if (initRes?.ready) {
          this._billingUnavailable = false;
          this._lastBillingCode = 0;
          this._unavailableReason = null;
        }
        await this.revalidate({ forceFirestore: true });
        this._initialized = true;
        return true;
      } catch (err) {
        console.warn('ProService init failed:', err);
        this._initialized = true;
        return false;
      }
    })();

    return this._initPromise;
  }

  async _handlePurchaseUpdate(payload) {
    if (!payload) return;
    const list = Array.isArray(payload.purchases) ? payload.purchases : [payload];
    for (const p of list) {
      if (p && p.productId === PRO_PRODUCT_ID && p.state === 'PURCHASED') {
        this._hasPendingPurchase = false;
        await this._grantFromPlayPurchase(p);
        return;
      }
      if (p && p.productId === PRO_PRODUCT_ID && p.state === 'PENDING') {
        this._hasPendingPurchase = true;
      }
    }
  }

  async _grantFromPlayPurchase(purchase) {
    const Billing = getBillingPlugin();
    const token = purchase?.purchaseToken || '';
    if (
      Billing &&
      !purchase?.acknowledged &&
      token &&
      !this._ackedTokens.has(token) &&
      !this._ackInFlight.has(token)
    ) {
      this._ackInFlight.add(token);
      try {
        const ackRes = await Billing.acknowledge({ purchaseToken: token });
        if (ackRes?.ok === false) {
          this._unackedTokens.add(token);
          if (typeof window !== 'undefined' && window.trackEvent) {
            const ackCode = ackRes?.responseCode ?? -1;
            window.trackEvent('pro_acknowledge_error', {
              code: ackCode,
              error_code: String(ackCode),
              reason: String(ackRes?.debugMessage || 'ack_failed').slice(0, 100),
            });
          }
        } else {
          this._ackedTokens.add(token);
          this._unackedTokens.delete(token);
        }
      } catch (err) {
        this._unackedTokens.add(token);
        if (typeof window !== 'undefined' && window.trackEvent) {
          const ackCode = err?.code ?? -1;
          window.trackEvent('pro_acknowledge_error', {
            code: ackCode,
            error_code: String(ackCode),
            reason: String(err?.message || err || 'ack_exception').slice(0, 100),
          });
        }
        console.warn('Billing acknowledge error:', err);
      } finally {
        this._ackInFlight.delete(token);
      }
    }
    const tokenHash = token ? await sha256Hex(token) : null;
    const prev = getEntitlement();
    if (
      prev &&
      prev.active === true &&
      prev.source === 'play' &&
      prev.tokenHash === tokenHash &&
      (Date.now() - Number(prev.verifiedAt || 0)) < 5000
    ) {
      return;
    }
    setEntitlement({
      active: true,
      source: 'play',
      productId: purchase.productId || PRO_PRODUCT_ID,
      orderId: purchase.orderId || null,
      tokenHash,
      verifiedAt: Date.now(),
    });
  }

  async revalidate({ forceFirestore = false } = {}) {
    const Billing = getBillingPlugin();
    if (!Billing || !isNative()) return this.isPro();
    if (this._revalidatePromise) return this._revalidatePromise;

    this._revalidatePromise = (async () => {
      try {
        const res = await Billing.queryPurchases();
        const purchases = Array.isArray(res?.purchases) ? res.purchases : [];
        const activePlay = purchases.find(
          (p) => p && p.productId === PRO_PRODUCT_ID && p.state === 'PURCHASED'
        );
        const pendingPlay = purchases.find(
          (p) => p && p.productId === PRO_PRODUCT_ID && p.state === 'PENDING'
        );
        this._hasPendingPurchase = Boolean(pendingPlay);

        if (activePlay) {
          this._hasPendingPurchase = false;
          await this._grantFromPlayPurchase(activePlay);
          return true;
        }

        // Only clear Play-sourced entitlements when Google Play returned an authoritative OK response
        const isAuthoritative = res?.ok !== false && (res?.responseCode == null || Number(res.responseCode) === 0);
        const current = getEntitlement();
        if (isAuthoritative && current && current.source === 'play') {
          clearEntitlement();
        }
        if (
          !this.isPro() &&
          (forceFirestore || (Date.now() - this._lastFirestoreCheckAt) >= FIRESTORE_REVALIDATE_MIN_INTERVAL_MS)
        ) {
          this._lastFirestoreCheckAt = Date.now();
          const fsEnt = await fetchProEntitlementFirestore(getEffectiveUserId());
          if (fsEnt && fsEnt.active) {
            setEntitlement({
              active: true,
              source: 'promo',
              productId: PRO_PRODUCT_ID,
              tokenHash: fsEnt.tokenHash || null,
              verifiedAt: Date.now(),
            });
            return true;
          }
        }
        return this.isPro();
      } catch (err) {
        console.warn('ProService revalidate failed:', err);
        return this.isPro();
      } finally {
        this._revalidatePromise = null;
      }
    })();

    return this._revalidatePromise;
  }

  async getOffer({ allowRetry = true, forceRefresh = false } = {}) {
    if (this._initPromise && !this._initialized) {
      await this._initPromise.catch(() => {});
    }
    if (!forceRefresh) {
      const cached = this.getCachedOffer();
      if (cached) return cached;
    }
    const Billing = getBillingPlugin();
    if (!Billing || !isNative()) return null;
    if (this._offerPromise) return this._offerPromise;

    this._offerPromise = (async () => {
      try {
        const maxAttempts = allowRetry ? 2 : 1;
        for (let attempt = 0; attempt < maxAttempts; attempt++) {
          try {
            const details = await Billing.getProductDetails({ productId: PRO_PRODUCT_ID });
            if (!details) {
              this.clearCachedOffer();
              this._lastOfferError = { code: -1, reason: 'empty_details' };
              return null;
            }

            const offers = Array.isArray(details.offers) ? details.offers : [];
            const bestOffer = pickBestOffer(offers);

            const formattedPrice = bestOffer?.formattedPrice || details.formattedPrice || null;
            if (!formattedPrice) {
              this.clearCachedOffer();
              this._billingUnavailable = true;
              this._lastBillingCode = 4;
              this._unavailableReason = 'no_eligible_offer';
              this._lastOfferError = { code: 4, reason: 'empty_offer_price' };
              if (typeof window !== 'undefined' && window.trackEvent) {
                window.trackEvent('pro_offer_load_error', {
                  code: 4,
                  error_code: '4',
                  reason: 'empty_offer_price',
                  permanent: true,
                });
              }
              return null;
            }

            this._billingUnavailable = false;
            this._lastBillingCode = 0;
            this._unavailableReason = null;
            this._lastOfferError = null;

            const currency = bestOffer?.currency || details.currency || null;
            const priceMicros = Number(bestOffer?.priceMicros ?? details.priceMicros ?? 0);
            const fullPriceMicros = Number(
              bestOffer?.fullPriceMicros ?? details.fullPriceMicros ?? details.priceMicros ?? 0
            );
            const fullFormattedPrice = resolveFullFormattedPrice({
              bestOffer,
              offers,
              details,
              formattedPrice,
              priceMicros,
              fullPriceMicros,
              currency,
            });
            const discountPercent =
              bestOffer?.discountPercent != null && Number(bestOffer.discountPercent) > 0
                ? Number(bestOffer.discountPercent)
                : (fullPriceMicros > priceMicros && fullPriceMicros > 0
                    ? Math.round(((fullPriceMicros - priceMicros) / fullPriceMicros) * 100)
                    : 0);

            this._cachedOffer = {
              productId: details.productId || PRO_PRODUCT_ID,
              formattedPrice,
              fullFormattedPrice,
              discountPercent,
              currency,
              offerToken: bestOffer?.offerToken || details.offerToken || null,
            };
            this._cachedOfferAt = Date.now();
            if (typeof window !== 'undefined' && window.trackEvent) {
              window.trackEvent('pro_offer_load_success', {
                attempt: attempt + 1,
                currency: currency || '',
                discount_percent: discountPercent || 0,
              });
            }
            return this._cachedOffer;
          } catch (err) {
            const rawCode = err?.code ?? err?.responseCode;
            const numCode = rawCode != null && Number.isFinite(Number(rawCode)) ? Number(rawCode) : -1;
            const msg = err?.message || String(err || '');
            if (isUnavailableForPurchase(numCode, msg)) {
              this.clearCachedOffer();
              this._billingUnavailable = true;
              this._lastBillingCode = numCode;
              this._unavailableReason = classifyUnavailableReason(numCode, msg);
              this._lastOfferError = { code: numCode, reason: msg.slice(0, 100) };
              if (typeof window !== 'undefined' && window.trackEvent) {
                window.trackEvent('pro_offer_load_error', {
                  code: numCode,
                  error_code: String(numCode),
                  reason: msg.slice(0, 100),
                  stage: 'get_offer',
                  attempt: attempt + 1,
                  permanent: true,
                });
              }
              console.warn('ProService getOffer unavailable:', msg);
              return null;
            }
            if (attempt + 1 < maxAttempts) {
              await new Promise((r) => setTimeout(r, 500));
              continue;
            }
            this._lastOfferError = { code: numCode, reason: msg.slice(0, 100) };
            if (typeof window !== 'undefined' && window.trackEvent) {
              window.trackEvent('pro_offer_load_error', {
                code: numCode,
                error_code: String(numCode),
                reason: msg.slice(0, 100),
                stage: 'get_offer',
                attempt: attempt + 1,
                permanent: false,
              });
            }
            console.warn('ProService getOffer failed:', err);
            return null;
          }
        }
        return null;
      } finally {
        this._offerPromise = null;
      }
    })();

    return this._offerPromise;
  }

  async purchase() {
    const Billing = getBillingPlugin();
    if (!Billing || !isNative()) {
      return { status: 'error', flowLaunched: false, hadOffer: false };
    }

    if (this._initPromise && !this._initialized) {
      await this._initPromise.catch(() => {});
    }

    if (this._billingUnavailable) {
      const code = this._lastBillingCode || 3;
      const reason = this._unavailableReason || 'billing_unavailable';
      if (typeof window !== 'undefined' && window.trackEvent) {
        window.trackEvent('pro_purchase_billing_unavailable', { code, error_code: String(code), reason });
      }
      return { status: 'billing_unavailable', responseCode: code, debugMessage: reason };
    }

    if (typeof window !== 'undefined' && window.trackEvent) {
      window.trackEvent('pro_purchase_started');
    }

    try {
      let res = null;
      let hadOffer = Boolean(this.getCachedOffer());
      for (let attempt = 0; attempt < 2; attempt++) {
        const offer = attempt === 0
          ? (this.getCachedOffer() || (await this.getOffer({ allowRetry: false })))
          : null;
        if (offer?.formattedPrice) {
          hadOffer = true;
        }
        const hadCachedOfferToken = Boolean(offer?.offerToken);
        if (this._billingUnavailable) {
          const code = this._lastBillingCode || 3;
          const reason = this._unavailableReason || 'billing_unavailable';
          if (typeof window !== 'undefined' && window.trackEvent) {
            window.trackEvent('pro_purchase_billing_unavailable', { code, error_code: String(code), reason });
          }
          return { status: 'billing_unavailable', responseCode: code, debugMessage: reason };
        }
        const params = { productId: PRO_PRODUCT_ID };
        if (offer?.offerToken) {
          params.offerToken = offer.offerToken;
        }
        res = await Billing.purchase(params);
        if (res && isBillingUnavailableError(res.responseCode, res.debugMessage)) {
          const code = Number.isFinite(Number(res.responseCode)) ? Number(res.responseCode) : 3;
          this._billingUnavailable = true;
          this._lastBillingCode = code;
          this._unavailableReason = classifyUnavailableReason(code, res.debugMessage);
          this.clearCachedOffer();
          if (typeof window !== 'undefined' && window.trackEvent) {
            window.trackEvent('pro_purchase_billing_unavailable', {
              code,
              error_code: String(code),
              reason: String(res?.debugMessage || 'billing_unavailable').slice(0, 100),
            });
          }
          return {
            status: 'billing_unavailable',
            responseCode: code,
            debugMessage: res?.debugMessage,
          };
        }
        if (
          res &&
          res.status === 'error' &&
          !res.flowLaunched &&
          attempt === 0 &&
          (isTransientBillingCode(res.responseCode) ||
            (hadCachedOfferToken && (Number(res.responseCode) === 4 || Number(res.responseCode) === 5)))
        ) {
          this.clearCachedOffer();
          await new Promise((r) => setTimeout(r, 600));
          continue;
        }
        if (res && isProductUnavailableError(res.responseCode, res.debugMessage)) {
          const code = Number.isFinite(Number(res.responseCode)) ? Number(res.responseCode) : 4;
          this._billingUnavailable = true;
          this._lastBillingCode = code;
          this._unavailableReason = classifyUnavailableReason(code, res.debugMessage);
          this.clearCachedOffer();
          if (typeof window !== 'undefined' && window.trackEvent) {
            window.trackEvent('pro_purchase_billing_unavailable', {
              code,
              error_code: String(code),
              reason: String(res?.debugMessage || 'product_unavailable').slice(0, 100),
            });
          }
          return {
            status: 'billing_unavailable',
            responseCode: code,
            debugMessage: res?.debugMessage,
          };
        }
        break;
      }

      if (!res || res.status === 'cancelled') {
        const cancelCode = res?.responseCode ?? 1;
        if (typeof window !== 'undefined' && window.trackEvent) {
          window.trackEvent('pro_purchase_cancelled', { code: cancelCode, error_code: String(cancelCode) });
        }
        return { status: 'cancelled' };
      }
      if (res.status === 'pending') {
        this._hasPendingPurchase = true;
        if (typeof window !== 'undefined' && window.trackEvent) {
          window.trackEvent('pro_purchase_pending');
        }
        return { status: 'pending' };
      }
      if (res.status === 'already_owned') {
        await this.revalidate({ forceFirestore: true });
        const ent = getEntitlement();
        const isPaidOrPromo = Boolean(ent && ent.active && (ent.source === 'play' || ent.source === 'promo'));
        if (isPaidOrPromo) {
          if (typeof window !== 'undefined' && window.trackEvent) {
            window.trackEvent('pro_restore_success', { restored_existing: true });
          }
          return { status: 'purchased' };
        }
        if (this._hasPendingPurchase) {
          if (typeof window !== 'undefined' && window.trackEvent) {
            window.trackEvent('pro_purchase_pending', { from_already_owned: true });
          }
          return { status: 'pending' };
        }
      }
      if (res.status === 'purchased') {
        this._billingUnavailable = false;
        this._lastBillingCode = 0;
        this._unavailableReason = null;
        this._hasPendingPurchase = false;
        await this._grantFromPlayPurchase({
          productId: PRO_PRODUCT_ID,
          purchaseToken: res.purchaseToken,
          orderId: res.orderId,
          acknowledged: Boolean(res.acknowledged),
        });
        if (typeof window !== 'undefined' && window.trackEvent) {
          window.trackEvent('pro_purchase_success', {
            product_id: PRO_PRODUCT_ID,
            currency: this._cachedOffer?.currency || '',
            discount_percent: this._cachedOffer?.discountPercent || 0,
          });
        }
        return { status: 'purchased' };
      }
      this.clearCachedOffer();
      const errCode = res?.responseCode ?? -1;
      if (typeof window !== 'undefined' && window.trackEvent) {
        window.trackEvent('pro_purchase_error', {
          code: errCode,
          error_code: String(errCode),
          reason: String(res?.debugMessage || 'unknown_error').slice(0, 100),
          stage: res?.flowLaunched ? 'billing_flow' : 'product_details',
        });
      }
      return {
        status: 'error',
        responseCode: errCode,
        debugMessage: res?.debugMessage,
        flowLaunched: Boolean(res?.flowLaunched),
        hadOffer,
      };
    } catch (err) {
      const rawCode = err?.code ?? err?.responseCode;
      const code = rawCode != null && Number.isFinite(Number(rawCode)) ? Number(rawCode) : -1;
      const msg = String(err?.message || err || 'exception');
      this.clearCachedOffer();
      if (isUnavailableForPurchase(code, msg)) {
        this._billingUnavailable = true;
        this._lastBillingCode = code;
        this._unavailableReason = classifyUnavailableReason(code, msg);
        if (typeof window !== 'undefined' && window.trackEvent) {
          window.trackEvent('pro_purchase_billing_unavailable', { code, error_code: String(code), reason: msg.slice(0, 100) });
        }
        return { status: 'billing_unavailable', responseCode: code, debugMessage: msg };
      }
      console.warn('ProService purchase failed:', err);
      if (typeof window !== 'undefined' && window.trackEvent) {
        window.trackEvent('pro_purchase_error', {
          code,
          error_code: String(code),
          reason: msg.slice(0, 100),
        });
      }
      return { status: 'error', responseCode: code, debugMessage: msg, flowLaunched: false, hadOffer: false };
    }
  }

  async unlockWithRewardedAd(adServiceOverride = null) {
    try {
      const adService = adServiceOverride || (await import('./adService.js?v=436.0')).AdService;
      if (!adService || typeof adService.showLanguagePackRewardedAd !== 'function') {
        return { unlocked: false, isOffline: false };
      }
      const res = await adService.showLanguagePackRewardedAd('PRO 24h');
      if (res && res.rewardEarned) {
        const now = Date.now();
        setEntitlement({
          active: true,
          source: 'rewarded',
          productId: PRO_PRODUCT_ID,
          verifiedAt: now,
          expiresAt: now + PRO_LIMITS.REWARDED_PRO_TTL_MS,
        });
        if (typeof window !== 'undefined' && window.trackEvent) {
          window.trackEvent('pro_rewarded_unlock_success');
        }
        return { unlocked: true };
      }
      return { unlocked: false, isOffline: Boolean(res?.isOffline) };
    } catch (err) {
      console.warn('ProService unlockWithRewardedAd failed:', err);
      return { unlocked: false, isOffline: false };
    }
  }

  async restore() {
    const Billing = getBillingPlugin();
    if (!Billing || !isNative()) {
      return { restored: false, status: 'unavailable' };
    }
    await this.revalidate({ forceFirestore: true });
    const ent = getEntitlement();
    const restored = Boolean(ent && ent.active && (ent.source === 'play' || ent.source === 'promo'));
    if (restored && typeof window !== 'undefined' && window.trackEvent) {
      window.trackEvent('pro_restore_success');
    }
    return { restored, status: restored ? 'restored' : 'none' };
  }

  async redeemPromoCode(code) {
    const clean = String(code || '').trim().toUpperCase();
    if (clean.length < 12) {
      return { ok: false, reason: 'invalid' };
    }
    const codeHash = await sha256Hex(clean);
    const res = await redeemPromoCodeFirestore(getEffectiveUserId(), codeHash);
    if (!res || !res.ok) {
      return { ok: false, reason: res?.reason || 'invalid' };
    }
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(PRO_KEYS.PROMO_REDEEMED, codeHash);
      }
    } catch (_) {}
    setEntitlement({
      active: true,
      source: 'promo',
      productId: PRO_PRODUCT_ID,
      tokenHash: codeHash,
      verifiedAt: Date.now(),
    });
    if (typeof window !== 'undefined' && window.trackEvent) {
      window.trackEvent('pro_promo_redeemed');
    }
    return { ok: true };
  }

  openPaywall(reason = 'settings', extra = {}) {
    if (typeof window !== 'undefined' && window.trackEvent) {
      window.trackEvent('pro_paywall_open', { reason: String(reason || 'settings') });
    }
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
      window.dispatchEvent(new CustomEvent('eb:pro-paywall', { detail: { reason, ...(extra || {}) } }));
    }
  }
}

export const ProService = new ProServiceImpl();
export default ProService;
