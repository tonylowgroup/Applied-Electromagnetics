// Lab 7, the physics: the magnetic field of steady currents, in empty space. SI units.
//
// A shape is a list of parts. I is a current in A. It flows along +z, or anticlockwise as seen from above:
//   { kind: 'piece', I, l }        one short piece at the origin, along z
//   { kind: 'wire', I, l, x }      a thin straight wire along z through (x, 0), with its middle at z = 0. It may be endless (l = Infinity)
//   { kind: 'rod', I, a }          an endless thick wire on the z axis, with the current spread evenly over its radius a
//   { kind: 'tube', I, a }         an endless thin tube on the z axis
//   { kind: 'ring', I, a, z }      a circle around the z axis
//   { kind: 'square', I, s }       a square with the side s, flat, around the origin
//   { kind: 'coil', I, a, l, n }   n turns per metre: separate rings, evenly spaced over the length l
//   { kind: 'donut', I, N, a, b }  a ring coil: N circles of radius b, with their middles on a circle of radius a
//
// There are two ways to the field, and they don't share any formula:
//   pieces()  cuts the currents into small steps dl, as Biot and Savart's law asks (18.1). add() adds up their fields.
//             This is what the probe reads.
//   field()   gives the finished sum of each wire and circle at once. It is quick, so it draws the lines and walks around loops.
//             The tests compare it with add().
const MagnetEngine = (() => {
  const TAU = 2 * Math.PI, MU0 = 4e-7 * Math.PI, sq = v => v * v;

  // ---------- Cutting: eight places and weights for each interval (Gauss and Legendre)
  const NODE = [0.1834346424956498, 0.5255324099163290, 0.7966664774136267, 0.9602898564975363], WEIGHT = [0.3626837833783620, 0.3137066458778873, 0.2223810344533745, 0.1012285362903763];
  const over = (from, to, act) => { const m = (from + to) / 2, h = (to - from) / 2; for (let j = 0; j < 4; j++) { act(m - h * NODE[j], h * WEIGHT[j]); act(m + h * NODE[j], h * WEIGHT[j]); } };
  // The same, with finer and finer cuts towards the place `at`. The finest have the size `least`.
  const towards = (from, to, at, least, act) => {
    const cuts = [from, to]; if (at > from && at < to) cuts.push(at);
    for (let h = Math.max(least, 1e-9 * (to - from)); h < to - from; h *= 2) { if (at - h > from && at - h < to) cuts.push(at - h); if (at + h > from && at + h < to) cuts.push(at + h); }
    cuts.sort((a, b) => a - b); for (let j = 1; j < cuts.length; j++) if (cuts[j] > cuts[j - 1]) over(cuts[j - 1], cuts[j], act);
  };

  // ---------- Where the turns are
  const turns = p => p.kind === 'coil' ? Math.max(1, Math.round(p.n * p.l)) : p.kind === 'donut' ? p.N : 1;
  const height = (p, j) => p.l * ((j + 0.5) / turns(p) - 0.5), angle = (p, j) => TAU * (j + 0.5) / p.N;                  // of turn j: of a coil, and of a ring coil

  // ---------- Pieces. Cut one part into steps, as they suit a probe at (x, y, z): give(px, py, pz, and I dl in x, y and z)
  // Along an endless wire through (X, Y), in equal angles as seen by the probe, as in lecture 18
  const endless = (I, X, Y, x, y, z, n, give) => { const d = Math.max(1e-9, Math.hypot(x - X, y - Y)); for (let j = 0; j < n; j++) over(-Math.PI / 2 + j * Math.PI / n, -Math.PI / 2 + (j + 1) * Math.PI / n, (t, w) => give(X, Y, z + d * Math.tan(t), 0, 0, I * d * w / sq(Math.cos(t)))); };
  // Along a straight step from A to B
  const straight = (I, A, B, x, y, z, give) => {
    const L = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]), u = [0, 1, 2].map(k => (B[k] - A[k]) / L), foot = Math.min(L, Math.max(0, (x - A[0]) * u[0] + (y - A[1]) * u[1] + (z - A[2]) * u[2]));
    towards(0, L, foot, Math.max(1e-7, Math.hypot(x - A[0] - foot * u[0], y - A[1] - foot * u[1], z - A[2] - foot * u[2])) / 2, (h, w) => give(A[0] + h * u[0], A[1] + h * u[1], A[2] + h * u[2], I * w * u[0], I * w * u[1], I * w * u[2]));
  };
  // Along a circle around c, from the direction u to the direction v
  const round = (I, a, c, u, v, x, y, z, give) => {
    const X = x - c[0], Y = y - c[1], Z = z - c[2], p = X * u[0] + Y * u[1] + Z * u[2], q = X * v[0] + Y * v[1] + Z * v[2], t0 = Math.atan2(q, p), near = Math.sqrt(sq(Math.hypot(p, q) - a) + Math.max(0, X * X + Y * Y + Z * Z - p * p - q * q)) / a / 2;
    for (const s of [1, -1]) towards(0, Math.PI, 0, Math.min(1.6, near), (t, w) => { const e = a * Math.cos(t0 + s * t), f = a * Math.sin(t0 + s * t); give(c[0] + e * u[0] + f * v[0], c[1] + e * u[1] + f * v[1], c[2] + e * u[2] + f * v[2], I * w * (e * v[0] - f * u[0]), I * w * (e * v[1] - f * u[1]), I * w * (e * v[2] - f * u[2])); });
  };
  const corners = s => [[s / 2, -s / 2, 0], [s / 2, s / 2, 0], [-s / 2, s / 2, 0], [-s / 2, -s / 2, 0]], X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
  const CUT = {
    piece: (p, x, y, z, give) => give(0, 0, 0, 0, 0, p.I * p.l),
    wire: (p, x, y, z, give) => p.l === Infinity ? endless(p.I, p.x || 0, 0, x, y, z, 8, give) : straight(p.I, [p.x || 0, 0, -p.l / 2], [p.x || 0, 0, p.l / 2], x, y, z, give),
    rod(p, x, y, z, give) { // many thin wires, found from the probe with directions t and distances s
      const r = Math.hypot(x, y), t0 = Math.atan2(y, x), J = p.I / (Math.PI * p.a * p.a), out = (t, w, from, to) => over(from, to, (s, v) => endless(J * s * v * w, x + s * Math.cos(t0 + t), y + s * Math.sin(t0 + t), x, y, z, 2, give));
      if (r < p.a) for (const q of [1, -1]) towards(0, Math.PI, Math.PI / 2, Math.max(1e-3, Math.sqrt(1 - sq(r / p.a)) / 2), (t, w) => out(q * t, w, 0, Math.sqrt(Math.max(0, p.a * p.a - sq(r * Math.sin(t)))) - r * Math.cos(t)));
      else { const most = Math.asin(Math.min(1, p.a / r)); for (const q of [1, -1]) for (let j = 0; j < 4; j++) over(j * Math.PI / 8, (j + 1) * Math.PI / 8, (u, w) => { const t = most * Math.sin(u), m = r * Math.cos(t), k = Math.sqrt(Math.max(0, p.a * p.a - sq(r * Math.sin(t)))); out(Math.PI + q * t, w * most * Math.cos(u), m - k, m + k); }); }
    },
    tube(p, x, y, z, give) { const t0 = Math.atan2(y, x); for (const s of [1, -1]) towards(0, Math.PI, 0, Math.max(1e-6, Math.abs(Math.hypot(x, y) - p.a) / p.a) / 2, (t, w) => endless(p.I * w / TAU, p.a * Math.cos(t0 + s * t), p.a * Math.sin(t0 + s * t), x, y, z, 2, give)); },
    ring: (p, x, y, z, give) => round(p.I, p.a, [0, 0, p.z || 0], X, Y, x, y, z, give),
    square: (p, x, y, z, give) => corners(p.s).forEach((A, j, all) => straight(p.I, A, all[(j + 1) % 4], x, y, z, give)),
    coil: (p, x, y, z, give) => { for (let j = turns(p) - 1; j >= 0; j--) round(p.I, p.a, [0, 0, height(p, j)], X, Y, x, y, z, give); },
    donut: (p, x, y, z, give) => { for (let j = 0; j < p.N; j++) { const t = angle(p, j), e = [Math.cos(t), Math.sin(t), 0]; round(p.I, p.b, [p.a * e[0], p.a * e[1], 0], Z, e, x, y, z, give); } },
  };
  const live = parts => parts.filter(p => p.I);
  // Biot and Savart's law at (x, y, z): the fields of all pieces, added up, in A/m, and how many pieces there were
  function add(parts, x, y, z) {
    let a = 0, b = 0, c = 0, n = 0;
    for (const p of live(parts)) CUT[p.kind](p, x, y, z, (px, py, pz, lx, ly, lz) => { const X = x - px, Y = y - py, Z = z - pz, d2 = X * X + Y * Y + Z * Z; n++; if (d2 < 1e-24) return; const k = 1 / (2 * TAU * d2 * Math.sqrt(d2)); a += k * (ly * Z - lz * Y); b += k * (lz * X - lx * Z); c += k * (lx * Y - ly * X); });
    return { H: [a, b, c], n };
  }

  // ---------- The finished sums, part by part. Each adds its field to (hx, hy, hz)
  let hx = 0, hy = 0, hz = 0, gr = 0, gz = 0;
  const swirl = (k, x, y) => { hx -= k * y; hy += k * x; };                    // around the z axis
  // A circle of radius a: its field outwards (gr) and along its axis (gz), at the distance r from the axis and h above it. The two
  // complete elliptic integrals come from one row of arithmetic and geometric means, as in Bulirsch's cel.
  function circle(I, a, r, h) {
    const s2 = sq(a + r) + h * h, d2 = sq(a - r) + h * h; if (d2 < 1e-18) { gr = gz = 0; return; }
    let m = 1, g = Math.sqrt(d2 / s2), sum = 1 - d2 / s2, two = 1;
    while (m - g > 1e-8 * m) { const c = (m - g) / 2, next = (m + g) / 2; g = Math.sqrt(m * g); m = next; two *= 2; sum += two * c * c; }
    const first = Math.PI / (2 * m), second = first * (1 - sum / 2) / d2, k = I / (TAU * Math.sqrt(s2));
    gz = k * (first + (a * a - r * r - h * h) * second); gr = r < 1e-9 ? 0 : k * h / r * ((a * a + r * r + h * h) * second - first);
  }
  // A straight step from A to B
  function step(I, ax, ay, az, bx, by, bz, x, y, z) {
    const a = x - ax, b = y - ay, c = z - az, d = x - bx, e = y - by, f = z - bz, R = Math.sqrt(a * a + b * b + c * c), S = Math.sqrt(d * d + e * e + f * f), q = R * S * (R * S + a * d + b * e + c * f); if (q < 1e-24) return;
    const k = I * (R + S) / (2 * TAU * q); hx += k * (b * f - c * e); hy += k * (c * d - a * f); hz += k * (a * e - b * d);
  }
  // Many turns in a row. m of them that are far away act like four stronger ones in between, at just the right places: they add up
  // every polynomial up to the seventh power exactly.
  const four = new Map(), stand = m => {
    let q = four.get(m); if (q) return q; const b = [m, 1, 2, 3].map((k, j) => j ? k * k * (m * m - k * k) / (4 * (4 * k * k - 1)) : m), S = b[1] + b[2] + b[3], root = Math.sqrt(S * S - 4 * b[1] * b[3]);
    four.set(m, q = [1, -1].flatMap(s => [1, -1].map(t => { const x = t * Math.sqrt((S + s * root) / 2); return [x, b[0] * b[1] * b[2] * b[3] / ((4 * x ** 3 - 2 * S * x) * (x ** 3 - (b[1] + b[2]) * x))]; }))); return q;
  };
  function row(from, m, far, act) { if (m < 6) { for (let j = 0; j < m; j++) act(from + j, 1); return; } if (far(from, m)) { for (const [x, w] of stand(m)) act(from + (m - 1) / 2 + x, w); return; } const k = m >> 1; row(from, k, far, act); row(from + k, m - k, far, act); }
  const FIELD = {
    piece(p, x, y, z) { const R = Math.hypot(x, y, z); if (R > 1e-9) swirl(p.I * p.l / (2 * TAU * R ** 3), x, y); },
    wire(p, x, y, z) { const X = x - (p.x || 0), r2 = X * X + y * y; if (p.l !== Infinity) step(p.I, p.x || 0, 0, -p.l / 2, p.x || 0, 0, p.l / 2, x, y, z); else if (r2 > 1e-18) swirl(p.I / (TAU * r2), X, y); },
    rod: (p, x, y) => swirl(p.I / (TAU * Math.max(p.a * p.a, x * x + y * y)), x, y),
    tube(p, x, y) { const r2 = x * x + y * y; if (r2 >= sq(p.a * (1 - 1e-9))) swirl(p.I / (TAU * r2), x, y); },
    ring(p, x, y, z) { const r = Math.sqrt(x * x + y * y); circle(p.I, p.a, r, z - (p.z || 0)); if (r > 1e-9) { hx += gr * x / r; hy += gr * y / r; } hz += gz; },
    square(p, x, y, z) { const s = p.s / 2; step(p.I, s, -s, 0, s, s, 0, x, y, z); step(p.I, s, s, 0, -s, s, 0, x, y, z); step(p.I, -s, s, 0, -s, -s, 0, x, y, z); step(p.I, -s, -s, 0, s, -s, 0, x, y, z); },
    coil(p, x, y, z) {
      const N = turns(p), d = p.l / N, r = Math.sqrt(x * x + y * y), side = sq(r - p.a); let out = 0;
      row(0, N, (j, m) => { const lo = height(p, j), up = height(p, j + m - 1), gap = z < lo ? lo - z : z > up ? z - up : 0; return side + gap * gap > sq(1.5 * m * d); }, (j, w) => { circle(p.I, p.a, r, z - height(p, j)); out += w * gr; hz += w * gz; });
      if (r > 1e-9) { hx += out * x / r; hy += out * y / r; }
    },
    donut(p, x, y, z) {
      const t0 = Math.atan2(y, x), r = Math.sqrt(x * x + y * y), wide = TAU / p.N;
      row(0, p.N, (j, m) => { let t = Math.abs(angle(p, j + (m - 1) / 2) - t0) % TAU; if (t > Math.PI) t = TAU - t; t = Math.max(0, t - (m - 1) * wide / 2); return sq(r * Math.sin(t)) + sq(Math.hypot(r * Math.cos(t) - p.a, z) - p.b) > sq(1.5 * (p.a + p.b) * m * wide); }, (j, w) => {
        const t = angle(p, j), c = Math.cos(t), s = Math.sin(t), e = x * c + y * s - p.a, q = Math.sqrt(e * e + z * z); circle(p.I, p.b, q, y * c - x * s); hx -= w * gz * s; hy += w * gz * c; if (q > 1e-9) { const k = w * gr / q; hx += k * e * c; hy += k * e * s; hz += k * z; }
      });
    },
  };
  const field = (parts, x, y, z) => { hx = hy = hz = 0; for (const p of parts) if (p.I) FIELD[p.kind](p, x, y, z); return [hx, hy, hz]; };

  // How far the nearest thin current of a part is. For a tube it's its wall. A rod has none: its field is as tame as in empty space
  function gap(p, x, y, z) {
    const r = Math.hypot(x, y);
    switch (p.kind) {
      case 'wire': return Math.hypot(x - (p.x || 0), y, Math.max(0, Math.abs(z) - p.l / 2));
      case 'rod': return Infinity;
      case 'tube': return Math.abs(r - p.a);
      case 'ring': return Math.hypot(r - p.a, z - (p.z || 0));
      case 'square': { const s = p.s / 2, X = Math.abs(x), Y = Math.abs(y); return Math.hypot(Math.min(Math.hypot(X - s, Math.max(0, Y - s)), Math.hypot(Y - s, Math.max(0, X - s))), z); }
      case 'coil': { const N = turns(p), j = Math.min(N - 1, Math.max(0, Math.round((z / p.l + 0.5) * N - 0.5))); return Math.hypot(r - p.a, z - height(p, j)); }
      case 'donut': { const k = Math.round(Math.atan2(y, x) / TAU * p.N - 0.5); let least = Infinity; for (let j = k - 1; j <= k + 1; j++) { const t = angle(p, j), c = Math.cos(t), s = Math.sin(t); least = Math.min(least, Math.hypot(y * c - x * s, Math.hypot(x * c + y * s - p.a, z) - p.b)); } return least; }
      default: return Math.hypot(x, y, z);
    }
  }
  const nearest = (parts, [x, y, z]) => { let d = Infinity; for (const p of parts) if (p.I) d = Math.min(d, gap(p, x, y, z)); return d; };
  const thin = p => p.kind !== 'rod' && p.kind !== 'tube';
  const on = (parts, x, y, z) => live(parts).some(p => gap(p, x, y, z) < (thin(p) ? 2e-3 : 1e-7));      // is this place on a wire?
  // Does the current come back? A short wire or a piece is only a part of a circuit, and Ampère's law doesn't hold for a part.
  const closed = parts => !live(parts).some(p => p.kind === 'piece' || p.kind === 'wire' && p.l < Infinity);
  // The magnetic moment, along z: turns × current × area. 17.4
  const moment = parts => parts.reduce((m, p) => m + (p.kind === 'square' ? p.I * p.s * p.s : p.kind === 'ring' || p.kind === 'coil' ? turns(p) * p.I * Math.PI * p.a * p.a : 0), 0);

  // ---------- Loops to walk around: { kind: circle, wobbly or upright, s: its size, x, z: its middle }
  // A circle and the wobbly loop run anticlockwise as seen from above. The upright square stands in the plane y = 0.
  const bend = t => 1 + 0.2 * Math.cos(2 * t + 0.5) + 0.13 * Math.cos(3 * t - 1), lift = t => 0.24 * Math.sin(2 * t) + 0.12 * Math.cos(3 * t);
  const SIDE = [[-1, -1, 0, 2], [-1, 1, 2, 0], [1, 1, 0, -2], [1, -1, -2, 0]];                      // of the square: where each side begins, and where it goes
  function path({ kind, s, x = 0, z = 0 }, u) {
    if (kind === 'upright') { const v = 4 * (u - Math.floor(u)), j = Math.min(3, Math.floor(v)), [a, c, da, dc] = SIDE[j]; return [x + s * (a + da * (v - j)), 0, z + s * (c + dc * (v - j))]; }
    const t = TAU * u, k = kind === 'wobbly' ? s * bend(t) : s; return [x + k * Math.cos(t), k * Math.sin(t), z + (kind === 'wobbly' ? s * lift(t) : 0)];
  }
  function ahead(loop, u) { // the way ahead: how far one gets for each unit of u
    if (loop.kind === 'upright') { const [, , a, c] = SIDE[Math.min(3, Math.floor(4 * (u - Math.floor(u))))]; return [4 * loop.s * a, 0, 4 * loop.s * c]; }
    const e = 1e-5, a = path(loop, u - e), b = path(loop, u + e); return b.map((v, j) => (v - a[j]) / (2 * e));
  }
  // Walk once around with a meter for H. `steps` holds the sum in A after each step, and d, the part of H along the way, in A/m.
  function around(parts, loop) {
    const N = 240, use = live(parts), steps = [], FEW = [[0.5773502691896257, 0.5]], MORE = [[0.3399810435848563, 0.3260725774312731], [0.8611363115940526, 0.1739274225687269]]; let sum = 0, count = 0;
    const part = (u, v, deep) => { // finer steps close to a wire
      const m = (u + v) / 2, h = (v - u) / 2, long = Math.hypot(...ahead(loop, m)) * (v - u), near = nearest(use, path(loop, m)); if (near < 1.2 * long && deep < 16 && count < 4e4) return part(u, m, deep + 1) + part(m, v, deep + 1);
      let got = 0; for (const [x, w] of near > 6 * long ? FEW : MORE) for (const s of [-1, 1]) { const H = field(use, ...path(loop, m + s * h * x)), l = ahead(loop, m + s * h * x); got += w * (H[0] * l[0] + H[1] * l[1] + H[2] * l[2]); count++; }
      return got * (v - u);
    };
    for (let j = 0; j < N; j++) { const got = part(j / N, (j + 1) / N, 0), a = path(loop, j / N), p = path(loop, (j + 1) / N), long = Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]); sum += got; steps.push({ p, u: (j + 1) / N, sum, d: long ? got / long : 0 }); }
    return { sum, steps, count };
  }

  // ---------- The current through a loop, counted without any field. The surface over a flat or wobbly loop is a deep bag, with
  // the loop as its rim: its wall hangs straight down from the rim. An endless wire goes through its floor, and a ring can only go
  // through its wall. Inwards counts as plus. Over the upright square the surface is flat.
  function through(parts, loop) {
    const { kind, s, x = 0, z = 0 } = loop, inside = (a, b) => { const e = a - x; return Math.hypot(e, b) < s * (kind === 'wobbly' ? bend(Math.atan2(b, e)) : 1); };
    const roots = f => { const out = [], M = 720; let a = 0, fa = f(0); for (let j = 1; j <= M; j++) { const b = j / M, fb = f(b); if (fa < 0 !== fb < 0) { let lo = a, hi = b; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (f(m) < 0 === fa < 0) lo = m; else hi = m; } out.push((lo + hi) / 2); } a = b; fa = fb; } return out; };
    // A wire that runs in the direction (a, b) under the rim at u goes in (1) or out (-1)
    const enters = (u, a, b) => { const l = ahead(loop, u); return Math.sign(l[0] * b - l[1] * a); };
    const share = r => { // of the circle with radius r around the z axis
      const test = t => inside(r * Math.cos(t), r * Math.sin(t)), n = 72; let sum = 0, was = test(0);
      for (let j = 1; j <= n; j++) { const a = TAU * (j - 1) / n, b = TAU * j / n, now = test(b); if (now === was) sum += now ? b - a : 0; else { let lo = a, hi = b; for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (test(m) === was) lo = m; else hi = m; } sum += was ? lo - a : b - lo; } was = now; }
      return sum / TAU;
    };
    const total = (f, a, b, fa, fb, deep) => { const m = (a + b) / 2, fm = f(m); return deep > 12 || deep > 4 && Math.abs(fa - 2 * fm + fb) * (b - a) < 1e-6 ? (fa + 4 * fm + fb) / 6 * (b - a) : total(f, a, m, fa, fm, deep + 1) + total(f, m, b, fm, fb, deep + 1); };
    let I = 0;
    for (const p of live(parts)) {
      if (kind === 'upright') { // a turn goes through its flat surface on the right side, and comes back on the left
        const a = p.kind === 'square' ? p.s / 2 : p.kind === 'ring' || p.kind === 'coil' ? p.a : 0; if (!a) continue; const both = (Math.abs(a - x) < s ? 1 : 0) - (Math.abs(-a - x) < s ? 1 : 0);
        if (both) for (let j = turns(p) - 1; j >= 0; j--) if (Math.abs((p.kind === 'coil' ? height(p, j) : p.z || 0) - z) < s) I += p.I * both;
        continue;
      }
      if (p.kind === 'piece' || p.kind === 'wire') { if (inside(p.x || 0, 0) && Math.abs(z) < (p.l || 0) / 2) I += p.I; }
      else if (p.kind === 'tube') I += p.I * share(p.a);
      else if (p.kind === 'rod') { const f = v => share(p.a * Math.sqrt(v)); I += p.I * total(f, 0, 1, f(0), f(1), 0); }                    // rings of equal area
      else if (p.kind === 'ring' || p.kind === 'coil') for (const u of roots(u => { const q = path(loop, u); return Math.hypot(q[0], q[1]) - p.a; })) {
        const q = path(loop, u), way = enters(u, -q[1], q[0]); for (let j = turns(p) - 1; j >= 0; j--) if ((p.kind === 'coil' ? height(p, j) : p.z || 0) < q[2]) I += p.I * way;
      } else if (p.kind === 'square') corners(p.s).forEach((A, j, all) => { const B = all[(j + 1) % 4], a = (B[0] - A[0]) / p.s, b = (B[1] - A[1]) / p.s; for (const u of roots(u => { const q = path(loop, u); return a * (q[1] - A[1]) - b * (q[0] - A[0]); })) { const q = path(loop, u), along = a * (q[0] - A[0]) + b * (q[1] - A[1]); if (along > 0 && along < p.s && q[2] > 0) I += p.I * enters(u, a, b); } });
      else for (let j = 0; j < p.N; j++) { // each turn of a ring coil runs outwards at its top, and inwards at its bottom
        const t = angle(p, j), c = Math.cos(t), e = Math.sin(t); for (const u of roots(u => { const q = path(loop, u); return c * q[1] - e * q[0]; })) { const q = path(loop, u), r = c * q[0] + e * q[1] - p.a, way = enters(u, c, e); if (Math.abs(r) >= p.b) continue; const h = Math.sqrt(p.b * p.b - r * r); if (h < q[2]) I += p.I * way; if (-h < q[2]) I -= p.I * way; }
      }
    }
    return I;
  }
  // Does the way run into a wire, or along the wall of a tube? Then nobody can say what goes through. And does a wire run along a sphere?
  function touches(parts, loop) {
    const use = live(parts), { kind, s, x = 0, z = 0 } = loop;
    if (kind === 'sphere') return use.some(p => trail(p).some(line => line.filter(q => Math.abs(Math.hypot(q[0] - x, q[1], q[2] - z) - s) < 5e-4).length > 0.3 * line.length));
    const N = 480, few = use.filter(thin), least = Math.max(2e-4, 0.004 * s), g = u => nearest(few, path(loop, u));
    if (few.length) { const all = Array.from({ length: N }, (_, j) => g(j / N)); for (let j = 0; j < N; j++) if (all[j] <= all[(j + 1) % N] && all[j] <= all[(j + N - 1) % N] && all[j] < 20 * s / N + least) { let lo = (j - 1) / N, hi = (j + 1) / N; for (let k = 0; k < 24; k++) { const a = lo + 0.382 * (hi - lo), b = lo + 0.618 * (hi - lo); if (g(a) < g(b)) hi = b; else lo = a; } if (g((lo + hi) / 2) < least) return true; } }
    return kind !== 'upright' && use.some(p => p.kind === 'tube' && Math.abs(through([p], { ...loop, s: 1.002 * s }) - through([p], { ...loop, s: 0.998 * s })) > 0.03 * Math.abs(p.I));
  }
  const trail = p => { // places along each turn of a part. A straight wire can't run along a sphere
    if (!['ring', 'coil', 'donut', 'square'].includes(p.kind)) return []; if (p.kind === 'square') return corners(p.s).map((A, j, all) => Array.from({ length: 20 }, (_, k) => A.map((v, i) => v + (all[(j + 1) % 4][i] - v) * k / 20)));
    return Array.from({ length: turns(p) }, (_, j) => Array.from({ length: 36 }, (_, k) => { const t = TAU * k / 36; if (p.kind !== 'donut') return [p.a * Math.cos(t), p.a * Math.sin(t), p.kind === 'coil' ? height(p, j) : p.z || 0]; const r = p.a + p.b * Math.sin(t); return [r * Math.cos(angle(p, j)), r * Math.sin(angle(p, j)), p.b * Math.cos(t)]; }));
  };

  // ---------- The flux of B through a closed sphere { s: its radius, x, z: its middle }, in Wb: out, in, and together.
  // The list `tiles` is for drawing: four corners, and D, which is B straight through, in T. `quick` is less exact close to wires.
  function flux(parts, { s, x = 0, z = 0 }, quick = false) {
    const use = live(parts), n = 14, m = 28, at = (u, v) => { const t = Math.PI * u, a = TAU * v; return [x + s * Math.sin(t) * Math.cos(a), s * Math.sin(t) * Math.sin(a), z + s * Math.cos(t)]; }, tiles = []; let out = 0, into = 0, count = 0;
    const B = (u, v) => { const [a, b, c] = at(u, v), H = field(use, a, b, c); count++; return MU0 * (H[0] * (a - x) + H[1] * b + H[2] * (c - z)) / s; };
    const FEW = [[-0.5773502691896257, 1], [0.5773502691896257, 1]], MORE = [[-0.7745966692414834, 5 / 9], [0, 8 / 9], [0.7745966692414834, 5 / 9]], flat = use.some(p => ['ring', 'square', 'coil'].includes(p.kind));
    // The field of rings is the same on both sides of the plane y = 0, so half a sphere will do. Around the axis it's even the same all the way round
    const measure = ([u, v, du, dv, near]) => { const set = near < 5 ? MORE : FEW; for (const [i, w] of set) for (const [j, q] of set) { const p = u + (1 + i) * du / 2, f = B(p, v + (1 + j) * dv / 2) * s * s * Math.PI * TAU * Math.sin(Math.PI * p) * du * dv * w * q / 4 * (flat ? 2 : 1); if (f > 0) out += f; else into += f; } };
    const tile = (u, v, du, dv) => { const a = u + du / 2; return [u, v, du, dv, nearest(use, at(a, v + dv / 2)) / (Math.max(Math.PI * du, TAU * dv * Math.sin(Math.PI * a)) * s)]; };      // and how many times its size the nearest wire is away
    const refine = list => { // cut the tiles close to a wire again and again, as long as it's worth it
      for (let deep = flat ? 9 : !use.some(p => p.kind === 'donut') ? 6 : quick ? 1 : 3; list.length; deep--) { const close = list.filter(t => t[4] < 0.9), last = !deep || 36 * close.length + count > (quick ? 9e3 : 45e3); for (const t of list) if (last || t[4] >= 0.9) measure(t); if (last) return; list = close.flatMap(([u, v, du, dv]) => [0, 0.5].flatMap(i => [0, 0.5].map(j => tile(u + i * du, v + j * dv, du / 2, dv / 2)))); }
    };
    const strip = (u, du, deep) => { const a = u + du / 2; if (deep < 12 && nearest(use, at(a, 0)) < 1.2 * Math.PI * du * s) { strip(u, du / 2, deep + 1); strip(a, du / 2, deep + 1); return; } for (const [i, w] of MORE) { const p = a + i * du / 2, f = B(p, 0) * s * s * Math.PI * TAU * Math.sin(Math.PI * p) * du * w / 2; if (f > 0) out += f; else into += f; } };
    const same = !x && use.every(p => p.kind === 'ring' || p.kind === 'coil'); if (same) for (let i = 0; i < n; i++) strip(i / n, 1 / n, 0); else refine(Array.from({ length: flat ? n * m / 2 : n * m }, (_, k) => tile(Math.floor(k / (flat ? m / 2 : m)) / n, k % (flat ? m / 2 : m) / m, 1 / n, 1 / m)));
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const u = i / n, v = j / m, du = 1 / n, dv = 1 / m, c = at(u + du / 2, v + dv / 2); tiles.push({ corners: [at(u, v), at(u + du, v), at(u + du, v + dv), at(u, v + dv)], centre: c, normal: [(c[0] - x) / s, c[1] / s, (c[2] - z) / s], D: B(u + du / 2, v + dv / 2) }); }
    return { out, into, net: out + into, tiles, count };
  }

  // ---------- One field line, from (x, y, z) along H (way = 1) or against it (-1). It ends where it comes back to its start, or
  // at the distance `far` from the middle.
  function trace(parts, x, y, z, far, way = 1) {
    const use = live(parts), rod = use.some(p => p.kind === 'rod'), room = p => rod ? Math.min(nearest(use, p), Math.hypot(p[0], p[1])) : nearest(use, p), start = [x, y, z], line = [start], dir = (a, b, c) => { const [p, q, r] = field(use, a, b, c), k = way / (Math.hypot(p, q, r) || 1); return [p * k, q * k, r * k]; };
    const first = dir(x, y, z); let p = start, long = 0, left = false; if (!use.length || !Math.hypot(...first)) return { line, closed: false };
    for (let n = 0; n < 2500; n++) {
      const h = Math.min(0.03 * far, Math.max(0.0015 * far, 0.2 * room(p))), a = n ? dir(...p) : first, b = dir(p[0] + h / 2 * a[0], p[1] + h / 2 * a[1], p[2] + h / 2 * a[2]), c = dir(p[0] + h / 2 * b[0], p[1] + h / 2 * b[1], p[2] + h / 2 * b[2]), d = dir(p[0] + h * c[0], p[1] + h * c[1], p[2] + h * c[2]);
      const next = p.map((v, j) => v + h / 6 * (a[j] + 2 * b[j] + 2 * c[j] + d[j])), side = q => (q[0] - x) * first[0] + (q[1] - y) * first[1] + (q[2] - z) * first[2], was = side(p), now = side(next); long += h;
      if (was < 0) left = true;                                                 // it has been behind its start: from now on it may come home
      if (left && was < 0 && now >= 0) { // it goes through the plane of its start again. Close by? Then spread what's missing over the whole line
        const f = was / (was - now), end = p.map((v, j) => v + (next[j] - v) * f), miss = end.map((v, j) => start[j] - v);
        if (Math.hypot(...miss) < 0.03 * long) { line.push(end); return { line: line.map((q, i) => q.map((v, j) => v + miss[j] * i / (line.length - 1))), closed: true }; }
      }
      p = next; line.push(p); if (Math.hypot(...p) > far) break;
    }
    return { line, closed: false };
  }

  return { MU0, add, pieces: (p, x, y, z, give) => CUT[p.kind](p, x, y, z, give), field, gap, on, closed, moment, turns, height, angle, path, around, through, touches, flux, trace };
})();
