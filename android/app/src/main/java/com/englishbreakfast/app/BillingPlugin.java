package com.englishbreakfast.app;

import android.app.Activity;
import android.os.Handler;
import android.os.Looper;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;

import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;
import com.android.billingclient.api.UnfetchedProduct;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.text.NumberFormat;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Currency;
import java.util.List;
import java.util.Locale;

@CapacitorPlugin(name = "Billing")
public class BillingPlugin extends Plugin implements PurchasesUpdatedListener {

    private volatile BillingClient billingClient;
    private boolean isConnecting = false;
    private Runnable connectTimeoutRunnable = null;
    private final List<Runnable> pendingReadyCallbacks = new ArrayList<>();
    private final List<Runnable> pendingErrorCallbacks = new ArrayList<>();
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private volatile int lastSetupResponseCode = BillingClient.BillingResponseCode.OK;
    private volatile String lastSetupDebugMessage = "";
    private static final long PENDING_PURCHASE_STALE_MS = 90_000L;
    private static final long PRODUCT_DETAILS_CACHE_TTL_MS = 10 * 60 * 1000L;
    private static final long CONNECT_TIMEOUT_MS = 12_000L;
    private volatile PluginCall pendingPurchaseCall = null;
    private volatile long pendingPurchaseStartedAtMs = 0L;
    private volatile boolean billingFlowActive = false;
    private volatile ProductDetails cachedProductDetails = null;
    private volatile String cachedProductId = null;
    private volatile long cachedProductDetailsAtMs = 0L;

    private synchronized void clearCachedProductDetails() {
        cachedProductDetails = null;
        cachedProductId = null;
        cachedProductDetailsAtMs = 0L;
    }

    private synchronized void cacheProductDetails(String productId, ProductDetails pd) {
        cachedProductDetails = pd;
        cachedProductId = productId;
        cachedProductDetailsAtMs = System.currentTimeMillis();
    }

    @Nullable
    private synchronized ProductDetails getFreshCachedProductDetails(String productId) {
        if (cachedProductDetails == null || productId == null || !productId.equals(cachedProductId)) {
            return null;
        }
        long ageMs = System.currentTimeMillis() - cachedProductDetailsAtMs;
        if (cachedProductDetailsAtMs <= 0L || ageMs >= PRODUCT_DETAILS_CACHE_TTL_MS) {
            clearCachedProductDetails();
            return null;
        }
        return cachedProductDetails;
    }

    private interface ProductDetailsSuccessCallback {
        void onLoaded(ProductDetails pd);
    }

    private interface ProductDetailsErrorCallback {
        void onError(int code, String debugMessage);
    }

    private synchronized void ensureClient() {
        if (billingClient == null) {
            billingClient = BillingClient.newBuilder(getContext())
                .setListener(this)
                .enableAutoServiceReconnection()
                .enablePendingPurchases(
                    PendingPurchasesParams.newBuilder()
                        .enableOneTimeProducts()
                        .build()
                )
                .build();
        }
    }

    private synchronized void recycleStaleClientIfIdle() {
        if (billingFlowActive || isConnecting) {
            return;
        }
        clearCachedProductDetails();
        if (billingClient != null) {
            try {
                billingClient.endConnection();
            } catch (Exception ignored) {}
            billingClient = null;
        }
    }

    @Override
    protected void handleOnDestroy() {
        PluginCall orphanedCall = null;
        synchronized (this) {
            if (connectTimeoutRunnable != null) {
                mainHandler.removeCallbacks(connectTimeoutRunnable);
                connectTimeoutRunnable = null;
            }
            pendingReadyCallbacks.clear();
            pendingErrorCallbacks.clear();
            isConnecting = false;
            orphanedCall = pendingPurchaseCall;
            pendingPurchaseCall = null;
            pendingPurchaseStartedAtMs = 0L;
            pendingPurchaseProductId = null;
            billingFlowActive = false;
            clearCachedProductDetails();
            if (billingClient != null) {
                try {
                    billingClient.endConnection();
                } catch (Exception ignored) {}
                billingClient = null;
            }
        }
        if (orphanedCall != null) {
            try {
                JSObject ret = new JSObject();
                ret.put("status", "cancelled");
                ret.put("responseCode", BillingClient.BillingResponseCode.USER_CANCELED);
                ret.put("debugMessage", "Plugin destroyed before purchase completed");
                ret.put("flowLaunched", false);
                orphanedCall.resolve(ret);
            } catch (Exception ignored) {}
        }
        super.handleOnDestroy();
    }

    private boolean isRetryableBillingCode(int code) {
        return code == BillingClient.BillingResponseCode.SERVICE_DISCONNECTED
            || code == BillingClient.BillingResponseCode.SERVICE_UNAVAILABLE
            || code == BillingClient.BillingResponseCode.ERROR
            || code == BillingClient.BillingResponseCode.NETWORK_ERROR;
    }

    private void withConnectedClient(Runnable onReady, Runnable onError) {
        withConnectedClientWithRetry(0, onReady, onError);
    }

