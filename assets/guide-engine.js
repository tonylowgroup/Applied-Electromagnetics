// Lab 14, the physics: waves in a rectangular metal pipe, a wide and b high, and in a closed box. SI units. The metal has no loss.
// Nothing here uses the formulas for cutoff, wavelength or speed. The lab
//  1. finds the pattern across the pipe by trying: how fast may E bend from wall to wall, so that it ends at zero on both?
//  2. solves the wave equation along the pipe on a grid, for one frequency, and reads the crests and the fading from it
//  3. sends a pulse through the same pipe, stepping the same equation in time.
const GuideEngine = (() => {
  const C0 = 3e8, TAU = 2 * Math.PI;

  // ---------- 1. Across the pipe. E'' = −q² E, E = 0 at the first wall. Walk to the other wall in small steps, count how often E goes
  // through zero, and halve the interval for q until the m-th zero is on the wall. Returns q in rad/m
  const across = (w, m, N = 400) => {
    if (!m) return 0; const h = w / N;
    const zeros = q => { let a = 0, b = 1, n = 0; const f = 2 - q * q * h * h; for (let j = 1; j < N; j++) { const c = f * b - a; if (c <= 0 !== b <= 0) n++; a = b; b = c; } return n; };
    let lo = 0, hi = 4 * (m + 1) / w; for (let j = 0; j < 46; j++) { const q = (lo + hi) / 2; if (zeros(q) >= m) hi = q; else lo = q; }
    return (lo + hi) / 2;
  };
  const memo = new Map(), side = (w, m) => { const key = `${w},${m}`; let v = memo.get(key); if (v === undefined) { if (memo.size > 900) memo.clear(); memo.set(key, v = across(w, m)); } return v; };
  const cutoffK = (p, [, m, n]) => Math.hypot(side(p.a, m), side(p.b, n));
  const speed = p => C0 / Math.sqrt(p.er);

  // How many patterns get through at this frequency? Count them all: TE with m and n not both 0, TM with both at least 1
  function count(p, f) { const k = TAU * f / speed(p); let c = 0; for (let m = 0; m < 40; m++) { if (m && side(p.a, m) >= k) break; for (let n = 0; n < 40; n++) { if (!m && !n) continue; if (cutoffK(p, ['', m, n]) >= k) break; c += m && n ? 2 : 1; } } return c; }

  // ---------- 2. Along the pipe, one frequency: E'' + (k² − q²) E = 0 on a grid from far before the entrance to far behind the part one
  // sees. Both far ends swallow the wave slowly, so that nothing comes back. `wall` puts a metal wall at z = L instead
  const re = [], im = [];
  function solve(k, q, L, wall, depth) {
    const dz = TAU / Math.max(k, q) / 160, back = Math.ceil(depth / dz), seen = Math.max(40, Math.round(L / dz)), h = L / seen, tail = wall ? 0 : back, N = back + seen + tail, h2 = h * h, gap = k * k - q * q, most = 2.2 * Math.abs(gap) + 1e-3 * k * k;
    // The matrix has ones beside the diagonal, so one sweep down and one sweep up solve it. The source is one push at the entrance
    const cr = new Float64Array(N + 1), ci = new Float64Array(N + 1), dr = new Float64Array(N + 1), di = new Float64Array(N + 1);
    for (let j = 1; j < N; j++) {
      const u = j < back ? 1 - j / back : j > back + seen && tail ? (j - back - seen) / tail : 0, br = gap * h2 - 2, bi = -most * u * u * u * h2, pr = br - cr[j - 1], pi = bi - ci[j - 1], m = pr * pr + pi * pi, ir = pr / m, ii = -pi / m, sr = (j === back ? 1 : 0) - dr[j - 1], si = -di[j - 1];
      cr[j] = ir; ci[j] = ii; dr[j] = sr * ir - si * ii; di[j] = sr * ii + si * ir;
    }
    const xr = new Float64Array(seen + 1), xi = new Float64Array(seen + 1); let ar = 0, ai = 0;
    for (let j = N - 1; j >= back; j--) { const r = dr[j] - (cr[j] * ar - ci[j] * ai), i = di[j] - (cr[j] * ai + ci[j] * ar); ar = r; ai = i; if (j - back <= seen) { xr[j - back] = r; xi[j - back] = i; } }
    return { xr, xi, n: seen, h };
  }
  // The strength at the entrance is set to 1 for a pipe without an end wall. The far ends get longer until less than 0.1% comes back
  function along(k, q, L, wall) {
    let depth = 8 * TAU / k, s, tries = 0;
    for (;;) { s = solve(k, q, L, false, depth); if (k <= q || ++tries > 7 || ripple(s) < 1e-3) break; depth *= 2; }
    const r0 = s.xr[0], i0 = s.xi[0], m = r0 * r0 + i0 * i0, w = wall ? solve(k, q, L, true, depth) : s, X = new Float64Array(2 * (w.n + 1));
    for (let j = 0; j <= w.n; j++) { X[2 * j] = (w.xr[j] * r0 + w.xi[j] * i0) / m; X[2 * j + 1] = (w.xi[j] * r0 - w.xr[j] * i0) / m; }
    return { X, n: w.n, h: w.h, L, push: Math.sqrt(m) * s.h };      // `push`: how strong the field gets beside an antenna in a pipe that's open at both ends
  }
  const ripple = s => { let a = Infinity, b = 0; for (let j = 0; j <= s.n; j++) { const v = Math.hypot(s.xr[j], s.xi[j]); if (v < a) a = v; if (v > b) b = v; } return b / a - 1; };
  const at = (w, z) => { const q = Math.min(w.n - 1e-9, Math.max(0, z / w.h)), j = Math.floor(q), f = q - j; return [w.X[2 * j] * (1 - f) + w.X[2 * j + 2] * f, w.X[2 * j + 1] * (1 - f) + w.X[2 * j + 3] * f]; };
  const slope = (w, z) => { const h = w.h, a = Math.max(0, z - h), b = Math.min(w.L, z + h), p = at(w, a), q = at(w, b); return [(q[0] - p[0]) / (b - a), (q[1] - p[1]) / (b - a)]; };
  const size = (w, j) => Math.hypot(w.X[2 * j], w.X[2 * j + 1]);
  // How far the crests turn along the way, and how fast the size falls: the best straight line through all places
  function turnAndFade(w) {
    let last = Math.atan2(w.X[1], w.X[0]), turn = 0, n = 0, sz = 0, szz = 0, st = 0, szt = 0, sl = 0, szl = 0;
    for (let j = 0; j <= w.n; j++) { const v = size(w, j); if (v < 1e-9) break; const a = Math.atan2(w.X[2 * j + 1], w.X[2 * j]); let d = a - last; d -= TAU * Math.round(d / TAU); turn += d; last = a; const z = j * w.h, l = Math.log(v); n++; sz += z; szz += z * z; st += turn; szt += z * turn; sl += l; szl += z * l; }
    const D = n * szz - sz * sz; return { beta: -(n * szt - sz * st) / D, alpha: -(n * szl - sz * sl) / D };
  }
  // All that the lab reads for one mode and one frequency
  function run(p, mode, f, L, wall = false) {
    const u = speed(p), q = cutoffK(p, mode), k = TAU * f / u, w = along(k, q, L, wall), open = wall ? along(k, q, L, false) : w, t = turnAndFade(open), runs = k > q && t.beta * L > 40 * Math.abs(t.alpha) * L * 1e-3 + 1e-4, out = { wave: w, k, q, u, fc: u * q / TAU, runs, end: Math.hypot(...at(open, L)) };
    if (!runs) return { ...out, alpha: t.alpha, depth: 1 / t.alpha };
    // Two frequencies close together make a beat, and the beat runs at the speed of the signal
    const e = Math.min(1e-3, 0.02 * (1 - (q / k) ** 2)), a = turnAndFade(along(k * (1 - e), q, L, false)).beta, b = turnAndFade(along(k * (1 + e), q, L, false)).beta;
    return { ...out, beta: t.beta, crest: TAU / t.beta, up: f * TAU / t.beta, ug: 2 * e * k * u / (b - a), angle: fit(k, q, p, mode) };
  }
  // Two plane waves that cross, one a little up and one a little down. Try angles until their sum is zero on both walls
  const cross = (k, th, x) => Math.sin(k * Math.sin(th) * x) - Math.sin(-k * Math.sin(th) * x);      // the sum of the two at height x, when it is largest
  function fit(k, q, p, [, m, n]) {
    if (m && n) return NaN; const w = n ? p.b : p.a, half = m || n; let lo = 0, hi = Math.PI / 2;
    const count = th => { let c = 0, a = cross(k, th, w / 200); for (let j = 2; j <= 200; j++) { const b = cross(k, th, w * j / 200); if (b <= 0 !== a <= 0) c++; a = b; } return c; };
    for (let j = 0; j < 44; j++) { const th = (lo + hi) / 2; if (count(th) >= half) hi = th; else lo = th; } return (lo + hi) / 2;
  }
  // A thin sheet of metal at height xs, across two waves in open space. The wave from below bounces off its lower side, and the wave from
  // above off its upper side. How much does the field change, compared with the strongest field there was? Look at many places
  function sheetChange(k, th, xs, reach) {
    const q = k * Math.sin(th); reach = Math.max(reach, Math.PI / q); let most = 0, top = 0; for (let j = -120; j <= 120; j++) { const x = xs + reach * j / 120, down = [-Math.cos(q * x), -Math.sin(q * x)], up = [Math.cos(q * x), -Math.sin(q * x)], [w, m] = x < xs ? [up, -1] : [down, -1], y = 2 * xs - x, echo = x < xs ? [m * Math.cos(q * y), -m * Math.sin(q * y)] : [-m * Math.cos(q * y), -m * Math.sin(q * y)], old = [up[0] + down[0], up[1] + down[1]]; most = Math.max(most, Math.hypot(w[0] + echo[0] - old[0], w[1] + echo[1] - old[1])); top = Math.max(top, Math.hypot(...old)); }
    return most / top;
  }
  // Two waves in open space: where is their sum zero at every moment? Walk up from x = 0 and look
  function zeroLines(k, th, most) {
    const out = [0], N = 1600; let a = cross(k, th, most / N); for (let j = 2; j <= N; j++) { const x = most * j / N, b = cross(k, th, x); if (b <= 0 !== a <= 0) { let lo = most * (j - 1) / N, hi = x; const s = a <= 0; for (let i = 0; i < 30; i++) { const c = (lo + hi) / 2; if (cross(k, th, c) <= 0 === s) lo = c; else hi = c; } out.push((lo + hi) / 2); } a = b; } return out;
  }

  // ---------- 3. A pulse, stepped in time. One step in time is one step in place at the speed u, and E(z, t) follows from its two neighbours
  // on each side and from the moment before. Two pulses run at once, a quarter of a cycle apart: together they give the envelope and the crests
  function pulse(p, mode, f, { far = 1, view = 1.2, width = 1e-9, longest = 13e-9 } = {}) {
    const u = speed(p), q = cutoffK(p, mode), d = 1.6e-3, dt = d / u, soak = 312, N = Math.ceil(view / d) + soak, start = -2.7 * width, m = Math.sin(q * d / 2) ** 2, mid = 2 * m, side = 1 - m, s2 = m / 12, m2 = mid + 2 * s2, om = TAU * f, every = Math.max(1, Math.round(0.02e-9 / dt)), J = Math.round(far / d), thin = 1, P = Math.ceil(view / d / thin) + 1;
    let A = new Float64Array(2 * (N + 4)), B = new Float64Array(2 * (N + 4)), C = new Float64Array(2 * (N + 4)); const keep = new Float64Array(N + 2).fill(1); for (let j = N - soak; j < N + 2; j++) keep[j] = 1 - 0.045 * ((j - N + soak) / soak) ** 2;
    const frames = [], times = [], there = []; let top = 0, done = false, n = 0;
    for (; ; n++) {
      const t = start + n * dt; if (n % every === 0) { const F = new Float32Array(2 * P); for (let j = 0; j < P; j++) { F[2 * j] = B[2 * j * thin]; F[2 * j + 1] = B[2 * j * thin + 1]; } frames.push(F); times.push(t); }
      const e2 = B[2 * J] ** 2 + B[2 * J + 1] ** 2; if (e2 > top) top = e2; if (n % 2 === 0) there.push([t, Math.sqrt(e2)]);
      if (t > longest || top > 1e-7 && t > 2 * width && e2 < 2e-4 * top && t * u > 1.1 * far) done = true; if (done && n % every === 0) break;
      const last = Math.min(N, n + 2);
      C[2] = side * (B[4] + B[0]) - mid * B[2] - A[2]; C[3] = side * (B[5] + B[1]) - mid * B[3] - A[3];
      for (let i = 4; i < 2 * last + 2; i++) C[i] = side * (B[i + 2] + B[i - 2]) + s2 * (B[i + 4] + B[i - 4]) - m2 * B[i] - A[i];
      if (last > N - soak) for (let j = N - soak; j <= last; j++) { C[2 * j] *= keep[j]; C[2 * j + 1] *= keep[j]; }
      const s = t + dt, g = Math.exp(-2 * Math.LN2 * (s / width) ** 2); C[0] = g * Math.cos(om * s); C[1] = g * Math.sin(om * s); [A, B, C] = [B, C, A];
    }
    return { frames, times, there, dz: d * thin, points: P, view, far, u, start, end: times[times.length - 1], arrive: peak(there), top: Math.sqrt(top), before: width, after: wide(there, top), light: far / C0 };
  }
  const peak = list => { let j = 1; for (let i = 1; i < list.length - 1; i++) if (list[i][1] > list[j][1]) j = i; const m = Math.round(0.12e-9 / (list[1][0] - list[0][0])), [a, b, c] = [j - m, j, j + m].map(i => (list[i] || [0, NaN])[1]), t = list[1][0] - list[0][0]; return list[j][0] + (Number.isNaN(a + c) ? 0 : 0.5 * (a - c) / (a - 2 * b + c) * m * t); };      // when the pulse is strongest at the far place
  const wide = (list, top) => { // how long the pulse is above half its power, at the far place
    let a = NaN, b = NaN; for (let j = 1; j < list.length; j++) { const p = list[j - 1][1] ** 2 / top - 0.5, q = list[j][1] ** 2 / top - 0.5; if (p < 0 !== q < 0) { const t = list[j - 1][0] + (list[j][0] - list[j - 1][0]) * p / (p - q); if (q >= 0) { if (Number.isNaN(a)) a = t; } else b = t; } } return b - a;
  };
  const frameAt = (r, t) => { const q = Math.min(r.frames.length - 1, Math.max(0, (t - r.start) / (r.times[1] - r.times[0]))); return r.frames[Math.round(q)]; };
  const timeAt = (r, t) => { const j = Math.min(r.frames.length - 1, Math.max(0, Math.round((t - r.start) / (r.times[1] - r.times[0])))); return r.times[j]; };
  // The middle of the pulse, weighted with its power, and the crests: places where the pulse and its twin are in step
  function middle(F, dz) { let s = 0, m = 0; for (let j = 0; j < F.length / 2; j++) { const e = F[2 * j] ** 2 + F[2 * j + 1] ** 2; s += e; m += e * j; } return s > 1e-9 ? m / s * dz : NaN; }
  function crests(F, dz, least = 1e-3) { const out = []; for (let j = 1; j < F.length / 2; j++) { const a = F[2 * j - 1], b = F[2 * j + 1], c = F[2 * j]; if (c > 0 && a > 0 && b <= 0 && c * c + b * b > least * least) out.push((j - 1 + a / (a - b)) * dz); } return out; }
  // One crest on its whole way: where it is in each frame, how strong the field is there, and how fast it runs. It starts at the middle of the pulse, half-way
  function track(r) {
    const n = r.frames.length, dt = r.times[1] - r.times[0], list = r.frames.map(F => crests(F, r.dz, 2e-4)), places = new Array(n).fill(null); let j0 = r.times.findIndex((t, j) => middle(r.frames[j], r.dz) > 0.5 * r.far); if (j0 < 0) j0 = n >> 1;
    const near = (l, z) => l.length ? l.reduce((a, b) => Math.abs(b - z) < Math.abs(a - z) ? b : a) : NaN; const first = near(list[j0], middle(r.frames[j0], r.dz)); if (Number.isNaN(first)) return { places, speed: NaN, when: r.times[j0] };
    const rest = list[j0].filter(z => z !== first).map(z => Math.abs(z - first)), apart = rest.length ? Math.min(...rest) : 0.1;
    for (const way of [1, -1]) { let z = first, v = 1.3 * r.u * dt; for (let j = j0; j >= 0 && j < n; j += way) { if (j !== j0) { const g = z + way * v, a = near(list[j], g); if (Number.isNaN(a) || Math.abs(a - g) > 0.3 * apart) break; v += 0.3 * (Math.abs(a - z) - v); z = a; } const F = r.frames[j], i = Math.min(r.points - 1, Math.round(z / r.dz)); places[j] = [z, Math.hypot(F[2 * i], F[2 * i + 1])]; } }
    const n6 = 6, a = places[j0 - n6], b = places[j0 + n6]; return { places, speed: a && b ? (b[0] - a[0]) / (2 * n6 * dt) : NaN, when: r.times[j0] };      // its speed while it's in the middle of the pulse
  }

  // One crest after another: each is born at the tail, runs through the pulse and dies at its front. Then the youngest crest at the tail takes over.
  // `places` has [where, how strong, which one] for each frame, and `lives` the frames of birth and death
  function chain(r, f, faint = 0.035) {
    const n = r.frames.length, dt = r.times[1] - r.times[0], places = new Array(n).fill(null), lives = []; let z = NaN, far = 0;
    for (let j = 0; j < n; j++) {
      const F = r.frames[j]; let top = 0; for (let i = 0; i < F.length; i += 2) { const e = F[i] ** 2 + F[i + 1] ** 2; if (e > top) top = e; } if (top < 0.01) { if (!Number.isNaN(z)) lives[lives.length - 1][1] = j; z = NaN; continue; }
      const mid = middle(F, r.dz), list = crests(F, r.dz, faint * Math.sqrt(top)); let now = NaN;
      if (!Number.isNaN(z)) { const g = z + far * f * dt; for (const c of list) if (Math.abs(c - g) < 0.35 * far && !(Math.abs(c - g) >= Math.abs(now - g))) now = c; if (Number.isNaN(now)) lives[lives.length - 1][1] = j; }
      if (Number.isNaN(now)) { now = list.find(c => c < mid) ?? NaN; if (!Number.isNaN(now)) lives.push([j, n - 1]); } z = now; if (Number.isNaN(z)) continue;
      const ahead = list.find(c => c > z + 1e-6); if (ahead) far = ahead - z; const i = Math.min(r.points - 1, Math.round(z / r.dz)); places[j] = [z, Math.hypot(F[2 * i], F[2 * i + 1]), lives.length - 1];
    }
    return { places, lives };
  }

  // ---------- 4. A closed box, d long. A small antenna near one end pushes at one frequency, and a little of the energy gets lost in each swing.
  // How strong does the field get? The antenna sits where none of the first notes has a zero
  const ANTENNA = 0.13;
  function box(p, mode, f, d, Q = 80, N = 160) {
    const q = cutoffK(p, mode), k = TAU * f / speed(p), h = d / N, h2 = h * h, g2 = (k * k - q * q) * h2, br = g2 * (1 - g2 / 12) - 2, bi = -k * k * h2 / Q, s = Math.round(N * ANTENNA), cr = new Float64Array(N + 1), ci = new Float64Array(N + 1), dr = new Float64Array(N + 1), di = new Float64Array(N + 1), X = new Float64Array(2 * (N + 1));
    for (let j = 1; j < N; j++) { const pr = br - cr[j - 1], pi = bi - ci[j - 1], m = pr * pr + pi * pi, ir = pr / m, ii = -pi / m, a = (j === s ? h : 0) - dr[j - 1], b = -di[j - 1]; cr[j] = ir; ci[j] = ii; dr[j] = a * ir - b * ii; di[j] = a * ii + b * ir; }
    let ar = 0, ai = 0, most = 0, cs = [1, 0]; for (let j = N - 1; j > 0; j--) { const r = dr[j] - (cr[j] * ar - ci[j] * ai), i = di[j] - (cr[j] * ai + ci[j] * ar); ar = X[2 * j] = r; ai = X[2 * j + 1] = i; if (Math.hypot(r, i) > most) { most = Math.hypot(r, i); cs = [r / most, i / most]; } }
    for (let j = 0; j <= N; j++) { const r = X[2 * j], i = X[2 * j + 1]; X[2 * j] = r * cs[0] + i * cs[1]; X[2 * j + 1] = i * cs[0] - r * cs[1]; }      // the clock starts when the field is at its strongest
    return { X, n: N, h, L: d, most };
  }
  // What the same antenna does in a pipe without end walls, at any frequency. Measured once for each pipe, at one frequency: the square of its answer
  // goes with 1/|f² − fc²|, above the cutoff and below it
  const free = new Map();
  function openEnds(p, mode) {
    const key = [p.a, p.b, p.er, mode].join(); let v = free.get(key);
    if (!v) { const fc = cutoffK(p, mode) * speed(p) / TAU, f = 1.3 * fc, most = along(TAU * f / speed(p), cutoffK(p, mode), 0.1, false).push * Math.sqrt(f * f - fc * fc); if (free.size > 200) free.clear(); free.set(key, v = q => most / Math.sqrt(Math.max(1e-6 * fc * fc, Math.abs(q * q - fc * fc)))); }
    return v;
  }
  // Tune through a range and write down how strongly the box answers. The notes are the peaks, looked up in a box with less loss, where they're sharper
  function sweep(p, mode, d, from, to, steps = 340) {
    const list = [], notes = []; for (let j = 0; j <= steps; j++) { const f = from + (to - from) * j / steps; list.push([f, box(p, mode, f, d, 80, 90).most]); }
    for (let j = 1; j < steps; j++) if (list[j][1] > list[j - 1][1] && list[j][1] >= list[j + 1][1] && list[j][1] > 1.15 * Math.min(...list.slice(Math.max(0, j - 24), j + 25).map(q => q[1]))) { let a = list[Math.max(0, j - 2)][0], b = list[Math.min(steps, j + 2)][0]; const g = (Math.sqrt(5) - 1) / 2, y = f => box(p, mode, f, d, 900).most; for (let i = 0; i < 26; i++) { const c = b - g * (b - a), e = a + g * (b - a); if (y(c) > y(e)) b = e; else a = c; } notes.push((a + b) / 2); }
    return { list, notes, top: Math.max(...list.map(q => q[1])) };
  }
  // The same at one frequency, while the end wall moves: at which lengths does the box ring?
  function lengths(p, mode, f, from, to, steps = 250) {
    const list = [], loud = d => box(p, mode, f, d, 80, 90).most, notes = []; for (let j = 0; j <= steps; j++) { const d = from + (to - from) * j / steps; list.push([d, loud(d)]); }
    for (let j = 1; j < steps; j++) if (list[j][1] > list[j - 1][1] && list[j][1] >= list[j + 1][1]) { let a = list[j - 1][0], b = list[j + 1][0]; const g = (Math.sqrt(5) - 1) / 2; for (let i = 0; i < 20; i++) { const c = b - g * (b - a), e = a + g * (b - a); if (loud(c) > loud(e)) b = e; else a = c; } notes.push((a + b) / 2); }
    return { list, notes, top: Math.max(...list.map(q => q[1])) };
  }

  // ---------- The formulas of the lecture, for the white sheet only
  function formulas(p, [, m, n], f) {
    const u = speed(p), q = Math.PI * Math.hypot(m / p.a, n / p.b), fc = u / 2 * Math.hypot(m / p.a, n / p.b), k = TAU * f / u, root = Math.sqrt(1 - (fc / f) ** 2);
    return { u, q, fc, k, root, beta: k * root, crest: TAU / (k * root), up: u / root, ug: u * root, alpha: Math.sqrt(q * q - k * k), angle: Math.asin(fc / f) };
  }
  const note = (p, [, m, n], j, d) => speed(p) / 2 * Math.hypot(m / p.a, n / p.b, j / d);
  return { C0, across, cutoffK, count, speed, run, at, slope, zeroLines, sheetChange, track, chain, cross, pulse, frameAt, timeAt, middle, crests, ANTENNA, box, openEnds, sweep, lengths, formulas, note };
})();
