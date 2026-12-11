import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from './supabase-config.js';

const db = window.schoolpaySupabase || createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = v => new Intl.NumberFormat('uz-UZ').format(Number(v)||0) + ' UZS';
const dateText = v => v ? new Date(/^\\d{4}-\\d{2}-\\d{2}$/.test(String(v)) ? v+'T00:00:00' : v).toLocaleDateString('uz-UZ') : '—';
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
const fail = (e, target) => { console.error(e); if(target) target.innerHTML = '<tr><td colspan="12" class="p-6 text-center text-red-600">Ma’lumotni yuklashda xatolik: '+esc(e.message)+'</td></tr>'; else notify('Xatolik: '+e.message,'error'); };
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
 const tbody=$('main table tbody'); if(!tbody) return;
 const controls=$$('main input,main select');
 const search=controls.find(x=>x.type==='search');
 const selects=controls.filter(x=>x.tagName==='SELECT');
 const statusButtons=$$('main button').filter(b=>/^(All|Paid|Partially Paid|Unpaid|Barchasi|To‘langan|Qisman|To‘lanmagan)/i.test(b.textContent.trim()));
 const fee=$('main > div span.font-mono');
 const dialog=$('#payment-entry-modal');
 if(dialog) dialog.innerHTML=`<form id="sp-payment-form" method="dialog" class="flex flex-col gap-4"><header class="flex justify-between"><div><h2 class="text-xl font-semibold">To‘lovni qayd etish</h2><p id="sp-pay-student" class="text-sm text-slate-500"></p></div><button type="button" id="sp-pay-close">✕</button></header><div class="rounded bg-slate-50 p-3 text-sm"><div class="flex justify-between"><span>Qarz qoldig‘i:</span><b id="sp-pay-due"></b></div></div><label class="flex flex-col gap-1 text-sm">To‘lov summasi (UZS)<input id="sp-pay-amount" type="number" min="1" step="1" required class="rounded border p-2"></label><label class="flex flex-col gap-1 text-sm">To‘lov usuli<select id="sp-pay-method" class="rounded border p-2"><option value="cash">Naqd</option><option value="click">Click</option><option value="payme">Payme</option><option value="bank">Bank</option><option value="other">Boshqa</option></select></label><label class="flex flex-col gap-1 text-sm">Izoh<input id="sp-pay-note" maxlength="500" class="rounded border p-2"></label><footer class="flex justify-end gap-2"><button type="button" id="sp-pay-cancel" class="rounded border px-4 py-2">Bekor qilish</button><button type="submit" class="rounded bg-blue-700 text-white px-4 py-2">Saqlash</button></footer></form>`;
 let rows=[], period=null, current=null;
 const render=()=>{
  const q=(search?.value||'').toLocaleLowerCase('uz');
  const cls=selects[0]?.value||'';
  const state=window.__spPaymentState||'all';
  const filtered=rows.filter(r=>(!q||r.student.full_name.toLocaleLowerCase('uz').includes(q)||r.student.guardian_phone?.includes(q))&&(!cls||r.student.class_id===cls)&&(!state||state==='all'||r.status===state));
  tbody.innerHTML=filtered.map(r=>`<tr><td class="px-4 py-3"><a class="text-blue-700 hover:underline" href="../student-profile/index.html?id=${r.student.id}">${esc(r.student.full_name)}</a></td><td class="px-4 py-3">${esc(r.student.class?.name||'—')}</td><td class="px-4 py-3 text-right">${money(r.amount_due)}</td><td class="px-4 py-3 text-right">${money(r.amount_paid)}</td><td class="px-4 py-3 text-right">${money(r.amount_due-r.amount_paid)}</td><td class="px-4 py-3">${r.status==='paid'?'To‘langan':r.status==='partial'?'Qisman':'To‘lanmagan'}</td><td class="px-4 py-3">${dateText(r.last_payment?.received_at)}</td><td class="px-4 py-3 text-right">${r.status==='paid'?'—':`<button data-pay="${r.id}" class="rounded bg-blue-700 px-3 py-1.5 text-white">To‘lov</button>`} ${r.last_payment?`<button data-reverse="${r.last_payment.id}" class="rounded border px-2 py-1.5">Tuzatish</button>`:''}</td></tr>`).join('')||'<tr><td colspan="8" class="p-6 text-center text-slate-500">Bu davr uchun ma’lumot topilmadi.</td></tr>';
  statusButtons.forEach(b=>{const key=b.dataset.spState||(/partially|qisman/i.test(b.textContent)?'partial':/unpaid|to‘lanmagan/i.test(b.textContent)?'unpaid':/paid|to‘langan/i.test(b.textContent)?'paid':'all');b.classList.toggle('bg-light-primary-container',key===state);});
 };
 try{
  await activeAdmin();
  period=await getPeriod();
  if(!period){tbody.innerHTML='<tr><td colspan="8" class="p-6 text-center">Narx hali belgilanmagan. Avval Narxlar bo‘limida boshlanish sanasi 5-kun bo‘lgan narx kiriting.</td></tr>'; if(fee)fee.textContent='Narx belgilanmagan'; return;}
  const [{data:charges,error},{data:classes,error:ce},{data:price,error:pe}]=await Promise.all([
   db.from('student_charges').select('id,student_id,billing_period_id,amount_due,amount_paid,status,student:students(id,full_name,guardian_phone,class_id,class:classes(name))').eq('billing_period_id',period.id).order('created_at',{ascending:false}),
   db.from('classes').select('id,name').eq('is_active',true).order('name'),
   db.from('meal_prices').select('amount').lte('effective_from',period.opens_on).order('effective_from',{ascending:false}).limit(1).maybeSingle()
  ]);
  if(error)throw error;if(ce)throw ce;if(pe)throw pe;
  const ids=(charges||[]).map(c=>c.student_id);
  const {data:payments,error:payErr}=ids.length?await db.from('payments').select('id,student_id,amount,method,received_at').eq('billing_period_id',period.id).eq('status','posted').in('student_id',ids).order('received_at',{ascending:false}):{data:[],error:null};
  if(payErr)throw payErr;
  const last={};(payments||[]).forEach(p=>{if(!last[p.student_id])last[p.student_id]=p;});
  rows=(charges||[]).filter(c=>c.student).map(c=>({...c,last_payment:last[c.student_id]}));
  if(fee)fee.textContent=price?money(price.amount):'Narx yo‘q';
  if(selects[0])selects[0].innerHTML='<option value="">Barcha sinflar</option>'+(classes||[]).map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('');
  if(selects[1])selects[1].innerHTML=`<option value="${period.period_month}">${dateText(period.opens_on)} – ${dateText(period.closes_on)}</option>`;
  const counts={all:rows.length,paid:rows.filter(x=>x.status==='paid').length,partial:rows.filter(x=>x.status==='partial').length,unpaid:rows.filter(x=>x.status==='unpaid').length};
  statusButtons.forEach((b,i)=>{const k=['all','paid','partial','unpaid'][i]||'all';b.dataset.spState=k;b.textContent=(k==='all'?'Barchasi':k==='paid'?'To‘langan':k==='partial'?'Qisman':'To‘lanmagan')+' ('+counts[k]+')';});
  render();
  search?.addEventListener('input',render);selects[0]?.addEventListener('change',render);
  statusButtons.forEach(b=>b.addEventListener('click',()=>{window.__spPaymentState=b.dataset.spState||'all';render();}));
  tbody.addEventListener('click',async e=>{
   const reverse=e.target.closest('[data-reverse]');
   if(reverse){
    const payment=Object.values(last).find(p=>p.id===reverse.dataset.reverse);
    if(!payment)return;
    const reason=prompt('Ushbu to‘lovni bekor qilish sababi (kamida 5 belgi):');
    if(!reason||reason.trim().length<5)return notify('Tuzatish sababi kamida 5 belgidan iborat bo‘lishi kerak.','error');
    reverse.disabled=true;
    try{
      const {error}=await db.rpc('reverse_payment',{p_payment_id:payment.id,p_reason:reason.trim()});
      if(error)throw error;
      const row=rows.find(x=>x.student_id===payment.student_id);
      if(row){row.amount_paid=Math.max(0,Number(row.amount_paid)-Number(payment.amount));row.status=row.amount_paid<=0?'unpaid':row.amount_paid>=Number(row.amount_due)?'paid':'partial';const {data:prior}=await db.from('payments').select('id,student_id,amount,method,received_at').eq('student_id',payment.student_id).eq('billing_period_id',period.id).eq('status','posted').order('received_at',{ascending:false}).limit(1);row.last_payment=prior?.[0]||null;if(row.last_payment)last[payment.student_id]=row.last_payment;else delete last[payment.student_id];}
      render();notify('To‘lov bekor qilindi. Endi to‘g‘ri usul va summa bilan qayta kiriting.','success');
    }catch(err){notify(err.message,'error');reverse.disabled=false;}
    return;
   }
   const b=e.target.closest('[data-pay]');if(!b)return;current=rows.find(r=>r.id===b.dataset.pay);$('#sp-pay-student').textContent=current.student.full_name+' · '+(current.student.class?.name||'');$('#sp-pay-due').textContent=money(current.amount_due-current.amount_paid);$('#sp-pay-amount').value=current.amount_due-current.amount_paid;$('#sp-pay-amount').max=current.amount_due-current.amount_paid;dialog.showModal();});
  const close=()=>dialog.close();$('#sp-pay-close').addEventListener('click',close);$('#sp-pay-cancel').addEventListener('click',close);
  $('#sp-payment-form').addEventListener('submit',async e=>{e.preventDefault();if(!current)return;const amount=Number($('#sp-pay-amount').value);if(!Number.isFinite(amount)||amount<=0||amount>current.amount_due-current.amount_paid)return notify('To‘lov summasini tekshiring.','error');const btn=$('#sp-payment-form button[type=submit]');btn.disabled=true;btn.textContent='Saqlanmoqda…';try{const {data:paymentId,error}=await db.rpc('record_payment',{p_student_id:current.student_id,p_billing_period_id:period.id,p_amount:amount,p_method:$('#sp-pay-method').value,p_note:$('#sp-pay-note').value.trim()||null});if(error)throw error;playPaymentSound();current.amount_paid=Number(current.amount_paid)+amount;current.status=current.amount_paid>=Number(current.amount_due)?'paid':'partial';const paymentRecord={id:paymentId,student_id:current.student_id,amount,method:$('#sp-pay-method').value,received_at:new Date().toISOString()};current.last_payment=paymentRecord;last[current.student_id]=paymentRecord;close();render();notify('To‘lov bazaga saqlandi.','success');}catch(err){notify(err.message,'error');}finally{btn.disabled=false;btn.textContent='Saqlash';}});
 }catch(e){fail(e,tbody);}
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
 const main=$('main');if(!main)return;
 const cards=$$('section[aria-label="Key Statistics"] article');
 if(!cards.length)return;
 try{
  await activeAdmin();
  const [period,students,classes,teachers]=await Promise.all([
   getPeriod(),
   db.from('students').select('id',{count:'exact',head:true}).eq('is_active',true),
   db.from('classes').select('id',{count:'exact',head:true}).eq('is_active',true),
   db.from('teachers').select('id',{count:'exact',head:true}).eq('is_active',true)
  ]);
  if(students.error)throw students.error;if(classes.error)throw classes.error;if(teachers.error)throw teachers.error;
  const [charges,payments,audit,allChargesResult]=await Promise.all([
   period?db.from('student_charges').select('amount_due,amount_paid,status,student:students(full_name,class:classes(name))').eq('billing_period_id',period.id):Promise.resolve({data:[],error:null}),
   db.from('payments').select('amount,received_at,student:students(full_name,class:classes(name))').eq('status','posted').order('received_at',{ascending:false}).limit(8),
   db.from('audit_log').select('id,action,entity_type,entity_id,details,created_at').order('created_at',{ascending:false}).limit(6),
   db.from('student_charges').select('student_id,amount_due,amount_paid,student:students(full_name,class:classes(name))')
  ]);
  if(charges.error)throw charges.error;if(payments.error)throw payments.error;if(audit.error)throw audit.error;if(allChargesResult.error)throw allChargesResult.error;
  const list=charges.data||[],allChargeRows=allChargesResult.data||[];
  const paid=list.reduce((a,x)=>a+Number(x.amount_paid),0);
  // Debt KPI and overview include unpaid balances carried forward from earlier billing periods.
  const debt=allChargeRows.reduce((sum,x)=>sum+Math.max(0,Number(x.amount_due)-Number(x.amount_paid)),0);
  const vals=[students.count||0,classes.count||0,teachers.count||0,money(paid),money(debt),list.filter(x=>x.status==='paid').length,list.filter(x=>x.status==='partial').length,list.filter(x=>x.status==='unpaid').length];
  cards.forEach((card,i)=>{const h=card.querySelector('h2');if(h)h.textContent=vals[i]??'—';const p=card.querySelector('p.text-success,p.text-warning,p.text-light-error,p.text-light-on-surface-variant');if(p&&i>=5)p.textContent=period?'Joriy davr bo‘yicha':'Narx va davr hali sozlanmagan';});
  const recent=$$('main tbody');
  if(recent[0]){
   const groupedDebts=new Map();
   allChargeRows.forEach(x=>{if(!x.student)return;const balance=Math.max(0,Number(x.amount_due)-Number(x.amount_paid));if(!balance)return;const item=groupedDebts.get(x.student_id)||{student:x.student,balance:0};item.balance+=balance;groupedDebts.set(x.student_id,item);});
   const debtors=[...groupedDebts.values()].sort((a,b)=>b.balance-a.balance).slice(0,6);
   recent[0].innerHTML=debtors.map(x=>`<tr><td class="px-4 py-3">${esc(x.student.full_name)}</td><td class="px-4 py-3">${esc(x.student.class?.name||'—')}</td><td class="px-4 py-3 text-right">${money(x.balance)}</td><td class="px-4 py-3">Qarzdor</td></tr>`).join('')||'<tr><td colspan="4" class="p-5 text-center">Qarzdorlar yo‘q.</td></tr>';
  }
  if(recent[1])recent[1].innerHTML=(payments.data||[]).map(p=>`<tr><td class="px-4 py-3">${esc(p.student?.full_name)}</td><td class="px-4 py-3">${esc(p.student?.class?.name||'—')}</td><td class="px-4 py-3 text-right">${money(p.amount)}</td><td class="px-4 py-3">${new Date(p.received_at).toLocaleString('uz-UZ')}</td><td class="px-4 py-3">Qayd etilgan</td></tr>`).join('')||'<tr><td colspan="5" class="p-5 text-center">Hozircha to‘lov yo‘q.</td></tr>';
  const feed=$('#recent-activity-feed');
  if(feed)feed.innerHTML=(audit.data||[]).map(a=>`<div class="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant/50 py-2 last:border-0"><span class="font-medium">${esc(a.action)}</span><span class="text-xs text-slate-500">${esc(a.entity_type)} · ${new Date(a.created_at).toLocaleString('uz-UZ')}</span></div>`).join('')||'<p class="text-sm text-slate-500">Hozircha audit harakatlari yo‘q.</p>';
 }catch(e){console.error(e);notify('Dashboard ma’lumotlari yuklanmadi: '+e.message,'error');}
}
async function initDebtors(){
 const tbody=$('main table tbody');if(!tbody)return;
 const search=$('main input[type=search]'), selects=$$('main select');
 try{
  await activeAdmin();
  const {data,error}=await db.from('student_charges').select('student_id,amount_due,amount_paid,status,period:billing_periods(period_month),student:students(id,full_name,guardian_name,guardian_phone,guardian_telegram,class:classes(id,name))');
  if(error)throw error;
  const current=periodMonth();const grouped=new Map();
  (data||[]).forEach(r=>{if(!r.student)return;const id=r.student_id;const x=grouped.get(id)||{student:r.student,current:0,previous:0};const bal=Math.max(0,Number(r.amount_due)-Number(r.amount_paid));if(r.period?.period_month===current)x.current+=bal;else x.previous+=bal;grouped.set(id,x);});
  let rows=[...grouped.values()].filter(x=>x.current+x.previous>0);
  const classes=[...new Map(rows.map(x=>[x.student.class?.id,x.student.class]).filter(x=>x[0])).values()];
  if(selects[0])selects[0].innerHTML='<option value="">Barcha sinflar</option>'+classes.map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join('');
  const stats=$$('main > section.grid article');
  const total=rows.reduce((n,x)=>n+x.current+x.previous,0);
  const summary=$('#debtors-summary');if(summary)summary.textContent=rows.length+' nafar qarzdor · '+money(total)+' jami qarz';
  if(stats[0]){const ps=stats[0].querySelectorAll('p');if(ps[1])ps[1].textContent=rows.length+' nafar';if(ps[2])ps[2].textContent=rows.filter(x=>x.current+x.previous>0).length+' qarzdor';}
  if(stats[1]){const ps=stats[1].querySelectorAll('p');if(ps[1])ps[1].textContent=money(total);if(ps[2])ps[2].textContent='Joriy va oldingi davrlar jami';}
  if(stats[2]){const ps=stats[2].querySelectorAll('p');if(ps[1])ps[1].textContent=money(Math.max(0,...rows.map(x=>x.current+x.previous)));if(ps[2])ps[2].textContent='Eng katta umumiy qarz';}
  const render=()=>{let list=[...rows];const q=(search?.value||'').toLocaleLowerCase('uz'),cl=selects[0]?.value||'',sort=selects[1]?.selectedIndex||0;list=list.filter(x=>(!q||[x.student.full_name,x.student.guardian_name,x.student.guardian_phone].join(' ').toLocaleLowerCase('uz').includes(q))&&(!cl||x.student.class?.id===cl));list.sort(sort===1?(a,b)=>a.student.full_name.localeCompare(b.student.full_name,'uz'):(a,b)=>(b.current+b.previous)-(a.current+a.previous));tbody.innerHTML=list.map(x=>`<tr><td class="px-4 py-3"><a class="text-blue-700 hover:underline" href="../student-profile/index.html?id=${x.student.id}">${esc(x.student.full_name)}</a></td><td class="px-4 py-3">${esc(x.student.class?.name||'—')}</td><td class="px-4 py-3">${esc(x.student.guardian_name)}</td><td class="px-4 py-3">${esc(x.student.guardian_phone)}</td><td class="px-4 py-3">${esc(x.student.guardian_telegram||'—')}</td><td class="px-4 py-3 text-right">${money(x.current)}</td><td class="px-4 py-3 text-right">${money(x.previous)}</td><td class="px-4 py-3 text-right font-semibold">${money(x.current+x.previous)}</td><td class="px-4 py-3">${x.current?'Joriy qarz':'Oldingi qarz'}</td></tr>`).join('')||'<tr><td colspan="9" class="p-6 text-center">Qarzdor o‘quvchilar yo‘q.</td></tr>';};
  render();search?.addEventListener('input',render);selects.forEach(s=>s.addEventListener('change',render));
 }catch(e){fail(e,tbody);}
}
async function initHistory(){
 const bodies=$$('main table tbody');if(bodies.length<2)return;
 try{
  await activeAdmin();
  const [payments,audit]=await Promise.all([
   db.from('payments').select('id,amount,method,status,received_at,reversal_reason,student:students(full_name,class:classes(name)),period:billing_periods(opens_on,closes_on,period_month)').order('received_at',{ascending:false}).limit(200),
   db.from('audit_log').select('id,action,entity_type,entity_id,details,created_at').order('created_at',{ascending:false}).limit(200)
  ]);
  if(payments.error)throw payments.error;if(audit.error)throw audit.error;
  bodies[0].innerHTML=(payments.data||[]).map(p=>`<tr><td class="px-4 py-3">${esc(p.student?.full_name)} (${esc(p.student?.class?.name||'—')})</td><td class="px-4 py-3">${new Date(p.received_at).toLocaleString('uz-UZ')}</td><td class="px-4 py-3">${dateText(p.period?.opens_on)} – ${dateText(p.period?.closes_on)}</td><td class="px-4 py-3 text-right">—</td><td class="px-4 py-3 text-right">${money(p.amount)}</td><td class="px-4 py-3 text-right">—</td><td class="px-4 py-3">${p.status==='reversed'?'Bekor qilingan':'Qayd etilgan'}${p.reversal_reason?' · '+esc(p.reversal_reason):''}</td></tr>`).join('')||'<tr><td colspan="7" class="p-6 text-center">Hozircha to‘lovlar tarixi mavjud emas.</td></tr>';
  bodies[1].innerHTML=(audit.data||[]).map(a=>`<tr><td class="px-4 py-3">${esc(a.action)}</td><td class="px-4 py-3">${esc(a.entity_type)} · ${esc(a.entity_id||'')}</td><td class="px-4 py-3">${new Date(a.created_at).toLocaleString('uz-UZ')}</td><td class="px-4 py-3">—</td><td class="px-4 py-3">${esc(JSON.stringify(a.details||{}))}</td></tr>`).join('')||'<tr><td colspan="5" class="p-6 text-center">Audit yozuvlari hali mavjud emas.</td></tr>';
  const historySearch=$('main input[type="search"]');
  historySearch?.addEventListener('input',()=>{const q=historySearch.value.trim().toLocaleLowerCase('uz');bodies.forEach(body=>$$('tr',body).forEach(row=>row.hidden=!row.textContent.toLocaleLowerCase('uz').includes(q)));});
  const current=await getPeriod();if(current){const {data,error}=await db.from('student_charges').select('amount_due,amount_paid,status').eq('billing_period_id',current.id);if(error)throw error;const list=data||[],expected=list.reduce((n,x)=>n+Number(x.amount_due),0),collected=list.reduce((n,x)=>n+Number(x.amount_paid),0),debt=expected-collected;const cards=$$('main > section.grid article');const values=[money(expected),money(collected),money(debt)];cards.slice(0,3).forEach((card,i)=>{const p=card.querySelectorAll('p');if(p[1])p[1].textContent=values[i];if(p[2])p[2].textContent='Joriy hisob-kitob davri';});}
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
