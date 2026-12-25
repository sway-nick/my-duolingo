// Audio Listening Trainer for Cardinal Numbers (numbers) & Ordinal Numbers (ordinal_numbers)
// TimeTrainer-style 20-round listening quiz with 4 choices & 36-locale UI.

import {
  speakWordAsync,
  stopAllAudio,
  triggerHaptic,
  playSuccessSound,
  playErrorSound,
  playFanfareSound,
} from '../../services/audioService.js?v=433.0';
import { getInterfaceLanguage } from '../../services/i18n.js?v=433.0';
import { RTL_LOCALES } from '../../config/locales.js?v=433.0';
import { getCollectionWords } from '../../services/collectionsService.js?v=433.0';
import {
  getEffectiveUserId,
  getUserProgress,
  addWeeklyXP,
  pushUserDataToCloud,
} from '../../services/api.js?v=433.0';

export const NUMBER_AUDIO_ROUND_SIZE = 20;

export const NUMBER_AUDIO_TRAINER_I18N = {
  ar: { backBtn: 'رجوع', cardinalsTitle: 'اختبار الأرقام بالاستماع', ordinalsTitle: 'اختبار الأعداد الترتيبية بالاستماع', daysTitle: 'اختبار أيام الأسبوع بالاستماع', monthsTitle: 'اختبار الأشهر بالاستماع', listenPrompt: 'استمع واختر الرقم الصحيح', listenDayPrompt: 'استمع واختر اليوم الصحيح', listenMonthPrompt: 'استمع واختر الشهر الصحيح', audioTestBtn: 'اختبار سمعي', replayHint: 'اضغط على السماعة للاستماع مجدداً', passTitle: 'ممتاز! تم اجتياز الاختبار', failTitle: 'جرّب مرة أخرى (المطلوب 80% فأكثر)', scoreLabel: 'النتيجة', bestLabel: 'أفضل نتيجة', retryBtn: '🔄 إعادة الاختبار', doneBtn: '✓ تم' },
  bn: { backBtn: 'ফিরে যান', cardinalsTitle: 'সংখ্যা শ্রবণ পরীক্ষা', ordinalsTitle: 'ক্রমবাচক সংখ্যা শ্রবণ পরীক্ষা', daysTitle: 'সপ্তাহের দিন শ্রবণ পরীক্ষা', monthsTitle: 'মাস শ্রবণ পরীক্ষা', listenPrompt: 'শুনুন এবং সঠিক সংখ্যা বেছে নিন', listenDayPrompt: 'শুনুন এবং সঠিক দিন বেছে নিন', listenMonthPrompt: 'শুনুন এবং সঠিক মাস বেছে নিন', audioTestBtn: 'অডিও টেস্ট', replayHint: 'আবার শুনতে স্পিকারে ট্যাপ করুন', passTitle: 'দারুণ! পরীক্ষা উত্তীর্ণ', failTitle: 'আবার চেষ্টা করুন (৮০%+ প্রয়োজন)', scoreLabel: 'স্কোর', bestLabel: 'সেরা স্কোর', retryBtn: '🔄 আবার খেলুন', doneBtn: '✓ সম্পন্ন' },
  bg: { backBtn: 'Назад', cardinalsTitle: 'Аудио тест: Числа', ordinalsTitle: 'Аудио тест: Редни числителни', daysTitle: 'Аудио тест: Дни от седмицата', monthsTitle: 'Аудио тест: Месеци', listenPrompt: 'Чуйте и изберете правилното число', listenDayPrompt: 'Чуйте и изберете правилния ден', listenMonthPrompt: 'Чуйте и изберете правилния месец', audioTestBtn: 'Аудио тест', replayHint: 'Натиснете високоговорителя за повторение', passTitle: 'Отлично! Тестът е преминат', failTitle: 'Опитайте отново (нужни са ≥ 80%)', scoreLabel: 'Резултат', bestLabel: 'Най-добър', retryBtn: '🔄 Опитай отново', doneBtn: '✓ Готово' },
  zh: { backBtn: '返回', cardinalsTitle: '基数词听力测试', ordinalsTitle: '序数词听力测试', daysTitle: '星期听力测试', monthsTitle: '月份听力测试', listenPrompt: '听发音并选择正确的数字', listenDayPrompt: '听发音并选择正确的星期', listenMonthPrompt: '听发音并选择正确的月份', audioTestBtn: '听力测试', replayHint: '点击喇叭可再次收听', passTitle: '太棒了！测试通过', failTitle: '再试一次（需达到 80% 以上）', scoreLabel: '得分', bestLabel: '最高分', retryBtn: '🔄 再测一次', doneBtn: '✓ 完成' },
  hr: { backBtn: 'Natrag', cardinalsTitle: 'Audio test: Brojevi', ordinalsTitle: 'Audio test: Redni brojevi', daysTitle: 'Audio test: Dani u tjednu', monthsTitle: 'Audio test: Mjeseci', listenPrompt: 'Poslušajte i odaberite točan broj', listenDayPrompt: 'Poslušajte i odaberite točan dan', listenMonthPrompt: 'Poslušajte i odaberite točan mjesec', audioTestBtn: 'Audio test', replayHint: 'Dodirnite zvučnik za ponavljanje', passTitle: 'Odlično! Test je položen', failTitle: 'Pokušajte ponovno (potrebno ≥ 80%)', scoreLabel: 'Rezultat', bestLabel: 'Najbolji', retryBtn: '🔄 Pokušaj ponovno', doneBtn: '✓ Gotovo' },
  cs: { backBtn: 'Zpět', cardinalsTitle: 'Poslechový test: Čísla', ordinalsTitle: 'Poslechový test: Řadové číslovky', daysTitle: 'Poslechový test: Dny v týdnu', monthsTitle: 'Poslechový test: Měsíce', listenPrompt: 'Poslouchejte a vyberte správné číslo', listenDayPrompt: 'Poslouchejte a vyberte správný den', listenMonthPrompt: 'Poslouchejte a vyberte správný měsíc', audioTestBtn: 'Audio test', replayHint: 'Klepněte na reproduktor pro zopakování', passTitle: 'Skvělé! Test splněn', failTitle: 'Zkuste to znovu (potřeba ≥ 80 %)', scoreLabel: 'Skóre', bestLabel: 'Nejlepší', retryBtn: '🔄 Zkusit znovu', doneBtn: '✓ Hotovo' },
  da: { backBtn: 'Tilbage', cardinalsTitle: 'Lyttetest: Tal', ordinalsTitle: 'Lyttetest: Ordenstal', daysTitle: 'Lyttetest: Ugedage', monthsTitle: 'Lyttetest: Måneder', listenPrompt: 'Lyt og vælg det rigtige tal', listenDayPrompt: 'Lyt og vælg den rigtige ugedag', listenMonthPrompt: 'Lyt og vælg den rigtige måned', audioTestBtn: 'Lyttetest', replayHint: 'Tryk på højttaleren for at høre igen', passTitle: 'Flot! Test bestået', failTitle: 'Prøv igen (kræver ≥ 80%)', scoreLabel: 'Resultat', bestLabel: 'Bedste', retryBtn: '🔄 Prøv igen', doneBtn: '✓ Færdig' },
  en: { backBtn: 'Back', cardinalsTitle: 'Numbers Audio Test', ordinalsTitle: 'Ordinals Audio Test', daysTitle: 'Days of the Week Audio Test', monthsTitle: 'Months Audio Test', listenPrompt: 'Listen and choose the correct number', listenDayPrompt: 'Listen and choose the correct day of the week', listenMonthPrompt: 'Listen and choose the correct month', audioTestBtn: 'Audio test', replayHint: 'Tap the speaker to hear again', passTitle: 'Great! Test passed', failTitle: 'Try again (80%+ required)', scoreLabel: 'Score', bestLabel: 'Best', retryBtn: '🔄 Try again', doneBtn: '✓ Done' },
  et: { backBtn: 'Tagasi', cardinalsTitle: 'Kuulamistest: Arvud', ordinalsTitle: 'Kuulamistest: Järgarvud', daysTitle: 'Kuulamistest: Nädalapäevad', monthsTitle: 'Kuulamistest: Kuud', listenPrompt: 'Kuula ja vali õige arv', listenDayPrompt: 'Kuula ja vali õige nädalapäev', listenMonthPrompt: 'Kuula ja vali õige kuu', audioTestBtn: 'Kuulamistest', replayHint: 'Kordamiseks puuduta kõlarit', passTitle: 'Suurepärane! Test läbitud', failTitle: 'Proovi uuesti (vaja ≥ 80%)', scoreLabel: 'Tulemus', bestLabel: 'Parim', retryBtn: '🔄 Proovi uuesti', doneBtn: '✓ Valmis' },
  fi: { backBtn: 'Takaisin', cardinalsTitle: 'Kuuntelutesti: Numerot', ordinalsTitle: 'Kuuntelutesti: Järjestysluvut', daysTitle: 'Kuuntelutesti: Viikonpäivät', monthsTitle: 'Kuuntelutesti: Kuukaudet', listenPrompt: 'Kuuntele ja valitse oikea numero', listenDayPrompt: 'Kuuntele ja valitse oikea viikonpäivä', listenMonthPrompt: 'Kuuntele ja valitse oikea kuukausi', audioTestBtn: 'Kuuntelutesti', replayHint: 'Kuuntele uudelleen napauttamalla kaiutinta', passTitle: 'Hienoa! Testi läpäisty', failTitle: 'Yritä uudelleen (vähintään 80 %)', scoreLabel: 'Pisteet', bestLabel: 'Paras', retryBtn: '🔄 Yritä uudelleen', doneBtn: '✓ Valmis' },
  fr: { backBtn: 'Retour', cardinalsTitle: 'Test audio : Nombres', ordinalsTitle: 'Test audio : Ordinaux', daysTitle: 'Test audio : Jours de la semaine', monthsTitle: 'Test audio : Mois', listenPrompt: 'Écoutez et choisissez le bon nombre', listenDayPrompt: 'Écoutez et choisissez le bon jour', listenMonthPrompt: 'Écoutez et choisissez le bon mois', audioTestBtn: 'Test audio', replayHint: 'Touchez le haut-parleur pour réécouter', passTitle: 'Bravo ! Test réussi', failTitle: 'Réessayez (≥ 80 % requis)', scoreLabel: 'Score', bestLabel: 'Meilleur', retryBtn: '🔄 Recommencer', doneBtn: '✓ Terminer' },
  de: { backBtn: 'Zurück', cardinalsTitle: 'Hörtest: Zahlen', ordinalsTitle: 'Hörtest: Ordnungszahlen', daysTitle: 'Hörtest: Wochentage', monthsTitle: 'Hörtest: Monate', listenPrompt: 'Höre zu und wähle die richtige Zahl', listenDayPrompt: 'Höre zu und wähle den richtigen Wochentag', listenMonthPrompt: 'Höre zu und wähle den richtigen Monat', audioTestBtn: 'Hörtest', replayHint: 'Tippe auf den Lautsprecher zum Wiederholen', passTitle: 'Super! Test bestanden', failTitle: 'Nochmal versuchen (mind. 80 %)', scoreLabel: 'Ergebnis', bestLabel: 'Bestwert', retryBtn: '🔄 Nochmal', doneBtn: '✓ Fertig' },
  el: { backBtn: 'Πίσω', cardinalsTitle: 'Ακουστικό τεστ: Αριθμοί', ordinalsTitle: 'Ακουστικό τεστ: Τακτικοί αριθμοί', daysTitle: 'Ακουστικό τεστ: Ημέρες', monthsTitle: 'Ακουστικό τεστ: Μήνες', listenPrompt: 'Ακούστε και επιλέξτε τον σωστό αριθμό', listenDayPrompt: 'Ακούστε και επιλέξτε τη σωστή ημέρα', listenMonthPrompt: 'Ακούστε και επιλέξτε τον σωστό μήνα', audioTestBtn: 'Ακουστικό τεστ', replayHint: 'Πατήστε το ηχείο για επανάληψη', passTitle: 'Μπράβο! Περάσατε το τεστ', failTitle: 'Δοκιμάστε ξανά (απαιτείται ≥ 80%)', scoreLabel: 'Βαθμολογία', bestLabel: 'Καλύτερο', retryBtn: '🔄 Ξανά', doneBtn: '✓ Τέλος' },
  hi: { backBtn: 'वापस', cardinalsTitle: 'संख्या श्रवण परीक्षण', ordinalsTitle: 'क्रमवाचक संख्या श्रवण परीक्षण', daysTitle: 'सप्ताह के दिन श्रवण परीक्षण', monthsTitle: 'महीने श्रवण परीक्षण', listenPrompt: 'सुनें और सही संख्या चुनें', listenDayPrompt: 'सुनें और सही दिन चुनें', listenMonthPrompt: 'सुनें और सही महीना चुनें', audioTestBtn: 'ऑडियो टेस्ट', replayHint: 'फिर सुनने के लिए स्पीकर पर टैप करें', passTitle: 'बढ़िया! टेस्ट पास हो गया', failTitle: 'फिर प्रयास करें (80%+ आवश्यक)', scoreLabel: 'स्कोर', bestLabel: 'सर्वश्रेष्ठ', retryBtn: '🔄 फिर से करें', doneBtn: '✓ पूर्ण' },
  hu: { backBtn: 'Vissza', cardinalsTitle: 'Hallás utáni teszt: Számok', ordinalsTitle: 'Hallás utáni teszt: Sorszámnevek', daysTitle: 'Hallás utáni teszt: A hét napjai', monthsTitle: 'Hallás utáni teszt: Hónapok', listenPrompt: 'Hallgasd meg, és válaszd ki a helyes számot', listenDayPrompt: 'Hallgasd meg, és válaszd ki a helyes napot', listenMonthPrompt: 'Hallgasd meg, és válaszd ki a helyes hónapot', audioTestBtn: 'Hangteszt', replayHint: 'Koppints a hangszóróra az ismétléshez', passTitle: 'Remek! Teszt teljesítve', failTitle: 'Próbáld újra (legalább 80% kell)', scoreLabel: 'Eredmény', bestLabel: 'Legjobb', retryBtn: '🔄 Újra', doneBtn: '✓ Kész' },
  id: { backBtn: 'Kembali', cardinalsTitle: 'Tes Audio: Angka', ordinalsTitle: 'Tes Audio: Bilangan Bertingkat', daysTitle: 'Tes Audio: Hari dalam Seminggu', monthsTitle: 'Tes Audio: Bulan', listenPrompt: 'Dengarkan dan pilih angka yang tepat', listenDayPrompt: 'Dengarkan dan pilih hari yang tepat', listenMonthPrompt: 'Dengarkan dan pilih bulan yang tepat', audioTestBtn: 'Tes audio', replayHint: 'Ketuk speaker untuk mendengar lagi', passTitle: 'Hebat! Tes lulus', failTitle: 'Coba lagi (perlu ≥ 80%)', scoreLabel: 'Skor', bestLabel: 'Terbaik', retryBtn: '🔄 Coba lagi', doneBtn: '✓ Selesai' },
  it: { backBtn: 'Indietro', cardinalsTitle: 'Test audio: Numeri', ordinalsTitle: 'Test audio: Ordinali', daysTitle: 'Test audio: Giorni della settimana', monthsTitle: 'Test audio: Mesi', listenPrompt: 'Ascolta e scegli il numero corretto', listenDayPrompt: 'Ascolta e scegli il giorno corretto', listenMonthPrompt: 'Ascolta e scegli il mese corretto', audioTestBtn: 'Test audio', replayHint: 'Tocca l’altoparlante per riascoltare', passTitle: 'Ottimo! Test superato', failTitle: 'Riprova (serve ≥ 80%)', scoreLabel: 'Punteggio', bestLabel: 'Migliore', retryBtn: '🔄 Riprova', doneBtn: '✓ Fine' },
  ja: { backBtn: '戻る', cardinalsTitle: '数字リスニングテスト', ordinalsTitle: '序数リスニングテスト', daysTitle: '曜日リスニングテスト', monthsTitle: '月リスニングテスト', listenPrompt: '音声を聞いて正しい数字を選んでください', listenDayPrompt: '音声を聞いて正しい曜日を選んでください', listenMonthPrompt: '音声を聞いて正しい月を選んでください', audioTestBtn: 'リスニングテスト', replayHint: 'スピーカーをタップしてもう一度再生', passTitle: 'すばらしい！合格です', failTitle: 'もう一度挑戦しましょう（80%以上で合格）', scoreLabel: 'スコア', bestLabel: 'ベスト', retryBtn: '🔄 もう一度', doneBtn: '✓ 完了' },
  kk: { backBtn: 'Артқа', cardinalsTitle: 'Аудио тест: Сандар', ordinalsTitle: 'Аудио тест: Реттік сан есімдер', daysTitle: 'Аудио тест: Апта күндері', monthsTitle: 'Аудио тест: Айлар', listenPrompt: 'Тыңдап, дұрыс санды таңдаңыз', listenDayPrompt: 'Тыңдап, дұрыс апта күнін таңдаңыз', listenMonthPrompt: 'Тыңдап, дұрыс айды таңдаңыз', audioTestBtn: 'Аудио тест', replayHint: 'Қайта тыңдау үшін динамикті басыңыз', passTitle: 'Керемет! Тест сәтті өтті', failTitle: 'Қайта көріңіз (≥ 80% қажет)', scoreLabel: 'Нәтиже', bestLabel: 'Үздік', retryBtn: '🔄 Қайта өту', doneBtn: '✓ Дайын' },
  ko: { backBtn: '뒤로', cardinalsTitle: '숫자 듣기 테스트', ordinalsTitle: '서수 듣기 테스트', daysTitle: '요일 듣기 테스트', monthsTitle: '월 듣기 테스트', listenPrompt: '듣고 올바른 숫자를 선택하세요', listenDayPrompt: '듣고 올바른 요일을 선택하세요', listenMonthPrompt: '듣고 올바른 달을 선택하세요', audioTestBtn: '듣기 테스트', replayHint: '다시 들으려면 스피커를 탭하세요', passTitle: '훌륭해요! 테스트 통과', failTitle: '다시 도전해 보세요 (80% 이상 필요)', scoreLabel: '점수', bestLabel: '최고 기록', retryBtn: '🔄 다시 풀기', doneBtn: '✓ 완료' },
  lv: { backBtn: 'Atpakaļ', cardinalsTitle: 'Audio tests: Skaitļi', ordinalsTitle: 'Audio tests: Kārtas skaitļi', daysTitle: 'Audio tests: Nedēļas dienas', monthsTitle: 'Audio tests: Mēneši', listenPrompt: 'Klausies un izvēlies pareizo skaitli', listenDayPrompt: 'Klausies un izvēlies pareizo nedēļas dienu', listenMonthPrompt: 'Klausies un izvēlies pareizo mēnesi', audioTestBtn: 'Audio tests', replayHint: 'Pieskaries skaļrunim, lai atkārtotu', passTitle: 'Lieliski! Tests nokārtots', failTitle: 'Mēģini vēlreiz (vajag ≥ 80%)', scoreLabel: 'Rezultāts', bestLabel: 'Labākais', retryBtn: '🔄 Mēģināt vēlreiz', doneBtn: '✓ Gatavs' },
  lt: { backBtn: 'Atgal', cardinalsTitle: 'Garso testas: Skaičiai', ordinalsTitle: 'Garso testas: Kelintiniai skaitvardžiai', daysTitle: 'Garso testas: Savaitės dienos', monthsTitle: 'Garso testas: Mėnesiai', listenPrompt: 'Klausykitės ir pasirinkite teisingą skaičių', listenDayPrompt: 'Klausykitės ir pasirinkite teisingą savaitės dieną', listenMonthPrompt: 'Klausykitės ir pasirinkite teisingą mėnesį', audioTestBtn: 'Garso testas', replayHint: 'Palieskite garsiakalbį, kad pakartotumėte', passTitle: 'Puiku! Testas išlaikytas', failTitle: 'Bandykite dar kartą (reikia ≥ 80%)', scoreLabel: 'Rezultatas', bestLabel: 'Geriausias', retryBtn: '🔄 Bandyti dar kartą', doneBtn: '✓ Baigta' },
  fa: { backBtn: 'بازگشت', cardinalsTitle: 'آزمون شنیداری اعداد', ordinalsTitle: 'آزمون شنیداری اعداد ترتیبی', daysTitle: 'آزمون شنیداری روزهای هفته', monthsTitle: 'آزمون شنیداری ماه‌ها', listenPrompt: 'گوش دهید و عدد درست را انتخاب کنید', listenDayPrompt: 'گوش دهید و روز درست را انتخاب کنید', listenMonthPrompt: 'گوش دهید و ماه درست را انتخاب کنید', audioTestBtn: 'آزمون شنیداری', replayHint: 'برای پخش مجدد روی بلندگو بزنید', passTitle: 'عالی! آزمون قبول شدید', failTitle: 'دوباره تلاش کنید (حداقل ۸۰٪ لازم است)', scoreLabel: 'امتیاز', bestLabel: 'بهترین', retryBtn: '🔄 تلاش مجدد', doneBtn: '✓ تمام' },
  pl: { backBtn: 'Wstecz', cardinalsTitle: 'Test ze słuchu: Liczby', ordinalsTitle: 'Test ze słuchu: Liczebniki porządkowe', daysTitle: 'Test ze słuchu: Dni tygodnia', monthsTitle: 'Test ze słuchu: Miesiące', listenPrompt: 'Posłuchaj i wybierz właściwą liczbę', listenDayPrompt: 'Posłuchaj i wybierz właściwy dzień tygodnia', listenMonthPrompt: 'Posłuchaj i wybierz właściwy miesiąc', audioTestBtn: 'Test ze słuchu', replayHint: 'Dotknij głośnika, aby odsłuchać ponownie', passTitle: 'Świetnie! Test zaliczony', failTitle: 'Spróbuj ponownie (wymagane ≥ 80%)', scoreLabel: 'Wynik', bestLabel: 'Najlepszy', retryBtn: '🔄 Spróbuj ponownie', doneBtn: '✓ Gotowe' },
  pt: { backBtn: 'Voltar', cardinalsTitle: 'Teste de Áudio: Números', ordinalsTitle: 'Teste de Áudio: Ordinais', daysTitle: 'Teste de Áudio: Dias da semana', monthsTitle: 'Teste de Áudio: Meses', listenPrompt: 'Ouça e escolha o número correto', listenDayPrompt: 'Ouça e escolha o dia da semana correto', listenMonthPrompt: 'Ouça e escolha o mês correto', audioTestBtn: 'Teste de áudio', replayHint: 'Toque no alto-falante para ouvir novamente', passTitle: 'Ótimo! Teste aprovado', failTitle: 'Tente novamente (necessário ≥ 80%)', scoreLabel: 'Pontuação', bestLabel: 'Melhor', retryBtn: '🔄 Tentar novamente', doneBtn: '✓ Concluir' },
  ro: { backBtn: 'Înapoi', cardinalsTitle: 'Test audio: Numere', ordinalsTitle: 'Test audio: Numerale ordinale', daysTitle: 'Test audio: Zilele săptămânii', monthsTitle: 'Test audio: Luni', listenPrompt: 'Ascultă și alege numărul corect', listenDayPrompt: 'Ascultă și alege ziua corectă', listenMonthPrompt: 'Ascultă și alege luna corectă', audioTestBtn: 'Test audio', replayHint: 'Atinge difuzorul pentru a asculta din nou', passTitle: 'Excelent! Test trecut', failTitle: 'Încearcă din nou (necesar ≥ 80%)', scoreLabel: 'Scor', bestLabel: 'Cel mai bun', retryBtn: '🔄 Încearcă din nou', doneBtn: '✓ Gata' },
  ru: { backBtn: 'Назад', cardinalsTitle: 'Аудио-тест: Числа', ordinalsTitle: 'Аудио-тест: Порядковые числа', daysTitle: 'Аудио-тест: Дни недели', monthsTitle: 'Аудио-тест: Месяцы', listenPrompt: 'Прослушайте и выберите правильное число', listenDayPrompt: 'Прослушайте и выберите правильный день недели', listenMonthPrompt: 'Прослушайте и выберите правильный месяц', audioTestBtn: 'Аудио-тест', replayHint: 'Нажмите на динамик, чтобы прослушать ещё раз', passTitle: 'Отлично! Тест пройден', failTitle: 'Попробуйте ещё раз (нужно ≥ 80%)', scoreLabel: 'Результат', bestLabel: 'Лучший', retryBtn: '🔄 Пройти ещё раз', doneBtn: '✓ Готово' },
  sk: { backBtn: 'Späť', cardinalsTitle: 'Posluchový test: Čísla', ordinalsTitle: 'Posluchový test: Radové číslovky', daysTitle: 'Posluchový test: Dni v týždni', monthsTitle: 'Posluchový test: Mesiace', listenPrompt: 'Počúvajte a vyberte správne číslo', listenDayPrompt: 'Počúvajte a vyberte správny deň v týždni', listenMonthPrompt: 'Počúvajte a vyberte správny mesiac', audioTestBtn: 'Audio test', replayHint: 'Klepnite na reproduktor pre zopakovanie', passTitle: 'Skvelé! Test splnený', failTitle: 'Skúste znova (potrebné ≥ 80 %)', scoreLabel: 'Skóre', bestLabel: 'Najlepšie', retryBtn: '🔄 Skúsiť znova', doneBtn: '✓ Hotovo' },
  sl: { backBtn: 'Nazaj', cardinalsTitle: 'Zvočni test: Števila', ordinalsTitle: 'Zvočni test: Vrstilni števniki', daysTitle: 'Zvočni test: Dnevi v tednu', monthsTitle: 'Zvočni test: Meseci', listenPrompt: 'Poslušajte in izberite pravilno število', listenDayPrompt: 'Poslušajte in izberite pravilen dan v tednu', listenMonthPrompt: 'Poslušajte in izberite pravilen mesec', audioTestBtn: 'Zvočni test', replayHint: 'Tapnite zvočnik za ponovno predvajanje', passTitle: 'Odlično! Test opravljen', failTitle: 'Poskusite znova (potrebnih ≥ 80 %)', scoreLabel: 'Rezultat', bestLabel: 'Najboljši', retryBtn: '🔄 Poskusi znova', doneBtn: '✓ Končano' },
  es: { backBtn: 'Atrás', cardinalsTitle: 'Test de audio: Números', ordinalsTitle: 'Test de audio: Ordinales', daysTitle: 'Test de audio: Días de la semana', monthsTitle: 'Test de audio: Meses', listenPrompt: 'Escucha y elige el número correcto', listenDayPrompt: 'Escucha y elige el día correcto', listenMonthPrompt: 'Escucha y elige el mes correcto', audioTestBtn: 'Test de audio', replayHint: 'Toca el altavoz para escuchar de nuevo', passTitle: '¡Excelente! Test aprobado', failTitle: 'Inténtalo de nuevo (se requiere ≥ 80%)', scoreLabel: 'Puntuación', bestLabel: 'Mejor', retryBtn: '🔄 Reintentar', doneBtn: '✓ Listo' },
  sv: { backBtn: 'Tillbaka', cardinalsTitle: 'Lyssningstest: Tal', ordinalsTitle: 'Lyssningstest: Ordningstal', daysTitle: 'Lyssningstest: Veckodagar', monthsTitle: 'Lyssningstest: Månader', listenPrompt: 'Lyssna och välj rätt tal', listenDayPrompt: 'Lyssna och välj rätt veckodag', listenMonthPrompt: 'Lyssna och välj rätt månad', audioTestBtn: 'Lyssningstest', replayHint: 'Tryck på högtalaren för att höra igen', passTitle: 'Toppen! Test godkänt', failTitle: 'Försök igen (minst 80 % krävs)', scoreLabel: 'Resultat', bestLabel: 'Bästa', retryBtn: '🔄 Försök igen', doneBtn: '✓ Klar' },
  th: { backBtn: 'กลับ', cardinalsTitle: 'แบบทดสอบฟัง: ตัวเลข', ordinalsTitle: 'แบบทดสอบฟัง: เลขลำดับที่', daysTitle: 'แบบทดสอบฟัง: วันในสัปดาห์', monthsTitle: 'แบบทดสอบฟัง: เดือน', listenPrompt: 'ฟังและเลือกตัวเลขที่ถูกต้อง', listenDayPrompt: 'ฟังและเลือกวันที่ถูกต้อง', listenMonthPrompt: 'ฟังและเลือกเดือนที่ถูกต้อง', audioTestBtn: 'ทดสอบฟัง', replayHint: 'แตะลำโพงเพื่อฟังอีกครั้ง', passTitle: 'ยอดเยี่ยม! ผ่านการทดสอบ', failTitle: 'ลองอีกครั้ง (ต้องได้ ≥ 80%)', scoreLabel: 'คะแนน', bestLabel: 'ดีที่สุด', retryBtn: '🔄 ลองอีกครั้ง', doneBtn: '✓ เสร็จสิ้น' },
  tr: { backBtn: 'Geri', cardinalsTitle: 'Dinleme Testi: Sayılar', ordinalsTitle: 'Dinleme Testi: Sıra Sayıları', daysTitle: 'Dinleme Testi: Haftanın Günleri', monthsTitle: 'Dinleme Testi: Aylar', listenPrompt: 'Dinleyin ve doğru sayıyı seçin', listenDayPrompt: 'Dinleyin ve doğru günü seçin', listenMonthPrompt: 'Dinleyin ve doğru ayı seçin', audioTestBtn: 'Dinleme testi', replayHint: 'Tekrar dinlemek için hoparlöre dokunun', passTitle: 'Harika! Test geçildi', failTitle: 'Tekrar deneyin (≥ %80 gerekli)', scoreLabel: 'Puan', bestLabel: 'En iyi', retryBtn: '🔄 Tekrar dene', doneBtn: '✓ Tamam' },
  uk: { backBtn: 'Назад', cardinalsTitle: 'Аудіо-тест: Числа', ordinalsTitle: 'Аудіо-тест: Порядкові числівники', daysTitle: 'Аудіо-тест: Дні тижня', monthsTitle: 'Аудіо-тест: Місяці', listenPrompt: 'Прослухайте та оберіть правильне число', listenDayPrompt: 'Прослухайте та оберіть правильний день тижня', listenMonthPrompt: 'Прослухайте та оберіть правильний місяць', audioTestBtn: 'Аудіо-тест', replayHint: 'Натисніть на динамік, щоб прослухати ще раз', passTitle: 'Чудово! Тест пройдено', failTitle: 'Спробуйте ще раз (потрібно ≥ 80%)', scoreLabel: 'Результат', bestLabel: 'Найкращий', retryBtn: '🔄 Пройти ще раз', doneBtn: '✓ Готово' },
  ur: { backBtn: 'واپس', cardinalsTitle: 'اعداد کا آڈیو ٹیسٹ', ordinalsTitle: 'ترتیبی اعداد کا آڈیو ٹیسٹ', daysTitle: 'ہفتے کے دنوں کا آڈیو ٹیسٹ', monthsTitle: 'مہینوں کا آڈیو ٹیسٹ', listenPrompt: 'سنیں اور صحیح عدد منتخب کریں', listenDayPrompt: 'سنیں اور صحیح دن منتخب کریں', listenMonthPrompt: 'سنیں اور صحیح مہینہ منتخب کریں', audioTestBtn: 'آڈیو ٹیسٹ', replayHint: 'دوبارہ سننے کے لیے اسپیکر پر ٹیپ کریں', passTitle: 'بہت خوب! ٹیسٹ پاس ہو گیا', failTitle: 'دوبارہ کوشش کریں (80%+ درکار)', scoreLabel: 'اسکور', bestLabel: 'بہترین', retryBtn: '🔄 دوبارہ کوشش کریں', doneBtn: '✓ مکمل' },
  vi: { backBtn: 'Quay lại', cardinalsTitle: 'Kiểm tra nghe: Số đếm', ordinalsTitle: 'Kiểm tra nghe: Số thứ tự', daysTitle: 'Kiểm tra nghe: Ngày trong tuần', monthsTitle: 'Kiểm tra nghe: Các tháng', listenPrompt: 'Nghe và chọn đúng con số', listenDayPrompt: 'Nghe và chọn đúng thứ trong tuần', listenMonthPrompt: 'Nghe và chọn đúng tháng', audioTestBtn: 'Kiểm tra nghe', replayHint: 'Chạm vào loa để nghe lại', passTitle: 'Tuyệt vời! Đã vượt qua', failTitle: 'Thử lại nhé (cần ≥ 80%)', scoreLabel: 'Điểm', bestLabel: 'Cao nhất', retryBtn: '🔄 Làm lại', doneBtn: '✓ Xong' },
};

