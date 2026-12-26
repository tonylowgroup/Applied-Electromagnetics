// Lab 6, the page: the shapes and their settings, the probe, the closed surface, the two graphs, and the equations beside the
// lab's readings. The physics is in field-engine.js, the 3D picture in field-view.js, and what the labs share in lab-kit.js.
{
  const F = FieldEngine, W = FieldView, { $, INK, neat, round3, plain, unit, number, put, fill, n_, tex, boxes, sheet, stroke, curve, say, dot, listEquations, compare, fit, texOnPage, taskBar } = LabKit;
  const still = matchMedia('(prefers-reduced-motion: reduce)'), AMBER = '#ffb347', TEAL = '#5fd0b8', HALO = 'rgba(25,26,29,.82)', nC = 1e-9, RAD = Math.PI / 180;

  // ---------- The shapes, with the lectures' own numbers, and a good place for the probe. Lengths are in cm and charges in nC,
  // nC/m or nC/m²
  const SIZE = { a: ['a', 'Radius', 'cm', 2, 30, 0.5], d: ['d', 'Distance', 'cm', 2, 40, 0.5] }, ONE = ['q', 'Charge', 'nC', -5, 5, 0.1];
  const SHAPES = {
    point: { set: { q: 1, t: 90 }, knobs: { q: ONE }, fit: 'ball', parts: s => [{ kind: 'point', q: s.q * nC, z: 0 }] },
    line: { set: { q: 5, l: Infinity, t: 90 }, knobs: { q: ['\\rho_l', 'Charge', 'nC/m', -20, 20, 0.5], l: ['\\ell', 'Length', 'cm', 5, 100, 1] }, fit: 'can', parts: s => [{ kind: 'line', q: s.q * nC, l: s.l / 100, z: 0 }] },
    sheet: { set: { q: 16, a: Infinity, t: 0 }, knobs: { q: ['\\rho_s', 'Charge', 'nC/m²', -50, 50, 1], a: ['a', 'Radius', 'cm', 5, 100, 1] }, fit: 'box', parts: s => [{ kind: 'disc', q: s.q * nC, a: s.a / 100, z: 0 }] },
    shell: { set: { q: 1, a: 10, R: 15, t: 90 }, knobs: { q: ONE, a: SIZE.a }, fit: 'ball', parts: s => [{ kind: 'shell', q: s.q * nC, a: s.a / 100, z: 0 }] },
    ball: { set: { q: 1, a: 10, R: 15, t: 90 }, knobs: { q: ONE, a: SIZE.a }, fit: 'ball', parts: s => [{ kind: 'ball', q: s.q * nC, a: s.a / 100, z: 0 }] },
    ring: { set: { q: 1, a: 10, t: 0 }, knobs: { q: ONE, a: SIZE.a }, parts: s => [{ kind: 'ring', q: s.q * nC, a: s.a / 100, z: 0 }] },
    two: { set: { q: 1, q2: -1, d: 20, R: 20, t: 90 }, knobs: { q: ['q_1', 'Upper charge', 'nC', -5, 5, 0.1], q2: ['q_2', 'Lower charge', 'nC', -5, 5, 0.1], d: SIZE.d }, parts: s => [{ kind: 'point', q: s.q * nC, z: s.d / 200 }, { kind: 'point', q: s.q2 * nC, z: -s.d / 200 }] },
    sheets: { set: { q: 16, d: 30, a: Infinity, R: 10, t: 0 }, knobs: { q: ['\\rho_s', 'Charge', 'nC/m²', -50, 50, 1], d: SIZE.d, a: ['a', 'Radius', 'cm', 5, 100, 1] }, parts: s => [{ kind: 'disc', q: s.q * nC, a: s.a / 100, z: -s.d / 200 }, { kind: 'disc', q: -s.q * nC, a: s.a / 100, z: s.d / 200 }] },
    cable: { set: { q: 5, a: 2, b: 25, t: 90 }, knobs: { q: ['\\rho_l', 'Charge', 'nC/m', -20, 20, 0.5], a: ['a', 'Wire’s radius', 'cm', 0.5, 4, 0.5], b: ['b', 'Shield’s radius', 'cm', 5, 40, 1] }, fit: 'can', parts: s => [{ kind: 'tube', q: s.q * nC, a: s.a / 100, z: 0 }, { kind: 'tube', q: -s.q * nC, a: s.b / 100, z: 0 }] },
  };
  const VIEWS = { angle: [-0.6, 0.36], side: [0, 0], top: [0, Math.PI / 2] }, FAR = [20, 40, 80, 160, 320];

  // ---------- State. The probe is R cm from the middle, t degrees down from the z axis. The closed surface has its size and its
  // centre in cm. B is how far one can see. `side` is -1 when the probe was dragged across the axis: every shape looks the same there.
  // `cover` hides what a task asks for until there's a prediction: 'all', 'lines' (the field lines too), 'flux' (only what goes through
  // the closed surface), 'change' (nothing yet, but 'flux' as soon as the surface or a charge changes) or, on the first page, 'far' (only
  // “twice as far”). While all is covered, the net flux stays in view until the surface changes: `known`
  const start = { shape: 'point', R: 10, t: 90, B: 40, S: 'none', size: 10, x: 0, z: 0 };
  const s = { ...start, ...SHAPES.point.set }, show = { lines: true, arrows: false, volts: false, slice: false, pieces: false, log: false };
  const view = { yaw: VIEWS.angle[0], pitch: VIEWS.angle[1] };
  let parts, scene = [], q = {}, flux = null, scale = 1, step = 0, fitted = false, turning = false, walking = false, held = null, curves = null, side = 1, cover = null, known = true, chain = 1;
  const cm = v => plain(v, 1) + ' cm', p4 = v => plain(Number(v.toPrecision(4)), 9), hidden = () => cover === 'all' || cover === 'lines', shut = () => hidden() || cover === 'flux', asked = () => cover && cover !== 'far', big = v => Math.abs(v) >= 9999.5 ? Number(v.toPrecision(3)).toLocaleString('en').replaceAll(',', ' ') : round3(v), volts = v => neat(big(v)) + ' V/m', nano = v => neat(round3(v / nC)) + ' nC', cap = (v, a, b) => Math.min(b, Math.max(a, v));
  unit.field = v => volts(Math.abs(v) < 5e-4 ? 0 : v); unit.volt = v => neat(big(Math.abs(v) < 5e-4 ? 0 : v)) + ' V'; unit.charge = v => nano(Math.abs(v) < 5e-13 ? 0 : v);
  const place = (R = s.R, t = s.t) => [Math.abs(t % 180) < 1e-9 ? 0 : R / 100 * Math.sin(t * RAD), Math.abs(t - 90) < 1e-9 ? 0 : R / 100 * Math.cos(t * RAD)], out = () => [Math.sin(s.t * RAD), Math.cos(s.t * RAD)];
  const S = () => ({ kind: s.S, s: s.size / 100, x: s.x / 100, z: s.z / 100 }), along = () => s.t === 0 || s.t === 180, across = () => s.t === 90;
  // The closed surface through the probe that suits the shape. The field goes through all of it, or through so many flat lids
  function fitting() {
    const [r, z] = place(), kind = SHAPES[s.shape].fit || 'ball', c = v => Math.round(v * 1e8) / 1e6, box = (from, lids) => ({ S: 'box', size: c(Math.abs(z - from)), x: c(side * r), z: c(from), lids });
    if (F.endless(parts) && s.shape === 'sheets') return Math.abs(z) < s.d / 200 ? box(-s.d / 200, 1) : box(0, 2);      // between two sheets: around the lower one, with one lid outside
    return kind === 'box' ? box(0, 2) : { S: kind, size: c(kind === 'can' ? r : s.R / 100), x: 0, z: 0 };
  }
  const surfaceFits = () => { // is that the surface, and has the field the same size wherever it goes through?
    if (s.R === 0 || !F.endless(parts) && !['point', 'ball', 'shell'].includes(s.shape)) return null;
    const f = fitting(), near = (a, b) => Math.abs(a - b) < 1e-4; return s.S === f.S && near(s.size, f.size) && (f.S === 'can' || near(s.z, f.z)) && (f.S === 'box' || near(s.x, f.x)) ? f : null;
  };

  // ---------- Work out what has changed: 'shape', 'surface', 'probe' or only the 'words'
  let written = 0, later = 0;
  const changed = () => { known = false; if (cover === 'change') cover = 'flux'; };
  function update(what, quick = false) {
    if (cover === 'far' && what === 'probe') cover = null;
    if (what === 'shape') { parts = SHAPES[s.shape].parts(s); const { q, q2 } = SHAPES[s.shape].set, first = SHAPES[s.shape].parts({ ...s, q, q2 }), size = t => Math.hypot(...F.field(first, ...place(s.B / 4, t))); scale = 0.3 * s.B / 100 / (Math.max(size(90), size(0)) || 1); curves = null; }
    if (what === 'shape' || what === 'surface' || fitted) measureFlux(quick);
    if (what === 'shape') picture();
    readProbe(); if (what === 'probe' || fitted) curves = null;
    showSettings(); refresh();
    clearTimeout(later); if (quick && performance.now() - written < 140) { later = setTimeout(() => update('words'), 150); return; }
    written = performance.now(); writeEquations(); if (!quick) remember();
  }
  function picture() {
    const B = s.B / 100, slice = show.slice; scene = [...W.axes(B), ...W.body(parts, B)]; step = 0;
    if (show.lines && cover !== 'lines') scene.push(...W.lineItems(W.lines(parts, B, { slice }), B, show.pieces ? 0.4 : 1));
    if (show.arrows && cover !== 'lines') scene.push(...W.arrows(parts, B, { slice }));
    if (show.volts && cover !== 'lines') { const h = W.heights(parts, B); step = h.step; scene.push(...h.items); }
  }
  function measureFlux(quick) {
    if (fitted) fitSize(); if (s.S === 'none') { flux = null; return; }
    const at = S(); flux = F.flux(parts, at, quick); flux.on = F.touches(parts, at); flux.Q = F.inside(parts, at, quick); flux.items = W.surface(flux.tiles);
  }
  function readProbe() {
    const [r, z] = place(), u = out(), e = F.add(parts, r, z), on = parts.some(p => p.q && F.gap(p, r, z) < (p.kind === 'point' || p.kind === 'line' || p.kind === 'ring' ? 2e-3 : 1e-7) && p.kind !== 'ball'), twice = place(2 * s.R), two = F.add(parts, ...twice), sure = parts.every(p => !p.q || p.kind === 'ball' || F.gap(p, ...twice) > 1e-6), size = Math.hypot(e.Er, e.Ez);
    q = { ...e, r, z, on, size, ER: e.Er * u[0] + e.Ez * u[1], V: e.V === null || on ? F.potential(parts, r, z) : e.V, far: size > 1e-6 && s.R && sure ? Math.hypot(two.Er, two.Ez) / size : null };
  }

  // ---------- Settings on the page
  const word = v => v === Infinity ? 'endless' : neat(plain(v, 2)), most = k => k[4] + (k[0] === '\\ell' || (k[0] === 'a' && k[4] === 100) ? k[5] : 0);
  function makeKnobs() { // the settings of a shape
    $('knobs').innerHTML = Object.entries(SHAPES[s.shape].knobs).map(([key, k]) => `<div><label for="${key}">${k[1]}</label><span class="val"><i class="tex"></i><input id="${key}" inputmode="${most(k) > k[4] ? 'text' : 'decimal'}" autocomplete="off"><em>${k[2]}</em></span><input type="range" id="${key}-r" min="${k[3]}" max="${most(k)}" step="${k[5]}" aria-label="${k[1]}, in ${k[2]}"></div>`).join('');
    Object.entries(SHAPES[s.shape].knobs).forEach(([key, k], j) => { tex($('knobs').querySelectorAll('.tex')[j], k[0]); wire(key, quick => { changed(); update('shape', quick); }); });
  }
  const PLACE = { R: ['R', '', 'cm', 0, 40, 0.5], t: ['\\theta', '', '°', 0, 180, 5], size: ['', '', 'cm', 1, 40, 0.5], x: ['x', '', 'cm', -40, 40, 0.5], z: ['z', '', 'cm', -40, 40, 0.5] };
  const rule = key => { const k = [...(SHAPES[s.shape].knobs[key] || PLACE[key])]; if (['R', 'size', 'x', 'z'].includes(key)) { k[4] = s.B; if (k[3] < 0) k[3] = -s.B; } return k; };
  function set(key, v) { const k = rule(key); s[key] = v > k[4] ? (most(k) > k[4] ? Infinity : k[4]) : Math.round(Math.max(k[3], v) * 100) / 100 || 0; }
  function wire(key, act) {
    const box = $(key), bar = $(key + '-r');
    bar.addEventListener('input', () => { stop(); set(key, +bar.value); act(true); });
    bar.addEventListener('change', () => act(false));
    box.addEventListener('focus', () => box.select());
    box.addEventListener('keydown', e => { if (e.key === 'Enter') box.blur(); });
    box.addEventListener('change', () => { stop(); const v = /^(end|inf|∞)/i.test(box.value.trim()) ? Infinity : number(box.value); if (!Number.isNaN(v)) set(key, v); box.blur(); act(false); });
  }
  function showSettings() {
    for (const key of [...Object.keys(SHAPES[s.shape].knobs), ...Object.keys(PLACE)]) {
      const box = $(key), bar = $(key + '-r'), k = rule(key); if (document.activeElement !== box) box.value = word(s[key]);
      if (PLACE[key]) { bar.min = k[3]; bar.max = k[4]; } bar.value = s[key] === Infinity ? most(k) : s[key]; fill(bar); bar.setAttribute('aria-valuetext', s[key] === Infinity ? 'endless' : `${word(s[key])} ${k[2]}`);
    }
    const w = $('walk'); w.max = s.B; w.value = s.R; fill(w); w.setAttribute('aria-valuetext', cm(s.R) + ' from the middle');
    for (const b of document.querySelectorAll('[data-shape]')) b.setAttribute('aria-pressed', b.dataset.shape === s.shape);
    for (const b of document.querySelectorAll('[data-surface]')) b.setAttribute('aria-pressed', b.dataset.surface === s.S);
    for (const b of document.querySelectorAll('[data-key]')) b.setAttribute('aria-pressed', show[b.dataset.key]);
    $('surface-knobs').hidden = $('through').hidden = s.S === 'none'; $('fit').setAttribute('aria-pressed', fitted); $('nearer').disabled = s.B === FAR[0]; $('further').disabled = s.B === FAR.at(-1); put($('range'), `You see ${s.B} cm each way`); $('how').hidden = !!asked();
    // What the probe reads
    const veil = hidden(); $('probe-reads').hidden = veil; $('veil').hidden = !veil; $('equations').hidden = veil;
    put($('walk-out'), `${cm(s.R)}: ${veil ? '?' : q.on ? 'on the charge' : volts(q.size)}`); put(document.querySelector('[for=size]'), { ball: 'Radius', can: 'Radius', box: 'Half a side' }[s.S] || 'Size');
    if (s.S !== 'none') put($('through-what'), { ball: `the sphere\n${cm(s.size)} in radius`, can: `the cylinder\n${cm(s.size)} in radius, ${cm(2 * s.size)} high`, box: `the box\nwith sides of ${cm(2 * s.size)}`, balloon: 'the balloon' }[s.S]);
    put($('q-E'), q.on ? 'on the charge' : volts(q.size < 5e-4 ? 0 : q.size)); put($('q-way'), q.on || q.size < 5e-4 ? '' : points()); put($('q-V'), q.on && !['ball', 'shell'].includes(parts[0].kind) && parts[0].kind !== 'disc' ? '' : unit.volt(q.V));
    put($('q-far'), cover === 'far' ? '?' : q.far === null || q.on || q.size < 5e-4 ? '' : plain(q.far * 100, q.far < 0.1 ? 1 : 0) + '%');
    const net = !shut() || hidden() && known; $('flux-veil').hidden = net; $('f-net').parentNode.hidden = !net; for (const id of ['f-out', 'f-in']) $(id).parentNode.hidden = shut();
    if (flux) { put($('f-out'), flux.on ? '?' : nano(flux.out)); put($('f-in'), flux.on ? '?' : nano(-flux.into)); put($('f-net'), flux.on ? '?' : unit.charge(flux.net)); $('f-net').parentNode.className = flux.on ? '' : flux.net > 5e-13 ? 'more' : flux.net < -5e-13 ? 'less' : ''; }
    put($('space-note'), note());
  }
  function points() { // the direction of the field, in words
    const u = out(), c = q.ER / q.size, up = q.Ez / q.size, side = q.Er > 0 ? 'out' : 'in';
    if (up > 0.9995) return 'straight up'; if (up < -0.9995) return 'straight down'; if (F.endless(parts) || s.R && Math.abs(c) > 0.9995) return `straight ${side}`;
    return Math.abs(up) < 0.02 ? 'sideways' : `${up > 0 ? 'up' : 'down'} and ${side}`;
  }
  const NOTE = { point: 'Every sphere around the charge is crossed by the same number of lines.', line: 'From above, the lines are a star. From the side, they’re a ladder.', sheet: 'The lines can’t spread, so the field doesn’t get weaker.', shell: 'No line begins inside, and none goes in.', ball: 'Lines begin everywhere in the ball, because there’s charge everywhere.', sheets: 'Between the sheets the two fields add up. Outside they cancel.' };
  function note() {
    if (cover === 'all' && show.volts) return 'The plane shows the potential as a height. The field stays hidden until your prediction.';
    if (shut()) return 'First your prediction, in the task. Until then, what gives the answer away stays hidden.';
    if (cover === 'far') return 'And twice as far away, what’s left of the field? Pull the probe out to see, or predict it in task 1.';
    if (show.volts) return step ? `The plane shows the potential: teal above zero, pink below it. One line for every ${plain(step, 4)} V.` : 'There is no potential difference to show.';
    if (flux) return flux.on ? 'The charge sits right on the surface. Make the surface a little larger or smaller.' : flux.out - flux.into < 1e-13 ? 'No field goes through this surface.' : 'Teal tiles let the field out, and pink ones let it in.';
    if (show.pieces) return 'The violet dots are pieces of the charge. The violet arrows are their fields at the probe, tip to tail.';
    if (show.arrows && !show.lines) return 'All arrows have the same length. The brighter one is, the stronger is the field there.';
    if (!parts.some(p => p.q)) return 'No charge, no field.';
    if (s.shape === 'ring') return `In the middle, the pieces ${s.q > 0 ? 'push' : 'pull'} equally in all directions.`; if (s.shape === 'cable') return `Every line runs from the ${s.q > 0 ? 'wire to the shield' : 'shield to the wire'}. None gets out.`;
    if (s.shape === 'two') return !s.q || !s.q2 ? 'Only one charge is left, so the lines are a star.' : s.q * s.q2 > 0 ? 'Two charges of the same sign: no line goes from one to the other.' : s.q === -s.q2 ? 'Lines begin on plus and end on minus.' : 'Lines begin on plus and end on minus. The larger charge has some left over, and they go on for ever.';
    if (s.shape === 'line' && s.l < Infinity) return 'The further away, the more it looks like a single point.'; if (s.shape === 'sheet' && s.a < Infinity) return 'Close by it’s like an endless sheet. Far away it’s like a point.'; if (s.shape === 'sheets' && s.a < Infinity) return 'At the edge, the lines bulge out.';
    return NOTE[s.shape];
  }
  function remember() { try { const base = { ...start, ...SHAPES[s.shape].set, shape: 'point' }, x = {}; for (const k of ['shape', ...Object.keys(SHAPES[s.shape].knobs), 'R', 't', 'B', ...s.S === 'none' ? [] : ['S', 'size', 'x', 'z']]) if (s[k] !== base[k]) x[k] = s[k] === Infinity ? 'endless' : s[k]; const u = new URLSearchParams(x).toString(); history.replaceState(null, '', u ? '?' + u : location.pathname); } catch { /* not allowed in some frames */ } }
  function recall() {
    const u = new URLSearchParams(location.search), w = u.get('shape'); if (SHAPES[w]) { s.shape = w; Object.assign(s, SHAPES[w].set); } if (FAR.includes(+u.get('B'))) s.B = +u.get('B'); if (['ball', 'can', 'box', 'balloon'].includes(u.get('S'))) s.S = u.get('S');
    for (const key of [...Object.keys(SHAPES[s.shape].knobs), ...Object.keys(PLACE)]) if (u.has(key)) { const v = u.get(key) === 'endless' ? Infinity : number(u.get(key)); if (!Number.isNaN(v)) set(key, v); }
  }
  function choose(shape, more = {}) { stop(); const { look, keys, cover: hide = null, ...rest } = more; cover = hide; known = true; side = 1; chain = 1; Object.assign(s, SHAPES[shape].set, rest, { shape }); for (const k of ['q', 'a', 'l', 'd', 'b']) if (s[k] === 'endless') s[k] = Infinity; fitted = false; for (const k in back) delete back[k]; makeKnobs(); if (look) turnTo(look); if (keys) for (const k of Object.keys(show)) show[k] = keys.includes(k); update('shape'); }
  function fitSize() { const { S, size, x, z } = fitting(); Object.assign(s, { S, size: Math.max(0.5, size), x, z }); }

  // ---------- The picture
  let cam = null; const screen = p => { const a = cam.at(p); return [a[0], a[1]]; };
  function arrow(g, a, b, color, width, size) { const len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 1.5) return; const k = Math.min(size, len * 0.6), ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len, c = [b[0] - ux * k, b[1] - uy * k]; stroke(g, color, width, [a, c]); g.fillStyle = color; g.beginPath(); g.moveTo(...b); g.lineTo(c[0] - uy * k * 0.52, c[1] + ux * k * 0.52); g.lineTo(c[0] + uy * k * 0.52, c[1] - ux * k * 0.52); g.fill(); }
  function drawSpace() {
    const c = sheet('space'); if (!c) return; const { g, w, h } = c, B = s.B / 100; cam = W.camera(view, B, w, h);
    const P = [side * q.r, 0, q.z], p = screen(P), O = screen([0, 0, 0]);
    W.paint(g, cam, [...scene, ...flux ? shut() ? W.surface(flux.tiles.map(t => ({ ...t, D: 0 }))) : flux.items : []]);
    if (s.S !== 'none') { const m = screen([s.x / 100, 0, s.z / 100]); g.strokeStyle = TEAL; g.lineWidth = 2; g.beginPath(); g.arc(...m, 13, 0, 7); g.stroke(); }
    // The probe: its distance from the middle, the arrow of the field, and, if asked for, the pieces it's made of
    stroke(g, 'rgba(244,244,244,.75)', 1.5, [O, p], [5, 5]);
    if (!q.on && !hidden()) {
      const long = cap(q.size * scale, 0.09 * B, 0.75 * B) / (q.size || 1), over = ([x, y, z]) => [side * x, side * y, z];
      if (show.pieces) {
        const list = W.groups(parts, q.r, q.z).map(f => ({ E: over(f.E), c: over(f.c) })), much = Math.max(...list.map(f => Math.hypot(...f.E))) * long, k = q.size > 1e-3 * much / long ? long : 0.22 * B / (much / long || 1); let at = P;
        if (list.length <= 17) for (const f of list) { const a = screen(f.c.map(v => Math.max(-1.2 * B, Math.min(1.2 * B, v)))); stroke(g, 'rgba(157,123,240,.4)', 1, [a, p]); }
        for (const f of list) { const a = f.c; if (Math.hypot(...a) < 1.1 * B) dot(g, ...screen(a), 3.4, INK.fwd); }
        list.forEach((f, j) => { const part = cap(chain * list.length - j, 0, 1); if (!part) return; const to = at.map((v, i) => v + f.E[i] * k * part); arrow(g, screen(at), screen(to), '#b79df6', 2, 7); at = to; });      // one after the other
      }
      const tip = [P[0] + side * q.Er * long, 0, P[2] + q.Ez * long], T = screen(tip); if (q.size > 1e-3) { g.save(); g.shadowColor = '#191a1d'; g.shadowBlur = 5; arrow(g, p, T, AMBER, 4, 14); g.restore(); }
      const right = T[0] >= p[0] - 4, name = `{E} = ${volts(q.size < 5e-4 ? 0 : q.size)}`, some = q.size > 1e-3, by = some && Math.abs(T[1] - p[1]) < 20 ? 15 : -99, want = some ? right ? Math.max(T[0] + 10, p[0] + by) : Math.min(T[0] - 10, p[0] - by) : p[0] + 12, room = 8.4 * name.length - 10, x = right ? Math.min(want, w - room) : Math.max(want, room), y = cap((!some ? p[1] - 14 : x === want ? T[1] : Math.min(T[1], p[1]) - 20) + 5, 18, h - 8); say(g, name, x, y, { color: AMBER, weight: 800, align: right ? 'left' : 'right', halo: HALO });      // above the arrow, where there's no room beside it
    }
    dot(g, ...p, 9, '#191a1d'); dot(g, ...p, 7, '#fff'); dot(g, ...p, 2.6, '#191a1d');
    if (s.R > 0.02 * s.B) {
      const m = [(O[0] + p[0]) / 2, (O[1] + p[1]) / 2], d = Math.hypot(p[0] - O[0], p[1] - O[1]) || 1, name = `{R} = ${cm(s.R)}${['ball', 'shell'].includes(s.shape) && s.R < s.a ? ', inside' : ''}`, steep = Math.abs(p[1] - O[1]) > Math.abs(p[0] - O[0]);
      if (d > 60) say(g, name, m[0] - (p[1] - O[1]) / d * 14, m[1] + Math.abs(p[0] - O[0]) / d * 20 + 4, { size: 14, align: steep ? 'left' : 'center', halo: HALO }); else say(g, name, p[0], p[1] + 27, { size: 14, align: 'center', halo: HALO });
    }
    // A length of a quarter of what one can see, as it is in the middle
    const L = s.B / 4, px = cam.S * L / 100; stroke(g, INK.soft, 1.5, [[12, h - 20], [12, h - 14], [12 + px, h - 14], [12 + px, h - 20]]); say(g, `${L} cm`, 12 + px / 2, h - 22, { size: 13, color: INK.soft, align: 'center', weight: 500 });
  }

  // ---------- The field and the potential along the walk
  const nice = v => { const p = 10 ** Math.floor(Math.log10(v)), m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; };
  const least = () => s.B / 100;                                          // where the log scale begins
  function sample() { // both along the ray through the probe
    const N = 480, E = [], V = [], clear = []; for (let j = 0; j <= N; j++) { const R = s.B * Math.max(j, 0.3) / N, [r, z] = place(R), e = F.field(parts, r, z); V.push(F.potential(parts, r, z)); clear.push(Math.min(...parts.map(p => p.q && ['point', 'line', 'ring'].includes(p.kind) ? F.gap(p, r, z) : Infinity)) * 100 / s.B); E.push(clear[j] < 1e-6 ? Infinity : Math.hypot(...e)); }
    const top = (list, least) => Math.max(0, ...list.filter((v, j) => clear[j] > least)), high = 1.15 * top(E, 0.16) || 1, vs = V.filter((v, j) => clear[j] > 0.1), hi = Math.max(0, ...vs), lo = Math.min(0, ...vs), flat = !(hi - lo > 1e-3), pad = flat ? 1 : 0.08 * (hi - lo);      // close to a point or a thin line, the field grows without end
    const all = top(E, 0.0095), some = E.filter((v, j) => v > 1e-6 && j >= N / 100);
    return { E, V, N, top: high, logs: [Math.max(all / 1e5, Math.min(all / 30, 0.7 * Math.min(all, ...some))) || 0.1, 1.3 * all || 1], hi: hi + (hi || flat ? pad : 0.25 * pad), lo: lo - (lo || flat ? pad : 0) };
  }
  function frameOf(c, lo, hi, unitName, logs) {
    const { g, w, h, small } = c, x0 = small ? 50 : 58, x1 = w - 12, y0 = 24, y1 = h - 28, min = least(), X = logs ? R => x0 + (x1 - x0) * Math.log(Math.max(R, min) / min) / Math.log(s.B / min) : R => x0 + (x1 - x0) * R / s.B, Y = logs ? v => y1 - (y1 - y0) * Math.log(Math.max(v, lo / 9) / lo) / Math.log(hi / lo) : v => y1 - (y1 - y0) * (v - lo) / (hi - lo), tag = { size: 13, color: INK.soft, weight: 500 };
    const xs = logs ? [0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200].filter(v => v >= min && v <= s.B) : [0, 0.25, 0.5, 0.75, 1].map(f => f * s.B);
    for (const x of xs) { stroke(g, INK.rule, 1, [[X(x), y0], [X(x), y1]]); if (X(x) < x1 - 62) say(g, plain(x, 1), X(x), y1 + 17, { ...tag, align: 'center' }); }
    const ys = []; if (logs) for (let p = 10 ** Math.ceil(Math.log10(lo) - 1e-9); p <= hi * 1.001; p *= 10) ys.push(p); else { const st = nice((hi - lo) / 4.5); for (let v = Math.ceil(lo / st - 1e-9) * st; v <= hi + 1e-9 * st; v += st) ys.push(Math.abs(v) < 1e-9 * st ? 0 : v); }
    const digits = Math.max(0, -Math.floor(Math.log10(logs ? 1 : nice((hi - lo) / 4.5)) + 1e-9));
    for (const v of ys) { stroke(g, v === 0 ? INK.zero : INK.rule, v === 0 ? 1.4 : 1, [[x0, Y(v)], [x1, Y(v)]]); say(g, neat(logs && v < 1 ? String(Number(v.toPrecision(1))) : Math.abs(v) >= 1e6 ? plain(v / 1e6, 1) + 'M' : Math.abs(v) >= 9999.5 ? plain(v / 1000, 1) + 'k' : v.toFixed(logs ? 0 : digits)), x0 - 7, Y(v) + 5, { ...tag, align: 'right', color: v === 0 ? INK.zero : INK.soft }); }
    say(g, unitName, x0 - 7, 13, { ...tag, align: 'right' }); say(g, '{R} in cm', x1, y1 + 17, { ...tag, align: 'right' });
    return { x0, x1, y0, y1, X, Y, min };
  }
  const later_ = (g, a) => say(g, 'first your prediction', (a.x0 + a.x1) / 2, (a.y0 + a.y1) / 2, { align: 'center', color: INK.soft, halo: HALO });
  const clip = (g, a) => { g.save(); g.beginPath(); g.rect(a.x0, a.y0, a.x1 - a.x0, a.y1 - a.y0 + 1); g.clip(); };
  // Names in a graph. Each takes the first of its spots, [x, y, side], where it covers no other name and no curve
  function namer(g, a, curves) {
    const taken = [], meet = (p, q) => p[0] < q[2] && q[0] < p[2] && p[1] < q[3] && q[1] < p[3];
    return (text, spots, style) => {
      const size = style.size || 15, wide = text.replace(/[{}]/g, '').length * size * 0.55; let best = null;
      for (const [x, y, align] of spots) {
        const left = align === 'right' ? x - wide : x, box = [left, y - 0.8 * size, left + wide, y + 0.3 * size]; let cost = left < a.x0 || left + wide > a.x1 + 4 || box[1] < a.y0 - 12 || box[3] > a.y1 + 1 ? 30 : 0;
        for (const t of taken) if (meet(t, box)) cost += 20;
        for (const c of curves) if (c.some((p, j) => j && meet([Math.min(p[0], c[j - 1][0]), Math.min(p[1], c[j - 1][1]), Math.max(p[0], c[j - 1][0]) + 0.1, Math.max(p[1], c[j - 1][1]) + 0.1], box))) cost += 3;
        if (!best || cost < best.cost) best = { cost, x, y, align, box };
      }
      if (best.cost > (style.most ?? 99)) return; taken.push(best.box); say(g, text, best.x, best.y, { ...style, size, align: best.align, halo: HALO });
    };
  }
  const around = (x, y) => [[x + 10, y - 8, 'left'], [x - 10, y + 20, 'right'], [x - 10, y - 9, 'right'], [x + 10, y + 21, 'left'], [x + 10, y - 26, 'left'], [x - 10, y - 26, 'right']];
  function drawE() {
    const c = sheet('graph-e'); if (!c) return; const { g } = c, { E, N, top } = curves, logs = show.log, a = frameOf(c, ...logs ? curves.logs : [0, top], 'V/m', logs), seen = !logs || s.R >= a.min; if (hidden()) return later_(g, a); clip(g, a);
    const guides = cover || q.on || !(q.size > 1e-3) || !(s.R > 0) ? [] : s.shape === 'two' && s.q === -s.q2 ? [[2, '1/R²'], [3, '1/R³']] : [[1, '1/R'], [2, '1/R²']], at = j => s.B * Math.max(j, 0.3) / N, like = (n, R) => q.size * (s.R / R) ** n;
    for (const [n] of guides) curve(g, '#8b8f99', 1.5, logs ? a.min : s.B / 200, s.B, s.B / 200, R => [a.X(R), Math.max(-50, a.Y(like(n, R)))], [5, 5]);
    const line = []; for (let j = 0; j <= N; j++) if (!logs || at(j) >= a.min) line.push([a.X(at(j)), Math.max(a.y0 - 40, Math.min(a.y1 + 30, a.Y(E[j])))]);
    g.strokeStyle = AMBER; g.lineWidth = 3; g.beginPath(); for (const p of line) g.lineTo(...p); g.stroke(); g.restore();
    const name = namer(g, a, [line]);
    if (!q.on && seen) { // the probe, and the place twice as far away
      const x = a.X(s.R), y = Math.max(a.y0, a.Y(q.size)); stroke(g, 'rgba(244,244,244,.5)', 1.2, [[x, a.y0], [x, a.y1]]); dot(g, x, y, 7, '#191a1d'); dot(g, x, y, 5.5, '#fff'); const far = 2 * s.R <= s.B && s.R > 0.04 * s.B && q.far !== null && q.size > 1e-3 && !cover;
      name(volts(q.size < 5e-4 ? 0 : q.size), around(x, y), { color: AMBER, weight: 800 });
      if (far) { const X = a.X(2 * s.R), Y = Math.max(a.y0, a.Y(q.far * q.size)); dot(g, X, Y, 4.5, AMBER); name(`twice as far: ${plain(q.far * 100, q.far < 0.1 ? 1 : 0)}%`, [...[12, 30, 48, 66].map(up => [a.x1 - 2, Y - up, 'right']), [X + 4, Y - 12, 'left'], [a.x1 - 2, Y + 22, 'right'], [X - 8, Y + 20, 'right'], [X - 8, Y - 12, 'right'], [a.x1 - 2, a.y0 + 14, 'right']], { size: 14, weight: 700 }); }
    } else if (q.on) say(g, 'the probe is on the charge', (a.x0 + a.x1) / 2, a.y0 + 20, { align: 'center', color: INK.orange, halo: HALO });
    for (const [n, tx] of guides) { // is the field just like this one, all the way out?
      let same = s.R <= 0.75 * s.B; for (let j = Math.ceil(N * s.R / s.B); j <= N; j++) if (!(Math.abs(like(n, at(j)) / E[j] - 1) < 0.02)) same = false;
      const y = a.Y(like(n, s.B)); if (y < a.y0 + 8 || !same && Math.abs(y - a.Y(E[N])) < 7) continue; name(same ? 'just like ' + tx : 'like ' + tx, [[a.x1 - 2, y - 6, 'right'], [a.x1 - 2, y + 15, 'right'], [a.x1 - 2, y - 22, 'right'], [a.x1 - 2, y - 38, 'right'], ...same ? [54, 70, 86].map(up => [a.x1 - 2, y - up, 'right']) : []], { size: 13, color: same ? '#fff' : '#a5a9b3', weight: same ? 800 : 600, most: 10 });
    }
  }
  function drawV() {
    const c = sheet('graph-v'); if (!c) return; const { g } = c, { V, N, hi, lo } = curves, a = frameOf(c, lo, hi, 'V', false); if (hidden()) return later_(g, a); clip(g, a);
    const line = V.map((v, j) => [a.X(s.B * Math.max(j, 0.3) / N), Math.max(a.y0 - 40, Math.min(a.y1 + 40, a.Y(v)))]); g.strokeStyle = '#f4f4f4'; g.lineWidth = 3; g.beginPath(); for (const p of line) g.lineTo(...p); g.stroke();
    const L = 0.2 * s.B, slope = Array.from({ length: 21 }, (_, j) => s.R - L + 0.1 * L * j).filter(R => R >= 0 && R <= s.B).map(R => [a.X(R), a.Y(q.V - q.ER * (R - s.R) / 100)]), sloping = !q.on && Math.abs(q.ER) > 1e-3; if (sloping) stroke(g, AMBER, 3, slope);
    g.restore(); if (q.on && !Number.isFinite(q.V)) return; const x = a.X(s.R), y = cap(a.Y(q.V), a.y0, a.y1); dot(g, x, y, 7, '#191a1d'); dot(g, x, y, 5.5, '#fff'); if (q.on) return;
    const name = namer(g, a, [line, ...sloping ? [slope] : []]); name(unit.volt(q.V), around(x, y), { weight: 800 });
    name(Math.abs(q.ER) < 1e-3 * q.size ? 'level: the field points across your walk' : `slope ${neat(big(-q.ER || 0))} V/m`, [...around(x, y), [x + 10, y + 38, 'left'], [x - 10, y + 38, 'right'], [x + 10, y - 44, 'left']], { size: 14, color: AMBER, weight: 700 });
  }

  // ---------- The equations, with their numbers and the lab's readings
  let lines = [], shape = '';
  const E_ = (sub = '') => `\\textcolor{#9a5b00}{E${sub ? '_' + sub : ''}}`, D_ = '\\textcolor{#0b6e5c}{\\mathbf{D}}', e0 = '\\varepsilon_0', k4 = '4\\pi\\varepsilon_0', KN = '8.99\\!\\times\\!10^{9}', sq = v => `${n_(v, 4)}^2`, nn = v => `${p4(v)}\\!\\times\\!10^{-9}`, len = v => n_(v, 4), wrap = v => v < 0 ? `(${v})` : v;
  function theory() { // the field and the potential at the probe, as the lectures' formulas give them. None where there's no short one
    const [r, z] = place(), R = s.R / 100, a = s.a / 100, l = s.l / 100, d = s.d / 100, b = s.b / 100, k = F.K, qq = s.q * nC, half = qq / (2 * F.EPS0), sizeZ = Math.abs(z), dir = z < 0 ? -1 : 1, up = s.shape === 'sheets' ? 'z' : 'R', T = {};
    const field = (num, tex, val, sub = 'R', how) => { T.E = { num, tex, val, sub, how }; }, volt = (num, tex, val) => { T.V = { num, tex, val }; }, away = (Q, name, value, V = true) => { field('13.1', [`\\frac{${name}}{${k4}R^2}`, `${KN}\\times\\frac{${value}}{${sq(R)}}`], k * Q / R ** 2); if (V) volt('14.4', [`\\frac{${name}}{${k4}R}`, `${KN}\\times\\frac{${value}}{${len(R)}}`], k * Q / R); };
    if (s.shape === 'point' && R) away(qq, 'q', nn(s.q));
    if (s.shape === 'shell') { if (R >= a) away(qq, 'q', nn(s.q)); else { field('13.2', ['0', ''], 0, 'R', 'no charge inside any sphere that fits into the hollow'); volt('14.4', [`\\frac{q}{${k4}a}`, `${KN}\\times\\frac{${nn(s.q)}}{${len(a)}}`], k * qq / a); } }
    if (s.shape === 'ball') { if (R >= a) away(qq, 'q', nn(s.q)); else { field('13.2', [`\\frac{q}{${k4}}\\,\\frac{R}{a^3}`, `${KN}\\times\\frac{${nn(s.q)}\\times${len(R)}}{${n_(a, 4)}^3}`], k * qq * R / a ** 3); volt('14.1', [`\\frac{q}{${k4}a}\\,\\frac{3-R^2/a^2}{2}`, `${KN}\\times\\frac{${nn(s.q)}}{${len(a)}}\\times${n_((3 - (R / a) ** 2) / 2)}`], k * qq * (3 - (R / a) ** 2) / (2 * a)); } }
    if (s.shape === 'line') {
      if (l === Infinity) { if (r > 1e-9) { field('13.3', [`\\frac{\\rho_l}{2\\pi${e0}r}`, `\\frac{${nn(s.q)}}{2\\pi${e0}\\times${len(r)}}`], 2 * k * qq / r, 'r'); volt('14.1', [`\\frac{\\rho_l}{2\\pi${e0}}\\ln\\frac{1\\,\\text{m}}{r}`, `${n_(2 * k * qq, 1)}\\times\\ln\\frac{1}{${len(r)}}`], -2 * k * qq * Math.log(r)); } }
      else if (across() && R) { const w = Math.hypot(R, l / 2), Q = qq * l; field('13.1', [`\\frac{\\rho_l\\,\\ell}{${k4}\\,R\\sqrt{R^2+(\\ell/2)^2}}`, `${KN}\\times\\frac{${nn(s.q * l)}}{${len(R)}\\times${n_(w)}}`], k * Q / (R * w)); volt('14.4', [`\\frac{\\rho_l}{2\\pi${e0}}\\ln\\frac{\\ell/2+\\sqrt{R^2+(\\ell/2)^2}}{R}`, `${n_(2 * k * qq, 1)}\\times\\ln\\frac{${n_(l / 2 + w)}}{${len(R)}}`], 2 * k * qq * Math.log((l / 2 + w) / R)); }
      else if (along() && R > l / 2) { field('13.1', [`\\frac{\\rho_l\\,\\ell}{${k4}\\,(R^2-(\\ell/2)^2)}`, `${KN}\\times\\frac{${nn(s.q * l)}}{${n_(R * R - l * l / 4, 4)}}`], k * qq * l / (R * R - l * l / 4)); volt('14.4', [`\\frac{\\rho_l}{${k4}}\\ln\\frac{R+\\ell/2}{R-\\ell/2}`, `${n_(k * qq, 1)}\\times\\ln\\frac{${n_(R + l / 2)}}{${n_(R - l / 2)}}`], k * qq * Math.log((R + l / 2) / (R - l / 2))); }
    }
    if (s.shape === 'ring' && (along() || !R)) { const w2 = R * R + a * a; field('13.1', [`\\frac{q\\,R}{${k4}\\,(R^2+a^2)^{3/2}}`, `${KN}\\times\\frac{${nn(s.q)}\\times${len(R)}}{${n_(w2, 4)}^{3/2}}`], k * qq * R / w2 ** 1.5); volt('14.4', [`\\frac{q}{${k4}\\sqrt{R^2+a^2}}`, `${KN}\\times\\frac{${nn(s.q)}}{${n_(Math.sqrt(w2))}}`], k * qq / Math.sqrt(w2)); }
    if (s.shape === 'sheet') {
      if (a === Infinity) { if (sizeZ > 1e-9) { field('13.4', [`${dir < 0 ? '-' : ''}\\frac{\\rho_s}{2${e0}}`, `${dir < 0 ? '-' : ''}\\frac{${nn(s.q)}}{2\\times8.85\\!\\times\\!10^{-12}}`], dir * half, 'z'); volt('14.1', [`-\\frac{\\rho_s}{2${e0}}\\,|z|`, `-${wrap(n_(half, 1))}\\times${len(sizeZ)}`], -half * sizeZ); } }
      else if (along() && R) { const w = Math.hypot(R, a); field('13.1', [`\\frac{\\rho_s}{2${e0}}\\Big(1-\\frac{R}{\\sqrt{R^2+a^2}}\\Big)`, `${n_(half, 1)}\\times\\Big(1-\\frac{${len(R)}}{${n_(w)}}\\Big)`], half * (1 - R / w)); volt('14.4', [`\\frac{\\rho_s}{2${e0}}\\big(\\sqrt{R^2+a^2}-R\\big)`, `${n_(half, 1)}\\times(${n_(w)}-${len(R)})`], half * (w - R)); }
    }
    if (s.shape === 'sheets' && a === Infinity) { const inside = sizeZ < d / 2 - 1e-9; if (Math.abs(sizeZ - d / 2) > 1e-9) { field('13.4', inside ? [`\\frac{\\rho_s}{2${e0}}+\\frac{\\rho_s}{2${e0}}`, `\\frac{${nn(s.q)}}{8.85\\!\\times\\!10^{-12}}`] : [`\\frac{\\rho_s}{2${e0}}-\\frac{\\rho_s}{2${e0}}`, ''], inside ? 2 * half : 0, 'z', inside ? 'the probe: both sheets push the same way' : 'the probe: the two sheets cancel'); volt('14.1', inside ? [`-\\frac{\\rho_s}{${e0}}\\,z`, `-${wrap(n_(2 * half, 1))}\\times${wrap(len(z))}`] : [`\\mp\\frac{\\rho_s}{${e0}}\\,\\frac{d}{2}`, `${z > 0 ? '-' : ''}${wrap(n_(2 * half, 1))}\\times${len(d / 2)}`], -2 * half * (inside ? z : dir * d / 2)); } }
    if (s.shape === 'cable') { const mid = r >= a && r < b; field(mid ? '13.3' : '13.2', mid ? [`\\frac{\\rho_l}{2\\pi${e0}r}`, `\\frac{${nn(s.q)}}{2\\pi${e0}\\times${len(r)}}`] : ['0', ''], mid ? 2 * k * qq / r : 0, 'r', mid ? undefined : r < a ? 'no charge further in than the probe' : 'the wire and the shield add up to zero'); volt('14.1', mid ? [`\\frac{\\rho_l}{2\\pi${e0}}\\ln\\frac{b}{r}`, `${n_(2 * k * qq, 1)}\\times\\ln\\frac{${len(b)}}{${len(r)}}`] : r < a ? [`\\frac{\\rho_l}{2\\pi${e0}}\\ln\\frac{b}{a}`, `${n_(2 * k * qq, 1)}\\times\\ln\\frac{${len(b)}}{${len(a)}}`] : ['0', ''], mid ? 2 * k * qq * Math.log(b / r) : r < a ? 2 * k * qq * Math.log(b / a) : 0); }
    if (s.shape === 'two') { const [p1, p2] = parts, one = p => { const h = z - p.z, D = Math.hypot(r, h); return { D, e: k * p.q / D ** 2, x: k * p.q * r / D ** 3, y: k * p.q * h / D ** 3, v: k * p.q / D }; }; T.two = [one(p1), one(p2)]; const [A, C] = T.two; volt('14.4', [`\\frac{q_1}{${k4}R_1}+\\frac{q_2}{${k4}R_2}`, `${n_(A.v, 1)}${C.v < 0 ? '-' : '+'}${n_(Math.abs(C.v), 1)}`], A.v + C.v); }
    return T;
  }
  const from = () => { // where the walk to the probe starts, with V = 0 there
    const [r, z] = [q.r, q.z]; if (s.shape === 'line' && s.l === Infinity) return [[[1, z], [r, z]], 'from 1 m away, where V = 0']; if (s.shape === 'cable') return [[[Math.max(r, s.b / 100), z], [r, z]], r > s.b / 100 ? 'the shield’s own V, which is 0' : 'from the shield, where V = 0'];
    if (s.shape === 'sheet' && s.a === Infinity) return [[[r, 0], [r, z]], 'from the sheet, where V = 0']; if (s.shape === 'sheets' && s.a === Infinity) return [[[r, 0], [r, z]], 'from half-way between, where V = 0'];
    const t = z < 0 ? 2 * Math.PI / 3 : Math.PI / 3, at = R => [R * Math.sin(t), R * Math.cos(t)], near = 0.6 + 2 * s.R / 100; return [[at(1e4), at(near), [r, z]], 'from far away, where V = 0'];
  };
  const workHere = () => { const [path] = from(); let v = 0; for (let j = 1; j < path.length; j++) v += F.walk(parts, path[j - 1], path[j]); return v; };
  function equations() {
    const T = theory(), list = [], R = s.R / 100, dash = { wait: '–', skip: true }, much = Math.max(1, q.size), strong = parts.reduce((m, p) => Math.max(m, Math.hypot(...F.field([p], q.r, q.z))), 0) || 1;
    const add = (name, num, lines, star) => list.push({ name, num, star, line: star, tag: '', lines });
    const total = s.shape === 'line' && s.l < Infinity ? [['Q=\\rho_l\\,\\ell', `=${n_(s.q)}\\times${len(s.l / 100)}\\;\\text{nC}`], F.charge(parts[0])] : s.shape === 'sheet' && s.a < Infinity ? [['Q=\\rho_s\\,\\pi a^2', `=${n_(s.q)}\\times\\pi\\times${sq(s.a / 100)}\\;\\text{nC}`], F.charge(parts[0])] : null;
    if (total) add('How much charge?', '', [{ tex: total[0], value: total[1], unit: 'charge', how: r => `${r.n} pieces, added up`, read: r => r.Q }]);
    // The field
    if (q.on) add('The field at the probe', '13.1', [{ tex: `\\mathbf{E}`, text: '?', how: 'the probe sits on the charge: move it a little', read: () => dash }]);
    else if (T.two) {
      const [A, C] = T.two, both = Math.hypot(A.x + C.x, A.y + C.y), one = (j, p) => ({ tex: [`${E_(j)}=\\frac{q_${j}}{${k4}R_${j}^2}`, `=${KN}\\times\\frac{${nn(p === A ? s.q : s.q2)}}{${sq(Number(p.D.toFixed(4)))}}`], value: p.e, unit: 'field', how: `the probe, with only the ${j === 1 ? 'upper' : 'lower'} charge there`, read: () => { const f = F.add([parts[j - 1]], q.r, q.z), h = q.z - parts[j - 1].z, D = Math.hypot(q.r, h); return (f.Er * q.r + f.Ez * h) / D; } });
      add('Coulomb: one arrow for each charge', '13.1', [one(1, A), one(2, C), { tex: [`${E_()}=|\\mathbf{E}_1+\\mathbf{E}_2|`], value: both, unit: 'field', scale: Math.max(both, 1e-3 * strong), how: 'the probe: the two arrows, tip to tail', read: r => r.size }]);
    } else if (T.E) add({ point: 'Coulomb: the field of one charge', line: s.l === Infinity ? 'A long line' : 'Coulomb: all pieces of the line', sheet: s.a === Infinity ? 'A flat sheet' : 'Coulomb: all rings of the disc', sheets: 'Two flat sheets, added up', ring: 'Coulomb: the leaning parts cancel', cable: q.r < s.a / 100 ? 'Inside the wire' : q.r > s.b / 100 ? 'Outside the shield' : 'Between wire and shield', ball: R >= (s.a || 0) / 100 ? 'Outside, like one charge' : 'Inside, only the inner charge counts', shell: R >= (s.a || 0) / 100 ? 'Outside, like one charge' : 'Inside the hollow' }[s.shape], T.E.num, [{ tex: [`${E_(T.E.sub)}=${T.E.tex[0]}`, ...T.E.tex[1] ? [`=${T.E.tex[1]}`] : []], value: T.E.val, unit: 'field', scale: Math.max(Math.abs(T.E.val), 1e-3 * strong, 1e-3), how: T.E.how || (r => r.n > 1 ? `the probe: the arrows of ${r.n} pieces, added up` : 'the probe'), read: r => T.E.sub === 'r' ? r.Er : T.E.sub === 'z' ? r.Ez : r.ER }]);
    else add('Coulomb: add up the arrows of all pieces', '13.1', [{ tex: [`\\textcolor{#9a5b00}{\\mathbf{E}}=\\frac{1}{${k4}}\\int\\hat{\\mathbf{R}}'\\,\\frac{dq}{R'^{\\,2}}`], text: ' ', how: r => `${r.n} pieces. There’s no short formula for this place${s.shape === 'sheets' ? '' : along() || !['ring', 'sheet', 'line'].includes(s.shape) ? '' : s.shape === 'line' ? ', only level with the middle' : ', only on the axis'}`, read: r => ({ wait: volts(r.size), skip: true }) }]);
    // Like something simpler?
    const like = (name, num, tx, value, got, u = 'field') => { const f = got / value; add(name, num, [{ tex: tx, value, unit: u, how: Math.abs(f - 1) <= 0.002 ? 'the probe' : 'what the probe reads, as a share of this', read: () => Math.abs(f - 1) <= 0.002 ? got : { wait: plain(f * 100, 1) + '%', skip: true } }]); };
    if (!q.on && R) {
      if (s.shape === 'line' && s.l < Infinity && across()) like('From close by: like an endless line', '13.3', [`${E_('r')}\\approx\\frac{\\rho_l}{2\\pi${e0}r}`], 2 * F.K * s.q * nC / q.r, q.Er);
      if (s.shape === 'sheet' && s.a < Infinity && along()) like('From close by: like an endless sheet', '13.4', [`${E_('R')}\\approx\\frac{\\rho_s}{2${e0}}`], s.q * nC / (2 * F.EPS0), q.ER);
      if (s.shape === 'sheets' && s.a < Infinity && Math.abs(q.z) < s.d / 200 && q.r < s.a / 100) like('Like two endless sheets', '13.4', [`${E_('z')}\\approx\\frac{\\rho_s}{${e0}}`], s.q * nC / F.EPS0, q.Ez);
      const Q = parts.reduce((m, p) => m + F.charge(p), 0); if (['ring', 'two'].includes(s.shape) || total) { if (Math.abs(Q) > 1e-13) like('From far away: like one point', '13.1', [`${E_('R')}\\approx\\frac{Q}{${k4}R^2}`, `=${KN}\\times\\frac{${nn(Number((Q / nC).toFixed(2)))}}{${sq(R)}}`], F.K * Q / R ** 2, q.ER); }
      if (s.shape === 'two' && s.q === -s.q2 && s.q && !across()) like('From far away: a dipole', '14.5', [`V\\approx\\frac{q\\,d\\cos\\theta}{${k4}R^2}`, `=${KN}\\times\\frac{${nn(s.q)}\\times${len(s.d / 100)}\\times${wrap(n_(Math.cos(s.t * RAD)))}}{${sq(R)}}`], F.K * s.q * nC * s.d / 100 * Math.cos(s.t * RAD) / R ** 2, q.V, 'volt');
    }
    // Gauss
    const law = [`\\oint_S${D_}\\cdot d\\mathbf{s}=Q\\;\\text{inside}`];
    if (!flux || flux.on) add('Gauss: what the flux counts', '13.2', [{ tex: law, text: ' ', how: flux ? 'the charge sits on the surface: make it larger or smaller' : 'choose a closed surface to see its flux', read: () => dash }], true);
    else if (shut()) add('Gauss: what the flux counts', '13.2', [{ tex: law, text: ' ', how: 'first your prediction, in the task', read: () => dash }], true);
    else add('Gauss: what the flux counts', '13.2', [{ tex: law, value: flux.Q, unit: 'charge', scale: Math.max(Math.abs(flux.Q), flux.out, -flux.into, 1e-13), how: 'the flux of D = ε₀E through the surface: out and in, added up', read: () => flux.net }], true);
    if (flux && !flux.on && !shut()) {
      const fits = surfaceFits();
      if (fits && !q.on) { const kind = s.S, h = 2 * s.size / 100, r = s.size / 100, A = kind === 'ball' ? 4 * Math.PI * r * r : kind === 'can' ? 2 * Math.PI * r * h : fits.lids * h * h, sub = kind === 'ball' ? 'R' : kind === 'can' ? 'r' : 'z', sgn = kind === 'box' && q.z < s.z / 100 ? -1 : 1; add('Let symmetry do the work', '13.2', [{ tex: [`${E_(sub)}=${sgn < 0 ? '-' : ''}\\frac{Q}{${e0}A}`, `=${sgn < 0 ? '-' : ''}\\frac{${nn(Math.abs(flux.Q) < 1e-6 * parts.reduce((m, p) => m + Math.abs(p.q), 0) ? 0 : flux.Q / nC)}}{${e0}\\times${p4(A)}}`, `\\;\\text{with }A=${{ ball: '4\\pi R^2', can: '2\\pi r h', box: fits.lids === 1 ? '\\text{the upper lid}' : '\\text{two lids}' }[kind]}`], value: sgn * flux.Q / (F.EPS0 * A), unit: 'field', scale: Math.max(Math.abs(flux.Q / (F.EPS0 * A)), 1e-3 * strong), how: fits.lids === 1 ? 'the probe. There’s no field at the lower lid, outside the sheets' : 'the probe', read: v => sub === 'R' ? v.ER : sub === 'r' ? v.Er : v.Ez }]); }
      else if (fitted) add('Let symmetry do the work', '13.2', [{ tex: [`${E_()}=\\frac{Q}{${e0}A}\\;?`], text: ' ', how: 'not here: E isn’t the same wherever it goes through. Gauss’s law is still true, but it can’t give you E', read: () => dash }]);
    }
    // The potential
    const [, start] = from(), loud = parts.reduce((m, p) => m + Math.abs(F.potential([p], q.r, q.z)), 0) || 1;
    if (!q.on) {
      add('The height: the potential', T.V ? T.V.num : '14.4', [{ tex: T.V ? [`V=${T.V.tex[0]}`, ...T.V.tex[1] ? [`=${T.V.tex[1]}`] : []] : [`V=\\frac{1}{${k4}}\\int\\frac{dq}{R'}`], value: T.V ? T.V.val : q.V, unit: 'volt', scale: Math.max(Math.abs(q.V), 1e-2 * loud), how: `the work for one coulomb, ${start}`, read: r => r.work }]);
      const h = 1e-4; { const v = x => { const [r, z] = place(100 * x); return F.potential(parts, Math.abs(r), z); }, a = v(R + h), b = v(R - h); add('The field is the slope', '14.2', [{ tex: [`${E_('R')}=-\\frac{dV}{dR}`, `=-\\frac{${n_(1000 * (a - b), 2)}\\;\\text{mV}}{0.2\\;\\text{mm}}`], value: -(a - b) / (2 * h), unit: 'field', scale: Math.max(q.size, 1e-3 * strong), how: 'the probe: the part of the field along your walk', read: r => r.ER }], true); }
    }
    return list;
  }
  function writeEquations() {
    lines = listEquations($('equations'), equations(), true); const r = { ...q, work: q.on ? 0 : workHere() }, all = compare(lines, r, true, 1), live = parts.some(p => p.q);
    const html = hidden() ? '<b>First your prediction.</b> Then the equations appear here, with your numbers.' : q.on ? '<b>The probe is on the charge.</b> Move it a little, and the readings come back.' : !live ? '<b>No charge.</b> Then there’s no field either.' : all || lines.every(l => /ok|none/.test(l.eChip.className)) ? '<b>Charges at rest, in empty space.</b> Every reading in the dark boxes agrees with its equation.' : '<b>Charges at rest, in empty space.</b> The dark boxes are the lab’s own readings.'; if (shape !== html) { shape = html; $('verdict').innerHTML = html; }
  }

  // ---------- Drawing only when something changes; turning, and walking out
  let raf = 0, last = 0, stale = true, aim = null;
  const frame = now => {
    raf = 0; const dt = Math.min(50, Math.max(0, now - last)) / 1000; last = now;
    if (aim) { const f = still.matches ? 1 : 1 - Math.exp(-9 * dt); view.yaw += (aim[0] - view.yaw) * f; view.pitch += (aim[1] - view.pitch) * f; if (Math.abs(aim[0] - view.yaw) + Math.abs(aim[1] - view.pitch) < 0.004) { [view.yaw, view.pitch] = aim; aim = null; } stale = true; }
    else if (turning) { view.yaw += 0.35 * dt; stale = true; }
    if (chain < 1) { chain = still.matches ? 1 : Math.min(1, chain + dt / 2.4); stale = true; }
    if (walking) { s.R = Math.min(s.B, s.R + s.B / 7 * dt); if (s.R >= s.B) { stop(); s.R = s.B; update('probe'); } else update('probe', true); }
    if (stale) { curves ||= sample(); drawSpace(); drawE(); drawV(); stale = false; } if ((walking || turning || aim || chain < 1) && !raf) raf = requestAnimationFrame(frame);
  };
  const refresh = () => { stale = true; if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  function stop() { if (!walking) return; walking = false; s.R = Math.round(s.R * 2) / 2; put($('go'), 'Walk out'); update('probe'); }
  function walkOut() { if (s.R >= s.B) s.R = 0.05 * s.B; if (still.matches) { s.R = Math.min(s.B, 2 * s.R); update('probe'); return; } walking = true; put($('go'), 'Stop'); refresh(); }
  function turnTo(name) { const [yaw, pitch] = VIEWS[name]; turning = false; $('turn').setAttribute('aria-pressed', false); aim = [yaw + 2 * Math.PI * Math.round((view.yaw - yaw) / (2 * Math.PI)), pitch]; refresh(); }
  const back = {};                                                         // what didn't fit into the picture any more comes back when one looks further
  function look(B) {
    if (!FAR.includes(B)) return; stop(); s.B = B;
    for (const key of ['R', 'size', 'x', 'z']) { const want = back[key]?.now === s[key] ? back[key].was : s[key], now = cap(want, -B, B); delete back[key]; if (now !== want) back[key] = { was: want, now }; s[key] = now; }
    update('shape');
  }
  const zoom = way => look(FAR[FAR.indexOf(s.B) + way]);

  // ---------- Events
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.shape) choose(d.shape);
    if (d.surface) { changed(); fitted = false; s.S = d.surface; update('surface'); }
    if (d.view) turnTo(d.view);
    if (d.key) { show[d.key] = !show[d.key]; if (d.key === 'pieces' && show.pieces) chain = 0; if (d.key === 'slice' && show.slice && !turning) turnTo('side'); update('shape'); }
    if (d.way) { stop(); s.t = +d.way; update('probe'); }
  });
  $('fit').addEventListener('click', () => {
    changed(); fitted = !fitted; if (fitted) { if (!s.R) s.R = s.B / 4; if (s.shape === 'sheet' && Math.abs(Math.cos(s.t * RAD)) < 0.01) s.t = 0; fitSize(); if (F.touches(parts, S())) s.R = Math.min(s.B, Math.round(3 * s.R) / 2); }      // not on the charge itself
    update('surface');
  });
  $('nearer').addEventListener('click', () => zoom(-1)); $('further').addEventListener('click', () => zoom(1));
  $('turn').addEventListener('click', () => { turning = !turning; aim = null; $('turn').setAttribute('aria-pressed', turning); refresh(); });
  $('go').addEventListener('click', () => walking ? stop() : walkOut());
  $('walk').addEventListener('input', e => { stop(); set('R', +e.target.value); update('probe', true); }); $('walk').addEventListener('change', () => update('probe'));
  for (const [id, way] of [['left', -1], ['right', 1]]) $(id).addEventListener('click', () => { stop(); set('R', s.R + way * (s.B > 80 ? 2 : 0.5)); update('probe'); });
  for (const key of ['R', 't']) wire(key, quick => update('probe', quick));
  for (const key of ['size', 'x', 'z']) wire(key, quick => { changed(); fitted = false; update('surface', quick); });

  // Turn the picture by dragging it, or drag the probe or the middle of the closed surface. Two fingers zoom.
  {
    const c = $('space'), fingers = new Map(); let at = null, spread = 0, sure = false;
    const spot = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, near = (p, x, y, most) => cam && Math.hypot(screen(p)[0] - x, screen(p)[1] - y) < most;
    const what = (x, y, touch) => near([side * q.r, 0, q.z], x, y, touch ? 30 : 18) ? 'probe' : s.S !== 'none' && near([s.x / 100, 0, s.z / 100], x, y, touch ? 26 : 16) ? 'surface' : 'view';
    const inPlane = (x, y, was) => { // the place on the plane y = 0 under the pointer. If the plane is seen from its edge, move level with the screen
      const { from: a, way: b } = cam.ray(x, y); let t; if (Math.abs(cam.n[1]) > 0.5) t = -a[1] / b[1]; else { const n = cam.n, k = n[0] * was[0] + n[2] * was[1]; t = (k - (a[0] * n[0] + a[1] * n[1] + a[2] * n[2])) / (b[0] * n[0] + b[1] * n[1] + b[2] * n[2]); } return [100 * (a[0] + t * b[0]), 100 * (a[2] + t * b[2])];
    };
    const drag = (x, y) => {
      if (held === 'view') { aim = null; view.yaw -= (x - at[0]) * 0.0085; view.pitch = cap(view.pitch + (y - at[1]) * 0.0085, -Math.PI / 2, Math.PI / 2); refresh(); }
      if (held === 'probe') { const [X, Z] = inPlane(x, y, [side * q.r, q.z]), a = Math.abs(X); if (a > 0.01 * s.B) side = Math.sign(X); let t = Math.atan2(a, Z) / RAD; for (const m of [0, 90, 180]) if (Math.abs(t - m) < 5) t = m; s.t = Math.round(t); s.R = Math.round(2 * cap(Math.hypot(a, Z), 0, s.B)) / 2; update('probe', true); }
      if (held === 'surface') { const [X, Z] = inPlane(x, y, [s.x / 100, s.z / 100]), snap = v => Math.abs(v) < 0.02 * s.B ? 0 : Math.round(2 * cap(v, -s.B, s.B)) / 2; changed(); fitted = false; s.x = snap(X); s.z = snap(Z); update('surface', true); }
      at = [x, y];
    };
    c.addEventListener('pointerdown', e => { const [x, y] = spot(e); fingers.set(e.pointerId, [x, y]); c.setPointerCapture(e.pointerId); stop(); if (fingers.size === 2) { const [a, b] = [...fingers.values()]; spread = Math.hypot(a[0] - b[0], a[1] - b[1]); return; } held = what(x, y, e.pointerType === 'touch'); at = [x, y]; sure = e.pointerType !== 'touch' || held !== 'view'; if (held === 'view' && turning) { turning = false; $('turn').setAttribute('aria-pressed', false); } });
    c.addEventListener('pointermove', e => {
      const [x, y] = spot(e); if (!fingers.size) { c.style.cursor = { probe: 'grab', surface: 'move', view: '' }[what(x, y)]; return; } if (!fingers.has(e.pointerId)) return; fingers.set(e.pointerId, [x, y]);
      if (fingers.size === 2) { const [a, b] = [...fingers.values()], now = Math.hypot(a[0] - b[0], a[1] - b[1]); if (now > 1.5 * spread) { zoom(-1); spread = now; } else if (now < spread / 1.5) { zoom(1); spread = now; } return; }
      if (sure ||= Math.abs(x - at[0]) > 6) drag(x, y);
    });
    const drop = e => { fingers.delete(e.pointerId); if (held && held !== 'view' && !fingers.size) update(held === 'probe' ? 'probe' : 'surface'); if (!fingers.size) held = null; else { at = [...fingers.values()][0]; held = 'view'; } };
    c.addEventListener('pointerup', drop); c.addEventListener('pointercancel', drop);
    c.addEventListener('touchstart', e => { const r = c.getBoundingClientRect(), f = e.touches[0]; if (e.touches.length > 1 || what(f.clientX - r.left, f.clientY - r.top, true) !== 'view') e.preventDefault(); }, { passive: false });      // a finger on empty space may also scroll the page
    c.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); spread += e.deltaY; if (Math.abs(spread) > 60) { zoom(Math.sign(spread)); spread = 0; } }, { passive: false });
    c.addEventListener('keydown', e => { const k = { ArrowLeft: [0.1, 0], ArrowRight: [-0.1, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key]; if (k) { e.preventDefault(); aim = null; view.yaw += k[0]; view.pitch = cap(view.pitch + k[1], -Math.PI / 2, Math.PI / 2); refresh(); } if (e.key === '+' || e.key === '=') zoom(-1); if (e.key === '-') zoom(1); });
  }
  const walkHere = id => { let on = false; const c = $(id), go = e => { const r = c.getBoundingClientRect(), x0 = r.width < 620 ? 50 : 58, f = cap((e.clientX - r.left - x0) / (r.width - 12 - x0), 0, 1), min = least(); stop(); s.R = Math.round(2 * (show.log && id === 'graph-e' ? min * (s.B / min) ** f : f * s.B)) / 2; update('probe', true); }; c.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') { on = 'wait'; return; } on = true; c.setPointerCapture(e.pointerId); go(e); }); c.addEventListener('pointermove', e => { if (on) go(e); }); for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, e => { if (on === 'wait' && n === 'pointerup') go(e); if (on) update('probe'); on = false; }); };
  walkHere('graph-e'); walkHere('graph-v');
  const uncover = () => { if (!cover) return; cover = null; update('shape'); };
  taskBar(({ task: set, to }, byGuess) => {
    const { shape, cover: hide = 'all', ...rest } = JSON.parse(set), guessed = byGuess || $('task-guess').querySelector('[aria-pressed=true]') || !$('task-a').hidden;
    choose(shape, { R: 10, B: 40, S: 'none', x: 0, z: 0, keys: 'lines', look: 'angle', ...rest, cover: guessed || hide === 'no' ? null : hide }); if (!byGuess) $(to || (matchMedia('(max-width: 680px)').matches ? 'picture' : 'bench')).scrollIntoView();
  });
  $('task-guess').addEventListener('click', e => { if (e.target.closest('button')) uncover(); }); $('task-check').addEventListener('click', uncover); for (const b of document.querySelectorAll('.unveil')) b.addEventListener('click', uncover);

  // ---------- Start
  texOnPage(); recall(); if (!location.search) cover = 'far'; makeKnobs(); update('shape');
  const resized = new ResizeObserver(list => { for (const e of list) boxes.set(e.target, { w: e.contentRect.width, h: e.contentRect.height }); fit(lines); refresh(); });
  for (const id of ['space', 'graph-e', 'graph-v']) resized.observe($(id));
  document.fonts?.ready.then(() => fit(lines)); document.fonts?.load('italic 17px KaTeX_Math').then(refresh, () => {}); document.fonts?.load('17px KaTeX_Main').then(refresh, () => {});
}
