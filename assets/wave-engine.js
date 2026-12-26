// Lab 9, the physics: a plane wave that runs along z. Nothing here knows about the page.
// Two ways to the same numbers. `run` steps Faraday's and Ampère's laws on a grid, without any formula for the wave, and `read`
// measures the result like an instrument. `formulas` has the equations of lectures 22 and 23, for the comparison.
// Units are SI, and angles are in degrees. A phasor X stands for X[0] cos ωt − X[1] sin ωt.
const WaveEngine = (() => {
  const C0 = 299792458, MU0 = 4e-7 * Math.PI, EPS0 = 1 / (MU0 * C0 * C0), ETA0 = MU0 * C0, RAD = Math.PI / 180, TAU = 2 * Math.PI, HALF = 3;      // one sees z from −3 m to 3 m
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // ---------- The lab's own way
  // The fields change only along z. Then the two laws are, for the x part of E with H_y, and for the y part with −H_x:
  //   ∂E/∂z = −μ ∂h/∂t   and   ∂h/∂z = −ε ∂E/∂t.
  // The places are numbered along the travel, from the edge where E is made to go up and down as set (index 0). Behind the last
  // place that one sees, a layer takes the wave away without an echo. A filter does the same, but only to the part of the field
  // across its direction: there, currents run along its molecules and take the power.
  // wave: { ax, ay in V/m, d in °: how far E_y is ahead, f in Hz, er, dir: 1 or −1, filters: a list of { at, angle }, in the order
  // of the travel. `at` is the place along the travel in m, from the middle, and `angle` the direction that gets through }
  const G = {};                                                            // the arrays are used again and again
  function run({ ax, ay, d, f, er, dir, filters = [] }) {
    const waves = 2 * HALF * f * Math.sqrt(er) / C0, M = 2 * Math.ceil(clamp(960 / waves, 64, 120) * waves / 4), dz = HALF / M, per = 2 * M / waves, P = 4 * Math.ceil(per / 3.6), dt = 1 / (f * P);      // M steps in 3 m, and P steps of time in one period
    const lead = 3, mid = lead + M, end = lead + 2 * M + 3, N = end + Math.ceil(0.8 * per), ce = dir * dt / (EPS0 * er * dz), ch = dir * dt / (MU0 * dz);
    if (!(G.size >= N + 2)) { G.size = N + 200; for (const k of ['x', 'y', 'p', 'q', 'gE', 'gH']) G[k] = new Float64Array(G.size); for (const k of ['a', 'b']) G[k] = Array.from({ length: 8 }, () => new Float64Array(G.size)); }
    const { x, y, p, q, gE, gH, a, b } = G; for (const v of [x, y, p, q, gE, gH, ...a, ...b]) v.fill(0);      // x, y: the two parts of E. p, q: H_y and −H_x, half a step further
    for (let i = end; i <= N; i++) { const s = (i - end) / (N - end), t = Math.min(1, (i + 0.5 - end) / (N - end)); gE[i] = 0.32 * s ** 3; gH[i] = 0.32 * t ** 3; }
    const thick = 10, sheets = filters.map(({ at, angle }) => { const m = mid + Math.round(at / dz); return { angle, z: dir * (m - mid) * dz, F0: m - thick / 2, F1: m + thick / 2, c: Math.cos(angle * RAD), s: Math.sin(angle * RAD) }; });
    for (const { F0, F1 } of sheets) for (let i = F0; i <= F1; i++) { gE[i] = 0.72 * Math.sin(Math.PI * (i - F0) / thick) ** 2; gH[i] = i < F1 ? 0.72 * Math.sin(Math.PI * (i + 0.5 - F0) / thick) ** 2 : 0; }
    const free = (u, h, k, from, to, back) => { if (back) for (let i = from; i < to; i++) u[i] -= k * (h[i] - h[i - 1]); else for (let i = from; i < to; i++) u[i] -= k * (h[i + 1] - h[i]); };
    const soft = (u, h, k, from, to, back, g) => { for (let i = from; i < to; i++) { const r = g[i], w = back ? h[i] - h[i - 1] : h[i + 1] - h[i]; u[i] = (u[i] * (1 - r) - k * w) / (1 + r); } };
    const sieve = (u, v, h, m, k, back, g, reach) => { // both parts together: along a filter's direction the wave goes on, and across it, it's taken
      for (const { F0, F1, c, s } of sheets) if (reach > F0) for (let i = F0; i <= F1; i++) { const r = g[i], du = k * (back ? h[i] - h[i - 1] : h[i + 1] - h[i]), dv = k * (back ? m[i] - m[i - 1] : m[i + 1] - m[i]), through = u[i] * c + v[i] * s - du * c - dv * s, across = ((v[i] * c - u[i] * s) * (1 - r) - dv * c + du * s) / (1 + r); u[i] = through * c - across * s; v[i] = through * s + across * c; }
    };
    const part = (u, h, k, to, back) => { let from = back ? 1 : 0; for (const { F0, F1 } of sheets) { free(u, h, k, from, Math.min(to, F0), back); from = F1 + 1; } free(u, h, k, from, Math.min(to, end), back); if (to > end) soft(u, h, k, end, Math.min(to, N), back, g_(back)); };
    const g_ = back => back ? gE : gH, swell = 1.5 * P, settle = Math.ceil(N * dz * Math.sqrt(er) / C0 / dt + swell + 0.6 * P), steps = settle + P;
    for (let n = 1; n <= steps; n++) {
      const reach = Math.min(N, Math.ceil(n * 1.02) + 2), w = TAU * n / P, up = n < swell ? 0.5 - 0.5 * Math.cos(Math.PI * n / swell) : 1;      // nothing has happened yet further on
      part(p, x, ch, reach, false); part(q, y, ch, reach, false); sieve(p, q, x, y, ch, false, gH, reach);
      if (n > settle) { const co = Math.cos(w - Math.PI / P), si = Math.sin(w - Math.PI / P); for (let i = 0; i < end; i++) { a[4][i] += p[i] * co; a[5][i] -= p[i] * si; a[6][i] += q[i] * co; a[7][i] -= q[i] * si; } }
      part(x, p, ce, reach, true); part(y, q, ce, reach, true); sieve(x, y, p, q, ce, true, gE, reach);
      x[0] = up * ax * Math.cos(w); y[0] = up * ay * Math.cos(w + d * RAD);
      if (n > settle) { const co = Math.cos(w), si = Math.sin(w); for (let i = 0; i < end; i++) { a[0][i] += x[i] * co; a[1][i] -= x[i] * si; a[2][i] += y[i] * co; a[3][i] -= y[i] * si; } }
    }
    // One full cycle at every place is now written down, as the size and the timing of each part. H sits between the places of E
    for (let j = 0; j < 4; j++) for (let i = 0; i < end; i++) b[j][i] = 2 * a[j][i] / P;
    for (let j = 4; j < 8; j++) for (let i = 2; i < end - 1; i++) b[j][i] = (9 * (a[j][i] + a[j][i - 1]) - a[j][i - 2] - a[j][i + 1]) / (8 * P);
    // The clock starts when E_x peaks at z = 0. The timing up to there is read off before the first filter
    const j = ax ? 0 : 2, phase = i => Math.atan2(b[j + 1][i], b[j][i]), i0 = lead, i1 = sheets.length ? sheets[0].F0 - 3 : lead + 2 * M; let turned = 0; for (let i = i0 + 1; i <= i1; i++) { let t = phase(i) - phase(i - 1); t -= TAU * Math.round(t / TAU); turned += t; }
    const slope = ax || ay ? turned / (i1 - i0) : -TAU / per, zero = phase(i0) + slope * (mid - i0) - (ax ? 0 : d * RAD), co = Math.cos(-zero), si = Math.sin(-zero), fields = Array.from({ length: 8 }, () => new Float64Array(2 * M + 7));
    for (let e = 0; e < 8; e += 2) for (let i = 0; i < 2 * M + 6; i++) { fields[e][i] = b[e][i] * co - b[e + 1][i] * si; fields[e + 1][i] = b[e][i] * si + b[e + 1][i] * co; }
    return { fields, lead, M, dz, dir, f, sheets, layer: (thick / 2 + 2) * dz, places: 2 * M, times: P, slope: slope / dz, clear: !!(ax || ay) };
  }
  // The phasors at any place: E_x, E_y, H_y and −H_x, each with two numbers
  function at(w, z) {
    const s = clamp(w.lead + w.M + z * w.dir / w.dz, 1, 2 * w.M + 2 * w.lead - 3), i = Math.floor(s), t = s - i, k = [-t * (t - 1) * (t - 2) / 6, (t + 1) * (t - 1) * (t - 2) / 2, -(t + 1) * t * (t - 2) / 2, (t + 1) * t * (t - 1) / 6];
    return w.fields.map(v => k[0] * v[i - 1] + k[1] * v[i] + k[2] * v[i + 1] + k[3] * v[i + 2]);
  }
  // Everything at one moment. turn is the part of the cycle that has gone by, from 0 to 1
  function now(X, turn) { const c = Math.cos(TAU * turn), s = Math.sin(TAU * turn), v = j => X[j] * c - X[j + 1] * s, Ex = v(0), Ey = v(2), Hy = v(4), Hx = -v(6); return { Ex, Ey, Hx, Hy, S: Ex * Hy - Ey * Hx }; }

  // Follow the arrows at one place for a full cycle, and measure the shape that the tip of E draws
  function watch(X, dir, N = 360) {
    let long = 0, short = Infinity, H = 0, S = 0, high = -Infinity, low = Infinity, area = 0, j = 0; const E2 = [], all = []; for (let n = 0; n < N; n++) { const v = now(X, n / N); all.push(v); E2.push(v.Ex ** 2 + v.Ey ** 2); H = Math.max(H, v.Hx ** 2 + v.Hy ** 2); S += v.S / N; high = Math.max(high, v.S); low = Math.min(low, v.S); if (E2[n] > E2[j]) j = n; }
    for (let n = 0; n < N; n++) { const a = all[n], b = all[(n + 1) % N]; area += a.Ex * b.Ey - a.Ey * b.Ex; }
    const top = (list, n, way) => { const a = way * list[(n + N - 1) % N], b = way * list[n], c = way * list[(n + 1) % N], q = a - 2 * b + c, t = q ? clamp((a - c) / (2 * q), -1, 1) : 0; return [n + t, way * (b - (a - c) * t / 4)]; };      // between the moments, with a parabola
    const [n1, L2] = top(E2, j, 1), k = E2.indexOf(Math.min(...E2)), s2 = top(E2, k, -1)[1], v = now(X, n1 / N); long = Math.sqrt(Math.max(0, L2)); short = Math.sqrt(Math.max(0, s2)); if (short < 2e-3 * long) short = 0;
    let tilt = Math.atan2(v.Ey, v.Ex) / RAD; if (tilt > 90.02) tilt -= 180; if (tilt <= -89.98) tilt += 180; const turn = !short ? 0 : Math.sign(area) * dir;      // 1: with the wave coming towards you, it turns anticlockwise
    return { long, short, tilt, turn, H: Math.sqrt(H), S, high, low, all, ratio: H ? Math.sqrt(E2.reduce((a, e) => a + e, 0) / all.reduce((a, e) => a + e.Hx ** 2 + e.Hy ** 2, 0)) : 0, round: long && short / long > 0.996, chi: (turn > 0 ? -1 : 1) * Math.atan2(short, long) / RAD };
  }
  // What the lab reads with your plane at z
  function read(w, z) {
    const X = at(w, z), e = watch(X, w.dir), on = w.sheets.length, before = on ? watch(at(w, -2 * w.dir), w.dir) : e, after = on ? watch(at(w, 2 * w.dir), w.dir) : e;      // before the first filter, and after the last one
    // Two circles: how much of the arrow keeps up with a frame that turns one way, or the other
    const right = Math.hypot(X[0] - w.dir * X[3], X[1] + w.dir * X[2]) / 2, left = Math.hypot(X[0] + w.dir * X[3], X[1] - w.dir * X[2]) / 2;
    return { X, ...e, before, after, share: before.S ? after.S / before.S : 0, lambda: w.clear ? TAU / Math.abs(w.slope) : 0, u: w.clear ? TAU * w.f / Math.abs(w.slope) : 0, right, left };
  }

  // ---------- The equations of lectures 22 and 23
  function formulas({ ax, ay, d, f, er, dir, filters = [] }, z, turn) {
    const u = C0 / Math.sqrt(er), lambda = u / f, k = TAU / lambda, eta = ETA0 / Math.sqrt(er), psi = Math.atan2(ay, ax), e = d * RAD, all = Math.hypot(ax, ay), arg = turn * 360 - dir * k * z / RAD;
    const gamma = 0.5 * Math.atan2(Math.sin(2 * psi) * Math.cos(e), Math.cos(2 * psi)) / RAD, chi = 0.5 * Math.asin(clamp(Math.sin(2 * psi) * Math.sin(e), -1, 1)) * dir / RAD, long = all * Math.cos(chi * RAD), short = all * Math.abs(Math.sin(chi * RAD));
    const on = filters.length, theta = on ? filters[0].angle - gamma : 0, steps = on && all ? [(long ** 2 * Math.cos(theta * RAD) ** 2 + short ** 2 * Math.sin(theta * RAD) ** 2) / all ** 2, ...filters.slice(1).map((q, j) => Math.cos((q.angle - filters[j].angle) * RAD) ** 2)] : [], share = steps.reduce((a, b) => a * b, 1);      // what comes out of a filter points along it, so the next one only sees the angle between the two
    return { u, lambda, k, eta, psi: psi / RAD, gamma: gamma <= -89.98 ? gamma + 180 : gamma, chi, long, short, arg, Ex: ax * Math.cos(arg * RAD), Ey: ay * Math.cos((arg + d) * RAD), S: all ** 2 / (2 * eta), theta, steps, share, right: chi > 0 ? (long - short) / 2 : (long + short) / 2, left: chi > 0 ? (long + short) / 2 : (long - short) / 2 };
  }
  return { C0, MU0, EPS0, ETA0, HALF, run, at, now, watch, read, formulas };
})();
