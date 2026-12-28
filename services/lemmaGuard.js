// Canonical dictionary form (lemma) guard for English Breakfast.
// Enforces the permanent dictionary rule:
// - No regular plural nouns (only irregular plurals like "men" and plurale tantum like "jeans"/"scissors" are allowed).
// - Verbs must be in bare infinitive form (only 3-form irregular verbs like "go went gone" are allowed).
// - No 3rd-person singular Present Simple verbs (he/she/it: "ensures", "experiences", etc.) or conjugated past-tense verbs.

export const IRREGULAR_PLURALS_ALLOWLIST = new Set([
  'men', 'women', 'children', 'feet', 'teeth', 'mice', 'geese', 'oxen', 'lice', 'dice',
  'people', 'criteria', 'phenomena', 'data', 'media', 'alumni', 'fungi', 'cacti', 'nuclei',
  'analyses', 'crises', 'theses', 'oases', 'diagnoses', 'bases', 'axes', 'indices',
  'matrices', 'vertices', 'appendices', 'curricula', 'syllabi', 'stimuli', 'bacteria',
  'memoranda', 'strata', 'brethren', 'kine'
]);

export const PLURALE_TANTUM_AND_LEXICAL_S_ALLOWLIST = new Set([
  // Inherently plural / pair / collective items & plurale tantum
  'jeans', 'pants', 'trousers', 'underpants', 'shorts', 'leggings', 'tights', 'pajamas',
  'pyjamas', 'boxers', 'briefs', 'scissors', 'pliers', 'tweezers', 'tongs', 'binoculars',
  'goggles', 'glasses', 'sunglasses', 'spectacles', 'eyeglasses', 'headphones', 'earphones',
  'sneakers', 'slippers', 'flippers', 'stairs', 'clothes', 'belongings', 'surroundings',
  'outskirts', 'premises', 'headquarters', 'barracks', 'crossroads', 'means', 'species',
  'series', 'news', 'odds', 'goods', 'savings', 'earnings', 'winnings', 'findings',
  'proceedings', 'contents', 'customs', 'arrears', 'futures', 'assets', 'scales', 'peas',
  'noodles', 'oats', 'grits', 'greens', 'sweets', 'remains', 'ashes', 'embers', 'dregs',
  'smithereens', 'amends', 'congratulations', 'condolences', 'regards', 'greetings',
  'thanks', 'cheers', 'kudos', 'shenanigans', 'manners', 'morals', 'ethics', 'politics',
  'physics', 'mathematics', 'maths', 'economics', 'statistics', 'linguistics', 'athletics',
  'gymnastics', 'aerobics', 'electronics', 'genetics', 'mechanics', 'optics', 'acoustics',
  'dynamics', 'logistics', 'analytics', 'olympics', 'billiards', 'darts', 'dominoes',
  'checkers', 'measles', 'mumps', 'rabies', 'shingles', 'diabetes', 'rickets', 'grandparents',
  // Lexicalized function words, adverbs, pronouns, prepositions, nouns ending in -s
  'as', 'yes', 'us', 'this', 'his', 'its', 'hers', 'ours', 'yours', 'theirs',
  'themselves', 'ourselves', 'yourselves', 'towards', 'afterwards', 'backwards',
  'forwards', 'upwards', 'downwards', 'inwards', 'outwards', 'sideways', 'always',
  'nowadays', 'sometimes', 'besides', 'whereas', 'perhaps', 'upstairs', 'downstairs',
  'indoors', 'outdoors', 'across', 'unless', 'thus', 'plus', 'minus', 'versus', 'vs',
  'times', 'gas', 'bus', 'lens', 'bias', 'chaos', 'canvas', 'atlas', 'christmas',
  'thermos', 'fracas', 'cosmos', 'ethos', 'pathos', 'logos', 'cactus', 'radius',
  'focus', 'bonus', 'status', 'virus', 'campus', 'circus', 'genus', 'lotus', 'mucus',
  'sinus', 'fetus', 'bogus', 'pious', 'alias', 'iris', 'ibis', 'axis', 'basis',
  'crisis', 'oasis', 'thesis', 'analysis', 'synopsis', 'diagnosis', 'metamorphosis',
  'emphasis', 'hypothesis', 'parenthesis', 'synthesis', 'paralysis', 'catalysis',
  'nemesis', 'genesis', 'hubris', 'tennis', 'pelvis', 'mantis', 'trellis', 'chassis',
  'debris', 'corps', 'bourgeois', 'rendezvous', 'alas'
]);

