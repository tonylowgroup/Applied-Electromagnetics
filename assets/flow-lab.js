// Lab 13, the page: a flow or a field, a tool to drag through it, what the tool measures, and the equations beside it.
// The physics is in flow-engine.js, and what the labs share in lab-kit.js.
{
  const F = FlowEngine, { $, INK, neat, plain, unit, number, put, fill, tex, sheet, boxes, stroke, say, dot, listEquations, compare, fit, texOnPage, taskBar } = LabKit;
  const still = matchMedia('(prefers-reduced-motion: reduce)'), RAD = Math.PI / 180, TAU = 2 * Math.PI, HALO = 'rgba(25,26,29,.82)', BACK = '#191a1d';
  const OUT = '#5fd0b8', IN = '#ef8fd0', AMBER = '#ffb347', BLUE = '#86b6ff', WATER = '#c3c9d4', LOOP = '#9d7bf0', BOX = '#e9ebf0', PADDLE = '#ffb07a', ORCHID = '#d8a5ee', ZERO = [46, 49, 58];

  // ---------- What each field looks like on the page. All lengths in metres: `view` is the size and the middle of the picture,
  // `ref` the strength whose arrow is as long as the grid is wide, `full` the divergence or curl with the strongest colour, `tool` what
  // the field opens with, and `sized` the tools whose reading depends on their size: only then the graph is open
  const VIEW = {
    plate: { of: 'T', view: [1.76, 1.2, 0, 0], x: [-0.8, 0.8], y: [-0.45, 0.45], step: 0.01, cm: true, at: [0.02, -0.08] },
    river: { tool: 'loop', sized: '', of: 'v', view: [2.9, 2.32, 0, 0], grid: 0.25, ref: 2, x: [-1.4, 1.4], y: [-1, 1], step: 0.05, a: [0.1, 2, 0.05], full: 4, speed: 0.5, at: [0, -0.5, 0.5] },
    whirl: { tool: 'loop', sized: '', of: 'v', view: [0.6, 0.46, 0, 0], grid: 0.04, ref: 0.4, x: [-0.28, 0.28], y: [-0.21, 0.21], step: 0.005, a: [0.01, 0.2, 0.005], full: 4, speed: 1, cm: true, at: [0.15, 0, 0.08] },
    bowl: { tool: 'loop', sized: '', of: 'v', view: [0.6, 0.46, 0, 0], grid: 0.04, ref: 0.6, x: [-0.28, 0.28], y: [-0.21, 0.21], step: 0.005, a: [0.01, 0.2, 0.005], full: 4, speed: 1, cm: true, at: [0.11, 0.06, 0.1] },
    point: { tool: 'box', sized: 'box', of: 'E', view: [0.6, 0.46, 0, 0], grid: 0.04, ref: 900, x: [-0.28, 0.28], y: [-0.21, 0.21], step: 0.005, a: [0.01, 0.2, 0.005], full: 27000, cm: true, at: [0.12, 0, 0.04] },
    ball: { tool: 'box', sized: 'box', of: 'E', view: [0.6, 0.46, 0, 0], grid: 0.04, ref: 900, x: [-0.28, 0.28], y: [-0.21, 0.21], step: 0.005, a: [0.01, 0.2, 0.005], full: 27000, cm: true, at: [0.05, 0, 0.2] },
    grow: { tool: 'box', sized: '', of: 'E', view: [0.64, 0.46, 0.29, 0], grid: 0.04, ref: 100, x: [0.005, 0.58], y: [-0.21, 0.21], step: 0.005, a: [0.01, 0.2, 0.005], full: 200, cm: true, at: [0.2, 0, 0.05] },
    wire: { tool: 'loop', sized: 'loop', of: 'B', view: [0.084, 0.064, 0, 0], grid: 0.005, ref: 2e-4, x: [-0.038, 0.038], y: [-0.029, 0.029], step: 0.0005, a: [0.002, 0.05, 0.001], full: 0.04, cm: true, at: [0.022, 0.004, 0.01] },
    own: { tool: 'loop', sized: '', of: 'v', view: [3.4, 2.6, 0, 0], grid: 0.3, ref: 4, x: [-1.6, 1.6], y: [-1.2, 1.2], step: 0.05, a: [0.1, 2, 0.05], full: 4, speed: 0.5, at: [0.6, 0.3, 0.5] },
    pond: { tool: 'box', sized: 'box loop', of: 'v', view: [1.6, 1.22, 0, 0], grid: 0.1, ref: 0.25, x: [-0.78, 0.78], y: [-0.59, 0.59], step: 0.01, a: [0.02, 0.5, 0.01], full: 4, speed: 1, cm: true, at: [0, 0, 0.08] }
  };
  const UNITS = { E: { flux: 'V·m', per: 'V/m²', round: 'V', at: 'V/m' }, v: { flux: 'm³/s', per: 'per second', round: 'm²/s', at: 'm/s' }, B: { flux: 'T·m²', per: 'T/m', round: 'T·m', at: 'T' } };

  // ---------- State. `tool` is the box or the loop, or the robot on the plate. a is the side, n how many pieces a side is cut into,
  // way the robot's direction in degrees, k the six numbers of your own field, seed which pond.
  // `slopes` shows the slopes beside the first equation, `lift` keeps the fog on the plate until the robot has climbed, and `ended` says
  // that the pond's secret is out. Each tool has its own layer of paint. `mine` is the tool that the student has picked, and `reveal`
  // shows the hidden charge once the paint is dry.
  // `cover` hides what a task asks for: 'all', 'next' (as soon as the side changes from `was`), or 'sum' (what the pieces add up to)
  const start = { field: 'bowl', tool: 'loop', x: 0.11, y: 0.06, a: 0.1, n: 1, way: 20, seed: 1 }, s = { ...start, k: [0.5, 0, 0, 0, 0, 0] }, show = { arrows: true, dots: true, map: true, charge: false };
  let field = null, r = null, tiles = null, curve_ = null, cover = null, was = null, then = null, goal = null, touched = false, painting = false, paints = { box: null, loop: null }, marks = [], slopes = false, lift = false, ended = false, harder = false, solved = null, seen = true, held = null, lines = [], told = '', climbed = null, been = [], full = false, spin = Math.PI / 2, ghosts = [], act = null, mine = null, reveal = false;
  const cap = (v, a, b) => Math.min(b, Math.max(a, v)), V = () => VIEW[s.field], U = () => UNITS[V().of], robot = () => s.field === 'plate', water = () => V().of === 'v', boxed = () => s.tool === 'box';
  const hidden = () => cover === 'all' || cover === 'next' && (s.a !== was.a || s.x !== was.x || s.y !== was.y || s.tool !== was.tool), covered = () => !!cover, paint = () => paints[s.tool] || null;

  // ---------- Numbers as text
  const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹', raise = n => (n < 0 ? '⁻' : '') + [...String(Math.abs(n))].map(d => SUP[d]).join('');
  const three = v => { // three digits: 27 000, 0.216, 2×10⁻⁴
    const a = Math.abs(v); if (a < 1e-12) return '0'; if (a >= 99999 || a < 9.995e-4) { let n = Math.floor(Math.log10(a)), m = a / 10 ** n; if (m >= 9.995) { m /= 10; n++; } return (v < 0 ? '−' : '') + Number(m.toPrecision(3)) + '×10' + raise(n); }
    const t = String(Number(a.toPrecision(3))); return (v < 0 ? '−' : '') + (a >= 9999.5 ? t.replace(/(\d)(?=(\d{3})+$)/g, '$1 ') : t);
  };
  const signed = v => (v > 0 ? '+' : '') + three(v), micro = (v, u) => u[0] === 'T' && Math.abs(v) < 0.001 && v ? [v * 1e6, 'μ' + u] : V().cm && u === 'm³/s' ? [v * 1000, 'L/s'] : V().cm && u === 'm²/s' ? [v * 1e4, 'cm²/s'] : [v, u];
  const tell = (v, u, plus = true) => { const [q, w] = micro(v, u); return (plus ? signed(q) : three(q)) + ' ' + w; }, kelvin = v => { let t = v.toFixed(2); if (!+t) t = '0'; return (+t > 0 ? '+' : '') + neat(t) + ' K'; };
  const long = v => V().cm ? plain(v * 100, 2) + ' cm' : plain(v, 3) + ' m', deg = v => plain(v, 1) + '°', tidy = (v, whole) => Math.abs(v) < 3e-4 * whole ? 0 : v;
  Object.assign(unit, { per: v => tell(v, U().per), flux: v => tell(v, U().flux), round: v => tell(v, U().round), kelvin, nothing: () => 'no value here', slope: v => three(v) + ' K/m', turn: v => signed(v) + ' rad/s' });
  const T3 = v => { const t = three(v).replace('−', '-').replaceAll(' ', '\\,'), m = t.match(/^(-?[\d.]+)×10(.+)$/); return m ? `${m[1]}\\times10^{${[...m[2]].map(c => c === '⁻' ? '-' : SUP.indexOf(c)).join('')}}` : t; }, P3 = v => v < 0 ? `(${T3(v)})` : T3(v);

  // ---------- Measuring
  const fieldNow = () => s.field === 'own' ? F.own(s.k) : s.field === 'pond' ? F.pond(s.seed) : F.FIELDS[s.field];
  const measure = (x, y, a, b = a, n = 12, noise = 3e-4) => { // whatever is lost in rounding is a zero: for a wall or a side, next to what the field here could give it
    const m = boxed() ? F.box(field, [x, y, 0], [b, b, a], n) : F.loop(field, [x, y], [b], n), parts = m.walls || m.sides, least = 1e-9 * b * (boxed() ? b : 1) * Math.max(V().ref, Math.hypot(...field.at(x + b / 2, y + b / 2, 0)) || 0); let all = 0;
    for (const k in parts) { if (Math.abs(parts[k]) < least) parts[k] = 0; all += Math.abs(parts[k]); } if (Math.abs(m.net) <= noise * all || !all) m.net = 0; m.per = m.net / (m.volume || m.area); return m;
  };
  function update(quick = false) {
    if (robot()) { r = { T: F.T(s.x, s.y), dT: F.step(s.x, s.y, s.way), best: F.steepest(s.x, s.y) }; if (!been.some(b => Math.abs(b[0] - s.way) < 1)) been.push([s.way, r.dT]); if (been.length > 70) full = true; }
    else {
      r = measure(s.x, s.y, s.a); r.fine = measure(s.x, s.y, s.a / 200, s.a / 200, 12, 1e-9); r.m = field.slopes(s.x, s.y, 0); r.at = field.at(s.x, s.y, 0); r.limit = tidy(boxed() ? F.divergence(r.m) : F.curl(r.m), r.m.flat().reduce((t, v) => t + Math.abs(v), 0)); if (Math.abs(r.fine.per) < 1e-6 * V().full) r.fine.per = 0; r.smooth = F.smooth(field, [s.x, s.y], s.a, s.tool); r.edge = !field.core && !F.smooth(field, [s.x, s.y], s.a / 200, s.tool); r.jump = !field.core && !F.smooth(field, [s.x, s.y], s.a / 200, boxed() ? 'loop' : 'box');
      if (!boxed()) r.wheel = F.wheel(field, s.x, s.y, 0.36 * s.a, 48); tiles = null; if (s.n > 1) { tiles = []; for (let j = 0; j < s.n; j++) for (let i = 0; i < s.n; i++) { const b = s.a / s.n, x = s.x + (i - (s.n - 1) / 2) * b, y = s.y + (j - (s.n - 1) / 2) * b; tiles.push({ x, y, b, ...measure(x, y, s.a, b, 6) }); } }
      if (painting && !covered()) brush(); const here = [s.field, s.tool, s.x, s.y, s.seed, ...s.k].join(); if (update.here !== here) { update.here = here; curve_ = null; }
    }
    showSettings(); refresh(); clearTimeout(update.later);
    if (!quick) { if (field?.core && !unfolded && r.per) $('of-graph').open = unfolded = true; update.at = performance.now(); writeEquations(); remember(); return; }
    // While something moves, the equations follow six times a second, and the folded ones take turns with the first ones
    update.later = setTimeout(() => { update.at = performance.now(); writeEquations(); }, 170); if (performance.now() - update.at < 80) return; update.at = performance.now(); update.turn = !update.turn || !$('rest').open; writeEquations(update.turn ? 'first' : 'others');
  }
  update.at = 0;
  // How large the tool can get at its place: in the river it stays in the water, and the growing arrows begin at x = 0, with nothing
  const room = () => s.field === 'river' ? 2 * (1 - Math.abs(s.y)) : s.field === 'grow' ? 2 * s.x : Infinity;
  // Keeps the numbers inside their ranges. A reading belongs to its place, so a new size never moves the tool: then the size gives way
  function settleIn(what = 'all') { // or only 'size', 'place' or 'way'. A place from the 'address' is kept as it is
    const v = V(), on = (t, q) => Number((Math.round(t / q) * q).toFixed(5)), all = what === 'all' || what === 'address', at = what === 'address' ? t => t : on; if (v.a && (all || what === 'size')) s.a = cap(on(s.a, v.a[2]), ...v.a);
    if (what === 'size') { if (v.a) s.a = Math.max(v.a[0], Math.min(s.a, Number(room().toFixed(5)))); return; }
    if (all || what === 'way') s.way = ((s.way % 360) + 360) % 360; if (what === 'way') return;
    const { x, y } = s; s.x = cap(at(x, v.step), ...v.x); s.y = cap(at(y, v.step), ...v.y);
    if (s.field === 'river') { const most = Number((1 - s.a / 2).toFixed(5)); s.y = Math.abs(y) > most - 1e-6 ? Math.sign(y) * most : cap(s.y, -most, most); }
    if (s.field === 'grow') { const least = Number((s.a / 2).toFixed(5)); s.x = x < least + 1e-6 ? least : Math.max(s.x, least); }
  }
  let unfolded = false; const foldGraph = () => { $('of-graph').open = robot() || V().sized.includes(s.tool); unfolded = false; };
  function choose(name, more = {}) { stop(); s.field = name; const [x, y, a] = VIEW[name].at; Object.assign(s, { x, y, a: a || s.a, n: 1 }, more); s.tool = name === 'plate' ? 'robot' : more.tool || mine || VIEW[name].tool; painting = name === 'pond'; harder = false; fresh(); foldGraph(); }
  function fresh() { field = robot() ? null : fieldNow(); paints = { box: null, loop: null }; ended = false; been = []; full = false; climbed = null; ghosts = []; spin = Math.PI / 2; reveal = false; seeds = null; solved = null; map = null; geo = null; settleIn(); }

  // ---------- Paint: a grid of little squares. Each keeps what the tool read when its middle was nearest to it, and `far` is how near
  // that was. With another size, the tool starts a new coat
  const CELLS = 84; function board() { if (paint()) return paint(); const [w, h, cx, cy] = V().view, c = w / CELLS, W = Math.ceil(1.9 * w / c), H = Math.ceil(1.9 * h / c); return paints[s.tool] = { c, W, H, x0: cx - W * c / 2, y0: cy - H * c / 2, v: new Float32Array(W * H).fill(NaN), far: new Float32Array(W * H).fill(Infinity), size: s.a }; }
  function brush(x = s.x, y = s.y, per = r.cut ? NaN : r.per) {
    const p = board(), h = Math.max(s.a / 2, p.c * 0.6); if (per !== per) return; if (p.size !== s.a) { p.size = s.a; p.far.fill(Infinity); }
    for (let j = Math.max(0, Math.ceil((y - h - p.y0) / p.c - 0.5)); j < p.H && p.y0 + (j + 0.5) * p.c <= y + h; j++) for (let i = Math.max(0, Math.ceil((x - h - p.x0) / p.c - 0.5)); i < p.W && p.x0 + (i + 0.5) * p.c <= x + h; i++) { const q = Math.hypot(p.x0 + (i + 0.5) * p.c - x, p.y0 + (j + 0.5) * p.c - y), n = j * p.W + i; if (q <= p.far[n] + 1e-9) { p.far[n] = q; p.v[n] = per; } }
  }
  function stroke_(x, y) { // a quick hand leaves gaps between two places: fill them in
    if (!painting || covered() || robot()) return; const c = board().c, n = Math.min(24, Math.floor(Math.hypot(s.x - x, s.y - y) / c)); for (let j = 1; j < n; j++) { const X = x + (s.x - x) * j / n, Y = y + (s.y - y) * j / n, m = measure(X, Y, s.a, s.a, 6); if (!m.cut) brush(X, Y, m.per); }
  }
  function paintAll() { paints[s.tool] = null; const p = board(); if (still.matches) { while (row(p)); uncharge(); showSettings(); refresh(); return; } p.row = 0; begin('scan'); }
  const uncharge = () => { if (reveal) show.charge = true; reveal = false; };
  function row(p) {
    p.row ??= 0; if (p.row >= p.H) return false; const j = p.H - 1 - p.row++, y = p.y0 + (j + 0.5) * p.c, seen = geo ? [geo.x(0), geo.x(geo.w), geo.y(geo.h), geo.y(0)] : null; if (seen && (y < seen[2] - p.c || y > seen[3] + p.c)) return true;
    for (let i = 0; i < p.W; i++) { const x = p.x0 + (i + 0.5) * p.c; if (s.field === 'river' && Math.abs(y) + s.a / 2 > 1.0001 || seen && (x < seen[0] - p.c || x > seen[1] + p.c)) continue; const m = measure(x, y, s.a, s.a, 6); p.v[j * p.W + i] = m.per; p.far[j * p.W + i] = 0; } return true;
  }
  const shade = v => { const q = Math.min(1, Math.abs(v) / V().full), f = q < 0.004 ? 0 : 0.22 + 0.58 * q, c = v > 0 ? [95, 208, 184] : [239, 143, 208]; return ZERO.map((z, i) => Math.round(z + (c[i] - z) * f)); };

  // ---------- Settings on the page
  const RANGE = { x: () => V().x, y: () => V().y, a: () => V().a || [0.1, 1] }, STEP = { x: () => V().step, y: () => V().step, a: () => V().a?.[2] || 0.1 };
  function wire(key) {
    const box = $(key), bar = $(key + '-r'), times = () => key !== 'way' && V().cm ? 100 : 1, take = v => { if (key === 'way') s.way = v; else s[key] = v / times(); settleIn(key === 'way' ? 'way' : key === 'a' ? 'size' : 'place'); };
    bar.addEventListener('input', () => { stop(); take(+bar.value); touched = true; update(true); }); bar.addEventListener('change', () => update());
    box.addEventListener('focus', () => box.select()); box.addEventListener('keydown', e => { if (e.key === 'Enter') box.blur(); });
    box.addEventListener('change', () => { stop(); const v = number(box.value); if (Number.isFinite(v)) take(v); box.blur(); update(); });
  }
  const bar = (el, lo, hi, step, v, text) => { el.min = lo; el.max = hi; el.step = step; el.value = v; fill(el); el.setAttribute('aria-valuetext', text); };
  function showSettings() {
    const v = V(), q = v.cm ? 100 : 1, u = v.cm ? 'cm' : 'm', shut = hidden(), rob = robot(), round = x => Number(x.toFixed(5));
    for (const key of ['x', 'y', 'a']) { const [lo, hi] = RANGE[key](), el = $(key); if (document.activeElement !== el) el.value = neat(plain(s[key] * q, 3)); bar($(key + '-r'), round(lo * q), round(hi * q), round(STEP[key]() * q), s[key] * q, long(s[key])); put(el.nextElementSibling, u); }
    if (document.activeElement !== $('way')) $('way').value = plain(s.way, 1); bar($('way-r'), 0, 360, 1, s.way, deg(s.way));
    $('lab').classList.toggle('on-plate', rob); $('lab').classList.toggle('on-own', s.field === 'own'); if (!rob) $('lab').style.setProperty('--hue', hue()); $('lab').classList.toggle('looped', s.tool === 'loop'); for (const el of document.querySelectorAll('[data-if]')) { const w = el.dataset.if; el.hidden = !w.split(' ').some(x => x === s.field || x === s.tool || x === 'water' && water() || x === 'flow' && !rob); }
    for (const b of document.querySelectorAll('[data-field]')) b.setAttribute('aria-pressed', b.dataset.field === s.field); for (const b of document.querySelectorAll('[data-tool]')) b.setAttribute('aria-pressed', b.dataset.tool === s.tool);
    for (const b of document.querySelectorAll('[data-n]')) { b.setAttribute('aria-pressed', +b.dataset.n === s.n); b.disabled = cover === 'sum'; } for (const b of document.querySelectorAll('[data-key]')) { b.setAttribute('aria-pressed', show[b.dataset.key]); b.disabled = 'map charge'.includes(b.dataset.key) && covered() || harder; }
    $('brush').setAttribute('aria-pressed', painting); for (const id of ['brush', 'paint-all', 'shrink', 'climb', 'find']) $(id).disabled = covered(); $('paint-all').disabled ||= s.field === 'pond' && !ended; $('harder').setAttribute('aria-pressed', harder); $('harder').disabled = covered(); put($('shrink'), act === 'sweep' ? 'Stop' : 'Shrink it');
    for (const el of document.querySelectorAll('[data-k]')) if (document.activeElement !== el) el.value = neat(plain(s.k[el.dataset.k], 2));
    const w = $('walk'); if (rob) bar(w, 0, 360, 1, s.way, deg(s.way)); else bar(w, round(v.a[0] * q), round(v.a[1] * q), round(v.a[2] * q), s.a * q, long(s.a));
    put($('walk-name'), rob ? 'Direction of the robot' : 'Side of the ' + s.tool); put($('go'), act === (water() ? 'drift' : 'sweep') ? 'Stop' : cover === 'all' || cover === 'sum' || rob && cover ? 'First your prediction' : rob ? 'Turn it round' : water() ? 'Let it drift' : 'Shrink it'); $('left').setAttribute('aria-label', rob ? 'Turn a little back' : 'A little smaller'); $('right').setAttribute('aria-label', rob ? 'Turn a little further' : 'A little larger');
    put($('walk-out'), rob ? `${deg(s.way)}: ${shut ? '?' : kelvin(r.dT)}` : `${long(s.a)}: ${shut ? '?' : r.cut ? 'cut' : tell(r.per, U().per).replace('per second', '/s')}`);
    $('reads').hidden = $('of-graph').hidden = shut; $('of-graph').hidden ||= covered(); $('veil').hidden = !covered(); put($('veil-is'), cover === 'next' ? shut ? 'What does it read now? First your prediction, in the task.' : 'What will it read? First your prediction, in the task.' : cover === 'sum' ? 'What do the pieces add up to? First your prediction, in the task.' : 'What does it read? First your prediction, in the task.');
    $('equations').hidden = $('rest').hidden = $('how').hidden = covered(); if (!shut) readings(); put($('scene-note'), note()); if (s.field === 'pond') pondSays(); goalSays();
  }
  const RIM = { box: ['net flux out, all six walls', 'in a volume of', 'so <b>per volume</b>'], loop: ['circulation, once around', 'around an area of', 'so <b>per area</b>'] };
  const TIP = v => `<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.6"/>${v > 0 ? '<circle cx="8" cy="8" r="1.6" class="full"/>' : '<path d="M3.6 3.6l8.8 8.8M3.6 12.4l8.8-8.8"/>'}</svg> ${v > 0 ? 'towards you' : 'away from you'}`;
  const turnsAtHalf = () => Math.abs(r.per) > 1e-3 * V().full && Math.abs(r.wheel - r.per / 2) < 6e-3 * Math.abs(r.per);
  function readings() {
    let rows;
    if (robot()) rows = [['temperature here', plain(r.T, 1) + ' °C'], ['front minus back, 1 cm apart', kelvin(r.dT), 'e'], ['slope that way', neat(plain(Math.abs(r.dT) < 0.0015 ? 0 : r.dT * 100, r.best.gain < 0.1 ? 1 : 0)) + ' K/m'], ...climbed && act !== 'climb' ? [['the climb, all steps added up', kelvin(climbed.sum)]] : []];
    else {
      const [a, b, c] = RIM[s.tool], size = boxed() ? V().cm ? three(s.a ** 3 * 1e6) + ' cm³' : three(s.a ** 3) + ' m³' : V().cm ? three(s.a ** 2 * 1e4) + ' cm²' : three(s.a ** 2) + ' m²', sign = r.per > 0 ? 'more' : r.per < 0 ? 'less' : 'none', u = boxed() ? U().flux : U().round;
      rows = r.cut ? [[boxed() ? 'A wall runs right through the charge. Move the box a little.' : 'The rim runs right through the middle. Move the loop a little.', '']] : [[a, tell(r.net, u)], ...r.walls?.ends ? [['of it, front and back', tell(r.walls.ends, u)]] : [], [b, size], [c, tell(r.per, U().per), 'e ' + sign], ...boxed() ? [] : [['the curl’s arrow', r.per ? TIP(r.per) : 'none', r.per ? 'arrow' : '']], ...s.n > 1 && cover !== 'sum' ? [[`the ${s.n * s.n} pieces, added up`, tell(tidy(tiles.reduce((t, x) => t + x.net, 0), Math.abs(r.net) + tiles.reduce((t, x) => t + Math.abs(x.net), 0)), u)]] : !boxed() && water() ? [[turnsAtHalf() ? 'the wheel, at half of it' : Math.abs(r.wheel - r.per / 2) < 2e-3 * V().full ? 'the wheel turns' : 'the smaller wheel turns', r.wheel && Math.abs(r.wheel) > 1e-3 * V().full ? `${three(Math.abs(r.wheel))} rad/s ${r.wheel > 0 ? '↺' : '↻'}` : 'not at all']] : []];
    }
    const html = rows.map(([a, b, c = '']) => `<tr class="${c}"><th>${a}</th><td>${b}</td></tr>`).join(''); if (readings.html !== html) { readings.html = html; $('reads').firstElementChild.innerHTML = html; }
  }
  const calm = v => v.map(q => Number.isFinite(q) ? q : 0);                                                                     // the middle of the whirlpool has no value
  function note() {
    if (harder) return `Now you only have your tool. ${ended ? '' : '“Paint everything” opens once you’ve found all four.'}`;
    const name = { plate: 'A metal plate, 1.6 m by 0.9 m, that’s warmer in some places than in others. The robot’s two thermometers are 1 cm apart, but drawn much further apart.', river: 'A river, 2 m wide, seen from above. It’s fast in the middle and slow at the banks. Shown at half speed.', whirl: 'A whirlpool, seen from above: twice as far from the middle, the water is half as fast.', bowl: 'A bowl of water on a turntable. All of it turns together, once in 3.1 s.', point: 'A single charge of 1 nC. Its field falls as 1/R².', ball: `The field of 1 nC of charge, spread evenly through ${show.charge && (!covered() || cover === 'next') ? 'the dotted ball' : 'a ball that you can’t see'}. The picture is a cut through its middle.`, grow: 'All arrows point the same way, and they get longer to the right: 2 V/m more for each centimetre.', wire: 'A thick wire that carries 10 A towards you, seen from its end, with its magnetic field.', own: 'Your own flow, seen from above, at half speed. Set its six numbers.', pond: `Four things are hidden under this pond: springs, drains and stirrers.${ended ? '' : ' “Paint everything” opens once you’ve found all four.'}` }[s.field];
    if (covered()) return name; if (robot()) return !climbed ? name : act === 'climb' ? 'The robot takes the steepest way, and asks for it again at every step.' : climbed.half ? `The robot has stopped on its way up, at ${plain(r.T, 1)} °C.` : `The robot has climbed from ${plain(F.T(...climbed.path[0]), 1)} to ${plain(F.T(...climbed.path.at(-1)), 1)} °C. It’s a top: every step from here leads down. ${F.T(...climbed.path.at(-1)) < 40 ? 'It isn’t the hottest place on the plate, but the robot can’t know that.' : show.map ? 'Its way crosses every line of equal temperature at a right angle.' : ''}`;
    if (act === 'drift' && !calm(field.at(s.x, s.y, 0)).some(v => Math.abs(v) > 1e-6 * V().ref)) return boxed() ? 'The water is at rest here, so the box stays where it is.' : r.wheel ? 'The water takes the wheel nowhere from here, but it does turn it.' : 'The water is at rest here, so nothing happens to the wheel.';
    if (act === 'drift' || ghosts.length) return s.tool === 'loop' ? s.field === 'whirl' ? Math.abs(r.wheel) > 1e-3 * V().full ? 'This wheel has the middle of the whirlpool inside it, so it does turn.' : 'The wheel goes round with the water, but its orange paddle keeps pointing the same way.' : s.field === 'bowl' ? 'The wheel goes round with the water, and its orange paddle turns with it: once for each lap.' : 'The wheel drifts with the water. Watch its orange paddle.' : 'The box drifts with the water.';
    if (paint()?.v.some(v => v === v)) return field.core && boxed() === (s.field === 'point') ? `Painted. Teal: a ${s.tool} with its middle here holds the ${boxed() ? 'charge' : 'middle of the whirlpool'}. Grey: it reads zero.` : s.field === 'pond' ? `The ${s.tool} paints as you drag: teal is plus, pink is minus, and grey is zero. The ${boxed() ? 'loop' : 'box'} has its own paint.${ended ? '' : ' “Paint everything” opens once you’ve found all four.'}` : `Painted: each place has the colour of what the ${s.tool} read with its middle there. Teal is plus, pink is minus, and grey is zero.${s.field === 'ball' && show.charge ? ' The dotted circle is where the charge ends.' : ''}`;
    if (s.n > 1) return `${s.n * s.n} small ${boxed() ? 'boxes' : 'loops'} fill the large one. Every ${boxed() ? 'wall' : 'side'} between two of them counts twice, once with each sign, so it drops out.`;
    return name + (s.a > room() - 1e-9 ? s.field === 'river' ? ` The ${s.tool} touches the bank, so it can’t get any larger here.` : ' The lab begins where the field is zero, so the box can’t get any larger here.' : boxed() && s.field !== 'own' && s.field !== 'pond' ? ' The box is a real cube.' : '');
  }

  function goalSays() { // the task for your own flow, beside its six numbers
    $('goal').hidden = !goal; if (!goal) return; const now = [F.divergence(r.m), F.curl(r.m)], ok = now.every((v, i) => Math.abs(v - goal[i]) < 1e-9); $('goal').classList.toggle('done', ok);
    put($('goal'), `Your goal: divergence ${neat(String(goal[0]))}, curl ${signed(goal[1])} per second. ` + (ok ? 'You’ve got it.' : covered() ? '' : `Now: ${three(now[0])} and ${signed(now[1])}.`));
  }

  // ---------- The pond: marks, and what they're worth
  const NAMES = { source: 'spring', drain: 'drain', left: 'turns left ↺', right: 'turns right ↻' };
  function pondSays() {
    const list = field.list, good = marks.filter(m => list.some(p => p.kind === m.kind && Math.hypot(p.x - m.x, p.y - m.y) <= p.r)), found = list.filter(p => marks.some(m => p.kind === m.kind && Math.hypot(p.x - m.x, p.y - m.y) <= p.r)).length, wrong = marks.length - good.length;
    if (solved === 'open' || solved === 'checked' && found === 4 && !wrong) ended = true; $('paint-all').disabled = covered() || !ended;
    put($('pond-is'), covered() ? 'Marks: none yet.' : solved === 'open' ? 'All four are shown.' : solved === 'checked' ? `${found} of 4 found${wrong ? `, and ${wrong} mark${wrong > 1 ? 's' : ''} in a wrong place or of a wrong kind` : ''}.${found === 4 && !wrong ? ' That’s everything. Now you can press “Paint everything”.' : ''}` : marks.length ? `${marks.length} mark${marks.length > 1 ? 's' : ''} set. Press one again at the same place to take it away.` : `Drag the ${boxed() ? 'box' : 'wheel'}. Where it doesn’t read zero, press what it has found.`);
    for (const id of ['check', 'reveal', 'next-pond']) $(id).disabled = covered(); for (const b of document.querySelectorAll('[data-mark]')) b.disabled = covered() || solved === 'open';
  }
  function mark(kind) { const j = marks.findIndex(m => Math.hypot(m.x - s.x, m.y - s.y) < 0.06); if (j >= 0) { const old = marks.splice(j, 1)[0]; if (old.kind !== kind) marks.push({ kind, x: s.x, y: s.y }); } else if (marks.length < 8) marks.push({ kind, x: s.x, y: s.y }); solved = null; showSettings(); refresh(); }

  // ---------- The address of the page holds the settings
  function remember() { try { const x = {}; if (s.field !== start.field) x.field = s.field; if (!robot() && s.tool !== VIEW[s.field].tool) x.tool = s.tool; const at = VIEW[s.field].at, d = [at[0], at[1], at[2]]; ['x', 'y', 'a'].forEach((k, i) => { if (!(k === 'a' && robot()) && s[k] !== d[i]) x[k] = plain(s[k], 5); }); if (s.n > 1 && !robot()) x.n = s.n; if (robot() && s.way !== start.way) x.way = plain(s.way, 1); if (s.field === 'own') x.k = s.k.join('_'); if (s.field === 'pond' && s.seed !== 1) x.pond = s.seed; const u = new URLSearchParams(x).toString(); history.replaceState(null, '', u ? '?' + u : location.pathname); } catch { /* not allowed in some frames */ } }
  function recall() {
    const u = new URLSearchParams(location.search), has = k => u.has(k) && Number.isFinite(number(u.get(k))); if (u.has('k')) { const k = u.get('k').split('_').map(number); if (k.length === 6 && k.every(Number.isFinite)) s.k = k.map(v => cap(v, -4, 4)); } if (has('pond')) s.seed = cap(Math.round(number(u.get('pond'))), 1, 999);
    choose(Object.hasOwn(VIEW, u.get('field') || '') ? u.get('field') : start.field, ['box', 'loop'].includes(u.get('tool')) ? { tool: u.get('tool') } : {}); for (const k of ['x', 'y', 'a', 'way']) if (has(k)) s[k] = number(u.get(k)); if ([1, 2, 4].includes(+u.get('n'))) s.n = +u.get('n'); settleIn('address'); }

  // ---------- The picture. X and Y turn metres into pixels, and G is how far apart the arrows stand
  let geo = null, seeds = null, map = null; const small = document.createElement('canvas');
  function measureUp(w, h) { const [fw, fh, cx, cy] = V().view, k = Math.min(w / fw, h / fh), g = V().grid || 1; let m = 1; while (g * m * k < 33) m += 0.5; return { w, h, k, cx, cy, G: g * m, X: x => w / 2 + (x - cx) * k, Y: y => h / 2 - (y - cy) * k, x: X => cx + (X - w / 2) / k, y: Y => cy - (Y - h / 2) / k }; }
  function arrow(g, [x, y], [X, Y], color, width = 2, size = 8) { const L = Math.hypot(X - x, Y - y); if (L < 1) return; const n = Math.min(size, L * 0.62), ux = (X - x) / L, uy = (Y - y) / L, a = X - ux * n, b = Y - uy * n; stroke(g, color, width, [[x, y], [a, b]]); g.fillStyle = color; g.beginPath(); g.moveTo(X, Y); g.lineTo(a - uy * n * 0.5, b + ux * n * 0.5); g.lineTo(a + uy * n * 0.5, b - ux * n * 0.5); g.fill(); }
  const hue = () => ({ E: AMBER, B: BLUE, v: WATER })[V().of];
  const strength = () => { if (s.field !== 'own') return V().ref; const [x, y] = [geo.w / 2 / geo.k, geo.h / 2 / geo.k], most = Math.max(...[[x, y], [-x, y], [x, -y], [-x, -y]].map(p => Math.hypot(...field.at(...p, 0)))); return [4, 8, 20].find(v => most <= 1.6 * v) || 20; };   // of the arrow that is as long as the grid is wide
  function drawArrows_(g) {
    const { G, k, X, Y, x, y, w, h } = geo, c = hue(), px = 0.94 * G * k / strength(), half = s.field === 'river' ? 0.5 : 0, water_ = water() && show.dots; g.globalAlpha = water_ ? 0.5 : V().of === 'E' ? 0.72 : 0.85;
    for (let i = Math.ceil(x(0) / G) - 1; (i + half) * G < x(w); i++) for (let j = Math.ceil(y(h) / G) - 1; (j + half) * G < y(0); j++) {
      const p = [(i + half) * G, (j + half) * G]; if (s.field === 'river' && Math.abs(p[1]) >= 1 || !field.core === false && Math.hypot(...p) < 1e-9) continue; const f = field.at(p[0], p[1], 0), m = Math.hypot(f[0], f[1]); if (m * px > 1.75 * G * k) continue; const A = [X(p[0]), Y(p[1])];
      if (m * px < 1.2) { dot(g, ...A, 1.8, c); continue; } const L = Math.max(7, m * px), q = [A[0] + f[0] / m * L, A[1] - f[1] / m * L]; dot(g, ...A, 1.6, c); arrow(g, [A[0] + f[0] / m * 1.6, A[1] - f[1] / m * 1.6], q, c, 1.8, 7.5);
    }
    g.globalAlpha = 1;
  }
  function scale(g) { // how long an arrow is for how strong a field, and below it the unit of the numbers at the tool
    const { G, k, w, h } = geo, full = 0.94 * G * k, ref = strength(), nice = [1, 2, 5].flatMap(a => [-6, -5, -4, -3, -2, -1, 0, 1, 2, 3].map(n => a * 10 ** n)).sort((a, b) => a - b), v = nice.filter(a => a <= 1.25 * ref).at(-1), L = v / ref * full, text = tell(v, U().at, false), x0 = 10, m = s.a * k / 2, low = geo.X(s.x) - m < L + 150 && geo.Y(s.y) - m < 84, y0 = low ? h - 12 : 18;   // away from the tool's own numbers
    if (!hidden() && !r.cut) { const line = 'numbers in ' + micro(1e-9, boxed() ? U().flux : U().round)[1], y = show.arrows ? y0 + (low ? -21 : 21) : y0; say(g, line, x0, y, { size: 13, color: '#c3c9d4', halo: HALO }); taken.push([x0 - 4, y - 13, x0 + 128, y + 5]); } if (!show.arrows) return;
    g.font = '600 13px sans-serif'; g.fillStyle = HALO; g.beginPath(); g.roundRect(x0 - 6, y0 - 15, L + 24 + g.measureText(text).width + 8, 22, 5); g.fill(); arrow(g, [x0, y0 - 4], [x0 + L, y0 - 4], hue(), 2, 8); say(g, text, x0 + L + 9, y0, { size: 13, color: hue() }); taken.push([x0 - 6, y0 - 15, x0 + L + 26 + g.measureText(text).width, y0 + 7]);
  }
  function drawPaint(g) {
    if (!paint()) return; const { W, H, c, x0, y0, v } = paint(), { X, Y, k } = geo; small.width = W; small.height = H; const q = small.getContext('2d'), img = q.createImageData(W, H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const t = v[j * W + i]; if (t !== t) continue; const o = 4 * ((H - 1 - j) * W + i), rgb = shade(t); img.data[o] = rgb[0]; img.data[o + 1] = rgb[1]; img.data[o + 2] = rgb[2]; img.data[o + 3] = 235; }
    q.putImageData(img, 0, 0); g.imageSmoothingEnabled = false; g.drawImage(small, X(x0), Y(y0 + H * c), W * c * k, H * c * k);
  }
  // Dots drift with the water. They come in at the edges, and only a spring makes new ones and only a drain takes them (see Drifters)
  const DOTS = 240, pool = () => { const { x, y, w, h } = geo, river = s.field === 'river'; return [x(-4), x(w + 4), Math.max(y(h + 4), river ? -1 : -Infinity), Math.min(y(-4), river ? 1 : Infinity)]; };
  const flow = dt => seeds.step(field, V().speed * dt, dt);
  function drawDots(g) { seeds ||= F.Drifters(pool(), geo.w < 440 ? 150 : DOTS); for (const p of seeds.list) { if (field.core && Math.hypot(p.x, p.y) < 0.012) continue; g.globalAlpha = 0.85 * Math.min(1, 3 * p.t); dot(g, geo.X(p.x), geo.Y(p.y), 1.7, '#dfe4ec'); } g.globalAlpha = 1; }
  const ring = (g, x, y, r_, color, width = 2, dash = []) => { g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash); g.beginPath(); g.arc(x, y, r_, 0, 7); g.stroke(); g.setLineDash([]); };
  function things(g) { // what makes the field, unless a task asks for it
    const { X, Y, k, w, h } = geo, O = [X(0), Y(0)];
    if (s.field === 'river') { g.fillStyle = '#4a4334'; g.fillRect(0, 0, w, Math.max(0, Y(1))); g.fillRect(0, Y(-1), w, h); for (const y of [1, -1]) stroke(g, '#8d7d5a', 2, [[0, Y(y)], [w, Y(y)]]); if (h - Y(-1) > 14) say(g, 'bank', w - 12, y1(Y(1), true), { size: 13, color: '#cfc3a4', align: 'right' }); }
    if (s.field === 'point') { dot(g, ...O, 9, '#f4f4f4'); stroke(g, BACK, 2.4, [[O[0] - 5, O[1]], [O[0] + 5, O[1]]]); stroke(g, BACK, 2.4, [[O[0], O[1] - 5], [O[0], O[1] + 5]]); }
    if (s.field === 'ball' && show.charge && (!covered() || cover === 'next')) { ring(g, ...O, F.RB * k, '#f4f4f4', 1.6, [2, 6]); }
    if (s.field === 'wire' && s.n === 1) { dot(g, ...O, 3, '#c98b5a'); ring(g, ...O, 9, '#c98b5a', 2); } if (s.field === 'wire') { g.fillStyle = 'rgba(201,139,90,.34)'; g.beginPath(); g.arc(...O, F.RW * k, 0, 7); g.fill(); ring(g, ...O, F.RW * k, '#c98b5a', 2); }
    if (s.field === 'whirl') dot(g, ...O, 4, '#8b8f99'); if (s.field === 'bowl') dot(g, ...O, 3, '#8b8f99');
    if (s.field === 'pond' && solved === 'open') for (const p of field.list) { const c = p.s > 0 ? OUT : IN; ring(g, X(p.x), Y(p.y), p.r * k, c, 2.4); const y = Math.max(18, Y(p.y) - p.r * k - 7); say(g, NAMES[p.kind], X(p.x), y, { size: 14, weight: 800, color: c, align: 'center', halo: HALO }); taken.push([X(p.x) - 46, y - 14, X(p.x) + 46, y + 5]); }
  }
  const y1 = edge => Math.max(16, edge - 8);
  const tint = v => v > 0 ? OUT : v < 0 ? IN : '#b9bdc6';
  function wheelAt(g, x, y, R, angle, faint) { if (!faint) { dot(g, x, y, R + 3, 'rgba(25,26,29,.55)'); } for (let j = 1; j < 4; j++) if (!faint) stroke(g, '#dfe4ec', 3.4, [[x, y], [x + R * Math.cos(angle + j * TAU / 4), y - R * Math.sin(angle + j * TAU / 4)]]); stroke(g, faint ? 'rgba(255,176,122,.62)' : PADDLE, faint ? 3 : 4.6, [[x, y], [x + R * Math.cos(angle), y - R * Math.sin(angle)]]); if (!faint) dot(g, x, y, 3.6, '#f4f4f4'); }
  function curlArrow(g, x, y, R, sign) { if (!sign) return; dot(g, x, y, R + 1.5, BACK); ring(g, x, y, R, ORCHID, 2); if (sign > 0) dot(g, x, y, R * 0.36, ORCHID); else { const d = R * 0.66; stroke(g, ORCHID, 2, [[x - d, y - d], [x + d, y + d]]); stroke(g, ORCHID, 2, [[x - d, y + d], [x + d, y - d]]); } }   // its tip towards you, or its tail
  function turning(g, x, y, R, sign) { if (!sign) { ring(g, x, y, R, INK.zero, 2, [3, 5]); return; } const c = sign > 0 ? OUT : IN, a0 = -0.5, a1 = 4.2; g.strokeStyle = c; g.lineWidth = 3; g.beginPath(); for (let t = a0; t <= a1; t += 0.1) { const q = sign * t, X = x + R * Math.cos(q), Y = y - R * Math.sin(q); t === a0 ? g.moveTo(X, Y) : g.lineTo(X, Y); } g.stroke(); const q = sign * a1, X = x + R * Math.cos(q), Y = y - R * Math.sin(q), d = [-Math.sin(q) * sign, -Math.cos(q) * sign]; arrow(g, [X - d[0], Y - d[1]], [X + 9 * d[0], Y + 9 * d[1]], c, 3, 10); }
  // Writes a number at the first of its places that's free and inside the picture. If none is, at the one that covers least
  let taken = [];
  function write(g, text, spots, color, size = 14, halo = HALO) {
    g.font = `800 ${size}px ${getComputedStyle(document.body).fontFamily}`; const W = Math.ceil(g.measureText(text).width) + 6, seen = spots.map(([x, y, align]) => { const left = cap(align === 'left' ? x : align === 'right' ? x - W : x - W / 2, 4, geo.w - W - 4), top = cap(y - 14, 3, geo.h - 21), box = [left, top, left + W, top + 18], off = Math.abs(left - (align === 'left' ? x : align === 'right' ? x - W : x - W / 2)) + Math.abs(top - y + 14); return { box, bad: off + taken.reduce((t, q) => t + 40 * Math.max(0, Math.min(q[2], box[2]) - Math.max(q[0], box[0])) * Math.max(0, Math.min(q[3], box[3]) - Math.max(q[1], box[1])), 0) }; });
    const best = seen.find(q => q.bad < 7) || seen.reduce((a, b) => b.bad < a.bad ? b : a); taken.push(best.box); say(g, text, (best.box[0] + best.box[2]) / 2, best.box[1] + 14, { size, weight: 800, color, align: 'center', halo });
  }
  function drawTool(g) {
    const { X, Y, k, G } = geo, x = X(s.x), y = Y(s.y), h = s.a * k / 2, shut = hidden(), box = boxed(), m = Math.max(h, 7), px = 0.94 * G * k / strength(), parts = r.walls || r.sides, dense = s.n > 1 && !shut;
    if (tiles && !shut) for (const t of tiles) { const b = t.b * k; if (cover !== 'sum') { g.globalAlpha = 0.66; g.fillStyle = `rgb(${shade(t.per)})`; g.fillRect(X(t.x) - b / 2, Y(t.y) - b / 2, b, b); g.globalAlpha = 1; } g.strokeStyle = box ? 'rgba(233,235,240,.55)' : 'rgba(157,123,240,.8)'; g.lineWidth = 1.4; g.strokeRect(X(t.x) - b / 2, Y(t.y) - b / 2, b, b); const [q] = micro(t.net, box ? U().flux : U().round); if (b > 34) say(g, cover === 'sum' ? '?' : signed(q), X(t.x), Y(t.y) + 5, { size: b > 56 ? 14 : 13, weight: 750, align: 'center', color: cover === 'sum' ? '#b9bdc6' : tint(t.net), halo: HALO }); }
    if (box) { const d = Math.min(0.34 * m, 26); g.strokeStyle = 'rgba(233,235,240,.42)'; g.lineWidth = 1.4; g.strokeRect(x - m + d, y - m - d, 2 * m, 2 * m); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) stroke(g, 'rgba(233,235,240,.42)', 1.4, [[x + i * m, y + j * m], [x + i * m + d, y + j * m - d]]); }
    g.fillStyle = box ? 'rgba(233,235,240,.07)' : 'rgba(157,123,240,.09)'; g.fillRect(x - m, y - m, 2 * m, 2 * m); g.strokeStyle = box ? BOX : LOOP; g.lineWidth = held === 'tool' ? 4 : 3; g.strokeRect(x - m, y - m, 2 * m, 2 * m);
    if (!box) { for (const [i, j, a, b] of [[0, 1, 1, 0], [1, 0, 0, -1], [0, -1, -1, 0], [-1, 0, 0, 1]]) { const [p, q] = [x + i * m, y + j * m], e = Math.min(8, m * 0.8); g.fillStyle = LOOP; g.beginPath(); g.moveTo(p + a * e, q + b * e); g.lineTo(p - a * e * 0.5 - b * e * 0.7, q - b * e * 0.5 + a * e * 0.7); g.lineTo(p - a * e * 0.5 + b * e * 0.7, q - b * e * 0.5 - a * e * 0.7); g.fill(); }
      if (!dense) { const R = Math.max(13, Math.min(0.36 * s.a * k, 60)); if (water()) { for (const q of ghosts) wheelAt(g, X(q[0]), Y(q[1]), Math.min(R, 24), q[2], true); wheelAt(g, x, y, R, spin); if (!shut && !r.cut) { turning(g, x, y, R + 9, Math.abs(r.wheel) > 2e-3 * V().full ? Math.sign(r.wheel) : 0); curlArrow(g, x, y, cap(0.24 * R, 4.5, 9), Math.sign(r.net)); } } else if (!shut) { const R = Math.max(11, Math.min(0.5 * m, 40)); turning(g, x, y, R, Math.sign(r.net)); if (!r.cut) curlArrow(g, x, y - (s.field === 'wire' && Math.hypot(x - X(0), y - Y(0)) < 24 ? R + 1 : 0), cap(0.3 * R, 4.5, 9), Math.sign(r.net)); } } }
    else if (!dense) ring(g, x, y, 4.5, BOX, 2);
    // What goes through each wall, or along each side: an arrow on the same scale as the field's own, and the amount
    const labels = [], within = (P, i, j) => m > 34 ? [i ? [P[0] - i * 8, P[1] + (box ? 5 : 28), i > 0 ? 'right' : 'left'] : [P[0] + (box ? 0 : 34), P[1] - j * 20 + 5, 'center']] : [], aside = (P, i) => [26, 46, 66].flatMap(d => [[P[0] + i * 8, P[1] + d, i > 0 ? 'left' : 'right'], [P[0] + i * 8, P[1] - d + 8, i > 0 ? 'left' : 'right']]);
    if (!shut && !r.cut) for (const [name, i, j] of [['right', 1, 0], ['left', -1, 0], ['top', 0, -1], ['bottom', 0, 1]]) {
      const v = tidy(parts[name], Object.values(parts).reduce((a, b) => a + Math.abs(b), 0)), mean = Math.abs(v) / (box ? s.a * s.a : s.a) * px, L = v ? Math.max(9, Math.min(mean, 74)) : 0, c = tint(v), P = [x + i * m, y + j * m], sign = Math.sign(v), [q] = micro(v, box ? U().flux : U().round);
      if (L && box) arrow(g, [P[0] - i * (sign > 0 ? 0 : -L), P[1] - j * (sign > 0 ? 0 : -L)], [P[0] + i * (sign > 0 ? L : 0), P[1] + j * (sign > 0 ? L : 0)], c, 4, 12);
      if (L && !box) { const d = [j * sign, -i * sign], out = [P[0] + i * 11, P[1] + j * 11]; arrow(g, [out[0] - d[0] * L / 2, out[1] - d[1] * L / 2], [out[0] + d[0] * L / 2, out[1] + d[1] * L / 2], c, 4, 12); }   // anticlockwise: to the right along the bottom, up on the right
      labels[j ? 'unshift' : 'push']([signed(q), v ? c : INK.zero, box ? i ? [...L >= 30 ? [[P[0] + i * L / 2, P[1] - 10, 'center'], [P[0] + i * L / 2, P[1] + 22, 'center']] : [], [P[0] + i * (L + 8), P[1] + 5, i > 0 ? 'left' : 'right'], ...within(P, i, j), ...aside(P, i)] : [[P[0], P[1] + j * (L + 14) + 5, 'center'], [P[0] + 10, P[1] + j * (L / 2 + 6) + 5, 'left'], [P[0] - 10, P[1] + j * (L / 2 + 6) + 5, 'right'], ...within(P, i, j)] : i ? [[P[0] + i * 22, P[1] + 5, i > 0 ? 'left' : 'right'], ...within(P, i, j), ...aside(P, i)] : [[P[0], P[1] + j * 28 + 5, 'center'], [P[0] + 40, P[1] + j * 28 + 5, 'left'], [P[0] - 40, P[1] + j * 28 + 5, 'right'], ...within(P, i, j)]]);
    }
    if (!shut && !r.cut && r.walls?.ends) { const d = box ? Math.min(0.34 * m, 26) : 0; labels.push(['front and back ' + signed(r.walls.ends), tint(r.walls.ends), [[x + m + 6, y + m + 18, 'left'], [x - m - 6, y + m + 18, 'right'], [x + m + d + 6, y - m - d + 6, 'left'], [x - m - 6, y - m - 8, 'right'], [x, y + m + 62, 'center'], [x, y - m - d - 60, 'center'], [x, y + m + 92, 'center'], [x, y - m - d - 90, 'center']]]); }
    for (const [text, c, spots] of labels) write(g, text, spots, c);
    if (!touched) write(g, 'Drag me', [...m > 44 ? [[x, y + 32, 'center'], [x, y - 22, 'center']] : [], [x, y - m - 46, 'center'], [x, y + m + 58, 'center'], [x, y + m + 84, 'center'], [x, y - m - 72, 'center'], [x + m + 20, y - m - 40, 'left'], [x - m - 20, y - m - 40, 'right'], [x + m + 20, y + m + 50, 'left'], [x - m - 20, y + m + 50, 'right']], BACK, 16, '#ffd27a');
  }
  function drawMarks(g) { for (const m of marks) { const x = geo.X(m.x), y = geo.Y(m.y), c = m.kind === 'source' || m.kind === 'left' ? OUT : IN, ok = solved && field.list.some(p => p.kind === m.kind && Math.hypot(p.x - m.x, p.y - m.y) <= p.r); dot(g, x, y, 12, BACK); ring(g, x, y, 12, c, 2.4); say(g, { source: '+', drain: '−', left: '↺', right: '↻' }[m.kind], x, y + 6, { size: 18, weight: 800, align: 'center', color: c }); if (solved) say(g, ok ? '✓' : '✗', x + 15, y - 8, { size: 18, weight: 800, color: ok ? '#4fd1a5' : INK.zero, halo: HALO }); } }

  // The plate, with its temperature from dark to light, and lines of equal temperature every 2 K
  function plateMap() { const P = F.PLATE, W = 400, H = 225, c = document.createElement('canvas'); c.width = W; c.height = H; const q = c.getContext('2d'), img = q.createImageData(W, H), t = new Float32Array(W * H); for (let j = 0, i = 0; j < H; j++) for (let k = 0; k < W; k++, i++) t[i] = F.T(((k + 0.5) / W - 0.5) * P.w, (0.5 - (j + 0.5) / H) * P.h);
    for (let j = 0, i = 0; j < H; j++) for (let k = 0; k < W; k++, i++) { const f = cap((t[i] - 20) / 24, 0, 1), rgb = [40, 34, 36].map((a, n) => a + ([214, 163, 138][n] - a) * f); img.data.set([...rgb, 255], 4 * i); } q.putImageData(img, 0, 0); return c; }
  function contours(g) { const { X, Y } = geo, P = F.PLATE, n = 64, m = 36, dx = P.w / n, dy = P.h / m, at = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) at.push(F.T(-P.w / 2 + i * dx, -P.h / 2 + j * dy)); g.strokeStyle = 'rgba(244,244,244,.5)'; g.lineWidth = 1.3; g.beginPath();
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const q = [at[j * (n + 1) + i], at[j * (n + 1) + i + 1], at[(j + 1) * (n + 1) + i + 1], at[(j + 1) * (n + 1) + i]], lo = Math.min(...q), hi = Math.max(...q), corner = [[0, 0], [1, 0], [1, 1], [0, 1]]; for (let L = 2 * Math.ceil(lo / 2); L <= hi; L += 2) { const pts = []; for (let e = 0; e < 4; e++) { const [a, b] = [q[e], q[(e + 1) % 4]]; if (a < L !== b < L) { const f = (L - a) / (b - a), [c, d] = [corner[e], corner[(e + 1) % 4]]; pts.push([X(-P.w / 2 + (i + c[0] + f * (d[0] - c[0])) * dx), Y(-P.h / 2 + (j + c[1] + f * (d[1] - c[1])) * dy)]); } } for (let e = 0; e + 1 < pts.length; e += 2) { g.moveTo(...pts[e]); g.lineTo(...pts[e + 1]); } } } g.stroke();
    let last = 45; for (let d = 0; d < 0.62; d += 0.002) { const x = 0.2 + 0.4 * d, y = 0.2 - d, t = F.T(x, y); for (const L of [40, 36, 32, 28, 24]) if (last > L && t <= L && Math.abs(X(x) - X(s.x) - 50) + 1.6 * Math.abs(Y(y) - Y(s.y) + 24 * Math.sin(s.way * RAD)) > 66) say(g, L + ' °C', X(x), Y(y) + 5, { size: 13, weight: 700, align: 'center', color: '#f4f4f4', halo: HALO }); last = t; } }
  function drawPlate(g) {
    const { X, Y, w, h } = geo, P = F.PLATE, L = X(-P.w / 2), T_ = Y(P.h / 2), W = X(P.w / 2) - L, H = Y(-P.h / 2) - T_, on = show.map && !covered();
    if (on) { map ||= plateMap(); g.imageSmoothingEnabled = true; g.drawImage(map, L, T_, W, H); contours(g); } else { g.fillStyle = '#3a3d45'; g.fillRect(L, T_, W, H); say(g, 'fog', X(-0.74), Y(0.36), { size: 14, color: '#b9bdc6' }); } g.strokeStyle = '#8b8f99'; g.lineWidth = 2; g.strokeRect(L, T_, W, H);
    if (climbed) { stroke(g, '#f4f4f4', 3, climbed.path.slice(0, climbed.shown ?? 1e9).map(p => [X(p[0]), Y(p[1])]), [6, 5]); dot(g, X(climbed.path[0][0]), Y(climbed.path[0][1]), 5, '#f4f4f4'); }
    const x = X(s.x), y = Y(s.y), a = s.way * RAD, R = 30, tip = [x + R * Math.cos(a), y - R * Math.sin(a)], end = [x - R * Math.cos(a), y + R * Math.sin(a)], G = F.grad(s.x, s.y), size = Math.hypot(...G), known = !covered() && r.found; geo.tip = tip; let grade = null;
    if (known && size > 1) { const len = size * 1.5, u = [G[0] / size, -G[1] / size]; g.save(); g.shadowColor = '#101114'; g.shadowBlur = 6; arrow(g, [x + u[0] * 13, y + u[1] * 13], [x + u[0] * (13 + len), y + u[1] * (13 + len)], '#fff', 4.5, 15); g.restore(); grade = [`∇T = ${three(size)} K/m`, x + u[0] * (len + 22), y + u[1] * (len + 26) + 4, u[0] < -0.3 ? 'right' : u[0] > 0.3 ? 'left' : 'center']; }
    stroke(g, BACK, 9, [end, tip]); stroke(g, '#dfe4ec', 5, [end, tip]); dot(g, x, y, 13, BACK); dot(g, x, y, 11, '#7f8794'); dot(g, ...end, 6.5, BACK); dot(g, ...end, 5, '#dfe4ec'); dot(g, ...tip, 9, BACK); dot(g, ...tip, 7.5, PADDLE);
    const spots = (x, y, align) => [[x, y, align], ...[24, 44, 64].flatMap(d => [[x, y + d, align], [x, y - d, align]])];
    if (!hidden()) write(g, kelvin(r.dT), spots(tip[0] + (Math.cos(a) < -0.2 ? -14 : 14), tip[1] + 5 + (Math.abs(Math.cos(a)) < 0.4 ? Math.sin(a) > 0 ? -16 : 18 : 0), Math.cos(a) < -0.2 ? 'right' : 'left'), PADDLE, 15);
    if (grade) write(g, grade[0], spots(...grade.slice(1)), '#f4f4f4', 15);
    if (!touched) write(g, 'Turn me', [[tip[0], tip[1] - 26, 'center'], [tip[0], tip[1] - 50, 'center'], [tip[0], tip[1] + 46, 'center']], BACK, 16, '#ffd27a');
    stroke(g, '#b9bdc6', 2, [[14, h - 40], [14, h - 14], [40, h - 14]]); arrow(g, [14, h - 40], [14, h - 46], '#b9bdc6', 2, 7); arrow(g, [38, h - 14], [47, h - 14], '#b9bdc6', 2, 7); say(g, '{x}', 51, h - 9, { size: 14, color: '#b9bdc6' }); say(g, '{y}', 21, h - 38, { size: 14, color: '#b9bdc6' });
  }
  function drawScene() {
    taken = [];
    const c = sheet('scene'); if (!c) return; const { g, w, h } = c; if (!geo || geo.w !== w || geo.h !== h) { geo = measureUp(w, h); seeds = null; }
    if (robot()) return drawPlate(g);
    drawPaint(g); if (s.field !== 'river') things(g); if (water() && show.dots) drawDots(g); if (show.arrows) drawArrows_(g); if (s.field === 'river') things(g); scale(g); drawMarks(g);
    if (s.field === 'wire' && s.n === 1) { const x = geo.X(0), y = geo.Y(-0.0125) + 8; say(g, '10 A, towards you', x, y, { size: 14, color: '#dcaa82', align: 'center', halo: HALO }); taken.push([x - 62, y - 14, x + 62, y + 5]); }
    drawTool(g); if (s.field === 'point') things(g);
  }

  // ---------- The graph: the reading against the side of the box, or against the robot's direction
  const nice = v => { const p = 10 ** Math.floor(Math.log10(v)), q = v / p; return (q <= 1 ? 1 : q <= 2 ? 2 : q <= 5 ? 5 : 10) * p; };
  let gx = null;
  function drawGraph() {
    const c = sheet('graph'); if (!c || $('of-graph').hidden) return; const { g, w, h } = c, L = 58, R = w - 12, T0 = 12, B = h - 30, tag = { size: 13, weight: 500, color: INK.soft };
    if (robot()) {
      const top = nice(Math.max(0.02, r.best.gain)), X = a => L + (R - L) * a / 360, Y = v => (T0 + B) / 2 - (B - T0) / 2 * v / top; gx = [L, R, 0, 360];
      for (const v of [-top, 0, top]) { stroke(g, v ? INK.rule : INK.zero, v ? 1 : 1.5, [[L, Y(v)], [R, Y(v)]]); say(g, kelvin(v), L - 7, Y(v) + 5, { ...tag, color: v ? INK.soft : INK.zero, align: 'right' }); } for (const a of [0, 90, 180, 270, 360]) { stroke(g, INK.rule, 1, [[X(a), T0], [X(a), B]]); say(g, a + '°', X(a), B + 18, { ...tag, align: a === 360 ? 'right' : 'center' }); }
      if (full) stroke(g, 'rgba(255,176,122,.6)', 2, Array.from({ length: 121 }, (_, j) => [X(3 * j), Y(F.step(s.x, s.y, 3 * j))])); else for (const b of been) dot(g, X(b[0]), Y(b[1]), 2.6, 'rgba(255,176,122,.75)'); dot(g, X(s.way), Y(r.dT), 8, BACK); dot(g, X(s.way), Y(r.dT), 6, PADDLE); return;
    }
    const [lo, hi] = V().a; if (!curve_) { curve_ = []; for (let j = 0; j <= 34; j++) { const a = lo + (hi - lo) * j / 34, most = s.field === 'river' ? 2 * (1 - Math.abs(s.y)) : hi; if (a > most + 1e-9) break; const m = measure(s.x, s.y, a, a, 6); if (!m.cut) curve_.push([a, m.per]); } }
    const core = field.core && Math.max(Math.abs(s.x), Math.abs(s.y)) < lo / 2, list = curve_.filter(p => !core || p[0] > 0.3 * hi).map(p => p[1]).concat(core ? [] : [r.limit], [0]), up = Math.max(...list), dn = Math.min(...list), big = nice(Math.max(up, -dn, V().full / 20)), X = a => L + (R - L) * a / hi, a_ = dn < -2e-3 * big ? -big : 0, b_ = up > 2e-3 * big || !a_ ? big : 0, Y = v => B - (B - T0) * (v - a_) / (b_ - a_); gx = [L, R, 0, hi];
    for (const v of [a_, (a_ + b_) / 2, b_]) { stroke(g, v ? INK.rule : INK.zero, v ? 1 : 1.5, [[L, Y(v)], [R, Y(v)]]); say(g, three(v), L - 7, Y(v) + 5, { ...tag, color: v ? INK.soft : INK.zero, align: 'right' }); }
    for (let j = 0; j <= 4; j++) { const a = hi * j / 4; say(g, plain(a * (V().cm ? 100 : 1), 2) + (j === 4 ? V().cm ? ' cm' : ' m' : ''), X(a), B + 18, { ...tag, align: j === 4 ? 'right' : 'center' }); }
    g.save(); g.beginPath(); g.rect(L, T0 - 8, R - L, B - T0 + 16); g.clip(); if (!core && !r.edge) stroke(g, '#f4f4f4', 1.6, [[L, Y(r.limit)], [R, Y(r.limit)]], [5, 5]); stroke(g, r.per < 0 || !r.per && r.limit < 0 ? IN : OUT, 2.6, curve_.map(p => [X(p[0]), Y(p[1])])); g.restore();
    if (!core && !r.edge) { // the dashed line's name, where the curve leaves room for it
      const y = Y(r.limit), W = 124, pts = curve_.map(p => [X(p[0]), Y(p[1])]).concat([[X(s.a), Y(r.per)]]), spots = [[R - W, y - 6], [R - W, y + 16], [L + 4, y - 6], [L + 4, y + 16]].filter(q => q[1] > T0 + 4 && q[1] < B + 2), hit = ([x, q]) => pts.filter(p => p[0] > x - 8 && p[0] < x + W + 6 && p[1] > q - 17 && p[1] < q + 6).length, best = spots.sort((a, b) => hit(a) - hit(b))[0];
      if (best) say(g, 'at the point itself', best[0] + (best[0] > L + 9 ? W : 0), best[1], { ...tag, color: '#dfe4ec', align: best[0] > L + 9 ? 'right' : 'left', halo: HALO });
    }
    if (!r.cut && (r.per > b_ * 1.02 || r.per < a_ * 1.02)) { const up_ = r.per > 0, y = up_ ? T0 - 2 : B + 2, x = X(s.a), c = up_ ? OUT : IN; arrow(g, [x, y + (up_ ? 24 : -24)], [x, y], c, 3, 11); say(g, `${tell(r.per, U().per)}, off the scale`, x + 12, y + (up_ ? 18 : -8), { size: 13, weight: 700, color: c, halo: HALO }); }
    else if (!r.cut) { const y = cap(Y(r.per), T0, B); dot(g, X(s.a), y, 8, BACK); dot(g, X(s.a), y, 6, r.per > 0 ? OUT : r.per < 0 ? IN : '#b9bdc6'); }
  }

  // ---------- The equations
  function equations() {
    const list = [], add = (name, num, lines_, main, star) => list.push({ name, num, star, line: main, tag: '', lines: lines_, main });
    if (robot()) {
      const G = F.grad(s.x, s.y).map((v, _, all) => Math.hypot(...all) < 0.05 ? 0 : v), size = Math.hypot(...G), th = Math.acos(cap(Math.cos(s.way * RAD - Math.atan2(G[1], G[0])), -1, 1)) / RAD, value = size * Math.cos(th * RAD) * F.STEP;
      add('One small step', '10.5', [{ tex: ['dT=\\nabla T\\cdot d\\mathbf{l}=|\\nabla T|\\,dl\\,\\cos\\theta', `=${T3(size)}\\cdot0.01\\cdot\\cos${plain(th, 1)}^\\circ`], value, unit: 'kelvin', scale: Math.max(size * F.STEP, 0.01), how: 'the front thermometer minus the back one', read: () => r.dT }], true, true);
      add('The gradient', '10.5', [{ tex: ['\\nabla T=\\hat{\\mathbf{x}}\\,\\frac{\\partial T}{\\partial x}+\\hat{\\mathbf{y}}\\,\\frac{\\partial T}{\\partial y}', `=\\hat{\\mathbf{x}}\\,${P3(G[0])}+\\hat{\\mathbf{y}}\\,${P3(G[1])}`, `|\\nabla T|=\\sqrt{${P3(G[0])}^2+${P3(G[1])}^2}`], value: size, unit: 'slope', scale: Math.max(size, 6), how: 'the best of all directions, found by trying', read: () => r.best.gain < 5e-4 ? 0 : r.best.gain * 100 }], true);
      if (climbed && act !== 'climb') { const ends = [climbed.path[0], climbed.path.at(-1)].map(p => F.T(...p)), n = [2, 3, 4].find(n => { const [a, b] = ends.map(v => +v.toFixed(n)); return (b - a).toFixed(2) === (ends[1] - ends[0]).toFixed(2); }) || 4, [a, b] = ends.map(v => +v.toFixed(n)); add('A long walk: only its ends count', '10.6', [{ tex: ['\\int_{P_1}^{P_2}\\nabla T\\cdot d\\mathbf{l}=T_2-T_1', `=${b.toFixed(n)}-${a.toFixed(n)}`], value: b - a, unit: 'kelvin', how: `all ${climbed.path.length - 1} steps of the climb, added up`, read: () => climbed.sum }], true); }
      return list;
    }
    const y = `\\mathbf{${V().of}}`, c = V().of, m = r.m, bx = boxed(), inside = F.inside(field, s.tool, [s.x, s.y], s.a), size = bx ? s.a ** 3 : s.a ** 2, deep = slopes || s.field === 'own', lump = field.core && inside ? ' The source sits in one point, so it’s counted by itself.' : '', tiny = `a ${bx ? 'box' : 'loop'} with 1/200 of the side, at the same place`, edge = r.edge ? { wait: 'right at an edge' } : null, core = middle(), scale = Math.max(Math.abs(r.limit), 0.05 * V().full), end = v => tidy(v, 1e3 * scale) || 0, limit = () => core && r.per ? { wait: 'no end to it' } : edge || r.fine.per;
    const d = (a, b) => `\\frac{\\partial ${c}_${a}}{\\partial ${b}}`, whole = Object.values(r.walls || r.sides).reduce((t, v) => t + Math.abs(v), 0), flat = c === 'v' || s.field === 'wire' ? 'z' : '';
    if (bx) {
      if (!r.cut) add('Divergence: out of a tiny box', '11.1', [{ tex: [`\\nabla\\cdot${y}=\\lim_{\\Delta\\mathcal{V}\\to0}\\frac{1}{\\Delta\\mathcal{V}}\\oint_S${y}\\cdot d\\mathbf{s}`, `\\quad\\text{your box: }\\frac{${T3(r.net)}}{${T3(size)}}`], value: r.per, unit: 'per', scale, how: tiny, read: limit }], true, true);
      add('Three slopes, added up', '11.2', [{ tex: [`\\nabla\\cdot${y}=${d('x', 'x')}+${d('y', 'y')}+${d('z', 'z')}`, core ? '' : `=${P3(m[0][0])}+${P3(m[1][1])}+${P3(m[2][2])}`].filter(Boolean), value: core ? 0 : r.limit, unit: core ? 'nothing' : 'per', scale, how: core ? 'the field has no slopes at this one point' : r.jump ? tiny + (bx ? '. Right at an edge, a slope can have two values, but the sum has only one' : '. Right at an edge, a slope can have two values, but the difference has only one') : tiny, read: core ? () => ({ wait: 'no value here' }) : limit }], deep);
      add('All the sources inside', '11.4', [{ tex: [`\\int_{\\mathcal{V}}\\nabla\\cdot${y}\\,d\\mathcal{V}=\\oint_S${y}\\cdot d\\mathbf{s}`], value: inside, unit: 'flux', scale: Math.max(Math.abs(inside), 0.2 * whole), how: 'the six walls of your box, added up.' + lump, read: () => r.cut ? { wait: 'cut' } : r.net }]);
      if ((s.field === 'ball' || s.field === 'point') && !core) { const R = Math.hypot(s.x, s.y), inn = s.field === 'ball' && R < F.RB, E = Math.hypot(...r.at); if (R > 1e-6) add('A field that points along R', '11.3', [{ tex: ['\\nabla\\cdot(\\hat{\\mathbf{R}}E_R)=\\frac{1}{R^2}\\frac{\\partial(R^2E_R)}{\\partial R}', inn ? `=\\frac{3E_R}{R}=\\frac{3\\cdot${T3(E)}}{${T3(R)}}` : `\\text{here }R^2E_R=${T3(R * R * E)}\\text{ at every }R`], value: inn ? 3 * E / R : 0, unit: 'per', scale, how: tiny, read: limit }]); }
    } else {
      if (!r.cut) add('Curl: once around a tiny loop', '12.1', [{ tex: [`\\nabla\\times${y}=\\lim_{\\Delta s\\to0}\\frac{1}{\\Delta s}\\Big[\\hat{\\mathbf{n}}\\oint_C${y}\\cdot d\\mathbf{l}\\Big]_{\\max}`, `\\quad\\text{its part towards you: }\\frac{${T3(r.net)}}{${T3(size)}}`], value: r.per, unit: 'per', scale, how: tiny, read: limit }], true, true);
      add('Two slopes, one minus the other', '12.2', [{ tex: [`(\\nabla\\times${y})_z=${d('y', 'x')}-${d('x', 'y')}`, core ? '' : `=${P3(m[1][0])}-${P3(m[0][1])}`].filter(Boolean), value: core ? 0 : r.limit, unit: core ? 'nothing' : 'per', scale, how: core ? 'the field has no slopes at this one point' : r.jump ? tiny + (bx ? '. Right at an edge, a slope can have two values, but the sum has only one' : '. Right at an edge, a slope can have two values, but the difference has only one') : tiny, read: core ? () => ({ wait: 'no value here' }) : limit }], deep);
      add('All the curl through the loop', '12.3', [{ tex: [`\\int_S(\\nabla\\times${y})\\cdot d\\mathbf{s}=\\oint_C${y}\\cdot d\\mathbf{l}`], value: inside, unit: 'round', scale: Math.max(Math.abs(inside), 0.2 * whole), how: 'the four sides of your loop, added up.' + lump.replace('source', 'swirl'), read: () => r.cut ? { wait: 'cut' } : r.net }]);
      if (water()) add('How fast the wheel turns', '', [{ tex: [`\\omega=\\tfrac12(\\nabla\\times${y})_z`, core ? '' : `=\\tfrac12\\cdot${P3(r.limit)}`].filter(Boolean), value: core ? 0 : r.limit / 2, unit: core ? 'nothing' : 'turn', scale: scale / 2, how: 'the wheel in the picture', read: () => core ? { wait: 'depends on its size' } : r.smooth || Math.abs(r.wheel - r.limit / 2) < 1e-3 * scale ? tidy(r.wheel, 5 * scale) : { wait: 'it covers an edge' } }]);
    }
    return list;
  }
  const middle = () => !!field?.core && !s.x && !s.y;                                                                           // right on the one point that has it all
  const written = { first: [], others: [] };
  function writeEquations(part) {
    const every = equations(), open = $('rest').open, more = every.filter(e => !e.main); if (part !== 'others') compare(written.first = listEquations($('equations'), every.filter(e => e.main), true), r, true, 1); if (part !== 'first') { written.others = open ? listEquations($('others'), more, true) : []; compare(written.others, r, true, 1); } lines = [...written.first, ...written.others]; $('rest').hidden = covered() || !more.length;
    const settled = !robot() && !r.edge && Math.abs(r.per - r.fine.per) <= 0.002 * Math.max(Math.abs(r.fine.per), 0.05 * V().full), holds = !robot() && field.core && !!r.per;
    const html = covered() ? '<b>First your prediction.</b> Then the equations appear here, with your numbers.' : robot() ? `<b>${deg(s.way)} from x.</b> The dark boxes are what the thermometers say.` : r.cut ? '<b>Move it a little.</b> Right now it cuts through the one point where the field has no value.' : holds ? middle() ? `<b>All of it sits in one point.</b> The smaller your ${s.tool} around it, the larger the number. It never settles.` : `<b>Your ${s.tool} holds the ${boxed() ? 'charge' : 'middle of the whirlpool'}, but beside its own middle.</b> Shrink it: the number grows until the ${boxed() ? 'charge' : 'whirlpool’s middle'} slips out, and then it’s zero.` : settled ? `<b>Your ${s.tool} is small enough:</b> an even smaller one reads the same.` : r.edge ? `<b>Right at an edge.</b> The slopes are different on its two sides, so there’s no single number.` : `<b>Not settled yet.</b> Your ${s.tool} covers places that differ. Shrink it, and its number moves to the tiny one’s.`; if (told !== html) { told = html; $('verdict').innerHTML = html; }
  }

  // ---------- The frames
  let raf = 0, last = 0, stale = true, going = 0; const moves = () => seen && (!!act || !still.matches && !robot() && water());
  const frame = now => {
    raf = 0; const dt = Math.min(50, Math.max(0, now - last)) / 1000; last = now;
    if (act === 'sweep') { if (robot()) { const a = s.way + 90 * dt; going += 90 * dt; s.way = a % 360; if (going >= 360) { full = true; s.way = Math.round(s.way) % 360; stop(); } else update(true); } else { const [lo, hi, st] = V().a, a = s.a * Math.exp(-dt * 0.9 * Math.log(hi / lo) / 2.4); if (a <= lo * 1.001) { s.a = lo; stop(); } else { s.a = a; update(true); } } }
    if (act === 'scan') { const until = performance.now() + 8; for (let q = 0; q < 2 || q < 4 && performance.now() < until; q++) if (!row(board())) { stop(); break; } }
    if (act === 'find') { const d = ((r.best.angle - s.way + 540) % 360) - 180, m = 150 * dt; if (Math.abs(d) <= m) { s.way = r.best.angle; stop(); r.found = true; found_ = [s.x, s.y]; refresh(); } else { s.way = (s.way + Math.sign(d) * m + 360) % 360; update(true); } }
    if (act === 'climb') { climbed.shown = Math.min(climbed.path.length, climbed.shown + 14 * dt); const p = climbed.path[Math.floor(climbed.shown) - 1] || climbed.path[0]; [s.x, s.y] = p; s.way = F.steepest(...p).angle; been = []; if (climbed.shown >= climbed.path.length) { climbed.shown = undefined; if (lift) show.map = true; lift = false; stop(); } else update(true); }
    if (act === 'drift') drift(dt);
    if (!robot() && !act?.startsWith('drift') && s.tool === 'loop' && water() && !hidden() && !still.matches) spin += r.wheel * V().speed * dt;
    if (!robot() && water() && geo && seeds && !still.matches) flow(dt); if (stale || moves()) { const all = stale; stale = false; drawScene(); if (all) drawGraph(); } if (moves() && !raf) raf = requestAnimationFrame(frame);
  };
  let found_ = null, lap = 0, idle = 0; const refresh = () => { stale = true; if (robot() && r) r.found = !!found_ && found_[0] === s.x && found_[1] === s.y || !!climbed; if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  function drift(dt) { // the tool goes with the water, and the wheel turns as the water turns it. It stops after one lap, or at the edge of the picture. Close to the middle of the whirlpool, a lap is slowed down to 2.5 s
    const a = calm(field.at(s.x, s.y, 0)), w = s.field === 'bowl' ? 2 : field.turn && (s.x || s.y) ? field.turn(s.x * s.x + s.y * s.y) : 0, round = s.field === 'whirl' || s.field === 'bowl', q = Math.min(V().speed * dt, w ? TAU / 2.5 * dt / w : Infinity);
    if (!(Math.hypot(...a) > 1e-6 * V().ref)) { spin += r.wheel * q || 0; if ((idle += dt) > 5) stop(); else update(true); return; }
    if (round) { const c = Math.cos(w * q), d = Math.sin(w * q); [s.x, s.y] = [s.x * c - s.y * d, s.x * d + s.y * c]; lap += w * q; } else { const b = field.at(s.x + a[0] * q / 2, s.y + a[1] * q / 2, 0); s.x += b[0] * q; s.y += b[1] * q; lap += Math.hypot(b[0], b[1]) * q / geo.G / 3; } spin += r.wheel * q || 0;
    if (Math.floor(lap / (TAU / 8)) >= ghosts.length) ghosts.push([s.x, s.y, spin]); const [x, y] = [V().x, V().y], out = s.x < x[0] || s.x > x[1] || s.y < y[0] || s.y > y[1]; if (round && lap >= TAU || !round && lap > 40 || out) { stop(); return; } update(true);
  }
  const after = what => what === 'drift' ? 'place' : what === 'sweep' && !robot() ? 'size' : 'way';                                 // what has changed, and has to stay in its range
  function begin(what) { stop(); act = what; touched = true; if (still.matches) return rush(); showSettings(); refresh(); }
  function rush() { // without motion: straight to where it ends
    const what = act; act = null; if (what === 'sweep') { if (robot()) full = true; else s.a = V().a[0]; } if (what === 'find') { s.way = r.best.angle; found_ = [s.x, s.y]; } if (what === 'climb') { if (lift) show.map = true; lift = false; climbed.shown = undefined; [s.x, s.y] = climbed.path.at(-1); }
    if (what === 'drift') { act = 'drift'; for (let j = 0; j < 4000 && act; j++) drift(0.01); act = null; } settleIn(after(what)); update();
  }
  function stop() { if (!act) return; if (climbed && climbed.shown < climbed.path.length - 0.5) { climbed.path = climbed.path.slice(0, Math.max(1, Math.floor(climbed.shown))); climbed.sum = F.T(...climbed.path.at(-1)) - F.T(...climbed.path[0]); climbed.half = true; } const what = act; act = null; if (climbed) climbed.shown = undefined; if (what === 'scan') uncharge(); settleIn(after(what)); update(); }
  const uphill = () => { stop(); const at = [s.x, s.y]; climbed = F.climb(...at); climbed.shown = 1; found_ = null; begin('climb'); };
  function drifting() { // from the edge where the water leaves, the next round starts at the other one
    if (act === 'drift') return stop(); stop(); ghosts = []; lap = idle = 0; const leaves = k => { const v = calm(field.at(s.x, s.y, 0))['xy'.indexOf(k)], [lo, hi] = V()[k]; return v > 0 && s[k] > hi - 1e-9 ? lo : v < 0 && s[k] < lo + 1e-9 ? hi : null; };
    for (const k of ['x', 'y']) { const to = leaves(k); if (to !== null) { s[k] = to; if (leaves(k) !== null) [s.x, s.y] = V().at; } } settleIn('place'); begin('drift');
  }
  const sweep = () => { if (act === 'sweep') return stop(); going = 0; if (!robot() && s.a <= V().a[0] * 1.001) { s.a = V().a[1]; settleIn('size'); } begin('sweep'); };

  // ---------- Events
  const changed = () => { ghosts = []; climbed = null; been = robot() ? [] : been; full = false; };
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.field) { Object.assign(show, { arrows: true, dots: true, map: true, charge: false }); cover = null; goal = null; marks = []; slopes = lift = false; choose(d.field); update(); }
    if (d.tool) { stop(); s.tool = mine = d.tool; ghosts = []; foldGraph(); update(); }
    if (d.n) { stop(); s.n = +d.n; ghosts = []; update(); }
    if (d.key) { show[d.key] = !show[d.key]; showSettings(); refresh(); }
    if (d.mark) mark(d.mark);
  });
  const uncover = () => { if (!cover) return; cover = null; const next = then; then = null; update(); ({ paint: () => { reveal = s.field === 'ball'; paintAll(); }, shrink: () => act === 'sweep' || sweep(), drift: () => act === 'drift' || drifting(), find: () => begin('find'), map: () => { full = true; found_ = [s.x, s.y]; update(); } })[next]?.(); };
  $('brush').addEventListener('click', () => { painting = !painting; if (painting) brush(); showSettings(); refresh(); }); $('paint-all').addEventListener('click', paintAll); $('wipe').addEventListener('click', () => { if (act === 'scan') stop(); paints[s.tool] = null; ghosts = []; showSettings(); refresh(); });
  $('shrink').addEventListener('click', sweep); $('of-graph').addEventListener('toggle', refresh); $('find').addEventListener('click', () => { climbed = null; begin('find'); }); $('climb').addEventListener('click', uphill); $('go').addEventListener('click', () => { if (cover === 'all' || cover === 'sum' || robot() && cover) { $('veil').classList.add('nudge'); put($('scene-note'), 'First your prediction, in the task below.'); return; } water() ? drifting() : sweep(); });
  $('check').addEventListener('click', () => { solved = 'checked'; showSettings(); refresh(); }); $('harder').addEventListener('click', () => { harder = !harder; show.arrows = show.dots = !harder; showSettings(); refresh(); }); $('reveal').addEventListener('click', () => { solved = 'open'; showSettings(); refresh(); }); $('next-pond').addEventListener('click', () => { s.seed = s.seed % 999 + 1; marks = []; fresh(); update(); });
  $('rest').addEventListener('toggle', () => writeEquations());
  $('walk').addEventListener('input', e => { stop(); const v = +e.target.value; if (robot()) s.way = v; else s.a = v / (V().cm ? 100 : 1); settleIn(robot() ? 'way' : 'size'); touched = true; update(true); }); $('walk').addEventListener('change', () => update());
  for (const [id, way] of [['left', -1], ['right', 1]]) $(id).addEventListener('click', () => { stop(); if (robot()) s.way += way * 5; else s.a += way * V().a[2]; settleIn(robot() ? 'way' : 'size'); update(); });
  for (const key of ['x', 'y', 'a', 'way']) wire(key); for (const key of ['x', 'y']) for (const id of [key, key + '-r']) $(id).addEventListener('input', changed);
  for (const el of document.querySelectorAll('[data-k]')) { const j = +el.dataset.k; el.addEventListener('focus', () => el.select()); el.addEventListener('keydown', e => { const d = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); own(j, s.k[j] + d * 0.5); el.value = neat(plain(s.k[j], 2)); } if (e.key === 'Enter') el.blur(); }); el.addEventListener('change', () => { const v = number(el.value); el.blur(); if (Number.isFinite(v)) own(j, v); else showSettings(); }); }
  for (const b of document.querySelectorAll('[data-more]')) b.addEventListener('click', () => { const [j, d] = b.dataset.more.split(','); own(+j, s.k[j] + d * 0.5); });
  function own(j, v) { stop(); s.k[j] = Number(cap(v, -4, 4).toFixed(2)); field = fieldNow(); paints = { box: null, loop: null }; ghosts = []; update(); }
  { // Drag the tool, or press where it should go. On the plate, drag the orange thermometer to turn the robot
    const c = $('scene'), spot = e => { const b = c.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }; let off = [0, 0], down = null;
    const reach = () => robot() ? 26 : Math.max(26, s.a * geo.k / 2 + 8), onTip = ([x, y], m = 18) => robot() && geo?.tip && Math.hypot(x - geo.tip[0], y - geo.tip[1]) < m, near = ([x, y]) => geo && (onTip([x, y], 24) || Math.max(Math.abs(x - geo.X(s.x)), Math.abs(y - geo.Y(s.y))) < reach());
    const go = ([x, y]) => { const from = [s.x, s.y]; s.x = geo.x(x - off[0]); s.y = geo.y(y - off[1]); settleIn('place'); touched = true; changed(); if (held) stroke_(...from); update(true); }, turn = ([x, y]) => { s.way = Math.round(Math.atan2(geo.Y(s.y) - y, x - geo.X(s.x)) / RAD); settleIn('way'); touched = true; update(true); };
    c.addEventListener('pointerdown', e => { if (!geo) return; const p = spot(e); down = p; if (e.pointerType === 'touch' && !near(p)) return; stop(); c.setPointerCapture(e.pointerId); if (onTip(p, e.pointerType === 'touch' ? 24 : 16)) { held = 'tip'; return; } held = 'tool'; off = near(p) ? [p[0] - geo.X(s.x), p[1] - geo.Y(s.y)] : [0, 0]; go(p); });
    c.addEventListener('pointermove', e => { const p = spot(e); if (held === 'tip') turn(p); else if (held) go(p); else if (e.pointerType !== 'touch') c.style.cursor = near(p) ? 'grab' : 'crosshair'; });
    c.addEventListener('pointerup', e => { const p = spot(e); if (!held && down && Math.hypot(p[0] - down[0], p[1] - down[1]) < 10) { stop(); off = [0, 0]; go(p); } held = down = null; update(); }); c.addEventListener('pointercancel', () => { held = down = null; update(); });
    c.addEventListener('touchstart', e => { const b = c.getBoundingClientRect(), f = e.touches[0]; if (near([f.clientX - b.left, f.clientY - b.top])) e.preventDefault(); }, { passive: false });
    c.addEventListener('keydown', e => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key], q = V().step * (e.shiftKey ? 1 : 2); if (k) { e.preventDefault(); stop(); s.x += k[0] * q; s.y += k[1] * q; } else if ('+=-'.includes(e.key)) { stop(); const d = e.key === '-' ? -1 : 1; if (robot()) s.way += 5 * d; else s.a += d * V().a[2]; } else return; settleIn(k ? 'place' : robot() ? 'way' : 'size'); touched = true; if (k) changed(); update(); });
  }
  { const c = $('graph'); let on = false; const move = e => { if (!gx) return; const b = c.getBoundingClientRect(), v = gx[2] + cap((e.clientX - b.left - gx[0]) / (gx[1] - gx[0]), 0, 1) * (gx[3] - gx[2]); stop(); if (robot()) s.way = Math.min(359, Math.round(v)); else s.a = v; settleIn(robot() ? 'way' : 'size'); update(true); };
    c.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') { on = 'wait'; return; } on = true; c.setPointerCapture(e.pointerId); move(e); }); c.addEventListener('pointermove', e => { if (on === true) move(e); }); for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, e => { if (on === 'wait' && n === 'pointerup') move(e); if (on) update(); on = false; }); }
  taskBar(({ task, to }, byGuess) => {
    const { field: name, cover: hide = 'all', then: next = null, goal: aim = null, keys = 'arrows,dots,map', k, seed, slopes: deep = false, lift: later = false, ...rest } = JSON.parse(task), done = !$('task-a').hidden, guessed = byGuess || !!$('task-guess').querySelector('[aria-pressed=true]') || done;
    stop(); cover = null; marks = []; goal = aim; slopes = deep; lift = later; if (k) s.k = [...k]; if (seed) s.seed = seed; choose(name, rest); for (const q in show) show[q] = keys.split(',').includes(q); found_ = null; touched = true; was = { ...s }; then = next; cover = hide; update(); if (guessed) uncover();
    if (!byGuess) $(matchMedia('(max-width: 680px)').matches ? 'scene' : to || 'bench').scrollIntoView();
  });
  $('task-guess').addEventListener('click', e => { if (e.target.closest('button')) uncover(); }); $('task-check').addEventListener('click', uncover); $('unveil').addEventListener('click', uncover);

  // On a phone, what a picture asks for comes right under it
  { const narrow = matchMedia('(max-width: 680px)'), dock = () => { for (const id of ['own', 'tools', 'pond']) (narrow.matches ? $('dock') : $(id + '-home')).append($(id)); }; narrow.addEventListener('change', dock); dock(); }

  // ---------- Start
  texOnPage(); recall(); update();
  const resized = new ResizeObserver(list => { for (const e of list) boxes.set(e.target, { w: e.contentRect.width, h: e.contentRect.height }); fit(lines); refresh(); }); for (const id of ['scene', 'graph']) resized.observe($(id));
  new IntersectionObserver(list => { seen = list.at(-1).isIntersecting; if (seen) refresh(); }).observe($('scene'));
  document.fonts?.ready.then(() => fit(lines)); document.fonts?.load('italic 17px KaTeX_Math').then(refresh, () => {}); document.fonts?.load('17px KaTeX_Main').then(refresh, () => {});
}
