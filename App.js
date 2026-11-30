/* Crumb Rise - skrip bersama semua halaman: tampilan umum, keranjang, login */
const CR = (() => {
  const $ = (s, r = document) => r.querySelector(s);
  const rp = n => 'Rp ' + Number(n).toLocaleString('id-ID');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const WA = '628112952910';
  const S = { products: [], user: null, cart: {} };
  try { S.cart = JSON.parse(localStorage.getItem('cr_cart')) || {}; } catch (e) {}
  let mode = 'login', afterAuth = null;

  /* ---------- Komunikasi dengan PHP ---------- */
  async function api(path, data) {
    let r;
    try {
      r = await fetch('api/' + path, data ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) } : {});
    } catch (e) {
      throw new Error('Tidak bisa terhubung ke server. Buka web lewat alamat server PHP (misalnya http://localhost:8000), bukan dengan klik dua kali file HTML.');
    }
    const j = await r.json().catch(() => null);
    if (!j) throw new Error('Server PHP belum aktif atau sedang ada kesalahan.');
    if (!r.ok) throw new Error(j.error || 'Terjadi kesalahan, coba lagi.');
    return j;
  }

  /* ---------- Pesan singkat ---------- */
  function toast(msg, type = '') {
    const t = document.createElement('div');
    t.className = 'toast ' + type;
    t.setAttribute('role', 'status');
    t.textContent = msg;
    $('#cr-toasts').append(t);
    setTimeout(() => t.remove(), 3200);
  }

  /* ---------- Keranjang ---------- */
  const qty = id => S.cart[id] || 0;
  const items = () => Object.entries(S.cart).map(([id, q]) => ({ ...S.products.find(p => p.id === id), qty: q })).filter(i => i.name);
  const total = () => items().reduce((a, i) => a + i.price * i.qty, 0);
  const setQty = (id, n) => { n <= 0 ? delete S.cart[id] : (S.cart[id] = Math.min(n, 50)); save(); };
  const clear = () => { S.cart = {}; save(); };

  const stepper = id => qty(id)
    ? `<div class="stepper"><button data-act="dec" data-id="${id}" aria-label="Kurangi">−</button><b aria-live="polite">${qty(id)}</b><button data-act="inc" data-id="${id}" aria-label="Tambah">+</button></div>`
    : `<button class="btn btn-primary" data-act="inc" data-id="${id}">Tambah</button>`;

  function save() {
    try { localStorage.setItem('cr_cart', JSON.stringify(S.cart)); } catch (e) {}
    const f = document.activeElement;
    const keep = f && f.dataset && f.dataset.id ? [f.dataset.act, f.dataset.id] : null;
    document.querySelectorAll('[data-stepper]').forEach(el => { el.innerHTML = stepper(el.dataset.stepper); });
    renderCart();
    document.dispatchEvent(new Event('cart'));
    if (keep) (document.querySelector(`[data-act="${keep[0]}"][data-id="${keep[1]}"]`) || document.querySelector(`[data-act="inc"][data-id="${keep[1]}"]`))?.focus();
  }

  const card = p => `<article class="card">
    <div class="thumb"><span class="emoji" aria-hidden="true">${p.emoji}</span>${p.img ? `<img src="${esc(p.img)}" alt="${esc(p.name)}" loading="lazy" onerror="this.remove()">` : ''}
      <span class="absolute top-3 left-3 bg-white/90 rounded-full px-3 py-1 text-xs font-extrabold text-orange-700">${esc(p.tag)}</span></div>
    <div class="p-4 flex flex-col gap-2 flex-1">
      <h3 class="font-display text-xl font-bold leading-tight">${esc(p.name)}</h3>
      <p class="text-sm text-stone-600 flex-1">${esc(p.descr)}</p>
      <div class="flex items-center justify-between pt-2"><b class="text-lg">${rp(p.price)}</b><span data-stepper="${p.id}">${stepper(p.id)}</span></div>
    </div></article>`;

  /* ---------- Tampilan bersama ---------- */
  function mount() {
    const here = location.pathname.split('/').pop() || 'index.html';
    const nav = [['index.html', 'Beranda'], ['menu.html', 'Menu'], ['index.html#cara', 'Cara pesan'], ['index.html#kontak', 'Lokasi & kontak']]
      .map(([h, t]) => `<a href="${h}" class="font-bold pb-0.5 ${h === here ? 'text-orange-600 border-b-2 border-orange-500' : 'text-stone-600 hover:text-orange-600'}">${t}</a>`).join('');

    $('#cr-header').innerHTML = `<header class="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-amber-100">
      <div class="max-w-6xl mx-auto px-4 py-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <a href="index.html" class="flex items-center gap-2 font-display text-2xl font-bold text-stone-900"><span class="w-10 h-10 rounded-full bg-yellow-400 border-2 border-orange-500 grid place-items-center text-xl">🍪</span>Crumb<span class="text-orange-500">Rise</span></a>
        <nav class="order-last w-full sm:w-auto sm:order-none flex gap-5 text-sm sm:text-base overflow-x-auto">${nav}</nav>
        <div class="flex items-center gap-2">
          <button id="cr-user" class="btn btn-ghost"></button>
          <button id="cr-cartbtn" class="btn btn-primary" aria-label="Buka keranjang">🛒 <span class="hidden sm:inline">Keranjang</span> <span id="cr-count" class="bg-white text-orange-600 rounded-full min-w-6 h-6 px-1.5 text-sm grid place-items-center hidden">0</span></button>
        </div>
      </div></header>`;

    if ($('#cr-footer')) $('#cr-footer').innerHTML = `<footer id="kontak" class="mt-16 bg-stone-900 text-stone-200 pb-24 sm:pb-0">
      <div class="max-w-6xl mx-auto px-4 py-10 grid gap-8 sm:grid-cols-3">
        <div><p class="font-display text-2xl font-bold text-white">Crumb<span class="text-orange-400">Rise</span></p><p class="mt-2 text-sm text-stone-400">Cookies dan roti segar dari Mataram, Nusa Tenggara Barat.</p></div>
        <div><h3 class="font-bold text-white mb-2">Butuh bantuan?</h3><ul class="space-y-1.5 text-sm">
          <li><a href="https://wa.me/${WA}" class="hover:text-orange-300">💬 WhatsApp +62 811-2952-910</a></li>
          <li><a href="tel:02744435707" class="hover:text-orange-300">📞 (0274) 4435707</a></li><li>🕕 Setiap hari, 06.00–21.30</li></ul></div>
        <div><h3 class="font-bold text-white mb-2">Toko kami</h3><p class="text-sm">Mataram<br>Nusa Tenggara Barat</p></div>
      </div><p class="text-center text-xs text-stone-500 pb-6">© 2026 Crumb Rise Store. Terima kasih sudah jadi pelanggan setia.</p></footer>`;

    document.body.insertAdjacentHTML('beforeend', `
      <div id="cr-toasts" aria-live="polite"></div>
      <a id="cr-bar" href="checkout.html" class="hidden sm:!hidden fixed bottom-3 inset-x-3 z-40 btn btn-primary justify-between shadow-xl"><span id="cr-barn"></span><span id="cr-bart"></span></a>
      <div id="cr-cart" class="fixed inset-0 z-50 hidden" role="dialog" aria-modal="true" aria-label="Keranjang">
        <div id="cr-ov" class="absolute inset-0 bg-black/50"></div>
        <aside class="slide absolute right-0 top-0 h-full w-full max-w-md bg-white flex flex-col">
          <div class="flex items-center justify-between p-4 border-b border-amber-100"><h2 class="font-display text-2xl font-bold">Keranjangmu</h2><button id="cr-cclose" class="btn btn-ghost" aria-label="Tutup keranjang">✕</button></div>
          <ul id="cr-list" class="flex-1 overflow-y-auto px-4"></ul>
          <div id="cr-go" class="p-4 border-t border-amber-100 grid gap-3"><p class="flex justify-between font-extrabold text-lg">Total <span id="cr-total"></span></p><a href="checkout.html" class="btn btn-primary">Lanjut ke pemesanan</a></div>
        </aside></div>
      <dialog id="cr-auth" class="rounded-2xl p-0 w-[92vw] max-w-sm backdrop:bg-black/50">
        <form id="cr-authform" class="p-6 grid gap-4">
          <div class="flex justify-between items-start gap-3"><div><h2 id="cr-atitle" class="font-display text-2xl font-bold"></h2><p id="cr-asub" class="text-sm text-stone-500"></p></div><button type="button" id="cr-aclose" class="btn btn-ghost" aria-label="Tutup">✕</button></div>
          <label id="cr-namewrap" class="field-l hidden">Nama<input name="name" class="field" autocomplete="name" placeholder="Contoh: Sari"></label>
          <label class="field-l">No. WhatsApp<input name="phone" class="field" type="tel" inputmode="tel" autocomplete="tel" placeholder="0812 3456 7890" required></label>
          <label class="field-l">Password<input name="password" class="field" type="password" autocomplete="current-password" placeholder="Minimal 6 karakter" required></label>
          <p id="cr-aerr" class="text-sm font-bold text-red-600 hidden" role="alert"></p>
          <button id="cr-asubmit" class="btn btn-primary"></button>
          <button type="button" id="cr-aswitch" class="text-sm font-bold text-orange-600 underline"></button>
        </form></dialog>`);

    $('#cr-cartbtn').onclick = () => toggleCart(true);
    $('#cr-cclose').onclick = $('#cr-ov').onclick = () => toggleCart(false);
    $('#cr-user').onclick = () => S.user ? (location.href = 'akun.html') : openAuth();
    $('#cr-aclose').onclick = () => $('#cr-auth').close();
    $('#cr-aswitch').onclick = () => setMode(mode === 'login' ? 'register' : 'login');
    $('#cr-authform').onsubmit = submitAuth;
    document.addEventListener('keydown', e => { if (e.key === 'Escape') toggleCart(false); });
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const id = b.dataset.id;
      if (b.dataset.act === 'inc') { setQty(id, qty(id) + 1); if (qty(id) === 1) toast('Masuk ke keranjang ✓'); }
      if (b.dataset.act === 'dec') setQty(id, qty(id) - 1);
    });
  }

  function toggleCart(open) { $('#cr-cart').classList.toggle('hidden', !open); if (open) $('#cr-cclose').focus(); }

  function renderCart() {
    const its = items(), n = its.reduce((a, i) => a + i.qty, 0);
    $('#cr-count').textContent = n;
    $('#cr-count').classList.toggle('hidden', !n);
    $('#cr-total').textContent = rp(total());
    $('#cr-go').classList.toggle('hidden', !n);
    $('#cr-list').innerHTML = n ? its.map(i => `<li class="flex items-center gap-3 py-3 border-b border-amber-100">
        <span class="text-3xl" aria-hidden="true">${i.emoji}</span>
        <div class="flex-1 min-w-0"><p class="font-bold leading-tight">${esc(i.name)}</p><p class="text-sm font-bold text-orange-600">${rp(i.price * i.qty)}</p></div>${stepper(i.id)}</li>`).join('')
      : `<li class="text-center py-12 text-stone-500"><p class="text-5xl mb-3">🧺</p><p class="font-bold">Keranjang masih kosong</p><p class="text-sm mb-4">Pilih cookies favoritmu dulu, ya.</p><a href="menu.html" class="btn btn-primary">Lihat menu</a></li>`;
    const bar = $('#cr-bar');
    bar.classList.toggle('hidden', !n || location.pathname.includes('checkout'));
    $('#cr-barn').textContent = `🛒 ${n} item`;
    $('#cr-bart').textContent = `${rp(total())} · Pesan sekarang`;
  }

  /* ---------- Masuk / daftar ---------- */
  function renderUser() {
    $('#cr-user').textContent = S.user ? '👤 ' + S.user.name.split(' ')[0] : '👤 Masuk';
  }
  function setMode(m) {
    mode = m;
    const reg = m === 'register';
    $('#cr-atitle').textContent = reg ? 'Buat akun' : 'Masuk';
    $('#cr-asub').textContent = reg ? 'Cukup 1 menit. Pakai nomor WhatsApp-mu.' : 'Pakai nomor WhatsApp dan password.';
    $('#cr-namewrap').classList.toggle('hidden', !reg);
    $('#cr-asubmit').textContent = reg ? 'Daftar & lanjut' : 'Masuk';
    $('#cr-aswitch').textContent = reg ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Daftar';
    $('#cr-aerr').classList.add('hidden');
  }
  function openAuth(cb, m = 'login') { afterAuth = cb || null; setMode(m); $('#cr-auth').showModal(); }
  async function submitAuth(e) {
    e.preventDefault();
    const btn = $('#cr-asubmit');
    btn.disabled = true;
    try {
      const r = await api('auth.php?a=' + mode, Object.fromEntries(new FormData(e.target)));
      S.user = r.user;
      $('#cr-auth').close();
      e.target.reset();
      renderUser();
      toast('Halo, ' + r.user.name.split(' ')[0] + '! 👋');
      const cb = afterAuth; afterAuth = null;
      document.dispatchEvent(new Event('auth'));
      if (cb) cb();
    } catch (err) {
      $('#cr-aerr').textContent = err.message;
      $('#cr-aerr').classList.remove('hidden');
    } finally { btn.disabled = false; }
  }
  async function logout() {
    await api('auth.php?a=logout', {});
    S.user = null;
    renderUser();
    document.dispatchEvent(new Event('auth'));
    toast('Kamu sudah keluar.');
  }

  /* ---------- Mulai ---------- */
  async function init() {
    mount();
    try {
      const [p, m] = await Promise.all([api('products.php'), api('auth.php?a=me')]);
      S.products = p.products;
      S.user = m.user;
    } catch (e) { toast(e.message, 'err'); }
    renderUser();
    renderCart();
  }

  return { init, api, rp, esc, WA, S, items, total, qty, stepper, card, clear, openAuth, logout, toast };
})();