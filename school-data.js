import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from './supabase-config.js';

const db = window.schoolpaySupabase || createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
const $ = (s, root=document) => root.querySelector(s);
const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const money = value => new Intl.NumberFormat('uz-UZ').format(Number(value) || 0) + ' UZS';
const toast = (message, type='info') => window.schoolpayToast?.(message, type) || alert(message);

async function fetchAllRows(table, columns, configure = query => query) {
  const pageSize = 500;
  const rows = [];
  for (let from = 0; ; from += pageSize) {
    let query = db.from(table).select(columns);
    query = configure(query);
    const { data, error } = await query.range(from, from + pageSize - 1);
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < pageSize) break;
  }
  return rows;
}

async function loadClasses() {
  const classes = await fetchAllRows('classes',
    'id,name,grade,homeroom_teacher_id,teachers:teachers!classes_homeroom_teacher_id_fkey(full_name,phone)',
    query => query.eq('is_active', true).order('name', { ascending: true }).order('id', { ascending: true }));
  const ids = classes.map(c => c.id);
  const counts = {};
  if (ids.length) {
    const students = await fetchAllRows('students', 'id,class_id',
      query => query.eq('is_active', true).in('class_id', ids).order('id', { ascending: true }));
    for (const student of students) counts[student.class_id] = (counts[student.class_id] || 0) + 1;
  }
  return classes.map(c => ({ ...c, student_count: counts[c.id] || 0 }));
}

async function getActiveTeachers() {
  return fetchAllRows('teachers', 'id,full_name,phone',
    query => query.eq('is_active', true).order('full_name', { ascending: true }).order('id', { ascending: true }));
}

function ensureClassStyles() {
  if (document.getElementById('schoolpay-class-styles')) return;
  const style = document.createElement('style');
  style.id = 'schoolpay-class-styles';
  style.textContent = `
    [data-class-card][hidden]{display:none!important}
    html.dark body{background:#0b1120!important;color:#e2e8f0!important}
    html.dark .bg-light-background,html.dark .bg-light-surface-container-lowest,html.dark .bg-light-surface-bright{background-color:#0f172a!important}
    html.dark .bg-light-surface-container-low{background-color:#1e293b!important}
    html.dark .bg-light-surface-container{background-color:#26334a!important}
    html.dark [class*="text-light-on-surface"]{color:#f1f5f9!important}
    html.dark [class*="text-light-on-surface-variant"]{color:#cbd5e1!important}
    html.dark [class*="border-light-outline"]{border-color:#334155!important}
    html.dark input,html.dark select{background:#1e293b!important;color:#f1f5f9!important;border-color:#475569!important}
    #schoolpay-class-modal{position:fixed;inset:0;z-index:100;display:grid;place-items:center;padding:16px;background:rgba(2,6,23,.64)}
    #schoolpay-class-modal[hidden]{display:none}
    #schoolpay-class-modal .sp-modal-card{width:min(100%,480px);max-height:90vh;overflow:auto;background:#fff;color:#0f172a;border-radius:16px;padding:24px;box-shadow:0 24px 80px rgba(0,0,0,.3)}
    html.dark #schoolpay-class-modal .sp-modal-card{background:#0f172a;color:#f1f5f9}
    #schoolpay-class-modal label{display:block;font-size:13px;font-weight:600;margin:12px 0 6px}
    #schoolpay-class-modal input,#schoolpay-class-modal select{width:100%;min-height:44px;border:1px solid #94a3b8;border-radius:8px;padding:8px 12px}
  `;
  document.head.append(style);
}

function ensureClassModal() {
  ensureClassStyles();
  let modal = document.getElementById('schoolpay-class-modal');
  if (modal) return modal;
  modal = document.createElement('div');
  modal.id = 'schoolpay-class-modal';
  modal.hidden = true;
  modal.innerHTML = `<div class="sp-modal-card" role="dialog" aria-modal="true" aria-labelledby="sp-class-modal-title">
    <div class="flex items-center justify-between gap-3"><h2 id="sp-class-modal-title" class="text-xl font-bold">Sinf ma’lumotlari</h2><button type="button" id="sp-class-close" class="rounded px-3 py-2 border" aria-label="Yopish">✕</button></div>
    <form id="sp-class-form">
      <label for="sp-class-name">Sinf nomi</label><input id="sp-class-name" maxlength="30" required placeholder="Masalan, 5-A">
      <label for="sp-class-grade">Sinf bosqichi (ixtiyoriy)</label><input id="sp-class-grade" type="number" min="1" max="12" placeholder="5">
      <label for="sp-class-teacher">Sinf rahbari</label><select id="sp-class-teacher"><option value="">Rahbar belgilanmagan</option></select>
      <div class="mt-5 flex flex-wrap justify-end gap-2"><button type="button" id="sp-class-cancel" class="rounded border px-4 py-2">Bekor qilish</button><button type="submit" id="sp-class-save" class="rounded bg-blue-700 text-white px-4 py-2">Saqlash</button></div>
    </form>
  </div>`;
  document.body.append(modal);
  const close = () => { modal.hidden = true; };
  modal.querySelector('#sp-class-close').addEventListener('click', close);
  modal.querySelector('#sp-class-cancel').addEventListener('click', close);
  modal.addEventListener('click', event => { if (event.target === modal) close(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && !modal.hidden) close(); });
  return modal;
}

