import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from './supabase-config.js';

const db = window.schoolpaySupabase || createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true }
});
const $ = (selector) => document.querySelector(selector);
const money = value => new Intl.NumberFormat('uz-UZ').format(Number(value) || 0) + ' UZS';
const localDate = date => [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
const dateText = value => value ? new Intl.DateTimeFormat('uz-UZ').format(new Date(String(value).slice(0,10)+'T00:00:00')) : '—';
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const toast = (message, type='info') => window.schoolpayToast?.(message, type) || alert(message);

async function getAdmin() {
  if (window.schoolpayAuthReady) await window.schoolpayAuthReady;
  if (window.schoolpayCurrentUser && window.schoolpayCurrentAdmin) return {user:window.schoolpayCurrentUser,admin:window.schoolpayCurrentAdmin};
  const {data:{session},error:authError}=await db.auth.getSession();
  const user=session?.user;
  if(authError||!user) throw new Error('Administrator sessiyasi topilmadi. Qayta tizimga kiring.');
  const {data:admin,error}=await db.from('admin_users').select('user_id,display_name,is_active').eq('user_id',user.id).eq('is_active',true).maybeSingle();
  if(error||!admin) throw new Error('Bu akkauntda narxlarni boshqarish huquqi yo‘q.');
  window.schoolpayCurrentUser=user;window.schoolpayCurrentAdmin=admin;window.schoolpayCurrentUserId=user.id;
  return {user,admin};
}

function currentCycleStart() {
  const now=new Date();
  return new Date(now.getFullYear(),now.getMonth()-(now.getDate()<5?1:0),5);
}
async function updateEffectiveDateMinimum() {
  const input=$('#price-effective-date');
  if(!input)return;
  const cycle=currentCycleStart();
  const month=localDate(new Date(cycle.getFullYear(),cycle.getMonth(),1));
  const {data:period,error}=await db.from('billing_periods').select('id').eq('period_month',month).maybeSingle();
  if(error)throw error;
  const earliest=period?new Date(cycle.getFullYear(),cycle.getMonth()+1,5):cycle;
  const min=localDate(earliest);
  input.min=min;
  if(!input.value||input.value<min)input.value=min;
}

async function loadPrices() {
  const {data,error}=await db.from('meal_prices').select('id,amount,currency,effective_from,created_at,created_by').order('effective_from',{ascending:false});
  if(error)throw error;
  const rows=data||[];
  const today=localDate(new Date());
  const active=rows.find(row=>String(row.effective_from)<=today)||null;
  const amountEl=$('#active-meal-price'),metaEl=$('#active-meal-price-meta');
  if(amountEl)amountEl.textContent=active?money(active.amount):'Narx belgilanmagan';
  if(metaEl)metaEl.textContent=active?'Amal qilish sanasi: '+dateText(active.effective_from):'Hozirgi hisob-kitob davri uchun narx belgilanmagan.';
  const body=$('#price-history-body');
  if(body)body.innerHTML=rows.length?rows.map((row,index)=>{
    const previous=rows[index+1];
    return '<tr><td class="px-4 py-3.5 font-mono text-mono-md">'+dateText(row.effective_from)+'</td><td class="px-4 py-3.5 text-right">'+(previous?money(previous.amount):'—')+'</td><td class="px-4 py-3.5 text-right font-semibold">'+money(row.amount)+'</td><td class="px-4 py-3.5">'+escapeHtml(row.created_by===window.schoolpayCurrentUserId?'Joriy administrator':'Administrator')+'</td></tr>';
  }).join(''):'<tr><td colspan="4" class="px-4 py-6 text-center text-slate-500">Narxlar tarixi hozircha bo‘sh.</td></tr>';
  return {rows,active};
}

async function savePrice() {
  const button=$('#confirm-price-change');
  const amount=Number($('#new-price-input')?.value);
  const effective=$('#price-effective-date')?.value;
  if(!Number.isFinite(amount)||amount<=0){toast('Oylik narxni noldan katta qilib kiriting.','error');return;}
  if(!effective||!/^\d{4}-\d{2}-\d{2}$/.test(effective)){toast('Narx amal qiladigan sanani tanlang.','error');return;}
  if(Number(effective.slice(-2))!==5){toast('Hisob-kitob davri har oyning 5-kunida boshlanadi. Sanani 5-kunga belgilang.','error');return;}
  if(button){button.disabled=true;button.textContent='Saqlanmoqda…';}
  try {
    const {user}=await getAdmin();
    const periodMonth=effective.slice(0,7)+'-01';
    const {data:period,error:periodError}=await db.from('billing_periods').select('id,opens_on,closes_on').eq('period_month',periodMonth).maybeSingle();
    if(periodError)throw periodError;
    if(period)throw new Error('Bu hisob-kitob davri allaqachon ochilgan. Uning narxini orqaga qarab o‘zgartirib bo‘lmaydi. Keyingi davr uchun sanani tanlang.');
    const {data:duplicate,error:checkError}=await db.from('meal_prices').select('id').eq('effective_from',effective).maybeSingle();
    if(checkError)throw checkError;
    if(duplicate)throw new Error('Bu sana uchun narx avvaldan kiritilgan. Boshqa sanani tanlang.');
    const {error:insertError}=await db.from('meal_prices').insert({amount,currency:'UZS',effective_from:effective,created_by:user.id});
    if(insertError)throw insertError;

    let billingNote='';
    const cycle=currentCycleStart();
    const currentMonth=localDate(new Date(cycle.getFullYear(),cycle.getMonth(),1));
    if(periodMonth===currentMonth&&effective<=localDate(cycle)) {
      const {error:openError}=await db.rpc('open_monthly_billing_period',{p_period_month:periodMonth});
      if(openError)billingNote=' Narx saqlandi, ammo hisob-kitob davri avtomatik ochilmadi: '+openError.message;
    }
    $('#price-confirm-modal')?.close();
    if($('#new-price-input'))$('#new-price-input').value='';
    await loadPrices();
    await updateEffectiveDateMinimum();
    toast('Yangi narx bazaga saqlandi.'+(billingNote||' Oldingi davrlar va to‘lovlar o‘zgartirilmadi.'),billingNote?'warning':'success');
  } catch(error) {
    toast('Narx saqlanmadi: '+(error?.message||'Noma’lum xatolik'),'error');
  } finally {
    if(button){button.disabled=false;button.textContent='Tasdiqlash va saqlash';}
  }
}

(async function init(){
  try {
    const {user}=await getAdmin();
    window.schoolpayCurrentUserId=user.id;
    await loadPrices();
    await updateEffectiveDateMinimum();
  } catch(error) {
    toast('Narxlar bazadan yuklanmadi: '+error.message,'error');
    const body=$('#price-history-body');
    if(body)body.innerHTML='<tr><td colspan="4" class="p-6 text-center text-red-600">'+escapeHtml(error.message)+'</td></tr>';
  }
  $('#confirm-price-change')?.addEventListener('click',savePrice);
})();