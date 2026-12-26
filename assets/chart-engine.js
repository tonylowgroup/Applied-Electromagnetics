// Labs 4 and 5, the physics. Two independent parts:
//
//   Line     the "lab": a cable without loss in the steady state, solved from the load towards the source, millimetre by
//            millimetre, with the telegrapher's equations. It knows the cable's inductance and capacitance per metre, and
//            Ohm's law at the load. No reflection coefficient, no S, no Smith chart. A probe reads voltage and current.
//   predict  the "equations": the formulas of lectures 5 to 7, worked out from the same settings.
//
// The source has 10 V behind a resistance equal to Z0, so the forward wave has 5 V. d is the distance back from the load.
// Loads are Z = [R, X] in ohms; an open end has R = Infinity. X is meant at 100 MHz. Units are SI.
const ChartEngine = (() => {
  const UP = 2e8, F0 = 100e6, VF = 5, H = 1e-3;                          // wave speed, frequency, forward wave, one step along the cable
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]], sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], size = a => Math.hypot(a[0], a[1]);
  const div = (a, b) => { const q = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / q, (a[1] * b[0] - a[0] * b[1]) / q]; };
  const turn = (r, phi) => [r * Math.cos(phi), r * Math.sin(phi)], times = (a, k) => [a[0] * k, a[1] * k];
  const ONE = [1, 0], OPEN = [Infinity, 0];
  const at = (X, f) => X > 0 ? X * f / F0 : X * F0 / f;                    // the reactance of the same coil or capacitor at another frequency

  class Line {
    constructor({ Z0, R, X = 0, f = F0, length = 2 }) {
      const w = 2 * Math.PI * f, L = Z0 / UP, C = 1 / (Z0 * UP), open = R === Infinity, Z = open ? null : [R, X && at(X, f)];
      Object.assign(this, { Z0, f, N: Math.round(length / H) });
      this.v = new Float64Array(2 * this.N + 2); this.i = new Float64Array(2 * this.N + 2);
      // Start with any current that obeys Ohm's law at the load. The size comes at the end, from the source.
      const start = open ? 0 : 1 / Math.max(size(Z), Z0); let v = open ? [1, 0] : times(Z, start), i = [start, 0];
      // Towards the source: dV/dd = jωL I and dI/dd = jωC V. One step of Runge and Kutta's method for each millimetre.
      const dv = i => [-w * L * i[1], w * L * i[0]], di = v => [-w * C * v[1], w * C * v[0]];
      for (let k = 0; ; k++) {
        this.v[2 * k] = v[0]; this.v[2 * k + 1] = v[1]; this.i[2 * k] = i[0]; this.i[2 * k + 1] = i[1];
        if (k === this.N) break;
        const a1 = dv(i), b1 = di(v), a2 = dv(add(i, times(b1, H / 2))), b2 = di(add(v, times(a1, H / 2)));
        const a3 = dv(add(i, times(b2, H / 2))), b3 = di(add(v, times(a2, H / 2))), a4 = dv(add(i, times(b3, H))), b4 = di(add(v, times(a3, H)));
        const mean = (a, b, c, d) => [(a[0] + 2 * b[0] + 2 * c[0] + d[0]) * H / 6, (a[1] + 2 * b[1] + 2 * c[1] + d[1]) * H / 6];
        v = add(v, mean(a1, a2, a3, a4)); i = add(i, mean(b1, b2, b3, b4));
      }
      // The source: 10 V = V + Z0 I at its end. The phase counts from the forward wave at the load.
      const k = this.N, s = 2 * VF / size([this.v[2 * k] + Z0 * this.i[2 * k], this.v[2 * k + 1] + Z0 * this.i[2 * k + 1]]);
      const e = [this.v[0] + Z0 * this.i[0], this.v[1] + Z0 * this.i[1]], g = times([e[0], -e[1]], s / size(e));
      for (const a of [this.v, this.i]) for (let k = 0; k <= this.N; k++) { const q = mul([a[2 * k], a[2 * k + 1]], g); a[2 * k] = q[0]; a[2 * k + 1] = q[1]; }
    }
    // What the probe reads at the distance d: voltage and current (towards the load) as phasors, and both waves in them
    probe(d) {
      const k = Math.min(this.N, Math.max(0, Math.round(d / H))), v = [this.v[2 * k], this.v[2 * k + 1]], i = [this.i[2 * k], this.i[2 * k + 1]], u = times(i, this.Z0);
      return { v, i, forward: times(add(v, u), 0.5), echo: times(sub(v, u), 0.5), power: (v[0] * i[0] + v[1] * i[1]) / 2 };
    }
    peak(d) { const x = Math.min(this.N, Math.max(0, d / H)), k = Math.min(this.N - 1, Math.floor(x)), q = x - k, v = this.v, a = [0, 1].map(j => v[2 * k + j] * (1 - q) + v[2 * k + 2 + j] * q); return size(a); }
  }

  // The map and its inverse (7.2). An open end is infinity.
  const toEcho = z => z[0] === Infinity ? ONE : div(sub(z, ONE), add(z, ONE));
  const toLoad = g => size(sub(ONE, g)) < 1e-9 ? OPEN : div(add(ONE, g), sub(ONE, g));

  function predict({ Z0, R, X = 0, d = 0, f = F0 }) {
    const lambda = UP / f, beta = 2 * Math.PI / lambda, open = R === Infinity, ZL = open ? OPEN : [R, X && at(X, f)], zL = open ? OPEN : times(ZL, 1 / Z0);
    const GL = toEcho(zL), G = size(GL), theta = G < 1e-12 ? 0 : Math.atan2(GL[1], GL[0]), Gd = turn(G, theta - 2 * beta * d), z = toLoad(Gd);
    const far = mul(Gd, [-1, 0]), S = G > 1 - 1e-9 ? Infinity : (1 + G) / (1 - G);
    return { lambda, beta, ZL, zL, GL, G, theta, Gd, z, Z: z[0] === Infinity ? OPEN : times(z, Z0), y: toLoad(far), S, share: 1 - G * G,
      dmax: ((theta < -1e-9 ? theta + 2 * Math.PI : Math.max(0, theta)) / (2 * beta)), vmax: VF * (1 + G), vmin: VF * (1 - G) };
  }

  // From a probe's readings to the load: S gives the size of the echo, and the distance from the load to the first minimum its angle
  function measure({ Z0, S, dmin, lambda }) {
    const G = S === Infinity ? 1 : (S - 1) / (S + 1), beta = 2 * Math.PI / lambda, raw = 2 * beta * dmin - Math.PI, theta = Math.atan2(Math.sin(raw), Math.cos(raw));
    const GL = turn(G, theta), zL = toLoad(GL);
    return { G, theta, GL, zL, ZL: zL[0] === Infinity ? OPEN : times(zL, Z0) };
  }

  return { UP, F0, VF, H, Line, predict, measure, toEcho, toLoad, at, add, sub, mul, div, turn, times, size };
})();
if (typeof module !== 'undefined') module.exports = ChartEngine;
