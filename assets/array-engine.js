// Lab 11, the physics: many small antennas in a row or in a flat panel. Lengths are in wavelengths, and angles in degrees outside
// and in rad inside. The row lies along x, the panel in the plane of x and y, and z is straight ahead.
//
// What the lab “measures” is always a sum: the waves of all antennas, one by one, each with its own path to the place far away. The
// whole power is the sum over all directions. The lecture's formulas are further down, under “Formulas”, and are only compared.
const ArrayEngine = (() => {
  const TAU = 2 * Math.PI, RAD = Math.PI / 180, FREQ = 12e9, C = 3e8, LAMBDA = C / FREQ, PERIOD = 1 / FREQ;
  const cap = (v, a, b) => Math.min(b, Math.max(a, v)), sin = t => t === 180 || t === 0 ? 0 : Math.sin(t * RAD), cos = t => t === 90 ? 0 : Math.cos(t * RAD);

  // ---------- One antenna: how much of its strongest power density it sends in the direction t from its own line, which is the line of the row
  const ONE = {
    dot: () => 1,
    short: u => 1 - u * u,
    half: u => { const s = 1 - u * u; return s < 1e-12 ? 0 : Math.cos(Math.PI / 2 * u) ** 2 / s; },       // (29.3)
  };

  // ---------- The sizes of the antennas, from the left end to the right end
  function sizes(name, N) {
    if (name === 'ends') return Array.from({ length: N }, (_, n) => 1 - Math.abs(2 * n - N + 1) / (N + 1));      // weaker towards the ends, in even steps
    if (name === 'binomial') { const a = [1]; for (let n = 1; n < N; n++) a.push(a[n - 1] * (N - n) / n); const top = Math.max(...a); return a.map(v => v / top); }
    return Array(N).fill(1);
  }

  // An array: how many, how far apart, how strong each one is, and how far its arrow is set back (in degrees). In a panel, `rows`
  // says the same for the other direction, and is null for a single row.
  function build({ N, d, turn, turn2 = 0, type = 'dot', form = 'row', taper = 'even', a = null, own = null }) {
    const even = sizes(taper, N), size = a || even, x = even.map((_, n) => (n - (N - 1) / 2) * d), line = (a, back) => ({ d, x, a, back, re: a.map((v, n) => v * Math.cos(back[n])), im: a.map((v, n) => -v * Math.sin(back[n])) });      // each antenna's own arrow
    return { N, type, ...line(size, even.map((_, n) => (n * turn + (own ? own[n] || 0 : 0)) * RAD)), rows: form === 'panel' ? line(even, even.map((_, n) => n * turn2 * RAD)) : null };
  }
  const total = q => q.a.reduce((m, v) => m + v, 0);

  // The arrows of a row in the direction whose cosine to the row is u, added up and squared. Each antenna is d·u wavelengths nearer
  // than its left neighbour, so the sum so far is turned back by that much before the next arrow is added
  function square(q, u) { const t = -TAU * q.d * u, c = Math.cos(t), s = Math.sin(t); let re = 0, im = 0; for (let n = 0; n < q.re.length; n++) { const x = re * c - im * s + q.re[n]; im = re * s + im * c + q.im[n]; re = x; } return re * re + im * im; }
  // The power density far away in the direction (u, v), compared with one antenna alone in its best direction
  const power = (q, u, v = 0) => ONE[q.type](cap(u, -1, 1)) * square(q, u) * (q.rows ? square(q.rows, v) : 1);
  // The same along a cut: a half circle from one end of the row (0°) to the other (180°), leaning by `lean` rad towards y
  const along = (q, t, lean = 0) => power(q, cos(t), lean ? sin(t) * Math.sin(lean) : 0);

  // ---------- The measuring: the waves of all antennas at a place that's really there, R wavelengths away
  function measure(q, t, lean = 0, R = 2e6) {
    const P = [R * cos(t), R * sin(t) * Math.sin(lean), R * sin(t) * Math.cos(lean)], one = Math.sqrt(ONE[q.type](cos(t))), ys = q.rows || { x: [0], a: [1], back: [0] }, arrows = [], ways = [];
    let re = 0, im = 0;
    for (let n = 0; n < q.x.length; n++) {
      let ar = 0, ai = 0;
      for (let m = 0; m < ys.x.length; m++) {
        const dx = P[0] - q.x[n], dy = P[1] - ys.x[m], way = Math.hypot(dx, dy, P[2]), less = (2 * (P[0] * q.x[n] + P[1] * ys.x[m]) - q.x[n] ** 2 - ys.x[m] ** 2) / (R + way), turn = TAU * less - q.back[n] - ys.back[m], size = q.a[n] * ys.a[m] * one * R / way;      // `less` is how much shorter the way is than R
        ar += size * Math.cos(turn); ai += size * Math.sin(turn); if (!m) ways.push(less);
      }
      arrows.push([ar, ai]); re += ar; im += ai;
    }
    return { arrows, ways, sum: [re, im], S: re * re + im * im };
  }

  // Places and weights for adding up over a length from -1 to 1, after Gauss
  const gauss = new Map(); function places(n) {
    if (gauss.has(n)) return gauss.get(n); const out = [];
    for (let j = 0; j < n; j++) { let x = Math.cos(Math.PI * (j + 0.75) / (n + 0.5)), slope = 1; for (let i = 0; i < 20; i++) { let a = 1, b = x; for (let k = 2; k <= n; k++) [a, b] = [b, ((2 * k - 1) * x * b - (k - 1) * a) / k]; slope = n * (x * b - a) / (x * x - 1); const step = b / slope; x -= step; if (Math.abs(step) < 1e-15) break; } out.push([x, 2 / ((1 - x * x) * slope * slope)]); }
    gauss.set(n, out); return out;
  }
  // The average over the whole sphere: what every direction would get if the same power were sent evenly. Added up from so many
  // directions that a larger number wouldn't change it
  function mean(q) {
    const many = 8 * Math.ceil((Math.PI * q.d * (q.x.length - 1) + 44) / 8); let sum = 0;
    const ring = q.rows && Array.from({ length: many }, (_, k) => Math.sin(Math.PI * ((k + 0.5) / many - 0.5)));
    for (const [u, w] of places(many)) { const A = w / 2 * ONE[q.type](u) * square(q, u); if (!q.rows) { sum += A; continue; } if (!(A > 1e-12)) continue; const r = Math.sqrt(1 - u * u); let b = 0; for (let k = 0; k < many; k++) b += square(q.rows, r * ring[k]); sum += A * b / many; }
    return sum;
  }

  // ---------- Reading a pattern along a cut: its peaks, its nulls, and how wide the beam is
  function best(f, a, b, low = false) { // the highest (or lowest) place between a and b
    const g = (Math.sqrt(5) - 1) / 2, up = low ? -1 : 1; let c = b - g * (b - a), d = a + g * (b - a), fc = up * f(c), fd = up * f(d);
    for (let j = 0; j < 60 && b - a > 1e-9; j++) if (fc > fd) { b = d; d = c; fd = fc; c = b - g * (b - a); fc = up * f(c); } else { a = c; c = d; fc = fd; d = a + g * (b - a); fd = up * f(d); }
    return (a + b) / 2;
  }
  function read(q, lean, aim, M = 1440) {
    const f = t => along(q, t, lean), P = new Float64Array(M + 1), at = j => 180 * j / M; for (let j = 0; j <= M; j++) P[j] = f(at(j));
    const peaks = [], lows = [];
    for (let j = 0; j <= M; j++) { // at both ends of the row, the pattern goes on as its own mirror picture
      const a = P[j ? j - 1 : 1], b = P[j < M ? j + 1 : M - 1], v = P[j];
      if (v >= a && v > b || v > a && v >= b) { const t = j === 0 || j === M ? at(j) : best(f, at(j - 1), at(j + 1)); peaks.push({ t, S: f(t) }); }
      if (v <= a && v < b || v < a && v <= b) { const t = j === 0 || j === M ? at(j) : best(f, at(j - 1), at(j + 1), true); lows.push({ t, S: f(t) }); }
    }
    const top = Math.max(...peaks.map(p => p.S), 0); if (!(top > 1e-9)) return { P, M, peaks, lows, top: 0, main: null, width: null, side: null, beams: [] };
    const strong = peaks.filter(p => p.S > 0.999 * top), want = aim ?? 90, main = strong.reduce((m, p) => Math.abs(p.t - want) < Math.abs(m.t - want) ? p : m);
    // Half the power on both sides. Beyond the ends of the row it goes on on the other side.
    const g = t => f(t < 0 ? -t : t > 180 ? 360 - t : t), half = way => { const step = 180 / M; let a = main.t; for (let j = 0; j < M; j++) { const b = a + way * step; if (g(b) < top / 2) { let lo = a, hi = b; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (g(m) >= top / 2) lo = m; else hi = m; } return (lo + hi) / 2; } a = b; } return null; };
    const left = half(1), right = half(-1), width = left === null || right === null ? null : left - right;
    // The main beam reaches to the first low place on each side. What's left are sidelobes, and further beams that are almost as strong
    const from = Math.max(-1, ...lows.filter(p => p.t < main.t - 1e-6).map(p => p.t)), to = Math.min(181, ...lows.filter(p => p.t > main.t + 1e-6).map(p => p.t)), rest = peaks.filter(p => p.t < from || p.t > to);
    const beams = rest.filter(p => p.S > 0.5 * top), small = rest.filter(p => p.S <= 0.5 * top && p.S > 1e-7 * top), side = small.length ? small.reduce((m, p) => p.S > m.S * 1.0001 ? p : m) : null;
    return { P, M, peaks, lows, top, main, left, right, width, from, to, side, beams };
  }
  // The direction in which all arrows are in line, as its cosines to the rows and to the columns. A step of a whole turn more or
  // less makes no difference, so that there can be several. The first choice is the step as it is. If there's none, it's null
  function lineUp(d, turn, turn2 = 0) {
    const u = turn / (360 * d), v = turn2 / (360 * d); if (Math.hypot(u, v) <= 1 + 1e-9) return [u, v]; let near = null;
    for (let m = -9; m <= 9; m++) for (let n = -4; n <= 4; n++) { const a = [u + m / d, v + n / d], r = Math.hypot(...a); if (r <= 1 && (!near || r < Math.hypot(...near))) near = a; }
    return near;
  }
  // The strongest direction of a panel, searched for all over the sky
  function strongest(q, n = 72) {
    let u = 0, v = 0, top = -1; const look = (a, b) => { const r = Math.hypot(a, b); if (r > 1) { a /= r; b /= r; } const S = power(q, a, b); if (S > top) { top = S; u = a; v = b; return true; } return false; };
    for (let j = -n; j <= n; j++) for (let k = -n; k <= n; k++) if (Math.hypot(j, k) < n + 1) look(j / n, k / n);
    for (let step = 1 / n; step > 1e-5;) if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => look(u + a * step, v + b * step))) step /= 2;
    return [u, v];
  }
  // Where the chain of arrows is longest, whatever one antenna sends there. Closest to `want`, if there are several
  function longest(q, want) { const p = read({ ...q, type: 'dot', rows: null }, 0, want); return p.main && p.main.t; }

  // ---------- The waves in the plane of the drawing. For each small square: the cosine and the sine part of the sum of all waves
  const TABLE = 4096, COS = new Float32Array(TABLE + 1), SIN = new Float32Array(TABLE + 1); for (let j = 0; j <= TABLE; j++) { COS[j] = Math.cos(TAU * j / TABLE); SIN[j] = Math.sin(TAU * j / TABLE); }
  function waves(q, w, h, step, low) { // w × h squares of `step` wavelengths. The row lies in the middle, `low` squares above the lower edge
    const re = new Float32Array(w * h), im = new Float32Array(w * h), all = total(q) || 1, one = ONE[q.type], even = q.type === 'dot';
    for (let n = 0; n < q.x.length; n++) {
      if (!q.a[n]) continue; const size = q.a[n] / all, back = q.back[n] / TAU + 1e4;
      for (let j = 0; j < h; j++) { const z = (h - 0.5 - j - low) * step; for (let i = 0, k = j * w; i < w; i++, k++) { const x = (i + 0.5 - w / 2) * step - q.x[n], r = Math.sqrt(x * x + z * z), t = r + back, m = (t - Math.floor(t)) * TABLE | 0, s = even ? size : size * Math.sqrt(one(x / (r || 1))); re[k] += s * COS[m]; im[k] += s * SIN[m]; } }
    }
    return { re, im, w, h };
  }

  // ---------- Formulas, as on the lecture's cheat sheet. For equal antennas in a row, evenly spaced
  const wrap = g => { const t = ((g + 180) % 360 + 360) % 360 - 180; return t === -180 ? 180 : t; };
  const formula = {
    factor(N, g) { const s = Math.sin(g * RAD / 2); return Math.abs(s) < 1e-9 ? N * N : (Math.sin(N * g * RAD / 2) / s) ** 2; },          // (30.4), g in degrees
    turn: (d, t) => 360 * d * cos(t),                                                                                                  // γ = kd cos θ
    aim(d, turn) { const u = turn / (360 * d); return Math.abs(u) > 1 + 1e-9 ? null : Math.acos(cap(u, -1, 1)) / RAD; },               // the θ₀ that belongs to δ
    delay: turn => turn / 360 * PERIOD,
    width: (N, d, t) => 0.88 / (N * d * sin(t)) / RAD,                                                                                // (30.2), and seen from the side
    least: (d, t0) => 1 / (1 + Math.abs(cos(t0))),                                                                                    // at this spacing, a second beam has come in at full strength
    clear: (N, t0) => (1 - 1 / N) / (1 + Math.abs(cos(t0))),                                                                          // up to this spacing, not even its edge comes in
    // Directions where all arrows are in line again, and where the chain closes
    others: (d, t0) => { const u = cos(t0), out = []; for (let m = -4; m <= 4; m++) if (m && Math.abs(u + m / d) <= 1 + 1e-9) out.push(Math.acos(cap(u + m / d, -1, 1)) / RAD); return out; },
    // The same for a panel. u and v are the cosines of the beam to the rows and to the columns. `edge` also counts beams of which only an edge is in sight
    others2(N, d, u, v, edge = false) { const out = [], reach = edge ? 1 / (N * d) : 0, near = x => Math.max(0, Math.abs(x) - reach); for (let m = -4; m <= 4; m++) for (let n = -4; n <= 4; n++) if ((m || n) && Math.hypot(near(u + m / d), near(v + n / d)) < 1 + (edge ? -1e-9 : 1e-9)) out.push([u + m / d, v + n / d]); return out; },
    nulls: (N, d, t0) => [1, -1].map(m => cos(t0) + m / (N * d)).map(u => Math.abs(u) <= 1 ? Math.acos(u) / RAD : null),
    // Directivity of dots: one arrow with every other. Two antennas that are r apart share sin(kr)/kr of their power
    directivity(q) { // (29.2)
      const share = r => r < 1e-12 ? 1 : Math.sin(TAU * r) / (TAU * r), pairs = p => { const out = new Map(); p.x.forEach((x, n) => p.x.forEach((y, m) => { const j = n - m, c = p.a[n] * p.a[m] * Math.cos(p.back[n] - p.back[m]); out.set(j, (out.get(j) || 0) + c); })); return out; }, A = pairs(q); let sum = 0;
      if (!q.rows) for (const [j, c] of A) sum += c * share(Math.abs(j) * q.d); else { const B = pairs(q.rows); for (const [j, c] of A) for (const [k, e] of B) sum += c * e * share(Math.hypot(j, k) * q.d); }
      return sum;                                                                                                                    // the average over the sphere, compared with one antenna
    },
  };

  return { RAD, FREQ, C, LAMBDA, PERIOD, ONE, sizes, build, total, power, square1: square, along, measure, mean, read, longest, lineUp, strongest, waves, wrap, formula, cos, sin };
})();
