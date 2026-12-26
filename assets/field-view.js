// Lab 6, the picture: charged shapes, field lines and closed surfaces in 3D. What they are drawn with is in space-view.js.
// Lengths are in m.
const FieldView = (() => {
  const F = FieldEngine, D = SpaceView, { TAU, TURN, X, Y, Z, WHITE, GREY, TEAL, PINK, mean, seg, face, sign, mark, path, circle, rotate, nice } = D;

  // ---------- The shapes
  const even = (n, act) => { for (let j = 0; j < n; j++) act((j + 0.5) / n, j * TURN); };                          // n places: a share from 0 to 1, and an angle
  const square = (L, z, n, act) => { for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) act([[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => [a * L / n, b * L / n, z])); };
  function body(parts, B) {
    const out = [], end = 0.93 * B;
    for (const p of parts) {
      const plus = p.q >= 0, none = !p.q;
      if (p.kind === 'point') out.push(mark([0, 0, p.z], plus, 5.2, 0.05 * B));
      if (p.kind === 'ring') { out.push(...path(circle([0, 0, p.z], X, Y, p.a, 72), WHITE, 5)); if (!none) even(14, (u, t) => out.push(mark([p.a * Math.cos(TAU * u), p.a * Math.sin(TAU * u), p.z], plus, 3.4, 0.02 * B))); }
      if (p.kind === 'line') {
        const half = Math.min(p.l / 2, end), n = 28, z = j => p.z - half + 2 * half * j / n; for (let j = 0; j < n; j++) { const e = p.l === Infinity ? Math.min(1, 0.25 + 1.6 * Math.min(j, n - 1 - j) / n * 2) : 1; out.push(seg([0, 0, z(j)], [0, 0, z(j + 1)], WHITE, 6, e)); }
        const m = Math.max(3, Math.round(2 * half / (B / 5))); if (!none) for (let j = 0; j < m; j++) out.push(mark([0, 0, p.z - half + 2 * half * (j + 0.5) / m], plus, 3.6, 0.03 * B));
      }
      if (p.kind === 'disc') {
        if (p.a === Infinity) { const L = 0.72 * B, n = 6; square(L, p.z, n, pts => { const c = mean(pts), e = Math.max(Math.abs(c[0]), Math.abs(c[1])) / L; out.push(face(pts, [214, 218, 226], 0.24 * (1.08 - 0.8 * e * e), 0.14)); }); if (!none) square(L, p.z, 4, pts => out.push(sign(mean(pts), plus, 4))); }
        else { for (let i = 0; i < 4; i++) for (let j = 0; j < 20; j++) { const at = (a, b) => [p.a * a / 4 * Math.cos(TAU * b / 20), p.a * a / 4 * Math.sin(TAU * b / 20), p.z]; out.push(face([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], [214, 218, 226], 0.26)); } out.push(...path(circle([0, 0, p.z], X, Y, p.a, 60), WHITE, 1.8)); if (!none) even(Math.max(7, Math.min(40, Math.round(60 * (p.a / B) ** 2 * 3))), (u, t) => out.push(sign([p.a * Math.sqrt(u) * Math.cos(t), p.a * Math.sqrt(u) * Math.sin(t), p.z], plus, 4))); }
      }
      if (p.kind === 'ball' || p.kind === 'shell') {
        const hollow = p.kind === 'shell', r = p.a; out.push({ kind: 'globe', back: true, r, alpha: hollow ? 0.1 : 0.2, c: [0, 0, 0], lift: -r }, { kind: 'globe', r, alpha: hollow ? 0.09 : 0.13, c: [0, 0, 0], lift: r });
        for (const c of [circle([0, 0, 0], X, Y, r, 48), circle([0, 0, 0], X, Z, r, 48), circle([0, 0, 0], Y, Z, r, 48)]) out.push(...path(c, GREY, 1, 0.7));
        const n = Math.max(12, Math.min(hollow ? 70 : 60, Math.round(420 * (r / B) ** 2))); if (!none) even(n, (u, t) => { const c = 1 - 2 * u, e = Math.sqrt(1 - c * c), k = r * (hollow ? 1 : Math.cbrt((((u * n + 0.5) * 0.7548776662) % 1) * 0.94 + 0.02)); out.push(sign([k * e * Math.cos(t), k * e * Math.sin(t), k * c], plus, 4)); });
      }
      if (p.kind === 'tube') {
        const wire = p.a < 0.12 * B && plus === parts[0].q >= 0 && p === parts[0], n = wire ? 12 : 22, m = 9;
        for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const at = (a, b) => [p.a * Math.cos(TAU * a / n), p.a * Math.sin(TAU * a / n), end * (2 * b / m - 1)], e = 1 - 0.75 * Math.abs(2 * (j + 0.5) / m - 1) ** 3, light = 0.55 + 0.45 * Math.cos(TAU * i / n - 1); out.push(wire ? face([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], [201, 139, 91].map(v => Math.round(v * (0.6 + 0.4 * light))), 0.95 * e) : face([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], [150, 158, 172], 0.13 * e, 0.09)); }
        for (const z of [-1, 1]) out.push(...path(circle([0, 0, z * end], X, Y, p.a, 40), GREY, 1.2, 0.8));
        if (!none) even(wire ? 9 : 60, (u, t) => out.push({ ...sign([p.a * Math.cos(t), p.a * Math.sin(t), 0.92 * end * (2 * u - 1)], plus, 4), lift: wire ? p.a : 0 }));
      }
    }
    return out;
  }

  // ---------- Field lines. How many there are follows the charge, and they start where equal shares of the flux leave.
  // The answer is a list of { pts: places in space, along the field, from: how strong a share }.
  function thin(line, B) { // drop places where the line is straight
    const out = [line[0]]; let last = line[0];
    for (let j = 1; j < line.length - 1; j++) { const a = line[j], b = line[j + 1], d1 = Math.atan2(a[0] - last[0], a[1] - last[1]), d2 = Math.atan2(b[0] - a[0], b[1] - a[1]); let turn = Math.abs(d1 - d2); if (turn > Math.PI) turn = TAU - turn; if (Math.hypot(a[0] - last[0], a[1] - last[1]) > 0.075 * B || (turn > 0.09 && Math.hypot(a[0] - last[0], a[1] - last[1]) > 0.008 * B)) { out.push(a); last = a; } }
    out.push(line[line.length - 1]); return out;
  }
  function around(p, B) { // a curve close around a part: places from 0 to 1, with the way out
    const d = 0.012 * B;
    if (p.kind === 'point') return u => [d * Math.sin(Math.PI * u), p.z + d * Math.cos(Math.PI * u), Math.sin(Math.PI * u), Math.cos(Math.PI * u)];
    if (p.kind === 'ring') return u => { const t = TAU * u; const e = Math.min(d, 0.3 * p.a); return [p.a + e * Math.cos(t), p.z + e * Math.sin(t), Math.cos(t), Math.sin(t)]; };
    if (p.kind === 'line') return u => { const e = Math.min(d, 0.05 * p.l), L = p.l / 2, q = u * 1.2 - 0.1; return q < 0 ? [e * Math.cos(-q * 5 * Math.PI), p.z - L - e * Math.sin(-q * 5 * Math.PI), Math.cos(-q * 5 * Math.PI), -Math.sin(-q * 5 * Math.PI)] : q > 1 ? [e * Math.cos((q - 1) * 5 * Math.PI), p.z + L + e * Math.sin((q - 1) * 5 * Math.PI), Math.cos((q - 1) * 5 * Math.PI), Math.sin((q - 1) * 5 * Math.PI)] : [e, p.z - L + p.l * q, 1, 0]; };
    return u => { const e = 0.004 * p.a, up = u < 0.5, r = 0.999 * p.a * (up ? 2 * u : 2 - 2 * u); return [r, p.z + (up ? e : -e), 0, up ? 1 : -1]; };                   // both faces of a disc
  }
  function starts(parts, p, B, n) { // n places on that curve, with equal shares of the flux that leaves (or arrives, at a minus charge)
    const c = around(p, B), N = 400, s = Math.sign(p.q), sum = [0]; let total = 0;
    for (let j = 0; j < N; j++) { const a = c(j / N), b = c((j + 1) / N), [r, z, nr, nz] = c((j + 0.5) / N), e = F.field(parts, r, z); total += Math.max(0, s * (e[0] * nr + e[1] * nz)) * r * Math.hypot(a[0] - b[0], a[1] - b[1]); sum.push(total); }
    const out = []; let k = 0; for (let j = 0; j < n; j++) { const want = total * (j + 0.5) / n; while (k < N - 1 && sum[k + 1] < want) k++; const [r, z] = c((k + (want - sum[k]) / ((sum[k + 1] - sum[k]) || 1)) / N); out.push([r, z]); }
    return out;
  }
  function lines(parts, B, { slice = false } = {}) {
    const live = parts.filter(p => p.q), out = [], nC = 1e-9, clamp = (v, a, b) => Math.min(b, Math.max(a, Math.round(v))); if (!live.length) return out;
    const give = (line, t, s) => { const pts = thin(line, B).map(q => rotate(q, t)); out.push(s < 0 ? pts.reverse() : pts); };
    const straight = (a, b, s) => { const n = Math.max(1, Math.ceil(Math.hypot(...a.map((v, j) => v - b[j])) / (0.075 * B))), pts = Array.from({ length: n + 1 }, (_, j) => a.map((v, k) => v + (b[k] - v) * j / n)); out.push(s < 0 ? pts.reverse() : pts); };
    const kind = live[0].kind, s = Math.sign(live[0].q), q = Math.abs(live[0].q) / nC, one = live.length === 1;
    if (one && (kind === 'point' || kind === 'shell' || kind === 'ball')) { // straight out from the middle
      const n = clamp(30 * q, 4, 130), from = (c, e, t, j) => { const k = kind === 'point' ? 0.02 * B : kind === 'shell' ? live[0].a : live[0].a * Math.cbrt((j * 0.7548776662 + 0.35) % 1); return [e * Math.cos(t) * k, e * Math.sin(t) * k, c * k]; };
      const ray = (c, e, t, j) => straight(from(c, e, t, j), [e * Math.cos(t) * B, e * Math.sin(t) * B, c * B], s);
      if (slice) { const m = 2 * clamp(8 * Math.sqrt(q), 3, 16); for (let j = 0; j < m; j++) { const a = TAU * (j + 0.5) / m; ray(Math.cos(a), Math.sin(a), 0, j); } } else even(n, (u, t) => ray(1 - 2 * u, Math.sqrt(4 * u * (1 - u)), t, Math.round(u * n - 0.5)));
      return out;
    }
    if (F.endless(parts)) {
      if (kind === 'line') { const m = slice ? 2 : 8, k = clamp(q, 1, 14); for (let i = 0; i < m; i++) for (let j = 0; j < k; j++) { const z = 0.86 * B * (2 * (j + 0.5) / k - 1), t = TAU * i / m, r = Math.sqrt(B * B - z * z); straight(rotate([0.012 * B, z], t), rotate([r, z], t), s); } }
      if (kind === 'tube') { const [a, b] = parts, m = slice ? 2 : 8, k = clamp(q, 1, 14); if (a.q) for (let i = 0; i < m; i++) for (let j = 0; j < k; j++) { const z = 0.8 * B * (2 * (j + 0.5) / k - 1), t = TAU * i / m; straight(rotate([a.a, z], t), rotate([Math.min(b.a, B), z], t), s); } }
      if (kind === 'disc') {
        const L = 0.72 * B, n = clamp(1.25 * Math.sqrt(q), 1, 8), spots = []; for (let i = 0; i < n; i++) for (let j = 0; j < (slice ? 1 : n); j++) spots.push([L * (2 * (i + 0.5) / n - 1), slice ? 0 : L * (2 * (j + 0.5) / n - 1)]);
        for (const [x, y] of spots) { const top = Math.sqrt(Math.max(0, B * B - x * x - y * y)); if (one) { straight([x, y, 0], [x, y, top], s); straight([x, y, 0], [x, y, -top], s); } else straight([x, y, live[0].z], [x, y, live[1].z], s); }
      }
      return out;
    }
    for (const p of live) { // curved lines, traced step by step
      const s = Math.sign(p.q), share = Math.abs(p.kind === 'disc' || p.kind === 'line' ? F.charge(p) : p.q) / nC, spread = p.kind === 'disc', keep = line => !(s < 0 && line.arrives);                      // a line from plus to minus is already there
      const half = Math.min(p.a || Infinity, B);
      if (slice) { const n = clamp(8 * Math.sqrt(share), 3, 18); for (const at of starts(parts, p, B, n)) { const line = F.trace(parts, ...at, s, B); if (keep(line)) for (const t of [0, Math.PI]) give(line.line, t, s); } }
      else if (spread) { const n = clamp(36 * Math.sqrt(share), 6, 90); starts(parts, p, B, n).forEach((at, j) => { const line = F.trace(parts, ...at, s, B); if (keep(line)) give(line.line, j * TURN, s); }); }
      else { const m = p.kind === 'ring' ? 12 : 10, n = clamp(4.4 * share, 2, 14); starts(parts, p, B, n).forEach(at => { const line = F.trace(parts, ...at, s, B); if (keep(line)) for (let i = 0; i < m; i++) give(line.line, TAU * i / m, s); }); }
    }
    return out;
  }
  // ---------- The potential on the plane y = 0: teal above zero, pink below it, with lines of equal height
  function heights(parts, B) {
    const n = 40, V = [], at = j => B * (2 * j / n - 1), out = []; let size = 0;
    for (let i = 0; i <= n; i++) { V.push([]); for (let j = 0; j <= n; j++) V[i].push(F.potential(parts, Math.abs(at(i)), at(j))); }
    const list = V.flat().map(Math.abs).sort((a, b) => a - b); size = list[Math.floor(0.93 * (list.length - 1))]; const low = Math.min(...V.flat()), high = Math.max(...V.flat()); if (!(high - low > 1e-9)) return { items: out, step: 0 };
    const step = nice(Math.min(size, high - low) / 7), round = p => { const k = Math.min(1, 0.99 * B / (Math.hypot(p[0], p[2]) || 1)); return p.map(v => v * k); };      // cells at the rim end on the circle
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const corner = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => Math.hypot(at(a), at(b))); if (Math.min(...corner) > 0.99 * B) continue; const rim = Math.max(...corner) > 0.99 * B, q = [V[i][j], V[i + 1][j], V[i + 1][j + 1], V[i][j + 1]], v = (q[0] + q[1] + q[2] + q[3]) / 4, P = [[at(i), 0, at(j)], [at(i + 1), 0, at(j)], [at(i + 1), 0, at(j + 1)], [at(i), 0, at(j + 1)]], f = Math.min(1, Math.abs(v) / (7 * step));
      out.push(face(rim ? P.map(round) : P, v >= 0 ? TEAL : PINK, 0.04 + 0.4 * f)); if (rim) continue;
      const [a, b] = [Math.min(...q), Math.max(...q)]; let k = Math.ceil(a / step - 1e-9); if ((b - a) / step > 6) continue;
      for (; k * step < b; k++) { if (Math.abs(k) > 60) break; const c = k * step, cut = []; for (let e = 0; e < 4; e++) { const u = q[e], w = q[(e + 1) % 4]; if ((u - c) * (w - c) < 0 || (u === c && w !== c)) { const f = (c - u) / (w - u); cut.push(P[e].map((v, m) => v + (P[(e + 1) % 4][m] - v) * f)); } } if (cut.length >= 2) out.push({ ...seg(cut[0], cut[1], k === 0 ? WHITE : k > 0 ? TEAL : PINK, k === 0 ? 2 : 1.4, k === 0 ? 0.95 : 0.8), lift: 0.002 * B }); }
    }
    return { items: out, step };
  }

  // ---------- The arrows of about two dozen pieces of charge at one place, in an order that makes a neat chain
  function groups(parts, r, z) {
    const all = [];
    for (const p of parts) {
      if (!p.q) continue; const sums = new Map(), D = Math.hypot(r, z - p.z) || 1, n = [r / D, (z - p.z) / D], sector = (a, b, m) => Math.floor(((Math.atan2(b, a) / TAU + 1) % 1) * m), cap = (v, m) => Math.min(m - 1, Math.max(0, Math.floor(v * m)));
      const which = { point: () => 0, line: (x, y, h) => p.l === Infinity ? cap(Math.atan2(h - z, r) / Math.PI + 0.5, 11) : cap((h - p.z) / p.l + 0.5, 11), ring: (x, y) => sector(x, y, 16), tube: (x, y) => p === parts[0] ? 0 : sector(x, y, 14),
        disc: (x, y) => p.a === Infinity ? sector(x - r, y, 12) + 12 * (Math.hypot(x - r, y) > Math.abs(z - p.z) ? 1 : 0) : sector(x, y, 12) + 12 * (Math.hypot(x, y) > 0.707 * p.a ? 1 : 0),
        shell: (x, y, h) => { const c = (x * n[0] + (h - p.z) * n[1]) / p.a, e = -x * n[1] + (h - p.z) * n[0]; return cap((1 - c) / 2, 4) * 6 + sector(e, y, 6); } }; which.ball = (x, y, h) => { const d = Math.hypot(x, y, h - p.z) || 1, c = (x * n[0] + (h - p.z) * n[1]) / d, e = -x * n[1] + (h - p.z) * n[0]; return cap((1 - c) / 2, 4) * 6 + sector(e, y, 6); };
      F.pieces(p, r, z, (x, y, h, dq) => { const k = which[p.kind](x, y, h), X = r - x, Zz = z - h, d2 = X * X + y * y + Zz * Zz; if (d2 < 1e-24) return; const f = F.K * dq / d2 / Math.sqrt(d2); let s = sums.get(k); if (!s) sums.set(k, s = { k, E: [0, 0, 0], c: [0, 0, 0], q: 0 }); s.E[0] += f * X; s.E[1] -= f * y; s.E[2] += f * Zz; const w = Math.abs(f) * d2; s.c[0] += w * x; s.c[1] += w * y; s.c[2] += w * h; s.q += w; });
      all.push(...[...sums.values()].sort((a, b) => a.k - b.k).map(s => ({ E: s.E, c: s.c.map(v => v / s.q) })));
    }
    return all;
  }

  const arrows = (parts, B, how) => D.arrows((x, y, z) => F.at(parts, x, y, z), (x, y, z) => Math.min(...parts.filter(p => p.q).map(p => F.gap(p, Math.hypot(x, y), z))), B, how);

  return { camera: D.camera, paint: D.paint, axes: D.axes, lineItems: D.lineItems, surface: D.surface, body, lines, arrows, heights, groups };
})();
