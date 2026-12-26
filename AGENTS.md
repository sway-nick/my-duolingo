# Project Directives & Coding Standards for English Breakfast

> **CRITICAL RULE #1: 36 LOCALES (EXACTLY 36)**
> English Breakfast officially supports **EXACTLY 36 LOCALES** (31 core + `bn` Bengali + `fa` Persian/Farsi with RTL + `zh` Simplified Chinese + `ur` Urdu with RTL + `kk` Kazakh; Maltese `mt` and Irish `ga` permanently removed).
> Whenever localizing any new feature, button, dialog, ad modal, or widget text, it MUST be translated for ALL 36 LOCALES without exception.

> **CRITICAL RULE #2: STRICT PROHIBITION OF AUTONOMOUS APK / AAB BUILDS**
> **NEVER build an APK (`EnglishBreakfast.apk`) or AAB (`EnglishBreakfast.aab`) unless the USER EXPLICITLY ASKS FOR IT.**
> Proactive, automatic, or background builds of APK or AAB upon updating code, dictionary, or assets are **STRICTLY FORBIDDEN**.
> Only run APK/AAB build scripts when directly commanded by the user.

> **CRITICAL RULE #3: DICTIONARY CANONICAL FORM (LEMMA) STANDARD**
> - **No regular plural nouns:** Regular plurals MUST NOT be added to the dictionary (`words.json`, `addCustomWord`, `DailyNewsView`, `Inbox_Vocabulary`, or OTA updates). Exceptions: irregular plurals (e.g. `men`, `women`, `children`, `feet`, `teeth`, `mice`, `people`, `criteria`, `data`, `media`) and inherently plural / plurale tantum nouns (e.g. `jeans`, `trousers`, `pants`, `scissors`, `clothes`, `news`, `stairs`, `species`, `series`).
> - **Verbs in bare infinitive only:** Verbs MUST be added in bare infinitive form (e.g. `ensure`, `breathe`, `empower`), except 3-form irregular verb entries in category `Irregular verbs` (e.g. `go went gone`, `befall befell befallen`).
> - **No 3rd-person singular Present Simple or past-tense verbs:** Verbs in 3rd-person singular Present Simple (`he / she / it`, `-s/-es/-ies` like `ensures`, `equals`, `empowers`, `experiences`) and conjugated past-tense forms (`breathed`, `befell`, `caused`) MUST NEVER be added to the dictionary.
> - Enforced automatically by `frontend/services/lemmaGuard.js`, `frontend/services/api.js`, `frontend/components/favorites/DailyNewsView.js`, `backend/src/api/words.js`, and `tests/dictionary_lemma_rule.test.mjs`.

---

### The 36 Supported Locales
1. `ru` - Russian
2. `uk` - Ukrainian
3. `en` - English (US / UK)
4. `de` - German
5. `es` (and `es-mx`) - Spanish (Mexican / Latin American: *Duplicar XP*)
6. `fr` - French
7. `pl` - Polish
8. `tr` - Turkish
9. `it` - Italian
10. `ro` - Romanian
11. `bg` - Bulgarian
12. `hu` - Hungarian
13. `el` - Greek
14. `da` - Danish
15. `lv` - Latvian
16. `lt` - Lithuanian
17. `pt` (and `pt-br`) - Portuguese (Brazilian: *Dobrar XP*)
18. `sk` - Slovak
19. `sl` - Slovenian
20. `fi` - Finnish
21. `hr` - Croatian
22. `cs` - Czech
23. `sv` - Swedish
24. `et` - Estonian
25. `hi` - Hindi (India: *XP दोगुना करें*)
26. `bn` - Bengali
27. `ar` - Arabic
28. `fa` - Persian / Farsi (RTL)
29. `ur` - Urdu (RTL: *ڈبل XP*)
30. `id` - Indonesian
31. `vi` - Vietnamese
32. `th` - Thai
33. `ko` - Korean
34. `ja` - Japanese
35. `zh` - Chinese Simplified (*双倍经验*)
36. `kk` - Kazakh (*XP екі еселеу*)

---