    private void withConnectedClientWithRetry(int attempt, Runnable onReady, Runnable onError) {
        connectOnce(
            onReady,
            () -> {
                int code = lastSetupResponseCode;
                if (attempt < 2 && isRetryableBillingCode(code)) {
                    long delayMs = attempt == 0 ? 400L : 900L;
                    mainHandler.postDelayed(
                        () -> withConnectedClientWithRetry(attempt + 1, onReady, onError),
                        delayMs
                    );
                    return;
                }
                if (code == BillingClient.BillingResponseCode.ERROR
                    || code == BillingClient.BillingResponseCode.SERVICE_DISCONNECTED
                    || code == BillingClient.BillingResponseCode.SERVICE_UNAVAILABLE) {
                    recycleStaleClientIfIdle();
                }
                if (onError != null) {
                    onError.run();
                }
            }
        );
    }

    private void connectOnce(Runnable onReady, Runnable onError) {
        BillingClient client;
        synchronized (this) {
            if (billingClient != null
                && billingClient.getConnectionState() == BillingClient.ConnectionState.CLOSED
                && pendingPurchaseCall == null
                && !isConnecting) {
                try {
                    billingClient.endConnection();
                } catch (Exception ignored) {}
                billingClient = null;
            }
            ensureClient();
            client = billingClient;
            if (client != null && client.isReady()) {
                lastSetupResponseCode = BillingClient.BillingResponseCode.OK;
                lastSetupDebugMessage = "";
                onReady.run();
                return;
            }
            pendingReadyCallbacks.add(onReady);
            pendingErrorCallbacks.add(onError);
            if (isConnecting) {
                return;
            }
            isConnecting = true;
        }

        if (client == null) {
            synchronized (this) {
                isConnecting = false;
            }
            if (onError != null) {
                onError.run();
            }
            return;
        }

        Runnable timeoutRunnable = () -> {
            List<Runnable> callbacksToRun;
            synchronized (BillingPlugin.this) {
                if (!isConnecting) {
                    return;
                }
                isConnecting = false;
                connectTimeoutRunnable = null;
                lastSetupResponseCode = BillingClient.BillingResponseCode.SERVICE_UNAVAILABLE;
                lastSetupDebugMessage = "Billing setup timed out";
                callbacksToRun = new ArrayList<>(pendingErrorCallbacks);
                pendingReadyCallbacks.clear();
                pendingErrorCallbacks.clear();
            }
            recycleStaleClientIfIdle();
            for (Runnable r : callbacksToRun) {
                try {
                    r.run();
                } catch (Exception ignored) {}
            }
        };

        synchronized (this) {
            if (connectTimeoutRunnable != null) {
                mainHandler.removeCallbacks(connectTimeoutRunnable);
            }
            connectTimeoutRunnable = timeoutRunnable;
        }
        mainHandler.postDelayed(timeoutRunnable, CONNECT_TIMEOUT_MS);

        try {
            client.startConnection(new BillingClientStateListener() {
                @Override
                public void onBillingSetupFinished(@NonNull BillingResult billingResult) {
                    List<Runnable> callbacksToRun;
                    int code = billingResult.getResponseCode();
                    boolean ok = code == BillingClient.BillingResponseCode.OK;
                    lastSetupResponseCode = code;
                    lastSetupDebugMessage = billingResult.getDebugMessage() != null ? billingResult.getDebugMessage() : "";
                    synchronized (BillingPlugin.this) {
                        if (connectTimeoutRunnable != null) {
                            mainHandler.removeCallbacks(connectTimeoutRunnable);
                            connectTimeoutRunnable = null;
                        }
                        isConnecting = false;
                        callbacksToRun = new ArrayList<>(ok ? pendingReadyCallbacks : pendingErrorCallbacks);
                        pendingReadyCallbacks.clear();
                        pendingErrorCallbacks.clear();
                    }
                    for (Runnable r : callbacksToRun) {
                        try {
                            r.run();
                        } catch (Exception ignored) {}
                    }
                }

                @Override
                public void onBillingServiceDisconnected() {
                    List<Runnable> callbacksToRun;
                    lastSetupResponseCode = BillingClient.BillingResponseCode.SERVICE_DISCONNECTED;
                    lastSetupDebugMessage = "Billing service disconnected";
                    synchronized (BillingPlugin.this) {
                        if (connectTimeoutRunnable != null) {
                            mainHandler.removeCallbacks(connectTimeoutRunnable);
                            connectTimeoutRunnable = null;
                        }
                        isConnecting = false;
                        callbacksToRun = new ArrayList<>(pendingErrorCallbacks);
                        pendingReadyCallbacks.clear();
                        pendingErrorCallbacks.clear();
                    }
                    for (Runnable r : callbacksToRun) {
                        try {
                            r.run();
                        } catch (Exception ignored) {}
                    }
                }
            });
        } catch (Exception e) {
            List<Runnable> callbacksToRun;
            lastSetupResponseCode = BillingClient.BillingResponseCode.ERROR;
            lastSetupDebugMessage = e.getMessage() != null ? e.getMessage() : "startConnection exception";
            synchronized (BillingPlugin.this) {
                if (connectTimeoutRunnable != null) {
                    mainHandler.removeCallbacks(connectTimeoutRunnable);
                    connectTimeoutRunnable = null;
                }
                isConnecting = false;
                callbacksToRun = new ArrayList<>(pendingErrorCallbacks);
                pendingReadyCallbacks.clear();
                pendingErrorCallbacks.clear();
            }
            recycleStaleClientIfIdle();
            for (Runnable r : callbacksToRun) {
                try {
                    r.run();
                } catch (Exception ignored) {}
            }
        }
    }

