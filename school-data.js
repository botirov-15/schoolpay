import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from './supabase-config.js';

const db = window.schoolpaySupabase || createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
const $ = (s, root=document) => root.querySelector(s);
const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const money = value => new Intl.NumberFormat('uz-UZ').format(Number(value) || 0) + ' UZS';
const toast = (message, type='info') => window.schoolpayToast?.(message, type) || alert(message);

async function loadClasses() {
  const { data, error } = await db.from('classes')
    .select('id,name,grade,homeroom_teacher_id,teachers:teachers!classes_homeroom_teacher_id_fkey(full_name,phone)')
    .eq('is_active', true).order('name');
  if (error) throw error;
  const classes = data || [];
  const ids = classes.map(c => c.id);
  let counts = {};
  if (ids.length) {
    const { data: students, error: studentError } = await db.from('students').select('class_id').eq('is_active', true).in('class_id', ids);
    if (studentError) throw studentError;
    for (const student of students || []) counts[student.class_id] = (counts[student.class_id] || 0) + 1;
  }
  return classes.map(c => ({...c, student_count: counts[c.id] || 0}));
}

async function initClassList() {
  if (window.schoolpayAuthReady) await window.schoolpayAuthReady;
  const grid = $('main section.grid');
  if (!grid) return;

  // Restore the direct button binding used by the earlier working class screen.
  // Assigning onclick is idempotent, so refreshing the list never stacks handlers.
  const addButton = $('#create-class');
  if (addButton) addButton.onclick = createClass;

  const search = $('main input[type="search"]');
  if (!grid.dataset.spBound) {
    grid.dataset.spBound = '1';
    search?.addEventListener('input', () => {
      const q = search.value.trim().toLocaleLowerCase('uz');
      $$('[data-class-card]', grid).forEach(card => {
        card.hidden = !card.textContent.toLocaleLowerCase('uz').includes(q);
      });
    });
    grid.addEventListener('click', async event => {
      const button = event.target.closest('[data-edit-class]');
      if (!button) return;
      const item = await db.from('classes').select('id,name,grade')
        .eq('id', button.dataset.editClass).maybeSingle();
      if (item.error || !item.data) {
        return toast('Sinf ma’lumotini olishda xatolik: ' + (item.error?.message || 'Topilmadi'), 'error');
      }
      const nextName = prompt('Sinf nomini tahrirlang:', item.data.name);
      if (!nextName?.trim() || nextName.trim() === item.data.name) return;
      const { error } = await db.from('classes')
        .update({ name: nextName.trim(), grade: Number.parseInt(nextName.trim(), 10) || null })
        .eq('id', item.data.id);
      if (error) return toast('Sinf yangilanmadi: ' + error.message, 'error');
      toast('Sinf ma’lumotlari yangilandi.', 'success');
      await initClassList();
    });
  }

  grid.innerHTML = '<p class="col-span-full p-6 text-center text-light-on-surface-variant">Sinflar yuklanmoqda…</p>';
  try {
    const classes = await loadClasses();
    if (!classes.length) {
      grid.innerHTML = '<div class="col-span-full rounded-xl border border-dashed p-8 text-center"><p class="mb-3 text-light-on-surface-variant">Bazaga hali sinflar kiritilmagan.</p><button id="create-first-class" type="button" class="rounded bg-blue-700 px-4 py-2 text-white">Birinchi sinfni yaratish</button></div>';
      const firstButton = $('#create-first-class');
      if (firstButton) firstButton.onclick = createClass;
      return;
    }
    grid.innerHTML = classes.map(c => `<article data-class-card class="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-md p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md"><header class="flex items-center justify-between gap-2"><div><h2 class="font-headline text-headline-sm text-light-on-surface">${esc(c.name)}</h2><p class="font-body text-body-md text-light-on-surface-variant">Sinf sardori: ${esc(c.teachers?.full_name || 'Belgilanmagan')}</p></div><span class="rounded-full bg-light-secondary-container px-2.5 py-1 text-xs">${c.student_count} o‘quvchi</span></header><footer class="flex items-center justify-between gap-2 border-t border-light-outline-variant/50 pt-3 text-sm"><a href="../class-details/index.html?id=${encodeURIComponent(c.id)}" class="text-light-primary-container">Sinfni ochish →</a><button type="button" data-edit-class="${c.id}" class="rounded border border-light-outline-variant px-3 py-1.5 text-light-on-surface">Tahrirlash</button></footer></article>`).join('');
    const summary = $('main')?.previousElementSibling?.querySelector('span.font-label');
    if (summary) summary.textContent = `${classes.length} ta faol sinf · ${classes.reduce((n, item) => n + item.student_count, 0)} nafar o‘quvchi`;
    if (search?.value) {
      const q = search.value.trim().toLocaleLowerCase('uz');
      $$('[data-class-card]', grid).forEach(card => {
        card.hidden = !card.textContent.toLocaleLowerCase('uz').includes(q);
      });
    }
  } catch (error) {
    grid.innerHTML = `<p class="col-span-full p-6 text-red-600">Sinflarni yuklab bo‘lmadi: ${esc(error.message)}</p>`;
  }
}

