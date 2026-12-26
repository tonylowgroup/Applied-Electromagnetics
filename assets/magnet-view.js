// Lab 7, the picture: steady currents, the lines of their magnetic field H, and the way once around them, in 3D. What they are
// drawn with is in space-view.js. Lengths are in m. The kinds of parts are the ones of magnet-engine.js.
const MagnetView = (() => {
  const M = MagnetEngine, D = SpaceView, { TAU, TURN, X, Y, WHITE, GREY, TEAL, PINK, toward, mean, seg, face, path, circle, nice } = D;
  const COPPER = [201, 139, 91], LOOP = [178, 150, 255], clamp = (v, a, b) => Math.min(b, Math.max(a, v)), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const live = parts => parts.filter(p => p.I), straight = parts => ['piece', 'wire', 'rod', 'tube', 'donut'].includes(parts[0].kind);      // the lines of these run level, around a wire or in a ring coil

  // ---------- Two more kinds of items
  // Which way a current runs: an arrowhead on the wire. Seen end-on it's a circle, with a dot for "towards you" and a cross for "away".
  // `mid` is one of many on a straight wire and isn't drawn end-on, and `tip` sits at its end and is only drawn end-on. On a narrow
  // `turn` of a coil, the circle comes earlier.
  D.kinds.flow = (g, q, cam) => {
    if (q.level !== undefined && Math.abs(cam.n[2]) > 0.75 && q.level !== Math.sign(cam.n[2])) return;                 // of many turns one above the other, only the nearest
    const [x, y, k, t] = cam.at(q.c), eye = cam.n.map((v, j) => v * 4.6 * cam.B - q.c[j]), front = dot(q.way, eye) / Math.hypot(...eye), r = q.size * k, light = (q.light || 1) * (0.5 + 0.5 * clamp(cam.near(t), 0, 1)), white = toward(WHITE, light);
    if (Math.abs(front) > (q.turn ? 0.74 : 0.93)) {
      if (q.mid || q.tip && t < 0) return; g.fillStyle = '#191a1d'; g.strokeStyle = white; g.lineWidth = r * 0.22; g.beginPath(); g.arc(x, y, r * 0.98, 0, 7); g.fill(); g.stroke();
      if (front > 0) { g.fillStyle = white; g.beginPath(); g.arc(x, y, r * 0.34, 0, 7); g.fill(); } else { const e = r * 0.52; g.lineWidth = r * 0.26; g.beginPath(); g.moveTo(x - e, y - e); g.lineTo(x + e, y + e); g.moveTo(x - e, y + e); g.lineTo(x + e, y - e); g.stroke(); }
      return;
    }
    if (q.tip) return; const b = cam.at(q.c.map((v, j) => v + q.way[j] * cam.B * 0.02)), dx = b[0] - x, dy = b[1] - y, len = Math.hypot(dx, dy) || 1, f = Math.min(1, 0.35 + len / (cam.S * k * cam.B * 0.02)), ux = dx / len, uy = dy / len;
    g.fillStyle = white; g.strokeStyle = '#191a1d'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x + ux * r * f * 1.15, y + uy * r * f * 1.15); g.lineTo(x - ux * r * f * 0.75 - uy * r * 0.85, y - uy * r * f * 0.75 + ux * r * 0.85); g.lineTo(x - ux * r * f * 0.75 + uy * r * 0.85, y - uy * r * f * 0.75 - ux * r * 0.85); g.closePath(); g.stroke(); g.fill();
  };
  D.kinds.spot = (g, q, cam) => { const [x, y, k] = cam.at(q.c), r = q.size * k; g.fillStyle = '#191a1d'; g.beginPath(); g.arc(x, y, r + 2, 0, 7); g.fill(); g.fillStyle = toward(q.rgb, 1); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const flow = (c, way, size = 8, more) => ({ kind: 'flow', c, way, size, ...more });

  // ---------- The wires. At most 60 turns of a coil are drawn, and fewer where they'd touch each other in the picture
  const turnsOf = (N, long, B) => Math.max(1, Math.min(N, 60, Math.ceil(55 * long / B)));
  const around = (r, z, t) => [r * Math.cos(t), r * Math.sin(t), z];                                                  // a place on a circle around the z axis
  const onDonut = (p, turn, t) => { const r = p.a + p.b * Math.cos(t); return [r * Math.cos(turn), r * Math.sin(turn), p.b * Math.sin(t)]; };
  function body(parts, B, light = 1) { // `light` below 1 lets it step back, behind a sphere
    const out = [], end = 0.93 * B;
    parts.forEach((p, i) => {
      const s = Math.sign(p.I), up = [0, 0, s], z0 = p.z || 0;
      if (p.kind === 'piece') { const h = Math.max(p.l / 2, 0.05 * B); out.push(seg([0, 0, -h], [0, 0, h], WHITE, 6)); if (s) out.push(flow([0, 0, s * h * 0.9], up, 10, { lift: 0.02 * B })); }
      if (p.kind === 'wire') {
        const half = Math.min(p.l / 2, end), n = 28, x = p.x || 0, z = j => -half + 2 * half * j / n;
        for (let j = 0; j < n; j++) out.push(seg([x, 0, z(j)], [x, 0, z(j + 1)], WHITE, 5, p.l === Infinity ? Math.min(1, 0.25 + 3.2 * Math.min(j, n - 1 - j) / n) : 1));
        if (s) { const m = Math.max(2, Math.round(2 * half / (B / 4))); for (let j = 0; j < m; j++) out.push(flow([x, 0, -half + 2 * half * (j + 0.5) / m], up, 9, { mid: true, lift: 0.02 * B })); for (const q of [-half, half]) out.push(flow([x, 0, q], up, 11, { tip: true, lift: 0.02 * B })); }
      }
      if (p.kind === 'rod' || p.kind === 'tube') {
        const solid = p.kind === 'rod', core = solid && i === 0 && parts.length > 1, n = core ? 14 : 22,      // the inner wire of a cable is a thick wire, too
          m = 9, at = (a, b) => around(p.a, end * (2 * b / m - 1), TAU * a / n);
        for (let a = 0; a < n; a++) for (let b = 0; b < m; b++) {
          const e = 1 - 0.75 * Math.abs(2 * (b + 0.5) / m - 1) ** 3, pts = [at(a, b), at(a + 1, b), at(a + 1, b + 1), at(a, b + 1)];
          out.push(solid ? face(pts, COPPER, (core ? 0.3 : 0.2) * e, 0.1) : face(pts, [150, 158, 172], 0.12 * e, 0.09));
        }
        for (const z of [-end, end]) { out.push(...path(circle([0, 0, z], X, Y, p.a, 40), solid ? COPPER : GREY, 1.4, 0.9)); if (solid) for (let a = 0; a < n; a++) out.push(face([[0, 0, z], around(p.a, z, TAU * a / n), around(p.a, z, TAU * (a + 1) / n)], COPPER, 0.22)); }
        if (!s) return; const wide = p.a > 0.05 * B, ring = wide ? 6 : 0, r = solid ? 0.62 * p.a : p.a;
        for (const h of !wide ? [-0.65, -0.22, 0.22, 0.65] : solid ? [-0.6, 0, 0.6] : [-0.62, 0, 0.62]) { if (solid || !wide) out.push(flow([0, 0, h * end], up, 9, { mid: true, lift: 1.2 * p.a })); else for (let a = 0; a < ring; a++) out.push(flow(around(r, h * end, TAU * (a + (h ? 0.25 : 0)) / ring), up, 8, { mid: true, light: 0.85, lift: 0.01 * B })); }
        if (solid && ring) for (const h of [-0.3, 0.3]) for (let a = 0; a < 4; a++) out.push(flow(around(r, h * end, TAU * (a + 0.5) / 4), up, 7, { mid: true, light: 0.8 }));
        for (const z of [-end, end]) { if (solid || !wide) out.push(flow([0, 0, z], up, !wide ? 11 : 8, { tip: true, lift: 0.02 * B })); const k = solid ? 6 : 10; if (ring) for (let a = 0; a < k; a++) out.push(flow(around(r, z, TAU * (a + 0.5) / k), up, 8, { tip: true, lift: 0.02 * B })); }
      }
      if (p.kind === 'ring') { out.push(...path(circle([0, 0, z0], X, Y, p.a, 72), WHITE, 5)); if (s) for (let j = 0; j < 8; j++) { const t = TAU * j / 8; out.push(flow(around(p.a, z0, t), [-s * Math.sin(t), s * Math.cos(t), 0], 9, { lift: 0.01 * B })); } }
      if (p.kind === 'square') {
        const h = p.s / 2, corner = [[h, -h, 0], [h, h, 0], [-h, h, 0], [-h, -h, 0]];
        corner.forEach((a, j) => { const b = corner[(j + 1) % 4], on = f => a.map((v, k) => v + (b[k] - v) * f), way = a.map((v, k) => s * (b[k] - v) / p.s); out.push(...path(Array.from({ length: 13 }, (_, k) => on(k / 12)), WHITE, 5)); if (s) for (const f of [0.25, 0.75]) out.push(flow(on(f), way, 9, { lift: 0.01 * B })); });
      }
      if (p.kind === 'coil') {
        const N = Math.max(1, Math.round(p.n * p.l)), n = turnsOf(N, p.l, B), z = j => p.l * ((j + 0.5) / n - 0.5), marks = Math.min(n, Math.max(2, Math.round(9 * Math.min(1, p.l / B)))), k = p.a < 0.05 * B ? 18 : 30;
        for (let j = 0; j < n; j++) if (Math.abs(z(j)) < 1.02 * B) out.push(...path(circle([0, 0, z(j)], X, Y, p.a, k), WHITE, 2.3, 0.92));
        if (s && p.a > 0.03 * B) for (let j = 0; j < marks; j++) { const h = z(Math.min(n - 1, Math.floor((j + 0.5) * n / marks))); if (Math.abs(h) < B) for (let a = 0; a < 4; a++) { const t = TAU * a / 4; out.push(flow(around(p.a, h, t), [-s * Math.sin(t), s * Math.cos(t), 0], 6.5, { turn: true, lift: 0.01 * B, ...marks > 1 && { level: j ? j === marks - 1 ? 1 : 0 : -1 } })); } }
      }
      if (p.kind === 'donut') { // the current goes up at the inner side, and down at the outer one
        const n = turnsOf(p.N, TAU * p.a, B), marks = Math.min(n, p.b > 0.08 * B ? 12 : 6); for (let j = 0; j < n; j++) out.push(...path(Array.from({ length: 19 }, (_, k) => onDonut(p, TAU * j / n, TAU * k / 18)), WHITE, 2.3, 0.92));
        if (s && p.b > 0.03 * B) for (let j = 0; j < marks; j++) { const t = TAU * Math.floor(j * n / marks) / n, e = [Math.cos(t), Math.sin(t), 0]; out.push(flow(onDonut(p, t, 0), [0, 0, -s], 6.5, { turn: true, lift: 0.01 * B }), flow(onDonut(p, t, Math.PI), [0, 0, s], 6.5, { turn: true, lift: 0.01 * B }), flow(onDonut(p, t, Math.PI / 2), e.map(v => v * s), 6.5, { turn: true, lift: 0.01 * B })); }
      }
    });
    if (light < 1) for (const q of out) if (q.kind === 'face') q.alpha *= light; else q.light = (q.light || 1) * light;
    return out;
  }

  // ---------- The lines of H, each a list of places along the field. Between two neighbours there's the same share of the field,
  // so they are close together where it's strong. More current gives more lines.
  const gap = (parts, x, y, z) => Math.min(...parts.map(p => p.kind === 'rod' ? Infinity : M.gap(p, x, y, z)));
  const strong = (I, usual, n, most) => clamp(Math.round(n * Math.sqrt(Math.abs(I) / usual)), Math.ceil(n / 2), most);
  function follow(parts, at, way, done, B) { // one line, step by step, until done() says so
    const dir = p => { const H = M.field(parts, ...p), k = way / (Math.hypot(...H) || 1); return [H[0] * k, H[1] * k, H[2] * k]; }, go = (p, d, h) => [p[0] + h * d[0], p[1] + h * d[1], p[2] + h * d[2]], line = [at]; let p = at;
    for (let n = 0; n < 900; n++) {
      const h = clamp(0.22 * gap(parts, ...p), 0.0012 * B, 0.04 * B), a = dir(p), b = dir(go(p, a, h / 2)), c = dir(go(p, b, h / 2)), d = dir(go(p, c, h)), q = p.map((v, j) => v + h / 6 * (a[j] + 2 * b[j] + 2 * c[j] + d[j])); if (!(apart(p, q) > 0.2 * h)) break;
      const stop = done(q, p, line); if (stop) { if (stop.length) line.push(stop); break; } p = q; line.push(p);
    }
    return line;
  }
  function thin(line, B) { // drop places where the line is straight
    const out = [line[0]]; let last = line[0], was = null;
    for (let j = 1; j < line.length - 1; j++) { const a = line[j], b = line[j + 1], d = apart(a, last); if (d < 0.008 * B) continue; const e = b.map((v, k) => (v - a[k]) / (apart(a, b) || 1)), turn = was ? Math.acos(clamp(dot(was, e), -1, 1)) : 1; if (d > 0.1 * B || turn > 0.15) { out.push(a); last = a; was = e; } }
    out.push(line[line.length - 1]); return out;
  }
  const hoop = (r, z, s, B, from = 0) => { const n = clamp(Math.round(48 * Math.sqrt(r / B)), 16, 48); return Array.from({ length: n + 1 }, (_, j) => around(r, z, from + s * TAU * j / n)); };
  function hoops(parts, B, slice) { // around a straight current, at a few heights
    const on = live(parts), kind = on[0].kind, from = kind === 'rod' || kind === 'tube' ? 0 : 0.045 * B, N = 200, n = strong(Math.max(...on.map(p => p.I ? Math.abs(p.I) : 0)), 10, slice ? 8 : 6, 11), out = [];
    const sums = z => { const top = 0.97 * Math.sqrt(B * B - z * z), list = []; let sum = 0; for (let j = 0; j < N; j++) { const r = from + (top - from) * (j + 0.5) / N, H = M.field(parts, r, 0, z)[1]; sum += Math.abs(H) * (top - from) / N; list.push([r, sum, Math.sign(H)]); } return list; };
    const share = sums(0)[N - 1][1] / n; if (!(share > 0)) return out;
    for (const f of slice ? [0] : kind === 'piece' ? [-0.4, -0.18, 0, 0.18, 0.4] : [-0.68, -0.34, 0, 0.34, 0.68]) { let k = 0; for (const [r, sum, s] of sums(f * B)) if (sum >= (k + 0.5) * share) { while (sum >= (k + 0.5) * share) k++; if (r > 0.012 * B) out.push(hoop(r, f * B, s, B, out.length * 0.55 + 0.4)); } }
    return out;
  }
  function pairs(parts, B, slice) { // two long wires. Their lines are level, so it's enough to follow them once
    const on = live(parts), A = x => on.reduce((m, p) => m - p.I / TAU * Math.log(Math.abs(x - p.x) || 1e-9), 0), step = Math.max(...on.map(p => Math.abs(p.I))) / TAU * 0.5 * 6 / strong(Math.max(...on.map(p => Math.abs(p.I))), 10, 6, 10), N = 1200, spots = [], out = [];      // H runs along the lines where A stays the same
    const free = x => on.every(p => Math.abs(x - p.x) > 0.035 * B); let was = null;
    for (let j = 0; j <= N; j++) { const x = 0.985 * B * (2 * j / N - 1); if (!free(x)) { was = null; continue; } const a = A(x) / step - 0.5; if (was) { const lo = Math.min(a, was.a), hi = Math.max(a, was.a); for (let k = Math.ceil(lo); k < hi; k++) spots.push({ k, x: was.x + (x - was.x) * (k - was.a) / (a - was.a) }); } was = { a, x }; }
    for (const s of spots) {
      if (s.used) continue; let round = false; const at = [s.x, 0, 0], done = (q, p, line) => { if (Math.hypot(...q) > B) return true; if (line.length > 6 && q[1] * p[1] <= 0 && Math.abs(q[0] - s.x) < 0.03 * B) { round = true; return at; } return false; }, one = follow(on, at, 1, done, B), line = round ? one : [...follow(on, at, -1, done, B).reverse().slice(0, -1), ...one];
      for (let j = 1; j < line.length; j++) if (line[j][1] * line[j - 1][1] <= 0) for (const q of spots) if (q.k === s.k && Math.abs(q.x - line[j][0]) < 0.02 * B) q.used = true; s.used = true; out.push(thin(line, B));
    }
    if (slice) return out; return [-0.55, 0, 0.55].flatMap(f => out.flatMap(line => inside(line.map(([x, y]) => [x, y, f * B]), B)));
  }
  function inside(line, B) { const out = []; let run = []; for (const p of line) { if (Math.hypot(...p) <= B) run.push(p); else { if (run.length > 2) out.push(run); run = []; } } if (run.length > 2) out.push(run); return out; }      // only what lies in the picture
  function through(parts, B, slice) { // the lines through the middle of a circle, a square or a coil. Below z = 0 they mirror what's above
    const p = parts[0], out = [[[0, 0, -B], [0, 0, 0], [0, 0, B]]], square = p.kind === 'square', coil = p.kind === 'coil', n = strong(p.I, coil ? 1 : 10, 5, 8), up = Math.sign(p.I), space = coil ? p.l / Math.max(1, Math.round(p.n * p.l)) : 0;
    if (up < 0) out[0].reverse(); const planes = slice ? [0] : square ? [Math.PI / 12, Math.PI / 4, 5 * Math.PI / 12] : [0];
    for (const t of planes) {
      const wall = square ? p.s / 2 / Math.max(Math.abs(Math.cos(t)), Math.abs(Math.sin(t))) : p.a, top = Math.max(0.5 * wall, wall - Math.max(coil ? Math.min(0.8 * space, 0.2 * wall) : 0, 0.03 * wall, Math.min(0.012 * B, 0.2 * wall))), N = 160, sum = [0]; for (let j = 0; j < N; j++) { const r = top * (j + 0.5) / N; sum.push(sum[j] + Math.abs(M.field(parts, r * Math.cos(t), r * Math.sin(t), 0)[2]) * r); }
      for (let k = 0; k < n; k++) {
        const want = sum[N] * (k + 0.5) / n, j = sum.findIndex(v => v >= want), r = top * j / N, half = follow(parts, around(r, 0, t), up, (q, p) => q[2] <= 0 ? p.map((v, i) => i === 2 ? 0 : v + (q[i] - v) * p[2] / (p[2] - q[2])) : Math.hypot(...q) > B, B), line = thin([...half.slice(1).map(([x, y, z]) => [x, y, -z]).reverse(), ...half], B); if (up < 0) line.reverse();
        const m = slice ? 2 : square ? 4 : 10; for (let i = 0; i < m; i++) { const a = TAU * i / m + (slice || square ? 0 : k * TURN), c = Math.cos(a), s = Math.sin(a); out.push(line.map(([x, y, z]) => [x * c - y * s, x * s + y * c, z])); }
      }
    }
    return out;
  }
  function lines(parts, B, { slice = false } = {}) {
    const on = live(parts); if (!on.length) return []; const p = on[0], two = on.length > 1 && p.kind === 'wire';
    if (p.kind === 'donut') { const s = Math.sign(p.I), list = slice ? [[-0.6, 0], [0, 0], [0.6, 0]] : [[0, 0], ...Array.from({ length: 6 }, (_, j) => [0.6 * Math.cos(TAU * j / 6), 0.6 * Math.sin(TAU * j / 6)])]; return list.map(([x, z], j) => hoop(p.a + p.b * x, p.b * z, s, B, j * 0.45)); }
    if (two) return pairs(parts, B, slice);
    if (straight(on)) { const x = p.x || 0; return x ? hoops([{ ...p, x: 0 }], B, slice).flatMap(l => inside(l.map(q => [q[0] + x, q[1], q[2]]), B)) : hoops(parts, B, slice); }
    return through(parts, B, slice);
  }
  const lineItems = (list, B, light = 1) => D.lineItems(list, B, light, TEAL, true);

  // ---------- Compass needles. One slice is the plane y = 0, or for straight wires the level plane through the middle
  function arrows(parts, B, { slice = false } = {}) {
    const on = live(parts); if (!on.length) return []; const far = (x, y, z) => gap(on, x, y, z), least = on[0].kind === 'donut' ? 0.03 * Math.abs(on[0].N * on[0].I) / (TAU * on[0].a) : 0, field = (x, y, z) => { const H = M.field(on, x, y, z); return Math.hypot(...H) < least ? [0, 0, 0] : H; };      // next to nothing gets out of a ring coil
    if (!slice || !straight(on)) return D.arrows(field, far, B, { slice, rgb: TEAL });
    const lay = ([x, y, z]) => [x, z, y]; return D.arrows((x, y, z) => lay(field(x, z, y)), (x, y, z) => far(x, z, y), B, { slice, rgb: TEAL }).map(q => { const o = { ...q, c: lay(q.c) }; for (const k of ['a', 'b', 'way']) if (q[k]) o[k] = lay(q[k]); return o; });
  }

  // ---------- How strong H is on the plane y = 0. From one line to the next it halves. `top` is the strength of the brightest places.
  function strength(parts, B) {
    const n = 44, on = live(parts), at = j => B * (2 * j / n - 1), H = [], out = []; if (!on.length) return { items: out, top: 0 };
    const even = on.length === 1 && !on[0].x || ['rod', 'tube'].includes(on[0].kind); for (let i = 0; i <= n; i++) { H.push([]); for (let j = 0; j <= n; j++) { const [a, b] = [even && i > n / 2 ? n - i : i, j > n / 2 ? n - j : j]; H[i].push(a !== i ? H[a][b] : b !== j ? H[i][b] : Math.hypot(...M.field(on, at(i) + 1e-7 * B, 0, at(j) + 1e-7 * B))); } }
    const list = H.flat().sort((a, b) => a - b), top = nice(list[Math.floor(0.95 * (list.length - 1))]); if (!(top > 0)) return { items: out, top: 0 };
    const V = H.map(row => row.map(v => clamp(Math.log2(Math.max(v, 1e-12) / top), -9, 3))), round = p => { const k = Math.min(1, 0.99 * B / (Math.hypot(p[0], p[2]) || 1)); return p.map(v => v * k); };      // cells at the rim end on the circle
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const corner = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], far = corner.map(([a, b]) => Math.hypot(at(a), at(b))); if (Math.min(...far) > 0.99 * B) continue; const rim = Math.max(...far) > 0.99 * B, q = corner.map(([a, b]) => V[a][b]), v = (q[0] + q[1] + q[2] + q[3]) / 4, P = corner.map(([a, b]) => [at(a), 0, at(b)]), f = clamp(1 + v / 7, 0, 1);
      if (f > 0.02) out.push(face(rim ? P.map(round) : P, TEAL, 0.03 + 0.47 * f ** 1.5)); if (rim) continue; const [a, b] = [Math.min(...q), Math.max(...q)]; if (b - a > 2.5) continue;
      for (let k = Math.max(-6, Math.ceil(a - 1e-9)); k < b && k <= 0; k++) { const cut = []; for (let e = 0; e < 4; e++) { const u = q[e], w = q[(e + 1) % 4]; if ((u - k) * (w - k) < 0 || u === k && w !== k) { const s = (k - u) / (w - u); cut.push(P[e].map((v, m) => v + (P[(e + 1) % 4][m] - v) * s)); } } if (cut.length >= 2) out.push({ ...seg(cut[0], cut[1], TEAL, 1.3, 0.75), lift: 0.002 * B }); }
    }
    return { items: out, top };
  }

  // ---------- Once around a loop: violet, and brighter as far as the walk has got. The band beside it shows H along the loop: outwards and teal
  // where it helps, inwards and pink where it's against you. Teal minus pink is the current.
  function way(steps, share = 0, B = 0.4) {
    if (!steps || steps.length < 2) return []; const pts = steps.map(q => q.p), n = pts.length, mid = mean(pts), out = [], size = steps.map(q => Math.abs(q.d)).sort((a, b) => a - b), most = size[Math.floor(0.97 * (n - 1))], wide = Math.max(...pts.map(p => apart(p, mid))), long = Math.min(0.14 * B, 0.5 * wide), front = Math.min(0.13 * B, 0.6 * wide);      // a little to the front, so that a coil doesn't hide it
    const closed = apart(pts[0], pts[n - 1]) > 1e-9 ? [...pts, pts[0]] : pts, last = closed.length - 1, here = clamp(share, 0, 1) * last;
    for (let j = 0; j < last; j++) { const on = j < here; out.push({ ...seg(closed[j], closed[j + 1], LOOP, on ? 5 : 3.2, on ? 1 : 0.78), lift: front }); }
    if (most > 1e-6) { // outwards is at a right angle to the way and to the thumb
      const thumb = [0, 0, 0], every = Math.max(1, Math.round(n / 80)); closed.slice(1).forEach((q, j) => cross(closed[j].map((v, k) => v - mid[k]), q.map((v, k) => v - mid[k])).forEach((v, k) => thumb[k] += v));
      for (let j = 0; j < n; j += every) {
        const i = Math.min(n, j + every), d = steps[j].d + steps[i % n].d; if (!(Math.abs(d) > 0.02 * most)) continue; const a = pts[j], b = pts[i % n], o = cross(b.map((v, k) => v - a[k]), thumb), size = Math.hypot(...o) || 1, tip = (p, d) => p.map((v, k) => v + o[k] / size * long * clamp(d / most, -1, 1)), A = tip(a, steps[j].d), Q = tip(b, steps[Math.max(j, i - 1)].d), color = d > 0 ? TEAL : PINK, on = !share || j <= here;
        out.push({ ...face([a, b, Q, A], color, on ? 0.42 : 0.16), lift: front - 0.002 * B }, { ...seg(A, Q, color, 1.6, on ? 1 : 0.5), lift: front - 0.001 * B });
      }
    }
    for (const f of [0.125, 0.375, 0.625, 0.875]) { const j = Math.round(f * last), a = closed[Math.max(0, j - 1)], b = closed[Math.min(last, j + 1)], d = apart(a, b) || 1; out.push({ kind: 'head', c: closed[j], way: b.map((v, k) => (v - a[k]) / d), size: 9, rgb: LOOP, light: 1, flat: true, lift: front + 0.004 * B }); }
    if (share > 0) { const j = Math.min(last - 1, Math.floor(here)), f = here - j; out.push({ kind: 'spot', c: closed[j].map((v, k) => v + (closed[j + 1][k] - v) * f), size: 6.5, rgb: LOOP, lift: front + 0.05 * B }); }
    return out;
  }

  // ---------- About two dozen pieces of the current: where they are, how long and which way (dl, in m), and their share of H at one place
  function groups(parts, x, y, z) {
    const all = [], sector = (a, b, m) => Math.floor(((Math.atan2(b, a) / TAU + 1) % 1) * m), cap = (v, m) => Math.min(m - 1, Math.max(0, Math.floor(v * m)));
    for (const p of parts) {
      if (!p.I) continue; const sums = new Map(), two = parts.length > 1, far = Math.hypot(x - (p.x || 0), y) || 1e-9, N = p.kind === 'coil' ? Math.max(1, Math.round(p.n * p.l)) : 1, s = Math.sign(p.I);
      const which = { piece: () => 0, wire: (X, Y, h) => p.l === Infinity ? cap(Math.atan2(h - z, far) / Math.PI + 0.5, two ? 9 : 11) : cap(h / p.l + 0.5, 11), rod: (X, Y) => two && far > p.a ? 0 : sector(X, Y, two ? 8 : 12) + 12 * (!two && Math.hypot(X, Y) > 0.707 * p.a ? 1 : 0), tube: (X, Y) => sector(X, Y, 14), ring: (X, Y) => sector(X, Y, 16), square: (X, Y) => { const h = p.s / 2, side = Math.abs(X - h) < 1e-6 * h ? 0 : Math.abs(Y - h) < 1e-6 * h ? 1 : Math.abs(X + h) < 1e-6 * h ? 2 : 3; return 4 * side + cap([Y, -X, -Y, X][side] / p.s + 0.5, 4); }, coil: (X, Y, h) => cap(h / p.l + 0.5, Math.min(N, 20)), donut: (X, Y) => sector(X, Y, Math.min(p.N, 20)) };
      M.pieces(p, x, y, z, (X, Y, h, a, b, c) => {
        const k = which[p.kind](X, Y, h), u = x - X, v = y - Y, w = z - h, d2 = u * u + v * v + w * w; if (d2 < 1e-24) return; const f = 1 / (2 * TAU * d2 * Math.sqrt(d2)), size = Math.hypot(a, b, c); let q = sums.get(k); if (!q) sums.set(k, q = { k, H: [0, 0, 0], c: [0, 0, 0], dl: [0, 0, 0], m: 0 });
        q.H[0] += f * (b * w - c * v); q.H[1] += f * (c * u - a * w); q.H[2] += f * (a * v - b * u); q.m += size; [X, Y, h].forEach((e, j) => q.c[j] += size * e); [a, b, c].forEach((e, j) => q.dl[j] += e / p.I * s);
      });
      for (const q of [...sums.values()].sort((a, b) => a.k - b.k)) {
        let c = q.c.map(v => v / q.m), dl = q.dl; if (p.kind === 'coil') { const e = Math.hypot(x, y), [u, v] = e > 1e-9 ? [x / e, y / e] : [1, 0]; c = [u * p.a, v * p.a, c[2]]; dl = [-v * s * 0.6 * p.a, u * s * 0.6 * p.a, 0]; }      // a group of whole turns stands at the side of the probe
        if (p.kind === 'ring' || p.kind === 'tube' && c[0] ** 2 + c[1] ** 2 > 1e-12) { const e = p.a / (Math.hypot(c[0], c[1]) || 1); c = [c[0] * e, c[1] * e, c[2]]; } if (p.kind === 'donut') { const t = Math.atan2(c[1], c[0]); c = [(p.a - p.b) * Math.cos(t), (p.a - p.b) * Math.sin(t), 0]; dl = [0, 0, s * p.b]; }
        all.push({ c, H: q.H, dl });
      }
    }
    return all;
  }

  return { camera: D.camera, paint: D.paint, axes: D.axes, surface: D.surface, body, lines, lineItems, arrows, strength, way, groups };
})();