// Unambiguous standalone V2/V3 or conjugated auxiliary forms (excluding noun/adj/infinitive homographs
// such as left, rose, saw, shot, bit, wound, thought, born, done, broken, lost, spoken, written,
// hidden, drunk, stolen, lay, dove, ground, found, felt, bound).
export const STANDALONE_IRREGULAR_PAST_MAP = {
  am: 'be',
  is: 'be',
  are: 'be',
  was: 'be',
  were: 'be',
  been: 'be',
  does: 'do',
  did: 'do',
  has: 'have',
  had: 'have',
  went: 'go',
  gone: 'go',
  goes: 'go',
  befell: 'befall',
  befallen: 'befall',
  took: 'take',
  taken: 'take',
  gave: 'give',
  given: 'give',
  knew: 'know',
  known: 'know',
  came: 'come',
  began: 'begin',
  begun: 'begin',
  wrote: 'write',
  spoke: 'speak',
  chose: 'choose',
  chosen: 'choose',
  drove: 'drive',
  driven: 'drive',
  fell: 'fall',
  fallen: 'fall',
  flew: 'fly',
  flown: 'fly',
  grew: 'grow',
  grown: 'grow',
  swam: 'swim',
  swum: 'swim',
  threw: 'throw',
  thrown: 'throw',
  wore: 'wear',
  worn: 'wear',
  stole: 'steal',
  broke: 'break',
  froze: 'freeze',
  frozen: 'freeze',
  forgave: 'forgive',
  forgiven: 'forgive',
  forgot: 'forget',
  forgotten: 'forget',
  ate: 'eat',
  eaten: 'eat',
  drank: 'drink',
  sang: 'sing',
  sung: 'sing',
  ran: 'run',
  stood: 'stand',
  understood: 'understand',
  brought: 'bring',
  bought: 'buy',
  caught: 'catch',
  taught: 'teach',
  fought: 'fight',
  sought: 'seek',
  held: 'hold',
  kept: 'keep',
  slept: 'sleep',
  swept: 'sweep',
  wept: 'weep',
  crept: 'creep',
  knelt: 'kneel',
  dealt: 'deal',
  meant: 'mean',
  built: 'build',
  sent: 'send',
  spent: 'spend',
  lent: 'lend',
  bent: 'bend',
  burnt: 'burn',
  learnt: 'learn',
  paid: 'pay',
  said: 'say',
  sold: 'sell',
  told: 'tell',
  made: 'make',
  heard: 'hear',
  met: 'meet',
  sat: 'sit',
  won: 'win',
  fed: 'feed',
  led: 'lead',
  bled: 'bleed',
  bred: 'breed',
  fled: 'flee',
  sped: 'speed',
  shook: 'shake',
  shaken: 'shake',
  woke: 'wake',
  woken: 'wake',
  rode: 'ride',
  ridden: 'ride',
  risen: 'rise',
  forbade: 'forbid',
  forbidden: 'forbid',
  forsook: 'forsake',
  forsaken: 'forsake',
  slain: 'slay',
  slew: 'slay',
  strode: 'stride',
  stridden: 'stride',
  swore: 'swear',
  sworn: 'swear',
  tore: 'tear',
  torn: 'tear',
  wove: 'weave',
  woven: 'weave'
};

