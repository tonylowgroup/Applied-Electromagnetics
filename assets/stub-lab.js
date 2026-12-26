// Lab 3, the page: settings, clock, drawings, and the equations beside the lab's readings.
// All physics is in stub-engine.js: `lab` is the lab, `p` holds what the equations predict. Drawing and text: lab-kit.js.
{
  const E = StubEngine, { DT, DZ } = E, CM = 0.01 / DZ;                 // CM: cells in a centimetre
  const { $, INK, neat, round3, plain, unit, sum, ohms, angle, polar, series, put, fill, f_, e_, n_, byRatio, evenly, bothSigns, number, boxes, sheet, stroke, curve, say, dot, axis, drag,
    edges, sineSource, loadAtEnd, smithGrid, heat, extremes, listEquations, compare, fit, texOnPage, taskBar } = LabKit;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const DARK = '#191a1d', AMBER = '#ffb347', HALO = 'rgba(25,26,29,.82)', DASHED = 'rgba(244,244,244,.72)';

  // ---------- State. Lengths are in cm here and the frequency in MHz; the engine gets metres and Hz.
  const start = { Z0: 50, RL: 150, XL: 0, d: 0, l: 30, f: 100 };         // as in the first task
  const s = { ...start };
  const show = { fwd: true, echo: true, steady: true, first: true, second: true, other: false, far: false };
  let lab, p, J, N, range, settled, near, limit, scopeTop;                          // J and N: the junction and the load, in cells from the source
  let t = 0, passed = 0, playing = true, speed = 1, rule = false, whole = false, tried = [], given = '';
  const longest = 6e5;                                                   // steps that the lab keeps, 3 µs
  const real_ = more => { const q = { ...s, ...more }; return { ...q, d: q.d / 100, l: q.l / 100, f: q.f * 1e6 }; };

  const KEYS = ['Z0', 'RL', 'XL', 'd', 'l', 'f'];
  const limits = { Z0: [25, 150], RL: [5, 500], XL: [-300, 300], d: [0, 100], l: [1, 99], f: [80, 120] };
  const clean = v => Math.round(v * 10) / 10 || 0;
  const slide = { Z0: byRatio(limits.Z0, 100), RL: byRatio(limits.RL, 100), XL: bothSigns(300), d: evenly, l: evenly, f: evenly };
  const parse = (key, text) => { const v = number(text); return Number.isNaN(v) ? null : clean(Math.min(limits[key][1], Math.max(limits[key][0], v))); };

  // ---------- A new line for new settings
  const nice = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50, 60, 80, 100, 150, 200];
  function build() {
    const old = lab && t >= settled ? { t, settled, P: lab.P } : null, set = real_();
    lab = new E.Branch(set); p = E.predict(set); ({ J, N } = lab);
    // Settled: every reading agrees with its equation. The larger S is, and the smaller the voltage at the junction, the more sensitive the readings are.
    const odds = Math.max(1, Math.min(300, Math.max(p.S / 3, E.size(p.yin) / 2, E.size(p.yd) / 2, Math.abs(p.bs) / 4)));
    ({ near, all: settled } = lab.settle(p, 3e-4 / odds, longest)); settled = Math.min(longest, settled + N + 1.5 * lab.P);
    range = Math.round(Math.min(30000, Math.max(8000, 4 * lab.P, near - J + 1.5 * lab.P)));
    lab.run(J + range);
    let hi = 0;
    for (const name of ['feed', 'arm']) { const q = lab[name]; for (let j = 0; j <= 12; j++) { const x = Math.round(q.N * j / 12); hi = Math.max(hi, E.size(E.steady(p, name, x * DZ))); for (let m = 0; m <= J + range; m += 60) hi = Math.max(hi, Math.abs(lab.v(q, x, m))); } }
    limit = nice.find(v => v >= 1.1 * hi) || hi * 1.1;
    let back = 5 * Math.max(p.Gi, 1 / 3); for (let m = J; m <= J + range; m += 25) { const a = lab.at(lab.feed.back, m); back = Math.max(back, Math.abs(a), Math.abs(a - lab.at(lab.own, m))); }
    scopeTop = nice.find(v => v >= 1.04 * back) || 1.04 * back;
    if (old) t = settled + ((old.t / old.P - settled / lab.P) % 1 + 1) % 1 * lab.P;       // stay settled, and keep the phase
    passed = 0;
    const now = JSON.stringify([s.Z0, s.RL, s.XL, s.f]);
    if (now !== given) { given = now; tried = []; paintMap(); }
    clearTimeout(pause); pause = setTimeout(remark, 400);
    writeEquations(); writeNotes(); showSettings(); remember();
  }

  // A design leaves a mark on the map when the student pauses there. Of two marks that nearly touch, the better one stays.
  let pause = 0;
  function remark() {
    const now = { d: s.d, l: s.l, share: p.share }, near = q => Math.hypot(q.d - now.d, q.l - now.l) < 2.5;
    if (tried.some(q => near(q) && q.share >= now.share)) return;
    tried = tried.filter(q => !near(q)).slice(-160); tried.push(now); refresh();
  }

  // ---------- Settings on the page
  const text = v => neat(String(v)), cm = v => plain(v, 1) + ' cm', mhz = () => plain(s.f, 1) + ' MHz';
  const waves = v => { // a length in cm, in wavelengths
    const x = v / 100 / p.lambda, known = [[1 / 8, 'λ/8'], [1 / 6, 'λ/6'], [1 / 4, 'λ/4'], [1 / 3, 'λ/3'], [3 / 8, '3λ/8'], [1 / 2, 'λ/2']].find(([a]) => Math.abs(x - a) < 0.0011);
    return known ? known[1] : plain(x, 3) + ' λ';
  };
  const pc = x => unit.percent(Math.round(x * 1000) / 1000), matched = () => p.share >= 0.9995, right = () => Math.abs(p.yd[0] - 1) < 0.03;
  // The coil or capacitor that takes the same current as the stub, at the frequency f
  const part = (b = p.bs, f = s.f) => { const w = 2e6 * Math.PI * f; return Math.abs(b) < 0.02 ? null : b < 0 ? ['coil', round3(-s.Z0 / b / w * 1e9) + ' nH'] : ['capacitor', round3(b / s.Z0 / w * 1e12) + ' pF']; };
  const jb = b => (b < 0 ? '−j' : '+j') + round3(Math.abs(b));
  function showSettings() {
    for (const key of KEYS) {
      const box = $(key), bar = $(key + '-r');
      if (document.activeElement !== box) box.value = text(s[key]);
      if (document.activeElement !== bar || slide[key].from(+bar.value) !== s[key]) bar.value = slide[key].to(s[key]);
      fill(bar);
      bar.setAttribute('aria-valuetext', text(s[key]) + ({ d: ' centimetres', l: ' centimetres', f: ' megahertz' }[key] || ' ohms'));
    }
    const as = part();
    $('design-is').innerHTML = `The stub acts as <b>${as ? `a ${as[0]}, ${as[1]}` : 'nothing at all'}</b>${s.f === 100 ? '' : ` at ${mhz()}`}`;
    const size = p.L ? round3(p.L * 1e9) + ' nH' : p.C ? round3(p.C * 1e12) + ' pF' : '';
    $('load-is').innerHTML = (s.XL ? `The load is <b>${series(s.RL, s.XL)} Ω</b> at 100 MHz: a resistor in series with a ${p.L ? 'coil' : 'capacitor'} of ${size}.` : `The load is a resistor of <b>${plain(s.RL)} Ω</b>.`)
      + ` The stub is ${waves(s.l)} long, ${s.d ? `and ${waves(s.d)} from the load` : 'and joined right at the load'}. One wavelength is ${cm(p.lambda * 100)}.`;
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
    Object.assign(s, set);
    if (hide) { rule = false; showMap(false); given = ''; }
    speed = slow ? 0.1 : 1; $('speed').value = String(speed);
    lab = null; build(); t = slow ? 0.9 * J : settled;
    play(true);
  }
  function showMap(on) { whole = on; $('whole').setAttribute('aria-pressed', on); put($('whole'), on ? 'Hide the map' : 'Show every design'); }

  // ---------- Drawing
  const mix = (v, back = [29, 51, 48]) => { // the voltage as a shade, lavender for plus and orange for minus
    const a = 0.8 * Math.min(1, Math.abs(v) / limit), c = v < 0 ? INK.minus : INK.plus; return `rgb(${back.map((b, j) => Math.round(b + (c[j] - b) * a))})`;
  };
  const layout = c => { // the same places in the circuit and in the graph below it
    const [x0, right] = edges(c.w), scale = (right - x0) / N, X = k => x0 + scale * k; return { x0, X, scale, xj: X(J), x1: X(N) };
  };
  // Current: green dots, moved by the charge that has really passed. A dot sits wherever (x − shift)/gap is a whole number.
  const GAP = 27, FAR = 4e10;
  function dots(q, length, place) { // `place` gives the point for a distance along the piece, in pixels
    let last = null; const steps = Math.max(1, Math.ceil(length / 3));
    for (let j = 0; j <= steps; j++) {
      const x = length * j / steps, f = (x - FAR * lab.charge(q, q.N * j / steps, t)) / GAP;
      if (last !== null && Math.floor(f) !== Math.floor(last)) { const part = (Math.ceil(last) - last) / (f - last); for (const at of place(x - length / steps * (1 - Math.min(1, Math.max(0, part))))) dot(...at); }
      last = f;
    }
  }

  function drawCircuit() {
    const c = sheet('circuit'); if (!c) return;
    const { g, w, small } = c, { x0, X, scale, xj, x1 } = layout(c), yc = 58, half = small ? 13 : 18, deep = small ? 52 : 62;
    sineSource(g, { x0, yc, half, small, on: t > 0, R: s.Z0 });

    // The stub: down to the left like the arm of a Y, and then along the feed line, to the same scale
    // It starts at the edge of the feed line, so that even the shortest one can be seen.
    const arm = deep * Math.SQRT2, lead = (half + 3) * Math.SQRT2, long = lead + scale * lab.stub.N, at = q => q <= arm ? [xj - q / Math.SQRT2, yc + q / Math.SQRT2] : [xj - deep - (q - arm), yc + deep];
    const normal = q => q <= arm ? [Math.SQRT1_2, Math.SQRT1_2] : [0, 1], path = (a, b) => [at(a), ...(a < arm && b > arm ? [at(arm)] : []), at(b)];
    stroke(g, INK.shield, 2 * half + 6, path(0, long));
    g.fillStyle = INK.shield; g.fillRect(x0, yc - half - 3, x1 - x0, 2 * half + 6);
    stroke(g, INK.plastic, 2 * half, path(0, long));
    for (let k = 0; k < J + lab.arm.N; k += 10) { // the main line, 1 cm at a time
      const q = k < J ? lab.feed : lab.arm, x = k < J ? k : k - J, n = Math.min(10, N - k); g.fillStyle = mix(lab.v(q, Math.min(q.N, x + 5), t)); g.fillRect(X(k), yc - half, scale * n + 0.6, 2 * half);
    }
    g.save(); g.beginPath(); g.rect(0, yc + half - 0.5, w, 200); g.clip();
    for (let q = 0; q < long; q += 3) stroke(g, mix(lab.v(lab.stub, Math.min(lab.stub.N, Math.max(0, q + 1.5 - lead) / scale), t)), 2 * half, path(q, Math.min(long, q + 3.8)));
    g.restore();
    stroke(g, INK.copper, 8, path(0, long)); g.fillStyle = INK.copper; g.fillRect(x0, yc - 4, x1 - x0, 8);
    const [ex, ey] = at(long), [nx, ny] = normal(long); stroke(g, INK.white, 5, [[ex - nx * (half + 3), ey - ny * (half + 3)], [ex + nx * (half + 3), ey + ny * (half + 3)]]);      // the shorted end
    const flat = long > arm; say(g, 'shorted', ex - (flat ? 9 : half), ey + (flat ? 5 : half + 2), { color: INK.soft, size: 14, align: 'right' });
    const R = 2.7, green = INK.current;
    dots(lab.feed, scale * J, x => [[g, x0 + x, yc, R, green]]);
    dots(lab.arm, scale * lab.arm.N, x => [[g, xj + x, yc, R, green]]);
    dots(lab.stub, long - lead, x => [[g, ...at(lead + x), R, green]]);

    // Names and lengths
    stroke(g, INK.orange, 2, [[xj, yc - half - 13], [xj, yc - half - 3]]);
    say(g, 'junction', xj - 6, yc - half - 9, { color: INK.orange, weight: 800, align: 'right' });
    if (xj - x0 > 190) say(g, 'feed line', x0 + (xj - 60 - x0) / 2, yc - half - 9, { align: 'center' });
    if (x1 - xj > 3) {
      const y = yc - half - 13, long = x1 - xj > 84; stroke(g, INK.orange, 1.4, [[xj, y], [x1, y]]); stroke(g, INK.orange, 1.4, [[x1, y - 5], [x1, y + 5]]);
      say(g, `{d} = ${cm(s.d)}`, long ? (xj + x1) / 2 : Math.min(xj + 1, w - 84), y - 7, { color: INK.orange, align: long ? 'center' : 'left' });
    }
    const as = part(), job = as ? `acts as a ${as[0]}` : 'acts as nothing', x = Math.min(xj + 8, w - 124), name = { color: INK.section, weight: 750 };
    if (small) say(g, `stub, {l} = ${cm(s.l)}: ${job}`, w - 2, yc + deep + half + 23, { ...name, align: 'right' });
    else { say(g, `stub, {l} = ${cm(s.l)}`, x, yc + deep + 2, name); say(g, job, x, yc + deep + 21, { color: INK.soft, size: 14 }); }
    loadAtEnd(g, { x1, yc, half, small, R: s.RL, X: p.X });
  }

  function drawVolts(env) {
    const c = sheet('volts'); if (!c) return;
    const { g, w, h, small } = c, { x0, X, xj, x1 } = layout(c), y0 = 38, y1 = h - 26, Y = v => (y0 + y1) / 2 - v / limit * (y1 - y0) / 2;
    axis(g, x0, x1, Y, small, -limit, limit);
    stroke(g, INK.orange, 1, [[xj, y0 - 4], [xj, y1]], [2, 4]);
    for (let z = 0; z <= N + 1; z += 500) say(g, plain(z * DZ), X(z), h - 6, { color: INK.soft, size: 14, weight: 500, align: 'center' });
    say(g, small ? '{z}' : '{z} (m)', x1 + (small ? 14 : 22), h - 6, { color: INK.soft, size: 14, weight: 500 });
    const pieces = [['feed', lab.feed, 0, env.feed], ['arm', lab.arm, J, env.arm]].filter(q => q[1].N);
    g.fillStyle = 'rgba(244,244,244,.09)';
    for (const [, , from, e] of pieces) { const M = e.top.length - 1, at = j => X(from + e.places[j]); g.beginPath(); for (let j = 0; j <= M; j++) g.lineTo(at(j), Y(e.top[j])); for (let j = M; j >= 0; j--) g.lineTo(at(j), Y(-e.top[j])); g.fill(); }
    const each = (color, width, f, dash) => { for (const [name, q, from] of pieces) curve(g, color, width, 0, q.N, 10, x => [X(from + x), Y(f(q, x, name))], dash); };
    if (show.steady) for (const sign of [1, -1]) each(DASHED, 1.8, (q, x, name) => sign * E.size(E.steady(p, name, x * DZ)), [7, 6]);
    if (show.echo) each(INK.echo, 2.2, (q, x) => lab.echo(q, x, t));
    if (show.fwd) each(INK.fwd, 2.2, (q, x) => lab.forward(q, x, t));
    each(INK.white, 3.2, (q, x) => lab.v(q, x, t));
    // The standing-wave ratio on each part, as the equations give it
    const ratio = v => v > 1000 ? 'over 1000' : round3(v), tag = { size: 14, align: 'center', weight: 700 };
    say(g, `{S} = ${ratio(p.S)}`, (x0 + xj) / 2, 14, tag); if (lab.arm.N) { const long = x1 - xj > 66; say(g, `{S} = ${ratio(p.SL)}`, long ? (xj + x1) / 2 : Math.min(xj + 5, w - 60), 14, { ...tag, align: long ? 'center' : 'left' }); }
    // The highest and the lowest place that the lab finds on the feed line, and the voltage at the load
    if (t > 2 * J + lab.P / 2) {
      const { hi, lo, max, min } = env.ends, marks = max > 1.04 * min ? [[X(J - 10 * (env.ends.last - hi)), 'highest ', max], [X(J - 10 * (env.ends.last - lo)), 'lowest ', min]] : [], top = v => Y(Math.min(v, limit));
      marks.unshift([x1, 'at the load ', (lab.arm.N ? env.arm : env.feed).peak.at(-1)]);
      const taken = [];                                                  // a label that would cover another goes below its dot
      for (const [x, word, peak] of marks) {
        const wide = small ? 52 : 118, end = x > xj - 40 || x === x1, left = x < x0 + 60, a = left ? x0 + 4 : end ? x - 6 - wide : x - wide / 2, y = [top(peak) - 9, top(peak) + 21].find(y => !taken.some(q => Math.abs(q.y - y) < 19 && a < q.b && a + wide > q.a));
        dot(g, x, top(peak), 4, INK.white); if (!y) continue; taken.push({ a, b: a + wide, y });
        say(g, (small ? '' : word) + unit.V(peak), left ? a : end ? x - 6 : x, y, { size: 14, align: left ? 'left' : end ? 'right' : 'center', halo: 'rgba(25,26,29,.8)' });
      }
    }
  }

  // ---------- The currents at the junction, as admittances: each current, divided by the voltage there, in units of 1/Z0.
  // To the right: in step with the voltage. Upwards: ahead of it. The lab's readings, not the equations.
  const reading = () => { // null while there is no voltage yet
    const j = lab.meter(lab.feed, J, t), into = q => lab.fit(m => lab.i(q, 0, m), t); if (E.size(j.v) < 1e-6) return null;
    const y = i => E.mul([s.Z0, 0], E.div(i, j.v)); return { yd: y(into(lab.arm)), ys: y(into(lab.stub)), yin: y(j.i) };
  };
  function drawSum(r) {
    const c = sheet('two'); if (!c) return;
    const { g, w, h, small } = c, wide = w - (small ? 180 : 194), S = p.SL, reach = (S - 1 / S) / 2, most = Math.max(1.35, Math.min(S, 3.4)), tall = Math.max(0.75, Math.min(reach, 2.6) * 1.12);
    const k = Math.min((wide - 26) / most, (h / 2 - 8) / tall), ox = 12, oy = h / 2, at = q => [ox + k * q[0], oy - k * q[1]], soft = { size: 13, color: INK.soft, weight: 500 };
    g.save(); g.beginPath(); g.rect(0, 0, wide, h); g.clip();
    stroke(g, INK.rule, 1.2, [[ox, 6], [ox, h - 6]]); stroke(g, INK.rule, 1.2, [[ox, oy], [wide, oy]]);
    say(g, 'ahead', ox + 5, 15, soft); say(g, 'behind', ox + 5, h - 7, soft);
    if (S > 1.02) { g.strokeStyle = '#8a6a50'; g.lineWidth = 1.4; g.setLineDash([3, 4]); g.beginPath(); g.arc(ox + k * (S + 1 / S) / 2, oy, k * reach, 0, 7); g.stroke(); g.setLineDash([]); }    // every place d
    stroke(g, AMBER, 1.4, [[ox + k, 6], [ox + k, h - 6]], [6, 4]); say(g, '1', ox + k + 5, h - 7, { size: 14, color: AMBER, weight: 750 });
    const pointer = (a, b, color, dash, off = 0) => {
      const [xa, ya] = at(a), [xb, yb] = at(b), len = Math.hypot(xb - xa, yb - ya); if (len < 2) return; const ux = (xb - xa) / len, uy = (yb - ya) / len, q = Math.min(11, len * 0.6), mx = -uy * off, my = ux * off, tip = [xb + mx, yb + my], back = [tip[0] - ux * q, tip[1] - uy * q];
      stroke(g, color, 3.2, [[xa + mx, ya + my], back], dash ? [6, 4] : []);
      g.fillStyle = color; g.beginPath(); g.moveTo(...tip); g.lineTo(back[0] - uy * q * 0.55, back[1] + ux * q * 0.55); g.lineTo(back[0] + uy * q * 0.55, back[1] - ux * q * 0.55); g.fill();
    };
    if (r) {
      const flat = Math.abs(r.yd[1]) < 0.05 && Math.abs(r.ys[1]) < 0.05 ? 5 : 0;
      pointer([0, 0], r.yin, INK.white, false, flat); pointer([0, 0], r.yd, INK.orange); pointer(r.yd, r.yin, INK.section);
    }
    g.strokeStyle = AMBER; g.lineWidth = 2.2; g.beginPath(); g.arc(...at([1, 0]), 8, 0, 7); g.stroke();
    g.restore();
    const rows = [['{y_d}', 'to the load', r && r.yd, INK.orange], ['{y_s}', 'into the stub', r && r.ys, INK.section], ['{y_in}', 'both together', r && r.yin, INK.white]];
    rows.forEach(([name, what, v, color], j) => {
      const y = h / 2 - 48 + 50 * j, x = wide + (small ? 0 : 8); stroke(g, color, 3.2, [[x, y - 5], [x + 18, y - 5]]); const n = say(g, name, x + 26, y, { size: 16 });
      say(g, v ? '= ' + (Math.hypot(...v) > 99 ? 'over 99' : sum(v)) : '', x + 32 + n, y, { size: 15, weight: 800 }); say(g, what, x + 26, y + 17, soft);
    });
  }

  // ---------- What comes back on the feed line against time. Time 0 is when the wave reaches the junction.
  let scopeMap = null;                                                   // very slow: a close-up of the first 12 ns
  function drawScope() {
    const c = sheet('scope'); if (!c) return;
    const { g, w, h, small } = c, close = speed < 0.2, span = close ? 2400 : range, [x0, x1] = [edges(w)[0], w - (small ? 24 : 60)], m0 = Math.max(J, t - span), X = m => x0 + (x1 - x0) * (m - m0) / span;
    const top = scopeTop, y0 = 24, y1 = h - 26, Y = v => (y0 + y1) / 2 - v / top * (y1 - y0) / 2;
    scopeMap = { x0, x1, m0, span };
    axis(g, x0, x1, Y, small, -top, top);
    const ns = 1e-9 / DT, shift = passed / ns, every = [5, 10, 20, 50].find(q => span / ns / q * 42 < x1 - x0) || 100;
    for (let q = Math.ceil(((m0 - J) / ns + shift) / every) * every; J + (q - shift) * ns <= m0 + span + 1e-6; q += every) say(g, plain(q), X(J + (q - shift) * ns), h - 6, { color: INK.soft, size: 14, weight: 500, align: 'center' });
    say(g, 'ns', x1 + (small ? 6 : 22), h - 6, { color: INK.soft, size: 14, weight: 500 });
    const x = X(near);
    if (near > J + 1 && x > x0 && x < x1) stroke(g, INK.orange, 1.2, [[x, y0 - 14], [x, y1]], [4, 4]);
    if (x > x0 + 70) say(g, 'transient', (x0 + Math.min(x, x1)) / 2, 13, { color: INK.orange, align: 'center' });
    if (x < x1 - 90) say(g, x < x1 - 200 ? 'steady state, within 2%' : 'steady state', (Math.max(x, x0) + x1) / 2, 13, { align: 'center' });
    for (const q of [lab.stub, lab.arm]) { const back = J + 2 * q.N; if (q.N && back > m0 && back < m0 + span) stroke(g, '#5b5f69', 1.2, [[X(back), y0], [X(back), y1]], [2, 4]); }     // when the first answer of each branch arrives
    if (close) [[lab.stub, 'stub'], [lab.arm, 'load']].filter(q => q[0].N).sort((a, b) => a[0].N - b[0].N).forEach(([q, name], j) => { const x = X(J + 2 * q.N); if (x > x0 && x < x1 - 40) say(g, name, x + (j ? 4 : -4), y0 + 13, { color: INK.soft, size: 14, weight: 500, align: j ? 'left' : 'right' }); });
    const aim = E.mul(p.Gin, p.atJ), end = Math.min(t, m0 + span), step = Math.max(10, Math.floor(span / (2 * (x1 - x0)))), list = lab.feed.back;
    if (end <= J) { say(g, 'the wave is still on its way to the junction', (x0 + x1) / 2, Y(0) - 10, { color: INK.soft, align: 'center' }); return; }
    const first = m => lab.at(lab.own, m), all = m => lab.at(list, m);
    if (show.second) curve(g, INK.echo, 2, m0, end, step, m => [X(m), Y(all(m) - first(m))], [6, 5]);
    if (show.first) curve(g, INK.echo, 2, m0, end, step, m => [X(m), Y(first(m))]);
    if (show.steady) curve(g, DASHED, 1.6, m0, m0 + span, 40, m => [X(m), Y(E.wave(aim, lab.w, m))], [6, 5]);
    curve(g, INK.white, 3, m0, end, step, m => [X(m), Y(all(m))]);
    dot(g, X(end), Y(all(end)), 5, INK.white);
  }

  // ---------- The map of designs: place across, length of the stub upwards
  const chart = document.createElement('canvas');
  function paintMap() {
    chart.width = 201; chart.height = 197; const g = chart.getContext('2d'), img = g.createImageData(201, 197);
    for (let j = 0, q = 0; j < 197; j++) for (let i = 0; i < 201; i++, q += 4) { img.data.set(heat(E.share(real_({ d: i / 2, l: 99 - j / 2 }))), q); img.data[q + 3] = 255; }
    g.putImageData(img, 0, 0);
  }
  const mapBox = (w, h) => ({ x0: 40, x1: w - 14, y0: 28, y1: h - 42 });
  function drawMap() {
    const c = sheet('map'); if (!c) return;
    const { g, w, h } = c, { x0, x1, y0, y1 } = mapBox(w, h), X = d => x0 + (x1 - x0) * d / 100, Y = l => y1 - (y1 - y0) * l / 100;
    g.fillStyle = '#222429'; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    if (whole) { g.imageSmoothingEnabled = false; g.drawImage(chart, x0, Y(99), x1 - x0, Y(1) - Y(99)); g.imageSmoothingEnabled = true; }
    for (const l of [0, 25, 50, 75, 100]) { if (!whole && l % 100) stroke(g, INK.rule, 1, [[x0, Y(l)], [x1, Y(l)]]); say(g, String(l), x0 - 7, Y(l) + 5, { color: INK.soft, size: 13, weight: 500, align: 'right' }); }
    for (const d of [0, 25, 50, 75, 100]) { if (!whole && d % 100) stroke(g, INK.rule, 1, [[X(d), y0], [X(d), y1]]); say(g, String(d), X(d), y1 + 17, { color: INK.soft, size: 13, weight: 500, align: 'center' }); }
    say(g, 'length of the stub {l} (cm)', 6, 15, { color: INK.soft, size: 14, weight: 500 }); say(g, 'from the load {d} (cm)', (x0 + x1) / 2, h - 7, { color: INK.soft, size: 14, weight: 500, align: 'center' });
    stroke(g, INK.section, 1, [[x0, Y(s.l)], [x1, Y(s.l)]], [3, 4]); stroke(g, INK.orange, 1, [[X(s.d), y0], [X(s.d), y1]], [3, 4]);
    for (const q of tried) { g.strokeStyle = whole ? DARK : '#5b5f69'; g.lineWidth = 1; g.fillStyle = `rgb(${heat(q.share)})`; g.beginPath(); g.arc(X(q.d), Y(q.l), 5, 0, 7); g.fill(); g.stroke(); }
    const x = X(s.d), y = Y(s.l); dot(g, x, y, 11, DARK); dot(g, x, y, 9, INK.white); dot(g, x, y, 6.5, `rgb(${heat(p.share)})`);
    const left = x > (x0 + x1) / 2; say(g, pc(p.share), x + (left ? -16 : 16), y > y0 + 26 ? y - 10 : y + 22, { weight: 800, size: 16, align: left ? 'right' : 'left', halo: HALO });
  }

  // ---------- The Smith chart, read as y: from the load, turn by d, then slide by the stub
  function drawSmith() {
    const c = sheet('smith'); if (!c) return;
    const { g, w, h } = c, R = Math.min(w / 2 - 8, h / 2 - 10), cx = w / 2, cy = h / 2, at = q => [cx + R * q[0], cy - R * q[1]], spot = y => { const q = E.across(y); return at([-q[0], -q[1]]); };
    smithGrid(g, cx, cy, R);
    g.strokeStyle = AMBER; g.lineWidth = 2; g.beginPath(); g.arc(cx + R / 2, cy, R / 2, 0, 7); g.stroke(); say(g, '{g} = 1', cx + R * 0.5, cy + R * 0.5 - 8, { size: 14, color: AMBER, align: 'center', halo: HALO });
    if (p.G > 0.01) { g.strokeStyle = '#8a6a50'; g.lineWidth = 1.4; g.setLineDash([3, 4]); g.beginPath(); g.arc(cx, cy, R * p.G, 0, 7); g.stroke(); g.setLineDash([]); }
    const from = [-p.GL[0], -p.GL[1]], load = at(from), straight = at(p.GL);
    if (p.G > 0.06) { stroke(g, INK.soft, 1.2, [straight, load], [2, 4]); g.strokeStyle = INK.soft; g.lineWidth = 1.6; g.beginPath(); g.arc(...straight, 4.5, 0, 7); g.fillStyle = DARK; g.fill(); g.stroke(); }
    if (s.d) curve(g, INK.orange, 4, 0, 60, 1, j => at(E.mul(from, E.turn(1, -2 * p.bd * j / 60))));
    const b0 = Math.atan(p.yd[1]), b1 = Math.atan(p.yin[1]); curve(g, INK.section, 4, 0, 60, 1, j => spot([p.yd[0], Math.tan(b0 + (b1 - b0) * j / 60)]));
    g.strokeStyle = INK.white; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, 9, 0, 7); g.stroke();
    const mark = ([x, y], name, color, r = 5.5) => { dot(g, x, y, r + 2, DARK); dot(g, x, y, r, color); if (name) { const down = y > cy + 8, flip = x > cx + R * 0.55; say(g, name, x + (flip ? -10 : 10), y + (down ? 23 : -11), { color, size: 16, weight: 800, align: flip ? 'right' : 'left', halo: HALO }); } };
    const end = spot(p.yin), mid = spot(p.yd), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) > 34;
    if (p.G > 0.12) say(g, '{z_L}', straight[0] + (straight[0] > cx + R * 0.55 ? -9 : 9), straight[1] + (straight[1] > cy + 8 ? 20 : -9), { size: 15, color: INK.soft, align: straight[0] > cx + R * 0.55 ? 'right' : 'left', halo: HALO });
    mark(load, far(load, end) ? '{y_L}' : '', INK.white);
    if (s.d) mark(mid, far(mid, end) && far(mid, load) ? '{y_d}' : '', INK.orange);
    mark(end, matched() ? 'matched' : '{y_in}', INK.section, 6.5);
  }

  // ---------- What a shorted stub does: its b against its length
  const partBox = (w, h) => ({ x0: 34, x1: w - 14, y0: 14, y1: h - 42 }), MOST = 3;
  function drawPart() {
    const c = sheet('part'); if (!c) return;
    const { g, w, h } = c, { x0, x1, y0, y1 } = partBox(w, h), X = l => x0 + (x1 - x0) * l / 100, Y = b => (y0 + y1) / 2 - b / MOST * (y1 - y0) / 2, half = Math.min(100, p.lambda * 25);
    g.fillStyle = 'rgba(95,208,184,.08)'; g.fillRect(x0, Y(0), X(half) - x0, y1 - Y(0)); g.fillRect(X(half), y0, x1 - X(half), Y(0) - y0);
    for (let b = -MOST; b <= MOST; b++) { stroke(g, b ? INK.rule : INK.zero, b ? 1 : 1.5, [[x0, Y(b)], [x1, Y(b)]]); say(g, neat(String(b)), x0 - 7, Y(b) + 5, { color: b ? INK.soft : INK.zero, size: 13, weight: 500, align: 'right' }); }
    for (const l of [0, 25, 50, 75, 100]) say(g, String(l), X(l), y1 + 17, { color: INK.soft, size: 13, weight: 500, align: 'center' });
    say(g, 'length {l} (cm)', (x0 + x1) / 2, h - 7, { color: INK.soft, size: 14, weight: 500, align: 'center' });
    say(g, 'coil', X(half / 2) + 20, y1 - 12, { color: INK.section, weight: 800, align: 'center' }); say(g, 'capacitor', X(half + 22), y0 + 22, { color: INK.section, weight: 800, align: 'center' });
    g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip();
    const b = l => E.stubY(l / 100, s.f * 1e6), top = Math.min(99.9, p.lambda * 50 - 0.1);
    curve(g, INK.section, 3, 0.5, top, 0.5, l => [X(l), Y(Math.max(-99, Math.min(99, b(l))))]);
    if (p.lambda * 50 < 99) curve(g, INK.section, 3, p.lambda * 50 + 0.3, 100, 0.3, l => [X(l), Y(Math.max(-99, Math.min(99, b(l))))]);
    g.restore();
    const need = -p.yd[1]; if (Math.abs(need) < MOST) { stroke(g, INK.orange, 1.6, [[x0, Y(need)], [x1, Y(need)]], [7, 5]); say(g, (right() ? 'needed here: ' : 'best here, but no match: ') + (Math.abs(need) < 5e-4 ? '0' : jb(need)), x1 - 4, Y(need) + (need > -MOST + 0.6 && need < 0 ? 18 : -8), { size: 14, color: INK.orange, align: 'right', halo: HALO }); }
    const y = Y(Math.max(-MOST, Math.min(MOST, p.bs))); dot(g, X(s.l), y, 8.5, DARK); dot(g, X(s.l), y, 6.5, INK.white);
  }

  // ---------- How much power gets through at other frequencies
  const bandBox = w => [w < 620 ? 46 : 54, w - (w < 620 ? 14 : 24)];
  const other = () => { const list = E.designs(real_({ f: 100 })), away = q => Math.hypot(q.d * 100 - s.d, q.l * 100 - s.l); return list.length ? list.sort((a, b) => away(b) - away(a))[0] : null; };       // of the two perfect designs, the one further away
  function drawBand() {
    const c = sheet('band'); if (!c) return;
    const { g, w, h } = c, [x0, x1] = bandBox(w), y0 = 16, y1 = h - 42, X = f => x0 + (x1 - x0) * (f - 80) / 40, Y = q => y1 - (y1 - y0) * q;
    for (const q of [0, 0.25, 0.5, 0.75, 1]) { stroke(g, q ? INK.rule : INK.zero, q ? 1 : 1.5, [[x0, Y(q)], [x1, Y(q)]]); say(g, q * 100 + '%', x0 - 8, Y(q) + 5, { color: q ? INK.soft : INK.zero, size: 13, weight: 500, align: 'right' }); }
    for (const f of [80, 90, 100, 110, 120]) { stroke(g, INK.rule, 1, [[X(f), y1], [X(f), y1 + 5]]); say(g, String(f), X(f), y1 + 19, { color: INK.soft, size: 13, weight: 500, align: 'center' }); }
    say(g, 'frequency (MHz)', (x0 + x1) / 2, h - 5, { color: INK.soft, size: 14, weight: 500, align: 'center' });
    const at = (f, more) => E.share(real_({ f, ...more })), line = (color, width, more, dash, step = 0.5) => curve(g, color, width, 80, 120, step, f => [X(f), Y(at(f, more))], dash);
    curve(g, '#8b8f99', 2, 80, 120, 1, f => { const { G } = E.predict(real_({ f })); return [X(f), Y(1 - G * G)]; }, [6, 5]);
    if (show.far) line(INK.fwd, 2, { d: s.d + 1000 }, [], 0.05);
    const q = show.other && other(); if (q) line(INK.section, 2.4, { d: q.d * 100, l: q.l * 100 });
    line(AMBER, 3, {});
    stroke(g, INK.orange, 1.2, [[X(s.f), y0], [X(s.f), y1]], [3, 4]); dot(g, X(s.f), Y(p.share), 7, DARK); dot(g, X(s.f), Y(p.share), 5.5, INK.white);
    const left = s.f > 106, yy = Y(p.share); say(g, pc(p.share), X(s.f) + (left ? -11 : 11), yy < y0 + 30 ? yy + 24 : yy - 10, { weight: 800, align: left ? 'right' : 'left', halo: HALO });
  }

  // ---------- The words beside the drawings
  function writeNotes() {
    const back = (f, more) => pc(1 - E.share(real_({ f, ...more }))), at = f => E.share(real_({ f }));
    let words = `At ${mhz()}, ${back(s.f)} of the power goes back.`;
    if (at(100) > 0.99) {
      let a = 100, b = 100; while (a > 60 && at(a - 0.1) >= 0.99) a -= 0.1; while (b < 160 && at(b + 0.1) >= 0.99) b += 0.1;
      words += ` This design lets at least 99% through from ${plain(a, 1)} to ${plain(b, 1)} MHz.`;
    }
    const q = show.other && other();
    if (q) words += ` The other match, ${cm(q.d * 100)} from the load with a stub of ${cm(q.l * 100)}, sends back ${back(s.f, { d: q.d * 100, l: q.l * 100 })}.`;
    if (show.far) words += ` With the same stub 10 m further back, it’s ${back(s.f, { d: s.d + 1000 })}.`;
    put($('drift-text'), 'Both lengths are cut for one frequency. If the source changes, so does the wavelength, and every angle on the map is a little off. ' + words);
    const as = part();
    put($('part-text'), (as ? `At ${mhz()}, a shorted stub of ${cm(s.l)} takes the same current as a ${as[0]} of ${as[1]}.` : `At ${mhz()}, a shorted stub of ${cm(s.l)} takes no current. It’s a quarter wavelength long, and looks open.`) + ' Drag the dot to cut it to another length.');
    put($('two-note'), `Here 1 is ${plain(1000 / s.Z0, 1)} mA for each volt at the junction.${p.SL > 1.02 ? ' The dotted circle shows every place d.' : ''}`);
    put($('smith-note'), p.G < 1e-3 ? 'The load has the cable’s own impedance. It’s at the centre already, and needs no stub.'
      : matched() ? (s.d ? 'Turned to the circle g = 1, then slid along it to the centre. That’s a match.' : 'The load is on the circle g = 1 already, so no turn is needed. The stub slides it to the centre. That’s a match.')
      : right() ? 'The orange turn ends on the circle g = 1, and this circle goes through the centre. Now only the stub has to change.'
      : 'Everything is read as y here. The place d turns the orange path around the centre, and the stub slides along a circle of constant g.');
  }

  // ---------- The equations, with their numbers and the lab's readings
  let lines = [];
  const c2 = a => `\\textcolor{#0b6e5c}{${a}}`, c1 = a => `\\textcolor{#a34408}{${a}}`, Yd = c1('y_d'), Ys = c2('y_s'), GL = e_('|\\Gamma_L|'), Gin = e_('\\Gamma_{\\rm in}'), V0 = f_('|V_0^+|');
  const deg = v => plain(v, 1) + '^\\circ', degrees = a => a * 180 / Math.PI, bare = z => sum(z).replaceAll('−', '-'), wrap = z => /[+-] /.test(bare(z)) ? `(${bare(z)})` : bare(z), signed = v => (v < 0 ? '-' : '+') + plain(Math.abs(v), 1);
  const rotate = (G, a) => Math.abs(a) < 0.05 ? n_(G) : `${n_(G)}\\,e^{${a < 0 ? '-' : ''}j${deg(Math.abs(a))}}`;
  function equations() {
    const wait = (when, f) => r => t < when || !r.y ? { wait: 'not yet' } : f(r), list = [], how = 'current ÷ voltage × {Z₀}'.replace(/[{}]/g, ''), arm = lab.arm.N > 0, theta = angle(p.GL), now = angle(p.Gd);
    if (arm) {
      list.push({ name: 'The load’s echo', num: '5.1', tag: 'steady state', steady: true, lines: [
        { tex: [`${e_('\\Gamma_L')}=\\frac{Z_L-Z_0}{Z_L+Z_0}`, `=\\frac{${series(s.RL, Number(p.X.toFixed(1)), '-')}-${n_(s.Z0)}}{${series(s.RL, Number(p.X.toFixed(1)), '-')}+${n_(s.Z0)}}`], value: p.GL, unit: 'polar', how: 'echo ÷ forward wave, at the load', read: wait(N + 50, r => r.GL) }] });
      list.push({ name: 'Turn: back to the junction', num: '7.5', tag: 'steady state', steady: true, lines: [
        { tex: [`${e_('\\Gamma_d')}=${GL}\\,e^{j(\\theta_r-2\\beta d)}`, `=${n_(p.G)}\\,e^{j(${deg(theta)}-${deg(degrees(2 * p.bd))})}`], value: p.Gd, unit: 'polar', how: 'echo ÷ forward wave, at the junction, on the load’s side', read: wait(J + 50, r => r.Gd) }] });
    }
    list.push({ name: arm ? 'Straight across, to the admittance' : 'The load, as an admittance', num: '7.6', tag: 'steady state', steady: true, lines: [
      { tex: arm ? [`${Yd}=\\frac{1-${e_('\\Gamma_d')}}{1+${e_('\\Gamma_d')}}`, `=\\frac{1-${e_(rotate(p.G, now))}}{1+${e_(rotate(p.G, now))}}`] : [`${Yd}=y_L=\\frac{Z_0}{Z_L}`, `=\\frac{${n_(s.Z0)}}{${series(s.RL, Number(p.X.toFixed(1)), '-')}}`], value: p.yd, unit: 'sum', how: how + ', towards the load', read: wait(J + 50, r => r.y.yd) }] });
    list.push({ name: 'The stub', num: '8.4', tag: 'steady state', star: true, steady: true, line: true, lines: [
      { tex: [`${Ys}=-j\\cot\\beta l`, `=-j\\cot ${deg(degrees(p.bl))}`], value: [0, p.bs], unit: 'sum', how: how + ', into the stub', read: wait(J + 50, r => r.y.ys) }] });
    list.push({ name: 'Side by side, so they add', num: '8.3', tag: 'steady state', star: true, steady: true, lines: [
      { tex: [`y_{\\rm in}=${Yd}+${Ys}`, `=${c1(bare(p.yd))}${p.bs < 0 ? '-' : '+'}${c2('j' + round3(Math.abs(p.bs)))}`], value: p.yin, unit: 'sum', how: how + ', on the feed line', read: wait(J + 50, r => r.y.yin) }] });
    list.push({ name: 'The echo on the feed line', num: '7.6, 8.1', tag: 'steady state', steady: true, line: true, lines: [
      { tex: [`${Gin}=\\frac{1-y_{\\rm in}}{1+y_{\\rm in}}`, `=\\frac{1-${wrap(p.yin)}}{1+${wrap(p.yin)}}`], value: p.Gin, unit: 'polar', how: 'echo ÷ forward wave, at the junction', read: wait(J + 50, r => r.Gin) }] });
    list.push({ name: 'Standing-wave ratio on the feed line', num: '5.4', tag: 'steady state', steady: true, lines: [
      { tex: [`S=\\frac{1+|${Gin}|}{1-|${Gin}|}`, `=\\frac{1+${e_(n_(p.Gi))}}{1-${e_(n_(p.Gi))}}`], value: p.S, unit: 'ratio', how: r => `highest ÷ lowest peak: ${unit.V(r.max)} ÷ ${unit.V(r.min)}`, read: wait(2 * J, r => r.max / r.min) }] });
    list.push({ name: 'Power to the load', num: '6.5', tag: 'steady state', star: true, steady: true, line: true, lines: [
      { tex: [`P_{\\rm av}=\\frac{${V0}^2}{2Z_0}\\left(1-|${Gin}|^2\\right)`, `=${plain(p.Pmax * 1e3, 1)}\\,{\\rm mW}\\times(1-${e_(n_(p.Gi))}^2)`], value: p.power, unit: 'mW1', scale: Math.max(p.power, p.Pmax / 100), how: 'voltage × current at the load, average', read: wait(N, r => r.power) }] });
    if (rule) designs().forEach((q, j) => {
      const terms = [180, theta, -q.sign * degrees(q.theta)], rest = degrees(q.turn) - terms.reduce((a, b) => a + b, 0), all = terms.concat(Math.abs(rest) > 1 ? 360 * Math.round(rest / 360) : []).filter((v, k) => !k || Math.abs(v) > 0.05);
      list.push({ name: j ? 'The other match' : 'The design rule', num: j ? '' : '8.3, 8.4', tag: 'your design', star: !j, line: !j, lines: [
        { tex: [`d=\\frac{180^\\circ+\\theta_r${q.sign > 0 ? '-' : '+'}\\theta_1}{360^\\circ}\\cdot\\frac{\\lambda}{2}`, `=\\frac{${all.map((v, k) => k ? signed(v) : plain(v, 1)).join('')}}{360}\\times${plain(p.lambda * 50, 1)}\\,{\\rm cm}`], value: q.d, unit: 'cm', scale: 0.3, how: `there ${'y'} is 1 ${jb(q.b).replace('−', '− ').replace('+', '+ ')}`, read: () => s.d / 100 },
        { tex: [`\\cot\\beta l=${plain(q.b, 2)}\\ \\Rightarrow\\ l=\\frac{${deg(degrees(q.bl))}}{360^\\circ}\\,\\lambda`], value: q.l, unit: 'cm', scale: 0.3, how: `the stub brings ${jb(-q.b)}`, read: () => s.l / 100 }] });
    });
    return list;
  }
  const designs = () => E.designs(real_());
  function writeEquations() {
    lines = listEquations($('equations'), equations(), true);
    const li = document.createElement('li'), two = designs(), button = (name, act) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.onclick = act; li.append(b, ' '); };
    if (!rule) {
      li.className = 'star'; li.innerHTML = '<h3>The design rule ★ <small>(8.3, 8.4)</small></h3><p class="hint">Where does the stub go, and how long is it? Look for it yourself first.</p>';
      button('Show the rule', () => { rule = true; writeEquations(); refresh(); });
    } else {
      li.className = 'plain'; const deg1 = two.length ? plain(degrees(two[0].theta), 1) : '';
      li.innerHTML = two.length ? `<p class="hint">Turn until y = 1 + jb, on the circle g = 1. On the map, the angle θ₁ of that place has cos θ₁ = |Γ_L| = ${n_(p.G)}, so θ₁ = ${deg1}°. Then the stub brings −jb.</p>`.replace('Γ_L', 'Γ<sub>L</sub>') : '<p class="hint">The load has the cable’s own impedance, so it needs no stub.</p>';
      two.forEach((q, j) => button(j ? 'Use the other match' : 'Use these values', () => { Object.assign(s, { d: parse('d', String(q.d * 100)), l: parse('l', String(q.l * 100)) }); build(); refresh(); }));
    }
    $('equations').append(li);
    put($('eq-foot'), '★ the ones to remember. A tick means that the lab and the equation agree within 0.2%, or 0.002 for numbers below 1. (8.3) is equation 3 of lecture 8, as on its cheat sheet.');
  }

  function readLab(env, y) {
    const go = lab.fit(m => lab.forward(lab.feed, J, m), t), come = lab.fit(m => lab.at(lab.feed.back, m), t), end = lab.meter(lab.arm, lab.arm.N, t), r = { y, power: end.power, max: env.ends.max, min: env.ends.min };
    const pair = x => { const a = lab.fit(m => lab.forward(lab.arm, x, m), t), b = lab.fit(m => lab.echo(lab.arm, x, m), t); return E.size(a) < 1e-9 ? { wait: 'not yet' } : E.div(b, a); };
    if (lab.arm.N) { r.GL = pair(lab.arm.N); r.Gd = pair(0); }
    r.Gin = E.size(go) < 1e-9 ? { wait: 'not yet' } : E.div(come, go);
    const all = compare(lines, r, true, s.Z0);
    // The goal
    const got = t < N ? 0 : Math.max(0, r.power), back = E.size(come) ** 2 / (2 * s.Z0), share = got / p.Pmax, done = all && matched();
    put($('share'), pc(share)); put($('goal-mw'), `reaches the load: ${plain(got * 1e3, 1)} of ${unit.mW1(p.Pmax)}`);
    $('to-load').style.width = 100 * Math.min(1, share) + '%'; $('to-back').style.width = 100 * Math.min(1, back / p.Pmax) + '%'; $('aim').style.left = 100 * p.share + '%';
    $('goal').classList.toggle('done', done);
    const seen = y && (all ? p.yin : y.yin), see = !seen || t < J + 200 ? 'The wave is still on its way to the junction.'
      : `The feed line sees <b>y = ${Math.hypot(...seen) > 99 ? 'over 99' : sum(seen)}</b>${all ? '' : ' so far'}, or <span>${ohms(E.div([s.Z0, 0], seen))}</span>. ${done ? `That’s ${p.Gi < 1e-4 ? '' : 'practically '}its own impedance.` : 'A match needs <b>y = 1</b>.'}`;
    if ($('goal-see').dataset.is !== see) { $('goal-see').dataset.is = see; $('goal-see').innerHTML = see; }
    const worse = p.share < 1 - p.G * p.G - 0.004, same = Math.abs(p.share - 1 + p.G * p.G) < 0.004;
    put($('goal-say'), !all ? (t < J + 200 ? '' : 'The echoes are still adding up. ') + 'The white mark shows where the power will settle.'
      : done ? 'Matched. The load gets all that this source can give.'
      : p.share > 0.99 ? `Almost: ${unit.percent(Math.round((1 - p.share) * 1e4) / 1e4)} still goes back. In practice that’s good enough, but can you find the exact match?`
      : `${pc(1 - p.share)} goes back to the source, ${worse ? 'more than' : same ? 'as much as' : 'less than'} without a stub${worse || same ? '.' : ` (${pc(p.G * p.G)}).`}`);
    const html = all ? '<b>Steady state.</b> Every reading in the dark boxes agrees with its equation.'
      : t <= 0 ? '<b>Switched off.</b> The equations already say where it will end. The dark boxes are the lab’s own readings.'
      : '<b>Transient.</b> The echoes are still adding up, so the lab’s readings, in the dark boxes, haven’t reached the steady state yet.';
    if ($('verdict').dataset.is !== html) { $('verdict').dataset.is = html; $('verdict').innerHTML = html; }
  }

  // ---------- Clock
  let raf = 0, last = 0, lastRead = -1e9, visible = true, stale = true;
  const clock = m => neat(((m + passed - J) * DT * 1e9).toFixed(1)).replace(/^−0\.0$/, '0.0') + ' ns';
  const paint = (now = performance.now()) => {
    lab.run(t);
    const env = { feed: lab.envelope(lab.feed, t), arm: lab.envelope(lab.arm, t) }, y = t > J + 20 ? reading() : null;
    const even = env.feed.peak.subarray(1);                                // every 10 cells, counted from the junction
    env.ends = { ...extremes(even, 20 * lab.w, 0.03), last: even.length - 1 };
    drawCircuit(); drawVolts(env); drawSum(y); drawScope();
    if (stale) { drawMap(); drawSmith(); drawPart(); drawBand(); }
    if (stale || now - lastRead > 120) { readLab(env, y); lastRead = now; stale = false; }
    const bar = $('time'); bar.value = Math.min(1000, 1000 * t / (J + range)); fill(bar);
    put($('time-out'), clock(t)); bar.setAttribute('aria-valuetext', `${clock(t)} after the wave reached the junction`);
  };
  const forward = by => { // in the steady state, time can go back by whole periods: the picture is the same, and the lab keeps less
    t += by; const loop = 40 * lab.P, home = Math.max(settled, J + 2 * range);
    if (t > home + loop) { t -= loop; passed += loop; }
  };
  const frame = now => { raf = 0; if (playing) { forward(Math.min(50, Math.max(0, now - last)) / 1000 * 1250 * speed); last = now; } paint(now); if (playing) schedule(); };
  function schedule() { if (!raf && visible) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  const refresh = () => { stale = true; if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  function play(on) { playing = on; $('play').textContent = on ? 'Pause' : 'Play'; refresh(); }

  // ---------- Events
  for (const key of KEYS) {
    $(key + '-r').addEventListener('input', e => { s[key] = clean(slide[key].from(+e.target.value)); build(); refresh(); });
    $(key).addEventListener('change', e => { const v = parse(key, e.target.value); if (v !== null) s[key] = v; e.target.value = text(s[key]); build(); refresh(); });
    $(key).addEventListener('focus', e => e.target.select());
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.set) use(JSON.parse(b.dataset.set));
    if (b.dataset.key) { show[b.dataset.key] = !show[b.dataset.key]; b.setAttribute('aria-pressed', show[b.dataset.key]); writeNotes(); refresh(); }
  });
  $('whole').addEventListener('click', () => { showMap(!whole); refresh(); });
  $('f-home').addEventListener('click', () => { s.f = 100; build(); refresh(); });
  $('play').addEventListener('click', () => play(!playing));
  $('again').addEventListener('click', () => { t = passed = 0; play(true); });
  $('skip').addEventListener('click', () => { t = settled; passed = 0; refresh(); });
  $('time').addEventListener('input', e => { t = e.target.value / 1000 * (J + range); passed = 0; if (playing) play(false); else refresh(); });
  $('speed').addEventListener('change', e => { speed = +e.target.value; });
  const share = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a))), halfCm = v => Math.round(2 * v) / 2;
  drag('circuit', (x, w) => { const [a, b] = edges(w); s.d = halfCm(Math.min(100, Math.max(0, N / CM * (1 - (x - a) / (b - a))))); build(); refresh(); });
  drag('map', (x, w, y, h) => { const { x0, x1, y0, y1 } = mapBox(w, h); s.d = halfCm(100 * share(x, x0, x1)); s.l = parse('l', String(halfCm(100 - 100 * share(y, y0, y1)))); build(); refresh(); },
    (x, w, y, h) => { const { x0, x1, y0, y1 } = mapBox(w, h); return Math.hypot(x - x0 - (x1 - x0) * s.d / 100, y - y1 + (y1 - y0) * s.l / 100) < 30; });
  drag('part', (x, w, y, h) => { const { x0, x1 } = partBox(w, h); s.l = parse('l', String(halfCm(100 * share(x, x0, x1)))); build(); refresh(); });
  drag('scope', x => { if (!scopeMap) return; const { x0, x1, m0, span } = scopeMap; t = m0 + share(x, x0, x1) * span; playing ? play(false) : refresh(); });
  drag('band', (x, w) => { const [a, b] = bandBox(w); s.f = halfCm(80 + 40 * share(x, a, b)); build(); refresh(); });
  taskBar(({ task: set, to }) => { use({ Z0: 50, RL: 150, XL: 0, f: 100, ...JSON.parse(set) }); $(to || 'bench').scrollIntoView(); });

  // ---------- Start
  texOnPage();
  recall(); build(); t = settled;
  if (still.matches) { playing = false; $('play').textContent = 'Play'; }
  const resized = new ResizeObserver(list => { for (const e of list) boxes.set(e.target, { w: e.contentRect.width, h: e.contentRect.height }); fit(lines); refresh(); });
  for (const id of ['two', 'circuit', 'volts', 'scope', 'map', 'smith', 'part', 'band']) resized.observe($(id));
  const onScreen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && playing) schedule(); }); onScreen.observe($('lab'));
  document.fonts?.ready.then(() => fit(lines));
  document.fonts?.load('italic 17px KaTeX_Math').then(refresh, () => {}); document.fonts?.load('17px KaTeX_Main').then(refresh, () => {});
}
