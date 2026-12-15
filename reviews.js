// Reviews: a stack of quote cards. Drag or flick the top card away, or use the buttons or
// arrow keys; the next one lifts into place and the deck loops. The deck is as tall as its
// longest quote, so nothing below it moves.
(() => {
  const deck = document.querySelector('.rv');
  if (!deck) return;
  const stack = deck.querySelector('.rv-stack');
  const cards = [...stack.querySelectorAll('.rv-card')];
  const n = cards.length, DEPTH = 3, EASE = 'cubic-bezier(.16,1,.3,1)';
  const count = deck.querySelector('.rv-count b');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let pos = 0, busy = false;
  const at = k => ((k % n) + n) % n;
  const depthOf = i => at(i - pos);
  const rest = (c, d) => {
    const tilt = (cards.indexOf(c) % 2 ? -1 : 1);
    c.style.zIndex = String(DEPTH + 1 - d);
    c.style.opacity = d < DEPTH ? '1' : '0';
    c.style.transform = reduce ? 'none'
      : `translateY(${Math.min(d, DEPTH) * 14}px) scale(${1 - Math.min(d, DEPTH) * 0.045}) rotate(${d === 0 ? 0 : tilt * (1.2 + d * 0.6)}deg)`;
    c.classList.toggle('rv-on', d === 0);
    c.setAttribute('aria-hidden', d === 0 ? 'false' : 'true');
  };
  const layout = () => { cards.forEach((c, i) => rest(c, depthOf(i))); count.textContent = String(pos + 1); };
  const anim = (c, on) => { c.style.transition = on ? `transform .55s ${EASE}, opacity .45s ${EASE}` : 'none'; };

  const next = (dir = -1) => {
    if (busy) return; busy = true;
    const c = cards[pos];
    anim(c, true);
    c.style.transform = reduce ? 'none' : `translateX(${dir * 480}px) rotate(${dir * 14}deg)`;
    c.style.opacity = '0';
    pos = at(pos + 1);
    cards.forEach((o, i) => { if (o !== c) { anim(o, true); rest(o, depthOf(i)); } });
    count.textContent = String(pos + 1);
    setTimeout(() => {
      anim(c, false); rest(c, DEPTH); c.offsetHeight;          // slip it in at the back, unseen
      anim(c, true); rest(c, depthOf(cards.indexOf(c)));
      busy = false;
    }, 420);
  };
  const prev = () => {
    if (busy) return; busy = true;
    pos = at(pos - 1);
    const c = cards[pos];
    anim(c, false);
    c.style.zIndex = String(DEPTH + 2);
    c.style.opacity = '0';
    c.style.transform = reduce ? 'none' : 'translateX(-420px) rotate(-12deg)';
    c.offsetHeight;
    cards.forEach((o, i) => { anim(o, true); rest(o, depthOf(i)); });
    count.textContent = String(pos + 1);
    setTimeout(() => { busy = false; }, 450);
  };

  deck.querySelector('.rv-next').addEventListener('click', () => next(-1));
  deck.querySelector('.rv-prev').addEventListener('click', prev);
  deck.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') { e.preventDefault(); next(-1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
  });

  // Drag the top card sideways; far or fast enough throws it.
  let drag = null;
  stack.addEventListener('pointerdown', e => {
    const c = e.target.closest('.rv-card.rv-on');
    if (!c || busy) return;
    drag = { c, x: e.clientX, t: performance.now(), lx: e.clientX, lt: performance.now(), v: 0 };
    anim(c, false); c.setPointerCapture(e.pointerId); c.classList.add('drag');
  });
  stack.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, now = performance.now();
    drag.v = (e.clientX - drag.lx) / Math.max(1, now - drag.lt); drag.lx = e.clientX; drag.lt = now;
    drag.c.style.transform = `translateX(${dx}px) rotate(${reduce ? 0 : Math.max(-9, Math.min(9, dx / 240 * 9))}deg)`;
  });
  const end = e => {
    if (!drag) return;
    const { c } = drag, dx = e.clientX - drag.x, v = drag.v;
    drag = null; c.classList.remove('drag');
    if (Math.abs(dx) > 110 || Math.abs(v) > 0.6) next(Math.sign(Math.abs(v) > 0.6 ? v : dx) || -1);
    else { anim(c, true); rest(c, 0); }
  };
  stack.addEventListener('pointerup', end);
  stack.addEventListener('pointercancel', end);

  layout();
})();
