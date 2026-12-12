(() => {
  'use strict';
  const translations = {
    'Admin Portal':'Administrator paneli',
    'Sinf yoki sinf rahbarini qidiring...':'Search class or homeroom teacher...',
    'Sinf yoki sinf rahbarini qidirish':'Search class or homeroom teacher',
    'Sinflar bazadan yuklanadi':'Classes are loaded from the database',
    'Sinflar yuklanmoqda…':'Loading classes…',
    'Sinf rahbari:':'Homeroom teacher:',
    'Belgilanmagan':'Not assigned',
    'Sinfni ochish →':'Open class →',
    'Tahrirlash':'Edit',
    'Arxivlash':'Archive',
    'Sinf nomi':'Class name',
    'Sinf bosqichi (ixtiyoriy)':'Grade level (optional)',
    'Sinf rahbari':'Homeroom teacher',
    'Rahbar belgilanmagan':'No teacher assigned',
    'O‘qituvchilar yuklanmadi':'Teachers could not be loaded',
    'Saqlanmoqda…':'Saving…',
    'Yangi sinf qo‘shish':'Add a new class',
    'Sinfni tahrirlash':'Edit class',
    'Sinf ma’lumotlari':'Class details',
    'Bekor qilish':'Cancel',
    'Saqlash':'Save',
    'Sinf bosqichi 1 dan 12 gacha bo‘lishi kerak.':'Grade level must be between 1 and 12.',
    'Sinf nomini kiriting.':'Enter a class name.',
    'Bu nomdagi sinf mavjud.':'A class with this name already exists.',
    'Sinf ma’lumotlari yangilandi.':'Class details updated.',
    'Yangi sinf qo‘shildi.':'New class added.',
    'Sinf arxivlandi.':'Class archived.',
    'Bu sinfda faol o‘quvchilar bor. Avval ularni boshqa sinfga o‘tkazing.':'This class still has active students. Move them to another class first.',
    'Bu sinfni arxivlashni xohlaysizmi? Sinf o‘chmaydi, faolsizlantiriladi.':'Archive this class? It will be deactivated, not deleted.',
    'Qidiruv bo‘yicha sinf topilmadi.':'No classes match your search.',
    'Qidiruv yoki filtr bo‘yicha o‘quvchi topilmadi.':'No students match the search or filter.',
    'Bu sinfda faol o‘quvchi yo‘q.':'No active students in this class.',
    'Faol sinflar topilmadi.':'No active classes found.',
    'Birinchi sinfni yaratish':'Create the first class',
    'Sinf yoki sinf rahbarini qidirish':'Search class or homeroom teacher',
    'O‘quvchi, ota-ona ismi yoki telefonini qidiring...':'Search student, parent name, or phone...',
    'O‘quvchi yoki ota-ona telefonini qidirish':'Search student or parent phone',
    'Barcha holatlar':'All statuses',
    'To‘langan':'Paid',
    'Qisman':'Partial',
    'To‘lanmagan':'Unpaid',
    'Qarz miqdori bo‘yicha':'By highest debt',
    'Alifbo tartibida (A–Z)':'Alphabetical (A–Z)','Dashboard':'Boshqaruv paneli','Classes':'Sinflar','Payments':'To‘lovlar','Debtors':'Qarzdorlar',
    'Add New Student':'Yangi o‘quvchi qo‘shish','Pricing':'Narxlar','Settings':'Sozlamalar','Teachers':'O‘qituvchilar','History':'Tarix',
    'Sign Out':'Chiqish','Main Navigation':'Asosiy menyu','SchoolPay':'SchoolPay','Administrator Preferences':'Administrator sozlamalari',
    'Meal Pricing Management':'Ovqatlanish narxlarini boshqarish','Configure the monthly school meal fee and schedule future price changes without altering historical records.':'Maktab ovqatlanishining oylik narxini belgilang. Yangi narx oldingi hisob-kitoblarni o‘zgartirmaydi.',
    'Active Monthly Meal Fee':'Amaldagi oylik to‘lov','Active':'Faol','Schedule New Meal Price':'Yangi narx belgilash',
    'Changing the price will never modify or erase previous payment records.':'Narxni o‘zgartirish oldingi to‘lov yozuvlariga ta’sir qilmaydi.',
    'New Monthly Fee (UZS)':'Yangi oylik narx (UZS)','Effective From Billing Period':'Qaysi hisob-kitob davridan boshlab',
    'Update Meal Price':'Narxni yangilash','Price Change History':'Narxlar o‘zgarishi tarixi','Immutable audit trail of all meal fee adjustments':'Barcha narx o‘zgarishlari tarixi',
    'Effective Date':'Amal qilish sanasi','Previous Price':'Oldingi narx','New Price':'Yangi narx','Updated By':'Kim o‘zgartirdi',
    'Confirm Meal Price Change?':'Narx o‘zgarishini tasdiqlaysizmi?','Cancel':'Bekor qilish',
    'Settings':'Sozlamalar','Manage administrator profile, language, appearance, notification sounds, and status indicator colors.':'Administrator profili, til, ko‘rinish, bildirishnomalar va holat ranglarini boshqaring.',
    'Administrator Profile':'Administrator profili','Change Profile Photo':'Profil rasmini o‘zgartirish','First Name':'Ism','Last Name':'Familiya',
    'Administrator Email':'Administrator email manzili','Language Settings':'Til sozlamalari',
    'Switch the application between English, Uzbek Latin, and Uzbek Cyrillic.':'Platforma tilini inglizcha, o‘zbek lotin yoki o‘zbek kirill tiliga almashtiring.',
    'Uzbek Latin (UZ)':'O‘zbekcha (Lotin)','Appearance & Theme':'Ko‘rinish va mavzu','Choose light or dark workspace mode.':'Yorug‘ yoki qorong‘i ko‘rinishni tanlang.',
    'Light Mode':'Yorug‘ rejim','Dark Mode':'Qorong‘i rejim','Notifications':'Bildirishnomalar',
    'Enable notification sounds on payment':'To‘lovda ovozli bildirishnoma','Billing cycle reminder (5th of month)':'Hisob-kitob davri eslatmasi (oyning 5-kuni)',
    'Payment Status Colors':'To‘lov holati ranglari','Green (Default)':'Yashil (standart)','Amber (Default)':'Sariq (standart)','Red (Default)':'Qizil (standart)',
    'Save Settings':'Sozlamalarni saqlash','Class Selection':'Sinfni tanlash','Select class...':'Sinfni tanlang...',
    'Student Full Name':'O‘quvchining to‘liq ismi','Parent / Guardian Full Name':'Ota-ona yoki vasiy F.I.Sh.','Parent Phone':'Ota-ona telefon raqami',
    'Telegram Username':'Telegram foydalanuvchi nomi','Additional Notes (Optional)':'Qo‘shimcha izoh (ixtiyoriy)',
    'Save Student':'O‘quvchini saqlash','Student Registration Form':'O‘quvchini ro‘yxatga olish',
    'Register an individual student or bulk-import a class roster from an Excel spreadsheet.':'O‘quvchini alohida qo‘shing yoki Excel faylidan sinf ro‘yxatini import qiling.',
    'Excel Student Import':'Excel orqali o‘quvchilarni import qilish','Upload':'Yuklash','Preview':'Ko‘rib chiqish',
    'Import & Save 3 Students':'3 nafar o‘quvchini import qilish','Classes Management':'Sinflarni boshqarish',
    'Select any class to inspect student rosters, homeroom teachers, and payment progress.':'O‘quvchilar ro‘yxati, sinf rahbari va to‘lov holatini ko‘rish uchun sinfni tanlang.',
    'Open Class →':'Sinfni ochish →','Students':'O‘quvchilar','Paid':'To‘langan','Partial':'Qisman to‘langan','Unpaid':'To‘lanmagan',
    'Dashboard Overview':'Boshqaruv paneli','School-wide meal fee collection, student payment statuses, and daily administrative activity.':'Maktab bo‘yicha ovqatlanish to‘lovlari, o‘quvchilar holati va kunlik boshqaruv faoliyati.',
    'Record Payment':'To‘lov kiritish','Total Students':'Jami o‘quvchilar','Total Classes':'Jami sinflar','Total Teachers':'Jami o‘qituvchilar',
    'Total Money Collected':'Jami yig‘ilgan mablag‘','Outstanding Debt':'Mavjud qarzdorlik','Fully Paid Students':'To‘liq to‘laganlar',
    'Partially Paid Students':'Qisman to‘laganlar','Unpaid Students':'To‘lamaganlar','Financial Analytics':'Moliyaviy tahlil',
    'Student Payment Overview':'O‘quvchilar to‘lovlari','Debtor Overview':'Qarzdorlar haqida','View All →':'Barchasini ko‘rish →',
    'Recent Payments':'So‘nggi to‘lovlar','Latest recorded student meal transactions':'Oxirgi qayd etilgan o‘quvchi to‘lovlari',
    'All Payments →':'Barcha to‘lovlar →','Recent Activity':'So‘nggi faoliyat','Full Audit Log →':'To‘liq harakatlar tarixi →',
    'Payments Management':'To‘lovlarni boshqarish','Record full or partial meal payments and track real-time student balances.':'To‘liq yoki qisman to‘lovlarni kiriting va o‘quvchi balansini kuzating.',
    'All':'Barchasi','All Classes':'Barcha sinflar','Search student name...':'O‘quvchi ismini qidiring...','Carried forward':'Ko‘chirilgan','Transferred to next month':'Keyingi oyga ko‘chirilgan','Record payment':'To‘lov','Outstanding balance:':'Qarz qoldig‘i:','Payment amount (UZS)':'To‘lov summasi (UZS)','Payment method':'To‘lov usuli','Note':'Izoh','Cash':'Naqd','Other':'Boshqa','Please check the payment amount.':'To‘lov summasini tekshiring.','Payment reversed.':'To‘lov bekor qilindi.','The reversal reason must contain at least 5 characters.':'Tuzatish sababi kamida 5 belgidan iborat bo‘lishi kerak.','Reason for reversing this payment (at least 5 characters):':'Ushbu to‘lovni bekor qilish sababi (kamida 5 belgi):','Student Name':'O‘quvchi ismi','Class':'Sinf',
    'Monthly Fee':'Oylik narx','Amount Paid':'To‘langan summa','Remaining':'Qolgan summa','Status':'Holat','Last Payment':'Oxirgi to‘lov','Action':'Amal',
    'Pay':'To‘lash','Confirm & Save':'Tasdiqlash va saqlash','Confirm Payment':'To‘lovni tasdiqlash',
    'Amount Received (UZS)':'Qabul qilingan summa (UZS)','Current Monthly Fee':'Joriy oylik narx',
    'Search debtor, parent, or phone...':'Qarzdor, ota-ona yoki telefonni qidiring...',
    'Refresh':'Yangilash',
    'Download CSV':'CSV yuklab olish',
    'Inactive debtor':'Faol emas · qarzdor',
    'Current + previous debt':'Joriy + oldingi qarz',
    'Current debt':'Joriy qarz',
    'Previous debt':'Oldingi qarz',
    'No debtors match your search or class filter.':'Qidiruv yoki sinf filtri bo‘yicha qarzdor topilmadi.',
    'No calculated debtors yet.':'Hozircha hisoblangan qarzdorlik mavjud emas.',
    'No debtors found for export.':'Eksport qilish uchun qarzdorlar topilmadi.',
    'All active and archived students':'Barcha faol va arxivlangan o‘quvchilar',
    'Filtered debtors':'Filtrlangan qarzdorlar',
    'Total Debtors Management':'Qarzdorlarni boshqarish','Track all students with current or carried-forward balances and contact parents directly.':'Joriy va oldingi davrlardan qolgan qarzdorliklarni kuzating.',
    'Total Number of Debtors':'Jami qarzdorlar','Total Outstanding Debt':'Jami qarzdorlik','Highest Single Debt':'Eng katta qarz',
    'Sort: Highest Debt':'Qarz miqdori bo‘yicha','Sort: Alphabetical':'Alifbo bo‘yicha','Student Full Name':'O‘quvchining F.I.Sh.',
    'Parent / Guardian Phone':'Ota-ona yoki vasiy telefoni','Current Debt':'Joriy qarz','Prev. Debt':'Oldingi qarz','Total Debt':'Jami qarz',
    'Financial History & Audit Log':'Moliyaviy tarix va harakatlar jurnali','Historical Payment Records':'Oldingi to‘lovlar',
    'Administrative Audit Log':'Administrator harakatlari jurnali','Payment Date':'To‘lov sanasi','Billing Period':'Hisob-kitob davri',
    'Payment History':'To‘lovlar tarixi','Complete chronological ledger with debt carry-forward traceability':'Qarzlar ko‘chirilishi bilan to‘liq xronologik yozuvlar',
    'Teachers Directory':'O‘qituvchilar ro‘yxati','Manage teaching staff, subject assignments, and homeroom class responsibilities.':'O‘qituvchilar, fanlar va sinf rahbarliklarini boshqaring.',
    'Add Teacher':'O‘qituvchi qo‘shish','Total Teachers':'Jami o‘qituvchilar','Class Assignments':'Sinf rahbarliklari',
    'Every class has a homeroom teacher':'Har bir sinfning rahbari mavjud','Teacher Details':'O‘qituvchi ma’lumotlari',
    'Full Name':'To‘liq ism','Phone Number':'Telefon raqami','Subject Taught':'O‘qitadigan fani','Assigned Class (Optional)':'Biriktirilgan sinf (ixtiyoriy)',
    'None':'Yo‘q','Save Teacher':'O‘qituvchini saqlash','Edit':'Tahrirlash','Search':'Qidirish','Search...':'Qidirish...',
    'Alphabetical (A–Z)':'Alifbo tartibida (A–Z)','Sort: Alphabetical (A–Z)':'Alifbo tartibida (A–Z)',
    'PAID':'TO‘LANGAN','PARTIAL':'QISMAN','UNPAID':'TO‘LANMAGAN','Administrator Sign In':'Administrator kirishi',
    'Authorized school administrator access only.':'Faqat ruxsat berilgan maktab administratorlari uchun.',
    'Email or Username':'Email yoki foydalanuvchi nomi','Password':'Parol','Remember me':'Meni eslab qol',
    'Forgot password?':'Parolni unutdingizmi?','Sign In to SchoolPay':'SchoolPay tizimiga kirish',
    'Refresh':'Yangilash','Student':'O‘quvchi','Debt':'Qarz','In debt':'Qarzdor','Posted':'Qayd etilgan',
    'Active students':'Faol o‘quvchilar','Active classes':'Faol sinflar','Active teachers':'Faol o‘qituvchilar',
    'Outstanding balances across all periods':'Barcha davrlar bo‘yicha qarzdorlik','Fully paid this period':'Bu davrda to‘liq to‘laganlar',
    'Partially paid this period':'Bu davrda qisman to‘laganlar','Unpaid this period':'Bu davrda to‘lamaganlar',
    'No billing period is open for this month':'Bu oy uchun hisob-kitob davri ochilmagan','No billing period is open':'Hisob-kitob davri ochilmagan',
    'Debt data could not be loaded':'Qarzdorlik ma’lumotlari yuklanmadi','Payment data could not be loaded':'To‘lov ma’lumotlari yuklanmadi',
    'All posted payments':'Barcha qayd etilgan to‘lovlar','Payment totals could not be loaded':'To‘lovlar jami hisoblanmadi',
    'No debtors found.':'Qarzdorlar topilmadi.','No payments recorded yet.':'Hozircha to‘lovlar yo‘q.',
    'No recent administrative activity.':'Hozircha boshqaruv harakatlari yo‘q.',
    'Activity history is temporarily unavailable.':'Faoliyat tarixi vaqtincha mavjud emas.',
    'No posted payments available for the chart yet.':'Grafik uchun tasdiqlangan to‘lovlar hali mavjud emas.',
    'Recent payments could not be loaded.':'So‘nggi to‘lovlarni yuklab bo‘lmadi.',
    'Financial analytics are temporarily unavailable.':'Moliyaviy tahlil vaqtincha mavjud emas.',
    'Dashboard data could not be loaded':'Boshqaruv paneli ma’lumotlari yuklanmadi'
  };
  const dynamicEnglish = {
    'O‘quvchi ismini qidiring...':'Search student name...',
    'O‘quvchi, ota-ona ismi yoki telefonini qidiring...':'Search student, parent name, or phone...',
    'Ko‘chirilgan':'Carried forward',
    'Keyingi oyga ko‘chirilgan':'Carried forward',
    'Qarz qoldig‘i:':'Outstanding balance:',
    'To‘lov summasi (UZS)':'Payment amount (UZS)',
    'To‘lov usuli':'Payment method',
    'Izoh':'Note',
    'Naqd':'Cash',
    'Boshqa':'Other',
    'To‘lov':'Record payment',
    'To‘lov summasini tekshiring.':'Please check the payment amount.',
    'To‘lov bekor qilindi.':'Payment reversed.',
    'Tuzatish sababi kamida 5 belgidan iborat bo‘lishi kerak.':'The reversal reason must contain at least 5 characters.',
    'Ushbu to‘lovni bekor qilish sababi (kamida 5 belgi):':'Reason for reversing this payment (at least 5 characters):',
    'To‘langan':'Paid','Qisman':'Partial','To‘lanmagan':'Unpaid','Barchasi':'All',
    'Qarzdorlar yo‘q.':'No debtors found.','Hozircha to‘lov yo‘q.':'No payments recorded yet.',
    'Hozircha to‘lovlar tarixi mavjud emas.':'No payment history yet.','Audit yozuvlari hali mavjud emas.':'No audit records yet.',
    'O‘quvchi topilmadi':'Student not found','O‘quvchi tanlanmagan':'No student selected',
    'Hisoblanmagan':'Not calculated','Qarzdor':'In debt','Qisman to‘langan':'Partially paid',
    'Narx belgilanmagan':'Price not configured','Narx hali belgilanmagan':'Price not configured',
    'O‘qituvchi qo‘shish':'Add teacher','O‘qituvchi ma’lumotlari':'Teacher details',
    'O‘quvchini tahrirlash':'Edit student','To‘lovni qayd etish':'Record payment',
    'Saqlash':'Save','Bekor qilish':'Cancel','Qidirish':'Search',
    'Sinflar yuklanmoqda…':'Loading classes…','O‘quvchilar va to‘lovlar yuklanmoqda…':'Loading students and payments…',
    'To‘lovlar tarixi yuklanmoqda…':'Loading payment history…','Qarzdorlar yuklanmoqda…':'Loading debtors…',
    'To‘lovlar yuklanmoqda…':'Loading payments…','O‘qituvchilar bazadan yuklanmoqda…':'Loading teachers from database…',
    'Ma’lumot bazadan olinadi':'Data is loaded from the database',
    'Hozircha o‘qituvchi kiritilmagan.':'No teachers added yet.',
    'Bu davr uchun ma’lumot topilmadi.':'No records found for this period.',
    'Bu sinfda hali o‘quvchi yo‘q.':'No students in this class yet.',
    'Narxlar tarixi hozircha bo‘sh.':'No price history yet.'
  };
  // Reverse the static English -> Uzbek dictionary so dynamic Uzbek labels can return to English.
  const englishFromUzbek = Object.fromEntries(Object.entries(translations).map(([english, uzbek]) => [uzbek, english]));
  const toCyrillic = (s) => {
    const pairs = [['o‘','ў'],['g‘','ғ'],['sh','ш'],['ch','ч'],['yo','ё'],['yu','ю'],['ya','я'],['ye','е'],['ng','нг']];
    let value = s;
    for (const [a,b] of pairs) value = value.replace(new RegExp(a,'gi'), m => m === m.toUpperCase() ? b.toUpperCase() : (m[0] === m[0].toUpperCase() ? b[0].toUpperCase()+b.slice(1) : b));
    const map = {'a':'а','b':'б','d':'д','e':'е','f':'ф','g':'г','h':'ҳ','i':'и','j':'ж','k':'к','l':'л','m':'м','n':'н','o':'о','p':'п','q':'қ','r':'р','s':'с','t':'т','u':'у','v':'в','x':'х','y':'й','z':'з','A':'А','B':'Б','D':'Д','E':'Е','F':'Ф','G':'Г','H':'Ҳ','I':'И','J':'Ж','K':'К','L':'Л','M':'М','N':'Н','O':'О','P':'П','Q':'Қ','R':'Р','S':'С','T':'Т','U':'У','V':'В','X':'Х','Y':'Й','Z':'З'};
    return [...value].map(ch => map[ch] || ch).join('');
  };
  window.schoolpayToCyrillic = toCyrillic;
  const langKey = 'schoolpay:language';
  const getLang = () => { try { return localStorage.getItem(langKey) || 'uz'; } catch { return 'uz'; } };
  const translate = (lang) => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (!node.nodeValue.trim()) continue;
      if (node.__schoolpayOriginal === undefined) node.__schoolpayOriginal = node.nodeValue;
      const original = node.__schoolpayOriginal;
      const key = original.trim();
      const countSuffix = key.match(/^(.*?)(\s+\(\d+\))$/);
      const baseKey = countSuffix ? countSuffix[1] : key;
      const suffix = countSuffix ? countSuffix[2] : '';
      if (lang === 'en') {
        const translated = dynamicEnglish[baseKey] || englishFromUzbek[baseKey] || baseKey;
        node.nodeValue = original.replace(key, translated + suffix);
        continue;
      }
      const uz = translations[baseKey] || (englishFromUzbek[baseKey] ? baseKey : null);
      if (!uz) continue;
      const rendered = lang === 'cyrl' ? toCyrillic(uz) : uz;
      node.nodeValue = original.replace(key, rendered + suffix);
    }
    document.querySelectorAll('input[placeholder],button[aria-label],input[aria-label],a[aria-label],title').forEach(el => {
      const attr = el.tagName === 'TITLE' ? 'textContent' : (el.hasAttribute('placeholder') ? 'placeholder' : 'aria-label');
      const current = attr === 'textContent' ? el.textContent.trim() : el.getAttribute(attr);
      const prop='__schoolpayOriginal_'+attr;
      if(el[prop]===undefined)el[prop]=current;
      const value=el[prop];
      if(lang==='en'){el[attr]=dynamicEnglish[value]||englishFromUzbek[value]||value;return;}
      if(translations[value])el[attr]=lang==='cyrl'?toCyrillic(translations[value]):translations[value];
    });
    document.documentElement.lang = lang === 'cyrl' ? 'uz-Cyrl' : lang === 'en' ? 'en' : 'uz';
    document.documentElement.dataset.schoolpayLanguage = lang;
  };
  const previous = window.setLang;
  window.setLang = (lang) => {
    const safeLang = lang === 'cyrl' ? 'cyrl' : lang === 'en' ? 'en' : 'uz';
    try { localStorage.setItem(langKey, safeLang); } catch {}
    if (typeof previous === 'function') previous(document.getElementById('lang-en') ? safeLang : (safeLang === 'en' ? 'uz' : safeLang));
    translate(safeLang);
    window.schoolpayRefreshDashboard?.();
  };
  // Re-translate dynamically rendered database rows and modal content when the language is Cyrillic.
  const observer = new MutationObserver(() => translate(getLang()));
  observer.observe(document.body, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', () => translate(getLang()));
  if (document.readyState !== 'loading') translate(getLang());
})();