    @PluginMethod
    public void init(PluginCall call) {
        withConnectedClient(
            () -> {
                JSObject ret = new JSObject();
                ret.put("ready", true);
                ret.put("responseCode", BillingClient.BillingResponseCode.OK);
                ret.put("debugMessage", "");
                ret.put("billingUnavailable", false);
                call.resolve(ret);
            },
            () -> {
                JSObject ret = new JSObject();
                ret.put("ready", false);
                ret.put("responseCode", lastSetupResponseCode);
                ret.put("debugMessage", lastSetupDebugMessage);
                ret.put("billingUnavailable", lastSetupResponseCode == BillingClient.BillingResponseCode.BILLING_UNAVAILABLE);
                call.resolve(ret);
            }
        );
    }

    @Nullable
    private UnfetchedProduct findUnfetchedProduct(
        @Nullable List<UnfetchedProduct> unfetchedList,
        String productId
    ) {
        if (unfetchedList == null || unfetchedList.isEmpty()) {
            return null;
        }
        UnfetchedProduct fallback = null;
        for (UnfetchedProduct item : unfetchedList) {
            if (item == null) continue;
            if (fallback == null) {
                fallback = item;
            }
            if (productId != null && productId.equals(item.getProductId())) {
                return item;
            }
        }
        return fallback;
    }

    private String formatUnfetchedReason(
        @Nullable List<UnfetchedProduct> unfetchedList,
        String productId
    ) {
        UnfetchedProduct item = findUnfetchedProduct(unfetchedList, productId);
        if (item == null) {
            return "";
        }
        int statusCode = item.getStatusCode();
        switch (statusCode) {
            case UnfetchedProduct.StatusCode.PRODUCT_NOT_FOUND:
                return "unfetched:PRODUCT_NOT_FOUND";
            case UnfetchedProduct.StatusCode.NO_ELIGIBLE_OFFER:
                return "unfetched:NO_ELIGIBLE_OFFER";
            case UnfetchedProduct.StatusCode.INVALID_PRODUCT_ID_FORMAT:
                return "unfetched:INVALID_PRODUCT_ID_FORMAT";
            case UnfetchedProduct.StatusCode.UNKNOWN:
                return "unfetched:UNKNOWN";
            default:
                return "unfetched:STATUS_" + statusCode;
        }
    }

    private boolean isPermanentUnfetchedStatus(
        @Nullable List<UnfetchedProduct> unfetchedList,
        String productId
    ) {
        UnfetchedProduct item = findUnfetchedProduct(unfetchedList, productId);
        if (item == null) {
            return false;
        }
        int statusCode = item.getStatusCode();
        return statusCode == UnfetchedProduct.StatusCode.PRODUCT_NOT_FOUND
            || statusCode == UnfetchedProduct.StatusCode.NO_ELIGIBLE_OFFER
            || statusCode == UnfetchedProduct.StatusCode.INVALID_PRODUCT_ID_FORMAT;
    }

