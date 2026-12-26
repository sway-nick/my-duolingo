# Регламент постоянного контроля качества и релизных шлюзов (Quality Gates)

Данный документ фиксирует **обязательные постоянные контроли качества** проекта English Breakfast.  
Каждый из пунктов проверяется **автоматически** перед каждой сборкой APK/AAB и в CI/CD GitHub Actions (`.github/workflows/quality_gates.yml`), а также в тестовом наборе `npm test` (`tests/release_quality_gates.test.mjs`).

---

## 1. Медиация AdMob и Unity Ads (Gate 1 & Gate 1b)

### Обязательные требования:
1. **Авторизация в `app-ads.txt`:**
   * Google AdMob Direct Publisher: `google.com, pub-9917058160362744, DIRECT, f08c47fec0942fa0`
   * Unity Ads Direct Publisher: `unity.com, 157317001, DIRECT, 96cabb5fbdde37a7`
   * Авторизованные реселлеры Unity Ads:
     * `monetrix.ai, 10761, RESELLER`
     * `start.io, 131192070, RESELLER`
     * `adwmg.com, 159512, RESELLER`
     * `appads.in, 106246, RESELLER`
2. **Синхронизация с боевым публичным хостингом (Gate 1b):**
   * Публичный URL `https://sway-nick.github.io/app-ads.txt` обязан возвращать HTTP 200 и содержать все строки AdMob, Unity Ads и реселлеров.
   * Главная страница `https://sway-nick.github.io/` обязана содержать рабочий `index.html` и возвращать HTTP 200 (не 404), чтобы краулеры Unity и Google не отклоняли URL разработчика (`badUrlForm`).
3. **Зависимости в `android/app/build.gradle`:**
   * Unity Ads нативный SDK: `implementation 'com.unity3d.ads:unity-ads:4.12.5'`
   * Адаптер медиации AdMob: `implementation 'com.google.ads.mediation:unity:4.12.5.0'`
4. **Правила ProGuard (`android/app/proguard-rules.pro`):**
   * Сохранение классов: `-keep class com.unity3d.ads.** { *; }`
   * Сохранение медиации: `-keep class com.google.ads.mediation.unity.** { *; }`
   * Подавление ворнингов: `-dontwarn com.unity3d.**`, `-dontwarn com.google.ads.mediation.unity.**`
5. **Межстраничная реклама:**
   * Показ после каждого завершённого раунда Теста (`minRoundsBetweenInterstitials = 1`).
   * Фоновая предзагрузка в RAM (`preloadInterstitial()`) с 0 мс задержкой при показе.
   * Автоматический fallback на официальный тестовый юнит при отсутствии заполнения (`NO_FILL`).

---

## 2. Работоспособность и безопасность виджета (Gate 2)

### Обязательные требования:
1. **Безопасная обработка Broadcast на HyperOS / MIUI / Samsung (`GoldCardWidgetProvider.java`):**
   * **ЗАПРЕЩЕНО** использовать блокирующую проверку вида `if (!isOurPackage) return;`, где `isOurPackage` требует `pkg != null`.
   * Лаунчеры Android при клике на виджет доставляют `PendingIntent`, в котором система зануляет `intent.getPackage()`.
   * **РАЗРЕШЕНО ТОЛЬКО:**
     ```java
     String pkg = intent.getPackage();
     if (pkg != null && !context.getPackageName().equals(pkg)) return;
     ComponentName comp = intent.getComponent();
     if (comp != null && !context.getPackageName().equals(comp.getPackageName())) return;
     ```
2. **Манифест (`AndroidManifest.xml`):**
   * Ресивер виджета `GoldCardWidgetProvider` обязан иметь `android:exported="true"`.
3. **Симметрия разметки (все 3 темы):**
   * Все ID из Java-кода (`widget_word_english`, `widget_word_translation`, `widget_btn_prev`, `widget_btn_next`, `widget_btn_speaker`, `widget_btn_heart`, `widget_btn_play_pause`, `widget_fav_counter`, `widget_rank_badge`, `widget_reminder_banner`, `widget_root`) обязаны присутствовать во всех 3 XML-макетах:
     * `widget_gold_card.xml`
     * `widget_glass_card.xml`
     * `widget_dark_glass_card.xml`
   * Разрешены строго теги из белого списка `RemoteViews`.
