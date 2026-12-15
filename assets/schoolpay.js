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
  async function requireAdmin(options = {}) {
    const { data: { session }, error: sessionError } = await client.auth.getSession();
    if (sessionError || !session) { window.location.replace(loginPath); return null; }
    const { data: admin, error } = await client.from('admin_users').select('user_id,is_active').eq('user_id', session.user.id).maybeSingle();
    if (error || !admin || admin.is_active !== true) {
      await client.auth.signOut();
      window.location.replace(loginPath);
      return null;
    }
    try {
      const { data: settings, error: settingsError } = await client
        .from('admin_settings')
        .select('theme,language,preferences')
        .eq('user_id', session.user.id)
        .maybeSingle();
      if (settingsError) throw settingsError;
      if (settings) {
        const theme = settings.theme === 'dark' ? 'dark' : 'light';
        const language = settings.language === 'cyrl' ? 'cyrl' : 'uz';
        document.documentElement.classList.toggle('dark', theme === 'dark');
        document.documentElement.lang = language === 'cyrl' ? 'uz-Cyrl' : 'uz';
        window.SchoolPay = window.SchoolPay || {};
        window.SchoolPay.settings = {
          theme,
          language,
          preferences: settings.preferences && typeof settings.preferences === 'object' ? settings.preferences : {}
        };
      }
    } catch (settingsError) {
      console.warn('SchoolPay admin settings could not be loaded:', settingsError.message || settingsError);
    }

    // Starting January 2027, every billing month must have a price explicitly
    // entered for that month's 5th. Keep all app sections locked until then.
    if (!options.skipMonthlyPriceGate) {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Tashkent', year: 'numeric', month: '2-digit', day: '2-digit'
      }).formatToParts(new Date());
      const part = type => parts.find(item => item.type === type)?.value || '';
      const todayISO = part('year') + '-' + part('month') + '-' + part('day');
      const day = Number(part('day'));
      const policyStart = '2027-01-05';
      if (todayISO >= policyStart && day >= 5) {
        const requiredDate = todayISO.slice(0, 7) + '-05';
        const { data: monthlyPrice, error: priceError } = await client
          .from('meal_prices').select('id,confirmed_at').eq('effective_from', requiredDate).maybeSingle();
        const confirmedOn = monthlyPrice?.confirmed_at ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tashkent' }).format(new Date(monthlyPrice.confirmed_at)) : '';
        if (priceError || !monthlyPrice || !confirmedOn || confirmedOn < requiredDate) {
          const pricingUrl = new URL(
            '/stitch_schoolpay_financial_management_platform/meal_pricing/code.html',
            window.location.origin
          );
          pricingUrl.searchParams.set('required', requiredDate);
          if (priceError) pricingUrl.searchParams.set('reason', 'check_failed');
          window.location.replace(pricingUrl.toString());
          return null;
        }
      }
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
  let soundContext = null;
  function playSound(kind = 'button') {
    const prefs = window.SchoolPay?.settings?.preferences || {};
    const enabled = kind === 'payment' ? prefs.paymentSound !== false : prefs.buttonSound !== false;
    if (!enabled) return;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      soundContext = soundContext || new AudioContextClass();
      if (soundContext.state === 'suspended') soundContext.resume();
      const oscillator = soundContext.createOscillator();
      const gain = soundContext.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.value = kind === 'payment' ? 880 : 620;
      gain.gain.setValueAtTime(0.0001, soundContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.045, soundContext.currentTime + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, soundContext.currentTime + 0.13);
      oscillator.connect(gain);
      gain.connect(soundContext.destination);
      oscillator.start();
      oscillator.stop(soundContext.currentTime + 0.14);
    } catch (_) {}
  }
  document.addEventListener('click', event => {
    if (event.target.closest('button,[role="button"]')) playSound('button');
  });
  document.addEventListener('schoolpay:payment-saved', () => playSound('payment'));
  window.SchoolPay = { client, requireAdmin, signOut, login, escape, playSound };
})();