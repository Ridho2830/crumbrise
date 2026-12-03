import { isAdminSession } from '../lib/session.js';
import { adminUsesDefaultPassword, STATUSES } from '../lib/helpers.js';
import { GUARD_SCRIPT } from '../lib/guard.js';

const ADMIN_CSS = [
  "@font-face{font-family:'Fraunces';src:url('/fonts/fraunces-latin-full-normal.woff2') format('woff2');font-weight:100 900;font-style:normal;font-display:swap}",
  "@font-face{font-family:'Figtree';src:url('/fonts/figtree-latin-wght-normal.woff2') format('woff2');font-weight:300 900;font-style:normal;font-display:swap}",
  ":root{--flour:#faf7f2;--linen:#f1eae0;--surface:#ffffff;--espresso:#231812;--ink-2:#594a3f;--ink-3:#7d6d60;--crust:#9e5a27;--crust-d:#7e441a;--crust-soft:#f7ece1;--border:rgba(35,24,18,.12);--border-s:rgba(35,24,18,.24);--serif:'Fraunces',Georgia,serif;--sans:'Figtree',system-ui,-apple-system,'Segoe UI',sans-serif;--r:18px;--rs:10px}",
  "*,*::before,*::after{box-sizing:border-box}",
  "body{margin:0;font-family:var(--sans);font-size:1rem;line-height:1.58;color:var(--espresso);background:var(--flour);-webkit-font-smoothing:antialiased;min-height:100vh;overflow-x:clip;-webkit-user-select:none;user-select:none}",
  "input,textarea,select,[contenteditable]{-webkit-user-select:text;user-select:text}",
  "button,a,input,select,textarea{touch-action:manipulation}img{max-width:100%;display:block;-webkit-user-drag:none}a{color:inherit}p{margin:0}",
  "h1,h2,h3{font-family:var(--serif);font-variation-settings:'SOFT' 60,'opsz' 72;font-weight:560;line-height:1.1;letter-spacing:-.02em;margin:0}",
  ":focus-visible{outline:2px solid var(--crust);outline-offset:3px;border-radius:6px}",
  ".hidden{display:none!important}",
  ".wrap{width:min(1160px,100% - 3rem);margin-inline:auto}",
  ".btn{display:inline-flex;align-items:center;justify-content:center;gap:.45rem;min-height:44px;padding:.65rem 1.35rem;font:600 .94rem/1 var(--sans);border:1.5px solid var(--espresso);border-radius:999px;cursor:pointer;text-decoration:none;background:var(--espresso);color:var(--flour);transition:transform .18s cubic-bezier(.2,.8,.2,1),box-shadow .18s,background .16s,border-color .16s,color .16s}",
  ".btn:hover{background:var(--crust);border-color:var(--crust);color:#fff;transform:translateY(-2px);box-shadow:0 8px 18px -8px rgba(158,90,39,.52)}.btn:active{transform:translateY(1px)}.btn:disabled{opacity:.55;cursor:wait;transform:none;box-shadow:none}",
  ".btn-soft{background:var(--surface);color:var(--espresso);border-color:var(--border-s)}",
  ".btn-soft:hover{background:var(--crust-soft);color:var(--crust-d);border-color:var(--crust);transform:translateY(-2px);box-shadow:0 8px 16px -10px rgba(158,90,39,.38)}",
  ".btn-danger{background:#fdf0ee;color:#961e1e;border-color:#e5b4ad}",
  ".btn-danger:hover{background:#961e1e;color:#fff;border-color:#961e1e;transform:translateY(-2px);box-shadow:0 8px 16px -10px rgba(150,30,30,.45)}",
  ".btn-block{width:100%}.btn-sm{min-height:36px;padding:.4rem .9rem;font-size:.86rem}.btn-xs{min-height:32px;padding:.3rem .65rem;font-size:.82rem}",
  ".link{color:var(--crust-d);font-weight:600;text-decoration:underline;text-underline-offset:3px}",
  ".brand{display:flex;align-items:center;gap:.65rem;text-decoration:none}",
  ".brand img{width:38px;height:38px;border-radius:50%;border:1px solid rgba(250,247,242,.28);object-fit:cover}",
  ".brand b{font:600 1.25rem/1 var(--serif);color:var(--flour);letter-spacing:-.02em}",
  ".brand b i{font-style:normal;color:#dfb187}",
  ".panel{background:var(--surface);border:1px solid var(--border);border-radius:var(--r);padding:clamp(1.25rem,3vw,1.8rem);box-shadow:0 2px 8px rgba(35,24,18,.05)}",
  ".fl{display:grid;gap:.35rem;font-weight:600;font-size:.9rem}",
  ".fl small{font-weight:400;color:var(--ink-3);font-size:.82rem}",
  ".field{width:100%;font:400 .98rem var(--sans);color:var(--espresso);background:var(--flour);border:1px solid var(--border-s);border-radius:var(--rs);padding:.65rem .9rem;min-height:44px}",
  ".field:focus{outline:2px solid rgba(158,90,39,.24);border-color:var(--crust);background:var(--surface)}",
  "textarea.field{resize:vertical;min-height:76px}",
  ".err{color:#961e1e;font-weight:600;font-size:.9rem;background:#fdf0ee;border:1px solid #ecc0ba;border-radius:var(--rs);padding:.62rem .88rem}",
  ".price{white-space:nowrap;font:600 1.3rem var(--serif);font-variant-numeric:tabular-nums;letter-spacing:-.015em}",
  ".st{display:inline-block;padding:.18rem .68rem;border-radius:999px;font:600 .78rem var(--sans);background:var(--crust-soft);color:var(--crust-d)}",
  ".st.done-s{background:#e3f2e7;color:#1c5f32}.st.cancel{background:#fae7e4;color:#961e1e}.st.prog{background:#e4eef9;color:#1f4d7a}.st.out{background:#e8e5e2;color:#5c5550}",
  "#cr-toasts{position:fixed;top:4.8rem;left:50%;transform:translateX(-50%);z-index:200;display:grid;gap:.5rem;width:max-content;max-width:92vw;pointer-events:none}",
  ".toast{background:var(--espresso);color:var(--flour);padding:.7rem 1.2rem;border-radius:999px;font-weight:600;font-size:.92rem;box-shadow:0 10px 24px -8px rgba(35,24,18,.35)}",
  ".toast.err{background:#8c1d1d}",
  ".ad-top{background:var(--espresso);color:var(--flour)}",
  ".ad-top .wrap{display:flex;align-items:center;gap:1rem;padding:.75rem 0}",
  ".ad-top .tagline{font:500 .86rem var(--sans);color:rgba(250,247,242,.72);margin-right:auto}",
  ".ad-wrap{padding:1.8rem 0 4rem}",
  ".stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:.9rem;margin-bottom:1.4rem}",
  ".stat{background:var(--surface);border:1.5px solid var(--border);border-radius:var(--r);padding:1rem 1.15rem;box-shadow:0 2px 8px rgba(35,24,18,.04);transition:transform .2s ease,box-shadow .2s ease,border-color .2s}",
  ".stat:hover{transform:translateY(-3px);border-color:var(--crust);box-shadow:0 14px 26px -14px rgba(158,90,39,.3)}",
  ".stat small{font:500 .84rem var(--sans);color:var(--ink-3)}",
  ".stat b{display:block;white-space:nowrap;font:600 1.6rem/1.15 var(--serif);font-variant-numeric:tabular-nums;margin-top:.3rem}",
  ".tabs{display:inline-flex;gap:.35rem;padding:.32rem;background:var(--linen);border:1px solid var(--border);border-radius:999px;margin-bottom:1.3rem}",
  ".tab{border:0;background:transparent;min-height:40px;padding:.45rem 1.15rem;border-radius:999px;font:600 .92rem var(--sans);color:var(--ink-2);cursor:pointer;display:inline-flex;align-items:center;gap:.45rem;transition:background .16s,color .16s,transform .16s}",
  ".tab:hover{color:var(--espresso);background:rgba(255,255,255,.55)}",
  ".tab[aria-selected='true']{background:var(--espresso);color:var(--flour);box-shadow:0 6px 14px -10px rgba(35,24,18,.5)}",
  ".tbadge{font:700 .74rem var(--sans);padding:.12rem .48rem;border-radius:999px;background:rgba(158,90,39,.18);color:var(--crust-d)}",
  ".tab[aria-selected='true'] .tbadge{background:rgba(250,247,242,.2);color:var(--flour)}",
  ".tbadge.alert{background:#961e1e;color:#fff}",
  ".tools{display:flex;flex-wrap:wrap;gap:.65rem;align-items:center;margin-bottom:1.25rem}",
  ".tools .field{max-width:280px;min-height:42px;padding:.45rem .9rem;background:var(--surface)}",
  ".warn{background:var(--crust-soft);border:1px solid rgba(158,90,39,.3);border-radius:var(--rs);padding:.8rem 1.05rem;margin-bottom:1.2rem;font-size:.93rem;color:var(--espresso)}",
  ".ord{background:var(--surface);border:1.5px solid var(--border);border-radius:var(--r);padding:1.15rem 1.3rem;box-shadow:0 2px 8px rgba(35,24,18,.04);display:grid;grid-template-columns:1fr auto;gap:.8rem 1.5rem;transition:transform .2s ease,box-shadow .2s ease,border-color .2s}",
  ".ord:hover{transform:translateY(-3px);border-color:var(--crust);box-shadow:0 16px 30px -14px rgba(158,90,39,.28)}",
  ".ord+.ord{margin-top:.85rem}",
  ".ord h3{font-size:1.24rem;display:flex;gap:.55rem;align-items:center;flex-wrap:wrap}",
  ".ord .meta{color:var(--ink-2);font-size:.92rem;display:grid;gap:.18rem;margin-top:.4rem}",
  ".ord ul{margin:.6rem 0 0;padding-left:1.1rem;font-size:.94rem;color:var(--ink-2)}",
  ".ord .side{display:grid;gap:.55rem;align-content:start;justify-items:end;min-width:210px}",
  ".ord select{min-height:42px;padding:.4rem .8rem;width:100%}",
  ".tagg{font:600 .76rem var(--sans);padding:.16rem .62rem;border-radius:999px;background:var(--linen);color:var(--ink-2)}",
  ".tagg.m{background:#e4eef9;color:#1f4d7a}",
  ".pgrid{display:grid;gap:.85rem}",
  ".prod{background:var(--surface);border:1.5px solid var(--border);border-radius:var(--r);padding:1.05rem 1.2rem;box-shadow:0 2px 8px rgba(35,24,18,.04);display:grid;grid-template-columns:72px minmax(0,1fr) auto;gap:.85rem 1.15rem;align-items:center;transition:transform .2s ease,box-shadow .2s ease,border-color .2s}",
  ".prod:hover{transform:translateY(-2px);border-color:var(--crust);box-shadow:0 14px 26px -14px rgba(158,90,39,.26)}",
  ".prod.soldout{background:#f6f4f1}",
  ".prod .pth{width:72px;height:72px;border-radius:12px;overflow:hidden;border:1px solid var(--border);background:var(--linen);display:grid;place-items:center;font-size:1.8rem}",
  ".prod .pth img{width:100%;height:100%;object-fit:cover}",
  ".prod.soldout .pth img{filter:grayscale(100%) contrast(.9) brightness(.95);opacity:.7}",
  ".prod h3{font-size:1.18rem;display:flex;align-items:center;gap:.45rem;flex-wrap:wrap}",
  ".prod .pmeta{color:var(--ink-2);font-size:.9rem;margin-top:.25rem;display:flex;gap:.5rem;flex-wrap:wrap;align-items:center}",
  ".prod .pdesc{color:var(--ink-3);font-size:.86rem;margin-top:.25rem}",
  ".prod .pctrl{display:grid;gap:.55rem;justify-items:end}",
  ".sbar{display:flex;align-items:center;gap:.35rem;flex-wrap:wrap;justify-content:flex-end}",
  ".sbar input{width:74px;min-height:34px;padding:.28rem .5rem;text-align:center;font-weight:700;font-variant-numeric:tabular-nums}",
  ".pacts{display:flex;gap:.4rem;flex-wrap:wrap;justify-content:flex-end}",
  "dialog.modal{border:1px solid var(--border);border-radius:var(--r);padding:0;width:min(32rem,calc(100vw - 1.5rem));background:var(--surface);color:var(--espresso);box-shadow:0 24px 54px -18px rgba(35,24,18,.35)}",
  "dialog.modal::backdrop{background:rgba(35,24,18,.5);backdrop-filter:blur(4px)}",
  ".mhead{display:flex;align-items:center;justify-content:space-between;padding:1.05rem 1.35rem;border-bottom:1px solid var(--border)}",
  ".mhead h2{font-size:1.35rem}",
  ".mbody{padding:1.25rem 1.35rem;display:grid;gap:.85rem}",
  ".mrow{display:grid;grid-template-columns:1fr 1fr;gap:.75rem}",
  ".mfoot{display:flex;gap:.6rem;justify-content:flex-end;margin-top:.35rem}",
  "@media (max-width:740px){.wrap{width:min(1160px,100% - 1.5rem)}.ad-top .wrap{gap:.6rem;padding:.65rem 0}.ad-top .tagline{font-size:.82rem}.ad-wrap{padding:1.2rem 0 3rem}.stats{grid-template-columns:repeat(2,minmax(0,1fr));gap:.65rem;margin-bottom:1.1rem}.stat{padding:.8rem .9rem}.stat:last-child:nth-child(odd){grid-column:1/-1}.stat b{font-size:1.3rem;white-space:normal;overflow-wrap:anywhere}.tabs{display:grid;grid-template-columns:1fr 1fr;width:100%}.tab{justify-content:center;padding:.45rem .6rem;font-size:.88rem}.tools{flex-direction:column;align-items:stretch;gap:.55rem}.tools .field{max-width:none!important;width:100%}.ord{grid-template-columns:1fr;padding:1rem}.ord h3{font-size:1.12rem}.ord .meta,.ord ul{overflow-wrap:anywhere}.ord .side{justify-items:stretch;min-width:0;padding-top:.75rem;border-top:1px solid var(--border)}.prod{grid-template-columns:56px minmax(0,1fr);padding:.95rem}.prod .pth{width:56px;height:56px}.prod .pctrl{grid-column:1/-1;justify-items:stretch;padding-top:.7rem;border-top:1px solid var(--border)}.sbar,.pacts{justify-content:flex-start}.mrow{grid-template-columns:1fr}#ad-login{margin:2rem auto;padding:1.25rem}}",
  "#ad-login{max-width:25rem;margin:4rem auto}",
].join('');