4. **Автозаполнение при отсутствии избранного:**
   * Если у пользователя 0 фаворитов, виджет автоматически заполняется качественными стартовыми словами из активного словаря с переводом на активный язык пользователя.

---

## 3. Поддержка всех 36 локалей интерфейса и переводов (Gate 3)

### Обязательные требования:
1. **Список ровно 36 официальных локалей:**
   `ar`, `bn`, `bg`, `zh`, `hr`, `cs`, `da`, `en`, `et`, `fi`, `fr`, `de`, `el`, `hi`, `hu`, `id`, `it`, `ja`, `kk`, `ko`, `lv`, `lt`, `fa`, `pl`, `pt`, `ro`, `ru`, `sk`, `sl`, `es`, `sv`, `th`, `tr`, `uk`, `ur`, `vi` (ирландский `ga` и мальтийский `mt` окончательно удалены).
2. **Словарь (`words.json` / `words_base.json` / `words_lang/*.json`):**
   * Содержит 7 500+ слов и все тематические коллекции.
   * Полные переводы на все 36 локалей в шардах `frontend/assets/data/words_lang/<locale>.json`.
   * Строгий запрет на символы повреждения кодировки `U+FFFD` (`\ufffd`).
3. **Сервис переводов (`i18n.js` и `frontend/assets/data/i18n_lang/*.json`):**
   * Каждый из 36 языков имеет свой шард `frontend/assets/data/i18n_lang/<locale>.json` с 100% паритетом ключей.
   * Словарь виджета `WIDGET_TRANSLATIONS` полностью локализован на все 36 локалей.
   * `getWordTranslation(wordObj)` отдаёт точный перевод для выбранного языка (включая слова-когнаты для латинских локалей) без утечки случайных иностранных языков.

---

## 4. Экономия запросов к Firebase / Cloud Firestore (Gate 4)

### Обязательные требования:
1. **TTL-кэширование Лидерборда на 30 минут (`LEADERBOARD_CACHE_TTL = 30 * 60 * 1000`):**
   * При повторном открытии вкладки «Рейтинг» запросы в Firestore блокируются, пока не прошло 30 минут с момента последнего запроса. Это снижает чтение базы в десятки раз.
2. **Дедупликация параллельных запросов сверки (In-Flight Deduplication):**
   * Одновременные вызовы `reconcileWeeklyXpFirestore` и `commitXpDeltaFirestore` объединяются в единый исполняемый промис (`inFlightReconciliation`), предотвращая дублирующие вызовы к серверу.
3. **Дебаунс синхронизации пользователя (Debounce 400 мс):**
   * Вызов `pushUserDataToCloud` дебаунсится через `syncDebounceTimer`, чтобы не бомбардировать Firestore при быстром вводе букв или ответов на карточки.
4. **Атомарные инкременты и серверные метки времени:**
   * Изменение очков и времени выполняется через атомарный серверный инкремент и `setToServerValue: "REQUEST_TIME"` в одном батче `:commit`, избавляя от лишней операции предварительного чтения документа.
5. **Серверное ограничение выборки (`limit: 100`):**
   * Запросы к коллекциям лидерборда строго ограничены первыми 100 позициями, исключая выгрузку всей базы пользователей.
6. **Пакетная синхронизация прогресса блоками раунда (Batching по этапам):**
   * Прогресс по каждому отдельному слову не отправляется в Firestore поштучно. Ответы мгновенно сохраняются локально в `localStorage` и буферизуются в `pendingProgressQueue`.
   * Отправка в облако (`pushUserDataToCloud` / `saveBulkProgressFirestore`) выполняется строго блоками:
     - При завершении полного блока **Карточек** (`cards`);
     - При завершении полного блока **Квиза** (`quiz`);
     - При завершении полного блока **Пар** (`pairs`);
     - При завершении полного блока **Теста** (`input`);
     - По завершении полного раунда обучения либо при сворачивании приложения (`pause` / `visibilitychange`).

---

## 5. Автоматизированные проверки перед релизом