// Known inflected forms (leaked or removed) mapped to their canonical base form
export const KNOWN_DISALLOWED_INFLECTIONS = {
  // Removed built-in dictionary entries
  shoes: 'shoe',
  socks: 'sock',
  boots: 'boot',
  gloves: 'glove',
  apologies: 'apology',
  expenses: 'expense',
  groceries: 'grocery',
  verbs: 'verb',
  equals: 'equal',
  breathed: 'breathe',
  befell: 'befall',
  eggs: 'egg',
  vehicles: 'vehicle',
  // Leaked Daily News inflections
  experiences: 'experience',
  ensures: 'ensure',
  highlights: 'highlight',
  encourages: 'encourage',
  faces: 'face',
  shuns: 'shun',
  avoids: 'avoid',
  boosts: 'boost',
  empowers: 'empower',
  caused: 'cause',
  announced: 'announce',
  encouraged: 'encourage',
  released: 'release',
  swapped: 'swap',
  recorded: 'record',
  explored: 'explore',
  caterpillars: 'caterpillar',
  suggestions: 'suggestion',
  events: 'event',
  meetups: 'meetup',
  displays: 'display',
  screens: 'screen',
  crops: 'crop',
  applications: 'application',
  opportunities: 'opportunity',
  enterprises: 'enterprise',
  tools: 'tool',
  solutions: 'solution',
  mentions: 'mention',
  computers: 'computer',
  lovers: 'lover',
  stargazers: 'stargazer',
  fans: 'fan',
  assistants: 'assistant',
  appliances: 'appliance',
  commands: 'command',
  devices: 'device',
  accessories: 'accessory',
  astronomers: 'astronomer',
  advisors: 'advisor',
  // Common regular past-tense -ed verb forms (locale-independent guard)
  walked: 'walk',
  played: 'play',
  studied: 'study',
  worked: 'work',
  talked: 'talk',
  helped: 'help',
  looked: 'look',
  asked: 'ask',
  called: 'call',
  tried: 'try',
  needed: 'need',
  wanted: 'want',
  started: 'start',
  stopped: 'stop',
  happened: 'happen',
  decided: 'decide',
  remembered: 'remember',
  believed: 'believe',
  received: 'receive',
  explained: 'explain',
  described: 'describe',
  discovered: 'discover',
  created: 'create',
  achieved: 'achieve',
  entered: 'enter',
  escaped: 'escape',
  followed: 'follow',
  laughed: 'laugh',
  listened: 'listen',
  lived: 'live',
  loved: 'love',
  moved: 'move',
  opened: 'open',
  passed: 'pass',
  pushed: 'push',
  pulled: 'pull',
  reached: 'reach',
  returned: 'return',
  seemed: 'seem',
  showed: 'show',
  smiled: 'smile',
  stayed: 'stay',
  turned: 'turn',
  visited: 'visit',
  waited: 'wait',
  watched: 'watch',
  wished: 'wish'
};

// Common productive inflected plural/3sg suffixes when word is not in allowlists
const INFLECTED_S_SUFFIX_RE = /(ers|ors|ists|ions|ments|ities|ances|ences|ices|ates|izes|ises|ifies|ures|ages|ows|ews|ays|oys|eys|eeps|eeks|eals|eels|ends|ands|inds|onds|unds|ings|ongs|angs|ooks|amps|umps|imps|ants|ents|ints|onts|unts|ards|ords|erds|orts|arts|erts|urts|asks|esks|isks|osks|usks|ects|acts|icts|ucts|pts|fts|sts|sks|sps)$/;

// Uninflected -s endings that are part of the root / adjective / noun / adverb
const NON_INFLECTED_S_ENDING_RE = /(ss|us|is|ous|ics|ness|less|wards|ways|tis)$/;

// Past-tense verb translation cues (Russian / Ukrainian / English)
const PAST_VERB_TRANSLATION_RE = /(^|[,;\s/])(дышал|вдохнул|вздохнул|случилось|постигло|приключилось|вызвала|вызвал|вызвало|объявил|объявила|выпустил|выпустила|поменял|поменяла|зафиксировал|зафиксировали|изучал|изучала|поощрял|поощряла|обеспечил|обеспечила)([,;\s/]|$)/i;

