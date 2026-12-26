// Lab 5, the page: a sealed load at the end of a cable, and a probe that reads the voltage along it. Students write down
// readings, and put a dot on the Smith chart. The physics is in chart-engine.js: `line` is the lab. The equations on the
// sheet only ever see what the student wrote down; the box stays shut until they open it. Drawing: lab-kit.js.
{
  const E = ChartEngine, { $, INK, neat, round3, plain, unit, short, polar, number, impedance, put, fill, n_, e_, boxes, sheet, stroke, curve, say, dot, axis, drag, edges, sineSource, loadAtEnd,
    smithChart, loadLines, chartMark, listEquations, fit, texOnPage, taskBar } = LabKit;
  const still = matchMedia('(prefers-reduced-motion: reduce)'), DARK = '#191a1d', HALO = 'rgba(25,26,29,.82)', TEAL = '#7fe0ca';
  const SLOT = 250, CELL = 0.5, CELLS = SLOT / CELL;                      // the slot is 250 cm long; the trace has a point for every half centimetre

  // ---------- The boxes. Z in ohms at the frequency f in MHz. `gap`: more cable between the slot and the load, in cm.
  const BOXES = {
    A: { Z0: 50, f: 100, Z: [150, 0] }, B: { Z0: 50, f: 125, Z: [25, 0] }, C: { Z0: 50, f: 100, Z: [30, 40] },
    D: { Z0: 50, f: 1000 / 3, Z: [85, -66.6] }, E: { Z0: 75, f: 100, Z: [0, -75] }, F: { Z0: 50, f: 100, Z: [25, -25], gap: 63 },
  };
  function boxNumber(n) { // the same number always gives the same load, so a class can share it
    let a = n * 2654435761 >>> 0; const rnd = () => { a = a + 0x6D2B79F5 >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    for (;;) {
      const Z0 = rnd() < 0.7 ? 50 : 75, f = 80 + 10 * Math.floor(13 * rnd()), Z = [Math.round(8 * 40 ** rnd()), Math.round((rnd() < 0.5 ? -1 : 1) * 8 * 25 ** rnd())];
      const S = E.predict({ Z0, R: Z[0], X: Z[1] }).S; if (S > 1.4 && S < 9) return { Z0, f, Z };
    }
  }

  // ---------- State. d is the place of the probe on the slot's scale in cm, notes hold what the student wrote down.
  const s = { box: 'A', d: 0, shorted: false, opened: false, missed: false, hint: '', notes: {}, mark: null }, show = { turn: false, fine: false };
  let box, line, truth, trace = new Uint8Array(CELLS + 1), sweeping = false;
  const gap = () => (box.gap || 0), lambda = () => E.UP / (box.f * 1e6);                                                // in metres
  const reactance = X => X > 0 ? X * 100 / box.f : X * box.f / 100;                                                     // the engine takes X at 100 MHz
  const cableWith = Z => new E.Line({ Z0: box.Z0, R: Z[0], X: reactance(Z[1]), f: box.f * 1e6, length: (SLOT + gap()) / 100 + 0.01 });
  const peak = d => line.peak((d + gap()) / 100), meter = d => { const v = peak(d); return v < 0.005 ? 0 : Number(round3(v)); };
  const volts = v => v ? round3(v) + ' V' : '0 V', cm = v => plain(v, 1) + ' cm';

  function setBox(name) {
    s.box = name; box = BOXES[name] || boxNumber(+name); truth = E.predict({ Z0: box.Z0, R: box.Z[0], X: reactance(box.Z[1]), f: box.f * 1e6 });
    Object.assign(s, { d: 0, shorted: false, opened: false, missed: false, hint: '', notes: {}, mark: null }); show.turn = false; stopSweep(); wire();
    try { history.replaceState(null, '', name === 'A' ? location.pathname : '?box=' + name); } catch { /* not allowed in some frames */ }
  }
  function wire() { line = cableWith(s.shorted ? [0, 0] : box.Z); trace.fill(0); trace[Math.round(s.d / CELL)] = 1; build(); refresh(); }
  function move(d) { // sliding leaves a trace; a jump does not
    d = Math.min(SLOT, Math.max(0, d)); const a = Math.round(s.d / CELL), b = Math.round(d / CELL); s.d = d;
    if (Math.abs(b - a) < 30) trace.fill(1, Math.min(a, b), Math.max(a, b) + 1); else trace[b] = 1;
    showProbe(); refresh();
  }

  // ---------- What follows from the notes alone
  const known = v => v !== undefined;
  function results() {
    const { hi, lo, next, ref } = s.notes, r = {};
    if (hi && lo) { r.S = lo.v ? hi.v / lo.v : Infinity; if (r.S >= 1) r.G = r.S === Infinity ? 1 : (r.S - 1) / (r.S + 1); }
    if (lo && next && Math.abs(next.d - lo.d) > 1) r.lambda = 2 * Math.abs(next.d - lo.d);
    const from = box.gap ? ref && ref.d : 0;
    if (lo && from !== undefined && (!box.gap || r.lambda)) { r.dmin = lo.d - from; if (r.dmin < 0) { r.added = true; while (r.dmin < 0) r.dmin += r.lambda / 2; } }
    if (r.dmin !== undefined && r.lambda) { r.part = r.dmin / r.lambda; r.turns = Math.floor((r.part * 720 + 1e-6) / 360); r.theta = r.part * 720 - 180 - 360 * r.turns; if (r.theta <= -179.95) { r.theta += 360; r.turns--; } }
    if (r.theta !== undefined && r.G !== undefined) { r.GL = E.turn(r.G, r.theta * Math.PI / 180); r.z = E.toLoad(r.GL); }
    return r;
  }

  // ---------- The page
  const zof = z => z === null || E.size(z) > 1e4 ? '∞' : short(z), Zof = z => z === null || E.size(z) > 1e5 ? '∞' : short(z, ' Ω');
  const NOTE = { hi: ['mark the highest reading', d => ` at ${cm(d)}`], lo: ['mark the lowest reading', d => ` at ${cm(d)}`], next: ['mark the V min after that', d => ` at ${cm(d)}`], ref: ['mark it with the short on', d => ` at ${cm(d)}`] };
  function showProbe() {
    const w = $('walk'); w.value = s.d; fill(w); w.setAttribute('aria-valuetext', `${cm(s.d)}, ${volts(meter(s.d))}`); put($('walk-out'), `${cm(s.d)}: ${volts(meter(s.d))}`);
  }
  function build() {
    const r = results(), q = s.mark, Z = q && E.toLoad(q);
    for (const b of document.querySelectorAll('[data-box]')) b.setAttribute('aria-pressed', b.dataset.box === s.box);
    put($('box-is'), BOXES[s.box] ? '' : `This is box ${s.box}. Give the number to a friend, and they get the same load.`); $('number').value = BOXES[s.box] ? '' : s.box;
    for (const key of Object.keys(NOTE)) { const n = s.notes[key]; put($('n-' + key), n ? volts(n.v) + NOTE[key][1](n.d) : NOTE[key][0]); $('n-' + key).classList.toggle('empty', !n); }
    $('ref-row').hidden = $('swap').hidden = !box.gap; $('swap').setAttribute('aria-pressed', s.shorted); put($('swap'), s.shorted ? 'Put the load back on' : 'Put a short on instead');
    for (const key of ['hi', 'lo', 'next']) $('m-' + key).disabled = s.shorted; $('m-ref').disabled = !s.shorted;
    // The dot on the map, in numbers
    put($('a-z0'), box.Z0 + ' Ω'); put($('a-ruler'), q ? `${plain(ruler(q))} λ` : '–'); put($('a-z'), q ? zof(Z) : '–');
    for (const [id, j] of [['aR', 0], ['aX', 1]]) if (document.activeElement !== $(id)) $(id).value = !q ? '' : E.size(Z) > 1e4 ? (j ? '0' : 'open') : neat(String(tidy(scaled(Z))[j]));
    $('open').disabled = !q && !s.opened; put($('open'), s.opened ? 'Shut the box' : 'Open the box'); $('show').hidden = s.opened || !s.missed;
    $('answer').className = 'read' + (s.opened ? found() ? ' hit' : ' miss' : ''); $('verdict-box').innerHTML = s.opened ? verdict() : s.hint || (q ? '' : 'Put your dot on the map first. The box opens if it’s in the right place.');
    put($('chart-note'), advice(r)); showProbe(); writeEquations(r);
    for (const b of document.querySelectorAll('[data-key]')) b.setAttribute('aria-pressed', show[b.dataset.key]);
  }
  const tidy = Z => { const big = E.size(Z); return Z.map(v => Math.abs(v) < 2e-3 * big ? 0 : Number(v.toPrecision(3))); };   // typed and shown with three digits
  const scaled = z => z === null || z[0] === Infinity ? z : E.times(z, box.Z0);
  const ruler = q => { const a = Math.atan2(q[1], q[0]) / (4 * Math.PI) + 0.25; return Math.round(a * 1000) % 500 / 1000; };     // from the left edge, towards the load
  function advice(r) {
    if (s.opened) return 'The teal ring is the load in the box.';
    if (r.S < 1) return 'Your V max is lower than your V min. Slide the probe again, and look for the highest and the lowest reading.';
    if (r.G === undefined) return 'V max and V min give the circle that your load is on. Mark them first.';
    if (r.part === undefined) return box.gap ? 'Your load is on the pink circle. To find out where, you need the distance between two V min, and a V min with the short on.' : 'Your load is on the pink circle. To find out where, mark the next V min too. That gives the wavelength.';
    if (!s.mark) return 'You stand at V min, on the left. Go around the pink circle towards the load, by the distance to V min divided by λ, and put your dot there.';
    return 'Is the orange hand at your distance on the ruler? Then open the box.';
  }

  // ---------- Opening the box: does the dot fit, and if not, which step went wrong?
  const near = (a, b, most) => Math.abs(a - b) <= most, found = () => !!s.mark && E.size(E.sub(s.mark, truth.GL)) < 0.06;
  const half = () => 100 * lambda() / 2, away = (d, want) => { const h = half(), k = ((d + gap() - want) % h + h) % h; return Math.min(k, h - k); };   // from the nearest V min, in cm
  function verdict() {
    const [R, X] = box.Z, w = 2 * Math.PI * box.f * 1e6, part = !X ? '' : X > 0 ? ` a coil of ${plain(X / w * 1e9, 1)}\u00a0nH` : ` a capacitor of ${plain(-1e12 / (w * X), 1)}\u00a0pF`;
    const inside = `<b>${Zof(box.Z)}</b>${X ? `: ${R ? `${plain(R)}\u00a0Ω and` : 'only'}${part}` : ', a plain resistor'}.`, off = s.mark ? Math.round(100 * E.size(E.sub(s.mark, truth.GL))) : 0;
    if (!found()) return `Inside is ${inside}`;
    return `Found it! Inside is ${inside} Your dot is ${off < 1 ? 'right on it' : `off by ${off}% of the radius`}.`;
  }
  function hint(r) { // the first step that went wrong
    const { hi, lo, next, ref } = s.notes, G = E.size(s.mark), g = truth.GL, turned = (a, b) => E.size(E.sub(a, b)) < 0.12, dmin = 100 * (truth.dmax + (truth.dmax < lambda() / 4 ? 1 : -1) * lambda() / 4);
    const mirrored = Math.abs(g[1]) > 0.1 && turned(s.mark, [g[0], -g[1]]), opposite = turned(s.mark, [-g[0], -g[1]]);
    const Z = scaled(E.toLoad(s.mark)), start = E.size(E.sub(s.mark, [-truth.G, 0])) < 0.12, halved = known(r.part) && Math.abs(Math.sin(2 * Math.PI * (ruler(s.mark) - 2 * r.part))) < 0.12 && near(G, truth.G, 0.06);
    return `The box stays shut. ${!hi || !lo || !next || box.gap && !ref ? `Measure first: V max, V min${box.gap ? ', the next V min, and V min with the short on' : ' and the next V min'}.`
      : !near(hi.v, truth.vmax, 0.02 * truth.vmax + 0.01) ? `Look at V max: the highest reading is ${volts(truth.vmax)}, and you wrote down ${volts(hi.v)}.`
      : !near(lo.v, truth.vmin, 0.03 * truth.vmin + 0.06) ? `Look at V min: the lowest reading is ${volts(Number(round3(truth.vmin)))}, and you wrote down ${volts(lo.v)}.`
      : away(lo.d, dmin) > 0.02 * half() ? `Your V min is ${cm(away(lo.d, dmin))} away from the lowest place.`
      : !near(r.lambda, 2 * half(), 0.04 * half()) ? `Look at the wavelength: two V min next to each other are ${cm(half())} apart, and yours are ${cm(Math.abs(next.d - lo.d))}.`
      : ref && away(ref.d, 0) > 0.02 * half() ? 'Look at V min with the short on. It’s not at the lowest place.'
      : E.size(E.sub(Z, truth.zL)) < 0.05 * E.size(truth.zL) ? 'That’s <i>z</i>, the load in units of the line. Multiply it by <i>Z</i>₀.'
      : start ? 'Your dot is still at V min. Now turn towards the load, anticlockwise, by the distance to V min divided by λ.'
      : halved ? 'You divided by the distance between two V min. That’s only half a wavelength.'
      : mirrored && opposite ? 'Your dot is straight across from the load. Either you turned clockwise, away from the load, or you started at V max, on the right.'
      : mirrored ? 'You turned clockwise, and that’s away from the load. Towards the load is anticlockwise.'
      : opposite ? 'You started at the right crossing, and that’s V max. V min is on the left.'
      : !near(G, truth.G, 0.05) ? 'Your dot is not on the circle for this S.' : 'Your dot is on the right circle, but not at the right place on the ruler. Divide the distance to V min by λ once more.'}`;
  }

  // ---------- The slotted line: source, cable, box, and the probe with its meter. Below, what the probe has read so far.
  const layout = w => { const [x0, end] = edges(w), x1 = box.gap ? end - (w < 620 ? 34 : 52) : end; return { x0, x1, end, X: d => x1 - (x1 - x0) * d / SLOT }; };
  function drawLine() {
    const c = sheet('line'); if (!c) return;
    const { g, w, h, small } = c, { x0, x1, end, X } = layout(w), yc = 104, half = small ? 13 : 18, x = X(s.d), v = meter(s.d);
    sineSource(g, { x0, yc, half, small, on: true, R: box.Z0 });
    g.fillStyle = INK.shield; g.fillRect(x0, yc - half - 3, x1 - x0, 2 * half + 6);
    g.fillStyle = INK.plastic; g.fillRect(x0 + 6, yc - 6, x1 - x0 - 12, 12); g.fillStyle = INK.copper; g.fillRect(x0 + 6, yc - 3, x1 - x0 - 12, 6);     // the slot, and the inner conductor behind it
    if (box.gap) { // some more cable, nobody knows how much
      g.strokeStyle = INK.shield; g.lineWidth = small ? 9 : 12; g.beginPath(); g.moveTo(x1, yc); g.bezierCurveTo(x1 + 0.5 * (end - x1), yc, x1 + 0.1 * (end - x1), yc + 46, x1 + 0.5 * (end - x1), yc + 46); g.bezierCurveTo(x1 + 0.9 * (end - x1), yc + 46, x1 + 0.5 * (end - x1), yc, end, yc); g.stroke();
      if (s.opened) say(g, cm(box.gap), (x1 + end) / 2, yc + 72, { size: 14, align: 'center', color: INK.soft });
    }
    if (s.shorted) { stroke(g, INK.white, 3, [[end, yc], [end + 16, yc], [end + 16, yc + half], [end, yc + half]]); say(g, 'short', end + 22, yc + 14, { size: small ? 13 : 15 }); }
    else if (s.opened) loadAtEnd(g, { x1: end, yc, half, small, R: box.Z[0], X: box.Z[1] });
    else { const a = small ? 40 : 58; stroke(g, INK.wire, 2, [[end, yc], [end + 9, yc]]); stroke(g, INK.wire, 2, [[end, yc + half], [end + 9, yc + half]]); g.fillStyle = '#2b2d33'; g.strokeStyle = INK.white; g.lineWidth = 2; g.beginPath(); g.roundRect(end + 9, yc - a / 2, a, a, 6); g.fill(); g.stroke(); say(g, '?', end + 9 + a / 2, yc + 10, { size: 28, weight: 850, align: 'center' }); }
    say(g, `{Z_0} = ${box.Z0} Ω`, x0 + 4, yc + half + 22, { size: small ? 14 : 15 });
    // The voltage along the slot, as far as the probe has been
    const y0 = 168, y1 = h - 26, Y = v => y1 - v / 10.5 * (y1 - y0);
    axis(g, x0, x1, Y, small, 0, 10);
    for (const d of [250, 200, 150, 100, 50, 0]) say(g, String(d), X(d), h - 6, { color: INK.soft, size: 14, weight: 500, align: 'center' });
    say(g, small ? '{d}' : box.gap ? 'cm, on the slot' : '{d} (cm)', x1 + (small ? 14 : 22), h - 6, { color: INK.soft, size: 14, weight: 500 });
    if (s.opened) curve(g, 'rgba(244,244,244,.6)', 1.6, 0, SLOT, 1, d => [X(d), Y(peak(d))], [6, 6]);
    g.strokeStyle = INK.white; g.lineWidth = 3; g.beginPath();
    for (let k = 0, on = false; k <= CELLS; k++) { if (!trace[k]) { on = false; continue; } const a = X(k * CELL), b = Y(peak(k * CELL)); on ? g.lineTo(a, b) : g.moveTo(a, b); if (!on && !trace[k + 1]) g.lineTo(a + 1.5, b); on = true; }
    g.stroke();
    stroke(g, INK.orange, 1.8, [[x, yc + half + 3], [x, y1]]);
    for (const [key, n] of Object.entries(s.notes)) { // the notes, where they were taken
      if ((key === 'ref') !== s.shorted) continue; const a = X(n.d), b = Y(n.v), end = a > x1 - 50, tight = key === 'next' && s.notes.lo && Math.abs(X(s.notes.lo.d) - a) < 84, low = key !== 'hi' && n.v > 1.2 && !tight; dot(g, a, b, 5.5, DARK); dot(g, a, b, 4, INK.echo);
      say(g, { hi: '{V} max', lo: '{V} min', next: 'next {V} min', ref: 'with the short' }[key], end ? x1 : a, b + (low ? 22 : -11), { size: 14, color: INK.echo, align: end ? 'right' : 'center', halo: HALO });
    }
    dot(g, x, Y(peak(s.d)), 7, DARK); dot(g, x, Y(peak(s.d)), 5.5, INK.orange);
    // The probe: a pin in the slot, a carriage on top of the cable, and a meter
    const mw = small ? 78 : 92, mx = Math.min(w - mw - 1, Math.max(1, x - mw / 2)), my = 6, cx = mx + mw / 2, cy = my + 38, a = (v / 10 - 0.5) * 2.1;
    stroke(g, INK.orange, 3, [[x, my + 64], [x, yc - 3]]); g.fillStyle = INK.orange; g.fillRect(x - 13, yc - half - 9, 26, 7);
    g.fillStyle = '#2b2d33'; g.strokeStyle = INK.orange; g.lineWidth = 2; g.beginPath(); g.roundRect(mx, my, mw, 64, 7); g.fill(); g.stroke();
    g.strokeStyle = INK.soft; g.lineWidth = 1.6; g.beginPath(); g.arc(cx, cy, 27, -Math.PI / 2 - 1.05, -Math.PI / 2 + 1.05); g.stroke();
    for (let k = 0; k <= 10; k++) { const b = (k / 10 - 0.5) * 2.1; stroke(g, INK.soft, k % 5 ? 1 : 2, [[cx + 27 * Math.sin(b), cy - 27 * Math.cos(b)], [cx + (k % 5 ? 24 : 22) * Math.sin(b), cy - (k % 5 ? 24 : 22) * Math.cos(b)]]); }
    stroke(g, INK.orange, 2.2, [[cx, cy], [cx + 24 * Math.sin(a), cy - 24 * Math.cos(a)]]); dot(g, cx, cy, 3, INK.orange);
    say(g, volts(v), cx, my + 58, { size: 16, weight: 850, align: 'center' });
  }

  // ---------- The chart, with the circle that follows from the notes
  let place = null;
  function drawChart() {
    const c = sheet('chart'); if (!c) return;
    const { g, w, h } = c, tiny = w < 440, R = Math.min(w, h) / 2 - 46, cx = w / 2, cy = h / 2, at = q => [cx + R * q[0], cy - R * q[1]], r = results(), q = s.mark; place = { cx, cy, R };
    const z = q && E.toLoad(q); smithChart(g, cx, cy, R, { fine: show.fine, ruler: 'load', busy: q ? [at(q)] : [] });
    if (q) loadLines(g, cx, cy, R, z, { width: 2, away: [at(q), ...r.G === undefined ? [] : [at([r.G, 0]), at([-r.G, 0])]] });
    if (r.G !== undefined) {
      g.strokeStyle = INK.echo; g.lineWidth = 2; g.setLineDash([5, 5]); g.beginPath(); g.arc(cx, cy, R * r.G, 0, 7); g.stroke(); g.setLineDash([]);
      for (const [x, name] of [[-r.G, '{V} min'], [r.G, '{V} max']]) { const a = at([x, 0]); dot(g, ...a, 5, INK.echo); if (r.G > 0.12 && !(q && E.size(E.sub(q, [x, 0])) < 0.2)) say(g, name, a[0] + (x > 0 === r.G < 0.72 ? 9 : -9), a[1] - 9, { size: 14, color: INK.echo, align: x > 0 === r.G < 0.72 ? 'left' : 'right', halo: HALO }); }
      if (show.turn && r.part !== undefined) { const b = 4 * Math.PI, part = r.part % 0.5; curve(g, INK.orange, 4, 0, part, 0.004, p => at(E.turn(r.G, Math.PI + b * p))); for (let p = 0.05; p < part; p += 0.05) { const a = E.turn(1, Math.PI + b * p), k = R * r.G; stroke(g, INK.orange, 2, [[cx + (k - 5) * a[0], cy - (k - 5) * a[1]], [cx + (k + 5) * a[0], cy - (k + 5) * a[1]]]); } }
    }
    dot(g, cx, cy, 3, INK.white);
    if (s.opened) { const [x, y] = at(truth.GL); g.strokeStyle = DARK; g.lineWidth = 7; g.beginPath(); g.arc(x, y, 13, 0, 7); g.stroke(); g.strokeStyle = TEAL; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 13, 0, 7); g.stroke(); }
    if (q) {
      chartMark(g, q, at(q), s.opened ? '' : '{z_L}', INK.white, { r: 7 });
      if (E.size(q) > 0.02) { const a = Math.atan2(q[1], q[0]); stroke(g, INK.orange, 3, [[cx + (R + 3) * Math.cos(a), cy - (R + 3) * Math.sin(a)], [cx + (R + 21) * Math.cos(a), cy - (R + 21) * Math.sin(a)]]); }
    }
    if (!tiny) { say(g, 'towards the', 4, 16, { size: 13, color: INK.soft, weight: 500 }); say(g, 'load, in λ', 4, 32, { size: 13, color: INK.soft, weight: 500 }); }
  }

  // ---------- The equations, with the student's own numbers
  let lines = [];
  const deg = (v, d = 1) => plain(v, d) + '^\\circ', bare = z => short(z).replaceAll('−', '-'), wrap = z => /[+-] /.test(bare(z)) ? `(${bare(z)})` : bare(z), GL = e_('\\Gamma'), Vx = 'V_{\\max}', Vn = 'V_{\\min}', dn = 'd_{\\min}';
  function writeEquations(r) {
    const { hi, lo, next, ref } = s.notes, list = [], mine = 'your readings', done = 'worked out', G = truth.G, close = r.GL && E.size(E.sub(r.GL, truth.GL)) < 0.06, wait = known(r.theta) && !s.mark && !s.opened;
    // One line: the equation, the student's result, the value in the box, and whether they agree
    const add = (name, num, tag, tex, got, real, ok, how, star) => list.push({ name, num, tag, star, line: star, lines: [{ tex, text: got === undefined ? '?' : got, real, ok: got !== undefined && ok, how }] });
    add('From V min to V min', '5.5', mine, ['\\lambda=2\\,(d_2-d_1)', ...known(r.lambda) ? [`=2\\times(${n_(Math.max(lo.d, next.d), 1)}-${n_(Math.min(lo.d, next.d), 1)})`] : []], known(r.lambda) ? cm(r.lambda) : undefined, cm(2 * half()), near(r.lambda, 2 * half(), 0.06 * half()),
      known(r.lambda) ? `half a wave apart; the frequency is 2 × 10⁸ ÷ ${plain(r.lambda / 100, 3)} = ${plain(2e4 / r.lambda, 0)} MHz` : 'mark two V min next to each other');
    add('Highest over lowest: S', '5.4', mine, [`S=\\frac{${Vx}}{${Vn}}`, ...known(r.S) ? [`=\\frac{${n_(hi.v)}}{${n_(lo.v)}}`] : []], known(r.S) ? unit.ratio(r.S === Infinity ? Infinity : r.S) : undefined, G > 1 - 1e-6 ? '∞' : unit.ratio(truth.S), near(r.G, G, 0.03), known(r.S) ? 'the highest and the lowest reading' : 'mark V max and V min');
    add('The size of the echo', '5.4', done, [`|${GL}|=\\frac{S-1}{S+1}`, ...known(r.G) ? [r.S === Infinity ? '\\to1' : `=\\frac{${n_(r.S, 2)}-1}{${n_(r.S, 2)}+1}`] : []], known(r.G) ? plain(r.G) : undefined, plain(G), near(r.G, G, 0.03), 'the radius of the pink circle');
    if (box.gap) add('Where is the load?', '6.4', mine, [`${dn}=d_1-d_{\\text{short}}`, ...known(r.dmin) ? [`=${n_(lo.d, 1)}-${n_(ref.d, 1)}${r.added ? `+${n_(r.dmin - lo.d + ref.d, 1)}` : ''}`] : []], known(r.dmin) ? cm(r.dmin) : undefined, cm(100 * ((truth.dmax + lambda() / 4) % (lambda() / 2))), known(r.dmin) && away(r.dmin - gap(), 100 * ((truth.dmax + lambda() / 4) % (lambda() / 2))) < 0.03 * half(), 'V min with a short is as good as the load’s own place');
    const want = polarAngle(truth), tail = r.turns ? `-${360 * r.turns}^\\circ` : '';
    add('The angle of the echo', '5.5', done, [`\\theta_r=4\\pi\\frac{${dn}}{\\lambda}-\\pi`, ...known(r.theta) ? [`=720^\\circ\\times\\frac{${n_(r.dmin, 1)}}{${n_(r.lambda, 1)}}-180^\\circ${tail}`] : []], known(r.theta) && !wait ? neat(plain(r.theta, 1) + '°') : undefined, neat(plain(want, 1) + '°'), known(r.theta) && G * Math.abs(Math.sin((r.theta - want) * Math.PI / 360)) * 2 < 0.06, wait ? 'divide the distance to V min by λ, and put your dot there' : known(r.part) ? `on the ruler: ${n_(r.dmin, 1)} ÷ ${n_(r.lambda, 1)} = ${plain(r.part)} of a wavelength` : 'needs the distance to V min, and λ');
    const Gt = r.GL && (Math.abs(r.GL[1]) < 1e-3 ? n_(r.GL[0]) : `${n_(r.G)}\\,e^{${r.theta < 0 ? '-' : ''}j${deg(Math.abs(r.theta))}}`), Gp = Gt && (/^-/.test(Gt) ? `(${Gt})` : Gt), big = r.z && E.size(r.z) > 1e4, zL = truth.zL;
    // The load itself only shows when the dot agrees with these readings: the map first, and then the same with a formula
    const agree = r.z && (s.opened || s.mark && E.size(E.sub(s.mark, r.GL)) < 0.06), why = wait ? 'read it off the map first, with your dot' : 'your dot and your readings don’t agree yet';
    add('From the echo to the load', '7.2', done, [`z_L=\\frac{1+${GL}}{1-${GL}}`, ...r.z && !wait ? [`=\\frac{1+${e_(Gp)}}{1-${e_(Gp)}}`] : []], agree ? zof(r.z) : undefined, zof(zL), close, !r.z || agree ? 'what the map does for you' : why, true);
    add('In ohms', '7.1', done, ['Z_L=z_L\\,Z_0', ...agree ? [`=${big ? '\\infty' : wrap(r.z)}\\times${box.Z0}`] : []], agree ? Zof(scaled(r.z)) : undefined, Zof(box.Z), close, 'times the line', true);
    lines = listEquations($('equations'), list, true);
    let all = true; for (const l of lines) { put(l.eHow, l.how); put(l.eChip, s.opened ? l.real : 'shut'); l.eChip.className = 'chip' + (!s.opened ? ' none' : l.ok ? ' ok' : ''); if (!l.ok) all = false; } fit(lines);
    $('verdict').innerHTML = !s.opened ? '<b>Your readings, step by step.</b> The box on the right of each step stays shut until you open the load.' : all ? '<b>The box is open.</b> Every step agrees with what’s inside.' : found() ? '<b>The box is open.</b> You found the load. A step without a tick is a little off.' : '<b>The box is open.</b> Look at the first step without a tick.';
  }
  const polarAngle = t => { const a = t.theta * 180 / Math.PI; return a <= -179.95 ? 180 : a; };

  // ---------- Drawing only when something changes, and the sweep
  let raf = 0, last = 0, stale = true;
  const frame = now => {
    raf = 0; const dt = Math.min(50, Math.max(0, now - last)) / 1000; last = now;
    if (sweeping) { move(s.d + 62 * dt); if (s.d >= SLOT) stopSweep(); stale = true; }
    if (stale) { drawLine(); if (!sweeping || !place) drawChart(); stale = false; } if (sweeping && !raf) raf = requestAnimationFrame(frame);
  };
  const refresh = () => { stale = true; if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  function startSweep() { if (still.matches) { trace.fill(1); move(SLOT); return; } if (s.d >= SLOT) { s.d = 0; trace[0] = 1; } sweeping = true; put($('go'), 'Stop'); refresh(); }
  function stopSweep() { if (!sweeping) return; sweeping = false; s.d = Math.round(s.d * 10) / 10; put($('go'), 'Sweep'); showProbe(); refresh(); }

  // ---------- Events
  $('walk').addEventListener('input', e => { stopSweep(); move(+e.target.value); });
  $('go').addEventListener('click', () => sweeping ? stopSweep() : startSweep());
  const newBox = () => setBox(String(1000 + Math.floor(9000 * Math.random())));
  for (const key of Object.keys(NOTE)) $('m-' + key).addEventListener('click', () => { stopSweep(); s.notes[key] = { d: s.d, v: meter(s.d) }; s.hint = ''; build(); refresh(); });
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.box) setBox(b.dataset.box);
    if (b.dataset.key) { show[b.dataset.key] = !show[b.dataset.key]; build(); refresh(); }
  });
  $('new').addEventListener('click', newBox);
  $('number').addEventListener('change', e => { const n = Math.round(number(e.target.value)); if (n >= 1 && n <= 99999) setBox(String(n)); else e.target.value = BOXES[s.box] ? '' : s.box; });
  $('swap').addEventListener('click', () => { stopSweep(); s.shorted = !s.shorted; wire(); });
  const openBox = () => { s.opened = true; s.hint = ''; if (s.shorted) { s.shorted = false; wire(); } build(); refresh(); };
  $('open').addEventListener('click', () => { if (s.opened) { s.opened = false; build(); refresh(); } else if (found()) openBox(); else { s.missed = true; s.hint = hint(results()); build(); } });
  $('show').addEventListener('click', openBox);
  for (const [id, step] of [['left', 0.1], ['right', -0.1]]) $(id).addEventListener('click', () => { stopSweep(); move(Math.round(10 * (s.d + step)) / 10); });
  // The dot: dragged on the map, moved with the arrow keys, or typed in ohms. Near the pink circle it keeps to the circle.
  const setMark = g => {
    const a = E.size(g), { G } = results(); if (a > 1) g = E.times(g, 1 / a);
    if (G !== undefined && a > 0.02 && Math.abs(Math.min(a, 1) - G) < 0.045) g = E.times(g, G / E.size(g));
    s.mark = g; s.hint = ''; build(); refresh();
  };
  drag('chart', (x, w, y) => { if (place) setMark([(x - place.cx) / place.R, (place.cy - y) / place.R]); }, (x, w, y) => { if (!place || !s.mark) return false; return Math.hypot(place.cx + place.R * s.mark[0] - x, place.cy - place.R * s.mark[1] - y) < 32; });
  $('chart').addEventListener('keydown', e => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!step) return; e.preventDefault();
    const g = E.add(s.mark || [0, 0], E.times(step, e.shiftKey ? 0.1 : 0.01)), a = E.size(g); s.mark = a > 1 ? E.times(g, 1 / a) : g; s.hint = ''; build(); refresh();
  });
  for (const id of ['aR', 'aX']) {
    $(id).addEventListener('focus', e => e.target.select());
    $(id).addEventListener('change', () => { s.hint = ''; const both = impedance($(id).value); if (both) { s.mark = E.toEcho(E.times(both, 1 / box.Z0)); build(); refresh(); return; } const R = /^(open|inf|∞)/i.test($('aR').value.trim()) ? Infinity : number($('aR').value || '0'), X = number($('aX').value || '0'); if (!Number.isNaN(R) && !Number.isNaN(X)) s.mark = E.toEcho(R === Infinity ? [Infinity, 0] : [Math.max(0, R) / box.Z0, X / box.Z0]); build(); refresh(); });
  }
  drag('line', (x, w) => { const { x0, x1 } = layout(w); stopSweep(); move(Math.round(2 * SLOT * Math.min(1, Math.max(0, (x1 - x) / (x1 - x0)))) / 2); }, (x, w, y) => y < 80 && Math.abs(x - layout(w).X(s.d)) < 50);
  taskBar(({ task: set, to }, byGuess) => { const { box: name } = JSON.parse(set); if (byGuess && name === s.box) return; name === 'new' ? newBox() : setBox(name); $(to || 'bench').scrollIntoView(); });

  // ---------- Start
  texOnPage(); const asked = new URLSearchParams(location.search).get('box'); setBox(BOXES[asked] || /^[1-9]\d{0,4}$/.test(asked) ? asked : 'A');
  const resized = new ResizeObserver(list => { for (const e of list) boxes.set(e.target, { w: e.contentRect.width, h: e.contentRect.height }); fit(lines); refresh(); });
  for (const id of ['line', 'chart']) resized.observe($(id));
  document.fonts?.ready.then(() => fit(lines)); document.fonts?.load('italic 17px KaTeX_Math').then(refresh, () => {}); document.fonts?.load('17px KaTeX_Main').then(refresh, () => {});
}