Перед коммитом и сборкой обязательно выполнение:
```bash
# 1. Запуск 55 автотестов качества (включая Gate 1, 2, 3, 4)
npm test

# 2. Валидация XML разметки, манифеста, медиации и безопасности виджета
python scripts/validate_widget.py

# 3. Стандартизированная сборка APK (для тестирования на девайсе)
node scripts/build_android_apk.mjs

# 4. Стандартизированная сборка AAB (для Google Play Console)
node scripts/build_android_aab.mjs
```

---

## 6. Чек-лист проверки качества и полноты локализации (36 локалей + Geo-QA)

Обязательная проверка перед запуском рекламы или релиза на новую страну (по опыту аудита Мексики):

### 6.1 Нативный Android (главный триггер мгновенных удалений)
* [ ] **Ноль кириллицы/хардкода в Java-коде** (`android/app/src/main/java/com/englishbreakfast/app/*.java`):
  * Ежедневные напоминания (`StudyReminderReceiver.java`) — канал, заголовок, текст со словом дня и fallback.
  * Уведомление об обгоне в лиге (`MainActivity.java`) — канал, заголовок и тело уведомления.
  * Фоновый аудиоплеер на экране блокировки (`BackgroundAudioService.java`) — канал, подпись и кнопки «Пауза / Пуск / Следующее».
  * Тост выхода по кнопке «Назад», окно «Поделиться» (`createChooser`), ошибки Google Sign-In (`MainActivity.java`).
  * Стартовые слова, баннер напоминания и пустое состояние виджета (`WidgetDataManager.java`).
* [ ] **Ресурсы `android/app/src/main/res/values*/strings.xml`**:
  * Все обязательные ключи присутствуют в `values`, `values-b+zh+Hans` и всех 35 не-английских `values-<locale>`.
  * Переведены `widget_gold_card_name`, `widget_gold_card_description`, `shortcut_widget_*`.
  * Все XML валидны (экранированы `\'`, `&amp;`, сохранены плейсхолдеры `%1$s`, `%2$s`).
* [ ] **TTS и определение локали (`MainActivity.java`)**:
  * `getSystemLanguage()` корректно отдаёт системную локаль устройства.
  * Для региональных языков (`es`, `pt`) TTS не зашит на европейский акцент (`es-ES` / `pt-PT`) при целевом рынке LatAm / Бразилия.
* [ ] **Актуальность бандла в Android**:
  * Перед сборкой AAB проверить, что `android/app/src/main/assets/public/` синхронизирован с актуальной версией `frontend/`.

### 6.2 Основной веб-интерфейс (`frontend/assets/data/i18n_lang/*.json`)
* [ ] Ровно **36 файлов** по `SUPPORTED_LOCALE_CODES` (без `mt` и `ga`), 0 символов `U+FFFD`.
* [ ] 100% паритет ключей с `en.json` и `ru.json`; нет пустых строк (кроме допустимого `lead_position_end`).
* [ ] В 32 не-кириллических локалях (все, кроме `ru`, `uk`, `bg`, `kk`) — **ноль кириллицы**.
* [ ] Нет «висячих» статических вызовов `t('key')` в `frontend/` (каждый ключ есть в `i18n_lang/*.json`, `i18n.js` или `widgetTranslations.js`).
* [ ] Совпадают плейсхолдеры (`{n}`, `{total}`, `{level}`, `{email}`, `{category}`, `{current}`, `{next}`) с `en.json`.
* [ ] Ограничения в текстах совпадают с кодом (например, минимум **6** символов пароля в `auth_err_password_length` = `password.length < 6`).
* [ ] Все коды ошибок Firebase Auth маппятся на локализованные ключи, а не на общее «Ошибка».
* [ ] Нет хардкода на главном экране (Золотая карточка «Слово дня», подсказки переворота), сплэше, модалках, `alert`/`confirm`, `placeholder`, `title` и `navigator.mediaSession.metadata.album`.

