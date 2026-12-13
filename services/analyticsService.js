/**
 * Unified Google Analytics 4 / Firebase Analytics Service
 *
 * - Android Native App via AndroidAnalyticsBridge (Firebase Analytics / GA4)
 * - Web / PWA via gtag.js (Measurement ID: G-J1YTNL2LZX, disabled inside Android WebView)
 * - Human-readable Russian grouped screen taxonomy ("Группа: Название экрана")
 */

export const GA4_MEASUREMENT_ID = 'G-J1YTNL2LZX';

export const SCREEN_CATALOG = {
  // Тренировка
  training: { title: 'Тренировка: Главная', group: 'Тренировка' },
  training_hub: { title: 'Тренировка: Главная', group: 'Тренировка' },
  training_cards: { title: 'Тренировка: Карточки', group: 'Тренировка' },
  training_quiz: { title: 'Тренировка: Квиз', group: 'Тренировка' },
  training_pairs: { title: 'Тренировка: Пары слов', group: 'Тренировка' },
  training_blocks: { title: 'Тренировка: Сборка из блоков', group: 'Тренировка' },
  training_word_blocks: { title: 'Тренировка: Сборка из блоков', group: 'Тренировка' },
  training_input: { title: 'Тренировка: Письменный тест', group: 'Тренировка' },
  smart_path: { title: 'Тренировка: Умный маршрут', group: 'Тренировка', isModal: true },

  // Подборки и практика коллекций
  favorites: { title: 'Подборки: Список коллекций', group: 'Подборки' },
  collections_hub: { title: 'Подборки: Список коллекций', group: 'Подборки' },
  collection_cards: { title: 'Подборки: Карточки коллекции', group: 'Подборки' },
  collection_actions_modal: { title: 'Подборки: Меню коллекции', group: 'Подборки', isModal: true },
  modal_add_words: { title: 'Подборки: Добавление слов', group: 'Подборки', isModal: true },
  fav_training_cards: { title: 'Подборки: Тренировка (Карточки)', group: 'Подборки' },
  fav_training_quiz: { title: 'Подборки: Тренировка (Квиз)', group: 'Подборки' },
  fav_training_pairs: { title: 'Подборки: Тренировка (Пары слов)', group: 'Подборки' },
  fav_training_blocks: { title: 'Подборки: Тренировка (Блоки)', group: 'Подборки' },
  fav_training_input: { title: 'Подборки: Тренировка (Тест)', group: 'Подборки' },

  // Грамматика
  grammar_hub: { title: 'Грамматика: Меню разделов', group: 'Грамматика' },
  cefr_level_matrix: { title: 'Грамматика: Матрица уровней CEFR', group: 'Грамматика' },
  modal_level_matrix_nudge: { title: 'Грамматика: Подсказка экзамена CEFR', group: 'Грамматика', isModal: true },
  grammar_microrules: { title: 'Грамматика: Микроправила', group: 'Грамматика' },
  micro_rules: { title: 'Грамматика: Микроправила', group: 'Грамматика' },
  tense_constructions: { title: 'Грамматика: Конструкции времён', group: 'Грамматика' },
  irregular_verbs_packs: { title: 'Грамматика: Неправильные глаголы', group: 'Грамматика' },
  grammar_ref_prepositions: { title: 'Грамматика: Предлоги', group: 'Грамматика' },
  grammar_ref_pronouns: { title: 'Грамматика: Местоимения', group: 'Грамматика' },
  grammar_ref_conjunctions: { title: 'Грамматика: Союзы и связки', group: 'Грамматика' },
  grammar_ref_passive: { title: 'Грамматика: Пассивный залог', group: 'Грамматика' },

  // Чтение и речь
  daily_news: { title: 'Чтение и речь: Новости дня', group: 'Чтение и речь' },
  spoken_english: { title: 'Чтение и речь: Разговорные диалоги', group: 'Чтение и речь' },
  stories_hub: { title: 'Чтение и речь: Библиотека сказок', group: 'Чтение и речь' },
  story_reader_japanese_fairy_tale: { title: 'Чтение и речь: Сказка (Мешок риса)', group: 'Чтение и речь', isModal: true },
  story_reader_my_lord_bag_of_rice: { title: 'Чтение и речь: Сказка (Мешок риса)', group: 'Чтение и речь', isModal: true },
  story_reader_aladdin: { title: 'Чтение и речь: Сказка (Аладдин)', group: 'Чтение и речь', isModal: true },
  story_reader_aladdin_and_the_magic_lamp: { title: 'Чтение и речь: Сказка (Аладдин)', group: 'Чтение и речь', isModal: true },
  story_reader_elves_shoemaker: { title: 'Чтение и речь: Сказка (Эльфы и башмачник)', group: 'Чтение и речь', isModal: true },
  story_reader_elves_and_the_shoemaker: { title: 'Чтение и речь: Сказка (Эльфы и башмачник)', group: 'Чтение и речь', isModal: true },

  // Числа и время
  numbers_hub: { title: 'Числа и время: Папка чисел и дат', group: 'Числа и время' },
  number_audio_cardinals: { title: 'Числа и время: Аудио-тест (Числа)', group: 'Числа и время' },
  number_audio_numbers: { title: 'Числа и время: Аудио-тест (Числа)', group: 'Числа и время' },
  number_audio_ordinals: { title: 'Числа и время: Аудио-тест (Порядковые)', group: 'Числа и время' },
  number_audio_ordinal_numbers: { title: 'Числа и время: Аудио-тест (Порядковые)', group: 'Числа и время' },
  number_audio_days_of_week: { title: 'Числа и время: Аудио-тест (Дни недели)', group: 'Числа и время' },
  number_audio_months: { title: 'Числа и время: Аудио-тест (Месяцы)', group: 'Числа и время' },
  time_trainer_hub: { title: 'Числа и время: Часы (Меню)', group: 'Числа и время' },
  time_trainer_am_hours: { title: 'Числа и время: Часы (Утро AM)', group: 'Числа и время' },
  time_trainer_pm_hours: { title: 'Числа и время: Часы (Вечер PM)', group: 'Числа и время' },
  time_trainer_halves: { title: 'Числа и время: Часы (Половины)', group: 'Числа и время' },
  time_trainer_quarters: { title: 'Числа и время: Часы (Четверти)', group: 'Числа и время' },
  time_trainer_ten_mins: { title: 'Числа и время: Часы (По 10 минут)', group: 'Числа и время' },
  time_trainer_five_mins: { title: 'Числа и время: Часы (По 5 минут)', group: 'Числа и время' },
  time_trainer_exact_mins: { title: 'Числа и время: Часы (Точные минуты)', group: 'Числа и время' },
  time_trainer_minutes: { title: 'Числа и время: Часы (Точные минуты)', group: 'Числа и время' },
  time_trainer_all: { title: 'Числа и время: Часы (Все режимы)', group: 'Числа и время' },
  time_trainer_mixed: { title: 'Числа и время: Часы (Все режимы)', group: 'Числа и время' },
  time_trainer_exam: { title: 'Числа и время: Часы (Экзамен)', group: 'Числа и время' },

  // Игра Word Defense
  games: { title: 'Игра: Word Defense (Меню)', group: 'Игра' },
  word_defense_menu: { title: 'Игра: Word Defense (Меню)', group: 'Игра' },
  word_defense_battle: { title: 'Игра: Word Defense (Бой)', group: 'Игра' },
  word_defense_victory: { title: 'Игра: Word Defense (Победа)', group: 'Игра' },
  word_defense_defeat: { title: 'Игра: Word Defense (Поражение)', group: 'Игра' },

  // Словарь, Турнир, Статистика, Настройки
  dictionary: { title: 'Словарь: Поиск слов', group: 'Словарь' },
  scanner_modal: { title: 'Словарь: Фото-сканер текста', group: 'Словарь', isModal: true },
  leaderboard: { title: 'Турнир: Таблица лидеров', group: 'Турнир' },
  leaderboard_drawer: { title: 'Турнир: Боковая панель лидеров', group: 'Турнир', isModal: true },
  modal_prize_podium: { title: 'Турнир: Подиум победителей', group: 'Турнир', isModal: true },
  modal_top100_congrats: { title: 'Турнир: Поздравление Топ-100', group: 'Турнир', isModal: true },
  modal_challenge: { title: 'Турнир: Видео-челлендж', group: 'Турнир', isModal: true },
  stats: { title: 'Статистика: Прогресс и уровни', group: 'Статистика' },
  settings: { title: 'Настройки: Главная', group: 'Настройки' },
  modal_site_stats: { title: 'Настройки: Аналитика по странам', group: 'Настройки', isModal: true },
  modal_avatar_picker: { title: 'Настройки: Выбор аватара', group: 'Настройки', isModal: true },
  privacy_policy: { title: 'Настройки: Политика конфиденциальности', group: 'Настройки', isModal: true },

  // Магазин, Аккаунт, Виджет, Опросы и Отзывы
  pro_paywall: { title: 'Магазин: Окно покупки PRO', group: 'Магазин', isModal: true },
  course_pdf_modal: { title: 'Магазин: Экспорт курса в PDF', group: 'Магазин', isModal: true },
  auth_modal: { title: 'Аккаунт: Вход и регистрация', group: 'Аккаунт', isModal: true },
  modal_account_manage: { title: 'Аккаунт: Управление профилем', group: 'Аккаунт', isModal: true },
  modal_widget_config: { title: 'Виджет: Настройка на экран', group: 'Виджет', isModal: true },
  modal_widget_install: { title: 'Виджет: Инструкция установки', group: 'Виджет', isModal: true },
  modal_milestone_unlocked: { title: 'Достижения: Открыт новый рассказ', group: 'Достижения', isModal: true },
  modal_share: { title: 'Окно: Поделиться приложением', group: 'Окна', isModal: true },
  modal_web_play_store: { title: 'Веб-воронка: Скачать из Google Play', group: 'Веб-воронка', isModal: true },
  review_funnel_step1: { title: 'Отзыв: Оценка приложения', group: 'Отзыв', isModal: true },
  review_funnel_positive: { title: 'Отзыв: Переход в Google Play (5★)', group: 'Отзыв', isModal: true },
  review_funnel_negative: { title: 'Отзыв: Обратная связь', group: 'Отзыв', isModal: true },
  survey_fairy_tale_q1: { title: 'Опрос: Сказки (Вопрос)', group: 'Опрос', isModal: true },
  survey_fairy_tale_success_positive: { title: 'Опрос: Сказки (Ответ принят)', group: 'Опрос', isModal: true },
  survey_fairy_tale_success_feedback: { title: 'Опрос: Сказки (Комментарий)', group: 'Опрос', isModal: true },
};

