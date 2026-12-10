/* SchoolPay shared UI runtime.
 * This is a frontend-only preview layer. It is NOT an authentication system
 * and must not be used to store real student/guardian/financial information.
 */
(() => {
  'use strict';
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => [...root.querySelectorAll(s)];
  const safe = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money = n => new Intl.NumberFormat('uz-UZ').format(Number(n)||0) + ' UZS';
  const storage = {
    get(k, fallback=[]) { try { return JSON.parse(localStorage.getItem('schoolpay:'+k)) ?? fallback; } catch { return fallback; } },
    set(k,v) { try { localStorage.setItem('schoolpay:'+k, JSON.stringify(v)); } catch {} }
  };
  function toast(message, type='info') {
    let el=$('#schoolpay-toast');
    if(!el){ el=document.createElement('div'); el.id='schoolpay-toast'; el.setAttribute('role','status'); el.style.cssText='position:fixed;z-index:99999;right:20px;bottom:20px;max-width:min(420px,calc(100vw - 40px));padding:12px 16px;border-radius:12px;background:#10234b;color:#fff;box-shadow:0 10px 35px #0003;font:500 14px/1.45 system-ui'; document.body.append(el); }
    el.textContent=message; el.style.borderLeft='4px solid '+(type==='error'?'#ef4444':type==='success'?'#22c55e':'#60a5fa'); el.hidden=false;
    clearTimeout(el._timer); el._timer=setTimeout(()=>el.hidden=true,3500);
  }
  window.schoolpayToast=toast;
  // Keep clock live on pages that provide the clock element.
  const updateClock=()=>{ const el=$('#live-clock'); if(el){ const d=new Date(); el.textContent=[d.getHours(),d.getMinutes(),d.getSeconds()].map(x=>String(x).padStart(2,'0')).join(':'); } };
  updateClock(); setInterval(updateClock,1000);
  // Persist language selection and synchronize active styling.
  const originalSetLang=window.setLang;
  window.setLang=function(lang){ storage.set('language',lang); if(typeof originalSetLang==='function') originalSetLang(lang); toast(lang==='cyrl'?'Интерфейс тили танланди':'Interfeys tili tanlandi'); };
  // Restore theme preference.
  const theme=storage.get('theme','light'); if(theme==='dark') document.documentElement.classList.add('dark');
  // Generic search filtering for visible rows/cards.
  $$('input[type="search"],input[placeholder*="Search"],input[placeholder*="search"]').forEach(input=>{
    input.addEventListener('input',()=>{
      const q=input.value.trim().toLocaleLowerCase();
      const container=input.closest('main')||document;
      const rows=$$('tbody tr',container);
      if(rows.length){ rows.forEach(row=>row.hidden=!row.textContent.toLocaleLowerCase().includes(q)); return; }
      const cards=$$('main [data-searchable], main .grid > section, main .grid > a',container);
      cards.forEach(card=>card.hidden=!!q&&!card.textContent.toLocaleLowerCase().includes(q));
    });
  });
  // Student form: store only in this browser for preview purposes.
  const studentForm=$('form[onsubmit*="save-success"]');
  if(studentForm){ studentForm.onsubmit=e=>{
    e.preventDefault(); const f=[...studentForm.querySelectorAll('input,select,textarea')];
    const vals=f.map(x=>x.value.trim());
    if(!vals[0]||!vals[1]||!vals[2]||!vals[3]){toast('Majburiy maydonlarni to‘ldiring.','error');return;}
    const students=storage.get('students',[]); students.push({id:Date.now(),name:vals[0],className:vals[1],guardian:vals[2],phone:vals[3],telegram:vals[4],notes:vals[5],paid:0,createdAt:new Date().toISOString()}); storage.set('students',students);
    const box=$('#save-success'); if(box) box.classList.remove('hidden'); toast('O‘quvchi ushbu brauzer xotirasiga qo‘shildi.','success'); studentForm.reset();
  }; }
  // Save a preview payment from the payments dialog and append an audit record.
  const paymentDialog=$('#payment-entry-modal');
  if(paymentDialog){
    const buttons=$$('button',paymentDialog); const confirm=buttons.find(b=>/confirm|save payment/i.test(b.textContent));
    if(confirm) confirm.addEventListener('click',()=>{
      const amount=Number($('#pay-amount')?.value||0); if(!Number.isFinite(amount)||amount<=0){toast('To‘lov summasini to‘g‘ri kiriting.','error');return;}
      const label=$('#modal-student-label')?.textContent||'Unknown student';
      const payments=storage.get('payments',[]); payments.push({id:Date.now(),student:label,amount,date:new Date().toISOString()}); storage.set('payments',payments);
      const audit=storage.get('audit',[]); audit.unshift({action:'Payment recorded (browser preview)',detail:label+' · '+money(amount),date:new Date().toISOString()}); storage.set('audit',audit);
      paymentDialog.close(); toast('To‘lov brauzer xotirasiga yozildi. Bu serverdagi rasmiy yozuv emas.','success');
    });
  }
  const profileDialog=$('#pay-modal');
  if(profileDialog){ const b=$$('button',profileDialog).find(x=>/confirm payment/i.test(x.textContent)); if(b)b.addEventListener('click',()=>{const amount=Number($('input[type="number"]',profileDialog)?.value||0); if(amount<=0){toast('Summani tekshiring.','error');return;} const p=storage.get('payments',[]);p.push({id:Date.now(),student:'Student profile preview',amount,date:new Date().toISOString()});storage.set('payments',p);profileDialog.close();toast('To‘lov brauzer xotirasiga yozildi; serverga yuborilmadi.','success');}); }
  // Teacher modal preview save.
  const teacherDialog=$('#teacher-modal');
  if(teacherDialog){const b=$$('button',teacherDialog).find(x=>/save|add teacher/i.test(x.textContent));if(b)b.addEventListener('click',()=>{const f=$$('input,select',teacherDialog).map(x=>x.value.trim());if(!f[0]){toast('O‘qituvchi ismini kiriting.','error');return;}const t=storage.get('teachers',[]);t.push({id:Date.now(),name:f[0],phone:f[1],subject:f[2],className:f[3]});storage.set('teachers',t);teacherDialog.close();toast('O‘qituvchi brauzer xotirasiga qo‘shildi.','success');});}
  // Pricing dialog: save the new amount in local preview storage.
  const priceDialog=$('#price-confirm-modal');
  if(priceDialog){const b=$$('button',priceDialog).find(x=>/confirm|apply/i.test(x.textContent));if(b)b.addEventListener('click',()=>{const input=$('#new-price-input');const value=Number(input?.value||0);if(value<=0){toast('Narxni to‘g‘ri kiriting.','error');return;}storage.set('mealPrice',value);const a=storage.get('audit',[]);a.unshift({action:'Meal price changed (browser preview)',detail:money(value),date:new Date().toISOString()});storage.set('audit',a);priceDialog.close();toast('Yangi narx brauzer xotirasiga saqlandi.','success');});}
  // Theme buttons and visible tabs.
  $$('button[onclick*="classList.add(' + "'dark'" + ')"]').forEach(b=>b.addEventListener('click',()=>{document.documentElement.classList.add('dark');storage.set('theme','dark');}));
  $$('button[onclick*="classList.remove(' + "'dark'" + ')"]').forEach(b=>b.addEventListener('click',()=>{document.documentElement.classList.remove('dark');storage.set('theme','light');}));
  // Make CSV import input previewable if present.
  $$('input[type="file"]').forEach(input=>input.addEventListener('change',()=>{const f=input.files?.[0];if(f)toast('Fayl tanlandi: '+f.name+'. Importni server/backend bilan yakunlash kerak.');}));
  // Mark all demo data clearly in browser console and footer notice.
  if(!$('#schoolpay-preview-notice')){const n=document.createElement('div');n.id='schoolpay-preview-notice';n.textContent='SchoolPay test rejimi · Login Supabase bilan ulangan, ammo sahifalardagi ma’lumotlar hali bazaga ulanmagan. Haqiqiy maktab ma’lumotlarini kiritmang.';n.style.cssText='position:fixed;left:0;right:0;bottom:0;z-index:9998;background:#fff7ed;color:#9a3412;border-top:1px solid #fed7aa;text-align:center;padding:6px 10px;font:600 11px/1.35 system-ui';document.body.append(n);document.body.style.paddingBottom='30px';}
})();