export function getNumberAudioTrainerStrings(lang = 'ru') {
  const raw = String(lang || 'ru').toLowerCase().trim();
  const base = raw.split(/[-_]/)[0];
  return NUMBER_AUDIO_TRAINER_I18N[raw] || NUMBER_AUDIO_TRAINER_I18N[base] || NUMBER_AUDIO_TRAINER_I18N.en;
}

const CARDINAL_POOL = [
  { display: '1', spoken: 'one', traps: ['11', '10', '2'] },
  { display: '2', spoken: 'two', traps: ['12', '20', '3'] },
  { display: '3', spoken: 'three', traps: ['13', '30', '2'] },
  { display: '4', spoken: 'four', traps: ['14', '40', '5'] },
  { display: '5', spoken: 'five', traps: ['15', '50', '4'] },
  { display: '6', spoken: 'six', traps: ['16', '60', '7'] },
  { display: '7', spoken: 'seven', traps: ['17', '70', '6'] },
  { display: '8', spoken: 'eight', traps: ['18', '80', '9'] },
  { display: '9', spoken: 'nine', traps: ['19', '90', '8'] },
  { display: '10', spoken: 'ten', traps: ['20', '12', '100'] },
  { display: '11', spoken: 'eleven', traps: ['12', '7', '21'] },
  { display: '12', spoken: 'twelve', traps: ['20', '2', '11'] },
  { display: '13', spoken: 'thirteen', traps: ['30', '14', '3'] },
  { display: '14', spoken: 'fourteen', traps: ['40', '15', '4'] },
  { display: '15', spoken: 'fifteen', traps: ['50', '14', '5'] },
  { display: '16', spoken: 'sixteen', traps: ['60', '17', '6'] },
  { display: '17', spoken: 'seventeen', traps: ['70', '16', '7'] },
  { display: '18', spoken: 'eighteen', traps: ['80', '19', '8'] },
  { display: '19', spoken: 'nineteen', traps: ['90', '18', '9'] },
  { display: '20', spoken: 'twenty', traps: ['12', '30', '22'] },
  { display: '30', spoken: 'thirty', traps: ['13', '40', '20'] },
  { display: '40', spoken: 'forty', traps: ['14', '50', '30'] },
  { display: '50', spoken: 'fifty', traps: ['15', '60', '40'] },
  { display: '60', spoken: 'sixty', traps: ['16', '70', '50'] },
  { display: '70', spoken: 'seventy', traps: ['17', '80', '60'] },
  { display: '80', spoken: 'eighty', traps: ['18', '90', '70'] },
  { display: '90', spoken: 'ninety', traps: ['19', '80', '100'] },
  { display: '100', spoken: 'hundred', traps: ['1,000', '10', '90'] },
  { display: '1,000', spoken: 'thousand', traps: ['100', '10,000', '1,000,000'] },
  { display: '1,000,000', spoken: 'million', traps: ['1,000', '100,000', '100'] },
];