// 3rd-person singular Present Simple Russian translation cues
const VERB_3SG_TRANSLATION_RE = /(^|[,;\s/])(обеспечивает|испытывает|подчеркивает|подчёркивает|поощряет|сталкивается|избегает|сторонится|чуждается|стимулирует|наделяет|равняется|является|делает|идет|идёт|говорит|означает|хранит|заряжается|приносит)([,;\s/]|$)/i;

export const LEMMA_GUARD_I18N = {
  ar: {
    withBase: 'أضف الكلمة بصيغتها الأساسية (المفرد أو المصدر): «{base}» بدلاً من «{word}».',
    generic: 'لا تُضاف صيغ الجمع العادية أو الأفعال المصرفة إلى القاموس. استخدم المفرد أو المصدر.'
  },
  bn: {
    withBase: 'শব্দটি মূল রূপে (একবচন বা infinitive) যোগ করুন: «{word}»-এর পরিবর্তে «{base}»।',
    generic: 'সাধারণ বহুবচন বা ক্রিয়াপদের রূপ পরিবর্তিত ফর্ম অভিধানে যোগ করা হয় না। একবচন বা মূল রূপ ব্যবহার করুন।'
  },
  bg: {
    withBase: 'Добавете думата в основна форма (единствено число или инфинитив): «{base}» вместо «{word}».',
    generic: 'Множествено число (освен неправилни форми) и спрегнати глаголи не се добавят в речника.'
  },
  zh: {
    withBase: '请使用单词的原形（单数名词或动词原形）：用“{base}”代替“{word}”。',
    generic: '词典不收录规则复数形式或第三人称单数/过去式动词，请使用单数或动词原形。'
  },
  hr: {
    withBase: 'Dodajte riječ u osnovnom obliku (jednina ili infinitiv): «{base}» umjesto «{word}».',
    generic: 'Pravilna množina i glagoli u 3. licu jednine ili prošlom vremenu ne dodaju se u rječnik.'
  },
  cs: {
    withBase: 'Přidejte slovo v základním tvaru (jednotné číslo nebo infinitiv): «{base}» místo «{word}».',
    generic: 'Pravidelné množné číslo ani časované tvary sloves se do slovníku nepřidávají.'
  },
  da: {
    withBase: 'Tilføj ordet i grundform (ental eller infinitiv): «{base}» i stedet for «{word}».',
    generic: 'Almindeligt flertal og bøjede udsagnsord (nutid -s / datid) tilføjes ikke til ordbogen.'
  },
  en: {
    withBase: 'Add the base dictionary form (singular or infinitive): "{base}" instead of "{word}".',
    generic: 'Regular plurals and conjugated verbs (3rd-person -s or past tense) are not added to the dictionary.'
  },
  et: {
    withBase: 'Lisage sõna algvormis (ainsus või infinitiiv): «{base}», mitte «{word}».',
    generic: 'Tavalist mitmust ja pööratud tegusõnavorme sõnastikku ei lisata.'
  },
  fi: {
    withBase: 'Lisää sana perusmuodossa (yksikkö tai infinitiivi): «{base}» eikä «{word}».',
    generic: 'Säännöllistä monikkoa tai taivutettuja verbejä ei lisätä sanakirjaan.'
  },
  fr: {
    withBase: 'Ajoutez le mot sous sa forme de base (singulier ou infinitif) : « {base} » au lieu de « {word} ».',
    generic: 'Les pluriels réguliers et les verbes conjugués (3e personne ou passé) ne sont pas ajoutés au dictionnaire.'
  },
  de: {
    withBase: 'Bitte in der Grundform (Singular oder Infinitiv) hinzufügen: „{base}“ statt „{word}“.',
    generic: 'Regelmäßige Pluralformen und konjugierte Verben (3. Person oder Präteritum) werden nicht ins Wörterbuch aufgenommen.'
  },
  el: {
    withBase: 'Προσθέστε τη λέξη στη βασική μορφή (ενικός ή απαρέμφατο): «{base}» αντί για «{word}».',
    generic: 'Ο κανονικός πληθυντικός και τα κλιμένα ρήματα δεν προστίθενται στο λεξικό.'
  },
  hi: {
    withBase: 'शब्द को मूल रूप (एकवचन या क्रिया का मूल रूप) में जोड़ें: "{word}" के बजाय "{base}"।',
    generic: 'नियमित बहुवचन और क्रिया के बदले हुए रूप (Present Simple -s या भूतकाल) शब्दकोश में नहीं जोड़े जाते।'
  },
  hu: {
    withBase: 'Add hozzá a szót alapalakban (egyes szám vagy főnévi igenév): „{base}” a(z) „{word}” helyett.',
    generic: 'A szabályos többes számú és ragozott igealakok nem kerülnek be a szótárba.'
  },
  id: {
    withBase: 'Tambahkan kata dalam bentuk dasar (tunggal atau infinitif): "{base}" sebagai pengganti "{word}".',
    generic: 'Bentuk jamak reguler dan kata kerja berimbuhan (orang ketiga -s atau lampau) tidak ditambahkan ke kamus.'
  },
  it: {
    withBase: 'Aggiungi la parola nella forma base (singolare o infinito): «{base}» invece di «{word}».',
    generic: 'I plurali regolari e i verbi coniugati (3ª persona o passato) non vengono aggiunti al dizionario.'
  },
  ja: {
    withBase: '単語は基本形（単数形・原形）で追加してください：「{word}」ではなく「{base}」。',
    generic: '規則複数形や活用された動詞（三人称単数現在・過去形）は辞書に追加されません。'
  },
  kk: {
    withBase: 'Сөзді негізгі түрінде (жекеше түр немесе тұйық етістік) қосыңыз: «{word}» орнына «{base}».',
    generic: 'Көпше түрдегі сөздер (ережеден тыс түрлерінен басқа) және жіктелген етістіктер сөздікке қосылмайды.'
  },
  ko: {
    withBase: '단어는 기본형(단수형 또는 동사원형)으로 추가하세요: "{word}" 대신 "{base}".',
    generic: '규칙 복수형과 변화된 동사(3인칭 단수 현재·과거형)는 사전에 추가되지 않습니다.'
  },
  lv: {
    withBase: 'Pievienojiet vārdu pamatformā (vienskaitlī vai nenoteiksmē): «{base}», nevis «{word}».',
    generic: 'Parasto daudzskaitli un locītās darbības vārdu formas vārdnīcā nepievieno.'
  },
  lt: {
    withBase: 'Pridėkite žodį pagrindine forma (vienaskaita arba bendratimi): „{base}“ vietoj „{word}“.',
    generic: 'Įprastinė daugiskaita ir asmenuojamos veiksmažodžių formos į žodyną neįtraukiamos.'
  },
  fa: {
    withBase: 'واژه را در شکل پایه (مفرد یا مصدر) اضافه کنید: «{base}» به جای «{word}».',
    generic: 'جمع‌های باقاعده و فعل‌های صرف‌شده (سوم شخص یا گذشته) به واژه‌نامه اضافه نمی‌شوند.'
  },
  pl: {
    withBase: 'Dodaj słowo w formie podstawowej (liczba pojedyncza lub bezokolicznik): „{base}” zamiast „{word}”.',
    generic: 'Regularna liczba mnoga oraz odmienione formy czasowników nie są dodawane do słownika.'
  },
  pt: {
    withBase: 'Adicione a palavra na forma básica (singular ou infinitivo): "{base}" em vez de "{word}".',
    generic: 'Plurais regulares e verbos conjugados (3ª pessoa ou passado) não são adicionados ao dicionário.'
  },
  ro: {
    withBase: 'Adaugă cuvântul la forma de bază (singular sau infinitiv): «{base}» în loc de «{word}».',
    generic: 'Pluralul regulat și verbele conjugate (persoana a III-a sau trecut) nu se adaugă în dicționar.'
  },
  ru: {
    withBase: 'Добавляйте слово в начальной форме (единственное число или инфинитив): «{base}» вместо «{word}».',
    generic: 'Множественное число (кроме неправильных форм) и формы 3-го лица / прошедшего времени в словарь не добавляются.'
  },
  sk: {
    withBase: 'Pridajte slovo v základnom tvare (jednotné číslo alebo neurčitok): «{base}» namiesto «{word}».',
    generic: 'Pravidelné množné číslo ani časované tvary slovies sa do slovníka nepridávajú.'
  },
  sl: {
    withBase: 'Dodajte besedo v osnovni obliki (ednina ali nedoločnik): «{base}» namesto «{word}».',
    generic: 'Pravilna množina in spregati glagoli se ne dodajajo v slovar.'
  },
  es: {
    withBase: 'Agrega la palabra en su forma base (singular o infinitivo): "{base}" en lugar de "{word}".',
    generic: 'No se agregan al diccionario plurales regulares ni verbos conjugados (3.ª persona o pasado).'
  },
  sv: {
    withBase: 'Lägg till ordet i grundform (singular eller infinitiv): ”{base}” i stället för ”{word}”.',
    generic: 'Regelbunden plural och böjda verbformer (presens -s eller dåtid) läggs inte till i ordboken.'
  },
  th: {
    withBase: 'เพิ่มคำในรูปพื้นฐาน (เอกพจน์หรือกริยาช่องพื้นฐาน): "{base}" แทน "{word}"',
    generic: 'คำพหูพจน์ปกติและคำกริยาที่ผันรูป (บุรุษที่ 3 เติม -s หรืออดีตกาล) จะไม่ถูกเพิ่มลงในพจนานุกรม'
  },
  tr: {
    withBase: 'Kelimeyi temel biçimde (tekil veya mastar) ekleyin: "{word}" yerine "{base}".',
    generic: 'Düzenli çoğullar ve çekimli fiiller (3. tekil şahıs -s veya geçmiş zaman) sözlüğe eklenmez.'
  },
  uk: {
    withBase: 'Додавайте слово в початковій формі (однина або інфінітив): «{base}» замість «{word}».',
    generic: 'Множина (крім неправильних форм) та дієслова в 3-й особі однини чи минулому часі до словника не додаються.'
  },
  ur: {
    withBase: 'لفظ کو بنیادی شکل (واحد یا مصدر) میں شامل کریں: "{word}" کے بجائے "{base}"۔',
    generic: 'باقاعدہ جمع اور فعل کی گردان شدہ شکلیں (تیسرا شخص -s یا ماضی) لغت میں شامل نہیں کی جاتیں۔'
  },
  vi: {
    withBase: 'Hãy thêm từ ở dạng cơ bản (số ít hoặc động từ nguyên mẫu): "{base}" thay cho "{word}".',
    generic: 'Danh từ số nhiều có quy tắc và động từ chia ngôi (ngôi thứ 3 số ít hoặc quá khứ) không được thêm vào từ điển.'
  }
};

