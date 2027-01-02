import { getInterfaceLanguage } from './i18n.js?v=437.0';
import { isProActive, consumeFreeShield, getFreeShieldsLeft } from './proState.js?v=437.0';
/**
 * Google AdMob Integration Service
 * Manages Rewarded Ads, Interstitials, Banners and Shield mechanisms
 * Supports Capacitor Native AdMob with Graceful Web/Offline Fallbacks
 * and automatic fallback to official Google Test Units while ad units are pending review.
 */

// Production AdMob Unit IDs
const MOCK_AD_I18N = {
  "ru": {"shield": "Защита 20 XP", "pack": "Языковой пакет", "download": "Скачивание", "watch": "Просмотр рекламы", "wait": "Вознаграждение будет начислено после окончания таймера:", "sec": "с", "skip": "Пропустить (без награды)", "done": "Награда получена!", "double_xp": "Удвоить XP (+20 XP)", "double_xp_done": "XP удвоено! (+20 XP)", "bonus_xp": "Бонус (+100 XP)", "bonus_xp_done": "Бонус получен! (+100 XP)", "ad_privacy": "Настройки конфиденциальности рекламы"},
  "uk": {"shield": "Захист 20 XP", "pack": "Мовний пакет", "download": "Завантаження", "watch": "Перегляд реклами", "wait": "Винагороду буде нараховано після завершення таймера:", "sec": "с", "skip": "Пропустити (без нагороди)", "done": "Нагороду отримано!", "double_xp": "Подвоїти XP (+20 XP)", "double_xp_done": "XP подвоєно! (+20 XP)", "bonus_xp": "Бонус (+100 XP)", "bonus_xp_done": "Бонус отримано! (+100 XP)", "ad_privacy": "Налаштування конфіденційності реклами"},
  "en": {"shield": "20 XP Shield", "pack": "Language pack", "download": "Download", "watch": "Watch ad", "wait": "Your reward will be granted when the timer ends:", "sec": "s", "skip": "Skip (no reward)", "done": "Reward earned!", "double_xp": "Double XP (+20 XP)", "double_xp_done": "XP Doubled! (+20 XP)", "bonus_xp": "Bonus (+100 XP)", "bonus_xp_done": "Bonus earned! (+100 XP)", "ad_privacy": "Ad privacy settings"},
  "pt": {"shield": "Proteção de 20 XP", "pack": "Pacote de idioma", "download": "Download", "watch": "Assistir ao anúncio", "wait": "A recompensa será concedida quando o cronômetro terminar:", "sec": "s", "skip": "Pular (sem recompensa)", "done": "Recompensa recebida!", "double_xp": "Dobrar XP (+20 XP)", "double_xp_done": "XP dobrado! (+20 XP)", "bonus_xp": "Bônus (+100 XP)", "bonus_xp_done": "Bônus recebido! (+100 XP)", "ad_privacy": "Configurações de privacidade de anúncios"},
  "pt-br": {"shield": "Proteção de 20 XP", "pack": "Pacote de idioma", "download": "Download", "watch": "Assistir ao anúncio", "wait": "A recompensa será concedida quando o cronômetro terminar:", "sec": "s", "skip": "Pular (sem recompensa)", "done": "Recompensa recebida!", "double_xp": "Dobrar XP (+20 XP)", "double_xp_done": "XP dobrado! (+20 XP)", "bonus_xp": "Bônus (+100 XP)", "bonus_xp_done": "Bônus recebido! (+100 XP)", "ad_privacy": "Configurações de privacidade de anúncios"},
  "es": {"shield": "Protección 20 XP", "pack": "Paquete de idioma", "download": "Descarga", "watch": "Ver anuncio", "wait": "Tu recompensa se otorgará al finalizar el temporizador:", "sec": "s", "skip": "Omitir (sin recompensa)", "done": "¡Recompensa obtenida!", "double_xp": "Duplicar XP (+20 XP)", "double_xp_done": "¡XP duplicado! (+20 XP)", "bonus_xp": "Bono (+100 XP)", "bonus_xp_done": "¡Bono obtenido! (+100 XP)", "ad_privacy": "Configuración de privacidad de anuncios"},
  "es-mx": {"shield": "Protección 20 XP", "pack": "Paquete de idioma", "download": "Descarga", "watch": "Ver anuncio", "wait": "Tu recompensa se otorgará al finalizar el temporizador:", "sec": "s", "skip": "Omitir (sin recompensa)", "done": "¡Recompensa obtenida!", "double_xp": "Duplicar XP (+20 XP)", "double_xp_done": "¡XP duplicado! (+20 XP)", "bonus_xp": "Bono (+100 XP)", "bonus_xp_done": "¡Bono obtenido! (+100 XP)", "ad_privacy": "Configuración de privacidad de anuncios"},
  "hi": {"shield": "20 XP शील्ड", "pack": "भाषा पैक", "download": "डाउनलोड", "watch": "विज्ञापन देखें", "wait": "टाइमर समाप्त होने पर आपका पुरस्कार दिया जाएगा:", "sec": "सेकंड", "skip": "छोड़ें (बिना इनाम)", "done": "इनाम प्राप्त हुआ!", "double_xp": "XP दोगुना करें (+20 XP)", "double_xp_done": "XP दोगुना हो गया! (+20 XP)", "bonus_xp": "बोनस (+100 XP)", "bonus_xp_done": "बोनस प्राप्त हुआ! (+100 XP)", "ad_privacy": "विज्ञापन गोपनीयता सेटिंग्स"},
  "de": {"shield": "20 XP Schutz", "pack": "Sprachpaket", "download": "Download", "watch": "Werbung ansehen", "wait": "Deine Belohnung wird nach Ablauf des Timers vergeben:", "sec": "s", "skip": "Überspringen (keine Belohnung)", "done": "Belohnung erhalten!", "double_xp": "XP verdoppeln (+20 XP)", "double_xp_done": "XP verdoppelt! (+20 XP)", "bonus_xp": "Bonus (+100 XP)", "bonus_xp_done": "Bonus erhalten! (+100 XP)", "ad_privacy": "Datenschutzeinstellungen für Werbung"},
  "fr": {"shield": "Bouclier 20 XP", "pack": "Pack de langue", "download": "Téléchargement", "watch": "Regarder la pub", "wait": "Votre récompense sera accordée à la fin du compte à rebours :", "sec": "s", "skip": "Passer (sans récompense)", "done": "Récompense obtenue !", "double_xp": "Doubler les XP (+20 XP)", "double_xp_done": "XP doublés ! (+20 XP)", "bonus_xp": "Bonus (+100 XP)", "bonus_xp_done": "Bonus obtenu ! (+100 XP)", "ad_privacy": "Paramètres de confidentialité des annonces"},
  "it": {"shield": "Scudo 20 XP", "pack": "Pacchetto lingua", "download": "Download", "watch": "Guarda annuncio", "wait": "La ricompensa verrà assegnata al termine del timer:", "sec": "s", "skip": "Salta (senza ricompensa)", "done": "Ricompensa ottenuta!", "double_xp": "Raddoppia XP (+20 XP)", "double_xp_done": "XP raddoppiati! (+20 XP)", "bonus_xp": "Bonus (+100 XP)", "bonus_xp_done": "Bonus ottenuto! (+100 XP)", "ad_privacy": "Impostazioni privacy annunci"},
  "pl": {"shield": "Tarcza 20 XP", "pack": "Pakiet językowy", "download": "Pobieranie", "watch": "Obejrzyj reklamę", "wait": "Nagroda zostanie przyznana po zakończeniu odliczania:", "sec": "s", "skip": "Pomiń (bez nagrody)", "done": "Nagroda zdobyta!", "double_xp": "Podwój XP (+20 XP)", "double_xp_done": "XP podwojone! (+20 XP)", "bonus_xp": "Bonus (+100 XP)", "bonus_xp_done": "Bonus zdobyty! (+100 XP)", "ad_privacy": "Ustawienia prywatności reklam"},
  "tr": {"shield": "20 XP Kalkanı", "pack": "Dil paketi", "download": "İndirme", "watch": "Reklamı izle", "wait": "Ödülünüz zamanlayıcı sona erdiğinde verilecektir:", "sec": "sn", "skip": "Atla (ödülsüz)", "done": "Ödül kazanıldı!", "double_xp": "2 Kat XP Kazan (+20 XP)", "double_xp_done": "XP İkiye Katlandı! (+20 XP)", "bonus_xp": "Bonus (+100 XP)", "bonus_xp_done": "Bonus kazanıldı! (+100 XP)", "ad_privacy": "Reklam gizlilik ayarları"},
  "ro": {"shield": "Scut 20 XP", "pack": "Pachet de limbă", "download": "Descărcare", "watch": "Vizionează reclamă", "wait": "Recompensa va fi acordată la expirarea cronometrului:", "sec": "s", "skip": "Omite (fără recompensă)", "done": "Recompensă obținută!", "double_xp": "Dublează XP (+20 XP)", "double_xp_done": "XP dublat! (+20 XP)", "bonus_xp": "Bonus (+100 XP)", "bonus_xp_done": "Bonus obținut! (+100 XP)", "ad_privacy": "Setări de confidențialitate pentru reclame"},
  "bg": {"shield": "Щит 20 XP", "pack": "Езиков пакет", "download": "Изтегляне", "watch": "Гледане на реклама", "wait": "Наградата ще бъде начислена след изтичане на таймера:", "sec": "сек", "skip": "Пропусни (без награда)", "done": "Наградата е получена!", "double_xp": "Удвои XP (+20 XP)", "double_xp_done": "XP е удвоен! (+20 XP)", "bonus_xp": "Бонус (+100 XP)", "bonus_xp_done": "Бонусът е получен! (+100 XP)", "ad_privacy": "Настройки за поверителност на рекламите"},
  "hu": {"shield": "20 XP Pajzs", "pack": "Nyelvi csomag", "download": "Letöltés", "watch": "Hirdetés megtekintése", "wait": "A jutalom az időzítő lejárta után kerül jóváírásra:", "sec": "mp", "skip": "Kihagyás (jutalom nélkül)", "done": "Jutalom megszerezve!", "double_xp": "XP megduplázása (+20 XP)", "double_xp_done": "XP megduplázva! (+20 XP)", "bonus_xp": "Bónusz (+100 XP)", "bonus_xp_done": "Bónusz megszerezve! (+100 XP)", "ad_privacy": "Hirdetési adatvédelmi beállítások"},
  "el": {"shield": "Ασπίδα 20 XP", "pack": "Πακέτο γλώσσας", "download": "Λήψη", "watch": "Προβολή διαφήμισης", "wait": "Η ανταμοιβή θα δοθεί μετά τη λήξη του χρονομέτρου:", "sec": "δευτ", "skip": "Παράλειψη (χωρίς ανταμοιβή)", "done": "Η ανταμοιβή αποκτήθηκε!", "double_xp": "Διπλασιασμός XP (+20 XP)", "double_xp_done": "Τα XP διπλασιάστηκαν! (+20 XP)", "bonus_xp": "Μπόνους (+100 XP)", "bonus_xp_done": "Το μπόνους αποκτήθηκε! (+100 XP)", "ad_privacy": "Ρυθμίσεις απορρήτου διαφημίσεων"},
  "da": {"shield": "20 XP Skjold", "pack": "Sprogpakke", "download": "Download", "watch": "Se annonce", "wait": "Din belønning gives, når timeren udløber:", "sec": "s", "skip": "Spring over (uden belønning)", "done": "Belønning modtaget!", "double_xp": "Fordobl XP (+20 XP)", "double_xp_done": "XP fordoblet! (+20 XP)", "bonus_xp": "Bonus (+100 XP)", "bonus_xp_done": "Bonus modtaget! (+100 XP)", "ad_privacy": "Indstillinger for annonceprivatliv"},
  "lv": {"shield": "20 XP Vairogs", "pack": "Valodas pakotne", "download": "Lejupielāde", "watch": "Skatīties reklāmu", "wait": "Atlīdzība tiks piešķirta pēc taimera beigām:", "sec": "s", "skip": "Izlaist (bez atlīdzības)", "done": "Atlīdzība saņemta!", "double_xp": "Dubultot XP (+20 XP)", "double_xp_done": "XP dubultots! (+20 XP)", "bonus_xp": "Bonuss (+100 XP)", "bonus_xp_done": "Bonuss saņemts! (+100 XP)", "ad_privacy": "Reklāmu konfidencialitātes iestatījumi"},
  "lt": {"shield": "20 XP Skydas", "pack": "Kalbos paketas", "download": "Atsisiųsti", "watch": "Žiūrėti reklamą", "wait": "Apdovanojimas bus suteiktas pasibaigus laikmačiui:", "sec": "s", "skip": "Praleisti (be apdovanojimo)", "done": "Apdovanojimas gautas!", "double_xp": "Padvigubinti XP (+20 XP)", "double_xp_done": "XP padvigubinta! (+20 XP)", "bonus_xp": "Premija (+100 XP)", "bonus_xp_done": "Premija gauta! (+100 XP)", "ad_privacy": "Reklamos privatumo nustatymai"},
  "sk": {"shield": "20 XP Štít", "pack": "Jazykový balíček", "download": "Stiahnutie", "watch": "Pozrieť reklamu", "wait": "Odmena bude udelená po uplynutí časovača:", "sec": "s", "skip": "Preskočiť (bez odmeny)", "done": "Odmena získaná!", "double_xp": "Zdvojnásobiť XP (+20 XP)", "double_xp_done": "XP zdvojnásobené! (+20 XP)", "bonus_xp": "Bonus (+100 XP)", "bonus_xp_done": "Bonus získaný! (+100 XP)", "ad_privacy": "Nastavenia súkromia reklám"},
  "sl": {"shield": "Ščit 20 XP", "pack": "Jezikovni paket", "download": "Prenos", "watch": "Ogled oglasa", "wait": "Nagrada bo podeljena po izteku časovnika:", "sec": "s", "skip": "Preskoči (brez nagrade)", "done": "Nagrada prejeta!", "double_xp": "Podvoji XP (+20 XP)", "double_xp_done": "XP podvojen! (+20 XP)", "bonus_xp": "Bonus (+100 XP)", "bonus_xp_done": "Bonus prejet! (+100 XP)", "ad_privacy": "Nastavitve zasebnosti oglasov"},
  "fi": {"shield": "20 XP Kilpi", "pack": "Kielipaketti", "download": "Lataus", "watch": "Katso mainos", "wait": "Palkinto myönnetään ajastimen päätyttyä:", "sec": "s", "skip": "Ohita (ilman palkintoa)", "done": "Palkinto ansaittu!", "double_xp": "Tuplaa XP (+20 XP)", "double_xp_done": "XP tuplattu! (+20 XP)", "bonus_xp": "Bonus (+100 XP)", "bonus_xp_done": "Bonus saatu! (+100 XP)", "ad_privacy": "Mainosten tietosuoja-asetukset"},
  "hr": {"shield": "20 XP Štit", "pack": "Jezični paket", "download": "Preuzimanje", "watch": "Pogledaj oglas", "wait": "Nagrada će biti dodijeljena nakon isteka odbrojavanja:", "sec": "s", "skip": "Preskoči (bez nagrade)", "done": "Nagrada osvojena!", "double_xp": "Udvostruči XP (+20 XP)", "double_xp_done": "XP udvostručen! (+20 XP)", "bonus_xp": "Bonus (+100 XP)", "bonus_xp_done": "Bonus osvojen! (+100 XP)", "ad_privacy": "Postavke privatnosti oglasa"},
  "cs": {"shield": "20 XP Štít", "pack": "Jazykový balíček", "download": "Stáhnout", "watch": "Zhlédnout reklamu", "wait": "Odměna bude udělena po vypršení časovače:", "sec": "s", "skip": "Přeskočit (bez odmeny)", "done": "Odměna získána!", "double_xp": "Zdvojnásobit XP (+20 XP)", "double_xp_done": "XP zdvojnásobeno! (+20 XP)", "bonus_xp": "Bonus (+100 XP)", "bonus_xp_done": "Bonus získán! (+100 XP)", "ad_privacy": "Nastavení soukromí reklam"},
  "sv": {"shield": "20 XP Sköld", "pack": "Språkpaket", "download": "Ladda ner", "watch": "Titta på annons", "wait": "Din belöning ges när timern tar slut:", "sec": "s", "skip": "Hoppa över (utan belöning)", "done": "Belöning erhållen!", "double_xp": "Dubbla XP (+20 XP)", "double_xp_done": "XP fördubblat! (+20 XP)", "bonus_xp": "Bonus (+100 XP)", "bonus_xp_done": "Bonus erhållen! (+100 XP)", "ad_privacy": "Sekretessinställningar för annonser"},
  "et": {"shield": "20 XP Kilp", "pack": "Keelepakett", "download": "Laadi alla", "watch": "Vaata reklaami", "wait": "Preemia antakse pärast taimeri lõppemist:", "sec": "s", "skip": "Jäta vahele (ilma preemiata)", "done": "Preemia teenitud!", "double_xp": "Kahekordista XP (+20 XP)", "double_xp_done": "XP kahekordistatud! (+20 XP)", "bonus_xp": "Boonus (+100 XP)", "bonus_xp_done": "Boonus teenitud! (+100 XP)", "ad_privacy": "Reklaamide privaatsusseaded"},
  "ar": {"shield": "درع 20 XP", "pack": "حزمة اللغة", "download": "تنزيل", "watch": "مشاهدة الإعلان", "wait": "ستحصل على المكافأة بعد انتهاء المؤقت:", "sec": "ث", "skip": "تخطي (بدون مكافأة)", "done": "تم الحصول على المكافأة!", "double_xp": "مضاعفة XP (+20 XP)", "double_xp_done": "تمت مضاعفة XP! (+20 XP)", "bonus_xp": "مكافأة (+100 XP)", "bonus_xp_done": "تم الحصول على المكافأة! (+100 XP)", "ad_privacy": "إعدادات خصوصية الإعلانات"},
  "id": {"shield": "Perisai 20 XP", "pack": "Paket bahasa", "download": "Unduh", "watch": "Tonton iklan", "wait": "Hadiah Anda akan diberikan setelah penghitung waktu selesai:", "sec": "dtk", "skip": "Lewati (tanpa hadiah)", "done": "Hadiah didapatkan!", "double_xp": "Gandakan XP (+20 XP)", "double_xp_done": "XP digandakan! (+20 XP)", "bonus_xp": "Bonus (+100 XP)", "bonus_xp_done": "Bonus didapatkan! (+100 XP)", "ad_privacy": "Pengaturan privasi iklan"},
  "vi": {"shield": "Khiên 20 XP", "pack": "Gói ngôn ngữ", "download": "Tải xuống", "watch": "Xem quảng cáo", "wait": "Phần thưởng sẽ được trao sau khi hết giờ:", "sec": "giây", "skip": "Bỏ qua (không có thưởng)", "done": "Đã nhận thưởng!", "double_xp": "Nhân đôi XP (+20 XP)", "double_xp_done": "Đã nhân đôi XP! (+20 XP)", "bonus_xp": "Thưởng (+100 XP)", "bonus_xp_done": "Đã nhận thưởng! (+100 XP)", "ad_privacy": "Cài đặt quyền riêng tư quảng cáo"},
  "th": {"shield": "โล่ 20 XP", "pack": "แพ็กเกจภาษา", "download": "ดาวน์โหลด", "watch": "ดูโฆษณา", "wait": "คุณจะได้รับรางวัลเมื่อตัวจับเวลาสิ้นสุดลง:", "sec": "วินาที", "skip": "ข้าม (ไม่รับรางวัล)", "done": "ได้รับรางวัลแล้ว!", "double_xp": "เพิ่ม XP 2 เท่า (+20 XP)", "double_xp_done": "รับ XP 2 เท่าแล้ว! (+20 XP)", "bonus_xp": "โบนัส (+100 XP)", "bonus_xp_done": "รับโบนัสแล้ว! (+100 XP)", "ad_privacy": "การตั้งค่าความเป็นส่วนตัวของโฆษณา"},
  "ko": {"shield": "20 XP 방패", "pack": "언어 팩", "download": "다운로드", "watch": "광고 시청", "wait": "타이머가 끝나면 보상이 지급됩니다:", "sec": "초", "skip": "건너뛰기 (보상 없음)", "done": "보상 획득!", "double_xp": "XP 2배 받기 (+20 XP)", "double_xp_done": "XP 2배 획득 완료! (+20 XP)", "bonus_xp": "보너스 (+100 XP)", "bonus_xp_done": "보너스 획득 완료! (+100 XP)", "ad_privacy": "광고 개인정보 보호 설정"},
  "ja": {"shield": "20 XP シールド", "pack": "言語パック", "download": "ダウンロード", "watch": "広告を見る", "wait": "タイマー終了後にリワードが付与されます:", "sec": "秒", "skip": "スキップ（報酬なし）", "done": "報酬を獲得しました！", "double_xp": "XPを2倍にする (+20 XP)", "double_xp_done": "XPが2倍になりました！ (+20 XP)", "bonus_xp": "ボーナス (+100 XP)", "bonus_xp_done": "ボーナスを獲得しました！ (+100 XP)", "ad_privacy": "広告のプライバシー設定"},
  "bn": {"shield": "20 XP শিল্ড", "pack": "ভাষা প্যাকেজ", "download": "ডাউনলোড", "watch": "বিজ্ঞাপন দেখুন", "wait": "টাইমার শেষ হলে আপনার পুরস্কার দেওয়া হবে:", "sec": "সেকেন্ড", "skip": "এড়িয়ে যান (পুরস্কার ছাড়া)", "done": "পুরস্কার প্রাপ্ত হয়েছে!", "double_xp": "XP দ্বিগুণ করুন (+20 XP)", "double_xp_done": "XP দ্বিগুণ হয়েছে! (+20 XP)", "bonus_xp": "বোনাস (+100 XP)", "bonus_xp_done": "বোনাস প্রাপ্ত হয়েছে! (+100 XP)", "ad_privacy": "বিজ্ঞাপন গোপনীয়তা সেটিংস"},
  "fa": {"shield": "سپر 20 XP", "pack": "بسته زبان", "download": "دانلود", "watch": "مشاهده تبلیغ", "wait": "جایزه شما پس از پایان تایمر داده می‌شود:", "sec": "ثانیه", "skip": "رد کردن (بدون جایزه)", "done": "جایزه دریافت شد!", "double_xp": "دو برابر کردن XP (+20 XP)", "double_xp_done": "امتیاز XP دو برابر شد! (+20 XP)", "bonus_xp": "پاداش (+100 XP)", "bonus_xp_done": "پاداش دریافت شد! (+100 XP)", "ad_privacy": "تنظیمات حریم خصوصی تبلیغات"},
  "ur": {"shield": "20 XP شیلڈ", "pack": "زبان کا پیک", "download": "ڈاؤن لوڈ", "watch": "اشتہار دیکھیں", "wait": "ٹائمر ختم ہونے کے بعد انعام ملے گا:", "sec": "سیکنڈ", "skip": "چھوڑ دیں (بغیر انعام)", "done": "انعام مل گیا!", "double_xp": "ڈبل XP (+20 XP)", "double_xp_done": "XP ڈبل ہو گیا! (+20 XP)", "bonus_xp": "روزانہ بونس (+100 XP)", "bonus_xp_done": "بونس موصول ہوا! (+100 XP)", "ad_privacy": "اشتہارات کی رازداری کی ترتیبات"},
  "kk": {"shield":"20 XP қорғанысы","pack":"Тіл топтамасы","download":"Жүктелуде","watch":"Жарнама көру","wait":"Сыйақы таймер аяқталғаннан кейін беріледі:","sec":"сек","skip":"Өткізіп жіберу (сыйақысыз)","done":"Сыйақы алынды!","double_xp":"XP екі еселеу (+20 XP)","double_xp_done":"XP екі еселенді! (+20 XP)","bonus_xp":"Бонус (+100 XP)","bonus_xp_done":"Бонус алынды! (+100 XP)","ad_privacy":"Жарнама құпиялылығы параметрлері"},
  "zh": {"shield": "20 XP 护盾", "pack": "语言语音包", "download": "下载", "watch": "观看广告", "wait": "倒计时结束后发放奖励：", "sec": "秒", "skip": "跳过（放弃奖励）", "done": "奖励已领取！", "double_xp": "双倍经验 (+20 XP)", "double_xp_done": "经验已翻倍！(+20 XP)", "bonus_xp": "每日奖励 (+100 XP)", "bonus_xp_done": "奖励已领取！(+100 XP)", "ad_privacy": "广告隐私设置"},
};

