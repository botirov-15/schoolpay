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
    body { min-height:100vh; background-color:#eaf0fa; background-image:linear-gradient(rgba(234,240,250,.68),rgba(234,240,250,.68)),url('/assets/telegram-wallpaper.svg'); background-size:auto,320px 320px; background-repeat:repeat; background-attachment:fixed; }
    body > [data-schoolpay-shell="true"] { margin:30px; min-height:calc(100vh - 60px); border:1px solid rgba(255,255,255,.68); border-radius:22px; overflow:hidden; box-shadow:0 22px 70px rgba(28,48,82,.18); background:rgba(248,250,252,.40); backdrop-filter:blur(22px); -webkit-backdrop-filter:blur(22px); }
    /* Glassmorphism panels across the main workspace; keep the navigation solid for contrast. */
    body > [data-schoolpay-shell="true"] main .bg-light-surface-container-lowest,
    body > [data-schoolpay-shell="true"] main .bg-white,
    body > [data-schoolpay-shell="true"] main .bg-light-surface-bright,
    body > [data-schoolpay-shell="true"] main .bg-light-surface-container-low {
      background:rgba(255,255,255,.48)!important;
      border-color:rgba(255,255,255,.68)!important;
      box-shadow:0 12px 32px rgba(31,55,90,.08),inset 0 1px 0 rgba(255,255,255,.5);
      backdrop-filter:blur(18px);
      -webkit-backdrop-filter:blur(18px);
    }
    body > [data-schoolpay-shell="true"] > div:last-child { background:rgba(248,250,252,.40)!important; backdrop-filter:blur(18px); -webkit-backdrop-filter:blur(18px); }
    body > [data-schoolpay-shell="true"] main { background:rgba(248,250,252,.38)!important; }
    button, [role="button"], a[class*="bg-"] { transition:transform .16s ease, box-shadow .16s ease, background-color .16s ease, border-color .16s ease, color .16s ease, opacity .16s ease; }
    button:not(:disabled):active, [role="button"]:active { transform:translateY(1px) scale(.985); }
    button:not(:disabled):hover { filter:brightness(.985); }
    button:disabled { cursor:not-allowed; opacity:.58; }
    a[class*="bg-"]:hover { transform:translateY(-1px); box-shadow:0 5px 14px rgba(15,23,42,.10); }
    :focus-visible { outline:3px solid rgba(37,99,235,.45); outline-offset:2px; }
    .dark body { background-color:#080f1e!important; background-image:radial-gradient(circle at 15% 10%,rgba(37,99,235,.12),transparent 32%),radial-gradient(circle at 85% 80%,rgba(14,116,144,.10),transparent 34%)!important; color:#e5e7eb!important; }
    .dark body > [data-schoolpay-shell="true"] { background:rgba(15,23,42,.40)!important; border-color:rgba(148,163,184,.34)!important; box-shadow:0 24px 80px rgba(0,0,0,.42),inset 0 1px 0 rgba(255,255,255,.08)!important; }
    .dark body > [data-schoolpay-shell="true"] main .bg-light-surface-container-lowest,
    .dark body > [data-schoolpay-shell="true"] main .bg-white,
    .dark body > [data-schoolpay-shell="true"] main .bg-light-surface-bright,
    .dark body > [data-schoolpay-shell="true"] main .bg-light-surface-container-low {
      background:rgba(17,28,46,.52)!important;
      border-color:rgba(148,163,184,.24)!important;
      box-shadow:0 14px 36px rgba(0,0,0,.18),inset 0 1px 0 rgba(255,255,255,.04);
    }
    .dark body > [data-schoolpay-shell="true"] > div:last-child,.dark body > [data-schoolpay-shell="true"] main { background:rgba(15,23,42,.38)!important; }
    .dark .bg-light-background { background-color:#0b1220!important; }
    .dark .bg-light-surface-container-lowest { background-color:#111c2e!important; }
    .dark .bg-light-surface-container-low { background-color:#1b2940!important; }
    .dark .bg-light-surface-container { background-color:#24334a!important; }
    .dark .text-light-on-surface,.dark .text-light-on-background { color:#e5edf8!important; }
    .dark .text-light-on-surface-variant { color:#a9b8cc!important; }
    .dark .text-light-primary-container,.dark .text-light-primary { color:#9dbbff!important; }
    .dark .border-light-outline-variant,.dark .border-light-outline { border-color:#40516b!important; }
    .dark input:not([type=checkbox]):not([type=radio]),.dark select,.dark textarea { background-color:#111c2e!important; color:#e5edf8!important; border-color:#40516b!important; color-scheme:dark; }
    .dark input::placeholder,.dark textarea::placeholder { color:#8293aa!important; }
    .dark table thead,.dark .bg-light-surface-container-low { background-color:#1b2940!important; }
    .dark dialog { background-color:#111c2e!important; color:#e5edf8!important; border-color:#40516b!important; }
    .dark .bg-white { background-color:#111c2e!important; }
    .dark .text-slate-500,.dark .text-slate-600 { color:#a9b8cc!important; }
    .dark .border-slate-200,.dark .border-slate-300 { border-color:#40516b!important; }
    .dark .bg-success-container { background:#14532d!important; }
    .dark .text-on-success-container { color:#bbf7d0!important; }
    .dark .bg-warning-container { background:#78350f!important; }
    .dark .text-on-warning-container { color:#fde68a!important; }
    .dark .bg-light-error-container { background:#7f1d1d!important; }
    .dark .text-light-on-error-container { color:#fecaca!important; }
    .dark .bg-light-secondary-container { background:#273858!important; }
    .dark .text-light-on-secondary-container { color:#dbeafe!important; }
    .dark .bg-light-primary-container { background:#1d4ed8!important; }
    .dark .text-light-on-primary-container { color:#fff!important; }
    .dark .text-success { color:#86efac!important; }
    .dark .text-warning { color:#fcd34d!important; }
    .dark .text-light-error { color:#fca5a5!important; }

    /* Global theme tokens: pages without Tailwind dark: classes must still switch. */
    html.dark { color-scheme:dark; }
    html.dark body {
      background-color:#080f1e!important;
      background-image:radial-gradient(circle at 15% 10%,rgba(37,99,235,.12),transparent 32%),radial-gradient(circle at 85% 80%,rgba(14,116,144,.10),transparent 34%)!important;
      color:#e5edf8!important;
    }
    .dark [class*="bg-light-background"] { background-color:#0b1220!important; }
    .dark [class*="bg-light-surface-container-lowest"] { background-color:#111c2e!important; }
    .dark [class*="bg-light-surface-container-low"] { background-color:#1b2940!important; }
    .dark [class*="bg-light-surface-container-highest"],
    .dark [class*="bg-light-surface-container-high"] { background-color:#334155!important; }
    .dark [class*="bg-light-surface-container"] { background-color:#24334a!important; }
    .dark [class*="bg-light-surface-bright"],
    .dark [class*="bg-light-surface-variant"],
    .dark [class*="bg-light-surface-dim"],
    .dark [class~="bg-white"],
    .dark [class~="bg-slate-50"],
    .dark [class~="bg-gray-50"],
    .dark [class~="bg-gray-100"] { background-color:#111c2e!important; }
    .dark [class*="text-light-on-background"],
    .dark [class*="text-light-on-surface"] { color:#e5edf8!important; }
    .dark [class*="text-light-on-surface-variant"] { color:#a9b8cc!important; }
    .dark [class*="text-light-primary"]:not([class*="container"]) { color:#9dbbff!important; }
    .dark [class*="text-light-on-primary-container"],
    .dark [class*="text-light-on-secondary-container"] { color:#fff!important; }
    .dark [class*="border-light-outline"] { border-color:#40516b!important; }
    .dark [class~="border-slate-100"],
    .dark [class~="border-slate-200"],
    .dark [class~="border-slate-300"],
    .dark [class~="border-gray-100"],
    .dark [class~="border-gray-200"] { border-color:#334155!important; }
    .dark [class~="text-slate-900"],
    .dark [class~="text-slate-800"],
    .dark [class~="text-slate-700"],
    .dark [class~="text-gray-900"],
    .dark [class~="text-gray-800"],
    .dark [class~="text-gray-700"] { color:#e5edf8!important; }
    .dark [class~="text-slate-600"],
    .dark [class~="text-slate-500"],
    .dark [class~="text-gray-600"],
    .dark [class~="text-gray-500"] { color:#a9b8cc!important; }
    .dark input:not([type="checkbox"]):not([type="radio"]),
    .dark select,
    .dark textarea { background-color:#111c2e!important;color:#e5edf8!important;border-color:#40516b!important;color-scheme:dark; }
    .dark input::placeholder,.dark textarea::placeholder { color:#8293aa!important; }
    .dark table thead { background-color:#1b2940!important;color:#e5edf8!important; }
    .dark table tbody tr { border-color:#334155!important; }
    .dark table tbody tr:hover { background-color:rgba(51,65,85,.28)!important; }
    .dark dialog,
    .dark [role="dialog"] { background-color:#111c2e!important;color:#e5edf8!important;border-color:#40516b!important; }
    .dark .bg-light-primary-container { background-color:#1d4ed8!important; }
    .dark .bg-light-error-container { background-color:#7f1d1d!important; }
    .dark .bg-light-secondary-container { background-color:#273858!important; }
    .dark .bg-success-container { background-color:#14532d!important; }
    .dark .bg-warning-container { background-color:#78350f!important; }
    @media (max-width: 767px) {
      body > [data-schoolpay-shell="true"] { margin:16px; min-height:calc(100vh - 32px); border-radius:16px; }
    }
  `;
  document.head.append(visualStyle);
  // The mobile backdrop is the first body child; select the actual application wrapper.
  const appShell = [...document.body.children].find(el => el.classList.contains('min-h-[1024px]'));
  if (appShell) appShell.dataset.schoolpayShell = 'true';
  // Keep clock live on pages that provide the clock element.
  const updateClock=()=>{ const el=$('#live-clock'); if(el){ const d=new Date(); el.textContent=[d.getHours(),d.getMinutes(),d.getSeconds()].map(x=>String(x).padStart(2,'0')).join(':'); } };
  updateClock(); setInterval(updateClock,1000);
  // Persist language selection and synchronize active styling.
  const originalSetLang=window.setLang;
  window.setLang=function(lang){ storage.set('language',lang); if(typeof originalSetLang==='function') originalSetLang(lang); toast(lang==='cyrl'?'Интерфейс тили танланди':'Interfeys tili tanlandi'); };
  const savedLanguage=storage.get('language','uz');
  if(typeof originalSetLang==='function') originalSetLang(savedLanguage);
  // Apply and persist theme consistently across every screen.
  const themeButtons=$$('button[onclick*="classList.add"],button[onclick*="classList.remove"]');
  const applyTheme=(theme)=>{
    document.documentElement.classList.toggle('dark',theme==='dark');
    document.documentElement.dataset.theme=theme;
    document.documentElement.style.colorScheme=theme==='dark'?'dark':'light';
    storage.set('theme',theme);
    themeButtons.forEach(b=>{
      const selected=(theme==='dark'&&b.getAttribute('onclick')?.includes('classList.add'))||(theme==='light'&&b.getAttribute('onclick')?.includes('classList.remove'));
      b.setAttribute('aria-pressed',String(selected));
      b.style.background=selected?(theme==='dark'?'#1d4ed8':'#1d4ed8'):'transparent';
      b.style.color=selected?'#fff':'';
      b.style.borderColor=selected?'#1d4ed8':'';
      b.style.boxShadow=selected?'0 0 0 2px rgba(59,130,246,.18)':'none';
    });
  };
  applyTheme(storage.get('theme','light'));
  themeButtons.forEach(b=>b.addEventListener('click',()=>applyTheme(b.getAttribute('onclick')?.includes('classList.add')?'dark':'light')));
  window.schoolpayApplyTheme=applyTheme;
  // Lightweight optional ambient audio; playback starts only after an explicit user action.
  let audioContext=null,musicNodes=[];
  const getAudio=()=>{const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;if(!audioContext)audioContext=new C();if(audioContext.state==='suspended')audioContext.resume();return audioContext;};
  const clickTone=()=>{
    try{const prefs=storage.get('preferences',{});if(prefs.buttonSound===false)return;const ctx=getAudio();if(!ctx)return;const o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.setValueAtTime(660,ctx.currentTime);o.frequency.exponentialRampToValueAtTime(880,ctx.currentTime+.055);g.gain.setValueAtTime(.0001,ctx.currentTime);g.gain.exponentialRampToValueAtTime(.025,ctx.currentTime+.012);g.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+.11);o.connect(g);g.connect(ctx.destination);o.start();o.stop(ctx.currentTime+.12);}catch(e){console.debug('UI sound unavailable',e);}
  };
  const stopMusic=()=>{musicNodes.forEach(n=>{try{n.stop?.();n.disconnect?.();}catch{}});musicNodes=[];};
  const startMusic=()=>{
    try{const ctx=getAudio();if(!ctx||musicNodes.length)return;const master=ctx.createGain();master.gain.value=.012;master.connect(ctx.destination);musicNodes.push(master);
      [110,164.81,220].forEach((freq,i)=>{const o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.value=freq;g.gain.value=i===0?.45:.22;o.connect(g);g.connect(master);o.start();musicNodes.push(o,g);});
      const lfo=ctx.createOscillator(),depth=ctx.createGain();lfo.frequency.value=.08;depth.gain.value=.003;lfo.connect(depth);depth.connect(master.gain);lfo.start();musicNodes.push(lfo,depth);
    }catch(e){console.debug('Ambient music unavailable',e);}
  };
  window.schoolpayAudio={setMusic:on=>{if(on)startMusic();else stopMusic();},click:clickTone};
  document.addEventListener('click',e=>{if(e.target.closest('button,[role="button"]')&&!e.target.closest('button:disabled'))clickTone();},{capture:true});
  if(storage.get('preferences',{}).backgroundMusic===true)document.addEventListener('pointerdown',()=>startMusic(),{once:true});
  // Make CSV import input previewable if present.
  $$('input[type="file"]').forEach(input=>input.addEventListener('change',()=>{const f=input.files?.[0];if(f)toast('Fayl tanlandi: '+f.name+'. Importni server/backend bilan yakunlash kerak.');}));
  // Mark all demo data clearly in browser console and footer notice.
  if(!$('#schoolpay-preview-notice')){const n=document.createElement('div');n.id='schoolpay-preview-notice';n.textContent='SchoolPay sinov rejimi · Asosiy bo‘limlar Supabase’ga ulanmoqda. Yakuniy tekshiruv tugamaguncha haqiqiy o‘quvchi ma’lumotlarini kiritmang.';n.style.cssText='position:fixed;left:0;right:0;bottom:0;z-index:9998;background:#fff7ed;color:#9a3412;border-top:1px solid #fed7aa;text-align:center;padding:6px 10px;font:600 11px/1.35 system-ui';document.body.append(n);document.body.style.paddingBottom='30px';}
})();
