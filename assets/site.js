// Equations: each .tex element carries its TeX source in data-tex.
for (const el of document.querySelectorAll('.tex')) {
  try { katex.render('\\displaystyle ' + el.dataset.tex, el, { throwOnError: false }); }
  catch { el.textContent = el.dataset.tex; }
}

// The field of a moving point charge.
//
// The charge moves along one straight line (y). A field line is then exactly the set of points
//     r(t') + c (t - t') n(t'),    for every earlier time t',
// where n(t') is a direction that stays fixed in the charge's own rest frame. Seen from the page,
// that direction is tilted by the aberration formula, using the speed the charge had at time t'.
// Lengths are in metres and times in nanoseconds. One second on screen is one nanosecond.
{
  const c = 0.299792458, dt = 1 / 120, vMax = 0.65 * c;
  const canvas = document.getElementById('field'), g = canvas.getContext('2d');
  const moveBtn = document.getElementById('move'), shakeBtn = document.getElementById('shake');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const N = 1100, ys = new Float64Array(N), bs = new Float64Array(N);
  let head = 0, y = -0.1, v = 0, goal = -0.1, t = 0, shaking = false, dragging = false, last = 0, idle = 0;
  let W = 0, H = 0, px = 300, lines = 28, cx = 0, cy = 0, visible = true, raf = 0;
  ys.fill(y);

  const step = () => {
    t += dt;
    if (shaking) goal = 0.09 * Math.sin(2 * t);
    // A follower that never exceeds 0.65 c.
    const a = Math.max(-0.45, Math.min(0.45, 30 * (goal - y) - 11 * v));
    v = Math.max(-vMax, Math.min(vMax, v + a * dt));
    y += v * dt;
    head = (head + 1) % N; ys[head] = y; bs[head] = v / c;
  };

  const draw = () => {
    g.clearRect(0, 0, W, H);
    const X = cx, Y = cy - y * px, reach = Math.hypot(Math.max(cx, W - cx), H);
    const fade = g.createRadialGradient(cx, cy, 0, cx, cy, Math.min(reach, px * 1.75));
    fade.addColorStop(0, 'rgba(255,179,71,1)'); fade.addColorStop(.45, 'rgba(255,179,71,.8)'); fade.addColorStop(1, 'rgba(255,179,71,0)');
    g.strokeStyle = fade; g.lineWidth = 2.4; g.lineJoin = 'round';
    const a = Math.max(5, px * .02), count = Math.min(N, Math.ceil(1.8 / (c * dt)));
    for (let i = 0; i < lines; i++) {
      const th = (i + .5) / lines * 2 * Math.PI, s0 = Math.sin(th), c0 = Math.cos(th);
      let tip = null, prev = null;
      g.beginPath();
      for (let k = 0; k < count; k++) {
        const j = (head - k + N) % N, b = bs[j], d = 1 + b * c0, r = c * k * dt;
        const nx = s0 * Math.sqrt(1 - b * b) / d, ny = (c0 + b) / d;
        const qx = cx + r * nx * px, qy = cy - (ys[j] + r * ny) * px;
        k ? g.lineTo(qx, qy) : g.moveTo(qx, qy);
        if (!tip && prev && Math.hypot(qx - X, qy - Y) > px * .45) tip = [qx, qy, Math.atan2(qy - prev[1], qx - prev[0])];
        prev = [qx, qy];
      }
      g.stroke();
      if (tip) { g.save(); g.fillStyle = '#ffb347'; g.translate(tip[0], tip[1]); g.rotate(tip[2]); g.beginPath(); g.moveTo(a * 1.2, 0); g.lineTo(-a, -a * .85); g.lineTo(-a, a * .85); g.fill(); g.restore(); }
    }
    const R = Math.max(18, px * .085);
    g.fillStyle = '#f4f4f4'; g.beginPath(); g.arc(X, Y, R, 0, 7); g.fill();
    g.strokeStyle = '#191a1d'; g.lineWidth = 3.5; g.beginPath();
    g.moveTo(X - R / 2, Y); g.lineTo(X + R / 2, Y); g.moveTo(X, Y - R / 2); g.lineTo(X, Y + R / 2); g.stroke();
  };

  const size = () => {
    const r = canvas.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1);
    W = r.width; H = r.height; canvas.width = W * k; canvas.height = H * k; g.setTransform(k, 0, 0, k, 0, 0);
    const wide = innerWidth > 820;
    cx = W * (wide ? .7 : .5); cy = H * (wide ? .42 : .5); px = wide ? Math.min(W * .27, H * .52) : Math.min(W, H) * .42;
    lines = W < 560 ? 20 : 28;
    draw();
  };

  const flip = () => { shaking = false; shakeBtn.setAttribute('aria-pressed', 'false'); goal = y > 0 ? -0.1 : 0.1; idle = 0; };
  let debt = 0;
  const frame = now => {
    raf = 0;
    debt += Math.min(.05, (now - last) / 1000); last = now;
    while (debt >= dt) { step(); debt -= dt; idle += dt; }
    // Left alone, the charge moves by itself now and then.
    if (!still.matches && !shaking && !dragging && idle > 6) flip();
    draw(); run();
  };
  const run = () => {
    if (raf || !visible) return;
    if (still.matches && !shaking && !dragging && idle > 6) return; // settle and stop
    raf = requestAnimationFrame(frame);
  };
  const wake = () => { idle = 0; if (!raf) { last = performance.now(); run(); } };

  moveBtn.addEventListener('click', () => { flip(); wake(); });
  shakeBtn.addEventListener('click', () => {
    shaking = !shaking; shakeBtn.setAttribute('aria-pressed', shaking);
    if (shaking) t = 0; else goal = y > 0 ? 0.1 : -0.1;
    wake();
  });
  const at = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const near = e => { const [mx, my] = at(e); return Math.hypot(mx - cx, my - (cy - y * px)) < 48; };
  canvas.addEventListener('pointerdown', e => {
    if (!near(e)) return;
    dragging = true; shaking = false; shakeBtn.setAttribute('aria-pressed', 'false'); canvas.setPointerCapture(e.pointerId); wake();
  });
  canvas.addEventListener('pointermove', e => {
    canvas.style.cursor = dragging ? 'grabbing' : near(e) ? 'grab' : '';
    if (dragging) goal = Math.max(-.35, Math.min(.35, (cy - at(e)[1]) / px));
  });
  for (const x of ['pointerup', 'pointercancel']) canvas.addEventListener(x, () => { dragging = false; idle = 0; });
  // On touch screens, a finger that starts on the charge moves it; anywhere else it scrolls the page.
  canvas.addEventListener('touchstart', e => { if (near(e.touches[0])) e.preventDefault(); }, { passive: false });

  // Start with the kink already on its way.
  for (let i = 0; i < 60; i++) step();
  goal = 0.1;
  for (let i = 0; i < 330; i++) step();
  const resized = new ResizeObserver(size); resized.observe(canvas);
  const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) { last = performance.now(); run(); } }); seen.observe(canvas);
  if (still.matches) idle = 9;
}