function shell(bodyHtml, scriptJs, showLogout = false) {
  return `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Panel Admin | Crumb Rise</title><link rel="icon" href="/Logo%20crumb%20rise.png"><style>${ADMIN_CSS}</style></head><body data-page="admin"><header class="ad-top"><div class="wrap"><span class="brand"><img src="/Logo%20crumb%20rise.png" alt=""><b>Crumb<i>Rise</i></b></span><span class="tagline">Panel admin</span>${showLogout ? '<button id="ad-out" class="btn btn-sm btn-soft" type="button">Keluar</button>' : ''}</div></header><main class="wrap ad-wrap">${bodyHtml}</main><div id="cr-toasts"></div><script>${GUARD_SCRIPT}${scriptJs}</script></body></html>`;
}

function renderLoginPage() {
  const html =
    '<section id="ad-login" class="panel"><h1 style="font-size:2.2rem;margin-bottom:1rem">Masuk admin</h1><form id="ad-form" style="display:grid;gap:1rem"><label class="fl">Kata sandi<input name="password" class="field" type="password" autocomplete="current-password" required autofocus></label><p id="ad-err" class="err hidden" role="alert"></p><button id="ad-btn" class="btn btn-block" type="submit">Masuk</button></form></section>';

  const js =
    "(()=>{const $=s=>document.querySelector(s);$('#ad-form').addEventListener('submit',async e=>{e.preventDefault();const b=$('#ad-btn'),r=$('#ad-err');r.classList.add('hidden');b.disabled=true;try{const res=await fetch('/api/admin?a=login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:e.currentTarget.password.value})});const j=await res.json().catch(()=>null);if(!j)throw new Error('Server API belum aktif.');if(!res.ok)throw new Error(j.error||'Kata sandi salah.');location.reload();}catch(x){r.textContent=x.message;r.classList.remove('hidden');b.disabled=false;}});})();";

  return shell(html, js, false);
}