    private void queryProductDetailsWithRetry(
        String productId,
        int attempt,
        ProductDetailsSuccessCallback onSuccess,
        ProductDetailsErrorCallback onError
    ) {
        withConnectedClient(
            () -> {
                BillingClient client = billingClient;
                if (client == null || !client.isReady()) {
                    if (attempt < 2) {
                        clearCachedProductDetails();
                        recycleStaleClientIfIdle();
                        long delayMs = attempt == 0 ? 450L : 1000L;
                        mainHandler.postDelayed(
                            () -> queryProductDetailsWithRetry(productId, attempt + 1, onSuccess, onError),
                            delayMs
                        );
                        return;
                    }
                    recycleStaleClientIfIdle();
                    onError.onError(BillingClient.BillingResponseCode.SERVICE_DISCONNECTED, "Billing client not ready");
                    return;
                }

                QueryProductDetailsParams.Product product = QueryProductDetailsParams.Product.newBuilder()
                    .setProductId(productId)
                    .setProductType(BillingClient.ProductType.INAPP)
                    .build();
                QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder()
                    .setProductList(Collections.singletonList(product))
                    .build();

                client.queryProductDetailsAsync(params, (billingResult, productDetailsResult) -> {
                    List<ProductDetails> productDetailsList = productDetailsResult != null
                        ? productDetailsResult.getProductDetailsList()
                        : null;
                    List<UnfetchedProduct> unfetchedList = productDetailsResult != null
                        ? productDetailsResult.getUnfetchedProductList()
                        : null;
                    int code = billingResult.getResponseCode();
                    String msg = billingResult.getDebugMessage() != null ? billingResult.getDebugMessage() : "";
                    if (code == BillingClient.BillingResponseCode.OK
                        && productDetailsList != null && !productDetailsList.isEmpty()) {
                        ProductDetails pd = productDetailsList.get(0);
                        cacheProductDetails(productId, pd);
                        onSuccess.onLoaded(pd);
                        return;
                    }

                    String unfetchedReason = formatUnfetchedReason(unfetchedList, productId);
                    if (code == BillingClient.BillingResponseCode.BILLING_UNAVAILABLE) {
                        clearCachedProductDetails();
                        String finalMsg = !msg.isEmpty() && !unfetchedReason.isEmpty()
                            ? msg + " (" + unfetchedReason + ")"
                            : (!msg.isEmpty() ? msg : (!unfetchedReason.isEmpty() ? unfetchedReason : "Billing unavailable"));
                        onError.onError(code, finalMsg);
                        return;
                    }

                    boolean permanentUnfetched = code == BillingClient.BillingResponseCode.OK
                        && isPermanentUnfetchedStatus(unfetchedList, productId);
                    boolean shouldRetry = !permanentUnfetched
                        && (isRetryableBillingCode(code)
                            || (code == BillingClient.BillingResponseCode.OK
                                && (productDetailsList == null || productDetailsList.isEmpty())));
                    if (attempt < 2 && shouldRetry) {
                        clearCachedProductDetails();
                        if (code == BillingClient.BillingResponseCode.ERROR
                            || code == BillingClient.BillingResponseCode.SERVICE_DISCONNECTED
                            || code == BillingClient.BillingResponseCode.SERVICE_UNAVAILABLE) {
                            recycleStaleClientIfIdle();
                        }
                        long delayMs = attempt == 0 ? 450L : 1000L;
                        mainHandler.postDelayed(
                            () -> queryProductDetailsWithRetry(productId, attempt + 1, onSuccess, onError),
                            delayMs
                        );
                        return;
                    }

                    clearCachedProductDetails();
                    if (code == BillingClient.BillingResponseCode.ERROR
                        || code == BillingClient.BillingResponseCode.SERVICE_DISCONNECTED) {
                        recycleStaleClientIfIdle();
                    }
                    String finalMsg;
                    if (!msg.isEmpty() && !unfetchedReason.isEmpty()) {
                        finalMsg = msg + " (" + unfetchedReason + ")";
                    } else if (!msg.isEmpty()) {
                        finalMsg = msg;
                    } else if (!unfetchedReason.isEmpty()) {
                        finalMsg = unfetchedReason;
                    } else {
                        finalMsg = "Empty product details";
                    }
                    onError.onError(code, finalMsg);
                });
            },
            () -> onError.onError(
                lastSetupResponseCode,
                lastSetupDebugMessage.isEmpty() ? "Billing service unavailable" : lastSetupDebugMessage
            )
        );
    }

    @Nullable
    private ProductDetails.OneTimePurchaseOfferDetails selectBestOffer(
        @Nullable List<ProductDetails.OneTimePurchaseOfferDetails> offerList
    ) {
        if (offerList == null || offerList.isEmpty()) {
            return null;
        }
        ProductDetails.OneTimePurchaseOfferDetails bestWithToken = null;
        ProductDetails.OneTimePurchaseOfferDetails bestAny = null;
        for (ProductDetails.OneTimePurchaseOfferDetails offer : offerList) {
            if (offer == null) continue;
            long curMicros = offer.getPriceAmountMicros();
            if (bestAny == null || (curMicros > 0 && (bestAny.getPriceAmountMicros() <= 0 || curMicros < bestAny.getPriceAmountMicros()))) {
                bestAny = offer;
            }
            String token = offer.getOfferToken();
            if (token != null && !token.isEmpty()) {
                if (bestWithToken == null || (curMicros > 0 && (bestWithToken.getPriceAmountMicros() <= 0 || curMicros < bestWithToken.getPriceAmountMicros()))) {
                    bestWithToken = offer;
                }
            }
        }
        return bestWithToken != null ? bestWithToken : bestAny;
    }

    @Nullable
    private String resolveValidOfferToken(@NonNull ProductDetails pd, @Nullable String requestedToken) {
        List<ProductDetails.OneTimePurchaseOfferDetails> offerList = pd.getOneTimePurchaseOfferDetailsList();
        if (offerList == null || offerList.isEmpty()) {
            ProductDetails.OneTimePurchaseOfferDetails single = pd.getOneTimePurchaseOfferDetails();
            if (single != null) {
                offerList = Collections.singletonList(single);
            }
        }
        if (requestedToken != null && !requestedToken.isEmpty() && offerList != null) {
            for (ProductDetails.OneTimePurchaseOfferDetails offer : offerList) {
                if (offer != null && requestedToken.equals(offer.getOfferToken())) {
                    return requestedToken;
                }
            }
        }
        ProductDetails.OneTimePurchaseOfferDetails best = selectBestOffer(offerList);
        if (best != null && best.getOfferToken() != null && !best.getOfferToken().isEmpty()) {
            return best.getOfferToken();
        }
        ProductDetails.OneTimePurchaseOfferDetails single = pd.getOneTimePurchaseOfferDetails();
        if (single != null && single.getOfferToken() != null && !single.getOfferToken().isEmpty()) {
            return single.getOfferToken();
        }
        return null;
    }