export function sanitizeEventName(name) {
  if (!name) return 'unknown_event';
  const cleaned = String(name)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
  if (!cleaned) return 'unknown_event';
  return /^[a-z]/.test(cleaned) ? cleaned : `ev_${cleaned}`.slice(0, 40);
}

export function resolveScreenMeta(screenName, screenClass = '') {
  const raw = String(screenName || '').trim();
  if (!raw) {
    return { title: 'Разделы: Главная', group: 'Разделы', key: 'main', isModal: false };
  }

  // If caller already passed a Russian grouped title ("Группа: Экран"), preserve it cleanly
  if (/[А-Яа-яЁё]/.test(raw)) {
    const colonIdx = raw.indexOf(':');
    const group = colonIdx > 0 ? raw.slice(0, colonIdx).trim() : (screenClass || 'Разделы');
    return {
      title: raw.slice(0, 100),
      group: String(group).slice(0, 100),
      key: sanitizeEventName(screenClass || 'ru_screen'),
      isModal: /modal|окно|опрос|отзыв/i.test(raw) || /modal/i.test(String(screenClass || '')),
    };
  }

  const key = sanitizeEventName(raw);
  const direct = SCREEN_CATALOG[key];
  if (direct) {
    return {
      title: direct.title,
      group: direct.group,
      key,
      isModal: Boolean(direct.isModal),
    };
  }

  // Dynamic patterns: story_reader_milestone_50, story_reader_*, grammar_ref_*, time_trainer_*, number_audio_*, training_*
  const milestoneMatch = /^story_reader_milestone_(\d+)$/.exec(key);
  if (milestoneMatch) {
    return {
      title: `Чтение и речь: Рассказ (${milestoneMatch[1]} слов)`,
      group: 'Чтение и речь',
      key,
      isModal: true,
    };
  }
  if (key.startsWith('story_reader_')) {
    const slug = key.slice('story_reader_'.length).replace(/_/g, ' ');
    return {
      title: `Чтение и речь: История (${slug})`.slice(0, 100),
      group: 'Чтение и речь',
      key,
      isModal: true,
    };
  }
  if (key.startsWith('grammar_ref_')) {
    const refKind = key.slice('grammar_ref_'.length).replace(/_/g, ' ');
    return {
      title: `Грамматика: Справочник (${refKind})`.slice(0, 100),
      group: 'Грамматика',
      key,
      isModal: false,
    };
  }
  if (key.startsWith('time_trainer_')) {
    const mode = key.slice('time_trainer_'.length).replace(/_/g, ' ');
    return {
      title: `Числа и время: Часы (${mode})`.slice(0, 100),
      group: 'Числа и время',
      key,
      isModal: false,
    };
  }
  if (key.startsWith('number_audio_')) {
    const mode = key.slice('number_audio_'.length).replace(/_/g, ' ');
    return {
      title: `Числа и время: Аудио-тест (${mode})`.slice(0, 100),
      group: 'Числа и время',
      key,
      isModal: false,
    };
  }
  if (key.startsWith('training_')) {
    const mode = key.slice('training_'.length).replace(/_/g, ' ');
    return {
      title: `Тренировка: Режим (${mode})`.slice(0, 100),
      group: 'Тренировка',
      key,
      isModal: false,
    };
  }
  if (key.startsWith('word_defense_')) {
    const sub = key.slice('word_defense_'.length).replace(/_/g, ' ');
    return {
      title: `Игра: Word Defense (${sub})`.slice(0, 100),
      group: 'Игра',
      key,
      isModal: false,
    };
  }

  const isModal = key.startsWith('modal_') || /modal/i.test(String(screenClass || ''));
  const groupFallback = isModal ? 'Окна' : 'Разделы';
  return {
    title: `${groupFallback}: ${raw}`.slice(0, 100),
    group: groupFallback,
    key,
    isModal,
  };
}