function renderDashboardPage() {
  const defaultWarn = adminUsesDefaultPassword()
    ? '<div class="warn">Kamu masih memakai kata sandi bawaan. Ganti segera dengan mengatur environment variable <b>CRUMBRISE_ADMIN_PASS</b> di Vercel Dashboard.</div>'
    : '';
  const statusOpts = STATUSES.map((s) => `<option>${s}</option>`).join('');
  const statusesJson = JSON.stringify(STATUSES);

  const html = `<section id="ad-main">
    ${defaultWarn}
    <div class="stats" id="ad-stats"></div>
    <div class="tabs" role="tablist" aria-label="Menu admin">
      <button id="tab-orders" class="tab" type="button" role="tab" aria-selected="true" data-tab="orders">Pesanan</button>
      <button id="tab-products" class="tab" type="button" role="tab" aria-selected="false" data-tab="products">Produk &amp; Stok <span id="ad-pbadge" class="tbadge">0</span></button>
    </div>
    <div id="pane-orders">
      <div class="tools">
        <input id="ad-q" class="field" type="search" placeholder="Cari nomor, nama, atau WhatsApp">
        <select id="ad-status" class="field" style="max-width:240px"><option value="">Semua status</option>${statusOpts}</select>
        <button id="ad-refresh" class="btn btn-sm btn-soft" type="button">Muat ulang</button>
        <span id="ad-upd" style="color:var(--ink-3);font-size:.88rem"></span>
      </div>
      <div id="ad-list"><p class="panel" style="color:var(--ink-2)">Memuat pesanan...</p></div>
    </div>
    <div id="pane-products" class="hidden">
      <div id="ad-migwarn" class="warn hidden">Kolom <b>stock</b> belum dibuat di Supabase. Jalankan file <code>supabase/migration_stock.sql</code> di Supabase SQL Editor dulu agar perubahan stok bisa disimpan.</div>
      <div class="tools">
        <input id="ad-pq" class="field" type="search" placeholder="Cari nama atau kategori produk">
        <button id="ad-padd" class="btn btn-sm" type="button">+ Tambah produk</button>
        <button id="ad-prefresh" class="btn btn-sm btn-soft" type="button">Muat ulang</button>
      </div>
      <div id="ad-plist" class="pgrid"><p class="panel" style="color:var(--ink-2)">Memuat daftar produk...</p></div>
    </div>
  </section>
  <dialog id="ad-pmodal" class="modal" aria-labelledby="ad-pmtitle">
    <div class="mhead"><h2 id="ad-pmtitle">Tambah produk</h2><button id="ad-pmclose" class="btn btn-xs btn-soft" type="button" aria-label="Tutup">&times;</button></div>
    <form id="ad-pform" class="mbody">
      <input type="hidden" name="id">
      <label class="fl">Nama produk<input name="name" class="field" maxlength="100" minlength="2" required placeholder="Contoh: Scoopable Cookies"></label>
      <div class="mrow">
        <label class="fl">Kategori<input name="cat" class="field" maxlength="60" required placeholder="Cookies / Sourdough / Roti"></label>
        <label class="fl">Label / Tag<input name="tag" class="field" maxlength="80" placeholder="Best seller / Menu baru"></label>
      </div>
      <div class="mrow">
        <label class="fl">Harga (Rp)<input name="price" class="field" type="number" min="0" max="10000000" step="500" required placeholder="15000"></label>
        <label class="fl">Stok tersedia<input name="stock" class="field" type="number" min="0" max="99999" required placeholder="20"></label>
      </div>
      <label class="fl">Gambar produk <small>Opsional. Contoh: img/scoopable-cookies.jpg atau URL https://...</small><input name="img" class="field" maxlength="255" placeholder="img/milkbun.jpg"></label>
      <label class="fl">Deskripsi singkat<textarea name="descr" class="field" maxlength="500" required placeholder="Keterangan singkat produk"></textarea></label>
      <p id="ad-perr" class="err hidden" role="alert"></p>
      <div class="mfoot">
        <button id="ad-pmcancel" class="btn btn-sm btn-soft" type="button">Batal</button>
        <button id="ad-pmsave" class="btn btn-sm" type="submit">Simpan produk</button>
      </div>
    </form>
  </dialog>`;

  const js = `(()=>{
    const $=s=>document.querySelector(s),
      rp=n=>'Rp '+Number(n).toLocaleString('id-ID'),
      esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
      st=${statusesJson};
    let tm=null,db=null,lastAt=0,activeTab='orders',products=[];

    async function api(p,d){
      const res=await fetch(p,d===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)});
      const j=await res.json().catch(()=>null);
      if(!j)throw new Error('Server API belum aktif.');
      if(!res.ok){const e=new Error(j.error||'Terjadi kesalahan.');e.status=res.status;throw e;}
      return j;
    }
    function toast(m,err){
      const el=document.createElement('div');
      el.className='toast'+(err?' err':'');
      el.textContent=m;
      $('#cr-toasts').append(el);
      setTimeout(()=>el.remove(),3200);
    }
    const fmt=v=>{const d=new Date(String(v).replace(' ','T'));return isNaN(d)?v:d.toLocaleString('id-ID',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});};
    const sc=s=>s==='Selesai'?'done-s':s==='Dibatalkan'?'cancel':/^(Sedang|Siap|Pembayaran diterima)/.test(s)?'prog':'';
    const waMsg=o=>'Halo '+(o.who||'kak')+', dari Crumb Rise. Pesanan #'+Number(o.id)+' ('+o.items.map(i=>i.name+' x'+i.qty).join(', ')+', total '+rp(o.total)+') saat ini berstatus: '+o.status+'.';
    const imgSrc=img=>{if(!img)return '';return img.startsWith('http://')||img.startsWith('https://')||img.startsWith('/')?img:'/'+img;};

    function switchTab(tab){
      activeTab=tab;
      $('#tab-orders').setAttribute('aria-selected',String(tab==='orders'));
      $('#tab-products').setAttribute('aria-selected',String(tab==='products'));
      $('#pane-orders').classList.toggle('hidden',tab!=='orders');
      $('#pane-products').classList.toggle('hidden',tab!=='products');
      if(tab==='products')loadProducts();
    }

    async function loadOrders(){
      try{
        const q=encodeURIComponent($('#ad-q').value.trim()),
          f=encodeURIComponent($('#ad-status').value),
          r=await api('/api/admin?a=orders&q='+q+'&status='+f),
          s=r.stats;
        lastAt=Date.now();
        $('#ad-stats').innerHTML=[
          ['Pesanan hari ini',s.today_orders],
          ['Omzet hari ini',rp(s.today_revenue)],
          ['Menunggu konfirmasi',s.waiting],
          ['Sedang berjalan',s.active],
          ['Pelanggan ber-akun',s.customers]
        ].map(([l,v])=>'<div class="stat"><small>'+l+'</small><b>'+esc(v)+'</b></div>').join('');
        $('#ad-list').innerHTML=r.orders.length?r.orders.map(o=>'<article class="ord"><div><h3>#'+Number(o.id)+' '+esc(o.who||'-')+' <span class="tagg '+(o.is_guest?'':'m')+'">'+(o.is_guest?'Tanpa akun':'Akun')+'</span> <span class="st '+sc(o.status)+'">'+esc(o.status)+'</span></h3><div class="meta"><span>'+esc(fmt(o.created))+' &middot; '+(o.method==='antar'?'Antar':'Ambil di toko')+' &middot; '+(o.pay==='qris'?'QRIS':'Tunai')+(o.pickup?' &middot; '+esc(o.pickup):'')+'</span><span>WhatsApp: <a class="link" href="https://wa.me/'+esc(o.who_phone)+'?text='+encodeURIComponent(waMsg(o))+'" target="_blank" rel="noopener">+'+esc(o.who_phone)+' (Chat WA)</a></span>'+(o.address?'<span>Alamat: '+esc(o.address)+'</span>':'')+(o.note?'<span>Catatan: '+esc(o.note)+'</span>':'')+'</div><ul>'+o.items.map(i=>'<li>'+esc(i.name)+' &times; '+Number(i.qty)+' &mdash; '+rp(i.price*i.qty)+'</li>').join('')+'</ul></div><div class="side"><b class="price">'+rp(o.total)+'</b>'+(Number(o.delivery_fee)?'<small style="color:var(--ink-3)">termasuk ongkir '+rp(o.delivery_fee)+'</small>':'')+'<select class="field" data-id="'+Number(o.id)+'" aria-label="Ubah status pesanan '+Number(o.id)+'">'+st.map(x=>'<option'+(x===o.status?' selected':'')+'>'+esc(x)+'</option>').join('')+'</select></div></article>').join(''):'<p class="panel" style="color:var(--ink-2)">Belum ada pesanan yang cocok.</p>';
        $('#ad-upd').textContent='Diperbarui '+new Date().toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'});
      }catch(e){
        if(e.status===401){clearInterval(tm);location.reload();}
        else toast(e.message,true);
      }
    }

    function renderProducts(){
      const kw=$('#ad-pq').value.trim().toLowerCase();
      const outCount=products.filter(p=>Number(p.stock)<=0).length;
      const badge=$('#ad-pbadge');
      badge.textContent=outCount?outCount+' habis':String(products.length);
      badge.classList.toggle('alert',outCount>0);

      const list=kw?products.filter(p=>(p.name+' '+p.cat+' '+p.tag).toLowerCase().includes(kw)):products;
      $('#ad-plist').innerHTML=list.length?list.map(p=>{
        const stock=Math.max(0,Number(p.stock)||0);
        const out=stock<=0;
        const low=!out&&stock<=5;
        const stCls=out?'out':(low?'':'done-s');
        const stLbl=out?'Stok habis':(low?'Menipis ('+stock+')':'Stok '+stock);
        const src=imgSrc(p.img);
        return '<article class="prod'+(out?' soldout':'')+'" data-pid="'+esc(p.id)+'">'+
          '<div class="pth">'+(src?'<img src="'+esc(src)+'" alt="">':esc(p.emoji||'🍪'))+'</div>'+
          '<div>'+
            '<h3>'+esc(p.name)+' <span class="st '+stCls+'">'+stLbl+'</span></h3>'+
            '<div class="pmeta"><span class="tagg">'+esc(p.cat)+'</span><b class="price" style="font-size:1.05rem">'+rp(p.price)+'</b>'+(p.tag?'<small style="color:var(--ink-3)">'+esc(p.tag)+'</small>':'')+'</div>'+
            '<p class="pdesc">'+esc(p.descr)+'</p>'+
          '</div>'+
          '<div class="pctrl">'+
            '<div class="sbar">'+
              '<button class="btn btn-xs btn-soft" type="button" data-delta="-5" title="Kurangi 5">-5</button>'+
              '<button class="btn btn-xs btn-soft" type="button" data-delta="-1" title="Kurangi 1">-1</button>'+
              '<input class="field" type="number" min="0" max="99999" value="'+stock+'" data-sinput="'+esc(p.id)+'" aria-label="Jumlah stok '+esc(p.name)+'">'+
              '<button class="btn btn-xs" type="button" data-sset="'+esc(p.id)+'">Simpan</button>'+
              '<button class="btn btn-xs btn-soft" type="button" data-delta="1" title="Tambah 1">+1</button>'+
              '<button class="btn btn-xs btn-soft" type="button" data-delta="5" title="Tambah 5">+5</button>'+
            '</div>'+
            '<div class="pacts">'+
              '<button class="btn btn-xs btn-soft" type="button" data-s0="'+esc(p.id)+'">Set 0 (Habis)</button>'+
              '<button class="btn btn-xs btn-soft" type="button" data-pedit="'+esc(p.id)+'">Edit</button>'+
              '<button class="btn btn-xs btn-danger" type="button" data-pdel="'+esc(p.id)+'">Hapus</button>'+
            '</div>'+
          '</div>'+
        '</article>';
      }).join(''):'<p class="panel" style="color:var(--ink-2)">Tidak ada produk yang cocok.</p>';
    }

    async function loadProducts(){
      try{
        const r=await api('/api/admin?a=products');
        products=r.products||[];
        $('#ad-migwarn').classList.toggle('hidden',!r.needsStockMigration);
        renderProducts();
      }catch(e){
        if(e.status===401){clearInterval(tm);location.reload();}
        else toast(e.message,true);
      }
    }

    function openProductModal(p){
      const form=$('#ad-pform');
      form.reset();
      $('#ad-perr').classList.add('hidden');
      $('#ad-pmtitle').textContent=p?'Edit produk':'Tambah produk baru';
      $('#ad-pmsave').textContent=p?'Simpan perubahan':'Tambah produk';
      form.id.value=p?p.id:'';
      form.name.value=p?p.name:'';
      form.cat.value=p?p.cat:'';
      form.tag.value=p?p.tag:'';
      form.price.value=p?p.price:'';
      form.stock.value=p?p.stock:20;
      form.img.value=p?(p.img||''):'';
      form.descr.value=p?p.descr:'';
      $('#ad-pmodal').showModal();
      form.name.focus();
    }

    async function updateStock(id,payload){
      try{
        const r=await api('/api/admin?a=product-stock',{id,...payload});
        const idx=products.findIndex(x=>x.id===id);
        if(idx>=0)products[idx]=r.product;
        renderProducts();
        toast('Stok '+r.product.name+' diperbarui jadi '+r.product.stock+'.');
      }catch(err){
        toast(err.message,true);
        loadProducts();
      }
    }

    $('#tab-orders').addEventListener('click',()=>switchTab('orders'));
    $('#tab-products').addEventListener('click',()=>switchTab('products'));

    $('#ad-list').addEventListener('change',async e=>{
      const sel=e.target.closest('select[data-id]');
      if(!sel)return;
      try{
        await api('/api/admin?a=status',{id:Number(sel.dataset.id),status:sel.value});
        toast('Status pesanan #'+sel.dataset.id+' diperbarui.');
        loadOrders();
        loadProducts();
      }catch(err){
        toast(err.message,true);
        loadOrders();
      }
    });

    $('#ad-plist').addEventListener('click',async e=>{
      const card=e.target.closest('[data-pid]');
      if(!card)return;
      const pid=card.dataset.pid;
      const dBtn=e.target.closest('[data-delta]');
      if(dBtn){return updateStock(pid,{delta:Number(dBtn.dataset.delta)});}
      const sBtn=e.target.closest('[data-sset]');
      if(sBtn){
        const inp=card.querySelector('[data-sinput]');
        const val=Number(inp.value);
        if(!Number.isInteger(val)||val<0){toast('Stok harus berupa angka bulat >= 0.',true);return;}
        return updateStock(pid,{stock:val});
      }
      if(e.target.closest('[data-s0]')){return updateStock(pid,{stock:0});}
      if(e.target.closest('[data-pedit]')){
        const p=products.find(x=>x.id===pid);
        if(p)openProductModal(p);
        return;
      }
      if(e.target.closest('[data-pdel]')){
        const p=products.find(x=>x.id===pid);
        if(!p||!confirm('Hapus produk "'+p.name+'" dari katalog?'))return;
        try{
          await api('/api/admin?a=product-delete',{id:pid});
          products=products.filter(x=>x.id!==pid);
          renderProducts();
          toast('Produk "'+p.name+'" dihapus.');
        }catch(err){toast(err.message,true);}
      }
    });

    $('#ad-plist').addEventListener('keydown',e=>{
      if(e.key!=='Enter')return;
      const inp=e.target.closest('[data-sinput]');
      if(!inp)return;
      e.preventDefault();
      const val=Number(inp.value);
      if(!Number.isInteger(val)||val<0){toast('Stok harus berupa angka bulat >= 0.',true);return;}
      updateStock(inp.dataset.sinput,{stock:val});
    });

    $('#ad-padd').addEventListener('click',()=>openProductModal(null));
    $('#ad-pmclose').addEventListener('click',()=>$('#ad-pmodal').close());
    $('#ad-pmcancel').addEventListener('click',()=>$('#ad-pmodal').close());
    $('#ad-pmodal').addEventListener('click',e=>{if(e.target.id==='ad-pmodal')$('#ad-pmodal').close();});

    $('#ad-pform').addEventListener('submit',async e=>{
      e.preventDefault();
      const form=e.currentTarget,err=$('#ad-perr'),btn=$('#ad-pmsave');
      err.classList.add('hidden');
      btn.disabled=true;
      const payload={
        id:form.id.value.trim(),
        name:form.name.value.trim(),
        cat:form.cat.value.trim(),
        tag:form.tag.value.trim(),
        price:Number(form.price.value),
        stock:Number(form.stock.value),
        img:form.img.value.trim(),
        descr:form.descr.value.trim()
      };
      const isEdit=Boolean(payload.id);
      try{
        const r=await api('/api/admin?a='+(isEdit?'product-update':'product-create'),payload);
        if(isEdit){
          const idx=products.findIndex(x=>x.id===r.product.id);
          if(idx>=0)products[idx]=r.product;
        }else{
          products.push(r.product);
        }
        renderProducts();
        $('#ad-pmodal').close();
        toast(isEdit?'Produk diperbarui.':'Produk baru ditambahkan.');
      }catch(x){
        err.textContent=x.message;
        err.classList.remove('hidden');
      }finally{
        btn.disabled=false;
      }
    });

    $('#ad-q').addEventListener('input',()=>{clearTimeout(db);db=setTimeout(loadOrders,300);});
    $('#ad-status').addEventListener('change',loadOrders);
    $('#ad-refresh').addEventListener('click',loadOrders);
    $('#ad-pq').addEventListener('input',renderProducts);
    $('#ad-prefresh').addEventListener('click',loadProducts);
    $('#ad-out').addEventListener('click',async()=>{await api('/api/admin?a=logout',{}).catch(()=>{});clearInterval(tm);location.reload();});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-lastAt>30000){loadOrders();if(activeTab==='products')loadProducts();}});
    loadOrders();
    loadProducts();
    tm=setInterval(()=>{if(!document.hidden){loadOrders();if(activeTab==='products')loadProducts();}},30000);
  })();`;

  return shell(html, js, true);
}

export default function handler(req, res) {
  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store, private');

  const html = isAdminSession(req) ? renderDashboardPage() : renderLoginPage();
  res.end(html);
}
