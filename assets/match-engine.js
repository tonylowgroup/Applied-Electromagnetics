// Lab 2, the physics. Two independent parts, as in Lab 1:
//
//   Lines    the "lab": pieces of cable without loss, joined end to end and stepped forward in time. It knows
//            only each piece's impedance and delay, and the circuit laws where they meet: one voltage and one
//            current at a joint, Ohm's law at the source and the load, and V = L dI/dt or I = C dV/dt for a
//            coil or capacitor in the load. No reflection coefficient, no S, no Z_in.
//   predict  the "equations": the formulas of lectures 5, 6 and 8, worked out from the same settings.
//
// From the source: line 1 (the feed line, Z01), line 2 (the section, Z02, length l), and then, if the section
// sits some way back from the load, a last piece of line 1's cable (length d). A is where line 2 starts, B where
// it ends. The source is matched to line 1. Units are SI. Time is counted in steps and place in cells of 1 cm,
// chosen so that a wave moves exactly one cell per step. Step 0 is when the source is switched on.
const MatchEngine = (() => {
  const UP = 2e8, VG = 10, F0 = 100e6;        // 2 × 10⁸ m/s, 10 V peak, design frequency
  const DZ = 0.01, DT = DZ / UP;              // 1 cm, 50 ps
  const L1 = 1.25;                            // length of line 1, in metres

  // Complex numbers as [real, imaginary].
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
  const div = (a, b) => { const d = b[0] ** 2 + b[1] ** 2; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
  const by = (k, a) => [k * a[0], k * a[1]];
  const turn = (r, angle) => [r * Math.cos(angle), r * Math.sin(angle)];
  const size = a => Math.hypot(a[0], a[1]);

  // The load's reactance is given at 100 MHz. It is a real part: a coil or a capacitor, so it changes with frequency.
  const reactance = (XL, f) => XL > 0 ? XL * f / F0 : XL * F0 / f;

  class Lines {
    constructor({ Z01, Z02, RL, XL = 0, l, d = 0, f = F0 }) {
      this.w = 2 * Math.PI * f * DT;           // ω, in radians per step
      this.P = 1 / (f * DT);                   // one period, in steps (not always a whole number)
      this.Rg = Z01; this.Z01 = Z01; this.RL = RL; this.X = reactance(XL, f);
      let from = 0;
      this.segs = [[Z01, L1], [Z02, l], [Z01, d]].map(([Z, length], id) => ({ id, Z, N: Math.round(length / DZ) }))
        .filter(q => q.N > 0).map(q => { q.from = from; from += q.N; return q; });
      this.A = this.segs[0].N; this.B = this.A + Math.round(l / DZ); this.N = from;     // places, in cells from the source
      this.n = 0;                              // steps done
      this.last = this.segs[this.segs.length - 1];
      if (this.X) this.fitPart();
      this.room(4096);
    }

    // Coil or capacitor in series with RL, as in Lab 1: its state follows the driving voltage u with τ dy/dt = u − y,
    // and one step is exact for a sine wave of this frequency.
    fitPart() {
      const { X, w } = this, R = this.RL + this.last.Z, tau = X > 0 ? X / (R * w) : R / (-X * w), keep = Math.exp(-1 / tau);
      const g = mul(div(X > 0 ? [R, 0] : [0, X], [R, X]), [1 - keep * Math.cos(w), keep * Math.sin(w)]), b1 = -g[1] / Math.sin(w);
      this.part = { coil: X > 0, keep, b0: g[0] - b1 * Math.cos(w), b1, y: 0, u: 0 };
    }

    // For each piece: `right` is the voltage of the wave that leaves its left end, `left` that of the wave that leaves
    // its right end. Each reaches the other end N steps later, unchanged. The sums are for the moving charge.
    room(size) {
      const grow = (o, key) => { const a = new Float64Array(size); if (o[key]) a.set(o[key]); o[key] = a; };
      for (const q of this.segs) for (const key of ['right', 'left', 'rightSum', 'leftSum']) grow(q, key);
      grow(this, 'first'); this.size = size;
    }

    step() {
      const { n, segs, w, Rg, RL, part: q } = this;
      if (n === this.size) this.room(2 * n);
      // Source: V = Vg − Rg I, and the wave arriving there fixes V − Z I = 2 × its voltage.
      const one = segs[0], vg = VG * Math.sin(w * n), home = n < one.N ? 0 : one.left[n - one.N];
      one.right[n] = vg - Rg * (vg - 2 * home) / (Rg + one.Z) - home;
      // Joints: both sides share one voltage and one current. The arriving waves a and b fix V + Z I = 2a on the left side
      // and V − Z' I = 2b on the right side.
      for (let j = 0; j + 1 < segs.length; j++) {
        const L = segs[j], R = segs[j + 1], a = n < L.N ? 0 : L.right[n - L.N], b = n < R.N ? 0 : R.left[n - R.N];
        const v = 2 * a - L.Z * 2 * (a - b) / (L.Z + R.Z);
        L.left[n] = v - a; R.right[n] = v - b;
        if (!j) this.first[n] = 2 * a - L.Z * 2 * a / (L.Z + R.Z) - a;         // the same, if nothing ever came back from line 2
      }
      // Load: V = RL I, plus the coil or capacitor.
      const end = this.last, a = n < end.N ? 0 : end.right[n - end.N], u = 2 * a;
      let v = RL * u / (RL + end.Z);
      if (q) { q.y = q.keep * q.y + q.b0 * u + q.b1 * q.u; q.u = u; v = u - end.Z * (q.coil ? q.y : u - q.y) / (RL + end.Z); }
      end.left[n] = v - a;
      if (segs.length === 1) this.first[n] = v - a;
      for (const s of segs) { s.rightSum[n] = s.right[n] + (n ? s.rightSum[n - 1] : 0); s.leftSum[n] = s.left[n] + (n ? s.leftSum[n - 1] : 0); }
      this.n++;
    }
    run(t) { while (this.n < t + 2) this.step(); }

    // Values at place k (cells from the source) and time t (steps). Both may lie between whole numbers.
    at(list, t) { const i = Math.floor(t), f = t - i; return (i < 0 ? 0 : list[i] * (1 - f)) + (i + 1 < 0 || !f ? 0 : list[i + 1] * f); }
    piece(k) { for (const q of this.segs) if (k <= q.from + q.N) return q; return this.last; }
    forward(k, t, q = this.piece(k)) { return this.at(q.right, t - (k - q.from)); }
    echo(k, t, q = this.piece(k)) { return this.at(q.left, t - (q.from + q.N - k)); }
    v(k, t, q = this.piece(k)) { return this.forward(k, t, q) + this.echo(k, t, q); }
    i(k, t, q = this.piece(k)) { return (this.forward(k, t, q) - this.echo(k, t, q)) / q.Z; }
    charge(k, t, q = this.piece(k)) { return (this.at(q.rightSum, t - (k - q.from)) - this.at(q.leftSum, t - (q.from + q.N - k))) * DT / q.Z; }

    // The sine wave that fits f(m) best over the last period, as a complex number: size and phase.
    fit(f, t) {
      const n = Math.floor(t), from = n - Math.ceil(this.P) + 1;
      let c2 = 0, s2 = 0, cs = 0, fc = 0, fs = 0;
      for (let m = from; m <= n; m++) {
        const c = Math.cos(this.w * m), s = Math.sin(this.w * m), y = m < 0 ? 0 : f(m);
        c2 += c * c; s2 += s * s; cs += c * s; fc += y * c; fs += y * s;
      }
      const D = c2 * s2 - cs * cs, a = (fc * s2 - fs * cs) / D, b = (fs * c2 - fc * cs) / D;
      return [b, a];                           // b sin ωt + a cos ωt: the phase counts from the source's sine
    }
    // Meters at place k, on the side of piece q.
    meter(k, t, q = this.piece(k)) {
      const v = this.fit(m => this.v(k, m, q), t), i = this.fit(m => this.i(k, m, q), t);
      return { v, i, z: size(i) < 1e-12 ? null : div(v, i), power: (v[0] * i[0] + v[1] * i[1]) / 2 };
    }
    // Peak voltage at every cell over the last period (`peak`), and the highest value that was really reached (`top`).
    envelope(t) {
      const n = Math.floor(t), from = Math.max(0, n - Math.ceil(this.P) + 1), M = n - from + 1, C = new Float64Array(M), S = new Float64Array(M);
      let c2 = 0, s2 = 0, cs = 0;
      for (let m = n - Math.ceil(this.P) + 1; m <= n; m++) { const c = Math.cos(this.w * m), s = Math.sin(this.w * m); c2 += c * c; s2 += s * s; cs += c * s; if (m >= from) { C[m - from] = c; S[m - from] = s; } }
      const D = c2 * s2 - cs * cs, peak = new Float64Array(this.N + 1), top = new Float64Array(this.N + 1);
      for (const q of this.segs) for (let k = q.from; k <= q.from + q.N; k++) {
        const go = from - (k - q.from), come = from - (q.from + q.N - k);
        let fc = 0, fs = 0, max = 0;
        for (let j = 0; j < M; j++) {
          const v = (go + j < 0 ? 0 : q.right[go + j]) + (come + j < 0 ? 0 : q.left[come + j]);
          fc += v * C[j]; fs += v * S[j]; if (v > max) max = v; else if (-v > max) max = -v;
        }
        peak[k] = Math.hypot((fc * s2 - fs * cs) / D, (fs * c2 - fc * cs) / D); top[k] = max;
      }
      return { peak, top };
    }

    // From which step on do all waves stay within a share `rest` of the steady state that p describes? One entry for each of `rests`.
    settle(p, rests, longest = 2e5) {
      const chunk = 2 * this.N + Math.ceil(this.P), last = rests.map(() => 0), echo = mul(p.GA, p.atA), end = this.last, big = 5 * p.S2;
      for (let n = 0, stop = chunk; ; stop += chunk) {
        this.run(stop);
        const waves = [[this.segs[0].left, echo, VG / 2], [end.left, p.backL, big], [end.right, p.goL, big]];
        for (; n < stop; n++) {
          const c = Math.cos(this.w * n), s = Math.sin(this.w * n);
          for (const [list, z, full] of waves) { const e = Math.abs(list[n] - z[0] * s - z[1] * c); for (let j = 0; j < rests.length; j++) if (e > rests[j] * full) last[j] = n + 1; }
        }
        if (stop - last[0] >= chunk) return last;
        if (stop > longest) return last.map(() => Infinity);
      }
    }
  }

  // ---------- The equations
  // Looking towards a load Z through a cable Z0 of electrical length x = βl: equation 6.2, times cos βl above and below.
  const look = (Z0, Z, x) => { const c = Math.cos(x), s = Math.sin(x); return mul([Z0, 0], div([Z[0] * c, Z[1] * c + Z0 * s], [Z0 * c - Z[1] * s, Z[0] * s])); };
  const gamma = (Z, Z0) => div([Z[0] - Z0, Z[1]], [Z[0] + Z0, Z[1]]);                       // 5.1

  function predict({ Z01, Z02, RL, XL = 0, l, d = 0, f = F0 }) {
    if (l < DZ / 2) Z02 = Z01;                              // no section at all
    const beta = 2 * Math.PI * f / UP, X = reactance(XL, f), ZL = [RL, X], w = 2 * Math.PI * F0;
    const p = { f, beta, lambda: UP / f, X, ZL, bl: beta * l, bd: beta * d, Vin: VG / 2, Pmax: VG * VG / (8 * Z01) };
    if (XL > 0) p.L = XL / w; else if (XL < 0) p.C = -1 / (w * XL);
    p.ZB = look(Z01, ZL, p.bd);                             // at B, through the last piece of line 1's cable: 6.2
    p.Zin = look(Z02, p.ZB, p.bl);                          // at A, through the section: 6.2
    p.GA = gamma(p.Zin, Z01); p.G = size(p.GA);             // what line 1 gets back: 5.1, 8.1
    p.S = (1 + p.G) / (1 - p.G);                            // 5.4
    p.share = 1 - p.G * p.G; p.power = p.Pmax * p.share;    // 6.5
    // The waves, one by one, as they leave A towards the source. 'a' is the step from line 1 to line 2, 'b' from line 2 to what follows.
    p.a = (Z02 - Z01) / (Z02 + Z01); p.b = gamma(p.ZB, Z02);
    p.q = mul(p.b, turn(1, -2 * p.bl));                     // once through the section and back
    // Steady state, as complex numbers that count their phase from the source's sine: the forward wave as it arrives at A, …
    p.atA = turn(p.Vin, -beta * L1);
    const vA = mul(p.atA, add([1, 0], p.GA));               // … the voltage at A, and the waves on each piece at its left end.
    p.go2 = div(vA, add([1, 0], p.q));
    const vB = mul(mul(p.go2, turn(1, -p.bl)), add([1, 0], p.b)), gL = gamma(ZL, Z01);
    p.go3 = div(vB, add([1, 0], mul(gL, turn(1, -2 * p.bd))));
    p.gL = gL;
    // Waves at the load, for the check that the lab has settled.
    const lone = l < DZ / 2 && d < DZ / 2, sec = d < DZ / 2 && !lone, gEnd = sec ? p.b : gL;
    p.goL = lone ? turn(p.Vin, 0) : sec ? p.go2 : p.go3;
    p.backL = mul(mul(lone ? p.atA : mul(p.goL, turn(1, -(sec ? p.bl : p.bd))), [1, 0]), gEnd);
    p.S2 = Math.max(1, size(p.goL) / p.Vin);
    return p;
  }
  // The steady state in piece q at place k, as a complex number.
  function steady(p, lines, k, q = lines.piece(k)) {
    const x = p.beta * DZ * (k - q.from), [go, g, len] = q.id === 0 ? [turn(p.Vin, 0), p.GA, p.beta * L1] : q.id === 1 ? [p.go2, p.b, p.bl] : [p.go3, p.gL, p.bd];
    return mul(go, add(turn(1, -x), mul(g, turn(1, x - 2 * len))));
  }
  const wave = (z, w, t) => z[0] * Math.sin(w * t) + z[1] * Math.cos(w * t);

  // The echoes that leave A one after another, compared with the wave that arrives there.
  const echoes = (p, count) => {
    const list = [[p.a, 0]];
    for (let m = 1, e = by(1 - p.a * p.a, p.q); m < count; m++, e = mul(e, by(-p.a, p.q))) list.push(e);
    return list;
  };
  // Share of the power that reaches the load, for any design at any frequency.
  const share = s => { const X = [s.RL, reactance(s.XL || 0, s.f || F0)], b = 2 * Math.PI * (s.f || F0) / UP, g = gamma(look(s.Z02, look(s.Z01, X, b * (s.d || 0)), b * s.l), s.Z01); return 1 - g[0] ** 2 - g[1] ** 2; };
  // The design of lecture 8: step back to the first place where the impedance is a plain resistance, then a quarter wavelength of √(Z01 Z).
  function design({ Z01, RL, XL = 0, f = F0 }) {
    const lambda = UP / f, X = reactance(XL, f), g = gamma([RL, X], Z01), G = size(g), theta = Math.atan2(g[1], g[0]);
    if (Math.abs(X) < 1e-9) return { d: 0, R: RL, Z02: Math.sqrt(Z01 * RL), l: lambda / 4, G, theta };
    const top = theta > 0, S = (1 + G) / (1 - G);           // above the axis, a maximum comes first; below it, a minimum
    const d = (top ? theta : theta + Math.PI) * lambda / (4 * Math.PI), R = top ? Z01 * S : Z01 / S;
    return { d, R, Z02: Math.sqrt(Z01 * R), l: lambda / 4, G, theta, top, S };
  }

  return { UP, VG, F0, DZ, DT, L1, Lines, predict, steady, wave, echoes, share, design, look, gamma, add, sub, mul, div, by, turn, size };
})();
if (typeof module !== 'undefined') module.exports = MatchEngine;