### 6.3 Вторичные и встроенные модули
* [ ] Монетизация, реклама, воронки и правовые документы: `proI18n.js`, `adService.js`, `widgetTranslations.js`, `courseBookI18n.js`, `ReviewFunnelModal.js`, `FairyTaleSurveyModal.js`, `SmartPathModal.js`, `WebPlayStoreFunnelModal.js`, `challengeTranslations.js`, `privacyTranslations.js`, `privacy.html`, `terms.html`.
* [ ] Грамматика, тренажёры и сказки: `grammarUiTranslations.js`, `levelMatrixData.js`, `microRulesData.js`, `tenseConstructionsData.js`, `tenseAuxGuideData.js`, `passiveMatrixData.js`, `prepositionsData.js`, `pronounsData.js`, `conjunctionsData.js`, `irregularVerbsPacksData.js`, `ruleMistakeCardsData.js`, `wordOrderTilesData.js`, `spokenEnglishI18n.js`, `spokenEnglishData.js`, `quizWordsTranslations.js`, `crossLinksMap.js`, `cefrExamBankData.js`, `TimeTrainerView.js`, `NumberAudioTrainerView.js`, `NumbersFolderView.js`, `collectionsService.js`, `confusablePairsData.js`, `lemmaGuard.js`, `storyTranslations.js`, `storyPollTranslations.js`, `MilestoneStoryModal.js`.
* [ ] Новости и игры: `newsI18n.js`, **демо-глоссарии** `getStarterDemoEdition()` в `newsService.js`, `src/games/word-defense/i18n/*`.
* [ ] Региональные правки внесены и в базовую ветку (`es`, `pt`), а не только в `es-mx`/`pt-br`, так как `normalizeLocaleCode` приводит регион к базовому коду.

### 6.4 Словарь (`words.json` / `words_lang/<locale>.json`)
* [ ] 100% покрытие всех 7 500+ слов, 0 символов `U+FFFD`, 0 утечек кириллицы/английского.
* [ ] **Слова-когнаты** для латинских локалей (`LATIN_COGNATE_LOCALES` в `i18n.js`, например `hospital`, `hotel`, `animal`, `pizza`, `chocolate`, `taxi`, `internet`, `video`) возвращают непустой перевод (при сохранении fallback для `en`).
* [ ] Покрытие примечаний (`all_notes` / `notes_<loc>`) соответствует базовому (`ru`).
* [ ] Канонические формы (леммы — Critical Rule #3) проходят `tests/dictionary_lemma_rule.test.mjs`.

### 6.5 Региональная, культурная и UX-адаптация (Geo-QA)
* [ ] **Мексика / LatAm (`es`)**: без `vosotros`, **0 вхождений `coger`**, `Duplicar XP`, `bocina` (не `altavoz`), `calificar` (не `valorar`), `auto`/`carro` (не `coche`), `lentes` (не `gafas`), `laptop` (не `portátil`), `agregar` (не `añadir`), `bandeja de entrada` (не `buzón`).
* [ ] **Бразилия (`pt`)**: `Dobrar XP` (не `Duplicar`), бразильский вариант (`você`, `celular`, `baixar`).
* [ ] **Индия (`hi`)**: естественный хинди (`XP दोगुना करें`), читаемость деванагари.
* [ ] **RTL-локали (`ar`, `fa`, `ur`)**: корректный `dir="rtl"`, прогресс-бары, дроби `3/10` и стрелки.
* [ ] Длинные строки (`de`, `es`, `pt`, `fr`, `el`, `fi`, `tr`) не ломают кнопки, табы, чипы и виджет `4×1`/`4×2`.
* [ ] Инструкции квизов уровня A1 понятны без знания английского.
* [ ] Названия режимов и фич в `google_play_assets/store_listings/<loc>.md` и рекламных креативах совпадают с UI приложения.

### 6.6 Быстрый 5-минутный smoke-тест на Android
1. Переключить системный язык телефона на целевую страну и поставить чистую сборку.
2. Проверить сплэш, главный экран и обе стороны Золотой карточки «Слово дня».
3. Пройти 1 раунд (`Cards → Quiz → Pairs → Test`) и проверить слова-когнаты в словаре.
4. Ввести неверный email и пароль из 4 символов — проверить понятность ошибок.
5. Проверить системную кнопку «Назад», фоновое аудио на экране блокировки, виджет и уведомление.
6. Прогнать `node scripts/build.cjs` и `npm test` (включая `tests/es_mx_localization.test.mjs`).
