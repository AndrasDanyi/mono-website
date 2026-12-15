// Interactive Mono prompter on a MacBook (hero). No dependencies.
(() => {
  const root = document.getElementById('mac-demo');
  if (!root) return;
  const $ = s => root.querySelector(s);
  const display = $('.display'), panel = $('.pp'), textBox = $('.pp-text'), view = $('.pp-view');
  const col = $('.pp-col'), head = $('.pp-head'), level = $('.pp-level'), pop = $('.pp-pop');

  const SCRIPTS = [
    { name: 'Welcome to Mono', kind: 'script', parts: [
      "Hi! This is Mono. Your script sits right here, under the camera, so you can read it and still look people in the eye.",
      "Press Voice and Mono follows along as you speak. Scroll the text, change its size, or pick another script. Go ahead, poke around.",
      "Got a question mid-call? Jump to any part with the arrow keys or your phone, then come right back. Nobody on the call sees any of this.",
    ]},
    { name: 'Q3 team update', kind: 'script', parts: [
      "Hi everyone, thanks for making the time. Quick agenda: the launch numbers, two things we learned, and what we're doing next.",
      "We shipped on the fourteenth. Sign-ups are up forty percent week over week, and churn is the lowest it has been all year.",
      "First lesson: the onboarding checklist did more than any ad. Second: people want to share their work, so sharing is next.",
      "Next quarter we double down on onboarding. I'll put the plan in the doc after this call. Questions?",
    ]},
    { name: 'Customer demo', kind: 'points', parts: [
      { title: 'Welcome', secs: 120, chips: ['Thanks for joining', 'Agenda', '20 minutes'] },
      { title: 'The problem', secs: 180, chips: ['Manual reports', 'Hours every week', 'Copy and paste'] },
      { title: 'Live demo', secs: 420, chips: ['Import', 'Dashboard', 'Share a link'] },
      { title: 'Pricing', secs: 120, chips: ['Team plan', 'Annual discount'] },
    ]},
  ];
  const SIZES = [1.6, 2.05, 2.5];
  const st = { script: 0, playing: false, size: 1, dim: true, dimRead: false, floating: false, folded: false, closed: false, tray: true,
               sec: 0, remain: 0, elapsedPrev: 0, budgetPrev: 0, secElapsed: 0, remote: false };

  let units = [], unitLine = [], lines = [], partStart = [], cur = 0, offset = 0, target = 0, tick = null, clock = null;
  const check = '<svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg>';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const fmt = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const script = () => SCRIPTS[st.script];

  /* ---------- rendering ---------- */
  function render() {
    const s = script();
    panel.classList.toggle('points', s.kind === 'points');
    col.innerHTML = ''; units = []; partStart = [];
    if (s.kind === 'script') {
      s.parts.forEach(text => {
        const p = document.createElement('p'); p.className = 'pp-para';
        partStart.push(units.length);
        text.split(' ').forEach(w => {
          const sp = document.createElement('span'); sp.className = 'w'; sp.textContent = w;
          p.append(sp, ' '); units.push(sp);
        });
        col.append(p);
      });
      const end = document.createElement('div'); end.className = 'pp-end'; end.textContent = 'End of script';
      col.append(end);
    } else {
      const sec = s.parts[st.sec];
      sec.chips.forEach(c => {
        const d = document.createElement('div'); d.className = 'chip'; d.innerHTML = check + '<span></span>';
        d.lastChild.textContent = c; col.append(d); units.push(d);
      });
      partStart = [0];
      renderHead();
    }
    cur = 0; layout(); target = offset = minOff(); paint(); apply();
  }

  function renderHead() {
    const s = script(); if (s.kind !== 'points') return;
    const sec = s.parts[st.sec];
    const ahead = st.budgetPrev - st.elapsedPrev;
    head.innerHTML = `<span class="pp-sec"></span>
      <span class="pp-pill${st.remain < 0 ? ' over' : ''}"><svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8"/><path d="M12 9v4M9 2h6"/></svg>${st.remain < 0 ? '+' : ''}${fmt(Math.abs(st.remain))}</span>` +
      (st.sec > 0 ? `<span class="pp-pill small">${fmt(Math.abs(ahead))} ${ahead >= 0 ? 'ahead' : 'behind'} overall</span>` : '');
    head.firstChild.textContent = sec.title;
  }

  function layout() {
    lines = [];
    unitLine = units.map(u => {
      const t = u.offsetTop;
      let i = lines.findIndex(l => Math.abs(l - t) < 4);
      if (i < 0) { lines.push(t); i = lines.length - 1; }
      return i;
    });
  }
  const readY = () => view.clientHeight * (script().kind === 'points' ? 0.62 : 0.24);
  const minOff = () => script().kind === 'points' ? -view.clientHeight * 0.1 : (lines[0] || 0) - readY();
  const maxOff = () => (lines[lines.length - 1] || 0) - readY();
  const lineTarget = i => Math.max(minOff(), lines[unitLine[i]] - readY());

  function paint() {
    const cl = unitLine[cur] ?? 0;
    units.forEach((u, i) => {
      const d = unitLine[i] - cl;
      u.classList.remove('l1', 'l2', 'read', 'ahead');
      if (script().kind === 'points') {
        u.classList.toggle('done', i < cur);
        if (st.dim && i > cur) u.classList.add(i - cur === 1 ? 'l1' : 'l2');
        return;
      }
      if (!st.dim) return;
      if (d < 0) { if (st.dimRead) u.classList.add('read'); }
      else if (d === 0) { if (st.playing && i > cur) u.classList.add('ahead'); }
      else u.classList.add(d === 1 ? 'l1' : 'l2');
    });
  }

  function setFromOffset() {
    const y = target + readY();
    let L = lines.findIndex(l => l >= y - 6);
    if (L < 0) L = lines.length - 1;
    const i = unitLine.indexOf(L);
    if (i >= 0 && i !== cur) { cur = i; paint(); }
  }

  /* ---------- animation loop ---------- */
  let lvl = 0, onScreen = false, raf = 0;
  new IntersectionObserver(([e]) => {
    onScreen = e.isIntersecting;
    if (onScreen && !raf) raf = requestAnimationFrame(loop);
  }).observe(col.closest('section') || col);
  function loop() {
    raf = 0;
    if (!onScreen) return;
    offset += (target - offset) * 0.16;
    if (Math.abs(target - offset) < .2) offset = target;
    col.style.transform = `translateY(${-offset}px)`;
    const want = st.playing ? .35 + Math.random() * .65 : 0;
    lvl += (want - lvl) * .25;
    level.style.width = (1.4 + lvl * 15) + 'cqw';
    level.style.opacity = st.playing ? .35 + lvl * .65 : .12;
    raf = requestAnimationFrame(loop);
  }

  /* ---------- voice follow (simulated) ---------- */
  function step() {
    const s = script();
    if (s.kind === 'points') {
      if (cur < units.length) { cur++; paint(); if (cur < units.length) target = lineTarget(cur); }
      if (cur >= units.length) {
        if (st.sec < s.parts.length - 1) { tick = setTimeout(() => goSection(st.sec + 1), 900); return; }
        setPlaying(false); return;
      }
      tick = setTimeout(step, 2300);
      return;
    }
    if (cur >= units.length - 1) { setPlaying(false); target = maxOff() + 40; return; }
    cur++; target = lineTarget(cur); paint();
    const w = units[cur - 1].textContent;
    tick = setTimeout(step, 330 + (/[.!?]$/.test(w) ? 420 : /[,:]$/.test(w) ? 180 : 0) + w.length * 12);
  }
  function setPlaying(on) {
    st.playing = on; clearTimeout(tick); clearInterval(clock);
    $('[data-act=voice]').classList.toggle('on', on);
    if (on) {
      if (script().kind === 'script' && cur >= units.length - 1) { cur = 0; }
      if (script().kind === 'points' && cur >= units.length) { goSection(st.sec, true); }
      target = lineTarget(Math.min(cur, units.length - 1));
      tick = setTimeout(step, 500);
      clock = setInterval(() => { if (script().kind === 'points') { st.remain--; st.secElapsed++; renderHead(); } }, 1000);
    }
    paint();
  }
  function goSection(i, keepPlaying) {
    const s = script(); i = clamp(i, 0, s.parts.length - 1);
    // keep the running tally for "ahead/behind overall"
    st.budgetPrev = s.parts.slice(0, i).reduce((a, p) => a + p.secs, 0);
    if (i === 0) st.elapsedPrev = 0;
    else if (i > st.sec) st.elapsedPrev += st.secElapsed;
    st.sec = i; st.remain = s.parts[i].secs; st.secElapsed = 0;
    const was = st.playing; clearTimeout(tick);
    render();
    if (was || keepPlaying) { st.playing = true; tick = setTimeout(step, 900); }
  }
  function jumpPart(dir) {
    if (script().kind === 'points') { goSection(st.sec + dir); return; }
    let p = partStart.findIndex((s, i) => cur >= s && (i === partStart.length - 1 || cur < partStart[i + 1]));
    p = clamp(p + dir, 0, partStart.length - 1);
    cur = partStart[p]; target = lineTarget(cur); paint();
    if (st.playing) { clearTimeout(tick); tick = setTimeout(step, 700); }
  }

  /* ---------- state -> DOM ---------- */
  function apply() {
    panel.style.setProperty('--fs', SIZES[st.size] + 'cqw');
    panel.classList.toggle('nodim', !st.dim);
    panel.classList.toggle('folded', st.folded);
    panel.classList.toggle('notray', !st.tray);
    panel.classList.toggle('floating', st.floating);
    $('[data-act=hide]').classList.toggle('on', st.folded);
    $('[data-act=remote]').classList.toggle('live', st.remote);
  }
  function relayout() {
    layout();
    target = units.length ? lineTarget(Math.min(cur, units.length - 1)) : 0;
    offset = target; paint();
  }
  new ResizeObserver(relayout).observe(view);

  /* ---------- popovers ---------- */
  function qr() {
    let seed = 7, h = '';
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) {
      const inF = [[0, 0], [14, 0], [0, 14]].find(([a, b]) => x - a >= 0 && x - a <= 6 && y - b >= 0 && y - b <= 6);
      let on;
      if (inF) { const dx = x - inF[0], dy = y - inF[1]; on = dx === 0 || dy === 0 || dx === 6 || dy === 6 || (dx > 1 && dx < 5 && dy > 1 && dy < 5); }
      else on = rnd() > .52;
      h += `<i class="${on ? '' : 'o'}"></i>`;
    }
    return h;
  }
  const QR = qr();
  let popFor = null;
  function openPop(kind, btn) {
    if (popFor === kind) return closePop();
    popFor = kind;
    let h = '';
    if (kind === 'scripts') {
      h = '<div class="ttl">Scripts</div>' + SCRIPTS.map((s, i) =>
        `<button data-pick="${i}"><span>${s.name}<br><small>${s.kind === 'points' ? 'Talking points · ' + s.parts.length + ' sections' : s.parts.join(' ').split(' ').length + ' words'}</small></span>${i === st.script ? '<span class="ck">✓</span>' : ''}</button>`).join('');
    } else if (kind === 'remote') {
      st.remote = true; apply();
      h = `<div class="remote"><div class="qr">${QR}</div><div><b>iPhone remote</b><p>In the app, you scan this with your iPhone camera and get a remote in Safari, no app needed: play, pause and jump between parts.</p></div></div>`;
    } else if (kind === 'more') {
      const sw = (k, label) => `<button data-tog="${k}"><span>${label}</span><span class="sw${st[k] ? ' on' : ''}"></span></button>`;
      h = sw('floating', 'Floating window') + sw('dim', 'Focus dimming') + sw('dimRead', 'Dim already-read text') +
          '<div class="sep"></div><button data-act2="hidden"><span>Hide from screen sharing</span><span class="ck">On</span></button>';
    }
    pop.innerHTML = h;
    pop.classList.add('show');
    const d = display.getBoundingClientRect(), b = btn.getBoundingClientRect();
    const pw = pop.offsetWidth;
    let left = b.left - d.left + b.width / 2 - pw / 2;
    left = clamp(left, 8, d.width - pw - 8);
    pop.style.left = left + 'px';
    pop.style.top = (b.bottom - d.top + 8) + 'px';
  }
  function closePop() { popFor = null; pop.classList.remove('show'); }
  pop.addEventListener('click', e => {
    const pick = e.target.closest('[data-pick]'), tog = e.target.closest('[data-tog]');
    if (pick) { setPlaying(false); st.script = +pick.dataset.pick; st.sec = 0; st.remain = script().parts[0].secs || 0; st.elapsedPrev = 0; st.budgetPrev = 0; st.secElapsed = 0; render(); closePop(); }
    if (tog) {
      const k = tog.dataset.tog; st[k] = !st[k];
      if (k === 'floating') placeFloating();
      apply(); paint(); tog.querySelector('.sw').classList.toggle('on', st[k]);
      if (k === 'floating') closePop();
    }
  });
  document.addEventListener('pointerdown', e => {
    if (popFor && !pop.contains(e.target) && !e.target.closest('[data-act=scripts],[data-act=remote],[data-act=more]')) closePop();
  });

  /* ---------- floating window ---------- */
  function placeFloating() {
    if (st.floating) {
      const d = display.getBoundingClientRect();
      const w = panel.offsetWidth;
      panel.style.left = ((d.width - w) / 2) + 'px';
      panel.style.top = (d.width * 0.06) + 'px';
      panel.style.transform = 'none';
    } else { panel.style.left = ''; panel.style.top = ''; panel.style.transform = ''; }
  }

  /* ---------- buttons ---------- */
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b || !root.contains(b)) return;
    const a = b.dataset.act;
    if (a === 'top') { cur = 0; if (script().kind === 'points') goSection(0); else { target = minOff(); paint(); } }
    if (a === 'voice') setPlaying(!st.playing);
    if (a === 'scripts' || a === 'remote' || a === 'more') openPop(a, b);
    if (a === 'text') { st.size = (st.size + 1) % SIZES.length; apply(); requestAnimationFrame(relayout); }
    if (a === 'hide') { st.folded = !st.folded; apply(); }
    if (a === 'close') closePanel();
    if (a === 'tray') { st.tray = !st.tray; apply(); closePop(); }
  });
  function closePanel() {
    closePop(); setPlaying(false);
    panel.classList.add('closing'); root.classList.add('closed-state'); st.closed = true;
  }
  $('.notch').addEventListener('click', () => {
    if (!st.closed) return;
    st.closed = false; panel.classList.remove('closing'); root.classList.remove('closed-state');
  });

  /* ---------- scrolling ---------- */
  textBox.addEventListener('wheel', e => {
    if (st.folded) return;
    e.preventDefault();
    target = clamp(target + e.deltaY * 0.6, minOff(), maxOff() + 20);
    setFromOffset();
    if (st.playing) { clearTimeout(tick); tick = setTimeout(step, 600); }
  }, { passive: false });
  let drag = null;
  textBox.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    drag = { y: e.clientY, t: target }; textBox.setPointerCapture(e.pointerId);
  });
  textBox.addEventListener('pointermove', e => {
    if (!drag) return;
    target = clamp(drag.t - (e.clientY - drag.y) * 1.2, minOff(), maxOff() + 20); setFromOffset();
  });
  textBox.addEventListener('pointerup', () => { drag = null; });
  textBox.addEventListener('pointercancel', () => { drag = null; });

  /* ---------- resize + move ---------- */
  const rz = $('.pp-resize');
  rz.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation(); rz.setPointerCapture(e.pointerId);
    const dw = display.getBoundingClientRect().width;
    const s = { x: e.clientX, y: e.clientY, pw: +getComputedStyle(panel).getPropertyValue('--pw'), th: +getComputedStyle(panel).getPropertyValue('--th') };
    panel.classList.add('dragging');
    const mv = ev => {
      const k = 100 / dw, mult = st.floating ? 1 : 2;
      panel.style.setProperty('--pw', clamp(s.pw + (ev.clientX - s.x) * k * mult, 24, 70));
      panel.style.setProperty('--th', clamp(s.th + (ev.clientY - s.y) * k, 6, 26));
    };
    const up = () => { rz.removeEventListener('pointermove', mv); rz.removeEventListener('pointerup', up); panel.classList.remove('dragging'); };
    rz.addEventListener('pointermove', mv); rz.addEventListener('pointerup', up);
  });
  rz.addEventListener('dblclick', () => { panel.style.setProperty('--pw', 36); panel.style.setProperty('--th', 13); });
  const grip = $('.pp-grip');
  grip.addEventListener('pointerdown', e => {
    e.preventDefault(); grip.setPointerCapture(e.pointerId);
    const s = { x: e.clientX, y: e.clientY, l: panel.offsetLeft, t: panel.offsetTop };
    const d = display.getBoundingClientRect();
    panel.classList.add('dragging');
    const mv = ev => {
      panel.style.left = clamp(s.l + ev.clientX - s.x, 0, d.width - panel.offsetWidth) + 'px';
      panel.style.top = clamp(s.t + ev.clientY - s.y, d.width * .024, d.height - 40) + 'px';
    };
    const up = () => { grip.removeEventListener('pointermove', mv); grip.removeEventListener('pointerup', up); panel.classList.remove('dragging'); };
    grip.addEventListener('pointermove', mv); grip.addEventListener('pointerup', up);
  });

  /* ---------- keyboard (only while the pointer is over the Mac) ---------- */
  let hover = false;
  root.addEventListener('pointerenter', () => hover = true);
  root.addEventListener('pointerleave', () => hover = false);
  document.addEventListener('keydown', e => {
    if (!hover || st.closed) return;
    if (e.key === ' ') { e.preventDefault(); setPlaying(!st.playing); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); jumpPart(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); jumpPart(-1); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const L = clamp((unitLine[cur] ?? 0) + (e.key === 'ArrowDown' ? 1 : -1), 0, lines.length - 1);
      cur = unitLine.indexOf(L); target = lineTarget(cur); paint();
    }
  });

  /* ---------- the call: optional real camera ---------- */
  const camBtn = $('.cam-btn');
  camBtn?.addEventListener('click', async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 400 }, audio: false });
      const v = document.createElement('video');
      v.autoplay = true; v.muted = true; v.playsInline = true; v.srcObject = stream;
      camBtn.replaceWith(v);
    } catch { camBtn.textContent = 'Camera not available'; }
  });

  /* ---------- menu bar clock ---------- */
  const clk = $('.clk');
  // Like the real menu bar: today's date and the time, in the visitor's own format.
  const tickClock = () => {
    const d = new Date();
    const day = d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }).replace(/,/g, '');
    clk.textContent = day + '\u2002' + d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  };
  tickClock(); setInterval(tickClock, 15000);

  st.remain = 0;
  render();
})();
