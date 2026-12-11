const db=window.schoolpaySupabase;
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
const toast=(m,t='info')=>window.schoolpayToast?.(m,t)||alert(m);
(async()=>{
 try{
  const {data:{user},error}=await db.auth.getUser();if(error||!user)throw error||new Error('Sessiya topilmadi');
  const {data:admin}=await db.from('admin_users').select('display_name').eq('user_id',user.id).maybeSingle();
  const name=(admin?.display_name||'').trim().split(/\s+/);
  const inputs=all('input');
  const first=$('input[value="Abdurasul"]'),last=$('input[value="Botirov"]'),email=$('input[type="email"]');
  if(first){first.value=name[0]||'';first.readOnly=true;}
  if(last){last.value=name.slice(1).join(' ');last.readOnly=true;}
  if(email){email.value=user.email||'';email.readOnly=true;}
 }catch(e){console.error('Settings profile:',e);}
 const prefs=(()=>{try{return JSON.parse(localStorage.getItem('schoolpay:preferences')||'{}')}catch{return {}}})();
 const sound=$('#setting-payment-sound'),reminder=$('#setting-billing-reminder');
 if(sound)sound.checked=prefs.paymentSound!==false;
 if(reminder)reminder.checked=prefs.billingReminder!==false;
 const theme=localStorage.getItem('schoolpay:theme')||'light';
 if(theme==='dark')document.documentElement.classList.add('dark');
 const themeButtons=$$('main button[onclick*="classList.add"],main button[onclick*="classList.remove"]');
 themeButtons.forEach(b=>b.addEventListener('click',()=>{const dark=document.documentElement.classList.contains('dark');localStorage.setItem('schoolpay:theme',dark?'dark':'light');}));
 $('#save-settings')?.addEventListener('click',()=>{
  localStorage.setItem('schoolpay:preferences',JSON.stringify({paymentSound:!!sound?.checked,billingReminder:!!reminder?.checked}));
  localStorage.setItem('schoolpay:theme',document.documentElement.classList.contains('dark')?'dark':'light');
  toast('Sozlamalar ushbu qurilmada saqlandi.','success');
 });
})();
