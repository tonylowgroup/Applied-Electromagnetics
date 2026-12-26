// Lab 4, the page: settings, the chart, the cable, the bending page, the target game, and the equations beside the lab's
// readings. The physics is in chart-engine.js: `line` is the lab, `p` holds what the equations predict. Drawing: lab-kit.js.
{
  const E = ChartEngine, { $, INK, neat, round3, plain, unit, short, angle, polar, series, bothSigns, byRatio, evenly, number, impedance, put, fill, n_, e_, boxes, sheet, stroke, curve, say, dot, axis, drag,
    edges, sineSource, loadAtEnd, smithChart, loadLines, chartMark, extremes, listEquations, compare, fit, texOnPage, taskBar } = LabKit;
  const still = matchMedia('(prefers-reduced-motion: reduce)'), narrow = matchMedia('(max-width: 680px)'), DARK = '#191a1d', AMBER = '#ffb347', HALO = 'rgba(25,26,29,.82)', DASHED = 'rgba(244,244,244,.72)', GOLD = '#f0d27a', BLUE = '#7cc4ee';

  // ---------- State. d is the distance back from the load in cm. The long cable below has its own length and frequency.
  const start = { Z0: 50, RL: 150, XL: 0, d: 0 }, far = { len: 10.5, f: 100 };
  const s = { ...start, ...far }, KEYS = ['Z0', 'RL', 'XL', 'd'], ALL = [...KEYS, 'len', 'f'];
  const show = { across: false, two: false, fine: false, ruler: true };
  const limits = { Z0: [25, 150], RL: [0, 5000], XL: [-5000, 5000], d: [0, 200], len: [0.5, 20], f: [95, 105] };
  const LAMBDA = 200, open = () => s.RL === Infinity;
  let line, p, q, ends, bend = 0, written = 0, game = null, walking = false;                                          // q: what the probe reads now
  const snap = R => R < 20 ? Math.round(R * 2) / 2 : R < 200 ? Math.round(R) : Math.round(R / 5) * 5, digits3 = v => Number(v.toPrecision(3));
  const slide = { Z0: byRatio(limits.Z0, 100), XL: bothSigns(500), d: evenly, len: evenly, f: evenly,
    RL: { from: i => i >= 200 ? Infinity : snap(50 * i / (200 - i)), to: R => R === Infinity ? 200 : 200 * R / (R + 50) } };
  const tenth = v => Math.round(v * 10) / 10;                            // the probe stands on whole millimetres
  const clean = v => v === Infinity ? v : Math.round(v * 100) / 100 || 0;
  function parse(key, text) {
    const w = text.trim().toLowerCase(); if (key === 'RL' && /^(open|inf|∞)/.test(w)) return Infinity;
    const v = /^short/.test(w) ? 0 : number(w); if (key === 'd') return Number.isNaN(v) ? null : tenth(Math.min(200, Math.max(0, v))); return Number.isNaN(v) ? null : clean(Math.min(limits[key][1], Math.max(limits[key][0], v)));
  }

  function build(full = true, quick = false) { // quick: while the dot walks, the equations follow a few times a second
    const set = { Z0: s.Z0, R: s.RL, X: open() ? 0 : s.XL };
    if (full) {
      line = new E.Line({ ...set, length: 2.5 });
      const peaks = Float64Array.from({ length: 251 }, (_, k) => line.peak(2.5 - k / 100)); ends = extremes(peaks, 4 * Math.PI / LAMBDA, 0.03);      // the probe slides along the whole cable
    }
    p = E.predict({ ...set, d: s.d / 100 }); q = { ...line.probe(s.d / 100), load: line.probe(0), next: line.probe(s.d / 100 + 0.5) };
    showSettings(); if (quick) return;
    written = performance.now(); writeEquations(); writeNotes(); if (!game && !walking) remember();
  }

  // ---------- Settings on the page
  const text = v => v === Infinity ? 'open' : neat(String(v)), cm = v => plain(v, 1) + ' cm';
  const parts = v => { const x = v / LAMBDA, known = [[1 / 8, 'λ/8'], [1 / 4, 'λ/4'], [3 / 8, '3λ/8'], [1 / 2, 'λ/2'], [5 / 8, '5λ/8'], [3 / 4, '3λ/4'], [7 / 8, '7λ/8'], [1, 'λ']].find(([a]) => Math.abs(x - a) < 6e-4); return known ? known[1] : plain(x, 3) + ' λ'; };
  const Zof = z => z === null || E.size(z) > 1e5 ? '∞' : short(z, ' Ω'), zof = z => z === null || E.size(z) > 1e4 ? '∞' : short(z);
  const ratio = (a, b) => E.size(b) < 1e-7 ? null : E.div(a, b);
  function showSettings() {
    for (const key of ALL) {
      const box = $(key), bar = $(key + '-r'); if (document.activeElement !== box) box.value = text(s[key]);
      if (document.activeElement !== bar || slide[key].from(+bar.value) !== s[key]) bar.value = slide[key].to(s[key]);
      fill(bar); bar.setAttribute('aria-valuetext', s[key] === Infinity ? 'open end' : text(s[key]) + ({ d: ' centimetres', len: ' metres', f: ' megahertz' }[key] || ' ohms'));
    }
    $('XL').disabled = $('XL-r').disabled = open();
    const w = $('walk'); w.value = s.d; fill(w); w.setAttribute('aria-valuetext', cm(s.d) + ' back from the load');
    put($('walk-out'), s.d ? `${cm(s.d)} = ${parts(s.d)}` : 'at the load');
    // What the probe reads, at the load and where it stands now
    const load = ratio(q.load.v, E.times(q.load.i, s.Z0)), here = ratio(q.v, E.times(q.i, s.Z0)), kind = (z, G) => z === null || E.size(z) > 1e4 ? 'like an open end' : E.size(z) < 1e-4 ? 'like a short' : G < 2e-3 ? 'matched' : Math.abs(z[1]) < 2e-3 * E.size(z) ? 'like a resistor' : (z[0] > 2e-3 * E.size(z) ? 'a resistor and a ' : 'like a ') + (z[1] > 0 ? 'coil' : 'capacitor');
    const cell = (id, a, b) => { put($(id + '0'), a); put($(id + '1'), b); }, Y = z => z === null ? '0' : zof(ratio([1, 0], z));
    put($('here'), s.d ? `${cm(s.d)} back` : 'here');
    cell('q-z', zof(load), zof(here)); cell('q-Z', Zof(load && E.times(load, s.Z0)), Zof(here && E.times(here, s.Z0))); cell('q-y', Y(load), Y(here));
    cell('q-g', polar(E.div(q.load.echo, q.load.forward)), polar(E.div(q.echo, q.forward))); cell('q-is', kind(load, p.G), kind(here, p.G));
  }
  function remember() { try { const x = { ...s, RL: open() ? 'open' : s.RL }; history.replaceState(null, '', ALL.every(k => s[k] === ({ ...start, ...far })[k]) ? location.pathname : '?' + new URLSearchParams(x)); } catch { /* not allowed in some frames */ } }
  function recall() { const u = new URLSearchParams(location.search); for (const key of ALL) { const v = u.has(key) ? parse(key, u.get(key)) : null; if (v !== null) s[key] = v; } }
  function use({ walk, ...set }) { stopWalk(); if (game) leave(); for (const [k, v] of Object.entries(set)) s[k] = v === 'open' ? Infinity : v === 'Z0' ? s.Z0 : v; build(); refresh(); if (walk) startWalk(); }

  // ---------- The chart
  let place = null;                                                        // centre and radius of the chart on its canvas
  const pointer = (g, a, b, color, width = 3, dash = []) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 3) return; const ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len, k = Math.min(11, len * 0.6), c = [b[0] - ux * k, b[1] - uy * k];
    stroke(g, color, width, [a, c], dash); g.fillStyle = color; g.beginPath(); g.moveTo(...b); g.lineTo(c[0] - uy * k * 0.55, c[1] + ux * k * 0.55); g.lineTo(c[0] + uy * k * 0.55, c[1] - ux * k * 0.55); g.fill();
  };
  function drawChart() {
    const c = sheet('chart'); if (!c) return;
    const { g, w, h } = c, tiny = w < 440, ruler = show.ruler && !tiny, R = Math.min(w, h) / 2 - (ruler ? 46 : 10), cx = w / 2, cy = h / 2, at = q => [cx + R * q[0], cy - R * q[1]]; place = { cx, cy, R };
    const mark = (q, name, color, more) => chartMark(g, q, at(q), name, color, more), family = (z, away = []) => loadLines(g, cx, cy, R, z, { away });
    if (game) { smithChart(g, cx, cy, R, { fine: show.fine, ruler, busy: [] }); drawGame(g, { cx, cy, R, at, mark, family }); return; }
    const load = E.div(q.load.echo, q.load.forward), here = E.div(q.echo, q.forward), z = ratio(q.v, E.times(q.i, s.Z0)), G = E.size(load), spots = [at(load), at(here)];
    smithChart(g, cx, cy, R, { fine: show.fine, ruler, busy: spots });
    if (!tiny || G < 0.4) { const soft = { size: 14, color: INK.soft, weight: 600, align: 'center', halo: HALO }; if (Math.hypot(here[0], here[1] - 0.8) > 0.25 && Math.hypot(load[0], load[1] - 0.8) > 0.25) say(g, 'coils', cx, cy - R * 0.78, soft); if (Math.hypot(here[0], here[1] + 0.8) > 0.25 && Math.hypot(load[0], load[1] + 0.8) > 0.25) say(g, 'capacitors', cx, cy + R * 0.82, soft); }
    family(z, [...spots, at([G, 0]), at([-G, 0])]);
    if (G > 0.02) { g.strokeStyle = '#8a5a7c'; g.lineWidth = 1.5; g.setLineDash([4, 5]); g.beginPath(); g.arc(cx, cy, R * G, 0, 7); g.stroke(); g.setLineDash([]); }
    // The two places on the straight line: the lowest voltage on the left, the highest on the right
    if (G > 0.08) for (const [x, name] of [[G, '{V} max'], [-G, '{V} min']]) { const a = at([x, 0]); if (spots.every(b => Math.hypot(b[0] - a[0], b[1] - a[1]) > 44)) { dot(g, ...a, 4, INK.echo); say(g, name, a[0] + (x > 0 ? 8 : -8), a[1] - 9, { size: 14, color: INK.echo, align: x > 0 === G < 0.72 ? 'left' : 'right', halo: HALO }); } }
    if (show.two) { stroke(g, INK.white, 2.6, [at([-1, 0]), at(here)]); stroke(g, INK.current, 2.6, [at([1, 0]), at(here)]); }
    if (s.d) { // the walk: a turn, with a tick for every 5 cm
      const a0 = Math.atan2(load[1], load[0]), b = 4 * Math.PI / LAMBDA; curve(g, INK.orange, 4, 0, Math.min(s.d, 100), 0.5, d => at(E.turn(G, a0 - b * d)));
      for (let d = 5; d < s.d && d <= 100; d += 5) { const a = E.turn(1, a0 - b * d), k = R * G; stroke(g, INK.orange, 2, [[cx + (k - 5) * a[0], cy - (k - 5) * a[1]], [cx + (k + 5) * a[0], cy - (k + 5) * a[1]]]); }
    }
    if (!show.two) pointer(g, [cx, cy], at(here), INK.echo);
    if (show.across && G > 0.02) { stroke(g, INK.section, 1.8, [at(here), at([-here[0], -here[1]])], [3, 5]); mark([-here[0], -here[1]], '{y}', INK.section, { hollow: true }); }
    dot(g, cx, cy, 3, INK.white);
    const same = E.size(E.sub(load, here)) * R < 14; if (s.d && !same) mark(load, '{z_L}', INK.white);
    mark(here, s.d && !same ? '{z}' : s.d ? '{z} = {z_L}' : '{z_L}', s.d ? INK.orange : INK.white, { r: 7.5 });
    if (ruler) { // the hand on the ruler
      const a = Math.atan2(here[1], here[0]); if (G > 0.02) { stroke(g, INK.orange, 3, [[cx + (R + 3) * Math.cos(a), cy - (R + 3) * Math.sin(a)], [cx + (R + 21) * Math.cos(a), cy - (R + 21) * Math.sin(a)]]); }
      say(g, 'towards the', 4, 16, { size: 13, color: INK.soft, weight: 500 }); say(g, 'generator, in λ', 4, 32, { size: 13, color: INK.soft, weight: 500 }); 
    }
    const soft = { size: 14, color: INK.soft, weight: 600 }; if (!ruler) { say(g, 'short', Math.max(2, cx - R - 4), cy - 8, { ...soft, align: 'left', halo: HALO }); say(g, 'open', Math.min(w - 2, cx + R + 4), cy - 8, { ...soft, align: 'right', halo: HALO }); }
    else { say(g, 'short', cx - R + 7, cy - 8, { ...soft, halo: HALO }); if (spots.every(a => Math.hypot(a[0] - cx - R, a[1] - cy) > 74)) say(g, 'open', cx + R - 7, cy - 8, { ...soft, align: 'right', halo: HALO }); }
  }

  // ---------- The cable: 2 m, with the probe, and the voltage along it
  let clock = 0; const mix = v => { const a = 0.8 * Math.min(1, Math.abs(v) / 10), c = v < 0 ? INK.minus : INK.plus; return `rgb(${[29, 51, 48].map((b, j) => Math.round(b + (c[j] - b) * a))})`; };
  const layout = w => { const [x0, x1] = edges(w); return { x0, x1, X: d => x1 - (x1 - x0) * d / 200 }; };
  function drawCable() {
    const c = sheet('cable'); if (!c) return;
    const { g, w, h, small } = c, { x0, x1, X } = layout(w), yc = 58, half = small ? 13 : 18, now = E.turn(1, 2 * Math.PI * clock), real = (a, b) => a * now[0] - b * now[1];
    sineSource(g, { x0, yc, half, small, on: true, R: s.Z0 });
    g.fillStyle = INK.shield; g.fillRect(x0, yc - half - 3, x1 - x0, 2 * half + 6);
    const v = d => { const k = Math.round(d * 10); return real(line.v[2 * k], line.v[2 * k + 1]); };
    for (let d = 200; d > 0; d--) { g.fillStyle = mix(v(d - 0.5)); g.fillRect(X(d), yc - half, X(d - 1) - X(d) + 0.6, 2 * half); }
    g.fillStyle = INK.copper; g.fillRect(x0, yc - 4, x1 - x0, 8);
    // Green dots: the charge swings to and fro with the current, exaggerated
    const gap = 27, slack = d => { const k = Math.round(d * 10); return 9 * s.Z0 / 10 * (line.i[2 * k] * now[1] + line.i[2 * k + 1] * now[0]); };
    for (let x = x0 + gap / 2; x < x1; x += gap) { const at = x + slack(200 * (x1 - x) / (x1 - x0)); if (at > x0 && at < x1) dot(g, at, yc, 2.7, INK.current); }
    if (open()) { stroke(g, INK.wire, 2, [[x1, yc], [x1 + 14, yc]]); stroke(g, INK.wire, 2, [[x1, yc + half], [x1 + 14, yc + half]]); dot(g, x1 + 15, yc, 3, INK.wire); dot(g, x1 + 15, yc + half, 3, INK.wire); say(g, 'open', x1 + 22, yc + 14); }
    else if (!s.RL && !s.XL) { stroke(g, INK.white, 3, [[x1, yc], [x1 + 14, yc], [x1 + 14, yc + half], [x1, yc + half]]); say(g, 'short', x1 + 20, yc + 14); }
    else loadAtEnd(g, { x1, yc, half, small, R: s.RL, X: s.XL });
    // The voltage
    const y0 = 132, y1 = h - 26, Y = v => (y0 + y1) / 2 - v / 10.5 * (y1 - y0) / 2;
    axis(g, x0, x1, Y, small, -10, 10);
    for (const d of [200, 150, 100, 50, 0]) say(g, String(d), X(d), h - 6, { color: INK.soft, size: 14, weight: 500, align: 'center' });
    say(g, small ? '{d}' : '{d} (cm)', x1 + (small ? 16 : 24), h - 6, { color: INK.soft, size: 14, weight: 500 });
    const env = d => line.peak(d / 100);
    g.fillStyle = 'rgba(244,244,244,.09)'; g.beginPath(); for (let d = 200; d >= 0; d -= 2) g.lineTo(X(d), Y(env(d))); for (let d = 0; d <= 200; d += 2) g.lineTo(X(d), Y(-env(d))); g.fill();
    for (const k of [1, -1]) curve(g, DASHED, 1.8, 0, 200, 1, d => [X(d), Y(k * env(d))], [7, 6]);
    curve(g, INK.white, 3, 0, 200, 1, d => [X(d), Y(v(d))]);
    if (ends.max > 1.04 * ends.min) for (const [k, word, peak] of [[ends.hi, '{V} max ', ends.max], [ends.lo, '{V} min ', ends.min]]) { const d = 250 - k, x = X(d), y = Y(peak); dot(g, x, y, 4, INK.echo); const end = x > x1 - 60, near = Math.abs(X(s.d) - x) < 52, left = end || (near && X(s.d) >= x); say(g, (small ? '' : word) + unit.V(peak), near ? X(s.d) + (left ? -8 : 8) : end ? x1 : x, y - 9 - (near ? 8 : 0), { size: 14, color: INK.echo, align: near ? (left ? 'right' : 'left') : end ? 'right' : 'center', halo: HALO }); }
    const x = X(s.d); stroke(g, INK.orange, 1.8, [[x, yc - half - 9], [x, y1]]); dot(g, x, Y(env(s.d)), 5.5, INK.orange);
    const name = s.d ? `probe, {d} = ${cm(s.d)}` : 'probe, at the load', left = x < x0 + 90; say(g, name, left ? x - 4 : Math.min(x + 60, w - 4), yc - half - 16, { color: INK.orange, weight: 800, align: left ? 'left' : 'right' });
  }

  // ---------- The endless page of impedances, bent into the disk: w = (z − 1)/(s z + 1), with s from 0 to 1
  function drawPage() {
    const c = sheet('page'); if (!c) return;
    const { g, w, h } = c, S = bend, R = Math.min(w, h) / 2 - 14, k = Math.exp(Math.log(w / 6.4) * (1 - S) + Math.log(R) * S), left = 18 + S * (w / 2 - R - 18), mid = (w / 2 - left) / k - 1, at = z => { const q = E.div(E.sub(z, [1, 0]), [S * z[0] + 1, S * z[1]]); return [w / 2 + k * (q[0] - mid), h / 2 - k * q[1]]; };
    const safe = ([x, y]) => [Math.max(-4e3, Math.min(4e3, x)), Math.max(-4e3, Math.min(4e3, y))], tan = a => Math.tan(a * Math.PI / 180);
    g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip();
    for (const x of [0.5, 1, 2, 5]) for (const e of [1, -1]) curve(g, '#41647a', 1.1, 0, 89.8, 0.7, a => safe(at([tan(a), e * x])));
    curve(g, '#41647a', 1.1, 0, 89.9, 1, a => safe(at([tan(a), 0])));
    for (const r of [0.5, 1, 2, 5]) curve(g, r === 1 ? '#a8986a' : '#6b6446', 1.1, -89.8, 89.8, 0.7, a => safe(at([r, tan(a)])));
    curve(g, INK.soft, 2, -89.95, 89.95, 0.5, a => safe(at([0, tan(a)])));
    if (S < 0.35) { const soft = { size: 13, weight: 600, align: 'center' }; g.globalAlpha = 1 - S / 0.35; for (const r of [0, 1, 2, 3, 4, 5]) { const [x, y] = at([r, 0]); if (x < w - 8) { stroke(g, INK.soft, 1.4, [[x, y - 4], [x, y + 4]]); say(g, String(r), x + (r ? 0 : -9), y + 19, { ...soft, color: '#c9b36a' }); } }
      for (const x of [1, 2, -1, -2]) { const [a, b] = at([0, x]); if (b > 10 && b < h - 6) say(g, (x < 0 ? '−j' : 'j') + Math.abs(x), a + 6, b - 5, { ...soft, align: 'left', color: '#7fb4d6' }); } g.globalAlpha = 1; }
    // The walk, with a dot for every 2 cm of cable, and the place now
    const z = d => { const a = line.probe(d / 100); return ratio(a.v, E.times(a.i, s.Z0)) || [1e6, 0]; };
    if (s.d) { const turnEnd = Math.min(s.d, 100); for (let d = 0; d <= turnEnd; d += 2) { const [x, y] = safe(at(z(d))); dot(g, x, y, 2.4, INK.orange); } }
    const [a, b] = safe(at(z(0))), [x, y] = safe(at(z(s.d)));
    if (s.d) { dot(g, a, b, 7, DARK); dot(g, a, b, 5, INK.white); } dot(g, x, y, 9.5, DARK); dot(g, x, y, 7.5, s.d ? INK.orange : INK.white);
    const name = { size: 16, weight: 800, halo: HALO }; if (s.d && Math.hypot(a - x, b - y) > 26) say(g, '{z_L}', a + 11, b - 10, name); say(g, s.d ? '{z}' : '{z_L}', x + (x > w - 50 ? -12 : 12), y + (y > h / 2 + 6 ? 24 : -11), { ...name, color: s.d ? INK.orange : INK.white, align: x > w - 50 ? 'right' : 'left' });
    const off = (x < 0 || x > w || y < 0 || y > h); if (off) say(g, 'the dot is off the page', w / 2, 20, { align: 'center', color: INK.orange, weight: 750, halo: HALO });
    g.restore();
  }

  // ---------- A long cable, at a frequency that drifts
  function drawLong() {
    const c = sheet('long'); if (!c) return;
    const { g, w, h } = c, R = Math.min(w, h) / 2 - 8, cx = w / 2, cy = h / 2, at = q => [cx + R * q[0], cy - R * q[1]], set = { Z0: s.Z0, R: s.RL, X: open() ? 0 : s.XL }, end = f => E.predict({ ...set, d: s.len, f: f * 1e6 }).Gd;
    smithChart(g, cx, cy, R, { busy: [at(end(s.f))] });
    if (s.f !== 100) curve(g, INK.orange, 3.5, 0, 160, 1, j => at(end(100 + (s.f - 100) * j / 160)));
    const from = at(end(100)), to = at(end(s.f)); dot(g, ...from, 7, DARK); dot(g, ...from, 5, INK.white); if (s.f !== 100) say(g, '100 MHz', from[0], from[1] - 12, { size: 14, align: 'center', halo: HALO }); dot(g, ...to, 9, DARK); dot(g, ...to, 7, INK.orange);
  }

  // ---------- The words beside the drawings
  function writeNotes() {
    const turns = 2 * s.len * s.f / 200, more = 2 * s.len * (s.f - 100) / 200, far = new E.Line({ Z0: s.Z0, R: s.RL, X: open() ? 0 : s.XL, f: s.f * 1e6, length: s.len }).probe(s.len);
    put($('long-text'), `At ${plain(s.f, 1)}\u00a0MHz, ${plain(s.len, 2)}\u00a0m is ${plain(s.len * s.f / 200, 3)} wavelengths, so the dot makes ${plain(turns, 2)} turns.${s.f === 100 ? '' : ` That’s ${plain(Math.abs(more), 3)} of a turn ${more > 0 ? 'more' : 'less'} than at 100\u00a0MHz.`} At the near end you see ${Zof(ratio(far.v, far.i))}.`);
    // The pace on the page: how fast Z moves along the cable, from two places a millimetre or two apart
    const pace = d => { const from = Math.max(0, d / 100 - 0.001), to = d / 100 + 0.001, a = line.probe(from), b = line.probe(to), A = ratio(a.v, a.i), B = ratio(b.v, b.i); return A && B && E.size(A) < 1e4 ? `the dot moves by ${round3(E.size(E.sub(A, B)) / (100 * (to - from)))}\u00a0Ω for each centimetre of cable.` : 'the dot is far off this page.'; };
    put($('page-text'), p.G < 1e-3 ? 'The load is matched, so the dot never moves.' : `Here, ${pace(s.d)} On the chart, every centimetre turns it by the same 3.6°.`);
    put($('chart-note'), p.G < 1e-3 ? 'The dot is at the centre: no echo. No length of cable changes that.' : show.two ? 'From the left edge to the dot: the voltage. From the right edge: the current. The voltage is highest where the dot is furthest to the right.' : s.d ? 'Back from the load, the dot turns clockwise, and always stays as far from the centre.' : 'Drag the dot to any load. The golden circle holds all loads with the same r, and the blue arc all with the same x.');
  }

  // ---------- The equations, with their numbers and the lab's readings
  let lines = [];
  const deg = v => plain(v, 1) + '^\\circ', degrees = a => a * 180 / Math.PI, bare = z => short(z).replaceAll('−', '-'), wrap = z => /[+-] /.test(bare(z)) ? `(${bare(z)})` : bare(z), GL = e_('\\Gamma'), Gd = e_('\\Gamma_d'), r_ = a => `\\textcolor{#7a5c00}{${a}}`, x_ = a => `\\textcolor{#1c5f8c}{${a}}`;
  function equations() {
    const ZL = open() ? '\\infty' : series(s.RL, s.XL, '-'), z = p.zL, big = z[0] === Infinity, zt = big ? '\\infty' : bare(z), zw = big ? '\\infty' : wrap(z), up = v => v === null || E.size(v) > 1e4 ? { wait: '∞', ok: true } : v, over = v => E.size(v) > 1e4 ? [Infinity, 0] : v, here = p.z, Gt = Math.abs(p.Gd[1]) < 1e-3 ? n_(p.Gd[0]) : `${n_(p.G)}\\,e^{${p.Gd[1] < 0 ? '-' : ''}j${deg(Math.abs(degrees(Math.atan2(p.Gd[1], p.Gd[0]))))}}`, Gp = /^-/.test(Gt) ? `(${Gt})` : Gt, list = [], tag = 'steady state', [r, x] = big ? [Infinity, 0] : z;
    list.push({ name: 'The load, in units of the line', num: '7.1', lines: [{ tex: ['z_L=\\frac{Z_L}{Z_0}', big ? '\\to\\infty' : `=\\frac{${ZL}}{${n_(s.Z0)}}`], value: over(z), unit: 'short', how: 'voltage ÷ current ÷ Z₀, at the load', read: r => up(r.zL) }] });
    list.push({ name: 'The map: from the load to its echo', num: '7.2', star: true, line: true, lines: [{ tex: [`${GL}=\\frac{z_L-1}{z_L+1}`, big ? '\\to1' : `=\\frac{${zt}-1}{${zt}+1}`], value: p.GL, unit: 'polar', how: 'echo ÷ forward wave, at the load', read: r => r.GL }] });
    const cr = big ? 1 : r / (1 + r); list.push({ name: 'Same resistance: a circle', num: '7.3', lines: [{ tex: [`\\text{radius}=\\frac{1}{1+${r_('r_L')}}`, `=\\frac{1}{1+${big ? '\\infty' : r_(n_(r))}}`], value: big ? 0 : 1 / (1 + r), unit: 'none', scale: 1, how: `the dot’s distance from the circle’s centre, at r/(1 + r) = ${plain(cr)}`, read: q => E.size(E.sub(q.GL, [cr, 0])) }] });
    list.push({ name: 'Same reactance: an arc', num: '7.4', lines: [Math.abs(x) < 1e-6 ? { tex: [`${x_('x_L')}=0:\\ \\text{the straight line}`], value: 0, unit: 'none', scale: 1, how: 'the dot’s height above the straight line', read: q => q.GL[1] }
      : { tex: [`\\text{radius}=\\frac{1}{|${x_('x_L')}|}`, `=\\frac{1}{${x_(n_(Math.abs(x)))}}`], value: 1 / Math.abs(x), unit: 'none', how: `the dot’s distance from the arc’s centre, at (1, 1/x) = (1, ${neat(plain(1 / x))})`, read: q => E.size(E.sub(q.GL, [1, 1 / x])) }] });
    list.push({ name: 'Walk back, and turn', num: '7.5', star: true, line: true, lines: [{ tex: [`${Gd}=|${GL}|\\,e^{j(\\theta_r-2\\beta d)}`, `=${n_(p.G)}\\,e^{j(${deg(p.G < 1e-9 ? 0 : degrees(p.theta))}-${deg(7.2 * s.d / 2)})}`], value: p.Gd, unit: 'polar', how: 'echo ÷ forward wave, at the probe', read: r => r.Gd }] });
    list.push({ name: 'Read the map backwards', num: '7.2', lines: [{ tex: [`z=\\frac{1+${Gd}}{1-${Gd}}`, `=\\frac{1+${e_(Gp)}}{1-${e_(Gp)}}`], value: over(here), unit: 'short', how: 'voltage ÷ current ÷ Z₀, at the probe', read: r => up(r.z) },
      { tex: [`Z=z\\,Z_0`, `=${E.size(here) > 1e4 ? '\\infty' : wrap(here)}\\times${n_(s.Z0)}`], value: E.size(here) > 1e4 ? [Infinity, 0] : p.Z, unit: 'short', end: ' Ω', how: 'voltage ÷ current, at the probe', read: r => up(r.z) .wait ? up(r.z) : E.times(r.z, s.Z0) }] });
    list.push({ name: 'Where the circle crosses the line: S', num: '5.4', lines: [{ tex: [`S=\\frac{1+|${GL}|}{1-|${GL}|}`, `=\\frac{1+${e_(n_(p.G))}}{1-${e_(n_(p.G))}}`], value: Math.min(p.S, 1e9), unit: 'ratio', how: r => `highest ÷ lowest voltage: ${unit.V(r.max)} ÷ ${unit.V(r.min)}`, read: r => r.min < 1e-3 ? 1e9 : r.max / r.min }] });
    list.push({ name: 'Straight across: the admittance', num: '7.6', star: true, line: true, lines: [{ tex: ['y=\\frac{1}{z}', `=\\frac{1}{${E.size(here) > 1e4 ? '\\infty' : bare(here)}}`], value: over(p.y), unit: 'short', how: 'current ÷ voltage × Z₀, at the probe', read: r => up(r.y) }, { tex: ['y(d)=z(d+\\tfrac{\\lambda}{4})'], value: over(p.y), unit: 'short', how: 'voltage ÷ current ÷ Z₀, 50 cm further back', read: r => up(r.next) }] });
    list.push({ name: 'The share that the load takes', num: '6.5', lines: [{ tex: [`1-|${GL}|^2`, `=1-${e_(n_(p.G))}^2`], value: p.share, unit: 'percent', scale: 1, how: 'voltage × current at the probe, of what the wave brings', read: r => r.share }] });
    for (const e of list) Object.assign(e, { tag, steady: true });
    return list;
  }
  let shape = '';
  function writeEquations() { lines = listEquations($('equations'), equations(), true); readLab(); }
  function readLab() {
    const z = a => ratio(a.v, E.times(a.i, s.Z0)), y = ratio(E.times(q.i, s.Z0), q.v);
    const all = compare(lines, { zL: z(q.load), GL: E.div(q.load.echo, q.load.forward), Gd: E.div(q.echo, q.forward), z: z(q), y, next: z(q.next), max: ends.max, min: ends.min, share: q.power / (25 / 2 / s.Z0) }, true, s.Z0);
    const html = all ? '<b>Steady state, 100 MHz.</b> Every reading in the dark boxes agrees with its equation.' : '<b>Steady state, 100 MHz.</b> The dark boxes are the lab’s own readings.'; if (shape !== html) { shape = html; $('verdict').innerHTML = html; }
  }

  // ---------- The target game: ten questions, each answered with a tap on the chart
  const whole = t => t.replaceAll(' ', '\u00a0'), J = z => whole(series(plainer(z[0]), plainer(z[1]))), plainer = v => Number(v.toFixed(2)), pickOne = list => list[Math.floor(Math.random() * list.length)], load3 = () => pickOne([[3, 0], [1 / 3, 0], [0.5, 0], [2, 0], [0.6, 0.8], [0.6, -0.8], [1, 1], [1, -1], [0.5, 0.5], [0.5, -0.5], [2, 1], [2, -1], [0.2, 0.5], [0.2, -0.5]]);
  const near = (z, Z0) => whole(series(plainer(z[0] * Z0), plainer(z[1] * Z0)) + ' Ω'), deg3 = g => neat(angle(g) + '°');
  const KINDS = {
    place(Z0 = 50, list = [[1, 0], [0, 0], [2, 0], [0.5, 0], [1, 1], [1, -1]]) { const z = pickOne(list); return { ask: `Where on the map is a load of <b>${near(z, Z0)}</b>, on a cable of ${Z0} Ω?`, want: E.toEcho(z), z, why: `Divided by ${Z0} Ω, it’s ${J(z)}: the circle for ${plainer(z[0])}${z[1] ? ` and the arc for ${neat(String(z[1]))}` : ' and the straight line'}.` }; },
    hard() { const Z0 = pickOne([50, 75, 100]); return KINDS.place(Z0, [[2, 1], [2, -1], [0.5, 0.5], [0.5, -0.5], [0.2, 1], [0.2, -1], [1, 2], [1, -2], [0.6, 0.8], [3, 0]]); },
    circle() { const r = pickOne([0.5, 1, 2]), x = pickOne([0.5, 1, 2]) * pickOne([1, -1]); return pickOne([{ ask: `Tap any load with a resistance of <b>${r * 50}\u00a0Ω</b>, on a cable of 50 Ω.`, ring: [r / (1 + r), 0, 1 / (1 + r)], why: `Divided by 50 Ω, r is ${r}. Every load on the golden circle has it.` }, { ask: `Tap any load with a reactance of <b>${neat(String(x * 50))}\u00a0Ω</b>, on a cable of 50 Ω.`, ring: [1, 1 / x, 1 / Math.abs(x)], blue: true, why: `Divided by 50 Ω, x is ${neat(String(x))}. Every load on the blue arc has it.` }]); },
    echo() { const G = pickOne([0.33, 0.5, 0.75]), a = pickOne([0, 45, 90, 135, 180, -45, -90, -135]); return { ask: `The echo is <b>${G} at ${neat(a + '°')}</b>. Where is the load?`, want: E.turn(G, a * Math.PI / 180), why: `The length is ${G} of the way to the rim, and the angle counts from the right edge, anticlockwise.` }; },
    ratio() { const S = pickOne([1.5, 2, 3, 5]), G = (S - 1) / (S + 1); return { ask: `Tap any load that gives <b>S = ${S}</b>.`, ring: [0, 0, G], pink: true, why: `The circle around the centre that crosses the straight line at r = ${S}. All loads on it have the same S.` }; },
    walk() { const z = load3(), [name, d] = pickOne([['λ/8', 1 / 8], ['λ/4', 1 / 4], ['3λ/8', 3 / 8]]), g = E.toEcho(z); return { ask: `The white dot is a load, ${J(z)}. Walk <b>${name} back</b> from it. Where do you end?`, given: g, path: -4 * Math.PI * d, want: E.mul(g, E.turn(1, -4 * Math.PI * d)), why: `${name} is ${plain(d * 2 * 360)}° on the map, clockwise.` }; },
    home() { const z = load3(), [name, d] = pickOne([['λ/8', 1 / 8], ['3λ/8', 3 / 8]]), g = E.toEcho(z); return { ask: `The white dot, ${J(z)}, is what a probe sees <b>${name} from the load</b>. Where is the load?`, given: g, path: 4 * Math.PI * d, want: E.mul(g, E.turn(1, 4 * Math.PI * d)), why: `Towards the load, the dot turns back, anticlockwise: ${plain(d * 720)}°.` }; },
    across() { const z = load3(), g = E.toEcho(z); return { ask: `The white dot is z, ${J(z)}. Where is its <b>admittance y</b>?`, given: g, line: true, want: [-g[0], -g[1]], why: `Straight across the centre. y is ${short(E.toLoad([-g[0], -g[1]]))}.` }; },
    low() { const z = pickOne([[0.6, 0.8], [0.6, -0.8], [1, 1], [1, -1], [2, 1], [2, -1]]), g = E.toEcho(z), G = E.size(g); return { ask: `The white dot is a load, ${J(z)}. Where on the map is the place on the cable with the <b>lowest voltage</b>?`, given: g, path: -(Math.atan2(g[1], g[0]) + Math.PI) % (2 * Math.PI), want: [-G, 0], why: 'Where the circle crosses the straight line on the left. There the echo points against the forward wave.' }; },
  };
  const ORDER = ['place', 'place', 'circle', 'echo', 'ratio', 'walk', 'across', 'home', 'low', 'hard'], LOOSE = () => place && place.R < 170 ? 0.09 : 0.07;
  function play() { stopWalk(); game = { n: 0, hits: 0, off: 0 }; document.querySelector('.lab').classList.add('playing'); next(); $(narrow.matches ? 'game' : 'chart').scrollIntoView({ block: narrow.matches ? 'start' : 'nearest' }); }
  function leave() { game = null; document.querySelector('.lab').classList.remove('playing'); refresh(); }
  function next() {
    if (game.n === 10) { $('g-ask').innerHTML = `You hit <b>${game.hits} of 10</b>.`; put($('g-say'), game.hits === 10 ? 'Every one. You can read this map.' : game.hits > 7 ? 'You know your way around the map.' : 'Go back to the lab and look at the lines for r and x once more, and then try again.'); put($('g-count'), 'Ten targets'); $('g-go').textContent = 'Play again'; $('g-go').disabled = false; game.over = true; game.q = null; game.mark = null; refresh(); return; }
    Object.assign(game, { q: KINDS[ORDER[game.n]](), mark: null, done: false, over: false }); game.n++;
    put($('g-count'), `Target ${game.n} of 10, ${game.hits} hit`); $('g-ask').innerHTML = game.q.ask; put($('g-say'), 'Tap the chart. You can still move your mark before you check it.'); $('g-go').textContent = 'Check'; $('g-go').disabled = true; $('game').classList.remove('hit', 'miss'); refresh();
  }
  function check() {
    const { q, mark } = game; if (q.ring && !q.pink && E.size(E.sub(mark, [1, 0])) < 0.15) { put($('g-say'), 'All circles and arcs meet here, on the right. Tap somewhere else on the one that you mean.'); return; }
    const off = q.want ? E.size(E.sub(mark, q.want)) : Math.abs(E.size(E.sub(mark, q.ring)) - q.ring[2]), hit = off <= LOOSE(); game.done = true; if (hit) game.hits++;
    put($('g-count'), `Target ${game.n} of 10, ${game.hits} hit`); const wrongWay = !hit && q.path && E.size(E.sub(mark, E.mul(q.given, E.turn(1, -q.path)))) < 0.12;
    put($('g-say'), `${hit ? 'Hit!' : wrongWay ? 'Missed. You turned the wrong way.' : `Missed. Your mark is at ${zof(E.toLoad(mark))}.`} ${q.why}`); $('game').classList.add(hit ? 'hit' : 'miss'); $('g-go').textContent = game.n === 10 ? 'See how you did' : 'Next target'; refresh();
  }
  function drawGame(g, { cx, cy, R, at, mark, family }) {
    const { q, mark: m, done } = game; if (!q) return;
    if (done) {
      if (q.z) family(q.z); if (q.ring) { g.save(); g.beginPath(); g.arc(cx, cy, R + 1, 0, 7); g.clip(); g.strokeStyle = q.pink ? INK.echo : q.blue ? BLUE : GOLD; g.lineWidth = 3; g.beginPath(); g.arc(cx + R * q.ring[0], cy - R * q.ring[1], R * q.ring[2], 0, 7); g.stroke(); g.restore(); }
      if (q.path) { const G = E.size(q.given), a = Math.atan2(q.given[1], q.given[0]); curve(g, INK.orange, 3.5, 0, 60, 1, j => at(E.turn(G, a + q.path * j / 60))); } if (q.line) stroke(g, INK.section, 2, [at(q.given), at(q.want)], [4, 5]);
      if (q.want) { const [x, y] = at(q.want); g.strokeStyle = '#7fe0ca'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, R * LOOSE(), 0, 7); g.stroke(); }
    }
    if (q.given) mark(q.given, '', INK.white); if (m) { const [x, y] = at(m); stroke(g, DARK, 6, [[x - 11, y], [x + 11, y]]); stroke(g, DARK, 6, [[x, y - 11], [x, y + 11]]); stroke(g, AMBER, 3, [[x - 10, y], [x + 10, y]]); stroke(g, AMBER, 3, [[x, y - 10], [x, y + 10]]); }
  }

  // ---------- Clock: the wave on the cable, and the walk
  let raf = 0, last = 0, visible = true, stale = true, gone = 0;        // gone: how far the walk has come, in cm
  const frame = now => {
    raf = 0; const dt = Math.min(50, Math.max(0, now - last)) / 1000; last = now; if (!still.matches) clock = (clock + dt * 0.5) % 1;
    if (walking) { gone = Math.min(walking, gone + dt * 12.5); s.d = tenth(gone); if (gone >= walking) stopWalk(); build(false, now - written < 160 && walking); stale = true; }
    if (stale) { drawChart(); drawPage(); drawLong(); stale = false; } if (!game) drawCable();
    if (visible && (!still.matches || walking || stale)) schedule();
  };
  function schedule() { if (!raf && visible) { raf = requestAnimationFrame(frame); } }
  const refresh = () => { stale = true; if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  function startWalk() { if (s.d >= 200) s.d = 0; gone = s.d; walking = s.d < 100 ? 100 : 200; put($('go'), 'Stop'); last = performance.now(); refresh(); }
  function stopWalk() { if (!walking) return; walking = false; put($('go'), 'Walk'); }

  // ---------- Events
  const change = (key, v) => { stopWalk(); s[key] = v; build(key !== 'd'); refresh(); };
  for (const key of ALL) {
    $(key + '-r').addEventListener('input', e => change(key, clean(slide[key].from(+e.target.value))));
    $(key).addEventListener('change', e => { const v = parse(key, e.target.value); const both = /^[RX]L$/.test(key) && impedance(e.target.value); if (both) { [s.RL, s.XL] = [parse('RL', String(both[0])), parse('XL', String(both[1]))]; build(); refresh(); } else if (v !== null) change(key, v); e.target.value = text(s[key]); }); $(key).addEventListener('focus', e => e.target.select());
  }
  $('walk').addEventListener('input', e => change('d', +e.target.value));
  $('go').addEventListener('click', () => { if (game) leave(); if (walking) { stopWalk(); build(false); refresh(); } else startWalk(); });
  $('home').addEventListener('click', () => { if (game) leave(); change('d', 0); });
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.set) use(JSON.parse(b.dataset.set));
    if (b.dataset.key) press(b.dataset.key, !show[b.dataset.key]);
  });
  function press(key, on) { show[key] = on; document.querySelector(`[data-key=${key}]`).setAttribute('aria-pressed', on); writeNotes(); refresh(); }
  const setBend = v => { bend = v; $('bend').value = v * 100; fill($('bend')); refresh(); };
  $('bend').addEventListener('input', e => setBend(e.target.value / 100));
  $('g-start').addEventListener('click', play); $('g-leave').addEventListener('click', leave); $('g-go').addEventListener('click', () => { if (game.over) play(); else if (game.done) next(); else check(); });
  const inside = (x, y) => { let g = [(x - place.cx) / place.R, (place.cy - y) / place.R]; const a = E.size(g); return a > 1 ? E.times(g, 1 / a) : g; };
  let held = null; $('chart').addEventListener('pointerdown', () => { held = null; });
  const spots = () => { const at = g => [place.cx + place.R * g[0], place.cy - place.R * g[1]]; return { load: at(p.GL), here: at(p.Gd) }; }, dist = (a, x, y) => Math.hypot(a[0] - x, a[1] - y);
  drag('chart', (x, w, y) => {
    if (!place) return; let g = inside(x, y);
    if (game) { if (game.q && !game.done) { game.mark = g; $('g-go').disabled = false; refresh(); } return; }
    if (!held) { const a = spots(); held = s.d && p.G > 0.05 && dist(a.here, x, y) < 30 && dist(a.here, x, y) < dist(a.load, x, y) ? 'here' : 'load'; }
    if (held === 'here') { const a = (p.theta - Math.atan2(g[1], g[0])) * LAMBDA / (4 * Math.PI); let d = Math.round(2 * (a + 100 * Math.round((s.d - a) / 100))) / 2; change('d', Math.min(200, Math.max(0, d))); return; }
    stopWalk(); if (E.size(E.sub(g, [1, 0])) < 0.03) Object.assign(s, { RL: Infinity, XL: 0 });
    else { if (E.size(g) > 0.985) g = E.times(g, 1 / E.size(g)); const z = E.toLoad(Math.abs(g[1]) < 0.02 ? [g[0], 0] : g); s.RL = clean(Math.min(5000, Math.max(0, digits3(Math.abs(z[0]) < 1e-9 ? 0 : z[0] * s.Z0)))); s.XL = clean(digits3(z[1] * s.Z0)); }
    build(); refresh();
  }, (x, w, y) => { if (!place) return false; if (game) return dist([place.cx, place.cy], x, y) < place.R; const a = spots(); return Math.min(dist(a.load, x, y), dist(a.here, x, y)) < 32; });
  $('chart').addEventListener('keydown', e => { // arrow keys move the mark, or the load
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!step || !place) return; e.preventDefault(); const k = e.shiftKey ? 0.1 : 0.02;
    if (game) { if (!game.q || game.done) return; const m = E.add(game.mark || [0, 0], E.times(step, k)); game.mark = E.size(m) > 1 ? E.times(m, 1 / E.size(m)) : m; $('g-go').disabled = false; refresh(); return; }
    const m = E.add(p.GL, E.times(step, k)); if (E.size(m) > 0.98) return; const z = E.toLoad(m); s.RL = clean(digits3(Math.max(0, z[0]) * s.Z0)); s.XL = clean(digits3(z[1] * s.Z0)); build(); refresh();
  });
  drag('cable', (x, w) => { const { x0, x1 } = layout(w); change('d', Math.round(400 * Math.min(1, Math.max(0, (x1 - x) / (x1 - x0)))) / 2); });
  taskBar(({ task: set, to }) => { const { fine, ...rest } = JSON.parse(set); use({ ...start, ...far, ...rest }); setBend(0); press('fine', !!fine); $(to || (narrow.matches ? 'chart' : 'bench')).scrollIntoView(); });

  // ---------- Start
  texOnPage(); recall(); build(); setBend(0);
  const resized = new ResizeObserver(list => { for (const e of list) boxes.set(e.target, { w: e.contentRect.width, h: e.contentRect.height }); fit(lines); refresh(); });
  for (const id of ['chart', 'cable', 'page', 'long']) resized.observe($(id));
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) refresh(); }).observe($('lab'));
  document.fonts?.ready.then(() => fit(lines)); document.fonts?.load('italic 17px KaTeX_Math').then(refresh, () => {}); document.fonts?.load('17px KaTeX_Main').then(refresh, () => {});
}
