// Lab 7, the page: the currents and their settings, the probe, the loop and once around it, the two graphs, and the equations beside the
// lab's readings. The physics is in magnet-engine.js, the 3D picture in magnet-view.js, and what the labs share in lab-kit.js.
{
  const M = MagnetEngine, W = MagnetView, { $, INK, neat, round3, plain, unit, number, put, fill, n_, tex, boxes, sheet, stroke, curve, say, dot, listEquations, compare, fit, texOnPage, taskBar } = LabKit;
  const still = matchMedia('(prefers-reduced-motion: reduce)'), TEAL = '#5fd0b8', PINK = '#ef8fd0', PALE = '#c3efe4', VIOLET = '#b79df6', HALO = 'rgba(25,26,29,.82)', RAD = Math.PI / 180, { MU0 } = M;

  // ---------- The shapes, with the lecture's own numbers, and a good place for the probe. Lengths are in cm and currents in A.
  // `fit` is the loop that Ampère's law likes
  const ONE = ['I', 'Current', 'A', -20, 20, 0.5], SIZE = ['a', 'Radius', 'cm', 2, 30, 0.5];
  const SHAPES = {
    piece: { set: { I: 10, l: 1, t: 90 }, knobs: { I: ONE, l: ['dl', 'Length', 'cm', 0.1, 1, 0.1] }, parts: s => [{ kind: 'piece', I: s.I, l: s.l / 100 }] },
    wire: { set: { I: 10, l: Infinity, t: 90 }, knobs: { I: ONE, l: ['\\ell', 'Length', 'cm', 5, 100, 1] }, fit: 'circle', parts: s => [{ kind: 'wire', I: s.I, l: s.l / 100, x: 0 }] },
    rod: { set: { I: 10, a: 5, t: 90 }, knobs: { I: ONE, a: ['a', 'Radius', 'cm', 1, 20, 0.5] }, fit: 'circle', parts: s => [{ kind: 'rod', I: s.I, a: s.a / 100 }] },
    ring: { set: { I: 10, a: 10, t: 0 }, knobs: { I: ONE, a: SIZE }, fit: 'upright', parts: s => [{ kind: 'ring', I: s.I, a: s.a / 100, z: 0 }] },
    square: { set: { I: 10, w: 20, t: 0 }, knobs: { I: ONE, w: ['s', 'Side', 'cm', 5, 50, 0.5] }, fit: 'upright', parts: s => [{ kind: 'square', I: s.I, s: s.w / 100 }] },
    coil: { set: { I: 1, n: 100, a: 5, l: 40, t: 0 }, knobs: { I: ['I', 'Current', 'A', -5, 5, 0.1], n: ['n', 'Turns on 1 m', '/m', 10, 500, 10], a: ['a', 'Radius', 'cm', 0.5, 20, 0.5], l: ['\\ell', 'Length', 'cm', 2, 80, 1, true] }, fit: 'upright', parts: s => [{ kind: 'coil', I: s.I, n: s.n, a: s.a / 100, l: s.l / 100 }] },
    two: { set: { I: 10, I2: 10, d: 20, R: 20, t: 90 }, knobs: { I: ['I_1', 'Left wire', 'A', -20, 20, 0.5], I2: ['I_2', 'Right wire', 'A', -20, 20, 0.5], d: ['d', 'Distance', 'cm', 2, 40, 0.5] }, parts: s => [{ kind: 'wire', I: s.I, l: Infinity, x: -s.d / 200 }, { kind: 'wire', I: s.I2, l: Infinity, x: s.d / 200 }] },
    cable: { set: { I: 10, a: 2, b: 25, t: 90 }, knobs: { I: ONE, a: ['a', 'Wire’s radius', 'cm', 0.5, 4, 0.5], b: ['b', 'Shield’s radius', 'cm', 5, 40, 1] }, fit: 'circle', parts: s => [{ kind: 'rod', I: s.I, a: s.a / 100 }, { kind: 'tube', I: -s.I, a: s.b / 100 }] },
    donut: { set: { I: 1, N: 60, a: 20, b: 5, R: 20, t: 90 }, knobs: { I: ['I', 'Current', 'A', -5, 5, 0.1], N: ['N', 'Turns', '', 4, 200, 1], a: ['a', 'Radius of the ring', 'cm', 10, 30, 0.5], b: ['b', 'Radius of a turn', 'cm', 1, 8, 0.5] }, fit: 'circle', parts: s => [{ kind: 'donut', I: s.I, N: s.N, a: s.a / 100, b: s.b / 100 }] },
  };
  const VIEWS = { angle: [-0.6, 0.36], side: [0, 0], top: [0, Math.PI / 2], below: [-0.6, -0.75] }, FAR = [20, 40, 80, 160, 320], LOOPS = ['circle', 'wobbly', 'upright', 'sphere'];

  // ---------- State. The probe is R cm from the middle, t degrees down from the z axis, and f degrees around it, from the x axis.
  // The loop has its size and its centre in cm. B is how far one can see.
  // `cover` hides what a task asks for until there's a prediction: 'all', 'lines' (the field lines too), 'loop' (only what's counted
  // once around), 'change' (nothing yet, but 'loop' as soon as the loop or a current changes) or, on the first page, 'far' (only
  // “twice as far”, until the probe moves). `share` is how much of the loop has been walked
  const start = { shape: 'wire', R: 10, t: 90, f: 0, B: 40, S: 'none', size: 10, x: 0, z: 0 };
  const s = { ...start, ...SHAPES.wire.set }, show = { lines: true, arrows: false, size: false, slice: false, pieces: false, log: false };
  const view = { yaw: VIEWS.angle[0], pitch: VIEWS.angle[1] };
  let parts, scene = [], q = {}, loop = null, flux = null, scale = 1, top = 0, dimmed = false, fitted = false, turning = false, walking = false, rounding = false, share = 1, held = null, curves = null, cover = null, chain = 1, flat = false;
  const cm = v => plain(v, 1) + ' cm', p4 = v => plain(Number(v.toPrecision(4)), 9), cap = (v, a, b) => Math.min(b, Math.max(a, v)), hidden = () => cover === 'all' || cover === 'lines', shut = () => hidden() || cover === 'loop', asked = () => cover && cover !== 'far';
  const big = v => { const a = Math.abs(v); return a >= 9999.5 ? Number(v.toPrecision(3)).toLocaleString('en').replaceAll(',', ' ') : a && a < 0.0995 ? plain(Number(v.toPrecision(2)), 7) : round3(v); }, amps = v => neat(big(v)) + ' A/m', NONE = 5e-6;
  const scaled = (v, name) => { const a = Math.abs(v), [k, m] = a >= 0.9995 ? [1, ''] : a >= 0.9995e-3 ? [1e3, 'm'] : a >= 0.0995e-6 ? [1e6, 'μ'] : [1e9, 'n']; return a < 1e-13 ? `0 ${name}` : `${neat(round3(v * k))} ${m}${name}`; };
  unit.field = v => amps(Math.abs(v) < NONE ? 0 : v); unit.tesla = v => scaled(v, 'T'); unit.weber = v => scaled(v, 'Wb'); unit.amp = v => neat(round3(Math.abs(v) < 5e-4 ? 0 : v)) + ' A'; unit.moment = v => scaled(v, 'A·m²'); unit.push = v => scaled(v, 'N/m'); unit.density = v => neat(big(v)) + ' A/m²';
  const cosd = a => { const m = (a % 360 + 360) % 360; return m === 90 || m === 270 ? 0 : m === 180 ? -1 : m ? Math.cos(m * RAD) : 1; }, sind = a => cosd(a - 90);      // exactly 0 and 1 where they should be
  const place = (R = s.R, t = s.t, f = s.f) => { const r = R / 100 * sind(t); return [r * cosd(f), r * sind(f), R / 100 * cosd(t)]; }, level = P => Math.hypot(P[0], P[1]);      // how far from the z axis
  const S = () => ({ kind: s.S, s: s.size / 100, x: s.x / 100, z: s.z / 100 }), along = () => s.t === 0 || s.t === 180, across = () => s.t === 90, straight = () => ['piece', 'wire', 'rod', 'two', 'cable'].includes(s.shape), open = () => s.shape === 'piece' || s.shape === 'wire' && s.l < Infinity, short = () => s.shape === 'coil' && (s.l < 8 * s.a || s.n * s.a < 100);      // for H = nI, a coil has to be long and tightly wound
  // Is a place on a thin wire, or in the wall of a tube? In a thick wire, the probe may be anywhere
  const near = (p, P) => p.I && p.kind !== 'rod' ? M.gap(p, ...P) : Infinity, on = (P, least = 2e-3) => parts.some(p => near(p, P) < (p.kind === 'tube' ? 1e-7 : least));
  // The loop through the probe that suits the shape: a circle, or a square with one side along the axis of a coil
  function fitting() {
    const P = place(), [x, , z] = P, c = v => Math.round(v * 1e8) / 1e6, r = level(P);
    if (SHAPES[s.shape].fit !== 'upright') return { S: 'circle', size: c(r), x: 0, z: c(z) };
    const a = (s.shape === 'square' ? s.w / 2 : s.a) / 100, half = r < a ? Math.max(a, s.shape === 'coil' ? 0.02 : 0) : a, d = s.l / 100 / M.turns(parts[0]), between = v => Math.round((v + s.l / 200) / d) * d - s.l / 200; let up = z + half, down = z - half;
    if (s.shape === 'coil') { up = between(up); down = between(down); if (up - down < d / 2) up += d; }      // between two turns
    return { S: 'upright', size: c((up - down) / 2), x: c(x + sense() * (up - down) / 2), z: c((up + down) / 2) };
  }
  const sense = () => cosd(s.f) < 0 ? -1 : 1, loopFits = () => { // is that the loop, and has H the same size all along it?
    if (s.S !== 'circle' || s.R === 0 || open() || !['wire', 'rod', 'cable', 'donut'].includes(s.shape)) return false;
    const f = fitting(), same = (a, b) => Math.abs(a - b) < 1e-4, P = place(), r = level(P); if (s.shape === 'donut' && Math.exp(-s.N * M.gap(parts[0], ...P) / Math.max(r, s.a / 200)) > (Math.hypot(r - s.a / 100, P[2]) < s.b / 100 ? 1e-3 : 2e-6)) return false;      // between two turns, it's weaker
    return same(s.size, f.size) && same(s.x, 0) && same(s.z, f.z);
  };

  // ---------- Work out what has changed: 'shape', 'loop', 'probe' or only the 'words'
  let written = 0, later = 0;
  const changed = () => { if (cover === 'change') cover = 'loop'; };
  function update(what, quick = false) {
    if (cover === 'far' && what === 'probe') cover = null; if (fitted && SHAPES[s.shape].fit === 'upright' && s.f % 180 && s.R && sind(s.t)) fitted = false;      // the square stands in the plane y = 0
    if (what === 'shape') {
      parts = SHAPES[s.shape].parts(s); const { I, I2 } = SHAPES[s.shape].set, first = SHAPES[s.shape].parts({ ...s, I, I2 }), sizes = [0.27, 0.36, 0.52].flatMap(f => [0, 90].map(t => place(f * s.B, t, 0))).filter(P => first.every(p => M.gap(p, ...P) > 0.05 * s.B / 100 || p.kind === 'rod')).map(P => Math.hypot(...M.field(first, ...P)));
      scale = 0.3 * s.B / 100 / (Math.max(...sizes) || 1); curves = null;
    }
    if (what === 'shape' || what === 'loop' || fitted) measureLoop(quick);
    if (what === 'shape' || dimmed !== (s.S !== 'none')) picture();
    readProbe(); if (curves && (curves.t !== s.t || curves.f !== s.f)) curves = null;
    showSettings(); refresh();
    clearTimeout(later); if (quick && performance.now() - written < 140) { later = setTimeout(() => update('words'), 150); return; }
    written = performance.now(); writeEquations(); if (!quick) remember();
  }
  function picture() {
    const B = s.B / 100, slice = show.slice || flat; scene = [...W.axes(B), ...W.body(parts, B, s.S === 'sphere' ? 0.45 : 1)]; top = 0; dimmed = s.S !== 'none';      // the lines step back for the loop, and the wires for the sphere
    if (show.lines && cover !== 'lines') scene.push(...W.lineItems(W.lines(parts, B, { slice }), B, show.pieces || s.S !== 'none' ? 0.45 : 1));
    if (show.arrows && cover !== 'lines') scene.push(...W.arrows(parts, B, { slice }));
    if (show.size && !hidden()) { const h = W.strength(parts, B); top = h.top; scene.push(...h.items); }
  }
  function measureLoop(quick) {
    if (fitted) fitLoop(); loop = flux = null; if (s.S === 'none') return; const at = S();
    if (s.S === 'sphere') { flux = M.flux(parts, at, quick); flux.on = M.touches(parts, at); flux.items = W.surface(flux.tiles); const into = flux.tiles.filter(t => t.D < 0).length / flux.tiles.length, few = into && into < 0.2 ? -1 : into > 0.8 && into < 1 ? 1 : 0; if (few) flux.tiles.forEach((t, j) => { if (t.D * few > 0) flux.items[j].lift = 2 * s.B / 100; }); return; }      // a small patch where all of it comes in shines through the coil
    loop = M.around(parts, at); loop.on = M.touches(parts, at); loop.I = M.through(parts, at); loop.most = Math.max(...loop.steps.map(e => Math.abs(e.sum)), Math.abs(loop.I), 1e-3 * parts.reduce((m, p) => m + Math.abs(p.I), 0), 1e-9);
  }
  function readProbe() {
    const P = place(), c = cosd(s.f), d = sind(s.f), e = M.add(parts, ...P), H = e.H, size = Math.hypot(...H), twice = place(2 * s.R), sure = !on(twice, 1e-6), two = Math.hypot(...M.add(parts, ...twice).H);
    q = { P, H, n: e.n, on: on(P), size: size < NONE ? 0 : size, Hp: H[1] * c - H[0] * d, Hr: H[0] * c + H[1] * d, Hz: H[2], far: size > NONE && s.R && sure ? two / size : null }; q.B = MU0 * q.size;
  }

  // ---------- Settings on the page
  const word = v => v === Infinity ? 'endless' : neat(plain(v, 2)), most = k => k[4] + (k[0] === '\\ell' && !k[6] ? k[5] : 0);
  function makeKnobs() { // the settings of a shape
    $('knobs').innerHTML = Object.entries(SHAPES[s.shape].knobs).map(([key, k]) => `<div><label for="${key}">${k[1]}</label><span class="val"><i class="tex"></i><input id="${key}" inputmode="${most(k) > k[4] ? 'text' : 'decimal'}" autocomplete="off"><em>${k[2]}</em></span><input type="range" id="${key}-r" min="${k[3]}" max="${most(k)}" step="${k[5]}" aria-label="${k[1]}${k[2] ? ', in ' + k[2] : ''}"></div>`).join('');
    Object.entries(SHAPES[s.shape].knobs).forEach(([key, k], j) => { tex($('knobs').querySelectorAll('.tex')[j], k[0]); wire(key, quick => { changed(); update('shape', quick); }); });
    if (s.shape === 'coil') $('knobs').insertAdjacentHTML('beforeend', '<p class="note" id="turns"></p>');
  }
  const PLACE = { R: ['R', '', 'cm', 0, 40, 0.5], t: ['\\theta', '', '°', 0, 180, 5], f: ['\\varphi', '', '°', 0, 360, 5], size: ['', '', 'cm', 1, 40, 0.5], x: ['x', '', 'cm', -40, 40, 0.5], z: ['z', '', 'cm', -40, 40, 0.5] };
  const rule = key => { const k = [...(SHAPES[s.shape].knobs[key] || PLACE[key])]; if (['R', 'size', 'x', 'z'].includes(key)) { k[4] = s.B; if (k[3] < 0) k[3] = -s.B; } return k; };
  function set(key, v) { const k = rule(key); if (key === 'f' && (v < 0 || v > 360)) v = (v % 360 + 360) % 360; s[key] = v > k[4] ? (most(k) > k[4] ? Infinity : k[4]) : (key === 'N' ? Math.round(Math.max(k[3], v)) : Math.round(Math.max(k[3], v) * 100) / 100) || 0; }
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
    for (const b of document.querySelectorAll('[data-loop]')) b.setAttribute('aria-pressed', b.dataset.loop === s.S);
    for (const b of document.querySelectorAll('[data-key]')) b.setAttribute('aria-pressed', show[b.dataset.key]);
    $('loop-knobs').hidden = $('through').hidden = s.S === 'none'; $('fit').setAttribute('aria-pressed', fitted); for (const b of rounds) b.hidden = s.S === 'none' || s.S === 'sphere' || b.id === 'round-here' && shut(); $('nearer').disabled = s.B === FAR[0]; $('further').disabled = s.B === FAR.at(-1); put($('range'), `You see ${s.B} cm each way`); $('how').hidden = !!asked(); if (s.shape === 'coil') { const N = M.turns(parts[0]); put($('turns'), `n × ℓ = ${N} turn${N === 1 ? '' : 's'}`); }
    // What the probe reads
    const veil = hidden(); $('probe-reads').hidden = veil; $('veil').hidden = !veil; $('equations').hidden = veil;
    put($('walk-out'), `${cm(s.R)}: ${veil ? '?' : q.on ? 'on the wire' : amps(q.size)}`); put(document.querySelector('[for=size]'), { circle: 'Radius', sphere: 'Radius', upright: 'Half a side' }[s.S] || 'Size');
    if (s.S !== 'none') put($('through-what'), { circle: `Once around a circle, ${cm(s.size)} in radius`, wobbly: 'Once around a wobbly loop', upright: `Once around a square, with sides of ${cm(2 * s.size)}`, sphere: `Flux of B through a sphere, ${cm(s.size)} in radius` }[s.S]);
    put($('q-H'), q.on ? 'on the wire' : amps(q.size)); put($('q-way'), q.on || !q.size ? '' : points()); put($('q-B'), q.on ? '' : unit.tesla(q.B));
    put($('q-far'), cover === 'far' ? '?' : q.far === null || q.on ? '' : plain(q.far * 100, q.far < 0.1 ? 1 : 0) + '%');
    $('loop-veil').hidden = s.S === 'none' || !shut(); $('walk-rows').hidden = !loop || shut(); $('flux-rows').hidden = !flux || shut(); showSum();
    if (flux) { const dark = flux.on || shut(); put($('f-out'), dark ? '?' : unit.weber(flux.out)); put($('f-in'), dark ? '?' : unit.weber(-flux.into)); put($('f-net'), dark ? '?' : unit.weber(Math.abs(flux.net) < 2e-3 * flux.out ? 0 : flux.net)); }
    put($('space-note'), note());
  }
  const rounds = [$('round'), $('round-here')];
  const sofar = () => { const e = loop.steps, j = cap(share * e.length, 0, e.length), k = Math.floor(j), a = k ? e[k - 1].sum : 0; return k >= e.length ? loop.sum : a + (e[k].sum - a) * (j - k); };
  const counted = () => { // the side of a coil whose turns go through an upright loop, where only one side does. x is in m
    if (!loop || s.S !== 'upright' || s.shape !== 'coil') return null; const a = s.a / 100, X = s.x / 100, h = s.size / 100, z = s.z / 100, sides = [a, -a].filter(v => Math.abs(v - X) < h); if (sides.length !== 1) return null;
    const p = parts[0], at = Array.from({ length: M.turns(p) }, (_, j) => M.height(p, j)).filter(v => Math.abs(v - z) < h).sort((a, b) => a - b); return at.length ? { x: sides[0], at, inner: Math.abs(X - h) < a } : null;
  };
  function showSum() { // what has been counted so far
    for (const b of rounds) put(b, rounding ? 'Stop' : 'Walk around'); if (!loop) { put($('round-note'), ''); return; } const dark = loop.on || shut(), v = dark ? 0 : sofar(), turns = dark ? null : counted(); put($('c-sum'), dark ? '?' : unit.amp(v)); put($('c-I'), dark ? '?' : open() ? 'not a closed circuit' : unit.amp(loop.I));
    put($('round-note'), dark ? '' : turns?.inner ? `the inner side alone: ${unit.amp(loop.steps[loop.steps.length / 4 - 1].sum)}` : open() ? '' : 'after one round, it’s the current through the loop');
  }
  function points() { // the direction of the field, in words
    const p = q.Hp / q.size, up = q.Hz / q.size, way = q.Hr > 0 ? 'out' : 'in';
    if (s.shape === 'two') { const a = Math.round((Math.atan2(q.H[1], q.H[0]) / RAD + 360) % 360) % 360; return a % 90 ? `level, ${a}° round from x` : ['along x', 'along y', 'against x', 'against y'][a / 90]; }
    if (Math.abs(p) > 0.9995) return `${p > 0 ? 'anticlockwise' : 'clockwise'}, from above`;
    if (up > 0.9995) return 'straight up'; if (up < -0.9995) return 'straight down'; return Math.abs(up) < 0.02 ? `straight ${way}` : `${up > 0 ? 'up' : 'down'} and ${way}`;
  }
  const NOTE = { piece: 'The field runs in rings around the line of the piece.', wire: 'The lines are rings around the wire. They never begin or end.', rod: 'Inside the wire, only the current further in than you are counts.', ring: 'Every line goes through the circle, and comes back outside.', square: 'Every line goes through the square, and comes back outside.', coil: 'Inside, the lines run straight and even. Outside, there’s almost nothing left.', cable: 'The field stays inside the shield. Outside, there’s none.', donut: 'All of the field is inside the ring coil, and runs round in it.' };
  function note() {
    if (shut()) return 'First your prediction, in the task. Until then, what gives the answer away stays hidden.';
    if (cover === 'far') return 'And twice as far away, what’s left of the field? Pull the probe out to see, or predict it in task 3.';
    if (loop) { const less = Math.abs(loop.I) - Math.abs(loop.sum); return loop.on ? 'Your loop goes right through a wire. Make it a little larger or smaller, or move it.' : open() ? `Ampère’s law doesn’t hold for a piece of a circuit. The rest of the circuit ${loop.I && less > 0.005 ? `would add the missing ${unit.amp(less)}` : 'has a field on this loop, too'}.` : loop.most < 1e-6 ? 'There’s no field on this loop.' : 'Teal: the field runs along with you. Pink: it runs against you.'; }
    if (flux) return flux.on ? 'The sphere cuts through a wire. Make it a little larger or smaller, or move it.' : flux.out < 1e-15 ? 'No field goes through this sphere.' : 'Teal tiles let the field out, and pink ones let it in.';
    if (show.size) return top ? 'Brighter means stronger. From one thin curve to the next, the field halves. These curves aren’t field lines.' : 'There is no field to show.';
    if (show.pieces) return (s.shape === 'wire' ? 'Beside each violet piece, a bar shows its share of H: long in front of you, short far up and down.' : 'Violet: pieces of the current.') + ' Tip to tail, the pale arrows of all pieces make H.';
    if (show.arrows && !show.lines) return 'Compass needles all have the same length. The brighter one is, the stronger is the field there.';
    if (!parts.some(p => p.I)) return 'No current, no field.';
    if (s.shape === 'two') return !s.I || !s.I2 ? 'Only one wire has a current, so the lines are rings.' : s.I * s.I2 > 0 ? 'Between the wires, the two fields are against each other. The two wires pull together.' : 'Between the wires, the two fields add up. The two wires push apart.';
    if (s.shape === 'wire' && s.l < Infinity) return 'This is only a part of a circuit: the current has to come from somewhere, and go on.';
    if (short()) return M.turns(parts[0]) === 1 ? 'With one turn, a coil is just a circle.' : s.l < 8 * s.a ? 'A short coil is like a thick circle: its lines spread out soon, and there’s field outside, too.' : 'With so much room between its turns, the field isn’t even.';
    return NOTE[s.shape];
  }
  function remember() { try { const base = { ...start, ...SHAPES[s.shape].set, shape: 'wire' }, x = {}; for (const k of ['shape', ...Object.keys(SHAPES[s.shape].knobs), 'R', 't', 'f', 'B', ...s.S === 'none' ? [] : ['S', 'size', 'x', 'z']]) if (s[k] !== base[k]) x[k] = s[k] === Infinity ? 'endless' : s[k]; const u = new URLSearchParams(x).toString(); history.replaceState(null, '', u ? '?' + u : location.pathname); } catch { /* not allowed in some frames */ } }
  function recall() {
    const u = new URLSearchParams(location.search), w = u.get('shape'); if (SHAPES[w]) { s.shape = w; Object.assign(s, SHAPES[w].set); } if (FAR.includes(+u.get('B'))) s.B = +u.get('B'); if (LOOPS.includes(u.get('S'))) s.S = u.get('S');
    for (const key of [...Object.keys(SHAPES[s.shape].knobs), ...Object.keys(PLACE)]) if (u.has(key)) { const v = u.get(key) === 'endless' ? Infinity : number(u.get(key)); if (!Number.isNaN(v)) set(key, v); }
  }
  const back = {};                                                         // what didn't fit into the picture any more comes back when one looks further
  function choose(shape, more = {}) {
    stop(); const { look, keys, cover: hide = null, ...rest } = more; cover = hide; chain = share = 1; Object.assign(s, { R: 10, f: 0 }, SHAPES[shape].set, rest, { shape }); for (const k in s) if (s[k] === 'endless') s[k] = Infinity;
    fitted = false; for (const k in back) delete back[k]; makeKnobs(); if (look) turnTo(look); if (keys !== undefined) for (const k of Object.keys(show)) show[k] = keys.includes(k); update('shape');
  }
  function fitLoop() { const { S, size, x, z } = fitting(); Object.assign(s, { S, size: Math.max(0.5, size), x, z }); }

  // ---------- The picture
  let cam = null; const screen = p => { const a = cam.at(p); return [a[0], a[1]]; };
  function arrow(g, a, b, color, width, size) { const len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 1.5) return; const k = Math.min(size, len * 0.6), ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len, c = [b[0] - ux * k, b[1] - uy * k]; stroke(g, color, width, [a, c]); g.fillStyle = color; g.beginPath(); g.moveTo(...b); g.lineTo(c[0] - uy * k * 0.52, c[1] + ux * k * 0.52); g.lineTo(c[0] + uy * k * 0.52, c[1] - ux * k * 0.52); g.fill(); }
  function endOn(g, [x, y], r, color, towards) { // an arrow that points at you is a circle with a dot, and one that points away has a cross
    g.fillStyle = '#191a1d'; g.beginPath(); g.arc(x, y, r + 2.5, 0, 7); g.fill(); stroke(g, color, 2.4, [[x + r, y], ...Array.from({ length: 24 }, (_, j) => [x + r * Math.cos((j + 1) * Math.PI / 12), y + r * Math.sin((j + 1) * Math.PI / 12)])]);
    if (towards) dot(g, x, y, r * 0.36, color); else { const e = r * 0.7; stroke(g, color, 2.4, [[x - e, y - e], [x + e, y + e]]); stroke(g, color, 2.4, [[x - e, y + e], [x + e, y - e]]); }
  }
  const facing = (P, d) => { const eye = cam.n.map((v, j) => v * 4.6 * cam.B - P[j]); return (d[0] * eye[0] + d[1] * eye[1] + d[2] * eye[2]) / (Math.hypot(...d) * Math.hypot(...eye) || 1); };      // 1: straight at you, -1: straight away
  function drawSpace() {
    const lay = (straight() || s.shape === 'donut') && Math.abs(view.pitch) > 1.3; if (lay !== flat) { flat = lay; picture(); }      // from above, one level of rings is enough
    const c = sheet('space'); if (!c) return; const { g, w, h } = c, B = s.B / 100; cam = W.camera(view, B, w, h);
    const P = q.P, p = screen(P), O = screen([0, 0, 0]);
    W.paint(g, cam, [...scene, ...loop ? W.way(shut() ? loop.steps.map(e => ({ ...e, d: 0 })) : loop.steps, share, B) : [], ...flux ? shut() ? W.surface(flux.tiles.map(t => ({ ...t, D: 0 }))) : flux.items : []]);
    if (s.S !== 'none') { const m = screen([s.x / 100, 0, s.z / 100]); g.strokeStyle = loop ? VIOLET : TEAL; g.lineWidth = 2; g.beginPath(); g.arc(...m, 13, 0, 7); g.stroke(); }
    if (loop && !loop.on && (rounding || share < 1)) { const f = cap(share, 0, 1), m = screen(M.path(S(), f)); dot(g, ...m, 8, '#191a1d'); dot(g, ...m, 6, VIOLET); if (!shut()) say(g, unit.amp(sofar()), m[0] + 12, m[1] - 8, { size: 15, weight: 800, color: VIOLET, halo: HALO }); }
    let here = ''; const busy = [p];
    // The probe: its distance from the middle, the arrow of the field, and, if asked for, the pieces it's made of
    stroke(g, 'rgba(244,244,244,.75)', 1.5, [O, p], [5, 5]);
    if (!q.on && !hidden()) {
      const long = cap(q.size * scale, 0.09 * B, 0.75 * B) / (q.size || 1);
      const T = screen(P.map((v, j) => v + q.H[j] * long)), some = q.size > 0, front = some ? facing(P, q.H) : 0, end = Math.abs(front) > 0.93;
      if (show.pieces) {
        const list = W.groups(parts, ...P), most = Math.max(1e-30, ...list.map(f => Math.hypot(...f.H))), much = most * long, k = q.size > 1e-3 * most ? long : 0.22 * B / most; let at = P;
        if (list.length <= 17) for (const f of list) { const a = screen(f.c.map(v => cap(v, -1.2 * B, 1.2 * B))); stroke(g, 'rgba(157,123,240,.4)', 1, [a, p]); }
        for (const f of list) if (Math.hypot(...f.c) < 1.1 * B) {
          if (s.shape === 'wire') { const e = 0.32 * B * Math.hypot(...f.H) / most, a = screen(f.c), b = screen([f.c[0] - e * cosd(s.f), f.c[1] - e * sind(s.f), f.c[2]]); stroke(g, '#191a1d', 9, [a, b]); stroke(g, PALE, 6, [a, b]); }      // the row of bars of lecture 18
          const d = Math.hypot(...f.dl) || 1, e = f.dl.map(v => v / d * 0.05 * B); arrow(g, screen(f.c.map((v, j) => v - e[j])), screen(f.c.map((v, j) => v + e[j])), INK.fwd, 4, 9);
        }
        const dx = T[0] - p[0], dy = T[1] - p[1], d = Math.hypot(dx, dy), o = d > 8 && !end ? (-dx < -3 || Math.abs(dx) <= 3 && dy < 0 ? 1 : -1) * 13 / d : 0, beside = v => { const a = screen(v); return [a[0] + dy * o, a[1] - dx * o]; };      // the chain runs beside the arrow of H, not under it
        list.forEach((f, j) => { const part = cap(chain * list.length - j, 0, 1); if (!part) return; const to = at.map((v, i) => v + f.H[i] * k * part); arrow(g, beside(at), beside(to), PALE, 2.4, 7); at = to; });      // one after the other
      }
      if (some && end) { here = front > 0 ? 'here: out of the picture' : 'here: into the picture'; endOn(g, [p[0], p[1] - 24], 9, TEAL, front > 0); } else if (some) { g.save(); g.shadowColor = '#191a1d'; g.shadowBlur = 5; arrow(g, p, T, TEAL, 4, 14); g.restore(); }
      const right = end || T[0] >= p[0] - 4, name = `{H} = ${amps(q.size)}`, want = end ? p[0] + 18 : some ? (Math.abs(T[1] - p[1]) > 22 ? T[0] + (right ? 10 : -10) : right ? Math.max(T[0] + 10, p[0] + 14) : Math.min(T[0] - 10, p[0] - 14)) : p[0] + 12, x = right ? Math.min(want, w - 122) : Math.max(want, 122), y = cap(some && x !== want ? Math.min(T[1], Math.abs(T[0] - p[0]) < 60 ? p[1] - (end ? 38 : 5) : T[1]) - 13 : (some && !end ? Math.abs(T[1] - p[1]) > 22 ? T[1] : Math.min(T[1], p[1]) : p[1] - (end ? 24 : 14)) + 5, 18, h - 8); busy.push([x + (right ? 20 : -20), y - 5], [x + (right ? 85 : -85), y - 5]); say(g, name, x, y, { color: TEAL, weight: 800, align: right ? 'left' : 'right', halo: HALO });      // above the arrow, where there's no room beside it
    }
    put($('q-here'), here);
    dot(g, ...p, 9, '#191a1d'); dot(g, ...p, 7, '#fff'); dot(g, ...p, 2.6, '#191a1d');
    if (s.R > 0.02 * s.B) {
      const m = [(O[0] + p[0]) / 2, (O[1] + p[1]) / 2], d = Math.hypot(p[0] - O[0], p[1] - O[1]) || 1, name = `{R} = ${cm(s.R)}${(s.shape === 'rod' || s.shape === 'cable') && level(P) < s.a / 100 ? ', inside' : ''}`, steep = Math.abs(p[1] - O[1]) > Math.abs(p[0] - O[0]); busy.push(d > 60 ? [m[0] - (p[1] - O[1]) / d * 14 + (steep ? 35 : 0), m[1] + Math.abs(p[0] - O[0]) / d * 20] : [p[0], p[1] + 22]);
      if (d > 60) say(g, name, m[0] - (p[1] - O[1]) / d * 14, m[1] + Math.abs(p[0] - O[0]) / d * 20 + 4, { size: 14, align: steep ? 'left' : 'center', halo: HALO }); else say(g, name, p[0], p[1] + 27, { size: 14, align: 'center', halo: HALO });
    }
    if (loop) drawLoop(g, B, busy);
    // A length of a quarter of what one can see, as it is in the middle
    const L = s.B / 4, px = cam.S * L / 100; stroke(g, INK.soft, 1.5, [[12, h - 20], [12, h - 14], [12 + px, h - 14], [12 + px, h - 20]]); say(g, `${L} cm`, 12 + px / 2, h - 22, { size: 13, color: INK.soft, align: 'center', weight: 500 });
  }

  let corner = 0;
  function drawLoop(g, B, busy) { // which side counts as plus, and the turns that go through
    const up = s.S === 'upright', C = [s.x / 100, 0, s.z / 100], e = 0.52 * s.size / 100, long = cap(0.8 * s.size / 100, 0.1 * B, 0.22 * B), thumb = up ? [0, 1, 0] : [0, 0, 1], bases = [[-e, e], [-e, -e], [e, -e], [e, e]].map(([a, b]) => up ? [C[0] + a, 0, C[2] + b] : [C[0] + a, b, C[2]]);
    const t = shut() ? null : counted(), c = screen([C[0], 0, C[2] - s.size / 100]); if (t) busy.push([c[0], c[1] + 12]);
    const room = bases.map(a => { const A = screen(a), Q = screen(a.map((v, j) => v + thumb[j] * long)); return Math.min(...busy.flatMap(b => [Math.hypot(A[0] - b[0], A[1] - b[1]), Math.hypot(Q[0] + 18 - b[0], Q[1] - b[1])])); }); if (room[corner] < 34) corner = room.indexOf(Math.max(...room));      // it moves only when something is in its way
    const a = bases[corner], b = a.map((v, j) => v + thumb[j] * long), A = screen(a), Q = screen(b), front = facing(a, thumb);
    if (Math.abs(front) > 0.93) { endOn(g, A, 6, VIOLET, front > 0); say(g, 'plus', A[0] + 12, A[1] + 5, { size: 13, weight: 700, color: VIOLET, halo: HALO }); } else { arrow(g, A, Q, VIOLET, 3, 10); say(g, 'plus', Q[0] + 7, Q[1] + 2, { size: 13, weight: 700, color: VIOLET, halo: HALO }); }
    if (!t) return; const z = share >= 0.25 ? Infinity : M.path(S(), share)[2], n = t.at.filter(v => v <= z).length;      // they light up as you walk past them
    t.at.forEach((v, j) => { const m = screen([t.x, 0, v]); dot(g, ...m, 4.4, '#191a1d'); dot(g, ...m, 3.2, j < n ? VIOLET : '#8b8f99'); }); say(g, `${n} turn${n === 1 ? '' : 's'}`, c[0], c[1] + 18, { size: 14, weight: 800, color: VIOLET, align: 'center', halo: HALO });
  }

  // ---------- The field along the walk, and the sum once around
  const nice = v => { const p = 10 ** Math.floor(Math.log10(v)), m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; };
  const least = () => s.B / 100;                                          // where the log scale begins
  function sample() { // along the ray through the probe
    const N = 480, H = [], clear = []; for (let j = 0; j <= N; j++) { const P = place(s.B * Math.max(j, 0.3) / N), v = Math.hypot(...M.field(parts, ...P)); clear.push(Math.min(...parts.map(p => p.kind === 'tube' ? Infinity : near(p, P))) * 100 / s.B); H.push(clear[j] < 1e-6 ? Infinity : v < NONE ? 0 : v); }
    const high = least => Math.max(0, ...H.filter((v, j) => clear[j] > least)), all = high(0.024), some = H.filter((v, j) => v > 1e-6 && j >= N / 100);      // close to a thin wire, the field grows without end
    return { H, N, t: s.t, f: s.f, top: 1.15 * high(s.shape === 'coil' || s.shape === 'donut' ? 0.04 : 0.16) || 1, logs: [Math.max(all / 1e5, Math.min(all / 30, 0.7 * Math.min(all, ...some))) || 0.01, 1.3 * all || 1] };
  }
  const tag = { size: 13, color: INK.soft, weight: 500 };
  function rows(g, lo, hi, x0, x1, Y, logs) { // the lines across, with their numbers
    const ys = [], st = nice((hi - lo) / 4.5); if (logs) for (let p = 10 ** Math.ceil(Math.log10(lo) - 1e-9); p <= hi * 1.001; p *= 10) ys.push(p); else for (let v = Math.ceil(lo / st - 1e-9) * st; v <= hi + 1e-9 * st; v += st) ys.push(Math.abs(v) < 1e-9 * st ? 0 : v);
    const digits = logs ? 0 : Math.max(0, -Math.floor(Math.log10(st) + 1e-9));
    for (const v of ys) { stroke(g, v === 0 ? INK.zero : INK.rule, v === 0 ? 1.4 : 1, [[x0, Y(v)], [x1, Y(v)]]); say(g, neat(logs && v < 1 ? String(Number(v.toPrecision(1))) : Math.abs(v) >= 1e6 ? plain(v / 1e6, 1) + 'M' : Math.abs(v) >= 9999.5 ? plain(v / 1000, 1) + 'k' : v.toFixed(digits)), x0 - 7, Y(v) + 5, { ...tag, align: 'right', color: v === 0 ? INK.zero : INK.soft }); }
  }
  function frameOf(c, lo, hi, logs) {
    const { g, w, h, small } = c, x0 = small ? 50 : 58, x1 = w - 12, y0 = 24, y1 = h - 28, min = least(), X = logs ? R => x0 + (x1 - x0) * Math.log(Math.max(R, min) / min) / Math.log(s.B / min) : R => x0 + (x1 - x0) * R / s.B, Y = logs ? v => y1 - (y1 - y0) * Math.log(Math.max(v, lo) / lo) / Math.log(hi / lo) : v => y1 - (y1 - y0) * (v - lo) / (hi - lo);
    const xs = logs ? [0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200].filter(v => v >= min && v <= s.B) : [0, 0.25, 0.5, 0.75, 1].map(f => f * s.B);
    for (const x of xs) { stroke(g, INK.rule, 1, [[X(x), y0], [X(x), y1]]); if (X(x) < x1 - 62) say(g, plain(x, 1), X(x), y1 + 17, { ...tag, align: 'center' }); }
    rows(g, lo, hi, x0, x1, Y, logs); say(g, 'A/m', x0 - 7, 13, { ...tag, align: 'right' }); say(g, '{R} in cm', x1, y1 + 17, { ...tag, align: 'right' });
    return { x0, x1, y0, y1, X, Y, min };
  }
  const later_ = (g, a, text = 'first your prediction') => say(g, text, (a.x0 + a.x1) / 2, (a.y0 + a.y1) / 2, { align: 'center', color: INK.soft, halo: HALO });
  const clip = (g, a) => { g.save(); g.beginPath(); g.rect(a.x0, a.y0, a.x1 - a.x0, a.y1 - a.y0 + 1); g.clip(); };
  function guidesHere() { // dashed curves to compare with, where the shape has one
    if (cover === 'far' || q.on || !q.size || !s.R) return []; const r = 100 * level(q.P), dipole = [[2, 'like 1/R²'], [3, 'like 1/R³']];
    if (s.shape === 'ring') return s.R > s.a ? dipole : []; if (s.shape === 'square') return s.R > s.w / 2 ? dipole : []; if (s.shape === 'coil') return r > s.a || s.R > s.l / 2 ? dipole : [];
    if ((s.shape === 'rod' || s.shape === 'cable') && r < s.a || s.shape === 'donut' && Math.hypot(r - s.a, 100 * q.P[2]) > s.b) return []; return [[1, 'like 1/R'], [2, 'like 1/R²']];
  }
  const follows = n => { const v = curves.H[curves.N]; return v > 0 && s.R < 0.75 * s.B && Math.abs(q.size * (s.R / s.B) ** n / v - 1) < 0.05; };      // is the curve from here on just like this guide?
  function drawH() {
    const c = sheet('graph-h'); if (!c) return; const { g } = c, { H, N, top } = curves, logs = show.log, a = frameOf(c, ...logs ? curves.logs : [0, top], logs), seen = !logs || s.R >= a.min; if (hidden()) return later_(g, a); clip(g, a); const guides = guidesHere();
    for (const [n] of guides) curve(g, '#8b8f99', 1.5, logs ? a.min : s.B / 200, s.B, s.B / 200, R => [a.X(R), Math.max(-50, a.Y(q.size * (s.R / R) ** n))], [5, 5]);
    g.strokeStyle = TEAL; g.lineWidth = 3; g.beginPath(); for (let j = 0; j <= N; j++) { const R = s.B * Math.max(j, 0.3) / N; if (logs && R < a.min) continue; g.lineTo(a.X(R), cap(a.Y(H[j]), a.y0 - 40, a.y1 + 30)); } g.stroke(); g.restore();
    const names = []; if (!logs) for (const [n, name] of guides) { const y = a.Y(q.size * (s.R / s.B) ** n), same = follows(n); if (y > a.y0 + 8 && y < a.y1 - 2 && (same || Math.abs(y - a.Y(H[N])) > 5) && names.every(m => Math.abs(m - y) > 15)) { names.push(y); say(g, same ? name.replace('like', 'just like') : name, a.x1 - 4, y - (same ? 9 : 5), { size: 13, color: same ? '#fff' : '#a5a9b3', align: 'right', weight: same ? 800 : 600, halo: HALO }); } }
    if (!q.on && seen) { // the probe, and the place twice as far away
      const x = a.X(s.R), y = Math.max(a.y0, a.Y(q.size)); stroke(g, 'rgba(244,244,244,.5)', 1.2, [[x, a.y0], [x, a.y1]]); dot(g, x, y, 7, '#191a1d'); dot(g, x, y, 5.5, '#fff'); const far = 2 * s.R <= s.B && s.R > 0.04 * s.B && q.far !== null && cover !== 'far';
      if (!logs) say(g, amps(q.size), x + (x > a.x1 - 100 ? -10 : 10), Math.max(a.y0 + 12, y - 8), { color: TEAL, weight: 800, align: x > a.x1 - 100 ? 'right' : 'left', halo: HALO });
      if (far) { // its label keeps clear of the probe's
        const X = a.X(2 * s.R), Y = Math.max(a.y0, a.Y(q.far * q.size)), right = X > a.x1 - 150, low = Y - 12 < y + 16 && Y > y - 30; dot(g, X, Y, 4.5, TEAL);
        if (!logs) say(g, `twice as far: ${plain(q.far * 100, q.far < 0.1 ? 1 : 0)}%`, right ? a.x1 - 4 : X + 4, low ? (Y < a.y1 - 60 ? Y + 24 : Y - 46) : Y - 12 - (right && names.some(m => Math.abs(m - Y) < 22) ? 14 : 0), { size: 14, weight: 700, align: right ? 'right' : 'left', halo: HALO });
      }
      if (logs) nameLogs(g, a, guides, x, y, far);
    } else if (q.on) say(g, 'the probe is on the wire', (a.x0 + a.x1) / 2, a.y0 + 20, { align: 'center', color: INK.orange, halo: HALO });
  }
  function nameLogs(g, a, guides, x, y, far) { // on log scales: above a falling curve and below it there's room. What finds none stays away
    const boxes = [], put = (text, X, Y, o) => { const wide = 7.6 * text.length, l = o.align === 'right' ? X - wide : X; if (l < a.x0 || l + wide > a.x1 + 6 || Y < a.y0 + 8 || Y > a.y1 - 3 || boxes.some(b => l < b[1] && l + wide > b[0] && Math.abs(Y - b[2]) < 17)) return false; boxes.push([l, l + wide, Y]); say(g, text, X, Y, { size: 14, weight: 700, halo: HALO, ...o }); return true; };
    put(amps(q.size), Math.min(x + 10, a.x1 - 84), Math.max(a.y0 + 12, y - (x > a.x1 - 94 ? 14 : 8)), { size: undefined, color: TEAL, weight: 800 });
    if (far) { const X = a.X(2 * s.R), Y = Math.max(a.y0, a.Y(q.far * q.size)); put(`twice as far: ${plain(q.far * 100, q.far < 0.1 ? 1 : 0)}%`, q.far < 1 ? X - 8 : Math.min(X + 8, a.x1 - 145), Math.min(Y + 21, a.y1 - 6), { align: q.far < 1 ? 'right' : 'left' }); }
    boxes.push([x - 9, x + 9, y + 5]); if (far) boxes.push([a.X(2 * s.R) - 8, a.X(2 * s.R) + 8, a.Y(q.far * q.size) + 5]);
    for (const [n, name] of guides) {
      const at = R => a.Y(q.size * (s.R / R) ** n), end = at(s.B), enters = a.X(s.R * (q.size / curves.logs[1]) ** (1 / n));
      if (follows(n)) { const Y = at(s.B * (s.B / a.min) ** (-90 / (a.x1 - a.x0))) - 10; [0, 18, 36].some(up => put(name.replace('like', 'just like'), a.x1 - 4, Y - up, { size: 13, align: 'right', weight: 800 })); }
      else if (n === guides[guides.length - 1][0] && enters > a.x0) { if (curves.H.every((v, j) => { const X = a.X(s.B * j / curves.N); return X < enters + 5 || X > enters + 75 || Math.abs(a.Y(v) - a.y0 - 8) > 12; })) put(name, enters + 9, a.y0 + 13, { size: 13, weight: 600, color: '#a5a9b3' }); } else put(name, a.x1 - 4, end - 6, { size: 13, align: 'right', weight: 600, color: '#a5a9b3' });
    }
  }
  function drawC() { // what has been counted, against how much of the loop has been walked
    const c = sheet('graph-c'); if (!c) return; const { g, w, h, small } = c, x0 = small ? 50 : 58, x1 = w - 12, y0 = 24, y1 = h - 28, box = { x0, x1, y0, y1 }, X = u => x0 + (x1 - x0) * u;
    if (!loop || loop.on) { stroke(g, INK.rule, 1, [[x0, y0], [x0, y1], [x1, y1]]); return later_(g, box, !loop ? (flux ? 'you can’t walk around a sphere: choose a circle' : 'choose a loop, and walk around it') : 'the loop goes through a wire'); }
    const all = [0, loop.I, ...loop.steps.map(e => e.sum)], hi = Math.max(...all), lo = Math.min(...all), pad = 0.14 * (hi - lo) || 1, a = lo < -1e-9 ? lo - pad : 0, b = hi > 1e-9 ? hi + pad : lo < -1e-9 ? 0 : 1, Y = v => y1 - (y1 - y0) * (v - a) / (b - a), blank = shut();
    [[0, '0'], [0.25, '¼'], [0.5, '½'], [0.75, '¾'], [1, small ? 'around' : 'once around']].forEach(([u, name]) => { stroke(g, INK.rule, 1, [[X(u), y0], [X(u), y1]]); say(g, name, X(u), y1 + 17, { ...tag, align: u === 1 ? 'right' : 'center' }); }); say(g, 'A', x0 - 7, 13, { ...tag, align: 'right' });
    if (blank) return later_(g, box); rows(g, a, b, x0, x1, Y, false);
    if (!open()) { stroke(g, INK.white, 1.5, [[x0, Y(loop.I)], [x1, Y(loop.I)]], [6, 5]); say(g, `the current through it: ${unit.amp(loop.I)}`, x0 + 8, Y(loop.I) + (loop.I < 0 ? 17 : -8), { size: 14, weight: 700, halo: HALO }); }
    const e = loop.steps, n = e.length, line = [[X(0), Y(0)], ...e.map((p, j) => [X((j + 1) / n), Y(p.sum)])], k = Math.round(share * n); stroke(g, 'rgba(183,157,246,.35)', 2, line); if (k) stroke(g, VIOLET, 3, line.slice(0, k + 1));
    const v = sofar(), x = X(share), y = Y(v), left = x > x1 - 90; dot(g, x, y, 7, '#191a1d'); dot(g, x, y, 5.5, VIOLET); say(g, unit.amp(v), x + (left ? -10 : 10), y + (v < loop.I / 2 || loop.I < 0 ? -9 : 21), { color: VIOLET, weight: 800, align: left ? 'right' : 'left', halo: HALO });
  }

  // ---------- The equations, with their numbers and the lab's readings
  let lines = [], verdict = '';
  const H_ = sub => `\\textcolor{#0b6e5c}{H${sub ? '_' + sub : ''}}`, H$ = '\\textcolor{#0b6e5c}{\\mathbf{H}}', B_ = '\\textcolor{#1f5fae}{B}', B$ = '\\textcolor{#1f5fae}{\\mathbf{B}}', mu = '\\mu_0', MU = '4\\pi\\!\\times\\!10^{-7}', len = v => n_(v, 4), sq = v => `${n_(v, 4)}^2`, wrap = v => v < 0 ? `(${v})` : v, phi = '\\varphi', root = v => Math.sqrt(v);
  function theory() { // H at the probe, as the lecture's formulas give it. None where there's no short one
    const [x, y, z] = q.P, r = level(q.P), R = s.R / 100, a = s.a / 100, b = s.b / 100, l = s.l / 100, I = s.I, i = p4(I), pi2 = 2 * Math.PI, give = (sub, num, tex, val, how) => ({ sub, num, tex, val, how });
    const long = (how = '') => give(phi, '18.2', [`\\frac{I}{2\\pi r}`, `\\frac{${i}}{2\\pi\\times${len(r)}}`], I / (pi2 * r), how), none = (sub, how) => give(sub, '18.2', ['0'], 0, how);
    switch (s.shape) {
      case 'piece': return R ? give(phi, '18.1', [`\\frac{I\\,dl\\,\\sin\\theta}{4\\pi R^2}`, `\\frac{${i}\\times${len(l)}\\times\\sin ${n_(s.t)}^\\circ}{4\\pi\\times${sq(R)}}`], I * l * Math.sin(s.t * RAD) / (4 * Math.PI * R * R)) : null;
      case 'wire': {
        if (l === Infinity) return r ? long('the probe: the fields of all pieces, added up') : null; if (!r) return R > l / 2 ? give(phi, '18.1', ['0'], 0, 'straight ahead of a wire, there’s no field') : null;
        const up = l / 2 - z, down = l / 2 + z, c = up / Math.hypot(r, up) + down / Math.hypot(r, down);
        return z ? give(phi, '18.1', [`\\frac{I}{4\\pi r}\\,(\\cos\\theta_1+\\cos\\theta_2)`, `\\frac{${i}}{4\\pi\\times${len(r)}}\\times${n_(c, 4)}`], I * c / (4 * Math.PI * r), 'the probe. The angles are at the two ends of the wire') : give(phi, '18.1', [`\\frac{I}{2\\pi r}\\,\\frac{\\ell/2}{\\sqrt{r^2+(\\ell/2)^2}}`, `\\frac{${i}}{2\\pi\\times${len(r)}}\\times\\frac{${len(l / 2)}}{${n_(Math.hypot(r, l / 2), 4)}}`], I * c / (4 * Math.PI * r));
      }
      case 'rod': return r > a ? long('the probe: outside, like a thin wire') : give(phi, '18.2', [`\\frac{I\\,r}{2\\pi a^2}`, `\\frac{${i}\\times${len(r)}}{2\\pi\\times${sq(a)}}`], I * r / (pi2 * a * a), 'the probe: only the current further in counts');
      case 'ring': { if (r) return null; const w = R * R + a * a; return R ? give('z', '18.1', [`\\frac{I\\,a^2}{2\\,(a^2+R^2)^{3/2}}`, `\\frac{${i}\\times${sq(a)}}{2\\times${n_(w, 5)}^{3/2}}`], I * a * a / (2 * w ** 1.5)) : give('z', '18.1', [`\\frac{I}{2a}`, `\\frac{${i}}{2\\times${len(a)}}`], I / (2 * a)); }
      case 'square': { if (r) return null; const w = s.w / 100, p2 = R * R + w * w / 4, D = root(p2 + w * w / 4); return R ? give('z', '18.1', [`\\frac{I\\,s^2}{2\\pi\\,\\rho^2\\sqrt{\\rho^2+s^2/4}}`, `\\frac{${i}\\times${sq(w)}}{2\\pi\\times${n_(p2, 5)}\\times${n_(D, 4)}}`], I * w * w / (pi2 * p2 * D), 'the probe. ρ: from the probe to the middle of a side, so ρ² = R² + s²/4') : give('z', '18.1', [`\\frac{2\\sqrt2\\,I}{\\pi s}`, `\\frac{2\\sqrt2\\times${i}}{\\pi\\times${len(w)}}`], 2 * Math.SQRT2 * I / (Math.PI * w)); }
      case 'two': { const one = (j, X, J) => { const D = Math.abs(y) > 1e-9 ? Math.hypot(x - X, y) : x - X; return { j, I: J, X, D, H: J / (pi2 * D) }; }, d = s.d / 200, A = one(1, -d, s.I), C = one(2, d, s.I2); return Math.abs(A.D) > 1e-9 && Math.abs(C.D) > 1e-9 ? { two: [A, C] } : null; }
      case 'cable': return r < a - 1e-9 ? give(phi, '18.2', [`\\frac{I\\,r}{2\\pi a^2}`, `\\frac{${i}\\times${len(r)}}{2\\pi\\times${sq(a)}}`], I * r / (pi2 * a * a), 'the probe: as inside the thick wire') : r > b + 1e-9 ? none(phi, 'the current out and the current back add up to zero') : r > a && r < b ? long() : null;
      case 'donut': return Math.hypot(r - a, z) < b - 1e-9 ? { ...give(phi, '18.2', [`\\frac{N I}{2\\pi r}`, `\\frac{${s.N}\\times${i}}{2\\pi\\times${len(r)}}`], s.N * I / (pi2 * r)), rough: true } : Math.hypot(r - a, z) > b + 1e-9 ? { ...none(phi, 'as much current goes up through a circle here as comes down'), few: true } : null;
      default: return null;
    }
  }
  function equations() {
    const T = q.on ? null : theory(), list = [], [x, y, z] = q.P, r = level(q.P), R = s.R / 100, around = cover === 'loop' ? null : loop, dash = { wait: '–', skip: true }, strong = Math.max(q.size, ...parts.map(p => Math.hypot(...M.field([p], ...q.P))), 1e-3 * parts.reduce((m, p) => m + Math.abs(p.I) * (p.N || Math.max(1, (p.n || 0) * (p.l || 0))), 0)) || 1;
    const leaks = e => Math.abs(e.Hp) > 0.002 * Math.max(1e-3 * strong, 1e-3), GAPS = 'zero for many turns, side by side. Here, a little gets out between them';
    const add = (name, num, lines, star) => list.push({ name, num, star, line: star, tag: '', lines }), read = sub => e => sub === 'z' ? e.Hz : sub === 'y' ? e.H[1] : e.Hp;
    const like = (name, num, tx, value, got, u = 'field', extra = '') => { const f = value ? got / value : 0, same = Math.abs(f - 1) <= 0.002; add(name, num, [{ tex: tx, value, unit: u, how: (same ? 'the probe' : 'what the probe reads, as a share of this') + extra, read: () => same ? got : { wait: neat(plain(f * 100, 1)) + '%', skip: true } }]); };
    // The field
    if (q.on) add('The field at the probe', '18.1', [{ tex: H$, text: '?', how: 'the probe sits on the wire: move it a little', read: () => dash }]);
    else if (T?.two) {
      const [A, C] = T.two, level_ = Math.abs(y) > 1e-9, ring = p => ({ tex: [`${H_(p.j)}=\\frac{I_${p.j}}{2\\pi r_${p.j}}`, `=\\frac{${p4(p.I)}}{2\\pi\\times${len(p.D)}}`], value: p.H, unit: 'field', how: `the probe, with only the ${p.j === 1 ? 'left' : 'right'} wire there${p.j === 1 ? '. r₁: from the wire to the probe' : ''}`, read: () => { const H = M.add([parts[p.j - 1]], ...q.P).H; return (H[1] * (x - p.X) - H[0] * y) / p.D; } }), cos = ((x - A.X) * (x - C.X) + y * y) / (A.D * C.D);
      if (level_) add('A ring of field around each wire', '18.2', [ring(A), ring(C), { tex: [`${H_()}=\\sqrt{${H_(1)}^2+${H_(2)}^2+2${H_(1)}${H_(2)}\\cos\\alpha}`], value: Math.sqrt(Math.max(0, A.H ** 2 + C.H ** 2 + 2 * A.H * C.H * cos)), unit: 'field', scale: Math.max(q.size, 1e-3 * strong), how: `the probe. α = ${plain(Math.acos(cap(cos, -1, 1)) / RAD, 1)}°, between the two fields, or between the two lines from the wires to the probe`, read: e => e.size }]);
      const one = p => ({ tex: [`${H_(p.j)}=\\frac{I_${p.j}}{2\\pi x_${p.j}}`, `=\\frac{${p4(p.I)}}{2\\pi\\times${wrap(len(p.D))}}`], value: p.H, unit: 'field', how: `the probe, with only the ${p.j === 1 ? 'left' : 'right'} wire there${p.j === 1 ? '. x₁: from the wire to the probe, minus if it’s to the left' : ''}`, read: () => M.add([parts[p.j - 1]], ...q.P).H[1] });
      if (!level_) add('A ring of field around each wire', '18.2', [one(A), one(C), { tex: [`${H_('y')}=${H_(1)}+${H_(2)}`], value: A.H + C.H, unit: 'field', scale: Math.max(Math.abs(A.H + C.H), 1e-3 * strong), how: 'the probe: both fields run along y here, so just add them', read: read('y') }]);
    } else if (T && T.rough) like('Inside a ring coil', T.num, [`${H_(T.sub)}=${T.tex[0]}`, `=${T.tex[1]}`], T.val, q.Hp, 'field', s.N < 30 ? '. With so few turns, the field isn’t even' : '');
    else if (T) add({ piece: 'Biot–Savart: one short piece', wire: s.l === Infinity ? 'A long wire' : 'Biot–Savart: a wire with two ends', rod: r > s.a / 100 ? 'Outside a thick wire' : 'Inside a thick wire', ring: R ? 'Biot–Savart: on the axis of a circle' : 'Biot–Savart: the middle of a circle', square: R ? 'Biot–Savart: on the axis of a square' : 'Biot–Savart: the middle of a square', cable: r < s.a / 100 ? 'Inside the inner wire' : r > s.b / 100 ? 'Outside the shield' : 'Between wire and shield', donut: 'Outside a ring coil' }[s.shape], T.num, [{ tex: [`${H_(T.sub)}=${T.tex[0]}`, ...T.tex[1] ? [`=${T.tex[1]}`] : []], value: T.val, unit: 'field', scale: Math.max(Math.abs(T.val), 1e-3 * strong, 1e-3), how: e => T.few && leaks(e) ? GAPS : T.how || 'the probe', read: e => T.few && leaks(e) ? { wait: amps(e.Hp), skip: true } : read(T.sub)(e) }]);
    else if (s.shape === 'coil' && (along() || !R)) { // one formula: an even sheet of current, or for a few turns one circle after the other
      const l = s.l / 200, a = s.a / 100, up = l - z, down = l + z, A = Math.hypot(up, a), C = Math.hypot(down, a), f = up / A + down / C, N = M.turns(parts[0]);
      if (N >= 10 && s.n * s.a >= 100) like('Biot–Savart: on the axis of a coil', '18.1', [`${H_('z')}\\approx\\frac{nI}{2}\\,(\\cos\\theta_1+\\cos\\theta_2)`, `=\\frac{${p4(s.n)}\\times${p4(s.I)}}{2}\\times${n_(f, 4)}`], s.n * s.I / 2 * f, q.Hz, 'field', '. The angles are at the two ends of the coil');
      else { const each = Array.from({ length: N }, (_, j) => s.I * a * a / (2 * (a * a + (z - M.height(parts[0], j)) ** 2) ** 1.5)).reduce((m, v) => m + v, 0); add(N === 1 ? 'Biot–Savart: on the axis of one circle' : `Biot–Savart: ${N} circles on one axis`, '18.1', [{ tex: [`${H_('z')}=${N > 1 ? '\\sum' : ''}\\frac{I\\,a^2}{2\\,(a^2+z${N > 1 ? '_j' : ''}^2)^{3/2}}`], value: each, unit: 'field', how: `the probe. z: from ${N > 1 ? 'each' : 'the'} circle to the probe`, read: e => e.Hz }]); }
    } else add('Biot–Savart: add up the fields of all pieces', '18.1', [{ tex: [`${H$}=\\frac{I}{4\\pi}\\int\\frac{d\\mathbf{l}\\times\\hat{\\mathbf{R}}'}{R'^{\\,2}}`], text: ' ', how: `the probe. There’s no short formula for this place${['ring', 'square', 'coil'].includes(s.shape) ? ', only on the axis' : ''}`, read: e => ({ wait: amps(e.size), skip: true }) }]);
    if (!q.on) add('From H to B, in empty space', '1.4', [{ tex: [`${B_}=${mu}${H_()}`, `=${MU}\\times${p4(q.size)}`], value: MU0 * q.size, unit: 'tesla', how: 'the probe', read: e => e.B }]);
    // Like something simpler?
    if (!q.on && R) {
      if (s.shape === 'wire' && s.l < Infinity && r) { if (!z) like('From close by: like an endless wire', '18.2', [`${H_(phi)}\\approx\\frac{I}{2\\pi r}`], s.I / (2 * Math.PI * r), q.Hp); like('From far away: like one short piece', '18.1', [`${H_(phi)}\\approx\\frac{I\\,\\ell\\,\\sin\\theta}{4\\pi R^2}`], s.I * s.l / 100 * Math.sin(s.t * RAD) / (4 * Math.PI * R * R), q.Hp); }
      const m = M.moment(parts), wide = s.shape === 'square' ? s.w / 200 : s.shape === 'coil' ? Math.hypot(s.l / 200, s.a / 100) : s.a / 100;
      if (m && R > 1.2 * wide && (along() || across())) {
        const N = s.shape === 'coil' ? Math.max(1, Math.round(s.n * s.l / 100)) : 1, area = s.shape === 'square' ? (s.w / 100) ** 2 : Math.PI * (s.a / 100) ** 2;
        add('The strength of a small magnet', '17.4', [{ tex: [`m=${N > 1 ? 'N' : ''}I\\,${s.shape === 'square' ? 's^2' : '\\pi a^2'}`, `=${N > 1 ? N + '\\times' : ''}${p4(s.I)}\\times${p4(area)}`], value: N * s.I * area, unit: 'moment', how: 'the lab: all turns together', read: () => m }]);
        like(along() ? 'From far away: like a small magnet' : 'From far away, level with it', '18.1', [`${H_('z')}\\approx${along() ? '\\frac{2m}{4\\pi R^3}' : '-\\frac{m}{4\\pi R^3}'}`], (along() ? 2 : -1) * m / (4 * Math.PI * R ** 3), q.Hz);
      }
      if (s.shape === 'two' && s.I * s.I2 > 0 && !z && R > s.d / 200) like('From far away: like one wire', '18.2', [`${H_(phi)}\\approx\\frac{I_1+I_2}{2\\pi r}`], (s.I + s.I2) / (2 * Math.PI * r), q.Hp);
    }
    if (s.shape === 'coil' && !short() && !q.on && r < s.a / 100 && Math.abs(z) < s.l / 200) like('A long coil', '18.4', [`${H_('z')}\\approx nI`, `=${p4(s.n)}\\times${p4(s.I)}`], s.n * s.I, q.Hz, 'field', Math.abs(q.Hz / (s.n * s.I) - 1) > 0.05 ? '. You’re near its end' : '');
    // Ampère, and no place to begin
    const law = [`\\oint_C${H$}\\cdot d\\mathbf{l}=I\\;\\text{through}`];
    if (!around || loop.on || open()) add('Ampère: what once around counts', '18.2', [{ tex: law, text: ' ', how: cover === 'loop' ? 'first your prediction, in the task' : !loop ? 'choose a loop to see what it counts' : loop.on ? 'the loop goes through a wire: make it larger or smaller' : 'not here: the law needs a closed circuit, and this is only a piece of one', read: () => around && !loop.on ? { wait: unit.amp(loop.sum), skip: true } : dash }], true);
    else add('Ampère: what once around counts', '18.2', [{ tex: law, value: loop.I, unit: 'amp', scale: loop.most, how: 'the lab: H times each step, once around. Right hand: fingers along the loop, and the thumb shows plus', read: () => loop.sum }], true);
    if (around && !cover && !loop.on && s.shape === 'rod' && s.S === 'circle' && Math.abs(s.x) + s.size <= s.a && s.I) add('Where current flows, H swirls', '18.2', [{ tex: [`J=\\frac{I}{\\pi a^2}`, `=\\frac{${p4(s.I)}}{\\pi\\times${sq(s.a / 100)}}`], value: s.I / (Math.PI * (s.a / 100) ** 2), unit: 'density', how: 'once around, divided by the area of the loop. It’s the same for every small loop in the wire: that’s the curl of H', read: () => loop.sum / (Math.PI * (s.size / 100) ** 2) }]);
    if (around && !loop.on && !q.on) {
      if (loopFits()) add('Let symmetry do the work', '18.2', [{ tex: [`${H_(phi)}=\\frac{I\\;\\text{through}}{2\\pi r}`, `=\\frac{${p4(Math.abs(loop.I) < 1e-9 ? 0 : loop.I)}}{2\\pi\\times${len(s.size / 100)}}`], value: loop.I / (2 * Math.PI * s.size / 100), unit: 'field', scale: Math.max(Math.abs(loop.I / (2 * Math.PI * s.size / 100)), 1e-3 * strong), how: e => s.shape === 'donut' && Math.abs(loop.I) < 1e-6 && leaks(e) ? GAPS : 'the probe: H is the same all the way round', ...s.shape === 'donut' ? { read: e => Math.abs(e.Hp / (loop.I / (2 * Math.PI * s.size / 100)) - 1) > 0.002 && (Math.abs(loop.I) > 1e-6 || leaks(e)) ? { wait: amps(e.Hp), skip: true } : e.Hp } : { read: e => e.Hp } }]);
      else if (fitted && s.shape === 'coil' && r < s.a / 100) like('Only the inner side counts', '18.2', [`${H_('z')}\\approx\\frac{I\\;\\text{through}}{\\text{side}}`, `=\\frac{${p4(sense() * loop.I)}}{${len(2 * s.size / 100)}}`], sense() * loop.I / (2 * s.size / 100), q.Hz, 'field', '. The other three sides give very little');
      else if (fitted && !open()) add('Let symmetry do the work', '18.2', [{ tex: [`${H_()}=\\frac{I\\;\\text{through}}{\\text{length}}\\;?`], text: ' ', how: 'not here: H isn’t the same all along the loop. Ampère’s law is still true, but it can’t give you H', read: () => dash }]);
    }
    if (flux) add('No magnetic line begins or ends', '18.3', [{ tex: [`\\oint_S${B$}\\cdot d\\mathbf{s}=0`], ...flux.on ? { text: ' ', how: 'the sphere cuts through a wire: make it larger or smaller', read: () => dash } : { value: 0, unit: 'weber', scale: Math.max(flux.out, 1e-15), how: 'the flux of B out of the sphere and into it, added up', read: () => flux.net } }]);
    if (s.shape === 'two' && s.I && s.I2) { const d = s.d / 100, F = MU0 * s.I * s.I2 / (2 * Math.PI * d); add('The push on each metre of wire', '17.3', [{ tex: [`\\frac{F}{\\ell}=\\frac{${mu}I_1I_2}{2\\pi d}`, `=\\frac{${MU}\\times${p4(s.I)}\\times${wrap(p4(s.I2))}}{2\\pi\\times${len(d)}}`], value: F, unit: 'push', how: `the right wire’s current times B of the left wire there: they ${F > 0 ? 'pull together' : 'push apart'}`, read: () => MU0 * s.I2 * M.add([parts[0]], s.d / 200, 0, 0).H[1] }]); }
    return list;
  }
  function writeEquations() {
    lines = listEquations($('equations'), equations(), true); const all = compare(lines, q, true, 1), live = parts.some(p => p.I);
    const html = hidden() ? '<b>First your prediction.</b> Then the equations appear here, with your numbers.' : q.on ? '<b>The probe is on the wire.</b> Move it a little, and the readings come back.' : !live ? '<b>No current.</b> Then there’s no field either.' : all || lines.every(l => /ok|none/.test(l.eChip.className)) ? '<b>Steady currents, in empty space.</b> Every reading in the dark boxes agrees with its equation.' : '<b>Steady currents, in empty space.</b> The dark boxes are the lab’s own readings.'; if (verdict !== html) { verdict = html; $('verdict').innerHTML = html; }
  }

  // ---------- Drawing only when something changes; turning, walking out, and walking around
  let raf = 0, last = 0, stale = true, aim = null;
  const frame = now => {
    raf = 0; const dt = Math.min(50, Math.max(0, now - last)) / 1000; last = now;
    if (aim) { const f = still.matches ? 1 : 1 - Math.exp(-9 * dt); view.yaw += (aim[0] - view.yaw) * f; view.pitch += (aim[1] - view.pitch) * f; if (Math.abs(aim[0] - view.yaw) + Math.abs(aim[1] - view.pitch) < 0.004) { [view.yaw, view.pitch] = aim; aim = null; } stale = true; }
    else if (turning) { view.yaw += 0.35 * dt; stale = true; }
    if (chain < 1) { chain = still.matches ? 1 : Math.min(1, chain + dt / 2.4); stale = true; }
    if (rounding) { share = Math.min(1, share + dt / (counted() ? 8 : 4));      // slowly enough to count the turns of a coil
      if (share >= 1) rounding = false; showSum(); stale = true; }
    if (walking) { s.R = Math.min(s.B, s.R + s.B / 7 * dt); if (s.R >= s.B) { stop(); s.R = s.B; update('probe'); } else update('probe', true); }
    if (stale) { curves ||= sample(); drawSpace(); drawH(); drawC(); stale = false; } if ((walking || rounding || turning || aim || chain < 1) && !raf) raf = requestAnimationFrame(frame);
  };
  const refresh = () => { stale = true; if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  function stop() { if (rounding) { rounding = false; share = 1; showSum(); refresh(); } if (!walking) return; walking = false; s.R = Math.round(s.R * 2) / 2; put($('go'), 'Walk out'); update('probe'); }
  function walkOut() { stop(); if (s.R >= s.B) s.R = 0.05 * s.B; if (still.matches) { s.R = Math.min(s.B, 2 * s.R || s.B / 8); update('probe'); return; } walking = true; put($('go'), 'Stop'); refresh(); }
  function walkAround() { if (rounding) { stop(); return; } stop(); if (!loop || loop.on) return; if (still.matches) { share = share >= 1 ? 0.25 : share + 0.25; showSum(); refresh(); return; } share = 0; rounding = true; showSum(); refresh(); }
  function turnTo(name) { const [yaw, pitch] = VIEWS[name]; turning = false; $('turn').setAttribute('aria-pressed', false); aim = [yaw + 2 * Math.PI * Math.round((view.yaw - yaw) / (2 * Math.PI)), pitch]; refresh(); }
  function look(B) {
    if (!FAR.includes(B)) return; stop(); s.B = B;
    for (const key of ['R', 'size', 'x', 'z']) { const want = back[key]?.now === s[key] ? back[key].was : s[key], now = cap(want, -B, B); delete back[key]; if (now !== want) back[key] = { was: want, now }; s[key] = now; }
    update('shape');
  }
  const zoom = way => look(FAR[FAR.indexOf(s.B) + way]);

  // ---------- Events
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.shape) choose(d.shape, s.R === 0 && ['ring', 'square', 'coil'].includes(s.shape) && ['ring', 'square', 'coil'].includes(d.shape) ? { R: 0 } : {});      // a probe in the middle stays there
    if (d.loop) { stop(); changed(); fitted = false; share = 1; s.S = d.loop; update('loop'); }
    if (d.view) turnTo(d.view);
    if (d.key) { show[d.key] = !show[d.key]; if (d.key === 'pieces' && show.pieces) chain = 0; if (d.key === 'slice' && show.slice && !turning) turnTo(straight() || s.shape === 'donut' ? 'top' : 'side'); update('shape'); }
  });
  $('fit').addEventListener('click', () => {
    stop(); changed(); fitted = !fitted; share = 1;
    if (fitted) { if (SHAPES[s.shape].fit === 'upright') s.f = sense() < 0 ? 180 : 0; if (SHAPES[s.shape].fit === 'circle' || !SHAPES[s.shape].fit) { if (!s.R) s.R = s.B / 4; if (Math.abs(Math.sin(s.t * RAD)) < 0.01) s.t = 90; } fitLoop(); if (M.touches(parts, S())) s.R = Math.min(s.B, Math.round(3 * s.R) / 2); }      // not on the wire itself
    update('loop');
  });
  for (const b of rounds) b.addEventListener('click', walkAround);
  $('nearer').addEventListener('click', () => zoom(-1)); $('further').addEventListener('click', () => zoom(1));
  $('turn').addEventListener('click', () => { turning = !turning; aim = null; $('turn').setAttribute('aria-pressed', turning); refresh(); });
  $('go').addEventListener('click', () => walking ? stop() : walkOut());
  $('walk').addEventListener('input', e => { stop(); set('R', +e.target.value); update('probe', true); }); $('walk').addEventListener('change', () => update('probe'));
  for (const [id, way] of [['left', -1], ['right', 1]]) $(id).addEventListener('click', () => { stop(); set('R', s.R + way * (s.B > 80 ? 2 : 0.5)); update('probe'); });
  for (const key of ['R', 't', 'f']) wire(key, quick => update('probe', quick));
  for (const key of ['size', 'x', 'z']) wire(key, quick => { changed(); fitted = false; share = 1; update('loop', quick); });

  // Turn the picture by dragging it, or drag the probe or the middle of the loop. Two fingers zoom.
  {
    const c = $('space'), fingers = new Map(); let at = null, spread = 0, sure = false;
    const spot = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, dist = (p, x, y) => cam ? Math.hypot(screen(p)[0] - x, screen(p)[1] - y) : Infinity;
    const what = (x, y, touch) => { const a = dist(q.P, x, y), b = s.S === 'none' ? Infinity : dist([s.x / 100, 0, s.z / 100], x, y), near = b < (touch ? 26 : 16); return near && b <= a ? 'loop' : a < (touch ? 30 : 18) ? 'probe' : near ? 'loop' : 'view'; };      // where the two are at the same place, the loop goes first
    // The place under the pointer on the plane through `was` with the normal m, in cm. If that plane is seen from its edge, the one level with the screen
    const onPlane = (x, y, m, was) => { const { from: a, way: b } = cam.ray(x, y), dot3 = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2], n = Math.abs(dot3(cam.n, m)) > 0.5 ? m : cam.n, t = (dot3(was, n) - dot3(a, n)) / dot3(b, n); return a.map((v, j) => 100 * (v + t * b[j])); };
    let lay = null;                                                        // the plane that the probe moves on: level if one looks from above, or else upright, through the z axis
    const drag = (x, y) => {
      if (held === 'view') { aim = null; view.yaw -= (x - at[0]) * 0.0085; view.pitch = cap(view.pitch + (y - at[1]) * 0.0085, -Math.PI / 2, Math.PI / 2); refresh(); }
      if (held === 'probe') {
        lay ||= { was: q.P, m: Math.abs(cam.n[2]) > 0.75 ? [0, 0, 1] : [-sind(s.f), cosd(s.f), 0] }; const [X, Y, Z] = onPlane(x, y, lay.m, lay.was), a = Math.hypot(X, Y), snap = (v, list) => list.find(m => Math.abs(v - m) < 5) ?? Math.round(v);
        if (a > 0.01 * s.B) s.f = snap((Math.atan2(Y, X) / RAD + 360) % 360, [0, 90, 180, 270, 360]) % 360; s.t = snap(Math.atan2(a, Z) / RAD, [0, 90, 180]); s.R = Math.round(2 * cap(Math.hypot(a, Z), 0, s.B)) / 2; update('probe', true);
      }
      if (held === 'loop') { const [X, , Z] = onPlane(x, y, [0, 1, 0], [s.x / 100, 0, s.z / 100]), snap = v => Math.abs(v) < 0.02 * s.B ? 0 : Math.round(2 * cap(v, -s.B, s.B)) / 2; changed(); fitted = false; share = 1; s.x = snap(X); s.z = snap(Z); update('loop', true); }
      at = [x, y];
    };
    c.addEventListener('pointerdown', e => { const [x, y] = spot(e); fingers.set(e.pointerId, [x, y]); c.setPointerCapture(e.pointerId); if (fingers.size === 2) { const [a, b] = [...fingers.values()]; spread = Math.hypot(a[0] - b[0], a[1] - b[1]); return; } held = what(x, y, e.pointerType === 'touch'); if (held !== 'view') stop(); at = [x, y]; sure = e.pointerType !== 'touch' || held !== 'view'; if (held === 'view' && turning) { turning = false; $('turn').setAttribute('aria-pressed', false); } });
    c.addEventListener('pointermove', e => {
      const [x, y] = spot(e); if (!fingers.size) { c.style.cursor = { probe: 'grab', loop: 'move', view: '' }[what(x, y)]; return; } if (!fingers.has(e.pointerId)) return; fingers.set(e.pointerId, [x, y]);
      if (fingers.size === 2) { const [a, b] = [...fingers.values()], now = Math.hypot(a[0] - b[0], a[1] - b[1]); if (now > 1.5 * spread) { zoom(-1); spread = now; } else if (now < spread / 1.5) { zoom(1); spread = now; } return; }
      if (sure ||= Math.abs(x - at[0]) > 6) drag(x, y);
    });
    const drop = e => { fingers.delete(e.pointerId); lay = null; if (held && held !== 'view' && !fingers.size) update(held); if (!fingers.size) held = null; else { at = [...fingers.values()][0]; held = 'view'; } };
    c.addEventListener('pointerup', drop); c.addEventListener('pointercancel', drop);
    c.addEventListener('touchstart', e => { const r = c.getBoundingClientRect(), f = e.touches[0]; if (e.touches.length > 1 || what(f.clientX - r.left, f.clientY - r.top, true) !== 'view') e.preventDefault(); }, { passive: false });      // a finger on empty space may also scroll the page
    c.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); spread += e.deltaY; if (Math.abs(spread) > 60) { zoom(Math.sign(spread)); spread = 0; } }, { passive: false });
    c.addEventListener('keydown', e => { const k = { ArrowLeft: [0.1, 0], ArrowRight: [-0.1, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key]; if (k) { e.preventDefault(); aim = null; view.yaw += k[0]; view.pitch = cap(view.pitch + k[1], -Math.PI / 2, Math.PI / 2); refresh(); } if (e.key === '+' || e.key === '=') zoom(-1); if (e.key === '-') zoom(1); });
  }
  // On a graph, drag along the walk, or along the loop
  const dragOn = (id, act, done) => { let on = false; const c = $(id), go = e => { const r = c.getBoundingClientRect(), x0 = r.width < 620 ? 50 : 58; act(cap((e.clientX - r.left - x0) / (r.width - 12 - x0), 0, 1)); }; c.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') { on = 'wait'; return; } on = true; c.setPointerCapture(e.pointerId); go(e); }); c.addEventListener('pointermove', e => { if (on) go(e); }); for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, e => { if (on === 'wait' && n === 'pointerup') go(e); if (on) done(); on = false; }); };
  dragOn('graph-h', f => { const min = least(); stop(); s.R = Math.round(2 * (show.log ? min * (s.B / min) ** f : f * s.B)) / 2; update('probe', true); }, () => update('probe'));
  dragOn('graph-c', f => { if (!loop) return; stop(); share = f; showSum(); refresh(); }, () => {});
  const uncover = () => { if (!cover) return; cover = null; update('shape'); };
  taskBar(({ task: set, to }, byGuess) => {
    const { shape, cover: hide = 'all', ...rest } = JSON.parse(set), guessed = byGuess || $('task-guess').querySelector('[aria-pressed=true]') || !$('task-a').hidden;
    choose(shape, { R: 10, f: 0, B: 40, S: 'none', x: 0, z: 0, keys: 'lines', look: 'angle', ...rest, cover: guessed || hide === 'no' ? null : hide }); if (!byGuess) $(to || (matchMedia('(max-width: 680px)').matches ? 'picture' : 'bench')).scrollIntoView();
  });
  $('task-guess').addEventListener('click', e => { if (e.target.closest('button')) uncover(); }); $('task-check').addEventListener('click', uncover); for (const b of document.querySelectorAll('.unveil')) b.addEventListener('click', uncover);

  // ---------- Start
  texOnPage(); recall(); if (!location.search) cover = 'far'; makeKnobs(); update('shape');
  const resized = new ResizeObserver(list => { for (const e of list) boxes.set(e.target, { w: e.contentRect.width, h: e.contentRect.height }); fit(lines); refresh(); });
  for (const id of ['space', 'graph-h', 'graph-c']) resized.observe($(id));
  document.fonts?.ready.then(() => fit(lines)); document.fonts?.load('italic 17px KaTeX_Math').then(refresh, () => {}); document.fonts?.load('17px KaTeX_Main').then(refresh, () => {});
}
