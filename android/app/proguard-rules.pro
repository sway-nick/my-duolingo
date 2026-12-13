# Preserve debugging stack traces
-keepattributes SourceFile,LineNumberTable
-keepattributes *Annotation*
-keepattributes Signature
-keepattributes EnclosingMethod
-keepattributes InnerClasses

# Preserve JavaScript Interface for WebView & Capacitor
-keepattributes JavascriptInterface
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

# Preserve Capacitor Bridge and Plugins
-keep class com.getcapacitor.** { *; }
-keep interface com.getcapacitor.** { *; }
-keep public class * extends com.getcapacitor.Plugin { public *; }
-keep public class * extends com.getcapacitor.BridgeActivity { public *; }

# Preserve Application Components
-keep class com.englishbreakfast.app.** { *; }
-keep class com.englishbreakfast.app.BillingPlugin { *; }
-keep class com.android.billingclient.** { *; }

# Preserve Google Sign-In & Auth
-keep class com.google.android.gms.auth.api.signin.** { *; }
-keep class com.google.android.gms.common.** { *; }
-keep class com.google.android.gms.tasks.** { *; }

# Preserve Google AdMob & UMP Consent SDK
-keep class com.google.android.gms.ads.** { *; }
-keep class com.google.ads.** { *; }
-keep class com.google.android.ump.** { *; }
-keep class com.getcapacitor.community.admob.** { *; }

# Preserve Unity Ads & Mediation
-keep class com.unity3d.ads.** { *; }
-keep class com.unity3d.services.** { *; }
-keep class com.google.ads.mediation.unity.** { *; }

# Preserve Start.io & Mediation
-keep class com.startapp.** { *; }
-keep class com.truenet.** { *; }
-keep class io.start.mediation.admob.** { *; }

# Preserve Media & Background Audio Service
-keep class androidx.media.** { *; }
-keep class android.support.v4.media.** { *; }

# Preserve Firebase Analytics
-keep class com.google.firebase.analytics.** { *; }

# Preserve Google ML Kit Text Recognition
-keep class com.google.mlkit.** { *; }
-dontwarn com.google.mlkit.**

# Preserve Google Play In-App Updates
-keep class com.google.android.play.core.** { *; }
-dontwarn com.google.android.play.core.**

# Suppress harmless warnings from third-party libraries
-dontwarn com.google.android.gms.**
-dontwarn com.google.android.ump.**
-dontwarn com.getcapacitor.**
-dontwarn com.unity3d.**
-dontwarn com.google.ads.mediation.unity.**
-dontwarn com.startapp.**
-dontwarn io.start.mediation.admob.**
