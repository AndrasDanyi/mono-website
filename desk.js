// Desk hero: fit the meeting screen into the photo's MacBook display, run the notch prompter,
// and handle the sticky header (background once scrolled, Get Mono menu).
(() => {
  const top = document.querySelector('.top');
  if (top) {
    const get = top.querySelector('.get'), btn = get.querySelector('.get-btn');
    const set = open => { get.classList.toggle('open', open); btn.setAttribute('aria-expanded', String(open)); };
    const onScroll = () => { top.classList.toggle('scrolled', scrollY > 8); if (get.classList.contains('open')) set(false); };
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
    btn.addEventListener('click', e => { e.stopPropagation(); set(!get.classList.contains('open')); });
    document.addEventListener('click', e => { if (!get.contains(e.target)) set(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
  }

  const root = document.querySelector('.dh');
  if (!root) return;
  const disp = root.querySelector('.dh-screen'), scr = root.querySelector('.mk-screen');
  new ResizeObserver(() => scr.style.setProperty('--ss', String(disp.clientWidth / 796))).observe(disp);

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
