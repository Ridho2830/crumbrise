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
  "button,a,input,select{touch-action:manipulation}img{max-width:100%;display:block;-webkit-user-drag:none}a{color:inherit}p{margin:0}",
  "h1,h2,h3{font-family:var(--serif);font-variation-settings:'SOFT' 60,'opsz' 72;font-weight:560;line-height:1.1;letter-spacing:-.02em;margin:0}",
  ":focus-visible{outline:2px solid var(--crust);outline-offset:3px;border-radius:6px}",
  ".hidden{display:none!important}",
  ".wrap{width:min(1160px,100% - 3rem);margin-inline:auto}",
  ".btn{display:inline-flex;align-items:center;justify-content:center;gap:.5rem;min-height:44px;padding:.65rem 1.35rem;font:600 .94rem/1 var(--sans);border:1.5px solid var(--espresso);border-radius:999px;cursor:pointer;text-decoration:none;background:var(--espresso);color:var(--flour);transition:transform .18s cubic-bezier(.2,.8,.2,1),box-shadow .18s,background .16s,border-color .16s,color .16s}",
  ".btn:hover{background:var(--crust);border-color:var(--crust);color:#fff;transform:translateY(-2px);box-shadow:0 8px 18px -8px rgba(158,90,39,.52)}.btn:active{transform:translateY(1px)}.btn:disabled{opacity:.55;cursor:wait;transform:none;box-shadow:none}",
  ".btn-soft{background:var(--surface);color:var(--espresso);border-color:var(--border-s)}",
  ".btn-soft:hover{background:var(--crust-soft);color:var(--crust-d);border-color:var(--crust);transform:translateY(-2px);box-shadow:0 8px 16px -10px rgba(158,90,39,.38)}",
  ".btn-block{width:100%}.btn-sm{min-height:38px;padding:.45rem 1rem;font-size:.88rem}",
  ".link{color:var(--crust-d);font-weight:600;text-decoration:underline;text-underline-offset:3px}",
  ".brand{display:flex;align-items:center;gap:.65rem;text-decoration:none}",
  ".brand img{width:38px;height:38px;border-radius:50%;border:1px solid rgba(250,247,242,.28);object-fit:cover}",
  ".brand b{font:600 1.25rem/1 var(--serif);color:var(--flour);letter-spacing:-.02em}",
  ".brand b i{font-style:normal;color:#dfb187}",
  ".panel{background:var(--surface);border:1px solid var(--border);border-radius:var(--r);padding:clamp(1.25rem,3vw,1.8rem);box-shadow:0 2px 8px rgba(35,24,18,.05)}",
  ".fl{display:grid;gap:.38rem;font-weight:600;font-size:.92rem}",
  ".field{width:100%;font:400 1rem var(--sans);color:var(--espresso);background:var(--flour);border:1px solid var(--border-s);border-radius:var(--rs);padding:.72rem .95rem;min-height:46px}",
  ".field:focus{outline:2px solid rgba(158,90,39,.24);border-color:var(--crust);background:var(--surface)}",
  ".err{color:#961e1e;font-weight:600;font-size:.92rem;background:#fdf0ee;border:1px solid #ecc0ba;border-radius:var(--rs);padding:.65rem .9rem}",
  ".price{white-space:nowrap;font:600 1.35rem var(--serif);font-variant-numeric:tabular-nums;letter-spacing:-.015em}",
  ".st{display:inline-block;padding:.2rem .72rem;border-radius:999px;font:600 .8rem var(--sans);background:var(--crust-soft);color:var(--crust-d)}",
  ".st.done-s{background:#e3f2e7;color:#1c5f32}.st.cancel{background:#fae7e4;color:#961e1e}.st.prog{background:#e4eef9;color:#1f4d7a}",
  "#cr-toasts{position:fixed;top:4.8rem;left:50%;transform:translateX(-50%);z-index:200;display:grid;gap:.5rem;width:max-content;max-width:92vw;pointer-events:none}",
  ".toast{background:var(--espresso);color:var(--flour);padding:.7rem 1.2rem;border-radius:999px;font-weight:600;font-size:.92rem;box-shadow:0 10px 24px -8px rgba(35,24,18,.35)}",
  ".toast.err{background:#8c1d1d}",
  ".ad-top{background:var(--espresso);color:var(--flour)}",
  ".ad-top .wrap{display:flex;align-items:center;gap:1rem;padding:.75rem 0}",
  ".ad-top .tagline{font:500 .86rem var(--sans);color:rgba(250,247,242,.72);margin-right:auto}",
  ".ad-wrap{padding:1.8rem 0 4rem}",
  ".stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:.9rem;margin-bottom:1.5rem}",
  ".stat{background:var(--surface);border:1.5px solid var(--border);border-radius:var(--r);padding:1rem 1.15rem;box-shadow:0 2px 8px rgba(35,24,18,.04);transition:transform .2s ease,box-shadow .2s ease,border-color .2s}",
  ".stat:hover{transform:translateY(-3px);border-color:var(--crust);box-shadow:0 14px 26px -14px rgba(158,90,39,.3)}",
  ".stat small{font:500 .84rem var(--sans);color:var(--ink-3)}",
  ".stat b{display:block;white-space:nowrap;font:600 1.6rem/1.15 var(--serif);font-variant-numeric:tabular-nums;margin-top:.3rem}",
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
  "@media (max-width:680px){.wrap{width:min(1160px,100% - 1.5rem)}.ad-top .wrap{gap:.6rem;padding:.65rem 0}.ad-top .tagline{font-size:.82rem}.ad-wrap{padding:1.2rem 0 3rem}.stats{grid-template-columns:repeat(2,minmax(0,1fr));gap:.65rem;margin-bottom:1.2rem}.stat{padding:.8rem .9rem}.stat:last-child:nth-child(odd){grid-column:1/-1}.stat b{font-size:1.3rem;white-space:normal;overflow-wrap:anywhere}.tools{flex-direction:column;align-items:stretch;gap:.55rem}.tools .field{max-width:none!important;width:100%}.ord{grid-template-columns:1fr;padding:1rem}.ord h3{font-size:1.12rem}.ord .meta,.ord ul{overflow-wrap:anywhere}.ord .side{justify-items:stretch;min-width:0;padding-top:.75rem;border-top:1px solid var(--border)}#ad-login{margin:2rem auto;padding:1.25rem}}",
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

  const html = `<section id="ad-main">${defaultWarn}<div class="stats" id="ad-stats"></div><div class="tools"><input id="ad-q" class="field" type="search" placeholder="Cari nomor, nama, atau WhatsApp"><select id="ad-status" class="field" style="max-width:240px"><option value="">Semua status</option>${statusOpts}</select><button id="ad-refresh" class="btn btn-sm btn-soft" type="button">Muat ulang</button><span id="ad-upd" style="color:var(--ink-3);font-size:.88rem"></span></div><div id="ad-list"><p class="panel" style="color:var(--ink-2)">Memuat pesanan...</p></div></section>`;

  const js = `(()=>{const $=s=>document.querySelector(s),rp=n=>'Rp '+Number(n).toLocaleString('id-ID'),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),st=${statusesJson};let tm=null,db=null,lastAt=0;async function api(p,d){const res=await fetch(p,d===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)});const j=await res.json().catch(()=>null);if(!j)throw new Error('Server API belum aktif.');if(!res.ok){const e=new Error(j.error||'Terjadi kesalahan.');e.status=res.status;throw e;}return j;}function toast(m,err){const el=document.createElement('div');el.className='toast'+(err?' err':'');el.textContent=m;$('#cr-toasts').append(el);setTimeout(()=>el.remove(),3000);}const fmt=v=>{const d=new Date(String(v).replace(' ','T'));return isNaN(d)?v:d.toLocaleString('id-ID',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});},sc=s=>s==='Selesai'?'done-s':s==='Dibatalkan'?'cancel':/^(Sedang|Siap|Pembayaran diterima)/.test(s)?'prog':'',waMsg=o=>'Halo '+(o.who||'kak')+', dari Crumb Rise. Pesanan #'+Number(o.id)+' ('+o.items.map(i=>i.name+' x'+i.qty).join(', ')+', total '+rp(o.total)+') saat ini berstatus: '+o.status+'.';async function load(){try{const q=encodeURIComponent($('#ad-q').value.trim()),f=encodeURIComponent($('#ad-status').value),r=await api('/api/admin?a=orders&q='+q+'&status='+f),s=r.stats;lastAt=Date.now();$('#ad-stats').innerHTML=[['Pesanan hari ini',s.today_orders],['Omzet hari ini',rp(s.today_revenue)],['Menunggu konfirmasi',s.waiting],['Sedang berjalan',s.active],['Pelanggan ber-akun',s.customers]].map(([l,v])=>'<div class="stat"><small>'+l+'</small><b>'+esc(v)+'</b></div>').join('');$('#ad-list').innerHTML=r.orders.length?r.orders.map(o=>'<article class="ord"><div><h3>#'+Number(o.id)+' '+esc(o.who||'-')+' <span class="tagg '+(o.is_guest?'':'m')+'">'+(o.is_guest?'Tanpa akun':'Akun')+'</span> <span class="st '+sc(o.status)+'">'+esc(o.status)+'</span></h3><div class="meta"><span>'+esc(fmt(o.created))+' &middot; '+(o.method==='antar'?'Antar':'Ambil di toko')+' &middot; '+(o.pay==='qris'?'QRIS':'Tunai')+(o.pickup?' &middot; '+esc(o.pickup):'')+'</span><span>WhatsApp: <a class="link" href="https://wa.me/'+esc(o.who_phone)+'?text='+encodeURIComponent(waMsg(o))+'" target="_blank" rel="noopener">+'+esc(o.who_phone)+' (Chat WA)</a></span>'+(o.address?'<span>Alamat: '+esc(o.address)+'</span>':'')+(o.note?'<span>Catatan: '+esc(o.note)+'</span>':'')+'</div><ul>'+o.items.map(i=>'<li>'+esc(i.name)+' &times; '+Number(i.qty)+' &mdash; '+rp(i.price*i.qty)+'</li>').join('')+'</ul></div><div class="side"><b class="price">'+rp(o.total)+'</b>'+(Number(o.delivery_fee)?'<small style="color:var(--ink-3)">termasuk ongkir '+rp(o.delivery_fee)+'</small>':'')+'<select class="field" data-id="'+Number(o.id)+'" aria-label="Ubah status pesanan '+Number(o.id)+'">'+st.map(x=>'<option'+(x===o.status?' selected':'')+'>'+esc(x)+'</option>').join('')+'</select></div></article>').join(''):'<p class="panel" style="color:var(--ink-2)">Belum ada pesanan yang cocok.</p>';$('#ad-upd').textContent='Diperbarui '+new Date().toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'});}catch(e){if(e.status===401){clearInterval(tm);location.reload();}else toast(e.message,true);}}$('#ad-list').addEventListener('change',async e=>{const sel=e.target.closest('select[data-id]');if(!sel)return;try{await api('/api/admin?a=status',{id:Number(sel.dataset.id),status:sel.value});toast('Status pesanan #'+sel.dataset.id+' diperbarui.');load();}catch(err){toast(err.message,true);load();}});$('#ad-q').addEventListener('input',()=>{clearTimeout(db);db=setTimeout(load,300);});$('#ad-status').addEventListener('change',load);$('#ad-refresh').addEventListener('click',load);$('#ad-out').addEventListener('click',async()=>{await api('/api/admin?a=logout',{}).catch(()=>{});clearInterval(tm);location.reload();});document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-lastAt>30000)load();});load();tm=setInterval(()=>{if(!document.hidden)load();},30000);})();`;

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