const ORDINAL_POOL = [
  { display: '1st', spoken: 'first', traps: ['11th', '21st', '3rd'] },
  { display: '2nd', spoken: 'second', traps: ['12th', '22nd', '20th'] },
  { display: '3rd', spoken: 'third', traps: ['13th', '30th', '33rd'] },
  { display: '4th', spoken: 'fourth', traps: ['14th', '40th', '5th'] },
  { display: '5th', spoken: 'fifth', traps: ['15th', '50th', '4th'] },
  { display: '6th', spoken: 'sixth', traps: ['16th', '60th', '7th'] },
  { display: '7th', spoken: 'seventh', traps: ['17th', '70th', '6th'] },
  { display: '8th', spoken: 'eighth', traps: ['18th', '80th', '9th'] },
  { display: '9th', spoken: 'ninth', traps: ['19th', '90th', '8th'] },
  { display: '10th', spoken: 'tenth', traps: ['20th', '12th', '100th'] },
  { display: '11th', spoken: 'eleventh', traps: ['1st', '12th', '21st'] },
  { display: '12th', spoken: 'twelfth', traps: ['2nd', '20th', '11th'] },
  { display: '13th', spoken: 'thirteenth', traps: ['30th', '3rd', '14th'] },
  { display: '14th', spoken: 'fourteenth', traps: ['40th', '4th', '15th'] },
  { display: '15th', spoken: 'fifteenth', traps: ['50th', '5th', '14th'] },
  { display: '16th', spoken: 'sixteenth', traps: ['60th', '6th', '17th'] },
  { display: '17th', spoken: 'seventeenth', traps: ['70th', '7th', '16th'] },
  { display: '18th', spoken: 'eighteenth', traps: ['80th', '8th', '19th'] },
  { display: '19th', spoken: 'nineteenth', traps: ['90th', '9th', '18th'] },
  { display: '20th', spoken: 'twentieth', traps: ['12th', '30th', '2nd'] },
];

