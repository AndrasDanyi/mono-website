// Sticky header: dark background once scrolled, and the Get Mono menu (Mac or iPhone).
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
    // Narrow windows: the section links fold into a menu button.
    const nb = top.querySelector('.nav-btn');
    if (nb) {
      const setN = open => { top.classList.toggle('nav-open', open); nb.setAttribute('aria-expanded', String(open)); };
      nb.addEventListener('click', e => { e.stopPropagation(); set(false); setN(!top.classList.contains('nav-open')); });
      top.querySelectorAll('.menu a').forEach(a => a.addEventListener('click', () => setN(false)));
      btn.addEventListener('click', () => setN(false));
      document.addEventListener('click', e => { if (!top.contains(e.target)) setN(false); });
      document.addEventListener('keydown', e => { if (e.key === 'Escape') setN(false); });
      matchMedia('(max-width:900px)').addEventListener('change', () => setN(false));
    }
  }

})();
