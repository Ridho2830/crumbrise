import { isAdminSession } from '../lib/session.js';
import { adminUsesDefaultPassword, STATUSES } from '../lib/helpers.js';

const ADMIN_CSS = [
  "@font-face{font-family:'Fraunces';src:url('/fonts/fraunces-latin-full-normal.woff2') format('woff2');font-weight:100 900;font-style:normal;font-display:swap}",
  "@font-face{font-family:'Fraunces';src:url('/fonts/fraunces-latin-full-italic.woff2') format('woff2');font-weight:100 900;font-style:italic;font-display:swap}",
  "@font-face{font-family:'Figtree';src:url('/fonts/figtree-latin-wght-normal.woff2') format('woff2');font-weight:300 900;font-style:normal;font-display:swap}",
  ":root{--paper:#fbf3e2;--paper-2:#f5e8cd;--cream:#fffaf0;--kraft:#e3c58c;--caramel:#c4762b;--caramel-d:#8f4d17;--ink:#2a1a10;--ink-2:#5b4535;--ink-3:#85705f;--line:rgba(42,26,16,.14);--serif:'Fraunces',Georgia,serif;--sans:'Figtree',system-ui,-apple-system,'Segoe UI',sans-serif;--r:1.25rem}",
  "*,*::before,*::after{box-sizing:border-box}",
  "body{margin:0;font-family:var(--sans);font-size:1.0625rem;line-height:1.55;color:var(--ink);background:var(--paper);-webkit-font-smoothing:antialiased;min-height:100vh;overflow-x:clip}",
  "button,a,input,select{touch-action:manipulation}",
  "img{max-width:100%;display:block}a{color:inherit}p{margin:0}",
  "h1,h2,h3{font-family:var(--serif);font-variation-settings:'SOFT' 100,'WONK' 1;font-weight:650;line-height:1.08;letter-spacing:-.02em;margin:0}",
  ":focus-visible{outline:3px solid var(--caramel);outline-offset:3px;border-radius:6px}",
  ".hidden{display:none!important}",
  ".wrap{width:min(1180px,100% - 2.5rem);margin-inline:auto}",
  ".btn{display:inline-flex;align-items:center;justify-content:center;gap:.55rem;min-height:48px;padding:.7rem 1.4rem;font:700 1rem/1 var(--sans);border:2px solid var(--ink);border-radius:999px;cursor:pointer;text-decoration:none;background:var(--ink);color:var(--cream);box-shadow:3px 3px 0 var(--caramel);transition:transform .15s,box-shadow .15s}",
  ".btn:hover{transform:translate(-1px,-1px);box-shadow:5px 5px 0 var(--caramel)}",
  ".btn:active{transform:translate(2px,2px);box-shadow:1px 1px 0 var(--caramel)}",
  ".btn:disabled{opacity:.55;cursor:wait;transform:none}",
  ".btn-soft{background:var(--cream);color:var(--ink);box-shadow:none;border-color:var(--line)}",
  ".btn-soft:hover{box-shadow:none;border-color:var(--ink);transform:none}",
  ".btn-block{width:100%}.btn-sm{min-height:40px;padding:.5rem 1rem;font-size:.9rem}",
  ".link{color:var(--caramel-d);font-weight:700;text-decoration:underline;text-underline-offset:3px}",
  ".brand{display:flex;align-items:center;gap:.7rem;text-decoration:none}",
  ".brand img{width:40px;height:40px;border-radius:50%;border:2px solid var(--cream);object-fit:cover}",
  ".brand b{font:700 1.25rem/1 var(--serif);color:var(--cream);letter-spacing:-.02em}",
  ".brand b i{color:var(--caramel)}",
  ".panel{background:var(--cream);border:2px solid var(--ink);border-radius:var(--r);padding:clamp(1.2rem,3vw,2rem);box-shadow:6px 6px 0 var(--ink)}",
  ".fl{display:grid;gap:.35rem;font-weight:700;font-size:.93rem}",
  ".field{width:100%;font:500 1rem var(--sans);color:var(--ink);background:var(--cream);border:2px solid var(--ink);border-radius:.9rem;padding:.8rem 1rem;min-height:50px}",
  ".field:focus{outline:3px solid var(--kraft);border-color:var(--caramel-d)}",
  ".err{color:#a11d1d;font-weight:700;font-size:.93rem;background:#fde8e4;border:1.5px solid #e9a79c;border-radius:.8rem;padding:.65rem .9rem}",
  ".price{white-space:nowrap;font:700 1.45rem var(--serif);letter-spacing:-.02em}",
  ".st{display:inline-block;padding:.22rem .75rem;border-radius:999px;font:800 .78rem var(--sans);border:1.5px solid var(--ink);background:#fff3d6}",
  ".st.done-s{background:#d9efdd}.st.cancel{background:#f6d6d2}.st.prog{background:#dfe9f7}",
  "#cr-toasts{position:fixed;top:5.2rem;left:50%;transform:translateX(-50%);z-index:200;display:grid;gap:.5rem;width:max-content;max-width:92vw;pointer-events:none}",
  ".toast{background:var(--ink);color:var(--cream);padding:.75rem 1.3rem;border-radius:999px;font-weight:700;border:2px solid var(--kraft);box-shadow:0 10px 24px -8px rgba(0,0,0,.5)}",
  ".toast.err{background:#8e1b1b;border-color:#f0b4ab}",
  ".ad-top{background:var(--ink);color:var(--cream)}",
  ".ad-top .wrap{display:flex;align-items:center;gap:1rem;padding:.8rem 0}",
  ".ad-top .tagline{font:800 .72rem var(--sans);letter-spacing:.14em;text-transform:uppercase;color:var(--kraft);margin-right:auto}",
  ".ad-wrap{padding:1.8rem 0 4rem}",
  ".stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:1rem;margin-bottom:1.6rem}",
  ".stat{background:var(--cream);border:2px solid var(--ink);border-radius:1rem;padding:1rem 1.2rem;box-shadow:4px 4px 0 var(--kraft)}",
  ".stat small{font:800 .72rem var(--sans);letter-spacing:.1em;text-transform:uppercase;color:var(--ink-3)}",
  ".stat b{display:block;white-space:nowrap;font:700 1.8rem/1.1 var(--serif);margin-top:.3rem}",
  ".tools{display:flex;flex-wrap:wrap;gap:.7rem;align-items:center;margin-bottom:1.2rem}",
  ".tools .field{max-width:280px;min-height:44px;padding:.5rem 1rem}",
  ".warn{background:#fff0cf;border:2px solid var(--ink);border-radius:1rem;padding:.8rem 1.1rem;margin-bottom:1.2rem;font-weight:600}",
  ".ord{background:var(--cream);border:2px solid var(--ink);border-radius:1.1rem;padding:1.1rem 1.3rem;box-shadow:4px 4px 0 var(--kraft);display:grid;grid-template-columns:1fr auto;gap:.8rem 1.5rem}",
  ".ord+.ord{margin-top:1rem}",
  ".ord h3{font-size:1.3rem;display:flex;gap:.6rem;align-items:center;flex-wrap:wrap}",
  ".ord .meta{color:var(--ink-2);font-size:.94rem;display:grid;gap:.15rem;margin-top:.4rem}",
  ".ord ul{margin:.6rem 0 0;padding-left:1.1rem;font-size:.95rem}",
  ".ord .side{display:grid;gap:.6rem;align-content:start;justify-items:end;min-width:200px}",
  ".ord select{min-height:44px;padding:.4rem .8rem;width:100%}",
  ".tagg{font:800 .68rem var(--sans);letter-spacing:.08em;text-transform:uppercase;padding:.15rem .6rem;border-radius:999px;border:1.5px solid var(--ink);background:var(--paper-2)}",
  ".tagg.m{background:#dfe9f7}",
  "@media (max-width:680px){.wrap{width:min(1180px,100% - 1.5rem)}.ad-top .wrap{gap:.6rem;padding:.65rem 0}.ad-top .tagline{font-size:.66rem;letter-spacing:.1em}.ad-wrap{padding:1.2rem 0 3rem}.stats{grid-template-columns:repeat(2,minmax(0,1fr));gap:.7rem;margin-bottom:1.2rem}.stat{padding:.8rem .9rem;box-shadow:3px 3px 0 var(--kraft)}.stat:last-child:nth-child(odd){grid-column:1/-1}.stat b{font-size:1.35rem;white-space:normal;overflow-wrap:anywhere}.tools{flex-direction:column;align-items:stretch;gap:.6rem}.tools .field{max-width:none!important;width:100%}.ord{grid-template-columns:1fr;padding:1rem;box-shadow:3px 3px 0 var(--kraft)}.ord h3{font-size:1.15rem}.ord .meta,.ord ul{overflow-wrap:anywhere}.ord .side{justify-items:stretch;min-width:0;padding-top:.75rem;border-top:2px dashed var(--line)}#ad-login{margin:2rem auto;padding:1.2rem}}",
  "#ad-login{max-width:26rem;margin:4rem auto}",
].join('');

