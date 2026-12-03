window.CR = (() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const rp = amount => 'Rp ' + Number(amount).toLocaleString('id-ID');
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));
  const S = { products: [], user: null, cart: {}, category: 'Semua', deliveryFee: 10000 };
  const WA = '6281717398587';
  const page = () => document.body.dataset.page;
  let authMode = 'login';
  let afterAuth = null;
  let coMode = 'guest';
  let coMethod = 'ambil';
  let coPay = 'qris';

  try {
    const saved = JSON.parse(localStorage.getItem('cr_cart')) || {};
    S.cart = Object.fromEntries(Object.entries(saved)
      .filter(([id, quantity]) => /^[a-z0-9_-]+$/i.test(id) && Number.isInteger(quantity) && quantity > 0)
      .map(([id, quantity]) => [id, Math.min(quantity, 50)]));
  } catch (error) {
    S.cart = {};
  }
  const ICONS = {
    cart: '<path d="M3 4h2l2.2 11.2a2 2 0 0 0 2 1.6h7.6a2 2 0 0 0 2-1.5L20.5 8H6"/><circle cx="10" cy="20.5" r="1.2"/><circle cx="17" cy="20.5" r="1.2"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.2 3.6-7 8-7s8 2.8 8 7"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    bag: '<path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
    qr: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18 14h2v2M14 18h2v2M18 18h2v2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
    pin: '<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'
  };
  const ic = (name, extra = '') => `<svg class="icon ${extra}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const sprite = () => `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${
    Object.entries(ICONS).map(([k, v]) => `<symbol id="i-${k}" viewBox="0 0 24 24">${v}</symbol>`).join('')
  }</defs></svg>`;

  async function api(path, data) {
    let response;
    try {
      response = await fetch(path, data === undefined ? {} : {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
    } catch (error) {
      throw new Error('Tidak bisa terhubung ke server. Pastikan aplikasi dibuka lewat URL Vercel atau server lokal (vercel dev).');
    }
    const result = await response.json().catch(() => null);
    if (!result) throw new Error('Server API belum aktif atau memberikan respons yang tidak valid.');
    if (!response.ok) {
      const err = new Error(result.error || 'Terjadi kesalahan, silakan coba lagi.');
      err.status = response.status;
      err.code = result.code || '';
      throw err;
    }
    return result;
  }

  function toast(message, type = '') {
    const element = document.createElement('div');
    element.className = 'toast ' + type;
    element.setAttribute('role', type === 'err' ? 'alert' : 'status');
    element.textContent = message;
    $('#cr-toasts').append(element);
    setTimeout(() => element.remove(), 3500);
  }

  const fmtDate = value => {
    const d = new Date(String(value).replace(' ', 'T'));
    return isNaN(d) ? String(value) : d.toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  };
  const firstName = name => String(name || '').trim().split(/\s+/)[0] || '';

  function statusClass(status) {
    if (status === 'Selesai') return 'done-s';
    if (status === 'Dibatalkan') return 'cancel';
    if (/^(Sedang|Siap|Pembayaran diterima)/.test(status)) return 'prog';
    return '';
  }
  const badge = status => `<span class="st ${statusClass(status)}">${esc(status)}</span>`;
  const payLabel = pay => pay === 'qris' ? 'QRIS' : (pay === 'cash' || pay === 'tunai' ? 'Tunai' : 'Transfer');
  const PHOTOS = { 'milkbun.jpg': 'img/milkbun.jpg', 'Scoopable cookies.jpg': 'img/scoopable-cookies.jpg' };
  const FALLBACK_PHOTO = { p1: 'img/scoopable-cookies.jpg', p2: 'img/sourdough-choco.jpg', p3: 'img/sourdough-cranberry.jpg' };
  const photoOf = p => p.img ? (PHOTOS[p.img] || p.img) : (FALLBACK_PHOTO[p.id] || '');
  const toneOf = p => /choco|coklat|cokelat/i.test(p.name) ? 'choco' : /cranberry|berry/i.test(p.name) ? 'berry' : 'caramel';

  function cookieSvg(p) {
    let seed = 0;
    for (const ch of p.id + p.name) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    const tone = toneOf(p);
    const dough = { choco: '#a9693a', berry: '#e2b66e', caramel: '#dba85a' }[tone];
    const rim = { choco: '#8a5127', berry: '#c99a4c', caramel: '#bd8a3b' }[tone];
    const bits = [];
    for (let i = 0; i < 11; i++) {
      const a = rnd() * Math.PI * 2, r = 8 + rnd() * 26;
      const x = 50 + Math.cos(a) * r, y = 50 + Math.sin(a) * r, rot = Math.floor(rnd() * 180);
      if (tone === 'choco') bits.push(`<rect x="${x - 4.5}" y="${y - 3.5}" width="${8 + rnd() * 3}" height="${6 + rnd() * 2}" rx="1.6" fill="#3a1d0e" transform="rotate(${rot} ${x} ${y})"/>`);
      else if (tone === 'berry') bits.push(i % 3 === 0
        ? `<rect x="${x - 3}" y="${y - 3}" width="6" height="6" rx="1.4" fill="#fff0c4" transform="rotate(${rot} ${x} ${y})"/>`
        : `<ellipse cx="${x}" cy="${y}" rx="4.2" ry="3.2" fill="#a3263a" transform="rotate(${rot} ${x} ${y})"/>`);
      else bits.push(`<ellipse cx="${x}" cy="${y}" rx="3.6" ry="2.7" fill="#4a2a18" transform="rotate(${rot} ${x} ${y})"/>`);
    }
    return `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="${rim}"/><circle cx="50" cy="49" r="43.5" fill="${dough}"/>${bits.join('')}</svg>`;
  }
  const thumbHtml = p => {
    const src = photoOf(p);
    return src
      ? `<img src="${esc(src)}" alt="${esc(p.name)}" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'ph t-${toneOf(p)}'}))">`
      : `<div class="ph t-${toneOf(p)}">${cookieSvg(p)}</div>`;
  };
  const stockOf = p => Math.max(0, Number(p?.stock ?? 0));
  const qty = id => S.cart[id] || 0;
  const items = () => Object.entries(S.cart)
    .map(([id, quantity]) => ({ ...S.products.find(product => product.id === id), qty: quantity }))
    .filter(item => item.name);
  const total = () => items().reduce((sum, item) => sum + item.price * item.qty, 0);
  const count = () => items().reduce((sum, item) => sum + item.qty, 0);

  function stepper(id, compact) {
    const product = S.products.find(item => item.id === id);
    const max = product ? Math.min(stockOf(product), 50) : 50;
    const atMax = qty(id) >= max;
    return `<div class="stepper">
      <button type="button" data-act="dec" data-id="${esc(id)}" aria-label="Kurangi jumlah">${ic('minus')}</button>
      <b aria-live="polite">${qty(id)}</b>
      <button type="button" data-act="inc" data-id="${esc(id)}" class="${atMax ? 'maxed' : ''}" aria-label="Tambah jumlah">${ic('plus')}</button>
    </div>`;
  }

  function saveCart(bump) {
    const active = document.activeElement;
    const focusTarget = active && active.dataset && active.dataset.id ? [active.dataset.act, active.dataset.id] : null;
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
    if (bump) {
      const b = $('#cr-cartbtn');
      b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
    }
    if (page() === 'checkout' && !$('#cr-page-content')?.dataset.done) {
      updateCheckoutSummary();
    }
    if (focusTarget) {
      const [action, id] = focusTarget;
      const next = document.querySelector(`[data-act="${action}"][data-id="${id}"]`);
      if (next) next.focus();
      else if (!$('#cr-cart').classList.contains('hidden')) $('#cr-cclose').focus();
    }
  }

  function setQty(id, quantity) {
    const product = S.products.find(item => item.id === id);
    const avail = product ? stockOf(product) : 0;
    const added = quantity > qty(id);
    if (quantity <= 0) {
      delete S.cart[id];
      saveCart(false);
      return;
    }
    if (!product || avail <= 0) {
      delete S.cart[id];
      saveCart(false);
      toast(`Stok ${product ? product.name : 'produk'} sedang habis.`, 'err');
      return;
    }
    const max = Math.min(avail, 50);
    if (quantity > max) {
      S.cart[id] = max;
      saveCart(false);
      toast(avail < 50 ? `Stok ${product.name} tinggal ${avail}.` : 'Maksimal 50 per jenis menu.', 'err');
      return;
    }
    S.cart[id] = quantity;
    saveCart(added);
  }

  function syncCartWithStock(showNotice = true) {
    if (!S.products.length) return false;
    const byId = new Map(S.products.map(p => [p.id, p]));
    let changed = false;
    const notices = [];
    for (const [id, q] of Object.entries({ ...S.cart })) {
      const p = byId.get(id);
      const avail = p ? stockOf(p) : 0;
      if (!p || avail <= 0) {
        delete S.cart[id];
        changed = true;
        if (p) notices.push(`Stok ${p.name} habis dan dihapus dari keranjang.`);
      } else if (q > avail) {
        S.cart[id] = Math.min(avail, 50);
        changed = true;
        notices.push(`Stok ${p.name} tinggal ${avail}, jumlah di keranjang disesuaikan.`);
      }
    }
    if (changed) {
      try { localStorage.setItem('cr_cart', JSON.stringify(S.cart)); } catch (e) {}
      if (showNotice && notices.length) toast(notices[0], 'err');
    }
    return changed;
  }

  async function refreshProducts() {
    const res = await api('/api/products');
    S.products = res.products;
    S.deliveryFee = Number(res.deliveryFee) || S.deliveryFee;
  }

  function clearCart() {
    S.cart = {};
    saveCart();
  }
  function mount() {
    const here = location.pathname.split('/').pop() || 'index.html';
    const nav = [
      ['index.html#menu', 'Menu'],
      ['index.html#cara', 'Cara pesan'],
      ['lacak.html', 'Lacak pesanan'],
      ['#kontak', 'Kontak'],
    ];
    document.body.insertAdjacentHTML('afterbegin', sprite());
    $('#cr-header').innerHTML = `<header class="header">
      <div class="wrap">
        <a href="index.html" class="brand" aria-label="Crumb Rise, beranda">
          <img src="Logo%20crumb%20rise.png" alt=""><b>Crumb<i>Rise</i></b>
        </a>
        <nav id="cr-nav" class="nav" aria-label="Navigasi utama">
          ${nav.map(([href, label]) => `<a href="${href}" ${href === here ? 'aria-current="page"' : ''}>${label}</a>`).join('')}
        </nav>
        <div class="hbtns">
          <a id="cr-user" class="pill" href="akun.html">${ic('user')}<span class="lbl">Masuk</span></a>
          <button id="cr-cartbtn" class="pill dark" type="button" aria-label="Buka keranjang">${ic('cart')}<span class="lbl">Keranjang</span><span id="cr-count" class="badge">0</span></button>
          <button id="cr-menubtn" class="pill menu-btn" type="button" aria-label="Menu" aria-expanded="false">${ic('menu')}</button>
        </div>
      </div>
    </header>`;

    $('#cr-footer').innerHTML = `<footer id="kontak" class="footer">
      <div class="wrap">
        <div>
          <a href="index.html" class="brand"><img src="Logo%20crumb%20rise.png" alt=""><b>Crumb<i>Rise</i></b></a>
          <p>Cookies, Sourdough, dan Cold Milkbun buatan Crumb Rise.</p>
        </div>
        <div><h2>Hubungi kami</h2><ul>
          <li><a href="https://wa.me/${WA}" target="_blank" rel="noopener">WhatsApp +62 817-1739-8587</a></li>
          <li><a href="https://www.instagram.com/crumb.rise/" target="_blank" rel="noopener">Instagram @crumb.rise</a></li>
          <li>Setiap hari, 08.00 - 21.30</li>
        </ul></div>
        <div><h2>Informasi</h2><ul>
          <li><a href="index.html#cara">Cara pemesanan</a></li>
          <li><a href="lacak.html">Lacak pesanan</a></li>
          <li><a href="index.html#faq">Pertanyaan umum</a></li>
          <li><a href="index.html#privasi">Privasi pelanggan</a></li>
        </ul></div>
      </div>
      <p class="copy">&copy; 2026 Crumb Rise Store. Mataram, Nusa Tenggara Barat.</p>
    </footer>`;

    document.body.insertAdjacentHTML('beforeend', `
      <div id="cr-toasts" aria-live="polite"></div>
      <div id="cr-bar" class="cartbar" role="region" aria-label="Ringkasan keranjang">
        <span><span id="cr-barn"></span> item &middot; <b id="cr-bart"></b></span>
        <button id="cr-baropen" class="btn" type="button">Lihat keranjang</button>
      </div>
      <div id="cr-cart" class="overlay hidden" role="dialog" aria-modal="true" aria-label="Keranjang belanja">
        <button id="cr-ov" class="sr" type="button" tabindex="-1">Tutup keranjang</button>
        <aside class="drawer">
          <header>
            <h2>Keranjangmu</h2>
            <button id="cr-cclose" class="iconbtn" type="button" aria-label="Tutup keranjang">${ic('close')}</button>
          </header>
          <ul id="cr-list" class="lines"></ul>
          <footer id="cr-go">
            <p class="sum"><span>Subtotal</span><span id="cr-total" class="price"></span></p>
            <a href="checkout.html" class="btn btn-block">Lanjut ke checkout</a>
            <p style="font-size:.85rem;color:var(--ink-2);text-align:center">Tidak perlu akun. Ongkir dihitung di checkout.</p>
          </footer>
        </aside>
      </div>
      <dialog id="cr-auth" class="modal">
        <form id="cr-authform">
          <div style="display:flex;justify-content:space-between;gap:1rem;align-items:flex-start">
            <div><h2 id="cr-atitle"></h2><p id="cr-asub" class="sub"></p></div>
            <button type="button" id="cr-aclose" class="iconbtn" aria-label="Tutup">${ic('close')}</button>
          </div>
          <label id="cr-namewrap" class="fl hidden">Nama
            <input name="name" class="field" autocomplete="name" maxlength="60" minlength="2" placeholder="Contoh: Sari">
          </label>
          <label class="fl">No. WhatsApp
            <input name="phone" class="field" type="tel" inputmode="tel" autocomplete="tel" maxlength="24" placeholder="0812 3456 7890" required>
          </label>
          <label id="cr-addrwrap" class="fl hidden">Alamat pengantaran <small>Opsional, bisa diisi nanti. Dipakai otomatis saat checkout.</small>
            <textarea name="address" class="field" rows="2" maxlength="300" placeholder="Nama jalan, nomor rumah, dan patokan"></textarea>
          </label>
          <label class="fl">Password
            <input name="password" class="field" type="password" autocomplete="current-password" minlength="6" maxlength="72" placeholder="Minimal 6 karakter" required>
          </label>
          <p class="err hidden" id="cr-aerr" role="alert"></p>
          <button id="cr-asubmit" class="btn btn-block" type="submit"></button>
          <button id="cr-aswitch" class="link" type="button"></button>
          <p style="font-size:.82rem;color:var(--ink-3)">Akun hanya untuk kemudahan. Kamu tetap bisa memesan tanpa akun. <a class="link" href="index.html#privasi">Info privasi</a></p>
        </form>
      </dialog>`);

    $('#cr-cartbtn').addEventListener('click', () => toggleCart(true));
    $('#cr-baropen').addEventListener('click', () => toggleCart(true));
    $('#cr-cclose').addEventListener('click', () => toggleCart(false));
    $('#cr-ov').addEventListener('click', () => toggleCart(false));
    $('#cr-cart').addEventListener('click', event => { if (event.target.id === 'cr-cart') toggleCart(false); });
    $('#cr-menubtn').addEventListener('click', () => {
      const open = $('#cr-nav').classList.toggle('open');
      $('#cr-menubtn').setAttribute('aria-expanded', open);
    });
    $('#cr-nav').addEventListener('click', () => $('#cr-nav').classList.remove('open'));
    $('#cr-user').addEventListener('click', event => {
      if (!S.user) {
        event.preventDefault();
        openAuth(() => { if (page() === 'account') renderAccount(); });
      }
    });
    $('#cr-aclose').addEventListener('click', () => $('#cr-auth').close());
    $('#cr-aswitch').addEventListener('click', () => setAuthMode(authMode === 'login' ? 'register' : 'login'));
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
    document.body.style.overflow = open ? 'hidden' : '';
    if (open) $('#cr-cclose').focus();
    else if (document.activeElement && document.activeElement.closest('#cr-cart')) $('#cr-cartbtn').focus();
  }

  function reveal(root = document) {
    const nodes = root.querySelectorAll('.rv:not(.in)');
    if (!('IntersectionObserver' in window)) { nodes.forEach(n => n.classList.add('in')); return; }
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { threshold: .12, rootMargin: '0px 0px -40px 0px' });
    nodes.forEach(n => io.observe(n));
  }
  function renderProducts() {
    const grid = $('#cr-products');
    if (!grid) return;
    const categories = ['Semua', ...new Set(S.products.map(product => product.cat))];
    $('#cr-filters').innerHTML = categories.map(category =>
      `<button class="chip" type="button" data-category="${esc(category)}" aria-pressed="${S.category === category}">${esc(category)}</button>`
    ).join('');
    const visible = S.category === 'Semua' ? S.products : S.products.filter(product => product.cat === S.category);
    grid.innerHTML = visible.length ? visible.map(product => {
      const stock = stockOf(product);
      const soldOut = stock <= 0;
      const stockText = soldOut ? 'Habis' : (stock <= 5 ? `Sisa ${stock}` : `Stok ${stock}`);
      return `<article class="card${soldOut ? ' soldout' : ''}">
      <div class="thumb">
        <span class="sticker">${soldOut ? 'Stok habis' : esc(product.tag)}</span>
        ${thumbHtml(product)}
      </div>
      <div class="card-body">
        <div class="card-meta">
          <p class="card-cat">${esc(product.cat)}</p>
          <span class="stock-pill ${soldOut ? 'out' : (stock <= 5 ? 'low' : '')}">${stockText}</span>
        </div>
        <h3>${esc(product.name)}</h3>
        <p class="card-desc">${esc(product.descr)}</p>
        <div class="card-foot">
          <span class="price">${rp(product.price)}</span>
          <span data-stepper="${esc(product.id)}">${productStepper(product)}</span>
        </div>
      </div>
    </article>`;
    }).join('') : '<p class="empty">Menu belum tersedia.</p>';
    const marquee = $('#cr-marquee');
    if (marquee && S.products.length) {
      const names = S.products.map(p => `<span>${esc(p.name)}</span>`).join('');
      marquee.innerHTML = names.repeat(Math.max(2, Math.ceil(8 / S.products.length)) * 2);
    }
  }

  function productStepper(product) {
    if (stockOf(product) <= 0) {
      return '<button class="btn add soldout-btn" type="button" disabled>Stok habis</button>';
    }
    return qty(product.id)
      ? stepper(product.id)
      : `<button class="btn add" type="button" data-act="inc" data-id="${esc(product.id)}">${ic('plus')}Tambah</button>`;
  }

  function renderCart() {
    const currentItems = items();
    const n = count();
    $('#cr-count').textContent = n;
    $('#cr-count').classList.toggle('hidden', !n);
    $('#cr-total').textContent = rp(total());
    $('#cr-go').classList.toggle('hidden', !n);
    $('#cr-barn').textContent = n;
    $('#cr-bart').textContent = rp(total());
    $('#cr-bar').classList.toggle('show', n > 0);
    $('#cr-list').innerHTML = n ? currentItems.map(item => `<li class="line">
      <div class="lt">${thumbHtml(item)}</div>
      <div><b>${esc(item.name)}</b><span class="lp">${rp(item.price * item.qty)}</span></div>
      ${stepper(item.id)}
    </li>`).join('') : `<li class="emptybox">
      ${ic('bag')}<h3>Keranjang masih kosong</h3>
      <p>Pilih menu favoritmu dulu, ya.</p>
      <a href="index.html#menu" class="btn btn-sm" style="margin-top:1.2rem">Lihat menu</a>
    </li>`;
  }

  function renderUser() {
    const button = $('#cr-user');
    button.innerHTML = ic('user') + `<span class="lbl">${S.user ? esc(firstName(S.user.name)) : 'Masuk'}</span>`;
    button.href = S.user ? 'akun.html' : '#masuk';
  }
  function setAuthMode(next) {
    authMode = next;
    const registering = next === 'register';
    $('#cr-atitle').textContent = registering ? 'Buat akun' : 'Masuk';
    $('#cr-asub').textContent = registering ? 'Simpan data dan alamatmu agar checkout tinggal klik.' : 'Masuk dengan nomor WhatsApp dan password.';
    $('#cr-namewrap').classList.toggle('hidden', !registering);
    $('#cr-addrwrap').classList.toggle('hidden', !registering);
    $('#cr-namewrap input').required = registering;
    $('#cr-authform input[name=password]').autocomplete = registering ? 'new-password' : 'current-password';
    $('#cr-asubmit').textContent = registering ? 'Daftar' : 'Masuk';
    $('#cr-aswitch').textContent = registering ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Daftar';
    $('#cr-aerr').classList.add('hidden');
  }

  function openAuth(callback = null, initialMode = 'login') {
    afterAuth = callback;
    setAuthMode(initialMode);
    $('#cr-auth').showModal();
  }

  async function submitAuth(event) {
    event.preventDefault();
    const button = $('#cr-asubmit');
    const form = event.currentTarget;
    button.disabled = true;
    try {
      const response = await api('/api/auth?a=' + authMode, Object.fromEntries(new FormData(form)));
      S.user = response.user;
      $('#cr-auth').close();
      form.reset();
      renderUser();
      toast('Halo, ' + firstName(S.user.name) + '!');
      const callback = afterAuth;
      afterAuth = null;
      if (callback) callback();
    } catch (error) {
      $('#cr-aerr').textContent = error.message;
      $('#cr-aerr').classList.remove('hidden');
    } finally {
      button.disabled = false;
    }
  }

  async function logout() {
    try {
      await api('/api/auth?a=logout', {});
      S.user = null;
      renderUser();
      toast('Kamu sudah keluar.');
      if (page() === 'account') renderAccount();
      if (page() === 'checkout') renderCheckout();
    } catch (error) {
      toast(error.message, 'err');
    }
  }
  const recapLine = item => `<li><div class="lt">${thumbHtml(item)}</div><span>${esc(item.name)} <span class="q">&times; ${item.qty}</span></span><b>${rp(item.price * item.qty)}</b></li>`;

  function guestMemory() {
    try { return JSON.parse(localStorage.getItem('cr_guest')) || {}; } catch (e) { return {}; }
  }

  function checkoutMenuPickerHtml() {
    if (!S.products.length) return '<p style="color:var(--ink-2)">Memuat daftar menu...</p>';
    return `<div class="co-pick">${S.products.map(p => {
      const stock = stockOf(p);
      const soldOut = stock <= 0;
      const stockText = soldOut ? 'Habis' : (stock <= 5 ? `Sisa ${stock}` : `Stok ${stock}`);
      return `<div class="co-item ${qty(p.id) ? 'on' : ''} ${soldOut ? 'soldout' : ''}" data-pick="${esc(p.id)}">
          <div class="lt">${thumbHtml(p)}</div>
          <div class="co-info"><b>${esc(p.name)}</b><span>${rp(p.price)} &middot; <em class="co-stock ${soldOut ? 'out' : (stock <= 5 ? 'low' : '')}">${stockText}</em></span></div>
          <span data-stepper="${esc(p.id)}">${productStepper(p)}</span>
        </div>`;
    }).join('')}</div>`;
  }

  function renderCheckout() {
    const container = $('#cr-page-content');
    if (container.dataset.done) return;
    const u = S.user;
    const mem = guestMemory();
    const savedAddr = u && u.address ? u.address : '';
    const menuPicker = `<div id="cr-co-pick-wrap">${checkoutMenuPickerHtml()}</div>`;
    const whoBlock = u
      ? `<div class="who"><div><b>${esc(u.name)}</b><span>+${esc(u.phone)}</span></div>
          <button type="button" class="link" id="cr-switchacc">Bukan kamu? Keluar</button></div>
         <p class="perk-note">${ic('check')}<span>Memesan dengan akunmu. Nama dan nomor terisi otomatis${savedAddr ? ', alamat tersimpan siap dipakai' : ''}.</span></p>`
      : `<div class="seg" role="group" aria-label="Pesan sebagai">
           <button type="button" data-co="guest" aria-pressed="${coMode === 'guest'}">Pesan langsung</button>
           <button type="button" data-co="member" aria-pressed="${coMode === 'member'}">Saya punya akun</button>
         </div>
         ${coMode === 'guest' ? `
           <div class="opts two">
             <label class="fl">Nama
               <input name="guest_name" class="field" autocomplete="name" maxlength="60" minlength="2" required placeholder="Contoh: Sari" value="${esc(mem.name || '')}">
             </label>
             <label class="fl">No. WhatsApp
               <input name="guest_phone" class="field" type="tel" inputmode="tel" autocomplete="tel" maxlength="24" required placeholder="0812 3456 7890" value="${esc(mem.phone || '')}">
             </label>
           </div>
           <p class="perk-note">${ic('info')}<span>Tidak perlu daftar atau membuat password. Nomor ini dipakai untuk konfirmasi dan melacak pesananmu.</span></p>`
         : `<div class="perk-note">${ic('info')}<span>Masuk agar nama, nomor, dan alamat tersimpan terisi otomatis. Setelah masuk, kamu tinggal memilih cara terima dan bayar.</span></div>
            <div style="display:flex;gap:.7rem;flex-wrap:wrap">
              <button type="button" class="btn" id="cr-colog">Masuk</button>
              <button type="button" class="btn btn-line" id="cr-coreg">Daftar akun baru</button>
            </div>`}`;

    container.innerHTML = `<div class="page-title"><h1>Checkout pesanan</h1><p>Pilih menu, lengkapi detail pengiriman, lalu kirim konfirmasi lewat WhatsApp. Tidak perlu membuat akun.</p></div>
      <div class="co">
        <form id="cr-checkoutform" novalidate>
          <section id="cr-co-menu" class="panel">
            <div class="stepno"><i>1</i><h2>Pilih menu pesanan</h2></div>
            ${menuPicker}
          </section>
          <section class="panel">
            <div class="stepno"><i>2</i><h2>Siapa yang memesan</h2></div>
            ${whoBlock}
          </section>
          <section class="panel">
            <div class="stepno"><i>3</i><h2>Cara menerima pesanan</h2></div>
            <div class="opts two">
              <label class="opt"><input type="radio" name="method" value="ambil" ${coMethod === 'ambil' ? 'checked' : ''}><span class="dot"></span><span><b>Ambil di toko</b><small>Waktu pengambilan kami konfirmasi lewat WhatsApp.</small></span></label>
              <label class="opt"><input type="radio" name="method" value="antar" ${coMethod === 'antar' ? 'checked' : ''}><span class="dot"></span><span><b>Antar</b><small>Kota Mataram, ongkir ${rp(S.deliveryFee)}.</small></span></label>
            </div>
            <div id="cr-addrblock" class="${coMethod === 'antar' ? '' : 'hidden'}" style="display:grid;gap:1rem;margin-top:1.1rem">
              <label class="fl">Alamat pengantaran
                ${savedAddr ? '<small>Terisi dari alamat tersimpan di akunmu. Ubah bila perlu.</small>' : ''}
                <textarea name="address" class="field" rows="3" maxlength="300" autocomplete="street-address" placeholder="Nama jalan, nomor rumah, dan patokan" ${coMethod === 'antar' ? 'required' : 'disabled'}>${esc(savedAddr)}</textarea>
              </label>
              <label class="chk"><input name="delivery_area" type="checkbox" value="mataram" ${coMethod === 'antar' ? 'required' : 'disabled'}><span>Saya memastikan alamat berada di wilayah Kota Mataram. Jika berada di luar Mataram, <a class="link" href="https://wa.me/${WA}" target="_blank" rel="noopener">hubungi kami</a> dulu.</span></label>
              ${u ? `<label class="chk"><input name="save_address" type="checkbox" value="1" ${savedAddr ? '' : 'checked'}><span>Simpan alamat ini di akunku untuk pesanan berikutnya.</span></label>` : ''}
            </div>
            <label class="fl" style="margin-top:1.1rem">Waktu pengambilan atau pengantaran <small>Opsional</small>
              <input name="pickup" class="field" maxlength="40" placeholder="Contoh: Besok pukul 10.00">
            </label>
          </section>
          <section class="panel">
            <div class="stepno"><i>4</i><h2>Cara pembayaran</h2></div>
            <div class="opts two">
              <label class="opt"><input type="radio" name="pay" value="qris" ${coPay === 'qris' ? 'checked' : ''}><span class="dot"></span><span><b>QRIS</b><small>Scan langsung kode QR di bawah sesuai total.</small></span></label>
              <label class="opt"><input type="radio" name="pay" value="cash" ${coPay === 'cash' ? 'checked' : ''}><span class="dot"></span><span><b>Tunai</b><small>Bayar saat mengambil atau menerima pesanan.</small></span></label>
            </div>
            <div id="cr-qrisblock" class="qris qris-live ${coPay === 'qris' ? '' : 'hidden'}">
              <h3>Scan QRIS Crumb Rise</h3>
              <p style="margin-top:.35rem;color:var(--ink-2);font-size:.93rem">Scan QR di bawah lalu masukkan nominal tepat <b id="cr-qris-amount">${rp(total())}</b>. Setelah membayar, klik <b>Buat pesanan</b> lalu konfirmasi via WhatsApp.</p>
              <img src="/img/qris.jpeg" alt="QRIS resmi Crumb Rise untuk pembayaran">
            </div>
            <label class="fl" style="margin-top:1.1rem">Catatan untuk toko <small>Opsional</small>
              <textarea name="note" class="field" rows="2" maxlength="200" placeholder="Catatan tambahan"></textarea>
            </label>
          </section>
          <div style="display:grid;gap:1rem">
            <p id="cr-checkout-error" class="err hidden" role="alert"></p>
            <button id="cr-placeorder" class="btn btn-block" type="submit">Buat pesanan &middot; <span id="cr-checkouttotal">${rp(total())}</span></button>
            <p style="font-size:.88rem;color:var(--ink-2);text-align:center">Pesanan dan pembayaran dikonfirmasi admin lewat WhatsApp. <a class="link" href="index.html#privasi">Info privasi</a></p>
          </div>
        </form>
        <aside class="panel recap" aria-labelledby="cr-summarytitle">
          <h2 id="cr-summarytitle">Ringkasan pesanan</h2>
          <ul id="cr-summaryitems"></ul>
          <p class="tot"><span>Total</span><span id="cr-summarytotal" class="price"></span></p>
          <a href="index.html#menu" class="link" style="display:inline-block;margin-top:1rem;font-size:.92rem">Lihat detail katalog</a>
        </aside>
      </div>`;
    updateCheckoutSummary();

    const form = $('#cr-checkoutform');
    form.addEventListener('change', event => {
      if (event.target.name === 'pay') {
        coPay = event.target.value;
        $('#cr-qrisblock')?.classList.toggle('hidden', coPay !== 'qris');
      }
      if (event.target.name === 'method') {
        coMethod = event.target.value;
        const delivery = coMethod === 'antar';
        $('#cr-addrblock').classList.toggle('hidden', !delivery);
        const address = $('#cr-addrblock textarea');
        const area = $('#cr-addrblock input[name=delivery_area]');
        address.disabled = !delivery; address.required = delivery;
        area.disabled = !delivery; area.required = delivery;
        if (!delivery) area.checked = false;
        updateCheckoutSummary();
      }
    });
    form.addEventListener('click', event => {
      const mode = event.target.closest('[data-co]');
      if (mode) { coMode = mode.dataset.co; renderCheckout(); }
    });
    form.addEventListener('submit', submitCheckout);
    const done = () => renderCheckout();
    if ($('#cr-colog')) $('#cr-colog').addEventListener('click', () => openAuth(done, 'login'));
    if ($('#cr-coreg')) $('#cr-coreg').addEventListener('click', () => openAuth(done, 'register'));
    if ($('#cr-switchacc')) $('#cr-switchacc').addEventListener('click', logout);
  }

  function updateCheckoutSummary() {
    const summary = $('#cr-summaryitems');
    if (!summary) return;
    document.querySelectorAll('[data-pick]').forEach(el => {
      el.classList.toggle('on', qty(el.dataset.pick) > 0);
    });
    const current = items();
    if (!current.length) {
      summary.innerHTML = '<li class="empty-recap">Belum ada menu dipilih. Pilih minimal 1 menu di langkah 1.</li>';
      $('#cr-summarytotal').textContent = rp(0);
      $('#cr-checkouttotal').textContent = rp(0);
      if ($('#cr-qris-amount')) $('#cr-qris-amount').textContent = rp(0);
      return;
    }
    const lines = current.map(recapLine);
    const method = $('#cr-checkoutform input[name="method"]:checked')?.value;
    const deliveryFee = method === 'antar' ? S.deliveryFee : 0;
    if (deliveryFee) lines.push(`<li class="fee"><span>Ongkir &middot; Kota Mataram</span><b>${rp(deliveryFee)}</b></li>`);
    summary.innerHTML = lines.join('');
    const grand = rp(total() + deliveryFee);
    $('#cr-summarytotal').textContent = grand;
    $('#cr-checkouttotal').textContent = grand;
    if ($('#cr-qris-amount')) $('#cr-qris-amount').textContent = grand;
  }

  async function submitCheckout(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!items().length) {
      const err = $('#cr-checkout-error');
      err.textContent = 'Pilih minimal 1 menu dulu sebelum membuat pesanan.';
      err.classList.remove('hidden');
      $('#cr-co-menu')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (!S.user && coMode === 'member') {
      openAuth(() => renderCheckout());
      return;
    }
    if (!form.reportValidity()) return;
    await placeOrder(form);
  }

  async function placeOrder(form) {
    const button = $('#cr-placeorder');
    button.disabled = true;
    $('#cr-checkout-error').classList.add('hidden');
    const data = Object.fromEntries(new FormData(form));
    data.items = items().map(item => ({ id: item.id, qty: item.qty }));
    const snapshot = items();
    try {
      const result = await api('/api/order', data);
      if (result.guest) {
        try { localStorage.setItem('cr_guest', JSON.stringify({ name: result.name, phone: data.guest_phone })); } catch (e) {}
      }
      clearCart();
      renderDone(result, data, snapshot);
      refreshProducts().then(() => renderProducts()).catch(() => {});
    } catch (error) {
      if (error.status === 409 || error.code === 'INSUFFICIENT_STOCK') {
        try {
          await refreshProducts();
          syncCartWithStock(false);
          const pickWrap = $('#cr-co-pick-wrap');
          if (pickWrap) pickWrap.innerHTML = checkoutMenuPickerHtml();
          renderProducts();
          renderCart();
          updateCheckoutSummary();
        } catch (e) {}
      }
      const errorElement = $('#cr-checkout-error');
      errorElement.textContent = error.message;
      errorElement.classList.remove('hidden');
      errorElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
      button.disabled = false;
    }
  }

  function renderDone(result, data, snapshot) {
    const isDelivery = data.method === 'antar';
    const isQris = data.pay === 'qris';
    const orderItems = snapshot.map(item => `${item.name} x${item.qty} (${rp(item.price * item.qty)})`);
    const message = [
      `Nama: ${result.name}`,
      `No. WhatsApp: +${result.phone}`,
      `Pesanan:\n- ${orderItems.join('\n- ')}`,
      `Metode pembayaran: ${isQris ? 'QRIS (sudah dibayar, mohon konfirmasi)' : 'Tunai'}`,
      `Pengambilan/pengantaran: ${isDelivery ? 'Antar ke alamat' : 'Ambil sendiri'}`,
      ...(isDelivery ? [`Alamat: ${data.address || (S.user && S.user.address) || ''}`, `Ongkir: ${rp(result.deliveryFee)}`] : []),
      `Total: ${rp(result.total)}`,
      `Nomor pesanan: #${Number(result.id)}`,
      ...(data.note ? [`Catatan: ${data.note}`] : []),
    ].join('\n');
    const whatsappUrl = `https://wa.me/${WA}?text=${encodeURIComponent(message)}`;
    const trackUrl = `lacak.html?id=${Number(result.id)}&phone=${encodeURIComponent(result.phone)}`;
    const container = $('#cr-page-content');
    container.dataset.done = '1';
    container.innerHTML = `<section class="panel done">
      <div class="seal">${ic('check')}</div>
      <h1>Pesanan berhasil dibuat</h1>
      <p style="margin-top:.55rem;color:var(--ink-2)">Terima kasih, ${esc(firstName(result.name))}. Rincian pesananmu sudah tercatat.</p>
      <div class="ticket">
        <div class="row"><span>Nomor pesanan</span><span class="no">#${Number(result.id)}</span></div>
        <div class="row"><span>Atas nama</span><b>${esc(result.name)}</b></div>
        <div class="row"><span>Diterima</span><b>${isDelivery ? 'Diantar' : 'Ambil di toko'}</b></div>
        <div class="row"><span>Pembayaran</span><b>${isQris ? 'QRIS' : 'Tunai'}</b></div>
        <div class="row"><span>Total</span><b class="price">${rp(result.total)}</b></div>
      </div>
      ${isQris ? `<div class="qris">
          <h2>Bayar dengan QRIS</h2>
          <p style="margin-top:.5rem;color:var(--ink-2)">Scan QR di bawah, lalu masukkan nominal tepat <b>${rp(result.total)}</b>.</p>
          <img src="/img/qris.jpeg" alt="QRIS resmi Crumb Rise untuk pembayaran">
          <p style="margin-top:.9rem;font-size:.9rem;color:var(--ink-2)">Setelah membayar, tekan tombol konfirmasi. Admin mengecek pembayaran secara manual.</p>
        </div>` : `<div class="qris"><h2>Pembayaran tunai</h2><p style="margin-top:.5rem;color:var(--ink-2)">Bayar ${rp(result.total)} saat ${isDelivery ? 'pesanan diantar' : 'mengambil pesanan'}.</p></div>`}
      <div style="display:grid;gap:.8rem;margin-top:1.4rem">
        <a class="btn btn-wa btn-block" href="${whatsappUrl}" target="_blank" rel="noopener">${isQris ? 'Saya sudah bayar, konfirmasi via WhatsApp' : 'Konfirmasi pesanan via WhatsApp'}</a>
        <a class="btn btn-line btn-block" href="${trackUrl}">Lacak pesanan ini</a>
      </div>
      <p style="margin-top:.9rem;font-size:.9rem;color:var(--ink-2)">Pesan WhatsApp sudah disiapkan dengan rincian pesananmu. Periksa lalu kirim ke admin. Simpan nomor pesanan #${Number(result.id)} untuk melacak status.</p>
      ${result.guest ? `<div class="perk-note" style="margin-top:1.2rem;text-align:left">${ic('info')}<span>Sering memesan? <button type="button" class="link" id="cr-after-reg">Buat akun</button> supaya data dan alamat tersimpan untuk pesanan berikutnya.</span></div>` : `<p style="margin-top:1rem"><a class="link" href="akun.html">Lihat riwayat pesanan</a></p>`}
    </section>`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    const reg = $('#cr-after-reg');
    if (reg) reg.addEventListener('click', () => openAuth(() => { location.href = 'akun.html'; }, 'register'));
  }
  function renderTrack() {
    const params = new URLSearchParams(location.search);
    const container = $('#cr-page-content');
    container.innerHTML = `<div class="page-title"><h1>Lacak pesanan</h1>
        <p>Masukkan nomor pesanan dan nomor WhatsApp yang kamu pakai saat memesan.</p></div>
      <div style="max-width:40rem;margin-inline:auto">
        <form id="cr-trackform" class="panel" style="display:grid;gap:1rem">
          <label class="fl">Nomor pesanan
            <input name="id" class="field" inputmode="numeric" pattern="#?[0-9]+" required placeholder="Contoh: 12" value="${esc(params.get('id') || '')}">
          </label>
          <label class="fl">No. WhatsApp
            <input name="phone" class="field" type="tel" inputmode="tel" required placeholder="0812 3456 7890" value="${esc(params.get('phone') ? '+' + params.get('phone').replace(/^\+/, '') : '')}">
          </label>
          <p id="cr-trackerr" class="err hidden" role="alert"></p>
          <button class="btn btn-block" type="submit">${ic('search')}Cek status</button>
        </form>
        <div id="cr-trackres"></div>
      </div>`;
    $('#cr-trackform').addEventListener('submit', async event => {
      event.preventDefault();
      const form = event.currentTarget;
      const err = $('#cr-trackerr');
      err.classList.add('hidden');
      const id = form.id.value.replace(/\D/g, '');
      try {
        const r = await api(`/api/order?a=track&id=${encodeURIComponent(id)}&phone=${encodeURIComponent(form.phone.value)}`);
        showTrack(r.order);
      } catch (error) {
        $('#cr-trackres').innerHTML = '';
        err.textContent = error.message;
        err.classList.remove('hidden');
      }
    });
    if (params.get('id') && params.get('phone')) $('#cr-trackform').requestSubmit();
  }

  function showTrack(o) {
    const stepOf = { 'Menunggu konfirmasi': 0, 'Menunggu pembayaran QRIS': 0, 'Pembayaran diterima': 1, 'Sedang diproses': 2, 'Siap diambil': 3, 'Sedang diantar': 3, 'Selesai': 4 };
    const labels = ['Diterima', 'Dikonfirmasi', 'Diproses', o.method === 'antar' ? 'Diantar' : 'Siap diambil', 'Selesai'];
    const cancelled = o.status === 'Dibatalkan';
    const cur = stepOf[o.status] ?? 0;
    $('#cr-trackres').innerHTML = `<section class="panel" style="margin-top:1.5rem">
      <div style="display:flex;justify-content:space-between;gap:1rem;flex-wrap:wrap;align-items:baseline">
        <h2>Pesanan #${Number(o.id)}</h2>${badge(o.status)}
      </div>
      <p class="small" style="color:var(--ink-2)">${esc(fmtDate(o.created))} &middot; atas nama ${esc(o.who)}</p>
      ${cancelled ? '<p class="err" style="margin-top:1rem">Pesanan ini dibatalkan. Hubungi kami lewat WhatsApp bila ada pertanyaan.</p>'
        : `<ol class="tl" aria-label="Tahapan pesanan">${labels.map((l, i) => `<li class="${i <= cur ? 'on' : ''} ${i === cur ? 'now' : ''}">${l}</li>`).join('')}</ol>`}
      <ul style="margin:1rem 0;padding-left:1.1rem;color:var(--ink-2)">${o.items.map(i => `<li>${esc(i.name)} &times; ${Number(i.qty)} &mdash; ${rp(i.price * i.qty)}</li>`).join('')}</ul>
      <p class="small" style="color:var(--ink-2)">${o.method === 'antar' ? 'Diantar' : 'Ambil di toko'} &middot; ${payLabel(o.pay)}${o.address ? ' &middot; ' + esc(o.address) : ''}</p>
      <p class="ot" style="display:flex;justify-content:space-between;margin-top:.9rem;padding-top:.8rem;border-top:2px dashed var(--line);font-weight:700"><span>Total</span><span class="price">${rp(o.total)}</span></p>
    </section>`;
  }
  async function renderAccount() {
    const container = $('#cr-page-content');
    if (!S.user) {
      container.innerHTML = `<div class="page-title"><h1>Akun pelanggan</h1><p>Simpan data dan alamat pengantaran agar checkout berikutnya lebih singkat.</p></div>
        <section class="panel" style="max-width:36rem;margin-inline:auto;text-align:center">
          <h2>Simpan data, pesan lebih cepat</h2>
          <p style="margin:.8rem 0 1.4rem;color:var(--ink-2)">Dengan akun, nama, nomor, dan alamat tersimpan sehingga tidak perlu diisi lagi saat checkout. Tanpa akun pun kamu tetap bisa memesan.</p>
          <div style="display:flex;gap:.8rem;justify-content:center;flex-wrap:wrap">
            <button id="cr-accountlogin" class="btn" type="button">Masuk</button>
            <button id="cr-accountreg" class="btn btn-line" type="button">Daftar</button>
          </div>
          <p style="margin-top:1.4rem;font-size:.92rem"><a class="link" href="lacak.html">Lacak pesanan tanpa akun</a></p>
        </section>`;
      $('#cr-accountlogin').addEventListener('click', () => openAuth(renderAccount, 'login'));
      $('#cr-accountreg').addEventListener('click', () => openAuth(renderAccount, 'register'));
      return;
    }
    container.innerHTML = `<div class="page-title"><h1>Halo, ${esc(firstName(S.user.name))}</h1><p>Kelola profil, alamat tersimpan, dan riwayat pesananmu di sini.</p></div>
      <div style="max-width:52rem;margin-inline:auto">
        <section class="panel">
          <div class="me"><div><h2>${esc(S.user.name)}</h2><p style="color:var(--ink-2)">+${esc(S.user.phone)}</p></div>
            <button id="cr-logout" class="btn btn-soft btn-sm" type="button">Keluar</button></div>
          <form id="cr-profileform" style="display:grid;gap:1rem;margin-top:1.4rem">
            <label class="fl">Nama
              <input name="name" class="field" maxlength="60" minlength="2" required value="${esc(S.user.name)}" autocomplete="name">
            </label>
            <label class="fl">Alamat pengantaran tersimpan <small>Terisi otomatis saat kamu memilih diantar di checkout.</small>
              <textarea name="address" class="field" rows="3" maxlength="300" placeholder="Nama jalan, nomor rumah, dan patokan" autocomplete="street-address">${esc(S.user.address || '')}</textarea>
            </label>
            <p id="cr-profileerr" class="err hidden" role="alert"></p>
            <div><button class="btn btn-sm" type="submit">Simpan perubahan</button></div>
          </form>
        </section>
        <h2 style="font-size:2rem;margin:2.4rem 0 1.2rem">Riwayat pesanan</h2>
        <div id="cr-orders"><p style="color:var(--ink-2)">Memuat pesanan...</p></div>
      </div>`;
    $('#cr-logout').addEventListener('click', logout);
    $('#cr-profileform').addEventListener('submit', async event => {
      event.preventDefault();
      const err = $('#cr-profileerr');
      err.classList.add('hidden');
      try {
        const r = await api('/api/auth?a=profile', Object.fromEntries(new FormData(event.currentTarget)));
        S.user = r.user;
        renderUser();
        toast('Perubahan tersimpan.');
      } catch (error) {
        err.textContent = error.message;
        err.classList.remove('hidden');
      }
    });
    const target = $('#cr-orders');
    try {
      const response = await api('/api/order');
      target.innerHTML = response.orders.length ? response.orders.map(order => `<article class="order">
        <div class="oh"><h3>Pesanan #${Number(order.id)}</h3><span class="small">${esc(fmtDate(order.created))}</span></div>
        <p style="margin-top:.5rem">${badge(order.status)} <span class="small">${order.method === 'antar' ? 'Diantar' : 'Ambil di toko'} &middot; ${payLabel(order.pay)}</span></p>
        <ul>${order.items.map(item => `<li>${esc(item.name)} &times; ${Number(item.qty)} &mdash; ${rp(item.price * item.qty)}</li>`).join('')}</ul>
        ${order.address ? `<p class="small">Alamat: ${esc(order.address)}</p>` : ''}
        ${order.note ? `<p class="small">Catatan: ${esc(order.note)}</p>` : ''}
        ${Number(order.delivery_fee) ? `<p class="small" style="text-align:right">Ongkir: ${rp(order.delivery_fee)}</p>` : ''}
        <p class="ot"><span>Total</span><span class="price">${rp(order.total)}</span></p>
      </article>`).join('') : '<p class="panel" style="color:var(--ink-2)">Belum ada pesanan.</p>';
    } catch (error) {
      target.innerHTML = `<p class="err" role="alert">${esc(error.message)}</p>`;
    }
  }
  async function init() {
    mount();
    const [prodRes, authRes] = await Promise.allSettled([
      api('/api/products'),
      api('/api/auth?a=me'),
    ]);
    if (prodRes.status === 'fulfilled') {
      S.products = prodRes.value.products;
      S.deliveryFee = Number(prodRes.value.deliveryFee) || S.deliveryFee;
      syncCartWithStock(true);
    } else {
      toast(prodRes.reason.message, 'err');
    }
    if (authRes.status === 'fulfilled') {
      S.user = authRes.value.user;
    } else {
      toast(authRes.reason.message, 'err');
    }
    renderUser();
    renderProducts();
    renderCart();
    reveal();
    if (page() === 'checkout') renderCheckout();
    if (page() === 'account') renderAccount();
    if (page() === 'track') renderTrack();
  }

  return { init, api, rp, esc, S, items, total, clearCart, openAuth, logout, toast };
})();
