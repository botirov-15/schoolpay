import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import {SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY} from './supabase-config.js';
const db=window.schoolpaySupabase||createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY);
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=v=>new Intl.NumberFormat('uz-UZ').format(Number(v)||0)+' UZS';
const dt=v=>v?new Date(v).toLocaleDateString('uz-UZ'):'—';
const toast=(m,t='info')=>window.schoolpayToast?.(m,t)||alert(m);
async function init(){
 if(window.schoolpayAuthReady)await window.schoolpayAuthReady;
 const id=new URLSearchParams(location.search).get('id');
 const main=$('main');if(!main)return;
 const body=$('main table tbody');
 if(!id){if(body)body.innerHTML='<tr><td colspan="6" class="p-6 text-center">O‘quvchini Sinflar yoki Qarzdorlar sahifasidan tanlang.</td></tr>';const h=$('main h1');if(h)h.textContent='O‘quvchi tanlanmagan';return;}
 try{
  let user=window.schoolpayCurrentUser;
  if(!user){const {data:{session},error:ue}=await db.auth.getSession();if(ue||!session?.user)throw ue||new Error('Sessiya topilmadi');user=session.user;
   const {data:admin,error:ae}=await db.from('admin_users').select('user_id').eq('user_id',user.id).eq('is_active',true).maybeSingle();if(ae||!admin)throw ae||new Error('Administrator ruxsati yo‘q');window.schoolpayCurrentUser=user;window.schoolpayCurrentAdmin=admin;window.schoolpayCurrentUserId=user.id;
  }
  const {data:s,error}=await db.from('students').select('id,full_name,guardian_name,guardian_phone,guardian_telegram,notes,class_id,class:classes(name)').eq('id',id).maybeSingle();if(error)throw error;if(!s)throw new Error('O‘quvchi topilmadi');
  const periodDate=(()=>{const n=new Date(),d=new Date(n.getFullYear(),n.getMonth()-(n.getDate()<5?1:0),1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-01';})();
  let period=await db.from('billing_periods').select('id,opens_on,closes_on').eq('period_month',periodDate).maybeSingle();if(period.error)throw period.error;
  if(!period.data){const opened=await db.rpc('open_monthly_billing_period',{p_period_month:periodDate});if(!opened.error)period=await db.from('billing_periods').select('id,opens_on,closes_on').eq('id',opened.data).single();else if(!/No meal price/i.test(opened.error.message))throw opened.error;}
  const [{data:charges,error:ce},{data:payments,error:pe}]=await Promise.all([
   db.from('student_charges').select('id,billing_period_id,amount_due,amount_paid,carried_forward_out,status,period:billing_periods(opens_on,closes_on,period_month)').eq('student_id',id).order('billing_period_id',{ascending:false}),
   db.from('payments').select('id,student_id,amount,method,status,received_at,reversed_at,reversal_reason,billing_period_id,period:billing_periods(opens_on,closes_on,period_month)').eq('student_id',id).order('received_at',{ascending:false})
  ]);if(ce)throw ce;if(pe)throw pe;
  const allCharges=(charges||[]).filter(x=>String(x.period?.period_month||'').slice(0,10)<=periodDate),allPayments=(payments||[]).filter(x=>String(x.period?.period_month||'').slice(0,10)<=periodDate),balance=allCharges.reduce((n,x)=>n+Math.max(0,Number(x.amount_due)-Number(x.amount_paid)-Number(x.carried_forward_out||0)),0),paid=allPayments.filter(x=>x.status==='posted').reduce((n,x)=>n+Number(x.amount),0);
  const currentCharge=period.data?allCharges.find(x=>x.period?.period_month===periodDate):null;const outstandingCharges=allCharges.filter(x=>Math.max(0,Number(x.amount_due)-Number(x.amount_paid)-Number(x.carried_forward_out||0))>0);
  const h=$('main h1');if(h)h.textContent=s.full_name;
  const initials=s.full_name.trim().split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase();
  const avatar=$('main section:first-of-type .rounded-full');if(avatar)avatar.textContent=initials;
  const crumb=$('nav[aria-label="Breadcrumb"] span.text-light-on-surface');if(crumb)crumb.textContent=s.full_name;
  const classCrumb=$('nav[aria-label="Breadcrumb"] a[href*="class-details"]');if(classCrumb){classCrumb.textContent=s.class?.name||'Sinf';classCrumb.href='../class-details/index.html?id='+encodeURIComponent(s.class_id);}

  const status=!allCharges.length?'Hisoblanmagan':balance<=0?'To‘langan':currentCharge?.status==='partial'?'Qisman to‘langan':'Qarzdor';
  const badge=$('main h1')?.parentElement?.querySelector('span');if(badge)badge.textContent=status;
  const subtitle=$('main h1')?.closest('section')?.querySelector('p');if(subtitle)subtitle.textContent=(s.class?.name||'Sinf yo‘q')+' · Ota-ona: '+(s.guardian_name||'—')+' · '+(s.guardian_phone||'—')+' · '+(s.guardian_telegram||'');
  const kpis=all('main section .grid article, main section > div.grid > div');
  const metricCards=all('main > section:first-of-type .grid > div');
  if(metricCards[0]){const ps=metricCards[0].querySelectorAll('p');if(ps[1])ps[1].textContent=money(balance);if(ps[2])ps[2].textContent=currentCharge?'Joriy davr + eski qarzlar':'Hisob-kitob davri ochilmagan';}
  if(metricCards[1]){const ps=metricCards[1].querySelectorAll('p');if(ps[1])ps[1].textContent=money(paid);if(ps[2])ps[2].textContent=allPayments.length?('Oxirgi to‘lov: '+dt(allPayments[0].received_at)):'To‘lov tarixi yo‘q';}
  if(metricCards[2]){const ps=metricCards[2].querySelectorAll('p');if(ps[1])ps[1].textContent=money(balance);if(ps[2])ps[2].textContent='Barcha davrlar bo‘yicha qoldiq';}
  const paidAt=(periodId,at)=>allPayments.filter(x=>x.billing_period_id===periodId&&x.received_at<=at&&(x.status==='posted'||(x.status==='reversed'&&x.reversed_at&&x.reversed_at>at))).reduce((sum,x)=>sum+Number(x.amount),0);
  if(body)body.innerHTML=allPayments.map(p=>{const month=String(p.period?.period_month||'').slice(0,10);let previousDebt=0,remaining=0;allCharges.filter(ch=>String(ch.period?.period_month||'').slice(0,10)<=month).forEach(ch=>{const chargeMonth=String(ch.period?.period_month||'').slice(0,10);const carriedOut=chargeMonth<month?Number(ch.carried_forward_out||0):0;const due=Math.max(0,Number(ch.amount_due)-paidAt(ch.billing_period_id,p.received_at)-carriedOut);remaining+=due;if(chargeMonth<month)previousDebt+=due;});return `<tr><td class="px-4 py-3">${new Date(p.received_at).toLocaleString('uz-UZ')}</td><td class="px-4 py-3">${dt(p.period?.opens_on)} – ${dt(p.period?.closes_on)}</td><td class="px-4 py-3 text-right">${money(previousDebt)}</td><td class="px-4 py-3 text-right">${money(p.amount)}</td><td class="px-4 py-3 text-right">${money(remaining)}</td><td class="px-4 py-3">${p.status==='reversed'?'Bekor qilingan':'Qayd etilgan'}${p.reversal_reason?' · '+esc(p.reversal_reason):''}</td></tr>`}).join('')||'<tr><td colspan="6" class="p-6 text-center">Hozircha to‘lov tarixi yo‘q.</td></tr>';
  const editBtn=all('main button').find(b=>/Edit Student/i.test(b.textContent));editBtn?.addEventListener('click',()=>editStudent(s));
  const payBtn=all('main button').find(b=>/Record Payment/i.test(b.textContent));payBtn?.addEventListener('click',()=>{if(!outstandingCharges.length)return toast('O‘quvchida to‘lanmagan qarz mavjud emas.','error');openPayment(s,outstandingCharges);});
 }catch(e){console.error(e);if(body)body.innerHTML='<tr><td colspan="6" class="p-6 text-red-600">'+esc(e.message)+'</td></tr>';toast('O‘quvchi ma’lumotlari yuklanmadi: '+e.message,'error');}
}
function editStudent(s){
 const d=document.createElement('dialog');d.className='rounded-lg bg-white p-6 shadow-xl max-w-md w-full';d.innerHTML=`<form method="dialog" class="flex flex-col gap-3"><h2 class="text-lg font-semibold">O‘quvchini tahrirlash</h2><label>F.I.Sh<input name="full_name" required class="mt-1 w-full rounded border p-2" value="${esc(s.full_name)}"></label><label>Ota-ona F.I.Sh<input name="guardian_name" required class="mt-1 w-full rounded border p-2" value="${esc(s.guardian_name)}"></label><label>Telefon<input name="guardian_phone" required class="mt-1 w-full rounded border p-2" value="${esc(s.guardian_phone)}"></label><label>Telegram<input name="guardian_telegram" class="mt-1 w-full rounded border p-2" value="${esc(s.guardian_telegram||'')}"></label><label>Izoh<textarea name="notes" class="mt-1 w-full rounded border p-2">${esc(s.notes||'')}</textarea></label><div class="flex justify-end gap-2"><button value="cancel" class="rounded border px-4 py-2">Bekor qilish</button><button id="sp-save-student" class="rounded bg-blue-700 px-4 py-2 text-white">Saqlash</button></div></form>`;document.body.append(d);d.showModal();d.querySelector('form').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.target);const payload={full_name:String(f.get('full_name')).trim(),guardian_name:String(f.get('guardian_name')).trim(),guardian_phone:String(f.get('guardian_phone')).trim(),guardian_telegram:String(f.get('guardian_telegram')).trim()||null,notes:String(f.get('notes')).trim()||null};const b=d.querySelector('#sp-save-student');b.disabled=true;try{const {error}=await db.from('students').update(payload).eq('id',s.id);if(error)throw error;toast('O‘quvchi ma’lumotlari saqlandi.','success');d.close();location.reload();}catch(err){toast(err.message,'error');b.disabled=false;}});d.addEventListener('close',()=>d.remove());}
