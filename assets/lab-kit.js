// What the labs share: numbers as text, drawing on a canvas, equations with KaTeX. No physics here.
const LabKit = (() => {
  const $ = id => document.getElementById(id);
  // Colours as in the videos.
  const INK = { white: '#f4f4f4', soft: '#b9bdc6', rule: '#34363c', wire: '#aab2bd', fwd: '#9d7bf0', echo: '#ef8fd0', current: '#8fd06c', zero: '#ea6678',
    orange: '#ffb07a', section: '#5fd0b8', copper: '#c98b5a', shield: '#8f97a1', plastic: '#1d3330', plus: [174, 178, 240], minus: [226, 128, 96] };

  // ---------- Numbers as text
  const neat = s => s.replace('-', '−');
  const round3 = v => { const a = Math.abs(v); return a < 1e-7 ? '0' : v.toFixed(a >= 99.95 ? 0 : a >= 9.995 ? 1 : a >= 0.9995 ? 2 : 3); };
  const plain = (v, d = 3) => String(Number(v.toFixed(d)));      // no zeros at the end: 0.5, 12.5
  const digits = v => { const a = Math.abs(v); return a >= 99.95 && a < 1000 ? plain(v, 1) : round3(v); };   // as set by hand: 112.5 stays 112.5
  const inf = f => v => v === Infinity ? '∞' : v === -Infinity ? '−∞' : neat(f(v));
  const unit = { V: inf(v => round3(v) + ' V'), mA: inf(v => round3(v * 1e3) + ' mA'), mW: inf(v => round3(v * 1e3) + ' mW'), mW1: inf(v => plain(v * 1e3, 1) + ' mW'), ohm: inf(v => digits(v) + ' Ω'), m: inf(v => plain(v, 2) + ' m'), cm: inf(v => plain(v * 100, 1) + ' cm'),
    none: inf(v => plain(v)), ratio: inf(v => v > 1000 ? 'over 1000' : round3(v)), ns: inf(v => round3(v * 1e9) + ' ns'), percent: inf(v => plain(v * 100, 2) + '%') };
  const sum = (z, end = '') => { // 30.0 − j40.0, with a unit at the end if there is one
    const big = Math.hypot(...z);
    if (!(big < 1e5)) return '∞';
    const [r, x] = z.map(v => Math.abs(v) < 2e-3 * big || Math.abs(v) < 1e-3 ? 0 : v);
    if (!x) return neat(digits(r)) + end;
    return (r ? neat(round3(r)) + (x < 0 ? ' − j' : ' + j') : x < 0 ? '−j' : 'j') + round3(Math.abs(x)) + end;
  };
  const ohms = z => sum(z, ' Ω');
  const short = (z, end = '') => { // three digits, without zeros at the end: 0.6 − j0.8
    const big = Math.hypot(...z); if (!(big < 1e5)) return '∞';
    const [r, x] = z.map(v => Math.abs(v) < 2e-3 * big || Math.abs(v) < 1e-3 ? 0 : Number(v.toPrecision(3)));
    return (x ? (r ? neat(String(r)) + (x < 0 ? ' − j' : ' + j') : x < 0 ? '−j' : 'j') + Math.abs(x) : neat(String(r))) + end;
  };

  // Complex numbers: as size and angle, or as a sum with j. A load with its reactance is written R + jX.
  const angle = z => { const d = Number((Math.atan2(z[1], z[0]) * 180 / Math.PI).toFixed(1)); return d === -180 ? 180 : d; };
  const real = z => Math.abs(z[1]) < 1e-3 * Math.max(1, Math.abs(z[0]));
  const polar = z => real(z) ? unit.none(z[0]) : `${plain(Math.hypot(...z))} at ${neat(angle(z) + '°')}`;
  const series = (R, X, minus = '−') => X ? (R ? plain(R) + (X < 0 ? ` ${minus} j` : ' + j') : X < 0 ? minus + 'j' : 'j') + plain(Math.abs(X)) : plain(R);

  // ---------- Settings: from the place of a slider to a value, and back
  const snap = R => R < 20 ? Math.round(R * 2) / 2 : R < 200 ? Math.round(R) : Math.round(R / 5) * 5;
  const byRatio = ([a, b], steps) => { const r = Math.log(b / a); return { from: i => Math.min(b, Math.max(a, snap(a * Math.exp(r * i / steps)))), to: v => steps * Math.log(v / a) / r }; };
  const bothSigns = most => ({ from: i => Math.sign(i) * Math.min(most, snap(50 * Math.abs(i) / (200 - Math.abs(i)))) || 0, to: X => 200 * X / (Math.abs(X) + 50) });
  const evenly = { from: v => v, to: v => v };
  const number = text => parseFloat(text.trim().toLowerCase().replace(',', '.').replace('−', '-').replace(/^([+-]?)\s*j/, '$1'));    // also 86,6 and −j40

  const impedance = text => { // a load typed in one go: 30 + j40, 30-j40, 30+40j. Null if there is no sum with a j in it
    const m = text.replaceAll('−', '-').replaceAll(',', '.').replace(/[\sΩ]/g, '').toLowerCase().match(/^(\d+(?:\.\d+)?)([+-])(?:j(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)j)$/);
    return m && [+m[1], (m[2] === '-' ? -1 : 1) * (m[3] || m[4])];
  };

  // ---------- Page
  const put = (el, value) => { if (el.textContent !== value) el.textContent = value; };
  const fill = bar => {
    const at = v => 100 * (v - bar.min) / (bar.max - bar.min), a = at(+bar.value), b = bar.min < 0 ? at(0) : 0;   // filled from zero
    bar.style.setProperty('--from', Math.min(a, b) + '%'); bar.style.setProperty('--at', Math.max(a, b) + '%');
  };
  const tex = (el, code) => { try { katex.render('\\displaystyle ' + code, el, { throwOnError: false }); } catch { el.textContent = code; } };
  // An equation comes in parts, first with symbols and then with numbers, so that it can wrap between them.
  const parts = (el, list) => { el.textContent = ''; for (const code of [list].flat()) { const span = document.createElement('span'); tex(span, code); el.append(span); } };
  const f_ = a => `\\textcolor{#6a3cc0}{${a}}`, e_ = a => `\\textcolor{#b02e8c}{${a}}`;
  const n_ = (v, d = 3) => plain(v, d), par = v => v < 0 ? `(${n_(v)})` : n_(v);
  // Two values agree if they differ by less than 0.2%, or are the same as written.
  const close = (a, b, scale = Math.abs(a)) => a === b || Math.abs(a - b) <= 0.002 * scale;

  // ---------- Drawing
  const boxes = new Map();
  const sheet = id => {
    const c = $(id), b = boxes.get(c), k = Math.min(3, devicePixelRatio || 1);
    if (!b || !b.w) return null;
    if (c.width !== Math.round(b.w * k) || c.height !== Math.round(b.h * k)) { c.width = Math.round(b.w * k); c.height = Math.round(b.h * k); }
    const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, b.w, b.h); g.lineJoin = 'round'; g.lineCap = 'butt';
    return { g, w: b.w, h: b.h, small: b.w < 620 };
  };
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
      if (b) parts.push([b, `${/\d|^in$/.test(b) ? '' : 'italic '}${size * 0.8}px KaTeX_${/\d|^in$/.test(b) ? 'Main' : 'Math'},"Times New Roman",serif`, size * 0.24]);
    }
    const widths = parts.map(([a, f]) => { g.font = f; return g.measureText(a).width; }), total = widths.reduce((a, b) => a + b, 0);
    let at = align === 'right' ? x - total : align === 'center' ? x - total / 2 : x;
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    if (halo) { g.fillStyle = halo; g.beginPath(); g.roundRect(at - 4, y - size * 0.95, total + 8, size * 1.3, 4); g.fill(); }
    parts.forEach(([a, f, drop], j) => { g.font = f; g.fillStyle = color; g.fillText(a, at, y + drop); at += widths[j]; });
    return total;
  };
  const zigzag = (x0, y0, x1, y1, r) => { // a resistor between two points
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy), nx = -dy / len * r, ny = dx / len * r, out = [[x0, y0]];
    for (let j = 0; j < 6; j++) { const f = (j + 0.5) / 6, q = j % 2 ? -1 : 1; out.push([x0 + dx * f + nx * q, y0 + dy * f + ny * q]); }
    out.push([x1, y1]); return out;
  };
  const dot = (g, x, y, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  // The part of a load that has a reactance, drawn downwards from (x, from) to (x, to): a coil or a capacitor
  const reactor = (g, x, from, to, coil) => {
    if (coil) { // four turns
      const r = (to - from) / 8; g.strokeStyle = INK.white; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x, from);
      for (let j = 0; j < 4; j++) g.ellipse(x, from + r * (2 * j + 1), 8, r, 0, -Math.PI / 2, Math.PI / 2);
      g.stroke();
    } else { // two plates
      const m = (from + to) / 2;
      stroke(g, INK.wire, 2, [[x, from], [x, m - 4]]); stroke(g, INK.wire, 2, [[x, m + 4], [x, to]]);
      for (const y of [m - 4, m + 4]) stroke(g, INK.white, 3, [[x - 10, y], [x + 10, y]]);
    }
  };
  // ---------- The circuit of Labs 2 and 3: a cable from x0 to x1 around the height yc, `half` from its centre to its shield
  const edges = w => w < 620 ? [58, w - 62] : [150, w - 118];
  const arrowHead = (g, x, y, color) => { g.fillStyle = color; g.beginPath(); g.moveTo(x + 9, y); g.lineTo(x - 2, y - 5.5); g.lineTo(x - 2, y + 5.5); g.fill(); };
  const sineSource = (g, { x0, yc, half, small, on, R }) => {
    const top = yc - 32, foot = yc + 36, cx = small ? 19 : 32, xr = x0 - (small ? 11 : 20), za = cx + (small ? 6 : 26), zb = xr - (small ? 2 : 8);
    stroke(g, INK.wire, 2, [[cx, yc - 15], [cx, top], [za, on ? top : top - 11]]);
    stroke(g, INK.wire, 2, [[zb, top], [xr, top], [xr, yc], [x0, yc]]);
    stroke(g, INK.wire, 2, [[cx, yc + 15], [cx, foot], [xr, foot], [xr, yc + half], [x0, yc + half]]);
    stroke(g, INK.white, 2.4, zigzag(za, top, zb, top, 6));
    g.strokeStyle = INK.white; g.lineWidth = 2; g.beginPath(); g.arc(cx, yc, 14, 0, 7); g.stroke();
    curve(g, INK.white, 2, -8, 8, 1, q => [cx + q, yc - 5 * Math.sin(q / 8 * Math.PI)]);
    say(g, small ? '{R_g}' : `{R_g} = ${plain(R)} Ω`, (za + zb) / 2 - (small ? 0 : 4), top - (small ? 14 : 11), { align: 'center' });
    if (!small) say(g, '{V_g} = 10 V', cx + 21, yc + 5);
  };
  const loadAtEnd = (g, { x1, yc, half, small, R, X }) => { // with its values beside it
    const xl = x1 + (small ? 18 : 30), a = x1 + (small ? 8 : 13), both = X !== 0, up = yc - (both ? 32 : 28), dn = yc + (both ? 38 : 32);
    stroke(g, INK.wire, 2, [[x1, yc], [a, yc], [a, up], [xl, up], [xl, both ? yc - 28 : yc - 22]]);
    stroke(g, INK.wire, 2, [[xl, both ? yc + 33 : yc + 22], [xl, dn], [a, dn], [a, yc + half], [x1, yc + half]]);
    stroke(g, INK.white, 2.4, zigzag(xl, both ? yc - 28 : yc - 22, xl, both ? yc - 1 : yc + 22, 7));
    if (both) { stroke(g, INK.wire, 2, [[xl, yc - 1], [xl, yc + 5]]); reactor(g, xl, yc + 5, yc + 33, X > 0); }
    const tag = { size: small ? 13 : 15 }, ohm = small ? '' : ' Ω';
    say(g, plain(R) + ohm, xl + 13, both ? yc - 9 : yc + 5, tag);
    if (both) say(g, (X < 0 ? '−j' : 'j') + plain(Math.abs(X), 0) + ohm, xl + 14, yc + 25, tag);
  };
  // The Smith chart's circles, with radius R around (cx, cy)
  const smithGrid = (g, cx, cy, R) => {
    g.save(); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.clip();
    for (const r of [0.2, 0.5, 1, 2, 5]) { g.strokeStyle = r === 1 ? '#a8986a' : '#5d573f'; g.lineWidth = r === 1 ? 1.4 : 1; g.beginPath(); g.arc(cx + R * r / (1 + r), cy, R / (1 + r), 0, 7); g.stroke(); }
    for (const x of [0.5, 1, 2]) for (const q of [1, -1]) { g.strokeStyle = '#3d5b68'; g.lineWidth = 1; g.beginPath(); g.arc(cx + R, cy - q * R / x, R / x, 0, 7); g.stroke(); }
    g.restore();
    stroke(g, '#3d5b68', 1, [[cx - R, cy], [cx + R, cy]]);
    g.strokeStyle = INK.soft; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke();
  };
  // The whole Smith chart, with its numbers: circles of equal r, arcs of equal x and, with `ruler`, the wavelengths around the
  // rim, towards the generator or, with ruler = 'load', towards the load. `fine` adds more lines. Labels keep clear of the points in `busy`.
  const smithChart = (g, cx, cy, R, { fine, ruler, busy = [] } = {}) => {
    const gold = '#6b6446', blue = '#41647a', at = (x, y) => [cx + R * x, cy - R * y], free = ([x, y], most = 20) => busy.every(q => Math.hypot(q[0] - x, q[1] - y) > most), tag = { size: 13, weight: 600, align: 'center' };
    g.save(); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.clip();
    const circle = (r, color, width) => { g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.arc(cx + R * r / (1 + r), cy, R / (1 + r), 0, 7); g.stroke(); };
    const arc = (x, color, width) => { g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.arc(cx + R, cy - R / x, R / Math.abs(x), 0, 7); g.stroke(); };
    if (fine) { for (const r of [0.1, 0.3, 0.4, 0.6, 0.8, 1.2, 1.5, 3, 4, 10]) circle(r, '#46422f', 1); for (const x of [0.1, 0.3, 0.4, 0.6, 0.8, 1.2, 1.5, 3, 4, 10]) for (const q of [1, -1]) arc(q * x, '#2c4453', 1); }
    for (const r of [0.2, 0.5, 1, 2, 5]) circle(r, r === 1 ? '#a8986a' : gold, r === 1 ? 1.5 : 1.1);
    for (const x of [0.2, 0.5, 1, 2, 5]) for (const q of [1, -1]) arc(q * x, blue, 1.1);
    g.restore();
    stroke(g, blue, 1.1, [at(-1, 0), at(1, 0)]);
    g.strokeStyle = INK.soft; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke();
    for (const r of [0.2, 0.5, 1, 2, 5]) { const [x, y] = at((r - 1) / (r + 1), 0); if (free([x + 9, y + 9])) say(g, String(r), x + 4, y + 15, { ...tag, align: 'left', color: '#c9b36a', halo: 'rgba(25,26,29,.7)' }); }
    for (const x of [0.2, 0.5, 1, 2, 5]) for (const q of [1, -1]) { const a = Math.PI - 2 * Math.atan(x), k = 1 - 17 / R, X = cx + R * k * Math.cos(a), Y = cy - q * R * k * Math.sin(a) + 5; if (free([X, Y - 4])) say(g, (q < 0 ? '−j' : 'j') + x, X, Y, { ...tag, color: '#7fb4d6', halo: 'rgba(25,26,29,.7)' }); }
    if (ruler) { // 0 at the left edge, half a wavelength for one turn: clockwise towards the generator, anticlockwise towards the load
      const way = ruler === 'load' ? 1 : -1;
      const r0 = R + 12; g.strokeStyle = '#5b5f69'; g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, r0, 0, 7); g.stroke();
      for (let j = 0; j < 50; j++) { const a = Math.PI + way * 2 * Math.PI * j / 50, [c, q] = [Math.cos(a), Math.sin(a)], long = j % 5 ? 4 : 8; stroke(g, '#8b8f99', 1, [[cx + r0 * c, cy - r0 * q], [cx + (r0 + long) * c, cy - (r0 + long) * q]]); if (!(j % 5)) say(g, String(j / 100), cx + (r0 + 21) * c, cy - (r0 + 17) * q + 4, { ...tag, size: 12, weight: 500, color: INK.soft }); }
    }
  };
  // The golden circle and the blue arc that cross at the load z, and a point on the chart with its name. `p` is the place of
  // the point in units of the radius, and [x, y] on the canvas.
  const loadLines = (g, cx, cy, R, z, { width = 2.4, away = [] } = {}) => { // their numbers keep clear of the points in `away`
    if (z === null || !(Math.hypot(...z) < 60)) return; const [r, x] = z;
    g.save(); g.beginPath(); g.arc(cx, cy, R + 1, 0, 7); g.clip(); g.lineWidth = width;
    g.strokeStyle = '#f0d27a'; g.beginPath(); g.arc(cx + R * r / (1 + r), cy, R / (1 + r), 0, 7); g.stroke();
    g.strokeStyle = '#7cc4ee'; g.beginPath(); if (Math.abs(x) < 2e-3) { g.moveTo(cx - R, cy); g.lineTo(cx + R, cy); } else g.arc(cx + R, cy - R / x, R / Math.abs(x), 0, 7); g.stroke(); g.restore();
    const tag = { size: 14, weight: 800, align: 'center', halo: 'rgba(25,26,29,.9)' }, value = v => neat(String(Number(v.toPrecision(2)))), clear = (a, b, most) => away.every(q => Math.hypot(q[0] - a, q[1] - b) > most);
    if (r > 0.02 && r < 12) { const a = cx + R * (r - 1) / (r + 1), b = cy - 16; if (clear(a, b, 36)) say(g, value(r), a, b + 5, { ...tag, color: '#f0d27a' }); }
    if (Math.abs(x) > 0.05 && Math.abs(x) < 12) { const p = Math.PI - 2 * Math.atan(Math.abs(x)), a = cx + (R - 19) * Math.cos(p), b = cy - Math.sign(x) * (R - 19) * Math.sin(p); if (clear(a, b, 40)) say(g, (x < 0 ? '−j' : 'j') + value(Math.abs(x)), a, b + 5, { ...tag, color: '#7cc4ee' }); }
  };
  const chartMark = (g, p, [x, y], name, color, { r = 6.5, hollow } = {}) => {
    dot(g, x, y, r + 2, '#191a1d'); dot(g, x, y, r, color); if (hollow) dot(g, x, y, r - 2.6, '#191a1d');
    if (name) { const flip = p[0] > 0.55, low = p[1] < -0.02; say(g, name, x + (flip ? -11 : 11), y + (low ? 25 : -12), { color, size: 17, weight: 800, align: flip ? 'right' : 'left', halo: 'rgba(25,26,29,.82)' }); }
  };
  // The colour of a design on the map, by the share of the power that reaches the load
  const heat = share => { // from the background to amber, in ten steps, like the height lines on a map
    const q = Math.min(1, Math.max(0, share)), f = q > 0.99 ? 1 : Math.floor(q * 10) / 10 * 0.92, mix = (a, b) => Math.round(a + (b - a) * f ** 1.6);
    return [mix(34, 255), mix(36, 179), mix(41, 71)];
  };
  // Horizontal lines and numbers for a voltage axis
  const axis = (g, x0, x1, Y, small, low, limit) => {
    const step = [0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500].find(q => limit / q <= (low < 0 ? 2.5 : 4)) || limit;
    for (let v = Math.ceil(low / step) * step; v <= limit + 1e-9; v += step) {
      const zero = Math.abs(v) < 1e-9;
      stroke(g, zero ? INK.zero : INK.rule, zero ? 1.5 : 1, [[x0, Y(v)], [x1, Y(v)]]);
      say(g, zero ? '0' : neat(plain(v)) + ' V', x0 - 9, Y(v) + 5, { color: zero ? INK.zero : INK.soft, size: small ? 13 : 14, align: 'right', weight: 500 });
    }
  };
  // Waves as arrows, tip to tail, and their sum. If all lie along one line, they are drawn one below the other.
  function drawArrows(svg, list, sum, name) {
    const w = svg.clientWidth || 420, h = 190, pts = [[0, 0]];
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

  // The highest and the lowest peak voltage. Several places can share it, so look from the load towards the source for the
  // first maximum (minimum) that comes within 1% of the highest (lowest). The probe slides: it also reads between two
  // cells. The square of the peak is a cosine of place, so three neighbours give the turning point.
  // `step` is the angle 2β × one cell, and `near` how far beyond the end, as an angle, a maximum still counts as being at the end.
  const extremes = (peak, step, near) => {
    const N = peak.length - 1, max = Math.max(...peak), min = Math.min(...peak);
    if (max - min < 1e-5 * max) return { hi: N, lo: N, max, min };
    const find = sign => {
      for (let k = N; k >= 0; k--) {
        if (sign > 0 ? peak[k] < 0.99 * max : peak[k] > min + 0.01 * max) continue;
        if (k < N && sign * (peak[k] - peak[k + 1]) < 0 || k > 0 && sign * (peak[k] - peak[k - 1]) < 0) continue;
        const j = Math.min(N - 1, Math.max(1, k)), [a, b, c] = [peak[j - 1] ** 2, peak[j] ** 2, peak[j + 1] ** 2];
        const mean = (a + c - 2 * Math.cos(step) * b) / (2 * (1 - Math.cos(step))), C = b - mean, D = (c - a) / (2 * Math.sin(step));
        const at = j + Math.atan2(sign * D, sign * C) / step, value = Math.sqrt(Math.max(0, mean + sign * Math.hypot(C, D)));
        // The turning point may lie beyond the end of the cable, in cells: a few millimetres still count as the end.
        const past = k === N ? at - N : k === 0 ? -at : 0;
        if (past > (sign > 0 ? near / step : 0.05)) { if (k === N) continue; return [k, peak[k], true]; }
        if (Math.abs(value - peak[k]) > 0.03 * max || Math.abs(at - k) > 1) return [k, peak[k], false];
        return [past > 0 ? k : at, value, false];
      }
      const k = sign > 0 ? peak.indexOf(max) : peak.indexOf(min); return [k, peak[k], true];
    };
    const [hi, high, noMax] = find(1), [lo, least, noMin] = find(-1);
    return { hi, lo, max: high, min: least, noMax, noMin };
  };

  // ---------- The list of equations. Each entry has a name, a number, a tag and lines. A line has its equation as TeX, a value
  // with its unit, how to read the same thing in the lab, and a function that does so.
  const write = (line, v) => line.text || (line.unit === 'ohms' ? ohms(v) : line.unit === 'sum' ? sum(v) : line.unit === 'short' ? short(v, line.end) : line.unit === 'polar' ? polar(v) : unit[line.unit](v));
  // An equation that is too wide for its row gets the whole width, with the numbers below it.
  function fit(lines) {
    for (const { eTex, unit, value } of lines) eTex.parentNode.classList.toggle('wide', unit === 'ohms' && value[1] !== 0);
    const tight = lines.filter(({ eTex }) => eTex.scrollWidth > eTex.clientWidth + 1);       // read all widths first, so that the page is laid out only once
    for (const { eTex } of tight) eTex.parentNode.classList.add('wide');
  }
  function listEquations(list, equations, settles) {
    const lines = []; list.textContent = '';
    for (const eq of equations) {
      const li = document.createElement('li'); if (eq.line) li.className = 'star';
      li.innerHTML = `<h3>${eq.name}${eq.star ? ' ★' : ''} ${eq.num ? `<small>(${eq.num})</small>` : ''}<em class="${{ transient: 'trans', 'any moment': 'any' }[eq.tag] || ''}">${eq.tag}</em></h3>`;
      for (const line of eq.lines) {
        const box = document.createElement('div'); box.className = 'ln';
        box.innerHTML = '<div class="tex"></div><output class="res"></output><div class="how"></div><output class="chip"></output>';
        [line.eTex, line.eRes, line.eHow, line.eChip] = box.children;
        line.steady = eq.steady;
        if (line.tex) parts(line.eTex, line.tex);
        put(line.eRes, eq.steady && !settles ? 'none' : line.live ? '' : write(line, line.value));
        li.append(box); lines.push(line);
      }
      list.append(li);
    }
    fit(lines);
    return lines;
  }
  // Put the lab's readings beside the equations, with a tick where they agree. Returns whether every steady-state line agrees.
  // r holds what the lab read just now, and Z0 is the size of a typical impedance.
  function compare(lines, r, settles, Z0) {
    const zero = a => a === 0 || Array.isArray(a) && Math.hypot(...a) < 1e-9 * Z0;
    const closeZ = (a, b) => a.every((v, j) => close(v, b[j], zero(a) ? Z0 : Math.hypot(...a)));
    let all = true, wider = false;
    for (const line of lines) {
      if (line.live) { const code = line.live(); if (code !== line.code) { line.code = code; tex(line.eTex, code); put(line.eRes, settles ? write(line, line.value()) : '100%'); } }
      const how = typeof line.how === 'function' ? line.how(r) : line.how, target = typeof line.value === 'function' ? line.value() : line.value;
      let got = line.read(r), ok, said;
      if (got && got.wait) { said = got.wait; ok = !!(got.ok || got.skip); }
      else {
        said = write(line, got);
        ok = line.unit === 'ohms' ? said === ohms(target) || closeZ(target, got) : line.unit === 'sum' || line.unit === 'short' ? got.every((v, j) => Math.abs(v - target[j]) <= 0.002 * Math.max(1, Math.hypot(...target))) : line.unit === 'polar' ? got.every((v, j) => Math.abs(v - target[j]) <= 0.002) : close(target, got, line.scale) || said === write(line, target);
      }
      if (ok && !(got && got.wait) && zero(target)) said = write(line, target);   // zero, within the same 0.2%
      if (line.steady && !settles) ok = false;
      if (line.steady && !ok) all = false;
      put(line.eHow, how); put(line.eChip, said);
      if (said.length > (line.room || 0)) { line.room = said.length; wider = true; }
      const cls = 'chip' + (got && got.wait && !got.ok ? ' none' : ok ? ' ok' : ''); if (line.eChip.className !== cls) line.eChip.className = cls;
    }
    if (wider) fit(lines);
    return all;
  }
  const texOnPage = () => { for (const el of document.querySelectorAll('.tex[data-tex]')) { try { katex.render(el.dataset.tex, el, { throwOnError: false }); } catch { el.textContent = el.dataset.tex; } } };

  // Drag on a canvas: act gets the place of the pointer and the size of the canvas. A finger may also want to scroll the page,
  // so it only counts when it moves sideways or taps, or when `grab` says that it has landed on a handle.
  const drag = (id, act, grab) => {
    let on = false, sure = false, x0 = 0; const c = $(id), place = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, r.width, e.clientY - r.top, r.height]; };
    c.addEventListener('pointerdown', e => { on = true; x0 = e.clientX; sure = e.pointerType !== 'touch'; c.setPointerCapture(e.pointerId); if (sure) act(...place(e)); });
    c.addEventListener('pointermove', e => { if (on && (sure ||= Math.abs(e.clientX - x0) > 6)) act(...place(e)); });
    c.addEventListener('pointerup', e => { if (on && !sure) act(...place(e)); on = false; });
    c.addEventListener('pointercancel', () => { on = false; });
    if (grab) c.addEventListener('touchstart', e => { if (e.touches.length === 1 && grab(...place(e.touches[0]))) { sure = true; e.preventDefault(); } }, { passive: false });
  };

  // ---------- Tasks. Their texts are in the list #tries at the end of the page, and the bar at the foot of the lab shows one of
  // them. `setUp` gets a task's data attributes, and sets the lab to it. A prediction does so too, but only the first time, so
  // that no work is lost.
  function taskBar(setUp) {
    const tasks = [...$('tries').children], html = (id, x) => { $(id).innerHTML = x; };
    let task = 0, ready = -1;                                             // the task that the lab is set up for
    const answer = open => {
      $('task-a').hidden = !open; $('task-check').setAttribute('aria-expanded', open); put($('task-check'), open ? 'Hide the answer' : 'Check your answer'); $('task-guess').classList.toggle('checked', open); $('task').classList.toggle('open', open);
      const li = tasks[task], mine = [...$('task-guess').children].findIndex(b => b.getAttribute('aria-pressed') === 'true'), why = mine < 0 || mine === +li.dataset.right ? '' : (li.dataset.why || '').split('|')[mine]; $('task-a').querySelector('.why')?.remove();
      if (open && why) $('task-a').insertAdjacentHTML('afterbegin', `<p class="why">You said “${$('task-guess').children[mine].innerHTML}”. ${why}</p>`);      // why that was tempting
    };
    const fold = shut => { $('task').classList.toggle('shut', shut); $('task-fold').setAttribute('aria-expanded', !shut); put($('task-fold'), shut ? 'Show' : 'Hide'); };
    const showTask = j => {
      task = j; const li = tasks[j], { guess, right } = li.dataset;
      html('task-name', `<small>Task ${j + 1} of ${tasks.length}</small> ${li.querySelector('h3').innerHTML}`); html('task-q', li.querySelector('.q').innerHTML);
      html('task-a', `<p>${li.querySelector('.a').innerHTML}</p><p class="from">${li.querySelector('.from').innerHTML}</p>`);
      const rest = $('task-a').querySelector('.more'), show = document.createElement('button');
      if (rest) { show.type = 'button'; show.className = 'read-on'; show.textContent = 'Read on'; rest.hidden = true; rest.before(show); show.addEventListener('click', () => { rest.hidden = false; show.remove(); }); }     // the picture stays in view until more is asked for
      html('task-guess', guess ? guess.split('|').map((x, k) => `<button type="button" aria-pressed="false"${k === +right ? ' data-right' : ''}>${x}</button>`).join('') : '');
      $('task-prev').disabled = !j; $('task-next').disabled = j === tasks.length - 1; answer(false);
    };
    const begin = byGuess => { ready = task; setUp(tasks[task].dataset, byGuess); };
    $('task-set').addEventListener('click', () => begin(false));
    $('task-guess').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; for (const x of $('task-guess').children) x.setAttribute('aria-pressed', x === b); if (ready !== task) begin(true); if (!$('task-a').hidden) answer(true); });
    $('task-check').addEventListener('click', () => answer($('task-a').hidden));
    $('task-prev').addEventListener('click', () => showTask(task - 1));
    $('task-next').addEventListener('click', () => showTask(task + 1));
    $('task-fold').addEventListener('click', () => fold(!$('task').classList.contains('shut')));
    tasks.forEach((li, j) => li.querySelector('button').addEventListener('click', () => { showTask(j); fold(false); $('bench').scrollIntoView(); }));
    showTask(0); if (matchMedia('(max-width: 680px)').matches) fold(true);
  }

  return { $, INK, neat, round3, digits, plain, unit, sum, short, ohms, angle, real, polar, series, byRatio, evenly, bothSigns, number, impedance, put, fill, tex, parts, f_, e_, n_, par, close, boxes, sheet, stroke, curve, say, zigzag, dot, axis, reactor, drag,
    edges, arrowHead, sineSource, loadAtEnd, smithGrid, smithChart, loadLines, chartMark, heat, drawArrows, extremes, listEquations, compare, write, fit, texOnPage, taskBar };
})();