### Key Regional Nuances
* **Brazil (pt / pt-BR):** Use native Brazilian gaming terminology (`Dobrar XP`, not European `Duplicar`).
* **Mexico (es / es-MX):** Use Latin American / Mexican gaming terminology (`Duplicar XP`).
* **India (hi):** Use grammatically natural Hindi (`XP दोगुना करें` / `XP दोगुना हो गया!`).

---

### AdMob & Unity Ads Mediation
* AdMob is integrated with Unity Ads Mediation (`com.google.ads.mediation:unity:4.12.5.0` & `com.unity3d.ads:unity-ads:4.12.5`).
* Double XP and Rewarded video events MUST register dual listeners:
  * `onRewardedVideoAdReward` AND `onRewarded`
  * `onRewardedVideoAdDismissed` AND `onDismissed`
  * `onRewardedVideoAdFailedToShow` AND `onFailedToShow`
* ProGuard rules must always preserve Unity and Google mediation classes.
* `app-ads.txt` must maintain direct seller verification for Google AdMob (`pub-9917058160362744`), Unity Ads (`157317001`), and required partner resellers (`monetrix.ai`, `start.io`, `adwmg.com`, `appads.in`).
* Public root domain `sway-nick.github.io` must always be synchronized:
  * `https://sway-nick.github.io/app-ads.txt` must return HTTP 200 with full verified sellers.
  * `https://sway-nick.github.io/` must contain valid `index.html` (HTTP 200, never 404).

---

### Google Ads & Firebase Analytics Standards
* **Strict Geo-Targeting (`Presence` only):** All Google Ads App Campaigns MUST keep Location Options set to **Presence: People in or regularly in your targeted locations** (`Присутствие`, NEVER `Presence or interest`) to prevent budget leaks to non-target regions.
* **Content Suitability Exclusions:** Account-level Content Suitability in Google Ads MUST exclude **Parked domains** (`Припаркованные домены`) and **Live streaming videos** (`Прямые видеотрансляции`).
* **Firebase Analytics & Anti-Fraud Tracking:**
  * `android/app/build.gradle` MUST preserve `com.google.firebase:firebase-analytics` so `first_open` and `session_start` are sent automatically (Google Tag Manager is NOT required).
  * Google Ads Data Manager MUST stay linked to **Firebase / GA4 (`english-breakfast-181ba`, ID `553927122`)**.
  * **`first_open`** (`ctId=7842254126`): Keep Count = **`One` (`Одна конверсия`)** and Optimization = **Secondary (`Дополнительное`)** under Downloads (never Primary alongside Google Play Installs, which causes a conflict).
  * **`session_start`** (`ctId=7842254621`): Keep Count = **`One` (`Одна конверсия`)** (never `Every` / `Каждая`) and **Primary (`Основные`)** so App Campaigns can target users likely to open the app.
  * **Campaign Bidding:** App Campaigns MUST target **"Users likely to perform an in-app action"** (`Пользователи, которые, скорее всего, выполнят действие в приложении`) rather than `All users`, to filter out install-and-never-open fraud.
* **Localized Creative Standards:**
  * Localized colorful cat-mascot banners (with regional landmarks and ornaments) are stored in `google_play_assets/ad_banners/`.
  * Never delete or overwrite `Высокая` (High-performing) ad assets without a data-backed replacement.

---

### Verification Workflow
* Always run `npm test` to verify all 70 quality gate tests (including Gate 1b live probe) pass.
* Always synchronize changes from `frontend/` (single source of truth) to `docs/` and root via `node scripts/build.cjs`.

---

## Среда

- Windows 11.
- Локальная модель Qwen 3.5 9B через Ollama.
- Браузер Chrome, подключённый через Browser MCP.

## Работа с браузером

- Использовать только реально доступные инструменты и их фактические схемы.
- Перед вызовом неизвестной команды проверять её параметры.
- Не повторять неудачные вызовы без анализа ошибки.

## Журнал ошибок

- Дата.
- Название инструмента.
- Команда и параметры.
- Текст ошибки.
- Причина, если установлена.
- Проверенное решение.

## Проверенные решения

- Сохранять только решения, которые действительно сработали.
- Не записывать предположения как подтверждённые факты.

## Правила

- Перед началом новой сессии читать AGENTS.md.
- При возникновении новой ошибки анализировать её.
- После успешного исправления обновлять журнал ошибок и проверенных решений.
- Не изменять настройки и данные пользователя без разрешения.
