// Lab 11, the page: a row or a panel of antennas, their timing, the beam in 3D, the waves that add up, the pattern as a graph, the
// chain of arrows at the probe, and the equations beside the lab's readings. The physics is in array-engine.js, the camera in
// space-view.js, and what the labs share in lab-kit.js.
{
  const A = ArrayEngine, V = SpaceView, F = A.formula, { $, INK, neat, plain, unit, number, put, fill, n_, tex, boxes, sheet, stroke, say, dot, listEquations, compare, fit, texOnPage, taskBar } = LabKit;
  const still = matchMedia('(prefers-reduced-motion: reduce)'), small = matchMedia('(max-width: 680px)'), TAU = 2 * Math.PI, RAD = A.RAD, AMBER = '#ffb347', GREEN = '#8fd06c', HALO = 'rgba(25,26,29,.82)', cap = (v, a, b) => Math.min(b, Math.max(a, v));
  const VIEWS = { angle: [-0.62, 0.34], side: [0, 0], top: [0, Math.PI / 2], along: [Math.PI / 2, 0] }, FAR = 1.12, TIP = 0.95, FLOOR = 40;       // the probe's circle, the tip of the beam, and how many dB the picture reaches down

  // ---------- State. Spacing in wavelengths, angles in degrees. `turn` is δ, the step in the timing from one antenna to the next.
  // `a` and `own` hold the size and the own turn of each antenna, if they were set one by one. p is the direction of the probe.
  // `feed` says what the antennas get: 'same', together as much power as one antenna alone, or 'each', each one as much.
  // `cover` hides what a task asks for until there's a prediction: 'all', 'beam' (pictures and graph) or 'probe' (what arrives
  // there). 'next' hides nothing yet, and becomes 'all' as soon as the array is changed. `focus` names the equations of a task
  const start = { N: 8, d: 0.5, turn: 0, turn2: 0, type: 'dot', form: 'row', taper: 'even', feed: 'same', p: 90 }, opening = { form: 'panel', turn: 90, p: 60 }, s = { ...start, a: null, own: null }, show = { dB: false, even: false, each: false, open: true, low: 'waves' };
  const RULE = { N: [1, 16, 1, 0, ''], d: [0.1, 2, 0.05, 3, 'wavelengths'], turn: [-180, 180, 1, 2, '°'], aim: [0, 180, 1, 1, '°'], turn2: [-180, 180, 1, 2, '°'], a: [0, 1, 0.05, 2, ''], own: [-180, 180, 5, 1, '°'], p: [0, 180, 0.5, 2, '°'] };
  const view = { yaw: VIEWS.angle[0], pitch: VIEWS.angle[1] };
  let q, pat, mean = 1, gain = 1, lean = 0, aim = 90, tilt = 0, here = null, others = [], edges = [], skin = null, sea = null, pick = null, cover = null, focus = null, phase = 0, running = !still.matches, turning = false, sweep = null, held = null;
  const ALONE = Object.fromEntries(['dot', 'short', 'half'].map(type => [type, A.mean(A.build({ N: 1, d: 0.5, turn: 0, type }))]));          // one antenna's average over the whole sphere
  const hides = what => cover === 'all' || cover === what, wide = () => Math.max(180, 360 * s.d, Math.abs(s.turn)), panel = () => s.form === 'panel', changed = () => !!(s.a || s.own);
  const p3 = v => plain(v >= 1000 ? Math.round(v) : Number(v.toPrecision(3)), 9), p4 = v => plain(v >= 1000 ? Math.round(v) : Number(v.toPrecision(4)), 9), deg = v => neat(plain(v, 1)) + '°', dB = v => v > 1e-9 ? neat(plain(10 * Math.log10(v), 1)).replace('−0', x => Math.abs(10 * Math.log10(v)) < 0.05 ? '0' : x) + ' dB' : '−∞ dB', share = v => v < 1e-6 ? '0%' : p3(100 * v) + '%', fold = v => v < 5e-4 ? '0' : p3(v), one = () => s.type === 'dot' ? 'one antenna' : 'one dipole', times = v => `${fold(v)} × ${one()}`;
  unit.deg = v => deg(Math.abs(v) < 0.05 ? 0 : v); unit.deg2 = v => neat(plain(Math.abs(v) < 5e-3 ? 0 : v, 2)) + '°'; unit.fold = v => (v < 5e-4 ? '0' : p4(v)) + '×'; unit.count = v => v < 5e-4 ? '0' : p4(v); unit.ps = v => neat(plain(v * 1e12, 1)) + ' ps';
  const side = t => lean ? `${plain(t, 1)}° from the row` : Math.abs(t - 90) < 0.05 ? 'straight ahead' : `${plain(Math.abs(90 - t), 1)}° to the ${t < 90 ? 'right' : 'left'}`;

  // ---------- Work out what has changed: 'array', 'probe' or only the 'words'
  let written = 0, later = 0, cost = 10, fresh = false; const at2 = ([u, v]) => ({ u, v, t: Math.acos(cap(u, -1, 1)) / RAD });
  function update(what, quick = false) {
    if (what === 'array') {
      if (cover === 'next' && !fresh) cover = 'all';
      q = A.build(s); const to = A.lineUp(s.d, s.turn, panel() ? s.turn2 : 0), [u, v] = to || (panel() ? A.strongest(q) : [0, 0]), at = Math.abs(u) < 1e-9 ? 90 : Math.acos(cap(u, -1, 1)) / RAD;
      aim = to && at; lean = panel() && Math.abs(v) > 1e-9 ? Math.asin(cap(v / Math.max(A.sin(at), 1e-6), -1, 1)) : 0; tilt = to && Math.asin(Math.min(1, Math.hypot(u, v))) / RAD;                        // the cut goes through the row and the beam
      others = to && s.N > 1 ? A.formula.others2(s.N, s.d, u, v).filter(([a, b]) => panel() || !b).map(at2) : []; edges = to && s.N > 1 ? A.formula.others2(s.N, s.d, u, v, true).filter(([a, b]) => panel() || !b) : [];
      mean = A.mean(q); gain = s.feed === 'same' && mean > 1e-12 ? ALONE[s.type] / mean : 1; pat = A.read(q, lean, to || panel() ? at : undefined); skin = null; sea = null; ground = null;
    }
    here = { ...A.measure(q, s.p, lean) };
    showSettings(); refresh();
    clearTimeout(later); if (quick && performance.now() - written < Math.max(sweep ? 700 : 160, 14 * cost)) { later = setTimeout(() => update('words'), 200); return; }
    const t0 = performance.now(); writeEquations(); written = performance.now(); cost = 0.7 * cost + 0.3 * (written - t0); if (!quick) remember();
  }

  // ---------- Settings on the page
  const FROM = { turn: v => v, aim: v => 90 - v, p: v => 90 - v }, turned = key => FROM[key] || (v => v);                      // on the sliders, right is right
  const least = () => s.type === 'half' ? 0.5 : RULE.d[0];                                                                        // half-wave dipoles stand end to end, and closer than that they'd overlap
  function set(key, v) {
    const [low, hi, , digits] = RULE[key], lo = key === 'd' ? least() : low, k = 10 ** digits, w = Math.round(cap(v, key === 'turn' ? -Math.max(hi, 360 * s.d) : lo, key === 'turn' ? Math.max(hi, 360 * s.d) : hi) * k) / k || 0;
    if (key === 'aim') { s.turn = Math.round(360 * s.d * A.cos(w) * 1e4) / 1e4 || 0; return; }
    if (key === 'a' || key === 'own') { if (pick === null) return; if (key === 'a') { s.a ||= [...q.a]; s.a[pick] = w; } else { s.own ||= Array(s.N).fill(0); s.own[pick] = w; if (s.own.every(x => !x)) s.own = null; } return; }
    if (key === 'N' && w !== s.N) { s.a = s.own = null; pick = null; }
    s[key] = w;
  }
  const get = key => key === 'aim' ? aim : key === 'a' ? q.a[pick] ?? 1 : key === 'own' ? s.own?.[pick] || 0 : s[key];
  function wire(key, act) {
    const box = $(key), bar = $(key + '-r');
    bar.addEventListener('input', () => { halt(); set(key, turned(key)(+bar.value)); act(true); });
    bar.addEventListener('change', () => act(false));
    box.addEventListener('focus', () => box.select());
    box.addEventListener('keydown', e => { if (e.key === 'Enter') box.blur(); });
    box.addEventListener('change', () => { halt(); const v = number(box.value); if (!Number.isNaN(v)) set(key, v); box.blur(); act(false); });
  }
  function showSettings() {
    const shut = hides('beam');
    for (const key of ['N', 'd', 'turn', 'aim', 'turn2', 'a', 'own']) {
      const box = $(key), bar = $(key + '-r'), v = get(key), hide = key === 'aim' && (shut || v === null); if (document.activeElement !== box) box.value = hide ? (shut ? '?' : '–') : neat(plain(v, key.startsWith('turn') ? 1 : RULE[key][3]));
      if (key === 'turn') { bar.min = -wide(); bar.max = wide(); } if (key === 'd') bar.min = least();
      bar.value = key === 'aim' ? 90 - (v ?? 90) : v; bar.closest('div').classList.toggle('hush', hide); fill(bar); bar.setAttribute('aria-valuetext', hide ? 'unknown' : `${neat(plain(v, 2))} ${RULE[key][4]}`);
    }
    const w = $('walk'); w.value = 90 - s.p; fill(w); w.setAttribute('aria-valuetext', side(s.p));
    for (const b of document.querySelectorAll('[data-form]')) b.setAttribute('aria-pressed', b.dataset.form === s.form);
    for (const b of document.querySelectorAll('[data-type]')) b.setAttribute('aria-pressed', b.dataset.type === s.type);
    for (const b of document.querySelectorAll('[data-taper]')) b.setAttribute('aria-pressed', !changed() && b.dataset.taper === s.taper);
    for (const b of document.querySelectorAll('[data-feed]')) b.setAttribute('aria-pressed', b.dataset.feed === s.feed);
    for (const b of document.querySelectorAll('[data-key]')) b.setAttribute('aria-pressed', show[b.dataset.key]);
    for (const b of document.querySelectorAll('[data-scale]')) b.setAttribute('aria-pressed', (b.dataset.scale === 'dB') === show.dB);
    for (const b of document.querySelectorAll('[data-low]')) b.setAttribute('aria-pressed', b.dataset.low === show.low);
    $('waves').hidden = show.low !== 'waves'; $('graph').hidden = $('low-scale').hidden = show.low !== 'graph'; $('low-note').hidden = show.low !== 'waves';
    $('turn2').closest('div').hidden = !panel(); document.querySelector('[data-key=open]').hidden = panel(); $('each').hidden = !show.each; $('each-fold').setAttribute('aria-expanded', show.each); $('one').hidden = pick === null; if (pick !== null) put($('one-name'), `${panel() ? 'Line' : 'No.'} ${pick + 1}`); put(document.querySelector('[for=N]'), panel() ? 'Rows and columns' : 'How many');
    put($('each-now'), `${{ dot: 'dots', short: 'short dipoles', half: 'half-wave dipoles' }[s.type]}, ${changed() ? 'set one by one' : { even: 'all equal', ends: 'weaker ends', binomial: 'no sidelobes' }[s.taper]}`);
    const longest = Math.max(...q.a) * Math.sqrt(gain); const equal = !changed() && s.taper === 'even'; put($('feed-note'), !A.total(q) ? 'All antennas are off.' : `${equal ? 'Each arrow is' : 'The longest arrow is'} ${p3(longest)} long${s.feed === 'same' ? `. Together, they send as much as ${one()} alone.` : longest > 0.999 ? `, as from ${one()} alone.` : `. From ${one()} alone, it’s 1.`}`);
    const late = v => { const t = F.delay(v) * 1e12; return Math.abs(t) < 0.05 ? null : `${plain(Math.abs(t), 1)}\u00a0ps ${t > 0 ? 'later' : 'earlier'}`; }, [a, b] = [late(s.turn), panel() ? late(s.turn2) : null];
    put($('timing'), !a && !b ? 'All send at the same moment.' : panel() ? `At 12\u00a0GHz, each one sends ${a ? `${a} than its left neighbour` : 'together with its left neighbour'}, and ${b ? `${b} than the one in front` : 'together with the one in front'}.` : `At 12\u00a0GHz, each one sends ${a} than its left neighbour.`);
    const off_ = pat.main && s.type !== 'dot' && aim !== null && Math.abs(pat.main.t - aim) > 0.25; put($('aim-note'), shut || aim === null || s.N < 2 ? '' : (panel() ? tilt < 0.05 ? 'The beam points straight ahead.' : `The beam leans ${plain(tilt, 1)}° from straight ahead.` : Math.abs(aim - 90) < 0.05 ? 'The beam points straight ahead.' : `The beam leans ${plain(Math.abs(90 - aim), 1)}° to the ${aim < 90 ? 'right' : 'left'} of straight ahead.`) + (off_ ? ` The strongest direction is θ = ${plain(pat.main.t, 1)}°, because each dipole sends less to the side.` : ''));
    // What arrives at the probe
    const off = hides('probe'); $('probe-reads').hidden = off; $('veil').hidden = !cover || cover === 'next'; for (const id of ['equations', 'more', 'how']) $(id).hidden = !!cover; $('chain').hidden = off;
    $('sweep').disabled = !!cover; $('to-beam').disabled = shut || !pat.main || Math.abs(pat.main.t - s.p) < 0.05; $('to-beam').hidden = shut; showRun();
    put($('walk-out'), `${small.matches ? '' : 'θ = '}${plain(s.p, 1)}°: ${off ? '?' : times(gain * here.S)}`); put($('q-where'), side(s.p));
    const alone = s.feed === 'same' && s.type === 'dot'; $('q-even').closest('tr').hidden = alone; put($('q-one-name'), s.feed === 'same' ? `against ${one()} with the same power` : 'against one of them alone');
    put($('q-one'), fold(gain * here.S) + '×'); put($('q-even'), mean > 1e-12 ? fold(here.S / mean) + '×' : '–'); put($('q-top'), pat.top > 1e-9 ? show.dB ? dB(here.S / pat.top) : share(here.S / pat.top) : '–');
    put($('space-note'), note());
  }
  const COUNT = ['Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'], cutAway = () => { const up = Math.sin(view.pitch), front = Math.cos(view.yaw) * Math.cos(view.pitch); return show.open && !panel() && Math.hypot(front, up) > 0.3 && up > -0.02; };        // seen from below, the quarter would be on the far side
  function note() {
    if (hides('beam')) return 'The beam is hidden until you’ve made your prediction.';
    if (!A.total(q)) return 'All antennas are off.';
    if (s.N === 1) return s.type === 'dot' ? 'One ideal small antenna sends evenly, in all directions.' : 'One dipole sends nothing along its own wire.';
    if (aim === null) return panel() ? `The steps are too large together: in no direction are all arrows in line. The strongest place gets ${share(pat.top / (A.total(q) * A.total(q.rows)) ** 2)} of what they could send in line.` : 'The step is too large: in no direction can the path make up for it.';
    if (changed()) return 'The antennas aren’t equal: nulls and sidelobes change.';
    const seen_ = others.filter(b => A.ONE[s.type](cap(b.u, -1, 1)) > 0.1); if (others.length && !seen_.length) return 'All arrows are in line along the row, too. But a dipole sends next to nothing that way.';
    if (others.length) return `${COUNT[seen_.length - 1] || 'Many'} beams${panel() ? ' above the panel' : ''}: the antennas are too far apart for only one.`;
    if (pat.beams.length) return 'The edge of a second beam comes in, along the row.';
    if (panel()) return 'Rows and columns together make a narrow beam. Half of the power goes the other way, below the panel.';
    if (show.even) return 'Outside the dashed ball, there’s more than from sending evenly.';
    if (pat.main && (pat.main.t < 2 || pat.main.t > 178)) return 'The beam points along the row.';
    return `${Math.abs(aim - 90) < 0.3 ? 'A disc' : 'A cone'}, all the way round: every direction at ${plain(aim, 1)}° to the row is equally good.${cutAway() ? ' One quarter is cut away.' : ''}`;
  }
  function remember() {
    try { const x = {}; for (const k in start) if (s[k] !== start[k]) x[k] = s[k]; if (s.a) x.a = s.a.map(v => plain(v, 2)).join('_'); if (s.own) x.own = s.own.join('_'); if (show.dB) x.dB = 1; if (show.low === 'graph') x.low = 'graph'; const u = new URLSearchParams(x).toString(); history.replaceState(null, '', u ? '?' + u : location.pathname); } catch { /* not allowed in some frames */ }
  }
  function recall() {
    const u = new URLSearchParams(location.search), one = (key, list) => { if (list.includes(u.get(key))) s[key] = u.get(key); }; if (![...u.keys()].length) Object.assign(s, opening); q = A.build(s);
    one('form', ['row', 'panel']); one('type', ['dot', 'short', 'half']); one('taper', ['even', 'ends', 'binomial']); one('feed', ['same', 'each']); for (const key of ['N', 'd', 'turn', 'turn2', 'p']) if (u.has(key)) { const v = number(u.get(key)); if (!Number.isNaN(v)) set(key, v); }
    const list = (key, lo, hi) => { const v = (u.get(key) || '').split('_').map(Number); return v.length === s.N && v.every(x => x >= lo && x <= hi) ? v : null; }; s.a = u.has('a') ? list('a', 0, 1) : null; s.own = u.has('own') ? list('own', -180, 180) : null;
    if (u.get('dB')) show.dB = true; if (u.get('low') === 'graph') show.low = 'graph'; if (changed()) show.each = true;
  }
  function choose(more) {
    halt(); const { look, keys = '', low = 'waves', cover: hide = null, eq = null, ...rest } = more; Object.assign(s, start, { a: null, own: null }, rest); pick = null; cover = hide; focus = eq; show.low = low; for (const k of ['dB', 'even', 'each']) show[k] = keys.includes(k); show.open = !keys.includes('whole'); document.querySelector('.of-each').classList.toggle('lead', show.each); if (look) turnTo(look); fresh = true; update('array'); fresh = false;
  }

  // ---------- The beam in 3D: how strong each direction is, drawn as a distance from the middle
  const radius = f => show.dB ? Math.max(0, 1 + 10 * Math.log10(Math.max(f, 1e-9)) / FLOOR) : f;
  function thin(pts, most) { // leave out the places of a curve that a straight line would hit as well
    for (let near = 0.0035; ; near *= 1.6) {
      const keep = new Set([0, pts.length - 1]), jobs = [[0, pts.length - 1]];
      while (jobs.length) { const [a, b] = jobs.pop(), [x, y] = pts[a], dx = pts[b][0] - x, dy = pts[b][1] - y, len = Math.hypot(dx, dy); let far = near, at = 0; for (let j = a + 1; j < b; j++) { const e = len < 1e-9 ? Math.hypot(pts[j][0] - x, pts[j][1] - y) : Math.abs((pts[j][0] - x) * dy - (pts[j][1] - y) * dx) / len; if (e > far) { far = e; at = j; } } if (at) { keep.add(at); jobs.push([a, at], [at, b]); } }
      if (keep.size <= most) return [...keep].sort((a, b) => a - b);
    }
  }
  function makeSkin(coarse) { // rings around the row, each with the places `round` it
    const top = pat.top, M = pat.M, r = Array.from(pat.P, v => radius(v / top)), ts = thin(r.map((v, j) => [v * A.cos(180 * j / M), v * A.sin(180 * j / M)]), coarse ? 90 : 150).map(j => 180 * j / M); let round = Array.from({ length: coarse ? 33 : 45 }, (_, k) => TAU * k / (coarse ? 32 : 44));
    for (let step = coarse ? 0.12 : 0.07; step < 1; step *= 1.5) { // and add some again where the strength, and with it the colour, changes quickly
      const more = ts.flatMap((t, j) => { if (!j) return [t]; const a = ts[j - 1], n = Math.min(12, Math.ceil(Math.abs(r[Math.round(t * M / 180)] - r[Math.round(a * M / 180)]) / step)) || 1; return Array.from({ length: n }, (_, i) => a + (t - a) * (i + 1) / n); }); if (more.length <= (coarse ? 100 : 170)) { ts.splice(0, ts.length, ...more); break; }
    }
    if (panel()) { // the beam is narrow in the other direction, too
      const u = A.cos(pat.main.t), w = A.sin(pat.main.t), n = 1440, ring = Array.from({ length: n + 1 }, (_, k) => radius(A.power(q, u, w * Math.sin(TAU * k / n)) / top)); round = thin(ring.map((v, k) => [v * Math.cos(TAU * k / n), v * Math.sin(TAU * k / n)]), coarse ? 60 : 96).map(k => TAU * k / n);
      const more = (list, step) => list.flatMap((v, j) => { if (!j) return [v]; const a = list[j - 1], m = Math.ceil((v - a) / step - 1e-9); return Array.from({ length: m }, (_, i) => a + (v - a) * (i + 1) / m); }); round = more(round, TAU / (coarse ? 28 : 40)); ts.splice(0, ts.length, ...more(ts, coarse ? 7 : 5));
    }
    const m = ts.length, n = round.length, P = new Float32Array(3 * m * n), S = new Float32Array(m * n);
    ts.forEach((t, j) => { const c = A.cos(t), w = A.sin(t), same = !panel() && radius(A.along(q, t) / top); round.forEach((a, k) => { const v = w * Math.sin(a), f = Math.min(1, same === false ? radius(A.power(q, c, v) / top) : same), i = 3 * (j * n + k), R = TIP * f; S[j * n + k] = f; P[i] = R * c; P[i + 1] = R * v; P[i + 2] = R * w * Math.cos(a); }); });
    const faces = m * n; return { m, n, P, S, X: new Float32Array(faces), Y: new Float32Array(faces), D: new Float32Array(faces), order: new Float64Array(faces), light: new Uint8Array(faces) };
  }
  const paints = Array.from({ length: 21 * 17 }, (_, j) => { const f = (j % 21) / 20, l = Math.floor(j / 21) / 16, a = [58, 84, 92], b = [110, 190, 96], c = [196, 240, 120], mix = (p, r, t) => p.map((v, k) => v + (r[k] - v) * t), rgb = f < 0.5 ? mix(a, b, f * 2) : mix(b, c, f * 2 - 1); return `rgb(${rgb.map(v => Math.round(v * (0.42 + 0.58 * l))).join()})`; });
  function drawSkin(g, only = 0) { // `only` the part above the panel (1) or below it (-1)
    const { m, n, P, S, X, Y, D, order, light } = skin, { S: big, u, v, n: eye } = cam, far = 4.6 * cam.B, cx = cam.cx, cy = cam.cy, lamp = [0, 1, 2].map(j => 0.62 * eye[j] + 0.62 * v[j] - 0.48 * u[j]);
    for (let i = 0, j = 0; i < m * n; i++, j += 3) { const x = P[j], y = P[j + 1], z = P[j + 2], t = x * eye[0] + y * eye[1] + z * eye[2], k = big * far / (far - t); X[i] = cx + k * (x * u[0] + y * u[1]); Y[i] = cy - k * (x * v[0] + y * v[1] + z * v[2]); D[i] = t; }
    let count = 0; const open = cutAway(), quarter = (n - 1) / 4, near = eye[1] > 0 ? 1 : -1, gone = k => open && (near > 0 ? k < quarter : k >= 3 * quarter);       // the quarter in front of the eye, from the probe's plane downwards
    for (let j = 0; j < m - 1; j++) for (let k = 0; k < n - 1; k++) {
      if (gone(k)) continue;
      const a = j * n + k, b = a + 1, c = a + n + 1, d = a + n; if (S[a] + S[b] + S[c] + S[d] < 0.012) continue;
      const A3 = 3 * a, B3 = 3 * b, C3 = 3 * c, D3 = 3 * d, px = P[C3] - P[A3], py = P[C3 + 1] - P[A3 + 1], pz = P[C3 + 2] - P[A3 + 2], qx = P[D3] - P[B3], qy = P[D3 + 1] - P[B3 + 1], qz = P[D3 + 2] - P[B3 + 2]; let nx = py * qz - pz * qy, ny = pz * qx - px * qz, nz = px * qy - py * qx; const len = Math.hypot(nx, ny, nz); if (len < 1e-9) continue;
      const mx = (P[A3] + P[B3] + P[C3] + P[D3]) / 4, my = (P[A3 + 1] + P[B3 + 1] + P[C3 + 1] + P[D3 + 1]) / 4, mz = (P[A3 + 2] + P[B3 + 2] + P[C3 + 2] + P[D3 + 2]) / 4; if (only * mz < 0) continue; const s = nx * mx + ny * my + nz * mz < 0 ? -1 / len : 1 / len; nx *= s; ny *= s; nz *= s;      // outwards
      if (nx * (far * eye[0] - mx) + ny * (far * eye[1] - my) + nz * (far * eye[2] - mz) <= 0) continue;                                                                                        // seen from behind
      light[a] = Math.round(16 * cap(nx * lamp[0] + ny * lamp[1] + nz * lamp[2], 0, 1)); order[count++] = Math.round((D[a] + D[b] + D[c] + D[d] + 8) * 1e5) * 65536 + a;
    }
    const list = order.subarray(0, count).sort(); g.lineWidth = 0.8;
    for (let i = 0; i < count; i++) { const a = list[i] % 65536, b = a + 1, c = a + n + 1, d = a + n; g.fillStyle = g.strokeStyle = paints[light[a] * 21 + Math.round(5 * (S[a] + S[b] + S[c] + S[d]))]; g.beginPath(); g.moveTo(X[a], Y[a]); g.lineTo(X[b], Y[b]); g.lineTo(X[c], Y[c]); g.lineTo(X[d], Y[d]); g.closePath(); g.fill(); g.stroke(); }
    if (open) for (const [k, color] of [[near > 0 ? quarter : 3 * quarter, '#35593f'], [0, '#477a4c']]) { // the two sides of the cut. The upright one lies in the plane in which the probe moves, and shows the same curve as the graph
      g.fillStyle = color; g.beginPath(); g.moveTo(cx, cy); for (let j = 0; j < m; j++) g.lineTo(X[j * n + k], Y[j * n + k]); g.closePath(); g.fill();
      stroke(g, k ? 'rgba(255,255,255,.4)' : '#fff', k || show.dB ? 1.2 : 2, Array.from({ length: m }, (_, j) => [X[j * n + k], Y[j * n + k]]));
    }
  }
  let cam = null; const spot = (t, r = 1, l = lean) => [r * A.cos(t), r * A.sin(t) * Math.sin(l), r * A.sin(t) * Math.cos(l)], screen = p => { const a = cam.at(p); return [a[0], a[1]]; };
  function arrow(g, a, b, color, width, size) { const len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 1) return; const k = Math.min(size, len * 0.6), ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len, c = [b[0] - ux * k, b[1] - uy * k]; stroke(g, color, width, [a, c]); g.fillStyle = color; g.beginPath(); g.moveTo(...b); g.lineTo(c[0] - uy * k * 0.5, c[1] + ux * k * 0.5); g.lineTo(c[0] + uy * k * 0.5, c[1] - ux * k * 0.5); g.fill(); }
  const half = () => { const l = (s.N - 1) * s.d; return 0.62 * l / (l + 4); };                                    // half the row in the picture. It isn't to scale: the beam is drawn as seen from far away
  const tipAt = () => TIP * Math.max(0.35, pat.top > 1e-9 ? radius(A.along(q, aim, lean) / pat.top) : 0);
  function drawSpace(coarse) {
    const c = sheet('space'); if (!c) return; const { g, w, h } = c, shut = hides('beam'); cam = V.camera(view, 1.06, w, h); cam.cx = w / 2; cam.cy = h / 2;
    const O = screen([0, 0, 0]), tag = { size: 14, color: INK.soft, halo: HALO, weight: 600 };
    // The line of the row, and the half circle on which the probe moves. What's behind the beam is drawn first
    const ring = Array.from({ length: 61 }, (_, j) => spot(3 * j, FAR)), part = front => { for (let j = 1; j < ring.length; j++) if (j & 1 && (cam.deep(ring[j]) > 0) === front) stroke(g, 'rgba(244,244,244,.42)', 1.3, [screen(ring[j - 1]), screen(ring[j])]); };
    stroke(g, 'rgba(185,189,198,.55)', 1.2, [screen([-FAR, 0, 0]), screen([FAR, 0, 0])], [4, 5]); part(false);
    if (!shut && pat.top > 1e-9) { skin ||= makeSkin(coarse); const top = cam.n[2] < 0 ? -1 : 1; if (panel()) { drawSkin(g, -top); antennas(g); drawSkin(g, top); } else { drawSkin(g); antennas(g); } if (show.even) ball(g, O); } else antennas(g);
    part(true);
    const up = screen([0, 0, FAR]); for (const [way, name] of [[1, 'right: θ = 0°'], [-1, 'left: 180°']]) { const end = screen([way * FAR, 0, 0]), out = end[0] - O[0]; if (Math.abs(out) > 60) say(g, name, cap(end[0], 46, w - 46), end[1] + 20, { ...tag, align: 'center' }); }
    if (panel()) { const back = screen([0, half() + 0.13, 0]); if (Math.hypot(back[0] - O[0], back[1] - O[1]) > 30) say(g, 'back', back[0], back[1] + 5, { ...tag, size: 13, align: 'center' }); }
    if (!shut && pat.top > 1e-9) say(g, `full size: ${times(gain * pat.top)}${show.dB ? `. Middle: −${FLOOR} dB or less` : ''}`, 4, h - 7, { size: 13.5, color: INK.soft, halo: HALO, weight: 500 });
    if (!shut && pat.main && aim !== null && s.N > 1) { // the direction of the beam, and its handle
      const tip = screen(spot(aim, tipAt())), arc = Math.abs(aim - 90) > 0.3 && aim > 12 && aim < 172 && Math.abs(cam.n[1]) > 0.35 ? Array.from({ length: 25 }, (_, j) => screen(spot(aim * j / 24, 0.4))) : null; stroke(g, 'rgba(255,255,255,.85)', 1.6, [O, tip], [6, 4]);
      if (arc) { stroke(g, '#fff', 1.6, arc); const m = screen(spot(aim / 2, 0.52)); say(g, `θ₀ = ${deg(aim)}`, m[0], m[1] + 4, { size: 15, weight: 800, align: 'left', halo: HALO }); }
      dot(g, ...tip, 8, '#191a1d'); dot(g, ...tip, 6.2, GREEN); dot(g, ...tip, 2.4, '#191a1d');
    }
    put($('space-note'), note()); const P = screen(spot(s.p, FAR)); stroke(g, 'rgba(244,244,244,.35)', 1, [O, P], [2, 5]); dot(g, ...P, 9, '#191a1d'); dot(g, ...P, 7, '#fff'); dot(g, ...P, 2.6, '#191a1d');
    const tight = w < 420, room = tight ? 70 : 150, name = hides('probe') ? '?' : tight ? `${fold(gain * here.S)}×` : times(gain * here.S), flip = P[0] > w - room ? -1 : P[0] < room ? 1 : P[0] < O[0] - 4 ? -1 : 1; say(g, name, P[0] + 14 * flip, cap(P[1] + 5, 16, h - 24), { size: 15.5, weight: 800, align: flip > 0 ? 'left' : 'right', halo: HALO });
    if (Math.hypot(up[0] - P[0], up[1] - P[1]) > 60 && Math.abs(up[1] - O[1]) > 60 && !lean) say(g, 'straight ahead', up[0] + (P[0] > up[0] ? -10 : 10), Math.max(14, up[1] + 5), { ...tag, align: P[0] > up[0] ? 'right' : 'left' });
  }
  function ball(g, O) { const r = TIP * radius(mean / pat.top) * cam.S; g.save(); g.setLineDash([5, 5]); g.strokeStyle = '#fff'; g.lineWidth = 1.8; g.beginPath(); g.arc(...O, r, 0, 7); g.stroke(); g.restore(); if (r > 6) say(g, 'the same power, sent evenly', O[0], O[1] + r + 17, { size: 14, align: 'center', halo: HALO, weight: 700 }); }
  function antennas(g) {
    const H = half(), list = [], at = n => s.N > 1 ? H * (2 * n / (s.N - 1) - 1) : 0, ys = panel() ? q.rows.a.map((a, m) => [at(m), a]) : [[0, 1]], stick = Math.min(0.05, s.N > 1 ? 0.8 * H / (s.N - 1) : 0.05);
    for (let n = 0; n < s.N; n++) for (const [y, b] of ys) { const p = cam.at([at(n), y, 0]); list.push([p[3], p, q.a[n] * b, n, y]); } list.sort((a, b) => a[0] - b[0]); const r = cap(cam.S * (s.N > 1 ? H / (s.N - 1) : 1) * 0.62, 1.6, 4.4);
    for (const [, p, a, n, y] of list) if (s.type === 'dot') { dot(g, p[0], p[1], r + 1.2, '#191a1d'); dot(g, p[0], p[1], r, a ? '#fff' : '#6d717b'); } else { const e = [screen([at(n) - stick, y, 0]), screen([at(n) + stick, y, 0])]; stroke(g, '#191a1d', 5, e); stroke(g, a ? INK.orange : '#6d717b', 3, e); }
  }

  // ---------- The waves in the plane of the row and the beam. They're worked out once, and then only turned from picture to picture
  let ground = null, dots = null; const tint = new Uint32Array(256);
  for (let j = 0; j < 256; j++) { const v = j / 127.5 - 1, f = Math.abs(v) ** 0.65, to = v > 0 ? [255, 179, 71] : [13, 14, 19], [r, gr, b] = [25, 26, 29].map((c, k) => Math.round(c + (to[k] - c) * f)); tint[j] = 255 << 24 | b << 16 | gr << 8 | r; }
  function frame2(w, h) { const span = Math.max(14, 1.4 * (s.N - 1) * s.d + 8), k = w / span, y0 = h - 24; return { k, y0, x0: w / 2, R: Math.min(w / 2 - 26, h - 24 - 22) }; }
  function drawWaves(quick) {
    const c = sheet('waves'); if (!c) return; const { g, w, h } = c, { k, y0, x0, R } = frame2(w, h), shut = hides('beam');
    if (!shut) {
      const step = quick ? 3 : k < 14 ? 1.5 : 2, W = Math.ceil(w / step), H = Math.ceil(h / step); if (!sea || sea.w !== W || sea.h !== H) sea = A.waves(q, W, H, step / k, (h - y0) / step);
      if (!dots || dots.width !== W || dots.height !== H) { dots = document.createElement('canvas'); dots.width = W; dots.height = H; ground = null; } const d = dots.getContext('2d'); if (!ground || ground.width !== W) { ground = d.createImageData(W, H); ground.all = new Uint32Array(ground.data.buffer); }
      const { re, im } = sea, co = 127.4 * Math.cos(TAU * phase), si = 127.4 * Math.sin(TAU * phase), out = ground.all; for (let j = 0; j < out.length; j++) out[j] = tint[re[j] * co + im[j] * si + 127.5 | 0];
      d.putImageData(ground, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(dots, 0, 0, W * step, H * step);
    } else say(g, 'first your prediction', w / 2, h / 2, { align: 'center', color: INK.soft, halo: HALO });
    const at = (t, r = R) => [x0 + r * A.cos(t), y0 - r * A.sin(t)]; stroke(g, 'rgba(244,244,244,.4)', 1.2, Array.from({ length: 61 }, (_, j) => at(3 * j)), [4, 5]);
    if (!shut && aim !== null && s.N > 1 && A.total(q)) { stroke(g, 'rgba(25,26,29,.7)', 5, [at(aim, 16), at(aim, R - 14)]); stroke(g, GREEN, 2.4, [at(aim, 16), at(aim, R - 14)]); dot(g, ...at(aim, R - 14), 8, '#191a1d'); dot(g, ...at(aim, R - 14), 6.2, GREEN); dot(g, ...at(aim, R - 14), 2.4, '#191a1d'); }
    const P = at(s.p); stroke(g, 'rgba(244,244,244,.5)', 1.2, [at(s.p, 16), P], [2, 5]); dot(g, ...P, 9, '#191a1d'); dot(g, ...P, 7, '#fff'); dot(g, ...P, 2.6, '#191a1d');
    // The antennas, each with its clock: the later it sends, the further its hand has turned to the right
    const gap = s.N > 1 ? s.d * k : 40, r = Math.min(9.5, 0.44 * gap); if (r < 4.5) g.fillStyle = 'rgba(25,26,29,.8)', g.fillRect(x0 - (s.N - 1) * gap / 2 - 5, y0 - 4, (s.N - 1) * gap + 10, 8);
    q.x.forEach((x, n) => { const X = x0 + x * k; if (r < 4.5) { dot(g, X, y0, Math.max(1.8, r), q.a[n] ? '#fff' : '#6d717b'); return; } clock(g, X, y0, r, q.back[n], q.a[n]); });
    say(g, `${plain(Math.round(w / k), 0)} wavelengths from edge to edge`, 8, 17, { size: 13, color: INK.soft, halo: HALO, weight: 500 });
  }
  function clock(g, x, y, r, back, a, on) { dot(g, x, y, r, a ? '#191a1d' : '#2b2d33'); g.strokeStyle = on ? AMBER : a ? '#f4f4f4' : '#6d717b'; g.lineWidth = r > 7 ? 1.7 : 1.3; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); if (a) stroke(g, AMBER, r > 7 ? 2.2 : 1.6, [[x, y], [x + 0.86 * r * Math.sin(back), y - 0.86 * r * Math.cos(back)]]); }

  // ---------- The pattern as a graph: 180° (the left end of the row) is on the left
  const tick = v => { const p = 10 ** Math.floor(Math.log10(v)), m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; };
  const plot = (w, h) => { const x0 = 46, x1 = w - 12, y0 = 20, y1 = h - 38; return { x0, x1, y0, y1, X: t => x0 + (x1 - x0) * (180 - t) / 180, back: x => cap(180 - 180 * (x - x0) / (x1 - x0), 0, 180) }; };
  function drawGraph() {
    const c = sheet('graph'); if (!c) return; const { g, w, h } = c, a = plot(w, h), arranged = gain * F_a(), { x0, x1, y0, y1, X } = a, tag = { size: 13, color: INK.soft, weight: 500 }, top = gain * pat.top || 1, high = show.dB ? 1 : 1.12 * Math.max(top, s.type === 'dot' ? 0 : arranged), Y = show.dB ? v => y1 - (y1 - y0 - 8) * Math.max(-0.2, 1 + 10 * Math.log10(Math.max(v / top, 1e-9)) / FLOOR) : v => y1 - (y1 - y0) * v / high;
    for (let t = 0; t <= 180; t += w > 400 ? 30 : 45) { stroke(g, INK.rule, 1, [[X(t), y0], [X(t), y1]]); say(g, t + '°', X(t), y1 + 16, { ...tag, align: t === 0 ? 'right' : t === 180 ? 'left' : 'center' }); }
    if (show.dB) for (let v = 0; v >= -FLOOR; v -= 10) { const y = Y(top * 10 ** (v / 10)); stroke(g, INK.rule, 1, [[x0, y], [x1, y]]); say(g, neat(String(v)), x0 - 7, y + 5, { ...tag, align: 'right' }); }
    else { const st = tick(high / 4); for (let v = 0; v <= high; v += st) { stroke(g, INK.rule, 1, [[x0, Y(v)], [x1, Y(v)]]); say(g, plain(v, 2), x0 - 7, Y(v) + 5, { ...tag, align: 'right' }); } }
    say(g, show.dB ? 'dB, against the strongest direction' : `× ${one()}${s.feed === 'same' ? ' with the same power' : ''}`, 6, 12, tag); say(g, 'left', x0, y1 + 32, { ...tag }); say(g, w > 400 ? 'θ from the row’s line. 90°: straight ahead' : 'θ (90°: straight ahead)', (x0 + x1) / 2, y1 + 32, { ...tag, align: 'center' }); say(g, 'right', x1, y1 + 32, { ...tag, align: 'right' });
    if (hides('beam')) { say(g, 'first your prediction', (x0 + x1) / 2, (y0 + y1) / 2, { align: 'center', color: INK.soft, halo: HALO }); return; }
    if (!(pat.top > 1e-9)) return; const M = pat.M, wave = (f, color, width, dash = []) => { const pts = []; for (let j = 0; j <= M; j += 2) pts.push([X(180 * j / M), Math.min(y1 + 1, Y(gain * f(j)))]); for (const p of pat.peaks) pts.push([X(p.t), Math.min(y1 + 1, Y(gain * f(p.t * M / 180)))]); pts.sort((p, r) => p[0] - r[0]); stroke(g, color, width, pts, dash); };
    g.save(); g.beginPath(); g.rect(x0, y0 - 6, x1 - x0, y1 - y0 + 7); g.clip();
    if (s.type !== 'dot') { wave(j => A.power({ ...q, type: 'dot' }, A.cos(180 * j / M), A.sin(180 * j / M) * Math.sin(lean)), '#b79df6', 1.8, [5, 4]); wave(j => A.ONE[s.type](A.cos(180 * j / M)) * (show.dB ? top : arranged) / gain, INK.orange, 1.8, [2, 4]); }
    if (show.even && !show.dB) { stroke(g, '#fff', 1.5, [[x0, Y(gain * mean)], [x1, Y(gain * mean)]], [5, 5]); }
    wave(j => A.along(q, 180 * j / M, lean), GREEN, 2.8); g.restore();
    if (show.even && !show.dB) say(g, 'sent evenly', x1 - 4, Y(gain * mean) - 7, { ...tag, color: '#fff', align: 'right', halo: HALO });
    // The width at half the power, the highest sidelobe, and further beams
    const taken = [], put_ = (text, x, y, o) => { const size = o.size || 14, wide = text.length * size * 0.54, left = cap(o.align === 'center' ? x - wide / 2 : o.align === 'right' ? x - wide : x, x0 + 2, x1 - wide), box = [left, y - size, left + wide, y + 4]; if (taken.some(t => t[0] < box[2] && box[0] < t[2] && t[1] < box[3] && box[1] < t[3])) return false; taken.push(box); say(g, text, left, y, { ...o, align: 'left', halo: HALO }); return true; };
    if (pat.width !== null && pat.width < 175 && s.N * s.d > 0.3) { const l = X(Math.min(180, pat.left)), r = X(Math.max(0, pat.right)), y = Y(top / 2); stroke(g, '#fff', 2, [[l, y], [r, y]]); for (const x of [l, r]) stroke(g, '#fff', 2, [[x, y - 5], [x, y + 5]]); const word = `${plain(pat.width, 1)}° wide`; const sides = [[r + 8, 'left'], [l - 8, 'right']]; if (pat.side && pat.side.t < pat.main.t && l - x0 > 110) sides.reverse(); for (const [x, align] of sides) if (put_(word, x, y + 5, { size: 15, weight: 800, align })) break; }
    const low = pat.side ? pat.side.S / pat.top : 0; if (low > 1e-4) { const x = X(pat.side.t), y = Math.min(y1 - 4, Y(gain * pat.side.S)); dot(g, x, y, 4, INK.orange); const text = `sidelobe ${show.dB ? dB(low) + ', ' : ''}${share(low)}`, way = pat.side.t < pat.main.t ? 1 : -1; for (const [dx, dy, by] of [[0, -9, 0], [8, -14, 0], [10, -26, 0], [0, -9, 1], [0, -9, 2], [8, 18, 0], [0, -30, 0]]) if (put_(text, x + dx * way, Math.max(y0 + 6, y + dy), { size: 14, weight: 700, color: INK.orange, align: by === 2 ? 'center' : (way > 0) === !by ? 'left' : 'right' })) break; }
    for (const b of pat.beams) put_(b.S > 0.99 * pat.top ? 'as strong' : others.length ? 'second beam' : 'its edge', X(b.t) + (b.t > 90 ? 8 : -8), Math.max(y0 + 8, Y(gain * b.S)) + 12, { size: 14, weight: 700, color: INK.zero, align: b.t > 90 ? 'left' : 'right' });
    if (s.type !== 'dot') { put_('one antenna', x0 + 6, y0 + 8, { size: 14, weight: 700, color: INK.orange, align: 'left' }); put_('arrangement', x0 + 6, y0 + 28, { size: 14, weight: 700, color: '#b79df6', align: 'left' }); put_('both', x0 + 6, y0 + 48, { size: 14, weight: 700, color: GREEN, align: 'left' }); }
    const x = X(s.p), y = Math.min(y1, Y(gain * here.S)); stroke(g, 'rgba(244,244,244,.5)', 1.2, [[x, y0], [x, y1]]); dot(g, x, y, 7, '#191a1d'); dot(g, x, y, 5.5, '#fff');
  }
  const F_a = () => { let m = 0; for (let j = 0; j <= pat.M; j += 4) m = Math.max(m, A.power({ ...q, type: 'dot' }, A.cos(180 * j / pat.M), A.sin(180 * j / pat.M) * Math.sin(lean))); return m; };

  // ---------- The arrows that arrive at the probe, tip to tail, and each antenna's size and clock
  function drawChain() {
    const c = sheet('chain'); if (!c) return; const { g, w, h } = c, amp = Math.sqrt(gain), all = here.arrows.reduce((m, [x, y]) => m + Math.hypot(x, y), 0), most = A.total(q) * (q.rows ? A.total(q.rows) : 1), size = Math.hypot(...here.sum); if (!most) return;
    const path = [[0, 0]]; for (const [x, y] of here.arrows) path.push([path.at(-1)[0] + x, path.at(-1)[1] + y]); const xs = path.map(p => p[0]), ys = path.map(p => p[1]), [a, b, l, u] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const k = Math.min((w - 40) / most, 60 / (most / s.N)), fit = Math.min(1, (w - 30) / (k * (b - a) || 1), (h - 40) / (k * (u - l) || 1)) * k, more = all > 1e-6 ? Math.min(Math.max(1, Math.min(34 * s.N / most / k, 0.8 * (h - 40) / (k * Math.max(u - l, (b - a) / 3) || 1))), 3) : 1, K = fit * (fit === k ? more : 1), at = ([x, y]) => [w / 2 + K * (x - (a + b) / 2), (h - 18) / 2 + 2 - K * (y - (l + u) / 2)];      // a curled chain may be drawn a little larger
    const tight = K * most / s.N; for (let j = 1; j < path.length; j++) { const p = at(path[j - 1]), r = at(path[j]); arrow(g, p, r, AMBER, tight > 14 ? 2.6 : 2, Math.min(9, 0.45 * tight + 2)); }
    const from = at(path[0]), to = at(path.at(-1)), none = size < 0.003 * most; if (none) dot(g, ...from, 4.5, INK.zero); else { g.save(); g.globalAlpha = 0.92; arrow(g, [from[0], from[1] + (u - l < 0.02 * most ? 9 : 0)], [to[0], to[1] + (u - l < 0.02 * most ? 9 : 0)], '#fff', 3, 11); g.restore(); dot(g, ...from, 2.6, '#fff'); }
    say(g, all < 1e-6 ? '0: a dipole sends nothing along its wire' : none ? 'closed: 0' : `${p3(amp * size)} long, squared: ${p3(gain * size * size)}`, w / 2, h - 5, { size: 15, weight: 800, align: 'center', color: none ? INK.zero : '#fff', halo: HALO });
  }
  const strip = w => ({ gap: (w - 8) / s.N, x: n => 4 + (w - 8) / s.N * (n + 0.5), top: 6, foot: 54 });
  function drawEach() {
    const c = sheet('bars'); if (!c) return; const { g, w } = c, { gap, x, top, foot } = strip(w), b = Math.min(26, gap - 3), r = Math.min(9.5, gap / 2 - 1);
    for (let n = 0; n < s.N; n++) { const X = x(n), H = (foot - top) * q.a[n], on = n === pick; g.fillStyle = '#25272c'; g.fillRect(X - b / 2, top, b, foot - top); g.fillStyle = on ? AMBER : '#c98d3c'; g.fillRect(X - b / 2, foot - H, b, H); clock(g, X, foot + 15, r, q.back[n], q.a[n], on); say(g, String(n + 1), X, foot + 39, { size: 13, align: 'center', color: on ? '#fff' : INK.soft, weight: on ? 800 : 500 }); if (on) { g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.strokeRect(X - b / 2 - 1, top - 1, b + 2, foot - top + 2); } }
  }

  // ---------- The equations, with their numbers and the lab's readings
  let lines = [], shape = '';
  const FIRST = 'left factor element panel share aim';                                                                              // what the sheet shows without a task. The rest is in the fold below
  const D_ = '\\textcolor{#9a5b00}{\\delta}', FA = '\\textcolor{#6a3fc4}{F_a}', SE = '\\textcolor{#a2521a}{S_e}', SS = '\\textcolor{#3f7d1e}{S}', dg = v => `${n_(v, 1)}°`, c3 = v => { const x = n_(v, 3); return v < 0 ? `(${x})` : x; };
  function equations() {
    const list = [], add = (key, name, num, lines, star) => list.push({ key, name, num, star, line: star, tag: '', lines }), { N, d } = s, kd = 360 * d, u = A.cos(s.p), g = F.turn(d, s.p), left = g - s.turn, element = A.ONE[s.type](u), equal = !changed() && s.taper === 'even', t0 = aim, u0 = t0 === null ? null : Math.abs(t0 - 90) < 1e-7 ? 0 : Math.cos(t0 * RAD), plainAim = t0 !== null && F.aim(d, s.turn) !== null && Math.abs(F.aim(d, s.turn) - t0) < 1e-4;
    const flat = panel() ? A.square1(q.rows, A.sin(s.p) * Math.sin(lean)) : 1, NN = N * N, about = (tx, value, got, u, how) => { const f = got / value; return { tex: tx, value, unit: u, how: Math.abs(f - 1) <= 0.002 ? how : `${how}, as a share of this`, read: () => Math.abs(f - 1) <= 0.002 ? got : { wait: `${unit[u](got)}: ${plain(f * 100, 1)}%`, skip: true } }; };
    if (!A.total(q)) return list;
    if (N > 1) {
      add('path', 'The path: how far each arrow is ahead', '30.4', [{ tex: ['\\gamma=kd\\cos\\theta', `=${dg(kd)}\\times${c3(u)}`], value: g, unit: 'deg', scale: 180, how: 'the lab compares the paths from two neighbours to the probe', read: r => 360 * (r.ways[1] - r.ways[0]) }]);
      if (!s.own) add('left', 'The path, less the clock', '30.5', [{ tex: plainAim ? [`\\gamma'=kd\\,(\\cos\\theta-\\cos\\theta_0)`, `=${dg(kd)}\\times(${n_(u, 3)}${u0 < 0 ? '+' : '-'}${n_(Math.abs(u0), 3)})`] : [`\\gamma'=kd\\cos\\theta-${D_}`, `=${dg(g)}${s.turn < 0 ? '+' : '-'}${dg(Math.abs(s.turn))}`], value: left, unit: 'deg', scale: 180, how: 'the turn from the first arrow to the second one, at the probe', read: r => 360 * (r.ways[1] - r.ways[0]) - (q.back[1] - q.back[0]) / RAD }]);
    }
    // The array factor. On the sheet, each arrow counts as 1 long
    const dots_ = () => A.measure({ ...q, type: 'dot', rows: null }, s.p, lean).S;
    if (equal && N > 1) { const v = F.factor(N, left), line = Math.abs(Math.sin(left * RAD / 2)) < 1e-6; add('factor', `The array factor: ${N} arrows on a circle`, '30.4', [{ tex: line ? [`${FA}=N^2`, `=${N}^2\\;\\text{, all in line}`] : [`${FA}=\\frac{\\sin^2(N\\gamma'/2)}{\\sin^2(\\gamma'/2)}`, `=\\frac{\\sin^2(${dg(N * left / 2)})}{\\sin^2(${dg(left / 2)})}`], value: v, unit: 'count', scale: Math.max(v, 0.01 * NN), how: `the lab adds up ${panel() ? 'one row of ' : ''}${N} arrows${s.feed === 'same' ? ', as if each were 1 long' : ', each 1 long'}`, read: dots_ }], true); }
    else if (N > 1) add('factor', 'The arrows aren’t equal: add them one by one', '30.4', [{ tex: [`${FA}=\\Big|\\sum_{n=0}^{${N - 1}}a_n\\,e^{j(n\\gamma-\\varphi_n)}\\Big|^2`], text: ' ', how: 'the sum of all arrows at the probe. There’s no short formula for it', read: () => ({ wait: unit.count(dots_()), skip: true }) }]);
    const Fa = equal ? F.factor(N, left) : dots_(), much = pat.top || 1, all = element * Fa * flat;
    if (s.type !== 'dot') add('element', 'One antenna times the arrangement', '30.3', [{ tex: s.type === 'half' ? [`${SE}=\\frac{\\cos^2(\\frac{\\pi}{2}\\cos\\theta)}{\\sin^2\\theta}`] : [`${SE}=\\sin^2\\theta`, `=${n_(A.sin(s.p), 3)}^2`], value: element, unit: 'count', scale: 1, how: 'one dipole alone, at the probe', read: () => A.measure({ ...A.build({ N: 1, d, turn: 0, type: s.type }) }, s.p).S }, { tex: [`${SS}=${SE}\\,${FA}`, `=${p4(element)}\\times${p4(Fa)}${panel() ? `\\times${p4(flat)}` : ''}`], value: all, unit: 'count', scale: Math.max(all, 0.01 * much), how: 'the lab adds up all arrows at the probe', read: r => r.S }]);
    else if (panel()) add('panel', 'A panel: rows times columns', '30.3', [{ tex: [`${SS}=${FA}(\\text{along the row})\\times ${FA}(\\text{across})`, `=${p4(Fa)}\\times${p4(flat)}`], value: all, unit: 'count', scale: Math.max(all, 0.01 * much), how: `the lab adds up all ${NN} arrows at the probe`, read: r => r.S }]);
    const whole = Math.abs(2 * d - Math.round(2 * d)) < 1e-9;
    if (s.feed === 'same' && N > 1) { // the lecture shares the power of one antenna between all of them
      const many = s.type === 'dot' ? F.directivity(q) : mean / ALONE[s.type], simple = s.type === 'dot' && !panel() && whole && equal, top_ = s.type === 'dot' ? panel() ? SS : FA : SS, v = all / many;
      add('share', 'With the same total power as one antenna', '', [{ tex: [`\\frac{${SS}}{S_1}=\\frac{${top_}}{${simple ? 'N' : 'P/P_1'}}`, `=\\frac{${p4(all)}}{${p4(many)}}`], value: v, unit: 'fold', scale: Math.max(v, 0.01 * much / many), how: simple ? `each one gets a share of 1/${N}. S₁: one antenna with all the power` : `P/P₁: the power they’d send together with arrows 1 long${s.type === 'dot' ? '' : ', added up by the lab'}`, read: r => gain * r.S }]);
    }
    // The beam
    if (N > 1 && !changed() && plainAim) {
      const early = s.turn < 0;
      add('aim', 'Where all arrows are in line', '30.5', [{ tex: [`${D_}=kd\\cos\\theta_0`, `\\;\\Rightarrow\\;\\cos\\theta_0=\\frac{${dg(s.turn)}}{${dg(kd)}}`], value: t0, unit: 'deg', scale: 90, how: 'where the lab finds the longest chain', read: () => A.longest(q, t0) }, { tex: [`\\frac{d\\cos\\theta_0}{c}`, `=\\frac{${n_(d * 25, 2)}\\;\\text{mm}\\times${c3(u0)}}{3\\times10^8\\;\\text{m/s}}`], value: d * A.LAMBDA * u0 / A.C, unit: 'ps', how: `the delay to set from one antenna to the next, at 12 GHz${early ? '. Below zero: earlier' : ''}`, bare: true, read: () => ({ wait: '–', skip: true }) }]);
      if (pat.width !== null && s.taper === 'even' && Math.abs(t0 - 90) < (N < 4 ? 15 : s.type === 'dot' ? 61 : 40) && Math.abs(pat.main.t - t0) < 4) add('width', 'How wide the beam is', '30.2', [about([`\\beta\\simeq0.88\\,\\frac{\\lambda}{\\ell\\,\\sin\\theta_0}`, `=\\frac{0.88}{${n_(N * d, 3)}\\times${n_(A.sin(t0), 3)}}\\;\\text{rad}`], F.width(N, d, t0), pat.width, 'deg', 'the width at half the power')]);
      if (equal) { const [r, l] = F.nulls(N, d, t0), find = t => A.read({ ...q, type: 'dot', rows: null }, 0, t0).lows.reduce((m, p) => Math.abs(p.t - t) < Math.abs(m - t) ? p.t : m, 999), row = (t, m) => ({ tex: [`\\cos\\theta=\\cos\\theta_0${m > 0 ? '+' : '-'}\\frac{\\lambda}{Nd}`, `=${n_(u0, 3)}${m > 0 ? '+' : '-'}${n_(1 / (N * d), 3)}`], value: t, unit: 'deg', scale: 90, how: `the first null to the ${m > 0 ? 'right' : 'left'} of the beam`, read: () => find(t) }), both = [r === null ? null : row(r, 1), l === null ? null : row(l, -1)].filter(Boolean); if (both.length) add('nulls', `Where the chain closes: ${N} turns make 360°`, 'Extra', both); }
      if (panel() && others.length) add('beams', 'All arrows in line again: another beam', '30.4', [{ tex: [`\\text{in steps of }\\frac{\\lambda}{d}=${n_(1 / d, 3)}\\text{, in both directions}`], text: ' ', how: 'the strongest other beam above the panel, against this one', read: () => ({ wait: share(Math.max(...others.map(b => A.power(q, b.u, b.v))) / pat.top), skip: true }) }]);
      else if (!panel()) { const more = F.others(d, t0), clear = F.clear(N, t0), out = !edges.length; add('beams', more.length ? `All arrows in line again${s.type === 'dot' ? ': another beam' : ''}` : out ? 'No second beam' : 'The edge of a second beam', '30.4', more.length ? more.slice(0, 4).map(t => { const m = Math.round((A.cos(t) - u0) * d); return { tex: [`\\cos\\theta=\\cos\\theta_0${m > 0 ? '+' : '-'}${Math.abs(m) > 1 ? Math.abs(m) : ''}\\frac{\\lambda}{d}`, `=${n_(u0, 3)}${m > 0 ? '+' : '-'}${n_(Math.abs(m) / d, 3)}`], value: t, unit: 'deg', scale: 90, how: 'where the lab finds this one', read: () => A.longest(q, t) }; }) : [{ tex: [`d\\le\\Big(1-\\frac1N\\Big)\\frac{\\lambda}{1+|\\cos\\theta_0|}`, `=${n_(clear, 3)}\\,\\lambda`], text: ' ', how: out ? 'up to this spacing, the whole second beam stays out' : `further apart than this, its edge comes in. At ${n_(F.least(d, t0), 3)} λ, it’s there at full strength`, read: () => ({ wait: `${n_(d, 3)} λ`, skip: true, ok: out && !pat.beams.length }) }]); }
    }
    // Directivity
    const D = pat.top / mean; if (pat.top > 1e-6 && pat.main) {
      const v = s.type === 'dot' ? pat.top / F.directivity(q) : null; add('D', 'Directivity: the beam against sending evenly', '29.2', [{ tex: s.type === 'dot' && !panel() && whole && equal ? ['D=\\frac{4\\pi}{\\Omega_p}=N', '\\;\\text{, for }d=\\tfrac{\\lambda}{2},\\,\\lambda,\\,\\tfrac{3\\lambda}{2}\\ldots'] : ['D=\\frac{4\\pi}{\\Omega_p}', '=\\frac{S_{max}}{\\text{average over the sphere}}'], ...v === null ? { text: ' ', how: 'the lab adds up the power over the whole sphere', read: () => ({ wait: unit.count(D), skip: true }) } : { value: v, unit: 'count', how: 'the lab adds up the power over the whole sphere', read: () => D } }]);
      if (panel() && s.type === 'dot' && s.taper === 'even' && !changed() && !s.turn && !s.turn2 && N > 3 && d < 0.95) add('area', 'Directivity goes with the area', '30.2', [about(['D\\simeq\\frac12\\cdot\\frac{4\\pi A}{\\lambda^2}', `=2\\pi\\times(${n_(N * d, 3)})^2`], TAU * (N * d) ** 2, D, 'count', 'half, because these antennas send half of it down')]);
    }
    return list;
  }
  function writeEquations() {
    if (cover) lines = []; else {
      const every = equations(), take = keys => every.filter(e => keys.split(' ').includes(e.key)), first = focus && take(focus).length ? take(focus) : take(FIRST), rest = every.filter(e => !first.includes(e));
      lines = listEquations($('equations'), first, true); $('more').hidden = !rest.length; if ($('more').open) lines = lines.concat(listEquations($('more-equations'), rest, true));
      compare(lines, here, true, 1); for (const l of lines) l.eChip.hidden = !!l.bare;
    }
    const html = cover ? '<b>First your prediction.</b> Then the equations appear here, with your numbers.' : !A.total(q) ? '<b>All antennas are off.</b>' : '<b>Ideal antennas, at one frequency.</b> The dark boxes are the lab’s own readings, and each arrow counts as 1 long here.'; if (shape !== html) { shape = html; $('verdict').innerHTML = html; }
  }

  // ---------- Drawing: the waves run, everything else only when it changes
  let raf = 0, last = 0, stale = true, turned3 = true, goal = null, rough = 0;
  const seen = { waves: true };
  const moving = () => running && show.low === 'waves' && !hides('beam') && seen.waves;
  const frame = now => {
    raf = 0; const dt = Math.min(60, Math.max(0, now - last)) / 1000; last = now;
    if (goal) { const f = still.matches ? 1 : 1 - Math.exp(-9 * dt); view.yaw += (goal[0] - view.yaw) * f; view.pitch += (goal[1] - view.pitch) * f; if (Math.abs(goal[0] - view.yaw) + Math.abs(goal[1] - view.pitch) < 0.004) { [view.yaw, view.pitch] = goal; goal = null; } turned3 = true; } else if (turning) { view.yaw += 0.35 * dt; turned3 = true; }
    if (sweep !== null) { sweep += dt; set('aim', 90 - 45 * Math.sin(sweep * 0.9)); update('array', true); }
    if (moving()) phase = (phase + 0.7 * dt) % 1;
    const quick = sweep !== null || now < rough; if (stale || turned3) drawSpace(quick); if (stale) { drawGraph(); drawChain(); drawEach(); } if (stale || moving()) drawWaves(quick);
    const again = stale && now < rough; stale = turned3 = false; if ((moving() || turning || goal || sweep !== null) && !raf) raf = requestAnimationFrame(frame); else if (again) setTimeout(() => { sea = skin = null; refresh(); }, 160);
  };
  const go = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }, refresh = () => { stale = true; go(); }, return3 = () => { turned3 = true; go(); };
  function halt() { if (sweep === null) return; sweep = null; $('sweep').setAttribute('aria-pressed', false); s.turn = Math.round(360 * s.d * A.cos(Math.round(aim)) * 1e4) / 1e4 || 0; update('array'); }
  function turnTo(name) { const [yaw, pitch] = VIEWS[name]; turning = false; $('turn-it').setAttribute('aria-pressed', false); goal = [yaw + TAU * Math.round((view.yaw - yaw) / TAU), pitch]; return3(); }
  function showRun() { const wait = hides('beam') && show.low === 'waves'; $('go').disabled = wait; put($('go'), wait ? 'First your prediction' : running && show.low === 'waves' ? 'Stop the waves' : small.matches ? 'Run the waves' : 'Let the waves run'); }

  // ---------- Events
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const D = b.dataset;
    if (D.form) { halt(); s.form = D.form; if (panel()) s.a = s.own = null; update('array'); }
    if (D.type) { halt(); s.type = D.type; if (s.d < least()) s.d = least(); update('array'); }
    if (D.feed) { halt(); s.feed = D.feed; update('array'); }
    if (D.scale) { show.dB = D.scale === 'dB'; skin = null; update('words'); }
    if (D.taper) { halt(); s.taper = D.taper; s.a = null; if (D.taper === 'even') s.own = null; update('array'); }
    if (D.low) { show.low = D.low; update('words'); }
    if (D.key) { show[D.key] = !show[D.key]; skin = null; update('words'); }
    if (D.view) turnTo(D.view);
  });
  $('each-fold').addEventListener('click', () => { show.each = !show.each; update('words'); });
  $('sweep').addEventListener('click', () => { if (sweep !== null) { halt(); return; } if (still.matches) { set('aim', aim === 60 ? 120 : 60); update('array'); return; } sweep = Math.asin(cap((90 - (aim ?? 90)) / 45, -1, 1)) / 0.9; $('sweep').setAttribute('aria-pressed', true); go(); });
  $('turn-it').addEventListener('click', () => { turning = !turning; goal = null; $('turn-it').setAttribute('aria-pressed', turning); go(); });
  $('go').addEventListener('click', () => { if (show.low !== 'waves') { show.low = 'waves'; running = true; update('words'); } else running = !running; showRun(); go(); });
  $('to-beam').addEventListener('click', () => { halt(); s.p = Math.round(100 * pat.main.t) / 100; update('probe'); });
  $('more').addEventListener('toggle', () => { writeEquations(); });
  for (const key of ['N', 'd', 'turn', 'aim', 'turn2', 'a', 'own']) wire(key, quick => { if (quick) rough = performance.now() + 120; update('array', quick); });
  $('walk').addEventListener('input', e => { halt(); set('p', snap(90 - e.target.value, 0.3)); update('probe', true); }); $('walk').addEventListener('change', () => update('probe'));
  for (const [id, way] of [['left', 1], ['right', -1]]) $(id).addEventListener('click', () => { halt(); set('p', s.p + way); update('probe'); });
  const snap = (t, reach = 0.8) => { t = cap(t, 0, 180); const near = [...pat.peaks, ...pat.lows].reduce((m, p) => Math.abs(p.t - t) < Math.abs(m - t) ? p.t : m, 999); return !cover && Math.abs(near - t) < reach ? near : Math.round(2 * t) / 2; };      // the probe finds a null or a peak close by

  // Turn the picture by dragging it, or drag the probe or the tip of the beam
  const SOFT = ['view', 'far', 'tap'];                                                                                             // here, a finger may also want to scroll the page
  const inside = (c, e) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function handle(id, { grab, drag, cursor }) { // a finger that starts on a handle moves it, and otherwise it may scroll the page
    const c = $(id); let on = null, at = null, sure = false;
    c.addEventListener('pointerdown', e => { if (on) return; const p = inside(c, e), touch = e.pointerType === 'touch'; on = grab(...p, touch); if (!on) return; if (on !== 'tap') halt(); held = on; at = p; sure = !touch || !SOFT.includes(on); c.setPointerCapture(e.pointerId); if (sure && on !== 'view') drag(on, ...p, p); });
    c.addEventListener('pointermove', e => { const p = inside(c, e); if (!on) { if (e.pointerType !== 'touch') c.style.cursor = cursor[grab(...p, false)] || ''; return; } if (sure ||= on !== 'tap' && Math.abs(p[0] - at[0]) > 6) { drag(on, ...p, at); at = p; } });
    for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, e => { if ((on === 'far' || on === 'tap') && !sure && n === 'pointerup') drag(on, ...inside(c, e), at); if (on && on !== 'view') update(on === 'beam' || on === 'each' ? 'array' : 'probe'); on = held = null; });
    c.addEventListener('touchstart', e => { const f = e.touches[0], what = grab(...inside(c, f), true); if (what && !SOFT.includes(what)) e.preventDefault(); }, { passive: false });
  }
  const close = (p, x, y, most) => Math.hypot(p[0] - x, p[1] - y) < most ? Math.hypot(p[0] - x, p[1] - y) : Infinity;
  const steer = t => { set('aim', Math.abs(t - 90) < 1.5 ? 90 : Math.round(cap(t, 0, 180))); rough = performance.now() + 120; update('array', true); }, probe = t => { set('p', snap(t)); update('probe', true); }, canSteer = () => !hides('beam') && aim !== null && s.N > 1;
  const nearest = (x, y, touch, P, T) => { const most = touch ? 30 : 17, a = close(P, x, y, most), b = canSteer() ? close(T, x, y, most) : Infinity; return a === Infinity && b === Infinity ? null : a <= b ? 'probe' : 'beam'; };
  const inPlane = (x, y) => { // the direction in the plane of the probe's circle. If one looks at that plane from its edge, only left and right count, and from the end of the row there's none
    const { from: a, way: b } = cam.ray(x, y), n = [0, Math.cos(lean), -Math.sin(lean)], down = b[1] * n[1] + b[2] * n[2]; if (Math.abs(cam.n[1] * n[1] + cam.n[2] * n[2]) < 0.2) return Math.abs(cam.u[0]) > 0.5 ? Math.acos(cap((x - cam.cx) / (cam.S * FAR * cam.u[0]), -1, 1)) / RAD : null;
    const t = -(a[1] * n[1] + a[2] * n[2]) / down, X = a[0] + t * b[0], Z = (a[1] + t * b[1]) * Math.sin(lean) + (a[2] + t * b[2]) * Math.cos(lean); return Math.atan2(Math.max(0, Z), X) / RAD;
  };
  const onBall = (x, y) => { const { from: a, way: b } = cam.ray(x, y), bb = b[0] ** 2 + b[1] ** 2 + b[2] ** 2, ab = a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cc = a[0] ** 2 + a[1] ** 2 + a[2] ** 2 - TIP ** 2, D = ab * ab - bb * cc, t = (-ab - Math.sqrt(Math.max(0, D))) / bb, p = a.map((v, j) => v + t * b[j]), r = Math.hypot(...p); return p.map(v => v / r); };
  handle('space', {
    grab: (x, y, touch) => cam ? Math.abs(cam.n[0]) < 0.97 && nearest(x, y, touch, screen(spot(s.p, FAR)), screen(spot(aim ?? 90, aim === null ? 1 : tipAt()))) || 'view' : null, cursor: { probe: 'grab', beam: 'grab', view: '' },
    drag(on, x, y, at) {
      if (on === 'view') { goal = null; if (turning) { turning = false; $('turn-it').setAttribute('aria-pressed', false); } view.yaw -= (x - at[0]) * 0.0085; view.pitch = cap(view.pitch + (y - at[1]) * 0.0085, -Math.PI / 2, Math.PI / 2); return3(); return; }
      if (on === 'beam' && panel()) { const [a, b] = onBall(x, y), near = v => Math.abs(v) < 0.02 ? 0 : v; s.turn = Math.round(360 * s.d * near(a) * 10) / 10 || 0; s.turn2 = Math.round(cap(360 * s.d * near(b), -180, 180) * 10) / 10 || 0; rough = performance.now() + 120; update('array', true); return; }
      const t = inPlane(x, y); if (t !== null) (on === 'beam' ? steer : probe)(t);
    },
  });
  { const place = (t, r) => { const c = boxes.get($('waves')), { y0, x0, R } = frame2(c.w, c.h); return [x0 + (R - r) * A.cos(t), y0 - (R - r) * A.sin(t)]; }, turn = (x, y) => { const c = boxes.get($('waves')), { y0, x0 } = frame2(c.w, c.h); return Math.atan2(Math.max(0, y0 - y), x - x0) / RAD; };
    handle('waves', { grab: (x, y, touch) => nearest(x, y, touch, place(s.p, 0), place(aim ?? 90, 14)), cursor: { probe: 'grab', beam: 'grab' }, drag: (on, x, y) => (on === 'beam' ? steer : probe)(turn(x, y)) }); }
  handle('graph', { grab: () => 'far', cursor: { far: 'ew-resize' }, drag: (on, x) => { const c = boxes.get($('graph')); probe(plot(c.w, c.h).back(x)); } });
  handle('bars', { // up and down on a bar: its size. To the sides on a clock: its own turn. A finger first chooses a bar, and then moves it
    grab: (x, y, touch) => { const c = boxes.get($('bars')), t = strip(c.w), n = cap(Math.floor((x - 4) / t.gap), 0, s.N - 1); if (!held) lastBar = [n, y > t.foot + 2 ? 'own' : 'a']; return touch && n !== pick ? 'tap' : 'each'; }, cursor: { each: 'pointer' },
    drag(on, x, y, at) { const t = strip(boxes.get($('bars')).w); pick = lastBar[0]; if (on === 'tap') { update('words'); return; } if (lastBar[1] === 'a') set('a', Math.round(20 * cap((t.foot - y) / (t.foot - t.top), 0, 1)) / 20); else if (x !== at[0]) set('own', cap((s.own?.[pick] || 0) + 2 * (x - at[0]), -180, 180)); rough = performance.now() + 120; update('array', true); },
  });
  let lastBar = [0, 'a'];
  $('space').addEventListener('keydown', e => { const k = { ArrowLeft: [0.1, 0], ArrowRight: [-0.1, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key]; if (!k) return; e.preventDefault(); goal = null; view.yaw += k[0]; view.pitch = cap(view.pitch + k[1], -Math.PI / 2, Math.PI / 2); return3(); });
  $('bars').addEventListener('keydown', e => { const x = { ArrowLeft: -1, ArrowRight: 1 }[e.key], y = { ArrowUp: 0.1, ArrowDown: -0.1 }[e.key]; if (!x && !y) return; e.preventDefault(); if (x || pick === null) pick = cap((pick ?? (x > 0 ? -1 : s.N)) + (x || 0), 0, s.N - 1); if (y) set('a', q.a[pick] + y); update('array'); });

  function uncover() { if (!cover) return; cover = null; update('array'); }
  taskBar(({ task: set_, to }, byGuess) => {
    const { cover: hide = 'all', ...rest } = JSON.parse(set_), guessed = byGuess || $('task-guess').querySelector('[aria-pressed=true]') || !$('task-a').hidden;
    choose({ look: 'angle', ...rest, cover: guessed || hide === 'no' ? null : hide }); if (!byGuess) $(to || (small.matches ? 'picture' : 'bench')).scrollIntoView();
  });
  $('task-guess').addEventListener('click', e => { if (e.target.closest('button')) uncover(); }); $('task-check').addEventListener('click', uncover); $('unveil').addEventListener('click', uncover);

  // ---------- Start
  texOnPage(); recall(); showRun(); update('array');
  const resized = new ResizeObserver(list => { for (const e of list) boxes.set(e.target, { w: e.contentRect.width, h: e.contentRect.height }); fit(lines); sea = null; refresh(); });
  for (const id of ['space', 'waves', 'graph', 'chain', 'bars']) resized.observe($(id));
  new IntersectionObserver(([e]) => { seen.waves = e.isIntersecting; if (seen.waves) go(); }).observe($('waves'));
  document.fonts?.ready.then(() => fit(lines)); document.fonts?.load('italic 17px KaTeX_Math').then(refresh, () => {}); document.fonts?.load('17px KaTeX_Main').then(refresh, () => {});
}