function openPayment(s,charges){
 const options=charges.map((ch,i)=>`<option value="${ch.id}">${dt(ch.period?.opens_on)} – ${dt(ch.period?.closes_on)} · qoldiq ${money(Math.max(0,Number(ch.amount_due)-Number(ch.amount_paid)-Number(ch.carried_forward_out||0)))}</option>`).join('');
 const d=document.createElement('dialog');d.className='rounded-lg bg-white p-6 shadow-xl max-w-md w-full';d.innerHTML=`<form method="dialog" class="flex flex-col gap-3"><h2 class="text-lg font-semibold">To‘lovni qayd etish</h2><p>${esc(s.full_name)}</p><label>Hisob-kitob davri<select name="charge_id" id="sp-charge-select" class="mt-1 w-full rounded border p-2">${options}</select></label><p id="sp-charge-balance" class="text-sm text-slate-600"></p><label>Summa<input name="amount" id="sp-profile-amount" type="number" min="1" required class="mt-1 w-full rounded border p-2"></label><label>Usul<select name="method" class="mt-1 w-full rounded border p-2"><option value="cash">Naqd</option><option value="click">Click</option><option value="payme">Payme</option><option value="bank">Bank</option><option value="other">Boshqa</option></select></label><label>Izoh<input name="note" maxlength="500" class="mt-1 w-full rounded border p-2"></label><div class="flex justify-end gap-2"><button value="cancel" class="rounded border px-4 py-2">Bekor qilish</button><button id="sp-save-payment" class="rounded bg-blue-700 px-4 py-2 text-white">Saqlash</button></div></form>`;
 document.body.append(d);const select=d.querySelector('#sp-charge-select'),amountInput=d.querySelector('#sp-profile-amount'),balance=d.querySelector('#sp-charge-balance');
 const selected=()=>charges.find(x=>x.id===select.value);
 const update=()=>{const ch=selected(),remaining=Math.max(0,Number(ch.amount_due)-Number(ch.amount_paid)-Number(ch.carried_forward_out||0));balance.textContent='Qoldiq: '+money(remaining);amountInput.max=remaining;amountInput.value=remaining;};select.addEventListener('change',update);update();d.showModal();
 d.querySelector('form').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.target),ch=selected(),remaining=Math.max(0,Number(ch.amount_due)-Number(ch.amount_paid)-Number(ch.carried_forward_out||0)),amount=Number(f.get('amount')),b=d.querySelector('#sp-save-payment');if(amount<=0||amount>remaining)return toast('Summani tekshiring.','error');b.disabled=true;try{const {error}=await db.rpc('record_payment',{p_student_id:s.id,p_billing_period_id:ch.billing_period_id,p_amount:amount,p_method:f.get('method'),p_note:String(f.get('note')||'').trim()||null});if(error)throw error;toast('To‘lov saqlandi.','success');d.close();location.reload();}catch(err){toast(err.message,'error');b.disabled=false;}});
 d.addEventListener('close',()=>d.remove());
}
init();
