// The same way home in every big game: a small tab on the left edge. It asks before leaving, so a stray thumb never ends a run.
(() => {
  let ipad = false; try { ipad = sessionStorage.getItem('pb.from') === 'ipad'; } catch (e) { /* private mode */ }
  const HOME = ipad ? '../../ipad/' : '../../';
  const css = `#pbHome{position:fixed;left:0;top:50%;transform:translateY(-50%);z-index:2147483000;width:calc(34px + env(safe-area-inset-left,0px));height:52px;padding:0 4px 0 env(safe-area-inset-left,0px);border:1.5px solid rgba(255,255,255,.4);border-left:0;border-radius:0 16px 16px 0;background:rgba(18,20,30,.5);color:#fff;display:grid;place-items:center;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;opacity:.75}
#pbHome:hover,#pbHome:focus-visible{opacity:1}#pbHome::after{content:"";position:absolute;inset:-8px -10px -8px 0}#pbHome svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
#pbLeave{position:fixed;inset:0;z-index:2147483001;display:none;align-items:center;justify-content:center;padding:20px;background:rgba(8,9,15,.66);font-family:-apple-system,system-ui,"Segoe UI",sans-serif;touch-action:none}#pbLeave.on{display:flex}
#pbLeave>div{width:min(100%,340px);padding:22px;border-radius:22px;background:#23262f;color:#fff;text-align:center;box-shadow:0 24px 70px rgba(0,0,0,.6)}#pbLeave b{display:block;font-size:21px;font-weight:800;letter-spacing:-.01em;margin:0 0 6px}#pbLeave p{margin:0 0 18px;font-size:15px;line-height:1.4;color:rgba(255,255,255,.72)}
#pbLeave a,#pbLeave button{display:flex;align-items:center;justify-content:center;width:100%;min-height:52px;margin:10px 0 0;border:0;border-radius:14px;font:700 17px -apple-system,system-ui,"Segoe UI",sans-serif;text-decoration:none;cursor:pointer;color:#fff;background:rgba(255,255,255,.12)}#pbLeave button{background:#b8e06a;color:#14170c}#pbLeave :focus-visible,#pbHome:focus-visible{outline:3px solid #b8e06a;outline-offset:2px}`;
  const start = () => {
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    const tab = document.createElement('button'); tab.id = 'pbHome'; tab.type = 'button'; tab.setAttribute('aria-label', 'PocketBoy home'); tab.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11.5 12 4l8 7.5M6.5 10v9.5h11V10"/></svg>';
    const box = document.createElement('div'); box.id = 'pbLeave'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Leave this game'); box.innerHTML = `<div><b>Back to PocketBoy?</b><p>You will leave this game and see all your games.</p><button type="button">Keep playing</button><a href="${HOME}">PocketBoy home</a></div>`;
    document.body.append(tab, box); const keep = box.querySelector('button');
    const show = (on) => { box.classList.toggle('on', on); if (on) { window.dispatchEvent(new Event('blur')); keep.focus({ preventScroll: true }); } else document.activeElement && document.activeElement.blur(); };
    // Games listen to pointers and keys on the whole page; nothing pressed here may reach them.
    for (const el of [tab, box]) for (const n of ['pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'touchstart', 'touchmove', 'touchend', 'click', 'keydown', 'keyup']) el.addEventListener(n, (e) => { e.stopPropagation(); if (n === 'keydown' && e.key === 'Escape') show(false); }, { passive: true });
    tab.addEventListener('click', () => show(true)); keep.addEventListener('click', () => show(false)); box.addEventListener('click', (e) => { if (e.target === box) show(false); });
    document.querySelectorAll('a[href="../../"], a[href="../"]').forEach((a) => a.setAttribute('href', HOME));
  };
  if (document.body) start(); else addEventListener('DOMContentLoaded', start);
})();
