// Feature film: the section is pinned and split into one stretch of scroll per feature.
// Scrolling into a feature plays the video on to it (real playback, so it stays smooth)
// and stops at the end of that feature's shot; its caption rises in. Scrolling back plays the
// film backwards to the previous feature, using a reversed copy of the video (browsers can't
// play a video backwards smoothly, but they can play a reversed file forwards).
(() => {
  const root = document.querySelector('.film');
  if (!root) return;
  const run = root.querySelector('.film-run'), frame = root.querySelector('.film-frame');
  const v = root.querySelector('video'), shade = root.querySelector('.film-shade');
  const intro = root.querySelector('.film-intro');
  // Narrow or portrait windows get a plain stacked list of features instead (.fm): nothing pins,
  // the big film never loads, and each feature's own short clip plays while it's on screen.
  const narrow = matchMedia('(max-width:900px),(max-aspect-ratio:1/1)');
  const clips = [...root.querySelectorAll('.fm video')];
  if (clips.length) {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const cio = new IntersectionObserver(es => es.forEach(e => {
      const c = e.target;
      if (e.isIntersecting && narrow.matches && !still) {
        if (!c.src) c.src = c.dataset.src;
        const r = c.play(); if (r) r.catch(() => {});   // plays once and holds on its last frame
      } else if (c.src) { c.pause(); c.currentTime = 0; }   // replays next time it comes into view
    }), { threshold: 0.5 });
    clips.forEach(c => {
      cio.observe(c);
      // The still sits behind the video, and the video stays hidden until its first frame is
      // ready, so a card is never blank while a clip loads.
      const m = c.parentElement;
      if (c.poster) m.style.backgroundImage = `url("${c.poster}")`;
      c.classList.add('wait');
      c.addEventListener('loadeddata', () => c.classList.remove('wait'), { once: true });
    });
    // The list is a swipeable carousel: dots follow it, the arrows step one feature.
    const list = root.querySelector('.fm-list'), dots = [...root.querySelectorAll('.fm-dots i')];
    // Cards snap to the centre (the first and last to the edges), so both neighbours peek in.
    const mid = li => li.offsetLeft + li.offsetWidth / 2;
    const cur = () => { const c = list.scrollLeft + list.clientWidth / 2; let best = 0;
      [...list.children].forEach((li, k) => { if (Math.abs(mid(li) - c) < Math.abs(mid(list.children[best]) - c)) best = k; }); return best; };
    const mark = () => { const n = cur(); dots.forEach((d, k) => d.classList.toggle('on', k === n));
      root.querySelector('.fm-prev').disabled = n <= 0; root.querySelector('.fm-next').disabled = n >= list.children.length - 1; };
    list.addEventListener('scroll', mark, { passive: true }); mark();
    const goTo = n => { const li = list.children[Math.max(0, Math.min(list.children.length - 1, n))]; list.scrollTo({ left: mid(li) - list.clientWidth / 2, behavior: 'smooth' }); };
    root.querySelector('.fm-prev').addEventListener('click', () => goTo(cur() - 1));
    root.querySelector('.fm-next').addEventListener('click', () => goTo(cur() + 1));
  }
  const caps = [...root.querySelectorAll('.film-cap')], ticks = [...root.querySelectorAll('.film-nav li')];
  const HOLDS = caps.map(c => c.dataset.hold.split(',').map(Number));
  const END = 32.8, CATCH_UP = 2.5;   // playback rate when it has to cover more than one feature
  // data-no-intro: no opening step; the first feature plays as soon as the film pins.
  // It also has no closing shot: the last feature is the last step, so leaving never sits on a blank list.
  const FIRST = root.hasAttribute('data-no-intro') ? 1 : 0, LAST = caps.length + (FIRST ? 0 : 1);
  const steps = LAST + 1 - FIRST;
  // data-flat: the section doesn't pin at all. Scrolling down the page passes straight through;
  // features change with a sideways swipe, the arrow keys, the list or the arrow buttons.
  const FLAT = root.hasAttribute('data-flat');     // (intro,) each feature, the closing shot

  // The film is heavy, so it only starts loading once the visitor scrolls (or the section gets
  // close); until then the first frame shows as a still. The reversed copy follows after it.
  let loading = false;
  const load = () => {
    if (loading || narrow.matches) return; loading = true;
    removeEventListener('scroll', onFirstScroll); io.disconnect();
    v.src = innerWidth >= 1100 ? v.dataset.lg : v.dataset.sm;
    wake();
    setTimeout(loadRev, 6000);
  };
  const onFirstScroll = () => { if (scrollY > 40) load(); };
  addEventListener('scroll', onFirstScroll, { passive: true });
  narrow.addEventListener('change', () => { if (!narrow.matches && scrollY > 40) load(); });
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) load(); }, { rootMargin: '150% 0px' });
  io.observe(root);
  let woke = false;
  const wake = () => { if (woke || !v.src) return; v.muted = true; const r = v.play(); if (r) r.then(() => { woke = true; if (stopAt === null) v.pause(); }).catch(() => {}); };
  wake(); addEventListener('touchend', wake, { passive: true }); addEventListener('pointerup', wake, { passive: true });
  v.addEventListener('loadeddata', () => root.classList.add('ready'), { once: true });

  // The reversed copy, stacked under the film. It loads once the film itself has.
  const rv = document.createElement('video');
  rv.className = 'film-rev'; rv.muted = true; rv.playsInline = true; rv.preload = 'auto';
  rv.setAttribute('muted', ''); rv.setAttribute('playsinline', ''); rv.setAttribute('aria-hidden', 'true');
  v.after(rv);
  const loadRev = () => { if (!rv.src && v.src) rv.src = innerWidth >= 1100 ? v.dataset.lgRev : v.dataset.smRev; };
  v.addEventListener('canplaythrough', loadRev, { once: true });
  const FPS = 30, REWIND = 2.5;
  const dur = () => v.duration || 33;
  const revAt = t => Math.max(0, dur() - 1 / FPS - t);   // the reversed file's time for film time t

  // Where each step starts and stops in the film.
  const startOf = i => i === 0 ? 0 : i <= caps.length ? HOLDS[i - 1][0] - 0.9 : HOLDS[caps.length - 1][1];
  const endOf = i => i === 0 ? 0 : i <= caps.length ? HOLDS[i - 1][1] : END;

  let step = -1, stopAt = null, onStop = null;   // onStop: called when a shot finishes playing
  const play = (to, rate) => {
    stopAt = to; v.playbackRate = rate;
    const r = v.play(); if (r) r.catch(() => {});
  };
  // Stop exactly at the target, checked every frame while playing.
  // While fast-forwarding through the rest of a shot, the next caption waits until we're there.
  let fastUntil = null, pendingStep = null;
  const showStep = n => {
    caps.forEach((c, i) => c.classList.toggle('on', i === n - 1));
    ticks.forEach((t, i) => t.classList.toggle('on', i === n - 1));
    root.classList.toggle('mid', n > 0 && n <= caps.length);
  };
  let rewinding = null;   // { to, step } while the reversed copy is playing
  const finishRewind = t => {
    const r = rewinding; rewinding = null;
    rv.pause();
    v.currentTime = t;
    v.addEventListener('seeked', () => { if (!rewinding) root.classList.remove('rev'); }, { once: true });
    if (r && r.step !== null) showStep(r.step);
  };
  const watch = () => {
    if (rewinding && root.classList.contains('rev')) {
      // Done when it reaches the target, when the reversed file runs out (going all the way back
      // to the start), or, as a safety net, when it has taken much longer than it should.
      const t = dur() - 1 / FPS - rv.currentTime;
      if (t <= rewinding.to + 0.02 || rv.ended || performance.now() > rewinding.deadline) finishRewind(rewinding.to);
    }
    if (stopAt !== null) {
      if (fastUntil !== null && v.currentTime >= fastUntil - 0.05) {
        fastUntil = null; v.playbackRate = 1;
        if (pendingStep !== null) { showStep(pendingStep); pendingStep = null; }
      }
      if (v.currentTime >= stopAt - 0.02) { v.pause(); stopAt = null; if (onStop) onStop(); }
      else if (fastUntil === null && v.playbackRate > 1 && stopAt - v.currentTime < 1.2) v.playbackRate = 1;
    }
    requestAnimationFrame(watch);
  };
  requestAnimationFrame(watch);

  function go(next) {
    if (next === step) return;
    const prev = step; step = next;
    root.dataset.step = String(next);
    fastUntil = null; pendingStep = null;
    if (rewinding) {
      // Changed our mind mid-rewind: carry on from the frame we're on.
      const t = dur() - 1 / FPS - rv.currentTime;
      rewinding.step = null; finishRewind(Math.max(0, t));
    }
    if (prev < 0) { showStep(next); v.currentTime = endOf(next); return; }   // first look: just show it
    if (next === prev + 1 && stopAt !== null && v.currentTime < stopAt - 0.3) {
      // Moved on while this shot is still playing: speed through the rest of it, then carry
      // on into the next one at normal speed.
      fastUntil = stopAt; pendingStep = next;
      caps.forEach(c => c.classList.remove('on'));
      ticks.forEach((t, i) => t.classList.toggle('on', i === next - 1));   // the list moves on right away
      play(endOf(next), 4);
      return;
    }
    ticks.forEach((t, i) => t.classList.toggle('on', i === next - 1));
    if (next > prev) {
      showStep(next);
      // forward: play on from wherever we are; faster if it skips a feature
      if (v.currentTime < startOf(next) - 4) v.currentTime = Math.max(v.currentTime, startOf(next) - 1.5);
      play(endOf(next), next - prev > 1 ? CATCH_UP : 1);   // more than one only via the list
    } else {
      // back: play the film backwards to the end of that feature's shot
      v.pause(); stopAt = null;
      const to = endOf(next);
      if (rv.readyState >= 2 && v.currentTime - to > 0.05) {
        caps.forEach(c => c.classList.remove('on'));
        rewinding = { to, step: next, deadline: performance.now() + ((v.currentTime - to) / REWIND) * 1000 + 1500 };
        rv.currentTime = revAt(v.currentTime);
        rv.playbackRate = REWIND;
        rv.addEventListener('seeked', () => {
          if (!rewinding) return;
          root.classList.add('rev');
          const r = rv.play(); if (r) r.catch(() => {});
        }, { once: true });
      } else {
        // the reversed copy isn't loaded yet: jump to the start of that shot and replay it
        v.currentTime = Math.max(0, startOf(next));
        if (next === 0) showStep(0); else play(endOf(next), 1.25);
      }
    }
  }

  const posOf = i => run.getBoundingClientRect().top + scrollY + ((i - FIRST + 0.5) / steps) * (run.offsetHeight - frame.clientHeight);
  const stepAt = () => {
    const r = run.getBoundingClientRect(), range = Math.max(1, r.height - frame.clientHeight);
    if (FIRST && r.top > 1) return 0;   // not there yet: waiting at the film's first frame
    return FIRST + Math.floor(Math.min(0.9999, Math.max(0, -r.top / range)) * steps);
  };
  const pinned = () => { const r = run.getBoundingClientRect(); return r.top <= 1 && r.bottom >= innerHeight - 1; };

  // One gesture, one feature: while the film is pinned, a scroll of any size moves exactly one
  // step. A trackpad keeps sending wheel events for a second after the swipe (momentum), so the
  // next step only unlocks once the wheel has been quiet for a moment. Before the first feature
  // and after the last one the page scrolls normally, so you can always leave.
  let locked = false, quietTimer = 0, unlockAt = 0, lockedAt = 0, lockDir = 0, lastMag = 0, sawDecay = false;
  // While locked, the page is held where the step put it. Chrome won't let us cancel the rest of a
  // fling that started outside the film, so instead any scroll it causes is undone each frame.
  let hold = null;
  const lock = dir => {
    hold = scrollY;
    locked = true; lockedAt = performance.now(); unlockAt = lockedAt + 900;
    lockDir = dir || 0; lastMag = 0; sawDecay = false;
    clearTimeout(quietTimer); quietTimer = setTimeout(release, 220);
  };
  // Momentum only ever fades in the direction you swiped. A wheel event the other way, or one
  // that gets clearly stronger after the swipe has been fading, is a new swipe, so it shouldn't
  // be swallowed by the lock (that's what made quick back-and-forth swipes get stuck).
  const newGesture = (dir, mag) => {
    const t = performance.now() - lockedAt;
    // Only a swipe the other way counts as new while locked: a second swipe the same way, however
    // quick, waits for the first to settle, so a fast flick never skips a feature.
    // A same-way swipe counts too once the last one's momentum has clearly faded and the wheel
    // picks up again: otherwise swiping again during a long trackpad fling felt stuck.
    let fresh = lockDir && dir !== lockDir && t > 180;
    if (!fresh && dir === lockDir && t > 450 && sawDecay && mag > Math.max(lastMag * 2, 8)) fresh = true;
    if (lastMag && mag < lastMag) sawDecay = true;
    lastMag = mag;
    return fresh;
  };
  function release() {
    const wait = unlockAt - performance.now();
    if (wait > 0) { quietTimer = setTimeout(release, wait); return; }
    locked = false; hold = null;
  }
  const move = dir => {
    const cur = step < 0 ? stepAt() : step, to = cur + dir;
    if (to < FIRST || to > LAST) return false;           // let the page scroll out
    scrollTo({ top: posOf(to), behavior: 'instant' });
    return true;
  };
  // Arriving: the first wheel event after the film pins lands on the first (or last) step and
  // swallows the rest of that fling, so a fast scroll from above never skips into the features.
  let wheelPinned = pinned();
  addEventListener('wheel', e => {
    if (FLAT) return;
    const p = pinned(), arrived = p && !wheelPinned;
    wheelPinned = p;
    if (!p || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
    const dir = Math.sign(e.deltaY);
    if (!dir) return;
    if (arrived && !locked) {
      e.preventDefault();
      const top = run.getBoundingClientRect().top + scrollY;
      scrollTo({ top: dir > 0 ? top : posOf(LAST), behavior: 'instant' });
      lock(dir);
      return;
    }
    if (locked) {
      if (newGesture(dir, Math.abs(e.deltaY))) { locked = false; hold = null; clearTimeout(quietTimer); }
      else { e.preventDefault(); clearTimeout(quietTimer); quietTimer = setTimeout(release, 220); return; }
    }
    const cur = step < 0 ? stepAt() : step;
    if ((dir < 0 && cur <= FIRST) || (dir > 0 && cur === LAST)) return;
    e.preventDefault();
    if (move(dir)) lock(dir);
  }, { passive: false });

  let touchY = null;
  if (!FLAT) addEventListener('touchstart', e => { touchY = pinned() ? e.touches[0].clientY : null; }, { passive: true });
  if (!FLAT) addEventListener('touchmove', e => {
    if (touchY === null) return;
    const dy = touchY - e.touches[0].clientY, dir = Math.sign(dy);
    const cur = step < 0 ? stepAt() : step;
    if ((dir < 0 && cur <= FIRST) || (dir > 0 && cur === LAST)) { touchY = null; return; }
    e.preventDefault();
    if (Math.abs(dy) > 40 && !locked) { move(dir); lock(dir); touchY = null; }
  }, { passive: false });

  if (!FLAT) addEventListener('keydown', e => {
    if (!pinned() || e.target.closest('input,textarea,select,[contenteditable]')) return;
    const dir = ['ArrowDown', 'PageDown', ' '].includes(e.key) && !e.shiftKey ? 1
      : ['ArrowUp', 'PageUp'].includes(e.key) || (e.key === ' ' && e.shiftKey) ? -1 : 0;
    if (!dir) return;
    const cur = step < 0 ? stepAt() : step;
    if ((dir < 0 && cur <= FIRST) || (dir > 0 && cur === LAST)) return;
    e.preventDefault(); move(dir);
  });

  // Coming in with momentum from above or below lands on the first or last step, not mid-film.
  let wasAbove = run.getBoundingClientRect().top > 0, wasBelow = run.getBoundingClientRect().bottom < innerHeight;
  // Links elsewhere on the page (the menu, buttons) jump straight to where they point, behind
  // a quick fade, instead of scrolling through the film and playing every feature on the way.
  let silent = false;
  const veil = document.createElement('div');
  veil.className = 'page-veil'; veil.setAttribute('aria-hidden', 'true');
  document.body.appendChild(veil);
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || narrow.matches || FLAT) return;
    const id = a.getAttribute('href').slice(1), target = id && document.getElementById(id);
    if (!target) return;
    // Only fade when the way there passes through the film; otherwise just scroll there.
    const from = scrollY, to = target.getBoundingClientRect().top + scrollY;
    const r0 = run.getBoundingClientRect().top + scrollY + 2, r1 = r0 + run.offsetHeight - innerHeight - 4;
    if (Math.max(from, to) <= r0 || Math.min(from, to) >= r1) return;
    e.preventDefault();
    history.pushState(null, '', '#' + id);
    veil.classList.add('on');
    setTimeout(() => {
      silent = true;
      v.pause(); stopAt = null; fastUntil = null; pendingStep = null;
      if (rewinding) { rewinding.step = null; finishRewind(dur() - 1 / FPS - rv.currentTime); }
      step = -1;                                   // land on a feature without playing into it
      scrollTo({ top: Math.max(0, target.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(target).scrollMarginTop) || 0)), behavior: 'instant' });
      onScroll();
      silent = false;
      setTimeout(() => veil.classList.remove('on'), 60);   // a beat on black, then fade back in
    }, 400);
  });

  const onScroll = () => {
    if (FLAT) return;
    if (hold !== null && locked && !silent) {
      if (Math.abs(scrollY - hold) > 1) scrollTo({ top: hold, behavior: 'instant' });
      const r = run.getBoundingClientRect();
      wasAbove = r.top > 1; wasBelow = r.bottom < innerHeight - 1;
      go(stepAt());
      return;
    }
    const r = run.getBoundingClientRect(), inside = pinned();
    if (silent) { wasAbove = r.top > 1; wasBelow = r.bottom < innerHeight - 1; go(stepAt()); return; }
    if (inside && wasAbove && stepAt() > FIRST) { scrollTo({ top: posOf(FIRST) - ((0.5 / steps) * (run.offsetHeight - frame.clientHeight)), behavior: 'instant' }); lock(); }
    else if (inside && wasBelow && stepAt() < LAST) { scrollTo({ top: posOf(LAST), behavior: 'instant' }); lock(); }
    wasAbove = r.top > 1; wasBelow = r.bottom < innerHeight - 1;
    go(stepAt());
  };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  // The feature list jumps to its feature.
  // The next or previous feature plays as usual; anything further fades through black and
  // starts that feature's shot, so you don't sit through everything in between.
  const fveil = document.createElement('div');
  fveil.className = 'film-veil'; fveil.setAttribute('aria-hidden', 'true');
  frame.appendChild(fveil);
  const jumpTo = to => {
    fveil.classList.add('on'); if (!FLAT) lock(0);
    setTimeout(() => {
      v.pause(); stopAt = null; fastUntil = null; pendingStep = null;
      if (rewinding) { rewinding.step = null; finishRewind(v.currentTime); }
      root.classList.remove('rev');
      step = to; root.dataset.step = String(to);
      if (!FLAT) { scrollTo({ top: posOf(to), behavior: 'instant' }); hold = scrollY; }
      wasAbove = false; wasBelow = false;
      showStep(to);
      v.currentTime = Math.max(0, startOf(to));
      v.addEventListener('seeked', () => {
        fveil.classList.remove('on');
        if (step === to) play(endOf(to), 1);
      }, { once: true });
    }, 320);
  };
  ticks.forEach((t, i) => t.addEventListener('click', () => {
    const to = i + 1;
    if (to === step) return;
    if (step < 0 || Math.abs(to - step) > 1) jumpTo(to);
    else if (FLAT) go(to);
    else scrollTo({ top: posOf(to), behavior: 'instant' });
  }));

  if (FLAT) {
    const max = caps.length;
    const turn = to => {
      to = Math.min(max, Math.max(FIRST, to));
      if (to === step) return;
      if (step < 0 || Math.abs(to - step) > 1) jumpTo(to); else go(to);
    };
    const inView = () => { const r = frame.getBoundingClientRect(); return r.top < innerHeight * 0.5 && r.bottom > innerHeight * 0.5; };

    // Autoplay: the film simply plays through at its own pace and the list follows along, so each
    // feature gets exactly as long as the film gives it. At the end it fades back to the start.
    // Doing anything yourself stops it there (one feature at a time again); the button toggles it.
    const toggle = root.querySelector('.side-auto');
    let auto = !matchMedia('(prefers-reduced-motion: reduce)').matches, visible = false;
    const bar = (on, ms) => {
      root.classList.remove('auto-run'); void root.offsetWidth;
      if (on) { root.style.setProperty('--auto-ms', ms + 'ms'); root.classList.add('auto-run'); }
    };
    const featureAt = t => { for (let k = max; k > FIRST; k--) if (t >= startOf(k)) return k; return FIRST; };
    const segEnd = k => k < max ? startOf(k + 1) : END;
    const run = () => {
      if (!auto || !visible) return;
      if (rewinding) { rewinding.step = null; finishRewind(dur() - 1 / FPS - rv.currentTime); }
      fastUntil = null; pendingStep = null;
      if (v.currentTime >= END - 0.1) v.currentTime = 0;
      play(END, 1);
    };
    // Follow the playhead: highlight whichever feature is on screen.
    const follow = () => {
      if (auto && !v.paused && !rewinding) {
        const k = featureAt(v.currentTime);
        if (k !== step) { step = k; root.dataset.step = String(k); showStep(k); bar(true, (segEnd(k) - v.currentTime) * 1000); }
      }
      requestAnimationFrame(follow);
    };
    requestAnimationFrame(follow);
    onStop = () => {
      if (!auto || !visible || v.currentTime < END - 0.1) return;
      fveil.classList.add('on');                    // the end: fade through black and go round again
      setTimeout(() => {
        v.currentTime = 0;
        v.addEventListener('seeked', () => { fveil.classList.remove('on'); run(); }, { once: true });
      }, 320);
    };
    const setAuto = on => {
      auto = on; bar(false);
      root.classList.toggle('auto', on);
      if (toggle) { toggle.setAttribute('aria-pressed', String(on)); toggle.setAttribute('aria-label', on ? 'Pause autoplay' : 'Play autoplay'); }
      if (on) run(); else { v.pause(); stopAt = null; }
    };
    const user = () => { if (auto) setAuto(false); };
    if (toggle) toggle.addEventListener('click', () => setAuto(!auto));
    const navList = root.querySelector('.film-nav');
    if (navList) navList.addEventListener('click', user, true);   // before the list's own handler
    // Starts the first time the section is mostly on screen; waits while it's off screen.
    const fio = new IntersectionObserver(es => {
      visible = es[es.length - 1].isIntersecting;
      if (!visible) { if (auto) { v.pause(); stopAt = null; } bar(false); return; }
      if (step < 0) { step = 0; if (auto) run(); else go(FIRST); }
      else if (auto) run();
    }, { threshold: 0.6 });
    fio.observe(frame);
    root.classList.toggle('auto', auto);
    // Sideways swipe on a trackpad: one feature per swipe.
    let hx = 0, hUntil = 0;
    root.addEventListener('wheel', e => {
      if (narrow.matches || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;   // narrow: the carousel scrolls itself
      e.preventDefault();                          // and no browser back/forward swipe
      const now = performance.now();
      if (now < hUntil) { hUntil = Math.max(hUntil, now + 200); return; }
      hx += e.deltaX;
      if (Math.abs(hx) > 24) { user(); turn((step < 0 ? 0 : step) + Math.sign(hx)); hx = 0; hUntil = now + 650; }
    }, { passive: false });
    let tx = null, ty = 0;
    root.addEventListener('touchstart', e => { if (narrow.matches) return; tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
    root.addEventListener('touchend', e => {
      if (tx === null) return;
      const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty; tx = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) user(), turn((step < 0 ? 0 : step) - Math.sign(dx));
    }, { passive: true });
    addEventListener('keydown', e => {
      if (narrow.matches || !inView() || e.target.closest('input,textarea,select,[contenteditable]')) return;
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (d) { e.preventDefault(); user(); turn((step < 0 ? 0 : step) + d); }
    });
    const prevB = root.querySelector('.side-prev'), nextB = root.querySelector('.side-next'), count = root.querySelector('.side-count b');
    if (prevB) prevB.addEventListener('click', () => user() || turn((step < 0 ? 0 : step) - 1));
    if (nextB) nextB.addEventListener('click', () => user() || turn((step < 0 ? 0 : step) + 1));
    new MutationObserver(() => {
      const n = Math.max(FIRST, +root.dataset.step || FIRST);
      if (count) count.textContent = n;
      if (prevB) prevB.disabled = n <= FIRST;
      if (nextB) nextB.disabled = n >= max;
    }).observe(root, { attributes: true, attributeFilter: ['data-step'] });
  }
})();
