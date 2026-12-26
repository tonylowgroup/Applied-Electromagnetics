// Lab 9, the page: the settings, the wave in 3D with your plane, the path of the tip of E, the graphs, and the equations beside
// the lab's readings. The physics is in wave-engine.js, the 3D items in space-view.js, and what the labs share in lab-kit.js.
{
  const W = WaveEngine, V = SpaceView, { $, INK, neat, round3, plain, unit, number, put, fill, n_, tex, boxes, sheet, stroke, say, dot, listEquations, compare, fit, texOnPage, taskBar } = LabKit;
  const still = matchMedia('(prefers-reduced-motion: reduce)'), phone = matchMedia('(max-width: 680px)'), RAD = Math.PI / 180, TAU = 2 * Math.PI, HALO = 'rgba(25,26,29,.82)', { ETA0, HALF } = W;
  // Colours as in the videos: E amber, H teal, the x part green and the y part blue, right-hand cyan, left-hand orchid, the travel violet
  const AMBER = '#ffb347', TEAL = '#5fd0b8', GREEN = '#8fd873', BLUE = '#6aa8f5', CYAN = '#7fd4e6', ORCHID = '#f2a0dc', VIOLET = '#b79df6', LINES = '#c3cad3', RGB = { E: V.AMBER, H: V.TEAL, x: [143, 216, 115], y: [106, 168, 245], grey: [120, 124, 136], pale: [195, 202, 211] };

  // ---------- State. The two parts of E in V/m, how far E_y is ahead in °, the frequency in MHz, the travel (1: along +z, −1: along
  // −z), the direction of the filter in the middle in ° (or null), a filter at 0° before it and one at 90° after it (0 or 1), and the
  // place of your plane in m. `turn` is the part of a period that has gone by.
  // `cover` hides what a task asks for until there's a prediction: 'H', 'shape' (the sum of the two parts), 'after' (what comes out
  // of the filter), 'sum' (what two circles add up to), or only the 'words' (the equations)
  const SHAPES = { line: [5, 0, 0], tilted: [3, 4, 0], right: [4, 4, -90], left: [4, 4, 90], upright: [3, 4, -90], leaning: [3, 4, -60] };
  const start = { ax: 5, ay: 0, d: 0, f: 100, er: 1, dir: 1, filter: null, first: 0, last: 0, z: 0 }, s = { ...start }, show = { E: true, H: false, all: false, parts: false, S: false, planes: false, circles: false };
  const KNOBS = { ax: [0, 10, 0.5, ' V/m'], ay: [0, 10, 0.5, ' V/m'], d: [-180, 180, 5, '°'], f: [50, 200, 5, ' MHz'], er: [1, 9, 0.25, ''], fa: [0, 180, 5, '°'], z: [-HALF, HALF, 0.1, ' m'] }, AWAY = 1.5;      // m from the filter in the middle to the other two
  // The places to look from: yaw, pitch and roll. Without a roll, x is up. `front` faces the wave, and `back` looks after it. From z = +∞, x is to the right and y is up, as in lecture 23
  const VIEWS = { angle: () => [0.8, 0.3, 0], side: () => [0, 0, 0], top: () => [0, Math.PI / 2, 0], front: () => [s.dir * Math.PI / 2, 0, s.dir * Math.PI / 2], back: () => [-s.dir * Math.PI / 2, 0, -s.dir * Math.PI / 2] };
  const view = { yaw: 0.8, pitch: 0.3, roll: 0, name: 'angle' };
  let wave, r, has = {}, spots = [], curve = [], turn = 0, playing = false, slow = false, tab = 'time', cover = null, focus = null, screw = false, more = false, held = null, fa = 45, lines = [], verdict = '';
  const cap = (v, a, b) => Math.min(b, Math.max(a, v)), period = () => 1e3 / s.f, filters = () => [s.first && { at: -AWAY, angle: 0 }, s.filter !== null && { at: 0, angle: s.filter }, s.last && { at: AWAY, angle: 90 }].filter(Boolean), waveOf = () => ({ ...s, f: s.f * 1e6, filters: filters() }), lambda = () => W.C0 / Math.sqrt(s.er) / (s.f * 1e6);
  const past = () => filters().filter(q => q.at < s.z * s.dir), behind = () => past().length > 0, hid = () => !!cover && cover !== 'words', shut = () => cover === 'shape' || cover === 'sum' || cover === 'after' && behind(), big = () => Math.hypot(s.ax, s.ay), both = () => s.ax > 0 && s.ay > 0;
  const sup = '⁰¹²³⁴⁵⁶⁷⁸⁹', tiny = (v, all) => Math.abs(v) < 4e-3 * all ? 0 : v;      // what an ideal filter would stop completely
  unit.speed = v => `${(v / 1e8).toFixed(2)} × 10${sup[8]} m/s`; unit.metre = v => v.toFixed(2) + ' m'; unit.eta = v => (v < 99.95 ? v.toFixed(1) : v.toFixed(0)) + ' Ω'; unit.volt = v => neat(round3(Math.abs(v) < 5e-4 ? 0 : v)) + ' V/m'; unit.amp = v => neat(round3(Math.abs(v) < 5e-7 ? 0 : v * 1e3)) + ' mA/m';
  unit.watt = v => neat(round3(Math.abs(v) < 5e-7 ? 0 : v * 1e3)) + ' mW/m²'; unit.deg = v => neat(plain(v, 1).replace(/^-0$/, '0')) + '°'; unit.share = v => plain(v * 100, 1) + '%';

  // ---------- Work out what has changed: the 'wave', the 'plane' or only the 'words'
  let written = 0, later = 0;
  function update(what, quick = false) {
    if (what === 'wave') { wave = W.run(waveOf()); sample(); }
    if (what !== 'words') { for (const q of wave.sheets) if (Math.abs(s.z - q.z) < wave.layer) s.z = Math.round((q.z + ((s.z - q.z) * s.dir < 0 ? -1 : 1) * s.dir * Math.ceil(wave.layer * 10) / 10) * 10) / 10; r = W.read(wave, s.z); has = {}; for (const [k, j] of [['x', 0], ['y', 2]]) { const size = X => Math.hypot(X[j], X[j + 1]) > 4e-3 * big(); has[k] = size(r.X); has['all' + k] = [r.X, W.at(wave, 2), W.at(wave, -2)].some(size); } }
    showSettings(); showNow(); refresh();
    clearTimeout(later); if (quick && performance.now() - written < 140) { later = setTimeout(() => update('words'), 150); return; }
    written = performance.now(); writeEquations(); if (!quick) remember();
  }
  function sample() { // the places of the arrows and of the curves
    const l = lambda(), gap = l / Math.max(8, Math.min(20, Math.round(l / 0.075))), n = Math.floor(HALF / gap), clear = z => !wave.sheets.some(q => Math.abs(z - q.z) < wave.layer), N = Math.min(320, Math.max(120, Math.ceil(2 * HALF / l * 26)));
    spots = Array.from({ length: 2 * n + 1 }, (_, j) => (j - n) * gap).filter(clear).map(z => ({ z, X: W.at(wave, z) })); curve = Array.from({ length: N + 1 }, (_, j) => (2 * j / N - 1) * HALF).map(z => ({ z, X: W.at(wave, z) }));
  }

  // ---------- Settings and readings on the page
  const value = key => key === 'fa' ? s.filter ?? fa : s[key], word = v => neat(plain(v, 2));
  function set(key, v) { const [a, b] = KNOBS[key]; if (key === 'd' && Math.abs(v) > 180) v = ((v + 180) % 360 + 360) % 360 - 180; if (key === 'fa' && (v < 0 || v > 180)) v = (v % 180 + 180) % 180; v = Math.round(cap(v, a, b) * 100) / 100 || 0; if (key === 'fa') s.filter = fa = v; else s[key] = v; }
  function wire(key) {
    const box = $(key), bar = $(key + '-r'), act = quick => update(key === 'z' ? 'plane' : 'wave', quick);
    bar.addEventListener('input', () => { set(key, +bar.value); act(true); }); bar.addEventListener('change', () => act(false));
    box.addEventListener('focus', () => box.select()); box.addEventListener('keydown', e => { if (e.key === 'Enter') box.blur(); });
    box.addEventListener('change', () => { const v = number(box.value); if (!Number.isNaN(v)) set(key, v); box.blur(); act(false); });
  }
  const pressed = name => { const [ax, ay, d] = SHAPES[name]; return !['shape', 'sum'].includes(cover) && s.ax === ax && s.ay === ay && (!ay || !d || name !== 'line') && (!ay || s.d === (d ? d * s.dir : 0)); };      // the hand also depends on the travel
  function showSettings() {
    for (const [key, k] of Object.entries(KNOBS)) { const box = $(key), bar = $(key + '-r'), v = value(key); if (document.activeElement !== box) box.value = word(v); bar.value = v; fill(bar); bar.setAttribute('aria-valuetext', word(v) + k[3]); }
    for (const b of document.querySelectorAll('[data-shape]')) b.setAttribute('aria-pressed', pressed(b.dataset.shape));
    for (const b of document.querySelectorAll('[data-er]')) b.setAttribute('aria-pressed', +b.dataset.er === s.er);
    for (const b of document.querySelectorAll('[data-dir]')) b.setAttribute('aria-pressed', +b.dataset.dir === s.dir);
    for (const b of document.querySelectorAll('[data-filter]')) b.setAttribute('aria-pressed', +b.dataset.filter === s.filter);
    for (const b of document.querySelectorAll('[data-more]')) b.setAttribute('aria-pressed', !!s[b.dataset.more]);
    for (const b of document.querySelectorAll('[data-key]')) { const k = b.dataset.key; b.setAttribute('aria-pressed', show[k]); b.hidden = k === 'all' ? !(show.H && both()) : ['planes', 'circles'].includes(k) && !more && !show[k]; }
    for (const b of document.querySelectorAll('[data-tab]')) b.setAttribute('aria-pressed', b.dataset.tab === tab);
    for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', b.dataset.view === view.name);
    $('no-filter').setAttribute('aria-pressed', s.filter === null); $('filter-knob').hidden = s.filter === null; $('slow').setAttribute('aria-pressed', slow); $('more').setAttribute('aria-expanded', more); put($('more'), more ? 'less' : 'more'); put($('go'), playing ? 'Pause' : still.matches ? 'Step' : 'Play');
    const veil = hid(), power = show.S || tab === 'power'; $('lab').classList.toggle('away', s.dir < 0); $('of-parts').hidden = cover === 'sum'; $('reads').hidden = veil; $('equations').hidden = $('more-eq').hidden = !!cover; $('veil').hidden = !veil; $('how').hidden = !!cover; put($('veil-what'), { H: 'How strong is H?', shape: 'What do the two parts add up to?', sum: 'What do the two circles add up to?', after: 'What comes out of the filter?' }[cover] || '');
    $('row-H').hidden = !show.H; $('row-S').hidden = $('row-av').hidden = !power; $('row-axes').hidden = !r.turn || r.round || !tiny(r.long, r.before.long); $('row-share').hidden = !wave.sheets.length; put($('share-of'), wave.sheets.length > 1 ? 'through all the filters' : 'through the filter');
    put($('q-av'), unit.watt(Math.abs(r.S) < 2e-5 * Math.abs(r.before.S) ? 0 : Math.abs(r.S))); put($('q-shape'), shapeOf(r)); put($('q-axes'), !r.long || tiny(r.long, r.before.long) === 0 ? '' : `${round3(r.long)} and ${round3(r.short)} V/m`); put($('q-share'), unit.share(r.share < 2e-5 ? 0 : r.share)); put($('grid'), String(wave.places)); put($('space-note'), note());
    const [late, early] = s.dir > 0 ? ['right', 'left'] : ['left', 'right']; put($('fits-travel'), `travel along ${s.dir > 0 ? '+' : '−'}z`); put($('fits-1'), `${late}-hand; a circle at −90°`); put($('fits-2'), `${early}-hand; a circle at 90°`); put($('fits-3'), `${late}-hand ellipse`); put($('fits-4'), `${early}-hand ellipse`);
  }
  const shapeOf = e => !tiny(e.long, big()) ? 'no wave' : !e.turn ? `a line ${{ 0: 'along x', 90: 'along y' }[Math.round(e.tilt)] || 'at ' + unit.deg(Math.round(e.tilt))}` : `${e.turn > 0 ? 'right' : 'left'}-hand ${e.round ? 'circle' : `ellipse at ${unit.deg(Math.round(e.tilt))}`}`;
  const pointing = (x, y) => { const a = Math.round(Math.atan2(y, x) / RAD); return { 0: ', along x', 90: ', along y', '-90': ', against y', 180: ', against x', '-180': ', against x' }[a] ?? ` at ${neat(String(a))}°`; };
  function showNow() { // what changes with the clock
    const v = W.now(r.X, turn), E = tiny(Math.hypot(v.Ex, v.Ey), big()), H = E ? Math.hypot(v.Hx, v.Hy) : 0, P = Math.abs(v.S), c = $('clock'), at = Math.round(turn * 360) % 360, ns = turn * period();
    put($('q-E'), unit.volt(E) + (E ? pointing(v.Ex, v.Ey) : '')); put($('q-H'), unit.amp(H) + (H ? pointing(v.Hx, v.Hy) : '')); put($('q-S'), unit.watt(E ? P : 0) + (E && P > 5e-7 ? `, along ${v.S > 0 ? '+' : '−'}z` : ''));
    c.value = at; fill(c); c.setAttribute('aria-valuetext', `${ns.toFixed(2)} nanoseconds`); put($('clock-out'), `${ns.toFixed(2)} ns, ${at}°${phone.matches ? '' : ' of a cycle'}`);
  }
  function note() {
    if (!big()) return 'Both parts are zero, so there’s no wave.';
    if (cover === 'H') return 'H is hidden until your prediction.'; if (cover === 'shape') return 'The sum of green and blue is hidden until your prediction.'; if (cover === 'sum') return 'The wave is hidden until your prediction. Watch the round graph.'; if (cover === 'after') return 'What comes out of the filter is hidden until your prediction.';
    const right = s.dir > 0 ? ['right', 'left'] : ['left', 'right'], from = { front: `The wave comes towards you. x is to the ${right[0]}, and y is up.`, back: `The wave runs away from you. x is to the ${right[1]}, and y is up.`, top: 'From above: z is to the right, and x points at you.', side: !both() ? 'From the side: x is up, and y points at you.' : show.H ? 'Only the x parts show, so E and H seem to take turns.' : r.before.turn ? 'From the side: near strands are bright, and far ones dim.' : 'From the side, you only see the x part of each arrow.' }[view.name];
    if (show.planes) return 'All arrows on a plane are equal. The pattern runs from plane to plane.';
    if (show.S && !from) return 'The white arrow is S, the power. In lecture 22, it’s green.';
    if (from) return from; if (wave.sheets.length) return 'Only the part of E along a filter’s lines gets through.';
    return playing ? 'The pattern runs along z. On your plane, the arrow only changes.' : 'Time stands still. Press “Play”, or drag the picture to turn it.';
  }
  function remember() { try { const x = {}; for (const k in start) if (s[k] !== start[k]) x[k] = s[k]; if (!playing && turn) x.t = Math.round(turn * 360) % 360; const u = new URLSearchParams(x).toString(); history.replaceState(null, '', u ? '?' + u : location.pathname); } catch { /* not allowed in some frames */ } }
  function recall() { const u = new URLSearchParams(location.search); for (const key of ['ax', 'ay', 'd', 'f', 'er', 'z']) { const v = u.has(key) ? number(u.get(key)) : NaN; if (!Number.isNaN(v)) set(key, v); } if (u.get('dir') === '-1') s.dir = -1; for (const k of ['first', 'last']) s[k] = +(u.get(k) === '1'); const v = u.has('filter') ? number(u.get('filter')) : NaN; if (!Number.isNaN(v)) set('fa', v); const t = u.has('t') ? number(u.get('t')) : NaN; if (!Number.isNaN(t)) turn = ((t % 360) + 360) % 360 / 360; }
  function shapeUp(name) { const [ax, ay, d] = SHAPES[name]; Object.assign(s, { ax, ay, d: d * s.dir || 0 }); focus = null; show.all = false; }

  // ---------- The picture. Places are [x, y, z] as in the lectures. z runs from −1 to 1, and `size` turns V/m into a length
  let cam = null, size = 0, sizeH = 0, reach = 0.42;
  const LEVELS = [1, 2, 3, 4, 5, 6.5, 8, 10, 14.2], top = () => LEVELS.find(v => v >= 0.999 * big()) || 14.2;
  function camera(w, h) { // looks at the middle of the wave. The picture is as large as it fits
    const { yaw, pitch, roll } = view, [cy, sy, cp, sp, cr, sr] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)], turnTo = ([a, b, c]) => [c, -b, a], u0 = turnTo([cy, sy, 0]), v0 = turnTo([-sy * sp, cy * sp, cp]), n = turnTo([sy * cp, -cy * cp, sp]);
    const u = u0.map((q, j) => q * cr + v0[j] * sr), v = v0.map((q, j) => q * cr - u0[j] * sr), far = 4.6, dots = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2]; const box = [9, -9, 9, -9];
    for (const z of [-1.04, 1.04, 1.24 * s.dir]) for (let j = 0; j < 12; j++) { const a = Math.abs(z) > 1.1 ? 0.04 : 1.08 * reach, p = [a * Math.cos(TAU * j / 12), a * Math.sin(TAU * j / 12), z], k = far / (far - dots(p, n)); const X = k * dots(p, u), Y = k * dots(p, v); box[0] = Math.min(box[0], X); box[1] = Math.max(box[1], X); box[2] = Math.min(box[2], Y); box[3] = Math.max(box[3], Y); }
    const S = Math.min((w - 28) / (box[1] - box[0]), (h - 26) / (box[3] - box[2])), mx = w / 2 - S * (box[0] + box[1]) / 2, my = h / 2 + S * (box[2] + box[3]) / 2, at = p => { const t = dots(p, n), k = far / (far - t); return [mx + S * k * dots(p, u), my - S * k * dots(p, v), k, t]; };
    return { at, deep: p => dots(p, n), S, B: 1, n, u, v, near: t => 0.5 + t / 2 };
  }
  const screen = p => { const a = cam.at(p); return [a[0], a[1]]; };
  function arrow(g, a, b, color, width, long) { const len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 1.5) return; const k = Math.min(long, len * 0.6), ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len, c = [b[0] - ux * k, b[1] - uy * k]; stroke(g, color, width, [a, c]); g.fillStyle = color; g.beginPath(); g.moveTo(...b); g.lineTo(c[0] - uy * k * 0.52, c[1] + ux * k * 0.52); g.lineTo(c[0] + uy * k * 0.52, c[1] - ux * k * 0.52); g.fill(); }
  const which = () => ({ E: show.E && !['shape', 'sum'].includes(cover), H: show.H && !hid(), ribbon: show.H && !hid() && (show.all || !both()), x: show.parts && cover !== 'sum' && (hid() ? s.ax > 0 : has.allx), y: show.parts && cover !== 'sum' && (hid() ? s.ay > 0 : has.ally) });
  function wholePlanes(items, seen, open) { // the same arrows everywhere on each plane
    const d = 0.62 * reach, f = 0.52; for (let j = -6; j <= 6; j++) { const z = j / 6, m = 0.5 * j; if (wave.sheets.some(q => Math.abs(m - q.z) < wave.layer) || !open(m)) continue; const v = W.now(W.at(wave, m), turn), q = 1.02 * reach; items.push(V.face([[-q, -q, z], [q, -q, z], [q, q, z], [-q, q, z]], RGB.pale, 0.03, 0.2));
      for (const x of [-d, 0, d]) for (const y of [-d, 0, d]) for (const [on, a, b, rgb] of [[seen.E, v.Ex * size, v.Ey * size, RGB.E], [seen.H, v.Hx * sizeH, v.Hy * sizeH, RGB.H]]) { const len = Math.hypot(a, b) * f; if (!on || len < 4e-3) continue; const p = [x - a * f / 2, y - b * f / 2, z], e = [x + a * f / 2, y + b * f / 2, z]; items.push({ ...V.seg(p, e, rgb, 2), }, { kind: 'head', c: e, way: [a * f / len, b * f / len, 0], size: Math.min(5, 40 * len), rgb, lift: 1e-3 }); } }
  }
  function drawSpace() {
    const c = sheet('space'); if (!c) return; const { g, w, h } = c, n = Math.sqrt(s.er), seen = which(), open = z => !(cover === 'after' && z * s.dir > -wave.layer);
    size = 0.42 / top(); const kH = n > 1.51 ? 0.5 : 0.8; sizeH = kH * ETA0 * size; reach = 0.42 * Math.max(1, seen.H ? kH * n * big() / top() : 0); cam = camera(w, h);
    const Z = s.z / HALF, items = [], q = 1.08 * reach, flat = 1e-3;
    // The z axis with a mark at each metre, and the other two on your plane
    for (let j = -12; j < 12; j++) items.push(V.seg([0, 0, j / 12], [0, 0, (j + 1) / 12], RGB.grey, 1.2, 0.9)); for (let m = -3; m <= 3; m++) items.push(V.seg([-0.018, 0, m / 3], [0.018, 0, m / 3], RGB.pale, 1.3, 0.9));
    for (const d of [[1, 0, 0], [0, 1, 0]]) items.push(V.seg(d.map((v, j) => j === 2 ? Z : -v * q), d.map((v, j) => j === 2 ? Z : v * q), RGB.grey, 1, 0.8));
    items.push(V.face([[-q, -q, Z], [q, -q, Z], [q, q, Z], [-q, q, Z]], RGB.pale, 0.09, 0.55));
    for (const f of wave.sheets) { const a = f.angle * RAD, F = f.z / HALF, ring = V.circle([0, 0, F], V.X, V.Y, q, 40); items.push(V.face(ring.slice(1), RGB.pale, 0.24, 0.9)); for (let k = -4; k <= 4; k++) { const e = 0.94 * q * k / 4.6, l = Math.sqrt((0.94 * q) ** 2 - e * e), m = [-e * Math.sin(a), e * Math.cos(a)]; items.push({ ...V.seg([m[0] - l * Math.cos(a), m[1] - l * Math.sin(a), F], [m[0] + l * Math.cos(a), m[1] + l * Math.sin(a), F], RGB.pale, 1.6, 0.95), lift: flat }); } }
    if (show.planes) wholePlanes(items, seen, open);
    else {
      const tip = (v, k) => k === 'E' ? [v.Ex * size, v.Ey * size] : k === 'H' ? [v.Hx * sizeH, v.Hy * sizeH] : k === 'x' ? [v.Ex * size, 0] : [0, v.Ey * size], at = curve.map(p => ({ z: p.z, ...W.now(p.X, turn) })), kinds = ['x', 'y', 'H', 'E'].filter(k => k === 'H' ? seen.ribbon : seen[k]), winds = both() && !!r.before.turn, light = p => winds ? cap(0.56 + 0.6 * (cam.deep(p) - cam.deep([0, 0, p[2]])) / reach, 0.2, 1) / (0.38 + 0.62 * cap(cam.near(cam.deep(p)), 0, 1)) : 1;      // where the tips wind around the axis, the near strands are bright, and the far ones are dim
      for (const k of kinds) for (let j = 1; j < at.length; j++) { const a = at[j - 1], b = at[j]; if (!open(b.z)) continue; const q = V.seg([...tip(a, k), a.z / HALF], [...tip(b, k), b.z / HALF], RGB[k], k === 'x' || k === 'y' ? 1.7 : winds ? 2.8 : 2, 1); if (k === 'E' || k === 'H') q.light = light(q.c); items.push(q); }
      for (const p of spots) { if (!open(p.z)) continue; const v = W.now(p.X, turn); for (const k of kinds) { if (kinds.includes('E') && (k === 'x' || k === 'y')) continue; const [a, b] = tip(v, k), len = Math.hypot(a, b), z = p.z / HALF; if (len < 6e-3) continue; const e = V.seg([0, 0, z], [a, b, z], RGB[k], winds ? 1.2 : 1.5, 0.72); if (winds) e.light = 0.62 * light([a, b, z]); items.push(e); if (len > 0.05 && !winds) items.push({ kind: 'head', c: [a * 0.97, b * 0.97, z], way: [a / len, b / len, 0], size: 4.4, rgb: RGB[k], light: 0.85, lift: flat }); } }
    }
    V.paint(g, cam, items);
    // The travel, and the names of the axes
    const flatOn = Math.abs(cam.n[2]) > 0.97, O = [0, 0, Z], o = screen(O);
    if (!flatOn) { arrow(g, screen([0, 0, 1.06 * s.dir]), screen([0, 0, 1.23 * s.dir]), VIOLET, 3.5, 12); const e = screen([0, 0, 1.15 * s.dir]); say(g, 'travel', cap(e[0], 26, w - 26), e[1] - 12, { size: 14, color: VIOLET, align: 'center', weight: 700, halo: HALO }); } else travel(g, w - 108, 18, view.name === 'front');
    { // where the axes point, in the corner
      const e = screen([0, 0, 1.15 * s.dir]), a = [!flatOn && e[0] < 130 && e[1] < 110 ? w - 48 : 44, 44], L = 21; for (const [j, t] of [[2, '{z}'], [1, '{y}'], [0, '{x}']].sort((p, q) => cam.n[p[0]] - cam.n[q[0]])) { const d = [cam.u[j] * L, -cam.v[j] * L], l = Math.hypot(...d); if (l < 5) { dot(g, ...a, 4, '#a5a9b3'); if (cam.n[j] < 0) dot(g, ...a, 2.5, '#191a1d'); say(g, t, a[0] - 13, a[1] + 16, { size: 15, color: INK.soft, align: 'center' }); continue; } arrow(g, a, [a[0] + d[0], a[1] + d[1]], '#a5a9b3', 1.6, 7); say(g, t, a[0] + d[0] * (1 + 11 / l), a[1] + d[1] * (1 + 11 / l) + 5, { size: 15, color: INK.soft, align: 'center', halo: HALO }); }
    }
    if (!flatOn) wave.sheets.forEach((f, j) => { const c = [0, 0, f.z / HALF], e = screen(c), y = Math.max(...V.circle(c, V.X, V.Y, q, 12).map(p => screen(p)[1])); say(g, (wave.sheets.length > 1 ? '' : 'filter at ') + `${word(f.angle)}°`, cap(e[0], 20, w - 20), Math.min(h - 6, y + 17), { size: 14, color: LINES, align: 'center', halo: HALO }); if (cover === 'after' && !j) { const m = screen([0, 0, 0.55 * s.dir]); say(g, '?', m[0], m[1] - 20, { size: 34, weight: 800, color: AMBER, align: 'center', halo: HALO }); } });
    if (screw) drawScrew(g, w, h);
    drawPlane(g, w, h, Z, O, o, seen, open);
    // One metre, as it is in the middle of the picture
    const px = Math.abs(cam.S * cam.u[2] / HALF); if (px > 30) { stroke(g, INK.soft, 1.5, [[12, h - 20], [12, h - 14], [12 + px, h - 14], [12 + px, h - 20]]); say(g, '1 m', 12 + px / 2, h - 22, { size: 13, color: INK.soft, align: 'center', weight: 500 }); }
  }
  function travel(g, x, y, towards) { // the tip of an arrow that comes at you, or the feathers of one that flies away
    g.strokeStyle = VIOLET; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, 6.5, 0, 7); if (!towards) { g.moveTo(x - 4.5, y - 4.5); g.lineTo(x + 4.5, y + 4.5); g.moveTo(x + 4.5, y - 4.5); g.lineTo(x - 4.5, y + 4.5); } g.stroke(); if (towards) dot(g, x, y, 2.4, VIOLET);
    say(g, towards ? 'travel, at you' : 'travel, away', x + 12, y + 5, { size: 13, color: VIOLET, weight: 700, halo: HALO });
  }
  function drawScrew(g, w, h) { // an ordinary screw from the side: its near strands run down to the right
    const x0 = w - 132, x1 = w - 34, y = h - 24, R = 8, turns = 6; g.fillStyle = '#6d7380'; g.fillRect(x0, y - R * 0.62, x1 - x0, R * 1.24); g.beginPath(); g.moveTo(x1, y - R * 0.62); g.lineTo(x1 + 15, y); g.lineTo(x1, y + R * 0.62); g.fill(); g.fillStyle = '#9aa1ad'; g.beginPath(); g.moveTo(x0 - 9, y - R * 1.4); g.lineTo(x0, y - R * 0.62); g.lineTo(x0, y + R * 0.62); g.lineTo(x0 - 9, y + R * 1.4); g.fill();
    for (let j = 0; j < turns; j++) { const a = x0 + 5 + (x1 - x0 - 4) * j / turns; stroke(g, '#e4e7ec', 2.4, [[a, y - R], [a + (x1 - x0) / turns / 2, y + R]]); }
    say(g, 'an ordinary screw', (x0 + x1) / 2, y - 15, { size: 13, color: INK.soft, align: 'center', weight: 600, halo: HALO });
  }
  function drawPlane(g, w, h, Z, O, o, seen, open) { // the arrows on your plane, and the path of the tip of E
    const v = W.now(r.X, turn), on = open(s.z), T = k => screen([k[0], k[1], Z]); g.save(); g.shadowColor = '#191a1d'; g.shadowBlur = 4;
    if (on && seen.E && r.long) { g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.8; g.beginPath(); for (let j = 0; j <= 360; j += 4) { const e = r.all[j % 360], [x, y] = T([e.Ex * size, e.Ey * size]); g.lineTo(x, y); } g.stroke(); }
    if (on) {
      if (seen.x && has.x) arrow(g, o, T([v.Ex * size, 0]), GREEN, 3.2, 11); if (seen.y && has.y) arrow(g, o, T([0, v.Ey * size]), BLUE, 3.2, 11);
      if (seen.H) arrow(g, o, T([v.Hx * sizeH, v.Hy * sizeH]), TEAL, 4, 13); if (show.S && !hid()) { const most = top() ** 2 / ETA0 * n0(); arrow(g, o, screen([0, 0, Z + cap(v.S / most, -1, 1) * 0.5]), '#fff', 4, 13); } if (seen.E) arrow(g, o, T([v.Ex * size, v.Ey * size]), AMBER, 4.5, 14);
    }
    g.restore(); dot(g, ...o, 8, '#191a1d'); dot(g, ...o, 6, '#fff'); dot(g, ...o, 2.4, '#191a1d'); if (!on) return;
    const tips = []; const label = (p, text, color, a = 0, b = 0, low = 0) => { const len = Math.hypot(p[0] - o[0], p[1] - o[1]); if (len < 22) { const t = a * cam.n[0] + b * cam.n[1]; if (Math.hypot(a, b) > 0.05) say(g, `${text}, ${t > 0 ? 'at you' : 'away'}`, o[0] + 14, o[1] + (low ? 24 : -14), { color, weight: 800, halo: HALO }); return; } const ux = (p[0] - o[0]) / len, uy = (p[1] - o[1]) / len; let x = p[0] + ux * 13, y = p[1] + uy * 13 + 5; const side = Math.abs(ux) < 0.35 ? 'center' : ux < 0 ? 'right' : 'left'; if (tips.some(t => Math.abs(t[1] - y) < 17 && Math.abs(t[0] - x) < 70)) y += uy < 0 ? -17 : 17; tips.push([x, y]); say(g, text, x, cap(y, 15, h - 6), { color, weight: 800, align: side, halo: HALO }); };
    if (seen.E) label(T([v.Ex * size, v.Ey * size]), `{E} = ${unit.volt(Math.hypot(v.Ex, v.Ey))}`, AMBER, v.Ex * size, v.Ey * size); if (seen.H) label(T([v.Hx * sizeH, v.Hy * sizeH]), `{H} = ${unit.amp(Math.hypot(v.Hx, v.Hy))}`, TEAL, v.Hx * sizeH, v.Hy * sizeH, 1);
    if (show.S && !hid()) { const most = top() ** 2 / ETA0 * n0(), e = screen([0, 0, Z + cap(v.S / most, -1, 1) * 0.5]); if (Math.hypot(e[0] - o[0], e[1] - o[1]) > 30) say(g, '{S}', e[0], e[1] - 12, { color: '#fff', weight: 800, align: 'center', halo: HALO }); }
    if (!seen.E) { if (seen.x) label(T([v.Ex * size, 0]), `{E_x} = ${unit.volt(v.Ex)}`, GREEN); if (seen.y) label(T([0, v.Ey * size]), `{E_y} = ${unit.volt(v.Ey)}`, BLUE); }
  }
  const n0 = () => Math.sqrt(s.er);

  // ---------- The path of the tip of E at your plane. You look along −z, so x is always to the right and y is up, whatever way the wave runs
  const nice = v => { const p = 10 ** Math.floor(Math.log10(v)), m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; }, tag = { size: 13, color: INK.soft, weight: 500 };
  function drawTip() {
    const c = sheet('tip'); if (!c) return; const { g, w, h } = c, R = Math.min(w / 2 - 20, h / 2 - 17), cx = w / 2, cy = h / 2, k = R / (1.06 * top()), X = x => cx + k * x, Y = y => cy - k * y, at = (x, y) => [X(x), Y(y)], v = W.now(r.X, turn), O = [cx, cy];
    const step = nice(top() / 2.4); g.lineWidth = 1; for (let a = step; a <= 1.02 * top(); a += step) { g.strokeStyle = INK.rule; g.beginPath(); g.arc(cx, cy, k * a, 0, 7); g.stroke(); }
    stroke(g, '#565a64', 1.2, [[cx - R, cy], [cx + R, cy]]); stroke(g, '#565a64', 1.2, [[cx, cy - R], [cx, cy + R]]); say(g, '{x}', cx + R + 10, cy + 5, { ...tag, size: 15, align: 'center' }); say(g, '{y}', cx, cy - R - 4, { ...tag, size: 15, align: 'center' });
    const outer = step * Math.floor(1.02 * top() / step + 1e-9), g0 = k * outer * Math.SQRT1_2; say(g, `${plain(outer)} V/m`, Math.min(cx + g0 + 4, w - 50), cy + g0 + 13, tag);
    travel(g, 9, 12, s.dir > 0);
    if (cover === 'after' && behind()) { say(g, 'first your prediction', cx, cy - 8, { align: 'center', color: INK.soft, halo: HALO }); return; }
    if (behind()) { g.strokeStyle = 'rgba(244,244,244,.4)'; g.lineWidth = 1.4; g.setLineDash([4, 4]); g.beginPath(); for (let j = 0; j <= 360; j += 4) { const e = r.before.all[j % 360]; g.lineTo(X(e.Ex), Y(e.Ey)); } g.stroke(); g.setLineDash([]); }
    if (wave.sheets.length) { const a = (past().pop() || filters()[0]).angle * RAD, q = 1.04 * top(); stroke(g, LINES, 1.4, [at(-q * Math.cos(a), -q * Math.sin(a)), at(q * Math.cos(a), q * Math.sin(a))], [2, 5]); }
    const hide = cover === 'shape' || cover === 'sum', A = [v.Ex, v.Ey];
    if (show.circles && (!hid() || cover === 'sum')) { // E as an arrow that turns to the left, and one that turns to the right
      const Q = r.X, t = TAU * turn, P = [(Q[0] - Q[3]) / 2, (Q[2] + Q[1]) / 2], M = [(Q[0] + Q[3]) / 2, (Q[2] - Q[1]) / 2], a = [P[0] * Math.cos(t) - P[1] * Math.sin(t), P[1] * Math.cos(t) + P[0] * Math.sin(t)], b = [M[0] * Math.cos(t) + M[1] * Math.sin(t), M[1] * Math.cos(t) - M[0] * Math.sin(t)], [ca, cb] = s.dir > 0 ? [CYAN, ORCHID] : [ORCHID, CYAN], ra = Math.hypot(...a), rb = Math.hypot(...b);
      const ring = (x, y, q, color) => { if (q < 2e-3 * big()) return; g.strokeStyle = color; g.globalAlpha = 0.6; g.lineWidth = 1.4; g.beginPath(); g.arc(X(x), Y(y), k * q, 0, 7); g.stroke(); g.globalAlpha = 1; }; ring(0, 0, ra, ca); if (hide) ring(0, 0, rb, cb); else ring(...a, rb, cb);
      if (!hide) path(g, X, Y); arrow(g, O, at(...a), ca, 3, 10); if (hide) arrow(g, O, at(...b), cb, 3, 10); else { arrow(g, at(...a), at(a[0] + b[0], a[1] + b[1]), cb, 3, 10); arrow(g, O, at(...A), AMBER, 3.6, 12); }
    } else {
      if (show.parts || hide) { if (has.x) arrow(g, O, at(v.Ex, 0), GREEN, 2.8, 9); if (has.y) arrow(g, O, at(0, v.Ey), BLUE, 2.8, 9); if (!hide) { stroke(g, 'rgba(244,244,244,.35)', 1.2, [at(v.Ex, 0), at(...A), at(0, v.Ey)], [3, 4]); } }
      if (hide) say(g, '?', cx + 0.5 * R, cy - 0.5 * R + 10, { size: 32, weight: 800, color: AMBER, align: 'center' });
      else { path(g, X, Y); arrow(g, O, at(...A), AMBER, 4, 13); }
    }
    dot(g, cx, cy, 3, '#fff'); if (hide) return;
    if (r.turn && tiny(r.long, big())) { const color = r.turn > 0 ? CYAN : ORCHID; say(g, r.turn > 0 ? 'right-hand:' : 'left-hand:', 2, h - 21, { size: 14, weight: 700, color, halo: HALO }); say(g, s.dir > 0 ? 'thumb at you' : 'thumb away', 2, h - 5, { size: 13, weight: 600, color, halo: HALO }); }
  }
  function path(g, X, Y) { // with two arrowheads that show which way the tip runs
    if (!tiny(r.long, big())) return; const color = !r.turn ? '#fff' : r.turn > 0 ? CYAN : ORCHID; g.strokeStyle = color; g.lineWidth = 2.2; g.beginPath(); for (let j = 0; j <= 360; j += 2) { const e = r.all[j % 360]; g.lineTo(X(e.Ex), Y(e.Ey)); } g.stroke(); if (!r.turn || r.short < 0.06 * r.long) return;
    const far = (j, i) => (r.all[j].Ex ** 2 + r.all[j].Ey ** 2) > (r.all[i].Ex ** 2 + r.all[i].Ey ** 2); let j0 = 0; if (!r.round) for (let j = 1; j < 180; j++) if (far(j, j0)) j0 = j;
    for (const j of [j0 + 45, j0 + 225]) { const a = r.all[(j + 357) % 360], b = r.all[(j + 3) % 360], p = [X(b.Ex), Y(b.Ey)], d = [X(b.Ex) - X(a.Ex), Y(b.Ey) - Y(a.Ey)], l = Math.hypot(...d) || 1, ux = d[0] / l, uy = d[1] / l; g.fillStyle = color; g.beginPath(); g.moveTo(p[0] + ux * 7, p[1] + uy * 7); g.lineTo(p[0] - ux * 5 - uy * 6, p[1] - uy * 5 + ux * 6); g.lineTo(p[0] - ux * 5 + uy * 6, p[1] - uy * 5 - ux * 6); g.fill(); }
  }

  // ---------- Graphs: the parts of E at your plane against time, the same along z at this moment, and the power at your plane. H gets
  // a panel of its own below E, with its own scale, so that one can compare the peaks straight down
  const SPAN = 20, PARTS = { 0.5: '½', 0.25: '¼', 0.125: '⅛', 0.375: '⅜' };                                       // ns on the time axis
  const cycle = d => { const q = Math.abs(d) / 360; for (const n of [3, 6, 12]) if (Math.abs(q * n - 1) < 1e-6) return { 3: '⅓', 6: '⅙', 12: '1/12' }[n]; return PARTS[q] || plain(q, 2); };
  function drawCurve() {
    const c = sheet('curve'); if (!c) return; const { g, w, h } = c, z = tab === 'z', P = tab === 'power', behindIt = cover === 'after', hx = z && !behindIt ? has.allx : behindIt ? s.ax > 0 : has.x, hy = z && !behindIt ? has.ally : behindIt ? s.ay > 0 : has.y, two = hx && hy, under = !P && which().ribbon;
    const x0 = 46, x1 = w - 10, y0 = 34, y1 = h - 26, mid = under ? Math.round(y0 + 0.47 * (y1 - y0)) : y1, low = mid + 30, X = z ? v => x0 + (x1 - x0) * (v + HALF) / (2 * HALF) : v => x0 + (x1 - x0) * v / SPAN, colorX = two ? GREEN : AMBER, colorY = two ? BLUE : AMBER;
    // Two waves with the average S have peaks of up to twice as much. So a line and a circle with the same power share one scale
    const most = P ? Math.max(1e-3, 2.24e3 * Math.abs(r.before.S)) : 1.06 * top(), Y = P ? v => y1 - (y1 - y0) * v / most : v => (y0 + mid) / 2 - (mid - y0) / 2 * v / most, high = [1, 2, 3, 5, 7.5, 10, 15, 20, 30, 40, 60, 80, 120].find(v => v >= 1e3 * r.before.H) || 1, YH = v => (low + y1) / 2 - (y1 - low) / 2 * v / (1.06 * high);
    const grid = (Y, most, st, from) => { for (let v = from ? -Math.floor(most / st) * st : 0; v <= most * 1.001; v += st) { const o = Math.abs(v) < 1e-9; stroke(g, o ? '#6a6e78' : INK.rule, 1, [[x0, Y(v)], [x1, Y(v)]]); say(g, neat(plain(o ? 0 : v, 2)), x0 - 6, Y(v) + 5, { ...tag, align: 'right' }); } };
    grid(Y, most, nice(most / (P ? 3.2 : 1.7)), !P); for (const v of z ? [-3, -2, -1, 0, 1, 2, 3] : [0, 5, 10, 15, 20]) { stroke(g, INK.rule, 1, [[X(v), y0], [X(v), y1]]); if (X(v) < x1 - 48) say(g, neat(String(v)), X(v), y1 + 17, { ...tag, align: 'center' }); } say(g, z ? '{z} in m' : 'ns', x1, y1 + 17, { ...tag, align: 'right' }); say(g, P ? 'mW/m²' : 'V/m', x0 - 6 + (P ? 8 : 0), 14, { ...tag, align: P ? 'center' : 'right' });
    if (cover === 'sum' || P && hid() || !z && behindIt && behind()) { say(g, 'first your prediction', (x0 + x1) / 2, (y0 + y1) / 2 + 5, { align: 'center', color: INK.soft, halo: HALO }); return; }
    if (!big()) return; const edge = behindIt ? -wave.layer : 9;
    const line = (f, color, width, dash = []) => { g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash); g.beginPath(); if (z) { for (const p of curve) if (p.z * s.dir <= edge) g.lineTo(X(p.z), f(W.now(p.X, turn))); } else { const n = 48 * SPAN / period(); for (let j = 0; j <= n; j++) g.lineTo(X(j * period() / 48), f(W.now(r.X, j / 48 % 1))); } g.stroke(); g.setLineDash([]); }, inside = (a, b, draw) => { g.save(); g.beginPath(); g.rect(x0, a - 2, x1 - x0, b - a + 4); g.clip(); draw(); g.restore(); };
    if (z) for (const f of wave.sheets) stroke(g, LINES, 3, [[X(f.z), y0], [X(f.z), y1]]);
    const same = two && !z && Math.hypot(r.X[0] - r.X[2], r.X[1] - r.X[3]) < 0.06 * big();
    inside(y0, mid, () => {
      if (P) { const av = Math.abs(r.S) * 1e3; if (r.turn && !behind()) { const at = Math.atan2(r.X[1], r.X[0]) / TAU; g.strokeStyle = 'rgba(244,244,244,.38)'; g.lineWidth = 1.6; g.beginPath(); for (let j = 0; j <= 200; j++) { const t = SPAN * j / 200; g.lineTo(X(t), Y(2 * av * Math.cos(TAU * (t / period() + at)) ** 2)); } g.stroke(); } line(v => Y(Math.abs(v.S) * 1e3), '#fff', 2.6); stroke(g, '#fff', 1.6, [[x0, Y(av)], [x1, Y(av)]], [6, 5]); }
      else { if (hy) line(v => Y(v.Ey), colorY, 2.8); if (hx) line(v => Y(v.Ex), colorX, 2.8, same ? [9, 5] : []); }
    });
    if (under) { grid(YH, high, high, true); inside(low, y1, () => { if (hx) line(v => YH(v.Hy * 1e3), TEAL, 2.4); if (hy) line(v => YH(v.Hx * 1e3), TEAL, 2.4, hx ? [6, 5] : []); }); }
    const px = z ? X(s.z) : X(turn * period()), now = W.now(r.X, turn), marks = P ? [[Y(Math.abs(now.S) * 1e3), '#fff']] : [hy && [Y(now.Ey), colorY], hx && [Y(now.Ex), colorX], under && hy && [YH(now.Hx * 1e3), TEAL], under && hx && [YH(now.Hy * 1e3), TEAL]].filter(Boolean);
    stroke(g, 'rgba(244,244,244,.75)', 1.5, [[px, y0 - 4], [px, y1]]); if (!(z && behindIt && behind())) for (const [y, color] of marks) { dot(g, px, y, 6.5, '#191a1d'); dot(g, px, y, 5, color); }
    // Names, and what's between two crests: the period, the wavelength, or how late one part is
    let x = x0 + 4; const name = (text, color, wide, y = 15) => { say(g, text, x, y, { size: 15, color, weight: 800, halo: HALO }); x += wide; };
    if (P) { x += 28; name('{S}', '#fff', 22); say(g, `average ${unit.watt(Math.abs(r.S))}`, x, 15, { size: 15, color: INK.soft, weight: 700 }); if (r.turn && !behind()) say(g, w > 420 ? 'pale: if they were in step' : 'pale: in step', x1, 15, { ...tag, align: 'right' }); return; }
    if (hx) name('{E_x}', colorX, 28); if (hy) name('{E_y}', colorY, 28); if (under) { const a = x; x = x0 + 4; say(g, 'mA/m', x0 - 6, mid + 18, { ...tag, align: 'right' }); if (hx) name('{H_y}', TEAL, 30, mid + 18); if (hy) name('{H_x}', TEAL, 24, mid + 18); if (two) say(g, '(dashed)', x, mid + 18, tag); x = a; }
    if (two && !z) { howLate(g, X, Y, x, x0, x1, y0); return; }
    const long = z ? r.lambda : period(), from = z ? crest(long) : peak(r.X, s.ax ? 0 : 2), a = X(from), b = X(from + long); if (b <= x1 + 1 && b - a > 24) { stroke(g, INK.soft, 1.4, [[a, y0 - 1], [a, y0 - 8], [b, y0 - 8], [b, y0 - 1]]); say(g, z ? `λ = ${unit.metre(long)}` : `{T} = ${plain(long, 2)} ns`, cap((a + b) / 2, x + 40, x1 - 40), y0 - 13, { size: 14, color: INK.white, align: 'center', weight: 700, halo: HALO }); }
  }
  const peak = (X, e) => { const T = period(), t = -Math.atan2(X[e + 1], X[e]) / TAU * T; return ((t % T) + T + 1e-9) % T; };      // when this part first peaks at your plane, in ns
  function howLate(g, X, Y, x, x0, x1, y0) { // from a peak of E_x to the nearest peak of E_y
    const T = period(), t0 = peak(r.X, 0), gap = -s.d / 360 * T, y = y0 - 8, name = `δ = ${neat(plain(s.d))}°`;
    let best = null; for (let t = t0; t <= SPAN + 1e-6; t += T) { const u = t + gap, score = Math.abs((t + u) / 2 - 0.45 * SPAN); if (u >= -1e-6 && u <= SPAN + 1e-6 && (!best || score < best[2])) best = [t, u, score]; }
    if (behind()) return; const text = !s.d ? `${name}: in step` : Math.abs(s.d) === 180 ? 'δ = 180°: ½ cycle apart' : `${name}: {E_y} is ${cycle(s.d)} cycle ${s.d < 0 ? 'late' : 'ahead'}`, wide = 100 + (s.d ? 78 : 0), a = best ? X(best[0]) : 0, b = best ? X(best[1]) : 0;
    say(g, text, best ? cap((a + b) / 2, x + wide / 2 + 6, x1 - wide / 2) : (x + x1) / 2, y0 - 19, { size: 14.5, color: INK.orange, align: 'center', weight: 750, halo: HALO }); if (!best) return;
    stroke(g, INK.orange, 1.4, [[a, y0 - 12], [a, Y(s.ax)]], [3, 3]); if (!s.d) return; stroke(g, INK.orange, 1.4, [[b, y0 - 12], [b, Y(s.ay)]], [3, 3]); arrow(g, [a, y], [b, y], INK.orange, 2.6, 9);
  }
  function crest(l) { // the first place in the picture where the wave has a crest now
    const k = TAU / l, on = wave.sheets.length, X = W.at(wave, on ? -s.dir * 2 : 0), e = s.ax ? 0 : 2, at = (-Math.atan2(X[e + 1], X[e]) - TAU * turn) / (-s.dir * k) + (on ? -s.dir * 2 : 0); return at - Math.floor((at + HALF) / l) * l;
  }

  // ---------- Equations, each with the lab's own reading
  const near = (a, b) => a - 180 * Math.round((a - b) / 180);              // a line at 180° is the line at 0°
  function equations() {
    const list = [], add = (name, num, lines, star = false) => list.push({ name, num, star, line: star, tag: '', lines, kind: num === '22.3' || num === '23.1' ? 'E' : num[1] === '3' ? 'shape' : num || name[0] }), w = waveOf(), q = W.formulas(w, s.z, turn), e = () => r.before, one = !s.ax || !s.ay, pause = { wait: 'moving', skip: true }, live = !playing && !behind(), par = v => v < 0 ? `(${n_(v, 1)})` : n_(v, 1), sheets = wave.sheets.length, front = !sheets ? '' : sheets > 1 ? ', before the first filter' : ', before the filter';
    if (!big()) return list; const C = '3.00\\times10^{8}', uT = `${(q.u / 1e8).toFixed(2)}\\times10^{8}`;
    add('One speed, at any frequency', '22.2', [{ tex: ['u_p=\\frac{c}{\\sqrt{\\varepsilon_r}}', `=\\frac{${C}}{\\sqrt{${n_(s.er)}}}`], value: q.u, unit: 'speed', how: 'the lab: how long a crest needs from place to place', read: r => r.u }, { tex: ['\\lambda=\\frac{u_p}{f}', `=\\frac{${uT}}{${n_(s.f)}\\times10^{6}}`], value: q.lambda, unit: 'metre', how: 'the lab: from crest to crest', read: r => r.lambda }]);
    // The fields at your plane, at this moment
    const at = neat(plain(q.arg - 360 * Math.round(q.arg / 360), 1)), sign = s.dir > 0 ? '-' : '+', fields = [[s.ax, 'x', 0, q.Ex, v => v.Ex], [s.ay, 'y', s.d, q.Ey, v => v.Ey]].filter(p => p[0]).map(([a, k, d, value, get]) => ({ tex: [`E_${k}=a_${k}\\cos(\\omega t${sign}kz${d ? '+\\delta' : ''})`, ...live ? [`=${n_(a)}\\cos(${at.replace('−', '-')}^\\circ${d ? (d < 0 ? '-' : '+') + n_(Math.abs(d)) + '^\\circ' : ''})`] : []], ...live ? { value, unit: 'volt', scale: big() } : { text: ' ' }, how: behind() ? 'your plane is after a filter' : live ? 'the lab: at your plane, at this moment' : 'press “Pause” to compare', read: () => live ? get(W.now(r.X, turn)) : { wait: behind() ? '–' : 'moving', skip: true } }));
    add(one ? 'The uniform plane wave' : 'Two waves across each other', one ? '22.3' : '23.1', fields, one);
    add('The ohms of the material', '22.4', [{ tex: ['\\eta=\\sqrt{\\frac{\\mu}{\\varepsilon}}=\\frac{\\eta_0}{\\sqrt{\\varepsilon_r}}', `=\\frac{377}{\\sqrt{${n_(s.er)}}}`], value: q.eta, unit: 'eta', how: 'the lab: E divided by H', read: () => e().ratio }, { tex: ['H=\\frac{E}{\\eta}', `=\\frac{${round3(q.long)}}{${plain(q.eta, 0)}}`], value: q.long / q.eta, unit: 'amp', how: `the longest arrow of H${front}`, read: () => e().H }]);
    add('The power, on average', '22.5', [{ tex: ['S_{\\rm av}=\\frac{a_x^2+a_y^2}{2\\,\\eta}', `=\\frac{${n_(s.ax)}^2+${n_(s.ay)}^2}{2\\times${plain(q.eta, 0)}}`], value: q.S, unit: 'watt', how: `the lab: E × H, averaged over one cycle${front}`, read: () => Math.abs(e().S) }]);
    // The shape
    const root = '\\sqrt{a_x^2+a_y^2}', line = q.short < 2e-3 * q.long, round = q.short / q.long > 0.996, hand = q.chi < 0 ? 'right-hand' : 'left-hand', turned = s.dir < 0 ? '. Along −z, the hands are swapped' : '';
    const longest = (t, v, how) => ({ tex: t, value: v, unit: 'volt', scale: big(), how, read: () => how.includes('short') ? e().short : e().long });
    if (line) add('Linear: a line', '23.2', [longest([root, `=\\sqrt{${n_(s.ax)}^2+${n_(s.ay)}^2}`], q.long, `the longest arrow of E${front}`), { tex: ['\\tan\\gamma=\\pm\\frac{a_y}{a_x}'], value: q.gamma, unit: 'deg', scale: 60, how: 'the lab: the direction of the longest arrow, from x', read: () => near(e().tilt, q.gamma) }]);
    else if (round) add('Circular: the arrow only turns', '23.3', [{ ...longest([`a_x=a_y,\\quad\\delta=${s.d > 0 ? '+' : '-'}\\frac{\\pi}{2}`], q.long, `${hand}: the longest arrow of E${turned}`) }, longest(['\\text{the same length at every moment}'], q.short, 'the shortest arrow of E')], true);
    else add('Elliptical: tilt and roundness', '23.4', [{ tex: ['\\tan\\psi_0=\\frac{a_y}{a_x}', `=\\frac{${n_(s.ay)}}{${n_(s.ax)}}`], value: q.psi, unit: 'deg', how: 'a helper angle, only for the next two lines', read: () => ({ wait: '–', skip: true }) },
      { tex: ['\\tan2\\gamma=(\\tan2\\psi_0)\\cos\\delta'], value: q.gamma, unit: 'deg', scale: 60 / Math.max(0.05, 1 - q.short / q.long), how: `the lab: the direction of the longest arrow, from x${front}`, read: () => near(e().tilt, q.gamma) },
      { tex: [`\\sin2\\chi=${s.dir < 0 ? '-' : ''}(\\sin2\\psi_0)\\sin\\delta`], value: q.chi, unit: 'deg', scale: 45, how: `the lab: from short ÷ long. ${q.chi < 0 ? 'Minus: right-hand' : 'Plus: left-hand'}${turned}`, read: () => e().chi },
      longest([`${root}\\,\\cos\\chi`], q.long, 'the longest arrow of E'), longest([`${root}\\,\\sin|\\chi|`], q.short, 'the shortest arrow of E')]);
    if (sheets) { const th = near(q.theta, 0), c = Math.abs(Math.cos(th * RAD)), one = sheets === 1, list = filters(), first = line ? `\\cos^2${par(Math.round(th * 10) / 10)}^\\circ` : plain(q.steps[0], 3); add(one ? 'What the filter lets through' : 'What the filters let through', '', !one ? [{ tex: ['\\cos^2\\theta_1\\cdot\\cos^2\\theta_2' + (sheets > 2 ? '\\cdots' : ''), '=' + [first, ...list.slice(1).map((f, j) => `\\cos^2${Math.abs(f.angle - list[j].angle)}^\\circ`)].join('\\times')], value: q.share, unit: 'share', scale: 1, how: `θ: from ${line ? 'E' : 'one filter'} to the next filter${line ? ', and from filter to filter' : ''}. The lab: power after the last ÷ power before the first`, read: r => r.share < 2e-5 ? 0 : r.share }] : line ? [{ tex: ['E\\cos\\theta', `=${round3(q.long)}\\times\\cos${par(Math.round(th * 10) / 10)}^\\circ`], value: q.long * c, unit: 'volt', scale: big(), how: 'the longest arrow after the filter', read: () => tiny(r.after.long, big()) }, { tex: ['\\cos^2\\theta'], value: q.share, unit: 'share', scale: 1, how: 'the lab: the power after the filter, divided by the power before it', read: r => r.share }]
      : [{ tex: round ? ['\\text{a circle: a half, at any angle}'] : ['\\frac{\\text{long}^2\\cos^2\\theta+\\text{short}^2\\sin^2\\theta}{\\text{long}^2+\\text{short}^2}'], value: q.share, unit: 'share', scale: 1, how: `${round ? '' : `θ = ${unit.deg(th)}, from the long axis to the filter. `}The lab: power after the filter ÷ power before it`, read: r => r.share }]); }
    if (show.circles) add('The same wave, as two circles', '', behind() ? [{ tex: ['\\text{a line: two equal circles}'], value: r.long / 2, unit: 'volt', scale: big(), how: 'the lab: the right-hand part after the filter', read: r => r.right }] : [{ tex: [`\\text{right}=\\tfrac12(\\text{long}${q.chi > 0 ? '-' : '+'}\\text{short})`], value: q.right, unit: 'volt', scale: big(), how: 'the lab: the part of E that turns with your right hand', read: r => r.right }, { tex: [`\\text{left}=\\tfrac12(\\text{long}${q.chi > 0 ? '+' : '-'}\\text{short})`], value: q.left, unit: 'volt', scale: big(), how: 'the lab: the part that turns with your left hand', read: r => r.left }]);
    return list;
  }
  // W: what the filters let through. T: the same wave, as two circles. A task says which equations belong to it, and the others wait
  // under “All equations”
  const ORDER = ['W', 'T', 'E', '22.2', 'shape', '22.4', '22.5'], mine = () => focus || [...wave.sheets.length ? ['W'] : [], ...show.circles ? ['T'] : [], ...!both() ? ['E', ...show.H ? ['22.4'] : ['22.2']] : ['shape', ...show.circles || wave.sheets.length ? [] : ['E']], ...show.S || tab === 'power' ? ['22.5'] : []];
  function writeEquations() {
    const list = equations().sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind)), top = mine(), rest = list.filter(q => !top.includes(q.kind)); lines = [...listEquations($('equations'), list.filter(q => top.includes(q.kind)), true), ...listEquations($('other-equations'), rest, true)]; put($('more-name'), `All equations (${rest.length} more)`); const all = compare(lines, r, true, 1);
    const html = cover ? '<b>First your prediction.</b> Then the equations appear here, with your numbers.' : !big() ? '<b>No wave.</b> Give at least one part of E a size.' : all || lines.every(l => /ok|none/.test(l.eChip.className)) ? '<b>One wave, no loss.</b> Every reading in the dark boxes agrees with its equation.' : '<b>One wave, no loss.</b> The dark boxes are the lab’s own readings.'; if (verdict !== html) { verdict = html; $('verdict').innerHTML = html; }
  }

  // ---------- Drawing only when something changes. One period of 100 MHz takes four seconds here
  let raf = 0, last = 0, told = 0, stale = true, aim = null;
  const frame = now => {
    raf = 0; const dt = Math.min(50, Math.max(0, now - last)) / 1000; last = now;
    if (aim) { const f = still.matches ? 1 : 1 - Math.exp(-7 * dt), d = [aim[0] - view.yaw, aim[1] - view.pitch, aim[2] - view.roll]; view.yaw += d[0] * f; view.pitch += d[1] * f; view.roll += d[2] * f; if (Math.abs(d[0]) + Math.abs(d[1]) + Math.abs(d[2]) < 0.004) { [view.yaw, view.pitch, view.roll] = aim; aim = null; } stale = true; }
    if (playing) { turn = (turn + dt * s.f / 100 / (slow ? 16 : 4)) % 1; if (now - told > 90) { told = now; showNow(); } stale = true; }
    if (stale) { drawSpace(); drawTip(); drawCurve(); stale = false; } if ((playing || aim) && !raf) raf = requestAnimationFrame(frame);
  };
  const refresh = () => { stale = true; if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  function play(on) { if (playing === on) return; playing = on; if (!on) turn = Math.round(turn * 72) / 72 % 1; update('words'); }
  function step(way) { play(false); turn = ((Math.round(turn * 24) + way) / 24 % 1 + 1) % 1; update('words'); }
  function look(name) { view.name = name; const [yaw, pitch, roll] = VIEWS[name](); aim = [yaw + TAU * Math.round((view.yaw - yaw) / TAU), pitch, roll]; showSettings(); refresh(); }
  function turnAround(dir) { if (s.dir === dir) return; s.dir = dir; if (wave.sheets.length) s.z = -s.z; view.name = { front: 'back', back: 'front' }[view.name] || view.name; update('wave'); }      // you stay where you are, and the wave turns around

  // ---------- Events
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.shape) { shapeUp(d.shape); cover = null; screw = false; update('wave'); }
    if (d.view) look(d.view);
    if (d.er) { set('er', +d.er); update('wave'); }
    if (d.dir) turnAround(+d.dir);
    if (d.filter) filterAt(+d.filter);
    if (d.more) { s[d.more] = 1 - s[d.more]; update('wave'); }
    if (d.tab) { tab = d.tab; showSettings(); refresh(); }
    if (d.key) { show[d.key] = !show[d.key]; update('words'); }
  });
  $('more-eq').addEventListener('toggle', () => fit(lines)); $('more').addEventListener('click', () => { more = !more; showSettings(); });
  function filterAt(v) { if (s.filter === null && !s.last && s.z * s.dir < 0.5) s.z = 1.5 * s.dir; set('fa', v); update('wave'); }
  $('no-filter').addEventListener('click', () => { s.filter = null; if (cover === 'after') cover = null; update('wave'); });
  $('go').addEventListener('click', () => { if (still.matches) step(1); else play(!playing); }); $('slow').addEventListener('click', () => { slow = !slow; showSettings(); });
  $('clock').addEventListener('input', e => { if (playing) play(false); turn = +e.target.value / 360 % 1; showNow(); refresh(); }); $('clock').addEventListener('change', () => update('words'));
  $('left').addEventListener('click', () => step(-1)); $('right').addEventListener('click', () => step(1));
  for (const key of Object.keys(KNOBS)) wire(key);

  { // Turn the picture by dragging it, or drag your plane along z
    const c = $('space'), spot = e => { const q = c.getBoundingClientRect(); return [e.clientX - q.left, e.clientY - q.top]; }; let at = null, sure = false;
    const along = () => { const a = screen([0, 0, -1]), b = screen([0, 0, 1]); return { a, b, len: Math.hypot(b[0] - a[0], b[1] - a[1]) }; };
    const what = (x, y, touch) => { if (!cam) return 'view'; const o = screen([0, 0, s.z / HALF]), { len } = along(); return len > 120 && Math.hypot(o[0] - x, o[1] - y) < (touch ? 30 : 16) ? 'plane' : 'view'; };
    const toPlane = (x, y) => { let best = 0, d = Infinity; for (let z = -HALF; z <= HALF + 1e-9; z += 0.05) { const p = screen([0, 0, z / HALF]), q = Math.hypot(p[0] - x, p[1] - y); if (q < d) { d = q; best = z; } } return best; };
    const drag = (x, y) => {
      if (held === 'view') { const a = view.roll, dx = (x - at[0]) * 0.0085, dy = (y - at[1]) * 0.0085, m = dx * Math.cos(a) + dy * Math.sin(a), k = -dx * Math.sin(a) + dy * Math.cos(a); aim = null; view.name = ''; view.yaw -= m; view.pitch = cap(view.pitch + k, -Math.PI / 2, Math.PI / 2); refresh(); }
      if (held === 'plane') { const z = Math.round(toPlane(x, y) * 10) / 10; if (z !== s.z) { set('z', z); update('plane', true); } }
      at = [x, y];
    };
    c.addEventListener('pointerdown', e => { if (held) return; const [x, y] = spot(e); held = what(x, y, e.pointerType === 'touch'); at = [x, y]; sure = e.pointerType !== 'touch' || held === 'plane'; c.setPointerCapture(e.pointerId); });
    c.addEventListener('pointermove', e => { const [x, y] = spot(e); if (!held) { c.style.cursor = what(x, y) === 'plane' ? 'ew-resize' : ''; return; } if (sure ||= Math.abs(x - at[0]) > 6) drag(x, y); });
    const drop = () => { if (held) { const was = held; held = null; update(was === 'plane' ? 'plane' : 'words'); } }; c.addEventListener('pointerup', drop); c.addEventListener('pointercancel', drop);
    c.addEventListener('touchstart', e => { const q = c.getBoundingClientRect(), f = e.touches[0]; if (what(f.clientX - q.left, f.clientY - q.top, true) === 'plane') e.preventDefault(); }, { passive: false });      // a finger on empty space may also scroll the page
    c.addEventListener('keydown', e => { const k = { ArrowLeft: [0.1, 0], ArrowRight: [-0.1, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key]; if (!k) return; e.preventDefault(); const a = view.roll; aim = null; view.name = ''; view.yaw += k[0] * Math.cos(a) - k[1] * Math.sin(a); view.pitch = cap(view.pitch + k[0] * Math.sin(a) + k[1] * Math.cos(a), -Math.PI / 2, Math.PI / 2); showSettings(); refresh(); });
  }
  LabKit.drag('curve', (x, w) => { const t = cap((x - 46) / (w - 56), 0, 1); if (tab === 'z') { set('z', Math.round((2 * t - 1) * HALF * 10) / 10); update('plane', true); } else { if (playing) play(false); turn = t * SPAN / period() % 1; showNow(); refresh(); } }); $('curve').addEventListener('pointerup', () => update('words'));

  const uncover = () => { if (!cover) return; cover = null; update('words'); };
  taskBar(({ task: set, to }, byGuess) => {
    const { shape, cover: hide = 'no', keys = 'E,H', look: from = 'angle', tab: graph = 'time', circles = 0, play: go = 0, turn: t = 0, eq = '', open = '', screw: rod = 0, ...rest } = JSON.parse(set), guessed = byGuess || $('task-guess').querySelector('[aria-pressed=true]') || !$('task-a').hidden;
    Object.assign(s, start, rest); if (shape) shapeUp(shape); if (s.filter !== null) fa = s.filter; for (const k of Object.keys(show)) show[k] = keys.split(',').includes(k); show.circles = !!circles; focus = eq ? eq.split(',') : null; screw = !!rod; more = false; tab = graph; turn = t; slow = false; playing = !!go && !still.matches; cover = guessed || hide === 'no' ? null : hide;
    for (const k of ['wave', 'filter']) $('of-' + k).open = open === k; $('lab').dataset.first = open; look(from); update('wave');
    if (!byGuess) $(to || (phone.matches ? (hide === 'sum' ? 'tip' : 'picture') : 'bench')).scrollIntoView();
  });
  $('task-guess').addEventListener('click', e => { if (e.target.closest('button')) uncover(); }); $('task-check').addEventListener('click', uncover); $('unveil').addEventListener('click', uncover);

  // ---------- Start
  texOnPage(); recall(); for (const [k, on] of [['wave', s.f !== start.f || s.er !== 1 || s.dir < 0], ['filter', filters().length]]) if (on) $('of-' + k).open = true; update('wave');
  const resized = new ResizeObserver(list => { for (const e of list) boxes.set(e.target, { w: e.contentRect.width, h: e.contentRect.height }); fit(lines); refresh(); });
  for (const id of ['space', 'tip', 'curve']) resized.observe($(id));
  document.fonts?.ready.then(() => fit(lines)); document.fonts?.load('italic 17px KaTeX_Math').then(refresh, () => {}); document.fonts?.load('17px KaTeX_Main').then(refresh, () => {});
}