function shell(bodyHtml, scriptJs, showLogout = false) {
  return `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Panel Admin | Crumb Rise</title><link rel="icon" href="/Logo%20crumb%20rise.png"><style>${ADMIN_CSS}</style></head><body data-page="admin"><header class="ad-top"><div class="wrap"><span class="brand"><img src="/Logo%20crumb%20rise.png" alt=""><b>Crumb<i>Rise</i></b></span><span class="tagline">Panel admin</span>${showLogout ? '<button id="ad-out" class="btn btn-sm btn-soft" type="button">Keluar</button>' : ''}</div></header><main class="wrap ad-wrap">${bodyHtml}</main><div id="cr-toasts"></div><script>${scriptJs}</script></body></html>`;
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

  const html = `<section id="ad-main">${defaultWarn}<div class="stats" id="ad-stats"></div><div class="tools"><input id="ad-q" class="field" type="search" placeholder="Cari nomor, nama, atau WhatsApp"><select id="ad-status" class="field" style="max-width:240px"><option value="">Semua status</option>${statusOpts}</select><button id="ad-refresh" class="btn btn-sm btn-soft" type="button">Muat ulang</button><span id="ad-upd" style="color:var(--ink-3);font-size:.88rem"></span></div><div id="ad-list"><p class="panel" style="color:var(--ink-2)">Memuat pesanan...</p></div></section>`;

  const js = `(()=>{const $=s=>document.querySelector(s),rp=n=>'Rp '+Number(n).toLocaleString('id-ID'),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),st=${statusesJson};let tm=null,db=null,lastAt=0;async function api(p,d){const res=await fetch(p,d===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)});const j=await res.json().catch(()=>null);if(!j)throw new Error('Server API belum aktif.');if(!res.ok){const e=new Error(j.error||'Terjadi kesalahan.');e.status=res.status;throw e;}return j;}function toast(m,err){const el=document.createElement('div');el.className='toast'+(err?' err':'');el.textContent=m;$('#cr-toasts').append(el);setTimeout(()=>el.remove(),3000);}const fmt=v=>{const d=new Date(String(v).replace(' ','T'));return isNaN(d)?v:d.toLocaleString('id-ID',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});},sc=s=>s==='Selesai'?'done-s':s==='Dibatalkan'?'cancel':/^(Sedang|Siap|Pembayaran diterima)/.test(s)?'prog':'',waMsg=o=>'Halo '+(o.who||'kak')+', dari Crumb Rise. Pesanan #'+Number(o.id)+' ('+o.items.map(i=>i.name+' x'+i.qty).join(', ')+', total '+rp(o.total)+') saat ini berstatus: '+o.status+'.';async function load(){try{const q=encodeURIComponent($('#ad-q').value.trim()),f=encodeURIComponent($('#ad-status').value),r=await api('/api/admin?a=orders&q='+q+'&status='+f),s=r.stats;lastAt=Date.now();$('#ad-stats').innerHTML=[['Pesanan hari ini',s.today_orders],['Omzet hari ini',rp(s.today_revenue)],['Menunggu konfirmasi',s.waiting],['Sedang berjalan',s.active],['Pelanggan ber-akun',s.customers]].map(([l,v])=>'<div class="stat"><small>'+l+'</small><b>'+esc(v)+'</b></div>').join('');$('#ad-list').innerHTML=r.orders.length?r.orders.map(o=>'<article class="ord"><div><h3>#'+Number(o.id)+' '+esc(o.who||'-')+' <span class="tagg '+(o.is_guest?'':'m')+'">'+(o.is_guest?'Tanpa akun':'Akun')+'</span> <span class="st '+sc(o.status)+'">'+esc(o.status)+'</span></h3><div class="meta"><span>'+esc(fmt(o.created))+' &middot; '+(o.method==='antar'?'Antar':'Ambil di toko')+' &middot; '+(o.pay==='qris'?'QRIS':'Tunai')+' &middot; '+esc(o.pickup)+'</span><span>WhatsApp: <a class="link" href="https://wa.me/'+esc(o.who_phone)+'?text='+encodeURIComponent(waMsg(o))+'" target="_blank" rel="noopener">+'+esc(o.who_phone)+' (Chat WA)</a></span>'+(o.address?'<span>Alamat: '+esc(o.address)+'</span>':'')+(o.note?'<span>Catatan: '+esc(o.note)+'</span>':'')+'</div><ul>'+o.items.map(i=>'<li>'+esc(i.name)+' &times; '+Number(i.qty)+' &mdash; '+rp(i.price*i.qty)+'</li>').join('')+'</ul></div><div class="side"><b class="price">'+rp(o.total)+'</b>'+(Number(o.delivery_fee)?'<small style="color:var(--ink-3)">termasuk ongkir '+rp(o.delivery_fee)+'</small>':'')+'<select class="field" data-id="'+Number(o.id)+'" aria-label="Ubah status pesanan '+Number(o.id)+'">'+st.map(x=>'<option'+(x===o.status?' selected':'')+'>'+esc(x)+'</option>').join('')+'</select></div></article>').join(''):'<p class="panel" style="color:var(--ink-2)">Belum ada pesanan yang cocok.</p>';$('#ad-upd').textContent='Diperbarui '+new Date().toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'});}catch(e){if(e.status===401){clearInterval(tm);location.reload();}else toast(e.message,true);}}$('#ad-list').addEventListener('change',async e=>{const sel=e.target.closest('select[data-id]');if(!sel)return;try{await api('/api/admin?a=status',{id:Number(sel.dataset.id),status:sel.value});toast('Status pesanan #'+sel.dataset.id+' diperbarui.');load();}catch(err){toast(err.message,true);load();}});$('#ad-q').addEventListener('input',()=>{clearTimeout(db);db=setTimeout(load,300);});$('#ad-status').addEventListener('change',load);$('#ad-refresh').addEventListener('click',load);$('#ad-out').addEventListener('click',async()=>{await api('/api/admin?a=logout',{}).catch(()=>{});clearInterval(tm);location.reload();});document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-lastAt>30000)load();});load();tm=setInterval(()=>{if(!document.hidden)load();},30000);})();`;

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
