// Lab 2, the page: settings, clock, drawings, and the equations beside the lab's readings.
// All physics is in match-engine.js: `lab` is the lab, `p` holds what the equations predict. Drawing and text: lab-kit.js.
{
  const E = MatchEngine, { DT, DZ, L1, F0 } = E;
  const { $, INK, neat, round3, digits, plain, unit, ohms, angle, real, polar, series, put, fill, f_, e_, n_, par, boxes, sheet, stroke, curve, say, zigzag, dot, axis, reactor, drag,
    extremes, listEquations, compare, fit, texOnPage } = LabKit;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const DARK = '#191a1d', AMBER = '#ffb347', PLASTIC2 = '#2c5a63';

  // ---------- State. The frequency is in MHz here, and in Hz for the engine.
  const start = { Z01: 50, Z02: 50, RL: 150, XL: 0, l: 0.25, d: 0, f: 100 };
  const s = { ...start };
  const show = { fwd: true, echo: true, steady: true, first: true, second: true };
  let lab, p, A, B, N, span, settled, near, limit, low;        // A, B and N: places, in cells. near: step from which line 1's echo stays within 2% of the steady state.
  let t = 0, playing = true, speed = 1, from = null, rule = false, whole = false, tried = [], given = '';   // from: the place to look from, in metres; null is A
  const longest = 2e5;                            // steps that the lab can run, 10 µs
  const real_ = () => ({ ...s, f: s.f * 1e6 });

  const KEYS = ['Z01', 'RL', 'XL', 'Z02', 'l', 'd', 'f'];
  const limits = { Z01: [20, 150], Z02: [10, 300], RL: [5, 500], XL: [-300, 300], l: [0.01, 1], d: [0, 1], f: [80, 320] };
  const tenth = v => Math.round(v * 10) / 10 || 0, cm = v => Math.round(v * 100) / 100;
  const clean = { Z01: tenth, Z02: tenth, RL: tenth, XL: tenth, l: cm, d: cm, f: tenth };
  const snap = R => R < 20 ? Math.round(R * 2) / 2 : R < 200 ? Math.round(R) : Math.round(R / 5) * 5;
  const log = (key, steps) => { const [a, b] = limits[key], r = Math.log(b / a); return { from: i => Math.min(b, Math.max(a, snap(a * Math.exp(r * i / steps)))), to: v => steps * Math.log(v / a) / r }; };
  const same = { from: v => v, to: v => v };
  const slide = { Z01: log('Z01', 100), RL: log('RL', 100), Z02: log('Z02', 200), l: same, d: same, f: same,
    XL: { from: i => Math.sign(i) * Math.min(300, snap(50 * Math.abs(i) / (200 - Math.abs(i)))) || 0, to: X => 200 * X / (Math.abs(X) + 50) } };
  const parse = (key, text) => {
    const w = text.trim().toLowerCase().replace(',', '.').replace('−', '-').replace(/^([+-]?)\s*j/, '$1'), v = parseFloat(w);
    return Number.isNaN(v) ? null : clean[key](Math.min(limits[key][1], Math.max(limits[key][0], v)));
  };

  // ---------- New lines for new settings
  const nice = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50, 60, 80, 100, 150, 200];
  function build() {
    const old = lab && t >= settled ? { t, settled, P: lab.P } : null, set = real_();
    lab = new E.Lines(set); p = E.predict(set); ({ A, B, N } = lab);
    // Settled: every reading agrees with its equation. The larger the standing-wave ratio, the more sensitive the readings are.
    const odds = Math.max(1, Math.min(300, p.S / 3)), [all, two] = lab.settle(p, [3e-4 / odds, 0.02], longest);
    settled = all + N + 1.5 * lab.P; near = two;
    span = Math.round(Math.min(3000, Math.max(800, 4 * lab.P, near - A + 1.5 * lab.P)));
    lab.run(A + span);
    let hi = 0;
    for (const q of lab.segs) for (let j = 0; j <= 12; j++) { const k = q.from + q.N * j / 12; hi = Math.max(hi, E.size(E.steady(p, lab, k, q))); for (let m = 0; m <= A + span; m += 6) hi = Math.max(hi, Math.abs(lab.v(k, m, q))); }
    limit = nice.find(v => v >= 1.1 * hi) || hi * 1.1; low = -limit;
    if (old) { const P = lab.P; t = Math.min(longest, settled + ((old.t / old.P - settled / P) % 1 + 1) % 1 * P); }   // stay settled, and keep the phase
    const now = JSON.stringify([s.Z01, s.RL, s.XL, s.d, s.f]);
    if (now !== given) { given = now; tried = []; paintMap(); }
    clearTimeout(pause); pause = setTimeout(remark, 400);
    writeEquations(); writeSum(); writeDrift(); showSettings(); remember();
  }

  // A design leaves a mark on the map when the student pauses there. Of two marks that nearly touch, the better one stays.
  let pause = 0;
  function remark() {
    const now = { l: s.l, Z: s.Z02, share: p.share }, near = q => Math.hypot((q.l - now.l) * 28, Math.log(q.Z / now.Z) * 8) < 0.7;
    if (tried.some(q => near(q) && q.share >= now.share)) return;
    tried = tried.filter(q => !near(q)).slice(-160); tried.push(now); refresh();
  }

  // ---------- Settings on the page
  const text = (key, v) => neat(String(v));
  const waves = (v, sure = 0.004) => { // a length in wavelengths
    const x = v / p.lambda, known = [[1 / 8, 'λ/8'], [1 / 4, 'λ/4'], [3 / 8, '3λ/8'], [1 / 2, 'λ/2'], [3 / 4, '3λ/4'], [1, 'λ']].find(([a]) => Math.abs(x - a) < sure);
    return known ? known[1] : plain(x, 2) + ' λ';
  };
  const pc = x => unit.percent(Math.round(x * 1000) / 1000), matched = () => p.share >= 0.9995;
  const partName = () => p.L ? 'coil' : 'capacitor';
  function showSettings() {
    for (const key of KEYS) {
      const box = $(key), bar = $(key + '-r'), i = slide[key].to(s[key]);
      if (document.activeElement !== box) box.value = text(key, s[key]);
      if (document.activeElement !== bar || slide[key].from(+bar.value) !== s[key]) bar.value = i;
      fill(bar);
      bar.setAttribute('aria-valuetext', neat(String(s[key])) + (key === 'l' || key === 'd' ? ' metres' : key === 'f' ? ' megahertz' : ' ohms'));
    }
    $('design-is').innerHTML = `<b>${waves(s.l)}</b> long${s.f === 100 ? '' : ` at ${plain(s.f)} MHz`}, with <b>${plain(s.Z02 / s.Z01, 2)} ×</b> line 1’s impedance`;
    const size = p.L ? round3(p.L * 1e9) + ' nH' : p.C ? round3(p.C * 1e12) + ' pF' : '';
    $('load-is').innerHTML = (s.XL ? `The load is <b>${series(s.RL, s.XL)} Ω</b> at 100 MHz: a resistor in series with a ${partName()} of ${size}.` : `The load is a resistor of <b>${plain(s.RL)} Ω</b>.`)
      + (s.d ? ` Line 2 ends at B, ${plain(s.d, 2)} m before the load. In between is more of line 1’s cable.` : ' Line 2 ends right at the load.');
    $('f-home').disabled = s.f === 100;
  }
  // The settings are kept in the address, so that a link opens the lab with the same design.
  function remember() {
    try { history.replaceState(null, '', KEYS.every(k => s[k] === start[k]) ? location.pathname : '?' + new URLSearchParams(s)); } catch { /* not allowed in some frames */ }
  }
  function recall() {
    const q = new URLSearchParams(location.search);
    for (const key of KEYS) { const v = q.has(key) ? parse(key, q.get(key)) : null; if (v !== null) s[key] = v; }
  }
  // New settings start in the steady state. Only the task about the build-up switches the source on again.
  function use({ hide, slow, ...set }) {
    Object.assign(s, set); from = null;
    if (hide) { rule = false; showMap(false); given = ''; }
    speed = slow ? 0.3 : 1; $('speed').value = String(speed);
    lab = null; build(); t = slow ? 0.6 * A : settled;
    play(true);
  }
  function showMap(on) { whole = on; $('whole').setAttribute('aria-pressed', on); put($('whole'), on ? 'Hide the map' : 'Show every design'); }

  // ---------- Drawing
  const edges = w => w < 620 ? [58, w - 62] : [150, w - 118];
  const strip = document.createElement('canvas'); strip.height = 1;
  function shade() { // the voltage along the lines as a shade, lavender for plus and orange for minus
    strip.width = N + 1; const g = strip.getContext('2d'), img = g.createImageData(N + 1, 1);
    for (let k = 0, q = 0; k <= N; k++, q += 4) { const v = lab.v(k, t); img.data.set(v < 0 ? INK.minus : INK.plus, q); img.data[q + 3] = 205 * Math.min(1, Math.abs(v) / limit); }
    g.putImageData(img, 0, 0);
  }
  const arrow = (g, x, y, color) => { g.fillStyle = color; g.beginPath(); g.moveTo(x + 9, y); g.lineTo(x - 2, y - 5.5); g.lineTo(x - 2, y + 5.5); g.fill(); };
  const lookAt = () => from === null ? A : Math.min(N, from / DZ);
  const lookName = k => k === A ? '{Z_in}' : k === B && s.d ? '{Z_B}' : k === N ? '{Z_L}' : '{Z}';
  const seen = k => { // the impedance that the equations give, looking towards the load from cell k
    const q = k < A ? 0 : k < B ? 1 : 2, [Z, next, end] = [[s.Z01, p.Zin, A], [s.Z02, p.ZB, B], [s.Z01, p.ZL, N]][q];
    return E.look(Z, next, p.beta * DZ * (end - k));
  };
  let scale = 1;

  const layout = c => { // the same places in the circuit and in the picture of the voltage
    const [x0, right] = edges(c.w); scale = (right - x0) / Math.max(200, N);       // the picture shrinks only if the lines get longer than 2 m
    const X = k => x0 + scale * k; return { x0, X, x1: X(N), xa: X(A), xb: X(B) };
  };
  const plainB = () => Math.abs(p.ZB[1]) < 0.01 * p.ZB[0];       // does B see a plain resistance?

  function drawCircuit() {
    const c = sheet('circuit'); if (!c) return;
    const { g, w, h, small } = c, { x0, X, x1, xa, xb } = layout(c);
    const yc = 58, half = 21, top = yc - 32, foot = yc + 36, cx = small ? 19 : 32, xr = x0 - (small ? 11 : 20);

    // Source
    const za = cx + (small ? 6 : 26), zb = xr - (small ? 2 : 8);
    stroke(g, INK.wire, 2, [[cx, yc - 15], [cx, top], [za, t <= 0 ? top - 11 : top]]);
    stroke(g, INK.wire, 2, [[zb, top], [xr, top], [xr, yc], [x0, yc]]);
    stroke(g, INK.wire, 2, [[cx, yc + 15], [cx, foot], [xr, foot], [xr, yc + half], [x0, yc + half]]);
    stroke(g, INK.white, 2.4, zigzag(za, top, zb, top, 6));
    g.strokeStyle = INK.white; g.lineWidth = 2; g.beginPath(); g.arc(cx, yc, 14, 0, 7); g.stroke();
    curve(g, INK.white, 2, -8, 8, 1, q => [cx + q, yc - 5 * Math.sin(q / 8 * Math.PI)]);
    say(g, small ? '{R_g}' : `{R_g} = ${plain(s.Z01)} Ω`, (za + zb) / 2 - (small ? 0 : 4), top - (small ? 14 : 11), { align: 'center' });
    if (!small) say(g, '{V_g} = 10 V', cx + 21, yc + 5);

    // The lines, filled with the voltage they have now. A thinner inner conductor means a higher impedance.
    for (const q of lab.segs) { g.fillStyle = q.id === 1 ? PLASTIC2 : INK.plastic; g.fillRect(X(q.from), yc - half, scale * q.N, 2 * half); }
    shade(); g.drawImage(strip, x0, yc - half, x1 - x0, 2 * half);
    g.fillStyle = INK.shield; g.fillRect(x0, yc - half - 3, x1 - x0, 6); g.fillRect(x0, yc + half - 3, x1 - x0, 6);
    g.fillStyle = INK.copper; for (const q of lab.segs) { const r = Math.min(9, Math.max(1.2, 4 * Math.sqrt(50 / q.Z))); g.fillRect(X(q.from), yc - r, scale * q.N, 2 * r); }
    // Current: green dots, moved by the charge that has really passed. A dot sits wherever (x − shift)/gap is a whole number.
    const gap = 27, far = 4e10;
    for (const [y, sign] of [[yc, 1], [yc - half, -1], [yc + half, -1]]) {
      let last = null;
      for (let k = 0; k <= N; k++) {
        const x = X(k), f = (x - x0 - sign * far * lab.charge(k, t)) / gap;
        if (last !== null && Math.floor(f) !== Math.floor(last)) { const q = (Math.ceil(last) - last) / (f - last); dot(g, x - scale * (1 - Math.min(1, Math.max(0, q))), y, 2.7, INK.current); }
        last = f;
      }
    }
    // The two ends of line 2
    for (const [x, name, side] of [[xa, 'A', -1], [xb, 'B', 1]]) {
      stroke(g, INK.orange, 2, [[x, yc - half - 12], [x, yc + half + 8]]);
      say(g, name, x + side * 5, yc - half - (small ? 13 : 8), { color: INK.orange, size: 16, weight: 800, align: side < 0 ? 'right' : 'left' });
    }
    if (!small || xa - x0 > 110) say(g, 'line 1', (x0 + xa) / 2, yc - half - 10, { align: 'center' });
    if (xb - xa > 74) say(g, 'line 2', (xa + xb) / 2, yc - half - 10, { color: INK.section, align: 'center' });

    // Load, with its values beside it
    const xl = x1 + (small ? 18 : 30), a = x1 + (small ? 8 : 13), both = s.XL !== 0, up = yc - (both ? 32 : 28), dn = yc + (both ? 38 : 32);
    stroke(g, INK.wire, 2, [[x1, yc], [a, yc], [a, up], [xl, up], [xl, both ? yc - 28 : yc - 22]]);
    stroke(g, INK.wire, 2, [[xl, both ? yc + 33 : yc + 22], [xl, dn], [a, dn], [a, yc + half], [x1, yc + half]]);
    stroke(g, INK.white, 2.4, zigzag(xl, both ? yc - 28 : yc - 22, xl, both ? yc - 1 : yc + 22, 7));
    if (both) { stroke(g, INK.wire, 2, [[xl, yc - 1], [xl, yc + 5]]); reactor(g, xl, yc + 5, yc + 33, p.L > 0); }
    const tag = { size: small ? 13 : 15 }, ohm = small ? '' : ' Ω';
    say(g, plain(s.RL) + ohm, xl + 13, both ? yc - 9 : yc + 5, tag);
    if (both) say(g, (p.X < 0 ? '−j' : 'j') + plain(Math.abs(p.X), 0) + ohm, xl + 14, yc + 25, tag);

    // Look towards the load from here. The label gives what the equations say, so it holds in the steady state.
    const kl = lookAt(), xk = X(kl), yl = yc + half + 25, away = (N - kl) * DZ, z = `${lookName(kl)} = ${ohms(seen(kl))}` + (kl === A ? t < settled ? ' in the end' : '' : away > 0.004 ? `, ${plain(away, 2)} m from the load` : '');
    stroke(g, INK.orange, 2, [[xk, yc + half + 3], [xk, yl], [xk + 20, yl]]); arrow(g, xk + 20, yl, INK.orange);
    const flip = xk + 36 + (kl === A ? 150 : 250) > w; say(g, z, flip ? xk - 10 : xk + 36, yl + 5, { color: INK.orange, size: 16, weight: 750, align: flip ? 'right' : 'left' });

    // The impedance as a staircase: line 1, line 2, and what B sees. Equal ratios are equally tall steps.
    const y1 = h - 10, tall = 34, end = w - 8, levels = [s.Z01, s.Z02, ...(plainB() ? [p.ZB[0]] : [])], lo = Math.min(...levels), range = Math.log(Math.max(...levels) / lo), per = Math.min(46, range ? tall / range : 0);
    const Y = Z => y1 - 12 - per * Math.log(Z / lo), tread = (from, to, Z, color, back) => { g.fillStyle = back; g.fillRect(from, Y(Z), to - from, y1 - Y(Z)); stroke(g, color, 3, [[from, Y(Z)], [to, Y(Z)]]); };
    tread(x0, xa, s.Z01, INK.white, '#2a2c31'); tread(xa, xb, s.Z02, INK.section, '#1f3a38'); if (plainB()) tread(xb, end, p.ZB[0], INK.white, '#2a2c31');
    if (!small) say(g, 'impedance', x0 - 9, y1 - 6, { color: INK.soft, size: 14, weight: 500, align: 'right' });
    const times = (b, a) => `× ${plain(b / a, 2)}`, one = plain(s.Z01) + ' Ω', two = plain(s.Z02) + ' Ω';
    say(g, one, x0 + 6, Y(s.Z01) - 7, { size: 14 });
    const tight = xb - xa < 62; if (!tight) say(g, two, (xa + xb) / 2, Y(s.Z02) - 7, { size: 14, color: INK.section, align: 'center' });
    say(g, times(s.Z02, s.Z01), xa - 7, Y(s.Z01) - 7, { size: 14, color: INK.orange, align: 'right' });
    if (plainB()) {
      say(g, unit.ohm(p.ZB[0]).replace('.0 ', ' '), end - 4, Y(p.ZB[0]) - 7, { size: 14, align: 'right' });
      if (end - xb > 128) say(g, times(p.ZB[0], s.Z02), xb + 7, Y(p.ZB[0]) - 7, { size: 14, color: INK.orange });
    } else say(g, `B sees ${ohms(p.ZB)}`, Math.min(xb + 8, end - 130), y1 - 4, { size: 14, halo: DARK });
  }

  function drawVolts(env) {
    const c = sheet('volts'); if (!c) return;
    const { g, w, h, small } = c, { x0, X, x1, xa, xb } = layout(c), row = $('look-row').style, bar = $('look');
    row.setProperty('--left', x0 + 'px'); row.setProperty('--right', w - x1 + 'px'); if (document.activeElement !== bar) bar.value = lookAt() / N; fill(bar);
    const y0 = 22, y1 = h - 26, Y = v => y1 - (v - low) / (limit - low) * (y1 - y0);
    axis(g, x0, x1, Y, small, low, limit);
    for (const [x, name] of [[xa, 'A'], [xb, 'B']]) { stroke(g, INK.orange, 1, [[x, y0 - 4], [x, y1]], [2, 4]); say(g, name, x, 13, { color: INK.orange, weight: 800, size: 14, align: xb - xa > 16 ? 'center' : name === 'A' ? 'right' : 'left' }); }
    for (let z = 0; z <= N * DZ + 1e-9; z += 0.5) say(g, plain(z), X(z / DZ), h - 6, { color: INK.soft, size: 14, weight: 500, align: 'center' });
    say(g, small ? '{z}' : '{z} (m)', x1 + (small ? 14 : 22), h - 6, { color: INK.soft, size: 14, weight: 500 });
    g.fillStyle = 'rgba(244,244,244,.09)'; g.beginPath();
    for (let k = 0; k <= N; k++) g.lineTo(X(k), Y(env.top[k]));
    for (let k = N; k >= 0; k--) g.lineTo(X(k), Y(-env.top[k]));
    g.fill();
    const each = (color, width, f, dash) => { for (const q of lab.segs) curve(g, color, width, q.from, q.from + q.N, 1, k => [X(k), Y(f(k, q))], dash); };
    if (show.steady) for (const sign of [1, -1]) each('rgba(244,244,244,.72)', 1.8, (k, q) => sign * E.size(E.steady(p, lab, k, q)), [7, 6]);
    if (show.echo) each(INK.echo, 2.2, (k, q) => lab.echo(k, t, q));
    if (show.fwd) each(INK.fwd, 2.2, (k, q) => lab.forward(k, t, q));
    each(INK.white, 3.2, (k, q) => lab.v(k, t, q));
    const kl = lookAt(); if (kl !== A) stroke(g, INK.orange, 1.6, [[X(kl), y0], [X(kl), y1]]);

    // The highest and the lowest place that the lab finds on line 1. If line 2 is the same cable, the search goes on to its end.
    if (t > 2 * A + lab.P / 2) {
      const same = s.Z02 === s.Z01, { hi, lo, max, min } = same ? extremes(env.peak, 2 * lab.w, 0.03) : line1(env), stop = same ? N : A, marks = [];
      if (max > 1.04 * min) marks.push([hi, small ? '' : 'highest ', max], [lo, small ? '' : 'lowest ', min]);
      if (!same) marks.push([N, small ? '' : 'at the load ', env.peak[N]]);
      for (const [k, word, peak] of marks) {
        const x = X(k), y = Y(Math.min(env.top[Math.round(k)], limit)); dot(g, x, y, 4, INK.white);
        const right = k > stop - 40, left = x < x0 + 60; say(g, word + unit.V(peak), left ? x0 + 4 : right ? x - 6 : x, y - 9, { size: 14, align: left ? 'left' : right ? 'right' : 'center', halo: 'rgba(25,26,29,.8)' });
      }
    }
  }
  const line1 = env => extremes(env.peak.subarray(0, A + 1), 2 * lab.w, 0.03);

  // ---------- The two echoes on line 1 as arrows, tip to tail, over the last period: size, and turn against the wave that arrives at A
  function drawTwo() {
    const c = sheet('two'); if (!c) return;
    const { g, w, h } = c, one = lab.segs[0], go = lab.fit(m => lab.forward(A, m, one), t), on = E.size(go) > 1e-9, phase = on ? E.div(go, [E.size(go), 0]) : [1, 0];
    const a = on ? E.div(lab.fit(m => lab.at(lab.first, m), t), phase) : [0, 0], all = on ? E.div(lab.fit(m => lab.at(one.left, m), t), phase) : [0, 0], b = E.sub(all, a);
    const wide = w - 176, plainEcho = 5 * E.size(E.gamma(p.ZL, s.Z01)), pts = [[0, 0], a, all], xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
    const span = f => Math.max(0.01, Math.max(...f) - Math.min(...f)), k = Math.min(100 / Math.max(1, plainEcho), (wide - 30) / span(xs), (h - 24) / span(ys));
    const ox = wide / 2 - k * (Math.max(...xs) + Math.min(...xs)) / 2, oy = h / 2 + k * (Math.max(...ys) + Math.min(...ys)) / 2, at = q => [ox + k * q[0], oy - k * q[1]];
    const pointer = ([x0, y0], [x1, y1], color, dash, off = 0) => {
      const len = Math.hypot(x1 - x0, y1 - y0); if (len < 2.5) return; const ux = (x1 - x0) / len, uy = (y1 - y0) / len, q = Math.min(11, len * 0.6), mx = -uy * off, my = ux * off;
      stroke(g, color, 3.2, [[x0 + mx, y0 + my], [x1 - ux * q + mx, y1 - uy * q + my]], dash ? [6, 4] : []);
      g.fillStyle = color; g.beginPath(); g.moveTo(x1 + mx, y1 + my); g.lineTo(x1 - ux * q - uy * q * 0.55 + mx, y1 - uy * q + ux * q * 0.55 + my); g.lineTo(x1 - ux * q + uy * q * 0.55 + mx, y1 - uy * q - ux * q * 0.55 + my); g.fill();
    };
    const cross = Math.abs(a[0] * b[1] - a[1] * b[0]), flat = cross <= 0.12 * E.size(a) * E.size(b) ? 5 : 0;      // arrows on one line are drawn side by side
    pointer(at([0, 0]), at(all), INK.white, false, 0); pointer(at([0, 0]), at(a), INK.echo, false, -flat); pointer(at(a), at(all), INK.echo, true, -flat);
    dot(g, ...at([0, 0]), 4, INK.white); if (k * E.size(all) < 2.5) { g.strokeStyle = INK.white; g.lineWidth = 2; g.beginPath(); g.arc(...at([0, 0]), 8, 0, 7); g.stroke(); }
    const v = q => unit.V(q < 5e-3 ? 0 : q), rel = E.size(a) > 0.02 && E.size(b) > 0.02 ? Math.round(angle(E.div(b, a))) : null, x = wide + 6, soft = { size: 14, color: INK.soft, weight: 500 };
    const lines = [['echo from A', v(E.size(a)), INK.echo, []], ['from line 2', v(E.size(b)), INK.echo, [5, 4]], ['left on line 1', v(E.size(all)), INK.white, []]];
    lines.forEach(([name, value, color, dash], j) => { const y = 26 + 44 * j; stroke(g, color, 3, [[x, y - 5], [x + 20, y - 5]], dash); say(g, name, x + 28, y, soft); say(g, value, w - 2, y, { size: 16, weight: 800, align: 'right' });
      if (j === 1 && rel !== null) say(g, Math.abs(rel) >= 179 ? 'upside down' : !rel ? 'in step with it' : `turned by ${neat(rel + '°')}`, x + 28, y + 17, soft); });
  }

  // ---------- The echo at A against time. Time 0 is when the wave reaches A.
  let scopeMap = null;
  function drawScope() {
    const c = sheet('scope'); if (!c) return;
    const { g, w, h, small } = c, [x0, x1] = [edges(w)[0], w - (small ? 24 : 60)], m0 = Math.max(A, t - span), X = m => x0 + (x1 - x0) * (m - m0) / span;
    const top = nice.concat(0.5, 0.2, 0.1).sort((a, b) => a - b).find(v => v >= 1.06 * Math.max(5 * Math.abs(p.a), 5 * p.G, 5 * (1 - p.a * p.a) * E.size(p.b), 0.5)), y0 = 24, y1 = h - 26, Y = v => (y0 + y1) / 2 - v / top * (y1 - y0) / 2;
    scopeMap = { x0, x1, m0 };
    axis(g, x0, x1, Y, small, -top, top);
    const ns = 1e-9 / DT, every = [5, 10, 20, 50].find(q => span / ns / q * 42 < x1 - x0) || 100;
    for (let q = Math.ceil((m0 - A) / ns / every) * every; A + q * ns <= m0 + span + 1e-6; q += every) say(g, plain(q), X(A + q * ns), h - 6, { color: INK.soft, size: 14, weight: 500, align: 'center' });
    say(g, 'ns', x1 + (small ? 6 : 22), h - 6, { color: INK.soft, size: 14, weight: 500 });
    const x = X(near);
    if (near > A + 1 && x > x0 && x < x1) stroke(g, INK.orange, 1.2, [[x, y0 - 14], [x, y1]], [4, 4]);
    if (x > x0 + 70) say(g, 'transient', (x0 + Math.min(x, x1)) / 2, 13, { color: INK.orange, align: 'center' });
    if (x < x1 - 90) say(g, x < x1 - 200 ? 'steady state, within 2%' : 'steady state', (Math.max(x, x0) + x1) / 2, 13, { align: 'center' });
    // When the second echo comes back
    const back = A + 2 * (B - A); if (back > m0 && back < m0 + span) stroke(g, '#5b5f69', 1.2, [[X(back), y0], [X(back), y1]], [2, 4]);
    const aim = E.mul(p.GA, p.atA), end = Math.min(t, m0 + span), step = Math.max(1, Math.floor(span / (2 * (x1 - x0)))), one = lab.segs[0];
    if (end <= A) { say(g, 'the wave is still on its way to A', (x0 + x1) / 2, Y(0) - 10, { color: INK.soft, align: 'center' }); return; }
    const first = m => lab.at(lab.first, m), all = m => lab.at(one.left, m);
    if (show.second) curve(g, INK.echo, 2, m0, end, step, m => [X(m), Y(all(m) - first(m))], [6, 5]);
    if (show.first) curve(g, INK.echo, 2, m0, end, step, m => [X(m), Y(first(m))]);
    if (show.steady) curve(g, 'rgba(244,244,244,.72)', 1.6, m0, m0 + span, 4, m => [X(m), Y(E.wave(aim, lab.w, m))], [6, 5]);
    curve(g, INK.white, 3, m0, end, step, m => [X(m), Y(all(m))]);
    dot(g, X(end), Y(all(end)), 5, INK.white);
  }

  // ---------- The map of designs: length across, impedance upwards
  const heat = share => { // from the background to amber, in ten steps, like the height lines on a map
    const q = Math.min(1, Math.max(0, share)), f = q > 0.99 ? 1 : Math.floor(q * 10) / 10 * 0.92, mix = (a, b) => Math.round(a + (b - a) * f ** 1.6);
    return [mix(34, 255), mix(36, 179), mix(41, 71)];
  };
  const chart = document.createElement('canvas');
  function paintMap() {
    chart.width = 201; chart.height = 161; const g = chart.getContext('2d'), img = g.createImageData(201, 161), set = real_();
    for (let j = 0, q = 0; j < 161; j++) for (let i = 0; i < 201; i++, q += 4) { img.data.set(heat(E.share({ ...set, l: i / 200, Z02: 300 * (10 / 300) ** (j / 160) })), q); img.data[q + 3] = 255; }
    g.putImageData(img, 0, 0);
  }
  const mapBox = (w, h) => ({ x0: 40, x1: w - 14, y0: 28, y1: h - 42 });
  function drawMap() {
    const c = sheet('map'); if (!c) return;
    const { g, w, h } = c, { x0, x1, y0, y1 } = mapBox(w, h), X = l => x0 + (x1 - x0) * l, Y = Z => y0 + (y1 - y0) * Math.log(300 / Z) / Math.log(30);
    g.fillStyle = '#222429'; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    if (whole) { g.imageSmoothingEnabled = false; g.drawImage(chart, x0, y0, x1 - x0, y1 - y0); g.imageSmoothingEnabled = true; }
    for (const Z of [10, 20, 50, 100, 200]) { if (!whole) stroke(g, INK.rule, 1, [[x0, Y(Z)], [x1, Y(Z)]]); say(g, String(Z), x0 - 7, Y(Z) + 5, { color: INK.soft, size: 13, weight: 500, align: 'right' }); }
    say(g, 'impedance {Z_02} (Ω)', 6, 15, { color: INK.soft, size: 14, weight: 500 });
    for (const l of [0, 0.25, 0.5, 0.75, 1]) { if (!whole && l % 1) stroke(g, INK.rule, 1, [[X(l), y0], [X(l), y1]]); say(g, plain(l), X(l), y1 + 17, { color: INK.soft, size: 13, weight: 500, align: 'center' }); }
    say(g, 'length {l} (m)', (x0 + x1) / 2, h - 7, { color: INK.soft, size: 14, weight: 500, align: 'center' });
    stroke(g, INK.section, 1, [[x0, Y(s.Z02)], [x1, Y(s.Z02)]], [3, 4]); stroke(g, INK.section, 1, [[X(s.l), y0], [X(s.l), y1]], [3, 4]);
    for (const q of tried) { const [r, gr, b] = heat(q.share); if (whole) { g.strokeStyle = DARK; g.lineWidth = 1; } else { g.strokeStyle = '#5b5f69'; g.lineWidth = 1; } g.fillStyle = `rgb(${r},${gr},${b})`; g.beginPath(); g.arc(X(q.l), Y(q.Z), 5, 0, 7); g.fill(); g.stroke(); }
    const x = X(s.l), y = Y(s.Z02), [r, gr, b] = heat(p.share); dot(g, x, y, 11, DARK); dot(g, x, y, 9, INK.white); dot(g, x, y, 6.5, `rgb(${r},${gr},${b})`);
    const label = pc(p.share), left = x > (x0 + x1) / 2; say(g, label, x + (left ? -16 : 16), y > y0 + 26 ? y - 10 : y + 22, { weight: 800, size: 16, align: left ? 'right' : 'left', halo: 'rgba(25,26,29,.82)' });
  }

  // ---------- The Smith chart, for line 1's impedance
  function drawSmith() {
    const c = sheet('smith'); if (!c) return;
    const { g, w, h } = c, R = Math.min(w / 2 - 8, h / 2 - 10), cx = w / 2, cy = h / 2, at = z => { const q = E.gamma(z, s.Z01); return [cx + R * q[0], cy - R * q[1]]; };
    g.save(); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.clip();
    for (const r of [0.2, 0.5, 1, 2, 5]) { g.strokeStyle = r === 1 ? '#a8986a' : '#5d573f'; g.lineWidth = r === 1 ? 1.4 : 1; g.beginPath(); g.arc(cx + R * r / (1 + r), cy, R / (1 + r), 0, 7); g.stroke(); }
    for (const x of [0.5, 1, 2]) for (const q of [1, -1]) { g.strokeStyle = '#3d5b68'; g.lineWidth = 1; g.beginPath(); g.arc(cx + R, cy - q * R / x, R / x, 0, 7); g.stroke(); }
    g.restore();
    stroke(g, '#3d5b68', 1, [[cx - R, cy], [cx + R, cy]]);
    g.strokeStyle = INK.soft; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke();
    // Every length of line 2, then the way from the load: d along line 1's cable, l along line 2
    const path = (Z, z, x, color, width, dash) => curve(g, color, width, 0, 60, 1, j => at(E.look(Z, z, x * j / 60)), dash);
    path(s.Z02, p.ZB, Math.PI, '#3f8f80', 1.4, [3, 4]);
    if (s.d) path(s.Z01, p.ZL, p.bd, INK.echo, 3.4);
    path(s.Z02, p.ZB, p.bl, INK.section, 4);
    g.strokeStyle = INK.white; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, 9, 0, 7); g.stroke();
    const mark = (z, name, color, r = 5.5, left = false) => { const [x, y] = at(z); dot(g, x, y, r + 2, DARK); dot(g, x, y, r, color); if (name) { const down = y > cy + 8, flip = x > cx + R * 0.6 || left; say(g, name, x + (flip ? -10 : 10), y + (down ? 22 : -10), { color, weight: 800, align: flip ? 'right' : 'left', halo: 'rgba(25,26,29,.8)' }); } };
    mark(p.ZL, 'load', INK.white); if (s.d) mark(p.ZB, 'B', INK.orange);
    mark(p.Zin, matched() ? 'A: matched' : 'A', INK.orange, 6.5, at(p.Zin)[0] <= at(p.ZL)[0]);
    const k = lookAt(); if (k !== A && k !== B && k !== N) mark(seen(k), '', AMBER, 4);
  }
  // ---------- How much power gets through at other frequencies
  const bandBox = w => [w < 620 ? 46 : 54, w - (w < 620 ? 14 : 24)];
  function drawBand() {
    const c = sheet('band'); if (!c) return;
    const { g, w, h, small } = c, [x0, x1] = bandBox(w), y0 = 16, y1 = h - 42, X = f => x0 + (x1 - x0) * (f - 80) / 240, Y = q => y1 - (y1 - y0) * q;
    for (const q of [0, 0.25, 0.5, 0.75, 1]) { stroke(g, q ? INK.rule : INK.zero, q ? 1 : 1.5, [[x0, Y(q)], [x1, Y(q)]]); say(g, q * 100 + '%', x0 - 8, Y(q) + 5, { color: q ? INK.soft : INK.zero, size: 13, weight: 500, align: 'right' }); }
    for (const f of [100, 150, 200, 250, 300]) { stroke(g, INK.rule, 1, [[X(f), y1], [X(f), y1 + 5]]); say(g, String(f), X(f), y1 + 19, { color: INK.soft, size: 13, weight: 500, align: 'center' }); }
    say(g, 'frequency (MHz)', (x0 + x1) / 2, h - 5, { color: INK.soft, size: 14, weight: 500, align: 'center' });
    const at = (f, more) => E.share({ ...s, ...more, f: f * 1e6 });
    curve(g, '#8b8f99', 2, 80, 320, 2, f => [X(f), Y(at(f, { Z02: s.Z01 }))], [6, 5]);
    curve(g, AMBER, 3, 80, 320, 1, f => [X(f), Y(at(f))]);
    stroke(g, INK.orange, 1.2, [[X(s.f), y0], [X(s.f), y1]], [3, 4]); dot(g, X(s.f), Y(p.share), 7, DARK); dot(g, X(s.f), Y(p.share), 5.5, INK.white);
    const left = s.f > 240, yy = Y(p.share); say(g, pc(p.share), X(s.f) + (left ? -11 : 11), yy < y0 + 30 ? yy + 24 : yy - 10, { weight: 800, align: left ? 'right' : 'left', halo: 'rgba(25,26,29,.82)' });
  }
  function writeDrift() {
    const back = 1 - p.share, half = plain(s.f), at = f => E.share({ ...s, f: f * 1e6 });
    let words = `At ${half} MHz, line 2 is ${waves(s.l)} long, and ${pc(back)} of the power goes back.`;
    if (at(100) > 0.99) {
      let a = 100, b = 100; while (a > 20 && at(a - 0.5) >= 0.99) a -= 0.5; while (b < 320 && at(b + 0.5) >= 0.99) b += 0.5;
      words += ` This design lets at least 99% through from ${Math.ceil(a)} to ${Math.floor(b)} MHz.`;
    }
    $('drift-text').textContent = 'Every length is cut for one frequency. If the source changes, the wavelength changes, and the lengths are no longer right. ' + words;
  }

  // ---------- Echo by echo
  let rowsAt = [];
  function writeSum() {
    const list = E.echoes(p, 5), trip = 2 * (B - A), v = x => unit.V(x < 5e-4 ? 0 : x), ns = m => plain(m * trip * DT * 1e9, 1) + ' ns', later = s.d || p.X;
    const R = p.ZB[0], plainR = Math.abs(p.ZB[1]) < 0.01 * R, up = (a, b) => `from ${plain(a, 1)} to ${plain(b, 1)} Ω (× ${plain(b / a, 2)})`;
    const lone = Math.abs(p.a) < 1e-9, size = E.size(list[1]), fits = E.size(p.b) < 1e-6;
    const steps = !plainR || lone || fits ? '' : ` The impedance changes in two steps: ${up(s.Z01, s.Z02)} at A, and ${up(s.Z02, R)} at B.`;
    $('sum-text').textContent = (lone && fits ? `Everything is ${plain(s.Z01)} Ω, so there is no step and no echo.`
      : lone ? 'Both lines have the same impedance, so A sends nothing back. The only echo comes from B, and nothing cancels it.'
      : fits ? 'Line 2 fits what comes after it, so B sends nothing back. The only echo comes from A, and nothing cancels it.'
      : `The first echo leaves A at once. The second one goes through line 2 and back, so it comes out ${ns(1)} later. Later ones are smaller.`) + steps
      + (later ? ' The sizes and angles below hold once the part behind B has settled.' : '');
    let sum = [0, 0], html = `<thead><tr>${['After', 'New echo', 'Turned by', 'All together'].map(x => `<th scope="col">${x}</th>`).join('')}</tr></thead>`; rowsAt = [];
    list.forEach((e, m) => {
      sum = E.add(sum, e); rowsAt.push(A + m * trip); const none = E.size(e) < 1e-4;
      html += `<tr>${[ns(m), `<span class="e">${v(5 * E.size(e))}</span>`, none ? '' : neat((Math.round(angle(e)) === -180 ? 180 : Math.round(angle(e))) + '°'), v(5 * E.size(sum))].map(x => `<td>${x}</td>`).join('')}</tr>`;
    });
    html += `<tr class="end"><td>in the end</td><td></td><td></td><td>${v(5 * p.G)}</td></tr>`;
    $('sum').innerHTML = html;
  }

  // ---------- The equations, with their numbers and the lab's readings
  let lines = [];
  const c2 = a => `\\textcolor{#0b6e5c}{${a}}`, Z02 = c2('Z_{02}'), Gin = e_('\\Gamma_{\\rm in}'), V0 = f_('|V_0^+|');
  const num = v => neat(plain(Number(round3(v)))).replace('−', '-'), deg = x => plain(x * 180 / Math.PI, 1) + '^\\circ';
  // Three digits are enough for a result, but a value set by hand stays as it is: 112.5
  const typed = v => Number(Math.abs(10 * v - Math.round(10 * v)) < 1e-6 ? digits(v) : round3(v));
  const cx = z => { const [r, x] = z.map(v => Math.abs(v) < 2e-3 * E.size(z) ? 0 : v); return series(typed(r), typed(x), '-'); };
  const through = (Z, zs, z, x, name, sym, len) => { // equation 6.2, or 6.4 for a quarter wavelength
    const wrap = z[1] && Math.abs(z[1]) > 2e-3 * E.size(z) ? `(${cx(z)})` : cx(z), quarter = Math.abs(Math.cos(x)) < 1e-6;
    return [`${name}=${Z}\\,\\frac{${sym}+j${Z}\\tan\\beta ${len}}{${Z}+j${sym}\\tan\\beta ${len}}`, quarter ? `\\to\\frac{${Z}^2}{${sym}}=\\frac{${zs}^2}{${cx(z)}}\\ \\text{as }\\tan${deg(x)}\\to\\infty` : `=${zs}\\,\\frac{${cx(z)}+j${zs}\\tan${deg(x)}}{${zs}+j${wrap}\\tan${deg(x)}}`];
  };
  function plan() { // the design of lecture 8, or the next place with a plain resistance if the first needs a line that this lab doesn't have
    const w = E.design(real_()), ok = Z => Z >= 10 && Z <= 300; if (ok(w.Z02) || !p.X) return w;
    const R = s.Z01 ** 2 / w.R, other = { ...w, top: !w.top, d: w.d + p.lambda / 4, R, Z02: Math.sqrt(s.Z01 * R) }; return ok(other.Z02) ? other : w;
  }
  function equations() {
    const wait = (when, f) => r => t < when ? { wait: 'not yet' } : f(r), late = wait(A + 20, r => r), sym = s.d ? 'Z_B' : p.X ? 'Z_L' : 'R_L', quarter = Math.abs(Math.cos(p.bl)) < 1e-6;
    const m1 = A + Math.min(Math.round(lab.P / 4), 2 * (B - A) - 1);          // a moment before anything can come back from B
    const gB = real(p.b) ? par(p.b[0]) : '', first = lab.segs[0], q2 = lab.segs[1], list = [];
    if (s.d) list.push({ name: 'What line 2 sees at B', num: '6.2', tag: 'steady state', steady: true, lines: [
      { tex: through('Z_{01}', n_(s.Z01), p.ZL, p.bd, 'Z_B', p.X ? 'Z_L' : 'R_L', 'd'), value: p.ZB, unit: 'ohms', how: 'voltage ÷ current at B', read: wait(B, r => r.B) }] });
    list.push({ name: 'An echo at each end of line 2', num: '5.1', tag: s.d || p.X ? 'steady state' : 'any moment', steady: true, lines: [
      { tex: [`${e_('\\Gamma_A')}=\\frac{${Z02}-Z_{01}}{${Z02}+Z_{01}}`, `=\\frac{${c2(n_(s.Z02))}-${n_(s.Z01)}}{${c2(n_(s.Z02))}+${n_(s.Z01)}}`], value: p.a, unit: 'none', scale: 1, how: 'the first echo ÷ the first wave, at A', read: wait(m1, () => first.left[m1] / first.right[m1 - A]) },
      { tex: [`${e_('\\Gamma_B')}=\\frac{${sym}-${Z02}}{${sym}+${Z02}}`, `=\\frac{${cx(p.ZB)}-${c2(n_(s.Z02))}}{${cx(p.ZB)}+${c2(n_(s.Z02))}}`], value: p.b, unit: 'polar', how: 'echo ÷ forward wave on line 2, at B', read: wait(B + 20, () => E.size(lab.fit(m => lab.forward(B, m, q2), t)) < 1e-9 ? { wait: 'not yet' } : E.div(lab.fit(m => lab.echo(B, m, q2), t), lab.fit(m => lab.forward(B, m, q2), t))) }] });
    list.push({ name: 'Looking into line 2 from A', num: quarter ? '6.2, 6.4' : '6.2', tag: 'steady state', star: true, steady: true, line: true, lines: [
      { tex: through(Z02, c2(n_(s.Z02)), p.ZB, p.bl, 'Z_{\\rm in}', sym, 'l'), value: p.Zin, unit: 'ohms', how: 'voltage ÷ current at A', read: late && wait(A + 20, r => r.A.z || { wait: 'not yet' }) }] });
    list.push({ name: 'The echo on line 1', num: '5.1, 8.1', tag: 'steady state', steady: true, line: true, lines: [
      { tex: [`${Gin}=\\frac{Z_{\\rm in}-Z_{01}}{Z_{\\rm in}+Z_{01}}`, `=\\frac{${cx(p.Zin)}-${n_(s.Z01)}}{${cx(p.Zin)}+${n_(s.Z01)}}`], value: p.GA, unit: 'polar', how: 'echo ÷ forward wave on line 1, at A', read: wait(A + 20, r => r.G) }] });
    list.push({ name: 'Standing-wave ratio on line 1', num: '5.4', tag: 'steady state', steady: true, lines: [
      { tex: [`S=\\frac{1+|${Gin}|}{1-|${Gin}|}`, `=\\frac{1+${e_(n_(p.G))}}{1-${e_(n_(p.G))}}`], value: p.S, unit: 'ratio', how: r => `highest ÷ lowest peak: ${unit.V(r.max)} ÷ ${unit.V(r.min)}`, read: wait(2 * A, r => r.max / r.min) }] });
    list.push({ name: 'Power to the load', num: '6.5', tag: 'steady state', star: true, steady: true, line: true, lines: [
      { tex: [`P_{\\max}=\\frac{${V0}^2}{2Z_{01}}`, `=\\frac{${f_('5')}^2}{2\\times${n_(s.Z01)}}`], value: p.Pmax, unit: 'mW1', how: 'the forward wave on line 1', read: wait(A + lab.P, r => r.forward) },
      { tex: [`P_{\\rm av}=P_{\\max}\\left(1-|${Gin}|^2\\right)`, `=${plain(p.Pmax * 1e3, 1)}\\,{\\rm mW}\\times(1-${e_(n_(p.G))}^2)`], value: p.power, unit: 'mW1', scale: Math.max(p.power, p.Pmax / 100), how: 'voltage × current at the load, average', read: wait(N, r => r.load.power) }] });
    if (rule) {
      const w = plan(), Rs = cx([w.R, 0]), lam = plain(p.lambda, 2);
      // Equation 5.5 gives the maxima, and the minima lie a quarter wavelength from them.
      const more = w.top ? (w.theta > 0 ? '' : '+2\\pi') : '+\\pi', wrap = a => more ? `(${a}${more})` : a;
      const back = w.d < 0.005 ? [] : [{ tex: [`d=\\frac{${wrap('\\theta_r')}\\lambda}{4\\pi}`, `=\\frac{${wrap(e_(plain(w.theta / Math.PI) + '\\pi'))}\\times${lam}\\,{\\rm m}}{4\\pi}`], value: w.d, unit: 'm', scale: 5, how: `there the voltage has a ${w.top ? 'maximum' : 'minimum'}, and the impedance is ${unit.ohm(w.R)}`, read: () => s.d }];
      list.push({ name: 'The design rule', num: back.length ? '5.5, 8.2' : '8.2', tag: 'your design', star: true, line: true, lines: [...back,
        { tex: [`${Z02}=\\sqrt{Z_{01}\\,${back.length ? 'Z_B' : 'R_L'}}`, `=\\sqrt{${n_(s.Z01)}\\times${Rs}}`], value: w.Z02, unit: 'ohm', scale: 3 * w.Z02, how: 'two steps with the same ratio', read: () => s.Z02 },
        { tex: ['l=\\frac{\\lambda}{4}', `=\\frac{${lam}\\,{\\rm m}}{4}`], value: w.l, unit: 'm', scale: 5, how: 'the second echo comes back upside down', read: () => s.l }] });
    }
    return list;
  }
  function writeEquations() {
    lines = listEquations($('equations'), equations(), true);
    const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button';
    if (!rule) {
      li.className = 'star'; li.innerHTML = '<h3>The design rule ★ <small>(8.2)</small></h3><p class="hint">Which line 2 gives the load all the power? Look for it yourself first.</p>';
      b.textContent = 'Show the rule'; b.onclick = () => { rule = true; writeEquations(); refresh(); };
    } else {
      const w = plan(); b.textContent = 'Use these values'; b.onclick = () => { Object.assign(s, { d: Math.min(1, cm(w.d)), Z02: parse('Z02', String(w.Z02)), l: parse('l', String(w.l)) }); from = null; build(); refresh(); };
      li.className = 'plain'; if (w.Z02 > 300 || w.Z02 < 10) li.innerHTML = '<p class="hint">No cable has such an impedance. A load like this is easier to match in another way.</p>';
    }
    li.append(b); $('equations').append(li);
    put($('eq-foot'), '★ the ones to remember. A tick means that the lab and the equation agree within 0.2%. (8.2) is equation 2 of lecture 8, as on its cheat sheet.');
    put($('smith-note'), matched() ? 'A is at the centre: line 1 sees its own impedance, and has no echo.' : s.Z02 === s.Z01 ? 'The dashed circle shows every length of line 2. For a match, it has to pass through the centre.'
      : `The dashed circle shows every length of line 2. It isn’t around the centre, because line 2 has another impedance than line 1. ${'First change Z₀₂ until the circle passes through the centre, and then l until A gets there.'}`);
  }

  function readLab(env) {
    const one = lab.segs[0], r = { A: lab.meter(A, t, one), load: lab.meter(N, t) };
    if (s.d) r.B = lab.meter(B, t, lab.segs[2]).z || { wait: 'not yet' };
    const go = lab.fit(m => lab.forward(A, m, one), t), come = lab.fit(m => lab.echo(A, m, one), t);
    r.G = E.size(go) < 1e-9 ? { wait: 'not yet' } : E.div(come, go); r.forward = E.size(go) ** 2 / (2 * s.Z01);
    Object.assign(r, line1(env));
    const all = compare(lines, r, true, s.Z01);
    // The goal
    const got = t < N ? 0 : Math.max(0, r.load.power), back = E.size(come) ** 2 / (2 * s.Z01), share = got / p.Pmax, z = r.A.z;
    put($('share'), pc(share)); put($('goal-mw'), `reaches the load: ${plain(got * 1e3, 1)} of ${unit.mW1(p.Pmax)}`);
    $('to-load').style.width = 100 * Math.min(1, share) + '%'; $('to-back').style.width = 100 * Math.min(1, back / p.Pmax) + '%'; $('aim').style.left = 100 * p.share + '%';
    const done = all && matched(), own = plain(s.Z01) + ' Ω';
    $('goal').classList.toggle('done', done);
    const see = t < A + 20 || !z ? 'The wave is still on its way to A.' : `At A, line 1 sees <b>${ohms(all ? p.Zin : z)}</b>${done ? ', its own impedance.' : `${all ? '' : ' so far'}. A match needs <b>${own}</b>.`}`;
    if ($('goal-see').dataset.is !== see) { $('goal-see').dataset.is = see; $('goal-see').innerHTML = see; }
    put($('goal-say'), !all ? (t < A + 20 ? '' : 'The echoes are still adding up. ') + 'The white mark shows where the power will settle.'
      : done ? 'Matched. The load gets all that this source can give.'
      : p.share > 0.99 ? `Almost: ${unit.percent(Math.round((1 - p.share) * 1e4) / 1e4)} still goes back. In practice that is good enough, but can you find the exact match?`
      : `${pc(1 - p.share)} goes back to the source${s.Z02 === s.Z01 && (!s.XL || s.f === 100) ? ', as much as without line 2.' : '. Change line 2 until nothing goes back.'}`);
    const html = all ? '<b>Steady state.</b> Every reading in the dark boxes agrees with its equation.'
      : t <= 0 ? '<b>Switched off.</b> The equations already say where it will end. The dark boxes are the lab’s own readings.'
      : '<b>Transient.</b> The echoes are still adding up, so the lab’s readings, in the dark boxes, haven’t reached the steady state yet.';
    if ($('verdict').dataset.is !== html) { $('verdict').dataset.is = html; $('verdict').innerHTML = html; }
    const now = rowsAt.filter(m => m <= t).length - 1;
    [...$('sum').querySelectorAll('tbody tr:not(.end)')].forEach((row, j) => { row.className = j > now ? 'later' : j === now && t < settled ? 'now' : ''; });
  }

  // ---------- Clock
  let raf = 0, last = 0, lastRead = -1e9, visible = true, stale = true;
  const clock = m => { const v = (m - A) * DT * 1e9; return neat(v.toFixed(1)).replace(/^−0\.0$/, '0.0') + ' ns'; };
  const paint = (now = performance.now()) => {
    lab.run(t);
    const env = lab.envelope(t);
    drawCircuit(); drawVolts(env); drawTwo(); drawScope();
    if (stale) { drawMap(); drawSmith(); drawBand(); }
    if (stale || now - lastRead > 120) { readLab(env); lastRead = now; stale = false; }
    const bar = $('time'); bar.value = Math.min(1000, 1000 * t / (A + span)); fill(bar);
    put($('time-out'), clock(t)); bar.setAttribute('aria-valuetext', `${clock(t)} after the wave reached A`);
  };
  const frame = now => { raf = 0; if (playing) { t = Math.min(longest, t + Math.min(50, Math.max(0, now - last)) / 1000 * 125 * speed); last = now; } paint(now); if (playing) schedule(); };
  function schedule() { if (!raf && visible) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  const refresh = () => { stale = true; if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  function play(on) { playing = on; $('play').textContent = on ? 'Pause' : 'Play'; refresh(); }

  // ---------- Events
  for (const key of KEYS) {
    $(key + '-r').addEventListener('input', e => { s[key] = clean[key](slide[key].from(+e.target.value)); build(); refresh(); });
    $(key).addEventListener('change', e => { const v = parse(key, e.target.value); if (v !== null) s[key] = v; e.target.value = text(key, s[key]); build(); refresh(); });
    $(key).addEventListener('focus', e => e.target.select());
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.set) use(JSON.parse(b.dataset.set));
    if (b.dataset.key) { show[b.dataset.key] = !show[b.dataset.key]; b.setAttribute('aria-pressed', show[b.dataset.key]); refresh(); }
  });
  $('whole').addEventListener('click', () => { showMap(!whole); refresh(); });
  $('f-home').addEventListener('click', () => { s.f = 100; build(); refresh(); });
  $('play').addEventListener('click', () => play(!playing));
  $('again').addEventListener('click', () => { t = 0; play(true); });
  $('skip').addEventListener('click', () => { t = Math.min(settled, longest); refresh(); });
  $('time').addEventListener('input', e => { t = e.target.value / 1000 * (A + span); if (playing) play(false); else refresh(); });
  $('speed').addEventListener('change', e => { speed = +e.target.value; });
  const lookFrom = z => { // A, B and the load hold on to the arrow
    const k = Math.round(z / DZ), stop = [A, B, N].find(q => Math.abs(q - k) < 3); from = stop === A ? null : (stop ?? Math.max(0, Math.min(N, k))) * DZ; refresh();
  };
  $('look').addEventListener('input', e => lookFrom(+e.target.value * N * DZ));
  for (const id of ['circuit', 'volts']) drag(id, (x, w) => lookFrom((x - edges(w)[0]) / scale * DZ));
  drag('map', (x, w, y, h) => {
    const { x0, x1, y0, y1 } = mapBox(w, h), q = Math.min(1, Math.max(0, (y - y0) / (y1 - y0)));
    s.l = parse('l', String((x - x0) / (x1 - x0))); s.Z02 = clean.Z02(slide.Z02.from(200 * (1 - q))); build(); refresh();
  }, (x, w, y, h) => { const { x0, x1, y0, y1 } = mapBox(w, h); return Math.hypot(x - x0 - (x1 - x0) * s.l, y - y0 - (y1 - y0) * Math.log(300 / s.Z02) / Math.log(30)) < 30; });
  drag('scope', x => { if (!scopeMap) return; const { x0, x1, m0 } = scopeMap; t = Math.max(0, m0 + Math.min(1, Math.max(0, (x - x0) / (x1 - x0))) * span); playing ? play(false) : refresh(); });
  drag('band', (x, w) => { const [a, b] = bandBox(w); s.f = Math.round(80 + 240 * Math.min(1, Math.max(0, (x - a) / (b - a)))); build(); refresh(); });

  // ---------- Tasks. Their texts are in the list at the end of the page, and the bar at the foot of the lab shows one of them.
  const tasks = [...$('tries').children], html = (id, x) => { $(id).innerHTML = x; };
  let task = 0;
  function answer(open) {
    $('task-a').hidden = !open; $('task-check').setAttribute('aria-expanded', open); put($('task-check'), open ? 'Hide the answer' : 'Check your answer'); $('task-guess').classList.toggle('checked', open);
  }
  function fold(shut) { $('task').classList.toggle('shut', shut); $('task-fold').setAttribute('aria-expanded', !shut); put($('task-fold'), shut ? 'Show' : 'Hide'); }
  function showTask(j) {
    task = j; const li = tasks[j], { guess, right } = li.dataset;
    html('task-name', `<small>Task ${j + 1} of ${tasks.length}</small> ${li.querySelector('h3').innerHTML}`); html('task-q', li.querySelector('.q').innerHTML);
    html('task-a', `<p>${li.querySelector('.a').innerHTML}</p><p class="from">${li.querySelector('.from').innerHTML}</p>`);
    html('task-guess', guess ? guess.split('|').map((x, k) => `<button type="button" aria-pressed="false"${k === +right ? ' data-right' : ''}>${x}</button>`).join('') : '');
    $('task-prev').disabled = !j; $('task-next').disabled = j === tasks.length - 1; answer(false);
  }
  function setUp() {
    const { task: set, to } = tasks[task].dataset; use({ Z01: 50, RL: 150, XL: 0, d: 0, f: 100, ...JSON.parse(set) });
    $(to || 'bench').scrollIntoView();
  }
  $('task-set').addEventListener('click', setUp);
  $('task-guess').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; for (const x of $('task-guess').children) x.setAttribute('aria-pressed', x === b); setUp(); });
  $('task-check').addEventListener('click', () => answer($('task-a').hidden));
  $('task-prev').addEventListener('click', () => showTask(task - 1));
  $('task-next').addEventListener('click', () => showTask(task + 1));
  $('task-fold').addEventListener('click', () => fold(!$('task').classList.contains('shut')));
  tasks.forEach((li, j) => li.querySelector('button').addEventListener('click', () => { showTask(j); fold(false); $('bench').scrollIntoView(); }));

  // ---------- Start
  texOnPage();
  showTask(0); if (matchMedia('(max-width: 680px)').matches) fold(true);
  recall(); build(); t = settled;
  if (still.matches) { playing = false; $('play').textContent = 'Play'; }
  const resized = new ResizeObserver(list => {
    for (const e of list) boxes.set(e.target, { w: e.contentRect.width, h: e.contentRect.height });
    writeSum(); fit(lines); refresh();
  });
  for (const id of ['two', 'circuit', 'volts', 'scope', 'map', 'smith', 'band']) resized.observe($(id));
  const onScreen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && playing) schedule(); }); onScreen.observe($('lab'));
  document.fonts?.ready.then(() => fit(lines));
  document.fonts?.load('italic 17px KaTeX_Math').then(refresh, () => {}); document.fonts?.load('17px KaTeX_Main').then(refresh, () => {});
}
