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
  }

})();