export function getBaseFormCandidates(rawWord) {
  const w = String(rawWord || '').toLowerCase().trim();
  if (!w || w.includes(' ')) return [];
  const out = [];
  const pushUnique = (cand) => {
    if (cand && cand.length >= 2 && cand !== w && !out.includes(cand)) {
      out.push(cand);
    }
  };

  if (w.endsWith('ies') && w.length > 4) {
    pushUnique(w.slice(0, -3) + 'y');
  }
  if (w.endsWith('ves') && w.length > 4) {
    pushUnique(w.slice(0, -3) + 'f');
    pushUnique(w.slice(0, -3) + 'fe');
  }
  if (w.endsWith('es') && w.length > 3 && /(ses|xes|zes|ches|shes|oes)$/.test(w)) {
    pushUnique(w.slice(0, -2));
  }
  if (w.endsWith('s') && w.length > 2 && !NON_INFLECTED_S_ENDING_RE.test(w)) {
    pushUnique(w.slice(0, -1));
    if (w.endsWith('es') && w.length > 3) {
      pushUnique(w.slice(0, -2));
    }
  }
  if (w.endsWith('ied') && w.length > 4) {
    pushUnique(w.slice(0, -3) + 'y');
  }
  if (w.endsWith('ed') && w.length > 4) {
    pushUnique(w.slice(0, -1));
    pushUnique(w.slice(0, -2));
    const stem = w.slice(0, -2);
    if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
      pushUnique(stem.slice(0, -1));
    }
  }
  return out;
}