async function createClass() {
  const name = prompt('Yangi sinf nomi (masalan, 5-A):');
  if (!name?.trim()) return;
  const cleanName = name.trim();
  const grade = Number.parseInt(cleanName, 10) || null;
  const button = $('#create-class');
  if (button) button.disabled = true;
  try {
    const { error } = await db.from('classes').insert({ name: cleanName, grade });
    if (error) throw error;
    toast('Sinf bazaga muvaffaqiyatli qo‘shildi.', 'success');
    await initClassList();
  } catch (error) {
    const message = /duplicate|unique/i.test(error.message || '')
      ? 'Bu nomdagi sinf avvaldan mavjud.'
      : 'Sinf yaratilmadi: ' + (error.message || 'Noma’lum xatolik');
    toast(message, 'error');
  } finally {
    if (button) button.disabled = false;
  }
}

async function initStudentForm() {
  if(window.schoolpayAuthReady)await window.schoolpayAuthReady;
  const form = $('form');
  if (!form || !$('#save-success')) return;
  const inputs = $$('input,select,textarea', form);
  const [nameInput, classSelect, guardianInput, phoneInput, telegramInput, notesInput] = inputs;
  if (!classSelect) return;
  classSelect.innerHTML = '<option value="">Sinflar yuklanmoqda...</option>';
  try {
    const classes = await loadClasses();
    classSelect.innerHTML = '<option value="">Sinfni tanlang...</option>' + classes.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
    const wanted = new URLSearchParams(location.search).get('class_id');
    if (wanted && classes.some(c=>c.id===wanted)) classSelect.value = wanted;
  } catch (error) {
    classSelect.innerHTML = '<option value="">Sinflarni yuklab bo‘lmadi</option>';
    toast('Sinflarni yuklab bo‘lmadi: ' + error.message, 'error');
  }
  const wantedClass = new URLSearchParams(location.search).get('class_id');
  form.onsubmit = async event => {
    event.preventDefault();
    if (!nameInput.value.trim() || !classSelect.value || !guardianInput.value.trim() || !phoneInput.value.trim()) {
      toast('Majburiy maydonlarni to‘ldiring.', 'error'); return;
    }
    const submit = $('button[type="submit"]', form);
    if (submit) { submit.disabled = true; submit.textContent = 'Saqlanmoqda...'; }
    const { data: createdStudent, error } = await db.from('students').insert({
      full_name: nameInput.value.trim(), class_id: classSelect.value,
      guardian_name: guardianInput.value.trim(), guardian_phone: phoneInput.value.trim(),
      guardian_telegram: telegramInput?.value.trim() || null, notes: notesInput?.value.trim() || null
    }).select('id').single();
    if (submit) { submit.disabled = false; submit.textContent = 'Save Student'; }
    if (error) { toast('O‘quvchi saqlanmadi: ' + error.message, 'error'); return; }
    let chargeWarning = '';
    try {
      const now = new Date(), start = new Date(now.getFullYear(), now.getMonth() - (now.getDate() < 5 ? 1 : 0), 1);
      const month = start.getFullYear()+'-'+String(start.getMonth()+1).padStart(2,'0')+'-01';
      const {data: period, error: periodError} = await db.from('billing_periods').select('id,opens_on').eq('period_month',month).maybeSingle();
      if (periodError) throw periodError;
      if (period) {
        const {data: price, error: priceError} = await db.from('meal_prices').select('amount').lte('effective_from',period.opens_on).order('effective_from',{ascending:false}).limit(1).maybeSingle();
        if (priceError) throw priceError;
        if (price) {
          const {error: chargeError} = await db.from('student_charges').insert({student_id:createdStudent.id,billing_period_id:period.id,amount_due:price.amount,amount_paid:0});
          if (chargeError) throw chargeError;
        }
      } else {
        const {error: openError} = await db.rpc('open_monthly_billing_period',{p_period_month:month});
        if (openError && !/No meal price/i.test(openError.message)) throw openError;
      }
    } catch (chargeError) { console.error(chargeError); chargeWarning = ' Lekin joriy davr qarzi avtomatik yaratilmagan: '+chargeError.message; }
    const box = $('#save-success'); box.classList.remove('hidden');
    const successText = box.querySelectorAll('span')[1]; if (successText) successText.textContent = 'O‘quvchi Supabase bazasiga muvaffaqiyatli saqlandi.';
    form.reset();
    if (wantedClass && classSelect.querySelector(`option[value="${CSS.escape(wantedClass)}"]`)) classSelect.value = wantedClass;
    toast('O‘quvchi bazaga qo‘shildi.' + chargeWarning, chargeWarning ? 'warning' : 'success');
  };
}