async function openClassEditor(classRecord = null) {
  const modal = ensureClassModal();
  const form = modal.querySelector('#sp-class-form');
  const name = modal.querySelector('#sp-class-name');
  const grade = modal.querySelector('#sp-class-grade');
  const teacher = modal.querySelector('#sp-class-teacher');
  const save = modal.querySelector('#sp-class-save');
  const title = modal.querySelector('#sp-class-modal-title');
  title.textContent = classRecord ? 'Sinfni tahrirlash' : 'Yangi sinf qo‘shish';
  name.value = classRecord?.name || '';
  grade.value = classRecord?.grade ?? '';
  save.disabled = true;
  teacher.innerHTML = '<option value="">Yuklanmoqda…</option>';
  try {
    const teachers = await getActiveTeachers();
    teacher.innerHTML = '<option value="">Rahbar belgilanmagan</option>' +
      teachers.map(t => `<option value="${esc(t.id)}">${esc(t.full_name)}${t.phone ? ' · '+esc(t.phone) : ''}</option>`).join('');
    teacher.value = classRecord?.homeroom_teacher_id || '';
  } catch (error) {
    teacher.innerHTML = '<option value="">O‘qituvchilar yuklanmadi</option>';
    toast('O‘qituvchilar ro‘yxatini yuklab bo‘lmadi: ' + error.message, 'error');
  }
  save.disabled = false;
  modal.hidden = false;
  name.focus();
  form.onsubmit = async event => {
    event.preventDefault();
    const cleanName = name.value.trim().replace(/\s+/g, ' ');
    const gradeNumber = grade.value.trim() ? Number(grade.value) : null;
    if (!cleanName) return toast('Sinf nomini kiriting.', 'error');
    if (gradeNumber !== null && (!Number.isInteger(gradeNumber) || gradeNumber < 1 || gradeNumber > 12))
      return toast('Sinf bosqichi 1 dan 12 gacha bo‘lishi kerak.', 'error');
    save.disabled = true; save.textContent = 'Saqlanmoqda…';
    try {
      const payload = { name: cleanName, grade: gradeNumber, homeroom_teacher_id: teacher.value || null };
      let result;
      if (classRecord) result = await db.from('classes').update(payload).eq('id', classRecord.id);
      else result = await db.from('classes').insert(payload);
      if (result.error) throw result.error;
      modal.hidden = true;
      toast(classRecord ? 'Sinf ma’lumotlari yangilandi.' : 'Yangi sinf qo‘shildi.', 'success');
      await initClassList();
    } catch (error) {
      toast(/duplicate|unique/i.test(error.message || '') ? 'Bu nomdagi sinf mavjud.' : 'Saqlashda xatolik: ' + error.message, 'error');
    } finally {
      save.disabled = false; save.textContent = 'Saqlash';
    }
  };
}

async function archiveClass(classId) {
  const { count, error: countError } = await db.from('students').select('id', { count: 'exact', head: true }).eq('class_id', classId).eq('is_active', true);
  if (countError) return toast('Sinf o‘quvchilarini tekshirib bo‘lmadi: ' + countError.message, 'error');
  if (count > 0) return toast('Bu sinfda faol o‘quvchilar bor. Avval ularni boshqa sinfga o‘tkazing.', 'warning');
  if (!confirm('Bu sinfni arxivlashni xohlaysizmi? Sinf o‘chmaydi, faolsizlantiriladi.')) return;
  const { error } = await db.from('classes').update({ is_active: false }).eq('id', classId);
  if (error) return toast('Sinf arxivlanmadi: ' + error.message, 'error');
  toast('Sinf arxivlandi.', 'success');
  await initClassList();
}

