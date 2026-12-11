module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const supabaseUrl = process.env.SUPABASE_URL || 'https://ijqjlcweqneqaifnicdz.supabase.co';
  const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_DMn_YbAonBAyhoA_vH9yXQ_mP9KGaqt';
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) return res.status(503).json({ error: 'Administrator taklif funksiyasi hali serverda sozlanmagan. Vercel Environment Variables ichida faqat SUPABASE_SERVICE_ROLE_KEY maxfiy qiymatini qo‘shish kerak.' });
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Login sessiyasi topilmadi.' });
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'To‘g‘ri email manzil kiriting.' });
  try {
    const auth = await fetch(supabaseUrl + '/auth/v1/user', { headers: { apikey: publishableKey, Authorization: 'Bearer ' + token } });
    if (!auth.ok) return res.status(401).json({ error: 'Login sessiyasi yaroqsiz yoki muddati tugagan.' });
    const currentUser = await auth.json();
    const adminCheck = await fetch(supabaseUrl + '/rest/v1/admin_users?user_id=eq.' + encodeURIComponent(currentUser.id) + '&is_active=eq.true&select=user_id', {
      headers: { apikey: serviceKey, Authorization: 'Bearer ' + serviceKey }
    });
    if (!adminCheck.ok) return res.status(503).json({ error: 'Administrator ruxsatini tekshirib bo‘lmadi.' });
    const admins = await adminCheck.json();
    if (!admins.length) return res.status(403).json({ error: 'Faqat faol administrator yangi administrator taklif qila oladi.' });
    const invite = await fetch(supabaseUrl + '/auth/v1/invite', {
      method: 'POST',
      headers: { apikey: serviceKey, Authorization: 'Bearer ' + serviceKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, data: { invited_by: currentUser.id } })
    });
    const invited = await invite.json().catch(() => ({}));
    if (!invite.ok) return res.status(invite.status === 422 ? 409 : 400).json({ error: invited.msg || invited.message || invited.error_description || invited.error || 'Taklif yuborilmadi. Email avval ro‘yxatdan o‘tgan bo‘lishi mumkin.' });
    if (!invited.id) return res.status(502).json({ error: 'Taklif javobida foydalanuvchi ID topilmadi.' });
    const displayName = email.split('@')[0].slice(0, 100);
    const insert = await fetch(supabaseUrl + '/rest/v1/admin_users', {
      method: 'POST',
      headers: { apikey: serviceKey, Authorization: 'Bearer ' + serviceKey, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ user_id: invited.id, display_name: displayName, is_active: true })
    });
    if (!insert.ok) return res.status(502).json({ error: 'Email taklifi yuborildi, ammo administrator ruxsatini bazaga yozib bo‘lmadi. Supabase admin_users jadvalini tekshiring.' });
    return res.status(200).json({ ok: true, message: 'Taklif email orqali yuborildi. Foydalanuvchi taklifni qabul qilgach tizimga kira oladi.' });
  } catch (error) {
    return res.status(500).json({ error: 'Server xatosi: ' + (error?.message || 'Noma’lum xatolik') });
  }
};