let _lastScreenTitle = '';
let _lastScreenTime = 0;
let _webGtagInitialized = false;

export function resetLastTrackedScreen() {
  _lastScreenTitle = '';
  _lastScreenTime = 0;
}

function isAndroidNativeContext() {
  if (typeof window === 'undefined') return false;
  if (window.AndroidAnalyticsBridge) return true;
  if (window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform()) {
    return true;
  }
  if (typeof document !== 'undefined' && document.documentElement?.classList?.contains('is-android-app')) {
    return true;
  }
  return false;
}

function ensureWebGtag() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;
  if (isAndroidNativeContext()) return null;
  const proto = window.location?.protocol || '';
  if (proto !== 'https:' && proto !== 'http:') return null;

  if (!_webGtagInitialized) {
    _webGtagInitialized = true;
    window.dataLayer = window.dataLayer || [];
    if (typeof window.gtag !== 'function') {
      window.gtag = function gtag() {
        window.dataLayer.push(arguments);
      };
    }
    window.gtag('js', new Date());
    window.gtag('config', GA4_MEASUREMENT_ID, {
      send_page_view: false,
    });

    if (!document.querySelector('script[data-eb-gtag="1"]')) {
      const s = document.createElement('script');
      s.async = true;
      s.src = `https://www.googletagmanager.com/gtag/js?id=${GA4_MEASUREMENT_ID}`;
      s.setAttribute('data-eb-gtag', '1');
      document.head?.appendChild(s);
    }
  }
  return typeof window.gtag === 'function' ? window.gtag : null;
}

