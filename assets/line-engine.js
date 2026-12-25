// Lab 1, the physics. Two independent parts:
//
//   Cable    the "lab": a cable without loss, stepped forward in time. It knows only the cable's
//            Z0 and delay, and the circuit laws at the two ends: Ohm's law, and V = L dI/dt or I = C dV/dt
//            for a coil or capacitor in the load. No reflection coefficient, no S, no Z_in.
//   predict  the "equations": the formulas of lectures 5, 6 and 9, worked out from the same settings.
//
// The page compares the two. Units are SI. Time is counted in steps and place in cells, chosen so
// that a wave moves exactly one cell per step; then the stepping has no rounding of the wave's shape.
const LineEngine = (() => {
  const F = 100e6, UP = 2e8, VG = 5;          // 100 MHz, 2 × 10⁸ m/s, 5 V
  const P = 160;                              // steps in one period
  const DT = 1 / (F * P), DZ = UP * DT, LAMBDA = UP / F;
  const W = 2 * Math.PI / P;                  // ω, in radians per step
  const NEAR = 0.03;                          // an angle of Γ_L, in radians, too small to matter for the place of a maximum

  class Cable {
    // sine: a 5 V sine wave, or else a 5 V battery. Both are switched on at time 0, on an empty cable.
    // XL: reactance of the load at 100 MHz, in series with RL. Above 0 it is a coil, below 0 a capacitor.
    constructor({ Rg, Z0, RL, XL = 0, length, sine }) {
      if (RL === Infinity) XL = 0;
      Object.assign(this, { Rg, Z0, RL, XL, length, sine });
      this.N = Math.round(length / DZ);       // cells from source to load, and also steps for one trip
      this.n = 0;                             // steps done
      if (XL) this.fitPart();
      this.room(4096);
    }

    // Coil or capacitor in series with RL and, seen from the load, with Z0. Its state y (the voltage across the
    // resistances for a coil, across itself for a capacitor) follows the driving voltage u: τ dy/dt = u − y.
    // One step is y = keep·y + b0·u + b1·(u one step ago). That is exact for the straight pieces of a battery's
    // signal, and with the other pair of weights for a sine wave of 100 MHz.
    fitPart() {
      const { XL: X, sine } = this, R = this.RL + this.Z0, tau = X > 0 ? X / (R * W) : R / (-X * W);
      const keep = Math.exp(-1 / tau);
      let b1 = tau * (1 - keep) - keep, b0 = 1 - tau * (1 - keep);
      if (sine) {
        const H = div(X > 0 ? [R, 0] : [0, X], [R, X]), g = mul(H, [1 - keep * Math.cos(W), keep * Math.sin(W)]);
        b1 = -g[1] / Math.sin(W); b0 = g[0] - b1 * Math.cos(W);
      }
      this.part = { coil: X > 0, tau, keep, b0, b1, y: 0, u: 0, du: 0 };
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
      // Load end: V = RL I if it is a resistor, and the wave arriving there fixes V + Z0 I = 2 × its voltage.
      const fromSource = n < N ? 0 : this.out[n - N];
      const u = 2 * fromSource, q = this.part;
      let vLoad = RL === Infinity ? u : RL * u / (RL + Z0);
      if (q) {
        // With a coil or capacitor, the current also depends on what came before. A front is a jump: until it arrives, u goes on as it did.
        const until = this.front(n - N) ? q.u + q.du : u;
        q.y = q.keep * q.y + q.b0 * until + q.b1 * q.u; q.du = u - q.u; q.u = u;
        vLoad = u - Z0 * (q.coil ? q.y : u - q.y) / (RL + Z0);
      }
      this.back[n] = vLoad - fromSource;
      this.outSum[n] = this.out[n] + (n ? this.outSum[n - 1] : 0);
      this.backSum[n] = this.back[n] + (n ? this.backSum[n - 1] : 0);
      this.n++;
    }

    run(t) { while (this.n < t + 2) this.step(); }

    // Values at cell k (0 = source, N = load) and time t in steps. Both may lie between whole numbers:
    // the values between are then on a straight line, but the front of a battery stays sharp.
    front(n) { return !this.sine && n % (2 * this.N) === 0; }     // does step n − (first step) bring a front?
    at(list, t, first = null) {
      const i = Math.floor(t), f = first !== null && this.front(i + 1 - first) ? 0 : t - i;
      return (i < 0 ? 0 : list[i] * (1 - f)) + (i + 1 < 0 || !f ? 0 : list[i + 1] * f);
    }
    forward(k, t) { return this.at(this.out, t - k, 0); }
    echo(k, t) { return this.at(this.back, t - this.N + k, this.N); }
    v(k, t) { return this.forward(k, t) + this.echo(k, t); }
    i(k, t) { return (this.forward(k, t) - this.echo(k, t)) / this.Z0; }
    // Charge that has passed cell k since the switch closed, in coulombs (for the moving dots).
    charge(k, t) { return (this.at(this.outSum, t - k) - this.at(this.backSum, t - this.N + k)) * DT / this.Z0; }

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

    // The echo that leaves the load, divided by the wave that arrives there, over the last full period.
    mirror(t) {
      const n = Math.floor(t), a = [0, 0], b = [0, 0];
      for (let m = Math.max(this.N, n - P + 1); m <= n; m++) {
        const c = Math.cos(W * m), s = -Math.sin(W * m), f = this.out[m - this.N], e = this.back[m];
        a[0] += f * c; a[1] += f * s; b[0] += e * c; b[1] += e * s;
      }
      return Math.hypot(...a) < 1e-9 ? null : div(b, a);
    }

    // From which step on do the two waves stay within a share `rest` of the steady state that p describes?
    // Returns that step for each entry of `rests`, as [wave that leaves the source, wave that leaves the load].
    settle(p, rests, longest) {
      const { N, sine } = this, window = 2 * N + P, last = rests.map(() => [0, 0]), echo = mul(p.first, p.GL);
      const size = sine ? p.V0 : Math.min(...[p.V, p.I * this.Z0, p.V1].filter(v => v > 1e-9));
      for (let n = 0, end = window; ; end += window) {
        this.run(end);
        for (; n < end; n++) {
          const c = Math.cos(W * n), s = Math.sin(W * n), c2 = Math.cos(W * (n - N)), s2 = Math.sin(W * (n - N));
          const a = Math.abs(this.out[n] - (sine ? p.first[0] * s + p.first[1] * c : p.first[0]));
          const b = Math.abs(this.back[n] - (sine ? echo[0] * s2 + echo[1] * c2 : echo[0]));
          rests.forEach((rest, j) => { if (a > rest * size) last[j][0] = n + 1; if (b > rest * size) last[j][1] = n + 1; });
        }
        if (end - Math.max(...last[0]) >= window) return last;
        if (end > longest) return last.map((x, j) => j ? x : [Infinity, Infinity]);
      }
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

  // Γ_L, V0+ and other quantities with a size and an angle are complex; for a load without reactance their angle is 0 or 180°.
  function predict({ Rg, Z0, RL, XL = 0, length, sine }) {
    const open = RL === Infinity, X = open ? 0 : XL;
    const bl = 2 * Math.PI * length / LAMBDA;               // βl
    const Gg = gamma(Rg, Z0), V1 = VG * Z0 / (Rg + Z0);     // 9.2, 9.1
    const p = { bl, Gg, V1, X, T: length / UP, settles: !(Rg === 0 && (RL === 0 || open)) };
    if (X) {                                                // the part that has this reactance at 100 MHz
      const w = 2 * Math.PI * F;
      if (X > 0) { p.L = X / w; p.tau = p.L / (RL + Z0); } else { p.C = -1 / (w * X); p.tau = p.C * (RL + Z0); }
    }
    if (!sine) {
      const blocked = open || X < 0;                        // in the end, a capacitor lets no current through, and a coil is a wire
      p.V = blocked ? VG : VG * RL / (Rg + RL);             // 9.3
      p.I = blocked ? 0 : VG / (Rg + RL);
      p.front = X > 0 ? 1 : gamma(RL, Z0);                  // at a front, a coil acts like an open end and a capacitor like a wire
      p.GL = [blocked ? 1 : gamma(RL, Z0), 0];
      p.first = [(p.V + p.I * Z0) / 2, 0];                  // all forward waves
    } else p.GL = open ? [1, 0] : div([RL - Z0, X], [RL + Z0, X]);                          // 5.1
    p.G = X && !RL && sine ? 1 : size(p.GL); p.theta = Math.atan2(p.GL[1], p.GL[0]);        // |Γ_L| and θr
    p.x = [p.GL[0] * Gg, p.GL[1] * Gg]; p.left = size(p.x);                                 // what is left of a wave after one round trip
    if (!sine) return p;
    p.first = div([V1, 0], [1 - mul(p.x, turn(1, -2 * bl))[0], -mul(p.x, turn(1, -2 * bl))[1]]); // all forward waves, at the source
    p.V0 = size(p.first);
    p.max = p.V0 * (1 + p.G); p.min = p.V0 * (1 - p.G);     // 5.3
    p.S = p.G === 1 ? Infinity : (1 + p.G) / (1 - p.G);     // 5.4
    p.late = p.theta < -NEAR ? 1 : 0;                       // n in 5.5: the first maximum with d ≥ 0, or at the load to within 5 mm
    p.dmax = p.theta * LAMBDA / (4 * Math.PI) + p.late * LAMBDA / 2;                        // 5.5
    p.quarter = Math.abs(Math.cos(bl)) < 1e-6;              // an odd number of quarter wavelengths
    const t = Math.tan(bl), Z = [RL, X];
    p.Zin = p.quarter ? (open ? [0, 0] : size(Z) ? div([Z0 * Z0, 0], Z) : [Infinity, 0])    // 6.4
      : open ? [0, Math.abs(t) < 1e-9 ? -Infinity : -Z0 / t]                                // 6.3
      : mul([Z0, 0], div([RL, X + Z0 * t], [Z0 - X * t, RL * t]));                          // 6.2
    p.power = p.V0 ** 2 / (2 * Z0) * (1 - p.G * p.G);       // 6.5
    return p;
  }

  // The steady state that the equations describe, at cell k and time t.
  function steady(p, cable, k, t) {
    if (!cable.sine) return p.V;
    const go = turn(1, -W * k), come = mul(p.GL, turn(1, -W * (2 * cable.N - k)));
    const s = mul(mul(p.first, [go[0] + come[0], go[1] + come[1]]), turn(1, W * t));
    return s[1];                                            // the source is 5 V × sin ωt
  }
  // Its envelope, equation 5.3, at cell k.
  const steadyPeak = (p, cable, k) => p.V0 * Math.sqrt(Math.max(0, 1 + p.G * p.G + 2 * p.G * Math.cos(2 * W * (cable.N - k) - p.theta)));

  // The waves one by one, as in the bounce diagram, each as it starts. For a sine wave and a load with reactance they are
  // complex, and hold in the steady state.
  const waves = (p, count) => {
    const list = [[p.V1, 0]], load = p.front === undefined ? p.GL : [p.front, 0];
    while (list.length < count) list.push(mul(list[list.length - 1], list.length % 2 ? load : [p.Gg, 0]));
    return list;
  };

  // Round trips until a share `rest` of the first error is left.
  const trips = (x, rest) => Math.abs(x) < 1e-12 ? 1 : Math.abs(x) > 1 - 1e-9 ? Infinity : Math.max(1, Math.ceil(Math.log(rest) / Math.log(Math.abs(x))));

  return { NEAR, F, UP, VG, P, DT, DZ, LAMBDA, W, Cable, predict, steady, steadyPeak, waves, trips, turn, mul };
})();
if (typeof module !== 'undefined') module.exports = LineEngine;
