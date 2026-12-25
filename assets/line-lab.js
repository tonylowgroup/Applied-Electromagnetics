// Lab 1, the page: settings, clock, drawings, and the equations beside the lab's readings.
// All physics is in line-engine.js: `cable` is the lab, `p` holds what the equations predict.
{
  const E = LineEngine, { P, W, DT, LAMBDA, VG } = E;
  const $ = id => document.getElementById(id);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const INK = { white: '#f4f4f4', soft: '#b9bdc6', rule: '#34363c', wire: '#aab2bd', fwd: '#9d7bf0', echo: '#ef8fd0', current: '#8fd06c', zero: '#ea6678',
    orange: '#ffb07a', copper: '#c98b5a', shield: '#8f97a1', plastic: '#1d3330', plus: [174, 178, 240], minus: [226, 128, 96] };

  // ---------- Numbers as text
  const neat = s => s.replace('-', '−');
  const round3 = v => { const a = Math.abs(v); return a < 1e-7 ? '0' : v.toFixed(a >= 99.95 ? 0 : a >= 9.995 ? 1 : a >= 0.9995 ? 2 : 3); };
  const plain = (v, d = 3) => String(Number(v.toFixed(d)));      // no zeros at the end: 0.5, 12.5
  const inf = f => v => v === Infinity ? '∞' : v === -Infinity ? '−∞' : neat(f(v));
  const unit = { V: inf(v => round3(v) + ' V'), mA: inf(v => round3(v * 1e3) + ' mA'), mW: inf(v => round3(v * 1e3) + ' mW'), m: inf(v => plain(v, 2) + ' m'),
    none: inf(v => plain(v)), ratio: inf(round3), percent: inf(v => plain(v * 100, 2) + '%') };
  const ohms = z => {
    const big = Math.hypot(...z);
    if (!(big < 1e5)) return '∞';
    const [r, x] = z.map(v => Math.abs(v) < 2e-3 * big || Math.abs(v) < 1e-3 ? 0 : v);
    if (!x) return neat(round3(r)) + ' Ω';
    return (r ? neat(round3(r)) + (x < 0 ? ' − j' : ' + j') : x < 0 ? '−j' : 'j') + round3(Math.abs(x)) + ' Ω';
  };

  // ---------- State
  const start = { sine: true, Rg: 12.5, Z0: 50, RL: 150, length: 1.5 };
  const s = { ...start };
  const show = { fwd: true, echo: true, steady: true, rest: true };
  let cable, p, N, span, settled, limit, low;     // span: steps on the time axis. settled: step from which nothing changes any more.
  let t = 0, playing = true, speed = 1, probe = 1;
  const longest = 6e5;                            // steps that the lab can run, about 37 µs

  const limits = { Rg: [0, 500], Z0: [10, 300], RL: [0, 1e4], length: [0.5, 4] };
  const clean = {
    Rg: v => Math.round(v * 10) / 10, Z0: v => Math.round(v * 10) / 10,
    RL: v => v === Infinity ? v : Math.round(v * 10) / 10, length: v => Math.round(v * 20) / 20,
  };
  // Sliders for resistances run from a short circuit to an open end, with 50 Ω in the middle.
  const snap = R => R < 20 ? Math.round(R * 2) / 2 : R < 100 ? Math.round(R) : R < 400 ? Math.round(R / 5) * 5 : R < 1000 ? Math.round(R / 10) * 10 : Math.round(R / 50) * 50;
  const slide = {
    Rg: { from: i => snap(50 * i / (200 - i)), to: R => 200 * R / (R + 50) },
    RL: { from: i => i >= 200 ? Infinity : snap(50 * i / (200 - i)), to: R => R === Infinity ? 200 : 200 * R / (R + 50) },
    Z0: { from: i => snap(10 * 30 ** (i / 100)), to: Z => 100 * Math.log(Z / 10) / Math.log(30) },
    length: { from: v => v, to: v => v },
  };
  const parse = (key, text) => {
    const w = text.trim().toLowerCase().replace(',', '.');
    let v = key === 'RL' && /^(open|inf|infinity|∞)/.test(w) ? Infinity : /^short/.test(w) ? 0 : parseFloat(w);
    if (Number.isNaN(v)) return null;
    if (v !== Infinity) v = Math.min(limits[key][1], Math.max(limits[key][0], v));
    return clean[key](v);
  };

  // ---------- A new cable for new settings
  const nice = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50, 60, 80, 100, 150, 200, 300, 400, 500, 1000];
  function build() {
    const wasSettled = cable && t >= settled;
    cable = new E.Cable(s); p = E.predict(s); N = cable.N;
    // Settled: every reading agrees with its equation. A load far from Z_0 takes more round trips, because its readings are more sensitive.
    const odds = s.RL && s.RL < Infinity ? Math.max(1, s.RL / s.Z0 / 3, s.Z0 / s.RL / 3) : 1;
    const round = E.trips(p.x, 4e-4 / odds), extra = s.sine ? P : 0;
    settled = p.settles ? (2 * round + 1) * N + 1.5 * extra : Infinity;
    span = Math.min(40 * N, Math.max(8 * N, 5 * extra, Math.min(settled, 1e9)));
    cable.run(span);
    let hi = 0, lo = 0;
    const dk = Math.max(1, Math.round(N / 24));
    for (let m = 0; m <= span; m += s.sine ? 5 : dk) for (let k = 0; k <= N; k += dk) { const v = cable.v(k, m); if (v > hi) hi = v; if (v < lo) lo = v; }
    if (s.sine && p.settles) hi = Math.max(hi, p.max, -lo);
    limit = nice.find(v => v >= 1.1 * hi) || hi * 1.1;
    low = s.sine ? -limit : lo < -0.05 ? -limit : 0;
    if (wasSettled) t = Math.min(settled, longest);
    if (!p.settles && t > span) t = span;
    paintMap(); writeEquations(); writeSum(); showSettings(); remember();
  }

  // ---------- Settings on the page
  const text = (key, v) => v === Infinity ? 'open' : String(v);
  function showSettings() {
    for (const key of ['Rg', 'Z0', 'RL', 'length']) {
      const box = $(key), bar = $(key + '-r'), i = slide[key].to(s[key]);
      if (document.activeElement !== box) box.value = text(key, s[key]);
      if (document.activeElement !== bar || slide[key].from(+bar.value) !== s[key]) bar.value = i;
      fill(bar);
      bar.setAttribute('aria-valuetext', s[key] === Infinity ? 'open end' : s[key] + (key === 'length' ? ' metres' : ' ohms'));
    }
    $(s.sine ? 'sine' : 'battery').checked = true;
    $('skip').disabled = settled > longest; $('rest').hidden = !s.sine;
  }
  const fill = bar => bar.style.setProperty('--at', 100 * (bar.value - bar.min) / (bar.max - bar.min) + '%');
  // The settings are kept in the address, so that a link opens the lab with the same circuit.
  function remember() {
    const q = new URLSearchParams({ source: s.sine ? 'sine' : 'battery', Rg: s.Rg, Z0: s.Z0, RL: text('RL', s.RL), l: s.length });
    try { history.replaceState(null, '', Object.keys(start).every(k => s[k] === start[k]) ? location.pathname : '?' + q); } catch { /* not allowed in some frames */ }
  }
  function recall() {
    const q = new URLSearchParams(location.search);
    if (q.has('source')) s.sine = q.get('source') !== 'battery';
    for (const [name, key] of [['Rg', 'Rg'], ['Z0', 'Z0'], ['RL', 'RL'], ['l', 'length']]) { const v = q.has(name) ? parse(key, q.get(name)) : null; if (v !== null) s[key] = v; }
  }
  function use(set) {
    for (const [key, v] of Object.entries(set)) s[key] = v === 'Z0' ? (set.Z0 ?? s.Z0) : v === 'open' ? Infinity : v;
    t = 0; cable = null; build(); play(true);
  }

  // ---------- Drawing helpers
  const boxes = new Map();
  const sheet = id => {
    const c = $(id), b = boxes.get(c), k = Math.min(3, devicePixelRatio || 1);
    if (!b || !b.w) return null;
    if (c.width !== Math.round(b.w * k) || c.height !== Math.round(b.h * k)) { c.width = Math.round(b.w * k); c.height = Math.round(b.h * k); }
    const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, b.w, b.h); g.lineJoin = 'round'; g.lineCap = 'butt';
    return { g, w: b.w, h: b.h, small: b.w < 620 };
  };
  const edges = w => w < 620 ? [58, w - 44] : [150, w - 84];
  const stroke = (g, color, width, points, dash = []) => {
    g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash); g.beginPath();
    points.forEach(([x, y], j) => j ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); g.setLineDash([]);
  };
  const curve = (g, color, width, from, to, step, f, dash = []) => {
    g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash); g.beginPath();
    for (let m = from, first = true; ; m = Math.min(to, m + step), first = false) { const [x, y] = f(m); first ? g.moveTo(x, y) : g.lineTo(x, y); if (m >= to) break; }
    g.stroke(); g.setLineDash([]);
  };
  const SANS = '"Nunito Sans","Avenir Next",Avenir,system-ui,sans-serif';
  // Text with symbols: say(g, '{R_g} = 12.5 Ω', x, y). Braces hold a symbol with an optional subscript.
  const say = (g, line, x, y, { color = INK.white, size = 15, align = 'left', weight = 600, halo } = {}) => {
    const parts = [];
    for (const piece of line.split(/(\{[^}]*\})/)) {
      if (!piece) continue;
      if (piece[0] !== '{') { parts.push([piece, `${weight} ${size}px ${SANS}`, 0]); continue; }
      const [a, b] = piece.slice(1, -1).split('_');
      parts.push([a, `${/[Α-Ω]/.test(a) ? '' : 'italic '}${size * 1.16}px KaTeX_${/[Α-Ω]/.test(a) ? 'Main' : 'Math'},"Times New Roman",serif`, 0]);
      if (b) parts.push([b, `${/\d/.test(b) ? '' : 'italic '}${size * 0.8}px KaTeX_${/\d/.test(b) ? 'Main' : 'Math'},"Times New Roman",serif`, size * 0.24]);
    }
    const widths = parts.map(([a, f]) => { g.font = f; return g.measureText(a).width; }), total = widths.reduce((a, b) => a + b, 0);
    let at = align === 'right' ? x - total : align === 'center' ? x - total / 2 : x;
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    if (halo) { g.fillStyle = halo; g.beginPath(); g.roundRect(at - 4, y - size * 0.95, total + 8, size * 1.3, 4); g.fill(); }
    parts.forEach(([a, f, drop], j) => { g.font = f; g.fillStyle = color; g.fillText(a, at, y + drop); at += widths[j]; });
    return total;
  };
  // The voltage as a shade, lavender for plus and orange for minus: one row of the picture for each moment.
  const strip = document.createElement('canvas'), map = document.createElement('canvas'); strip.height = 1;
  function shade(canvas, rows, when, strength) {
    const g = canvas.getContext('2d'), img = g.createImageData(N + 1, rows);
    for (let r = 0, q = 0; r < rows; r++) for (let k = 0; k <= N; k++, q += 4) {
      const v = cable.v(k, when(r)); img.data.set(v < 0 ? INK.minus : INK.plus, q); img.data[q + 3] = strength * Math.min(1, Math.abs(v) / limit);
    }
    g.putImageData(img, 0, 0);
  }
  const zigzag = (x0, y0, x1, y1, r) => { // a resistor between two points
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy), nx = -dy / len * r, ny = dx / len * r, out = [[x0, y0]];
    for (let j = 0; j < 6; j++) { const f = (j + 0.5) / 6, q = j % 2 ? -1 : 1; out.push([x0 + dx * f + nx * q, y0 + dy * f + ny * q]); }
    out.push([x1, y1]); return out;
  };
  const dot = (g, x, y, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  // Horizontal lines and numbers for a voltage axis
  const axis = (g, x0, x1, Y, small) => {
    const step = [0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500].find(q => limit / q <= (low < 0 ? 2.5 : 4)) || limit;
    for (let v = Math.ceil(low / step) * step; v <= limit + 1e-9; v += step) {
      const zero = Math.abs(v) < 1e-9;
      stroke(g, zero ? INK.zero : INK.rule, zero ? 1.5 : 1, [[x0, Y(v)], [x1, Y(v)]]);
      say(g, zero ? '0' : neat(plain(v)) + ' V', x0 - 9, Y(v) + 5, { color: zero ? INK.zero : INK.soft, size: small ? 13 : 14, align: 'right', weight: 500 });
    }
  };

  // ---------- The circuit and the voltage along the cable
  function drawCable(env) {
    const c = sheet('cable'); if (!c) return;
    const { g, w, h, small } = c, [x0, x1] = edges(w), X = k => x0 + (x1 - x0) * k / N;
    const yc = 66, half = 23, top = yc - 36, foot = yc + 38, cx = small ? 19 : 32, xr = x0 - (small ? 11 : 20);

    // Source
    const za = cx + (small ? 6 : 26), zb = xr - (small ? 2 : 8), off = t <= 0;
    stroke(g, INK.wire, 2, [[cx, yc - 16], [cx, top], [za, off ? top - 11 : top]]);
    stroke(g, INK.wire, 2, [[zb, top], [xr, top], [xr, yc], [x0, yc]]);
    stroke(g, INK.wire, 2, [[cx, yc + 16], [cx, foot], [xr, foot], [xr, yc + half], [x0, yc + half]]);
    if (s.Rg) stroke(g, INK.white, 2.4, zigzag(za, top, zb, top, 7)); else stroke(g, INK.wire, 2, [[za, top], [zb, top]]);
    if (s.sine) {
      g.strokeStyle = INK.white; g.lineWidth = 2; g.beginPath(); g.arc(cx, yc, 15, 0, 7); g.stroke();
      curve(g, INK.white, 2, -8, 8, 1, q => [cx + q, yc - 5 * Math.sin(q / 8 * Math.PI)]);
    } else {
      stroke(g, INK.wire, 2, [[cx, yc - 16], [cx, yc - 5]]); stroke(g, INK.wire, 2, [[cx, yc + 5], [cx, yc + 16]]);
      stroke(g, INK.white, 2.4, [[cx - 13, yc - 5], [cx + 13, yc - 5]]); stroke(g, INK.white, 5, [[cx - 7, yc + 5], [cx + 7, yc + 5]]);
    }
    say(g, small ? '{R_g}' : `{R_g} = ${s.Rg} Ω`, (za + zb) / 2 - (small ? 0 : 4), top - (small ? 16 : 13), { align: 'center' });
    if (!small) say(g, '{V_g} = 5 V', cx + 22, yc + 5);

    // Cable, filled with the voltage it has now
    g.fillStyle = INK.plastic; g.fillRect(x0, yc - half, x1 - x0, 2 * half);
    const cw = (x1 - x0) / N;
    strip.width = N + 1; shade(strip, 1, () => t, 205); g.drawImage(strip, x0, yc - half, x1 - x0, 2 * half);
    g.fillStyle = INK.shield; g.fillRect(x0, yc - half - 3, x1 - x0, 6); g.fillRect(x0, yc + half - 3, x1 - x0, 6);
    g.fillStyle = INK.copper; g.fillRect(x0, yc - 4, x1 - x0, 8);
    // Current: green dots, moved by the charge that has really passed. A dot sits wherever (x − shift)/gap is a whole number.
    const gap = 27, scale = 4e10;
    for (const [y, sign] of [[yc, 1], [yc - half, -1], [yc + half, -1]]) {
      let last = null;
      for (let k = 0; k <= N; k++) {
        const x = X(k), f = (x - x0 - sign * scale * cable.charge(k, t)) / gap;
        if (last !== null && Math.floor(f) !== Math.floor(last)) { const q = (Math.ceil(last) - last) / (f - last); dot(g, x - cw * (1 - Math.min(1, Math.max(0, q))), y, 2.7, INK.current); }
        last = f;
      }
    }
    say(g, `{Z_0} = ${s.Z0} Ω`, (x0 + x1) / 2, yc - half - 12, { align: 'center' });

    // Load
    const xl = x1 + (small ? 20 : 34), a = x1 + (small ? 8 : 13);
    if (s.RL === Infinity) {
      stroke(g, INK.wire, 2, [[x1, yc], [a, yc]]); stroke(g, INK.wire, 2, [[x1, yc + half], [a, yc + half]]);
      for (const y of [yc, yc + half]) { dot(g, a + 3, y, 4, INK.white); dot(g, a + 3, y, 2, '#191a1d'); }
      say(g, small ? 'open' : 'open end', small ? w - 2 : x1 + 6, yc - half - 12, { align: small ? 'right' : 'left' });
    } else {
      stroke(g, INK.wire, 2, [[x1, yc], [a, yc], [a, yc - 28], [xl, yc - 28], [xl, yc - 22]]);
      stroke(g, INK.wire, 2, [[xl, yc + 22], [xl, yc + 32], [a, yc + 32], [a, yc + half], [x1, yc + half]]);
      s.RL ? stroke(g, INK.white, 2.4, zigzag(xl, yc - 22, xl, yc + 22, 7)) : stroke(g, INK.white, 6, [[xl, yc - 22], [xl, yc + 22]]);
      say(g, small ? '{R_L}' : s.RL ? `{R_L} = ${s.RL} Ω` : 'short circuit', small ? xl : w - 2, yc - half - 18, { align: small ? 'center' : 'right' });
    }

    // Voltage against place
    const fine = s.sine ? 1 : 0.1;
    const y0 = 132, y1 = h - 26, Y = v => y1 - (v - low) / (limit - low) * (y1 - y0);
    axis(g, x0, x1, Y, small);
    const dz = s.length > 2.6 ? 1 : 0.5;
    for (let z = 0; z <= s.length + 1e-9; z += dz) say(g, plain(z), X(z / s.length * N), h - 6, { color: INK.soft, size: 14, weight: 500, align: 'center' });
    say(g, small ? '{z}' : '{z} (m)', x1 + (small ? 14 : 20), h - 6, { color: INK.soft, size: 14, weight: 500 });
    if (env) {
      g.fillStyle = 'rgba(244,244,244,.09)'; g.beginPath();
      for (let k = 0; k <= N; k++) g.lineTo(X(k), Y(env.top[k]));
      for (let k = N; k >= 0; k--) g.lineTo(X(k), Y(-env.top[k]));
      g.fill();
    }
    if (show.steady && p.settles) {
      const dash = [7, 6], col = 'rgba(244,244,244,.72)';
      if (s.sine) for (const q of [1, -1]) curve(g, col, 1.8, 0, N, 1, k => [X(k), Y(q * E.steadyPeak(p, cable, k))], dash);
      else stroke(g, col, 1.8, [[x0, Y(p.V)], [x1, Y(p.V)]], dash);
    }
    if (show.echo && Math.abs(p.GL) > 1e-9) curve(g, INK.echo, 2.2, 0, N, fine, k => [X(k), Y(cable.echo(k, t))]);
    if (show.fwd) curve(g, INK.fwd, 2.2, 0, N, fine, k => [X(k), Y(cable.forward(k, t))]);
    curve(g, INK.white, 3.2, 0, N, fine, k => [X(k), Y(cable.v(k, t))]);

    // The highest and the lowest place that the lab finds
    if (env && t > N + P / 2) {
      const { hi, lo } = extremes(env.peak);
      if (env.peak[hi] > 1.04 * env.peak[lo]) for (const [k, name] of [[hi, 'highest'], [lo, 'lowest']]) {
        const x = X(k), y = Y(env.top[k]), v = unit.V(env.peak[k] < 1e-4 * env.peak[hi] ? 0 : env.peak[k]);
        dot(g, x, y, 4, INK.white);
        const right = x > x1 - 60, left = x < x0 + 60;
        say(g, small ? v : name + ' ' + v, right ? x1 - 9 : left ? x0 + 4 : x, y - 9, { size: 14, align: right ? 'right' : left ? 'left' : 'center', halo: 'rgba(25,26,29,.8)' });
      }
    }
    // Probe
    const kp = probe * N;
    stroke(g, INK.orange, 1.5, [[X(kp), yc + half + 6], [X(kp), y1]], [3, 4]);
    dot(g, X(kp), Y(cable.v(kp, t)), 6, INK.orange); dot(g, X(kp), Y(cable.v(kp, t)), 3, '#191a1d');
  }
  // The highest and the lowest peak voltage. Several places can share it, so look from the load towards the source
  // for the first maximum (minimum) that comes within 1% of the highest (lowest).
  const extremes = peak => {
    const max = Math.max(...peak), min = Math.min(...peak);
    const turns = (k, sign) => sign * (peak[k] - (peak[k - 1] ?? -sign * Infinity)) >= 0 && sign * (peak[k] - (peak[k + 1] ?? -sign * Infinity)) >= 0;
    let hi = N, lo = N;
    while (hi > 0 && !(peak[hi] >= 0.99 * max && turns(hi, 1))) hi--;
    while (lo > 0 && !(peak[lo] <= min + 0.01 * max && turns(lo, -1))) lo--;
    return { hi, lo, max: peak[hi], min: peak[lo] };
  };

  // ---------- Voltage at the probe against time
  let scopeMap = null;
  function drawScope() {
    const c = sheet('scope'); if (!c) return;
    const { g, w, h, small } = c, [x0, x1] = edges(w), from = Math.max(0, t - span), X = m => x0 + (x1 - x0) * (m - from) / span;
    const y0 = 26, y1 = h - 26, Y = v => y1 - (v - low) / (limit - low) * (y1 - y0), kp = probe * N;
    scopeMap = { x0, x1, from };
    axis(g, x0, x1, Y, small);
    const every = [1, 2, 4, 5, 10, 20].find(q => span / N / q * (small ? 40 : 48) < x1 - x0) || 40;
    for (let q = Math.ceil(from / N / every) * every; q * N <= from + span + 1e-6; q += every) {
      const x = X(q * N); stroke(g, INK.rule, 1, [[x, y1], [x, y1 + 5]]);
      say(g, q === 0 ? '0' : q === 1 ? '{T}' : q + '{T}', x, h - 6, { color: INK.soft, size: 14, weight: 500, align: 'center' });
    }
    say(g, '{t}', x1 + 27, h - 6, { color: INK.soft, size: 14 });
    if (p.settles) {
      const round = E.trips(p.x, 0.02), border = Math.abs(p.GL) < 1e-9 ? kp : 2 * round * N - kp, x = X(border);
      if (x > x0 + 2 && x < x1) stroke(g, INK.orange, 1.2, [[x, y0 - 16], [x, y1]], [4, 4]);
      if (x > x0 + 74) say(g, 'transient', (x0 + Math.min(x, x1)) / 2, 14, { color: INK.orange, align: 'center' });
      if (x < x1 - 90) { const mid = (Math.max(x, x0) + x1) / 2; say(g, x < x1 - 200 ? 'steady state, within 2%' : 'steady state', mid, 14, { align: 'center' }); }
      if (show.steady) curve(g, 'rgba(244,244,244,.72)', 1.6, from, from + span, s.sine ? 4 : span, m => [X(m), Y(E.steady(p, cable, kp, m))], [6, 5]);
    } else say(g, 'transient, for ever', (x0 + x1) / 2, 14, { color: INK.orange, align: 'center' });
    const step = Math.max(1, Math.floor(span / (2 * (x1 - x0))));
    if (show.rest && s.sine && p.settles) curve(g, INK.orange, 1.8, from, t, step, m => [X(m), Y(cable.v(kp, m) - E.steady(p, cable, kp, m))]);
    curve(g, INK.white, 2.6, from, t, step, m => [X(m), Y(cable.v(kp, m))]);
    dot(g, X(t), Y(cable.v(kp, t)), 5, INK.white);
  }

  // ---------- Bounce diagram, over the voltage in place and time
  const TRIPS = 6, ROWS = 288;
  const paintMap = () => { map.width = N + 1; map.height = ROWS; shade(map, ROWS, r => (r + 0.5) / ROWS * TRIPS * N, 150); };
  function drawBounce() {
    const c = sheet('bounce'); if (!c) return;
    const { g, w, h, small } = c, [x0, x1] = edges(w), y0 = 34, y1 = h - 14, one = (y1 - y0) / TRIPS, now = t / N, end = Math.min(TRIPS, now), Y = q => y0 + one * q;
    if (end > 0) g.drawImage(map, 0, 0, N + 1, ROWS * end / TRIPS, x0, y0, x1 - x0, one * end);
    stroke(g, INK.wire, 2, [[x0, y1], [x0, y0], [x1, y0], [x1, y1]]);
    for (let q = 0; q <= TRIPS; q++) {
      const right = q % 2, x = right ? x1 : x0;
      stroke(g, INK.wire, 2, [[x - 5, Y(q)], [x + 5, Y(q)]]);
      say(g, q === 0 ? '0' : q === 1 ? '{T}' : q + '{T}', x + (right ? 12 : -12), Y(q) + 5, { color: INK.soft, align: right ? 'left' : 'right' });
    }
    say(g, `{Γ_g} = ${unit.none(p.Gg)}`, small ? 2 : x0 + 4, 20, { color: INK.echo, align: small ? 'left' : 'right' });
    say(g, `{Γ_L} = ${unit.none(p.GL)}`, small ? w - 2 : x1 - 4, 20, { color: INK.echo, align: small ? 'right' : 'left' });
    const kp = x0 + (x1 - x0) * probe;
    stroke(g, INK.orange, 1.5, [[kp, y0], [kp, y1]], [3, 4]);
    const list = E.waves(p, TRIPS);
    for (let m = 0; m < TRIPS; m++) {
      if (Math.abs(list[m]) < 1e-9) break;
      const part = Math.min(1, now - m); if (part <= 0) break;
      const out = m % 2 === 0, color = out ? INK.fwd : INK.echo, a = out ? x0 : x1, b = out ? x1 : x0, tip = [a + (b - a) * part, Y(m + part)];
      stroke(g, '#191a1d', 6, [[a, Y(m)], tip]); stroke(g, color, 3, [[a, Y(m)], tip]);
      if (part > 0.3) { // arrowhead on the way
        const x = a + (b - a) * 0.27, y = Y(m + 0.27), ang = Math.atan2(one, b - a);
        g.save(); g.translate(x, y); g.rotate(ang); g.fillStyle = color; g.beginPath(); g.moveTo(9, 0); g.lineTo(-6, -6.5); g.lineTo(-6, 6.5); g.fill(); g.restore();
      }
      if (part > 0.6) say(g, neat(String(Number(list[m].toPrecision(3)))) + ' V', a + (b - a) * 0.56, Y(m + 0.56) - 7, { color: out ? '#c4b0fa' : INK.echo, align: 'center', weight: 750, halo: 'rgba(25,26,29,.72)' });
    }
    if (now < TRIPS) { stroke(g, INK.white, 1.5, [[x0, Y(now)], [x1, Y(now)]]); say(g, 'now', now % 2 < 0.35 || now % 2 > 1.65 ? x1 + 12 : x0 - 12, Y(now) + 5, { align: now % 2 < 0.35 || now % 2 > 1.65 ? 'left' : 'right' }); }
  }

  // ---------- Echo by echo: the table beside the bounce diagram
  let rowsAt = [];
  function writeSum() {
    const head = a => `<thead><tr>${a.map(x => `<th scope="col">${x}</th>`).join('')}</tr></thead>`;
    const row = (a, cls = '') => `<tr class="${cls}">${a.map(x => `<td>${x}</td>`).join('')}</tr>`;
    const T = n => n === 1 ? 'T' : n + 'T', v = x => unit.V(Math.abs(x) < 1e-9 ? 0 : x);
    const matched = Math.abs(p.GL) < 1e-9 ? 'The load is matched, so no echo comes back. The first wave is also the last.'
      : Math.abs(p.Gg) < 1e-9 ? 'The source is matched, so it takes in the first echo, and sends out nothing new.'
      : !p.settles ? 'No echo is ever smaller than the one before it, so this never settles.' : '';
    const share = plain(Math.abs(p.x), 3);
    $('arrows').style.display = p.settles ? '' : 'none';
    let html;
    if (s.sine) {
      $('sum-title').textContent = 'The forward waves, added up';
      const angle = Math.round(Math.atan2(...E.turn(p.x, -2 * p.bl).reverse()) * 180 / Math.PI);
      const way = !angle ? 'points the same way' : Math.abs(angle) === 180 ? 'points the opposite way' : `is turned by ${neat(angle + '°')}`;
      $('sum-text').textContent = matched || `After each round trip, one more forward wave leaves the source. It has ${share} times the height of the last one, and ${way}. Tip to tail, the arrows end at the steady state.`;
      const q = E.turn(p.x, -2 * p.bl); let sum = [0, 0], a = [p.V1, 0]; rowsAt = [];
      html = head(['Leaves at', 'New wave', 'Turned by', 'All together']);
      for (let m = 0; m < 5; m++) {
        const size = Math.hypot(...a); if (size < 1e-9) break;
        sum = [sum[0] + a[0], sum[1] + a[1]]; rowsAt.push(2 * m * N);
        let deg = Math.round(Math.atan2(a[1], a[0]) * 180 / Math.PI); if (deg === -180) deg = 180;
        html += row([m ? T(2 * m) : '0', `<span class="f">${v(size)}</span>`, neat(deg + '°'), v(Math.hypot(...sum))]);
        a = E.mul(a, q);
      }
      html += row(['in the end', '', '', p.settles ? v(p.V0) : 'never settles'], 'end');
      const list = []; a = [p.V1, 0];
      while (list.length < 9 && Math.hypot(...a) > 0.012 * p.V1) { list.push([a, INK.fwd]); a = E.mul(a, q); }
      if (p.settles) drawArrows(list, p.first, unit.V(p.V0));
    } else {
      $('sum-title').textContent = 'At the load, echo by echo';
      $('sum-text').textContent = matched || `Each arrival adds one wave and its echo. A round trip leaves ${share} of what was still missing, so the steps close in on the steady state.`;
      const list = E.waves(p, 10); let sum = 0; rowsAt = [];
      html = head(['Arrives at', 'Forward wave', 'Its echo', 'Load voltage']);
      for (let m = 0; m < 5; m++) {
        if (Math.abs(list[2 * m]) < 1e-9) break;
        sum += list[2 * m] + list[2 * m + 1]; rowsAt.push((2 * m + 1) * N);
        html += row([T(2 * m + 1), `<span class="f">${v(list[2 * m])}</span>`, `<span class="e">${v(list[2 * m + 1])}</span>`, v(sum)]);
      }
      html += row(['in the end', '', '', p.settles ? v(p.V) : 'never settles'], 'end');
      if (p.settles) drawArrows(list.filter(x => Math.abs(x) > 0.012 * p.V1).map((x, m) => [[x, 0], m % 2 ? INK.echo : INK.fwd]), [p.V, 0], v(p.V));
    }
    $('sum').innerHTML = html;
  }
  // Waves as arrows, tip to tail, and their sum. If all lie along one line, they are drawn one below the other.
  function drawArrows(list, sum, name) {
    const svg = $('arrows'), w = svg.clientWidth || 420, h = 190, pts = [[0, 0]];
    for (const [a] of list) { const b = pts[pts.length - 1]; pts.push([b[0] + a[0], b[1] + a[1]]); }
    const flat = pts.every(b => Math.abs(b[1]) < 0.06 * list[0][0][0]);
    const xs = pts.map(b => b[0]), ys = pts.map(b => b[1]), lo = Math.min(...xs), hi = Math.max(...xs), dn = Math.min(...ys), up = Math.max(...ys);
    const k = Math.min((w - 30) / (hi - lo), flat ? 1e9 : (h - 50) / (up - dn)), ox = (w - k * (hi - lo)) / 2 - k * lo, oy = flat ? 46 : 32 + k * up, down = 20;
    const X = b => ox + k * b[0], Y = (b, m = 0) => oy + (flat ? m * down : -k * b[1]);
    const line = (x0, y0, x1, y1, color, width, dash) => {
      const len = Math.hypot(x1 - x0, y1 - y0); if (len < 0.5) return `<circle cx="${x0}" cy="${y0}" r="4" fill="${color}"/>`;
      const size = Math.min(11, len * 0.6), ux = (x1 - x0) / len, uy = (y1 - y0) / len, bx = x1 - ux * size, by = y1 - uy * size;
      return `<path d="M${x0} ${y0}L${bx} ${by}" stroke="${color}" stroke-width="${width}" fill="none" ${dash ? 'stroke-dasharray="7 5"' : ''}/><path d="M${x1} ${y1}L${bx - uy * size * 0.5} ${by + ux * size * 0.5}L${bx + uy * size * 0.5} ${by - ux * size * 0.5}Z" fill="${color}"/>`;
    };
    const last = flat ? Math.min(list.length, Math.floor((h - oy - 4) / down) + 1) : list.length;
    const high = flat ? oy + last * down : h;
    let out = '';
    for (let m = 0; m < last; m++) out += line(X(pts[m]), Y(pts[m], m), X(pts[m + 1]), Y(pts[m + 1], m), list[m][1], 3.5) + `<circle cx="${X(pts[m])}" cy="${Y(pts[m], m)}" r="3" fill="${INK.soft}"/>`;
    const top = oy - 20, from = X([0, 0]), to = X(sum);
    out += line(from, flat ? top : Y([0, 0]), to, flat ? top : Y(sum), INK.white, 2, true);
    out += `<text x="${flat ? Math.min(w - 80, Math.max(80, (from + to) / 2)) : w / 2}" y="15" fill="${INK.white}" text-anchor="middle" font-size="15" font-weight="700">all together, ${name}</text>`;
    svg.setAttribute('viewBox', `0 0 ${w} ${high}`); svg.style.height = high + 'px'; svg.innerHTML = out;
  }

  // ---------- The equations, with their numbers and the lab's readings
  const tex = (el, code) => { try { katex.render('\\displaystyle ' + code, el, { throwOnError: false }); } catch { el.textContent = code; } };
  // An equation comes in parts, first with symbols and then with numbers, so that it can wrap between them.
  const parts = (el, list) => { el.textContent = ''; for (const code of [list].flat()) { const span = document.createElement('span'); tex(span, code); el.append(span); } };
  const f_ = a => `\\textcolor{#6a3cc0}{${a}}`, e_ = a => `\\textcolor{#b02e8c}{${a}}`;
  const n_ = (v, d = 3) => plain(v, d), par = v => v < 0 ? `(${n_(v)})` : n_(v);
  let lines = [];

  // One line: the equation as TeX, its value, how to write it, and a function that reads the same thing from the lab.
  const V1p = f_('V_1^+'), V0p = f_('|V_0^+|'), G_L = e_('\\Gamma_L'), G_g = e_('\\Gamma_g'), aG = e_('|\\Gamma_L|');
  function equations() {
    const { Rg, Z0, RL, sine } = s, open = RL === Infinity, g = Math.abs(p.GL), q = sine ? P / 4 : 0; // q: first crest of the sine wave
    const seen = (when, f) => () => t < when ? { wait: 'not yet' } : f();
    const first = { name: 'The first wave', num: '9.1', tag: 'transient', lines: [{
      tex: [`${V1p}=\\frac{V_gZ_0}{R_g+Z_0}`, `=\\frac{5\\times${n_(Z0)}}{${n_(Rg)}+${n_(Z0)}}`], value: p.V1, unit: 'V',
      how: sine ? 'at the source, the first crest' : 'at the source end, until 2T', read: seen(q, () => cable.out[q]) }] };
    const mirrors = { name: 'A mirror at each end', num: '9.2', tag: 'any moment', lines: [
      { tex: [`${G_L}=\\frac{R_L-Z_0}{R_L+Z_0}`, open ? '\\to1' : `=\\frac{${n_(RL)}-${n_(Z0)}}{${n_(RL)}+${n_(Z0)}}`], value: p.GL, unit: 'none', scale: 1,
        how: 'the first echo ÷ the first wave', read: seen(N + q, () => cable.back[N + q] / cable.out[q]) },
      { tex: [`${G_g}=\\frac{R_g-Z_0}{R_g+Z_0}`, `=\\frac{${n_(Rg)}-${n_(Z0)}}{${n_(Rg)}+${n_(Z0)}}`], value: p.Gg, unit: 'none', scale: 1,
        how: 'what the source sends back ÷ that echo', read: seen(2 * N + q, () => Math.abs(cable.back[N + q]) < 1e-9 ? { wait: 'no echo' }
          : (cable.out[2 * N + q] - cable.out[q] * (sine ? Math.sin(W * (2 * N + q)) : 1)) / cable.back[N + q]) }] };

    if (!sine) {
      const gone = open ? '\\to V_g' : `=\\frac{5\\times${n_(RL)}}{${n_(Rg)}+${n_(RL)}}`;
      const count = () => Math.max(0, Math.floor((t / N + 1) / 2 + 1e-9));
      return [first, mirrors,
        { name: 'Where it settles', num: '9.3', tag: 'steady state', star: true, steady: true, lines: [
          { tex: [`V_\\infty=${V1p}\\,\\frac{1+${G_L}}{1-${G_L}${G_g}}`, `=${f_(round3(p.V1))}\\,\\frac{1+${e_(par(p.GL))}}{1-${e_(par(p.x))}}`], value: p.V, unit: 'V', scale: p.V || p.V1,
            how: 'at the load, now', read: () => cable.v(N, t) },
          { tex: ['V_\\infty=\\frac{V_gR_L}{R_g+R_L}', gone], value: p.V, unit: 'V', scale: p.V || p.V1, how: 'at the source end, now', read: () => cable.v(0, t) }] },
        { name: 'The current, in the end', num: '', tag: 'steady state', steady: true, lines: [
          { tex: ['I_\\infty=\\frac{V_g}{R_g+R_L}', open ? '\\to0' : `=\\frac{5}{${n_(Rg)}+${n_(RL)}}`], value: p.I, unit: 'mA', scale: p.I || p.V1 / Z0, how: 'from the source, now', read: () => cable.i(0, t) }] },
        { name: 'What is still missing', num: 'lecture 9', tag: 'transient', lines: [
          { live: () => `|${G_L}${G_g}|^{n}=${n_(Math.abs(p.x))}^{${count()}}`, value: () => Math.abs(p.x) ** count(), unit: 'percent', scale: 1,
            how: () => `at the load, after ${count()} arrival${count() === 1 ? '' : 's'}`, read: () => RL ? Math.abs(cable.v(N, t) - p.V) / p.V : Rg ? Math.abs(cable.i(N, t) - p.I) / p.I : { wait: 'no end' } }] }];
    }

    const deg = Math.round(p.bl * 180 / Math.PI), ZL = open ? null : n_(RL);
    let zin;
    if (open) zin = ['Z_{\\rm in}=-jZ_0\\cot\\beta l', `=-j${n_(Z0)}\\cot${deg}^\\circ`];
    else if (RL === 0) zin = ['Z_{\\rm in}=jZ_0\\tan\\beta l', `=j${n_(Z0)}\\tan${deg}^\\circ`];
    else zin = ['Z_{\\rm in}=Z_0\\,\\frac{R_L+jZ_0\\tan\\beta l}{Z_0+jR_L\\tan\\beta l}', p.quarter
      ? `\\to\\frac{Z_0^2}{R_L}=\\frac{${n_(Z0)}^2}{${ZL}}\\ \\text{as }\\tan${deg}^\\circ\\to\\infty`
      : `=${n_(Z0)}\\,\\frac{${ZL}+j${n_(Z0)}\\tan${deg}^\\circ}{${n_(Z0)}+j${ZL}\\tan${deg}^\\circ}`];
    const theta = p.GL < 0 ? '\\pi' : '0';
    return [first, mirrors,
      { name: 'Standing-wave ratio', num: '5.4', tag: 'steady state', star: true, steady: true, lines: [
        { tex: [`S=\\frac{1+${aG}}{1-${aG}}`, `=\\frac{1+${e_(n_(g))}}{1-${e_(n_(g))}}`], value: p.S, unit: 'ratio',
          how: r => r.min < 1e-4 * r.max ? `highest ÷ lowest peak: ${unit.V(r.max)} ÷ 0` : `highest ÷ lowest peak: ${unit.V(r.max)} ÷ ${unit.V(r.min)}`,
          read: r => r.max < 1e-9 ? { wait: 'not yet' } : r.min < 1e-4 * r.max ? Infinity : r.max / r.min }] },
      { name: 'All the forward waves together', num: 'lecture 9', tag: 'steady state', steady: true, lines: [
        { tex: [`${V0p}=\\frac{${V1p}}{\\left|1-${G_L}${G_g}\\,e^{-j2\\beta l}\\right|}`, `=\\frac{${f_(round3(p.V1))}}{\\left|1-${e_(par(p.GL))}${e_(p.Gg < 0 ? par(p.Gg) : `(${n_(p.Gg)})`)}\\,e^{-j${2 * deg}^\\circ}\\right|}`],
          value: p.V0, unit: 'V', how: 'peak of the forward wave', read: r => r.forward }] },
      { name: 'Highest and lowest voltage', num: '5.3', tag: 'steady state', steady: true, lines: [
        { tex: [`|\\tilde V|_{\\max}=${V0p}(1+${aG})`, `=${f_(round3(p.V0))}\\times${n_(1 + g)}`], value: p.max, unit: 'V', how: 'highest peak along the cable', read: r => r.max },
        { tex: [`|\\tilde V|_{\\min}=${V0p}(1-${aG})`, `=${f_(round3(p.V0))}\\times${n_(1 - g)}`], value: p.min, unit: 'V', scale: p.max, how: 'lowest peak along the cable', read: r => r.min }] },
      { name: 'First maximum, from the load', num: '5.5', tag: 'steady state', steady: true, lines: [
        g < 1e-9 ? { tex: `${aG}=0:\\ \\text{no maximum}`, value: 0, unit: 'none', text: 'none', how: 'the same peak at every place', read: r => ({ wait: r.max < 1.002 * r.min ? 'none' : 'not yet', ok: r.max < 1.002 * r.min }) }
          : { tex: ['d_{\\max}=\\frac{\\theta_r\\lambda}{4\\pi}', `=\\frac{${e_(theta)}\\times2\\,{\\rm m}}{4\\pi}`], value: p.dmax, unit: 'm', scale: 5, how: 'highest peak nearest to the load', read: r => t < N + P ? { wait: 'not yet' } : (N - r.hi) * E.DZ }] },
      { name: 'What the source sees', num: open || RL === 0 ? '6.3' : p.quarter ? '6.2, 6.4' : '6.2', tag: 'steady state', steady: true, lines: [
        { tex: zin, value: p.Zin, unit: 'ohms', how: 'voltage ÷ current at the source end', read: r => r.source.z || [Infinity, 0] }] },
      { name: 'Power to the load', num: '6.5', tag: 'steady state', steady: true, lines: [
        { tex: [`P_{\\rm av}=\\frac{${V0p}^2}{2Z_0}\\left(1-${aG}^2\\right)`, `=\\frac{${f_(round3(p.V0))}^2}{2\\times${n_(Z0)}}\\left(1-${e_(n_(g))}^2\\right)`],
          value: p.power, unit: 'mW', scale: Math.max(p.power, p.V0 ** 2 / (200 * Z0)), how: 'voltage × current at the load, average', read: r => r.load.power }] }];
  }

  const put = (el, value) => { if (el.textContent !== value) el.textContent = value; };
  const write = (line, v) => line.text || (line.unit === 'ohms' ? ohms(v) : unit[line.unit](v));
  function writeEquations() {
    const list = $('equations'); list.textContent = ''; lines = [];
    for (const eq of equations()) {
      const li = document.createElement('li'); if (eq.star) li.className = 'star';
      li.innerHTML = `<h3>${eq.name}${eq.star ? ' ★' : ''} ${eq.num ? `<small>(${eq.num})</small>` : ''}<em class="${{ transient: 'trans', 'any moment': 'any' }[eq.tag] || ''}">${eq.tag}</em></h3>`;
      for (const line of eq.lines) {
        const box = document.createElement('div'); box.className = 'ln';
        box.innerHTML = '<div class="tex"></div><output class="res"></output><div class="how"></div><output class="chip"></output>';
        [line.eTex, line.eRes, line.eHow, line.eChip] = box.children;
        line.steady = eq.steady;
        if (line.tex) parts(line.eTex, line.tex);
        put(line.eRes, eq.steady && !p.settles ? 'none' : line.live ? '' : write(line, line.value));
        li.append(box); lines.push(line);
      }
      list.append(li);
    }
    fit();
    const foot = $('eq-foot'); foot.textContent = '';
    if (s.sine) foot.textContent = '★ the one to remember. A tick means that the lab and the equation agree within 0.2%. (5.4) is equation 4 of lecture 5, as on its cheat sheet.';
    else {
      foot.append('★ the one to remember. A tick means that the lab and the equation agree within 0.2%. With a battery, every place ends up at the same voltage, so there is no standing wave. The standing-wave ratio and the input impedance need a sine wave.');
      const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Switch to the sine wave'; b.onclick = () => use({ sine: true }); foot.append(document.createElement('br'), b);
    }
  }

  // An equation that is too wide for its row gets the whole width, with the numbers below it.
  function fit() {
    for (const { eTex, unit, value } of lines) {
      const box = eTex.parentNode; box.classList.toggle('wide', unit === 'ohms' && value[1] !== 0);
      if (eTex.scrollWidth > eTex.clientWidth + 1) box.classList.add('wide');
    }
  }

  // Two values agree if they differ by less than 0.2%, or are the same as written.
  const close = (a, b, scale = Math.abs(a)) => a === b || Math.abs(a - b) <= 0.002 * scale;
  const zero = a => a === 0 || Array.isArray(a) && Math.hypot(...a) < 1e-9 * s.Z0;
  const closeZ = (a, b) => a.every((v, j) => close(v, b[j], zero(a) ? s.Z0 : Math.hypot(...a)));
  function readLab(env) {
    const r = {};
    if (s.sine) {
      Object.assign(r, extremes(env.peak)); r.source = cable.meter(0, t); r.load = cable.meter(N, t);
      let sum = 0; const n = Math.floor(t); for (let m = Math.max(0, n - P + 1); m <= n; m++) sum += cable.out[m] ** 2;
      r.forward = Math.sqrt(2 * sum / P);
    }
    let all = true, wider = false;
    for (const line of lines) {
      if (line.live) { const code = line.live(); if (code !== line.code) { line.code = code; tex(line.eTex, code); put(line.eRes, p.settles ? write(line, line.value()) : '100%'); } }
      const how = typeof line.how === 'function' ? line.how(r) : line.how, target = typeof line.value === 'function' ? line.value() : line.value;
      let got = line.read(r), ok, said;
      if (got && got.wait) { said = got.wait; ok = !!got.ok; }
      else {
        said = write(line, got);
        ok = line.unit === 'ohms' ? said === ohms(target) || closeZ(target, got) : close(target, got, line.scale) || said === write(line, target);
      }
      if (ok && zero(target)) said = write(line, target);   // zero, within the same 0.2%
      if (line.steady && !p.settles) ok = false;
      if (line.steady && !ok) all = false;
      put(line.eHow, how); put(line.eChip, said);
      if (said.length > (line.room || 0)) { line.room = said.length; wider = true; }
      const cls = 'chip' + (got && got.wait && !got.ok ? ' none' : ok ? ' ok' : ''); if (line.eChip.className !== cls) line.eChip.className = cls;
    }
    if (wider) fit();
    const html = !p.settles ? '<b>No steady state.</b> Neither end has any resistance to use up energy, so the echoes never get smaller. The steady-state equations don’t apply.'
      : all ? '<b>Steady state.</b> Every reading in the dark boxes agrees with its equation.'
      : t <= 0 ? '<b>Switched off.</b> The equations already say where it will end. The dark boxes are the lab’s own readings.'
      : settled > longest ? `<b>Transient.</b> With so little resistance, the echoes need about ${Math.round(E.trips(p.x, 0.02)).toLocaleString('en')} round trips to come within 2% of the steady state, which is longer than this lab runs.`
      : '<b>Transient.</b> The echoes are still adding up, so the lab’s readings, in the dark boxes, haven’t reached the steady state yet.';
    if ($('verdict').dataset.is !== html) { $('verdict').dataset.is = html; $('verdict').innerHTML = html; }
    const rows = $('sum').tBodies.length ? [...$('sum').querySelectorAll('tr:not(.end)')].filter(x => x.cells[0].tagName === 'TD') : [];
    const now = rowsAt.filter(m => m <= t).length - 1;
    rows.forEach((row, j) => { row.className = j > now ? 'later' : j === now && t < settled ? 'now' : ''; });
  }

  // ---------- Clock
  let raf = 0, last = 0, lastRead = -1e9, visible = true, stale = true;
  const paint = (now = performance.now()) => {
    cable.run(t);
    const env = s.sine ? cable.envelope(t) : null;
    drawCable(env); drawScope(); drawBounce();
    if (stale || now - lastRead > 120) { readLab(env); lastRead = now; stale = false; }
    const bar = $('time'); bar.value = Math.min(1000, 1000 * t / span); fill(bar);
    const trip = t / N;
    $('time-out').textContent = `${(t * DT * 1e9).toFixed(1)} ns = ${trip < 100 ? trip.toFixed(1) : Math.round(trip)}T`;
    bar.setAttribute('aria-valuetext', `${(t * DT * 1e9).toFixed(1)} nanoseconds`);
  };
  const frame = now => { raf = 0; if (playing) { t = Math.min(longest, t + Math.min(50, now - last) / 1000 * 100 * speed); last = now; } paint(now); if (playing) schedule(); };
  function schedule() { if (!raf && visible) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  const refresh = () => { stale = true; if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  function play(on) { playing = on; $('play').textContent = on ? 'Pause' : 'Play'; refresh(); }

  // ---------- Events
  for (const key of ['Rg', 'Z0', 'RL', 'length']) {
    $(key + '-r').addEventListener('input', e => { s[key] = clean[key](slide[key].from(+e.target.value)); build(); refresh(); });
    $(key).addEventListener('change', e => { const v = parse(key, e.target.value); if (v !== null) s[key] = v; e.target.value = text(key, s[key]); build(); refresh(); });
    $(key).addEventListener('focus', e => e.target.select());
  }
  for (const id of ['sine', 'battery']) $(id).addEventListener('change', () => use({ sine: id === 'sine' }));
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.set) { use(JSON.parse(b.dataset.set)); if (b.closest('.tries')) $('lab').scrollIntoView(); }
    if (b.dataset.key) { show[b.dataset.key] = !show[b.dataset.key]; b.setAttribute('aria-pressed', show[b.dataset.key]); refresh(); }
  });
  $('play').addEventListener('click', () => play(!playing));
  $('again').addEventListener('click', () => { t = 0; play(true); });
  $('skip').addEventListener('click', () => { t = Math.min(settled, longest); refresh(); });
  $('time').addEventListener('input', e => { t = e.target.value / 1000 * span; if (playing) play(false); else refresh(); });
  $('speed').addEventListener('change', e => { speed = +e.target.value; });
  $('probe').addEventListener('input', e => { probe = +e.target.value; refresh(); });
  // Drag on the cable to move the probe, and on the time trace to move the clock.
  const drag = (id, act) => {
    let on = false; const c = $(id), go = e => { const r = c.getBoundingClientRect(); act(e.clientX - r.left, r.width); };
    c.addEventListener('pointerdown', e => { on = true; c.setPointerCapture(e.pointerId); go(e); });
    c.addEventListener('pointermove', e => { if (on) go(e); });
    for (const x of ['pointerup', 'pointercancel']) c.addEventListener(x, () => { on = false; });
  };
  const toProbe = (x, w) => { const [a, b] = edges(w); probe = Math.min(1, Math.max(0, (x - a) / (b - a))); $('probe').value = probe; refresh(); };
  drag('cable', toProbe); drag('bounce', toProbe);
  drag('scope', x => { if (!scopeMap) return; const { x0, x1, from } = scopeMap; t = Math.max(0, from + Math.min(1, Math.max(0, (x - x0) / (x1 - x0))) * span); playing ? play(false) : refresh(); });

  // ---------- Start
  for (const el of document.querySelectorAll('.tex[data-tex]')) { try { katex.render(el.dataset.tex, el, { throwOnError: false }); } catch { el.textContent = el.dataset.tex; } }
  recall(); build(); t = 0.6 * N;
  if (still.matches && p.settles) { t = Math.min(settled, longest); playing = false; $('play').textContent = 'Play'; }
  const resized = new ResizeObserver(list => {
    for (const e of list) if (e.target.tagName === 'CANVAS') boxes.set(e.target, { w: e.contentRect.width, h: e.contentRect.height });
    const [a, b] = edges(boxes.get($('cable'))?.w || 800), row = $('probe-row'), w = boxes.get($('cable'))?.w || 800;
    row.style.setProperty('--left', a + 'px'); row.style.setProperty('--right', w - b + 'px');
    writeSum(); fit(); refresh();
  });
  for (const id of ['cable', 'scope', 'bounce']) resized.observe($(id));
  const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && playing) schedule(); }); seen.observe($('lab'));
  document.fonts?.ready.then(fit);
  document.fonts?.load('italic 17px KaTeX_Math').then(refresh, () => {}); document.fonts?.load('17px KaTeX_Main').then(refresh, () => {});
}