    @Nullable
    private String formatMicrosCurrency(long micros, @Nullable String currencyCode, @Nullable String referenceFormattedPrice) {
        if (micros <= 0L || currencyCode == null || currencyCode.isEmpty()) {
            return null;
        }
        try {
            NumberFormat nf = NumberFormat.getCurrencyInstance(Locale.getDefault());
            nf.setCurrency(Currency.getInstance(currencyCode));
            if (micros % 1_000_000L == 0L
                && referenceFormattedPrice != null
                && !referenceFormattedPrice.matches(".*[.,]\\d+.*")) {
                nf.setMinimumFractionDigits(0);
                nf.setMaximumFractionDigits(0);
            }
            return nf.format((double) micros / 1_000_000.0);
        } catch (Exception ignored) {
            return null;
        }
    }

    @Nullable
    private String resolveFullFormattedPrice(
        @NonNull ProductDetails.OneTimePurchaseOfferDetails offer,
        long fullPriceMicros,
        @Nullable List<ProductDetails.OneTimePurchaseOfferDetails> offerList
    ) {
        long priceMicros = offer.getPriceAmountMicros();
        if (fullPriceMicros <= priceMicros || priceMicros <= 0L) {
            return null;
        }
        String discountedFormatted = offer.getFormattedPrice();
        if (offerList != null) {
            for (ProductDetails.OneTimePurchaseOfferDetails candidate : offerList) {
                if (candidate == null) continue;
                if (candidate.getPriceAmountMicros() == fullPriceMicros) {
                    String candFormatted = candidate.getFormattedPrice();
                    if (candFormatted != null && !candFormatted.isEmpty() && !candFormatted.equals(discountedFormatted)) {
                        return candFormatted;
                    }
                }
            }
        }
        String formatted = formatMicrosCurrency(fullPriceMicros, offer.getPriceCurrencyCode(), discountedFormatted);
        if (formatted != null && !formatted.isEmpty() && !formatted.equals(discountedFormatted)) {
            return formatted;
        }
        return null;
    }

    @PluginMethod
    public void getProductDetails(PluginCall call) {
        String productId = call.getString("productId", "eb_pro_lifetime");
        queryProductDetailsWithRetry(
            productId,
            0,
            pd -> {
                JSObject ret = new JSObject();
                ret.put("productId", pd.getProductId());

                List<ProductDetails.OneTimePurchaseOfferDetails> offerList = pd.getOneTimePurchaseOfferDetailsList();
                if (offerList == null || offerList.isEmpty()) {
                    ProductDetails.OneTimePurchaseOfferDetails single = pd.getOneTimePurchaseOfferDetails();
                    if (single != null) {
                        offerList = Collections.singletonList(single);
                    }
                }

                JSArray offersArr = new JSArray();
                ProductDetails.OneTimePurchaseOfferDetails primaryOffer = selectBestOffer(offerList);
                JSObject primaryOfferJs = null;
                if (offerList != null) {
                    for (ProductDetails.OneTimePurchaseOfferDetails offer : offerList) {
                        if (offer == null) continue;
                        long priceMicros = offer.getPriceAmountMicros();
                        Long fullPriceObj = offer.getFullPriceMicros();
                        long fullPriceMicros = fullPriceObj != null && fullPriceObj > 0 ? fullPriceObj : priceMicros;
                        ProductDetails.OneTimePurchaseOfferDetails.DiscountDisplayInfo discountInfo = offer.getDiscountDisplayInfo();
                        if (fullPriceMicros <= priceMicros && discountInfo != null && discountInfo.getDiscountAmount() != null) {
                            long discMicros = discountInfo.getDiscountAmount().getDiscountAmountMicros();
                            if (discMicros > 0) {
                                fullPriceMicros = priceMicros + discMicros;
                            }
                        }
                        int discountPercent = 0;
                        if (discountInfo != null && discountInfo.getPercentageDiscount() != null && discountInfo.getPercentageDiscount() > 0) {
                            discountPercent = discountInfo.getPercentageDiscount();
                            if (fullPriceMicros <= priceMicros && discountPercent < 100) {
                                fullPriceMicros = Math.round((double) priceMicros / (1.0 - ((double) discountPercent / 100.0)));
                            }
                        } else if (fullPriceMicros > priceMicros && fullPriceMicros > 0) {
                            discountPercent = (int) Math.round(((double) (fullPriceMicros - priceMicros) / (double) fullPriceMicros) * 100.0);
                        }
                        String fullFormattedPrice = resolveFullFormattedPrice(offer, fullPriceMicros, offerList);

                        JSObject offerObj = new JSObject();
                        offerObj.put("offerId", offer.getOfferId() != null ? offer.getOfferId() : "");
                        offerObj.put("offerToken", offer.getOfferToken() != null ? offer.getOfferToken() : "");
                        offerObj.put("formattedPrice", offer.getFormattedPrice());
                        offerObj.put("currency", offer.getPriceCurrencyCode());
                        offerObj.put("priceMicros", priceMicros);
                        offerObj.put("fullPriceMicros", fullPriceMicros);
                        if (fullFormattedPrice != null) {
                            offerObj.put("fullFormattedPrice", fullFormattedPrice);
                        }
                        offerObj.put("discountPercent", discountPercent);
                        offersArr.put(offerObj);
                        if (offer == primaryOffer) {
                            primaryOfferJs = offerObj;
                        }
                    }
                }
                if (primaryOffer == null
                    || primaryOffer.getFormattedPrice() == null
                    || primaryOffer.getFormattedPrice().isEmpty()) {
                    clearCachedProductDetails();
                    call.reject(
                        "Product details unavailable: unfetched:NO_ELIGIBLE_OFFER",
                        String.valueOf(BillingClient.BillingResponseCode.ITEM_UNAVAILABLE)
                    );
                    return;
                }
                ret.put("formattedPrice", primaryOffer.getFormattedPrice());
                ret.put("priceMicros", primaryOffer.getPriceAmountMicros());
                ret.put("currency", primaryOffer.getPriceCurrencyCode());
                if (primaryOffer.getOfferToken() != null) {
                    ret.put("offerToken", primaryOffer.getOfferToken());
                }
                if (primaryOfferJs != null) {
                    ret.put("fullPriceMicros", primaryOfferJs.optLong("fullPriceMicros", primaryOffer.getPriceAmountMicros()));
                    ret.put("discountPercent", primaryOfferJs.optInt("discountPercent", 0));
                    String primaryFullFormatted = primaryOfferJs.optString("fullFormattedPrice", "");
                    if (!primaryFullFormatted.isEmpty()) {
                        ret.put("fullFormattedPrice", primaryFullFormatted);
                    }
                }
                ret.put("offers", offersArr);
                call.resolve(ret);
            },
            (code, msg) -> call.reject("Product details unavailable: " + msg, String.valueOf(code))
        );
    }

