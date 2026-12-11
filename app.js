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
  // Show the billing-cycle reminder once on the fifth day when enabled in Settings.
  try {
    const prefs=JSON.parse(localStorage.getItem('schoolpay:preferences')||'{}');
    const now=new Date(), month=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
    if(prefs.billingReminder!==false && now.getDate()===5 && localStorage.getItem('schoolpay:lastBillingReminder')!==month){
      localStorage.setItem('schoolpay:lastBillingReminder',month);
      toast('Bugun yangi hisob-kitob davri boshlandi. Narx va to‘lovlarni tekshiring.','info');
    }
  } catch {}

  // Shared visual shell: 60px desktop breathing room, Telegram-inspired doodle backdrop,
  // and consistent tactile feedback for interactive controls.
  const visualStyle = document.createElement('style');
  visualStyle.id = 'schoolpay-global-visuals';
  visualStyle.textContent = `
    body { min-height:100vh; background-color:#eaf0fa; background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220' viewBox='0 0 220 220'%3E%3Cg fill='none' stroke='%2393a9cc' stroke-opacity='.22' stroke-width='1.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M22 35l9-7 9 7-9 7zM31 28v14M82 22c8 0 13 6 13 13s-5 13-13 13-13-6-13-13 5-13 13-13zm-5 13l4 4 7-9M151 29l14 7-14 7zM183 77c-9-7-17 3-10 10l10 9 10-9c7-7-1-17-10-10zM29 119c8-9 17-9 25 0-8 9-17 9-25 0zm-4 0h33M92 105l8 8-8 8-8-8zM148 116c0-8 6-14 14-14s14 6 14 14-6 14-14 14-14-6-14-14zm7 0h14M24 183l13-14 13 14-13 14zM107 171c8 0 14 6 14 14s-6 14-14 14-14-6-14-14 6-14 14-14zm-5 14h10M173 176l12-7 12 7-12 7z'/%3E%3C/g%3E%3C/svg%3E"); background-attachment:fixed; }
    body > [data-schoolpay-shell="true"] { margin:30px; min-height:calc(100vh - 60px); border:1px solid rgba(255,255,255,.68); border-radius:22px; overflow:hidden; box-shadow:0 22px 70px rgba(28,48,82,.18); background:rgba(248,250,252,.62); backdrop-filter:blur(18px); -webkit-backdrop-filter:blur(18px); }
    body > [data-schoolpay-shell="true"] > div:last-child { background:rgba(248,250,252,.58)!important; backdrop-filter:blur(16px); -webkit-backdrop-filter:blur(16px); }
    body > [data-schoolpay-shell="true"] main { background:rgba(248,250,252,.48)!important; }
    button, [role="button"], a[class*="bg-"] { transition:transform .16s ease, box-shadow .16s ease, background-color .16s ease, border-color .16s ease, color .16s ease, opacity .16s ease; }
    button:not(:disabled):active, [role="button"]:active { transform:translateY(1px) scale(.985); }
    button:not(:disabled):hover { filter:brightness(.985); }
    button:disabled { cursor:not-allowed; opacity:.58; }
    a[class*="bg-"]:hover { transform:translateY(-1px); box-shadow:0 5px 14px rgba(15,23,42,.10); }
    :focus-visible { outline:3px solid rgba(37,99,235,.45); outline-offset:2px; }
    @media (max-width: 767px) {
      body > [data-schoolpay-shell="true"] { margin:16px; min-height:calc(100vh - 32px); border-radius:16px; }
    }
  `;
  document.head.append(visualStyle);
  const appShell = document.body.firstElementChild;
  if (appShell && appShell.classList.contains('min-h-[1024px]')) appShell.dataset.schoolpayShell = 'true';
  // Keep clock live on pages that provide the clock element.
  const updateClock=()=>{ const el=$('#live-clock'); if(el){ const d=new Date(); el.textContent=[d.getHours(),d.getMinutes(),d.getSeconds()].map(x=>String(x).padStart(2,'0')).join(':'); } };
  updateClock(); setInterval(updateClock,1000);
  // Persist language selection and synchronize active styling.
  const originalSetLang=window.setLang;
  window.setLang=function(lang){ storage.set('language',lang); if(typeof originalSetLang==='function') originalSetLang(lang); toast(lang==='cyrl'?'Интерфейс тили танланди':'Interfeys tili tanlandi'); };
  const savedLanguage=storage.get('language','uz');
  if(typeof originalSetLang==='function') originalSetLang(savedLanguage);
  // Restore theme preference.
  const theme=storage.get('theme','light'); if(theme==='dark') document.documentElement.classList.add('dark');
  // Data mutations are handled by the Supabase-backed page modules, never browser-only preview handlers.
  // Pricing is handled by pricing.js and saved to Supabase; never shadow it with local demo storage.
  // Theme buttons and visible tabs.
  $$('button[onclick*="classList.add(' + "'dark'" + ')"]').forEach(b=>b.addEventListener('click',()=>{document.documentElement.classList.add('dark');storage.set('theme','dark');}));
  $$('button[onclick*="classList.remove(' + "'dark'" + ')"]').forEach(b=>b.addEventListener('click',()=>{document.documentElement.classList.remove('dark');storage.set('theme','light');}));
  // Persist the settings that are currently supported by this browser-only preferences panel.
  const settingsButton=$('#save-settings');
  if(settingsButton){
    const sound=$('#setting-payment-sound'), reminder=$('#setting-billing-reminder');
    const prefs=storage.get('preferences',{});
    if(sound) sound.checked=prefs.paymentSound!==false;
    if(reminder) reminder.checked=prefs.billingReminder!==false;
    settingsButton.addEventListener('click',()=>{
      storage.set('preferences',{paymentSound:!!sound?.checked,billingReminder:!!reminder?.checked,theme:document.documentElement.classList.contains('dark')?'dark':'light'});
      toast('Ko‘rinish va bildirishnoma sozlamalari ushbu brauzerda saqlandi.','success');
    });
  }
  // Make CSV import input previewable if present.
  $$('input[type="file"]').forEach(input=>input.addEventListener('change',()=>{const f=input.files?.[0];if(f)toast('Fayl tanlandi: '+f.name+'. Importni server/backend bilan yakunlash kerak.');}));
  // Mark all demo data clearly in browser console and footer notice.
  if(!$('#schoolpay-preview-notice')){const n=document.createElement('div');n.id='schoolpay-preview-notice';n.textContent='SchoolPay sinov rejimi · Asosiy bo‘limlar Supabase’ga ulanmoqda. Yakuniy tekshiruv tugamaguncha haqiqiy o‘quvchi ma’lumotlarini kiritmang.';n.style.cssText='position:fixed;left:0;right:0;bottom:0;z-index:9998;background:#fff7ed;color:#9a3412;border-top:1px solid #fed7aa;text-align:center;padding:6px 10px;font:600 11px/1.35 system-ui';document.body.append(n);document.body.style.paddingBottom='30px';}
})();