function mockAdText(key) {
  let lang = 'en';
  try {
    lang = (getInterfaceLanguage() || 'en').toLowerCase().trim();
  } catch (e) {}

  if (key === 'loading') {
    const loadingMap = {
      ru: "Загрузка", uk: "Завантаження", en: "Loading", de: "Laden",
      es: "Cargando", fr: "Chargement", pl: "Ładowanie", tr: "Yükleniyor",
      it: "Caricamento", ro: "Încărcare", bg: "Зареждане", hu: "Betöltés",
      el: "Φόρτωση", da: "Indlæser", lv: "Ielāde", lt: "Įkeliama",
      pt: "Carregando", sk: "Načítava sa", sl: "Nalaganje", fi: "Ladataan",
      hr: "Učitavanje", cs: "Načítání", sv: "Laddar", et: "Laadimine",
      hi: "लोड हो रहा है", bn: "লোড হচ্ছে", ar: "جارٍ التحميل", fa: "در حال بارگذاری",
      ur: "لوڈ ہو رہا ہے", id: "Memuat", vi: "Đang tải", th: "กำลังโหลด",
      ko: "로딩 중", ja: "読み込み中", zh: "加载中", kk: "Жүктелуде"
    };
    return loadingMap[lang] || loadingMap[lang.split(/[-_]/)[0]] || "Loading";
  }

  const dict = MOCK_AD_I18N[lang] || MOCK_AD_I18N[lang.split(/[-_]/)[0]] || MOCK_AD_I18N.en;
  return (dict && dict[key]) || (MOCK_AD_I18N.en && MOCK_AD_I18N.en[key]) || key;
}
export const AD_CONFIG = {
  APP_ID: 'ca-app-pub-9917058160362744~9932614693',
  UNITS: {
    REWARDED_SHIELD: 'ca-app-pub-9917058160362744/1964468644',
    REWARDED_PACKS: 'ca-app-pub-9917058160362744/5712141963',
    INTERSTITIAL_ROUND: 'ca-app-pub-9917058160362744/8667634483',
    BANNER_FAVORITES: 'ca-app-pub-9917058160362744/5957710665'
  },
  // Official Google AdMob Test Units (always return 100% filled test ads)
  TEST_UNITS: {
    REWARDED_SHIELD: 'ca-app-pub-3940256099942544/5224354917',
    REWARDED_PACKS: 'ca-app-pub-3940256099942544/5224354917',
    INTERSTITIAL_ROUND: 'ca-app-pub-3940256099942544/1033173712',
    BANNER_FAVORITES: 'ca-app-pub-3940256099942544/6300978111'
  }
};

