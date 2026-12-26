// Lab 10, the physics: plane waves at a flat surface, with or without a layer between the two materials. SI units, steady state,
// phasors that turn as e^{jωt}, as in the course. The surface is at z = 0, the light comes from z < 0, and x runs along the surface.
// A complex number is [real, imaginary]. No page and no drawing here.
//
// Two ways lead to every number. The first one only knows Maxwell's equations inside each material, and that E and H along
// a surface have to be the same on both sides: `solve` sets up these conditions and solves them as a linear system, and
// `measure` reads the numbers from the summed field. The second one, `theory`, has the finished formulas of lectures 25 and 26.
const SurfaceEngine = (() => {
  // c = 3 × 10⁸ m/s, as in the course, so η0 = 377 Ω
  const C0 = 3e8, MU0 = 4e-7 * Math.PI, EPS0 = 1 / (MU0 * C0 * C0), ETA0 = MU0 * C0, TAU = 2 * Math.PI, RAD = Math.PI / 180;
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]], sub = (a, b) => [a[0] - b[0], a[1] - b[1]], mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
  const div = (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; }, scale = (a, k) => [a[0] * k, a[1] * k];
  const size = a => Math.hypot(a[0], a[1]), turn = p => [Math.cos(p), Math.sin(p)], exp = a => scale(turn(a[1]), Math.exp(a[0])), conj = a => [a[0], -a[1]];
  // The root of a real number. Below zero it's −j times something, so that e^{−jkz} fades away from the surface
  const root = v => v >= 0 ? [Math.sqrt(v), 0] : [0, -Math.sqrt(-v)];

  // ---------- The materials, from top to bottom: { n, d }. The first and the last one have no end, and a metal has n = Infinity.
  // light: { t: angle in the first material, in degrees, lam: wavelength in empty space, E: peak of the incoming field, across: is
  // E perpendicular to the plane of incidence? }
  const beams = ({ media, t, lam }) => { // the wavenumbers along the surface and into each material
    const k0 = TAU / lam, kx = media[0].n * k0 * Math.sin(t * RAD);
    return { k0, kx, kz: media.map((m, j) => m.n === Infinity ? null : j === 0 ? [m.n * k0 * Math.cos(t * RAD), 0] : root((m.n * k0) ** 2 - kx * kx)) };
  };
  // What one wave of 1 V/m has along the surface: E and H. The one that runs back (way = −1) has its H, or its E, turned round.
  // Across: E = ŷ, and H along the surface is ∓kz/(ωμ). In the plane: H = ±n/η0 ŷ, and E along the surface is kz/(nk0).
  const along = (n, kz, k0, across, way) => across ? [[1, 0], scale(kz, -way / (k0 * ETA0))] : [scale(kz, 1 / (n * k0)), [way * n / ETA0, 0]];

  // Solve A x = b for complex numbers, with row exchange
  function linear(A, b) {
    const N = b.length, M = A.map((row, j) => [...row.map(v => [...v]), [...b[j]]]);
    for (let c = 0; c < N; c++) {
      let p = c; for (let r = c + 1; r < N; r++) if (size(M[r][c]) > size(M[p][c])) p = r;
      [M[c], M[p]] = [M[p], M[c]]; const top = M[c][c];
      for (let r = 0; r < N; r++) { if (r === c) continue; const f = div(M[r][c], top); if (f[0] || f[1]) for (let k = c; k <= N; k++) M[r][k] = sub(M[r][k], mul(f, M[c][k])); }
    }
    return M.map((row, j) => div(row[N], row[j]));
  }

  // The sizes of all waves for one incoming wave: `down` and `up` for each material, each at the top of its material (the
  // first one at z = 0). Every surface gives two equations: E and H along it are the same on both sides.
  function solve(light) {
    const { media, across, E = 1 } = light, { k0, kx, kz } = beams(light), last = media.length - 1, metal = media[last].n === Infinity;
    // Unknown: up in material 0, then down and up in each layer, then down in the last one
    const N = 2 * last - (metal ? 1 : 0), A = Array.from({ length: N }, () => Array.from({ length: N }, () => [0, 0])), b = Array.from({ length: N }, () => [0, 0]);
    const slot = (j, up) => j === 0 ? up ? 0 : -1 : up ? j === last ? -2 : 2 * j : 2 * j - 1; let top = 0;
    for (let j = 0; j < last; j++) { // the surface below material j
      const d = j ? media[j].d : 0, rows = metal && j === last - 1 ? 1 : 2;
      for (let q = 0; q < rows; q++) for (const [m, side] of [[j, 1], [j + 1, -1]]) {
        if (m === last && metal) continue;
        for (const way of [1, -1]) {
          const s = slot(m, way < 0); if (s === -2) continue; const f = mul(along(media[m].n, kz[m], k0, across, way)[q], m === j && j ? exp(mul([0, -way * d], kz[m])) : [1, 0]), v = scale(f, side * (q ? ETA0 : 1));
          if (s === -1) b[2 * j + q] = sub(b[2 * j + q], scale(v, E)); else A[2 * j + q][s] = add(A[2 * j + q][s], v);
        }
      }
    }
    const x = linear(A, b), waves = media.map((m, j) => ({ down: j ? m.n === Infinity ? [0, 0] : x[slot(j, false)] : [E, 0], up: j === last ? [0, 0] : x[slot(j, true)], top, kz: kz[j], n: m.n, end: top += m.d || 0 }));
    waves.forEach((w, j) => { w.end = j === last ? Infinity : j ? w.end : 0; if (!j) w.top = 0; });
    return { ...light, k0, kx, waves, omega: k0 * C0 };
  }

  // ---------- The summed field at (x, z). `only` picks one wave: 'in', 'echo' or 'through'. The field that swings across the plane
  // is E for perpendicular light, and H for parallel light.
  const which = (q, z) => { let j = 0; while (j < q.waves.length - 1 && z >= q.waves[j].end) j++; return j; };
  function crossing(q, x, z, only, j = which(q, z)) {
    const w = q.waves[j]; if (w.n === Infinity) return [0, 0]; const h = z - w.top, f = q.across ? 1 : w.n / ETA0; let sum = [0, 0];
    if (only !== 'echo') sum = add(sum, mul(w.down, exp(mul([0, -h], w.kz)))); if (only !== 'in' && only !== 'through') sum = add(sum, scale(mul(w.up, exp(mul([0, h], w.kz))), q.across ? 1 : -1));
    return scale(mul(sum, turn(-q.kx * x)), f);
  }
  // The other two parts come from Maxwell's equations, by small steps to both sides: H from the curl of E, or E from the curl of H
  function field(q, x, z, only) {
    const j = which(q, z), w = q.waves[j], h = q.lam / 4000; if (w.n === Infinity) return { E: [[0, 0], [0, 0], [0, 0]], H: [[0, 0], [0, 0], [0, 0]] };
    const F = crossing(q, x, z, only, j), dz = scale(sub(crossing(q, x, z + h, only, j), crossing(q, x, z - h, only, j)), 1 / (2 * h)), dx = scale(sub(crossing(q, x + h, z, only, j), crossing(q, x - h, z, only, j)), 1 / (2 * h));
    const by = q.omega * (q.across ? MU0 : EPS0 * w.n * w.n), over = (v, sign) => div(v, [0, sign * by]);
    return q.across ? { E: [[0, 0], F, [0, 0]], H: [over(dz, 1), [0, 0], over(dx, -1)] } : { E: [over(dz, -1), [0, 0], over(dx, 1)], H: [[0, 0], F, [0, 0]] };
  }
  // The power that flows on average, in W/m²: ½ Re(E × H*)
  function power(q, x, z, only) {
    const { E, H } = field(q, x, z, only), re = (a, b) => (a[0] * b[0] + a[1] * b[1]) / 2;
    return [re(E[1], H[2]) - re(E[2], H[1]), re(E[2], H[0]) - re(E[0], H[2]), re(E[0], H[1]) - re(E[1], H[0])];
  }

  // ---------- Reading the summed field
  const NEAR = 1e-18;                                                       // just before a surface, or just behind it
  function shares(q) { // of the power that arrives at the surface
    const into = power(q, 0, -NEAR, 'in')[2], back = -power(q, 0, -NEAR, 'echo')[2], end = q.waves.at(-1), on = end.n === Infinity ? 0 : power(q, 0, end.top + NEAR)[2];
    return { into, back, on: Math.abs(on) < 1e-9 * into ? 0 : on, R: back / into, T: Math.abs(on) < 1e-9 * into ? 0 : on / into };
  }
  // The angle in which the power flows on in the last material, from the normal in degrees
  function heading(q) { const end = q.waves.at(-1); if (end.n === Infinity) return null; const S = power(q, 0, end.top + NEAR); return Math.atan2(S[0], Math.abs(S[2]) < 1e-9 * Math.abs(S[0]) ? 0 : S[2]) / RAD; }
  // The part of E, or of H, along the surface at the height z: its peak
  const level = (q, z, magnetic = false) => { const f = field(q, 0, z), [a, b] = q.across ? [f.E[1], f.H[0]] : [f.E[0], f.H[1]]; return size(magnetic ? b : a); };
  // The highest and the lowest peak of E along the surface in front of it, looked for over one period of the pattern
  function ripple(q) {
    const N = 600, L = Math.PI / Math.max(q.waves[0].kz[0], 1e-3 * q.k0), at = j => -L * (j + 1e-9) / N, v = Array.from({ length: N + 1 }, (_, j) => level(q, at(j))); let hi = 0, lo = 0; v.forEach((a, j) => { if (a > v[hi] * (1 + 1e-9)) hi = j; if (a < v[lo] * (1 - 1e-9)) lo = j; });
    const fine = (k, sign) => { const j = k || N; let a = j - 1, b = j + 1; for (let m = 0; m < 40; m++) { const p = a + 0.382 * (b - a), r = a + 0.618 * (b - a); if (sign * level(q, at(p)) > sign * level(q, at(r))) b = r; else a = p; } const c = (a + b) / 2; return [level(q, at(c)), -at(c)]; };
    const [max, zMax] = fine(hi, 1), [min, zMin] = fine(lo, -1); return { max, min: min < 1e-6 * max ? 0 : min, zMax, zMin, S: min < 1e-6 * max ? Infinity : max / min };
  }
  // How far the crests are apart along the surface, on its upper and on its lower side: from one zero of the field to the next
  function footprint(q, below) {
    if (q.kx < 1e-9 * q.k0) return Infinity; const j = below ? q.waves.length - 1 : 0, z = below ? q.waves[j].top + 1e-10 : -1e-10, f = x => crossing(q, x, z, undefined, j)[0], zeros = [], h = q.lam / 40; let x = 0, a = f(0);
    while (zeros.length < 2 && x < 1e4 * q.lam) { const b = f(x + h); if (a < 0 && b >= 0) { let p = x, r = x + h; for (let m = 0; m < 50; m++) { const c = (p + r) / 2; if (f(c) < 0) p = c; else r = c; } zeros.push((p + r) / 2); } x += h; a = b; }
    return zeros[1] - zeros[0];
  }
  // Where the field behind the last surface has fallen to 1/e of its size there
  function reach(q) { const top = q.waves.at(-1).top + NEAR, want = level(q, top) / Math.E; let a = 0, b = q.lam / 10; while (level(q, top + b) > want) { b *= 2; if (b > 1e3 * q.lam) return Infinity; } for (let j = 0; j < 60; j++) { const c = (a + b) / 2; if (level(q, top + c) > want) a = c; else b = c; } return (a + b) / 2; }
  // The first angle at which no power gets through, and the angle at which the parallel echo is gone: found by trying angles
  function lastAngle(light) { let a = 0, b = 90 - 1e-9; const out = t => { const q = solve({ ...light, t }), S = power(q, 0, q.waves.at(-1).top + NEAR); return S[2] > 1e-6 * Math.abs(S[0]); }; if (out(b)) return null; for (let j = 0; j < 46; j++) { const c = (a + b) / 2; if (out(c)) a = c; else b = c; } return (a + b) / 2; }
  function quietAngle(light) {
    const echo = t => size(solve({ ...light, across: false, t }).waves[0].up), top = lastAngle({ ...light, across: false }) ?? 90 - 1e-6; let best = 0, least = Infinity; const N = 200; for (let j = 0; j <= N; j++) { const v = echo(top * j / N); if (v < least) { least = v; best = j; } }
    let a = top * Math.max(0, best - 1) / N, b = top * Math.min(N, best + 1) / N; for (let j = 0; j < 60; j++) { const p = a + 0.382 * (b - a), r = a + 0.618 * (b - a); if (echo(p) < echo(r)) b = r; else a = p; } return (a + b) / 2;
  }
  const measure = q => ({ ...shares(q), t: heading(q) });

  // ---------- The finished formulas of the lectures
  function theory({ media, t, lam, across }) {
    const k0 = TAU / lam, n1 = media[0].n, s = n1 * Math.sin(t * RAD), eta = media.map(m => m.n === Infinity ? 0 : ETA0 / m.n);
    const cos = media.map((m, j) => m.n === Infinity ? [1, 0] : j ? scale(root(m.n * m.n - s * s), 1 / m.n) : [Math.cos(t * RAD), 0]), angle = media.map((m, j) => m.n === Infinity ? null : j === 0 ? t : s / m.n <= 1 ? Math.asin(Math.min(1, s / m.n)) / RAD : null);     // 26.1
    const Z = media.map((m, j) => m.n === Infinity ? [0, 0] : across ? div([eta[j], 0], cos[j]) : scale(cos[j], eta[j]));      // the impedance along the surface: η/cos θ or η cos θ
    let see = Z.at(-1); for (let j = media.length - 2; j > 0; j--) { const p = scale(cos[j], media[j].n * k0 * media[j].d), c = scale(add(exp(mul([0, 1], p)), exp(mul([0, -1], p))), 0.5), jq = scale(sub(exp(mul([0, 1], p)), exp(mul([0, -1], p))), 0.5); see = mul(Z[j], div(add(mul(see, c), mul(Z[j], jq)), add(mul(Z[j], c), mul(see, jq)))); }      // 6.2, with k in place of β
    const gamma = size(see) > 1e9 * ETA0 ? [1, 0] : div(sub(see, Z[0]), add(see, Z[0])), R = gamma[0] ** 2 + gamma[1] ** 2;                     // 25.2
    return { eta, cos, angle, Z, see, gamma, R, T: 1 - R, s };
  }
  const critical = (n1, n2) => n1 > n2 ? Math.asin(n2 / n1) / RAD : null, brewster = (n1, n2) => Math.atan(n2 / n1) / RAD;

  return { NEAR, ETA0, EPS0, MU0, C0, RAD, add, sub, mul, div, scale, size, turn, exp, conj, root, solve, crossing, field, power, shares, heading, level, ripple, footprint, reach, lastAngle, quietAngle, measure, theory, critical, brewster };
})();
if (typeof module !== 'undefined') module.exports = SurfaceEngine;
