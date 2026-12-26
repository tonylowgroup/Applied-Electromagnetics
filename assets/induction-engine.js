// Lab 8, the physics: a flux that changes, and the voltage that it makes. SI units everywhere.
// The flux is added up over the area of a turn, from the field of the magnet. The voltmeter takes another way: it adds up the push on
// the charges along the wire. For a moving magnet that's the electric field around it, for a moving wire it's u × B. That the two ways
// agree, moment by moment, is Faraday's law.
const InductionEngine = (() => {
  const TAU = 2 * Math.PI, MU0 = 4e-7 * Math.PI, G = 9.81, N = 1200;                    // N: steps in one run
  const MAGNET = { B: 1.2, a: 0.01, h: 0.02, mass: 0.094 };                             // 1.2 T, 1 cm in radius, 4 cm long, 94 g
  const COIL = 0.01, PIPE = { r: 0.011, l: 0.3, sigma: 5.8e7 }, BAR = { mass: 0.05, from: 0.1, to: way => way === 'go' ? 1.1 : 0.6 }, LOOP = 0.2, IRON = 1e4;      // the coil is 1 cm long. IRON: ampere-turns for each weber

  // ---------- The field of the magnet: a cylinder with a current around its wall. Closed form with elliptic integrals (Derby and Olbert, 2010)
  function cel(kc, p, c, s) {
    let k = Math.abs(kc), pp = Math.sqrt(p), cc = c, ss = s / pp, em = 1, f = cc; cc += ss / pp; let g = k / pp; ss = 2 * (ss + f * g); pp += g; g = em; em += k; let kk = k;
    while (Math.abs(g - k) > g * 1e-7) { k = 2 * Math.sqrt(kk); kk = k * em; f = cc; cc += ss / pp; g = kk / pp; ss = 2 * (ss + f * g); pp += g; g = em; em += k; }
    return Math.PI / 2 * (ss + cc * em) / (em * (em + pp));
  }
  function magnet(r, z) { // [B away from the axis, B along it], with the north pole at +z
    const { B, a, h } = MAGNET; r = Math.abs(r); if (Math.abs(r - a) < 1e-7) r = a - 1e-7;
    const y = (a - r) / (a + r), end = Z => { const far = Math.hypot(Z, r + a), k = Math.hypot(Z, a - r) / far; return [a / far * cel(k, 1, 1, -1), Z / far * cel(k, y * y, 1, y)]; }, p = end(z + h), m = end(z - h);
    return [B / Math.PI * (p[0] - m[0]), B / Math.PI * a / (a + r) * (p[1] - m[1])];
  }
  function ring(I, a, r, z) { // the field of a thin ring of current: two short magnets would do, but this is quicker
    const d = 1e-4 * a, one = (r, z) => { const y = (a - r) / (a + r), end = Z => { const far = Math.hypot(Z, r + a), k = Math.hypot(Z, a - r) / far; return [a / far * cel(k, 1, 1, -1), Z / far * cel(k, y * y || 1e-14, 1, y)]; }, p = end(z + d), m = end(z - d); return [p[0] - m[0], a / (a + r) * (p[1] - m[1])]; };
    return one(Math.abs(r), z).map(v => MU0 * I / (2 * d) / Math.PI * v);
  }

  // ---------- Sums and curves through points
  const GAUSS = [5, 8].reduce((o, n) => { // places and weights between 0 and 1
    o[n] = Array.from({ length: n }, (_, j) => { let x = Math.cos(Math.PI * (j + 0.75) / (n + 0.5)), d; for (let q = 0; q < 50; q++) { let a = 1, b = x; for (let m = 2; m <= n; m++) [a, b] = [b, ((2 * m - 1) * x * b - (m - 1) * a) / m]; d = n * (x * b - a) / (x * x - 1); const e = b / d; x -= e; if (Math.abs(e) < 1e-15) break; } return [(1 - x) / 2, 1 / ((1 - x * x) * d * d)]; }); return o;
  }, {});
  function spline(X, Y) { // a smooth curve through points, with no bend at its ends
    const n = X.length, M = new Float64Array(n), u = new Float64Array(n); for (let i = 1; i < n - 1; i++) { const s = (X[i] - X[i - 1]) / (X[i + 1] - X[i - 1]), p = s * M[i - 1] + 2; M[i] = (s - 1) / p; u[i] = (6 * ((Y[i + 1] - Y[i]) / (X[i + 1] - X[i]) - (Y[i] - Y[i - 1]) / (X[i] - X[i - 1])) / (X[i + 1] - X[i - 1]) - s * u[i - 1]) / p; } for (let k = n - 2; k >= 0; k--) M[k] = M[k] * M[k + 1] + u[k];
    return x => { if (x <= X[0]) return Y[0]; if (x >= X[n - 1]) return Y[n - 1]; let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (X[m] > x) hi = m; else lo = m; } const h = X[hi] - X[lo], a = (X[hi] - x) / h, b = 1 - a; return a * Y[lo] + b * Y[hi] + ((a ** 3 - a) * M[lo] + (b ** 3 - b) * M[hi]) * h * h / 6; };
  }

  // ---------- One turn of wire, of radius a, and the magnet at s along its axis, towards n̂. North points along n̂
  const STEPS = [[0, 0.01, 1e-3], [0.01, 0.03, 5e-4], [0.03, 0.06, 1e-3], [0.06, 0.2, 5e-3]], PLACES = [-0.24]; for (const [a, b, d] of [...STEPS.map(([a, b, d]) => [-b, -a, d]).reverse(), ...STEPS]) for (let j = 0; j < Math.round((b - a) / d); j++) PLACES.push(a + j * d); PLACES.push(0.2, 0.24);
  const disc = a => { const m = MAGNET.a, d = Math.min(1.5e-3, 0.4 * (a - m)), out = []; for (const [from, to, edge] of [[0, m - d], [m, m - d, 1], [m, m + d, 1], [m + d, m + 0.2 * (a - m) + d], [m + 0.2 * (a - m) + d, a]]) for (const [x, w] of GAUSS[8]) { const r = from + (to - from) * (edge ? x * x : x); out.push([r, TAU * r * w * (edge ? 2 * x : 1) * Math.abs(to - from)]); } return out; };      // rings of area, thinner near the wall of the magnet
  const known = new Map();
  function turn(a) {
    const key = a.toFixed(5); if (known.has(key)) return known.get(key); const area = disc(a), half = PLACES.filter(z => z >= 0), phi = new Map(), edge = new Map();
    for (const z of half) { phi.set(z, area.reduce((sum, [r, dA]) => sum + magnet(r, z)[1] * dA, 0)); edge.set(z, TAU * a * magnet(a, z)[0]); }      // the flux through the area, and B across the wire times its length
    const near = z => half.reduce((b, v) => Math.abs(v - z) < Math.abs(b - z) ? v : b), one = spline(PLACES, PLACES.map(z => phi.get(near(Math.abs(z))))), rim = spline(PLACES, PLACES.map(z => Math.sign(z) * edge.get(near(Math.abs(z)))));
    const out = { flux: s => one(-s), rim: s => rim(-s) }; if (known.size > 40) known.clear(); known.set(key, out); return out;
  }
  const spread = f => s => GAUSS[5].reduce((sum, [x, w]) => sum + w * f(s + (x - 0.5) * COIL), 0);      // the mean over the turns of a coil

  // ---------- The five experiments. Each one gives the flux at the place x, what the voltmeter reads at the place x and the speed u, and
  // the way that x moves with time. x is the magnet's place, the bar's place, or the loop's angle
  const smooth = (t, T, e) => t <= 0 ? 0 : t >= T ? 1 : (t < e ? t * t / (2 * e) : t > T - e ? T - e - (T - t) ** 2 / (2 * e) : t - e / 2) / (T - e);      // from 0 to 1, with short, soft starts and stops
  const ohm = R => R === Infinity ? 0 : 1 / R;
  function magnetIn(s) { // a coil and a magnet. `bare`: only a circle in space, without a wire
    const one = turn(s.a / 100), over = s.bare ? f => f : spread, flux = over(one.flux), rim = over(one.rim), p = s.pole ?? 1, N = s.bare ? 1 : s.N, R = s.bare ? Infinity : s.R;
    return { N, flux: x => p * flux(x), volt: (x, u) => -N * p * rim(x) * u, amp: V => V * ohm(R), push: (x, u, I) => I * N * p * rim(x), R, L: selfFlux(N, s.a / 100), swirl: (r, x, u) => -p * u * magnet(r, -x)[0] };      // V: the magnet moves, so around it there's E = B × u, along the wire. Push: I dl × B, turned round. swirl: that E, at r from the axis
  }
  const selfFlux = (N, a) => MU0 * N * N * Math.PI * a * a / (COIL + 0.9 * a);              // L of a short coil (Wheeler). The lab only uses it to say where it's wrong
  function pushed(s) {
    const L = 0.08, T = (s.way === 'through' ? 2 : 1) * L / s.u, w = s.u / 0.03, go = { out: t => -L * clamp(t / T), in: t => L * (clamp(t / T) - 1), through: t => L * (2 * clamp(t / T) - 1), shake: t => 0.03 * (Math.cos(w * Math.max(0, t)) - 1) }[s.way], long = s.way === 'shake' ? 2 * TAU / w : T;
    return { ...magnetIn(s), go, t0: -0.14 * long, t1: (s.way === 'shake' ? 1 : 1.1) * long };
  }
  function dropped(s) { // the magnet falls: its weight, against the push of the currents
    const pipe = s.way === 'pipe', from = pipe ? PIPE.l / 2 : 0.07, to = pipe ? -PIPE.l / 2 - 0.03 : -0.09, m = MAGNET.mass; let sys, drag;
    if (pipe) {
      const w = s.w / 1000, layers = 4, z0 = -0.36, dz = 1e-3, sums = Array.from({ length: layers }, (_, j) => { const b = PIPE.r + (j + 0.5) / layers * w, f = turn(b).rim, S = [0]; for (let i = 1; i <= 720; i++) S.push(S[i - 1] + f(z0 + (i - 0.5) * dz) ** 2 * dz); return { S, k: PIPE.sigma * w / layers / (TAU * b) }; });      // each ring of copper: (voltage)² ÷ its resistance
      const upTo = (S, z) => { const q = clamp((z - z0) / dz, 0, 720), i = Math.min(719, Math.floor(q)); return S[i] + (S[i + 1] - S[i]) * (q - i); }; drag = x => sums.reduce((c, { S, k }) => c + k * (upTo(S, PIPE.l / 2 - x) - upTo(S, -PIPE.l / 2 - x)), 0);
      const one = turn(PIPE.r + w / 2); sys = { N: 1, flux: one.flux, volt: (x, u) => -one.rim(x) * u, amp: () => 0, push: (x, u) => -drag(x) * u, R: Infinity, heats: (x, u) => drag(x) * u * u };
    } else { sys = magnetIn({ ...s, pole: 1 }); drag = x => sys.push(x, 1, sys.amp(sys.volt(x, 1))) * -1; }
    // Small steps. In each, the drag is taken as steady, so that a strong brake stays exact
    const list = [[0, from, 0]], stop = pipe ? 60 : 8; let t = 0, x = from, u = 0; while (x > to && t < stop) { const c = drag(x) / m, dt = pipe ? 5e-4 : 1e-4, half = u + (-G - c * u) * dt / 4, y = x + half * dt / 2, k = drag(y) / m, strong = k * dt > 1e-3, e = Math.exp(-k * dt), v = strong ? -G / k + (u + G / k) * e : u - (G + k * (u - G * dt / 2)) * dt; x += strong ? -G / k * dt + (u + G / k) * (1 - e) / k : (u + v) / 2 * dt; u = v; t += dt; list.push([t, x, u]); }
    const at = (q, j) => { const f = clamp(q / t) * (list.length - 1), i = Math.min(list.length - 2, Math.floor(f)), a = list[i], b = list[i + 1]; return a[j] + (b[j] - a[j]) * (f - i); };
    return { ...sys, go: q => at(q, 1), speed: q => q < 0 ? 0 : at(q, 2), t0: -0.08 * t, t1: 0.9995 * t, fall: true, from, drag };
  }
  function railed(s) { // a bar on two rails: B up, n̂ up, the bar moves to the right
    const l = s.l / 100, { mass, from } = BAR, to = BAR.to(s.way), L = to - from, k = s.B * l, now = u => k * (-k * u + s.U) * ohm(s.R), sys = { N: 1, flux: x => s.B * l * x, volt: (x, u) => -s.B * u * l, amp: V => (V + s.U) * ohm(s.R), push: (x, u, I) => I * l * s.B, R: s.R, U: s.U };
    if (s.way === 'go') { // let go, with the speed u
      const list = [[0, from, s.u]], T = Math.min(6, Math.max(2.6 * L / s.u, 5 * mass * (s.R === Infinity ? 0 : s.R) / (k * k || 1e9))), dt = T / 4000; let x = from, u = s.u, t = 0; for (let j = 0; j < 4000 && x < to + 0.02 && x > 0.02; j++) { const a = now(u) / mass, b = now(u + a * dt / 2) / mass; x += (u + a * dt / 2) * dt; u += b * dt; t += dt; list.push([t, x, u]); }
      const at = (q, j) => { const f = clamp(q / t) * (list.length - 1), i = Math.min(list.length - 2, Math.floor(f)), a = list[i], b = list[i + 1]; return a[j] + (b[j] - a[j]) * (f - i); }; return { ...sys, go: q => q < 0 ? from + s.u * q + now(s.u) / mass * q * q / 2 : at(q, 1), speed: q => q < 0 ? s.u : at(q, 2), t0: 0, t1: 0.9995 * t, free: true };
    }
    if (s.way === 'swing') { const w = s.u / 0.24; return { ...sys, go: t => 0.35 + 0.24 * Math.sin(w * t), speed: t => s.u * Math.cos(w * t), t0: 0, t1: 2 * TAU / w }; }
    const T = L / s.u / 0.95, e = 0.05 * T; return { ...sys, go: t => from + L * smooth(t, T, e), speed: t => s.u * clamp(Math.min(t, T - t) / e), t0: -0.12 * T, t1: 1.12 * T };
  }
  const frame = (a, b, r = 1e-3) => { const d = Math.hypot(a, b); return a * Math.log(2 * a / r) + b * Math.log(2 * b / r) - a * Math.asinh(a / b) - b * Math.asinh(b / a) + 2 * d - 2 * (a + b) * 0.875; };      // L of a loop of wire, 1 mm in radius, in units of μ₀/π
  function turned(s) { // a loop, LOOP high and w wide, in an even field. x is the angle between n̂ and B
    const w = s.w / 100, W = TAU * s.f, c = s.C * Math.PI / 180, turns = Math.max(2, Math.ceil(s.f / 30));
    return { N: s.N, flux: x => s.B * LOOP * w * Math.cos(x), volt: (x, u) => s.N * 2 * (u * w / 2) * s.B * Math.sin(x) * LOOP, amp: V => V * ohm(s.R), push: (x, u, I) => -I * s.N * LOOP * s.B * w * Math.sin(x), R: s.R, L: 4e-7 * s.N * s.N * frame(LOOP, w), go: t => c + W * t, speed: () => W, t0: 0, t1: turns / s.f, n: N * turns / 2 };      // two turns, or more if they're quick. The two upright sides cut the field. Push: the turning force of both, in N m
  }
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), SYSTEM = { push: pushed, drop: dropped, rails: railed, loop: turned }, KEYS = ['x', 'u', 'phi', 'slope', 'V', 'I', 'F', 'heat', 'hand', 'area', 'Q', 'W'];

  // ---------- One run from beginning to end, in N steps
  // area: the voltage added up over time. Q: the heat so far. W: what the hand has done so far
  function run(kind, s) {
    if (kind === 'coils') return coils(s);
    const sys = SYSTEM[kind](s), r = empty(sys.t0, sys.t1, sys, sys.n), dt = r.dt, e = 1e-3 * dt * N / 10;
    for (let i = 0; i <= r.n; i++) { const t = sys.t0 + i * dt, x = sys.go(t), u = sys.speed ? sys.speed(t) : (sys.go(t + e) - sys.go(t - e)) / (2 * e), d = sys.fall || sys.free ? dt / 3 : e, b = t + d; fill(r, i, x, u, (sys.flux(sys.go(b)) - sys.flux(sys.go(t - d))) / (b - t + d)); }
    return finish(r);
  }
  function empty(t0, t1, sys, n = N) { const r = { t0, t1, n, dt: (t1 - t0) / n, sys }; for (const k of KEYS) r[k] = new Float64Array(n + 1); return r; }
  function fill(r, i, x, u, slope) { const { sys } = r, V = sys.volt(x, u), I = sys.amp(V); r.x[i] = x; r.u[i] = u; r.phi[i] = sys.flux(x); r.slope[i] = slope; r.V[i] = V; r.I[i] = I; r.F[i] = sys.push(x, u, I); r.heat[i] = sys.heats ? sys.heats(x, u) : sys.R === Infinity ? 0 : I * I * sys.R; r.hand[i] = -r.F[i] * u; }
  function finish(r) { for (let i = 1; i <= r.n; i++) { const h = r.dt / 2, j = r.jumps?.includes(i) ? i - 1 : i; r.area[i] = r.area[i - 1] + h * (r.V[j] + r.V[i - 1]); r.Q[i] = r.Q[i - 1] + h * (r.heat[j] + r.heat[i - 1]); r.W[i] = r.W[i - 1] + h * (r.hand[j] + r.hand[i - 1]); } r.top = most(r); return r; }
  const most = r => { const o = {}; for (const k of KEYS) { let m = 0; for (const v of r[k]) if (Math.abs(v) > m) m = Math.abs(v); o[k] = m; } return o; };

  // ---------- Two coils on an iron ring. Coil 1 sets the flux, step by step in time, and coil 2 only feels its change.
  // All currents and voltages are counted the same way around the ring's flux
  function coils(s) {
    const g = ohm(s.RL), ac = s.way === 'socket', w = TAU * 60, top = 120 * Math.SQRT2, U = 12, R1 = 1000, t0 = ac ? 0 : -0.03, t1 = ac ? 2 / 60 : 0.33, off = 0.15, r = empty(t0, t1, { N: s.N2, R: s.RL, off, U, R1, top }), many = 4, h = r.dt / many; r.V1 = new Float64Array(N + 1); r.I1 = new Float64Array(N + 1);
    const on = t => t >= 0 && t < off ? U : 0, stiff = s.N1 ** 2 / R1 + s.N2 ** 2 * g, rate = (phi, t) => ac ? -top * Math.sin(w * t) / s.N1 : (s.N1 * on(t) / R1 - IRON * phi) / stiff; let phi = ac ? top / (w * s.N1) : 0;
    for (let i = 0; i <= N; i++) {
      const t = t0 + i * r.dt, now = rate(phi, t + 1e-9); r.phi[i] = phi; r.slope[i] = now; for (let j = 0; j < many; j++) { const q = t + j * h + 1e-9, a = rate(phi, q), b = rate(phi + a * h / 2, q + h / 2); phi += b * h; }      // the midpoint rule
    }
    for (let i = 0; i <= N; i++) { // the voltage of coil 2, from the steps of the flux
      const jump = !ac && [0, off].some(q => Math.abs(t0 + i * r.dt - q) < 1.5 * r.dt), step = jump || !i || i === N ? r.slope[i] : (r.phi[i + 1] - r.phi[i - 1]) / (2 * r.dt), V = -s.N2 * step, I = V * g; r.V[i] = V; r.I[i] = I; r.V1[i] = ac ? top * Math.sin(w * (t0 + i * r.dt)) : -s.N1 * step; r.I1[i] = ((ac ? 0 : IRON * r.phi[i]) - s.N2 * I) / s.N1; r.heat[i] = V * I;      // N₁I₁ + N₂I₂ makes the flux
      r.hand[i] = -r.V1[i] * r.I1[i];
    }
    if (!ac) r.jumps = [0, off].map(q => Math.round((q - t0) / r.dt));                      // the voltage jumps right there
    return finish(r);
  }

  // Everything at the moment t, between two steps
  function at(r, t) { const f = clamp((t - r.t0) / r.dt, 0, r.n), i = Math.min(r.n - 1, Math.floor(f)), q = f - i, o = { t: r.t0 + f * r.dt }; for (const k of r.V1 ? [...KEYS, 'V1', 'I1'] : KEYS) o[k] = r[k][i] + (r[k][i + 1] - r[k][i]) * q; return o; }

  // ---------- By hand: the thing follows the pointer, a little softly, and the lab writes down the last seconds
  function hand(kind, s, x0) {
    const sys = SYSTEM[kind](s), step = 1 / 250, keep = 1000; let x = x0, u = 0, t = 0, goal = x0; const list = [];
    const note = () => { const e = 1e-4; list.push([x, u, u ? (sys.flux(x + u * e) - sys.flux(x - u * e)) / (2 * e) : 0]); if (list.length > keep + 1) list.shift(); };
    note();
    return { sys, move(target, dt) { const stiff = 30; for (let left = Math.min(0.1, dt); left > 1e-9; left -= step) { const before = u; goal += (target - goal) * step / 0.03; u += (stiff * stiff * (goal - x) - 2 * stiff * u) * step; x += (u + before) / 2 * step; t += step; if (Math.abs(target - x) < 1e-7 && Math.abs(u) < 1e-5) { x = goal = target; u = 0; } note(); } return Math.abs(u); }, get x() { return x; }, get t() { return t; },
      record() { const n = keep, r = empty(t - n * step, t, sys, n), miss = n + 1 - list.length; for (let i = 0; i <= n; i++) fill(r, i, ...i < miss ? [list[0][0], 0, 0] : list[i - miss]); r.byHand = true; return finish(r); } };
  }

  // ---------- Lines of a field with an axis: from the place [r, z], both ways, until they close or leave
  function trace(field, r0, z0, far, step) {
    const way = sign => { const pts = [[r0, z0]]; let [r, z] = [r0, z0], gone = 0; for (let j = 0; j < 900; j++) { const f = (r, z) => { const [a, b] = field(Math.abs(r), z), m = Math.hypot(a, b) || 1; return [sign * a / m, sign * b / m]; }, h = step * (0.35 + Math.hypot(r, z) / far * 2.2), a = f(r, z), b = f(r + a[0] * h / 2, z + a[1] * h / 2); r += b[0] * h; z += b[1] * h; gone += h; pts.push([r, z]); if (Math.hypot(r, z) > far) return { pts }; if (gone > 6 * step && Math.hypot(r - r0, z - z0) < 0.9 * h) return { pts: [...pts.slice(0, -1), [r0, z0]], closed: true }; } return { pts }; };
    const a = way(1); return a.closed ? a.pts : [...way(-1).pts.reverse().slice(0, -1), ...a.pts];
  }

  return { TAU, MU0, G, MAGNET, COIL, PIPE, BAR, LOOP, magnet, ring, turn, spread, run, at, hand, trace, dropped };
})();
