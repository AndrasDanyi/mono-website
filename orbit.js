// Orbit hero: lay out the stage for the window width, and run the notch prompter in the laptop mockup.
(() => {
  const root = document.querySelector('.oh');
  if (!root) return;
  // Keep a fixed size; phones get their own stacked layout. The stage
  // takes the window's width: the laptop crops at the edges, and side pieces that would be cut
  // off are hidden instead.
  const stage = root.querySelector('.oh-stage');
  const q = sel => root.querySelector(sel);
  const fits = (el, m) => el.offsetLeft - m >= 0 && el.offsetLeft + el.offsetWidth + m <= stage.offsetWidth;
  function layout() {
    const w = root.clientWidth, phone = w < 700;
    root.classList.toggle('phone', phone);
    if (phone) return; // phone layout is plain CSS: a stacked column, nothing scaled
    const sc = 0.85, sw = w / sc;
    root.style.setProperty('--oh-s', String(sc));
    root.style.setProperty('--oh-w', sw + 'px');
    // The headline shrinks on its own when it wouldn't fit; the text below moves up with it.
    const k = Math.min(1, (sw - 60) / 1180);
    root.style.setProperty('--oh-k', String(k));
    root.style.setProperty('--oh-up', ((1 - k) * 176) + 'px');
    // Both cards or neither: one card alone looks lopsided.
    const L = fits(q('.cardL'), 34) && fits(q('.cardR'), 34), R = L;
    q('.cardL').classList.toggle('gone', !L); root.classList.toggle('no-l', !L);
    q('.cardR').classList.toggle('gone', !R); root.classList.toggle('no-r', !R);
    q('.badge').classList.toggle('gone', !fits(q('.badge'), 10));
  }
  new ResizeObserver(layout).observe(root);

  // Notch prompter: step through the script lines, then snap back to the start.
  const col = root.querySelector('.mk-col');
  if (!col) return;
  const ls = [...col.children], n = ls.length / 2, lh = 24;
  let i = 0;
  const show = () => { ls.forEach((l, k) => l.classList.toggle('on', k === i)); col.style.transform = 'translateY(' + -i * lh + 'px)'; };
  show();
  if (navigator.webdriver || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  setInterval(() => {
    i++; show();
    if (i === n) setTimeout(() => { col.classList.add('snap'); i = 0; show(); col.offsetHeight; col.classList.remove('snap'); }, 950);
  }, 2000);
})();
