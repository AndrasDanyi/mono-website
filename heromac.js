// Hero laptop: the menu bar clock shows the visitor's real date and time, and the prompter
// text scrolls up a line at a time, like Mono following someone reading.
(() => {
  const clk = document.querySelector('.hm-clock');
  if (clk) {
    const tick = () => {
      const d = new Date();
      const day = d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }).replace(/,/g, '');
      clk.textContent = day + '  ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    };
    tick(); setInterval(tick, 15000);
  }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // Step up a line at a time until the last line is in the reading spot, hold a beat, then
  // fade the text out, put it back at the start and fade it in again.
  const scroll = (text, view) => {
    let line = 0;
    text.style.transition = 'transform .9s cubic-bezier(.45,0,.2,1), opacity .6s ease';
    const next = () => {
      const lh = parseFloat(getComputedStyle(text).lineHeight);
      if (!lh || !view.clientHeight) { setTimeout(next, 1800); return; }   // hidden at this width
      const shown = Math.max(1, Math.floor(view.clientHeight / lh));
      const last = Math.max(0, Math.round(text.scrollHeight / lh) - shown);
      if (line < last) {
        line++;
        text.style.transform = `translateY(${-line * lh}px)`;
        setTimeout(next, line === last ? 3000 : 1800);
        return;
      }
      text.style.opacity = '0';
      setTimeout(() => {
        line = 0;
        text.style.transition = 'none';
        text.style.transform = 'translateY(0)';
        text.offsetHeight;
        text.style.transition = 'transform .9s cubic-bezier(.45,0,.2,1), opacity .6s ease';
        text.style.opacity = '1';
        setTimeout(next, 2400);
      }, 650);
    };
    setTimeout(next, 1800);
  };
  [['.hm-text', '.hm-view'], ['.ph-text', '.ph-view']].forEach(([t, v]) => {
    const text = document.querySelector(t), view = document.querySelector(v);
    if (text && view) scroll(text, view);
  });
})();

// Phones: the prompter hangs from the top of the page like a notch, and the header stays out of
// the way until it has scrolled off.
(() => {
  const n = document.querySelector('.ph-notch');
  if (!n) return;
  // Worked out from where the notch is right now (not from change events), so turning the
  // phone or resizing can never leave the header stuck hidden.
  let q = 0;
  const check = () => {
    q = 0;
    const r = n.getBoundingClientRect();
    document.documentElement.classList.toggle('notch-on', r.height > 0 && r.bottom > 0);
  };
  const soon = () => { if (!q) q = requestAnimationFrame(check); };
  addEventListener('scroll', soon, { passive: true });
  addEventListener('resize', soon);
  addEventListener('orientationchange', () => setTimeout(check, 300));
  addEventListener('pageshow', check);
  new ResizeObserver(soon).observe(document.documentElement);
  check();
})();

// The script window can be dragged around the screen (it may hang off the bottom).
(() => {
  const win = document.querySelector('.hm-win'), screen = document.querySelector('.hm-screen');
  if (!win || !screen) return;
  let s = null;
  win.addEventListener('pointerdown', e => {
    const W = screen.clientWidth;
    s = { x: e.clientX, y: e.clientY, l: win.offsetLeft / W * 100, t: win.offsetTop / W * 100, W, id: e.pointerId };
    win.setPointerCapture(e.pointerId); win.classList.add('drag'); e.preventDefault();
  });
  win.addEventListener('pointermove', e => {
    if (!s) return;
    const scale = screen.getBoundingClientRect().width / s.W;     // the hero may be scaled
    const l = s.l + (e.clientX - s.x) / scale / s.W * 100, t = s.t + (e.clientY - s.y) / scale / s.W * 100;
    const w = win.offsetWidth / s.W * 100;                        // window width, in screen %
    win.style.left = Math.min(Math.max(l, 0), 100 - w) + 'cqw';   // keep it on the screen sideways
    win.style.top = Math.min(Math.max(t, 1.6), 40) + 'cqw';
  });
  const end = () => { if (s) { s = null; win.classList.remove('drag'); } };
  win.addEventListener('pointerup', end); win.addEventListener('pointercancel', end);
  // Double-click (or double-tap) glides it back to where it started.
  win.addEventListener('dblclick', () => {
    win.classList.add('home');
    win.style.left = ''; win.style.top = '';
    setTimeout(() => win.classList.remove('home'), 600);
  });
})();
