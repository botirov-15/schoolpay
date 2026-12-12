import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from './supabase-config.js';

const db = window.schoolpaySupabase || createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = v => new Intl.NumberFormat('uz-UZ').format(Number(v)||0) + ' UZS';
const dateText = v => v ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? v+'T00:00:00' : v).toLocaleDateString('uz-UZ') : '—';
const notify = (m,t='info') => window.schoolpayToast?.(m,t) || alert(m);
const playPaymentSound = () => {
  try {
    const prefs=JSON.parse(localStorage.getItem('schoolpay:preferences')||'{}');
    if(prefs.paymentSound===false)return;
    const AudioCtx=window.AudioContext||window.webkitAudioContext;if(!AudioCtx)return;
    const ctx=new AudioCtx(),osc=ctx.createOscillator(),gain=ctx.createGain();
    osc.type='sine';osc.frequency.value=880;gain.gain.setValueAtTime(.06,ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.16);
    osc.connect(gain);gain.connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+.16);
  }catch(e){console.warn('Payment sound unavailable',e);}
};
const fail = (e, target, columns=12) => { console.error(e); if(target) target.innerHTML = '<tr><td colspan="'+columns+'" class="p-6 text-center text-red-600">Ma’lumotni yuklashda xatolik: '+esc(e.message)+'</td></tr>'; else notify('Xatolik: '+e.message,'error'); };
const periodMonth = (d=new Date()) => { const x=new Date(d.getFullYear(),d.getMonth()-(d.getDate()<5?1:0),1); return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-01'; };
async function getPeriod(){
  const month=periodMonth();
  let {data,error}=await db.from('billing_periods').select('*').eq('period_month',month).maybeSingle();
  if(error) throw error;
  if(!data){
    const opened=await db.rpc('open_monthly_billing_period',{p_period_month:month});
    if(opened.error) {
      if(/No meal price/i.test(opened.error.message)) return null;
      throw opened.error;
    }
    ({data,error}=await db.from('billing_periods').select('*').eq('id',opened.data).single());
    if(error) throw error;
  }
  return data;
}
let adminCheckPromise;
async function activeAdmin(){
  if(window.schoolpayAuthReady)await window.schoolpayAuthReady;
  if(window.schoolpayCurrentUser&&window.schoolpayCurrentAdmin)return window.schoolpayCurrentUser;
  if(adminCheckPromise)return adminCheckPromise;
  adminCheckPromise=(async()=>{
    const {data:{session},error}=await db.auth.getSession();const user=session?.user;
    if(error||!user)throw error||new Error('Sessiya topilmadi. Qayta kiring.');
    const {data:admin,error:aerr}=await db.from('admin_users').select('user_id,display_name,is_active').eq('user_id',user.id).eq('is_active',true).maybeSingle();
    if(aerr||!admin)throw aerr||new Error('Administrator ruxsati yo‘q.');
    window.schoolpayCurrentUser=user;window.schoolpayCurrentAdmin=admin;window.schoolpayCurrentUserId=user.id;return user;
  })();
  try{return await adminCheckPromise;}catch(e){adminCheckPromise=null;throw e;}
}
async function initPayments(){
 const tbody=$('main table tbody');if(!tbody)return;
 const controls=$$('main input,main select');
 const search=controls.find(x=>x.type==='search');
 const selects=controls.filter(x=>x.tagName==='SELECT');
 const classSelect=selects[0],periodSelect=selects[1];
 const statusButtons=$$('main button').filter(b=>/^(All|Paid|Partially Paid|Unpaid|Carried|Barchasi|To‘langan|Qisman|To‘lanmagan|Ko‘chirilgan)/i.test(b.textContent.trim()));
 const fee=$('main > div span.font-mono');
 const dialog=$('#payment-entry-modal');
 if(dialog)dialog.innerHTML=`<form id="sp-payment-form" method="dialog" class="flex flex-col gap-4"><header class="flex justify-between"><div><h2 class="text-xl font-semibold">To‘lovni qayd etish</h2><p id="sp-pay-student" class="text-sm text-slate-500"></p></div><button type="button" id="sp-pay-close">✕</button></header><div class="rounded bg-slate-50 p-3 text-sm"><div class="flex justify-between"><span>Qarz qoldig‘i:</span><b id="sp-pay-due"></b></div></div><label class="flex flex-col gap-1 text-sm">To‘lov summasi (UZS)<input id="sp-pay-amount" type="number" min="1" step="1" required class="rounded border p-2"></label><label class="flex flex-col gap-1 text-sm">To‘lov usuli<select id="sp-pay-method" class="rounded border p-2"><option value="cash">Naqd</option><option value="click">Click</option><option value="payme">Payme</option><option value="bank">Bank</option><option value="other">Boshqa</option></select></label><label class="flex flex-col gap-1 text-sm">Izoh<input id="sp-pay-note" maxlength="500" class="rounded border p-2"></label><footer class="flex justify-end gap-2"><button type="button" id="sp-pay-cancel" class="rounded border px-4 py-2">Bekor qilish</button><button type="submit" class="rounded bg-blue-700 text-white px-4 py-2">Saqlash</button></footer></form>`;
 let rows=[],periods=[],period=null,current=null,last={},periodLoadVersion=0;
 window.__spPaymentState='all';
 const render=()=>{
  const q=(search?.value||'').toLocaleLowerCase('uz'),cls=classSelect?.value||'',state=window.__spPaymentState||'all';
  const filtered=rows.filter(r=>{const student=r.student;const searchable=[student.full_name,student.guardian_name,student.guardian_phone,student.guardian_telegram,student.class?.name].filter(Boolean).join(' ').toLocaleLowerCase('uz');return (!q||searchable.includes(q))&&(!cls||student.class_id===cls)&&(!state||state==='all'||r.status===state);});
  tbody.innerHTML=filtered.map(r=>`<tr><td class="px-4 py-3"><a class="text-blue-700 hover:underline" href="../student-profile/index.html?id=${r.student.id}">${esc(r.student.full_name)}</a></td><td class="px-4 py-3">${esc(r.student.class?.name||'—')}</td><td class="px-4 py-3 text-right">${money(Math.max(0,Number(r.amount_due)-Number(r.carry_forward_in||0)))}</td><td class="px-4 py-3 text-right">${money(r.carry_forward_in||0)}</td><td class="px-4 py-3 text-right">${money(r.amount_paid)}</td><td class="px-4 py-3 text-right">${money(Math.max(0,Number(r.amount_due)-Number(r.amount_paid)-Number(r.carried_forward_out||0)))}</td><td class="px-4 py-3">${r.status==='carried'?'Keyingi oyga ko‘chirilgan':r.status==='paid'?'To‘langan':r.status==='partial'?'Qisman':'To‘lanmagan'}</td><td class="px-4 py-3">${dateText(r.last_payment?.received_at)}</td><td class="px-4 py-3 text-right">${Math.max(0,Number(r.amount_due)-Number(r.amount_paid)-Number(r.carried_forward_out||0))<=0?'—':`<button data-pay="${r.id}" class="rounded bg-blue-700 px-3 py-1.5 text-white">To‘lov</button>`} ${r.last_payment&&r.status!=='carried'?`<button data-reverse="${r.last_payment.id}" class="rounded border px-2 py-1.5">Tuzatish</button>`:''}</td></tr>`).join('')||'<tr><td colspan="9" class="p-6 text-center text-slate-500">Tanlangan davr uchun to‘lov yozuvlari topilmadi.</td></tr>';
  statusButtons.forEach(b=>{const key=b.dataset.spState||(/carried|ko‘chirilgan/i.test(b.textContent)?'carried':/partially|qisman/i.test(b.textContent)?'partial':/unpaid|to‘lanmagan/i.test(b.textContent)?'unpaid':/paid|to‘langan/i.test(b.textContent)?'paid':'all');const active=key===state;b.classList.toggle('bg-light-primary-container',active);b.classList.toggle('text-light-on-primary-container',active);b.classList.toggle('bg-light-surface-container-low',!active);b.classList.toggle('text-light-on-surface-variant',!active);});
 };
 const loadPeriod=async id=>{
  const requestVersion=++periodLoadVersion;
  period=periods.find(x=>x.id===id)||null;rows=[];last={};
  tbody.innerHTML='<tr><td colspan="9" class="p-6 text-center">To‘lovlar yuklanmoqda…</td></tr>';
  if(!period){if(fee)fee.textContent='Narx belgilanmagan';tbody.innerHTML='<tr><td colspan="9" class="p-6 text-center">Hisob-kitob davri mavjud emas. Avval Narxlar bo‘limida narx kiriting.</td></tr>';return;}
  const fetchAllRows=async(table,columns,configure)=>{
   const pageSize=500,all=[];
   for(let offset=0;;offset+=pageSize){
    let query=db.from(table).select(columns);
    query=configure(query).range(offset,offset+pageSize-1);
    const {data,error}=await query;
    if(error)throw error;
    const batch=data||[];all.push(...batch);
    if(batch.length<pageSize)break;
   }
   return all;
  };
  const [charges,priceResult,payments]=await Promise.all([
   fetchAllRows('student_charges','id,student_id,billing_period_id,amount_due,amount_paid,carry_forward_in,carried_forward_out,status,student:students(id,full_name,guardian_name,guardian_phone,class_id,class:classes(name))',
    q=>q.eq('billing_period_id',period.id).order('created_at',{ascending:false}).order('id',{ascending:false})),
   db.from('meal_prices').select('amount').lte('effective_from',period.opens_on).order('effective_from',{ascending:false}).limit(1).maybeSingle(),
   fetchAllRows('payments','id,student_id,amount,method,received_at',
    q=>q.eq('billing_period_id',period.id).eq('status','posted').order('received_at',{ascending:false}).order('id',{ascending:false}))
  ]);
  if(priceResult.error)throw priceResult.error;
  if(requestVersion!==periodLoadVersion)return;
  (payments||[]).forEach(p=>{if(!last[p.student_id])last[p.student_id]=p;});
  rows=(charges||[]).filter(c=>c.student).map(c=>({...c,last_payment:last[c.student_id]}));
  if(fee)fee.textContent=priceResult.data?money(priceResult.data.amount):'Narx yo‘q';
  const label=$('#billing-period-label');
  if(label)label.textContent='Hisob-kitob davri: '+dateText(period.opens_on)+' – '+dateText(period.closes_on);
  const counts={all:rows.length,paid:rows.filter(x=>x.status==='paid').length,partial:rows.filter(x=>x.status==='partial').length,unpaid:rows.filter(x=>x.status==='unpaid').length,carried:rows.filter(x=>x.status==='carried').length};
  const labels={all:'Barchasi',paid:'To‘langan',partial:'Qisman',unpaid:'To‘lanmagan',carried:'Ko‘chirilgan'};
  statusButtons.forEach((b,i)=>{const k=['all','paid','partial','unpaid','carried'][i]||'all';b.dataset.spState=k;b.textContent=labels[k]+' ('+counts[k]+')';});
  render();
 };
 try{
  await activeAdmin();
  const currentPeriod=await getPeriod();
  const [{data:periodRows,error:periodError},{data:classes,error:classError}]=await Promise.all([
   db.from('billing_periods').select('id,period_month,opens_on,closes_on').order('period_month',{ascending:false}),
   db.from('classes').select('id,name').eq('is_active',true).order('name')
  ]);
  if(periodError)throw periodError;if(classError)throw classError;
  periods=periodRows||[];
  if(classSelect)classSelect.innerHTML='<option value="">Barcha sinflar</option>'+(classes||[]).map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
  if(periodSelect){
   periodSelect.innerHTML=periods.map(p=>`<option value="${p.id}">${dateText(p.opens_on)} – ${dateText(p.closes_on)}</option>`).join('');
  }
  const selected=currentPeriod?.id||periods[0]?.id||'';
  if(periodSelect)periodSelect.value=selected;
  if(selected)await loadPeriod(selected);
  else {if(fee)fee.textContent='Narx belgilanmagan';tbody.innerHTML='<tr><td colspan="9" class="p-6 text-center">Joriy hisob-kitob davri uchun narx belgilanmagan. Narxlar bo‘limida sanani va narxni tekshiring.</td></tr>';}
  if(search)search.oninput=render;if(classSelect)classSelect.onchange=render;
  if(periodSelect)periodSelect.onchange=async()=>{try{await loadPeriod(periodSelect.value);}catch(e){fail(e,tbody,9);}};
  statusButtons.forEach(b=>{b.onclick=()=>{window.__spPaymentState=b.dataset.spState||'all';render();};});
  tbody.addEventListener('click',async e=>{
   const reverse=e.target.closest('[data-reverse]');
   if(reverse){
    const payment=Object.values(last).find(p=>p.id===reverse.dataset.reverse);
    if(!payment)return;
    const reason=prompt('Ushbu to‘lovni bekor qilish sababi (kamida 5 belgi):');
    if(!reason||reason.trim().length<5)return notify('Tuzatish sababi kamida 5 belgidan iborat bo‘lishi kerak.','error');
    reverse.disabled=true;
    try{const {error}=await db.rpc('reverse_payment',{p_payment_id:payment.id,p_reason:reason.trim()});if(error)throw error;await loadPeriod(period.id);notify('To‘lov bekor qilindi.','success');}
    catch(err){notify(err.message,'error');reverse.disabled=false;}
    return;
   }
   const b=e.target.closest('[data-pay]');if(!b)return;
   current=rows.find(r=>r.id===b.dataset.pay);if(!current||!period)return;
   $('#sp-pay-student').textContent=current.student.full_name+' · '+(current.student.class?.name||'');
   $('#sp-pay-due').textContent=money(Math.max(0,Number(current.amount_due)-Number(current.amount_paid)-Number(current.carried_forward_out||0)));
   $('#sp-pay-amount').value=Math.max(0,Number(current.amount_due)-Number(current.amount_paid)-Number(current.carried_forward_out||0));
   $('#sp-pay-amount').max=Math.max(0,Number(current.amount_due)-Number(current.amount_paid)-Number(current.carried_forward_out||0));
   dialog.showModal();
  });
  const close=()=>dialog.close();$('#sp-pay-close').addEventListener('click',close);$('#sp-pay-cancel').addEventListener('click',close);
  $('#sp-payment-form').addEventListener('submit',async e=>{
   e.preventDefault();if(!current||!period)return;
   const amount=Number($('#sp-pay-amount').value),remaining=Math.max(0,Number(current.amount_due)-Number(current.amount_paid)-Number(current.carried_forward_out||0));
   if(!Number.isFinite(amount)||amount<=0||amount>remaining)return notify('To‘lov summasini tekshiring.','error');
   const btn=$('#sp-payment-form button[type=submit]');btn.disabled=true;btn.textContent='Saqlanmoqda…';
   try{
    const {error}=await db.rpc('record_payment',{p_student_id:current.student_id,p_billing_period_id:period.id,p_amount:amount,p_method:$('#sp-pay-method').value,p_note:$('#sp-pay-note').value.trim()||null});
    if(error)throw error;
    playPaymentSound();close();await loadPeriod(period.id);notify('To‘lov bazaga saqlandi.','success');
   }catch(err){notify(err.message,'error');}
   finally{btn.disabled=false;btn.textContent='Saqlash';}
  });
 }catch(e){fail(e,tbody,9);}
}
async function initTeachers(){
 const grid=$$('main > section.grid').at(-1); if(!grid)return;
 const modal=$('#teacher-modal'), controls=modal?$$('input,select',modal):[];
 const name=controls[0],phone=controls[1],subject=controls[2],classSelect=controls[3];
 const save=modal?$$('button',modal).find(b=>/Save Teacher/i.test(b.textContent)):null;
 let editing=null, teachers=[], classes=[];
 if(name)name.id='sp-teacher-name';if(phone)phone.id='sp-teacher-phone';if(subject)subject.id='sp-teacher-subject';if(classSelect)classSelect.id='sp-teacher-class';
 if(save)save.id='sp-teacher-save';
 try{
  await activeAdmin();
  const [tr,cl]=await Promise.all([db.from('teachers').select('id,full_name,phone,subject').eq('is_active',true).order('full_name'),db.from('classes').select('id,name,homeroom_teacher_id').eq('is_active',true).order('name')]);
  if(tr.error)throw tr.error;if(cl.error)throw cl.error;teachers=tr.data||[];classes=cl.data||[];
  const stats=$$('main > section.grid').slice(0,1)[0]?.querySelectorAll('article');if(stats?.length>=2){const n=stats[0].querySelectorAll('p');if(n[1])n[1].textContent=String(teachers.length);if(n[2])n[2].textContent='Faol o‘qituvchilar';const assignedCount=classes.filter(x=>x.homeroom_teacher_id).length;const m=stats[1].querySelectorAll('p');if(m[1])m[1].textContent=assignedCount+' / '+classes.length;if(m[2])m[2].textContent=(classes.length-assignedCount)+' ta sinfga rahbar biriktirilmagan';const summary=$('main > div > span.font-label');if(summary)summary.textContent=teachers.length+' nafar o‘qituvchi · '+assignedCount+' ta sinfga rahbar tayinlangan';}
  if(classSelect)classSelect.innerHTML='<option value="">Biriktirilmagan</option>'+classes.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('');
  const render=()=>{grid.innerHTML=teachers.map(t=>{const assigned=classes.find(c=>c.homeroom_teacher_id===t.id);return `<article class="rounded-lg border bg-white p-5 shadow-sm"><div class="mb-3"><h2 class="font-semibold">${esc(t.full_name)}</h2><p class="text-sm text-slate-500">${esc(t.subject||'Fan ko‘rsatilmagan')}</p></div><p class="text-sm">Sinf: ${esc(assigned?.name||'Biriktirilmagan')}</p><p class="text-sm">Telefon: ${esc(t.phone||'—')}</p><footer class="mt-4 flex justify-end gap-2"><button data-edit-teacher="${t.id}" class="rounded border px-3 py-1.5">Tahrirlash</button><button data-del-teacher="${t.id}" class="rounded border px-3 py-1.5 text-red-600">O‘chirish</button></footer></article>`}).join('')||'<p class="col-span-full p-6 text-center text-slate-500">Hozircha o‘qituvchi kiritilmagan.</p>';};
  render();
  const addBtn=$$('main button').find(b=>/teacher-modal/.test(b.getAttribute('onclick')||''));
  addBtn?.addEventListener('click',()=>{editing=null;modal.querySelector('h2').textContent='O‘qituvchi qo‘shish';name.value='';phone.value='';subject.value='';classSelect.value='';});
  const search=$('main input[type=search]');search?.addEventListener('input',()=>{const q=search.value.toLocaleLowerCase('uz');$$('article',grid).forEach(card=>card.hidden=!card.textContent.toLocaleLowerCase('uz').includes(q));});
  grid.addEventListener('click',async e=>{const edit=e.target.closest('[data-edit-teacher]');const del=e.target.closest('[data-del-teacher]');if(edit){editing=teachers.find(t=>t.id===edit.dataset.editTeacher);name.value=editing.full_name;phone.value=editing.phone||'';subject.value=editing.subject||'';const assigned=classes.find(c=>c.homeroom_teacher_id===editing.id);classSelect.value=assigned?.id||'';modal.showModal();}if(del){const t=teachers.find(x=>x.id===del.dataset.delTeacher);if(!confirm(t.full_name+' ma’lumotini o‘chirish (faolsizlantirish) kerakmi?'))return;const assigned=classes.find(x=>x.homeroom_teacher_id===t.id);if(assigned){const {error:classError}=await db.from('classes').update({homeroom_teacher_id:null}).eq('id',assigned.id);if(classError)return notify(classError.message,'error');assigned.homeroom_teacher_id=null;}const {error}=await db.from('teachers').update({is_active:false}).eq('id',t.id);if(error)return notify(error.message,'error');teachers=teachers.filter(x=>x.id!==t.id);render();notify('O‘qituvchi faolsizlantirildi.','success');}});
  $('#teacher-modal button[aria-label="Close"]')?.addEventListener('click',()=>modal.close());
  if(save)save.addEventListener('click',async()=>{if(!name.value.trim())return notify('O‘qituvchi ismini kiriting.','error');save.disabled=true;try{const payload={full_name:name.value.trim(),phone:phone.value.trim()||null,subject:subject.value.trim()||null};let res=editing?await db.from('teachers').update(payload).eq('id',editing.id):await db.from('teachers').insert(payload).select('id,full_name,phone,subject').single();if(res.error)throw res.error;if(!editing)teachers.push(res.data);else teachers=teachers.map(t=>t.id===editing.id?{...t,...payload}:t);const teacherId=editing?.id||res.data.id;const previous=classes.find(x=>x.homeroom_teacher_id===teacherId);const newClass=classSelect.value;if(previous&&previous.id!==newClass){const {error}=await db.from('classes').update({homeroom_teacher_id:null}).eq('id',previous.id);if(error)throw error;previous.homeroom_teacher_id=null;}if(newClass){const {error}=await db.from('classes').update({homeroom_teacher_id:teacherId}).eq('id',newClass);if(error)throw error;const assigned=classes.find(x=>x.id===newClass);if(assigned)assigned.homeroom_teacher_id=teacherId;}modal.close();editing=null;render();notify('O‘qituvchi saqlandi.','success');}catch(e){notify(e.message,'error');}finally{save.disabled=false;}});
 }catch(e){grid.innerHTML='<p class="col-span-full p-6 text-red-600">'+esc(e.message)+'</p>';}
}
async function initDashboard(){
 const cards=$$('section[aria-label="Key Statistics"] article');
 if(!cards.length)return;
 const debtorBadge=$('#dashboard-debtor-count');
 const periodLabel=$('#dashboard-billing-period');
 const dateLabel=$('#dashboard-date');
 const lastUpdated=$('#dashboard-last-updated');
 const debtorBody=$$('main tbody')[0];
 const paymentsBody=$$('main tbody')[1];
 const activityFeed=$('#recent-activity-feed');
 const chart=$('#financial-analytics-chart');
 const refreshButton=$('#dashboard-refresh');
 const setCard=(index,value,caption)=>{
  const card=cards[index];if(!card)return;
  const target=card.querySelector('h2');if(target)target.textContent=String(value);
  const note=card.querySelector('header')?.parentElement?.querySelector(':scope > p');
  if(note&&caption)note.textContent=caption;
 };
 const tableMessage=(target,message,cols)=>{
  if(target)target.innerHTML='<tr><td colspan="'+cols+'" class="p-6 text-center">'+esc(message)+'</td></tr>';
 };
 const fetchAll=async(table,select,configure=()=>{})=>{
  const rows=[],size=1000;
  for(let from=0;;from+=size){
   let query=db.from(table).select(select);
   query=configure(query).range(from,from+size-1);
   const {data,error}=await query;
   if(error)throw error;
   rows.push(...(data||[]));
   if(!data||data.length<size)break;
  }
  return rows;
 };
 let loadInProgress=false,loadAgain=false;
 const load=async()=>{
  if(loadInProgress){loadAgain=true;return;}
  loadInProgress=true;
  if(refreshButton){refreshButton.disabled=true;refreshButton.setAttribute('aria-busy','true');refreshButton.classList.add('opacity-60');}
  const now=new Date();
  const language=document.documentElement.dataset.schoolpayLanguage||'uz';
  const locale=language==='en'?'en-US':language==='cyrl'?'uz-Cyrl-UZ':'uz-UZ';
  const localize=(uz,en)=>language==='en'?en:language==='cyrl'?(window.schoolpayToCyrillic?.(uz)||uz):uz;
  try{
   await activeAdmin();
   const month=periodMonth(now);
   const [periodResult,studentsResult,classesResult,teachersResult]=await Promise.all([
    db.from('billing_periods').select('*').eq('period_month',month).maybeSingle(),
    db.from('students').select('id',{count:'exact',head:true}).eq('is_active',true),
    db.from('classes').select('id',{count:'exact',head:true}).eq('is_active',true),
    db.from('teachers').select('id',{count:'exact',head:true}).eq('is_active',true)
   ]);
   if(periodResult.error)throw periodResult.error;
   if(studentsResult.error)throw studentsResult.error;
   if(classesResult.error)throw classesResult.error;
   if(teachersResult.error)throw teachersResult.error;
   const period=periodResult.data;
   const formatDate=value=>value?new Date(/^\d{4}-\d{2}-\d{2}$/.test(String(value))?value+'T00:00:00':value).toLocaleDateString(locale):'—';
   setCard(0,studentsResult.count||0,localize('Faol o‘quvchilar','Active students'));
   setCard(1,classesResult.count||0,localize('Faol sinflar','Active classes'));
   setCard(2,teachersResult.count||0,localize('Faol o‘qituvchilar','Active teachers'));
   if(periodLabel)periodLabel.textContent=period
    ?localize('Hisob-kitob davri: ','Billing period: ')+formatDate(period.opens_on)+' – '+formatDate(period.closes_on)
    :localize('Bu oy uchun hisob-kitob davri ochilmagan','No billing period is open for this month');

   const chargesPromise=fetchAll('student_charges',
    'student_id,billing_period_id,amount_due,amount_paid,carried_forward_out,status,period:billing_periods(period_month),student:students(full_name,is_active,class:classes(name))',
    q=>q.order('student_id',{ascending:true}).order('billing_period_id',{ascending:true}));
   const paymentsPromise=fetchAll('payments','amount,received_at',
    q=>q.eq('status','posted').lte('received_at',now.toISOString()).order('received_at',{ascending:true}).order('id',{ascending:true}));
   const recentPromise=db.from('payments')
    .select('amount,received_at,student:students(full_name,class:classes(name))')
    .eq('status','posted').lte('received_at',now.toISOString()).order('received_at',{ascending:false}).limit(8);
   const auditPromise=db.from('audit_log')
    .select('id,action,entity_type,entity_id,details,created_at')
    .order('created_at',{ascending:false}).limit(6);
   const analyticsStart=new Date(now.getFullYear(),now.getMonth()-5,1);
   const analyticsPromise=fetchAll('payments','amount,received_at',
    q=>q.eq('status','posted').gte('received_at',analyticsStart.toISOString())
     .lte('received_at',now.toISOString()).order('received_at',{ascending:true}).order('id',{ascending:true}));
   const [chargeResult,paymentResult,recentResult,auditResult,analyticsResult]=await Promise.allSettled([
    chargesPromise,paymentsPromise,recentPromise,auditPromise,analyticsPromise
   ]);

   if(chargeResult.status==='fulfilled'){
    const allCharges=chargeResult.value.filter(x=>{
     const periodMonthValue=String(x.period?.period_month||'').slice(0,10);
     return periodMonthValue&&periodMonthValue<=month&&x.student;
    });
    const activeCharges=allCharges.filter(x=>x.student.is_active!==false);
    const currentCharges=period?activeCharges.filter(x=>String(x.period?.period_month||'').slice(0,10)===String(period.period_month||'').slice(0,10)):[];
    const debtByStudent=new Map();
    allCharges.forEach(x=>{
     const balance=Math.max(0,(Number(x.amount_due)||0)-(Number(x.amount_paid)||0)-(Number(x.carried_forward_out)||0));
     if(balance<=0)return;
     const item=debtByStudent.get(x.student_id)||{student:x.student,balance:0};
     item.balance+=balance;debtByStudent.set(x.student_id,item);
    });
    const debtors=[...debtByStudent.values()].sort((a,b)=>b.balance-a.balance);
    const totalDebt=debtors.reduce((sum,x)=>sum+x.balance,0);
    setCard(4,money(totalDebt),localize('Barcha davrlar bo‘yicha qarzdorlik','Outstanding balances across all periods'));
    if(period){
     setCard(5,currentCharges.filter(x=>x.status==='paid').length,localize('Bu davrda to‘liq to‘laganlar','Fully paid this period'));
     setCard(6,currentCharges.filter(x=>x.status==='partial').length,localize('Bu davrda qisman to‘laganlar','Partially paid this period'));
     setCard(7,currentCharges.filter(x=>x.status==='unpaid').length,localize('Bu davrda to‘lamaganlar','Unpaid this period'));
    }else{
     setCard(5,'—',localize('Hisob-kitob davri ochilmagan','No billing period is open'));
     setCard(6,'—',localize('Hisob-kitob davri ochilmagan','No billing period is open'));
     setCard(7,'—',localize('Hisob-kitob davri ochilmagan','No billing period is open'));
    }
    if(debtorBadge)debtorBadge.textContent=String(debtors.length);
    if(debtorBody)debtorBody.innerHTML=debtors.slice(0,6).map(x=>'<tr><td class="px-4 py-3">'+esc(x.student.full_name)+'</td><td class="px-4 py-3">'+esc(x.student.class?.name||'—')+'</td><td class="px-4 py-3 text-right">'+money(x.balance)+'</td><td class="px-4 py-3">'+esc(x.student.is_active===false?localize('Faol emas · qarzdor','Inactive debtor'):localize('Qarzdor','In debt'))+'</td></tr>').join('')
     ||'<tr><td colspan="4" class="p-5 text-center">'+esc(localize('Qarzdorlar topilmadi.','No debtors found.'))+'</td></tr>';
   }else{
    setCard(4,'—',localize('Qarzdorlik ma’lumotlari yuklanmadi','Debt data could not be loaded'));
    [5,6,7].forEach(i=>setCard(i,'—',localize('To‘lov ma’lumotlari yuklanmadi','Payment data could not be loaded')));
    if(debtorBadge)debtorBadge.textContent='—';
    tableMessage(debtorBody,'Debtor data could not be loaded: '+chargeResult.reason.message,4);
   }

   if(paymentResult.status==='fulfilled'){
    const totalCollected=paymentResult.value.reduce((sum,p)=>sum+(Number(p.amount)||0),0);
    setCard(3,money(totalCollected),localize('Barcha qayd etilgan to‘lovlar','All posted payments'));
   }else setCard(3,'—',localize('To‘lovlar jami hisoblanmadi','Payment totals could not be loaded'));

   if(recentResult.status==='fulfilled'&&!recentResult.value.error){
    const rows=recentResult.value.data||[];
    if(paymentsBody)paymentsBody.innerHTML=rows.map(p=>'<tr><td class="px-4 py-3">'+esc(p.student?.full_name||'—')+'</td><td class="px-4 py-3">'+esc(p.student?.class?.name||'—')+'</td><td class="px-4 py-3 text-right">'+money(p.amount)+'</td><td class="px-4 py-3">'+formatDate(p.received_at)+' '+new Date(p.received_at).toLocaleTimeString(locale,{hour:'2-digit',minute:'2-digit'})+'</td><td class="px-4 py-3">'+esc(localize('Qayd etilgan','Posted'))+'</td></tr>').join('')
     ||'<tr><td colspan="5" class="p-5 text-center">'+esc(localize('Hozircha to‘lovlar yo‘q.','No payments recorded yet.'))+'</td></tr>';
   }else tableMessage(paymentsBody,localize('So‘nggi to‘lovlarni yuklab bo‘lmadi.','Recent payments could not be loaded.'),5);

   if(auditResult.status==='fulfilled'&&!auditResult.value.error){
    const rows=auditResult.value.data||[];
    if(activityFeed)activityFeed.innerHTML=rows.map(a=>'<div class="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant/50 py-2 last:border-0"><span class="font-medium">'+esc(a.action)+'</span><span class="text-xs text-slate-500">'+esc(a.entity_type)+' · '+new Date(a.created_at).toLocaleString(locale)+'</span></div>').join('')
     ||'<p class="text-sm text-slate-500">'+esc(localize('Hozircha boshqaruv harakatlari yo‘q.','No recent administrative activity.'))+'</p>';
   }else if(activityFeed)activityFeed.textContent=localize('Faoliyat tarixi vaqtincha mavjud emas.','Activity history is temporarily unavailable.');

   if(analyticsResult.status==='fulfilled'){
    const months=Array.from({length:6},(_,i)=>new Date(now.getFullYear(),now.getMonth()-5+i,1));
    const totals=new Map(months.map(m=>[m.getFullYear()+'-'+String(m.getMonth()+1).padStart(2,'0'),0]));
    (analyticsResult.value||[]).forEach(p=>{
     const d=new Date(p.received_at),key=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
     if(totals.has(key))totals.set(key,totals.get(key)+(Number(p.amount)||0));
    });
    const max=Math.max(0,...totals.values());
    if(chart)chart.innerHTML=max===0
     ?'<p class="rounded-md bg-light-surface-container-low p-6 text-center text-sm text-light-on-surface-variant">'+esc(localize('Grafik uchun hozircha to‘lovlar yo‘q.','No posted payments available for the chart yet.'))+'</p>'
     :'<div class="grid grid-cols-6 gap-2 items-end h-48">'+months.map(m=>{
       const key=m.getFullYear()+'-'+String(m.getMonth()+1).padStart(2,'0'),value=totals.get(key)||0;
       const height=max?Math.max(value>0?5:0,value/max*100):0;
       const label=m.toLocaleDateString(locale,{month:'short'});
       return '<div class="h-full flex flex-col justify-end items-center gap-2 min-w-0"><div class="text-[10px] text-light-on-surface-variant text-center">'+(value?money(value):'—')+'</div><div class="w-full flex-1 flex items-end"><div title="'+esc(label)+': '+money(value)+'" class="w-full rounded-t bg-blue-600" style="height:'+height+'%;min-height:'+(value?4:0)+'px"></div></div><span class="text-xs text-light-on-surface-variant">'+esc(label)+'</span></div>';
      }).join('')+'</div>';
   }else if(chart)chart.textContent=localize('Moliyaviy tahlil vaqtincha mavjud emas.','Financial analytics are temporarily unavailable.');

   if(dateLabel)dateLabel.textContent=now.toLocaleDateString(locale,{day:'2-digit',month:'2-digit',year:'numeric'});
   if(lastUpdated)lastUpdated.textContent=localize('Yangilandi ','Updated ')+now.toLocaleTimeString(locale,{hour:'2-digit',minute:'2-digit',second:'2-digit'});
  }catch(e){
   console.error('Dashboard load failed:',e);
   if(periodLabel)periodLabel.textContent=localize('Boshqaruv paneli ma’lumotlarini yuklab bo‘lmadi','Dashboard data could not be loaded');
   [0,1,2,3,4,5,6,7].forEach(i=>setCard(i,'—',localize('Ma’lumot yuklanmadi','Data could not be loaded')));
   tableMessage(debtorBody,localize('Qarzdorlik ma’lumotlarini yuklab bo‘lmadi.','Debt data could not be loaded.'),4);
   tableMessage(paymentsBody,localize('To‘lovlar ma’lumotlarini yuklab bo‘lmadi.','Payment data could not be loaded.'),5);
   if(activityFeed)activityFeed.textContent=localize('Faoliyat tarixi vaqtincha mavjud emas.','Activity history is temporarily unavailable.');
   if(chart)chart.textContent=localize('Moliyaviy tahlil vaqtincha mavjud emas.','Financial analytics are temporarily unavailable.');
   if(debtorBadge)debtorBadge.textContent='—';
   notify(localize('Dashboard ma’lumotlarini yuklashda xatolik: ','Dashboard loading error: ')+(e.message||'Unknown error'),'error');
  }finally{
   if(refreshButton){refreshButton.disabled=false;refreshButton.removeAttribute('aria-busy');refreshButton.classList.remove('opacity-60');}
   loadInProgress=false;
   if(loadAgain){loadAgain=false;void load();}
  }
 };
 refreshButton?.addEventListener('click',load);
 await load();
 window.schoolpayRefreshDashboard=load;
}
async function initDebtors(){
 const tbody=$('main table tbody');if(!tbody)return;
 const search=$('main input[type=search]');
 const selects=$$('main select');
 const classSelect=selects[0],sortSelect=selects[1];
 const stats=$$('main > section.grid article');
 const summary=$('#debtors-summary');
 const refreshButton=$('#debtors-refresh');
 const exportButton=$('#debtors-export');
 const current=periodMonth();
 const currentOpenDate=current.slice(0,8)+'05';
 const formatDate=value=>value?new Date(String(value).slice(0,10)+'T00:00:00').toLocaleDateString('uz-UZ'):'—';
 const setStat=(card,value,caption)=>{
  if(!card)return;
  const ps=card.querySelectorAll('p');
  if(ps[1])ps[1].textContent=value;
  if(caption&&ps[2])ps[2].textContent=caption;
 };
 if(refreshButton)refreshButton.onclick=()=>initDebtors();
 const setBusy=busy=>{
  if(refreshButton){refreshButton.disabled=busy;refreshButton.textContent=busy?'Yuklanmoqda…':'Yangilash';}
  if(exportButton)exportButton.disabled=busy;
 };
 setBusy(true);
 try{
  await activeAdmin();
  const pageSize=500;
  const allCharges=[];
  for(let offset=0;;offset+=pageSize){
   const result=await db.from('student_charges')
    .select('id,student_id,amount_due,amount_paid,carry_forward_in,carried_forward_out,billing_period_id,period:billing_periods(period_month),student:students(id,full_name,is_active,guardian_name,guardian_phone,guardian_telegram,class:classes(id,name))')
    .order('id',{ascending:true})
    .range(offset,offset+pageSize-1);
   if(result.error)throw result.error;
   const batch=result.data||[];
   allCharges.push(...batch);
   if(batch.length<pageSize)break;
  }
  const [classResult,periodResult,priceResult]=await Promise.all([
   db.from('classes').select('id,name').order('name'),
   db.from('billing_periods').select('id,period_month,opens_on,closes_on').eq('period_month',current).maybeSingle(),
   db.from('meal_prices').select('amount,effective_from').order('effective_from',{ascending:false})
  ]);
  if(classResult.error)throw classResult.error;
  if(periodResult.error)throw periodResult.error;
  if(priceResult.error)throw priceResult.error;

  const prices=priceResult.data||[];
  const currentPrice=prices.find(p=>String(p.effective_from)<=currentOpenDate)||null;
  const nextPrice=prices.filter(p=>String(p.effective_from)>currentOpenDate).sort((a,b)=>String(a.effective_from).localeCompare(String(b.effective_from)))[0]||null;
  const grouped=new Map();
  allCharges.forEach(charge=>{
   const student=charge.student;
   const periodMonthValue=String(charge.period?.period_month||'').slice(0,10);
   if(!student||!periodMonthValue||periodMonthValue>current)return;
   const item=grouped.get(student.id)||{student,current:0,previous:0};
   const due=Math.max(0,Number(charge.amount_due||0));
   const paid=Math.max(0,Number(charge.amount_paid||0));
   const carry=Math.max(0,Number(charge.carry_forward_in||0));
   const carriedOut=Math.max(0,Number(charge.carried_forward_out||0));
   if(periodMonthValue===current){
    const paidToPrevious=Math.min(carry,paid);
    const paidToCurrent=Math.max(0,paid-carry);
    item.previous+=Math.max(0,carry-paidToPrevious);
    item.current+=Math.max(0,(due-carry)-paidToCurrent);
   }else{
    item.previous+=Math.max(0,due-paid-carriedOut);
   }
   grouped.set(student.id,item);
  });

  const rows=[...grouped.values()]
   .map(item=>({...item,total:item.current+item.previous}))
   .filter(item=>item.total>0);
  const classes=classResult.data||[];
  if(classSelect){
   const selected=classSelect.value;
   classSelect.innerHTML='<option value="">Barcha sinflar</option>'+classes.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+'</option>').join('');
   if(classes.some(c=>c.id===selected))classSelect.value=selected;
  }

  const totalDebt=rows.reduce((sum,item)=>sum+item.total,0);
  const largestDebt=rows.reduce((max,item)=>Math.max(max,item.total),0);
  setStat(stats[0],String(rows.length),'Barcha faol va arxivlangan o‘quvchilar');
  setStat(stats[1],money(totalDebt),'Joriy va oldingi davrlar jami');
  setStat(stats[2],money(largestDebt),'Bitta o‘quvchidagi eng katta qarz');

  const noticeId='debtors-period-notice';
  let notice=$('#'+noticeId);
  if(!notice){
   notice=document.createElement('div');
   notice.id=noticeId;
   notice.className='rounded-md border px-4 py-3 text-sm';
   const heading=$('main h1')?.parentElement;
   if(heading)heading.insertAdjacentElement('afterend',notice);
  }
  if(notice){
   if(!periodResult.data&&!currentPrice){
    notice.className='rounded-md border border-amber-300 bg-amber-50 text-amber-900 px-4 py-3 text-sm';
    notice.textContent=nextPrice
     ?'Joriy hisob-kitob davri ('+formatDate(currentOpenDate)+') uchun narx belgilanmagan. Keyingi narx '+formatDate(nextPrice.effective_from)+' sanasidan amal qiladi. Hozircha yangi qarzdorlik hisoblanmaydi.'
     :'Joriy hisob-kitob davri uchun narx belgilanmagan. Avval Narxlar bo‘limida 5-sanadan kuchga kiradigan narx kiriting.';
   }else if(!periodResult.data&&currentPrice){
    notice.className='rounded-md border border-amber-300 bg-amber-50 text-amber-900 px-4 py-3 text-sm';
    notice.textContent='Joriy davr uchun narx mavjud ('+money(currentPrice.amount)+'), ammo hisob-kitob davri hali ochilmagan. To‘lovlar bo‘limini ochib davrni shakllantiring.';
   }else{
    notice.className='hidden';
    notice.textContent='';
   }
  }

  let visibleRows=rows.slice();
  const render=()=>{
   const query=(search?.value||'').trim().toLocaleLowerCase('uz');
   const classId=classSelect?.value||'';
   const sort=sortSelect?.selectedIndex||0;
   visibleRows=rows.filter(item=>{
    const student=item.student;
    const searchable=[student.full_name,student.guardian_name,student.guardian_phone,student.guardian_telegram,student.class?.name].join(' ').toLocaleLowerCase('uz');
    return (!query||searchable.includes(query))&&(!classId||student.class?.id===classId);
   });
   visibleRows.sort(sort===1
    ?(a,b)=>a.student.full_name.localeCompare(b.student.full_name,'uz')
    :(a,b)=>b.total-a.total||a.student.full_name.localeCompare(b.student.full_name,'uz'));
   tbody.innerHTML=visibleRows.map(item=>{
    const student=item.student;
    const phone=String(student.guardian_phone||'').trim();
    const telegram=String(student.guardian_telegram||'').trim();
    const telegramUrl=/^https?:\/\//i.test(telegram)?telegram:/^@?[A-Za-z0-9_]{5,32}$/.test(telegram)?'https://t.me/'+telegram.replace(/^@/,''):'';
    const status=student.is_active===false?'Faol emas · qarzdor':item.current>0&&item.previous>0?'Joriy + oldingi qarz':item.current>0?'Joriy qarz':'Oldingi qarz';
    return '<tr>'+
     '<td class="px-4 py-3"><a class="text-blue-700 hover:underline" href="../student-profile/index.html?id='+encodeURIComponent(student.id)+'">'+esc(student.full_name)+'</a></td>'+
     '<td class="px-4 py-3">'+esc(student.class?.name||'—')+'</td>'+
     '<td class="px-4 py-3">'+esc(student.guardian_name||'—')+'</td>'+
     '<td class="px-4 py-3">'+(phone?'<a href="tel:'+esc(phone)+'" class="text-blue-700 hover:underline">'+esc(phone)+'</a>':'—')+'</td>'+
     '<td class="px-4 py-3">'+(telegramUrl?'<a href="'+esc(telegramUrl)+'" target="_blank" rel="noopener noreferrer" class="text-blue-700 hover:underline">'+esc(telegram)+'</a>':esc(telegram||'—'))+'</td>'+
     '<td class="px-4 py-3 text-right">'+money(item.current)+'</td>'+
     '<td class="px-4 py-3 text-right">'+money(item.previous)+'</td>'+
     '<td class="px-4 py-3 text-right font-semibold">'+money(item.total)+'</td>'+
     '<td class="px-4 py-3">'+status+'</td>'+
    '</tr>';
   }).join('')||'<tr><td colspan="9" class="p-6 text-center">'+(rows.length?'Qidiruv yoki sinf filtri bo‘yicha qarzdor topilmadi.':'Hozircha hisoblangan qarzdorlik mavjud emas.')+'</td></tr>';
   if(summary){
    const filteredDebt=visibleRows.reduce((sum,item)=>sum+item.total,0);
    const lang=document.documentElement.dataset.schoolpayLanguage||'uz';
    const summaryText=lang==='en'
     ?visibleRows.length+' / '+rows.length+' debtors · '+money(filteredDebt)
     :visibleRows.length+' / '+rows.length+' nafar qarzdor · '+money(filteredDebt);
    summary.textContent=lang==='cyrl'?(window.schoolpayToCyrillic?.(summaryText)||summaryText):summaryText;
    summary.title='Hisob-kitob davri: '+current;
   }
  };
  const csvSafe=value=>{
   const text=String(value??'');
   const protectedText=/^[=+\-@\t\r]/.test(text)?"'"+text:text;
   return '"'+protectedText.replace(/"/g,'""')+'"';
  };
  if(exportButton)exportButton.onclick=()=>{
   if(!visibleRows.length){window.schoolpayToast?.('Eksport qilish uchun qarzdorlar topilmadi.','error');return;}
   const lang=document.documentElement.dataset.schoolpayLanguage||'uz';
   const header=lang==='en'
    ?['Student','Class','Parent / Guardian','Phone','Telegram','Current debt','Previous debt','Total debt','Status']
    :['O‘quvchi','Sinf','Ota-ona','Telefon','Telegram','Joriy qarz','Oldingi qarz','Jami qarz','Holat'].map(label=>lang==='cyrl'?(window.schoolpayToCyrillic?.(label)||label):label);
   const lines=[header,...visibleRows.map(item=>{
    const st=item.student;
    const status=st.is_active===false?'Faol emas · qarzdor':item.current&&item.previous?'Joriy + oldingi qarz':item.current?'Joriy qarz':'Oldingi qarz';
    return [st.full_name,st.class?.name,st.guardian_name,st.guardian_phone,st.guardian_telegram,item.current,item.previous,item.total,lang==='en'?({'Faol emas · qarzdor':'Inactive debtor','Joriy + oldingi qarz':'Current + previous debt','Joriy qarz':'Current debt','Oldingi qarz':'Previous debt'}[status]||status):lang==='cyrl'?(window.schoolpayToCyrillic?.(status)||status):status];
   })].map(row=>row.map(csvSafe).join(',')).join('\r\n');
   const blob=new Blob(['\uFEFF',lines],{type:'text/csv;charset=utf-8;'});
   const url=URL.createObjectURL(blob);
   const link=document.createElement('a');
   link.href=url;
   link.download='schoolpay-qarzdorlar-'+new Date().toISOString().slice(0,10)+'.csv';
   document.body.append(link);link.click();link.remove();
   setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  if(search)search.oninput=render;
  if(classSelect)classSelect.onchange=render;
  if(sortSelect)sortSelect.onchange=render;
  render();
  setBusy(false);
 }catch(error){
  console.error('Debtors page failed:',error);
  if(summary)summary.textContent='Qarzdorlar ma’lumotini yuklab bo‘lmadi';
  tbody.innerHTML='<tr><td colspan="9" class="p-6 text-center text-red-600">Qarzdorlar yuklanmadi: '+esc(error.message||'Noma’lum xatolik')+'</td></tr>';
  const notice=$('#debtors-period-notice');
  if(notice){notice.className='rounded-md border border-red-300 bg-red-50 text-red-800 px-4 py-3 text-sm';notice.textContent='Ma’lumotlar bazasidan xatolik: '+(error.message||'Noma’lum xatolik');}
  setBusy(false);
 }
}
async function initHistory(){
 const bodies=$$('main table tbody');if(bodies.length<2)return;
 try{
  await activeAdmin();
  const [payments,audit,charges]=await Promise.all([
   db.from('payments').select('id,student_id,billing_period_id,amount,method,status,received_at,reversed_at,reversal_reason,student:students(full_name,class:classes(name)),period:billing_periods(opens_on,closes_on,period_month)').order('received_at',{ascending:false}).limit(1000),
   db.from('audit_log').select('id,action,entity_type,entity_id,details,created_at').order('created_at',{ascending:false}).limit(200),
   db.from('student_charges').select('student_id,billing_period_id,amount_due,carried_forward_out,period:billing_periods(period_month)').limit(5000)
  ]);
  if(payments.error)throw payments.error;if(audit.error)throw audit.error;if(charges.error)throw charges.error;
  const paymentRows=payments.data||[],chargeRows=charges.data||[];
  const paidAt=(studentId,periodId,at)=>paymentRows.filter(x=>x.student_id===studentId&&x.billing_period_id===periodId&&x.received_at<=at&&(x.status==='posted'||(x.status==='reversed'&&x.reversed_at&&x.reversed_at>at))).reduce((sum,x)=>sum+Number(x.amount),0);
  const ledgerRows=paymentRows.map(p=>{
   const month=String(p.period?.period_month||'').slice(0,10);
   let previousDebt=0,remaining=0;
   chargeRows.filter(ch=>ch.student_id===p.student_id&&String(ch.period?.period_month||'').slice(0,10)<=month).forEach(ch=>{
    const due=Math.max(0,Number(ch.amount_due)-paidAt(p.student_id,ch.billing_period_id,p.received_at)-Number(ch.carried_forward_out||0));
    remaining+=due;
    if(String(ch.period?.period_month||'').slice(0,10)<month)previousDebt+=due;
   });
   return {...p,previousDebt,remaining};
  });
  bodies[0].innerHTML=ledgerRows.map(p=>`<tr><td class="px-4 py-3">${esc(p.student?.full_name)} (${esc(p.student?.class?.name||'—')})</td><td class="px-4 py-3">${new Date(p.received_at).toLocaleString('uz-UZ')}</td><td class="px-4 py-3">${dateText(p.period?.opens_on)} – ${dateText(p.period?.closes_on)}</td><td class="px-4 py-3 text-right">${money(p.previousDebt)}</td><td class="px-4 py-3 text-right">${money(p.amount)}</td><td class="px-4 py-3 text-right">${money(p.remaining)}</td><td class="px-4 py-3">${p.status==='reversed'?'Bekor qilingan':'Qayd etilgan'}${p.reversal_reason?' · '+esc(p.reversal_reason):''}</td></tr>`).join('')||'<tr><td colspan="7" class="p-6 text-center">Hozircha to‘lovlar tarixi mavjud emas.</td></tr>';
  bodies[1].innerHTML=(audit.data||[]).map(a=>`<tr><td class="px-4 py-3">${esc(a.action)}</td><td class="px-4 py-3">${esc(a.entity_type)} · ${esc(a.entity_id||'')}</td><td class="px-4 py-3">${new Date(a.created_at).toLocaleString('uz-UZ')}</td><td class="px-4 py-3">—</td><td class="px-4 py-3">${esc(JSON.stringify(a.details||{}))}</td></tr>`).join('')||'<tr><td colspan="5" class="p-6 text-center">Audit yozuvlari hali mavjud emas.</td></tr>';
  const historySearch=$('main input[type="search"]');
  historySearch?.addEventListener('input',()=>{const q=historySearch.value.trim().toLocaleLowerCase('uz');bodies.forEach(body=>$$('tr',body).forEach(row=>row.hidden=!row.textContent.toLocaleLowerCase('uz').includes(q)));});
  const current=await getPeriod();if(current){const {data,error}=await db.from('student_charges').select('amount_due,amount_paid,carried_forward_out,status').eq('billing_period_id',current.id);if(error)throw error;const list=data||[],expected=list.reduce((n,x)=>n+Number(x.amount_due),0),collected=list.reduce((n,x)=>n+Number(x.amount_paid),0),carriedOut=list.reduce((n,x)=>n+Number(x.carried_forward_out||0),0),debt=Math.max(0,expected-collected-carriedOut);const cards=$$('main > section.grid article');const values=[money(expected),money(collected),money(debt)];cards.slice(0,3).forEach((card,i)=>{const p=card.querySelectorAll('p');if(p[1])p[1].textContent=values[i];if(p[2])p[2].textContent='Joriy hisob-kitob davri';});}
 }catch(e){
  console.error(e);
  bodies.forEach(body=>{if(body)body.innerHTML='<tr><td colspan="12" class="p-6 text-center text-red-600">Tarix ma’lumotlarini yuklashda xatolik: '+esc(e.message)+'</td></tr>';});
 }
}

if(location.pathname.includes('/payments/')) initPayments();
if(location.pathname.includes('/debtors/')) initDebtors();
if(location.pathname.includes('/history/')) initHistory();
if(location.pathname.includes('/teachers/')) initTeachers();
if(location.pathname.includes('/dashboard/')) initDashboard();
