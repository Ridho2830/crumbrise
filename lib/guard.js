// Client-side anti-inspect deterrent shared across all storefront pages and SSR admin views.
export const GUARD_SCRIPT = `(() => {
  const stop = e => { e.preventDefault(); e.stopPropagation(); return false; };

  document.addEventListener('contextmenu', stop, true);
  document.addEventListener('dragstart', e => {
    const el = e.target && e.target.nodeType === 1 ? e.target : e.target && e.target.parentElement;
    if (!el || !el.closest('input,textarea,[contenteditable]')) stop(e);
  }, true);

  document.addEventListener('keydown', e => {
    const k = (e.key || '').toLowerCase();
    const c = e.code || '';
    const mod = e.ctrlKey || e.metaKey;
    const isF12 = k === 'f12' || c === 'F12' || e.keyCode === 123;
    const isDevCombo =
      (e.ctrlKey && e.shiftKey && (['i', 'j', 'c', 'k', 'm', 'e'].includes(k) || ['KeyI', 'KeyJ', 'KeyC', 'KeyK', 'KeyM', 'KeyE'].includes(c))) ||
      (e.metaKey && e.altKey && (['i', 'j', 'c', 'k', 'u', 'e'].includes(k) || ['KeyI', 'KeyJ', 'KeyC', 'KeyK', 'KeyU', 'KeyE'].includes(c)));
    const isSourceOrSave = mod && !e.shiftKey && !e.altKey && (k === 'u' || k === 's' || c === 'KeyU' || c === 'KeyS');

    if (isF12 || isDevCombo || isSourceOrSave) stop(e);
  }, true);

  let lockEl = null;
  function showLock() {
    if (lockEl) return;
    lockEl = document.createElement('div');
    lockEl.id = 'cr-guard';
    lockEl.setAttribute('role', 'alert');
    lockEl.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;padding:1.5rem;background:#231812;color:#faf7f2;text-align:center;font:500 1rem/1.6 Figtree,system-ui,sans-serif';
    lockEl.innerHTML = '<div style="max-width:26rem"><p style="font:600 1.45rem/1.2 Fraunces,Georgia,serif;margin:0 0 .5rem">Akses inspeksi dinonaktifkan</p><p style="margin:0;color:rgba(250,247,242,.75)">Tutup Developer Tools untuk kembali menggunakan halaman ini.</p></div>';
    (document.body || document.documentElement).appendChild(lockEl);
    try { console.clear(); } catch (_) {}
  }
  function hideLock() {
    if (!lockEl) return;
    lockEl.remove();
    lockEl = null;
  }

  setInterval(() => {
    if (document.hidden) return;
    const t0 = performance.now();
    debugger;
    if (performance.now() - t0 > 100) {
      const t1 = performance.now();
      debugger;
      if (performance.now() - t1 > 80) showLock();
    } else {
      hideLock();
    }
  }, 1000);
})();`;
