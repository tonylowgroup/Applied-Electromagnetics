// Lab 12, the physics: a charge that moves up and down on one line, and a short wire with a current. No drawing here.
// Time is in ns, lengths in m, speeds in m/ns, and the charge in C. The fields are in V/m and A/m.
// Every field is found in two ways. The probe takes the potentials V and A, as they were when the news left the charge (or the
// wire), and reads their slopes. The formulas beside it use the speed, the acceleration and the distance at that earlier moment.
const ShakeEngine = (() => {
  const C = 0.299792458, EPS = 8.8541878128e-12, K = 1 / (4 * Math.PI * EPS), MU = 1.25663706212e-6, ETA = MU * C * 1e9, TAU = 2 * Math.PI, RAD = Math.PI / 180;
  const Q = 1e-9;                                                                                   // the charge of the lecture, 1 nC

  // ---------- Ways to move. z is the place on the line, u the speed and a the acceleration. `times` lists moments between `from` and
  // `to`, close together where the acceleration changes the lines. `news` lists the moments when something began.
  const lots = (a, b, n) => Array.from({ length: n + 1 }, (_, j) => a + (b - a) * j / n);
  function kick({ u0, u1, T }) { // from one steady speed to another, with an even acceleration for T ns, from t = 0
    const a = (u1 - u0) / T;
    return { T, z: t => t < 0 ? u0 * t : t < T ? u0 * t + a * t * t / 2 : (u0 + u1) * T / 2 + u1 * (t - T), u: t => t < 0 ? u0 : t < T ? u0 + a * t : u1, a: t => t >= 0 && t < T ? a : 0, top: Math.abs(a), news: u0 === u1 ? [] : [0],
      times: (from, to) => [from, ...(a ? lots(0, T, 28) : []).filter(t => t > from && t < to), to] };
  }
  // A smooth step from 0 to 1, with its two slopes
  const step = x => x <= 0 ? [0, 0, 0] : x >= 1 ? [1, 0, 0] : [x * x * x * (10 - 15 * x + 6 * x * x), 30 * x * x * (1 - x) * (1 - x), 60 * x * (1 - x) * (1 - 2 * x)];
  // To and fro: size × envelope × sin ωt. It starts at the moments in `on`, and stops at those in `off`. Returns the value and its two slopes in time.
  const swing = ({ f, size, on = [-Infinity], off = [] }) => { const T = 1e3 / f, w = TAU / T, ends = [...on.map(t => [t, 2 * T, 1]), ...off.map(t => [t, 0.75 * T, -1])], now = t => {
    let e = 0, e1 = 0, e2 = 0; for (const [at, long, way] of ends) { if (t <= at) continue; const [a, b, c] = step((t - at) / long); e += way * a; e1 += way * b / long; e2 += way * c / (long * long); } return [e, e1, e2];
  }; return Object.assign(t => { const [e, e1, e2] = now(t), s = Math.sin(w * t), c = Math.cos(w * t); return [size * e * s, size * (e1 * s + e * w * c), size * (e2 * s + 2 * e1 * w * c - e * w * w * s)]; }, { full: t => now(t)[0] }); };      // `full` says how much of the swing is there, from 0 to 1
  function shake({ f, d, on = [0], off = [] }) { // f in MHz, d the largest distance from the middle
    const at = swing({ f, size: d, on, off }), T = 1e3 / f, first = on[0]; return { T, z: t => at(t)[0], u: t => at(t)[1], a: t => at(t)[2], top: d * (TAU / T) ** 2, news: [...on, ...off].filter(Number.isFinite),
      times: (from, to) => { const a = Math.max(from, Math.min(to, first)), n = Math.max(1, Math.ceil((to - a) / (T / 44))); return [...a > from ? [from] : [], ...lots(a, to, n)]; } };
  }
  const FAST = 0.5 * C;                                                                              // nothing here moves faster than half the speed of light
  function hand(dt = 0.04) { // the charge follows a hand, as if on a short rubber band, and the lab remembers its way
    let first = 0; const Z = [0], U = [0], A = [0], part = t => { const x = Math.max(0, t / dt - first), j = Math.min(Math.floor(x), Z.length - 1); return [j, j === Z.length - 1 ? 0 : x - j]; };
    const own = { T: 1, to: 0, aim: 0, news: [], calm: 1e9, top: 1, now: 0,        // between two steps, the push changes evenly
      z: t => { if (t >= own.now) return Z.at(-1) + U.at(-1) * (t - own.now); const [j, f] = part(t), h = f * dt; return f ? Z[j] + h * (U[j] + h * (A[j] / 2 + f * (A[j + 1] - A[j]) / 6)) : Z[j]; },
      u: t => { const [j, f] = part(t); return f ? U[j] + f * dt * (A[j] + f * (A[j + 1] - A[j]) / 2) : U[j]; }, a: t => { const [j, f] = part(t); return f ? A[j] + f * (A[j + 1] - A[j]) : A[j]; },
      move(span) { // step on by about `span` ns
        for (let j = Math.max(1, Math.round(span / dt)); j--;) {
          const z = Z.at(-1), u = U.at(-1), a = A.at(-1); own.aim += (own.to - own.aim) * dt / 1.2; const wish = Math.max(-0.9 * FAST, Math.min(0.9 * FAST, (own.aim - z) / 1.5)), push = (wish - u) / 0.7; let a1 = a + (push - a) * dt / 0.36, u1 = u + (a + a1) / 2 * dt, z1 = z + dt * (u + dt * (2 * a + a1) / 6);
          if (Math.abs(own.to - z) < 1e-5 && Math.abs(u) < 1e-6 && Math.abs(a) < 1e-6) { a1 = u1 = 0; own.aim = own.to = z1; }
          const moves = Math.abs(a1) + Math.abs(u1) > 1e-3; if (moves && own.calm > 12) { own.news.push(own.now); if (own.news.length > 3) own.news.shift(); } own.calm = moves ? 0 : own.calm + dt;
          Z.push(z1); U.push(u1); A.push(a1); own.now = (first + Z.length - 1) * dt; if (Z.length > 6000) { for (const l of [Z, U, A]) l.splice(0, 1500); first += 1500; }
        }
      },
      times(from, to) { const a = Math.max(from, first * dt), out = a > from ? [from, a] : [from]; let last = 0; for (let j = Math.ceil(a / dt - first + 1e-6); (first + j) * dt < to; j++) if (++last >= (Math.abs(U[j]) + Math.abs(A[j]) > 1e-5 ? 3 : 14)) { out.push((first + j) * dt); last = 0; } out.push(to); return out; } };
    return own;
  }

  // ---------- One charge. The probe is at x to the side and z above the middle.
  const left = (path, x, z, t) => { // when the news left that arrives at (x, z) at the moment t
    let s = t - Math.hypot(x, z - path.z(t)) / C; for (let j = 0; j < 60; j++) { const dz = z - path.z(s), R = Math.hypot(x, dz), miss = s + R / C - t, k = 1 - dz / R * path.u(s) / C; s -= miss / k; if (Math.abs(miss) < 1e-11) break; } return s;
  };
  function potentials(path, x, z, t, q = Q) { const s = left(path, x, z, t), dz = z - path.z(s), R = Math.hypot(x, dz), V = K * q / (R - dz * path.u(s) / C); return [V, V * path.u(s) / (C * C)]; }      // V, and A along the line, in V·ns/m
  // E has two parts. The outward one points along the line that the charge would have if its speed hadn't changed since the news left:
  // away from where it would be now. The other one, the kink, points straight across the way on which the news came.
  function probe(path, x, z, t, q = Q) { // E from the slopes of the potentials: E = −∇V − ∂A/∂t
    const s = left(path, x, z, t), dz = z - path.z(s), R = Math.hypot(x, dz), h = 1e-4 * Math.min(R, 3), V = (a, b, c) => potentials(path, a, b, c, q);
    const Ex = -(V(x + h, z, t)[0] - V(x - h, z, t)[0]) / (2 * h), k = h / C, Ez = -(V(x, z + h, t)[0] - V(x, z - h, t)[0]) / (2 * h) - (V(x, z, t + k)[1] - V(x, z, t - k)[1]) / (2 * k);
    const nx = x / R, nz = dz / R, mz = nz - path.u(s) / C, m = Math.hypot(nx, mz), way = x < 0 ? -1 : 1;
    return { s, R, sin: Math.abs(nx), cos: nz, Ex, Ez, out: (Ex * nx + Ez * nz) * m / (nx * nx + nz * mz), side: way * (Ex * mz - Ez * nx) / (nx * nx + nz * mz) };            // `side` is plus when it points away from the top
  }
  function theory(path, x, z, t, q = Q) { // the same from the speed and the acceleration when the news left
    const s = left(path, x, z, t), dz = z - path.z(s), R = Math.hypot(x, dz), b = path.u(s) / C, a = path.a(s), cos = dz / R, sin = Math.abs(x) / R, k = 1 - b * cos, m = Math.sqrt(1 - 2 * b * cos + b * b), rest = K * q * (1 - b * b) * m / (k ** 3 * R * R), wave = K * q * a * sin / (C * C * R * k ** 3);
    return { s, R, sin, cos, b, a, k, out: rest, side: wave };
  }
  // A field line. In the frame of the charge it always leaves in the same direction. What left at s flies straight on with the
  // speed of light, and the speed of the charge turns its direction: cos θ = (cos θ′ + β) / (1 + β cos θ′).
  const turned = (c, b) => (c + b) / (1 + b * c);
  function line(path, t, angle, times) { const c = Math.cos(angle), way = Math.sign(Math.sin(angle)) || 1; return times.map(s => { const b = path.u(s) / C, cos = turned(c, b), r = C * (t - s); return [way * r * Math.sqrt(Math.max(0, 1 - cos * cos)), path.z(s) + r * cos]; }); }

  // ---------- A short wire of length l, with the current I₀ cos ωt, the same all along it. Its ends hold the charge q = I₀/ω.
  // Complex numbers are pairs. The probe sees V of the two ends and A of six pieces of the wire, each as it was R/c earlier.
  const GAUSS = [[-0.9324695142, 0.1713244924], [-0.6612093865, 0.3607615730], [-0.2386191861, 0.4679139346], [0.2386191861, 0.4679139346], [0.6612093865, 0.3607615730], [0.9324695142, 0.1713244924]];
  function wire({ f, l, I }) {
    const w = TAU * f * 1e6, c = C * 1e9, k = w / c, q = I / w, lam = c / (f * 1e6), late = R => [Math.cos(k * R) / R, -Math.sin(k * R) / R];
    const V = (x, z) => { const a = late(Math.hypot(x, z - l / 2)), b = late(Math.hypot(x, z + l / 2)); return [K * q * (a[1] - b[1]), -K * q * (a[0] - b[0])]; };                        // q̃ = −jI₀/ω at the upper end
    const A = (x, z) => { let re = 0, im = 0; for (const [p, g] of GAUSS) { const a = late(Math.hypot(x, z - p * l / 2)); re += g * a[0]; im += g * a[1]; } const m = MU / (4 * Math.PI) * I * l / 2; return [m * re, m * im]; };
    function at(R, th) { // peak values as complex numbers: outward, across (away from the top end), and H around the wire
      const sin = Math.sin(th * RAD), cos = Math.cos(th * RAD), x = R * sin, z = R * cos, h = 1e-4 * Math.min(R, lam / 6), slope = (F, a, b) => { const p = F(x + a * h, z + b * h), m = F(x - a * h, z - b * h); return [(p[0] - m[0]) / (2 * h), (p[1] - m[1]) / (2 * h)]; };
      const vx = slope(V, 1, 0), vz = slope(V, 0, 1), a = A(x, z), Ex = vx.map(v => -v), Ez = [-vz[0] + w * a[1], -vz[1] - w * a[0]], H = slope(A, 1, 0).map(v => -v / MU);
      return { Er: [0, 1].map(j => Ex[j] * sin + Ez[j] * cos), Et: [0, 1].map(j => Ex[j] * cos - Ez[j] * sin), H };
    }
    function ball(R, n = 60) { // the power through a ball around the wire, ring by ring: its mean, and the part that goes out and comes back
      let mean = 0, re = 0, im = 0; for (let j = 0; j < n; j++) { const th = 180 * (j + 0.5) / n, { Et: e, H: h } = at(R, th), dA = TAU * R * R * (Math.cos(th * RAD - Math.PI / (2 * n)) - Math.cos(th * RAD + Math.PI / (2 * n))); mean += dA * (e[0] * h[0] + e[1] * h[1]) / 2; re += dA * (e[0] * h[0] - e[1] * h[1]) / 2; im += dA * (e[0] * h[1] + e[1] * h[0]) / 2; }
      return { mean, swing: Math.hypot(re, im), at: t => mean + re * Math.cos(2 * w * t * 1e-9) - im * Math.sin(2 * w * t * 1e-9) };
    }
    const far = (R, th) => I * l * k * ETA * Math.abs(Math.sin(th * RAD)) / (4 * Math.PI * R), Rrad = 80 * Math.PI ** 2 * (l / lam) ** 2;
    return { f, l, I, w, k, q, lam, at, ball, far, H: (R, th) => far(R, th) / ETA, S: (R, th) => far(R, th) ** 2 / (2 * ETA), Rrad, P: I * I * Rrad / 2, near: lam / TAU, terms: (R, th) => { const e = far(R, th), x = 1 / (k * R); return [e, e * x, e * x * x]; } };
  }
  // The electric lines around the wire, far shorter than a wavelength: each one is a curve sin²θ · G(r) = level, with
  // G = p/r + p′/c. Here p is the size of the wire's charge times its length, as it was r/c earlier.
  const lines = (p, t) => r => { const s = p(t - r / C); return s[0] / r + s[1] / C; };
  function loops(G, level, from, to, n = 260, table = null) { // where G is beyond the level there's a line. Returns lists of [r, θ in the upper half]. `table` has G at the n + 1 places, if they're known
    const round = (e, r) => [0.02, 0.09, 0.2, 0.36, 0.6].map(k => { const q = e + (r - e) * k; return [q, Math.asin(Math.min(1, Math.sqrt(level / G(q))))]; }).filter(p => p[1] >= 0);        // where a line closes it turns fast, so it needs more points there
    const out = []; let run = null, r0 = from, g0 = (table ? table[0] : G(from)) / level - 1; if (g0 >= 0) run = [[from, Math.asin(Math.sqrt(1 / (g0 + 1)))]];
    for (let j = 1; j <= n; j++) { const r = from + (to - from) * j / n, g = (table ? table[j] : G(r)) / level - 1, edge = () => { let a = r0, b = r; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if ((G(m) / level - 1 >= 0) === (g0 >= 0)) a = m; else b = m; } return (a + b) / 2; };
      if (g >= 0 && !run) { const e = edge(); run = [[e, Math.PI / 2], ...round(e, r)]; } if (g >= 0) run.push([r, Math.asin(Math.sqrt(1 / (g + 1)))]); if (g < 0 && run) { const e = edge(); run.push(...round(e, r0).reverse(), [e, Math.PI / 2]); out.push({ pts: run, open: run[0][0] === from }); run = null; } r0 = r; g0 = g; }
    if (run) out.push({ pts: run, open: run[0][0] === from, cut: true }); return out;
  }
  return { C, K, Q, EPS, MU, ETA, TAU, RAD, FAST, kick, shake, hand, swing, left, probe, theory, line, turned, wire, lines, loops, lots };
})();
if (typeof module !== 'undefined') module.exports = ShakeEngine;
