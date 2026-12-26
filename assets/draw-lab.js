// Lab 15, the page: the drawing with its field, the landscape of the voltage below it, and the equations beside the lab's
// readings. The physics is in grid-engine.js, and what the labs share in lab-kit.js.
{
  const G = GridEngine, { AIR, PLUS, MINUS, LOOSE, GLASS, PLASTIC, EPS0 } = G, { $, INK, neat, round3, plain, unit, number, put, fill, n_, tex, sheet, boxes, stroke, say, dot, listEquations, compare, fit, texOnPage, taskBar } = LabKit;
  const still = matchMedia('(prefers-reduced-motion: reduce)'), AMBER = '#ffb347', TEAL = '#5fd0b8', HALO = 'rgba(25,26,29,.82)', TAU = 2 * Math.PI, NX = 300, NY = 200, CX = NX / 2, CY = NY / 2, ER = [1, 1, 1, 1, 5, 2.25], TICK = 0.015;    // TICK: how well the finished formulas for round shapes can be met on a grid
  const F = G.field(NX, NY), KIND = { metal: LOOSE, glass: GLASS, plastic: PLASTIC }, cap = (v, a, b) => Math.min(b, Math.max(a, v));

  // ---------- State. `shape` is the drawing: one of SHAPES, or 'own'. The settings have the units that stand beside them.
  // V is the battery, `off` tells that it's unplugged, and then Q is the charge that stays on the metal, in nC/m. `put` is what's
  // between the large plates, `fill` what's in the cable, and `obj` what stands in the even field, where `tilt` turns a slab of glass
  // from standing across the field, 0°, to lying along it, 90°. (px, py) is the probe, in
  // squares of the grid. `goal` is a capacitance to reach. `cover` hides what a task asks for until there's a prediction:
  // everything ('all'), or everything that comes after a change of the setting that the task started with, `was` ('change').
  const start = { shape: 'own', V: 10, d: 3, t: 1, push: 100, L: 12, a: 0.5, b: 1.76, r: 1, D: 2, h: 1, R: 5, tilt: 35, door: 0, put: 'none', fill: 'plastic', obj: 'none', px: 128, py: 158, off: false, Q: null, goal: null }, s = { ...start };
  const KNOB = { V: [1, 100, 0.5, 'V'], d: [1, 7, 0.1, 'cm'], t: [0.2, 2, 0.1, 'cm'], push: [0, 100, 1, '%'], L: [4, 18, 0.2, 'cm'], a: [0.2, 1.2, 0.01, 'mm'], b: [0.5, 1.86, 0.02, 'mm'], r: [0.8, 3, 0.2, 'mm'], D: [0.6, 5, 0.04, 'cm'], h: [0.4, 2.2, 0.02, 'cm'], R: [2, 7.5, 0.25, 'mm'], tilt: [0, 90, 1, '°'], door: [0, 25, 0.5, 'mm'] };
  const show = { lines: true, D: false, marks: true, volts: true, glow: false, image: false };
  const across = () => [Math.cos(s.tilt * TAU / 360), Math.sin(s.tilt * TAU / 360)];                         // straight through the slab of glass
  const half = x => Math.abs(x - CX), disc = (x, y, cx, cy, R) => (x - cx) ** 2 + (y - cy) ** 2 < round2(R);
  // A round piece is made of squares. It gets as many of them as fit its area πR² best. This table has the squares of one quarter, from the middle outwards
  const rings = (() => { const l = []; for (let i = 0; i < 110; i++) for (let j = 0; j < 110; j++) l.push((i + 0.5) ** 2 + (j + 0.5) ** 2); return l.sort((a, b) => a - b); })(), fits = new Float64Array(10600), round2 = R => { if (R > 105) return R * R; const key = Math.round(100 * R); if (fits[key]) return fits[key]; const n = Math.PI * R * R / 4; let best = R * R, off = Infinity; for (let k = 1; k < n + 20; k++) if (rings[k] - rings[k - 1] > 1e-9 && Math.abs(k - n) < off) { off = Math.abs(k - n); best = (rings[k] + rings[k - 1]) / 2; } return fits[key] = best; };
  // Every shape: the size of a square in mm, what the edge of the picture is, its battery, its knobs with the main one first, where the
  // probe stands, and the material at each place. `grab` tells which knob a drag turns, and what
  // its value would be at some place: only the difference counts.
  const SHAPES = {
    own: { mm: 1, edge: 'open', V: 10, knobs: ['V'], at: [128, 158] },
    plates: { mm: 0.25, edge: 'wall', V: 30, knobs: ['d', 't', 'push'], at: [140, 150], ink: () => { const g = s.d * 20, T = s.t * 20, y0 = s.put === 'none' ? -1 : 2 * s.push, m = KIND[s.put]; return (x, y) => { const u = half(x); return u > g && u < g + 6 ? x < CX ? PLUS : MINUS : u < T && y < y0 ? m : AIR; }; },
      grab: (x, y) => Math.abs(half(x) - s.d * 20 - 3) < 9 ? { d: p => half(p[0]) / 20 } : s.put !== 'none' && half(x) < s.t * 20 && y < 2 * s.push + 8 ? { push: p => p[1] / 2 } : null },
    real: { mm: 1, edge: 'open', V: 30, knobs: ['d', 'L'], at: [150, 100], ink: () => { const g = s.d * 5, l = s.L * 5; return (x, y) => half(x) > g && half(x) < g + 8 && Math.abs(y - CY) < l ? x < CX ? PLUS : MINUS : AIR; }, grab: (x, y) => Math.abs(half(x) - s.d * 5 - 4) < 10 && Math.abs(y - CY) < s.L * 5 + 6 ? { d: p => half(p[0]) / 5 } : null },
    cable: { mm: 0.02, edge: 'open', V: 5, knobs: ['a', 'b'], at: [202, 100], ink: () => { const a = s.a * 50, b = s.b * 50, m = s.fill === 'air' ? AIR : KIND[s.fill]; return (x, y) => disc(x, y, CX, CY, a) ? PLUS : disc(x, y, CX, CY, b) ? m : disc(x, y, CX, CY, b + 6) ? MINUS : AIR; },
      grab: (x, y) => { const q = Math.hypot(x - CX, y - CY), far = p => Math.hypot(p[0] - CX, p[1] - CY); return Math.abs(q - s.b * 50 - 3) < 9 ? { b: p => far(p) / 50 } : q < s.a * 50 + 5 ? { a: p => far(p) / 50 } : null; } },
    wires: { mm: 0.2, edge: 'open', V: 10, knobs: ['D', 'r'], at: [150, 100], ink: () => { const D = s.D * 25, r = s.r * 5; return (x, y) => disc(x, y, CX - D, CY, r) ? PLUS : disc(x, y, CX + D, CY, r) ? MINUS : AIR; }, grab: (x, y) => Math.hypot(half(x) - s.D * 25, y - CY) < s.r * 5 + 7 ? { D: p => half(p[0]) / 25 } : null },
    mirror: { mm: 0.2, edge: 'on', V: 10, knobs: ['h', 'r'], at: [150, 105], ink: () => { const y0 = 130 - s.h * 50, r = s.r * 5; return (x, y) => y > 130 ? MINUS : disc(x, y, CX, y0, r) ? PLUS : AIR; }, grab: (x, y) => Math.hypot(x - CX, y - 130 + s.h * 50) < s.r * 5 + 7 ? { h: p => (130 - p[1]) / 50 } : null },
    even: { mm: 0.25, edge: 'on', V: 70, knobs: ['V'], at: [150, 100], ink: () => { const R = s.R * 4, door = s.door * 2, o = s.obj, [nx, ny] = across(); return (x, y) => half(x) > 140 ? x < CX ? PLUS : MINUS : o === 'rod' || o === 'ball' ? disc(x, y, CX, CY, R) ? o === 'rod' ? LOOSE : GLASS : AIR : o === 'slab' ? Math.abs((x - CX) * nx + (y - CY) * ny) < 30 ? GLASS : AIR : o === 'box' && Math.max(half(x), Math.abs(y - CY)) < 60 && Math.max(half(x), Math.abs(y - CY)) > 54 && !(x < CX && Math.abs(y - CY) < door) ? LOOSE : AIR; },
      grab: (x, y) => (s.obj === 'rod' || s.obj === 'ball') && Math.abs(Math.hypot(x - CX, y - CY) - s.R * 4) < 5 ? { R: p => Math.hypot(p[0] - CX, p[1] - CY) / 4 } : s.obj === 'slab' && Math.abs((x - CX) * across()[0] + (y - CY) * across()[1]) < 30 ? { tilt: p => (Math.atan2(CX - p[0], p[1] - CY) * 360 / TAU + 405) % 180 - 45 } : null },
  };
  // The first drawing: a pebble of metal, a metal cup around it, and a piece of glass
  const opening = () => cast((x, y) => { const u = (x - 82) * 0.94 + (y - 92) * 0.34, v = (y - 92) * 0.94 - (x - 82) * 0.34; if ((u / 30) ** 2 + (v / 19) ** 2 < 1 || disc(x, y, 98, 108, 16)) return PLUS; const w = Math.atan2(y - 104, x - 186), q = Math.hypot(x - 186, y - 104); return q > 54 && q < 66 && Math.abs(w) < 1.75 || disc(x, y, 186 + 60 * Math.cos(1.75), 104 + 60 * Math.sin(1.75), 6) || disc(x, y, 186 + 60 * Math.cos(1.75), 104 - 60 * Math.sin(1.75), 6) ? MINUS : disc(x, y, 178, 112, 23) ? GLASS : AIR; });
  const cast = f => { const m = new Uint8Array(NX * NY); for (let j = 0, k = 0; j < NY; j++) for (let i = 0; i < NX; i++, k++) m[k] = f(i + 0.5, j + 0.5); return m; };
  const FIRST = opening(); let ink = FIRST.slice(), sort = { mm: 1, edge: 'open' };                          // the student's own drawing, and the size of its squares and its edge
  const own = () => s.shape === 'own', kind = () => own() ? sort : SHAPES[s.shape], mm = () => kind().mm, even = () => s.shape === 'even';
  const knobs = () => !own() && s.shape === 'plates' && s.put === 'none' ? ['d'] : even() ? { none: ['V'], rod: ['R', 'V'], ball: ['R', 'V'], slab: ['tilt', 'V'], box: ['door', 'V'] }[s.obj] : SHAPES[s.shape].knobs, main = () => own() ? null : knobs()[0];
  const bounds = key => { const [lo, hi] = KNOB[key]; return { t: [lo, Math.min(hi, s.d - 0.4)], d: [s.shape === 'plates' && s.put !== 'none' ? Math.max(lo, s.t + 0.4) : lo, hi], a: [lo, Math.min(hi, s.b - 0.3)], b: [Math.max(lo, s.a + 0.3), hi], D: [Math.max(lo, 0.2 * s.r + 0.3), hi], h: [Math.max(lo, 0.1 * s.r + 0.2), hi], r: [lo, Math.min(hi, s.shape === 'mirror' ? 10 * s.h - 2 : 5 * s.D - 1.5)] }[key] || [lo, hi]; };
  function set(key, v) { const [lo, hi] = bounds(key), q = KNOB[key][2]; s[key] = Number(cap(Math.round(v / q) * q, lo, hi).toFixed(3)); }

  // ---------- Numbers. All charges, capacitances and energies are for one metre of depth
  const p3 = v => Math.abs(v) < 1e-9 ? '0' : neat(Math.abs(v) >= 9999.5 ? String(Number(v.toPrecision(3))) : Math.abs(v) >= 999.5 ? v.toFixed(0) : String(Number(v.toPrecision(3))));
  Object.assign(unit, { cap: v => p3(v * 1e12) + ' pF/m', charge: v => p3(v * 1e9) + ' nC/m', dense: v => p3(v * 1e9) + ' nC/m²', energy: v => p3(v * 1e9) + ' nJ/m', field: v => p3(Math.abs(v) < 5e-3 ? 0 : v) + ' V/m', volts: v => p3(Math.abs(v) < 5e-4 ? 0 : v) + ' V' });
  const volt = v => p3(Math.abs(v) < 5e-4 ? 0 : v), field = v => p3(Math.abs(v) < 5e-3 ? 0 : v), signed = v => (v > 0 ? '+' : '') + p3(v);
  const nice = v => { const e = 10 ** Math.floor(Math.log10(v)), m = v / e; return (m < 1.0001 ? 1 : m < 2.0001 ? 2 : m < 5.0001 ? 5 : 10) * e; }, nicer = v => { const e = 10 ** Math.floor(Math.log10(v)), m = v / e; return (m >= 4.999 ? 5 : m >= 1.999 ? 2 : 1) * e; };      // the next step of 1, 2, 5, 10 … up, and down

  // ---------- From a setting to the field. The field settles over a few frames, so that a drag stays smooth
  let R = null, r = {}, bad = null, cover = null, was = null, kept = null, keepNext = true, geo = null, lines = [], bound = [], scale = null, rebuild = true, held = null, anim = null, moved = false, version = 0, curve = null, scan = null, book = null, news = null, began = 0, swap = null, slow = false;
  const same = () => JSON.stringify([s.shape, s.put, s.fill, s.obj, s.off, ...Object.keys(KNOB).map(k => s[k]), own() ? version : 0]), hidden = () => cover === 'all' || cover === 'change' && same() !== was;
  const empty = () => s.off && s.Q === 0;                                                                     // unplugged, and all the charge has gone across
  const Vb = () => bad ? 0 : s.off && s.Q !== null ? s.Q * 1e-9 / (r.c * EPS0) : s.V;
  function build() { // a new drawing for the engine, and the outlines of everything in it
    const mask = own() ? ink : cast(kind().ink()); F.set(mask, ER, kind().edge); const { what } = F; bad = what.short ? 'short' : !what.plus || !what.minus ? 'missing' : null; if (bad && s.off) s.Q = 0;
    const flat = G.read(F), loops = []; for (const p of what.list) if (p.cells.length > 0) loops.push({ id: p.id, cells: p.cells, loops: flat.around(k => what.part[k] === p.id, p.cells) });
    const other = [GLASS, PLASTIC].map(m => { const cells = []; for (let k = 0; k < F.N; k++) if (F.all[k] === m) cells.push(k); return { m, loops: cells.length ? flat.around(k => F.all[k] === m, cells) : [] }; }); geo = { metal: loops.map(l => ({ ...l, path: outline(flat, l.loops), ...middle(l.cells) })), other: other.map(o => ({ ...o, path: outline(flat, o.loops) })), mask };
  }
  // The outline of a region, with its steps smoothed away
  function outline(flat, loops) {
    const path = new Path2D(); for (const { cells, dirs } of loops) { const n = cells.length, x = new Float64Array(n), y = new Float64Array(n); for (let j = 0; j < n; j++) [x[j], y[j]] = flat.place(cells[j], dirs[j]);
      const soft = a => { for (let pass = 0; pass < (n < 24 ? 1 : 3) && n > 11; pass++) { const b = a.slice(), at = j => b[(j + n) % n]; for (let j = 0; j < n; j++) a[j] = (at(j - 2) + 2 * at(j - 1) + 3 * b[j] + 2 * at(j + 1) + at(j + 2)) / 9; } }; soft(x); soft(y); for (let j = 0; j < n; j++) j ? path.lineTo(x[j], y[j]) : path.moveTo(x[0], y[0]); path.closePath(); }
    return path;
  }
  function middle(cells) { // the box around a piece, within the picture
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, sx = 0, sy = 0, n = 0; for (const k of cells) { const i = k % F.X - F.rim, j = (k - k % F.X) / F.X - F.rim; if (i < 0 || j < 0 || i >= NX || j >= NY) continue; n++; sx += i; sy += j; if (i < x0) x0 = i; if (i >= x1) x1 = i + 1; if (j < y0) y0 = j; if (j >= y1) y1 = j + 1; }
    return { x0, x1, y0, y1, mx: sx / n + 0.5, my: sy / n + 0.5, n };
  }
  function measure() { // the lab's readings. While the field still settles, the charge at the metal jumps about, but the energy is
    // nearly right already. So as long as something moves, C comes from the energy: with 1 V, it's twice as large
    R = G.read(F); const c = bad ? 0 : F.ready ? R.q.get(PLUS) : 2 * R.W, v = (r.c = c, Vb()), e = v / (mm() * 1e-3), p = R.at(s.px, s.py); s.px = cap(s.px, 0, NX); s.py = cap(s.py, 0, NY);
    r = { c, C: c * EPS0, V: v, Q: c * EPS0 * v, back: bad ? 0 : -R.q.get(MINUS) * EPS0 * v, W: R.W * EPS0 * v * v, e, E: p.E.map(q => q * e), Vp: p.V * v, stuff: p.stuff, eps: p.eps, loose: R.q.has(LOOSE) ? F.V[geo.metal.find(m => m.id === LOOSE).cells[0]] * v : null }; r.size = Math.hypot(...r.E); const [nx, ny] = across(); r.through = Math.abs(r.E[0] * nx + r.E[1] * ny); r.along = Math.abs(r.E[1] * nx - r.E[0] * ny);
  }
  // The scales. They're chosen for each new drawing, and then they only grow, so that more looks like more
  function scales(fresh) {
    if (bad || !(r.V > 0 && r.V < 1e9 && r.Q > 0)) { scale = null; return; }
    const small = (boxes.get($('field'))?.w || 580) < 480, want = small ? 12 : { cable: 16, wires: 14, mirror: 14 }[s.shape] || 22; let seen = 0; for (const l of geo.metal) if (l.id === PLUS) for (const { cells, dirs } of l.loops) cells.forEach((k, j) => { if (inside(k)) seen += Math.max(0, R.flux(k, dirs[j])); }); const Q = Math.min(seen * EPS0 * r.V || r.Q, r.Q) * 1e9;        // right after a change, no line may start in the picture yet
    if (!scale || fresh || scale.rough) scale = { rough: !F.ready, per: nicer(Q / want), axis: nice(r.V), gap: nicer(r.V / 9), E: nice(Math.max(r.size, r.V / (NX * mm() * 1e-3) / 4) * 0.8), w: 0 };
    while (r.V > scale.axis * 1.0001) scale.axis = nice(scale.axis * 1.5); while (r.V / scale.gap > 21) scale.gap = nice(scale.gap * 1.5); if (own() && Q / scale.per < 5) scale.per = nicer(Q / want);
    if (F.ready) { while (Q / scale.per > (small ? 34 : 64)) scale.per = nice(scale.per * 1.5); while (r.size > 2.4 * scale.E) scale.E = nice(scale.E * 1.5); }        // not before: the first pictures after a jump show too much
  }
  const inside = k => { const i = k % F.X, j = (k - i) / F.X; return i >= F.rim && j >= F.rim && i < F.rim + NX && j < F.rim + NY; };
  const beside = k => { if (inside(k)) return true; const y = R.place(k, 0)[1]; return s.obj === 'slab' && y > -NY && y < 2 * NY; };                   // a slanted slab brings lines in from above and below
  // Field lines, each for the same charge. A line of D goes on through glass. Of the lines of E, only one in εr does: the others end at
  // the bound charge on its surface, and new ones start where the glass ends
  function drawLines() {
    lines = []; if (!scale) return; const per = scale.per * 1e-9 / (EPS0 * r.V);
    for (const piece of geo.metal) { if (piece.id === MINUS) continue; for (const { cells, dirs } of piece.loops) {
      const n = cells.length, f = cells.map((k, j) => Math.max(0, R.flux(k, dirs[j]))), P = f.reduce((a, b) => a + b, 0), count = Math.round(P / per); if (!count || count > 2e4) continue;
      let from = 0, best = 0, run = 0; for (let j = 0; j < 2 * n; j++) { if (f[j % n] <= 1e-3 * P / n) { if (++run > best) { best = run; from = (j + 1) % n; } } else run = 0; } if (!best) { let least = Infinity; for (let j = 0; j < n; j++) { let m = 0; for (let q = -4; q <= 4; q++) m += f[(j + q + n) % n]; if (m < least) { least = m; from = j; } } }
      const step = P / count; for (let j = 0, sum = 0, m = 0; j < n && m < count; j++) { const e = (from + j) % n; while (m < count && sum + f[e] >= (m + 0.5) * step) { const u = ((m + 0.5) * step - sum) / f[e]; if ((!even() || beside(cells[e])) && lines.length < 200) follow(cells[e], dirs[e], dirs[e] % 3 ? 1 - u : u, m, piece); m++; } sum += f[e]; }
    } }
  }
  function follow(k, d, u, m, piece) {
    const { path, stuff, end } = R.trace(k, d, u), seen = e => e <= 1 || Math.floor((m + 0.5) / e + 0.5) > Math.floor((m - 0.5) / e + 0.5), parts = []; let on = null;
    for (let j = 0; j < stuff.length; j++) { const now = seen(ER[stuff[j]]); if (now !== on) { parts.push([now, j]); on = now; } }
    lines.push({ path, parts, end, id: piece.id });
  }
  // The bound charge on the surface of glass and plastic: there, the share 1 − 1/εr of the lines ends or starts. It gets one mark
  // for the same amount of charge as on the metal, spread along the surface as the charge is
  function boundMarks() {
    if (!scale) return; const per = scale.per * 1e-9 / (EPS0 * r.V), { X, N } = F, lost = k => R.part[k] ? 0 : 1 - 1 / F.eps[k], next = [1, X, -1, -X], out = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    for (const { m, loops } of geo.other) for (const { cells, dirs } of loops) {
      const n = cells.length, q = cells.map((k, j) => { const o = k + next[dirs[j]]; return o < 0 || o >= N || m === PLASTIC && F.all[o] === GLASS ? 0 : R.flux(k, dirs[j]) * (lost(k) - lost(o)); }), soft = q.map((_, j) => { let a = 0; for (let e = -4; e <= 4; e++) a += q[(j + e + 9 * n) % n]; return a / 9; });     // the steps of a slanted surface are smoothed away
      let from = soft.findIndex((v, j) => v * soft[(j + n - 1) % n] < 0); if (from < 0) from = 0; let runs = []; for (let j = 0; j < n; j++) { const e = (from + j) % n, last = runs.at(-1); if (last && last.sum * soft[e] >= 0) { last.sum += soft[e]; last.at.push(e); } else runs.push({ sum: soft[e], at: [e] }); }
      runs = runs.filter(a => Math.abs(a.sum) > 0.3 * per).reduce((l, a) => { const last = l.at(-1); if (last && last.sum * a.sum > 0) { last.sum += a.sum; last.at.push(...a.at); } else l.push(a); return l; }, []);
      for (const { sum, at } of runs) { const count = Math.round(Math.abs(sum) / per), each = Math.abs(sum) / count; let gone = 0, done = 0; for (const e of at) { gone += Math.max(0, soft[e] * Math.sign(sum)); while (done < count && gone >= (done + 0.5) * each) { done++; const k = cells[e]; if (!inside(k)) continue; let x = 0, y = 0; for (let a = -4; a <= 4; a++) { const [u, v] = out[dirs[(e + a + 9 * n) % n]]; x += u; y += v; } const len = Math.hypot(x, y) || 1, p = R.place(k, dirs[e]); x /= -len; y /= -len; let deep = 1; while (deep < 30 && F.all[R.cell(p[0] + deep * x, p[1] + deep * y)] === m) deep++; bound.push([sum > 0, p, [x, y], deep]); } } }
    }
  }
  // V along the dotted line through the probe. It runs from left to right, but for the wire above a plate it runs down to the plate
  const upright = () => s.shape === 'mirror';
  function landscape() { const out = [], up = upright(), n = up ? NY : NX; for (let i = 0; i <= n; i++) { const a = cap(i, 0.01, n - 0.01), p = up ? R.at(s.px, a) : R.at(a, s.py); out.push([p.V * r.V, p.stuff]); } return out; }

  // ---------- The frames
  let raf = 0, last = 0, pace = 10, stale = true, seen = true, later = 0, worked = false; const refresh = () => { stale = true; if (!raf) raf = requestAnimationFrame(frame); }, change = () => { rebuild = true; refresh(); };
  function frame(now) {
    raf = 0; const dt = cap(now - last, 0, 50) / 1000, t0 = performance.now(); let solving = 0; last = now;
    if (anim) { s[anim.key] = Math.min(anim.to, s[anim.key] + anim.speed * dt); if (s[anim.key] >= anim.to) { set(anim.key, anim.to); anim = null; } rebuild = true; }
    const fresh = rebuild; if (rebuild) { rebuild = false; began = now; build(); worked = true; if (F.ready) finish(); }
    if (!F.ready) { const t = performance.now(); F.work(!fresh ? held || anim ? 12 : 25 : pace > 11 ? 4 : 8); solving = performance.now() - t; worked = true; if (F.ready) finish(); }
    slow = !F.ready && now - began > 350 && !held && !anim; if (worked) { worked = false; look(); }
    if (stale) { stale = false; draw(); } if (fresh) pace += 0.2 * (performance.now() - t0 - solving - pace);     // a slow computer gets fewer steps for each picture
    if ((!F.ready || anim || rebuild) && !raf) raf = requestAnimationFrame(frame);
  }
  function look(fresh = false) { measure(); scales(fresh || keepNext); lines = []; bound = []; curve = null; if (!hidden()) { if (!bad) curve = landscape(); if (show.lines || show.marks) drawLines(); if (show.marks && !show.D) boundMarks(); } stale = true; showReads(); }
  function finish() { // the field has settled
    if (s.off && s.Q === null) { measure(); s.Q = bad ? 0 : Number((r.c * EPS0 * s.V * 1e9).toPrecision(6)); }
    if (keepNext) { look(true); keep(); } else { measure(); account(); } if (news && !news.text) { const dq = r.Q * 1e9 - news.Q; news = bad ? null : { key: same(), text: `The battery is back, at ${volt(r.V)} V. ${Math.abs(dq) < 1e-3 * r.Q * 1e9 ? 'The plates had this voltage already, so no charge flows.' : dq > 0 ? `${p3(dq)} nC/m of charge has flowed out of it.` : `${p3(-dq)} nC/m of charge has flowed back into it.`}` }; } if (s.goal !== null && !held) showGoal(); if (!held && !anim) { clearTimeout(later); later = setTimeout(() => { writeEquations(); remember(); }, 60); }
  }
  const keep = () => { keepNext = false; kept = bad || empty() ? null : { ...r, curve: landscape(), up: upright(), key: same() }; book = kept && !even() ? entry(0) : null; showReads(); refresh(); };
  // Who paid for the change of the energy? When the charge changes at a battery with the voltage V, the battery has done the work VΔQ. All
  // the rest came from the hand that moved the pieces. That's only true as long as nothing jumps: when the battery is plugged in
  // again, or when loose metal touches a side, there's a spark. Then there's no such sum (`book` is null)
  const things = () => JSON.stringify([s.shape, s.put, s.fill, ...Object.keys(KNOB).filter(k => k !== 'V').map(k => s[k]), own() ? version : 0]), entry = battery => ({ battery, V: r.V, Q: r.Q, W: r.W, off: s.off, things: things(), loose: loose() }), loose = () => F.what.list.filter(p => p.id >= LOOSE).length;
  const paid = () => book.battery + (s.off ? 0 : (book.V + r.V) / 2 * (r.Q - book.Q));
  function account() { if (!book) return; const jumped = Math.abs(r.V / book.V - 1) > 1e-4; book = bad || empty() || book.off && !s.off && jumped || own() && loose() !== book.loose || !s.off && jumped && things() !== book.things ? null : entry(paid()); }

  // ---------- Settings on the page
  const written = (key, v) => plain(v, { D: 2, h: 2, a: 2, b: 2, R: 2, tilt: 0 }[key] ?? 1), TOOLS = { hand: null, plus: PLUS, minus: MINUS, loose: LOOSE, glass: GLASS, plastic: PLASTIC, erase: AIR }; let tool = 'hand', brush = 6, undo = [];
  function showSettings() {
    const list = knobs(), shut = hidden(); for (const key in KNOB) { const box = $(key), bar = $(key + '-r'), row = $('k-' + key), v = key === 'V' && s.off ? r.V || 0 : s[key]; row.hidden = key !== 'V' && !list.includes(key); row.classList.toggle('main', key === main()); const [lo, hi] = KNOB[key]; bar.min = lo; bar.max = Math.max(hi, key === 'V' && s.V || 0); if (document.activeElement !== box) box.value = key === 'V' && shut && s.off ? '?' : key === 'V' && s.off ? p3(v) : written(key, v); bar.value = key === 'V' && shut && s.off ? 0 : v; fill(bar); bar.setAttribute('aria-valuetext', box.value + ' ' + KNOB[key][3]); }
    $('V').disabled = $('V-r').disabled = s.off; $('V-r').style.visibility = shut && s.off ? 'hidden' : ''; put($('V-name'), s.off ? 'Voltage now' : even() ? 'Battery, over 7 cm' : 'Battery'); put($('r-name'), s.shape === 'mirror' ? 'Radius of the wire' : 'Radius of the wires'); $('plug').hidden = even(); $('aim').hidden = !own() || !version && s.goal === null;
    for (const [name, key] of [['shape', 'shape'], ['put', 'put'], ['fill', 'fill'], ['obj', 'obj']]) for (const b of document.querySelectorAll(`[data-${name}]`)) b.setAttribute('aria-pressed', b.dataset[name] === s[key]);
    for (const b of document.querySelectorAll('[data-plug]')) { b.setAttribute('aria-pressed', (b.dataset.plug === 'off') === s.off); b.disabled = !!bad || even(); } put(document.querySelector('[data-plug=on]'), empty() ? 'Charge it again' : 'Battery on'); $('plug-is').hidden = !s.off; put($('plug-is'), empty() ? 'Unplugged, and no charge is left.' : `The charge can’t leave: ${s.Q === null ? '…' : p3(s.Q)} nC/m. The battery beside it still has ${plain(s.V, 1)} V.`);
    for (const b of document.querySelectorAll('[data-cable]')) b.disabled = !roomFor(b.dataset.cable); $('cable-is').hidden = s.shape !== 'cable' || roomFor('half') && roomFor('twice'); put($('cable-is'), roomFor('twice') ? 'Half as thick would be too thin for the squares of this picture.' : roomFor('half') ? 'Twice as thick wouldn’t fit into the picture.' : 'Only this size fits into the picture.');
    for (const b of document.querySelectorAll('[data-tool]')) b.setAttribute('aria-pressed', b.dataset.tool === tool); for (const b of document.querySelectorAll('[data-brush]')) b.setAttribute('aria-pressed', +b.dataset.brush === brush); for (const b of document.querySelectorAll('[data-key]')) { b.setAttribute('aria-pressed', show[b.dataset.key]); b.hidden = b.dataset.key === 'image' && s.shape !== 'mirror'; }
    $('row-put').hidden = s.shape !== 'plates'; $('row-fill').hidden = s.shape !== 'cable'; $('row-obj').hidden = !even(); $('undo').disabled = !undo.length || !own(); $('sizes').hidden = tool === 'hand'; $('lab').classList.toggle('own', own());
    put($('scene-note'), note());
  }
  const roomFor = way => way === 'twice' ? s.b * 2 <= KNOB.b[1] : s.a / 2 >= KNOB.a[0];                        // a cable half or twice as thick
  function note() {
    if (bad === 'short') return s.off ? 'Plus touches minus: a short circuit. All the charge has gone across. Pull them apart, and then charge them again.' : 'Plus touches minus: a short circuit, and no voltage is left. Pull them apart, or erase some metal.';
    if (bad) return F.what.plus || F.what.minus ? `There’s no ${F.what.plus ? 'minus' : 'plus'} side yet. Draw some metal for it.` : 'An empty picture. Draw some metal for the plus side, and some for the minus side.';
    if (cover) return 'First your prediction, in the task at the foot of the page.';
    if (empty()) return 'All the charge went across when plus and minus touched. Press “Charge it again”.';
    if (news?.text && news.key === same()) return news.text;
    if (tool !== 'hand') return { erase: 'Drag over the picture to erase.', plus: 'Drag over the picture to draw metal for the plus side. All pieces of it are wired together.', minus: 'Drag over the picture to draw metal for the minus side. We count the voltage from there, so it’s at 0 V. Only differences matter.', loose: 'Drag over the picture to draw metal that isn’t connected to anything.', glass: 'Drag over the picture to draw glass. It fills only the empty places.', plastic: 'Drag over the picture to draw plastic. It fills only the empty places.' }[tool];
    return { own: 'Drag any piece, and the field settles again. Drag the ring to read the field.', plates: 'A piece, 5 cm high, of large plates. The field is the same above and below it. Drag a plate.', real: 'Two plates from the side. Drag one to change the gap.', cable: 'A cable from the end. Drag the wire or the shield to change its radius.', wires: 'Two wires from the end. Drag one of them.', mirror: 'A wire above a wide metal plate. Drag the wire up or down.', even: { slab: 'Drag the glass to turn it, or drag the ring into the glass.', box: 'A hollow metal box in the even field. The slider opens its door.', rod: 'A metal rod in the even field, seen from the end. Drag its edge to change the radius.', ball: 'A glass rod in the even field, seen from the end. Drag its edge to change the radius.' }[s.obj] || 'Two large plates, 7 cm apart, make an even field. Put something into it.' }[s.shape];
  }
  const EDGE = { open: 'Outside the picture there’s only air: your metal and glass stop at its edge.', on: 'What touches the edge of this picture goes on beyond it.', wall: 'Above and below this picture, the same goes on and on, as with the large plates.' };
  const WORD = { [AIR]: 'air', [PLUS]: 'metal', [MINUS]: 'metal', [LOOSE]: 'metal', [GLASS]: 'glass', [PLASTIC]: 'plastic' };
  function showReads() {
    const shut = hidden(), old = kept && !shut && kept.key !== same() ? kept : null, both = (id, f, key) => { put($('q-' + id), bad || shut ? shut ? '?' : '–' : f(r[key])); put($('o-' + id), old ? f(old[key]) : ''); }; both('C', v => p3(v * 1e12), 'C'); both('V', p3, 'V'); both('Q', v => p3(v * 1e9), 'Q'); both('W', v => p3(v * 1e9), 'W'); both('E', field, 'size'); both('P', volt, 'Vp'); both('T', field, 'along'); both('N', field, 'through');
    const sum = old && book && s.shape !== 'cable' ? paid() : null, hand = sum === null ? 0 : r.W - kept.W - sum, most = Math.max(r.W, kept?.W || 0) * 1e9 || 1, grain = 10 ** (Math.floor(Math.log10(Math.max(1e-3 * most, 1e9 * Math.min(r.W, kept?.W ?? r.W)))) - 2), nJ = v => signed(Math.round(v * 1e9 / grain) * grain), small = 4e-12 * most; put($('q-A'), sum === null ? '' : nJ(sum)); put($('q-H'), sum === null ? '' : nJ(hand));
    for (const id of ['C', 'V', 'Q', 'W']) $('row-' + id).hidden = even(); $('main-reads').hidden = even(); for (const id of ['A', 'H']) $('row-' + id).hidden = even() || sum === null || Math.abs(sum) < small && Math.abs(hand) < small; for (const id of ['T', 'N']) $('row-' + id).hidden = s.obj !== 'slab' || !even(); $('lab').classList.toggle('compared', !!old); $('lab').classList.toggle('settling', slow); const where = shut || bad ? '' : `in the ${WORD[r.stuff]}`; put($('probe-in'), where); put($('ring-is'), where && `${field(r.size)} V/m ${where}`); $('veil').hidden = !shut; $('equations').hidden = shut; $('rest').hidden = shut || !!bad || empty(); $('how').hidden = !!cover; $('recall').hidden = shut || !kept || kept.key === same();
    put($('scales'), [slow ? 'The field is still settling …' : shut || !scale ? '' : `${show.lines ? 'One line' : 'One + or −'} for ${p3(scale.per)} nC/m. Contours: every ${p3(scale.gap)} V.`, own() && !cover ? EDGE[sort.edge] : ''].join(' ').trim()); showSettings(); if (s.goal !== null) showGoal();
  }
  function showGoal() {
    const on = s.goal !== null; $('aim').classList.toggle('on', on); $('aim-now').hidden = !on; put($('aim-new'), on ? 'Another target' : 'Give me a target'); if (!on) { put($('aim-is'), 'Can you draw a capacitor with a given C′?'); return; }
    const C = hidden() || r.C === undefined ? null : r.C * 1e12, hit = C !== null && !bad && Math.abs(C / s.goal - 1) <= 0.05; $('aim').classList.toggle('done', hit && F.ready); put($('aim-is'), `Reach ${plain(s.goal, 0)} pF/m, within 5%.`); $('aim-bar').style.width = cap(50 * (C || 0) / s.goal, 0, 100) + '%'; put($('aim-say'), C === null ? '?' : bad ? 'no capacitor yet' : hit ? `${p3(C)} pF/m. You’re there.` : `${p3(C)} pF/m: ${C < s.goal ? 'more' : 'less'}`);
  }

  // ---------- The picture
  const FADE = { plus: '#69707c', minus: '#4d525c', loose: '#5b616c' }, tile = document.createElement('canvas'); tile.width = NX; tile.height = NY; let view = null, picture = null;
  function draw() { drawField(); drawGraph(); }
  function backdrop() { // the voltage as brightness, or the energy as an amber glow
    const g = tile.getContext('2d'); picture ||= g.createImageData(NX, NY); const px = picture.data, shut = hidden() || bad || empty(), { V, X, rim } = F; let top = 0;
    if (show.glow && !shut) { const w = glow(); if (!scale.w || w.high > 2 * scale.w) scale.w = nice(w.high); top = scale.w; for (let k = 0; k < NX * NY; k++) { const f = 0.7 * Math.min(1, w.all[k] / top); px[4 * k] = 25 + 205 * f; px[4 * k + 1] = 26 + 128 * f; px[4 * k + 2] = 29 + 18 * f; px[4 * k + 3] = 255; } }
    else for (let j = 0, k = 0; j < NY; j++) for (let i = 0; i < NX; i++, k++) { const v = shut || !show.volts ? 0 : V[(j + rim) * X + i + rim]; px[4 * k] = 25 + 44 * v; px[4 * k + 1] = 26 + 47 * v; px[4 * k + 2] = 29 + 55 * v; px[4 * k + 3] = 255; }
    g.putImageData(picture, 0, 0);
  }
  function glow() { // ½εE² in each square, and a value that only the strongest places go beyond
    const all = new Float32Array(NX * NY), some = [], { V, X, rim, eps, what: { part } } = F, e = r.e; for (let j = 0, k = 0; j < NY; j++) for (let i = 0; i < NX; i++, k++) { const n = (j + rim) * X + i + rim; if (part[n]) continue; const a = R.flux(n, 0), b = R.flux(n, 2), c = R.flux(n, 1), d = R.flux(n, 3), w = 0.5 * EPS0 / eps[n] * ((a * a + b * b + c * c + d * d) / 2) * e * e; all[k] = w; if (k % 7 === 0) some.push(w); }
    some.sort((a, b) => a - b); return { all, high: some[Math.floor(0.97 * some.length)] || 1e-12 };
  }
  function contours(g, k) { // lines of equal voltage, a fixed step apart
    const { V, X, rim } = F, gap = scale.gap / r.V; g.beginPath(); for (let j = 0; j < NY - 1; j++) { let n = (j + rim) * X + rim; for (let i = 0; i < NX - 1; i++, n++) { const a = V[n], b = V[n + 1], c = V[n + X + 1], d = V[n + X], lo = Math.min(a, b, c, d), hi = Math.max(a, b, c, d); if (hi - lo < 1e-7) continue; for (let m = Math.floor(lo / gap) + 1; m * gap < hi; m++) { const v = m * gap, pts = []; if (v > 0.9999) break;
      if (a < v !== b < v) pts.push([i + (v - a) / (b - a), j]); if (b < v !== c < v) pts.push([i + 1, j + (v - b) / (c - b)]); if (d < v !== c < v) pts.push([i + (v - d) / (c - d), j + 1]); if (a < v !== d < v) pts.push([i, j + (v - a) / (d - a)]); for (let q = 0; q + 1 < pts.length; q += 2) { g.moveTo(pts[q][0] + 0.5, pts[q][1] + 0.5); g.lineTo(pts[q + 1][0] + 0.5, pts[q + 1][1] + 0.5); } } } }
    g.lineWidth = 1 / k; g.strokeStyle = 'rgba(244,244,244,.36)'; g.stroke();
  }
  function sign(g, x, y, plus, color, size, ring) { if (ring) { g.strokeStyle = color; g.lineWidth = 1.3; g.fillStyle = 'rgba(25,26,29,.55)'; g.beginPath(); g.arc(x, y, size + 2.6, 0, 7); g.fill(); g.stroke(); } g.strokeStyle = color; g.lineWidth = 1.9; g.beginPath(); g.moveTo(x - size, y); g.lineTo(x + size, y); if (plus) { g.moveTo(x, y - size); g.lineTo(x, y + size); } g.stroke(); }
  function tip(g, x, y, ux, uy, color, size) { g.fillStyle = color; g.beginPath(); g.moveTo(x + ux * size, y + uy * size); g.lineTo(x - ux * size * 0.55 - uy * size * 0.62, y - uy * size * 0.55 + ux * size * 0.62); g.lineTo(x - ux * size * 0.55 + uy * size * 0.62, y - uy * size * 0.55 - ux * size * 0.62); g.fill(); }
  function drawField() {
    const c = sheet('field'); if (!c || !geo) return; const { g, w, h } = c, k = w / NX, small = w < 480, shut = hidden(), live = !shut && !bad && scale; view = { k, w, h };
    backdrop(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(tile, 0, 0, w, h); g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip();
    g.save(); g.scale(k, k); if (live && show.volts) contours(g, k);
    for (const { m, path } of geo.other) { g.fillStyle = m === GLASS ? 'rgba(95,208,184,.17)' : 'rgba(95,208,184,.09)'; g.fill(path, 'evenodd'); g.strokeStyle = TEAL; g.lineWidth = 1.5 / k; g.setLineDash(m === GLASS ? [] : [5 / k, 3 / k]); g.stroke(path); g.setLineDash([]); } g.restore();
    if (live && show.lines) { g.lineWidth = 1.7; g.lineJoin = 'round'; const color = show.D ? TEAL : AMBER; g.strokeStyle = color; g.beginPath(); for (const l of lines) l.parts.forEach(([on, a], j) => { if (!on && !show.D) return; const b = j + 1 < l.parts.length ? l.parts[j + 1][1] : l.path.length - 1; for (let q = a; q <= b; q++) q > a ? g.lineTo(l.path[q][0] * k, l.path[q][1] * k) : g.moveTo(l.path[q][0] * k, l.path[q][1] * k); }); g.stroke(); for (const l of lines) heads(g, l, k, color); }
    g.save(); g.scale(k, k); for (const m of geo.metal) { g.fillStyle = m.id === PLUS ? FADE.plus : m.id === MINUS ? FADE.minus : FADE.loose; g.fill(m.path, 'evenodd'); g.strokeStyle = '#aab0ba'; g.lineWidth = 1.2 / k; g.stroke(m.path); } g.restore();
    if (s.shape === 'mirror' && show.image) ghost(g, k, live);
    if (live && show.marks) marks(g, k, small); if (bad || shut || !show.marks && !empty()) for (const m of geo.metal) if (m.id < LOOSE && m.n && !(shut && even())) sign(g, m.mx * k, spot(m) * k, m.id === PLUS, INK.white, 5);
    if (live && show.volts) labels(g, k, small); g.restore(); ruler(g, w, h, k); if (!shut && !bad) probe(g, k, w, h); else ring(g, k, w, h); if (own() && !moved && !cover) invite(g, k); if (bad || !shut && empty()) say(g, !bad ? 'No charge is left' : bad === 'short' ? 'Short circuit: plus touches minus' : F.what.plus || F.what.minus ? `Now draw some metal for the ${F.what.plus ? 'minus' : 'plus'} side` : 'Draw two pieces of metal: + and −', w / 2, 26, { size: small ? 14 : 16, weight: 800, align: 'center', halo: HALO, color: bad === 'short' ? INK.zero : INK.white });
    if (tool !== 'hand' && scan) { g.strokeStyle = INK.white; g.lineWidth = 1.5; g.beginPath(); g.arc(scan[0] * k, scan[1] * k, brush * k, 0, 7); g.stroke(); }
  }
  const spot = m => { const i = Math.floor(m.mx); let best = m.my, d = 1e9; for (let j = m.y0; j < m.y1; j++) { if (geo.mask[j * NX + i] && R.part[(j + F.rim) * F.X + i + F.rim] === m.id && Math.abs(j + 0.5 - m.my) < d) { d = Math.abs(j + 0.5 - m.my); best = j + 0.5; } } return best; };
  function heads(g, l, k, color) { // an arrow head in the middle of each piece of a line that's long enough
    l.parts.forEach(([on, a], j) => { if (!on && !show.D) return; const b = j + 1 < l.parts.length ? l.parts[j + 1][1] : l.path.length - 1, len = [0]; for (let q = a + 1; q <= b; q++) len.push(len.at(-1) + Math.hypot(l.path[q][0] - l.path[q - 1][0], l.path[q][1] - l.path[q - 1][1]) * k); if (len.at(-1) < 24) return;
      const goal = Math.min(0.55 * len.at(-1), 150); let q = 1; while (len[q] < goal && q < len.length - 1) q++; const p = l.path[a + q], o = l.path[Math.max(a, a + q - 4)], dx = p[0] - o[0], dy = p[1] - o[1], n = Math.hypot(dx, dy) || 1; if (p[0] > 0 && p[0] < NX && p[1] > 0 && p[1] < NY) tip(g, p[0] * k, p[1] * k, dx / n, dy / n, color, 6.5); });
  }
  function marks(g, k, small) { // where a line starts, there's plus. Where it ends, there's minus. Bound charge is teal, with a ring
    const size = small ? 2.7 : 3.4, tiny = new Set(geo.metal.filter(m => Math.min(m.x1 - m.x0, m.y1 - m.y0) * k < 24 && Math.max(m.x1 - m.x0, m.y1 - m.y0) * k < 40).map(m => m.id)), thin = Object.fromEntries(geo.metal.map(m => [m.id, Math.min(m.x1 - m.x0, m.y1 - m.y0) * k])), into = (p, o, d) => { const x = p[0] - o[0], y = p[1] - o[1], n = Math.hypot(x, y) || 1; return [p[0] * k + x / n * d, p[1] * k + y / n * d]; };
    for (const m of geo.metal) if (tiny.has(m.id) && m.id < LOOSE) sign(g, m.mx * k, m.my * k, m.id === PLUS, INK.white, Math.min(5.5, 0.3 * thin[m.id]));
    for (const l of lines) { const p = l.path, n = p.length, deep = id => Math.min(size + 2.6, thin[id] / 2 || 9);
      if (!tiny.has(l.id)) { const [x, y] = into(p[0], p[Math.min(3, n - 1)], deep(l.id)); sign(g, x, y, true, INK.white, size); } if (l.end && !tiny.has(l.end)) { const [x, y] = into(p[n - 1], p[Math.max(0, n - 4)], deep(l.end)); sign(g, x, y, false, INK.white, size); } }
    for (const [plus, p, u, deep] of bound) { const d = Math.min(size + 4.5, 0.27 * deep * k); sign(g, p[0] * k + d * u[0], p[1] * k + d * u[1], plus, TEAL, size - 0.7, true); }
  }
  function labels(g, k, small) { // the voltage of every piece of metal
    const size = small ? 13 : 14.5, reach = r.size > 5e-3 ? 8 + cap(42 * r.size / scale.E, 15, 110) : 0, boxes_ = [0, 0.2, 0.4, 0.6, 0.8, 1].map(f => [(s.px * k) + f * reach * (r.E[0] / r.size || 0), s.py * k + 5 + f * reach * (r.E[1] / r.size || 0), 18]); const many = loose() > 12; for (const m of geo.metal) { if (m.n < 12 || many && m.id >= LOOSE) continue; const v = m.id === PLUS ? r.V : m.id === MINUS ? 0 : F.V[m.cells[0]] * r.V, text = volt(v) + ' V', w = text.length * size * 0.56, wide = (m.x1 - m.x0) * k, high = (m.y1 - m.y0) * k, solid = m.n > 0.62 * (m.x1 - m.x0) * (m.y1 - m.y0), x0 = m.x0 * k, x1 = m.x1 * k, y0 = m.y0 * k, y1 = m.y1 * k, W = NX * k, H = NY * k;
      const spots = [...solid && wide > w + 26 && high > 46 ? [[m.mx * k, m.my * k + 5], ...wide > 4 * w ? [[x0 + 0.3 * wide, m.my * k + 5]] : []] : [], ...m.mx < CX ? [[x0 - w / 2 - 9, m.my * k + 5], [m.mx * k, y0 - 9]] : [[x1 + w / 2 + 9, m.my * k + 5], [m.mx * k, y0 - 9]], [m.mx * k, y1 + size + 6], [x0 + w / 2 + 8, y0 + size + 5], [x0 - w / 2 - 9, y0 + 14], [x1 + w / 2 + 9, y0 + 14]], free = ([x, y]) => x - w / 2 > 3 && x + w / 2 < W - 3 && y - size > 2 && y < H - 4 && !(y > H - 36 && x + w / 2 > 0.77 * W) && boxes_.every(b => Math.abs(b[0] - x) > (b[2] + w) / 2 + 4 || Math.abs(b[1] - y) > size + 5), empty = ([x, y]) => [-1, 0, 1].every(a => [0, 0.5, 1].every(b => { const i = Math.floor((x + a * w / 2) / k), j = Math.floor((y - b * size) / k), q = geo.mask[j * NX + i]; return !q || q > LOOSE || R.part[(j + F.rim) * F.X + i + F.rim] === m.id; })), at = spots.find(p => free(p) && empty(p)) || spots.find(free); if (!at) continue; boxes_.push([...at, w]); say(g, text, ...at, { size, weight: 800, align: 'center', halo: HALO }); }
  }
  function ruler(g, w, h, k) { const L = nicer(0.24 * NX * mm()), px = L / mm() * k, x = w - 12 - px, y = h - 11; g.fillStyle = HALO; g.fillRect(x - 8, y - 22, px + 16, 30); stroke(g, INK.soft, 2, [[x, y - 5], [x, y], [x + px, y], [x + px, y - 5]]); say(g, L >= 10 ? plain(L / 10) + ' cm' : plain(L) + ' mm', x + px / 2, y - 7, { size: 13, align: 'center', color: INK.soft }); }
  function ghost(g, k, live) { // the image of the wire below the surface of the plate
    const y = 130 + s.h * 50, x = CX * k, R_ = s.r * 5 * k; g.save(); g.setLineDash([5, 4]); g.strokeStyle = INK.white; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y * k, R_, 0, 7); g.stroke(); if (live && show.lines) { g.strokeStyle = 'rgba(255,179,71,.5)'; g.beginPath(); for (const l of lines) l.path.forEach((p, j) => j ? g.lineTo(p[0] * k, (260 - p[1]) * k) : g.moveTo(p[0] * k, (260 - p[1]) * k)); g.stroke(); } g.restore(); sign(g, x, y * k, false, INK.white, 5); say(g, 'image: not really there', x - R_ - 10, y * k + 5, { size: 13, align: 'right', halo: HALO });
  }
  function ring(g, k, w, h) { const x = s.px * k, y = s.py * k, up = upright(); for (const p of up ? [[[x, 0], [x, y - 9]], [[x, y + 9], [x, h]]] : [[[0, y], [x - 9, y]], [[x + 9, y], [w, y]]]) stroke(g, 'rgba(244,244,244,.5)', 1, p, [2, 5]); g.lineWidth = 2.2; g.strokeStyle = INK.white; g.beginPath(); g.arc(x, y, 8, 0, 7); g.stroke(); return [x, y]; }
  function probe(g, k, w, h) { const [x, y] = ring(g, k, w, h), v = r.size; if (v < 5e-3) return; const len = cap(42 * v / scale.E, 15, 110), ux = r.E[0] / v, uy = r.E[1] / v, a = [x + 8 * ux, y + 8 * uy], b = [x + (8 + len) * ux, y + (8 + len) * uy]; g.save(); g.shadowColor = '#101114'; g.shadowBlur = 5; stroke(g, AMBER, 3.6, [a, [b[0] - 7 * ux, b[1] - 7 * uy]]); tip(g, b[0] - 6 * ux, b[1] - 6 * uy, ux, uy, AMBER, 10);
    if (even() && s.obj === 'slab' && s.tilt > 0 && s.tilt < 90) { const n = across(), a_ = ux * n[0] + uy * n[1], c = uy * n[0] - ux * n[1], L = len + 8; for (const [f, d, name] of [[a_, n, 'through'], [c, [-n[1], n[0]], 'along']]) { const X = x + f * L * d[0], Y = y + f * L * d[1], q = Math.sign(f); if (Math.abs(f * L) < 14) continue; stroke(g, INK.white, 1.8, [[x + 8 * q * d[0], y + 8 * q * d[1]], [X - 5 * q * d[0], Y - 5 * q * d[1]]]); tip(g, X - 4 * q * d[0], Y - 4 * q * d[1], q * d[0], q * d[1], INK.white, 7); stroke(g, 'rgba(244,244,244,.6)', 1, [[X, Y], [x + L * ux, y + L * uy]], [3, 4]); say(g, name, X + (d === n ? 0 : 14 * q * d[0] - 8), Y + (d === n ? 17 : -8), { size: 13, weight: 700, align: d === n ? 'left' : 'right', halo: HALO }); } } g.restore(); }
  function invite(g, k) { const m = geo.metal.find(q => q.id === PLUS); if (m) say(g, 'Drag me', m.mx * k, m.y0 * k - 10, { size: 15, weight: 800, align: 'center', halo: HALO }); }

  // The landscape: V along the dotted line through the probe, exactly below the picture if that line is level
  function drawGraph() {
    const c = sheet('graph'); if (!c) return; const up = upright(), n = up ? NY : NX, { g, w, h } = c, k = w / n, y1 = h - 7, y0 = 17, shut = hidden() || !curve || !scale, top = scale?.axis || nice(s.V || 1), Y = v => y1 - (y1 - y0) * v / top, row = Math.min(NY - 1, Math.floor(s.py)) * NX, col = Math.min(NX - 1, Math.floor(s.px)), below = i => geo.mask[up ? i * NX + col : row + i];
    for (let i = 0; i < n;) { const m = below(i); let j = i; while (j < n && below(j) === m) j++; if (m) { g.fillStyle = m <= LOOSE ? '#3b3f47' : m === GLASS ? 'rgba(95,208,184,.17)' : 'rgba(95,208,184,.09)'; g.fillRect(i * k, y0 - 12, (j - i) * k, y1 - y0 + 12); } i = j; }
    const step = [1, 2, 5].map(q => q * nicer(top / 5)).find(q => top / q <= 4.01) || top / 2, tag = { size: 13, weight: 500, color: INK.soft, halo: HALO }; for (let v = 0; v <= top * 1.0001; v += step) stroke(g, v ? INK.rule : INK.zero, v ? 1 : 1.5, [[0, Y(v)], [w, Y(v)]]);
    if (!shut && kept?.curve && kept.up === up && kept.key !== same()) stroke(g, '#8b8f99', 1.6, kept.curve.map(([v], i) => [i * k, Y(Math.min(v, 1.05 * top))]), [5, 4]);
    if (!shut) { const E = r.E[up ? 1 : 0], x = (up ? s.py : s.px) * k, y = Y(r.Vp), slope = -E * mm() * 1e-3 / k / top * (y1 - y0), q = Math.hypot(1, slope), L = 34 / q; stroke(g, INK.white, 2.6, curve.map(([v], i) => [i * k, Y(v)])); stroke(g, 'rgba(244,244,244,.45)', 1, [[x, 0], [x, h]], [2, 5]); stroke(g, AMBER, 3.4, [[x - L, y + slope * L], [x + L, y - slope * L]]); dot(g, x, y, 5, INK.white);
      const text = `slope along this line: ${field(Math.abs(E))} V/m`, wide = 7.1 * text.length, left = x + wide + 16 > w, low = y < 44, at = left ? Math.max(wide + 46, x - 13) : x + 13; say(g, text, at, low ? y + 24 + (slope > 0 === left ? 0 : 6) : y - 12, { size: 14, weight: 700, align: left ? 'right' : 'left', color: AMBER, halo: HALO }); }
    for (let v = 0; v <= top * 1.0001; v += step) say(g, v ? p3(v) + ' V' : '0', 5, Y(v) + (v > 0.9 * top ? 12 : v ? 4 : -3), v ? tag : { ...tag, color: INK.zero }); if (up && !shut) { const plate = 130 * k; say(g, 'the plate', (plate + w) / 2, y0 + 8, { ...tag, align: 'center' }); if ((130 - 50 * s.h - 5 * s.r) * k > 170) say(g, 'top of the picture', 48, y0, tag); }
    if (shut) say(g, bad || !hidden() ? 'no voltage' : 'First your prediction', w / 2, h / 2 + 5, { size: 15, align: 'center', color: INK.soft, halo: HALO });
  }

  // ---------- The equations, with their numbers and the lab's readings
  let list_ = [], told = ''; const near = (value, scale = Math.abs(value)) => ({ value, scale: scale * TICK / 0.002 }), Vm = v => `${p3(v)}\\;\\text{V/m}`, C_ = '\\textcolor{#1d57b0}{C\'}', E_ = "\\textcolor{#9a5b00}{E}", num = v => p3(v).replace('−', '-');
  const slab = () => s.shape === 'plates' && s.put !== 'none' ? s.push : 0, er = () => s.put === 'metal' ? Infinity : ER[KIND[s.put]];
  function equations() {
    const list = [], add = (name, num_, lines, star, main = star) => list.push({ name, num: num_, star, main, line: star, tag: '', lines }), dash = (wait = ' ') => ({ wait, skip: true }); if (bad || empty()) return list;
    const C = r.C, V = r.V, m = mm() * 1e-3, volts = `${num(V)}\\;\\text{V}`;
    if (!even()) {
      add('Charge for each volt', '16.1', [{ tex: [`${C_}=\\frac{Q'}{V}`, `=\\frac{${num(r.Q * 1e9)}\\;\\text{nC/m}}{${volts}}`], value: r.Q / V, unit: 'cap', how: 'the same, counted on the minus side', read: () => r.back / r.V }], true);
      if (s.shape === 'plates') { const f = slab(), e = er(), t = s.t, d = s.d, way = f ? d - t + t / e : d, beside = EPS0 * 5 * (f / 100 / way + (1 - f / 100) / d); add(f ? 'Plates with a slab' : 'Two flat plates', '16.2', f && f < 100 ? [{ tex: [`${C_}\\approx\\frac{\\varepsilon_0L_1}{d-t${s.put === 'metal' ? '' : '+t/\\varepsilon_r'}}+\\frac{\\varepsilon_0L_2}{d}`], value: beside, unit: 'cap', how: `with ${n_(f / 20, 2)} cm of slab, and ${n_(5 - f / 20, 2)} cm without, side by side. The lab has ${plain(100 * Math.abs(C / beside - 1), 1)}% ${C > beside ? 'more' : 'less'}: the field bends at the end of the slab`, read: () => dash(unit.cap(C)) }]
        : [{ tex: f ? s.put === 'metal' ? [`${C_}=\\frac{\\varepsilon_0L}{d-t}`, `=\\frac{8.85\\;\\text{pF/m}\\times5}{${n_(d)}-${n_(t)}}`] : [`${C_}=\\frac{\\varepsilon_0L}{d-t+t/\\varepsilon_r}`, `=\\frac{8.85\\;\\text{pF/m}\\times5}{${n_(d)}-${n_(t)}+${n_(t)}/${n_(e, 2)}}`] : [`${C_}=\\varepsilon_0\\frac{L}{d}`, `=8.85\\;\\text{pF/m}\\times\\frac{5\\;\\text{cm}}{${n_(d)}\\;\\text{cm}}`], ...near(EPS0 * 5 / way), unit: 'cap', how: 'the C′ from above. L is the height of the piece that you see', read: () => r.C }], true); }
      if (s.shape === 'real') { const ideal = EPS0 * s.L / s.d; add('Two flat plates', '16.2', [{ tex: [`${C_}\\approx\\varepsilon_0\\frac{L}{d}`, `=8.85\\;\\text{pF/m}\\times\\frac{${n_(s.L)}\\;\\text{cm}}{${n_(s.d)}\\;\\text{cm}}`], value: ideal, unit: 'cap', how: `the lab has ${plain(100 * (C / ideal - 1), 0)}% more: the edges, where the field bulges out`, read: () => dash(unit.cap(C)) }], true); }
      if (s.shape === 'cable') { const e = s.fill === 'air' ? 1 : ER[KIND[s.fill]]; add('A cable', '16.2', [{ tex: [`${C_}=\\frac{2\\pi\\varepsilon}{\\ln(b/a)}`, `=\\frac{2\\pi\\times${n_(e, 2)}\\times8.85\\;\\text{pF/m}}{\\ln(${n_(s.b)}/${n_(s.a)})}`], ...near(TAU * e * EPS0 / Math.log(s.b / s.a)), unit: 'cap', how: 'the C′ from above', read: () => r.C }], true); }
      if (s.shape === 'wires') add('Two round wires', '', [{ tex: [`${C_}=\\frac{\\pi\\varepsilon_0}{\\cosh^{-1}\\frac{D}{2a}}`, `=\\frac{\\pi\\times8.85\\;\\text{pF/m}}{\\cosh^{-1}\\frac{${n_(10 * s.D)}}{2\\times${n_(s.r)}}}`], ...near(Math.PI * EPS0 / Math.acosh(5 * s.D / s.r)), unit: 'cap', how: 'the C′ from above', read: () => r.C }], true);
      if (s.shape === 'mirror') add('A round wire above a plate', '', [{ tex: [`${C_}=\\frac{2\\pi\\varepsilon_0}{\\cosh^{-1}\\frac{h}{a}}`, `=\\frac{2\\pi\\times8.85\\;\\text{pF/m}}{\\cosh^{-1}\\frac{${n_(10 * s.h)}}{${n_(s.r)}}}`], ...near(TAU * EPS0 / Math.acosh(10 * s.h / s.r)), unit: 'cap', how: 'the C′ from above', read: () => r.C }], true);
      add('The energy is in the field', '16.4', [{ tex: [`W'=\\tfrac12${C_}V^2`, `=\\tfrac12\\times${num(C * 1e12)}\\;\\text{pF/m}\\times(${volts})^2`], value: 0.5 * C * V * V, unit: 'energy', how: '½εE², added up over all the squares', read: () => r.W }], true, !slab());
      if (s.shape === 'plates' && (!slab() || slab() === 100)) { const f = slab(), e0 = r.Q / (EPS0 * 0.05), e = er(), in_ = () => { const p = R.at(CX, CY); return Math.hypot(...p.E) * r.e; }, gap = () => { const p = R.at(CX - 10 * (s.d + (f ? s.t : 0)), CY); return Math.hypot(...p.E) * r.e; }; add('The field at the metal', '15.5', [{ tex: [`${E_}=\\frac{\\rho_s}{\\varepsilon_0}`, `=\\frac{${num(r.Q / 0.05 * 1e9)}\\;\\text{nC/m}^2}{8.85\\;\\text{pF/m}}`], ...near(e0), unit: 'field', how: f ? 'E halfway between the plate and the slab' : 'E, a quarter of the way across', read: gap }], false, true);
        if (f) { add(s.put === 'metal' ? 'Inside the metal' : 'Through the surface, D matches', s.put === 'metal' ? '15.5' : '15.4', [s.put === 'metal' ? { tex: [`${E_}=0`], value: 0, unit: 'field', how: 'E in the middle of the slab', read: in_ } : { tex: [`${E_}_2=\\frac{${E_}_1}{\\varepsilon_r}`, `=\\frac{${Vm(e0)}}{${n_(e, 2)}}`], ...near(e0 / e), unit: 'field', how: 'E in the middle of the slab', read: in_ }], false, true); add('Add up the steps', '', [{ tex: [s.put === 'metal' ? `V=${E_}\\,(d-t)` : `V=${E_}_1(d-t)+${E_}_2\\,t`], ...near(e0 * (s.d - s.t + s.t / e) / 100), unit: 'volts', how: 'V between the plates', read: () => r.V }], false, true); } }
    } else {
      const E0 = V / 0.07, at = (x, y) => Math.hypot(...R.at(x, y).E) * r.e, R_ = s.R * 4, front = () => { let q = 0; const p = geo.metal.find(q => q.id === LOOSE); for (const { cells, dirs } of p.loops) cells.forEach((k, j) => { if (k % F.X - F.rim >= CX) q += R.flux(k, dirs[j]); }); return q / (2 * R_) * r.e; };
      add('The even field', '14.1', [{ tex: [`${E_}_0=\\frac{V}{d}`, `=\\frac{${volts}}{7\\;\\text{cm}}`], ...near(E0), unit: 'field', how: s.obj === 'none' ? 'E in the middle' : 'before anything was put into it', read: () => s.obj === 'none' ? at(CX, CY) : dash(' ') }], true);
      const close = s.R <= 5, far = 'the plates are too near the rod for this formula'; if (s.obj === 'rod') add('In front of a metal rod', '15.5', [{ tex: [`${E_}=\\frac{\\rho_s}{\\varepsilon_0}=2${E_}_0`], ...near(2 * E0, 3.4 * E0), unit: 'field', how: close ? 'from the charge on its right side: ρₛ, seen from the front. Within 2.5%' : far, read: () => close ? front() : dash(unit.field(front())) }, { tex: [`${E_}=0\\;\\text{ inside}`], value: 0, unit: 'field', how: 'E in its middle', read: () => at(CX, CY) }], true);
      if (s.obj === 'ball') add('Inside a glass rod', '15.4', [{ tex: [`${E_}=\\frac{2}{\\varepsilon_r+1}${E_}_0`, `=\\tfrac13\\times${Vm(E0)}`], ...near(E0 / 3, E0 / 3 * 1.6), unit: 'field', how: close ? 'E in its middle, within 2.5%' : far, read: () => close ? at(CX, CY) : dash(unit.field(at(CX, CY))) }], true);
      if (s.obj === 'slab') { // the two parts of E, along the surface and through it, averaged over a stretch of the surface, just outside and just inside
        const n = across(), part = (side, way) => { let sum = 0; for (let e = -20; e <= 20; e++) { const u = -30 + 4.5 * side, p = R.at(CX + u * n[0] - e * n[1], CY + u * n[1] + e * n[0]).E; sum += way ? p[0] * n[0] + p[1] * n[1] : p[1] * n[0] - p[0] * n[1]; } return Math.abs(sum / 41) * r.e; }, along = [part(-1, 0), part(1, 0)], through = [part(-1, 1), part(1, 1)], sub = (e, q, v) => `${E_}_{${e}\\rm ${q}}${v === undefined ? '' : '=' + Vm(v)}`;
        add('At the surface of the glass', '15.4', [{ tex: [`${sub(2, 't')}=${sub(1, 't')}`], ...near(along[0], 0.85 * E0), unit: 'field', how: 'along the surface, E matches: in the air, and just inside the glass', read: () => along[1] }, { tex: [`${sub(2, 'n')}=\\frac{${sub(1, 'n')}}{\\varepsilon_r}`, `=\\frac{${Vm(through[0])}}{5}`], ...near(through[0] / 5, 0.85 * E0), unit: 'field', how: 'through the surface, D matches: so E is five times smaller in the glass', read: () => through[1] }], true); }
      if (s.obj === 'box') add(s.door ? 'A box with an open door' : 'Inside a closed metal box', '15.5', [{ tex: s.door ? [`${E_}=\\;?`] : [`${E_}=0`], ...s.door ? { text: ' ' } : { value: 0, scale: 5 * E0 }, unit: 'field', how: 'E in its middle', read: () => s.door ? dash(unit.field(at(CX, CY))) : at(CX, CY) < 2e-3 * E0 ? 0 : at(CX, CY) }], true);
    }
    const walk = lines.filter(l => l.end === MINUS && l.id === PLUS && l.path.every(p => p[0] > -20 && p[0] < NX + 20 && p[1] > -20 && p[1] < NY + 20)); if (walk.length) add('Walk along a field line', '14.1', [{ tex: [`V=-\\int_-^+${E_}\\cdot d\\ell`], ...near(V, 2 * V), unit: 'volts', how: 'E times each small step, added up along each field line in the picture. This is the average, within 3%', read: () => { let sum = 0; for (const { path } of walk) for (let j = 1; j < path.length; j++) { const a = path[j - 1], b = path[j], p = R.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); if (!p.piece) sum += p.E[0] * (b[0] - a[0]) + p.E[1] * (b[1] - a[1]); } return sum * r.V / walk.length; } }]);
    if (!R.at(s.px, s.py).piece) { const e = r.eps, D = e * EPS0 * r.size, P = (e - 1) * EPS0 * r.size; add('What D is made of', '15.3', [{ tex: [`D=\\varepsilon_0${E_}+P`, `=${num(EPS0 * r.size * 1e9)}+${num(P * 1e9)}`], text: p3(D * 1e9) + ' nC/m²', how: `both parts in nC/m². The first is ε₀ times the E at the ring, and P is ${e > 1 ? `${n_(e - 1, 2)} times as much in ${WORD[r.stuff]}` : 'zero in air'}`, read: () => dash(' ') }]); add('Energy at the ring', '16.4', [{ tex: [`w=\\tfrac12\\varepsilon ${E_}^2`], text: p3(0.5 * D * r.size * 1e9) + ' nJ/m³', how: 'for each cubic metre of field like this', read: () => dash(' ') }]); }
    return list;
  }
  const TITLE = { own: 'Your own drawing', plates: 'Large plates', real: 'Real plates', cable: 'A cable', wires: 'Two wires', mirror: 'A wire above a plate', even: 'An even field' };
  function writeEquations() {
    if (!R) return; const every = equations(), open = $('rest').open, z = { V: 1 }; list_ = listEquations($('equations'), every.filter(e => e.main), true); if (open) list_ = [...list_, ...listEquations($('others'), every.filter(e => !e.main), true)]; const all = compare(list_, z, true, 1) || list_.every(l => /ok|none/.test(l.eChip.className));
    const agree = 'The dark boxes are the lab’s own readings, and they agree with the equations.', html = hidden() ? '<b>First your prediction.</b> Then the equations appear here, with your numbers.' : bad ? '<b>No capacitor yet.</b> It takes two pieces of metal that don’t touch: one for plus, and one for minus.' : empty() ? '<b>No charge, no voltage.</b> But the capacitance is still there, because it only depends on the shape and the material.'
      : `<b>${TITLE[s.shape]}${s.off ? ', unplugged' : ''}.</b> ${!all ? 'The dark boxes are the lab’s own readings.' : own() ? 'There’s no finished formula for a shape like this. But these two always hold.' : s.shape === 'real' ? 'The flat formula misses the edges. The other two hold for any shape.' : s.shape === 'plates' ? slab() && slab() < 100 ? 'With the slab only part of the way in, the formula is only an estimate. The others always hold.' : `${agree} One square metre of these plates is 20 such pieces: 20 × ${p3(r.C * 1e12)} = ${p3(20 * Number((r.C * 1e12).toPrecision(3)))} pF.` : agree}`; if (told !== html) { told = html; $('verdict').innerHTML = html; }
  }

  // ---------- The address holds the settings, and the drawing too. A row of squares is written like this: as often as the row above
  // comes again, or how far every border in it moves (M is not at all), or all of it, as lengths.
  function pack(m) {
    let out = '', old = null, again = 0; const flush = () => { if (again) out += again.toString(36) + '-'; again = 0; };
    for (let j = 0; j < NY; j++) { const val = [], end = []; for (let i = 0; i < NX;) { const v = m[j * NX + i]; while (i < NX && m[j * NX + i] === v) i++; val.push(v); end.push(i); }
      if (old && old.val.join() === val.join() && end.every((e, q) => Math.abs(e - old.end[q]) <= 12)) { if (end.every((e, q) => e === old.end[q])) again++; else { flush(); out += end.slice(0, -1).map((e, q) => String.fromCharCode(77 + e - old.end[q])).join(''); } } else { flush(); out += '_' + val.map((v, q) => v + (end[q] - (q ? end[q - 1] : 0)).toString(36)).join('.') + '_'; } old = { val, end }; }
    flush(); return out;
  }
  function unpack(t) {
    const m = new Uint8Array(NX * NY); let j = 0, val = [], end = []; const row = () => { if (j >= NY) return; let i = 0; val.forEach((v, q) => { for (; i < Math.min(NX, end[q]); i++) m[j * NX + i] = v; }); j++; };
    for (let q = 0; q < t.length && j < NY;) { const c = t[q]; if (c === '_') { const e = t.indexOf('_', q + 1); if (e < 0) return null; let sum = 0; val = []; end = []; for (const p of t.slice(q + 1, e).split('.')) { const v = +p[0], n = parseInt(p.slice(1), 36); if (!(v >= 0 && v <= 5 && n > 0)) return null; val.push(v); end.push(sum += n); } if (sum !== NX) return null; q = e + 1; row(); } else if (c >= 'A' && c <= 'Y') { if (!end.length || q + end.length - 1 > t.length) return null; for (let a = 0; a < end.length - 1; a++) end[a] += t.charCodeAt(q + a) - 77; q += end.length - 1; row(); } else { const e = t.indexOf('-', q), n = e < 0 ? NaN : parseInt(t.slice(q, e), 36); if (!(n > 0)) return null; for (let a = 0; a < n; a++) row(); q = e + 1; } }
    return j === NY ? m : null;
  }
  function remember() { try { const x = {}, base = SHAPES[s.shape]; if (s.shape !== 'own') x.shape = s.shape; for (const key of [...new Set([...knobs(), 'V'])]) if (s[key] !== (key === 'V' ? base.V : start[key])) x[key] = plain(s[key], 3); if (s.shape === 'plates' && s.put !== 'none') x.put = s.put; if (s.shape === 'cable' && s.fill !== 'plastic') x.fill = s.fill; if (even() && s.obj !== 'none') x.obj = s.obj; if (s.off) x.Q = s.Q; if (s.goal) x.goal = s.goal; if (Math.round(s.px) !== base.at[0]) x.px = Math.round(s.px); if (Math.round(s.py) !== base.at[1]) x.py = Math.round(s.py);
    if (own() && version) { const t = pack(ink); if (t.length < 7000) x.ink = t; if (sort.mm !== 1) x.mm = sort.mm; if (sort.edge !== 'open') x.edge = sort.edge; } const u = new URLSearchParams(x).toString(); history.replaceState(null, '', u ? '?' + u : location.pathname); } catch { /* not allowed in some frames */ } }
  function recall() {
    const u = new URLSearchParams(location.search); if (SHAPES[u.get('shape')]) s.shape = u.get('shape'); const base = SHAPES[s.shape]; s.V = base.V; [s.px, s.py] = base.at; for (const [key, list] of [['put', ['metal', 'glass', 'plastic']], ['fill', ['air', 'glass']], ['obj', ['rod', 'ball', 'slab', 'box']]]) if (list.includes(u.get(key))) s[key] = u.get(key);
    for (const key in KNOB) if (u.has(key)) { const v = number(u.get(key)); if (!Number.isNaN(v)) s[key] = cap(v, KNOB[key][0], KNOB[key][1]); } for (const key of ['t', 'a', 'r']) set(key, s[key]); for (const [key, hi] of [['px', NX], ['py', NY]]) if (u.has(key)) { const v = number(u.get(key)); if (!Number.isNaN(v)) s[key] = cap(v, 0, hi); } if (number(u.get('Q') || '') >= 0) { s.off = true; s.Q = number(u.get('Q')); } if (number(u.get('goal') || '') > 0) s.goal = cap(number(u.get('goal')), 5, 500);
    if (own() && u.has('ink')) { const m = unpack(u.get('ink')); if (m) { ink = m; version = 1; moved = true; } if (number(u.get('mm') || '') > 0) sort.mm = cap(number(u.get('mm')), 0.01, 10); if (['on', 'wall'].includes(u.get('edge'))) sort.edge = u.get('edge'); }
  }

  // ---------- Events
  function choose(shape, more = {}) { // a new drawing, with its own battery
    anim = null; news = null; dropped = null; const base = SHAPES[shape], old = SHAPES[s.shape]; if (!cover || base.V !== old.V || base.mm !== old.mm) scale = null; Object.assign(s, { shape, V: base.V, px: base.at[0], py: base.at[1], off: false, Q: null }, more); $('tools').open = shape === 'own'; $('at-ring').open = shape === 'even'; if (shape !== 'own') tool = 'hand'; keepNext = !cover; change();
  }
  // Before the student changes a drawing: the readings of this moment are the ones to compare with, and Undo can bring all of it back.
  // The first stroke turns a shape into the student's own drawing. The one they had before stays in the list, too
  function begin(moving) {
    if (R && F.ready && !cover && !bad) keep(); if (!moving) book = null; news = null; undo.push({ ink, sort, s: { ...s } }); if (undo.length > 40) undo.shift(); ink = ink.slice(); moved = true;
    if (!own()) { ink = cast(kind().ink()); sort = { mm: mm(), edge: kind().edge }; s.shape = 'own'; version++; $('tools').open = true; }
  }
  function back() { const u = own() && undo.pop(); if (!u) return; const { px, py, goal } = s; if (u.s.shape !== s.shape || u.sort.mm !== sort.mm) scale = null; ink = u.ink; sort = u.sort; Object.assign(s, u.s, { px, py, goal }); version++; news = null; dropped = null; keepNext = !cover; change(); }
  function clear() { begin(); ink = new Uint8Array(NX * NY); sort = { mm: 1, edge: 'open' }; Object.assign(s, { V: SHAPES.own.V, off: false, Q: null }); version++; dropped = null; scale = null; kept = null; if (tool === 'hand') tool = 'plus'; change(); }
  const plug = on => { if (!on === s.off) return; if (on) news = { Q: s.Q }; else news = null; s.off = !on; s.Q = null; change(); };
  // Glass and plastic only fill empty squares. Metal may take the place of glass
  function paint(a, b) { const v = TOOLS[tool], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / Math.max(1, brush / 2))), R_ = brush; for (let q = 0; q <= n; q++) { const x = a[0] + (b[0] - a[0]) * q / n, y = a[1] + (b[1] - a[1]) * q / n; for (let j = Math.max(0, Math.floor(y - R_)); j < Math.min(NY, y + R_); j++) for (let i = Math.max(0, Math.floor(x - R_)); i < Math.min(NX, x + R_); i++) if (disc(i + 0.5, j + 0.5, x, y, R_) && (v <= LOOSE || !ink[j * NX + i])) ink[j * NX + i] = v; } version++; change(); }
  // The piece at a place: all squares of the same kind that hang together. The piece that was dropped last stays a piece of its own,
  // even if it lies on another one, until something else is changed
  let dropped = null; const around8 = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
  function lift(x, y) {
    const i0 = Math.floor(x), j0 = Math.floor(y); let k0 = -1, near_ = 1e9; for (let j = Math.max(0, j0 - 6); j <= Math.min(NY - 1, j0 + 6); j++) for (let i = Math.max(0, i0 - 6); i <= Math.min(NX - 1, i0 + 6); i++) { const d = Math.hypot(i - i0, j - j0); if (ink[j * NX + i] && d < near_ && d < 6.5) { near_ = d; k0 = j * NX + i; } } if (k0 < 0) return null;
    let cells, under; if (dropped?.version === version && dropped.at.has(k0)) ({ cells, under } = dropped);
    else { const seen_ = new Uint8Array(NX * NY), todo = [k0]; cells = []; seen_[k0] = 1; while (todo.length) { const k = todo.pop(), i = k % NX, j = (k - i) / NX; cells.push([i, j, ink[k]]); for (const [a, b] of around8) { const n = k + a + b * NX; if (i + a < 0 || i + a >= NX || j + b < 0 || j + b >= NY || seen_[n] || ink[n] !== ink[k0]) continue; seen_[n] = 1; todo.push(n); } } under = ink.slice(); for (const [i, j] of cells) under[j * NX + i] = AIR; }
    let a0 = NX, a1 = 0, b0 = NY, b1 = 0; for (const [i, j] of cells) { a0 = Math.min(a0, i); a1 = Math.max(a1, i); b0 = Math.min(b0, j); b1 = Math.max(b1, j); } return { cells, under, from: [x, y], dx: 0, dy: 0, room: [-a0, NX - 1 - a1, -b0, NY - 1 - b1] };
  }
  function carry(p, dx, dy) { // nothing below it gets lost while it's in the hand
    dx = cap(Math.round(dx), p.room[0], p.room[1]); dy = cap(Math.round(dy), p.room[2], p.room[3]); if (dx === p.dx && dy === p.dy) return; p.dx = dx; p.dy = dy; ink = p.under.slice(); const at = new Set(); for (const [i, j, v] of p.cells) { const k = (j + dy) * NX + i + dx, u = ink[k]; if (u === AIR || v <= LOOSE && u > LOOSE) ink[k] = v; if (ink[k] === v) at.add(k); }
    version++; dropped = { version, at, under: p.under, cells: p.cells.map(([i, j, v]) => [i + dx, j + dy, v]) }; change();
  }
  const probeAt = (x, y) => { s.px = cap(x, 0, NX); s.py = cap(y, 0, NY); if (R && F.ready) { look(); refresh(); } else refresh(); };

  function wire(key) {
    const box = $(key), bar = $(key + '-r'), turn = v => { if (key === 'V' && s.off) return; anim = null; set(key, v); change(); };
    bar.addEventListener('input', () => { held = 'bar'; turn(+bar.value); }); bar.addEventListener('change', () => { held = null; change(); }); box.addEventListener('focus', () => box.select()); box.addEventListener('keydown', e => { if (e.key === 'Enter') box.blur(); }); box.addEventListener('change', () => { const v = number(box.value); box.blur(); if (!Number.isNaN(v)) turn(v); else showSettings(); });
  }
  for (const key in KNOB) wire(key);
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
    if (d.shape) { // in the task with the mirror, the plate comes in halfway between the wires, where half of the voltage is
      const half_ = swap === d.shape && s.shape === 'wires' && !s.off ? { h: cap(s.D / 2, ...KNOB.h.slice(0, 2)), V: s.V / 2, py: 128.5 } : {}, V = s.V; choose(d.shape, { ...d.shape === 'even' ? {} : { put: 'none' }, ...half_ }); if (half_.V) news = { key: same(), text: `Halfway between the wires, it was at ${volt(V / 2)} V. So the battery between the wire and the plate has ${volt(V / 2)} V now, instead of ${volt(V)} V.` }; }
    if (d.put && d.put !== s.put) { const from = s.put; s.put = d.put; if (d.put !== 'none') set('t', s.t); if (from === 'none' && !still.matches) { s.push = 0; anim = { key: 'push', to: 100, speed: 125 }; } else s.push = 100; change(); }
    if (d.fill) { s.fill = d.fill; change(); } if (d.obj) { s.obj = d.obj; if (d.obj === 'rod' || d.obj === 'ball') s.R = start.R; change(); }
    if (d.plug) plug(d.plug === 'on'); if (d.tool) { tool = d.tool; $('tools').open = true; showSettings(); refresh(); } if (d.brush) { brush = +d.brush; showSettings(); }
    if (d.key) { show[d.key] = !show[d.key]; if (d.key === 'glow' && show.glow && scale) scale.w = 0; if (R) look(); refresh(); }
    if (d.cable) { const f = d.cable === 'half' ? 0.5 : 2; if (roomFor(d.cable)) { s.a = Number((s.a * f).toFixed(3)); s.b = Number((s.b * f).toFixed(3)); change(); } }
  });
  $('undo').addEventListener('click', back); $('clear').addEventListener('click', clear);
  $('recall').addEventListener('click', keep); $('rest').addEventListener('toggle', writeEquations); $('aim-new').addEventListener('click', () => { let g = s.goal; while (g === s.goal) g = [15, 20, 30, 40, 50, 60, 80, 100, 120, 150][Math.floor(10 * Math.random())]; s.goal = g; showGoal(); $('tools').open = true; change(); });
  { // The picture: draw with a tool, drag a piece, a knob or the probe. A finger that lands on nothing scrolls the page
    const c = $('field'); let from = null; const spot = e => { const b = c.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * NX, (e.clientY - b.top) / b.height * NY]; }, onRing = p => !cover && Math.hypot(p[0] - s.px, p[1] - s.py) * (view?.k || 2) < 17, grab = p => own() ? null : kind().grab(...p);
    const hold = (piece, dx, dy) => { if (piece.fresh) { if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return; piece.fresh = false; begin(true); } carry(piece, dx, dy); };       // a click alone changes nothing
    const down = (p, touch) => { if (tool !== 'hand') { begin(); from = p; scan = p; paint(p, p); return 'paint'; } if (onRing(p)) return 'ring'; if (own()) { const piece = lift(...p); if (piece) { from = piece; piece.fresh = true; return 'piece'; } } const g = grab(p); if (g) { const key = Object.keys(g)[0]; from = { key, f: g[key], p, v: s[key] }; return 'knob'; } if (touch || cover === 'all') return null; probeAt(...p); return 'ring'; };
    const move = p => { if (held === 'paint') { paint(from, p); from = scan = p; } else if (held === 'ring') probeAt(...p); else if (held === 'piece') hold(from, p[0] - from.from[0], p[1] - from.from[1]); else if (held === 'knob') { const v = from.v + from.f(p) - from.f(from.p), old = s[from.key]; anim = null; set(from.key, v); if (s[from.key] !== old) change(); } };
    c.addEventListener('pointerdown', e => { if (e.button) return; const p = spot(e); held = down(p, e.pointerType === 'touch'); if (held) c.setPointerCapture(e.pointerId); });
    c.addEventListener('pointermove', e => { const p = spot(e); if (held && held !== 'bar') { move(p); return; } if (e.pointerType === 'touch') return; scan = p; if (tool !== 'hand') { refresh(); return; } c.style.cursor = onRing(p) || own() && lift(...p) || grab(p) ? 'grab' : 'crosshair'; });
    for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, e => { const was_ = held; held = null; if (was_) change(); else if (n === 'pointerup' && e.pointerType === 'touch') { probeAt(...spot(e)); } });
    c.addEventListener('pointerleave', () => { if (!held) { scan = null; refresh(); } });
    c.addEventListener('touchstart', e => { if (e.touches.length > 1) return; const p = spot(e.touches[0]); if (tool !== 'hand' || onRing(p) || own() && lift(...p) || grab(p)) e.preventDefault(); }, { passive: false });
    let lifted = null; c.addEventListener('keydown', e => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], q = e.shiftKey ? 1 : 4; if (k) { e.preventDefault(); if (lifted) { hold(lifted, lifted.dx + k[0] * q, lifted.dy + k[1] * q); } s.px = cap(s.px + k[0] * q, 0, NX); s.py = cap(s.py + k[1] * q, 0, NY); scan = [s.px, s.py]; if (!lifted) probeAt(s.px, s.py); } else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (tool !== 'hand') { begin(); paint([s.px, s.py], [s.px, s.py]); } else if (lifted) lifted = null; else if (own()) { lifted = lift(s.px, s.py); if (lifted) lifted.fresh = true; } } else if (e.key === 'z' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); back(); } }); c.addEventListener('blur', () => { lifted = null; });
  }
  { // Press on the graph, or drag along it: the probe follows
    const c = $('graph'); let on = false; const go = e => { const b = c.getBoundingClientRect(), f = (e.clientX - b.left) / b.width; if (upright()) probeAt(s.px, f * NY); else probeAt(f * NX, s.py); }; c.addEventListener('pointerdown', e => { if (hidden()) return; on = true; c.setPointerCapture(e.pointerId); if (e.pointerType !== 'touch') go(e); }); c.addEventListener('pointermove', e => { if (on) go(e); }); for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, e => { if (on && n === 'pointerup') { go(e); change(); } on = false; });
  }
  const uncover = () => { if (!cover) return; cover = null; if (R) look(); writeEquations(); refresh(); };
  taskBar(({ task, to }, byGuess) => {
    const { shape, cover: hide = 'change', keys = 'lines,marks,volts', ink: sketch, half: other = null, ring = false, ...rest } = JSON.parse(task), guessed = byGuess || $('task-guess').querySelector('[aria-pressed=true]') || !$('task-a').hidden; before = { ...s }; cover = null; anim = null; for (const k in show) show[k] = keys.split(',').includes(k);
    Object.assign(s, { d: 3, t: 1, push: 100, L: 12, a: 0.5, b: 1.76, r: 1, D: 2, h: 1, R: 5, tilt: 35, door: 0, put: 'none', fill: 'plastic', obj: 'none', goal: null }); if (sketch) { if (version) undo.push({ ink, sort, s: before }); ink = cast(SKETCH[sketch]); sort = { mm: 1, edge: 'open' }; version++; moved = true; } tool = 'hand'; swap = other; choose(shape, rest); if (ring) $('at-ring').open = true; was = same(); if (!guessed) cover = hide; keepNext = true; showGoal(); showSettings();
    if (!byGuess) $(matchMedia('(max-width: 680px)').matches ? 'field' : to || 'bench').scrollIntoView();
  });
  const SKETCH = { plates: (x, y) => half(x) > 10 && half(x) < 18 && Math.abs(y - CY) < 40 ? x < CX ? PLUS : MINUS : AIR };
  $('task-guess').addEventListener('click', e => { if (e.target.closest('button')) uncover(); }); $('task-check').addEventListener('click', uncover); $('unveil').addEventListener('click', uncover);

  // ---------- Start
  texOnPage(); recall(); $('tools').open = own(); $('at-ring').open = even(); showGoal(); change();
  const resized = new ResizeObserver(list => { for (const e of list) boxes.set(e.target, { w: e.contentRect.width, h: e.contentRect.height }); fit(list_); refresh(); }); for (const id of ['field', 'graph']) resized.observe($(id));
  document.fonts?.ready.then(() => fit(list_)); document.fonts?.load('italic 17px KaTeX_Math').then(refresh, () => {});
}