export function trackScreen(screenName, screenClass = 'Screen', params = {}) {
  try {
    const meta = resolveScreenMeta(screenName, screenClass);
    const now = Date.now();

    // Prevent duplicate re-render screen_view spam:
    // - Regular views suppress consecutive identical titles until user navigates to another screen
    // - Modals suppress double-triggers within 1200ms while still recording re-opens later
    if (meta.title === _lastScreenTitle) {
      if (!meta.isModal || (now - _lastScreenTime) < 1200) {
        return;
      }
    }
    _lastScreenTitle = meta.title;
    _lastScreenTime = now;

    if (
      typeof window !== 'undefined' &&
      window.AndroidAnalyticsBridge &&
      typeof window.AndroidAnalyticsBridge.trackScreen === 'function'
    ) {
      window.AndroidAnalyticsBridge.trackScreen(meta.title, meta.group);
      if (params && Object.keys(params).length > 0 && typeof window.AndroidAnalyticsBridge.logEvent === 'function') {
        const eventKey = sanitizeEventName(`screen_${meta.key}`);
        window.AndroidAnalyticsBridge.logEvent(
          eventKey,
          JSON.stringify({ ...params, context: meta.key })
        );
      }
      return;
    }

    const gtag = ensureWebGtag();
    if (gtag) {
      gtag('event', 'page_view', {
        page_title: meta.title,
        page_location: window.location?.href || '',
        content_group: meta.group,
        context: meta.key,
        ...(params || {}),
      });
    }
  } catch (err) {
    console.warn('[Analytics] trackScreen error:', err);
  }
}