class AdServiceImpl {
  getTodayDateKey() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  canShowHourlyInterstitial() {
    if (this.interstitialsDisabled) {
      return false;
    }
    if (isProActive()) {
      return false;
    }
    if (this.isGracePeriodActive()) {
      return false;
    }
    try {
      if (typeof localStorage === 'undefined') return true;
      const raw = localStorage.getItem('ad_interstitial_last_time');
      if (!raw) return true;
      const lastTime = Number(raw);
      if (!lastTime || isNaN(lastTime)) return true;
      const ONE_HOUR_MS = 60 * 60 * 1000;
      return (Date.now() - lastTime) >= ONE_HOUR_MS;
    } catch (e) {
      return true;
    }
  }

  markHourlyInterstitialShown() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('ad_interstitial_last_time', String(Date.now()));
      }
    } catch (e) {}
  }

  canShowDailyInterstitial() {
    if (this.interstitialsDisabled) {
      return false;
    }
    return this.canShowHourlyInterstitial();
  }

  markDailyInterstitialShown() {
    this.markHourlyInterstitialShown();
  }

  canClaimDailyBonus() {
    try {
      if (typeof localStorage === 'undefined') return true;
      const lastDate = localStorage.getItem('daily_bonus_xp_last_date');
      return lastDate !== this.getTodayDateKey();
    } catch (e) {
      return true;
    }
  }

  getDailyRoundsCompleted() {
    try {
      if (typeof localStorage === 'undefined') return 0;
      const todayKey = this.getTodayDateKey();
      const savedDate = localStorage.getItem('daily_rounds_completed_date');
      if (savedDate !== todayKey) return 0;
      return Math.max(0, parseInt(localStorage.getItem('daily_rounds_completed_count') || '0', 10) || 0);
    } catch (e) {
      return 0;
    }
  }

  recordDailyRoundCompleted() {
    try {
      if (typeof localStorage === 'undefined') return 2;
      const todayKey = this.getTodayDateKey();
      const prevCount = this.getDailyRoundsCompleted();
      const nextCount = prevCount + 1;
      localStorage.setItem('daily_rounds_completed_date', todayKey);
      localStorage.setItem('daily_rounds_completed_count', String(nextCount));
      return nextCount;
    } catch (e) {
      return 2;
    }
  }

  markDailyBonusClaimed() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('daily_bonus_xp_last_date', this.getTodayDateKey());
      }
    } catch (e) {}
  }

  unmarkDailyBonusClaimed() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem('daily_bonus_xp_last_date');
      }
    } catch (e) {}
  }

  async showBonusXpRewardedAd(bonusAmount = 100) {
    return this.showDoubleXpRewardedAd(bonusAmount);
  }

  constructor() {
    this.interstitialsDisabled = true; // Interstitial ads permanently removed from all blocks for all players
    this.initialized = false;
    this.maxShieldsPerRound = Infinity;
    this.shieldsUsedInRound = 0;
    this.isShieldAdPrepared = false;
    this.isInterstitialPrepared = false;
    this.isPreparingInterstitial = false;
    this.isBannerActive = false;
    this.bannerCreated = false;
    this.roundsCompletedSinceLastAd = 0;
    this.minRoundsBetweenInterstitials = 1;
    this.lastInterstitialTime = 0;

    // Production AdMob ads enabled (account approved by Google).
    // Test devices registered in Google console or testingDevices receive test ads safely.
    this.useTestAds = false;

    // Google UMP (GDPR / EEA / UK) consent state
    this.canRequestAds = true;
    this.consentStatus = 'UNKNOWN';
    this.privacyOptionsRequired = false;
    this.useNonPersonalizedAds = false;

    // Bind methods
    this.init = this.init.bind(this);
  }

  _applyConsentInfo(info) {
    if (!info || typeof info !== 'object') return;
    if (typeof info.status === 'string' && info.status) {
      this.consentStatus = info.status;
    }
    if (typeof info.canRequestAds === 'boolean') {
      this.canRequestAds = info.canRequestAds;
    }
    this.privacyOptionsRequired = info.privacyOptionsRequirementStatus === 'REQUIRED';
    // Only force NPA when consent is still REQUIRED or UNKNOWN; when OBTAINED or NOT_REQUIRED,
    // let the SDK honor the user's exact TCF v2.2 preferences stored by UMP.
    this.useNonPersonalizedAds = (this.consentStatus === 'REQUIRED' || this.consentStatus === 'UNKNOWN');
  }

  buildAdRequestOptions(adId, extra = {}) {
    const opts = { adId, ...extra };
    if (this.useNonPersonalizedAds) {
      opts.npa = true;
    }
    return opts;
  }

  isPrivacyOptionsRequired() {
    return Boolean(this.privacyOptionsRequired && this.isNative());
  }

  async showPrivacyOptionsForm() {
    const AdMob = this.getNativeAdMob();
    if (!AdMob || !this.isNative() || typeof AdMob.showPrivacyOptionsForm !== 'function') {
      return false;
    }
    try {
      await AdMob.showPrivacyOptionsForm();
      if (typeof AdMob.requestConsentInfo === 'function') {
        const info = await AdMob.requestConsentInfo();
        this._applyConsentInfo(info);
      }
      return true;
    } catch (err) {
      console.warn('⚠️ AdMob showPrivacyOptionsForm error:', err);
      return false;
    }
  }

  async ensureConsentBeforeAdRequest() {
    await this.ensureInitialized();
    const AdMob = this.getNativeAdMob();
    if (!AdMob || !this.isNative()) return true;
    if (this.canRequestAds === false && typeof AdMob.requestConsentInfo === 'function') {
      try {
        let consentInfo = await AdMob.requestConsentInfo();
        if (
          consentInfo &&
          consentInfo.isConsentFormAvailable &&
          consentInfo.status === 'REQUIRED' &&
          typeof AdMob.showConsentForm === 'function'
        ) {
          const formRes = await AdMob.showConsentForm();
          if (formRes) {
            consentInfo = { ...consentInfo, ...formRes };
          }
        }
        this._applyConsentInfo(consentInfo);
      } catch (err) {
        console.warn('⚠️ AdMob re-check UMP consent failed:', err);
        this.useNonPersonalizedAds = true;
      }
    }
    return this.canRequestAds !== false;
  }

  /**
   * 7-Day Beginner Grace Period (Silent)
   * Suppresses forced interstitial ads for the first 7 days of app usage.
   * Completely silent to the player (no UI notices).
   * Rewarded ads (Double XP, Error Shields, Scanner) remain fully functional.
   * @returns {boolean}
   */
  isGracePeriodActive() {
    try {
      if (typeof localStorage === 'undefined') return false;
      const val = localStorage.getItem('myduo_first_install_time');
      if (val === '0' || val === 'disabled' || val === 'test') return false;
      if (!val) {
        localStorage.setItem('myduo_first_install_time', String(Date.now()));
        return true;
      }
      const installTime = Number(val);
      if (!installTime || isNaN(installTime)) return false;
      const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
      const elapsed = Date.now() - installTime;
      return elapsed >= 0 && elapsed < SEVEN_DAYS_MS;
    } catch (e) {
      return false;
    }
  }

  getNativeAdMob() {
    if (typeof window !== 'undefined' && window.Capacitor && window.Capacitor.Plugins) {
      return window.Capacitor.Plugins.AdMob || null;
    }
    return null;
  }

  isNative() {
    return Boolean(
      typeof window !== 'undefined' &&
      window.Capacitor &&
      typeof window.Capacitor.isNativePlatform === 'function' &&
      window.Capacitor.isNativePlatform()
    );
  }

  getI18nText(key) {
    return mockAdText(key);
  }

  isOnline() {
    return typeof navigator !== 'undefined' ? navigator.onLine !== false : true;
  }

  /**
   * Ensure AdMob SDK + Google UMP (GDPR) consent flow have finished before sending ad requests
   */
  async ensureInitialized() {
    if (this.initialized) return;
    if (this._initPromise) {
      await this._initPromise.catch(() => {});
      return;
    }
    await this.init().catch(() => {});
  }

  /**
   * Initialize Google UMP (GDPR) consent flow and AdMob SDK
   */
  async init() {
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function' && !this._proBannerListenerBound) {
      this._proBannerListenerBound = true;
      window.addEventListener('eb:pro-changed', (ev) => {
        if (ev?.detail?.active) {
          this.hideBottomBanner().catch(() => {});
        }
      });
    }
    if (this.initialized) return;
    if (this._initPromise) return this._initPromise;

    this._initPromise = (async () => {
      const AdMob = this.getNativeAdMob();

      if (AdMob && this.isNative()) {
        try {
          // 1. Google UMP (GDPR / EEA / UK) consent flow MUST run before AdMob requests
          if (typeof AdMob.requestConsentInfo === 'function') {
            try {
              let consentInfo = await AdMob.requestConsentInfo();
              console.log('ℹ️ AdMob UMP consent info:', consentInfo?.status, 'canRequestAds:', consentInfo?.canRequestAds, 'privacyOptions:', consentInfo?.privacyOptionsRequirementStatus);
              if (
                consentInfo &&
                consentInfo.isConsentFormAvailable &&
                consentInfo.status === 'REQUIRED' &&
                typeof AdMob.showConsentForm === 'function'
              ) {
                const formRes = await AdMob.showConsentForm();
                if (formRes) {
                  consentInfo = { ...consentInfo, ...formRes };
                }
                console.log('✅ AdMob UMP consent form completed:', consentInfo?.status, 'canRequestAds:', consentInfo?.canRequestAds);
              }
              this._applyConsentInfo(consentInfo);
            } catch (consentErr) {
              console.warn('⚠️ AdMob UMP consent flow warning (falling back to NPA):', consentErr);
              this.useNonPersonalizedAds = true;
            }
          }

          await AdMob.initialize({
            requestTrackingAuthorization: true,
            testingDevices: [
              'EMULATOR',
              '88fdb90c-2abb-45e2-b323-35336fbe2ddc',
              '88FDB90C-2ABB-45E2-B323-35336FBE2DDC'
            ],
            initializeForTesting: false
          });
          this.initialized = true;
          console.log('✅ Google AdMob initialized on Android');
        } catch (err) {
          console.warn('⚠️ AdMob native init error:', err);
        }
      } else {
        this.initialized = true;
        console.log('ℹ️ AdMob running in Web/Simulator mode');
      }
    })();

    try {
      await this._initPromise;
    } finally {
      if (!this.initialized) {
        this._initPromise = null;
      }
    }
  }

  /**
   * Reset shield counters when starting a new training round
   */
  resetRoundShields() {
    this.shieldsUsedInRound = 0;
    console.log('🛡️ Round shields reset. Unlimited available.');
  }

  /**
   * Get remaining shields in current training round
   */
  getShieldsRemaining() {
    return Infinity;
  }

  /**
   * Check if user can use a shield (has remaining shields and network available)
   */
  canUseShield() {
    return this.isOnline();
  }

  /**
   * Get target ad unit ID based on test / production setting
   */
  getUnitId(type) {
    if (this.useTestAds) {
      return AD_CONFIG.TEST_UNITS[type] || AD_CONFIG.TEST_UNITS.REWARDED_SHIELD;
    }
    return AD_CONFIG.UNITS[type] || '';
  }

  /**
   * Prepare rewarded ad for display (production units only; test units only when this.useTestAds === true)
   */
  async prepareRewarded(unitType = 'REWARDED_SHIELD') {
    const AdMob = this.getNativeAdMob();
    if (!AdMob || !this.isNative() || !this.isOnline()) return false;

    if (!(await this.ensureConsentBeforeAdRequest())) {
      console.warn('⚠️ AdMob rewarded blocked: UMP canRequestAds is false');
      return false;
    }

    const primaryId = this.getUnitId(unitType);
    if (!primaryId) return false;

    try {
      await AdMob.prepareRewardVideoAd(this.buildAdRequestOptions(primaryId));
      if (unitType === 'REWARDED_SHIELD') {
        this.isShieldAdPrepared = true;
      }
      return true;
    } catch (e) {
      if (unitType === 'REWARDED_SHIELD') {
        this.isShieldAdPrepared = false;
      }
      console.warn(`AdMob rewarded unit ${primaryId} unavailable (no fill / region / network):`, e);
      return false;
    }
  }

  /**
   * Prepare rewarded ad with bidirectional unit cascade fallback (REWARDED_SHIELD <-> REWARDED_PACKS)
   */
  async prepareRewardedCascade(primaryUnit = 'REWARDED_SHIELD', fallbackUnit = 'REWARDED_PACKS') {
    let prepared = await this.prepareRewarded(primaryUnit);
    if (!prepared && fallbackUnit && fallbackUnit !== primaryUnit) {
      console.warn(`⚠️ ${primaryUnit} unavailable, cascading to ${fallbackUnit}...`);
      prepared = await this.prepareRewarded(fallbackUnit);
    }
    return prepared;
  }

  /**
   * Preload rewarded video ad for the shield
   */
  async preloadShieldAd() {
    return this.prepareRewarded('REWARDED_SHIELD');
  }

  /**
   * Preload Interstitial Ad in background so it displays with 0ms delay when a round finishes
   */
  async preloadInterstitial() {
    if (this.interstitialsDisabled || !this.canShowDailyInterstitial()) return false;
    if (this.isPreparingInterstitial || this.isInterstitialPrepared) return false;
    const AdMob = this.getNativeAdMob();
    if (!AdMob || !this.isNative() || !this.isOnline()) return false;
    if (!(await this.ensureConsentBeforeAdRequest())) return false;

    const adId = this.getUnitId('INTERSTITIAL_ROUND');
    if (!adId) return false;

    this.isPreparingInterstitial = true;
    try {
      await AdMob.prepareInterstitial(this.buildAdRequestOptions(adId));
      this.isInterstitialPrepared = true;
      console.log('✅ AdMob Interstitial preloaded and ready in memory');
      return true;
    } catch (err) {
      console.warn('⚠️ AdMob Interstitial preload unavailable (no fill / region / network), skipping ad:', err);
      this.isInterstitialPrepared = false;
      return false;
    } finally {
      this.isPreparingInterstitial = false;
    }
  }

  /**
   * Show Rewarded Ad to save 20 XP in Test mode
   * Returns Promise<{ success: boolean, rewardEarned: boolean, isOffline: boolean }>
   */
  /**
   * Show Rewarded Video to grant Double XP on round completion
   * Returns Promise<{ success: boolean, rewardEarned: boolean, isOffline: boolean }>
   */
  async showDoubleXpRewardedAd(bonusAmount = 100) {
    if (typeof window !== 'undefined' && window.trackEvent) {
      window.trackEvent('ad_double_xp_requested', { bonus: bonusAmount });
    }

    if (!this.isOnline()) {
      return { success: false, rewardEarned: false, isOffline: true };
    }

    const AdMob = this.getNativeAdMob();

    if (AdMob && this.isNative()) {
      return new Promise(async (resolve) => {
        let rewardGranted = false;
        let isResolved = false;
        const listeners = [];
        let fallbackTimer = null;

        const cleanup = () => {
          if (fallbackTimer) {
            clearTimeout(fallbackTimer);
            fallbackTimer = null;
          }
          listeners.forEach((sub) => {
            try { if (sub && typeof sub.remove === 'function') sub.remove(); } catch (e) {}
          });
          listeners.length = 0;
        };

        const safeResolve = (result) => {
          if (isResolved) return;
          isResolved = true;
          cleanup();
          resolve(result);
        };

        fallbackTimer = setTimeout(() => {
          console.warn('⚠️ AdMob Double XP timeout (120s), releasing button smoothly');
          safeResolve({ success: false, rewardEarned: false, isOffline: false });
        }, 120000);

        let adStartedPlaying = false;

        try {
          const onReward = () => {
            console.log('🏆 AdMob Double XP reward earned!');
            rewardGranted = true;
            if (typeof window !== 'undefined' && window.trackEvent) {
              window.trackEvent('ad_double_xp_reward_earned', { bonus: bonusAmount });
            }
          };

          const onDismiss = () => {
            setTimeout(() => {
              console.log('📺 AdMob Double XP ad dismissed, reward =', rewardGranted, 'adStarted =', adStartedPlaying);
              this.isShieldAdPrepared = false;
              if (rewardGranted) {
                safeResolve({ success: true, rewardEarned: true, isOffline: false });
              } else {
                safeResolve({ success: false, rewardEarned: false, isOffline: false });
              }
            }, 800);
          };

          const onFailed = (err) => {
            console.warn('❌ AdMob Double XP ad failed or cancelled:', err);
            this.isShieldAdPrepared = false;
            safeResolve({ success: false, rewardEarned: false, isOffline: false });
          };

          listeners.push(await AdMob.addListener('onRewardedVideoAdReward', onReward));
          listeners.push(await AdMob.addListener('onRewarded', onReward));
          listeners.push(await AdMob.addListener('onRewardedVideoAdDismissed', onDismiss));
          listeners.push(await AdMob.addListener('onDismissed', onDismiss));
          listeners.push(await AdMob.addListener('onRewardedVideoAdFailedToShow', onFailed));
          listeners.push(await AdMob.addListener('onFailedToShow', onFailed));
          listeners.push(await AdMob.addListener('onRewardedVideoAdShowed', () => {
            console.log('📺 Double XP rewarded ad started playing');
            adStartedPlaying = true;
          }));
          listeners.push(await AdMob.addListener('showed', () => {
            console.log('📺 Double XP rewarded ad started playing');
            adStartedPlaying = true;
          }));

          if (!this.isShieldAdPrepared) {
            const prepared = await this.prepareRewardedCascade('REWARDED_SHIELD', 'REWARDED_PACKS');
            if (!prepared) {
              console.warn('⚠️ Could not prepare Double XP rewarded ad natively (SHIELD + PACKS)');
              safeResolve({ success: false, rewardEarned: false, isOffline: false });
              return;
            }
          }

          AdMob.showRewardVideoAd()
            .then((res) => {
              console.log('🏆 AdMob Double XP showRewardVideoAd native promise resolved:', res);
              rewardGranted = true;
              this.isShieldAdPrepared = false;
              safeResolve({ success: true, rewardEarned: true, isOffline: false });
            })
            .catch((err) => {
              console.warn('AdMob show error in Double XP:', err);
              onFailed(err);
            });
        } catch (e) {
          console.warn('⚠️ Exception in showDoubleXpRewardedAd:', e);
          safeResolve({ success: false, rewardEarned: false, isOffline: false });
        }
      });
    }

    return this.showWebMockRewardedAd(`⚡ ${mockAdText('double_xp')} (+${bonusAmount} XP)`, false);
  }

  async showShieldRewardedAd() {
    if (typeof window !== 'undefined' && window.trackEvent) {
      window.trackEvent('ad_shield_requested');
    }

    if (isProActive() && consumeFreeShield()) {
      this.shieldsUsedInRound++;
      return {
        success: true,
        rewardEarned: true,
        isOffline: false,
        source: 'pro_free',
        shieldsLeft: getFreeShieldsLeft(),
      };
    }

    if (!this.isOnline()) {
      return { success: false, rewardEarned: false, isOffline: true };
    }

    if (!this.canUseShield()) {
      return { success: false, rewardEarned: false, isOffline: false };
    }

    const AdMob = this.getNativeAdMob();

    // 1. Native Android AdMob Flow
    if (AdMob && this.isNative()) {
      return new Promise(async (resolve) => {
        let rewardGranted = false;
        let isResolved = false;
        const listeners = [];
        let fallbackTimer = null;

        const cleanup = () => {
          if (fallbackTimer) {
            clearTimeout(fallbackTimer);
            fallbackTimer = null;
          }
          listeners.forEach((sub) => {
            try { if (sub && typeof sub.remove === 'function') sub.remove(); } catch (e) {}
          });
          listeners.length = 0;
        };

        const safeResolve = (result) => {
          if (isResolved) return;
          isResolved = true;
          cleanup();
          resolve(result);
        };

        fallbackTimer = setTimeout(() => {
          console.warn('⚠️ AdMob Shield timeout (120s), releasing button smoothly');
          safeResolve({ success: false, rewardEarned: false, isOffline: false });
        }, 120000);

        let adStartedPlaying = false;

        try {
          // Listen to BOTH standard plugin event names to guarantee callback
          const onReward = () => {
            console.log('🏆 AdMob Rewarded video reward earned!');
            rewardGranted = true;
            if (typeof window !== 'undefined' && window.trackEvent) {
              window.trackEvent('ad_shield_reward_earned');
            }
          };

          const onDismiss = () => {
            setTimeout(() => {
              console.log('📺 AdMob Rewarded video dismissed, reward =', rewardGranted, 'adStarted =', adStartedPlaying);
              this.isShieldAdPrepared = false;
              if (rewardGranted) {
                this.shieldsUsedInRound++;
                safeResolve({ success: true, rewardEarned: true, isOffline: false });
              } else {
                safeResolve({ success: false, rewardEarned: false, isOffline: false });
              }
            }, 800);
          };

          const onFailed = (err) => {
            console.warn('❌ AdMob Rewarded video failed to show:', err);
            this.isShieldAdPrepared = false;
            safeResolve({ success: false, rewardEarned: false, isOffline: false });
          };

          // Register across both naming conventions supported by Capacitor AdMob versions
          listeners.push(await AdMob.addListener('onRewardedVideoAdReward', onReward));
          listeners.push(await AdMob.addListener('onRewarded', onReward));
          listeners.push(await AdMob.addListener('onRewardedVideoAdDismissed', onDismiss));
          listeners.push(await AdMob.addListener('onDismissed', onDismiss));
          listeners.push(await AdMob.addListener('onRewardedVideoAdFailedToShow', onFailed));
          listeners.push(await AdMob.addListener('onFailedToShow', onFailed));
          listeners.push(await AdMob.addListener('onRewardedVideoAdShowed', () => {
            console.log('📺 AdMob Shield ad started playing');
            adStartedPlaying = true;
          }));
          listeners.push(await AdMob.addListener('showed', () => {
            console.log('📺 AdMob Shield ad started playing');
            adStartedPlaying = true;
          }));

          // Ensure video is prepared (cascade SHIELD -> PACKS on no-fill)
          if (!this.isShieldAdPrepared) {
            const prepared = await this.prepareRewardedCascade('REWARDED_SHIELD', 'REWARDED_PACKS');
            if (!prepared) {
              safeResolve({ success: false, rewardEarned: false, isOffline: false });
              return;
            }
          }

          AdMob.showRewardVideoAd()
            .then((res) => {
              console.log('🏆 AdMob showRewardVideoAd (shield) native promise resolved:', res);
              rewardGranted = true;
              this.shieldsUsedInRound++;
              this.isShieldAdPrepared = false;
              safeResolve({ success: true, rewardEarned: true, isOffline: false });
            })
            .catch((err) => {
              console.warn('AdMob show error, falling back:', err);
              onFailed(err);
            });
        } catch (err) {
          console.warn('AdMob show exception, falling back:', err);
          safeResolve({ success: false, rewardEarned: false, isOffline: false });
        }
      });
    }

    // 2. Web / Browser Test Simulator Modal
    return this.showWebMockRewardedAd('🛡️ ' + mockAdText('shield'), true);
  }

  /**
   * Show Rewarded Ad to download a language or audio pack
   */
  async showLanguagePackRewardedAd(packTitle = mockAdText('pack')) {
    if (isProActive() && packTitle !== 'PRO 24h') {
      return { success: true, rewardEarned: true, isOffline: false, skippedForPro: true };
    }

    if (typeof window !== 'undefined' && window.trackEvent) {
      window.trackEvent('ad_pack_requested', { pack: packTitle });
    }

    if (!this.isOnline()) {
      return { success: false, rewardEarned: false, isOffline: true };
    }

    const AdMob = this.getNativeAdMob();
    if (AdMob && this.isNative()) {
      return new Promise(async (resolve) => {
        let rewardGranted = false;
        let isResolved = false;
        const listeners = [];
        let fallbackTimer = null;

        const cleanup = () => {
          if (fallbackTimer) {
            clearTimeout(fallbackTimer);
            fallbackTimer = null;
          }
          listeners.forEach((sub) => {
            try { if (sub && typeof sub.remove === 'function') sub.remove(); } catch (e) {}
          });
          listeners.length = 0;
        };

        const safeResolve = (result) => {
          if (isResolved) return;
          isResolved = true;
          cleanup();
          resolve(result);
        };

        fallbackTimer = setTimeout(() => {
          console.warn('⚠️ AdMob Language pack timeout (120s), releasing button smoothly');
          safeResolve({ success: false, rewardEarned: false, isOffline: false });
        }, 120000);

        let adStartedPlaying = false;

        try {
          const onReward = () => {
            console.log('🏆 Language pack reward earned!');
            rewardGranted = true;
            if (typeof window !== 'undefined' && window.trackEvent) {
              window.trackEvent('ad_pack_reward_earned', { pack: packTitle });
            }
          };
          const onDismiss = () => {
            setTimeout(() => {
              console.log('📺 Language pack ad dismissed, reward =', rewardGranted, 'adStarted =', adStartedPlaying);
              this.isShieldAdPrepared = false;
              if (rewardGranted) {
                safeResolve({ success: true, rewardEarned: true, isOffline: false });
              } else {
                safeResolve({ success: false, rewardEarned: false, isOffline: false });
              }
            }, 800);
          };
          const onFailed = (err) => {
            console.warn('❌ Language pack ad failed to show:', err);
            this.isShieldAdPrepared = false;
            safeResolve({ success: false, rewardEarned: false, isOffline: false });
          };

          listeners.push(await AdMob.addListener('onRewardedVideoAdReward', onReward));
          listeners.push(await AdMob.addListener('onRewarded', onReward));
          listeners.push(await AdMob.addListener('onRewardedVideoAdDismissed', onDismiss));
          listeners.push(await AdMob.addListener('onDismissed', onDismiss));
          listeners.push(await AdMob.addListener('onRewardedVideoAdFailedToShow', onFailed));
          listeners.push(await AdMob.addListener('onFailedToShow', onFailed));
          listeners.push(await AdMob.addListener('onRewardedVideoAdShowed', () => {
            console.log('📺 Language pack ad started playing');
            adStartedPlaying = true;
          }));
          listeners.push(await AdMob.addListener('showed', () => {
            console.log('📺 Language pack ad started playing');
            adStartedPlaying = true;
          }));

          this.isShieldAdPrepared = false;
          const prepared = await this.prepareRewardedCascade('REWARDED_PACKS', 'REWARDED_SHIELD');
          if (!prepared) {
            console.warn('⚠️ Could not prepare REWARDED_PACKS or REWARDED_SHIELD ad');
            safeResolve({ success: false, rewardEarned: false, isOffline: false });
            return;
          }

          AdMob.showRewardVideoAd()
            .then((res) => {
              console.log('🏆 Language pack showRewardVideoAd native promise resolved:', res);
              rewardGranted = true;
              this.isShieldAdPrepared = false;
              safeResolve({ success: true, rewardEarned: true, isOffline: false });
            })
            .catch((err) => {
              console.warn('AdMob language pack show error:', err);
              onFailed(err);
            });
        } catch (e) {
          console.warn('⚠️ Exception in showLanguagePackRewardedAd:', e);
          safeResolve({ success: false, rewardEarned: false, isOffline: false });
        }
      });
    }

    return this.showWebMockRewardedAd(`📦 ${mockAdText('download')}: ${packTitle}`, false);
  }

  /**
   * Show high-tier Rewarded Video Ad to unlock story translation
   */
  async showStoryTranslationRewardedAd(storyTitle = 'Story') {
    if (typeof window !== 'undefined' && window.trackEvent) {
      window.trackEvent('ad_story_translation_requested', { story: storyTitle });
    }

    if (!this.isOnline()) {
      return { success: false, rewardEarned: false, isOffline: true };
    }

    const AdMob = this.getNativeAdMob();
    if (AdMob && this.isNative()) {
      return new Promise(async (resolve) => {
        let rewardGranted = false;
        let isResolved = false;
        const listeners = [];
        let fallbackTimer = null;

        const cleanup = () => {
          if (fallbackTimer) {
            clearTimeout(fallbackTimer);
            fallbackTimer = null;
          }
          listeners.forEach((sub) => {
            try { if (sub && typeof sub.remove === 'function') sub.remove(); } catch (e) {}
          });
          listeners.length = 0;
        };

        const safeResolve = (result) => {
          if (isResolved) return;
          isResolved = true;
          cleanup();
          resolve(result);
        };

        fallbackTimer = setTimeout(() => {
          console.warn('⚠️ AdMob story translation timeout (120s), releasing button smoothly');
          safeResolve({ success: false, rewardEarned: false, isOffline: false });
        }, 120000);

        let adStartedPlaying = false;

        try {
          const onReward = () => {
            console.log('🏆 Story translation reward earned!');
            rewardGranted = true;
            if (typeof window !== 'undefined' && window.trackEvent) {
              window.trackEvent('ad_story_translation_reward_earned', { story: storyTitle });
            }
          };
          const onDismiss = () => {
            setTimeout(() => {
              console.log('📺 Story translation ad dismissed, reward =', rewardGranted, 'adStarted =', adStartedPlaying);
              this.isShieldAdPrepared = false;
              if (rewardGranted) {
                safeResolve({ success: true, rewardEarned: true, isOffline: false });
              } else {
                safeResolve({ success: false, rewardEarned: false, isOffline: false });
              }
            }, 800);
          };
          const onFailed = (err) => {
            console.warn('❌ AdMob Story translation ad failed to show:', err);
            this.isShieldAdPrepared = false;
            safeResolve({ success: false, rewardEarned: false, isOffline: false });
          };

          listeners.push(await AdMob.addListener('onRewardedVideoAdReward', onReward));
          listeners.push(await AdMob.addListener('onRewarded', onReward));
          listeners.push(await AdMob.addListener('onRewardedVideoAdDismissed', onDismiss));
          listeners.push(await AdMob.addListener('onDismissed', onDismiss));
          listeners.push(await AdMob.addListener('onRewardedVideoAdFailedToShow', onFailed));
          listeners.push(await AdMob.addListener('onFailedToShow', onFailed));
          listeners.push(await AdMob.addListener('onRewardedVideoAdShowed', () => {
            console.log('📺 Story translation ad started playing');
            adStartedPlaying = true;
          }));
          listeners.push(await AdMob.addListener('showed', () => {
            console.log('📺 Story translation ad started playing');
            adStartedPlaying = true;
          }));

          this.isShieldAdPrepared = false;
          const prepared = await this.prepareRewardedCascade('REWARDED_PACKS', 'REWARDED_SHIELD');
          if (!prepared) {
            safeResolve({ success: false, rewardEarned: false, isOffline: false });
            return;
          }

          AdMob.showRewardVideoAd()
            .then((res) => {
              console.log('🏆 Story translation showRewardVideoAd native promise resolved:', res);
              rewardGranted = true;
              this.isShieldAdPrepared = false;
              safeResolve({ success: true, rewardEarned: true, isOffline: false });
            })
            .catch((err) => {
              console.warn('AdMob story translation show error:', err);
              onFailed(err);
            });
        } catch (e) {
          console.warn('⚠️ Exception in showStoryTranslationRewardedAd:', e);
          safeResolve({ success: false, rewardEarned: false, isOffline: false });
        }
      });
    }

    return this.showWebMockRewardedAd(`🎬 ${storyTitle}`, false);
  }

  /**
   * Show high-tier Rewarded Video Ad (1 rewarded ad) to unlock scanner page translation
   * Uses high-eCPM REWARDED_PACKS with fallback to REWARDED_SHIELD unit and dual listeners.
   */
  async showScannerTranslationRewardedAd() {
    if (typeof window !== 'undefined' && window.trackEvent) {
      window.trackEvent('ad_scanner_translation_requested');
    }

    if (!this.isOnline()) {
      return { success: false, rewardEarned: false, isOffline: true };
    }

    const AdMob = this.getNativeAdMob();
    if (AdMob && this.isNative()) {
      return new Promise(async (resolve) => {
        let rewardGranted = false;
        let isResolved = false;
        const listeners = [];
        let fallbackTimer = null;

        const cleanup = () => {
          if (fallbackTimer) {
            clearTimeout(fallbackTimer);
            fallbackTimer = null;
          }
          listeners.forEach((sub) => {
            try { if (sub && typeof sub.remove === 'function') sub.remove(); } catch (e) {}
          });
          listeners.length = 0;
        };

        const safeResolve = (result) => {
          if (isResolved) return;
          isResolved = true;
          cleanup();
          resolve(result);
        };

        fallbackTimer = setTimeout(() => {
          console.warn('⚠️ AdMob scanner translation ad timeout (120s)');
          safeResolve({ success: false, rewardEarned: false, isOffline: false });
        }, 120000);

        let adStartedPlaying = false;

        try {
          const onReward = () => {
            console.log('🏆 Scanner translation reward earned!');
            rewardGranted = true;
            if (typeof window !== 'undefined' && window.trackEvent) {
              window.trackEvent('ad_scanner_translation_reward');
            }
          };
          const onDismiss = () => {
            setTimeout(() => {
              console.log('📺 Scanner translation ad dismissed, reward =', rewardGranted, 'adStarted =', adStartedPlaying);
              this.isShieldAdPrepared = false;
              if (rewardGranted) {
                safeResolve({ success: true, rewardEarned: true, isOffline: false });
              } else {
                safeResolve({ success: false, rewardEarned: false, isOffline: false });
              }
            }, 800);
          };
          const onFailed = (err) => {
            console.warn('❌ AdMob Scanner translation ad failed to show:', err);
            this.isShieldAdPrepared = false;
            safeResolve({ success: false, rewardEarned: false, isOffline: false });
          };

          listeners.push(await AdMob.addListener('onRewardedVideoAdReward', onReward));
          listeners.push(await AdMob.addListener('onRewarded', onReward));
          listeners.push(await AdMob.addListener('onRewardedVideoAdDismissed', onDismiss));
          listeners.push(await AdMob.addListener('onDismissed', onDismiss));
          listeners.push(await AdMob.addListener('onRewardedVideoAdFailedToShow', onFailed));
          listeners.push(await AdMob.addListener('onFailedToShow', onFailed));
          listeners.push(await AdMob.addListener('onRewardedVideoAdShowed', () => {
            console.log('📺 Scanner translation ad started playing');
            adStartedPlaying = true;
          }));
          listeners.push(await AdMob.addListener('showed', () => {
            console.log('📺 Scanner translation ad started playing');
            adStartedPlaying = true;
          }));

          this.isShieldAdPrepared = false;
          const prepared = await this.prepareRewardedCascade('REWARDED_PACKS', 'REWARDED_SHIELD');
          if (!prepared) {
            safeResolve({ success: false, rewardEarned: false, isOffline: false });
            return;
          }

          AdMob.showRewardVideoAd()
            .then((res) => {
              console.log('🏆 Scanner translation showRewardVideoAd native promise resolved:', res);
              rewardGranted = true;
              this.isShieldAdPrepared = false;
              safeResolve({ success: true, rewardEarned: true, isOffline: false });
            })
            .catch((err) => {
              console.warn('AdMob scanner translation show error:', err);
              onFailed(err);
            });
        } catch (e) {
          console.warn('⚠️ Exception in scanner translation ad:', e);
          safeResolve({ success: false, rewardEarned: false, isOffline: false });
        }
      });
    }

    const mockRes = await this.showWebMockRewardedAd(`🎬 ${mockAdText('pack')}`, false);
    return mockRes;
  }

  /**
   * Show Interstitial Ad at the end of a round
   * Includes frequency capping (at least 2 rounds or 3 minutes)
   * Displays with 0ms delay if preloaded, and queues next preload in background
   */
  async showRoundFinishInterstitial() {
    if (this.interstitialsDisabled || !this.canShowDailyInterstitial()) {
      return false;
    }
    this.roundsCompletedSinceLastAd++;

    if (this.roundsCompletedSinceLastAd < this.minRoundsBetweenInterstitials) {
      console.log(`ℹ️ Interstitial deferred: round ${this.roundsCompletedSinceLastAd}/${this.minRoundsBetweenInterstitials}`);
      return false;
    }

    if (!this.isOnline()) return false;

    const AdMob = this.getNativeAdMob();
    if (AdMob && this.isNative()) {
      try {
        if (!(await this.ensureConsentBeforeAdRequest())) return false;
        const adId = this.getUnitId('INTERSTITIAL_ROUND');
        if (!adId) return false;

        if (!this.isInterstitialPrepared) {
          console.log('⏳ Interstitial not preloaded, preparing now...');
          await AdMob.prepareInterstitial(this.buildAdRequestOptions(adId));
          this.isInterstitialPrepared = true;
        }

        await AdMob.showInterstitial();
        this.isInterstitialPrepared = false;
        this.markDailyInterstitialShown();

        if (typeof window !== 'undefined' && window.trackEvent) {
          window.trackEvent('ad_interstitial_shown');
        }
        this.roundsCompletedSinceLastAd = 0;
        this.lastInterstitialTime = Date.now();
        try {
          if (typeof localStorage !== 'undefined') {
            localStorage.setItem('ad_training_early_exit_last_time', String(Date.now()));
          }
        } catch (e) {}

        // Immediately preload NEXT interstitial in background for next round
        setTimeout(() => {
          this.preloadInterstitial().catch(() => {});
        }, 1500);

        return true;
      } catch (err) {
        console.warn('AdMob interstitial failed to load/show:', err);
        this.isInterstitialPrepared = false;
        setTimeout(() => {
          this.preloadInterstitial().catch(() => {});
        }, 3000);
        return false;
      }
    }

    console.log('ℹ️ [Web Simulator] Round finish interstitial shown');
    this.markDailyInterstitialShown();
    if (typeof window !== 'undefined' && window.trackEvent) {
      window.trackEvent('ad_interstitial_shown');
    }
    this.roundsCompletedSinceLastAd = 0;
    this.lastInterstitialTime = Date.now();
        try {
          if (typeof localStorage !== 'undefined') {
            localStorage.setItem('ad_training_early_exit_last_time', String(Date.now()));
          }
        } catch (e) {}
    return true;
  }

  /**
   * Show Interstitial Ad upon user-initiated exit from Collections & Lists.
   * Smart pacing:
   * 1. 3-minute cooldown (180 seconds) between interstitials.
   * 2. Unlimited daily frequency (no arbitrary daily cap).
   */
  async showCollectionsExitInterstitial() {
    if (this.interstitialsDisabled || !this.canShowDailyInterstitial()) {
      return false;
    }
    if (!this.isOnline()) return false;
    const now = Date.now();
    const STORAGE_KEY_COL_EXIT = 'ad_col_exit_interstitial_stats';

    let stats = { count: 0, date: '', lastShown: 0 };
    try {
      const raw = localStorage.getItem(STORAGE_KEY_COL_EXIT);
      if (raw) stats = JSON.parse(raw);
    } catch (e) {}

    const todayStr = new Date().toISOString().slice(0, 10);
    if (stats.date !== todayStr) {
      stats.count = 0;
      stats.date = todayStr;
    }

    const COOLDOWN_MS = 3 * 60 * 1000;
    if (stats.lastShown && (now - stats.lastShown < COOLDOWN_MS)) {
      const secondsRemaining = Math.ceil((COOLDOWN_MS - (now - stats.lastShown)) / 1000);
      console.log(`ℹ️ Collections exit interstitial skipped: 3-minute cooldown active (${secondsRemaining}s remaining)`);
      return false;
    }

    const AdMob = this.getNativeAdMob();
    if (AdMob && this.isNative()) {
      try {
        if (!(await this.ensureConsentBeforeAdRequest())) return false;
        const adId = this.getUnitId('INTERSTITIAL_ROUND');
        if (!adId) return false;

        if (!this.isInterstitialPrepared) {
          console.log('⏳ Collections exit interstitial not preloaded, preparing now...');
          await AdMob.prepareInterstitial(this.buildAdRequestOptions(adId));
          this.isInterstitialPrepared = true;
        }

        await AdMob.showInterstitial();
        this.isInterstitialPrepared = false;
        this.markDailyInterstitialShown();

        stats.count = (stats.count || 0) + 1;
        stats.lastShown = now;
        stats.date = todayStr;
        try {
          localStorage.setItem(STORAGE_KEY_COL_EXIT, JSON.stringify(stats));
        } catch (e) {}

        this.lastInterstitialTime = now;
        this.roundsCompletedSinceLastAd = 0;

        if (typeof window !== 'undefined' && window.trackEvent) {
          window.trackEvent('ad_interstitial_col_exit_shown', { daily_count: stats.count });
        }

        setTimeout(() => {
          this.preloadInterstitial().catch(() => {});
        }, 1500);

        return true;
      } catch (err) {
        console.warn('AdMob collections exit interstitial failed:', err);
        this.isInterstitialPrepared = false;
        setTimeout(() => {
          this.preloadInterstitial().catch(() => {});
        }, 3000);
        return false;
      }
    }

    console.log('ℹ️ [Web Simulator] Collections exit interstitial shown');
    this.markDailyInterstitialShown();
    stats.count = (stats.count || 0) + 1;
    stats.lastShown = now;
    stats.date = todayStr;
    try {
      localStorage.setItem(STORAGE_KEY_COL_EXIT, JSON.stringify(stats));
    } catch (e) {}
    this.lastInterstitialTime = now;
    if (typeof window !== 'undefined' && window.trackEvent) {
      window.trackEvent('ad_interstitial_col_exit_shown', { daily_count: stats.count });
    }
    return true;
  }

  /**
   * Show Interstitial Ad upon user-initiated early exit from Quiz, Pairs, or Test in a training round.
   * Strict rules:
   * 1. Never for Cards (handled at invocation site).
   * 2. Cooldown of 3 minutes (180 seconds) between early exit interstitials.
   * 3. Unlimited daily frequency (no daily cap).
   */
  async showTrainingEarlyExitInterstitial() {
    if (this.interstitialsDisabled || !this.canShowDailyInterstitial()) {
      return false;
    }
    if (!this.isOnline()) return false;
    const now = Date.now();
    const STORAGE_KEY_EARLY_EXIT = 'ad_training_early_exit_last_time';
    const COOLDOWN_MS = 3 * 60 * 1000; // 3 minutes (180s)

    let lastShown = 0;
    try {
      const stored = localStorage.getItem(STORAGE_KEY_EARLY_EXIT);
      if (stored) lastShown = parseInt(stored, 10) || 0;
    } catch (e) {}

    if (lastShown > 0 && (now - lastShown < COOLDOWN_MS)) {
      const secondsRemaining = Math.ceil((COOLDOWN_MS - (now - lastShown)) / 1000);
      console.log(`ℹ️ Training early exit interstitial skipped: 3-minute cooldown active (${secondsRemaining}s remaining)`);
      return false;
    }

    const AdMob = this.getNativeAdMob();
    if (AdMob && this.isNative()) {
      try {
        if (!(await this.ensureConsentBeforeAdRequest())) return false;
        const adId = this.getUnitId('INTERSTITIAL_ROUND');
        if (!adId) return false;

        if (!this.isInterstitialPrepared) {
          console.log('⏳ Training early exit interstitial not preloaded, preparing now...');
          await AdMob.prepareInterstitial(this.buildAdRequestOptions(adId));
          this.isInterstitialPrepared = true;
        }

        await AdMob.showInterstitial();
        this.isInterstitialPrepared = false;
        this.markDailyInterstitialShown();

        try {
          localStorage.setItem(STORAGE_KEY_EARLY_EXIT, String(now));
        } catch (e) {}
        this.lastInterstitialTime = now;

        if (typeof window !== 'undefined' && window.trackEvent) {
          window.trackEvent('ad_interstitial_early_exit_shown');
        }

        setTimeout(() => {
          this.preloadInterstitial().catch(() => {});
        }, 1500);

        return true;
      } catch (err) {
        console.warn('AdMob early exit interstitial failed to load/show:', err);
        this.isInterstitialPrepared = false;
        setTimeout(() => {
          this.preloadInterstitial().catch(() => {});
        }, 3000);
        return false;
      }
    }

    console.log('ℹ️ [Web Simulator] Training early exit interstitial shown');
    this.markDailyInterstitialShown();
    try {
      localStorage.setItem(STORAGE_KEY_EARLY_EXIT, String(now));
    } catch (e) {}
    this.lastInterstitialTime = now;
    if (typeof window !== 'undefined' && window.trackEvent) {
      window.trackEvent('ad_interstitial_early_exit_shown');
    }
    return true;
  }

  /**
   * Show Interstitial Ad upon user-initiated transition between training and other tabs/screens.
   * Protected with a 60-second cooldown so it never spams or causes accidental clicks.
   */
  async showTransitionInterstitial(minCooldownSeconds = 60) {
    if (this.interstitialsDisabled || !this.canShowDailyInterstitial()) {
      return false;
    }
    if (!this.isOnline()) return false;
    const now = Date.now();
    if (this.lastInterstitialTime && (now - this.lastInterstitialTime < minCooldownSeconds * 1000)) {
      console.log(`ℹ️ Transition interstitial skipped: only ${Math.round((now - this.lastInterstitialTime)/1000)}s since last ad (cooldown: ${minCooldownSeconds}s)`);
      return false;
    }

    const AdMob = this.getNativeAdMob();
    if (AdMob && this.isNative()) {
      try {
        if (!(await this.ensureConsentBeforeAdRequest())) return false;
        const adId = this.getUnitId('INTERSTITIAL_ROUND');
        if (!adId) return false;

        if (!this.isInterstitialPrepared) {
          console.log('⏳ Transition interstitial not preloaded, preparing now...');
          await AdMob.prepareInterstitial(this.buildAdRequestOptions(adId));
          this.isInterstitialPrepared = true;
        }

        await AdMob.showInterstitial();
        this.isInterstitialPrepared = false;
        this.markDailyInterstitialShown();

        if (typeof window !== 'undefined' && window.trackEvent) {
          window.trackEvent('ad_interstitial_transition_shown');
        }
        this.lastInterstitialTime = Date.now();
        try {
          if (typeof localStorage !== 'undefined') {
            localStorage.setItem('ad_training_early_exit_last_time', String(Date.now()));
          }
        } catch (e) {}
        this.roundsCompletedSinceLastAd = 0;

        // Preload next interstitial in background
        setTimeout(() => {
          this.preloadInterstitial().catch(() => {});
        }, 1500);

        return true;
      } catch (err) {
        console.warn('AdMob transition interstitial failed:', err);
        this.isInterstitialPrepared = false;
        setTimeout(() => {
          this.preloadInterstitial().catch(() => {});
        }, 3000);
        return false;
      }
    }

    console.log('ℹ️ [Web Simulator] Transition interstitial shown');
    this.markDailyInterstitialShown();
    if (typeof window !== 'undefined' && window.trackEvent) {
      window.trackEvent('ad_interstitial_transition_shown');
    }
    this.lastInterstitialTime = Date.now();
        try {
          if (typeof localStorage !== 'undefined') {
            localStorage.setItem('ad_training_early_exit_last_time', String(Date.now()));
          }
        } catch (e) {}
    this.roundsCompletedSinceLastAd = 0;
    return true;
  }

  /**
   * Preload Interstitial Ad for pagination transitions (free tier only)
   */
  async preloadPaginationInterstitial() {
    if (isProActive() || !this.isOnline()) return false;
    if (this.isPreparingInterstitial || this.isInterstitialPrepared) return false;
    const AdMob = this.getNativeAdMob();
    if (!AdMob || !this.isNative()) return false;
    if (!(await this.ensureConsentBeforeAdRequest())) return false;
    const adId = this.getUnitId('INTERSTITIAL_ROUND');
    if (!adId) return false;

    this.isPreparingInterstitial = true;
    try {
      await AdMob.prepareInterstitial(this.buildAdRequestOptions(adId));
      this.isInterstitialPrepared = true;
      console.log('✅ AdMob Pagination Interstitial preloaded');
      return true;
    } catch (err) {
      console.warn('⚠️ AdMob Pagination Interstitial preload unavailable:', err);
      this.isInterstitialPrepared = false;
      return false;
    } finally {
      this.isPreparingInterstitial = false;
    }
  }

  /**
   * Check whether a pagination interstitial was already shown once for (context, pageKey).
   */
  hasShownPaginationAd(context, pageKey) {
    if (pageKey === null || pageKey === undefined) return false;
    try {
      if (typeof localStorage === 'undefined') return false;
      const raw = localStorage.getItem('myduo_ad_shown_pages_v1');
      if (!raw) return false;
      const list = JSON.parse(raw);
      return Array.isArray(list) && list.includes(`${context}::${pageKey}`);
    } catch (_) {
      return false;
    }
  }

  /**
   * Mark (context, pageKey) as having already shown its one-time pagination interstitial.
   */
  markPaginationAdShown(context, pageKey) {
    if (pageKey === null || pageKey === undefined) return;
    try {
      if (typeof localStorage === 'undefined') return;
      const key = `${context}::${pageKey}`;
      const raw = localStorage.getItem('myduo_ad_shown_pages_v1');
      const list = raw ? JSON.parse(raw) : [];
      const set = new Set(Array.isArray(list) ? list : []);
      set.add(key);
      localStorage.setItem('myduo_ad_shown_pages_v1', JSON.stringify(Array.from(set)));
    } catch (_) {}
  }

  /**
   * Returns true if clicking (context, pageKey) will trigger a one-time pagination interstitial.
   * Always false for PRO users, page 1, or pages that have already shown their ad.
   */
  willShowPaginationAd(context, pageKey) {
    if (isProActive()) return false;
    if (pageKey === null || pageKey === undefined) return false;
    if (Number(pageKey) === 1) return false;
    return !this.hasShownPaginationAd(context, pageKey);
  }

  /**
   * Show Interstitial Ad on pagination page change for Free-tier users.
   * When pageKey is provided, shows at most ONCE per (context, pageKey) and skips page 1.
   * Bypassed completely for PRO users and never blocks navigation on ad error / offline.
   */
  async showPaginationInterstitial(context = 'pagination', pageKey = null) {
    if (isProActive()) return false;
    if (!this.isOnline()) return false;
    if (this._isShowingPaginationInterstitial) return false;

    if (pageKey !== null && pageKey !== undefined) {
      if (Number(pageKey) === 1) return false;
      if (this.hasShownPaginationAd(context, pageKey)) return false;
    }

    this._isShowingPaginationInterstitial = true;
    try {
      const AdMob = this.getNativeAdMob();
      if (AdMob && this.isNative()) {
        try {
          if (!(await this.ensureConsentBeforeAdRequest())) return false;
          const adId = this.getUnitId('INTERSTITIAL_ROUND');
          if (!adId) return false;

          if (!this.isInterstitialPrepared) {
            await AdMob.prepareInterstitial(this.buildAdRequestOptions(adId));
            this.isInterstitialPrepared = true;
          }

          await AdMob.showInterstitial();
          this.isInterstitialPrepared = false;
          this.lastInterstitialTime = Date.now();
          if (pageKey !== null && pageKey !== undefined) {
            this.markPaginationAdShown(context, pageKey);
          }

          if (typeof window !== 'undefined' && window.trackEvent) {
            window.trackEvent('ad_interstitial_pagination_shown', { context, page: pageKey ?? undefined });
          }

          return true;
        } catch (err) {
          console.warn('AdMob pagination interstitial failed to load/show:', err);
          this.isInterstitialPrepared = false;
          return false;
        }
      }

      console.log(`ℹ️ [Web Simulator] Pagination interstitial shown (${context}${pageKey != null ? ` p.${pageKey}` : ''})`);
      this.lastInterstitialTime = Date.now();
      if (pageKey !== null && pageKey !== undefined) {
        this.markPaginationAdShown(context, pageKey);
      }
      if (typeof window !== 'undefined' && window.trackEvent) {
        window.trackEvent('ad_interstitial_pagination_shown', { context, page: pageKey ?? undefined });
      }
      return true;
    } finally {
      this._isShowingPaginationInterstitial = false;
    }
  }

  /**
   * Show Bottom Banner (Stats & Leaderboard)
   */
  async showBottomBanner() {
    if (isProActive()) {
      await this.hideBottomBanner().catch(() => {});
      return;
    }
    if (this.isBannerActive || !this.isOnline()) return;
    const AdMob = this.getNativeAdMob();

    if (AdMob && this.isNative()) {
      try {
        if (!(await this.ensureConsentBeforeAdRequest())) return;
        const adId = this.getUnitId('BANNER_FAVORITES');
        if (!adId) return;
        await AdMob.showBanner(
          this.buildAdRequestOptions(adId, {
            adSize: 'ADAPTIVE_BANNER',
            position: 'BOTTOM_CENTER',
            margin: 0
          })
        );
        this.bannerCreated = true;
        this.isBannerActive = true;
      } catch (e) {
        console.warn('AdMob banner error:', e);
      }
    } else {
      this.renderWebBannerPlaceholder(true);
      this.isBannerActive = true;
    }
  }

  /**
   * Hide Bottom Banner (cleanly removes view so re-entry creates a fresh banner)
   */
  async hideBottomBanner() {
    if (!this.isBannerActive && !this.bannerCreated) return;
    const AdMob = this.getNativeAdMob();

    if (AdMob && this.isNative()) {
      try {
        await AdMob.removeBanner();
      } catch (e) {
        try { await AdMob.hideBanner(); } catch (_) {}
      }
    } else {
      this.renderWebBannerPlaceholder(false);
    }
    this.bannerCreated = false;
    this.isBannerActive = false;
  }

  // Compatibility aliases
  async showFavoritesBanner() { return this.showBottomBanner(); }
  async hideFavoritesBanner() { return this.hideBottomBanner(); }

  /**
   * Web Mock Rewarded Ad Modal (for local browser testing and dev preview)
   */
  showWebMockRewardedAd(title = mockAdText('watch'), isShield = false) {
    if (typeof document === 'undefined') {
      return Promise.resolve({ success: true, rewardEarned: true, isOffline: false });
    }
    return new Promise((resolve) => {
      const existing = document.getElementById('admob-mock-modal');
      if (existing) existing.remove();

      let timeLeft = 5;
      const modal = document.createElement('div');
      modal.id = 'admob-mock-modal';
      modal.style.cssText = `
        position: fixed;
        inset: 0;
        z-index: 999999;
        background: rgba(0, 0, 0, 0.92);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        color: #fff;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        padding: 24px;
        box-sizing: border-box;
      `;

      modal.innerHTML = `
        <div style="background: #1e293b; border: 1px solid #334155; border-radius: 16px; padding: 28px 24px; max-width: 360px; width: 100%; text-align: center; box-shadow: 0 20px 40px rgba(0,0,0,0.5);">
          <div style="display: inline-block; background: #e65100; color: #fff; font-size: 11px; font-weight: 800; padding: 3px 10px; border-radius: 20px; letter-spacing: 0.5px; margin-bottom: 16px;">
            GOOGLE ADMOB PREVIEW
          </div>
          <div style="font-size: 22px; font-weight: 800; margin-bottom: 8px;">${title}</div>
          <p style="font-size: 14px; color: #94a3b8; margin: 0 0 20px 0;">
            ${mockAdText('wait')}
          </p>
          <div id="mock-ad-timer" style="font-size: 42px; font-weight: 900; color: #f59e0b; margin-bottom: 20px; font-variant-numeric: tabular-nums;">
            ${timeLeft}${mockAdText('sec')}
          </div>
          <div style="background: #334155; height: 6px; border-radius: 3px; overflow: hidden; margin-bottom: 24px;">
            <div id="mock-ad-progress" style="background: #f59e0b; height: 100%; width: 0%; transition: width 1s linear;"></div>
          </div>
          <button id="mock-ad-close-btn" style="background: transparent; border: 1px solid #475569; color: #94a3b8; padding: 8px 16px; border-radius: 8px; font-size: 13px; cursor: pointer; display: none;">
            ${mockAdText('skip')}
          </button>
        </div>
      `;

      document.body.appendChild(modal);

      const timerEl = modal.querySelector('#mock-ad-timer');
      const progressEl = modal.querySelector('#mock-ad-progress');
      const closeBtn = modal.querySelector('#mock-ad-close-btn');

      const interval = setInterval(() => {
        timeLeft--;
        if (progressEl) progressEl.style.width = `${((5 - timeLeft) / 5) * 100}%`;
        if (timerEl) timerEl.textContent = `${timeLeft}${mockAdText('sec')}`;

        if (timeLeft <= 0) {
          clearInterval(interval);
          if (timerEl) {
            timerEl.textContent = '✓ ' + mockAdText('done');
            timerEl.style.color = '#22c55e';
            timerEl.style.fontSize = '24px';
          }
          setTimeout(() => {
            modal.remove();
            if (isShield) {
              this.shieldsUsedInRound++;
            }
            resolve({ success: true, rewardEarned: true, isOffline: false });
          }, 600);
        }
      }, 1000);

      closeBtn.addEventListener('click', () => {
        clearInterval(interval);
        modal.remove();
        resolve({ success: false, rewardEarned: false, isOffline: false });
      });
    });
  }

  /**
   * Renders unobtrusive banner placeholder in web mode
   */
  renderWebBannerPlaceholder(show) {
    const existing = document.getElementById('web-admob-banner');
    if (!show) {
      if (existing) existing.remove();
      return;
    }
    if (existing) return;

    const banner = document.createElement('div');
    banner.id = 'web-admob-banner';
    banner.style.cssText = `
      position: fixed;
      bottom: 0;
      left: 0;
      right: 0;
      height: 50px;
      background: #0f172a;
      border-top: 1px solid #1e293b;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #64748b;
      font-size: 12px;
      font-weight: 600;
      letter-spacing: 0.5px;
      z-index: 1000;
    `;
    banner.innerHTML = `<span>📢 AdMob Adaptive Banner • English Breakfast</span>`;
    document.body.appendChild(banner);
  }
}

export const AdService = new AdServiceImpl();
if (typeof window !== 'undefined') {
  window.AdService = AdService;
}
export default AdService;