    private volatile String pendingPurchaseProductId = null;

    private synchronized void releasePendingPurchase(PluginCall call) {
        if (pendingPurchaseCall == call) {
            pendingPurchaseCall = null;
            pendingPurchaseStartedAtMs = 0L;
            pendingPurchaseProductId = null;
            billingFlowActive = false;
        }
    }

    @PluginMethod
    public void purchase(PluginCall call) {
        String productId = call.getString("productId", "eb_pro_lifetime");
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("Activity unavailable");
            return;
        }
        PluginCall stale = null;
        synchronized (this) {
            if (pendingPurchaseCall != null) {
                long elapsed = System.currentTimeMillis() - pendingPurchaseStartedAtMs;
                if (elapsed < PENDING_PURCHASE_STALE_MS) {
                    call.reject("Purchase already in progress");
                    return;
                }
                stale = pendingPurchaseCall;
            }
            // Atomically claim the pending slot before any async product query or connect
            pendingPurchaseCall = call;
            pendingPurchaseStartedAtMs = System.currentTimeMillis();
            pendingPurchaseProductId = productId;
        }
        if (stale != null) {
            try {
                JSObject staleRet = new JSObject();
                staleRet.put("status", "cancelled");
                staleRet.put("responseCode", BillingClient.BillingResponseCode.USER_CANCELED);
                staleRet.put("debugMessage", "Previous purchase timed out");
                staleRet.put("flowLaunched", true);
                stale.resolve(staleRet);
            } catch (Exception ignored) {}
        }

        ProductDetails cached = getFreshCachedProductDetails(productId);
        if (cached != null) {
            withConnectedClient(
                () -> launchFlow(activity, cached, call),
                () -> {
                    releasePendingPurchase(call);
                    JSObject ret = new JSObject();
                    ret.put("status", "error");
                    ret.put("responseCode", lastSetupResponseCode);
                    ret.put("debugMessage", lastSetupDebugMessage.isEmpty() ? "Billing service unavailable" : lastSetupDebugMessage);
                    ret.put("flowLaunched", false);
                    call.resolve(ret);
                }
            );
            return;
        }

