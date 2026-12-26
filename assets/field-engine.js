// Lab 6, the physics: the electric field of charged shapes at rest, in empty space. SI units.
//
// Every shape here looks the same all the way round the z axis. It is a list of parts:
//   { kind, q, z, a, l }   kind: point, line, ring, disc, ball, shell, tube
//   q is the charge in C (point, ring, ball, shell), in C/m (line, tube) or in C/m² (disc). z is the height of its centre,
//   a its radius and l its length. A line or a disc may be endless (l or a = Infinity). A tube always is.
//
// There are two ways to the field, and they don't share any formula:
//   pieces()  cuts the charge into a few thousand small pieces, as Coulomb's law asks (13.1). add() adds up their arrows.
//             This is what the probe reads.
//   field()   gives the finished sum of each part at once, in cylinder coordinates. It is quick, so it draws the lines and
//             fills the closed surfaces. The tests compare it with add().
const FieldEngine = (() => {
  const EPS0 = 8.8541878128e-12, K = 1 / (4 * Math.PI * EPS0), TAU = 2 * Math.PI;

  // ---------- Cutting: eight places and weights for each interval (Gauss and Legendre)
  const NODE = [0.1834346424956498, 0.5255324099163290, 0.7966664774136267, 0.9602898564975363], WEIGHT = [0.3626837833783620, 0.3137066458778873, 0.2223810344533745, 0.1012285362903763];
  const over = (from, to, act) => { const m = (from + to) / 2, h = (to - from) / 2; for (let j = 0; j < 4; j++) { act(m - h * NODE[j], h * WEIGHT[j]); act(m + h * NODE[j], h * WEIGHT[j]); } };
  // The same, with finer and finer cuts towards the place `at`. The finest have the size `least`.
  const towards = (from, to, at, least, act) => {
    const cuts = [from, to]; if (at > from && at < to) cuts.push(at);
    for (let h = Math.max(least, 1e-9 * (to - from)); h < to - from; h *= 2) { if (at - h > from && at - h < to) cuts.push(at - h); if (at + h > from && at + h < to) cuts.push(at + h); }
    cuts.sort((a, b) => a - b); for (let j = 1; j < cuts.length; j++) if (cuts[j] > cuts[j - 1]) over(cuts[j - 1], cuts[j], act);
  };

  // Cut one part into pieces, as they suit a probe at (r, 0, z): give(x, y, z, charge)
  const CUT = {
    point: (p, r, z, give) => give(0, 0, p.z, p.q),
    line(p, r, z, give) {
      if (p.l === Infinity) { for (let j = 0; j < 8; j++) over(-Math.PI / 2 + j * Math.PI / 8, -Math.PI / 2 + (j + 1) * Math.PI / 8, (t, w) => give(0, 0, z + r * Math.tan(t), p.q * r * w / Math.cos(t) ** 2)); return; }   // equal angles, as in lecture 13
      const lo = p.z - p.l / 2, hi = p.z + p.l / 2; towards(lo, hi, Math.min(hi, Math.max(lo, z)), Math.max(r, lo - z, z - hi, 1e-7) / 2, (h, w) => give(0, 0, h, p.q * w));
    },
    ring: (p, r, z, give) => { const near = Math.hypot(r - p.a, z - p.z) / p.a / 2; for (const s of [1, -1]) towards(0, Math.PI, 0, near, (t, w) => give(p.a * Math.cos(t), s * p.a * Math.sin(t), p.z, p.q * w / TAU)); },
    disc(p, r, z, give) { // around the foot of the probe, with directions t and distances s
      const h = Math.max(Math.abs(z - p.z), 1e-7), out = (t, w, from, to) => { // s = h sinh u keeps the pieces small where they are near
        const a = Math.asinh(from / h), b = Math.asinh(to / h), n = Math.max(2, Math.ceil((b - a) / 1.5)); for (let j = 0; j < n; j++) over(a + (b - a) * j / n, a + (b - a) * (j + 1) / n, (u, v) => { const s = h * Math.sinh(u); give(r + s * Math.cos(t), s * Math.sin(t), p.z, p.q * s * h * Math.cosh(u) * v * w); });
      };
      if (p.a === Infinity) { for (let m = 0; m < 16; m++) for (let j = 0; j < 4; j++) over(j * Math.PI / 8, (j + 1) * Math.PI / 8, (t, w) => { const s = h * Math.tan(t), c = Math.PI * (m + 0.5) / 8; give(r + s * Math.cos(c), s * Math.sin(c), p.z, p.q * s * h / Math.cos(t) ** 2 * w * TAU / 16); }); return; }
      if (r < p.a) for (const q of [1, -1]) towards(0, Math.PI, Math.PI / 2, Math.max(1e-3, Math.sqrt(1 - (r / p.a) ** 2) / 2), (t, w) => out(q * t, w, 0, Math.sqrt(Math.max(0, p.a ** 2 - (r * Math.sin(t)) ** 2)) - r * Math.cos(t)));
      else { const most = Math.asin(Math.min(1, p.a / r)); for (const q of [1, -1]) for (let j = 0; j < 4; j++) over(j * Math.PI / 8, (j + 1) * Math.PI / 8, (u, w) => { const t = most * Math.sin(u), m = r * Math.cos(t), k = Math.sqrt(Math.max(0, p.a ** 2 - (r * Math.sin(t)) ** 2)); out(Math.PI + q * t, w * most * Math.cos(u), m - k, m + k); }); }
    },
    shell(p, r, z, give) { // rings around the line from the centre to the probe, cut by their distance from the probe
      const D = Math.hypot(r, z - p.z), n = D > 1e-9 ? [r / D, (z - p.z) / D] : [0, 1], lo = Math.abs(D - p.a), hi = D + p.a;
      const round = (u, dq) => { const s = Math.sqrt(1 - u * u); for (let m = 0; m < 8; m++) { const c = Math.cos(TAU * (m + 0.5) / 8), e = Math.sin(TAU * (m + 0.5) / 8); give(p.a * (u * n[0] - s * c * n[1]), p.a * s * e, p.z + p.a * (u * n[1] + s * c * n[0]), dq / 8); } };
      if (D < 0.1 * p.a) for (let j = -2; j < 2; j++) over(j / 2, (j + 1) / 2, (u, w) => round(u, p.q * w / 2));                    // near the middle, all rings are equally far
      else towards(lo, hi, lo, Math.max(lo, 1e-9 * p.a) / 2, (d, w) => round(Math.min(1, Math.max(-1, (p.a ** 2 + D ** 2 - d ** 2) / (2 * p.a * D))), p.q * d * w / (2 * p.a * D)));
    },
    ball(p, r, z, give) { // cones with their tip at the probe
      const D = Math.hypot(r, z - p.z), n = D > 1e-9 ? [-r / D, -(z - p.z) / D] : [0, 1], rho = p.q / (4 / 3 * Math.PI * p.a ** 3), inside = D < p.a, most = inside ? Math.PI : Math.asin(p.a / D);
      for (let j = 0; j < 8; j++) over(j / 8, (j + 1) / 8, (v, w) => {
        const t = inside ? Math.PI * v : most * Math.sin(v * Math.PI / 2), dt = inside ? Math.PI * w : most * Math.cos(v * Math.PI / 2) * Math.PI / 2 * w, k = Math.sqrt(Math.max(0, p.a ** 2 - (D * Math.sin(t)) ** 2)), from = inside ? 0 : D * Math.cos(t) - k, to = D * Math.cos(t) + k;
        over(from, to, (d, y) => { for (let m = 0; m < 6; m++) { const c = Math.cos(TAU * (m + 0.5) / 6), e = Math.sin(TAU * (m + 0.5) / 6), s = Math.sin(t), u = Math.cos(t); give(r + d * (u * n[0] - s * c * n[1]), d * s * e, z + d * (u * n[1] + s * c * n[0]), rho * d * d * s * dt * y * TAU / 6); } });
      });
    },
    tube: (p, r, z, give) => { for (const s of [1, -1]) towards(0, Math.PI, 0, Math.max(1e-6, Math.abs(r - p.a) / p.a) / 2, (t, w) => { const x = p.a * Math.cos(t), y = s * p.a * Math.sin(t), d = Math.hypot(r - x, y); for (let j = 0; j < 4; j++) over(-Math.PI / 2 + j * Math.PI / 4, -Math.PI / 2 + (j + 1) * Math.PI / 4, (u, v) => give(x, y, z + d * Math.tan(u), p.q * w / TAU * d * v / Math.cos(u) ** 2)); }); },
  };
  const endless = parts => parts.some(p => p.kind === 'tube' || p.l === Infinity || p.a === Infinity);
  // Coulomb's law at the point (r, z): add up the arrows of all pieces, and their potentials. The charges in `parts` are the
  // source, and the answer has the field outwards from the axis and along it, the potential, the charge and how many pieces.
  function add(parts, r, z) {
    let Er = 0, Ez = 0, V = 0, Q = 0, n = 0;
    for (const p of parts) if (p.q) CUT[p.kind](p, r, z, (x, y, h, dq) => { const X = r - x, Z = z - h, d2 = X * X + y * y + Z * Z; if (d2 < 1e-24) return; const d = Math.sqrt(d2), k = K * dq / d2 / d; Er += k * X; Ez += k * Z; V += K * dq / d; Q += dq; n++; });
    return { Er, Ez, V: endless(parts) ? null : V, Q, n };
  }

  // ---------- The finished sums, part by part
  // Bulirsch's complete elliptic integral: ∫ (c cos² + s sin²) / ((cos² + p sin²) √(cos² + k² sin²)) from 0 to 90°
  const cel = (kc, p, c, s) => {
    let k = Math.max(1e-12, Math.abs(kc)), kk = k, em = 1, f, g, pp = Math.sqrt(Math.max(p, 1e-24)), cc = c, ss = s / pp;
    f = cc; cc += ss / pp; g = k / pp; ss = 2 * (ss + f * g); pp += g; g = em; em += k;
    for (let j = 0; j < 40 && Math.abs(g - k) > 1e-9 * g; j++) { k = 2 * Math.sqrt(kk); kk = k * em; f = cc; cc += ss / pp; g = kk / pp; ss = 2 * (ss + f * g); pp += g; g = em; em += k; }
    return Math.PI / 2 * (ss + cc * em) / (em * (em + pp));
  };
  const ringV = (q, a, r, h) => { const s = Math.hypot(r + a, h), k = Math.hypot(r - a, h) / s; return K * q * 2 / Math.PI * cel(k, 1, 1, 1) / s; };
  const FIELD = { // give [Er, Ez] at the distance r from the axis and the height h above the part's centre
    point: (p, r, h) => { const d = Math.hypot(r, h); if (d < 1e-9) return [0, 0]; const k = K * p.q / d ** 3; return [k * r, k * h]; },
    line(p, r, h) {
      if (p.l === Infinity) return [r < 1e-9 ? 0 : 2 * K * p.q / r, 0];
      const a = h + p.l / 2, b = h - p.l / 2, A = Math.hypot(r, a), B = Math.hypot(r, b); if (A < 1e-9 || B < 1e-9) return [0, 0];
      return [r < 1e-9 ? 0 : K * p.q / r * (a / A - b / B), K * p.q * (1 / B - 1 / A)];
    },
    ring(p, r, h) {
      const s2 = (r + p.a) ** 2 + h * h, d2 = (r - p.a) ** 2 + h * h; if (d2 < 1e-18) return [0, 0];
      const s = Math.sqrt(s2), k = Math.sqrt(d2 / s2), c = K * p.q * 2 / Math.PI / s, e = cel(k, 1, 1, k * k) / d2;      // the second kind, divided by the least distance squared
      return [r < 1e-9 ? 0 : c / (2 * r) * (cel(k, 1, 1, 1) - (p.a * p.a - r * r + h * h) * e), c * h * e];
    },
    disc(p, r, h) {
      const up = h < 0 ? -1 : 1, half = p.q / (2 * EPS0); if (p.a === Infinity) return [0, up * half];
      if (Math.abs(r - p.a) < 1e-7 * p.a) r = p.a * (1 - 1e-7);
      const s = Math.hypot(h, r + p.a), k = Math.hypot(h, r - p.a) / s, g = (p.a - r) / (p.a + r), turn = 2 / Math.PI * p.a / (p.a + r) * Math.abs(h) / s * cel(k, g * g, 1, g);
      return [r < 1e-9 ? 0 : -2 * half / Math.PI * p.a / s * cel(k, 1, 1, -1), up * half * ((r < p.a ? 1 : 0) - turn)];
    },
    shell: (p, r, h) => Math.hypot(r, h) < p.a * (1 - 1e-9) ? [0, 0] : FIELD.point(p, r, h),
    ball: (p, r, h) => { if (Math.hypot(r, h) >= p.a) return FIELD.point(p, r, h); const k = K * p.q / p.a ** 3; return [k * r, k * h]; },
    tube: (p, r) => [r < p.a * (1 - 1e-9) ? 0 : 2 * K * p.q / r, 0],
  };
  // The potential. Zero is far away. For an endless line it's 1 m away from it, and for an endless sheet at the sheet.
  const HEIGHT = {
    point: (p, r, h) => K * p.q / Math.max(1e-9, Math.hypot(r, h)),
    line(p, r, h) { r = Math.max(r, 1e-6); if (p.l === Infinity) return -2 * K * p.q * Math.log(r); const b = Math.abs(h) + p.l / 2, c = Math.abs(h) - p.l / 2; return K * p.q * Math.log((b + Math.hypot(r, b)) / (c > 0 ? c + Math.hypot(r, c) : r * r / (Math.hypot(r, c) - c))); },
    ring: (p, r, h) => ringV(p.q, p.a, r, h),
    disc(p, r, h) { if (p.a === Infinity) return -p.q * Math.abs(h) / (2 * EPS0); const [Er, Ez] = FIELD.disc(p, r, h); return p.a * ringV(TAU * p.a * p.q, p.a, r, h) - r * Er - h * Ez; },   // V grows in step with all lengths
    shell: (p, r, h) => K * p.q / Math.max(p.a, Math.hypot(r, h)),
    ball: (p, r, h) => { const d = Math.hypot(r, h); return d >= p.a ? K * p.q / d : K * p.q * (3 - (d / p.a) ** 2) / (2 * p.a); },
    tube: (p, r) => -2 * K * p.q * Math.log(Math.max(r, p.a)),
  };
  const field = (parts, r, z) => { let a = 0, b = 0; for (const p of parts) if (p.q) { const e = FIELD[p.kind](p, r, z - p.z); a += e[0]; b += e[1]; } return [a, b]; };
  const potential = (parts, r, z) => { let v = 0; for (const p of parts) if (p.q) v += HEIGHT[p.kind](p, r, z - p.z); return v; };
  const at = (parts, x, y, z) => { const r = Math.hypot(x, y), [a, b] = field(parts, r, z); return r < 1e-12 ? [0, 0, b] : [a * x / r, a * y / r, b]; };

  // How far the nearest charge of a part is
  const gap = (p, r, z) => {
    const h = z - p.z;
    switch (p.kind) {
      case 'line': return Math.hypot(r, Math.max(0, Math.abs(h) - p.l / 2));
      case 'ring': return Math.hypot(r - p.a, h);
      case 'disc': return Math.hypot(Math.max(0, r - p.a), h);
      case 'shell': return Math.abs(Math.hypot(r, h) - p.a);
      case 'ball': return Math.max(0, Math.hypot(r, h) - p.a);
      case 'tube': return Math.abs(r - p.a);
      default: return Math.hypot(r, h);
    }
  };
  const charge = p => p.kind === 'line' ? p.q * p.l : p.kind === 'disc' ? p.q * Math.PI * p.a ** 2 : p.kind === 'tube' ? p.q * Infinity : p.q;      // in C, or ±Infinity
  // The work for one coulomb: walk along straight steps from one point to the other, against the field. 14.1
  function walk(parts, [r0, z0], [r1, z1]) {
    const L = Math.hypot(r1 - r0, z1 - z0); if (!L) return 0; let sum = 0; const u = [(r1 - r0) / L, (z1 - z0) / L], cuts = new Set([0, L]);
    for (const p of parts) { const s = Math.min(L, Math.max(0, -(r0 * u[0] + (z0 - p.z) * u[1]))); cuts.add(s); if (['ball', 'shell', 'tube'].includes(p.kind)) for (const q of [1, -1]) { const f = p.kind === 'tube' ? u[0] : 1, b = p.kind === 'tube' ? r0 * u[0] : r0 * u[0] + (z0 - p.z) * u[1], c = (p.kind === 'tube' ? r0 * r0 : r0 * r0 + (z0 - p.z) ** 2) - p.a ** 2, A = f * f || 1, d = b * b - A * c; if (d > 0) { const t = (-b + q * Math.sqrt(d)) / A; if (t > 0 && t < L) cuts.add(t); } } if (p.kind === 'disc' && u[1]) { const t = (p.z - z0) / u[1]; if (t > 0 && t < L) cuts.add(t); } }
    const list = [...cuts].sort((a, b) => a - b);
    for (let j = 1; j < list.length; j++) { const [a, b] = [list[j - 1], list[j]]; if (b - a < 1e-12) continue; const m = (a + b) / 2, act = (t, w) => { const [Er, Ez] = field(parts, r0 + t * u[0], z0 + t * u[1]); sum -= (Er * u[0] + Ez * u[1]) * w; }; towards(a, m, a, (b - a) * 1e-5, act); towards(m, b, b, (b - a) * 1e-5, act); }
    return sum;
  }

  // ---------- Closed surfaces: { kind: ball, can, box or balloon, s: its size, x, z: its centre }
  // s is the radius. A can is 2s high, and a box has sides of 2s. The balloon is a ball with dents.
  const dent = (a, b, c) => 1 + 0.42 * a * c + 0.3 * (a * a - c * c) - 0.22 * b * b + 0.16 * c * (1 - 2 * a);
  const within = (S, x, y, z) => { const a = x - S.x, c = z - S.z; if (S.kind === 'can') return Math.hypot(a, y) < S.s && Math.abs(c) < S.s; if (S.kind === 'box') return Math.max(Math.abs(a), Math.abs(y), Math.abs(c)) < S.s; const d = Math.hypot(a, y, c); return d < S.s * (S.kind === 'balloon' && d ? dent(a / d, y / d, c / d) : 1); };
  // Its patches: each maps (u, v) from 0 to 1 to a place, and has a number of tiles both ways, for drawing
  function patches(S) {
    const { s, x, z } = S, put = f => (u, v) => { const [a, b, c] = f(u, v); return [x + a, b, z + c]; };
    if (S.kind === 'box') return [[0, 1, 2], [1, 2, 0], [2, 0, 1]].flatMap(([i, j, k]) => [1, -1].map(w => ({ n: 8, m: 8, at: put((u, v) => { const p = [0, 0, 0]; p[i] = s * (2 * u - 1); p[j] = w * s * (2 * v - 1); p[k] = w * s; return p; }) })));
    const cap = w => ({ n: 4, m: 24, at: put((u, v) => [s * u * Math.cos(TAU * v), w * s * u * Math.sin(TAU * v), w * s]) });
    if (S.kind === 'can') return [cap(1), { n: 8, m: 24, at: put((u, v) => [s * Math.cos(TAU * v), s * Math.sin(TAU * v), s * (1 - 2 * u)]) }, cap(-1)].map((p, j) => j === 1 ? { ...p, flip: true } : p);
    return [{ n: 14, m: 28, flip: true, at: put((u, v) => { const t = Math.PI * u, a = Math.sin(t) * Math.cos(TAU * v), b = Math.sin(t) * Math.sin(TAU * v), c = Math.cos(t), k = s * (S.kind === 'balloon' ? dent(a, b, c) : 1); return [k * a, k * b, k * c]; }) }];
  }
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], less = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  // Where the field jumps: at a sheet, or at the wall of a shell or a tube. In a ball it bends there.
  const side = { disc: (p, r, z) => z - p.z, shell: (p, r, z) => Math.hypot(r, z - p.z) - p.a, tube: (p, r) => r - p.a }; side.ball = side.shell;
  // Where f changes its sign between 0 and 1. A thin wire can hide between two places, so look closer where f comes near zero
  function jumps(f, N) {
    const out = [], v = Array.from({ length: N + 1 }, (_, j) => f(j / N)), root = (lo, hi, was) => { for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (f(m) * was > 0) lo = m; else hi = m; } out.push((lo + hi) / 2); };
    for (let j = 1; j <= N; j++) {
      if (v[j] * v[j - 1] < 0) root((j - 1) / N, j / N, v[j - 1]);
      const w = Math.sign(v[j]), a = v[j - 1] * w, b = v[j] * w, c = j < N ? v[j + 1] * w : a; if (j === N || !w || a < b || c < b || b > a + c - 2 * b) continue;
      let lo = (j - 1) / N, hi = (j + 1) / N; for (let k = 0; k < 16; k++) { const p = lo + 0.382 * (hi - lo), q = lo + 0.618 * (hi - lo); if (f(p) * w < f(q) * w) hi = q; else lo = p; }
      const m = (lo + hi) / 2; if (f(m) * w < 0) { root((j - 1) / N, m, w); root(m, (j + 1) / N, -w); }
    }
    return out;
  }
  const wide = (a, b) => Math.hypot(...less(a, b));
  // Cuts between 0 and 1 for a sum along the path c(t): at every jump, and finer and finer towards the nearest charge
  function cuts(live, c, n, grow, seen = new Set()) {      // each step away is `grow` times longer
    for (let j = 0; j <= n; j++) seen.add(j / n);
    const N = 32, spot = t => { const q = c(t); return [Math.hypot(q[0], q[1]), q[2]]; }, path = Array.from({ length: N + 1 }, (_, j) => spot(j / N));
    let long = 0; for (let j = 1; j <= N; j++) long += Math.hypot(path[j][0] - path[j - 1][0], path[j][1] - path[j - 1][1]); if (long < 1e-9) return seen;
    const round = wide(c(0), c(1)) < 1e-9, put = q => { if (round) q -= Math.floor(q); if (q > 0 && q < 1) seen.add(q); };        // a path that closes goes on past its end
    for (const p of live) {
      if (side[p.kind]) for (const t of jumps(t => side[p.kind](p, ...spot(t)), N)) seen.add(t);
      const g = path.map(q => gap(p, ...q)), first = g.indexOf(Math.min(...g));
      for (let k = 0; k <= N; k++) if (k === first || p.kind === 'tube' && (!k || g[k] < g[k - 1]) && (k === N || g[k] <= g[k + 1])) {      // a wire can be near in more than one place
        let lo = Math.max(0, k - 1) / N, hi = Math.min(N, k + 1) / N;
        for (let i = 0; i < 40; i++) { const a = lo + 0.382 * (hi - lo), b = lo + 0.618 * (hi - lo); if (gap(p, ...spot(a)) < gap(p, ...spot(b))) hi = b; else lo = a; }
        const t = (lo + hi) / 2, least = Math.max(side[p.kind] ? Math.min(0.02, p.kind === 'tube' ? p.a / long : 1) : 1e-5, gap(p, ...spot(t)) / long); if (least < 0.5) { put(t); for (let h = least; h < 0.5; h *= grow) { put(t - h); put(t + h); } }
      }
    }
    return seen;
  }
  // Where a sheet or a wall begins to cut the patch: there the number of jumps along u changes with v
  function begins(live, at, seen) {
    const cut = live.filter(p => side[p.kind] && p.kind !== 'ball'), count = v => { let n = 0; for (const p of cut) n += jumps(u => { const q = at(u, v); return side[p.kind](p, Math.hypot(q[0], q[1]), q[2]); }, 24).length; return n; };
    if (!cut.length) return; const list = [...seen, ...Array.from({ length: 41 }, (_, j) => j / 40)].sort((a, b) => a - b); let was = count(list[0]);
    for (let i = 1; i < list.length; i++) { const now = count(list[i]); if (now !== was) { let lo = list[i - 1], hi = list[i]; for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; if (count(m) === was) lo = m; else hi = m; } const v = (lo + hi) / 2; for (const h of [0, 0.003, 0.014]) for (const q of [v - h, v + h]) if (q > 0 && q < 1) seen.add(q); } was = now; }
  }
  const along = (set, act) => { const list = [...set].sort((a, b) => a - b); for (let j = 1; j < list.length; j++) if (list[j] - list[j - 1] > 1e-12) over(list[j - 1], list[j], act); };
  // The flux of D through a closed surface, in C: out, in, and together, from a few thousand places on it.
  // The list `tiles` is for drawing: four corners and D straight through, in C/m².
  function flux(parts, S, quick = false) { // quick: a little rougher, while something is being dragged
    let out = 0, into = 0, count = 0; const tiles = [], live = parts.filter(p => p.q), e = 1e-4, thin = live.every(p => ['point', 'line', 'ring'].includes(p.kind));
    for (const patch of patches(S)) {
      const normal = (u, v) => cross(less(patch.at(u + e, v), patch.at(u - e, v)), less(patch.at(u, v + e), patch.at(u, v - e))), dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      const take = (u, v, w) => { const f = EPS0 * w * dot3(at(live, ...patch.at(u, v)), normal(u, v)) / (4 * e * e); if (f > 0) out += f; else into += f; count++; };
      const tile = (u, v, du, dv, deep) => { // for points and thin lines of charge: cut a tile again if it's close to them
        const m = u + du / 2, n = v + dv / 2, c = patch.at(m, n), r = Math.hypot(c[0], c[1]), su = wide(patch.at(u + du, n), patch.at(u, n)), sv = wide(patch.at(m, v + dv), patch.at(m, v)), size = Math.max(su, sv);
        if (deep < 9 && live.some(p => gap(p, r, c[2]) < (p.kind === 'ring' ? 2.6 : 1.8) * size)) { const a = su > 0.6 * size ? 2 : 1, b = sv > 0.6 * size ? 2 : 1; for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) tile(u + i * du / a, v + j * dv / b, du / a, dv / b, deep + 1); return; }
        for (const a of [-1, 1]) for (const b of [-1, 1]) take(m + a * du / Math.sqrt(12), n + b * dv / Math.sqrt(12), du * dv / 4);
      };
      if (thin) { for (let i = 0; i < patch.n; i++) for (let j = 0; j < patch.m; j++) tile(i / patch.n, j / patch.m, 1 / patch.n, 1 / patch.m, 0); }
      else { const across = new Set(), grow = quick ? 6 : 3; for (const u of [0.02, 0.27, 0.5, 0.73, 0.98]) cuts(live, v => patch.at(u, v), patch.m / 4, grow, across); if (!quick) begins(live, patch.at, across); along(across, (v, wv) => along(cuts(live, u => patch.at(u, v), quick ? 2 : 6, grow), (u, wu) => take(u, v, wu * wv))); }
      for (let i = 0; i < patch.n; i++) for (let j = 0; j < patch.m; j++) {
        const u = i / patch.n, v = j / patch.m, du = 1 / patch.n, dv = 1 / patch.m, c = patch.at(u + du / 2, v + dv / 2), n = normal(u + du / 2, v + dv / 2), k = Math.hypot(...n) || 1;
        tiles.push({ corners: [patch.at(u, v), patch.at(u + du, v), patch.at(u + du, v + dv), patch.at(u, v + dv)], centre: c, normal: n.map(q => q / k), D: EPS0 * dot3(at(live, ...c), n) / k });
      }
    }
    return { out, into, net: out + into, tiles, count };
  }
  // The charge inside a closed surface, counted: the share of each circle of charge that lies inside
  function inside(parts, S, quick = false) {
    const exact = S.kind !== 'balloon', least = quick ? (exact ? 5 : 3) : exact ? 7 : 5, steps = quick ? 18 : 36;
    const share = (r, z) => { // of the circle with radius r at the height z. The surface looks the same from the front and the back
      if (r < 1e-12) return within(S, 0, 0, z) ? 1 : 0;
      if (S.kind === 'box') { // the angles where |x| and |y| are both small enough
        if (Math.abs(z - S.z) >= S.s) return 0; const angle = v => Math.acos(Math.min(1, Math.max(-1, v))), a = angle((S.x + S.s) / r), b = angle((S.x - S.s) / r), c = r <= S.s ? Math.PI / 2 : Math.asin(S.s / r);
        return (Math.max(0, Math.min(b, c) - a) + Math.max(0, b - Math.max(a, Math.PI - c))) / Math.PI;
      }
      if (exact) { // at each height, a sphere or a cylinder is a round disc
        const h = z - S.z, k = S.kind === 'can' ? (Math.abs(h) < S.s ? S.s : 0) : Math.sqrt(Math.max(0, S.s * S.s - h * h)), x = Math.abs(S.x); if (!k || r <= x - k || r >= x + k) return 0; if (r <= k - x) return 1;
        return Math.acos(Math.min(1, Math.max(-1, (r * r + x * x - k * k) / (2 * r * x)))) / Math.PI;
      }
      const stops = Array.from({ length: steps + 1 }, (_, j) => Math.PI * j / steps), test = t => within(S, r * Math.cos(t), r * Math.sin(t), z); let sum = 0, was = test(0);
      for (let j = 1; j < stops.length; j++) { const a = stops[j - 1], b = stops[j], now = test(b); if (now === was) sum += now ? b - a : 0; else { let lo = a, hi = b; for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (test(m) === was) lo = m; else hi = m; } sum += was ? lo - a : b - lo; } was = now; }
      return sum / Math.PI;
    };
    const add = (f, a, b, fa, fb, scale, deep) => { const m = (a + b) / 2, fm = f(m), whole = (fa + 4 * fm + fb) / 6 * (b - a); return deep > 14 || (deep > least && Math.abs(fa - 2 * fm + fb) * (b - a) < scale) ? whole : add(f, a, m, fa, fm, scale, deep + 1) + add(f, m, b, fm, fb, scale, deep + 1); };
    const all = (f, a, b, most = 1) => add(f, a, b, f(a), f(b), (quick ? 3e-5 : 3e-6) * most * (b - a), 0), wide = 1.9 * S.s, most = Math.abs(S.x) + 1.5 * wide;      // cut finer where the share jumps, and look only where the surface is
    const part = (a, b, mid, act) => { const lo = Math.max(a, mid - wide), hi = Math.min(b, mid + wide); return hi > lo ? act(lo, hi) : 0; };
    // the length of an upright wire at (x, y) that lies inside: find each place where it crosses the surface
    const length = (x, y, lo, hi) => {
      const n = quick ? 40 : 80, test = z => within(S, x, y, z); let sum = 0, a = lo, was = test(lo);
      for (let j = 1; j <= n; j++) { const b = lo + (hi - lo) * j / n, now = test(b); if (now === was) sum += now ? b - a : 0; else { let l = a, h = b; for (let k = 0; k < 30; k++) { const m = (l + h) / 2; if (test(m) === was) l = m; else h = m; } sum += was ? l - a : b - l; } a = b; was = now; }
      return sum;
    };
    let Q = 0;
    for (const p of parts) {
      if (!p.q) continue;
      if (p.kind === 'point') Q += p.q * share(0, p.z);
      else if (p.kind === 'line' || p.kind === 'tube') { const half = p.kind === 'tube' ? Infinity : p.l / 2; Q += p.q * part(p.z - half, p.z + half, S.z, (lo, hi) => {
          if (exact) return all(z => share(p.kind === 'tube' ? p.a : 0, z), lo, hi);
          if (p.kind === 'line') return length(0, 0, lo, hi);
          return all(t => length(p.a * Math.cos(t), p.a * Math.sin(t), lo, hi), 0, Math.PI, S.s) / Math.PI;       // a wall is many thin wires, side by side
        }); }
      else if (p.kind === 'ring') Q += p.q * share(p.a, p.z);
      else if (p.kind === 'disc') { const R = Math.min(p.a, most); Q += p.q * all(r => TAU * r * share(r, p.z), 0, R, TAU * R); }
      else if (p.kind === 'shell') Q += p.q / 2 * part(-p.a, p.a, S.z - p.z, (lo, hi) => all(u => share(p.a * (1 - 1e-7) * Math.sqrt(Math.max(0, 1 - u * u)), p.z + p.a * (1 - 1e-7) * u), lo / p.a, hi / p.a));
      else { const rough = exact && !quick ? 5 : 90; Q += p.q / (4 / 3 * Math.PI * p.a ** 3) * part(-p.a, p.a, S.z - p.z, (lo, hi) => all(h => { const e = Math.min(most, Math.sqrt(Math.max(0, p.a * p.a - h * h))); return e ? all(r => TAU * r * share(r, p.z + h), 0, e, rough * TAU * e) : 0; }, lo, hi, rough * Math.PI * Math.min(p.a, most) ** 2)); }
    }
    return Q;
  }

  // Does a good part of the charge lie on the surface itself? Then there's no saying whether it's inside.
  const touches = (parts, S) => { parts = parts.filter(p => p.q && p.kind !== 'ball'); const all = parts.length ? Math.max(...parts.map(p => Math.abs(inside([p], { ...S, s: 1.3 * S.s })))) : 0; return parts.some(p => Math.abs(inside([p], { ...S, s: 1.002 * S.s }) - inside([p], { ...S, s: 0.998 * S.s })) > 0.02 * all); };

  // ---------- Field lines, in the plane through the axis: a list of [r, z], from a plus charge or towards a minus charge.
  // `way` is 1 along the field and -1 against it. It stops at the distance `far` from the middle, or at a charge that ends it.
  function trace(parts, r, z, way, far) {
    const live = parts.filter(p => p.q), line = [[r, z]], dir = (a, b) => { const e = field(live, Math.abs(a), b), k = way / (Math.hypot(...e) || 1); return [a < 0 ? -e[0] * k : e[0] * k, e[1] * k]; };
    let arrives = null;
    for (let n = 0; n < 1500; n++) {
      const near = Math.min(...live.map(p => gap(p, Math.abs(r), z))), h = Math.min(0.03 * far, Math.max(0.0015 * far, 0.2 * near));
      const a = dir(r, z), b = dir(r + h / 2 * a[0], z + h / 2 * a[1]), c = dir(r + h / 2 * b[0], z + h / 2 * b[1]), d = dir(r + h * c[0], z + h * c[1]);
      const R = r + h / 6 * (a[0] + 2 * b[0] + 2 * c[0] + d[0]), Z = z + h / 6 * (a[1] + 2 * b[1] + 2 * c[1] + d[1]);
      if (Math.hypot(R - r, Z - z) < 0.2 * h) break;                             // the field turns round here: the line has reached a charge, or a place without field
      r = R; z = Z; line.push([r, z]);
      arrives = live.find(p => Math.sign(p.q) === -way && gap(p, Math.abs(r), z) < 0.004 * far); if (arrives) break;
      if (Math.hypot(r, z) > far) break;
    }
    return { line, arrives };
  }

  return { EPS0, K, add, pieces: (p, r, z, give) => CUT[p.kind](p, r, z, give), field, potential, at, gap, charge, walk, endless, within, patches, flux, inside, touches, trace, over };
})();
