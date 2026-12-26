// The physics of Lab 15: the electric field of a drawing. The drawing is a grid of small squares, seen from the end, and
// everything in it goes on through the screen, so that all numbers are for one metre of depth.
// Each square has one voltage. What flows of D from a square to its neighbours has to add up to nothing where there's no free
// charge. That's one equation for each square, and they're solved together, step by step (conjugate gradients, helped by coarser
// grids). The charge, the capacitance and the energy are then added up from the field. No finished formula is used for them.
const GridEngine = (() => {
  const EPS0 = 8.8541878128e-12, AIR = 0, PLUS = 1, MINUS = 2, LOOSE = 3, GLASS = 4, PLASTIC = 5, MOST = 600;     // MOST: after so many steps, the solver gives up
  const metal = m => m >= PLUS && m <= LOOSE;

  // Two squares of metal that only meet at a corner do touch. One of the two squares beside that corner becomes metal, too, so that the
  // charge has a way across
  function corners(mask, X, Y) {
    for (let again = true; again;) { again = false; for (let k = 0; k < X * (Y - 1); k++) { if (k % X === X - 1) continue; const a = mask[k], b = mask[k + 1], c = mask[k + X], d = mask[k + X + 1]; if (metal(a) && metal(d) && !metal(b) && !metal(c)) { mask[b === AIR ? k + 1 : k + X] = a; again = true; } else if (metal(b) && metal(c) && !metal(a) && !metal(d)) { mask[a === AIR ? k : k + X + 1] = b; again = true; } } }
  }

  // Which pieces of metal touch? Metal that touches the plus side belongs to it, and so does metal that touches the minus side.
  // Returns a list with 1 and 2 for the two sides, 3, 4, … for the loose pieces, and 0 elsewhere.
  function pieces(mask, X, Y) {
    const N = mask.length, part = new Uint8Array(X * Y), todo = new Int32Array(N); let loose = LOOSE - 1, short = false; const list = [];
    for (let k0 = 0; k0 < N; k0++) {
      if (part[k0] || !metal(mask[k0])) continue;
      let n = 0, plus = false, minus = false; todo[n++] = k0; part[k0] = 255; const look = k => { if (!part[k] && metal(mask[k])) { part[k] = 255; todo[n++] = k; } };
      for (let m = 0; m < n; m++) { const k = todo[m], i = k % X; if (mask[k] === PLUS) plus = true; else if (mask[k] === MINUS) minus = true; if (i) look(k - 1); if (i < X - 1) look(k + 1); if (k >= X) look(k - X); if (k + X < N) look(k + X); }
      if (plus && minus) short = true; const id = plus ? PLUS : minus ? MINUS : Math.min(254, ++loose), cells = todo.slice(0, n); for (let m = 0; m < n; m++) part[cells[m]] = id; list.push({ id, cells });
    }
    return { part, list, short, plus: list.some(p => p.id === PLUS), minus: list.some(p => p.id === MINUS) };
  }

  // The picture has nx by ny squares. Around it, the grid goes on with wider and wider squares, so that the end of the grid is far
  // away. `edge` says what the edge of the picture is: 'open' (empty space goes on), 'on' (what touches the edge goes on, too), or
  // 'wall' (no field crosses the edge, as if the same picture was repeated on and on, like in a mirror).
  // Beyond the upper and the lower edge, metal goes straight on. Glass moves `slant` squares to the left with each row further down,
  // so that a slab at a slant stays straight. Then these rows don't grow so fast, because the slab has to be followed there.
  function field(nx, ny, { rim = 22, grow = 1.32 } = {}) {
    const X = nx + 2 * rim, Y = ny + 2 * rim, N = X * Y, wide = (n, len) => Float64Array.from({ length: len }, (_, i) => i < rim ? grow ** (rim - i) : i >= rim + n ? grow ** (i - rim - n + 1) : 1), hx = wide(nx, X), hy = wide(ny, Y);
    const V = new Float64Array(N), r = new Float64Array(N), z = new Float64Array(N), p = new Float64Array(N), Ap = new Float64Array(N), all = new Uint8Array(N), inv = new Float64Array(N), eps = new Float64Array(N), levels = [];
    for (let a = X, b = Y; ; a = (a + 1) >> 1, b = (b + 1) >> 1) { const n = a * b; levels.push({ X: a, Y: b, n, side: Math.min(a, Math.ceil(rim / 2 ** levels.length) + 1), gx: new Float64Array(n), gy: new Float64Array(n), leak: new Float64Array(n), di: new Float64Array(n), x: new Float64Array(n), f: new Float64Array(n), r: new Float64Array(n), cx: new Float64Array(n), px: new Float64Array(n), cy: new Float64Array(n), py: new Float64Array(n), t: new Float64Array(Math.max(a, b)) }); if (a <= 3 || b <= 3) break; }
    const top = levels[0], Gx = new Float64Array(N), Gy = new Float64Array(N); let what = null, rz = 0, size = 1, left = Infinity, ready = false, kind = 'open', steps = 0;

    function set(mask, er, edge = 'open', slant = 0) { // er: the relative permittivity for each material
      kind = edge; for (let j = 1; j <= rim; j++) hy[rim - j] = hy[rim + ny + j - 1] = (slant ? 1.2 : grow) ** j;
      const col = i => Math.min(nx - 1, Math.max(0, i)), away = new Float64Array(Y); if (slant) for (let j = 1, d = 0; j <= rim; j++) { const h = hy[rim - j]; d += h / 2; away[rim - j] = -d - 0.5; away[rim + ny + j - 1] = d + 0.5; d += h / 2; }      // `away`: how far below the last row of the picture, or above the first
      const beyond = (a, j) => { const row = Math.min(ny - 1, Math.max(0, j - rim)) * nx, m = mask[row + col(a)]; if (!away[j] || metal(m) || a < 0 || a >= nx) return m; const from = Math.floor(a + 0.5 + slant * away[j]), g = from < 0 || from >= nx ? AIR : mask[row + from]; return metal(g) ? AIR : g; };
      for (let j = 0, k = 0; j < Y; j++) for (let i = 0; i < X; i++, k++) { const a = i - rim, b = j - rim, inside = a >= 0 && a < nx && b >= 0 && b < ny; all[k] = inside ? mask[b * nx + a] : edge === 'on' ? beyond(a, j) : AIR; }
      corners(all, X, Y); what = pieces(all, X, Y); const { part } = what, stiff = {}; for (const { id, cells } of what.list) if (id >= LOOSE) { let x0 = X, x1 = 0, y0 = Y, y1 = 0; for (const k of cells) { const i = k % X, j = (k - i) / X; if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; } stiff[id] = (Math.max(x1 - x0, y1 - y0) + 1) ** 2; }
      for (let k = 0; k < N; k++) { eps[k] = part[k] ? Infinity : er[all[k]]; inv[k] = part[k] ? 0 : 1 / eps[k]; if (part[k] === PLUS) V[k] = 1; else if (part[k] === MINUS) V[k] = 0; }
      const wall = edge === 'wall';
      const { gx, gy, leak } = top; gx.fill(0); gy.fill(0); leak.fill(0); Gx.fill(0); Gy.fill(0); r.fill(0);
      const join = (k, n, c, g, G) => { // the way for D between two neighbours, if one of them is metal
        const A = part[k], B = part[n]; if (A && B) { if (A === B && A >= LOOSE) g[k] = stiff[A]; return; } G[k] = c;
        const fa = A === PLUS || A === MINUS, fb = B === PLUS || B === MINUS; if (!fa && !fb) g[k] = c; else if (fa) { leak[n] += c; if (A === PLUS) r[n] += c; } else { leak[k] += c; if (B === PLUS) r[k] += c; }
      };
      const i0 = wall ? rim : 0, i1 = wall ? rim + nx : X, j0 = wall ? rim : 0, j1 = wall ? rim + ny : Y;
      for (let j = j0; j < j1; j++) for (let i = i0, k = j * X + i0; i < i1; i++, k++) { // D goes through half of each square, and is as wide as the side
        const m = part[k], e = inv[k]; if (i + 1 < i1) { const c = 2 * hy[j] / (hx[i] * e + hx[i + 1] * inv[k + 1]); if (m || part[k + 1]) join(k, k + 1, c, gx, Gx); else gx[k] = Gx[k] = c; } if (j + 1 < j1) { const c = 2 * hx[i] / (hy[j] * e + hy[j + 1] * inv[k + X]); if (m || part[k + X]) join(k, k + X, c, gy, Gy); else gy[k] = Gy[k] = c; } }
      for (let l = 0; l < levels.length; l++) {
        const a = levels[l]; prepare(a); const c = levels[l + 1]; if (!c) break; c.gx.fill(0); c.gy.fill(0); c.leak.fill(0);
        const { gx: x, gy: y, leak: l_, X: w } = a, { gx: u, gy: v, leak: o, X: W } = c; for (let j = 0, k = 0; j < a.Y; j++) for (let i = 0, K = (j >> 1) * W; i < w; i++, k++) { if (i & 1) { u[K] += 0.5 * x[k]; if (j & 1) v[K] += 0.5 * y[k]; o[K] += 0.5 * l_[k]; K++; } else { if (j & 1) v[K] += 0.5 * y[k]; o[K] += 0.5 * l_[k]; } }
      }
      // start from the voltages of the last drawing, with one voltage for each piece of loose metal
      for (const { id, cells } of what.list) if (id >= LOOSE) { let v = 0; for (const k of cells) v += V[k]; v /= cells.length; for (const k of cells) V[k] = v; }
      size = 0; for (let k = 0; k < N; k++) size += r[k] * r[k]; size = Math.sqrt(size) || 1; for (let k = 0; k < N; k++) if (!top.di[k]) { if (part[k] !== PLUS && part[k] !== MINUS) V[k] = 0; }
      times(V, Ap); for (let k = 0; k < N; k++) r[k] = top.di[k] ? r[k] - Ap[k] : 0; ready = !what.plus || !what.minus || what.short; left = Infinity; rz = 0; steps = 0; if (ready) V.fill(0);
    }
    function times(x, y) { // y = A x for the free squares
      const { gx, gy, di, leak } = top; for (let k = 0; k < N; k++) y[k] = 0;
      for (let k = 0; k < N; k++) { if (!di[k]) continue; const v = x[k]; y[k] += leak[k] * v; const a = gx[k], b = gy[k]; if (a) { const f = a * (v - x[k + 1]); y[k] += f; y[k + 1] -= f; } if (b) { const f = b * (v - x[k + X]); y[k] += f; y[k + X] -= f; } }
    }
    // Each row and each column has a chain of squares. A chain can be solved at once (first forwards, then backwards), and that's what
    // keeps the wide squares of the rim from slowing everything down. `cx`, `px` are prepared for the rows, `cy`, `py` for the columns.
    // The columns only matter to the left and to the right of the picture.
    function prepare({ X: w, Y: h, side, gx, gy, leak, di, cx, px, cy, py }) { // `di` is one over the sum of all ways out of a square
      for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) {
        const a = i ? gx[k - 1] : 0, b = j ? gy[k - w] : 0, e = gx[k], f = gy[k], s = a + b + e + f + leak[k]; if (!(s > 0)) { di[k] = cx[k] = px[k] = cy[k] = py[k] = 0; continue; }
        di[k] = 1 / s; const p = 1 / (a ? s - a * cx[k - 1] : s); px[k] = p; cx[k] = e * p; if (i < side || i >= w - side) { const q = 1 / (b ? s - b * cy[k - w] : s); py[k] = q; cy[k] = f * q; }
      }
    }
    function rows({ X: w, Y: h, n, gx, gy, cx, px, x, f }, back) {
      for (let m = 0; m < h; m++) { const j = back ? h - 1 - m : m, s = j * w, e = s + w; let v = 0;
        for (let k = s; k < e; k++) { const q = px[k]; v = q ? q * (f[k] + (j ? gy[k - w] * x[k - w] : 0) + (j < h - 1 ? gy[k] * x[k + w] : 0) + (k > s ? gx[k - 1] * v : 0)) : 0; x[k] = v; }
        for (let k = e - 2; k >= s; k--) if (px[k]) x[k] += cx[k] * x[k + 1]; }
    }
    function columns({ X: w, Y: h, side, gx, gy, cy, py, x, f, t }, back) {
      for (let m = 0; m < w; m++) { const i = back ? w - 1 - m : m; if (i >= side && i < w - side) continue; let v = 0;
        for (let j = 0, k = i; j < h; j++, k += w) { const q = py[k]; v = q ? q * (f[k] + (i ? gx[k - 1] * x[k - 1] : 0) + (i < w - 1 ? gx[k] * x[k + 1] : 0) + (j ? gy[k - w] * v : 0)) : 0; t[j] = v; }
        v = 0; for (let j = h - 1, k = i + (h - 1) * w; j >= 0; j--, k -= w) { v = py[k] ? t[j] + (j < h - 1 ? cy[k] * v : 0) : 0; x[k] = v; } }
    }
    function cycle(l) {
      const a = levels[l], { X: w, n, gx, gy, di, x, f } = a; x.fill(0); if (l === levels.length - 1) { for (let s = 0; s < 4; s++) { rows(a, false); columns(a, false); columns(a, true); rows(a, true); } return; }
      rows(a, false); columns(a, false); const c = levels[l + 1]; c.f.fill(0);
      for (let k = 0, j = 0; j < a.Y; j++) for (let i = 0; i < w; i++, k++) { const d = di[k]; if (d) c.f[(j >> 1) * c.X + (i >> 1)] += f[k] - x[k] / d + (i < w - 1 ? gx[k] * x[k + 1] : 0) + (j < a.Y - 1 ? gy[k] * x[k + w] : 0) + (i ? gx[k - 1] * x[k - 1] : 0) + (j ? gy[k - w] * x[k - w] : 0); }
      cycle(l + 1); for (let k = 0, j = 0; j < a.Y; j++) for (let i = 0; i < w; i++, k++) if (di[k]) x[k] += c.x[(j >> 1) * c.X + (i >> 1)];
      columns(a, true); rows(a, true);
    }
    // Loose metal has one voltage. So all squares of a piece move together, by their average. (The links between them, `stiff`, only help
    // the coarser grids to see that they belong together.)
    function together(x) { for (const { id, cells } of what.list) { if (id < LOOSE) continue; let v = 0; for (const k of cells) v += x[k]; v /= cells.length; for (const k of cells) x[k] = v; } }
    function step() { // one step of the conjugate gradients
      together(r); top.f.set(r); cycle(0); z.set(top.x); together(z); let now = 0; for (let k = 0; k < N; k++) now += r[k] * z[k]; if (!(now > 0)) { ready = true; left = 0; return; }
      const beta = rz ? now / rz : 0; for (let k = 0; k < N; k++) p[k] = z[k] + beta * p[k]; rz = now; times(p, Ap); let pq = 0; for (let k = 0; k < N; k++) pq += p[k] * Ap[k]; const a = now / pq; let rr = 0; for (let k = 0; k < N; k++) if (top.di[k]) { V[k] += a * p[k]; r[k] -= a * Ap[k]; rr += r[k] * r[k]; } left = Math.sqrt(rr) / size; steps++; if (left < 1e-8 || steps > MOST) ready = true;
    }
    // Work on it for some milliseconds, or until it's done
    function work(ms = Infinity) { const t0 = performance.now(); while (!ready && performance.now() - t0 < ms) step(); return ready; }
    return { nx, ny, X, Y, N, rim, hx, hy, V, all, eps, Gx, Gy, set, work, step, get ready() { return ready; }, get left() { return left; }, get steps() { return steps; }, get what() { return what; }, get kind() { return kind; }, levels };
  }

  // ---------- Reading the field. All of this is for 1 V between the two sides, and for ε₀ = 1: the page multiplies.
  const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];                                                            // right, down, left, up
  function read(F) {
    const { X, Y, N, rim, hx, hy, V, Gx, Gy, eps, all, what: { part, list } } = F, edgesOf = h => { const x = new Float64Array(h.length + 1); for (let i = 0; i < h.length; i++) x[i + 1] = x[i] + h[i]; const zero = x[rim]; return x.map(v => v - zero); }, xs = edgesOf(hx), ys = edgesOf(hy);
    // What flows out of a square through one of its sides: D times the side
    const flux = (k, d) => d === 0 ? Gx[k] && Gx[k] * (V[k] - V[k + 1]) : d === 1 ? Gy[k] && Gy[k] * (V[k] - V[k + X]) : d === 2 ? k % X ? Gx[k - 1] && Gx[k - 1] * (V[k] - V[k - 1]) : 0 : k >= X ? Gy[k - X] && Gy[k - X] * (V[k] - V[k - X]) : 0;
    // The charge on each piece of metal is what flows out of it. The energy is half of D times E, added up over all squares.
    const q = new Map(list.map(p => [p.id, 0])); let W = 0;
    const out = new Float64Array(256); for (let k = 0; k < N; k++) { const a = part[k], gx = Gx[k], gy = Gy[k]; if (gx) { const dv = V[k] - V[k + 1], f = gx * dv; W += f * dv; const b = part[k + 1]; if (a !== b) { out[a] += f; out[b] -= f; } } if (gy) { const dv = V[k] - V[k + X], f = gy * dv; W += f * dv; const b = part[k + X]; if (a !== b) { out[a] += f; out[b] -= f; } } } W /= 2; for (const id of q.keys()) q.set(id, out[id]);
    // The place (x, y) is counted in squares of the picture. E comes from what flows through the four sides of the square there.
    const cell = (x, y) => (Math.min(F.ny - 1, Math.max(0, Math.floor(y))) + rim) * X + Math.min(F.nx - 1, Math.max(0, Math.floor(x))) + rim;
    const at = (x, y) => {
      const k = cell(x, y), i = k % X, j = (k - i) / X, fx = Math.min(1, Math.max(0, x - xs[i])), fy = Math.min(1, Math.max(0, y - ys[j])); if (part[k]) return { E: [0, 0], V: V[k], stuff: all[k], piece: part[k], eps: Infinity };
      const E = [((1 - fx) * -flux(k, 2) + fx * flux(k, 0)) / hy[j] / eps[k], ((1 - fy) * -flux(k, 3) + fy * flux(k, 1)) / hx[i] / eps[k]];
      return { E, V: V[k] - E[0] * (x - xs[i] - 0.5 * hx[i]) - E[1] * (y - ys[j] - 0.5 * hy[j]), stuff: all[k], piece: 0, eps: eps[k] };
    };
    // Walk once around every region, with the region on the right. A walk is a list of the sides that it passes: square and direction.
    const around = (inside, cells = null) => {
      const seen = new Uint8Array(N), out = [], M = cells ? cells.length : N;
      for (let m = 0; m < M; m++) { const k0 = cells ? cells[m] : m; if (!inside(k0)) continue;
        for (let d0 = 0; d0 < 4; d0++) { const o = step(k0, d0); if (seen[k0] & 1 << d0 || o >= 0 && inside(o)) continue; const walk = [], dirs = []; let k = k0, d = d0;
          do { seen[k] |= 1 << d; walk.push(k); dirs.push(d); const f = (d + 1) % 4, B = step(k, f), D = B < 0 ? -1 : step(B, d); if (B < 0 || !inside(B)) d = f; else if (D < 0 || !inside(D)) k = B; else { k = D; d = (d + 3) % 4; } } while ((k !== k0 || d !== d0) && walk.length < 4 * N); out.push({ cells: walk, dirs }); } }
      return out;
    };
    const step = (k, d) => { const i = k % X; return d === 0 ? i < X - 1 ? k + 1 : -1 : d === 1 ? k + X < N ? k + X : -1 : d === 2 ? i ? k - 1 : -1 : k >= X ? k - X : -1; };
    const place = (k, d) => { const i = k % X, j = (k - i) / X; return [d === 0 ? xs[i + 1] : d === 2 ? xs[i] : (xs[i] + xs[i + 1]) / 2, d === 1 ? ys[j + 1] : d === 3 ? ys[j] : (ys[j] + ys[j + 1]) / 2]; };
    // Follow what flows out of a side, square by square, until it ends on metal. Inside a square, the flow changes evenly from one
    // side to the other, so the path through it can be written down. Lines started at equal shares of the charge stay equal shares.
    const trace = (k, d, f) => { // from the side d of the metal square k, at the fraction f along that side (counted to the right or down)
      let n = step(k, d), i = n % X, j = (n - i) / X, x = d === 0 ? 0 : d === 2 ? 1 : f, y = d === 1 ? 0 : d === 3 ? 1 : f; const path = [place(k, d)]; path[0] = [xs[i] + x * hx[i], ys[j] + y * hy[j]]; const stuff = [all[n]];
      for (let m = 0; m < 6000; m++) {
        const uL = -flux(n, 2), uR = flux(n, 0), vT = -flux(n, 3), vB = flux(n, 1), one = (a, b, p) => { const s = b - a, u = a + s * p; if (Math.abs(u) < 1e-300) return [Infinity, u, s]; const end = u > 0 ? b : a; if (end * u <= 0) return [Infinity, u, s]; return [Math.abs(s) < 1e-9 * Math.abs(u) ? (u > 0 ? 1 - p : p) / Math.abs(u) : Math.log(end / u) / s, u, s]; };
        const [tx, u, sx] = one(uL, uR, x), [ty, v, sy] = one(vT, vB, y), t = Math.min(tx, ty); if (!(t < Infinity)) return { path, stuff, end: 0 };
        const go = (p, w, s) => Math.min(1, Math.max(0, Math.abs(s) * t < 1e-9 ? p + w * t : p + w * (Math.exp(s * t) - 1) / s)); let way; if (tx <= ty) { y = go(y, v, sy); way = u > 0 ? 0 : 2; x = u > 0 ? 1 : 0; } else { x = go(x, u, sx); way = v > 0 ? 1 : 3; y = v > 0 ? 1 : 0; }
        path.push([xs[i] + x * hx[i], ys[j] + y * hy[j]]); const next = step(n, way); if (next < 0) return { path, stuff, end: 0 }; if (part[next]) return { path, stuff, end: part[next] };
        n = next; stuff.push(all[n]); i = n % X; j = (n - i) / X; if (way === 0) x = 0; else if (way === 2) x = 1; else if (way === 1) y = 0; else y = 1;
      }
      return { path, stuff, end: 0 };
    };
    return { q, W, at, cell, flux, around, place, trace, xs, ys, part, all, eps };
  }

  return { EPS0, AIR, PLUS, MINUS, LOOSE, GLASS, PLASTIC, metal, pieces, field, read };
})();
