/* GRAZIE — coming soon · OPTION 3 interactions (full sentence kinetic type) */
{
  document.documentElement.classList.add('js');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Kinetic type ----------
     Plays from the moment the page opens. Each phrase takes a turn
     in the middle of the screen and multiplies (rows sweeping across, or a
     stack running up and down), then the whole sentence builds line by line
     into the Figma layout, the wax seal lands on it and the address pops in.
     It plays once per page load and then stays on the finished layout. */
  const hero = document.querySelector('.hero');
  const grid = document.getElementById('kGrid');
  const stage = document.getElementById('kStage');
  const stamp = document.getElementById('stamp');
  const stampImg = stamp.querySelector('img');
  const address = document.querySelector('.address');
  // The finished sentence, in the line breaks used on the Figma board
  const LINES = [
    'NEIGHBOURHOOD DELI,', 'SPECIALITY GROCER,', 'EVERYDAY ESSENTIALS,',
    'GOURMET GOODS,', 'COFFEE, SANDOS &', "EVERYTHING YOU DIDN'T", 'KNOW YOU NEEDED.'
  ];
  // How it reads while it animates: five beats, in this order.
  // Long beats are split over two lines so they fit the screen.
  const PHRASES = [
    { lines: ['NEIGHBOURHOOD DELI'], effect: 'rows' },
    { lines: ['SPECIALITY GROCER'], effect: 'stack' },
    { lines: ['EVERYDAY ESSENTIALS'], effect: 'split' },         // its own transition: the two words slide in from opposite sides and meet
    { lines: ['GOURMET GOODS,', 'COFFEE, SANDOS'], echo: ['GOURMET GOODS', 'COFFEE, SANDOS'], effect: 'stack', hold: 750 },  // cream keeps the comma, red copies don't        // stays up a little longer
    { lines: ['& EVERYTHING YOU', "DIDN'T KNOW YOU NEEDED."], effect: null, hold: 1200 }  // a little longer, then the full sentence
  ];
  const SPEED = 1.15;   // raise to play faster, lower to play slower

  const IN = 'cubic-bezier(.16, 1, .3, 1)';
  const SWEEP = 'cubic-bezier(.7, 0, .2, 1)';
  const OUT = 'cubic-bezier(.7, 0, .84, 0)';
  const t = ms => ms / SPEED;
  const wait = ms => new Promise(r => setTimeout(r, t(ms)));
  const css = () => getComputedStyle(hero);
  const lh = () => Math.round(parseFloat(css().lineHeight));
  const fs = () => parseFloat(css().fontSize);
  // Reads the board's text top (--ktop, e.g. -21px at 1440 wide) in real pixels
  const topProbe = document.createElement('div');
  topProbe.style.cssText = 'position:absolute;left:0;width:0;height:0;top:var(--ktop);visibility:hidden';
  hero.append(topProbe);
  const top0 = () => topProbe.offsetTop;

  // Phrases play in the middle of what's on screen (the hero can be taller than the window)
  const midY = () => Math.min(hero.clientHeight, innerHeight) / 2;
  const mid = midY;

  // Runs an animation and, when it ends, writes the end state into the element and
  // drops the animation, so finished animations can't pile up and fight each other
  function anim(el, frames, ms, easing, delay = 0) {
    const a = el.animate(frames, { duration: t(ms), delay: t(delay), easing, fill: 'both' });
    return a.finished.then(() => {
      const last = frames[frames.length - 1];
      for (const k in last) if (k !== 'offset' && k !== 'easing') el.style[k] = last[k];
      a.cancel();
    });
  }
  function line(text, y, echo = false) {
    const el = document.createElement('div');
    el.className = 'k-line' + (echo ? ' is-echo' : '');
    el.style.top = Math.round(y - lh() / 2) + 'px';
    el.style.height = lh() + 'px';
    const span = document.createElement('span');
    span.textContent = text;
    span.style.transform = 'translate3d(0,130%,0)';   // hidden until its animation starts (no flash)
    el.append(span);
    stage.append(el);
    return el;
  }
  // Lines travel 130% of their height so no part of a letter is left peeking
  // through the mask edge (Safari showed these slivers as small 'dots')
  const HIDE = 130;
  const up = (el, ms = 460, delay = 0) =>
    anim(el.firstChild, [{ transform: `translate3d(0,${HIDE}%,0)` }, { transform: 'translate3d(0,0,0)' }], ms, IN, delay);
  const away = (el, ms = 360, delay = 0) =>
    anim(el.firstChild, [{ transform: 'translate3d(0,0,0)' }, { transform: `translate3d(0,-${HIDE}%,0)` }], ms, OUT, delay);

  // A phrase of one or more lines, centred on y
  function block(lines, y, echo = false) {
    const L = lh(), first = y - (lines.length - 1) * L / 2;
    return lines.map((text, i) => line(text, first + i * L, echo));
  }
  const upAll = (els, ms, delay = 0) => Promise.all(els.map((el, i) => up(el, ms, delay + i * 60)));
  const awayAll = (els, ms, delay = 0) => Promise.all(els.map((el, i) => away(el, ms, delay + i * 45)));

  // Bring a phrase into the middle. The previous phrase lifts out first and the
  // new one only rises in once it has nearly cleared, so the two never pile up.
  const SWAP_OUT_MS = 380, SWAP_GAP_MS = 300;
  async function enter(lines, prev) {
    const els = block(lines, mid());
    await Promise.all([
      prev ? awayAll(prev, SWAP_OUT_MS) : null,
      upAll(els, 520, prev ? SWAP_GAP_MS : 0)
    ]);
    if (prev) prev.forEach(el => el.remove());
    return els;
  }

  // Effect A: copies sweep in as rows from alternate sides, drift, sweep out.
  // Each row runs one continuous animation on the GPU (no pauses between
  // stages), with just enough repeats to cover the screen, for smooth motion.
  async function rows(text) {
    const H = hero.clientHeight, W = hero.clientWidth, L = lh(), mid = midY();
    // measure one copy once, then build every row before anything moves
    const probe = document.createElement('span');
    probe.textContent = text + ' ';
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre';
    grid.append(probe);
    const unit = probe.getBoundingClientRect().width;
    probe.remove();
    const repeats = Math.ceil((W * 1.6) / unit) + 1;
    const rowW = unit * repeats;
    const count = Math.ceil(Math.max(mid, H - mid) / L) + 1, list = [];
    const frag = document.createDocumentFragment();
    for (let k = -count; k <= count; k++) {
      if (!k) continue;
      const row = document.createElement('div');
      row.className = 'k-row';
      row.style.top = Math.round(mid - L / 2 + k * L) + 'px';
      row.style.height = L + 'px';
      const span = document.createElement('span');
      span.textContent = Array(repeats).fill(text).join(' ');
      span.style.opacity = 0;
      row.append(span);
      frag.append(row);
      list.push({ span, k });
    }
    grid.append(frag);
    list.sort((a, b) => Math.abs(a.k) - Math.abs(b.k));      // centre outwards
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); // let it paint once
    const centre = Math.round(-(rowW - W) / 2);
    // Gentle version: each row glides in from a short distance while fading up,
    // drifts slowly, then glides on and fades out. Less travel = easier on the eye.
    const TRAVEL = Math.round(W * 0.35);
    await Promise.all(list.map(({ span, k }, i) => {
      const dir = k % 2 ? -1 : 1;                              // odd rows travel left, even rows right
      const rest = centre - dir * 20;
      return span.animate([
        { transform: `translate3d(${rest - dir * TRAVEL}px,0,0)`, opacity: 0, easing: 'cubic-bezier(.25, 1, .5, 1)' },
        { transform: `translate3d(${rest - dir * TRAVEL * .78}px,0,0)`, opacity: 1, offset: .05, easing: 'cubic-bezier(.25, 1, .5, 1)' },
        { transform: `translate3d(${rest}px,0,0)`, opacity: 1, offset: .36, easing: 'linear' },
        { transform: `translate3d(${rest + dir * 40}px,0,0)`, opacity: 1, offset: .68, easing: 'cubic-bezier(.5, 0, .75, 0)' },
        { transform: `translate3d(${rest + dir * 40 + dir * TRAVEL * .82}px,0,0)`, opacity: 1, offset: .95 },
        { transform: `translate3d(${rest + dir * 40 + dir * TRAVEL}px,0,0)`, opacity: 0 }
      ], { duration: t(2600), delay: t(i * 45), fill: 'both' }).finished;
    }));
    grid.replaceChildren();
  }

  // Effect B: copies stack above and below, hold, then collapse back.
  // One continuous animation per line (rise, hold, lift away).
  // Effect C: a cousin of the first frame. Rows of red copies fill the screen,
  // but each row is split: "EVERYDAY" slides in from the left while
  // "ESSENTIALS" slides in from the right, so they meet in the middle and read
  // as the phrase. They hold, then part again to the sides.
  async function split(text) {
    const H = hero.clientHeight, W = hero.clientWidth, L = lh(), mid = midY();
    const cut = text.indexOf(' ');
    const leftText = text.slice(0, cut), rightText = text.slice(cut + 1);
    const measure = str => {
      const probe = document.createElement('span');
      probe.textContent = str;
      probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre';
      grid.append(probe);
      const w = probe.getBoundingClientRect().width;
      probe.remove();
      return w;
    };
    const wl = measure(leftText), wAll = measure(text), wr = measure(rightText);
    const x0 = Math.round((W - wAll) / 2), xr = Math.round(x0 + wAll - wr);
    const count = Math.ceil(Math.max(mid, H - mid) / L) + 1, parts = [];
    const frag = document.createDocumentFragment();
    for (let k = -count; k <= count; k++) {
      if (!k) continue;
      const row = document.createElement('div');
      row.className = 'k-split';
      row.style.top = Math.round(mid - L / 2 + k * L) + 'px';
      row.style.height = L + 'px';
      const l = document.createElement('span'), r = document.createElement('span');
      l.textContent = leftText; r.textContent = rightText;
      l.style.left = x0 + 'px'; r.style.left = xr + 'px';
      const offL = -(x0 + wl + 40), offR = W - xr + 40;          // fully off-screen
      l.style.transform = `translate3d(${offL}px,0,0)`;
      r.style.transform = `translate3d(${offR}px,0,0)`;
      row.append(l, r);
      frag.append(row);
      parts.push({ l, r, offL, offR, d: Math.abs(k) - 1 });
    }
    grid.append(frag);
    await new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res)));
    const IN_MS = 950, HOLD = 450, OUT_MS = 750, STEP = 55;
    const far = Math.max(...parts.map(p => p.d));
    const total = IN_MS + far * STEP + HOLD + far * STEP + OUT_MS;
    const slide = (el, off, d) => {
      const inStart = d * STEP, outStart = IN_MS + far * STEP + HOLD + (far - d) * STEP;
      return el.animate([
        { transform: `translate3d(${off}px,0,0)`, offset: 0 },
        { transform: `translate3d(${off}px,0,0)`, offset: inStart / total, easing: 'cubic-bezier(.22, 1, .36, 1)' },
        { transform: 'translate3d(0,0,0)', offset: (inStart + IN_MS) / total },
        { transform: 'translate3d(0,0,0)', offset: outStart / total, easing: 'cubic-bezier(.64, 0, .78, 0)' },
        { transform: `translate3d(${off}px,0,0)`, offset: Math.min(1, (outStart + OUT_MS) / total) },
        { transform: `translate3d(${off}px,0,0)`, offset: 1 }
      ], { duration: t(total), fill: 'both' }).finished;
    };
    await Promise.all(parts.flatMap(({ l, r, offL, offR, d }) => [slide(l, offL, d), slide(r, offR, d)]));
    grid.replaceChildren();
  }

  async function stack(lines, holdMs = 320) {
    const H = hero.clientHeight, step = lh() * lines.length, mid = midY();
    const count = Math.ceil(Math.max(mid, H - mid) / step) + 1, groups = [];
    for (let k = 1; k <= count; k++) groups.push({ k, els: [...block(lines, mid - k * step, true), ...block(lines, mid + k * step, true)] });
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const IN_MS = 640, OUT_MS = 520, total = IN_MS + holdMs + OUT_MS;
    await Promise.all(groups.flatMap(({ k, els }) => els.map(el => el.firstChild.animate([
      { transform: 'translate3d(0,130%,0)', easing: 'cubic-bezier(.25, 1, .5, 1)' },
      { transform: 'translate3d(0,0,0)', offset: IN_MS / total },
      { transform: 'translate3d(0,0,0)', offset: (IN_MS + holdMs) / total, easing: 'cubic-bezier(.5, 0, .75, 0)' },
      { transform: 'translate3d(0,-130%,0)' }
    ], { duration: t(total), delay: t((k - 1) * 65), fill: 'both' }).finished)));
    groups.forEach(g => g.els.forEach(el => el.remove()));
  }

  // The full sentence builds into the board layout
  function layout() {
    const L = lh(), top = top0();
    return LINES.map((_, i) => top + i * L + L / 2);
  }
  function placeStamp(ys) {
    // Figma: seal centre sits 201.1px right of centre, on the line between "COFFEE, SANDOS &" and the line below
    const f = fs();
    stamp.style.left = (hero.clientWidth / 2 + f * 2.514) + 'px';
    stamp.style.top = (ys[4] + f * 0.5) + 'px';
  }
  async function sentence(prev) {
    if (prev) { await awayAll(prev, 360); prev.forEach(el => el.remove()); }
    const ys = layout();
    const lines = LINES.map((w, i) => line(w, ys[i]));
    placeStamp(ys);
    await Promise.all(lines.map((el, i) => up(el, 520, i * 90)));
    await anim(stampImg, [
      { opacity: 0, transform: 'rotate(-24deg) scale(1.9)' },
      { opacity: 1, offset: .6 },
      { opacity: 1, transform: 'rotate(-5.04deg) scale(1)' }
    ], 600, 'cubic-bezier(.3, 1.5, .5, 1)');
    // Only now that everything has stopped moving, the address pops in
    await anim(address, [
      { opacity: 0, transform: 'translateX(-50%) translateY(14px) scale(.9)' },
      { opacity: 1, transform: 'translateX(-50%) translateY(0) scale(1)' }
    ], 520, 'cubic-bezier(.3, 1.5, .5, 1)');
    // Plays once: everything stays in place from here on.
  }

  function showStatic() {
    stage.replaceChildren();
    stampImg.getAnimations().forEach(a => a.cancel());
    const ys = layout();
    LINES.forEach((w, i) => { line(w, ys[i]).firstChild.style.transform = 'none'; });
    stampImg.style.transform = 'rotate(-5.04deg)';
    placeStamp(ys);
    stampImg.style.opacity = 1;
  }

  // Plays once each time the page is opened or refreshed, then rests on the finished layout
  async function play() {
    try {
      let els = null;
      for (const p of PHRASES) {
        els = await enter(p.lines, els);
        if (p.effect === 'rows') await rows(p.lines[0]);
        else if (p.effect === 'stack') await stack(p.echo || p.lines, p.hold || 320);
        else if (p.effect === 'split') await split(p.lines[0]);
        else await wait(p.hold || 0);
      }
      await sentence(els);
      finished = true;
      if (sizeChanged) redrawFinished();
    } catch (e) {
      finished = true;
      grid.replaceChildren();
      showStatic();
      address.style.opacity = 1;
    }
  }

  // Wait for the headline font itself before measuring anything (Safari can say
  // fonts are 'ready' before the web font has actually loaded)
  const fontReady = document.fonts
    ? Promise.race([document.fonts.load('700 80px "Akzidenz Extended"').then(() => document.fonts.ready),
                    new Promise(r => setTimeout(r, 2500))])
    : Promise.resolve();

  // If the window changes width (e.g. dragging a small Safari window bigger), the
  // finished layout is redrawn at the new size so nothing overlaps. While the
  // animation is still playing it is left to finish, then redrawn. Tiny or
  // height-only changes (page frames settling, phone address bars) are ignored.
  let finished = false, sizeChanged = false, lastW = innerWidth, resizeTimer;
  function redrawFinished() {
    grid.replaceChildren();
    showStatic();
    address.style.opacity = 1;
    address.style.transform = 'translateX(-50%)';
  }
  addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (Math.abs(innerWidth - lastW) < 4) return;
      lastW = innerWidth;
      if (finished) redrawFinished(); else sizeChanged = true;
    }, 200);
  });

  fontReady.then(() => {
    if (reduceMotion) { finished = true; showStatic(); address.style.opacity = 1; }
    else play();
  });

  /* ---------- Scroll effects ----------
     The wax seal turns slowly as you scroll; the hero's shadow fades away
     as the footer finishes revealing. */
  const footer = document.querySelector('.footer');
  const SPIN_PER_PX = 0.2;   // degrees of spin per pixel scrolled
  let ticking = false;

  function onScroll() {
    if (!reduceMotion) stamp.style.setProperty('--spin', (scrollY * SPIN_PER_PX) + 'deg');
    const r = hero.getBoundingClientRect();
    const revealed = (innerHeight - r.bottom) / footer.offsetHeight;
    hero.style.setProperty('--lift', Math.min(1, Math.max(0, 1 - revealed)).toFixed(3));
    ticking = false;
  }
  addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  onScroll();

  /* ---------- Footer reveal ---------- */
  const revealObserver = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (e.isIntersecting) { e.target.classList.add('is-in'); revealObserver.unobserve(e.target); }
    }
  }, { threshold: 0.2 });
  document.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));

  /* ---------- Newsletter sign-up ----------
     Not connected yet. When the client picks a provider (Mailchimp, Klaviyo, Kit…),
     put its form endpoint in NEWSLETTER_URL and the form will post to it. */
  const NEWSLETTER_URL = '';
  const form = document.getElementById('signup');
  const input = document.getElementById('email');
  const msg = document.getElementById('signupMsg');

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const email = input.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      msg.textContent = 'PLEASE ENTER A VALID EMAIL ADDRESS.';
      input.focus();
      return;
    }
    if (NEWSLETTER_URL) {
      try {
        await fetch(NEWSLETTER_URL, { method: 'POST', mode: 'no-cors', body: new FormData(form) });
      } catch (err) {
        msg.textContent = 'SOMETHING WENT WRONG. PLEASE TRY AGAIN.';
        return;
      }
    }
    form.classList.add('is-done');
    msg.textContent = 'GRAZIE. YOU’RE ON THE LIST.';
  });
  input.addEventListener('input', () => { if (!form.classList.contains('is-done')) msg.textContent = ''; });
}
