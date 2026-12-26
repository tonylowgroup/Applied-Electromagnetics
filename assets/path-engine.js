// Lab 16, the physics: a charge in a magnetic field, the push on a wire, and the loop that turns. All in SI units.
// A path is stepped in time from F = q(E + u × B) alone (Runge-Kutta, fourth order). Radius, time for one lap, pitch and speed are read from
// the path afterwards, so nothing here knows the formulas that the page puts beside them.
const PathEngine = (() => {
  const e = 1.602e-19, KINDS = { proton: { q: e, m: 1.673e-27, name: 'proton' }, electron: { q: -e, m: 9.109e-31, name: 'electron' }, alpha: { q: 2 * e, m: 6.645e-27, name: 'alpha particle' } };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], add = (a, b, k = 1) => a.map((v, j) => v + k * b[j]), size = a => Math.hypot(...a), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  // ---------- One charge. w is its place and its velocity, [x, y, z, ux, uy, uz]; k is charge over mass; field(t, x, y, z) gives [E, B]
  function slope(w, k, t, field) { const [E, B] = field(t, w[0], w[1], w[2]), [ux, uy, uz] = [w[3], w[4], w[5]]; return [ux, uy, uz, k * (E[0] + uy * B[2] - uz * B[1]), k * (E[1] + uz * B[0] - ux * B[2]), k * (E[2] + ux * B[1] - uy * B[0])]; }
  function step(w, k, t, h, field) {
    const a = slope(w, k, t, field), b = slope(w.map((v, j) => v + h / 2 * a[j]), k, t + h / 2, field), c = slope(w.map((v, j) => v + h / 2 * b[j]), k, t + h / 2, field), d = slope(w.map((v, j) => v + h * c[j]), k, t + h, field);
    return w.map((v, j) => v + h / 6 * (a[j] + 2 * b[j] + 2 * c[j] + d[j]));
  }
  // A whole path: every dt one place and velocity. `fine` says how many smaller steps a stretch needs, and `stop` ends it early
  function fly(p, start, field, dt, n, { fine = () => 1, stop } = {}) {
    const { q, m } = KINDS[p], k = q / m, w = [start.slice()]; let end = '';
    for (let i = 0; i < n; i++) { let v = w[i]; const parts = fine(v); for (let j = 0; j < parts; j++) v = step(v, k, (i + j / parts) * dt, dt / parts, field); w.push(v); if (stop && (end = stop(v, w[i]))) break; }
    return { p, w, dt, n: w.length - 1, t1: (w.length - 1) * dt, end };
  }
  // The path between two steps: a cubic through the four steps around t
  const at = (r, t) => {
    const f = Math.min(r.n, Math.max(0, t / r.dt)), i = Math.min(r.n - 1, Math.floor(f)), g = f - i, a = r.w[i], b = r.w[i + 1]; if (i < 1 || i > r.n - 2 || !g) return g ? a.map((v, j) => v + (b[j] - v) * g) : a.slice();
    const o = r.w[i - 1], c = r.w[i + 2], k = [-g * (g - 1) * (g - 2) / 6, (g + 1) * (g - 1) * (g - 2) / 2, -(g + 1) * g * (g - 2) / 2, (g + 1) * g * (g - 1) / 6]; return a.map((v, j) => k[0] * o[j] + k[1] * v + k[2] * b[j] + k[3] * c[j]);
  };
  const speed = w => Math.hypot(w[3], w[4], w[5]), LIMIT = 0.04 * 2.998e8, tooFast = w => speed(w) > LIMIT ? 'fast' : '';      // beyond 4% of the speed of light, F = mass × a needs Einstein's corrections
  // The push, read from the path: mass times the change of velocity. Null where the path has just begun or ended
  function push(r, t) { const i = Math.min(r.n - 1, Math.max(1, Math.round(t / r.dt))), a = r.w[i - 1], b = r.w[i + 1], m = KINDS[r.p].m; return [3, 4, 5].map(j => m * (b[j] - a[j]) / (2 * r.dt)); }

  // ---------- 1. An even field along z. The start is chosen by the page
  const even = (Bz, Ey = 0) => { const E = [0, Ey, 0], B = [0, 0, Bz]; return () => [E, B]; };
  function circle({ p, u, a, B }, from, t1, n) { const c = a * Math.PI / 180; return fly(p, [...from, u * Math.sin(c), 0, u * Math.cos(c)], even(B), t1 / n, n); }
  // One lap, read from the path: the moment at which the velocity is the same again. The radius is half the largest distance from the start,
  // across z. `pitch` is the way along z in that time, `away` the way across it, and `middle` the centre of the circle
  function back(r) {
    const w = r.w, off = i => (w[i][3] - w[0][3]) ** 2 + (w[i][4] - w[0][4]) ** 2 + (w[i][5] - w[0][5]) ** 2; let top = 0, i = 1; if (off(1) + off(2) + off(Math.floor(r.n / 5)) < 1e-18 * speed(w[0]) ** 2) { const T = r.t1 / 3, e = at(r, T); return { T, r: 0, pitch: e[2] - w[0][2], away: Math.hypot(e[0] - w[0][0], e[1] - w[0][1]), middle: [0, 0, 0] }; }      // it flies straight on: there's no lap, but a way in a time
    for (; i < r.n; i++) { top = Math.max(top, off(i)); if (off(i) < 0.02 * top && off(i) <= off(i - 1) && off(i) <= off(i + 1)) break; } if (i >= r.n) return null;
    const [a, b, c] = [off(i - 1), off(i), off(i + 1)], g = (a - c) / (2 * (a - 2 * b + c)), T = (i + g) * r.dt, end = at(r, T); let far = 0, m = 0; for (let j = 1; j <= i; j++) { const d = Math.hypot(w[j][0] - w[0][0], w[j][1] - w[0][1]); if (d > far) { far = d; m = j; } }
    const d = j => Math.hypot(w[j][0] - w[0][0], w[j][1] - w[0][1]), k = m > 0 && m < i ? (d(m - 1) - d(m + 1)) / (2 * (d(m - 1) - 2 * d(m) + d(m + 1))) : 0; if (m > 0 && m < i) far = d(m) - (d(m - 1) - d(m + 1)) * k / 4;
    return { T, r: far / 2, pitch: end[2] - w[0][2], away: Math.hypot(end[0] - w[0][0], end[1] - w[0][1]), middle: [(w[0][0] + w[m][0]) / 2, (w[0][1] + w[m][1]) / 2, w[0][2]] };
  }

  // ---------- 2. E and B together, in a box with a slit at its end: 4.4 mm long, with metal plates 4 mm apart. B along z, E along y
  const BOX = { from: -0.0022, to: 0.0022, half: 0.002, wall: 0.0025, slit: 0.0001, start: -0.0028, out: 0.0035 };
  function filter({ p, u, E, B }) {
    const inside = [[0, E, 0], [0, 0, B]], none = [[0, 0, 0], [0, 0, 0]], field = (t, x, y) => x > BOX.from && x < BOX.to && Math.abs(y) < BOX.half ? inside : none, T = 2 * Math.PI * KINDS[p].m / Math.abs(KINDS[p].q * (B || 1e-9)), dt = Math.min((BOX.wall - BOX.start) / u / 600, T / 300);
    return fly(p, [BOX.start, 0, 0, u, 0, 0], field, dt, 6000, { stop(w, o) {
      if (o[0] < BOX.wall && w[0] >= BOX.wall) { const y = o[1] + (w[1] - o[1]) * (BOX.wall - o[0]) / (w[0] - o[0]); if (Math.abs(y) > BOX.slit) return y > 0 ? 'high' : 'low'; } if (w[0] >= BOX.out) return 'through';
      if (Math.abs(w[1]) >= BOX.half && w[0] > BOX.from && w[0] < BOX.to) return w[1] > 0 ? 'top' : 'bottom'; return w[0] < BOX.start - 1e-4 || Math.abs(w[1]) > 0.0031 ? 'back' : '';
    } });
  }
  const wallTime = r => { for (let i = 1; i <= r.n; i++) if (r.w[i][0] >= BOX.wall) return (i - 1 + (BOX.wall - r.w[i - 1][0]) / (r.w[i][0] - r.w[i - 1][0])) * r.dt; return r.t1; };      // when it reaches the wall with the slit
  const inBox = w => w[0] > BOX.from && w[0] < BOX.to && Math.abs(w[1]) < BOX.half;
  // The speed that gets through, found by trying: slower ones bend to one side, faster ones to the other, so halve the range until both meet
  function rightSpeed(p, E, B) {
    const side = u => { const r = filter({ p, u, E, B }); let most = 0; for (const w of r.w) if (inBox(w) && Math.abs(w[1]) > Math.abs(most)) most = w[1]; return Math.sign(most); };
    let a = Math.log(1e4), b = Math.log(2e7); if (!E || !B) return null; const low = side(1e4); if (low === side(2e7)) return null; for (let i = 0; i < 22; i++) { const c = (a + b) / 2, s = side(Math.exp(c)); if (s === low) a = c; else b = c; } return Math.exp((a + b) / 2);
  }

  // ---------- 3. The cyclotron: a proton starts in the middle of a gap, 1 cm wide, whose voltage swings as a cosine
  const DEE = { R: 0.25, gap: 0.01 };
  function cyclotron({ f, U, B }) { // `cross` lists its visits to the gap, the start included
    const { q, m } = KINDS.proton, laps = Math.round(Math.min(30, Math.max(8, q * (B * DEE.R) ** 2 / (2 * m) / U * 0.95))), T = 2 * Math.PI * m / (q * B), dt = T / 240, B_ = [0, 0, B], none = [0, 0, 0], field = (t, x, y) => [Math.abs(x) < DEE.gap / 2 && Math.hypot(x, y) < DEE.R ? [U * Math.cos(2 * Math.PI * f * t) / DEE.gap, 0, 0] : none, B_];
    const r = fly('proton', [0, 0, 0, 0, 0, 0], field, dt, 240 * laps, { fine: w => Math.abs(w[0]) < 0.6 * DEE.gap + 1.2 * Math.abs(w[3]) * dt ? 12 : 1, stop: w => Math.hypot(w[0], w[1]) >= DEE.R ? 'out' : '' }), cross = [], energy = i => 0.5 * m * speed(r.w[i]) ** 2, out = i => Math.abs(r.w[i][0]) > DEE.gap / 2;
    // each visit to the gap: from the last place before it to the first one after it. `through`: it has come out on the other side. `gain`: what it has gained
    for (let i = 1, last = 0; i <= r.n; i++) if (out(i)) {
      if (i - last > 1 || r.w[i][0] * r.w[last][0] < 0) { let k = last, best = Infinity; for (let j = last; j < i; j++) { const v = r.w[j][0] * r.w[j + 1][0] <= 0 ? 0 : Math.min(Math.abs(r.w[j][0]), Math.abs(r.w[j + 1][0])); if (v < best) { best = v; k = j; } } const [x, y] = [r.w[k][0], r.w[k + 1][0]], t = last ? (k + (x * y <= 0 ? x / (x - y) : Math.abs(x) < Math.abs(y) ? 0 : 1)) * dt : 0; cross.push({ t, done: i * dt, U: U * Math.cos(2 * Math.PI * f * t), through: !last || x * y <= 0 && r.w[i][0] * r.w[last][0] < 0, gain: energy(i) - energy(last) }); }
      last = i;
    }
    let top = 0; for (const w of r.w) top = Math.max(top, speed(w)); return Object.assign(r, { cross, top, f, U, laps });
  }
  // How fast the path turns at the last place before t where it was well inside a half: turns each second, speed and radius, all read from the path
  function turnRate(r, t) {
    const inside = w => Math.abs(w[0]) > DEE.gap / 2 && Math.hypot(w[0], w[1]) < DEE.R; let i = Math.min(r.n - 1, Math.max(1, Math.round(t / r.dt))); for (; i > 1; i--) if (inside(r.w[i - 1]) && inside(r.w[i]) && inside(r.w[i + 1])) break; if (i <= 1) return null;
    const a = r.w[i - 1], b = r.w[i + 1], d = Math.abs(Math.atan2(a[3] * b[4] - a[4] * b[3], a[3] * b[3] + a[4] * b[4])) / (2 * r.dt), u = speed(r.w[i]); return { f: d / (2 * Math.PI), u, r: u / d };
  }

  // ---------- 4. A wire of copper, 1 mm² thick, in an even field along z. It lies in the plane of x and z, at the angle a to B
  const COPPER = { n: 8.49e28, A: 1e-6 };
  function evenly(shape) { // the same line, but now equal steps of f are equal steps along the wire, because the electrons drift equally fast everywhere
    const N = 4000, M = 960, way = [0], U = []; for (let i = 0; i < N; i++) { const a = shape(i / N), b = shape((i + 1) / N); way.push(way[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    for (let k = 0, j = 0; k <= M; k++) { const to = way[N] * k / M; while (j < N - 1 && way[j + 1] < to) j++; U.push((j + (to - way[j]) / (way[j + 1] - way[j])) / N); }
    return f => { const i = Math.min(M - 1, Math.floor(f * M)); return shape(U[i] + (U[i + 1] - U[i]) * (f * M - i)); };
  }
  function oneWide(shape) { const xs = [], ys = []; for (let i = 0; i < 4000; i++) { const [x, y] = shape(i / 4000); xs.push(x); ys.push(y); } const [a, b, c, d] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]; return f => { const [x, y] = shape(f); return [(x - a) / (b - a), (y - (c + d) / 2) / (b - a)]; }; }      // a closed line, drawn to the width 1
  const FORMS = { // a wire of length 1 from (0, 0): along the line between its ends, and across it
    straight: f => [f, 0], bent: evenly(f => [f + 0.1 * Math.sin(2 * Math.PI * f), 0.34 * Math.sin(Math.PI * f) + 0.09 * Math.sin(3 * Math.PI * f)]),
    closed: evenly(oneWide(f => { const t = 2 * Math.PI * f, r = 1 + 0.2 * Math.cos(2 * t + 0.6) + 0.12 * Math.cos(3 * t); return [-r * Math.cos(t), r * Math.sin(t)]; })),
  };
  function wire({ way, I, B, L, a }, pieces = 240) { // the push on every short piece, and their sum
    const c = a * Math.PI / 180, along = [Math.sin(c), 0, Math.cos(c)], place = f => { const [x, y] = FORMS[way](f); return along.map((v, j) => (x - 0.5) * L * v + (j === 1 ? y * L : 0)); }, list = []; let sum = [0, 0, 0], length = 0;
    for (let i = 0; i < pieces; i++) { const p = place(i / pieces), r = place((i + 1) / pieces), dl = add(r, p, -1), F = cross(dl, [0, 0, B]).map(v => v * I); sum = add(sum, F); length += size(dl); list.push({ p, r, dl, F }); }
    const drift = I / (COPPER.n * COPPER.A * e), count = COPPER.n * COPPER.A * length; return { list, sum, length, along, place, drift, count, each: e * Math.abs(drift * B * Math.sin(c)) };
  }

  // ---------- 5. A flat loop on an axle along y, in an even field along x. m stands at the angle a to B
  const COIL = { mass: 1.79e-3, brake: 1.273e-4, gap: 5 * Math.PI / 180 };      // one metre of its wire weighs 1.79 g. The load brakes with 0.0127 N·m at 100 rad/s
  const sides = A => { const w = Math.sqrt(A * 0.8), l = Math.sqrt(A / 0.8); return { w, l }; };                       // 4 cm by 5 cm for 20 cm²
  function loop({ I, B, N, A }, a, omega = 0) { // all four sides: the push on each, how it turns the loop, and what the moving charges in the wire feel
    const { w, l } = sides(A), n = [Math.cos(a), 0, Math.sin(a)], arm = [n[2], 0, -n[0]], B_ = [B, 0, 0], y = [0, 1, 0], spin = [0, -omega, 0], list = [];
    for (const [c, d] of [[arm.map(v => v * w / 2), y.map(v => v * l)], [y.map(v => v * l / 2), arm.map(v => -v * w)], [arm.map(v => -v * w / 2), y.map(v => -v * l)], [y.map(v => -v * l / 2), arm.map(v => v * w)]]) { const F = cross(d, B_).map(v => v * N * I), u = cross(spin, c); list.push({ c, d, F, u, turn: cross(c, F), back: N * dot(cross(u, B_), d), work: dot(F, u) }); }
    return { list, n, arm, w, l, T: list.reduce((s, q) => s + q.turn[1], 0), back: list.reduce((s, q) => s + q.back, 0), work: list.reduce((s, q) => s + q.work, 0), F: list.reduce((s, q) => add(s, q.F), [0, 0, 0]) };
  }
  // Let it go: it swings, or a commutator turns the current round whenever m passes B
  const inertia = ({ N, A }) => { const { w, l } = sides(A); return N * COIL.mass * (2 * l * (w / 2) ** 2 + 2 * w ** 3 / 12); };
  function current(s, a) { if (s.way !== 'motor') return s.I; const v = Math.sin(a); return Math.abs(v) < Math.sin(COIL.gap) ? 0 : s.I * Math.sign(v); }
  function turning(s, t1, n) {
    const J = inertia(s), f = ([a, o]) => [o, (-loop({ ...s, I: current(s, a) }, a).T - COIL.brake * o) / J], dt = t1 / n, w = [[s.a * Math.PI / 180, 0]], parts = Math.max(2, Math.ceil(dt * COIL.brake / J / 1.2), Math.ceil(dt * Math.sqrt(Math.abs(loop(s, Math.PI / 2).T) / J) / 0.2)), h = dt / parts, mix = (v, d, k) => [v[0] + k * d[0], v[1] + k * d[1]];
    for (let i = 0; i < n; i++) { let v = w[i]; for (let j = 0; j < parts; j++) { const a = f(v), b = f(mix(v, a, h / 2)), c = f(mix(v, b, h / 2)), d = f(mix(v, c, h)); v = [v[0] + h / 6 * (a[0] + 2 * b[0] + 2 * c[0] + d[0]), v[1] + h / 6 * (a[1] + 2 * b[1] + 2 * c[1] + d[1])]; } w.push(v); }
    const volts = v => { const I = current(s, v[0]); return -loop({ ...s, I }, v[0], v[1]).back * Math.sign(I); };      // what the battery has to add
    return { w, dt, n, t1, volts, V: w.map(volts) };
  }

  return { KINDS, e, cross, add, size, dot, fly, at, speed, LIMIT, tooFast, push, circle, even, back, BOX, filter, wallTime, inBox, rightSpeed, DEE, cyclotron, turnRate, COPPER, FORMS, wire, COIL, sides, loop, inertia, current, turning };
})();