async function initStudentImport() {
  if (window.schoolpayAuthReady) await window.schoolpayAuthReady;
  const fileInput = $('#student-import-file');
  const preview = $('#student-import-preview');
  const status = $('#student-import-status');
  const importButton = $('#student-import-submit');
  if (!fileInput || !preview || !status || !importButton) return;
  let validRows = [];
  const norm = value => String(value ?? '').trim().toLocaleLowerCase('uz').replace(/[^a-z0-9а-яёўғқҳ]/gi, '');
  const field = (row, aliases) => {
    const key = Object.keys(row).find(k => aliases.includes(norm(k)));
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
      const { data: existing, error } = await db.from('students').select('full_name,class_id');
      if (error) throw error;
      const known = new Set((existing || []).map(x => norm(x.full_name) + '|' + x.class_id));
      const seen = new Set();
      const checked = raw.map((row, index) => {
        const className = field(row, ['class','classname','sinf','sinf nomi']);
        const fullName = field(row, ['fullname','studentname','name','oquvchifish','fio']);
        const guardianName = field(row, ['parentname','guardianname','parentguardianname','otaonafish','vasiyfish']);
        const phone = field(row, ['parentphone','guardianphone','phone','telefon','telefonraqam']);
        const telegram = field(row, ['telegram','telegramusername','telegramuser']);
        const notes = field(row, ['notes','note','izoh']);
        const classId = classMap.get(norm(className));
        const key = norm(fullName) + '|' + classId;
        let issue = '';
        if (!className || !classId) issue = 'Sinf topilmadi';
        else if (!fullName) issue = 'O‘quvchi ismi kiritilmagan';
        else if (!guardianName) issue = 'Ota-ona ismi kiritilmagan';
        else if (!phone) issue = 'Telefon raqami kiritilmagan';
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
        guardian_phone: x.phone, guardian_telegram: x.telegram || null, notes: x.notes || null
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

async function initClassDetails() {
  if(window.schoolpayAuthReady)await window.schoolpayAuthReady;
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
    const [studentResult,periodResult]=await Promise.all([
      db.from('students').select('id,full_name,guardian_phone,guardian_telegram').eq('class_id',current.id).eq('is_active',true).order('full_name'),
      db.from('billing_periods').select('id,opens_on,closes_on,period_month').eq('period_month',(()=>{const n=new Date(),d=new Date(n.getFullYear(),n.getMonth()-(n.getDate()<5?1:0),1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-01';})()).maybeSingle()
    ]);
    if(studentResult.error)throw studentResult.error;if(periodResult.error)throw periodResult.error;
    const students=studentResult.data||[];let period=periodResult.data;
    if(!period){const opened=await db.rpc('open_monthly_billing_period',{p_period_month:(()=>{const n=new Date(),d=new Date(n.getFullYear(),n.getMonth()-(n.getDate()<5?1:0),1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-01';})()});if(!opened.error){const fetched=await db.from('billing_periods').select('id,opens_on,closes_on,period_month').eq('id',opened.data).single();if(fetched.error)throw fetched.error;period=fetched.data;}else if(!/No meal price/i.test(opened.error.message))throw opened.error;}
    const ids=students.map(s=>s.id);let chargeMap={},lastMap={},price=null;
    if(period&&ids.length){
      const [charges,payments,priceResult]=await Promise.all([
        db.from('student_charges').select('student_id,amount_due,amount_paid,status').eq('billing_period_id',period.id).in('student_id',ids),
        db.from('payments').select('student_id,received_at').eq('billing_period_id',period.id).eq('status','posted').in('student_id',ids).order('received_at',{ascending:false}),
        db.from('meal_prices').select('amount').lte('effective_from',period.opens_on).order('effective_from',{ascending:false}).limit(1).maybeSingle()
      ]);
      if(charges.error)throw charges.error;if(payments.error)throw payments.error;if(priceResult.error)throw priceResult.error;
      (charges.data||[]).forEach(x=>chargeMap[x.student_id]=x);
      (payments.data||[]).forEach(x=>{if(!lastMap[x.student_id])lastMap[x.student_id]=x.received_at;});
      price=priceResult.data?.amount??null;
    }
    const fmt = v => new Intl.NumberFormat('uz-UZ').format(Number(v)||0)+' UZS';
    const rows=students.map(s=>{const ch=chargeMap[s.id];const due=ch?Number(ch.amount_due):0,paid=ch?Number(ch.amount_paid):0;return {student:s,charge:ch,due,paid,remaining:Math.max(0,due-paid),last:lastMap[s.id]};});
    const summary=$('main h1')?.closest('section')?.querySelectorAll(':scope > div.grid > div');
    const paidTotal=rows.reduce((n,x)=>n+x.paid,0),debtTotal=rows.reduce((n,x)=>n+x.remaining,0);
    const paidCount=rows.filter(x=>x.charge?.status==='paid').length,partialCount=rows.filter(x=>x.charge?.status==='partial').length,unpaidCount=rows.filter(x=>x.charge?.status==='unpaid').length;
    if(summary?.[0])summary[0].querySelectorAll('p')[1].textContent=fmt(paidTotal);
    if(summary?.[1])summary[1].querySelectorAll('p')[1].textContent=fmt(debtTotal);
    if(summary?.[2])summary[2].querySelectorAll('p')[1].textContent=`${paidCount} to‘langan · ${partialCount} qisman · ${unpaidCount} to‘lanmagan`;
    if(summary?.[3])summary[3].querySelectorAll('p')[1].textContent=price?fmt(price):'Narx belgilanmagan';
    const render=()=>{
      const q=(search?.value||'').trim().toLocaleLowerCase('uz'),status=(selects[0]?.value||'').toLowerCase(),sort=selects[1]?.selectedIndex||0;
      let list=rows.filter(x=>(!q||[x.student.full_name,x.student.guardian_phone,x.student.guardian_telegram].join(' ').toLocaleLowerCase('uz').includes(q))&&(!status||status==='all statuses'||(x.charge?.status||'unpaid')===status));
      list.sort(sort===1?(a,b)=>b.remaining-a.remaining:(a,b)=>a.student.full_name.localeCompare(b.student.full_name,'uz'));
      tableBody.innerHTML=list.map(x=>`<tr><td class="px-gutter-md py-3.5 font-semibold text-light-primary-container"><a href="../student-profile/index.html?id=${x.student.id}" class="hover:underline">${esc(x.student.full_name)}</a></td><td class="px-gutter-md py-3.5">${x.charge?(x.charge.status==='paid'?'To‘langan':x.charge.status==='partial'?'Qisman':'To‘lanmagan'):'Narx belgilanmagan'}</td><td class="px-gutter-md py-3.5 text-right">${x.charge?fmt(x.paid):'—'}</td><td class="px-gutter-md py-3.5 text-right">${x.charge?fmt(x.remaining):'—'}</td><td class="px-gutter-md py-3.5">${x.last?new Date(x.last).toLocaleDateString('uz-UZ'):'—'}</td><td class="px-gutter-md py-3.5">${esc(x.student.guardian_phone)}</td><td class="px-gutter-md py-3.5">${esc(x.student.guardian_telegram||'—')}</td></tr>`).join('')||'<tr><td colspan="7" class="p-6 text-center text-slate-500">Bu sinfda hali o‘quvchi yo‘q.</td></tr>';
    };
    search?.addEventListener('input',render);selects.forEach(s=>s.addEventListener('change',render));render();
  } catch (error) { tableBody.innerHTML = `<tr><td colspan="7" class="p-6 text-red-600">Ma’lumot yuklanmadi: ${esc(error.message)}</td></tr>`; }
}
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
if (location.pathname.includes('/classes/')) initClassList();
if (location.pathname.includes('/add-student/')) { initStudentForm(); initStudentImport(); }
if (location.pathname.includes('/class-details/')) initClassDetails();