export function trackEvent(eventName, params = {}) {
  try {
    const cleanName = sanitizeEventName(eventName);
    if (
      typeof window !== 'undefined' &&
      window.AndroidAnalyticsBridge &&
      typeof window.AndroidAnalyticsBridge.logEvent === 'function'
    ) {
      window.AndroidAnalyticsBridge.logEvent(cleanName, JSON.stringify(params || {}));
      return;
    }

    const gtag = ensureWebGtag();
    if (gtag) {
      gtag('event', cleanName, params || {});
    }
  } catch (err) {
    console.warn('[Analytics] trackEvent error:', err);
  }
}

export function setAnalyticsUserId(userId) {
  try {
    const cleanId = userId ? String(userId).trim() : null;
    if (
      typeof window !== 'undefined' &&
      window.AndroidAnalyticsBridge &&
      typeof window.AndroidAnalyticsBridge.setUserId === 'function'
    ) {
      window.AndroidAnalyticsBridge.setUserId(cleanId || null);
      return;
    }

    const gtag = ensureWebGtag();
    if (gtag) {
      gtag('config', GA4_MEASUREMENT_ID, {
        send_page_view: false,
        user_id: cleanId || undefined,
      });
    }
  } catch (err) {
    console.warn('[Analytics] setUserId error:', err);
  }
}

export function setAnalyticsUserProperty(name, value) {
  try {
    const propName = sanitizeEventName(name).slice(0, 24);
    const propVal = value != null ? String(value) : null;
    if (
      typeof window !== 'undefined' &&
      window.AndroidAnalyticsBridge &&
      typeof window.AndroidAnalyticsBridge.setUserProperty === 'function'
    ) {
      window.AndroidAnalyticsBridge.setUserProperty(propName, propVal);
      return;
    }

    const gtag = ensureWebGtag();
    if (gtag && propName) {
      gtag('set', 'user_properties', { [propName]: propVal });
    }
  } catch (err) {
    console.warn('[Analytics] setUserProperty error:', err);
  }
}

if (typeof window !== 'undefined') {
  const earlyQueue = Array.isArray(window.__ebAnalyticsQueue) ? window.__ebAnalyticsQueue.splice(0) : [];
  window.trackScreen = trackScreen;
  window.trackEvent = trackEvent;
  window.setAnalyticsUserId = setAnalyticsUserId;
  window.setAnalyticsUserProperty = setAnalyticsUserProperty;

  for (const item of earlyQueue) {
    try {
      if (item.type === 'screen') trackScreen(item.args[0], item.args[1], item.args[2]);
      else if (item.type === 'event') trackEvent(item.args[0], item.args[1]);
      else if (item.type === 'userId') setAnalyticsUserId(item.args[0]);
      else if (item.type === 'userProp') setAnalyticsUserProperty(item.args[0], item.args[1]);
    } catch (_) {}
  }
}
