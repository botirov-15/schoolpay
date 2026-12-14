(() => {
  const URL = 'https://ijqjlcweqneqaifnicdz.supabase.co';
  const KEY = 'sb_publishable_DMn_YbAonBAyhoA_vH9yXQ_mP9KGaqt';
  const client = window.supabase.createClient(URL, KEY, {
    auth: { persistSession: true, storage: window.sessionStorage, autoRefreshToken: true, detectSessionInUrl: true }
  });
  const themeStyle = document.createElement('style');
  themeStyle.textContent = `
    html.dark body { background-color:#0B1120 !important; color:#E2E8F0 !important; }
    html.dark .bg-white, html.dark .bg-light-background, html.dark .bg-light-surface-container-lowest { background-color:#0F172A !important; }
    html.dark .bg-slate-50, html.dark .bg-light-surface-container-low { background-color:#1E293B !important; }
    html.dark .text-slate-900, html.dark .text-light-on-surface, html.dark .text-light-on-background { color:#F1F5F9 !important; }
    html.dark .text-slate-700, html.dark .text-slate-600, html.dark .text-slate-500, html.dark .text-light-on-surface-variant { color:#CBD5E1 !important; }
    html.dark .border, html.dark .border-slate-200, html.dark .border-light-outline-variant { border-color:#334155 !important; }
    html.dark input, html.dark select, html.dark textarea { background-color:#0F172A !important; color:#F1F5F9 !important; border-color:#475569 !important; }
  `;
  document.head.appendChild(themeStyle);
  const loginPath = '../administrator_login/code.html';
  const escape = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  async function requireAdmin() {
    const { data: { session }, error: sessionError } = await client.auth.getSession();
    if (sessionError || !session) { window.location.replace(loginPath); return null; }
    const { data: admin, error } = await client.from('admin_users').select('user_id,is_active').eq('user_id', session.user.id).maybeSingle();
    if (error || !admin || admin.is_active !== true) {
      await client.auth.signOut();
      window.location.replace(loginPath);
      return null;
    }
    try {
      const { data: settings } = await client.from('admin_settings').select('theme').eq('user_id', session.user.id).maybeSingle();
      if (settings?.theme) document.documentElement.classList.toggle('dark', settings.theme === 'dark');
    } catch (_) {}
    return { client, user: session.user };
  }
  async function signOut() {
    await client.auth.signOut();
    window.location.replace(loginPath);
  }
  async function login(email, password) {
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;
    const { data: admin, error: adminError } = await client.from('admin_users').select('user_id,is_active').eq('user_id', data.user.id).maybeSingle();
    if (adminError || !admin || admin.is_active !== true) {
      await client.auth.signOut();
      throw new Error('Bu hisobga administrator ruxsati berilmagan.');
    }
    return data;
  }
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href*="administrator_login"]');
    if (link && !link.dataset.noLogout) {
      event.preventDefault();
      signOut();
    }
  });
  window.SchoolPay = { client, requireAdmin, signOut, login, escape };
})();