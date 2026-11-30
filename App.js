/* Crumb Rise - katalog, keranjang, checkout, dan akun pelanggan. */
window.CR = (() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const rp = amount => 'Rp ' + Number(amount).toLocaleString('id-ID');
  const esc = value => String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));
  const S = { products: [], user: null, cart: {}, category: 'Semua', deliveryFee: 10000 };
  const WA = '6281717398587';
  let mode = 'login';
  let afterAuth = null;
  try {
    const saved = JSON.parse(localStorage.getItem('cr_cart')) || {};
    S.cart = Object.fromEntries(Object.entries(saved)
      .filter(([id, quantity]) => /^[a-z0-9_-]+$/i.test(id) && Number.isInteger(quantity) && quantity > 0)
      .map(([id, quantity]) => [id, Math.min(quantity, 50)]));
  } catch (error) {
    S.cart = {};
  }

  async function api(path, data) {
    let response;
    try {
      response = await fetch(path, data === undefined ? {} : {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
    } catch (error) {
      throw new Error('Tidak bisa terhubung ke server. Buka toko melalui server PHP, bukan dengan klik dua kali file HTML.');
    }
    const result = await response.json().catch(() => null);
    if (!result) throw new Error('Server PHP belum aktif atau memberikan respons yang tidak valid.');
    if (!response.ok) throw new Error(result.error || 'Terjadi kesalahan, silakan coba lagi.');
    return result;
  }

  function toast(message, type = '') {
    const element = document.createElement('div');
    element.className = 'toast ' + type;
    element.setAttribute('role', type === 'err' ? 'alert' : 'status');
    element.textContent = message;
    $('#cr-toasts').append(element);
    setTimeout(() => element.remove(), 4000);
  }

  const qty = id => S.cart[id] || 0;
  const items = () => Object.entries(S.cart)
    .map(([id, quantity]) => ({ ...S.products.find(product => product.id === id), qty: quantity }))
    .filter(item => item.name);
  const total = () => items().reduce((sum, item) => sum + item.price * item.qty, 0);

  function stepper(id) {
    return `<div class="stepper">
      <button type="button" data-act="dec" data-id="${esc(id)}" aria-label="Kurangi jumlah">−</button>
      <b aria-live="polite">${qty(id)}</b>
      <button type="button" data-act="inc" data-id="${esc(id)}" aria-label="Tambah jumlah">+</button>
    </div>`;
  }

  function saveCart() {
    const active = document.activeElement;
    const focusTarget = active && active.dataset && active.dataset.id
      ? [active.dataset.act, active.dataset.id]
      : null;
    try {
      localStorage.setItem('cr_cart', JSON.stringify(S.cart));
    } catch (error) {
      toast('Keranjang tidak dapat disimpan di perangkat ini.', 'err');
    }
    renderCart();
    document.querySelectorAll('[data-stepper]').forEach(element => {
      const product = S.products.find(item => item.id === element.dataset.stepper);
      if (product) element.innerHTML = productStepper(product);
    });
    if (document.body.dataset.page === 'checkout') {
      if (items().length) updateCheckoutSummary();
      else renderCheckout();
    }
    if (focusTarget) {
      const [action, id] = focusTarget;
      const next = document.querySelector(`[data-act="${action}"][data-id="${id}"]`);
      if (next) next.focus();
      else $('#cr-cclose').focus();
    }
  }

  function setQty(id, quantity) {
    if (quantity <= 0) delete S.cart[id];
    else S.cart[id] = Math.min(quantity, 50);
    saveCart();
  }

  function clearCart() {
    S.cart = {};
    saveCart();
  }

  function mount() {
    const nav = [
      ['index.html', 'Beranda'],
      ['index.html#menu', 'Menu'],
      ['index.html#cara', 'Cara pesan'],
      ['index.html#kontak', 'Kontak'],
    ];
    $('#cr-header').innerHTML = `<header class="sticky top-0 z-40 border-b border-amber-100 bg-white/95 backdrop-blur">
      <div class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
        <a href="index.html" class="flex items-center gap-2 font-display text-2xl font-extrabold text-stone-900" aria-label="Crumb Rise, beranda">
          <img class="h-12 w-12 rounded-full border-2 border-orange-500 object-cover" src="Logo%20crumb%20rise.png" alt="">
          Crumb<span class="text-orange-600">Rise</span>
        </a>
        <nav class="order-last flex w-full gap-5 overflow-x-auto text-sm font-bold sm:order-none sm:w-auto sm:text-base" aria-label="Navigasi utama">
          ${nav.map(([href, label]) => `<a class="whitespace-nowrap text-stone-700 hover:text-orange-700" href="${href}">${label}</a>`).join('')}
        </nav>
        <div class="flex items-center gap-2">
          <a id="cr-user" class="btn btn-ghost" href="akun.html">👤 Masuk</a>
          <button id="cr-cartbtn" class="btn btn-primary" type="button" aria-label="Buka keranjang">🛒 <span class="hidden sm:inline">Keranjang</span> <span id="cr-count" class="grid h-6 min-w-6 place-items-center rounded-full bg-white px-1.5 text-sm text-orange-700">0</span></button>
        </div>
      </div>
    </header>`;

    $('#cr-footer').innerHTML = `<footer id="kontak" class="mt-12 bg-stone-900 text-stone-200">
      <div class="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-3">
        <div><div class="flex items-center gap-3"><img class="h-12 w-12 rounded-full border-2 border-orange-400 object-cover" src="Logo%20crumb%20rise.png" alt=""><p class="font-display text-2xl font-extrabold text-white">Crumb<span class="text-orange-400">Rise</span></p></div><p class="mt-2 text-sm text-stone-300">Cookies dan roti segar dari Mataram, Nusa Tenggara Barat.</p></div>
        <div><h2 class="mb-2 font-bold text-white">Butuh bantuan?</h2><ul class="space-y-2 text-sm">
          <li><a class="hover:text-orange-300" href="https://wa.me/${WA}" target="_blank" rel="noopener">WhatsApp +62 817-1739-8587</a></li>
          <li><a class="hover:text-orange-300" href="https://www.instagram.com/crumb.rise/" target="_blank" rel="noopener">Instagram @crumb.rise</a></li>
          <li>Setiap hari, 06.00–21.30</li>
        </ul></div>
        <div><h2 class="mb-2 font-bold text-white">Informasi</h2><ul class="space-y-2 text-sm">
          <li><a class="hover:text-orange-300" href="index.html#cara">Cara pemesanan</a></li>
          <li><a class="hover:text-orange-300" href="index.html#privasi">Privasi pelanggan</a></li>
          <li>Mataram, Nusa Tenggara Barat</li>
        </ul></div>
      </div>
      <p class="border-t border-stone-700 px-4 py-5 text-center text-xs text-stone-400">© 2026 Crumb Rise Store.</p>
    </footer>`;

    document.body.insertAdjacentHTML('beforeend', `
      <div id="cr-toasts" aria-live="polite"></div>
      <div id="cr-cart" class="fixed inset-0 z-50 hidden" role="dialog" aria-modal="true" aria-label="Keranjang belanja">
        <button id="cr-ov" class="absolute inset-0 h-full w-full cursor-default bg-black/50" type="button" aria-label="Tutup keranjang"></button>
        <aside class="slide absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-white">
          <div class="flex items-center justify-between border-b border-amber-100 p-4">
            <h2 class="font-display text-2xl font-extrabold">Keranjangmu</h2>
            <button id="cr-cclose" class="btn btn-ghost" type="button" aria-label="Tutup keranjang">✕</button>
          </div>
          <ul id="cr-list" class="flex-1 overflow-y-auto px-4"></ul>
          <div id="cr-go" class="grid gap-3 border-t border-amber-100 p-4">
            <p class="flex justify-between text-lg font-extrabold">Total <span id="cr-total"></span></p>
            <a href="checkout.html" class="btn btn-primary">Lanjut ke checkout</a>
          </div>
        </aside>
      </div>
      <dialog id="cr-auth" class="w-[92vw] max-w-sm rounded-2xl p-0 backdrop:bg-black/50">
        <form id="cr-authform" class="grid gap-4 p-6">
          <div class="flex items-start justify-between gap-3">
            <div><h2 id="cr-atitle" class="font-display text-2xl font-extrabold"></h2><p id="cr-asub" class="text-sm text-stone-600"></p></div>
            <button type="button" id="cr-aclose" class="btn btn-ghost" aria-label="Tutup">✕</button>
          </div>
          <label id="cr-namewrap" class="field-l hidden">Nama
            <input name="name" class="field" autocomplete="name" maxlength="60" minlength="2" placeholder="Contoh: Sari">
          </label>
          <label class="field-l">No. WhatsApp
            <input name="phone" class="field" type="tel" inputmode="tel" autocomplete="tel" maxlength="24" placeholder="0812 3456 7890" required>
          </label>
          <label class="field-l">Password
            <input name="password" class="field" type="password" autocomplete="current-password" minlength="6" maxlength="72" placeholder="Minimal 6 karakter" required>
          </label>
          <p class="text-xs text-stone-600">Data akun digunakan untuk mengelola pesanan. <a class="text-orange-700 underline" href="index.html#privasi">Baca info privasi</a>.</p>
          <p id="cr-aerr" class="hidden text-sm font-bold text-red-700" role="alert"></p>
          <button id="cr-asubmit" class="btn btn-primary" type="submit"></button>
          <button id="cr-aswitch" class="text-sm font-bold text-orange-700 underline" type="button"></button>
        </form>
      </dialog>`);

    $('#cr-cartbtn').addEventListener('click', () => toggleCart(true));
    $('#cr-cclose').addEventListener('click', () => toggleCart(false));
    $('#cr-ov').addEventListener('click', () => toggleCart(false));
    $('#cr-user').addEventListener('click', event => {
      if (!S.user) {
        event.preventDefault();
        openAuth();
      }
    });
    $('#cr-aclose').addEventListener('click', () => $('#cr-auth').close());
    $('#cr-aswitch').addEventListener('click', () => setMode(mode === 'login' ? 'register' : 'login'));
    $('#cr-authform').addEventListener('submit', submitAuth);
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') toggleCart(false);
    });
    document.addEventListener('click', event => {
      const button = event.target.closest('[data-act]');
      if (button) {
        const id = button.dataset.id;
        if (button.dataset.act === 'inc') setQty(id, qty(id) + 1);
        if (button.dataset.act === 'dec') setQty(id, qty(id) - 1);
      }
      const filter = event.target.closest('[data-category]');
      if (filter) {
        S.category = filter.dataset.category;
        renderProducts();
      }
    });
  }

  function toggleCart(open) {
    $('#cr-cart').classList.toggle('hidden', !open);
    if (open) $('#cr-cclose').focus();
    else $('#cr-cartbtn').focus();
  }

  function renderProducts() {
    const grid = $('#cr-products');
    if (!grid) return;
    const categories = ['Semua', ...new Set(S.products.map(product => product.cat))];
    $('#cr-filters').innerHTML = categories.map(category =>
      `<button class="chip" type="button" data-category="${esc(category)}" aria-pressed="${S.category === category}">${esc(category)}</button>`
    ).join('');
    const visible = S.category === 'Semua' ? S.products : S.products.filter(product => product.cat === S.category);
    grid.innerHTML = visible.length ? visible.map(product => `<article class="card">
      <div class="thumb">
        <span class="emoji" aria-hidden="true">${esc(product.emoji)}</span>
        ${product.img ? `<img src="${esc(product.img)}" alt="${esc(product.name)}" loading="lazy" onerror="this.remove()">` : ''}
        <span class="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-xs font-extrabold text-orange-800">${esc(product.tag)}</span>
      </div>
      <div class="flex flex-1 flex-col gap-2 p-4">
        <p class="text-xs font-bold uppercase tracking-wide text-stone-500">${esc(product.cat)}</p>
        <h3 class="font-display text-xl font-extrabold leading-tight">${esc(product.name)}</h3>
        <p class="flex-1 text-sm text-stone-600">${esc(product.descr)}</p>
        <div class="flex items-center justify-between gap-2 pt-2">
          <b class="text-lg">${rp(product.price)}</b>
          <span data-stepper="${esc(product.id)}">${productStepper(product)}</span>
        </div>
      </div>
    </article>`).join('') : '<p class="col-span-full py-8 text-center text-stone-600">Menu belum tersedia.</p>';
  }

  function productStepper(product) {
    return qty(product.id)
      ? stepper(product.id)
      : `<button class="btn btn-primary" type="button" data-act="inc" data-id="${esc(product.id)}">Tambah</button>`;
  }

  function renderCart() {
    const currentItems = items();
    const count = currentItems.reduce((sum, item) => sum + item.qty, 0);
    $('#cr-count').textContent = count;
    $('#cr-count').classList.toggle('hidden', !count);
    $('#cr-total').textContent = rp(total());
    $('#cr-go').classList.toggle('hidden', !count);
    $('#cr-list').innerHTML = count ? currentItems.map(item => `<li class="flex items-center gap-3 border-b border-amber-100 py-3">
      <span class="text-3xl" aria-hidden="true">${esc(item.emoji)}</span>
      <div class="min-w-0 flex-1"><p class="font-bold leading-tight">${esc(item.name)}</p><p class="text-sm font-bold text-orange-700">${rp(item.price * item.qty)}</p></div>
      ${stepper(item.id)}
    </li>`).join('') : `<li class="py-12 text-center text-stone-600">
      <p class="mb-3 text-5xl" aria-hidden="true">🧺</p><p class="font-bold">Keranjang masih kosong</p>
      <p class="mt-1 text-sm">Pilih menu favoritmu dulu, ya.</p>
      <a href="index.html#menu" class="btn btn-primary mt-4">Lihat menu</a>
    </li>`;
  }

  function renderUser() {
    const button = $('#cr-user');
    button.textContent = S.user ? '👤 ' + S.user.name.split(' ')[0] : '👤 Masuk';
    button.href = S.user ? 'akun.html' : '#masuk';
  }

  function setMode(nextMode) {
    mode = nextMode;
    const registering = mode === 'register';
    $('#cr-atitle').textContent = registering ? 'Buat akun pelanggan' : 'Masuk';
    $('#cr-asub').textContent = registering ? 'Daftar untuk menyimpan riwayat pesanan.' : 'Masuk dengan nomor WhatsApp dan password.';
    $('#cr-namewrap').classList.toggle('hidden', !registering);
    $('#cr-namewrap input').required = registering;
    $('#cr-asubmit').textContent = registering ? 'Daftar & lanjut' : 'Masuk';
    $('#cr-aswitch').textContent = registering ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Daftar';
    $('#cr-aerr').classList.add('hidden');
  }

  function openAuth(callback = null, initialMode = 'login') {
    afterAuth = callback;
    setMode(initialMode);
    $('#cr-auth').showModal();
  }

  async function submitAuth(event) {
    event.preventDefault();
    const button = $('#cr-asubmit');
    const form = event.currentTarget;
    button.disabled = true;
    try {
      const response = await api('auth.php?a=' + mode, Object.fromEntries(new FormData(form)));
      S.user = response.user;
      $('#cr-auth').close();
      form.reset();
      renderUser();
      toast('Halo, ' + S.user.name.split(' ')[0] + '!');
      const callback = afterAuth;
      afterAuth = null;
      if (callback) callback();
      if (document.body.dataset.page === 'account') renderAccount();
    } catch (error) {
      $('#cr-aerr').textContent = error.message;
      $('#cr-aerr').classList.remove('hidden');
    } finally {
      button.disabled = false;
    }
  }

  async function logout() {
    try {
      await api('auth.php?a=logout', {});
      S.user = null;
      renderUser();
      toast('Kamu sudah keluar.');
      renderAccount();
    } catch (error) {
      toast(error.message, 'err');
    }
  }

  function renderCheckout() {
    const container = $('#cr-page-content');
    if (!items().length) {
      container.innerHTML = `<section class="mx-auto max-w-xl rounded-2xl bg-white p-8 text-center shadow-sm">
        <h1 class="font-display text-3xl font-extrabold">Keranjang masih kosong</h1>
        <p class="mt-2 text-stone-600">Pilih menu sebelum melanjutkan checkout.</p>
        <a class="btn btn-primary mt-5" href="index.html#menu">Lihat menu</a>
      </section>`;
      return;
    }
    container.innerHTML = `<h1 class="mb-7 text-center font-display text-3xl font-extrabold sm:text-4xl">Checkout pesanan</h1>
      <div class="grid items-start gap-6 lg:grid-cols-[1fr_0.8fr]">
        <form id="cr-checkoutform" class="grid gap-5 rounded-2xl border border-amber-200 bg-white p-5 sm:p-7">
          <fieldset>
            <legend class="mb-3 text-lg font-extrabold">Cara menerima pesanan</legend>
            <label class="opt"><input type="radio" name="method" value="ambil" checked><span><b>Ambil di toko</b><span class="block text-sm text-stone-600">Kami konfirmasi waktu pengambilan melalui WhatsApp.</span></span></label>
            <label class="opt mt-2"><input type="radio" name="method" value="antar"><span><b>Antar</b><span class="block text-sm text-stone-600">Area Kota Mataram · ongkir ${rp(S.deliveryFee)}. Masukkan alamat lengkap.</span></span></label>
          </fieldset>
          <label id="cr-addresswrap" class="field-l hidden">Alamat pengantaran
            <textarea name="address" class="field" rows="3" maxlength="300" autocomplete="street-address" placeholder="Nama jalan, nomor rumah, dan patokan" disabled></textarea>
            <span class="mt-1 block text-sm font-normal text-stone-600">Ongkir Rp10.000 untuk seluruh Kota Mataram. <a class="text-orange-700 underline" href="https://wa.me/${WA}" target="_blank" rel="noopener">Hubungi admin</a> jika alamat di luar kota.</span>
          </label>
          <label id="cr-area-confirm-wrap" class="hidden text-sm font-semibold text-stone-700">
            <input name="delivery_area" type="checkbox" value="mataram" disabled required>
            Saya memastikan alamat berada di wilayah Kota Mataram.
          </label>
          <label class="field-l">Waktu pengambilan / pengantaran
            <input name="pickup" class="field" maxlength="40" value="Secepatnya" placeholder="Contoh: Besok pukul 10.00">
          </label>
          <fieldset>
            <legend class="mb-3 text-lg font-extrabold">Cara pembayaran</legend>
            <label class="opt"><input type="radio" name="pay" value="qris" checked><span><b>QRIS</b><span class="block text-sm text-stone-600">QR dan nominal pembayaran ditampilkan setelah pesanan dibuat.</span></span></label>
            <label class="opt mt-2"><input type="radio" name="pay" value="cash"><span><b>Cash / tunai</b><span class="block text-sm text-stone-600">Bayar langsung saat mengambil atau menerima pesanan.</span></span></label>
          </fieldset>
          <label class="field-l">Catatan untuk toko (opsional)
            <textarea name="note" class="field" rows="2" maxlength="200" placeholder="Catatan tambahan"></textarea>
          </label>
          <p id="cr-checkout-error" class="hidden text-sm font-bold text-red-700" role="alert"></p>
          <p class="text-sm text-stone-600">Untuk antar, ongkir ${rp(S.deliveryFee)} berlaku di Kota Mataram. Pesanan dan pembayaran akan dikonfirmasi admin melalui WhatsApp. Informasi pelanggan dipakai untuk pemenuhan pesanan; <a class="text-orange-700 underline" href="index.html#privasi">info privasi</a>.</p>
          <button id="cr-placeorder" class="btn btn-primary w-full" type="submit">Buat pesanan · <span id="cr-checkouttotal">${rp(total())}</span></button>
        </form>
        <section class="rounded-2xl border border-amber-200 bg-white p-5 sm:p-7" aria-labelledby="cr-summarytitle">
          <h2 id="cr-summarytitle" class="mb-4 font-display text-2xl font-extrabold">Ringkasan pesanan</h2>
          <ul id="cr-summaryitems" class="divide-y divide-amber-100"></ul>
          <p class="mt-4 flex justify-between border-t border-amber-100 pt-4 text-lg font-extrabold"><span>Total</span><span id="cr-summarytotal"></span></p>
        </section>
      </div>`;
    updateCheckoutSummary();
    $('#cr-checkoutform').addEventListener('change', event => {
      if (event.target.name === 'method') {
        const delivery = event.target.value === 'antar';
        const address = $('#cr-addresswrap textarea');
        const areaConfirmation = $('#cr-area-confirm-wrap input');
        $('#cr-addresswrap').classList.toggle('hidden', !delivery);
        $('#cr-area-confirm-wrap').classList.toggle('hidden', !delivery);
        address.disabled = !delivery;
        address.required = delivery;
        areaConfirmation.disabled = !delivery;
        areaConfirmation.required = delivery;
        if (!delivery) areaConfirmation.checked = false;
        updateCheckoutSummary();
      }
    });
    $('#cr-checkoutform').addEventListener('submit', submitCheckout);
  }

  function updateCheckoutSummary() {
    const summary = $('#cr-summaryitems');
    if (!summary) return;
    const checkoutItems = items().map(item => `<li class="flex justify-between gap-3 py-3">
      <span>${esc(item.name)} <b class="text-stone-500">× ${item.qty}</b></span><b>${rp(item.price * item.qty)}</b>
    </li>`);
    const method = $('#cr-checkoutform input[name="method"]:checked')?.value;
    const deliveryFee = method === 'antar' ? S.deliveryFee : 0;
    if (deliveryFee) {
      checkoutItems.push(`<li class="flex justify-between gap-3 py-3"><span>Ongkir · Kota Mataram</span><b>${rp(deliveryFee)}</b></li>`);
    }
    const checkoutTotal = total() + deliveryFee;
    summary.innerHTML = checkoutItems.join('');
    $('#cr-summarytotal').textContent = rp(checkoutTotal);
    $('#cr-checkouttotal').textContent = rp(checkoutTotal);
  }

  async function submitCheckout(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!S.user) {
      openAuth(() => placeOrder(form));
      return;
    }
    await placeOrder(form);
  }

  async function placeOrder(form) {
    const button = $('#cr-placeorder');
    button.disabled = true;
    $('#cr-checkout-error').classList.add('hidden');
    const data = Object.fromEntries(new FormData(form));
    data.items = items().map(item => ({ id: item.id, qty: item.qty }));
    try {
      const result = await api('order.php', data);
      clearCart();
      const orderItems = data.items.map(item => {
        const product = S.products.find(entry => entry.id === item.id);
        return `${product.name} x${item.qty} (${rp(product.price * item.qty)})`;
      });
      const isDelivery = data.method === 'antar';
      const isQris = data.pay === 'qris';
      const message = [
        `Nama: ${S.user.name}`,
        `Pesanan:\n- ${orderItems.join('\n- ')}`,
        `Metode pembayaran: ${isQris ? 'QRIS (sudah dibayar, mohon konfirmasi)' : 'Cash / tunai'}`,
        `Pengambilan/pengantaran: ${isDelivery ? 'Antar ke alamat' : 'Ambil sendiri'}`,
        ...(isDelivery ? [`Alamat: ${data.address}`, `Ongkir: ${rp(result.deliveryFee)}`] : []),
        `Total: ${rp(result.total)}`,
        `Nomor pesanan: #${Number(result.id)}`,
        ...(data.note ? [`Catatan: ${data.note}`] : []),
      ].join('\n');
      const whatsappUrl = `https://wa.me/${WA}?text=${encodeURIComponent(message)}`;
      const paymentDetails = isQris ? `<div class="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-left">
          <h2 class="text-center font-display text-2xl font-extrabold">Bayar dengan QRIS</h2>
          <p class="mt-2 text-center text-stone-700">Scan QR di bawah menggunakan aplikasi pembayaranmu, lalu masukkan nominal tepat <b>${rp(result.total)}</b>.</p>
          <img class="mx-auto mt-4 w-full max-w-sm rounded-xl bg-white" src="QRIS%20PEMBAYARAN.jpeg" alt="QRIS resmi Crumb Rise untuk pembayaran">
          <p class="mt-3 text-center text-sm text-stone-600">Setelah membayar, tekan tombol konfirmasi. Admin akan mengecek pembayaran secara manual. Halaman ini tidak dapat memverifikasi pembayaran otomatis.</p>
        </div>` : `<div class="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-left">
          <h2 class="font-display text-xl font-extrabold">Pembayaran cash / tunai</h2>
          <p class="mt-2 text-stone-700">Bayar ${rp(result.total)} saat ${isDelivery ? 'pesanan diantar' : 'mengambil pesanan'}.</p>
        </div>`;
      $('#cr-page-content').innerHTML = `<section class="mx-auto max-w-xl rounded-2xl border border-green-200 bg-white p-6 text-center sm:p-8">
        <p class="text-5xl" aria-hidden="true">✅</p>
        <h1 class="mt-3 font-display text-3xl font-extrabold">Pesanan berhasil dibuat</h1>
        <p class="mt-2 text-stone-700">Nomor pesanan <b>#${Number(result.id)}</b> · Total <b>${rp(result.total)}</b>.</p>
        ${paymentDetails}
        <a class="btn btn-primary mt-5 w-full" href="${whatsappUrl}" target="_blank" rel="noopener">${isQris ? 'Saya sudah bayar — konfirmasi via WhatsApp' : 'Konfirmasi pesanan via WhatsApp'}</a>
        <p class="mt-3 text-sm text-stone-600">Pesan WhatsApp sudah disiapkan dengan rincian pesananmu. Periksa lalu kirim ke admin.</p>
        <a class="mt-4 inline-block text-sm font-bold text-orange-700 underline" href="akun.html">Lihat riwayat pesanan</a>
      </section>`;
    } catch (error) {
      const errorElement = $('#cr-checkout-error');
      errorElement.textContent = error.message;
      errorElement.classList.remove('hidden');
      button.disabled = false;
    }
  }

  async function renderAccount() {
    const container = $('#cr-page-content');
    if (!S.user) {
      container.innerHTML = `<section class="mx-auto max-w-xl rounded-2xl border border-amber-200 bg-white p-8 text-center">
        <h1 class="font-display text-3xl font-extrabold">Akun pelanggan</h1>
        <p class="mt-2 text-stone-600">Masuk untuk melihat profil dan riwayat pesananmu.</p>
        <button id="cr-accountlogin" class="btn btn-primary mt-5" type="button">Masuk / daftar</button>
      </section>`;
      $('#cr-accountlogin').addEventListener('click', () => openAuth());
      return;
    }
    container.innerHTML = `<h1 class="mb-6 text-center font-display text-3xl font-extrabold sm:text-4xl">Akun pelanggan</h1>
      <section class="mb-7 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-white p-5">
        <div><h2 class="font-display text-xl font-extrabold">${esc(S.user.name)}</h2><p class="text-stone-600">+${esc(S.user.phone)}</p></div>
        <button id="cr-logout" class="btn btn-ghost" type="button">Keluar</button>
      </section>
      <section><h2 class="mb-4 font-display text-2xl font-extrabold">Riwayat pesanan</h2><div id="cr-orders"><p class="text-stone-600">Memuat pesanan...</p></div></section>`;
    $('#cr-logout').addEventListener('click', logout);
    const target = $('#cr-orders');
    try {
      const response = await api('order.php');
      target.innerHTML = response.orders.length ? response.orders.map(order => `<article class="mb-4 rounded-2xl border border-amber-200 bg-white p-5">
        <div class="flex flex-wrap justify-between gap-2"><h3 class="font-bold">Pesanan #${Number(order.id)}</h3><span class="text-sm text-stone-500">${esc(order.created)}</span></div>
        <p class="mt-1 text-sm text-orange-800">${esc(order.status)} · ${order.method === 'antar' ? 'Antar' : 'Ambil di toko'} · ${order.pay === 'qris' ? 'QRIS' : (order.pay === 'cash' || order.pay === 'tunai' ? 'Cash / tunai' : 'Transfer')}</p>
        <ul class="my-3 list-inside list-disc text-sm text-stone-700">${order.items.map(item => `<li>${esc(item.name)} × ${Number(item.qty)} — ${rp(item.price * item.qty)}</li>`).join('')}</ul>
        ${order.address ? `<p class="text-sm text-stone-600">Alamat: ${esc(order.address)}</p>` : ''}
        ${order.note ? `<p class="text-sm text-stone-600">Catatan: ${esc(order.note)}</p>` : ''}
        ${Number(order.delivery_fee) ? `<p class="text-right text-sm text-stone-600">Ongkir: ${rp(order.delivery_fee)}</p>` : ''}
        <p class="mt-3 text-right font-extrabold">Total ${rp(order.total)}</p>
      </article>`).join('') : '<p class="rounded-xl bg-white p-5 text-stone-600">Belum ada pesanan.</p>';
    } catch (error) {
      target.innerHTML = `<p class="rounded-xl bg-white p-5 text-red-700" role="alert">${esc(error.message)}</p>`;
    }
  }

  async function init() {
    mount();
    try {
      const response = await api('products.php');
      S.products = response.products;
      S.deliveryFee = Number(response.deliveryFee) || S.deliveryFee;
    } catch (error) {
      toast(error.message, 'err');
    }
    try {
      const response = await api('auth.php?a=me');
      S.user = response.user;
    } catch (error) {
      toast(error.message, 'err');
    }
    renderUser();
    renderProducts();
    renderCart();
    if (document.body.dataset.page === 'checkout') renderCheckout();
    if (document.body.dataset.page === 'account') renderAccount();
  }

  return { init, api, rp, esc, S, items, total, clearCart, openAuth, logout, toast };
})();