async function initClassList() {
  if (window.schoolpayAuthReady) await window.schoolpayAuthReady;
  const grid = $('main section.grid');
  if (!grid) return;
  ensureClassStyles();
  const search = $('#class-search') || $('main input[type="search"]');
  const addButton = $('#create-class');
  if (addButton) addButton.onclick = () => openClassEditor();
  const applySearch = () => {
    const q = (search?.value || '').trim().toLocaleLowerCase('uz');
    const cards = $$('[data-class-card]', grid);
    let shown = 0;
    cards.forEach(card => {
      const match = card.textContent.toLocaleLowerCase('uz').includes(q);
      card.hidden = !match;
      if (match) shown++;
    });
    const empty = grid.querySelector('[data-class-no-results]');
    if (empty) empty.remove();
    if (cards.length && shown === 0) {
      const p = document.createElement('p');
      p.dataset.classNoResults = '1';
      p.className = 'col-span-full p-6 text-center text-light-on-surface-variant';
      p.textContent = 'Qidiruv bo‘yicha sinf topilmadi.';
      grid.append(p);
    }
  };
  if (search && !search.dataset.spBound) {
    search.dataset.spBound = '1';
    search.addEventListener('input', applySearch);
  }
  if (!grid.dataset.spBound) {
    grid.dataset.spBound = '1';
    grid.addEventListener('click', async event => {
      const edit = event.target.closest('[data-edit-class]');
      const archive = event.target.closest('[data-archive-class]');
      if (edit) {
        const item = await db.from('classes').select('id,name,grade,homeroom_teacher_id').eq('id', edit.dataset.editClass).maybeSingle();
        if (item.error || !item.data) return toast('Sinf topilmadi: ' + (item.error?.message || ''), 'error');
        await openClassEditor(item.data);
      } else if (archive) {
        await archiveClass(archive.dataset.archiveClass);
      }
    });
  }
  grid.innerHTML = '<p class="col-span-full p-6 text-center text-light-on-surface-variant">Sinflar yuklanmoqda…</p>';
  try {
    const classes = await loadClasses();
    if (!classes.length) {
      grid.innerHTML = '<div class="col-span-full rounded-xl border border-dashed p-8 text-center"><p class="mb-3 text-light-on-surface-variant">Faol sinflar topilmadi.</p><button id="create-first-class" type="button" class="rounded bg-blue-700 px-4 py-2 text-white min-h-[44px]">Birinchi sinfni yaratish</button></div>';
      $('#create-first-class')?.addEventListener('click', () => openClassEditor());
      return;
    }
    grid.innerHTML = classes.map(c => `<article data-class-card class="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-md p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md">
      <header class="flex items-start justify-between gap-2"><div class="min-w-0"><h2 class="font-headline text-headline-sm text-light-on-surface">${esc(c.name)}</h2>
      <p class="font-body text-body-md text-light-on-surface-variant mt-1">Sinf rahbari: ${esc(c.teachers?.full_name || 'Belgilanmagan')}</p></div>
      <span class="shrink-0 rounded-full bg-light-secondary-container px-2.5 py-1 text-xs">${c.student_count} o‘quvchi</span></header>
      <footer class="flex flex-wrap items-center justify-between gap-2 border-t border-light-outline-variant/50 pt-3 text-sm">
      <a href="../class-details/index.html?id=${encodeURIComponent(c.id)}" class="text-light-primary-container min-h-[44px] inline-flex items-center">Sinfni ochish →</a>
      <div class="flex gap-2"><button type="button" data-edit-class="${esc(c.id)}" class="rounded border border-light-outline-variant px-3 py-2 min-h-[44px] text-light-on-surface">Tahrirlash</button>
      <button type="button" data-archive-class="${esc(c.id)}" class="rounded border border-amber-500 px-3 py-2 min-h-[44px] text-amber-700">Arxivlash</button></div></footer></article>`).join('');
    const summary = $('#class-summary');
    if (summary) summary.textContent = `${classes.length} ta faol sinf · ${classes.reduce((n, item) => n + item.student_count, 0)} nafar o‘quvchi`;
    applySearch();
  } catch (error) {
    grid.innerHTML = `<p class="col-span-full p-6 text-red-600">Sinflarni yuklab bo‘lmadi: ${esc(error.message)}</p>`;
  }
}