export const DAYS_SPOKEN = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
export const MONTHS_SPOKEN = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

export const DAYS_OF_WEEK_LABELS_I18N = {
  ar: ['الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت', 'الأحد'],
  bn: ['সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার', 'রবিবার'],
  bg: ['Понеделник', 'Вторник', 'Сряда', 'Четвъртък', 'Петък', 'Събота', 'Неделя'],
  zh: ['星期一', '星期二', '星期三', '星期四', '星期五', '星期六', '星期日'],
  hr: ['Ponedjeljak', 'Utorak', 'Srijeda', 'Četvrtak', 'Petak', 'Subota', 'Nedjelja'],
  cs: ['Pondělí', 'Úterý', 'Středa', 'Čtvrtek', 'Pátek', 'Sobota', 'Neděle'],
  da: ['Mandag', 'Tirsdag', 'Onsdag', 'Torsdag', 'Fredag', 'Lørdag', 'Søndag'],
  en: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  et: ['Esmaspäev', 'Teisipäev', 'Kolmapäev', 'Neljapäev', 'Reede', 'Laupäev', 'Pühapäev'],
  fi: ['Maanantai', 'Tiistai', 'Keskiviikko', 'Torstai', 'Perjantai', 'Lauantai', 'Sunnuntai'],
  fr: ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'],
  de: ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'],
  el: ['Δευτέρα', 'Τρίτη', 'Τετάρτη', 'Πέμπτη', 'Παρασκευή', 'Σάββατο', 'Κυριακή'],
  hi: ['सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार', 'रविवार'],
  hu: ['Hétfő', 'Kedd', 'Szerda', 'Csütörtök', 'Péntek', 'Szombat', 'Vasárnap'],
  id: ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'],
  it: ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'],
  ja: ['月曜日', '火曜日', '水曜日', '木曜日', '金曜日', '土曜日', '日曜日'],
  kk: ['Дүйсенбі', 'Сейсенбі', 'Сәрсенбі', 'Бейсенбі', 'Жұма', 'Сенбі', 'Жексенбі'],
  ko: ['월요일', '화요일', '수요일', '목요일', '금요일', '토요일', '일요일'],
  lv: ['Pirmdiena', 'Otrdiena', 'Trešdiena', 'Ceturtdiena', 'Piektdiena', 'Sestdiena', 'Svētdiena'],
  lt: ['Pirmadienis', 'Antradienis', 'Trečiadienis', 'Ketvirtadienis', 'Penktadienis', 'Šeštadienis', 'Sekmadienis'],
  fa: ['دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنج‌شنبه', 'جمعه', 'شنبه', 'یک‌شنبه'],
  pl: ['Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota', 'Niedziela'],
  pt: ['Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado', 'Domingo'],
  ro: ['Luni', 'Marți', 'Miercuri', 'Joi', 'Vineri', 'Sâmbătă', 'Duminică'],
  ru: ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'],
  sk: ['Pondelok', 'Utorok', 'Streda', 'Štvrtok', 'Piatok', 'Sobota', 'Nedeľa'],
  sl: ['Ponedeljek', 'Torek', 'Sreda', 'Četrtek', 'Petek', 'Sobota', 'Nedelja'],
  es: ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'],
  sv: ['Måndag', 'Tisdag', 'Onsdag', 'Torsdag', 'Fredag', 'Lördag', 'Söndag'],
  th: ['วันจันทร์', 'วันอังคาร', 'วันพุธ', 'วันพฤหัสบดี', 'วันศุกร์', 'วันเสาร์', 'วันอาทิตย์'],
  tr: ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'],
  uk: ['Понеділок', 'Вівторок', 'Середа', 'Четвер', 'Пʼятниця', 'Субота', 'Неділя'],
  ur: ['پیر', 'منگل', 'بدھ', 'جمعرات', 'جمعہ', 'ہفتہ', 'اتوار'],
  vi: ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ Nhật'],
};

