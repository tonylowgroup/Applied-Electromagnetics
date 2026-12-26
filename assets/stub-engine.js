// Lab 3, the physics. Two independent parts, as in Labs 1 and 2:
//
//   Branch   the "lab": three pieces of the same cable without loss that meet at a junction, stepped forward in
//            time. It knows only each piece's impedance and delay, and the circuit laws: at the junction one voltage,
//            and currents that add up; no voltage at the shorted end; Ohm's law at the source and the load, and
//            V = L dI/dt or I = C dV/dt for a coil or capacitor in the load. No admittance, no Γ, no S.
//   predict  the "equations": the formulas of lectures 5 to 8, worked out from the same settings.
//
// The pieces: `feed`, from the source to the junction; `arm`, from the junction to the load (length d, which may be
// zero); `stub`, from the junction to its shorted end (length l). Source and load stay where they are, 2.25 m apart, and
// the junction slides between them. The source is matched to the cable. Units are SI.
// Time is counted in steps and place in cells of 1 mm, chosen so that a wave moves exactly one cell per step.
// Step 0 is when the source is switched on.
const StubEngine = (() => {
  const UP = 2e8, VG = 10, F0 = 100e6;        // 2 × 10⁸ m/s, 10 V peak, design frequency
  const DZ = 0.001, DT = DZ / UP;             // 1 mm, 5 ps
  const LINE = 2.25;                          // from the source to the load, in metres. The junction slides along it.

  // Complex numbers as [real, imaginary].
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
  const div = (a, b) => { const d = b[0] ** 2 + b[1] ** 2; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
  const turn = (r, angle) => [r * Math.cos(angle), r * Math.sin(angle)];
  const size = a => Math.hypot(a[0], a[1]);
  const ONE = [1, 0];
  const wave = (z, w, t) => z[0] * Math.sin(w * t) + z[1] * Math.cos(w * t);       // the value at time t

  // The load's reactance is given at 100 MHz. It is a real part: a coil or a capacitor, so it changes with frequency.
  const reactance = (XL, f) => XL > 0 ? XL * f / F0 : XL * F0 / f;

  // The load, driven by a voltage u behind the resistance Rs. With a coil or capacitor in series with RL, its state y
  // follows u with τ dy/dt = u − y, and one step is exact for a sine wave of this frequency.
  class Load {
    constructor(RL, X, Rs, w) {
      const R = this.R = RL + Rs; this.RL = RL; this.Rs = Rs; this.y = 0; this.u = 0; this.kind = Math.sign(X);
      if (!X) return;
      const tau = X > 0 ? X / (R * w) : R / (-X * w), keep = Math.exp(-1 / tau);
      const g = mul(div(X > 0 ? [R, 0] : [0, X], [R, X]), [1 - keep * Math.cos(w), keep * Math.sin(w)]), b1 = -g[1] / Math.sin(w);
      Object.assign(this, { keep, b1, b0: g[0] - b1 * Math.cos(w) });
    }
    voltage(u) {
      if (!this.kind) return u * this.RL / this.R;
      this.y = this.keep * this.y + this.b0 * u + this.b1 * this.u; this.u = u;
      return u - this.Rs * (this.kind > 0 ? this.y : u - this.y) / this.R;
    }
  }

  // Places on a piece of N cells: its near end, and every 10 cells counted back from its far end
  const tens = N => { const list = [0]; for (let x = N % 10 || 10; x <= N; x += 10) list.push(x); return list; };

  class Branch {
    constructor({ Z0, RL, XL = 0, d, l, f = F0 }) {
      this.w = 2 * Math.PI * f * DT;           // ω, in radians per step
      this.P = 1 / (f * DT);                   // one period, in steps (not always a whole number)
      this.Z = Z0; const X = reactance(XL, f), piece = length => ({ N: Math.round(length / DZ) });
      // `out` is the voltage of the wave that leaves a piece's near end (at the source, or at the junction), and `back`
      // that of the wave that leaves its far end. Each reaches the other end N steps later, unchanged.
      this.feed = piece(LINE - d); this.arm = piece(d); this.stub = piece(l);
      this.J = this.feed.N; this.N = this.J + this.arm.N;      // places on the way to the load, in cells from the source
      this.pieces = [this.feed, this.arm, this.stub];
      this.load = new Load(RL, X, this.arm.N ? Z0 : Z0 / 2, this.w);          // right at the junction, it sees the feed line and the stub side by side
      this.lone = this.arm.N ? null : new Load(RL, X, Z0 / 2, this.w);        // the same load, if nothing ever came back from the stub
      this.n = 0; this.room(16384);
    }
    room(size) {
      const grow = (o, key) => { const a = new Float64Array(size); if (o[key]) a.set(o[key]); o[key] = a; };
      for (const q of this.pieces) for (const key of ['out', 'back', 'outSum', 'backSum']) grow(q, key);
      grow(this, 'own'); this.size = size;
    }
    step() {
      const { n, w, Z, feed, arm, stub } = this, then = (list, N) => n < N ? 0 : list[n - N];
      if (n === this.size) this.room(2 * n);
      // Source: V = Vg − Rg I with Rg = Z, and the wave arriving there fixes V − Z I = 2 × its voltage.
      const home = then(feed.back, feed.N), vg = VG * Math.sin(w * n);
      feed.out[n] = vg - Z * (vg - 2 * home) / (2 * Z) - home;
      // Junction: one voltage, and the three currents add up to zero. A wave arriving on a piece fixes V + Z I = 2 × its voltage,
      // with I the current towards the junction.
      const a = then(feed.out, feed.N), s = then(stub.back, stub.N);
      if (arm.N) {
        const b = then(arm.back, arm.N), v = 2 * (a + s + b) / 3;
        feed.back[n] = v - a; stub.out[n] = v - s; arm.out[n] = v - b;
        const c = then(arm.out, arm.N); arm.back[n] = this.load.voltage(2 * c) - c;
        this.own[n] = 2 * a / 3 - a;                                          // the same, if nothing ever came back from the two branches
      } else {
        const v = this.load.voltage(a + s); feed.back[n] = v - a; stub.out[n] = v - s; arm.out[n] = v; arm.back[n] = 0;
        this.own[n] = this.lone.voltage(a) - a;
      }
      stub.back[n] = -then(stub.out, stub.N);                                 // shorted end: no voltage
      for (const q of this.pieces) { q.outSum[n] = q.out[n] + (n ? q.outSum[n - 1] : 0); q.backSum[n] = q.back[n] + (n ? q.backSum[n - 1] : 0); }
      this.n++;
    }
    run(t) { while (this.n < t + 2) this.step(); }

    // Values on piece q, x cells from its near end, at time t (steps). Both may lie between whole numbers.
    at(list, t) { const i = Math.floor(t), f = t - i; return (i < 0 ? 0 : list[i] * (1 - f)) + (i + 1 < 0 || !f ? 0 : list[i + 1] * f); }
    forward(q, x, t) { return this.at(q.out, t - x); }
    echo(q, x, t) { return this.at(q.back, t - (q.N - x)); }
    v(q, x, t) { return this.forward(q, x, t) + this.echo(q, x, t); }
    // Current away from the near end. Where the load sits right at the junction, its current is what the feed line brings minus what the stub takes.
    i(q, x, t) { return q === this.arm && !q.N ? this.i(this.feed, this.feed.N, t) - this.i(this.stub, 0, t) : (this.forward(q, x, t) - this.echo(q, x, t)) / this.Z; }
    charge(q, x, t) { return (this.at(q.outSum, t - x) - this.at(q.backSum, t - (q.N - x))) * DT / this.Z; }

    // The sine wave that fits f(m) best over the last period, as a complex number: size and phase.
    fit(f, t) {
      const n = Math.floor(t), from = n - Math.ceil(this.P) + 1;
      let c2 = 0, s2 = 0, cs = 0, fc = 0, fs = 0;
      for (let m = from; m <= n; m += 5) {     // every fifth step is enough: 400 readings in a period of 10 ns
        const c = Math.cos(this.w * m), s = Math.sin(this.w * m), y = m < 0 ? 0 : f(m);
        c2 += c * c; s2 += s * s; cs += c * s; fc += y * c; fs += y * s;
      }
      const D = c2 * s2 - cs * cs; return [(fs * c2 - fc * cs) / D, (fc * s2 - fs * cs) / D];     // b sin ωt + a cos ωt: the phase counts from the source's sine
    }
    // Meters on piece q, x cells from its near end: voltage, current away from that end, and average power.
    meter(q, x, t) {
      const v = this.fit(m => this.v(q, x, m), t), i = this.fit(m => this.i(q, x, m), t);
      return { v, i, power: (v[0] * i[0] + v[1] * i[1]) / 2 };
    }
    // Peak voltage along piece q over the last period, at `places` (cells from its near end): fitted (`peak`), and really reached (`top`).
    envelope(q, t, places = tens(q.N)) {
      const n = Math.floor(t), skip = 10, count = Math.ceil(this.P / skip), C = [], S = [], peak = new Float64Array(places.length), top = new Float64Array(places.length);
      let c2 = 0, s2 = 0, cs = 0;
      for (let j = 0; j < count; j++) { const m = n - j * skip, c = C[j] = Math.cos(this.w * m), s = S[j] = Math.sin(this.w * m); c2 += c * c; s2 += s * s; cs += c * s; }
      const D = c2 * s2 - cs * cs;
      for (let k = 0; k < places.length; k++) {
        const x = places[k]; let fc = 0, fs = 0, max = 0;
        for (let j = 0; j < count; j++) {
          const go = n - j * skip - x, come = n - j * skip - (q.N - x), v = (go < 0 ? 0 : q.out[go]) + (come < 0 ? 0 : q.back[come]);
          fc += v * C[j]; fs += v * S[j]; if (v > max) max = v; else if (-v > max) max = -v;
        }
        peak[k] = Math.hypot((fc * s2 - fs * cs) / D, (fs * c2 - fc * cs) / D); top[k] = max;
      }
      return { places, peak, top };
    }

    // When does the lab settle into the steady state that p describes? `near`: the echo on the feed line stays within 2% of 5 V.
    // `all`: every wave, fitted over a period as the meters do, stays within a share `rest`.
    settle(p, rest, longest) {
      const quarter = Math.ceil(this.P / 4), sure = 2 * (this.N + this.stub.N) + 2 * this.P, half = VG / 2, echo = mul(p.atJ, p.Gin);
      const waves = [[this.feed, echo], [this.stub, p.toStub], ...(this.arm.N ? [[this.arm, p.toLoad]] : [])];
      let near = 0, all = 0;
      for (let n = 0, stop = quarter; ; stop += quarter) {
        this.run(stop);
        for (const list = this.feed.back; n < stop; n++) if (Math.abs(list[n] - wave(echo, this.w, n)) > 0.02 * half) near = n + 1;
        for (const [q, z] of waves) { const list = q === this.feed ? q.back : q.out, e = sub(this.fit(m => list[m], stop - 1), z); if (size(e) > rest * Math.max(half, size(z))) { all = stop; break; } }
        if (stop - Math.max(near, all) >= sure) return { near, all };
        if (stop > longest) return { near: Math.min(near, longest), all: longest };
      }
    }
  }

  // ---------- The equations. Everything is in units of the cable: z = Z/Z0 and y = 1/z.
  const across = g => div(sub(ONE, g), add(ONE, g));                      // from Γ to y, or from y to Γ: 7.2 and 7.6
  const stubY = (l, f = F0) => -1 / Math.tan(2 * Math.PI * f / UP * l);   // b of a shorted stub: 8.4

  function predict({ Z0, RL, XL = 0, d, l, f = F0 }) {
    const beta = 2 * Math.PI * f / UP, X = reactance(XL, f), w = 2 * Math.PI * F0;
    const p = { f, beta, lambda: UP / f, X, ZL: [RL, X], bl: beta * l, bd: beta * d, bf: beta * (LINE - d), Pmax: VG * VG / (8 * Z0) };
    if (XL > 0) p.L = XL / w; else if (XL < 0) p.C = -1 / (w * XL);
    p.zL = [RL / Z0, X / Z0]; p.yL = div(ONE, p.zL);                       // 7.1, 7.6
    p.GL = div(sub(p.zL, ONE), add(p.zL, ONE)); p.G = size(p.GL);          // 7.2
    p.SL = (1 + p.G) / (1 - p.G);                                          // 5.4, between the junction and the load
    p.Gd = mul(p.GL, turn(1, -2 * p.bd)); p.yd = across(p.Gd);             // 7.5, then 7.2 and 7.6
    p.bs = stubY(l, f); p.yin = [p.yd[0], p.yd[1] + p.bs];                 // 8.4, 8.3
    p.Gin = across(p.yin); p.Gi = size(p.Gin); p.S = (1 + p.Gi) / (1 - p.Gi);
    p.share = 1 - p.Gi * p.Gi; p.power = p.Pmax * p.share;                 // 6.5
    // Steady state, as complex numbers that count their phase from the source's sine: the forward wave as it arrives at the junction, …
    p.atJ = turn(VG / 2, -p.bf); p.vJ = mul(p.atJ, add(ONE, p.Gin));  // … the voltage there, and the waves that set off into the two branches.
    p.toLoad = div(p.vJ, add(ONE, p.Gd)); p.toStub = div(p.vJ, sub(ONE, turn(1, -2 * p.bl)));
    return p;
  }
  // The steady voltage on a piece ('feed', 'arm' or 'stub'), x metres from its near end, as a complex number.
  function steady(p, name, x) {
    const [go, g, len] = name === 'feed' ? [turn(VG / 2, 0), p.Gin, p.bf] : name === 'arm' ? [p.toLoad, p.GL, p.bd] : [p.toStub, [-1, 0], p.bl], b = p.beta * x;
    return mul(go, add(turn(1, -b), mul(g, turn(1, b - 2 * len))));
  }

  // Share of the power that reaches the load, for any design at any frequency.
  const share = ({ Z0, RL, XL = 0, d, l, f = F0 }) => {
    const z = [RL / Z0, reactance(XL, f) / Z0], G = div(sub(z, ONE), add(z, ONE)), y = across(mul(G, turn(1, -4 * Math.PI * f / UP * d))), g = across([y[0], y[1] + stubY(l, f)]);
    return Math.max(0, 1 - g[0] ** 2 - g[1] ** 2);
  };
  // The two designs of lecture 8. On the map in y the load sits at Γ = −Γ_L. Turn clockwise to where the circle meets g = 1: there
  // cos θ₁ = |Γ|, above the axis (b > 0) and below it (b < 0). The rest, b, is for the stub: cot βl = b.
  function designs({ Z0, RL, XL = 0, f = F0 }) {
    const z = [RL / Z0, reactance(XL, f) / Z0], g = div(sub(z, ONE), add(z, ONE)), G = size(g), lambda = UP / f, full = 2 * Math.PI;
    if (G < 1e-9) return [];                                               // already matched
    const at = Math.atan2(-g[1], -g[0]), theta = Math.acos(G);
    return [1, -1].map(sign => {
      let a = ((at - sign * theta) % full + full) % full; if (full - a < 1e-9) a = 0;
      const b = sign * 2 * G / Math.sqrt(1 - G * G), bl = Math.atan2(1, b);
      return { sign, turn: a, d: a / full * lambda / 2, b, bl, l: bl / full * lambda, theta, G, at };
    }).sort((p, q) => p.d - q.d);
  }

  return { UP, VG, F0, DZ, DT, LINE, Branch, predict, steady, wave, share, designs, stubY, across, add, sub, mul, div, turn, size };
})();
if (typeof module !== 'undefined') module.exports = StubEngine;
