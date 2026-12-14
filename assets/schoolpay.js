(() => {
  const URL = 'https://ijqjlcweqneqaifnicdz.supabase.co';
  const KEY = 'sb_publishable_DMn_YbAonBAyhoA_vH9yXQ_mP9KGaqt';
  const client = window.supabase.createClient(URL, KEY, {
    auth: { persistSession: true, storage: window.sessionStorage, autoRefreshToken: true, detectSessionInUrl: true }
  });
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