function guessRegularSingularOrInfinitive(w) {
  if (w.endsWith('ies') && w.length > 4) return w.slice(0, -3) + 'y';
  if (w.endsWith('ves') && w.length > 4) return w.slice(0, -3) + 'f';
  if (w.endsWith('es') && w.length > 3 && /(ses|xes|zes|ches|shes|oes)$/.test(w)) return w.slice(0, -2);
  if (w.endsWith('s') && w.length > 2) return w.slice(0, -1);
  if (w.endsWith('ied') && w.length > 4) return w.slice(0, -3) + 'y';
  if (w.endsWith('ed') && w.length > 4) return w.slice(0, -2);
  return '';
}

/**
 * Validates whether a word is in canonical dictionary form (singular / bare infinitive,
 * or allowed irregular plural / 3-form irregular verb / multi-word Pattern).
 */
export function validateDictionaryLemma(rawWord, options = {}) {
  const clean = String(rawWord || '')
    .toLowerCase()
    .replace(/[\u00ad\u200b\ufeff]/g, '')
    .trim();

  if (!clean) {
    return { valid: false, normalized: '', reason: 'empty', suggestedBase: '' };
  }

  const tokens = clean.split(/\s+/).filter(Boolean);
  const category = String(options.category || '').trim();
  const translation = String(options.translation || '').trim();
  const knownWordsSet = options.knownWordsSet instanceof Set ? options.knownWordsSet : null;

  // Multi-word phrases (patterns, idioms, phrasal verbs, 3-form irregular verbs) are allowed
  if (tokens.length >= 2) {
    return { valid: true, normalized: clean, reason: null, suggestedBase: '' };
  }

  // Allowlisted irregular plurals ("men", "women", "children", ...) and plurale tantum ("jeans", "scissors", ...)
  if (IRREGULAR_PLURALS_ALLOWLIST.has(clean) || PLURALE_TANTUM_AND_LEXICAL_S_ALLOWLIST.has(clean)) {
    return { valid: true, normalized: clean, reason: null, suggestedBase: '' };
  }

  // 1. Disallow standalone irregular verb past/V2/V3 or conjugated auxiliary forms
  if (Object.prototype.hasOwnProperty.call(STANDALONE_IRREGULAR_PAST_MAP, clean)) {
    return {
      valid: false,
      normalized: clean,
      reason: 'irregular_verb_form',
      suggestedBase: STANDALONE_IRREGULAR_PAST_MAP[clean]
    };
  }

  // 2. Disallow explicitly known regular plurals / 3sg / past-tense inflections
  if (Object.prototype.hasOwnProperty.call(KNOWN_DISALLOWED_INFLECTIONS, clean)) {
    return {
      valid: false,
      normalized: clean,
      reason: 'inflected_form',
      suggestedBase: KNOWN_DISALLOWED_INFLECTIONS[clean]
    };
  }

  // 3. Regular plural / 3rd-person singular Present Simple (-s/-es/-ies/-ves) check
  if (/^[a-z]+s$/.test(clean) && !NON_INFLECTED_S_ENDING_RE.test(clean)) {
    const candidates = getBaseFormCandidates(clean).filter((c) => !c.endsWith('ed'));
    if (knownWordsSet) {
      for (const cand of candidates) {
        if (knownWordsSet.has(cand)) {
          return {
            valid: false,
            normalized: clean,
            reason: 'plural_or_3sg',
            suggestedBase: cand
          };
        }
      }
    }

    if (translation && VERB_3SG_TRANSLATION_RE.test(translation)) {
      return {
        valid: false,
        normalized: clean,
        reason: 'plural_or_3sg',
        suggestedBase: guessRegularSingularOrInfinitive(clean)
      };
    }

    if (INFLECTED_S_SUFFIX_RE.test(clean)) {
      return {
        valid: false,
        normalized: clean,
        reason: 'plural_or_3sg',
        suggestedBase: guessRegularSingularOrInfinitive(clean)
      };
    }
  }

  // 4. Past-tense -ed verb check (allow legitimate standalone adjectives like "tired", "experienced")
  if (/^[a-z]+ed$/.test(clean) && translation && PAST_VERB_TRANSLATION_RE.test(translation)) {
    const edCandidates = getBaseFormCandidates(clean);
    const matchedBase = knownWordsSet ? edCandidates.find((c) => knownWordsSet.has(c)) : '';
    return {
      valid: false,
      normalized: clean,
      reason: 'past_tense_verb',
      suggestedBase: matchedBase || guessRegularSingularOrInfinitive(clean)
    };
  }

  return { valid: true, normalized: clean, reason: null, suggestedBase: '' };
}

