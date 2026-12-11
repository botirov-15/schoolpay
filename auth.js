import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from './supabase-config.js';

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});
window.schoolpaySupabase = supabase;

const path = window.location.pathname;
const isLoginPage = /\/login(?:\/|\/index\.html)?$/.test(path);
const dashboardPath = path.includes('/schoolpay/') ? '../dashboard/index.html' : '/dashboard/';
const loginPath = path.includes('/schoolpay/') ? '../login/index.html' : '/login/';

async function getAuthorizedUser() {
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) { window.schoolpayCurrentUser=null;window.schoolpayCurrentAdmin=null;window.schoolpayCurrentUserId=null;return { user: null, error: userError }; }
  const { data: admin, error } = await supabase
    .from('admin_users')
    .select('user_id, display_name, is_active')
    .eq('user_id', user.id)
    .eq('is_active', true)
    .maybeSingle();
  if (error || !admin) {
    window.schoolpayCurrentUser=null;window.schoolpayCurrentAdmin=null;window.schoolpayCurrentUserId=null;
    await supabase.auth.signOut();
    return { user: null, error: error || new Error('Bu akkauntga SchoolPay ruxsati berilmagan.') };
  }
  window.schoolpayCurrentUser=user;window.schoolpayCurrentAdmin=admin;window.schoolpayCurrentUserId=user.id;
  return { user, admin };
}

function showLoginMessage(message, success = false) {
  const errorBox = document.getElementById('login-error');
  const successBox = document.getElementById('login-success');
  if (errorBox) {
    errorBox.classList.toggle('hidden', success);
    const span = errorBox.querySelectorAll('span')[1] || errorBox.querySelector('span');
    if (span) span.textContent = message;
  }
  if (successBox) {
    successBox.classList.toggle('hidden', !success);
    const span = successBox.querySelectorAll('span')[1] || successBox.querySelector('span');
    if (span && success) span.textContent = message;
  }
}

window.handleLogin = async function (event) {
  event.preventDefault();
  const email = document.getElementById('username')?.value.trim().toLowerCase();
  const password = document.getElementById('password')?.value;
  const submit = event.submitter || document.querySelector('form button[type="submit"]');
  if (!email || !password) return showLoginMessage('Email va parolni kiriting.');
  if (submit) { submit.disabled = true; submit.textContent = 'Tekshirilmoqda...'; }
  try {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    const { user, error: authError } = await getAuthorizedUser();
    if (!user) throw authError || new Error('Administrator ruxsati topilmadi.');
    showLoginMessage('Muvaffaqiyatli kirdingiz. Dashboard ochilmoqda...', true);
    window.location.replace(dashboardPath);
  } catch (error) {
    await supabase.auth.signOut();
    showLoginMessage(error?.message || 'Kirish amalga oshmadi. Email va parolni tekshiring.');
  } finally {
    if (submit) { submit.disabled = false; submit.textContent = 'Sign In to SchoolPay'; }
  }
};

window.schoolpaySignOut = async function () {
  await supabase.auth.signOut();
  window.location.replace(loginPath);
};

// Resolve authentication before page-specific modules query protected data.
window.schoolpayAuthReady=(async()=>{
  if (!isLoginPage) {
    document.documentElement.style.visibility = 'hidden';
    const { user } = await getAuthorizedUser();
    if (!user) {
      window.location.replace(loginPath);
      return false;
    }
    document.documentElement.style.visibility = '';
    document.addEventListener('click', (event) => {
      const control = event.target.closest('a,button');
      if (control && /sign\\s*out|logout/i.test(control.textContent || '')) {
        event.preventDefault();
        window.schoolpaySignOut();
      }
    }, true);
    return true;
  }
  const { user } = await getAuthorizedUser();
  if (user) window.location.replace(dashboardPath);
  return !user;
})();
await window.schoolpayAuthReady;