export const MONTHS_LABELS_I18N = {
  ar: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
  bn: ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'],
  bg: ['Януари', 'Февруари', 'Март', 'Април', 'Май', 'Юни', 'Юли', 'Август', 'Септември', 'Октомври', 'Ноември', 'Декември'],
  zh: ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'],
  hr: ['Siječanj', 'Veljača', 'Ožujak', 'Travanj', 'Svibanj', 'Lipanj', 'Srpanj', 'Kolovoz', 'Rujan', 'Listopad', 'Studeni', 'Prosinac'],
  cs: ['Leden', 'Únor', 'Březen', 'Duben', 'Květen', 'Červen', 'Červenec', 'Srpen', 'Září', 'Říjen', 'Listopad', 'Prosinec'],
  da: ['Januar', 'Februar', 'Marts', 'April', 'Maj', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'December'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  et: ['Jaanuar', 'Veebruar', 'Märts', 'Aprill', 'Mai', 'Juuni', 'Juuli', 'August', 'September', 'Oktoober', 'November', 'Detsember'],
  fi: ['Tammikuu', 'Helmikuu', 'Maaliskuu', 'Huhtikuu', 'Toukokuu', 'Kesäkuu', 'Heinäkuu', 'Elokuu', 'Syyskuu', 'Lokakuu', 'Marraskuu', 'Joulukuu'],
  fr: ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'],
  de: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
  el: ['Ιανουάριος', 'Φεβρουάριος', 'Μάρτιος', 'Απρίλιος', 'Μάιος', 'Ιούνιος', 'Ιούλιος', 'Αύγουστος', 'Σεπτέμβριος', 'Οκτώβριος', 'Νοέμβριος', 'Δεκέμβριος'],
  hi: ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'],
  hu: ['Január', 'Február', 'Március', 'Április', 'Május', 'Június', 'Július', 'Augusztus', 'Szeptember', 'Október', 'November', 'December'],
  id: ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'],
  it: ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'],
  ja: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
  kk: ['Қаңтар', 'Ақпан', 'Наурыз', 'Сәуір', 'Мамыр', 'Маусым', 'Шілде', 'Тамыз', 'Қыркүйек', 'Қазан', 'Қараша', 'Желтоқсан'],
  ko: ['1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월'],
  lv: ['Janvāris', 'Februāris', 'Marts', 'Aprīlis', 'Maijs', 'Jūnijs', 'Jūlijs', 'Augusts', 'Septembris', 'Oktobris', 'Novembris', 'Decembris'],
  lt: ['Sausis', 'Vasaris', 'Kovas', 'Balandis', 'Gegužė', 'Birželis', 'Liepa', 'Rugpjūtis', 'Rugsėjis', 'Spalis', 'Lapkritis', 'Gruodis'],
  fa: ['ژانویه', 'فوریه', 'مارس', 'آوریل', 'مه', 'ژوئن', 'ژوئیه', 'اوت', 'سپتامبر', 'اکتبر', 'نوامبر', 'دسامبر'],
  pl: ['Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec', 'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień'],
  pt: ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'],
  ro: ['Ianuarie', 'Februarie', 'Martie', 'Aprilie', 'Mai', 'Iunie', 'Iulie', 'August', 'Septembrie', 'Octombrie', 'Noiembrie', 'Decembrie'],
  ru: ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'],
  sk: ['Január', 'Február', 'Marec', 'Apríl', 'Máj', 'Jún', 'Júl', 'August', 'September', 'Október', 'November', 'December'],
  sl: ['Januar', 'Februar', 'Marec', 'April', 'Maj', 'Junij', 'Julij', 'Avgust', 'September', 'Oktober', 'November', 'December'],
  es: ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'],
  sv: ['Januari', 'Februari', 'Mars', 'April', 'Maj', 'Juni', 'Juli', 'Augusti', 'September', 'Oktober', 'November', 'December'],
  th: ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'],
  tr: ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'],
  uk: ['Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень', 'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень'],
  ur: ['جنوری', 'فروری', 'مارچ', 'اپریل', 'مئی', 'جون', 'جولائی', 'اگست', 'ستمبر', 'اکتوبر', 'نومبر', 'دسمبر'],
  vi: ['Tháng Một', 'Tháng Hai', 'Tháng Ba', 'Tháng Tư', 'Tháng Năm', 'Tháng Sáu', 'Tháng Bảy', 'Tháng Tám', 'Tháng Chín', 'Tháng Mười', 'Tháng Mười Một', 'Tháng Mười Hai'],
};

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getLocaleList(map, lang = 'ru') {
  const raw = String(lang || 'ru').toLowerCase().trim();
  const base = raw.split(/[-_]/)[0];
  return map[raw] || map[base] || map.en;
}

export function buildNumberAudioQuestions(mode = 'cardinals', count = null, lang = 'ru') {
  if (mode === 'days_of_week' || mode === 'months') {
    const spokenList = mode === 'days_of_week' ? DAYS_SPOKEN : MONTHS_SPOKEN;
    const labels = getLocaleList(mode === 'days_of_week' ? DAYS_OF_WEEK_LABELS_I18N : MONTHS_LABELS_I18N, lang);
    const pool = spokenList.map((spoken, idx) => ({
      spoken,
      display: labels[idx] || spoken,
    }));
    const limit = Number.isFinite(count) && count > 0 ? Math.min(count, pool.length) : pool.length;
    const picked = shuffleArray(pool).slice(0, limit);
    return picked.map((item) => {
      const others = shuffleArray(pool.filter((p) => p.spoken !== item.spoken)).slice(0, 3).map((p) => p.display);
      const choices = shuffleArray([item.display, ...others]);
      return {
        display: item.display,
        spoken: item.spoken,
        choices,
      };
    });
  }
  const pool = mode === 'ordinals' ? ORDINAL_POOL : CARDINAL_POOL;
  const limit = Number.isFinite(count) && count > 0 ? Math.min(count, pool.length) : pool.length;
  const picked = shuffleArray(pool).slice(0, limit);
  return picked.map((item) => {
    const choices = shuffleArray([item.display, ...item.traps.slice(0, 3)]);
    return {
      display: item.display,
      spoken: item.spoken,
      choices,
    };
  });
}

function getStylesHtml() {
  return `
    <style>
      .nat-page {
        max-width: 680px;
        margin: 0 auto;
        padding: 10px 14px 36px;
        color: var(--text-main, #1e293b);
      }
      .nat-topbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        margin-bottom: 14px;
      }
      .nat-back-btn {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 8px 14px;
        border-radius: 999px;
        border: 1px solid rgba(148, 163, 184, 0.35);
        background: rgba(148, 163, 184, 0.12);
        color: inherit;
        font-weight: 700;
        font-size: 14px;
        cursor: pointer;
      }
      .nat-progress-pill {
        font-size: 13px;
        font-weight: 800;
        padding: 6px 12px;
        border-radius: 999px;
        background: rgba(56, 189, 248, 0.16);
        color: #38bdf8;
        border: 1px solid rgba(56, 189, 248, 0.35);
      }
      .nat-card {
        background: var(--card-bg, #ffffff);
        border: 1px solid rgba(148, 163, 184, 0.22);
        border-radius: 22px;
        padding: 22px 18px 24px;
        box-shadow: 0 10px 28px rgba(15, 23, 42, 0.08);
        text-align: center;
      }
      body.dark-theme .nat-card,
      .dark-theme .nat-card,
      [data-theme="dark"] .nat-card {
        background: rgba(15, 23, 42, 0.82);
        border-color: rgba(148, 163, 184, 0.2);
      }
      .nat-title {
        font-size: 17px;
        font-weight: 800;
        margin: 0 0 14px;
      }
      .nat-progress-bar {
        width: 100%;
        height: 7px;
        border-radius: 999px;
        background: rgba(148, 163, 184, 0.2);
        overflow: hidden;
        margin-bottom: 20px;
      }
      .nat-progress-fill {
        height: 100%;
        background: linear-gradient(90deg, #38bdf8, #22c55e);
        transition: width 0.25s ease;
      }
      .nat-speaker-btn {
        width: 84px;
        height: 84px;
        border-radius: 50%;
        border: none;
        background: linear-gradient(135deg, #0ea5e9, #2563eb);
        color: #ffffff;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        box-shadow: 0 10px 24px rgba(37, 99, 235, 0.35);
        transition: transform 0.14s ease, box-shadow 0.14s ease;
        margin: 4px auto 12px;
      }
      .nat-speaker-btn:active {
        transform: scale(0.94);
      }
      .nat-speaker-btn.is-playing {
        transform: scale(1.06);
        box-shadow: 0 0 0 8px rgba(56, 189, 248, 0.25), 0 10px 24px rgba(37, 99, 235, 0.45);
      }
      .nat-listen-prompt {
        font-size: 15px;
        font-weight: 700;
        margin: 4px 0 20px;
      }
      .nat-replay-hint {
        font-size: 12.5px;
        opacity: 0.7;
        margin: 0 0 20px;
      }
      .nat-choices-grid {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 12px;
        max-width: 420px;
        margin: 0 auto;
      }
      .nat-choice-btn {
        min-height: 64px;
        padding: 12px 10px;
        border-radius: 16px;
        border: 2px solid rgba(148, 163, 184, 0.3);
        background: rgba(148, 163, 184, 0.08);
        color: inherit;
        font-size: 24px;
        font-weight: 800;
        cursor: pointer;
        transition: transform 0.12s ease, border-color 0.15s ease, background 0.15s ease;
      }
      .nat-choice-btn:active:not(:disabled) {
        transform: scale(0.97);
      }
      .nat-choice-btn.is-text-choice {
        font-size: clamp(14.5px, 3.8vw, 17.5px);
        line-height: 1.2;
        padding: 12px 8px;
        word-break: break-word;
      }
      .nat-choice-btn.is-correct {
        border-color: #22c55e !important;
        background: rgba(34, 197, 94, 0.2) !important;
        color: #16a34a !important;
      }
      body.dark-theme .nat-choice-btn.is-correct,
      .dark-theme .nat-choice-btn.is-correct,
      [data-theme="dark"] .nat-choice-btn.is-correct {
        color: #4ade80 !important;
      }
      .nat-choice-btn.is-wrong {
        border-color: #ef4444 !important;
        background: rgba(239, 68, 68, 0.18) !important;
        color: #dc2626 !important;
      }
      body.dark-theme .nat-choice-btn.is-wrong,
      .dark-theme .nat-choice-btn.is-wrong,
      [data-theme="dark"] .nat-choice-btn.is-wrong {
        color: #f87171 !important;
      }
      .nat-revealed {
        min-height: 28px;
        margin-top: 16px;
        font-size: 16px;
        font-weight: 700;
        color: #38bdf8;
      }
      .nat-summary-score {
        font-size: 40px;
        font-weight: 900;
        margin: 10px 0 6px;
      }
      .nat-summary-best {
        font-size: 14px;
        opacity: 0.8;
        margin-bottom: 20px;
      }
      .nat-summary-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        justify-content: center;
      }
      .nat-btn-primary {
        padding: 12px 22px;
        border-radius: 14px;
        border: none;
        background: linear-gradient(135deg, #22c55e, #16a34a);
        color: #ffffff;
        font-size: 15px;
        font-weight: 800;
        cursor: pointer;
      }
      .nat-btn-secondary {
        padding: 12px 20px;
        border-radius: 14px;
        border: 1px solid rgba(148, 163, 184, 0.4);
        background: rgba(148, 163, 184, 0.12);
        color: inherit;
        font-size: 15px;
        font-weight: 700;
        cursor: pointer;
      }
    </style>
  `;
}

export function renderNumberAudioTrainerView(containerSelector = '#app-content', options = {}) {
  const container = typeof containerSelector === 'string'
    ? document.querySelector(containerSelector)
    : containerSelector;
  if (!container) return;

  const mode = ['ordinals', 'days_of_week', 'months'].includes(options.mode) ? options.mode : 'cardinals';
  const colId = mode === 'ordinals'
    ? 'ordinal_numbers'
    : (mode === 'days_of_week' || mode === 'months' ? mode : 'numbers');
  const isTextChoiceMode = mode === 'days_of_week' || mode === 'months';
  const allWords = Array.isArray(options.allWords) ? options.allWords : [];
  const onBack = typeof options.onBack === 'function' ? options.onBack : () => {};

  const rawLang = (getInterfaceLanguage() || 'ru').toLowerCase();
  const baseLang = rawLang.split('-')[0];
  if (typeof window !== 'undefined' && window.trackScreen) {
    window.trackScreen(`number_audio_${mode || 'cardinals'}`, 'NumberAudioTrainerView');
  }
  const isRtl = RTL_LOCALES.has(baseLang);
  const s = getNumberAudioTrainerStrings(rawLang);
  const titleText = mode === 'ordinals'
    ? s.ordinalsTitle
    : (mode === 'days_of_week' ? s.daysTitle : (mode === 'months' ? s.monthsTitle : s.cardinalsTitle));
  const titleIcon = mode === 'ordinals'
    ? '🥇'
    : (mode === 'days_of_week' ? '🗓️' : (mode === 'months' ? '📅' : '🔢'));
  const promptText = mode === 'days_of_week'
    ? (s.listenDayPrompt || s.listenPrompt)
    : (mode === 'months' ? (s.listenMonthPrompt || s.listenPrompt) : s.listenPrompt);

  let roundQuestions = buildNumberAudioQuestions(mode, null, rawLang);
  let qIndex = 0;
  let correctCount = 0;
  let autoNextTimer = null;
  let sessionToken = 0;

  function clearAudioAndTimers() {
    sessionToken += 1;
    if (autoNextTimer) {
      clearTimeout(autoNextTimer);
      autoNextTimer = null;
    }
    try { stopAllAudio(); } catch (_) {}
  }

  async function speakCurrent(text, btnEl) {
    try { stopAllAudio(); } catch (_) {}
    if (btnEl) btnEl.classList.add('is-playing');
    try {
      await speakWordAsync(text, null, 1.0);
    } catch (_) {}
    if (btnEl) btnEl.classList.remove('is-playing');
  }

  function renderQuestion() {
    clearAudioAndTimers();
    const token = sessionToken;
    const q = roundQuestions[qIndex];
    if (!q) {
      renderSummary();
      return;
    }
    let isAnswered = false;
    const pct = Math.round((qIndex / roundQuestions.length) * 100);

    container.innerHTML = `
      ${getStylesHtml()}
      <div class="nat-page" dir="${isRtl ? 'rtl' : 'ltr'}">
        <div class="nat-topbar">
          <button type="button" class="nat-back-btn" id="fav-view-back-btn">‹ ${escapeHtml(s.backBtn)}</button>
          <span class="nat-progress-pill">${qIndex + 1} / ${roundQuestions.length}</span>
        </div>
        <div class="nat-card">
          <h2 class="nat-title">${titleIcon} ${escapeHtml(titleText)}</h2>
          <div class="nat-progress-bar"><div class="nat-progress-fill" style="width:${pct}%"></div></div>
          <button type="button" class="nat-speaker-btn" id="nat-replay-btn" aria-label="Play audio">
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path>
            </svg>
          </button>
          <p class="nat-listen-prompt">${escapeHtml(promptText)}</p>
          <div class="nat-choices-grid" dir="${isTextChoiceMode ? (isRtl ? 'rtl' : 'ltr') : 'ltr'}">
            ${q.choices.map((ch) => `
              <button type="button" class="nat-choice-btn${isTextChoiceMode ? ' is-text-choice' : ''}" data-choice="${escapeHtml(ch)}">${escapeHtml(ch)}</button>
            `).join('')}
          </div>
          <div class="nat-revealed" id="nat-revealed" dir="${isTextChoiceMode ? (isRtl ? 'rtl' : 'ltr') : 'ltr'}"></div>
        </div>
      </div>
    `;

    const backBtn = container.querySelector('#fav-view-back-btn');
    const replayBtn = container.querySelector('#nat-replay-btn');
    const revealedEl = container.querySelector('#nat-revealed');
    const choiceBtns = container.querySelectorAll('.nat-choice-btn');

    backBtn?.addEventListener('click', () => {
      clearAudioAndTimers();
      onBack();
    });

    replayBtn?.addEventListener('click', () => {
      try { triggerHaptic('light'); } catch (_) {}
      speakCurrent(q.spoken, replayBtn);
    });

    choiceBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (isAnswered) return;
        isAnswered = true;
        const picked = btn.getAttribute('data-choice');
        const isCorrect = picked === q.display;

        choiceBtns.forEach((b) => {
          b.disabled = true;
          const v = b.getAttribute('data-choice');
          if (v === q.display) b.classList.add('is-correct');
          else if (b === btn && !isCorrect) b.classList.add('is-wrong');
        });

        if (isCorrect) {
          correctCount += 1;
          try { addWeeklyXP(1); } catch (_) {}
          try { playSuccessSound(); } catch (_) {}
        } else {
          try { playErrorSound(); } catch (_) {}
        }

        if (revealedEl) {
          const spokenLabel = isTextChoiceMode
            ? q.spoken.charAt(0).toUpperCase() + q.spoken.slice(1)
            : q.spoken;
          revealedEl.textContent = `«${spokenLabel}» — ${q.display}`;
        }

        autoNextTimer = setTimeout(() => {
          if (token !== sessionToken) return;
          qIndex += 1;
          if (qIndex < roundQuestions.length) {
            renderQuestion();
          } else {
            renderSummary();
          }
        }, 1250);
      });
    });

    speakCurrent(q.spoken, replayBtn);
  }

  function renderSummary() {
    clearAudioAndTimers();
    const total = roundQuestions.length;
    const pct = Math.round((correctCount / total) * 100);
    const passed = pct >= 80;

    const bestKey = `myduo_time_best_${colId}`;
    let bestScore = correctCount;
    try {
      const prevBest = Number(localStorage.getItem(bestKey) || 0);
      if (correctCount > prevBest) {
        localStorage.setItem(bestKey, String(correctCount));
      } else {
        bestScore = prevBest;
      }
    } catch (_) {}

    if (passed) {
      try { playFanfareSound(); } catch (_) {}
      // Mark collection completed + mark all collection words mastered so CEFR Matrix & Smart Course update
      try {
        const rawDone = localStorage.getItem('myduo_completed_collections');
        const parsedDone = rawDone ? JSON.parse(rawDone) : [];
        const doneSet = new Set(Array.isArray(parsedDone) ? parsedDone.map(String) : []);
        const wasAlreadyDone = doneSet.has(colId);
        doneSet.add(colId);
        localStorage.setItem('myduo_completed_collections', JSON.stringify([...doneSet]));

        if (allWords.length > 0) {
          const colWords = getCollectionWords(colId, allWords);
          const uId = getEffectiveUserId();
          const progKey = `progress_${uId}`;
          const progMap = getUserProgress() || {};
          for (const w of colWords) {
            if (!w || w.id == null) continue;
            const prev = progMap[w.id] || progMap[String(w.id)] || {};
            progMap[w.id] = {
              ...prev,
              mastered: true,
              stage: 'mastered',
              inputCorrect: Math.max(1, Number(prev.inputCorrect || 0)),
              lastReviewed: Date.now(),
            };
          }
          localStorage.setItem(progKey, JSON.stringify(progMap));
        }
        try { addWeeklyXP(wasAlreadyDone ? 5 : 15); } catch (_) {}
        try { pushUserDataToCloud(null, null, true); } catch (_) {}
      } catch (_) {}
      if (typeof window !== 'undefined' && window._returnToSmartPath && typeof window._completeSmartPathStep === 'function') {
        window._completeSmartPathStep({ delayMs: 1200 });
      }
    }

    container.innerHTML = `
      ${getStylesHtml()}
      <div class="nat-page" dir="${isRtl ? 'rtl' : 'ltr'}">
        <div class="nat-topbar">
          <button type="button" class="nat-back-btn" id="fav-view-back-btn">‹ ${escapeHtml(s.backBtn)}</button>
        </div>
        <div class="nat-card">
          <div style="font-size: 52px;">${passed ? '🏆' : '🎧'}</div>
          <h2 class="nat-title" style="margin-top:8px;">${escapeHtml(passed ? s.passTitle : s.failTitle)}</h2>
          <div class="nat-summary-score">${correctCount} / ${total} (${pct}%)</div>
          <div class="nat-summary-best">${escapeHtml(s.bestLabel)}: ${bestScore} / ${total}</div>
          <div class="nat-summary-actions">
            <button type="button" class="nat-btn-secondary" id="nat-retry-btn">${escapeHtml(s.retryBtn)}</button>
            <button type="button" class="nat-btn-primary" id="nat-done-btn">${escapeHtml(s.doneBtn)}</button>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#fav-view-back-btn')?.addEventListener('click', () => {
      try { window._cancelSmartPathReturn?.(); } catch (_) {}
      onBack();
    });
    container.querySelector('#nat-done-btn')?.addEventListener('click', () => {
      if (passed && typeof window !== 'undefined' && window._returnToSmartPath && typeof window._completeSmartPathStep === 'function') {
        window._completeSmartPathStep({ delayMs: 0 });
        return;
      }
      try { window._cancelSmartPathReturn?.(); } catch (_) {}
      onBack();
    });
    container.querySelector('#nat-retry-btn')?.addEventListener('click', () => {
      try { window._cancelSmartPathReturn?.(); } catch (_) {}
      roundQuestions = buildNumberAudioQuestions(mode, null, rawLang);
      qIndex = 0;
      correctCount = 0;
      renderQuestion();
    });
  }

  renderQuestion();
}
