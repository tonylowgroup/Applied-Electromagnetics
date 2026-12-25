// Lab 1, the physics. Two independent parts:
//
//   Cable    the "lab": a cable without loss, stepped forward in time. It knows only the cable's
//            Z0 and delay, and Ohm's law at the two ends. No reflection coefficient, no S, no Z_in.
//   predict  the "equations": the formulas of lectures 5, 6 and 9, worked out from the same settings.
//
// The page compares the two. Units are SI. Time is counted in steps and place in cells, chosen so
// that a wave moves exactly one cell per step; then the stepping has no rounding of the wave's shape.
const LineEngine = (() => {
  const F = 100e6, UP = 2e8, VG = 5;          // 100 MHz, 2 × 10⁸ m/s, 5 V
  const P = 160;                              // steps in one period
  const DT = 1 / (F * P), DZ = UP * DT, LAMBDA = UP / F;
  const W = 2 * Math.PI / P;                  // ω, in radians per step

  class Cable {
    // sine: a 5 V sine wave, or else a 5 V battery. Both are switched on at time 0, on an empty cable.
    constructor({ Rg, Z0, RL, length, sine }) {
      Object.assign(this, { Rg, Z0, RL, length, sine });
      this.N = Math.round(length / DZ);       // cells from source to load, and also steps for one trip
      this.n = 0;                             // steps done
      this.room(4096);
    }

    room(size) {
      for (const key of ['out', 'back', 'outSum', 'backSum']) {
        const a = new Float64Array(size);
        if (this[key]) a.set(this[key]);
        this[key] = a;
      }
    }

    // One step. `out` is the voltage of the wave that leaves the source end, `back` that of the wave
    // that leaves the load end. Each reaches the other end N steps later, unchanged.
    step() {
      const { n, N, Rg, Z0, RL } = this;
      if (n === this.out.length) this.room(2 * n);
      // Source end: V = Vg − Rg I, and the wave arriving there fixes V − Z0 I = 2 × its voltage.
      const vg = this.sine ? VG * Math.sin(W * n) : VG;
      const fromLoad = n < N ? 0 : this.back[n - N];
      const iSource = (vg - 2 * fromLoad) / (Rg + Z0);
      this.out[n] = vg - Rg * iSource - fromLoad;
      // Load end: V = RL I, and the wave arriving there fixes V + Z0 I = 2 × its voltage.
      const fromSource = n < N ? 0 : this.out[n - N];
      const vLoad = RL === Infinity ? 2 * fromSource : RL * 2 * fromSource / (RL + Z0);
      this.back[n] = vLoad - fromSource;
      this.outSum[n] = this.out[n] + (n ? this.outSum[n - 1] : 0);
      this.backSum[n] = this.back[n] + (n ? this.backSum[n - 1] : 0);
      this.n++;
    }

    run(t) { while (this.n < t + 2) this.step(); }

    // Values at cell k (0 = source, N = load) and time t in steps. Both may lie between whole numbers:
    // a sine wave is then smooth, and the front of a battery stays sharp.
    at(list, t, smooth = this.sine) {
      const i = Math.floor(t), f = smooth ? t - i : 0;
      return (i < 0 ? 0 : list[i] * (1 - f)) + (i + 1 < 0 || !f ? 0 : list[i + 1] * f);
    }
    forward(k, t) { return this.at(this.out, t - k); }
    echo(k, t) { return this.at(this.back, t - this.N + k); }
    v(k, t) { return this.forward(k, t) + this.echo(k, t); }
    i(k, t) { return (this.forward(k, t) - this.echo(k, t)) / this.Z0; }
    // Charge that has passed cell k since the switch closed, in coulombs (for the moving dots).
    charge(k, t) { return (this.at(this.outSum, t - k, true) - this.at(this.backSum, t - this.N + k, true)) * DT / this.Z0; }

    // What a meter at cell k reads over the last full period: the peak voltage and current of a sine
    // wave, their ratio with its phase, and the average power that flows towards the load.
    meter(k, t) {
      const n = Math.floor(t);
      let vv = 0, ii = 0, vi = 0, vc = 0, vs = 0, ic = 0, is = 0;
      for (let m = n - P + 1; m <= n; m++) {
        if (m < 0) continue;
        const v = this.v(k, m), i = this.i(k, m), c = Math.cos(W * m), s = Math.sin(W * m);
        vv += v * v; ii += i * i; vi += v * i; vc += v * c; vs += v * s; ic += i * c; is += i * s;
      }
      const d = ic * ic + is * is;
      return {
        v: Math.sqrt(2 * vv / P), i: Math.sqrt(2 * ii / P), power: vi / P,
        // V/I as a complex number: resistance and reactance
        z: d < 1e-18 ? null : [(vs * is + vc * ic) / d, (vc * is - vs * ic) / d],
      };
    }

    // Peak voltage at every cell over the last period: `peak` from the average of the square,
    // `top` the highest value that was really reached.
    envelope(t) {
      const n = Math.floor(t), peak = new Float64Array(this.N + 1), top = new Float64Array(this.N + 1);
      for (let k = 0; k <= this.N; k++) {
        let sum = 0, max = 0;
        for (let m = Math.max(0, n - P + 1); m <= n; m++) {
          const v = this.v(k, m);
          sum += v * v; if (Math.abs(v) > max) max = Math.abs(v);
        }
        peak[k] = Math.sqrt(2 * sum / P); top[k] = max;
      }
      return { peak, top };
    }
  }

  // Complex numbers as [real, imaginary].
  const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
  const div = (a, b) => { const d = b[0] ** 2 + b[1] ** 2; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
  const turn = (r, angle) => [r * Math.cos(angle), r * Math.sin(angle)];
  const size = a => Math.hypot(a[0], a[1]);

  const gamma = (R, Z0) => R === Infinity ? 1 : (R - Z0) / (R + Z0);

  function predict({ Rg, Z0, RL, length, sine }) {
    const bl = 2 * Math.PI * length / LAMBDA;               // βl
    const GL = gamma(RL, Z0), Gg = gamma(Rg, Z0);           // 9.2
    const V1 = VG * Z0 / (Rg + Z0);                         // 9.1
    const x = GL * Gg;                                      // what is left of a wave after one round trip
    const p = { bl, GL, Gg, V1, x, settles: Math.abs(x) < 1 - 1e-9, T: length / UP };
    if (!sine) {
      p.V = RL === Infinity ? VG : VG * RL / (Rg + RL);     // 9.3
      p.I = RL === Infinity ? 0 : VG / (Rg + RL);
      return p;
    }
    p.first = div([V1, 0], [1 - x * Math.cos(2 * bl), x * Math.sin(2 * bl)]); // all forward waves, at the source
    p.V0 = size(p.first);
    p.max = p.V0 * (1 + Math.abs(GL)); p.min = p.V0 * (1 - Math.abs(GL));     // 5.3
    p.S = Math.abs(GL) === 1 ? Infinity : (1 + Math.abs(GL)) / (1 - Math.abs(GL)); // 5.4
    p.dmax = GL < 0 ? LAMBDA / 4 : 0;                       // 5.5 with θr = π or 0, n = 0
    p.quarter = Math.abs(Math.cos(bl)) < 1e-6;              // an odd number of quarter wavelengths
    const t = Math.tan(bl);
    p.Zin = p.quarter ? [RL === Infinity ? 0 : RL === 0 ? Infinity : Z0 * Z0 / RL, 0]       // 6.4
      : RL === Infinity ? [0, Math.abs(t) < 1e-9 ? -Infinity : -Z0 / t]                     // 6.3
      : mul([Z0, 0], div([RL, Z0 * t], [Z0, RL * t]));                                      // 6.2
    p.power = p.V0 ** 2 / (2 * Z0) * (1 - GL * GL);         // 6.5
    return p;
  }

  // The steady state that the equations describe, at cell k and time t.
  function steady(p, cable, k, t) {
    if (!cable.sine) return p.V;
    const go = turn(1, -W * k), come = turn(p.GL, -W * (2 * cable.N - k));
    const s = mul(mul(p.first, [go[0] + come[0], go[1] + come[1]]), turn(1, W * t));
    return s[1];                                            // the source is 5 V × sin ωt
  }
  // Its envelope, equation 5.3, at cell k.
  function steadyPeak(p, cable, k) {
    const G = Math.abs(p.GL), theta = p.GL < 0 ? Math.PI : 0, d = cable.N - k;
    return p.V0 * Math.sqrt(Math.max(0, 1 + G * G + 2 * G * Math.cos(2 * W * d - theta)));
  }

  // The waves one by one, as in the bounce diagram: size at the moment each one starts.
  const waves = (p, count) => Array.from({ length: count }, (_, m) => p.V1 * p.GL ** Math.ceil(m / 2) * p.Gg ** Math.floor(m / 2));

  // Round trips until a share `rest` of the first error is left.
  const trips = (x, rest) => Math.abs(x) < 1e-12 ? 1 : Math.abs(x) > 1 - 1e-9 ? Infinity : Math.max(1, Math.ceil(Math.log(rest) / Math.log(Math.abs(x))));

  return { F, UP, VG, P, DT, DZ, LAMBDA, W, Cable, predict, steady, steadyPeak, waves, trips, turn, mul };
})();
if (typeof module !== 'undefined') module.exports = LineEngine;