        queryProductDetailsWithRetry(
            productId,
            0,
            pd -> launchFlow(activity, pd, call),
            (code, msg) -> {
                releasePendingPurchase(call);
                if (code == BillingClient.BillingResponseCode.ERROR
                    || code == BillingClient.BillingResponseCode.SERVICE_DISCONNECTED
                    || code == BillingClient.BillingResponseCode.SERVICE_UNAVAILABLE) {
                    recycleStaleClientIfIdle();
                }
                JSObject ret = new JSObject();
                ret.put("status", "error");
                ret.put("responseCode", code);
                ret.put("debugMessage", "Product details unavailable: " + msg);
                ret.put("flowLaunched", false);
                call.resolve(ret);
            }
        );
    }

    private void launchFlow(Activity activity, ProductDetails pd, PluginCall call) {
        activity.runOnUiThread(() -> {
            try {
                BillingClient client = billingClient;
                if (client == null || !client.isReady()) {
                    releasePendingPurchase(call);
                    clearCachedProductDetails();
                    recycleStaleClientIfIdle();
                    JSObject ret = new JSObject();
                    ret.put("status", "error");
                    ret.put("responseCode", BillingClient.BillingResponseCode.SERVICE_DISCONNECTED);
                    ret.put("debugMessage", "Billing client not ready");
                    ret.put("flowLaunched", false);
                    call.resolve(ret);
                    return;
                }

                BillingFlowParams.ProductDetailsParams.Builder pdParams =
                    BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(pd);

                String offerToken = resolveValidOfferToken(pd, call.getString("offerToken", null));
                if (offerToken != null && !offerToken.isEmpty()) {
                    pdParams.setOfferToken(offerToken);
                }

                BillingFlowParams flowParams = BillingFlowParams.newBuilder()
                    .setProductDetailsParamsList(Collections.singletonList(pdParams.build()))
                    .build();

                synchronized (this) {
                    pendingPurchaseCall = call;
                    pendingPurchaseStartedAtMs = System.currentTimeMillis();
                    billingFlowActive = true;
                }
                BillingResult result = client.launchBillingFlow(activity, flowParams);
                int responseCode = result.getResponseCode();
                if (responseCode != BillingClient.BillingResponseCode.OK) {
                    releasePendingPurchase(call);
                    if (responseCode == BillingClient.BillingResponseCode.ERROR
                        || responseCode == BillingClient.BillingResponseCode.SERVICE_DISCONNECTED) {
                        recycleStaleClientIfIdle();
                    }
                    if (responseCode != BillingClient.BillingResponseCode.USER_CANCELED
                        && responseCode != BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) {
                        clearCachedProductDetails();
                    }
                    JSObject ret = new JSObject();
                    if (responseCode == BillingClient.BillingResponseCode.USER_CANCELED) {
                        ret.put("status", "cancelled");
                    } else if (responseCode == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) {
                        ret.put("status", "already_owned");
                    } else {
                        ret.put("status", "error");
                    }
                    ret.put("responseCode", responseCode);
                    ret.put("debugMessage", result.getDebugMessage());
                    ret.put("flowLaunched", false);
                    call.resolve(ret);
                }
            } catch (Exception e) {
                releasePendingPurchase(call);
                clearCachedProductDetails();
                recycleStaleClientIfIdle();
                JSObject ret = new JSObject();
                ret.put("status", "error");
                ret.put("responseCode", -1);
                ret.put("debugMessage", e.getMessage() != null ? e.getMessage() : "launchBillingFlow exception");
                ret.put("flowLaunched", false);
                call.resolve(ret);
            }
        });
    }

    @Override
    public void onPurchasesUpdated(@NonNull BillingResult billingResult, @Nullable List<Purchase> purchases) {
        int code = billingResult.getResponseCode();
        String expectedProductId = pendingPurchaseProductId != null ? pendingPurchaseProductId : "eb_pro_lifetime";

        if (code == BillingClient.BillingResponseCode.OK && purchases != null && !purchases.isEmpty()) {
            JSArray list = new JSArray();
            JSObject firstRet = null;
            JSObject matchedProRet = null;
            for (Purchase p : purchases) {
                JSObject obj = purchaseToJS(p);
                list.put(obj);
                if (firstRet == null) {
                    firstRet = obj;
                }
                if (matchedProRet == null) {
                    List<String> prods = p.getProducts();
                    if (prods != null && prods.contains(expectedProductId)) {
                        matchedProRet = obj;
                    }
                }
            }

            JSObject eventPayload = new JSObject();
            eventPayload.put("purchases", list);
            notifyListeners("purchaseUpdated", eventPayload);

            PluginCall call;
            synchronized (this) {
                call = pendingPurchaseCall;
                pendingPurchaseCall = null;
                pendingPurchaseStartedAtMs = 0L;
                pendingPurchaseProductId = null;
                billingFlowActive = false;
            }
            if (call != null) {
                JSObject ret = matchedProRet != null ? matchedProRet : (firstRet != null ? firstRet : new JSObject());
                String state = ret.optString("state", "ERROR");
                if ("PURCHASED".equals(state)) {
                    ret.put("status", "purchased");
                } else if ("PENDING".equals(state)) {
                    ret.put("status", "pending");
                } else {
                    ret.put("status", "error");
                }
                ret.put("responseCode", code);
                ret.put("flowLaunched", true);
                call.resolve(ret);
            }
            return;
        }

        if (code != BillingClient.BillingResponseCode.OK
            && code != BillingClient.BillingResponseCode.USER_CANCELED
            && code != BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) {
            clearCachedProductDetails();
        }

        PluginCall call;
        synchronized (this) {
            call = pendingPurchaseCall;
            pendingPurchaseCall = null;
            pendingPurchaseStartedAtMs = 0L;
            pendingPurchaseProductId = null;
            billingFlowActive = false;
        }
        if (call != null) {
            JSObject ret = new JSObject();
            if (code == BillingClient.BillingResponseCode.USER_CANCELED) {
                ret.put("status", "cancelled");
            } else if (code == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) {
                ret.put("status", "already_owned");
            } else {
                ret.put("status", "error");
            }
            ret.put("responseCode", code);
            ret.put("debugMessage", billingResult.getDebugMessage());
            ret.put("flowLaunched", true);
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void queryPurchases(PluginCall call) {
        withConnectedClient(
            () -> {
                BillingClient client = billingClient;
                if (client == null || !client.isReady()) {
                    recycleStaleClientIfIdle();
                    JSObject ret = new JSObject();
                    ret.put("ok", false);
                    ret.put("responseCode", BillingClient.BillingResponseCode.SERVICE_DISCONNECTED);
                    ret.put("purchases", new JSArray());
                    call.resolve(ret);
                    return;
                }
                QueryPurchasesParams params = QueryPurchasesParams.newBuilder()
                    .setProductType(BillingClient.ProductType.INAPP)
                    .build();
                client.queryPurchasesAsync(params, (billingResult, purchases) -> {
                    int code = billingResult.getResponseCode();
                    boolean ok = code == BillingClient.BillingResponseCode.OK;
                    JSArray arr = new JSArray();
                    if (ok && purchases != null) {
                        for (Purchase p : purchases) {
                            arr.put(purchaseToJS(p));
                        }
                    } else if (code == BillingClient.BillingResponseCode.ERROR
                        || code == BillingClient.BillingResponseCode.SERVICE_DISCONNECTED) {
                        recycleStaleClientIfIdle();
                    }
                    JSObject ret = new JSObject();
                    ret.put("ok", ok);
                    ret.put("responseCode", code);
                    ret.put("purchases", arr);
                    call.resolve(ret);
                });
            },
            () -> {
                JSObject ret = new JSObject();
                ret.put("ok", false);
                ret.put("responseCode", lastSetupResponseCode);
                ret.put("purchases", new JSArray());
                call.resolve(ret);
            }
        );
    }

    @PluginMethod
    public void acknowledge(PluginCall call) {
        String token = call.getString("purchaseToken");
        if (token == null || token.isEmpty()) {
            JSObject ret = new JSObject();
            ret.put("ok", false);
            ret.put("responseCode", BillingClient.BillingResponseCode.DEVELOPER_ERROR);
            ret.put("debugMessage", "Missing purchaseToken");
            call.resolve(ret);
            return;
        }
        acknowledgeWithRetry(token, 0, call);
    }

    private void acknowledgeWithRetry(String token, int attempt, PluginCall call) {
        withConnectedClient(
            () -> {
                BillingClient client = billingClient;
                if (client == null || !client.isReady()) {
                    if (attempt < 2) {
                        long delayMs = attempt == 0 ? 500L : 1200L;
                        mainHandler.postDelayed(
                            () -> acknowledgeWithRetry(token, attempt + 1, call),
                            delayMs
                        );
                        return;
                    }
                    recycleStaleClientIfIdle();
                    JSObject ret = new JSObject();
                    ret.put("ok", false);
                    ret.put("responseCode", BillingClient.BillingResponseCode.SERVICE_DISCONNECTED);
                    ret.put("debugMessage", "Billing client not ready");
                    call.resolve(ret);
                    return;
                }
                AcknowledgePurchaseParams params = AcknowledgePurchaseParams.newBuilder()
                    .setPurchaseToken(token)
                    .build();
                client.acknowledgePurchase(params, billingResult -> {
                    int code = billingResult.getResponseCode();
                    String msg = billingResult.getDebugMessage() != null ? billingResult.getDebugMessage() : "";
                    if (code == BillingClient.BillingResponseCode.OK) {
                        JSObject ret = new JSObject();
                        ret.put("ok", true);
                        ret.put("responseCode", code);
                        ret.put("debugMessage", "");
                        call.resolve(ret);
                        return;
                    }
                    if (attempt < 2 && isRetryableBillingCode(code)) {
                        long delayMs = attempt == 0 ? 500L : 1200L;
                        mainHandler.postDelayed(
                            () -> acknowledgeWithRetry(token, attempt + 1, call),
                            delayMs
                        );
                        return;
                    }
                    if (code == BillingClient.BillingResponseCode.ERROR
                        || code == BillingClient.BillingResponseCode.SERVICE_DISCONNECTED) {
                        recycleStaleClientIfIdle();
                    }
                    JSObject ret = new JSObject();
                    ret.put("ok", false);
                    ret.put("responseCode", code);
                    ret.put("debugMessage", msg);
                    call.resolve(ret);
                });
            },
            () -> {
                JSObject ret = new JSObject();
                ret.put("ok", false);
                ret.put("responseCode", lastSetupResponseCode);
                ret.put("debugMessage", lastSetupDebugMessage);
                call.resolve(ret);
            }
        );
    }

    private JSObject purchaseToJS(Purchase p) {
        JSObject obj = new JSObject();
        List<String> products = p.getProducts();
        obj.put("productId", products != null && !products.isEmpty() ? products.get(0) : "");
        obj.put("purchaseToken", p.getPurchaseToken());
        obj.put("orderId", p.getOrderId() != null ? p.getOrderId() : "");
        obj.put("originalJson", p.getOriginalJson());
        obj.put("signature", p.getSignature());
        obj.put("acknowledged", p.isAcknowledged());
        int state = p.getPurchaseState();
        if (state == Purchase.PurchaseState.PURCHASED) {
            obj.put("state", "PURCHASED");
        } else if (state == Purchase.PurchaseState.PENDING) {
            obj.put("state", "PENDING");
        } else {
            obj.put("state", "UNSPECIFIED");
        }
        return obj;
    }
}
