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
  const caps = [...root.querySelectorAll('.film-cap')], ticks = [...root.querySelectorAll('.film-nav li')];
  const HOLDS = caps.map(c => c.dataset.hold.split(',').map(Number));
  const END = 32.8, CATCH_UP = 2.5;   // playback rate when it has to cover more than one feature
  const steps = caps.length + 2;      // intro, each feature, the closing shot

  v.src = innerWidth >= 1100 ? v.dataset.lg : v.dataset.sm;
  let woke = false;
  const wake = () => { if (woke) return; v.muted = true; const r = v.play(); if (r) r.then(() => { woke = true; if (stopAt === null) v.pause(); }).catch(() => {}); };
  wake(); addEventListener('touchend', wake, { passive: true }); addEventListener('pointerup', wake, { passive: true });
  v.addEventListener('loadeddata', () => root.classList.add('ready'), { once: true });

  // The reversed copy, stacked under the film. It loads once the film itself has.
  const rv = document.createElement('video');
  rv.className = 'film-rev'; rv.muted = true; rv.playsInline = true; rv.preload = 'auto';
  rv.setAttribute('muted', ''); rv.setAttribute('playsinline', ''); rv.setAttribute('aria-hidden', 'true');
  v.after(rv);
  const loadRev = () => { if (!rv.src) rv.src = innerWidth >= 1100 ? v.dataset.lgRev : v.dataset.smRev; };
  v.addEventListener('canplaythrough', loadRev, { once: true });
  setTimeout(loadRev, 4000);
  const FPS = 30, REWIND = 2.5;
  const dur = () => v.duration || 33;
  const revAt = t => Math.max(0, dur() - 1 / FPS - t);   // the reversed file's time for film time t

  // Where each step starts and stops in the film.
  const startOf = i => i === 0 ? 0 : i <= caps.length ? HOLDS[i - 1][0] - 0.9 : HOLDS[caps.length - 1][1];
  const endOf = i => i === 0 ? 0 : i <= caps.length ? HOLDS[i - 1][1] : END;

  let step = -1, stopAt = null;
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
      if (v.currentTime >= stopAt - 0.02) { v.pause(); stopAt = null; }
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

  const posOf = i => run.getBoundingClientRect().top + scrollY + ((i + 0.5) / steps) * (run.offsetHeight - frame.clientHeight);
  const stepAt = () => {
    const r = run.getBoundingClientRect(), range = Math.max(1, r.height - frame.clientHeight);
    return Math.floor(Math.min(0.9999, Math.max(0, -r.top / range)) * steps);
  };
  const pinned = () => { const r = run.getBoundingClientRect(); return r.top <= 1 && r.bottom >= innerHeight - 1; };

  // One gesture, one feature: while the film is pinned, a scroll of any size moves exactly one
  // step. A trackpad keeps sending wheel events for a second after the swipe (momentum), so the
  // next step only unlocks once the wheel has been quiet for a moment. Before the first feature
  // and after the last one the page scrolls normally, so you can always leave.
  let locked = false, quietTimer = 0, unlockAt = 0, lockedAt = 0, lockDir = 0, lastMag = 0, sawDecay = false;
  const lock = dir => {
    locked = true; lockedAt = performance.now(); unlockAt = lockedAt + 650;
    lockDir = dir || 0; lastMag = 0; sawDecay = false;
    clearTimeout(quietTimer); quietTimer = setTimeout(release, 220);
  };
  // Momentum only ever fades in the direction you swiped. A wheel event the other way, or one
  // that gets clearly stronger after the swipe has been fading, is a new swipe, so it shouldn't
  // be swallowed by the lock (that's what made quick back-and-forth swipes get stuck).
  const newGesture = (dir, mag) => {
    const t = performance.now() - lockedAt;
    if (lockDir && dir !== lockDir && t > 180) return true;
    if (mag < lastMag * 0.97) sawDecay = true;
    const fresh = t > 350 && sawDecay && mag > Math.max(12, lastMag * 1.8);
    lastMag = mag;
    return fresh;
  };
  function release() {
    const wait = unlockAt - performance.now();
    if (wait > 0) { quietTimer = setTimeout(release, wait); return; }
    locked = false;
  }
  const move = dir => {
    const cur = step < 0 ? stepAt() : step, to = cur + dir;
    if (to < 0 || to >= steps) return false;           // let the page scroll out
    scrollTo({ top: posOf(to), behavior: 'instant' });
    return true;
  };
  addEventListener('wheel', e => {
    if (!pinned() || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
    const dir = Math.sign(e.deltaY);
    if (!dir) return;
    if (locked) {
      if (newGesture(dir, Math.abs(e.deltaY))) { locked = false; clearTimeout(quietTimer); }
      else { e.preventDefault(); clearTimeout(quietTimer); quietTimer = setTimeout(release, 220); return; }
    }
    const cur = step < 0 ? stepAt() : step;
    if ((dir < 0 && cur === 0) || (dir > 0 && cur === steps - 1)) return;
    e.preventDefault();
    if (move(dir)) lock(dir);
  }, { passive: false });

  let touchY = null;
  addEventListener('touchstart', e => { touchY = pinned() ? e.touches[0].clientY : null; }, { passive: true });
  addEventListener('touchmove', e => {
    if (touchY === null) return;
    const dy = touchY - e.touches[0].clientY, dir = Math.sign(dy);
    const cur = step < 0 ? stepAt() : step;
    if ((dir < 0 && cur === 0) || (dir > 0 && cur === steps - 1)) { touchY = null; return; }
    e.preventDefault();
    if (Math.abs(dy) > 40 && !locked) { move(dir); lock(dir); touchY = null; }
  }, { passive: false });

  addEventListener('keydown', e => {
    if (!pinned() || e.target.closest('input,textarea,select,[contenteditable]')) return;
    const dir = ['ArrowDown', 'PageDown', ' '].includes(e.key) && !e.shiftKey ? 1
      : ['ArrowUp', 'PageUp'].includes(e.key) || (e.key === ' ' && e.shiftKey) ? -1 : 0;
    if (!dir) return;
    const cur = step < 0 ? stepAt() : step;
    if ((dir < 0 && cur === 0) || (dir > 0 && cur === steps - 1)) return;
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
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const id = a.getAttribute('href').slice(1), target = id && document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    history.pushState(null, '', '#' + id);
    veil.classList.add('on');
    setTimeout(() => {
      silent = true;
      v.pause(); stopAt = null; fastUntil = null; pendingStep = null;
      if (rewinding) { rewinding.step = null; finishRewind(dur() - 1 / FPS - rv.currentTime); }
      step = -1;                                   // land on a feature without playing into it
      scrollTo({ top: Math.max(0, target.getBoundingClientRect().top + scrollY), behavior: 'instant' });
      onScroll();
      silent = false;
      setTimeout(() => veil.classList.remove('on'), 60);   // a beat on black, then fade back in
    }, 400);
  });

  const onScroll = () => {
    const r = run.getBoundingClientRect(), inside = pinned();
    if (silent) { wasAbove = r.top > 1; wasBelow = r.bottom < innerHeight - 1; go(stepAt()); return; }
    if (inside && wasAbove && stepAt() > 0) { scrollTo({ top: posOf(0) - ((0.5 / steps) * (run.offsetHeight - frame.clientHeight)), behavior: 'instant' }); lock(); }
    else if (inside && wasBelow && stepAt() < steps - 1) { scrollTo({ top: posOf(steps - 1), behavior: 'instant' }); lock(); }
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
    fveil.classList.add('on'); lock(0);
    setTimeout(() => {
      v.pause(); stopAt = null; fastUntil = null; pendingStep = null;
      if (rewinding) { rewinding.step = null; finishRewind(v.currentTime); }
      root.classList.remove('rev');
      step = to; root.dataset.step = String(to);
      scrollTo({ top: posOf(to), behavior: 'instant' });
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
    else scrollTo({ top: posOf(to), behavior: 'instant' });
  }));
})();
