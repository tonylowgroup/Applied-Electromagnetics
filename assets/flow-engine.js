// Lab 13: flows and fields, and three ways to measure them. No drawing here.
// The lab's own readings come from adding up: the flow through the six walls of a real cube, the push along the four sides of a
// square loop, or two thermometers one centimetre apart. The slopes, which the equations need, are kept apart from that.
// Walls and sides are cut into short pieces, shorter where the field changes fast. A loop in a field without curl, or a box in one
// without a source, reads less than 1/10 000 of what its sides or walls add up to, wherever it stands and however large it is.
// Everything is in SI units, temperatures in °C. The picture is the plane z = 0, seen from +z, and plus means anticlockwise.
const FlowEngine = (() => {
  const EPS0 = 8.8541878128e-12, MU0 = 1.25663706212e-6, K = 1 / (4 * Math.PI * EPS0), TAU = 2 * Math.PI;

  // ---------- The fields. at(x, y, z) gives the arrow, slopes(x, y, z) the nine slopes, d(component)/d(direction), and lumps the
  // places where the source or the swirl sits: [kind, x, y, radius, strength], for a round column, a ball or a single point
  const swirl = (x, y, f) => [-y * f, x * f, 0], O = () => [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  const Q = 1e-9, RB = 0.1, kQ = K * Q, I = 10, RW = 0.01, W0 = MU0 * I / TAU, KV = 0.02, SPIN = 2;
  const pointSlopes = (x, y, z) => { const R2 = x * x + y * y + z * z, R3 = R2 ** 1.5, p = [x, y, z]; return O().map((row, i) => row.map((_, j) => kQ * ((i === j ? 1 : 0) - 3 * p[i] * p[j] / R2) / R3)); };
  const lineSlopes = (x, y, k) => { const r2 = x * x + y * y, r4 = r2 * r2; return [[2 * k * x * y / r4, k * (y * y - x * x) / r4, 0], [k * (y * y - x * x) / r4, -2 * k * x * y / r4, 0], [0, 0, 0]]; };   // of k (−y, x) / r²
  const FIELDS = {
    point: { of: 'E', at: (x, y, z) => { const f = kQ / (x * x + y * y + z * z) ** 1.5; return [x * f, y * f, z * f]; }, slopes: pointSlopes, core: 'point', radial: R2 => kQ / R2 ** 1.5, lumps: [['point', 0, 0, 0, Q / EPS0]] },
    ball: { of: 'E', at: (x, y, z) => { const f = kQ / Math.max(RB * RB * RB, (x * x + y * y + z * z) ** 1.5); return [x * f, y * f, z * f]; }, slopes: (x, y, z) => { if (x * x + y * y + z * z > RB * RB) return pointSlopes(x, y, z); const m = O(); for (const i of [0, 1, 2]) m[i][i] = kQ / RB ** 3; return m; }, edge: RB, radial: R2 => kQ / Math.max(RB * RB * RB, R2 ** 1.5), lumps: [['ball', 0, 0, RB, 3 * kQ / RB ** 3]] },
    grow: { of: 'E', at: x => [200 * x, 0, 0], slopes: () => { const m = O(); m[0][0] = 200; return m; }, lumps: [['all', 0, 0, 0, 200]] },
    river: { of: 'v', at: (x, y) => [Math.abs(y) < 1 ? 2 * (1 - y * y) : 0, 0, 0], slopes: (x, y) => { const m = O(); m[0][1] = -4 * y; return m; }, curl: (x, y) => 4 * y },
    whirl: { of: 'v', at: (x, y) => swirl(x, y, KV / (x * x + y * y)), slopes: (x, y) => lineSlopes(x, y, KV), core: 'line', turn: r2 => KV / r2, lumps: [['line', 0, 0, 0, TAU * KV]] },
    bowl: { of: 'v', at: (x, y) => swirl(x, y, SPIN), slopes: () => { const m = O(); m[0][1] = -SPIN; m[1][0] = SPIN; return m; }, lumps: [['all', 0, 0, 0, 2 * SPIN]] },
    wire: { of: 'B', at: (x, y) => swirl(x, y, W0 / Math.max(RW * RW, x * x + y * y)), slopes: (x, y) => { if (x * x + y * y > RW * RW) return lineSlopes(x, y, W0); const m = O(), f = W0 / RW ** 2; m[0][1] = -f; m[1][0] = f; return m; }, edge: RW, lumps: [['column', 0, 0, RW, 2 * W0 / RW ** 2]] }
  };
  // Your own: v_x = a + b x + c y, v_y = d + e x + f y
  const own = ([a, b, c, d, e, f]) => ({ of: 'v', at: (x, y) => [a + b * x + c * y, d + e * x + f * y, 0], slopes: () => [[b, c, 0], [e, f, 0], [0, 0, 0]], lumps: [['all', 0, 0, 0, 0]] });

  // A pond with hidden springs, drains and stirrers: round patches of the same strength everywhere inside, and a slow drift
  function pond(seed) {
    let n = (seed * 7919 + 13) >>> 0; const rnd = () => { n = (n + 0x6D2B79F5) >>> 0; let t = n; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const kinds = ['source', 'left', rnd() < 0.5 ? 'drain' : 'right', ['source', 'drain', 'left', 'right'][Math.floor(4 * rnd())]], list = []; let tries = 0;
    while (list.length < 4 && tries++ < 4000) {
      const r = 0.1 + 0.05 * rnd(), x = -0.52 + 1.04 * rnd(), y = -0.36 + 0.72 * rnd(); if (list.some(p => Math.hypot(p.x - x, p.y - y) < p.r + r + 0.1)) continue;
      const kind = kinds[list.length]; list.push({ kind, x, y, r, s: (2 + Math.floor(3 * rnd())) * (kind === 'source' || kind === 'left' ? 1 : -1), turns: kind === 'left' || kind === 'right' });
    }
    const way = TAU * rnd(), U = [0.05 * Math.cos(way), 0.05 * Math.sin(way)];
    return { of: 'v', list, at: (x, y) => { let a = U[0], b = U[1]; for (const p of list) { const X = x - p.x, Y = y - p.y, f = p.s / 2 * p.r * p.r / Math.max(p.r * p.r, X * X + Y * Y); if (p.turns) { a -= Y * f; b += X * f; } else { a += X * f; b += Y * f; } } return [a, b, 0]; },
      slopes: (x, y) => { const m = O(); for (const p of list) { const X = x - p.x, Y = y - p.y, r2 = X * X + Y * Y, h = p.s / 2, inn = r2 < p.r * p.r, k = h * p.r * p.r, s = inn ? [[h, 0], [0, h]] : [[k * (Y * Y - X * X) / r2 ** 2, -2 * k * X * Y / r2 ** 2], [-2 * k * X * Y / r2 ** 2, k * (X * X - Y * Y) / r2 ** 2]]; const q = p.turns ? [[-s[1][0], -s[1][1]], [s[0][0], s[0][1]]] : s; for (const i of [0, 1]) for (const j of [0, 1]) m[i][j] += q[i][j]; } return m; },
      lumps: list.map(p => ['column', p.x, p.y, p.r, p.s, p.turns]), edges: list };
  }

  // ---------- The slopes, put together: these are the equations' side
  const divergence = m => m[0][0] + m[1][1] + m[2][2], curl = m => m[1][0] - m[0][1];                                        // the z part: about an axis that points at you

  // ---------- Adding up along walls and rims
  const legendre = n => { const x = [], w = []; for (let i = 0; i < n; i++) { let t = Math.cos(Math.PI * (i + 0.75) / (n + 0.5)), d; for (let q = 0; q < 60; q++) { let a = 1, b = t; for (let k = 2; k <= n; k++) [a, b] = [b, ((2 * k - 1) * t * b - (k - 1) * a) / k]; d = n * (t * b - a) / (t * t - 1); const s = b / d; t -= s; if (Math.abs(s) < 1e-15) break; } x.push(t); w.push(2 / ((1 - t * t) * d * d)); } return { x, w }; };
  const GL = { 6: legendre(6), 12: legendre(12) };
  // Places and weights along a side from a to b, piece by piece, with n places in each piece. `d` is how close the side comes to a
  // point charge or to the middle of the ideal whirlpool, at the place 0: there the pieces get short, because the field changes fast.
  // Elsewhere a piece ends wherever the side enters or leaves a round patch, `stops`, and none is longer than `most`
  function along(a, b, n, { d, stops = [], most = Infinity } = {}) {
    const { x, w } = GL[n], out = [], cut = (from, to, pieces, put) => { const h = (to - from) / pieces / 2; for (let i = 0; i < pieces; i++) for (let j = 0; j < n; j++) put(from + h * (2 * i + 1 + x[j]), h * w[j]); };
    if (d !== undefined) { const A = Math.asinh(a / d), B = Math.asinh(b / d); cut(A, B, Math.max(1, Math.ceil((B - A) / 3)), (q, h) => out.push([d * Math.sinh(q), h * d * Math.cosh(q)])); return out; }
    const ends = [a, ...stops.filter(t => t > a && t < b).sort((p, q) => p - q), b]; for (let i = 1; i < ends.length; i++) cut(ends[i - 1], ends[i], Math.max(1, Math.ceil((ends[i] - ends[i - 1]) / most - 1e-9)), (q, h) => out.push([q, h])); return out;
  }
  const both = q => q > 0 ? [-Math.sqrt(q), Math.sqrt(q)] : [], patches = F => F.edges || (F.edge ? [{ x: 0, y: 0, r: F.edge }] : []);
  // One part of the field, added up along a straight side in the plane z = 0. The side runs along `axis`, and c is its other coordinate
  function run(F, axis, part, c, from, to, n) {
    const list = patches(F), how = F.core ? { d: Math.max(Math.abs(c), 1e-5 * (to - from)) } : { stops: list.flatMap(p => { const [u, v] = axis ? [p.y, p.x] : [p.x, p.y]; return both(p.r * p.r - (c - v) ** 2).map(t => u + t); }), most: list.length ? 2 * Math.min(...list.map(p => p.r)) : Infinity };
    let sum = 0; for (const [u, w] of along(from, to, n, how)) sum += (axis ? F.at(c, u, 0) : F.at(u, c, 0))[part] * w; return sum;
  }
  // A field that points away from the middle, through a flat wall at the distance p from it: the arrow is f(R²) times the place
  function through(F, p, [u0, u1], [v0, v1], n) {
    const rest = F.edge ? F.edge * F.edge - p * p : 0, near = Math.max(Math.abs(p), 1e-5 * (u1 - u0)), f = F.radial; let sum = 0;
    for (const [v, wv] of along(v0, v1, n, F.core ? { d: near } : { stops: [rest, rest - u0 * u0, rest - u1 * u1].flatMap(both) })) { const q = p * p + v * v; let row = 0; for (const [u, wu] of along(u0, u1, n, F.core ? { d: Math.hypot(near, v) } : { stops: both(rest - v * v) })) row += f(q + u * u) * wu; sum += row * wv; }
    return p * sum;
  }
  // The net flow out of a box with its middle at (x, y, 0) and the sides a, b, c: wall by wall, plus means out. The front and the
  // back are alike, because every field here is the same on both sides of the picture's plane
  function box(F, [x, y], [a, b = a, c = a], n = 12) {
    const X = [x - a / 2, x + a / 2], Y = [y - b / 2, y + b / 2], half = [0, c / 2], wall = (axis, j) => { const at = axis ? Y[j] : X[j], side = axis ? X : Y; return (j ? 1 : -1) * (F.radial ? 2 * through(F, at, side, half, n) : c * run(F, 1 - axis, axis, at, ...side, n)); };
    const walls = { right: wall(0, 1), left: wall(0, 0), top: wall(1, 1), bottom: wall(1, 0), ends: F.radial ? 2 * through(F, c / 2, X, Y, n) : 0 };
    const net = walls.right + walls.left + walls.top + walls.bottom + walls.ends, volume = a * b * c; return { walls, net, volume, per: net / volume, cut: cuts(F, [x, y, 0], [a, b, c]) };
  }
  // Once around a flat loop, anticlockwise as seen from +z: side by side, plus means that the field is with you
  function loop(F, [x, y], [a, b = a]) {
    const n = 12, X = [x - a / 2, x + a / 2], Y = [y - b / 2, y + b / 2], sides = { bottom: run(F, 0, 0, Y[0], ...X, n), right: run(F, 1, 1, X[1], ...Y, n), top: -run(F, 0, 0, Y[1], ...X, n), left: -run(F, 1, 1, X[0], ...Y, n) };
    const net = sides.bottom + sides.right + sides.top + sides.left; return { sides, net, area: a * b, per: net / (a * b), cut: cuts(F, [x, y, 0], [a, b, a]) };
  }
  // Does a wall run through the point charge, or a side through the middle of the whirlpool?
  const cuts = (F, c, s) => { if (!F.core) return false; const d = [0, 1, ...F.core === 'point' ? [2] : []].map(k => Math.abs(c[k]) - s[k] / 2), t = 2e-3 * s[0]; return d.every(v => v < t) && d.some(v => Math.abs(v) < t); };
  // A light paddle wheel turns with the water around it: the mean speed along its rim, over its radius
  const wheel = (F, x, y, r, n = 24) => { if (F.core) n = Math.round(Math.min(3000, Math.max(n, 12 / Math.abs(Math.log(Math.max(1e-9, Math.hypot(x, y)) / r))))); let sum = 0; for (let j = 0; j < n; j++) { const a = TAU * j / n, c = Math.cos(a), s = Math.sin(a), v = F.at(x + r * c, y + r * s, 0); sum += v[1] * c - v[0] * s; } return sum / n / r; };

  // ---------- The other side of the two theorems: everything that sits inside, added up from the known sources and swirls
  const span = (f, a, b, n) => { const h = (b - a) / n; let s = 0; for (let i = 0; i < n; i++) s += f(a + (i + 0.5) * h); return s * h; };
  const cover = (lo, hi, half) => Math.max(0, Math.min(hi, half) - Math.max(lo, -half));                                       // how much of [lo, hi] lies in [−half, half]
  const disc = (x, y, a, b, r) => { const from = Math.max(x - a / 2, -r), to = Math.min(x + a / 2, r); if (to <= from) return 0; const A = Math.asin(from / r), B = Math.asin(to / r); return span(t => cover(y - b / 2, y + b / 2, r * Math.cos(t)) * r * Math.cos(t), A, B, 600); };
  function inside(F, kind, [x, y], a) {                                                                                       // kind: 'box' or 'loop'
    const m = F.slopes(x, y, 0); let sum = 0;
    if (F.curl) return kind === 'loop' ? F.curl(x, y) * a * a : 0;                                                          // the river: the swirl changes evenly across it
    for (const [what, px, py, r, s, turns] of F.lumps) {
      const X = x - px, Y = y - py, mine = kind === 'box' ? F.of === 'E' || turns === false : F.of === 'B' || F.core === 'line' || turns === true;
      if (what === 'all') { sum += kind === 'box' ? divergence(m) * a ** 3 : curl(m) * a * a; continue; }
      if (!mine) continue;
      if (what === 'point' || what === 'line') { if (Math.max(Math.abs(X), Math.abs(Y)) < a / 2) sum += s; }
      else if (what === 'column') sum += s * disc(X, Y, a, a, r) * (kind === 'box' ? a : 1);
      else sum += s * span(z => { const q = r * r - z * z; return q > 0 ? disc(X, Y, a, a, Math.sqrt(q)) : 0; }, 0, Math.min(r, a / 2), 80) * 2;
    }
    return sum;
  }
  // Is there a jump inside the tool, such as the edge of the ball? Then the slopes in the middle don't tell the whole story. Only jumps
  // of what the tool measures count: at the surface of the wire, the curl of B jumps, but its divergence is zero on both sides
  const jumps = (F, kind, p) => p ? p.turns === (kind === 'loop') : (F.of === 'E') === (kind === 'box');
  const smooth = (F, [x, y], a, kind) => { const h = a / 2, test = (px, py, r) => { const X = Math.abs(x - px), Y = Math.abs(y - py), far = Math.hypot(X + h, Y + h, kind === 'box' && F.of === 'E' ? h : 0), near = Math.hypot(Math.max(0, X - h), Math.max(0, Y - h)); return far <= r + 1e-12 || near >= r - 1e-12; }; if (F.core) return Math.max(Math.abs(x), Math.abs(y)) > h; if (F.edge) return !jumps(F, kind) || test(0, 0, F.edge); if (F.edges) return F.edges.every(p => !jumps(F, kind, p) || test(p.x, p.y, p.r)); return true; };

  // ---------- Dots that drift with the water, and stay evenly spread. As much water comes in at an edge of the picture, so many dots
  // come in there. A spring makes dots, and a drain takes them. So a crowd or a gap never says anything that isn't so
  function Drifters([x0, x1, y0, y1], many, rnd = Math.random) {
    const area = (x1 - x0) * (y1 - y0), MOST = 8, PIECES = 14, anywhere = () => [x0 + (x1 - x0) * rnd(), y0 + (y1 - y0) * rnd()], times = v => Math.floor(v) + (rnd() < v % 1 ? 1 : 0), born = ([x, y], t) => ({ x, y, t });
    let list = Array.from({ length: many }, () => born(anywhere(), 1));
    return { get list() { return list; }, step(F, q, dt) { // q: how long for the water, dt: how long for the eye. t is how long a dot has been there
      const next = [], div = (x, y) => F.core ? 0 : divergence(F.slopes(x, y, 0));
      for (const p of list) {
        if (F.turn) { const a = F.turn(p.x * p.x + p.y * p.y) * q, c = Math.cos(a), s = Math.sin(a); [p.x, p.y] = [p.x * c - p.y * s, p.x * s + p.y * c]; } else { const a = F.at(p.x, p.y, 0), b = F.at(p.x + a[0] * q / 2, p.y + a[1] * q / 2, 0); p.x += b[0] * q; p.y += b[1] * q; }
        p.t += dt; if (!(p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1 || rnd() < -div(p.x, p.y) * q)) next.push(p);
      }
      for (const [axis, at, sign, from, to] of [[0, x0, 1, y0, y1], [0, x1, -1, y0, y1], [1, y0, 1, x0, x1], [1, y1, -1, x0, x1]]) for (let j = 0; j < PIECES; j++) {
        const h = (to - from) / PIECES, u = from + (j + rnd()) * h, v = sign * (axis ? F.at(u, at, 0) : F.at(at, u, 0))[axis]; if (v > 0) for (let n = times(many / area * v * h * q); n > 0; n--) { const w = at + sign * v * q * rnd(); next.push(born(axis ? [u, w] : [w, u], 1)); }
      }
      for (let n = times(many * MOST * q); n > 0; n--) { const p = anywhere(); if (rnd() * MOST < div(...p)) next.push(born(p, 0)); }
      list = next.length > 3 * many ? next.slice(-3 * many) : next;
    } };
  }

  // ---------- The warm plate, 1.6 m by 0.9 m: two warm spots. At (2 cm, −8 cm) it has the lecture's 32 °C, 30 K/m and 40 K/m
  const PLATE = { w: 1.6, h: 0.9, spots: [[24, 0.20133489, 0.2, 0.26771158, 0.29027941], [9, -0.5, 0.22, 0.17, 0.17]] };
  const T = (x, y) => PLATE.spots.reduce((s, [A, a, b, p, q]) => s + A * Math.exp(-((x - a) ** 2) / (2 * p * p) - (y - b) ** 2 / (2 * q * q)), 20);
  const grad = (x, y) => PLATE.spots.reduce((s, [A, a, b, p, q]) => { const f = A * Math.exp(-((x - a) ** 2) / (2 * p * p) - (y - b) ** 2 / (2 * q * q)); return [s[0] - f * (x - a) / (p * p), s[1] - f * (y - b) / (q * q)]; }, [0, 0]);
  const STEP = 0.01;                                                                                                          // the two thermometers are 1 cm apart, with the robot's place in the middle
  const step = (x, y, deg) => { const c = Math.cos(deg * Math.PI / 180) * STEP / 2, s = Math.sin(deg * Math.PI / 180) * STEP / 2; return T(x + c, y + s) - T(x - c, y - s); };
  function steepest(x, y) { // by trying: a full turn in steps of 5°, then finer and finer
    let best = 0, most = -Infinity; for (let a = 0; a < 360; a += 5) { const v = step(x, y, a); if (v > most) { most = v; best = a; } }
    for (let h = 2.5; h > 1e-4; h /= 2) for (const a of [best - h, best + h]) { const v = step(x, y, a); if (v > most) { most = v; best = a; } }
    return { angle: (best + 360) % 360, gain: most };
  }
  // Two thermometers can't see where it's flat on their own scale: below this many kelvins for 1 cm the lab says "level"
  // Near the top, a whole step leads down on the other side. Then the steps get shorter, until the robot stands on the top itself
  function climb(x, y, most = 400) { const path = [[x, y]]; let sum = 0, h = STEP; for (let i = 0; i < most && h > 2e-5; i++) { const { angle, gain } = steepest(x, y), a = angle * Math.PI / 180, X = x + h * Math.cos(a), Y = y + h * Math.sin(a), up = T(X, Y) - T(x, y); if (gain < 1e-5) break; if (up <= 0 || Math.abs(X) > PLATE.w / 2 || Math.abs(Y) > PLATE.h / 2) { h /= 2; continue; } sum += up; [x, y] = [X, Y]; path.push([x, y]); } return { path, sum }; }

  return { FIELDS, own, pond, divergence, curl, box, loop, wheel, inside, smooth, Drifters, PLATE, T, grad, step, steepest, climb, STEP, EPS0, MU0, RB, RW };
})();
if (typeof module !== 'undefined') module.exports = FlowEngine;