const normalizeStudentName = value => String(value ?? '').normalize('NFKC').toLocaleLowerCase('uz').replace(/[’‘`´']/g, '').replace(/[^\p{L}\p{N}]/gu, '');
const normalizeUzPhone = value => {
  let digits = String(value ?? '').replace(/\\D/g, '');
  if (digits.startsWith('998')) digits = digits.slice(3);
  else if (digits.startsWith('0')) digits = digits.slice(1);
  return /^9\\d{8}$/.test(digits) ? '+998' + digits : null;
};

async function initStudentForm() {
  if (window.schoolpayAuthReady) await window.schoolpayAuthReady;
  const form = $('#student-registration-form');
  const successBox = $('#save-success');
  if (!form || !successBox) return;
  const inputs = $$('input,select,textarea', form);
  const [nameInput, classSelect, guardianInput, phoneInput, telegramInput, notesInput] = inputs;
  if (!nameInput || !classSelect || !guardianInput || !phoneInput) return;

  classSelect.innerHTML = '<option value="">Sinflar yuklanmoqda...</option>';
  let classesLoaded = false;
  try {
    const classes = await loadClasses();
    classSelect.innerHTML = '<option value="">Sinfni tanlang...</option>' +
      classes.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
    const wanted = new URLSearchParams(location.search).get('class_id');
    if (wanted && classes.some(c => c.id === wanted)) classSelect.value = wanted;
    classesLoaded = true;
  } catch (error) {
    classSelect.innerHTML = '<option value="">Sinflarni yuklab bo‘lmadi</option>';
    toast('Sinflarni yuklab bo‘lmadi: ' + error.message, 'error');
  }

  const wantedClass = new URLSearchParams(location.search).get('class_id');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!classesLoaded || !classSelect.value) {
      toast('Avval faol sinfni tanlang.', 'error'); return;
    }
    const fullName = nameInput.value.trim().replace(/\\s+/g, ' ');
    const guardianName = guardianInput.value.trim().replace(/\\s+/g, ' ');
    const normalizedPhone = normalizeUzPhone(phoneInput.value);
    if (!fullName || !guardianName || !phoneInput.value.trim()) {
      toast('Majburiy maydonlarni to‘ldiring.', 'error'); return;
    }
    if (!normalizedPhone) {
      toast('Telefon raqamini +998 90 123 45 67 formatida kiriting.', 'error');
      phoneInput.focus(); return;
    }

    const submit = $('button[type="submit"]', form);
    if (submit) { submit.disabled = true; submit.textContent = 'Saqlanmoqda...'; }
    successBox.classList.add('hidden');
    try {
      const existing = await fetchAllRows('students', 'id,full_name,class_id',
        query => query.eq('class_id', classSelect.value).order('id', { ascending: true }));
      const duplicate = existing.some(student =>
        normalizeStudentName(student.full_name) === normalizeStudentName(fullName));
      if (duplicate) {
        toast('Bu o‘quvchi tanlangan sinfda avvaldan mavjud.', 'warning');
        return;
      }

      const { data: createdStudent, error } = await db.from('students').insert({
        full_name: fullName, class_id: classSelect.value,
        guardian_name: guardianName, guardian_phone: normalizedPhone,
        guardian_telegram: telegramInput?.value.trim() || null,
        notes: notesInput?.value.trim() || null
      }).select('id').single();
      if (error) throw error;

      let chargeWarning = '';
      try {
        const now = new Date();
        const start = new Date(now.getFullYear(), now.getMonth() - (now.getDate() < 5 ? 1 : 0), 1);
        const month = start.getFullYear() + '-' + String(start.getMonth() + 1).padStart(2, '0') + '-01';
        const { data: period, error: periodError } = await db.from('billing_periods')
          .select('id,opens_on').eq('period_month', month).maybeSingle();
        if (periodError) throw periodError;
        if (period) {
          const { data: price, error: priceError } = await db.from('meal_prices')
            .select('amount').lte('effective_from', period.opens_on)
            .order('effective_from', { ascending: false }).limit(1).maybeSingle();
          if (priceError) throw priceError;
          if (!price) {
            chargeWarning = ' To‘lov narxi belgilanmagani uchun qarzdorlik yaratilmagan.';
          } else {
            const { error: chargeError } = await db.from('student_charges').insert({
              student_id: createdStudent.id, billing_period_id: period.id,
              amount_due: price.amount, amount_paid: 0
            });
            if (chargeError) throw chargeError;
          }
        } else {
          const { error: openError } = await db.rpc('open_monthly_billing_period', { p_period_month: month });
          if (openError) {
            if (/No meal price/i.test(openError.message)) {
              chargeWarning = ' To‘lov narxi belgilanmagani uchun qarzdorlik yaratilmagan.';
            } else throw openError;
          }
        }
      } catch (chargeError) {
        console.error('Student saved but charge creation failed:', chargeError);
        chargeWarning = ' O‘quvchi saqlandi, ammo qarzdorlik avtomatik yaratilmagan: ' + chargeError.message;
      }

      successBox.classList.remove('hidden');
      const successText = successBox.querySelectorAll('span')[1];
      if (successText) successText.textContent = 'O‘quvchi Supabase bazasiga muvaffaqiyatli saqlandi.' +
        (chargeWarning ? ' To‘lov summasi yoki hisob-kitob davrini tekshiring.' : '');
      form.reset();
      if (wantedClass && classSelect.querySelector(`option[value="${CSS.escape(wantedClass)}"]`)) classSelect.value = wantedClass;
      toast('O‘quvchi bazaga qo‘shildi.' + chargeWarning, chargeWarning ? 'warning' : 'success');
    } catch (error) {
      console.error('Student registration failed:', error);
      toast('O‘quvchi saqlanmadi: ' + (error.message || 'Noma’lum xatolik'), 'error');
    } finally {
      if (submit) { submit.disabled = false; submit.textContent = 'Save Student'; }
    }
  });
}

async function initStudentImport() {
  if (window.schoolpayAuthReady) await window.schoolpayAuthReady;
  const fileInput = $('#student-import-file');
  const preview = $('#student-import-preview');
  const status = $('#student-import-status');
  const importButton = $('#student-import-submit');
  if (!fileInput || !preview || !status || !importButton) return;
  let validRows = [];
  const norm = value => normalizeStudentName(value);
  const field = (row, aliases) => {
    const normalizedAliases = aliases.map(norm);
    const key = Object.keys(row).find(k => normalizedAliases.includes(norm(k)));
    return key ? String(row[key] ?? '').trim() : '';
  };
  fileInput.addEventListener('change', async () => {
    validRows = [];
    importButton.disabled = true;
    preview.innerHTML = '';
    const file = fileInput.files?.[0];
    if (!file) return;
    try {
      if (!window.XLSX) throw new Error('Excel kutubxonasi yuklanmadi. Sahifani yangilang.');
      const workbook = window.XLSX.read(await file.arrayBuffer(), { type: 'array' });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const raw = window.XLSX.utils.sheet_to_json(sheet, { defval: '', raw: false });
      if (!raw.length) throw new Error('Faylda ma’lumot qatorlari topilmadi.');
      const classes = await loadClasses();
      const classMap = new Map(classes.map(x => [norm(x.name), x.id]));
      const existing = await fetchAllRows('students', 'full_name,class_id', query => query.order('id', { ascending: true }));
      const known = new Set(existing.map(x => normalizeStudentName(x.full_name) + '|' + x.class_id));
      const seen = new Set();
      const checked = raw.map((row, index) => {
        const className = field(row, ['class','classname','sinf','sinf nomi','класс','синф','синф номи']);
        const fullName = field(row, ['fullname','studentname','name','oquvchifish','fio','ўқувчифиш','фамилияисмишариф','тўлиқисм']);
        const guardianName = field(row, ['parentname','guardianname','parentguardianname','otaonafish','vasiyfish','отаонафиш','васийфиш']);
        const phone = field(row, ['parentphone','guardianphone','phone','telefon','telefonraqam','отаонателефони','телефонрақам']);
        const telegram = field(row, ['telegram','telegramusername','telegramuser','телеграм']);
        const notes = field(row, ['notes','note','izoh','изоҳ']);
        const classId = classMap.get(norm(className));
        const key = normalizeStudentName(fullName) + '|' + classId;
        let issue = '';
        if (!className || !classId) issue = 'Sinf topilmadi';
        else if (!fullName) issue = 'O‘quvchi ismi kiritilmagan';
        else if (!guardianName) issue = 'Ota-ona ismi kiritilmagan';
        else if (!phone) issue = 'Telefon raqami kiritilmagan';
        else if (!normalizeUzPhone(phone)) issue = 'Telefon raqami noto‘g‘ri';
        else if (known.has(key) || seen.has(key)) issue = 'Takroriy o‘quvchi';
        if (!issue) seen.add(key);
        return { rowNumber: index + 2, className, fullName, guardianName, phone, telegram, notes, classId, issue };
      });
      validRows = checked.filter(x => !x.issue);
      const invalid = checked.filter(x => x.issue);
      status.textContent = validRows.length + ' ta importga tayyor, ' + invalid.length + ' ta xato qator. Xatoli qatorlar import qilinmaydi.';
      preview.innerHTML = '<table class="w-full border-collapse"><thead><tr><th class="p-2 text-left">Qator</th><th class="p-2 text-left">O‘quvchi</th><th class="p-2 text-left">Sinf</th><th class="p-2 text-left">Natija</th></tr></thead><tbody>' +
        checked.slice(0, 12).map(x => '<tr class="border-t"><td class="p-2">' + x.rowNumber + '</td><td class="p-2">' + esc(x.fullName || '—') + '</td><td class="p-2">' + esc(x.className || '—') + '</td><td class="p-2 ' + (x.issue ? 'text-red-600' : 'text-green-700') + '">' + (x.issue || 'Tayyor') + '</td></tr>').join('') +
        '</tbody></table>' + (checked.length > 12 ? '<p class="p-2 text-xs text-slate-500">Birinchi 12 qator ko‘rsatildi. Jami ' + checked.length + ' qator.</p>' : '');
      importButton.disabled = validRows.length === 0;
    } catch (error) {
      status.textContent = 'Fayl tekshirilmadi: ' + error.message;
      importButton.disabled = true;
    }
  });
  importButton.addEventListener('click', async () => {
    if (!validRows.length) return;
    importButton.disabled = true;
    importButton.textContent = 'Import qilinmoqda…';
    try {
      const payload = validRows.map(x => ({
        full_name: x.fullName, class_id: x.classId, guardian_name: x.guardianName,
        guardian_phone: normalizeUzPhone(x.phone), guardian_telegram: x.telegram || null, notes: x.notes || null
      }));
      const { data: inserted, error } = await db.from('students').insert(payload).select('id');
      if (error) throw error;
      let chargeNote = '';
      try {
        const now = new Date();
        const start = new Date(now.getFullYear(), now.getMonth() - (now.getDate() < 5 ? 1 : 0), 1);
        const month = start.getFullYear() + '-' + String(start.getMonth() + 1).padStart(2, '0') + '-01';
        const { data: period, error: periodError } = await db.from('billing_periods').select('id,opens_on').eq('period_month', month).maybeSingle();
        if (periodError) throw periodError;
        if (period) {
          const { data: price, error: priceError } = await db.from('meal_prices').select('amount').lte('effective_from', period.opens_on).order('effective_from', { ascending: false }).limit(1).maybeSingle();
          if (priceError) throw priceError;
          if (price && inserted?.length) {
            const charges = inserted.map(x => ({ student_id: x.id, billing_period_id: period.id, amount_due: price.amount, amount_paid: 0 }));
            const { error: chargeError } = await db.from('student_charges').insert(charges);
            if (chargeError) throw chargeError;
          }
        } else {
          const { error: openError } = await db.rpc('open_monthly_billing_period', { p_period_month: month });
          if (openError && !/No meal price/i.test(openError.message)) throw openError;
          if (openError) chargeNote = ' Hisob-kitob davri ochilmadi: narx sanasini tekshiring.';
        }
      } catch (error) {
        console.error('Imported students but could not create their charges:', error);
        chargeNote = ' O‘quvchilar saqlandi, ammo qarzdorlik yozuvlari avtomatik yaratilmagan: ' + error.message;
      }
      status.textContent = (inserted?.length || 0) + ' nafar o‘quvchi bazaga qo‘shildi.' + chargeNote;
      preview.innerHTML = '';
      fileInput.value = '';
      validRows = [];
      toast((inserted?.length || 0) + ' nafar o‘quvchi import qilindi.' + chargeNote, chargeNote ? 'warning' : 'success');
      importButton.textContent = 'O‘quvchilarni import qilish';
      setTimeout(() => location.reload(), 1200);
    } catch (error) {
      status.textContent = 'Import xatosi: ' + error.message;
      toast('Import amalga oshmadi: ' + error.message, 'error');
      importButton.disabled = false;
      importButton.textContent = 'O‘quvchilarni import qilish';
    }
  });
}

function ensureClassPaymentModal() {
  let dialog = document.getElementById('sp-class-payment-modal');
  if (dialog) return dialog;
  dialog = document.createElement('dialog');
  dialog.id = 'sp-class-payment-modal';
  dialog.className = 'rounded-lg bg-light-surface-container-lowest border border-light-outline-variant shadow-xl p-6 max-w-md w-full backdrop:bg-black/50';
  dialog.innerHTML = `<form id="sp-class-payment-form" class="flex flex-col gap-4">
    <header class="flex items-start justify-between gap-3"><div><h2 class="text-xl font-semibold">To‘lov kiritish</h2><p id="sp-class-payment-student" class="text-sm text-light-on-surface-variant mt-1"></p></div><button type="button" id="sp-class-payment-close" class="rounded border px-3 py-2" aria-label="Yopish">✕</button></header>
    <div class="rounded bg-light-surface-container-low p-3 text-sm"><div class="flex justify-between"><span>Joriy oy to‘lovi:</span><b id="sp-class-payment-monthly"></b></div><div class="flex justify-between mt-1"><span>Oldingi oydan qarz:</span><b id="sp-class-payment-carry"></b></div><div class="flex justify-between mt-1 border-t pt-2"><span>Umumiy qarz:</span><b id="sp-class-payment-due"></b></div><div class="flex justify-between mt-1"><span>Oldin to‘langan:</span><b id="sp-class-payment-paid"></b></div><div class="flex justify-between mt-1"><span>Qolgan:</span><b id="sp-class-payment-remaining"></b></div></div>
    <label class="flex flex-col gap-1 text-sm">To‘lov summasi (so‘m)<input id="sp-class-payment-amount" type="number" min="1" step="1" required class="rounded border p-3 text-base"></label>
    <label class="flex flex-col gap-1 text-sm">To‘lov usuli<select id="sp-class-payment-method" class="rounded border p-3"><option value="cash">Naqd</option><option value="click">Click</option><option value="payme">Payme</option><option value="bank">Bank</option><option value="other">Boshqa</option></select></label>
    <label class="flex flex-col gap-1 text-sm">Izoh (ixtiyoriy)<input id="sp-class-payment-note" maxlength="500" class="rounded border p-3"></label>
    <footer class="flex justify-end gap-2"><button type="button" id="sp-class-payment-cancel" class="rounded border px-4 py-2 min-h-[44px]">Bekor qilish</button><button type="submit" class="rounded bg-blue-700 text-white px-4 py-2 min-h-[44px]">Saqlash</button></footer>
  </form>`;
  document.body.append(dialog);
  const close = () => dialog.close();
  dialog.querySelector('#sp-class-payment-close').addEventListener('click', close);
  dialog.querySelector('#sp-class-payment-cancel').addEventListener('click', close);
  return dialog;
}

async function initClassDetails() {
  if(window.schoolpayAuthReady)await window.schoolpayAuthReady;
  ensureClassStyles();
  const tableBody = $('tbody');
  if (!tableBody) return;
  const params = new URLSearchParams(location.search);
  let classId = params.get('id');
  const search=$('main input[type="search"]'), selects=$$('main select');
  try {
    const [classes] = await Promise.all([loadClasses()]);
    if (!classId && classes.length) classId = classes[0].id;
    const current = classes.find(c=>c.id===classId);
    if (!current) { tableBody.innerHTML = '<tr><td colspan="7" class="p-6 text-center">Sinf topilmadi. Avval Sinflar bo‘limida sinf yarating.</td></tr>'; return; }
    const heading = $('main h1'); if (heading) heading.textContent = current.name;
    const breadcrumb=$('nav[aria-label="Breadcrumb"] span.text-light-on-surface');if(breadcrumb)breadcrumb.textContent=current.name;
    const addLabel=$('main a[href*="add-student"] span:last-child');if(addLabel)addLabel.textContent='O‘quvchi qo‘shish';

    const count = $('main h1')?.parentElement?.querySelector('span'); if (count) count.textContent = `${current.student_count} o‘quvchi`;
    const teacherLine = $('main h1')?.closest('section')?.querySelector('p');
    if (teacherLine) teacherLine.innerHTML = `Sinf sardori: <strong>${esc(current.teachers?.full_name || 'Belgilanmagan')}</strong>${current.teachers?.phone ? ' · '+esc(current.teachers.phone) : ''}`;
    const addLink = $('main a[href*="add-student"]'); if (addLink) addLink.href = `../add-student/index.html?class_id=${encodeURIComponent(current.id)}`;
    const [students,periodResult]=await Promise.all([
      fetchAllRows('students','id,full_name,guardian_name,guardian_phone,guardian_telegram',query=>query.eq('class_id',current.id).eq('is_active',true).order('full_name',{ascending:true}).order('id',{ascending:true})),
      db.from('billing_periods').select('id,opens_on,closes_on,period_month').eq('period_month',(()=>{const n=new Date(),d=new Date(n.getFullYear(),n.getMonth()-(n.getDate()<5?1:0),1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-01';})()).maybeSingle()
    ]);
    if(periodResult.error)throw periodResult.error;
    let period=periodResult.data;
    // Viewing a class must never create or mutate a billing period.
    // If no period exists, show the class roster without payment-period figures.
    const ids=students.map(s=>s.id);let chargeMap={},lastMap={},price=null;
    if(period&&ids.length){
      const [charges,payments,priceResult]=await Promise.all([
        fetchAllRows('student_charges','student_id,amount_due,amount_paid,carry_forward_in,carried_forward_out,status',query=>query.eq('billing_period_id',period.id).in('student_id',ids).order('student_id',{ascending:true})),
        fetchAllRows('payments','student_id,received_at',query=>query.eq('billing_period_id',period.id).eq('status','posted').in('student_id',ids).order('received_at',{ascending:false}).order('id',{ascending:false})),
        db.from('meal_prices').select('amount').lte('effective_from',period.opens_on).order('effective_from',{ascending:false}).limit(1).maybeSingle()
      ]);
      if(priceResult.error)throw priceResult.error;
      charges.forEach(x=>chargeMap[x.student_id]=x);
      payments.forEach(x=>{if(!lastMap[x.student_id])lastMap[x.student_id]=x.received_at;});
      price=priceResult.data?.amount??null;
    }
    const fmt = v => new Intl.NumberFormat('uz-UZ').format(Number(v)||0)+' UZS';
    const rows=students.map(s=>{const ch=chargeMap[s.id];const due=ch?Number(ch.amount_due):0,paid=ch?Number(ch.amount_paid):0,carry=ch?Number(ch.carry_forward_in||0):0,carriedOut=ch?Number(ch.carried_forward_out||0):0;return {student:s,charge:ch,due,paid,carry,monthly:Math.max(0,due-carry),carriedOut,remaining:Math.max(0,due-paid-carriedOut),last:lastMap[s.id]};});
    const summary=$('main h1')?.closest('section')?.querySelectorAll(':scope > div.grid > div');
    const paidTotal=rows.reduce((n,x)=>n+x.paid,0),debtTotal=rows.reduce((n,x)=>n+x.remaining,0);
    const paidCount=rows.filter(x=>x.charge?.status==='paid').length,partialCount=rows.filter(x=>x.charge?.status==='partial').length,unpaidCount=rows.filter(x=>x.charge?.status==='unpaid').length,carriedCount=rows.filter(x=>x.charge?.status==='carried').length;
    if(summary?.[0])summary[0].querySelectorAll('p')[1].textContent=fmt(paidTotal);
    if(summary?.[1])summary[1].querySelectorAll('p')[1].textContent=fmt(debtTotal);
    if(summary?.[2])summary[2].querySelectorAll('p')[1].textContent=`${paidCount} to‘langan · ${partialCount} qisman · ${unpaidCount} to‘lanmagan · ${carriedCount} ko‘chirilgan`;
    if(summary?.[3])summary[3].querySelectorAll('p')[1].textContent=price?fmt(price):'Narx belgilanmagan';
    const render=()=>{
      const q=(search?.value||'').trim().toLocaleLowerCase('uz'),status=(selects[0]?.value||'').toLowerCase(),sort=selects[1]?.selectedIndex||0;
      let list=rows.filter(x=>(!q||[x.student.full_name,x.student.guardian_name,x.student.guardian_phone,x.student.guardian_telegram].join(' ').toLocaleLowerCase('uz').includes(q))&&(!status||status==='all'||(x.charge?.status||'no_charge')===status));
      list.sort(sort===1?(a,b)=>b.remaining-a.remaining:(a,b)=>a.student.full_name.localeCompare(b.student.full_name,'uz'));
      tableBody.innerHTML=list.map(x=>`<tr><td class="px-gutter-md py-3.5 font-semibold text-light-primary-container"><a href="../student-profile/index.html?id=${x.student.id}" class="hover:underline">${esc(x.student.full_name)}</a></td><td class="px-gutter-md py-3.5">${x.charge?(x.charge.status==='paid'?'To‘lagan':x.charge.status==='partial'?'Chala':x.charge.status==='carried'?'Ko‘chirilgan':'To‘lamagan'):'Hisob ochilmagan'}</td><td class="px-gutter-md py-3.5 text-right">${x.charge?fmt(x.paid):'—'}</td><td class="px-gutter-md py-3.5 text-right">${x.charge?fmt(x.remaining):'—'}</td><td class="px-gutter-md py-3.5">${x.last?new Date(x.last).toLocaleDateString('uz-UZ'):'—'}</td><td class="px-gutter-md py-3.5">${esc(x.student.guardian_phone)}</td><td class="px-gutter-md py-3.5">${esc(x.student.guardian_telegram||'—')}</td><td class="px-gutter-md py-3.5 text-right">${x.charge&&x.remaining>0?`<button type="button" data-class-pay="${esc(x.student.id)}" class="rounded bg-blue-700 px-3 py-2 text-white min-h-[40px]">To‘lov kiritish</button>`:'—'}</td></tr>`).join('')||'<tr><td colspan="8" class="p-6 text-center text-slate-500">'+(rows.length?'Qidiruv yoki filtr bo‘yicha o‘quvchi topilmadi.':'Bu sinfda faol o‘quvchi yo‘q.')+'</td></tr>';
    };
    if(search) search.oninput=render;selects.forEach(s=>s.onchange=render);render();
    tableBody.onclick = event => {
        const button = event.target.closest('[data-class-pay]');
        if (!button) return;
        const item = rows.find(x => x.student.id === button.dataset.classPay);
        if (!item?.charge || !period || item.remaining <= 0) return;
        const dialog = ensureClassPaymentModal();
        const form = dialog.querySelector('#sp-class-payment-form');
        const amount = dialog.querySelector('#sp-class-payment-amount');
        dialog.querySelector('#sp-class-payment-student').textContent = item.student.full_name + ' · ' + current.name;
        dialog.querySelector('#sp-class-payment-monthly').textContent = fmt(item.monthly);
        dialog.querySelector('#sp-class-payment-carry').textContent = fmt(item.carry);
        dialog.querySelector('#sp-class-payment-due').textContent = fmt(item.due);
        dialog.querySelector('#sp-class-payment-paid').textContent = fmt(item.paid);
        dialog.querySelector('#sp-class-payment-remaining').textContent = fmt(item.remaining);
        amount.value = item.remaining;
        amount.max = item.remaining;
        dialog.showModal();
        form.onsubmit = async e => {
          e.preventDefault();
          const value = Number(amount.value);
          if (!Number.isFinite(value) || value <= 0 || value > item.remaining) {
            toast('To‘lov summasi qolgan qarzdan oshmasligi kerak.', 'error');
            return;
          }
          const submit = form.querySelector('button[type="submit"]');
          submit.disabled = true;
          submit.textContent = 'Saqlanmoqda…';
          try {
            const { error } = await db.rpc('record_payment', {
              p_student_id: item.student.id,
              p_billing_period_id: period.id,
              p_amount: value,
              p_method: dialog.querySelector('#sp-class-payment-method').value,
              p_note: dialog.querySelector('#sp-class-payment-note').value.trim() || null
            });
            if (error) throw error;
            dialog.close();
            toast('To‘lov muvaffaqiyatli saqlandi.', 'success');
            await initClassDetails();
          } catch (error) {
            toast('To‘lov saqlanmadi: ' + error.message, 'error');
          } finally {
            submit.disabled = false;
            submit.textContent = 'Saqlash';
          }
        };
      };
  } catch (error) { tableBody.innerHTML = `<tr><td colspan="8" class="p-6 text-red-600">Ma’lumot yuklanmadi: ${esc(error.message)}</td></tr>`; }
}
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
if (location.pathname.includes('/classes/')) initClassList();
if (location.pathname.includes('/add-student/')) { initStudentForm(); initStudentImport(); }
if (location.pathname.includes('/class-details/')) initClassDetails();
