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
  const grid = $('main section.grid');
  if (!grid) return;
  grid.innerHTML = '<p class="text-sm text-slate-500">Sinflar yuklanmoqda...</p>';
  $('#create-class')?.addEventListener('click', createClass);
  const search = $('main input[type="search"]');
  search?.addEventListener('input', () => {
    const q=search.value.trim().toLocaleLowerCase('uz');
    $('a',grid).forEach(card=>card.hidden=!card.textContent.toLocaleLowerCase('uz').includes(q));
  });
  try {
    const classes = await loadClasses();
    if (!classes.length) {
      grid.innerHTML = `<div class="col-span-full rounded-xl border border-dashed p-8 text-center"><p class="mb-3 text-slate-600">Bazaga hali sinflar kiritilmagan.</p><button id="create-first-class" type="button" class="rounded bg-blue-700 px-4 py-2 text-white">Birinchi sinfni yaratish</button></div>`;
      $('#create-first-class')?.addEventListener('click', createClass);
      return;
    }
    grid.innerHTML = classes.map(c => `<a href="../class-details/index.html?id=${encodeURIComponent(c.id)}" class="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-md p-gutter-lg shadow-sm hover:border-light-primary-container hover:shadow-md transition-colors flex flex-col justify-between gap-gutter-md"><header class="flex items-center justify-between gap-2"><div><h2 class="font-headline text-headline-sm text-light-on-surface">${esc(c.name)}</h2><p class="font-body text-body-md text-light-on-surface-variant">${esc(c.teachers?.full_name || 'Sinf rahbari belgilanmagan')}</p></div><span class="rounded-full bg-light-secondary-container px-2.5 py-1 text-xs">${c.student_count} o‘quvchi</span></header><footer class="border-t border-light-outline-variant/50 pt-3 text-sm text-light-primary-container">Sinfni ochish →</footer></a>`).join('');
    const summary = $('main')?.previousElementSibling?.querySelector('span.font-label');
    if (summary) summary.textContent = `${classes.length} ta faol sinf · ${classes.reduce((n,c)=>n+c.student_count,0)} nafar o‘quvchi`;
  } catch (error) { grid.innerHTML = `<p class="text-red-600">Sinflarni yuklab bo‘lmadi: ${esc(error.message)}</p>`; }
}

async function createClass() {
  const name = prompt('Yangi sinf nomi (masalan, 5-A):');
  if (!name?.trim()) return;
  const grade = Number.parseInt(name.trim(), 10) || null;
  const { error } = await db.from('classes').insert({name: name.trim(), grade});
  if (error) return toast('Sinf yaratilmadi: ' + error.message, 'error');
  toast('Sinf bazaga qo‘shildi.', 'success');
  initClassList();
}

async function initStudentForm() {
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

async function initClassDetails() {
  const tableBody = $('tbody');
  if (!tableBody) return;
  const params = new URLSearchParams(location.search);
  let classId = params.get('id');
  try {
    let classes = await loadClasses();
    if (!classId && classes.length) classId = classes[0].id;
    const current = classes.find(c=>c.id===classId);
    if (!current) { tableBody.innerHTML = '<tr><td colspan="7" class="p-6 text-center">Sinf topilmadi. Avval Sinflar bo‘limida sinf yarating.</td></tr>'; return; }
    const heading = $('main h1'); if (heading) heading.textContent = current.name;
    const count = $('main h1')?.parentElement?.querySelector('span'); if (count) count.textContent = `${current.student_count} Students`;
    const teacherLine = $('main h1')?.closest('section')?.querySelector('p');
    if (teacherLine) teacherLine.innerHTML = `Sinf rahbari: <strong>${esc(current.teachers?.full_name || 'Belgilanmagan')}</strong>${current.teachers?.phone ? ' · '+esc(current.teachers.phone) : ''}`;
    const addLink = $('main a[href*="add-student"]'); if (addLink) addLink.href = `../add-student/index.html?class_id=${encodeURIComponent(current.id)}`;
    const { data: students, error } = await db.from('students').select('id,full_name,guardian_phone,guardian_telegram').eq('class_id', current.id).eq('is_active', true).order('full_name');
    if (error) throw error;
    const today = new Date(), periodStart = new Date(today.getFullYear(), today.getMonth() - (today.getDate() < 5 ? 1 : 0), 1), billingDate = periodStart.getFullYear()+'-'+String(periodStart.getMonth()+1).padStart(2,'0')+'-01';
    let period = await db.from('billing_periods').select('id,opens_on,closes_on').eq('period_month',billingDate).maybeSingle();
    if (period.error) throw period.error;
    if (!period.data) {
      const opened = await db.rpc('open_monthly_billing_period',{p_period_month:billingDate});
      if (!opened.error) period = await db.from('billing_periods').select('id,opens_on,closes_on').eq('id',opened.data).single();
      else if (!/No meal price/i.test(opened.error.message)) throw opened.error;
    }
    const ids=(students||[]).map(s=>s.id);
    let chargeMap={}, lastMap={};
    if (period.data && ids.length) {
      const {data:charges,error:chargeError}=await db.from('student_charges').select('student_id,amount_due,amount_paid,status').eq('billing_period_id',period.data.id).in('student_id',ids);
      if(chargeError)throw chargeError;
      (charges||[]).forEach(x=>chargeMap[x.student_id]=x);
      const {data:payments,error:paymentError}=await db.from('payments').select('student_id,received_at').eq('billing_period_id',period.data.id).eq('status','posted').in('student_id',ids).order('received_at',{ascending:false});
      if(paymentError)throw paymentError;
      (payments||[]).forEach(x=>{if(!lastMap[x.student_id])lastMap[x.student_id]=x.received_at;});
    }
    const fmt = v => new Intl.NumberFormat('uz-UZ').format(Number(v)||0)+' UZS';
    tableBody.innerHTML = (students || []).map(s=>{const ch=chargeMap[s.id];const due=ch?Number(ch.amount_due):0,paid=ch?Number(ch.amount_paid):0,remaining=Math.max(0,due-paid);const status=ch?(ch.status==='paid'?'To‘langan':ch.status==='partial'?'Qisman':'To‘lanmagan'):'Narx belgilanmagan';return `<tr><td class="px-gutter-md py-3.5 font-semibold text-light-primary-container"><a href="../student-profile/index.html?id=${s.id}" class="hover:underline">${esc(s.full_name)}</a></td><td class="px-gutter-md py-3.5">${status}</td><td class="px-gutter-md py-3.5 text-right">${ch?fmt(paid):'—'}</td><td class="px-gutter-md py-3.5 text-right">${ch?fmt(remaining):'—'}</td><td class="px-gutter-md py-3.5">${lastMap[s.id]?new Date(lastMap[s.id]).toLocaleDateString('uz-UZ'):'—'}</td><td class="px-gutter-md py-3.5">${esc(s.guardian_phone)}</td><td class="px-gutter-md py-3.5">${esc(s.guardian_telegram || '—')}</td></tr>`}).join('') || '<tr><td colspan="7" class="p-6 text-center text-slate-500">Bu sinfda hali o‘quvchi yo‘q.</td></tr>';
  } catch (error) { tableBody.innerHTML = `<tr><td colspan="7" class="p-6 text-red-600">Ma’lumot yuklanmadi: ${esc(error.message)}</td></tr>`; }
}

const $$ = (s, root=document) => [...root.querySelectorAll(s)];
if (location.pathname.includes('/classes/')) initClassList();
if (location.pathname.includes('/add-student/')) initStudentForm();
if (location.pathname.includes('/class-details/')) initClassDetails();
