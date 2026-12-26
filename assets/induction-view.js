// Lab 8, the picture: the magnet and its coil, the copper pipe, the two coils on an iron ring, the bar on its rails, and the loop that
// turns, in 3D. What they are drawn with is in space-view.js. Lengths are in m.
const InductionView = (() => {
  const E = InductionEngine, D = SpaceView, { TAU, X, Y, Z, WHITE, GREY, toward, mean, seg, face, path } = D, { say, zigzag } = LabKit;
  const BLUE = [112, 164, 255], SKIN = [134, 182, 255], PALE = [186, 212, 255], ORCHID = [216, 165, 238], COPPER = [201, 139, 91], IRON = [138, 144, 156], clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sub = (a, b) => a.map((v, j) => v - b[j]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mix = (a, b, f) => a.map((v, j) => v + (b[j] - v) * f), add = (a, b, k = 1) => a.map((v, j) => v + k * b[j]);

  // ---------- Three more kinds of items: a current's arrowhead that runs along its wire, a letter, and a wall that is only seen from outside
  D.kinds.dart = (g, q, cam) => {
    const [x, y, k, t] = cam.at(q.c), b = cam.at(add(q.c, q.way, cam.B * 0.02)), dx = b[0] - x, dy = b[1] - y, len = Math.hypot(dx, dy) || 1, f = Math.min(1, 0.4 + len / (cam.S * k * cam.B * 0.02)), r = q.size * k, ux = dx / len, uy = dy / len;
    g.fillStyle = toward(q.rgb || WHITE, 0.55 + 0.45 * clamp(cam.near(t))); g.strokeStyle = '#191a1d'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x + ux * r * f * 1.15, y + uy * r * f * 1.15); g.lineTo(x - ux * r * f * 0.75 - uy * r * 0.85, y - uy * r * f * 0.75 + ux * r * 0.85); g.lineTo(x - ux * r * f * 0.75 + uy * r * 0.85, y - uy * r * f * 0.75 - ux * r * 0.85); g.closePath(); g.stroke(); g.fill();
  };
  D.kinds.letter = (g, q, cam) => { const [x, y, k] = cam.at(q.c); say(g, q.text, x, y + 6 * k, { size: Math.round(q.size * k), weight: 850, color: q.color, align: 'center' }); };
  D.kinds.wall = (g, q, cam) => { // `out` points away from the thing
    const eye = sub(cam.n.map(v => v * 4.6 * cam.B), q.c); if (dot(q.out, eye) < 0) return; const light = 0.62 + 0.38 * clamp(dot(q.out, add(cam.v, cam.n, 0.9)) / 1.35); g.beginPath(); for (const p of q.pts) { const a = cam.at(p); g.lineTo(a[0], a[1]); } g.closePath(); g.fillStyle = g.strokeStyle = toward(q.rgb, light); g.lineWidth = 0.8; g.fill(); g.stroke();
  };
  const wall = (pts, rgb, out, c = mean(pts)) => ({ kind: 'wall', pts, rgb, out, c }), darts = (at, n, phase, way, size, more) => Array.from({ length: n }, (_, j) => { const f = (((j + phase) / n) % 1 + 1) % 1, a = at(f), b = at((f + 1e-3) % 1), d = sub(b, a), m = Math.hypot(...d) || 1; return { kind: 'dart', c: a, way: d.map(v => way * v / m), size, ...more }; });
  const line = (pts, rgb, width, light) => path(pts, rgb, width, light);
  const arrows = (list, way, long, rgb, light, B) => list.flatMap(c => { const a = add(c, way, -long / 2), b = add(c, way, long / 2); return [...line([a, c, b], rgb, 1.7, light), { kind: 'head', c: b, way, size: 6, rgb, light, lift: 0.002 * B }]; });

  // ---------- A coil or a pipe with its axis along A. P and Q span the plane of a turn, and the fingers of the right hand go from P to Q when the thumb points along A
  const FRAME = { push: [X, Y, Z], drop: [Z, X, Y] };
  const place = ([A, P, Q], along, r, t, shift) => [0, 1, 2].map(j => A[j] * along + r * (Math.cos(t) * P[j] + Math.sin(t) * Q[j]) - shift[j]);
  const memo = new Map(), once = (key, make) => { if (!memo.has(key)) { if (memo.size > 60) memo.clear(); memo.set(key, make()); } return memo.get(key); };
  const thin = (pts, n) => { const out = []; for (let j = 0; j < n; j++) out.push(pts[Math.floor(j * (pts.length - 1) / (n - 1))]); return out; };
  const magnetLines = () => once('lines', () => [0.16, 0.42, 0.66, 0.86].map(f => thin(E.trace(E.magnet, f * E.MAGNET.a, 0, 0.16, 0.0024), 46)));
  const ringLines = () => once('ring', () => [0.3, 0.6, 0.82].map(f => thin(E.trace((r, z) => E.ring(1, 1, r, z), f, 0, 7, 0.1), 40)));
  function magnetBody(F, x, pole, shift) {
    const out = [], { a, h } = E.MAGNET, n = 20, m = 8, at = (z, t, r = a) => place(F, x + z, r, t, shift);
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const z0 = -h + 2 * h * j / m, z1 = z0 + 2 * h / m, t0 = TAU * i / n, t1 = TAU * (i + 1) / n, north = (j >= m / 2) === (pole > 0); out.push(wall([at(z0, t0), at(z1, t0), at(z1, t1), at(z0, t1)], north ? [222, 226, 233] : [104, 110, 123], sub(place(F, 0, 1, (t0 + t1) / 2, [0, 0, 0]), [0, 0, 0]))); }
    for (const e of [-1, 1]) for (let i = 0; i < n; i++) out.push(wall([at(e * h, 0, 0), at(e * h, TAU * i / n), at(e * h, TAU * (i + 1) / n)], e === pole ? [222, 226, 233] : [104, 110, 123], F[0].map(v => v * e)));
    return out;
  }
  function letters(F, x, pole, shift, cam) { // N and S on the side that one sees
    const side = Math.atan2(dot(cam.n, F[2]), dot(cam.n, F[1])), px = cam.S * E.MAGNET.a; if (px < 13) return []; return [1, -1].map(e => ({ kind: 'letter', c: place(F, x + e * 0.0105, E.MAGNET.a * 1.02, side, shift), text: e === pole ? 'N' : 'S', color: e === pole ? '#191a1d' : '#f4f4f4', size: Math.min(24, 1.1 * px), lift: 0.6 * E.MAGNET.a }));
  }
  function coilBody(F, a, N, open, shift, glow, dir) { // at most ten turns are drawn
    const out = [], n = Math.max(1, Math.min(10, Math.round(N / 10))), c = E.COIL, ends = [-c / 2, c / 2], t = dir, far = a + 0.012;
    for (let j = 0; j < n; j++) out.push(...line(Array.from({ length: 37 }, (_, i) => place(F, n > 1 ? c * (j / (n - 1) - 0.5) : 0, a, TAU * i / 36 + t, shift)), COPPER, n > 1 ? 2.6 : 5));
    const lead = ends.map(z => [place(F, n > 1 ? z : z / 6, a, t, shift), place(F, z * 1.7, a + 0.005, t, shift), place(F, z * 1.7, far, t, shift)]); for (const p of lead) out.push(...line(p, COPPER, 2.2)); out.push({ kind: 'load', c: mean([lead[0][2], lead[1][2]]), a: lead[0][2], b: lead[1][2], open, glow, lift: 0.004 }); return out;
  }
  // The electric field around a magnet that moves: rings of arrows in the plane of the coil. A longer and brighter arrow stands for a stronger field
  function swirl(sys, q, a, at, full) {
    const out = [], most = a * TAU / 14; for (const k of [0.5, 1, 1.6, 2.4]) { const r = a * k, E = sys.swirl(r, q.x, q.u), f = Math.min(1, Math.abs(E) / full), n = Math.round(6 + 5 * k), spot = t => at(0, r * (k === 1 ? 1.05 : 1), t); out.push(...line(Array.from({ length: 41 }, (_, j) => spot(TAU * j / 40)), D.AMBER, 1.2, 0.3 + 0.3 * f)); if (f < 0.012) continue; const long = most * (0.4 + 0.6 * f) / r / 2, w = Math.sign(E), light = 0.7 + 0.3 * f; for (let j = 0; j < n; j++) { const t = TAU * j / n, b = spot(t + w * long), c = spot(t + w * (long - 0.12 / k)), d = sub(b, c), m = Math.hypot(...d); out.push(...line([-1, -0.33, 0.33, 1].map(u => spot(t + w * long * u)), D.AMBER, 2.8, light), { kind: 'head', c: b, way: d.map(v => v / m), size: 6 + 4 * f, rgb: D.AMBER, light, lift: 0.001 }); } }
    return out;
  }
  D.kinds.load = (g, q, cam) => { // a resistor, or an open end. It glows with its heat
    const a = cam.at(q.a), b = cam.at(q.b); if (q.open) { for (const p of [a, b]) { g.fillStyle = '#191a1d'; g.strokeStyle = '#f4f4f4'; g.lineWidth = 2; g.beginPath(); g.arc(p[0], p[1], 4, 0, 7); g.fill(); g.stroke(); } return; }
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; g.save(); if (q.glow > 0.01) { g.shadowColor = `rgba(255,179,71,${clamp(0.3 + q.glow)})`; g.shadowBlur = 6 + 16 * q.glow; } g.strokeStyle = q.glow > 0.01 ? toward(mix(WHITE, [255, 190, 90], clamp(0.3 + 0.7 * q.glow)), 1) : '#f4f4f4'; g.lineWidth = 2.4; g.beginPath(); zigzag(a[0], a[1], b[0], b[1], Math.min(6, 0.28 * long)).forEach(([x, y], j) => j ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); g.restore();
  };
  const skin = tiles => { const top = Math.max(...tiles.map(t => Math.abs(t.B)), 1e-9); return tiles.map(t => { const f = Math.abs(t.B) / top; return face(t.corners, t.B < 0 ? D.PINK : SKIN, 0.08 + 0.46 * f ** 0.7, 0.24, t.centre); }); };      // blue along n̂, and pink against it
  function tiles(field, a, map) { // the area of a turn, in tiles
    const out = []; for (let k = 0; k < 4; k++) for (let i = 0; i < 16; i++) { const r0 = a * k / 4, r1 = a * (k + 1) / 4, t0 = TAU * i / 16, t1 = TAU * (i + 1) / 16; out.push({ corners: [map(r0, t0), map(r1, t0), map(r1, t1), map(r0, t1)], centre: map((r0 + r1) / 2, (t0 + t1) / 2), B: field((r0 + r1) / 2) }); } return skin(out);
  }

  // ---------- One picture for each experiment. q is what the lab reads now, `show` what the student wants to see, `run` the whole run,
  // `phase` how far the current has gone, and `dark` hides the current
  function coilScene(kind, s, q, { show, run, full, phase, dark }) {
    const F = FRAME[kind], pipe = kind === 'drop' && s.way === 'pipe', aside = pipe ? 0.012 : 0, wide = kind === 'drop' ? [pipe ? 0.1 : 0.05, pipe ? 0.178 : 0.098] : [0.096, 0.036], a = pipe ? E.PIPE.r + s.w / 2000 : s.a / 100, along = kind === 'drop' ? (pipe ? -0.004 : -0.005) : 0, shift = F[0].map((v, j) => v * along - (j ? 0 : aside)), x = q.x, pole = kind === 'drop' ? 1 : s.pole, out = [];
    const at = (z, r, t) => place(F, z, r, t, shift), way = Math.sign(q.I), live = !dark && Math.abs(q.I) > 2e-3 * full.I && q.I; let ends = null; if (kind === 'push') wide[1] = Math.max(wide[1], a + 0.018, show.swirl ? 2.4 * a + 0.004 : 0);
    const soft = show.own && live || show.swirl && !dark && Math.abs(q.u) > 2e-3 * full.u ? 0.25 : 0.72;      // the magnet's lines step back for the coil's own field, and for E
    if (show.lines) for (const base of magnetLines()) for (let k = 0; k < 6; k++) out.push(...D.lineItems([base.map(([r, z]) => at(x + pole * z, Math.abs(r), TAU * (k + 0.5) / 6))], 0.08, soft, BLUE, true));
    if (show.flux) out.push(...tiles(r => pole * E.magnet(r, -x)[1], a * 0.985, (r, t) => at(0, r, t)));
    if (show.swirl && !pipe && !dark) out.push(...swirl(run.sys, q, a, at, full.E));
    out.push(...magnetBody(F, x, pole, shift)); const dir = kind === 'drop' ? 0 : -Math.PI / 2;
    if (pipe) {
      const L = E.PIPE.l / 2, n = 18, m = 14; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const z0 = -L + 2 * L * j / m, z1 = z0 + 2 * L / m; out.push(face([at(z0, a, TAU * i / n), at(z1, a, TAU * i / n), at(z1, a, TAU * (i + 1) / n), at(z0, a, TAU * (i + 1) / n)], COPPER, 0.17, 0.1)); } for (const z of [-L, L]) out.push(...line(Array.from({ length: 37 }, (_, i) => at(z, a, TAU * i / 36)), COPPER, 2.4));
      out.push(...line(Array.from({ length: 37 }, (_, i) => at(0, a * 1.03, TAU * i / 36)), WHITE, 1.6, 0.8)); const f = E.turn(a).rim; if (!dark && Math.abs(q.u) > 1e-4) for (let k = -3; k <= 3; k++) { const z = x + (k + 0.5) * 0.0115 - 0.00575, now = -f(x - z) * q.u; if (Math.abs(z) < L - 0.002 && Math.abs(now) > 0.05 * full.V) out.push(...darts(u => at(z, a * 1.06, TAU * u), 5, phase * Math.sign(now) + 0.5 * (k & 1), Math.sign(now), 3 + 3.5 * clamp(Math.abs(now) / full.V))); }
    } else if (s.bare) for (let j = 0; j < 36; j += 2) out.push(seg(at(0, a, TAU * j / 36), at(0, a, TAU * (j + 1) / 36), WHITE, 2.2, 0.9));      // only a circle in space
    else {
      const body = coilBody(F, a, s.N, s.R === Infinity, shift, dark ? 0 : q.heat / full.heat, dir); ends = body.at(-1); out.push(...body); if (live) for (const z of s.N > 14 ? [-0.32, 0.32] : [0]) out.push(...darts(u => at(z * E.COIL, a * 1.03, TAU * u), 7, phase + (z > 0 ? 0.5 : 0), way, 4 + 5 * clamp(Math.abs(q.I) / full.I)));
      if (show.own && live) { const f = 0.3 + 0.7 * clamp(Math.abs(q.I) / full.I); for (const base of ringLines()) for (let k = 0; k < 4; k++) out.push(...D.lineItems([base.map(([r, z]) => at(way * z * a, Math.abs(r) * a, TAU * k / 4 + Math.PI / 4))], 0.08, f, PALE, true)); }
    }
    return { items: out, reach: wide, lens: pipe ? { at: at(x, 0, 0), wide: 0.036 } : null, overlay(d) { // arrows and names on top
      const c = d.cam, m = at(x, 0, 0), over = kind === 'drop' ? at(x, 0.026, Math.atan2(dot(c.u, F[2]), dot(c.u, F[1])) + Math.PI) : add(m, Z, 0.0165), A = F[0], long = v => 0.007 + 0.028 * clamp(v), side = pipe ? 'right' : kind === 'drop' ? 'left' : 'up';
      if (Math.abs(q.u) > 2e-3 * full.u) d.arrow(over, add(over, A, Math.sign(q.u) * long(Math.abs(q.u) / full.u)), 'u', `{u} = ${d.speed(q.u)}`, side);
      if (!dark && Math.abs(q.F) > 2e-3 * full.F && q.F) { const w = Math.sign(q.F), len = long(Math.abs(q.F) / full.F), out = x > 0.004 ? 1 : -1, from = kind === 'drop' ? x + w * E.MAGNET.h : x + out * (E.MAGNET.h + 0.003) - (w === out ? 0 : w * len), p = at(from, 0, 0); d.arrow(p, add(p, A, w * len), 'F', d.force(q.F), kind === 'drop' ? 'right' : 'down'); }      // at the end that's away from the coil
      if (!pipe) {
        const o = at(0, 0, 0), up = kind === 'drop' ? c.u : Z, n = add(add(o, up, a + 0.004), A, 0.002); d.arrow(n, add(n, A, 0.013), 'n', '{n̂}', kind === 'drop' ? 'right' : 'end');
        const front = kind === 'drop' ? -2.3 : 2.35, arc = Array.from({ length: 13 }, (_, k) => at(kind === 'drop' ? 0.011 : 0.0125, a + 0.002, front + 1.35 * k / 12)); d.path(arc.slice(0, 12), '#d8a5ee'); d.tip(arc[10], arc[12], '#d8a5ee'); if (kind === 'drop') d.text(arc[0], 'plus', 'right', '#d8a5ee', -8); else d.text(arc[9], 'plus', 'left', '#d8a5ee', 12);      // the positive way around
        if (show.own && live) d.arrow(add(o, A, -way * 0.016), add(o, A, way * (0.02 + 0.014 * clamp(Math.abs(q.I) / full.I))), 'own', d.narrow ? 'own field' : 'the coil’s own field', kind === 'drop' ? 'side' : 'over');
        if (show.swirl && !dark) { const e = Math.abs(q.V) / run.sys.N / (TAU * a); if (e > 2e-3 * full.E) d.text(kind === 'drop' ? at(0.022, 1.6 * a, Math.PI) : at(0, 2.4 * a + 0.002, Math.PI / 2), `E = ${d.field(e)} at the ${s.bare ? 'circle' : 'wire'}`, kind === 'drop' ? 'right' : 'center', '#ffb347'); }
      }
      if (ends) d.leads(ends.a, ends.b, dark || s.bare ? 0 : q.V);
      if (kind === 'drop') { // a stone that was let go at the same moment
        const to = pipe ? -0.16 : -0.09, last = Math.sqrt(2 * (run.sys.from - to) / E.G), z = run.sys.from - E.G * Math.max(0, Math.min(q.t, last)) ** 2 / 2, p = add(at(z, 0, 0), c.u, pipe ? 0.034 : a + 0.032); if (!run.byHand && !d.quiet) d.stone(p, 0.007, q.t < last ? 'stone' : d.time(last)); }
      d.grip = m;
    }, letters: cam => letters(F, x, pole, shift, cam) };
  }

  // ---------- The bar on its rails, from above and a little from the side
  function railScene(s, q, { show, run, full, phase, dark }) {
    const l = s.l / 100, x = q.x, end = E.BAR.to(s.way) + 0.1, mid = end / 2, thick = end > 1 ? 0.8 : 1, at = (X, y, z = 0) => [X - mid, y, z], out = [], h = l / 2, way = Math.sign(q.I), live = !dark && Math.abs(q.I) > 2e-3 * full.I && q.I;
    for (const y of [-h, h]) out.push(...line(Array.from({ length: 13 }, (_, j) => at(end * j / 12, y)), IRON, 4)); const lead = s.U ? 0.62 : 1; out.push(...line([at(0, h), at(0, h * 0.72)], COPPER, 2.4), ...line([at(0, -h * 0.72), at(0, -h)], COPPER, 2.4));
    if (s.U) { const gap = 0.012, y = -h * 0.42; out.push({ kind: 'load', c: at(0, h * 0.3), a: at(0, h * 0.72), b: at(0, -h * 0.05), open: s.R === Infinity, glow: dark ? 0 : q.heat / full.heat }, ...line([at(0, -h * 0.05), at(0, y + gap)], COPPER, 2.4), ...line([at(0, y - gap), at(0, -h * 0.72)], COPPER, 2.4), ...line([at(-0.022, y + gap), at(0.022, y + gap)], WHITE, 5), ...line([at(-0.045, y - gap), at(0.045, y - gap)], WHITE, 2.4), { kind: 'letter', c: at(-0.075, y - 0.012), text: '+', color: '#f4f4f4', size: 19 }); }
    else out.push({ kind: 'load', c: at(0, 0), a: at(0, h * 0.72 * lead), b: at(0, -h * 0.72 * lead), open: s.R === Infinity, glow: dark ? 0 : q.heat / full.heat });
    if (show.flux) { const n = 14, t = []; for (let j = 0; j < n; j++) for (let k = 0; k < 3; k++) { const a = x * j / n, b = x * (j + 1) / n, c = -h + l * k / 3, d = -h + l * (k + 1) / 3; t.push(face([at(a, c), at(b, c), at(b, d), at(a, d)], SKIN, s.B ? 0.1 + 0.32 * clamp(s.B) : 0.03, 0.22)); } out.push(...t); }
    if (show.lines && s.B) { const spots = []; const m = Math.round(end / 0.12); for (let j = 0; j < m; j++) for (const y of [-0.62, 0.62]) spots.push(at(end * (j + 0.5) / m, y * Math.max(h, 0.05), 0.02)); out.push(...arrows(spots, Z, 0.12, BLUE, 0.35 + 0.65 * clamp(s.B), 0.4)); }
    const e = h + 0.02; out.push(...line(Array.from({ length: 5 }, (_, j) => at(x, -e + 2 * e * j / 4, 0.008)), [226, 230, 238], 9 * thick)); if (live) { const w = x, per = 2 * (w + l), way4 = f => { let p = f * per; if (p < l) return at(w, -h + p, 0.018); p -= l; if (p < w) return at(w - p, h, 0.006); p -= w; if (p < l) return at(0, h - p, 0.006); p -= l; return at(p, -h, 0.006); }; out.push(...darts(way4, Math.max(5, Math.round(per / (0.13 / thick ** 2))), phase, way, (4 + 5 * clamp(Math.abs(q.I) / full.I)) * thick, { lift: 0.03 })); }
    return { items: out, reach: [mid + 0.07, Math.max(0.2, h + 0.1)], overlay(d) {
      const p = at(x, 0, 0.012), n = at(Math.max(0.05, x / 2), 0, 0), long = v => 0.03 + 0.14 * clamp(v); if (Math.abs(q.u) > 2e-3 * full.u) { const b = at(x, h + 0.05, 0.01); d.arrow(b, add(b, X, Math.sign(q.u) * long(Math.abs(q.u) / full.u)), 'u', `{u} = ${d.speed(q.u)}`, 'up'); } if (!dark && Math.abs(q.F) > 2e-3 * full.F && q.F) d.arrow(p, add(p, X, Math.sign(q.F) * long(Math.abs(q.F) / full.F)), 'F', d.force(q.F), 'down');
      d.arrow(n, add(n, Z, 0.12), 'n', '{n̂}', 'end'); const c0 = at(Math.max(0.05, x / 2), 0), arc = Array.from({ length: 13 }, (_, k) => add(c0, [0.055 * Math.cos(0.5 + 4.4 * k / 12), 0.055 * Math.sin(0.5 + 4.4 * k / 12), 0.004])); d.path(arc.slice(0, 12), '#d8a5ee'); d.tip(arc[11], arc[12], '#d8a5ee'); d.text(add(c0, [-0.064, -0.012, 0]), 'plus', 'right', '#d8a5ee');
      if (show.own && live) { const o = at(Math.max(0.12, x * 0.72), 0, 0); d.arrow(add(o, Z, way < 0 ? 0.1 : 0), add(o, Z, way < 0 ? -0.05 : 0.15), 'own', d.narrow ? 'own field' : 'the current’s own field', 'side'); } d.grip = p;
      if (s.U) d.text(at(-0.02, -h - 0.055), `battery ${d.volt(s.U)}`, 'left'); d.leads(at(end, h), at(end, -h), dark ? 0 : -q.V, [at(x, h * 0.99, 0.03), at(x, -h * 0.99, 0.03)]);
    }, letters: () => [] };
  }

  // ---------- The loop that turns between two poles
  function loopScene(s, q, { show, run, full, phase, dark }) {
    const w = s.w / 200, h = E.LOOP / 2, n = [Math.cos(q.x), Math.sin(q.x), 0], d = [-n[1], n[0], 0], at = (a, z) => [d[0] * a, d[1] * a, z], out = [], way = Math.sign(q.I), live = !dark && Math.abs(q.I) > 2e-3 * full.I && q.I, X0 = Math.max(0.135, w + 0.03);
    for (const e of [-1, 1]) { const y = 0.085, z = 0.1, T = 0.028, box = (a, b) => [[e * a, -y, -z], [e * a, y, -z], [e * a, y, z], [e * a, -y, z]], p = box(X0), o = box(X0 + T), inn = e < 0 ? [205, 209, 217] : [104, 110, 123]; out.push(face(p, inn, 0.16, 0.5), face(o, inn, 0.16, 0.5)); for (let j = 0; j < 4; j++) out.push(face([p[j], p[(j + 1) % 4], o[(j + 1) % 4], o[j]], inn, 0.13, 0.4)); out.push({ kind: 'letter', c: [e * (X0 + T / 2), -y, 0], text: e < 0 ? 'N' : 'S', color: '#d5d8de', size: 22, lift: 0.02 }); }
    if (show.lines && s.B) for (const y of [-0.055, 0.055]) for (const z of [-0.075, 0, 0.075]) out.push(...D.lineItems([Array.from({ length: 15 }, (_, j) => [-X0 + 2 * X0 * j / 14, y, z])], 0.2, 0.3 + 0.7 * clamp(s.B / 0.4), BLUE));
    if (show.flux) { const t = [], c = Math.cos(q.x), tone = c > 0 ? SKIN : D.PINK; for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) { const a = -w + 2 * w * i / 4, b = a + w / 2, y = -h + 2 * h * j / 6, z = y + h / 3; t.push(face([at(a, y), at(b, y), at(b, z), at(a, z)], tone, s.B ? 0.05 + 0.4 * Math.abs(c) : 0.03, 0.22)); } out.push(...t); }
    const ring = [[w, -h], [w, h], [-w, h], [-w, -h], [w, -h]]; for (let j = 0; j < 4; j++) out.push(...line(Array.from({ length: 7 }, (_, k) => at(ring[j][0] + (ring[j + 1][0] - ring[j][0]) * k / 6, ring[j][1] + (ring[j + 1][1] - ring[j][1]) * k / 6)), COPPER, s.N > 1 ? 6 : 4.5));
    out.push(...line([[0, 0, -h], [0, 0, -h - 0.035]], GREY, 5)); for (const z of [-h - 0.02, -h - 0.032]) out.push(...line(Array.from({ length: 17 }, (_, j) => [0.012 * Math.cos(TAU * j / 16), 0.012 * Math.sin(TAU * j / 16), z]), COPPER, 3)); const r0 = [0.055, 0, -h - 0.02], r1 = [0.055, 0, -h - 0.05]; out.push(...line([[0.012, 0, -h - 0.02], r0], COPPER, 2), ...line([[0.012, 0, -h - 0.032], [0.035, 0, -h - 0.032], [0.035, 0, -h - 0.05], r1], COPPER, 2), { kind: 'load', c: mean([r0, r1]), a: r0, b: r1, open: s.R === Infinity, glow: dark ? 0 : q.heat / full.heat });
    if (live) { const per = 4 * (w + h), on = f => { let p = f * per; if (p < 2 * h) return at(w, -h + p); p -= 2 * h; if (p < 2 * w) return at(w - p, h); p -= 2 * w; if (p < 2 * h) return at(-w, h - p); return at(-w + p - 2 * h, -h); }; out.push(...darts(on, 10, phase, way, 5 + 4 * clamp(Math.abs(q.I) / full.I), { lift: 0.006 })); }
    return { items: out, reach: [X0 + 0.075, 0.168], overlay(o) {
      const arc = Math.atan2(n[1], n[0]), A = 0.045; o.path(Array.from({ length: 25 }, (_, j) => [A * Math.cos(arc * j / 24), A * Math.sin(arc * j / 24), 0]), '#d8a5ee'); if (Math.abs(arc) > 0.35) o.text([1.45 * A * Math.cos(arc / 2), 1.45 * A * Math.sin(arc / 2), 0], '{α}', 'center'); o.arrow([0, 0, 0], [0.095, 0, 0], 'B', '{B_0}', 'end'); o.arrow([0, 0, 0], add([0, 0, 0], n, 0.085), 'n', '{n̂}', 'end');
      if (Math.abs(q.u) > 2e-3 * full.u) for (const e of [1, -1]) { const f = clamp(Math.abs(q.u) / full.u), p = at(e * w, 0); o.arrow(p, add(p, n, -Math.sign(q.u) * e * (0.022 + 0.055 * f)), 'u', e > 0 ? '{u}' : '', 'end'); }      // the two sides that cut the field
      o.tip(at(w * 0.1, h + 0.012), at(-w * 0.35, h + 0.012), '#d8a5ee'); o.path([at(w * 0.7, h + 0.012), at(w * 0.1, h + 0.012)], '#d8a5ee'); o.text(at(0, h + 0.022), 'plus', 'center', '#d8a5ee'); o.leads(r1, r0, dark ? 0 : q.V);
      if (show.own && live) o.arrow(add([0, 0, 0.03], n, -way * 0.03), add([0, 0, 0.03], n, way * 0.07), 'own', o.narrow ? 'own field' : 'the current’s own field', 'up'); o.grip = at(w, h);
    }, letters: () => [] };
  }

  // ---------- Two coils on an iron ring
  function ringScene(s, q, { show, run, full, phase, dark }) {
    const R = 0.055, b = 0.012, out = [], at = (t, r, y) => [r * Math.cos(t), y, r * Math.sin(t)], n = 40, I0 = run.top1, most = Math.max(s.N1, s.N2), far = 0.118, f = clamp(Math.abs(q.phi) / (run.top.phi || 1));
    for (let j = 0; j < n; j++) { const t0 = TAU * j / n, t1 = TAU * (j + 1) / n, m = (t0 + t1) / 2, i = R - b, o = R + b, side = [Math.cos(m), 0, Math.sin(m)]; out.push(wall([at(t0, o, -b), at(t1, o, -b), at(t1, o, b), at(t0, o, b)], IRON, side), wall([at(t0, i, -b), at(t1, i, -b), at(t1, i, b), at(t0, i, b)], IRON, side.map(v => -v)), wall([at(t0, i, -b), at(t0, o, -b), at(t1, o, -b), at(t1, i, -b)], IRON, [0, -1, 0]), wall([at(t0, i, b), at(t0, o, b), at(t1, o, b), at(t1, i, b)], IRON, [0, 1, 0])); }
    if (show.lines && f > 0.02) for (const c of [0.25, 0.75, 0.36, 0.64, 0.14, 0.86]) { const t = TAU * c, w = Math.sign(q.phi); out.push({ kind: 'dart', c: at(t, R, -b * 1.05), way: [-Math.sin(t) * w, 0, Math.cos(t) * w], size: 4 + 8 * f, rgb: BLUE, lift: 0.004 }); }
    const wind = (mid, N, I, top, side, ohms) => { // the turns of one coil, at most 14
      const k = Math.max(1, Math.round(14 * N / most)), half = 0.92 * Math.min(1, 0.25 + 0.75 * k / 14), r = b * 1.22, turn = (j, u) => { const t = mid + half * (k > 1 ? 2 * (j / (k - 1)) - 1 : 0), q4 = [[R - r, -r], [R + r, -r], [R + r, r], [R - r, r]], p = u * 4, i = Math.floor(p) % 4, v = p - Math.floor(p), a = q4[i], c = q4[(i + 1) % 4]; return at(t, a[0] + (c[0] - a[0]) * v, a[1] + (c[1] - a[1]) * v); };
      for (let j = 0; j < k; j++) out.push(...line(Array.from({ length: 13 }, (_, i) => turn(j, (i % 12) / 12)), COPPER, 3)); if (!dark && top && Math.abs(I) > 2e-3 * top) for (let j = 0; j < k; j += k > 7 ? 3 : 1) out.push({ ...darts(u => turn(j, 0.25 * u), 1, phase * side, Math.sign(I) * 1, 4 + 5 * clamp(Math.abs(I) / top))[0], lift: 0.006 });
      const e = half + 0.06, ends = [mid - e, mid + e].map(t => at(t, R + r, 0)), X1 = Math.sign(Math.cos(mid)) * far, z = 0.03; return ends.map((p, j) => { const zz = Math.sign(p[2]) * z; const corner = [X1 * 0.9, 0, p[2]], end = [X1, 0, zz]; if (ohms && p[2] > 0) { const c = mix(p, corner, 0.24), d = mix(p, corner, 0.86); out.push(...line([p, c], COPPER, 2.2), { kind: 'load', c: mean([c, d]), a: c, b: d }, ...line([d, corner, end], COPPER, 2.2)); ohms.at = mean([c, d]); } else out.push(...line([p, corner, end], COPPER, 2.2)); return end; });
    };
    const R1 = s.way === 'battery' ? {} : null, one = wind(Math.PI, s.N1, q.I1, I0, 1, R1), two = wind(0, s.N2, q.I, run.top.I, 1);
    return { items: out, reach: [0.142, 0.092], overlay(o) { o.source(one, s.way, q.t >= 0 && q.t < run.sys.off); o.lamp(two, s.RL === Infinity, dark ? 0 : q.heat / full.heat); o.leads(...two, 0); if (R1) o.text(add(R1.at, Z, 0.011), '1000 Ω', 'center'); o.text([-0.05, 0, 0.088], `{N_1} = ${s.N1}`, 'center'); o.text([0.05, 0, 0.088], `{N_2} = ${s.N2}`, 'center'); o.text([0, 0, 0], show.lines ? '{Φ}' : '', 'center', '#86b6ff'); o.grip = null; }, letters: () => [] };
  }

  const scene = (kind, s, q, how) => kind === 'rails' ? railScene(s, q, how) : kind === 'loop' ? loopScene(s, q, how) : kind === 'coils' ? ringScene(s, q, how) : coilScene(kind, s, q, how);
  function paint(g, cam, made) { D.paint(g, cam, [...made.items, ...made.letters(cam)]); }
  return { scene, paint, camera: D.camera, FRAME };
})();
