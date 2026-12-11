const db=window.schoolpaySupabase;
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
const toast=(m,t='info')=>window.schoolpayToast?.(m,t)||alert(m);
(async()=>{
 if(window.schoolpayAuthReady)await window.schoolpayAuthReady;
 try{
  let user=window.schoolpayCurrentUser,admin=window.schoolpayCurrentAdmin;
  if(!user){const {data:{session},error}=await db.auth.getSession();if(error||!session?.user)throw error||new Error('Sessiya topilmadi');user=session.user;const result=await db.from('admin_users').select('user_id,display_name,is_active').eq('user_id',user.id).eq('is_active',true).maybeSingle();if(result.error||!result.data)throw result.error||new Error('Administrator ruxsati yo‘q');admin=result.data;}
  const name=(admin?.display_name||'').trim().split(/\s+/);
  const inputs=all('input');
  const first=$('input[value="Abdurasul"]'),last=$('input[value="Botirov"]'),email=$('input[type="email"]');
  if(first){first.value=name[0]||'';first.readOnly=true;}
  if(last){last.value=name.slice(1).join(' ');last.readOnly=true;}
  if(email){email.value=user.email||'';email.readOnly=true;}
 }catch(e){console.error('Settings profile:',e);}
 const prefs=(()=>{try{return JSON.parse(localStorage.getItem('schoolpay:preferences')||'{}')}catch{return {}}})();
 const sound=$('#setting-payment-sound'),reminder=$('#setting-billing-reminder'),buttonSound=$('#setting-button-sound'),backgroundMusic=$('#setting-background-music');
 if(sound)sound.checked=prefs.paymentSound!==false;
 if(reminder)reminder.checked=prefs.billingReminder!==false;
 if(buttonSound)buttonSound.checked=prefs.buttonSound!==false;
 if(backgroundMusic)backgroundMusic.checked=prefs.backgroundMusic===true;
 const theme=localStorage.getItem('schoolpay:theme')||'light';
 if(theme==='dark')document.documentElement.classList.add('dark');
 const themeButtons=all('main button[onclick*="classList.add"],main button[onclick*="classList.remove"]');
 themeButtons.forEach(b=>b.addEventListener('click',()=>{const dark=document.documentElement.classList.contains('dark');localStorage.setItem('schoolpay:theme',dark?'dark':'light');}));
 backgroundMusic?.addEventListener('change',()=>window.schoolpayAudio?.setMusic(backgroundMusic.checked));
 $('#save-settings')?.addEventListener('click',()=>{
  const preferences={paymentSound:!!sound?.checked,billingReminder:!!reminder?.checked,buttonSound:!!buttonSound?.checked,backgroundMusic:!!backgroundMusic?.checked};
  localStorage.setItem('schoolpay:preferences',JSON.stringify(preferences));
  window.schoolpayAudio?.setMusic(preferences.backgroundMusic);
  localStorage.setItem('schoolpay:theme',document.documentElement.classList.contains('dark')?'dark':'light');
  toast('Sozlamalar ushbu qurilmada saqlandi.','success');
 });
 const inviteButton=$('#admin-invite-submit'),inviteEmail=$('#admin-invite-email'),inviteStatus=$('#admin-invite-status');
 inviteButton?.addEventListener('click',async()=>{
  const email=inviteEmail?.value.trim().toLowerCase();
  if(!email)return toast('Yangi administrator emailini kiriting.','error');
  inviteButton.disabled=true;inviteButton.textContent='Yuborilmoqda…';
  if(inviteStatus)inviteStatus.textContent='Administrator ruxsati tekshirilmoqda…';
  try{
   const {data:{session},error}=await db.auth.getSession();
   if(error||!session?.access_token)throw error||new Error('Sessiya topilmadi. Qayta kiring.');
   const response=await fetch('/api/admin-invite',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token},body:JSON.stringify({email})});
   const result=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error(result.error||'Taklif yuborilmadi.');
   if(inviteStatus)inviteStatus.textContent=result.message||'Taklif yuborildi.';
   if(inviteEmail)inviteEmail.value='';
   toast(result.message||'Taklif yuborildi.','success');
  }catch(e){if(inviteStatus)inviteStatus.textContent=e.message;toast(e.message,'error');}
  finally{inviteButton.disabled=false;inviteButton.textContent='Taklif yuborish';}
 });
})();