/**
 * Normalizes a single tapped/extracted word (e.g. from Daily News) to its canonical
 * dictionary lemma (singular noun or bare infinitive verb) when possible.
 */
export function resolveCanonicalNewsLemma(rawWord, knownWordsSet = null, options = {}) {
  const clean = String(rawWord || '')
    .toLowerCase()
    .replace(/[\u2018\u2019\u02BC\u02BB]/g, "'")
    .replace(/^[^a-z'-]+|[^a-z'-]+$/g, '')
    .trim();
  if (!clean) return '';
  if (clean.includes(' ')) return clean;

  if (knownWordsSet instanceof Set && knownWordsSet.has(clean)) {
    const checkExisting = validateDictionaryLemma(clean, { knownWordsSet, ...options });
    if (checkExisting.valid) return clean;
  }

  if (IRREGULAR_PLURALS_ALLOWLIST.has(clean) || PLURALE_TANTUM_AND_LEXICAL_S_ALLOWLIST.has(clean)) {
    return clean;
  }

  if (Object.prototype.hasOwnProperty.call(STANDALONE_IRREGULAR_PAST_MAP, clean)) {
    return STANDALONE_IRREGULAR_PAST_MAP[clean];
  }

  if (Object.prototype.hasOwnProperty.call(KNOWN_DISALLOWED_INFLECTIONS, clean)) {
    return KNOWN_DISALLOWED_INFLECTIONS[clean];
  }

  if (knownWordsSet instanceof Set) {
    const candidates = getBaseFormCandidates(clean);
    for (const cand of candidates) {
      if (knownWordsSet.has(cand)) return cand;
    }
  }

  const check = validateDictionaryLemma(clean, { knownWordsSet, ...options });
  if (!check.valid && check.suggestedBase) {
    return check.suggestedBase;
  }

  return clean;
}

export function formatLemmaRejectMessage(lang, word, suggestedBase = '') {
  const rawLang = String(lang || 'en').toLowerCase().trim();
  const baseLang = rawLang.split(/[-_]/)[0];
  const entry = LEMMA_GUARD_I18N[rawLang] || LEMMA_GUARD_I18N[baseLang] || LEMMA_GUARD_I18N.en;
  const cleanWord = String(word || '').trim();
  const cleanBase = String(suggestedBase || '').trim();
  if (cleanBase && cleanBase.toLowerCase() !== cleanWord.toLowerCase()) {
    return entry.withBase.replace('{word}', cleanWord).replace('{base}', cleanBase);
  }
  return entry.generic;
}
