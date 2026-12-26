// Lab 14, the page: the settings, the pipe from above, in 3D and from its end, the triangle, the graphs, and the equations beside the
// lab's readings. The physics is in guide-engine.js, the 3D items in space-view.js, and what the labs share in lab-kit.js.
{
  const G = GuideEngine, V = SpaceView, { $, INK, neat, round3, plain, unit, number, put, fill, n_, boxes, sheet, stroke, say, dot, listEquations, compare, fit, texOnPage, taskBar } = LabKit;
  const still = matchMedia('(prefers-reduced-motion: reduce)'), phone = matchMedia('(max-width: 680px)'), RAD = Math.PI / 180, TAU = 2 * Math.PI, HALO = 'rgba(25,26,29,.82)';
  // Colours as in the videos: E and the rays amber, H teal, the metal grey, angles orchid, zero coral, envelopes white. In the pictures, no field is
  // grey (violet-grey in a filling), towards you is amber, and away from you is nearly black
  const AMBER = '#ffb347', TEAL = '#5fd0b8', ORCHID = '#f2a0dc', CORAL = '#ff8090', METAL = '#8b919c', ORANGE = '#ff8f4d', RGB = { E: V.AMBER, H: V.TEAL, metal: [139, 145, 156], pale: [195, 202, 211], zero: [84, 87, 97], away: [10, 10, 13], zeroIn: [96, 86, 118], awayIn: [18, 12, 28] };

  // ---------- State. `exp` is the experiment, and each has its own frequency: f in the pipe and for the crossing waves, fp for the pulse, fb
  // for the box (all in GHz), fm for the tunnel (MHz). Lengths in mm, in the tunnel in m. `sheet` is null without a sheet of metal, or the number of the
  // zero line it lies on, or 'x' if it lies anywhere else, at height xs. `cover` holds what a task hides until there's a prediction:
  // p the wave in the picture, h the arrows of H, r the readings, t the triangle, g the graph, c the clock, q only the equations. `first` is the
  // page as it opens: only the pipe, its frequency and one question. `see` lists the extras that a task uses: tri the triangle, strip the wave without
  // walls, inset the pipe from its end, and quiet, if the picture mustn't say yet where the power goes. Null shows them all
  const start = { exp: 'pipe', f: 10, fp: 10, fb: 9, fm: 100, th: 41, a: 22.86, b: 10.16, er: 1, mode: 'TE10', d: 30, w: 1, z: 60, zt: 15, xs: 15, sheet: null, walls: 0 }, s = { ...start }, show = { H: false, rays: false, crest: false };
  const KNOBS = { th: [10, 85, 1, '°'], f: [2, 20, 0.1, ' GHz'], fp: [7, 16, 0.1, ' GHz'], w: [1, 3, 0.5, ' ns'], fb: [5, 20, 0.05, ' GHz'], d: [10, 60, 0.1, ' mm'], fm: [1, 120, 1, ' MHz'], a: [10, 70, 0.5, ' mm'], b: [5, 35, 0.5, ' mm'], er: [1, 10, 0.25, ''], z: [0, 100, 1, ' mm'], zt: [0, 50, 0.5, ' m'], xs: [-10, 36, 0.1, ' mm'] };
  const MODES = { TE10: ['TE', 1, 0], TE20: ['TE', 2, 0], TE01: ['TE', 0, 1], TE11: ['TE', 1, 1], TM11: ['TM', 1, 1] }, LOW = '₀₁₂₃₄₅₆₇₈₉', nameOf = ([k, m, n]) => k + LOW[m] + LOW[n], BOOK = { a: 0.02286, b: 0.01016, er: 1 };
  const OPEN = 8;      // the frequency of the page as it opens, in GHz: neither of the two that the question asks about
  const view = { name: 'above', yaw: -0.5, pitch: 0.55 };
  let r = {}, turn = 0, now_ = 0, playing = false, tab = 'along', cover = '', focus = null, rows = null, see = null, all_ = false, lines = [], spare = 0, paper = true, verdict = '', held = null, moved = false, close_ = false, heard = new Set(), paced = new Set(), lastBox = '', lastLong = '', slow_ = 1, first = false, fresh = false, tabs_ = false;      // `fresh`: nobody has set the frequency yet
  const LOUD = 40, GLOW = 25, sees = what => first ? what === 'strip' || what === 'quiet' : see ? see.includes(what) : what !== 'quiet';      // how many times stronger than without end walls: the top of both graphs, and full amber in the picture
  const cap = (v, a, b) => Math.min(b, Math.max(a, v)), is = (...list) => list.includes(s.exp), hid = c => cover.includes(c), tunnel = () => is('tunnel'), long = () => is('pipe', 'tunnel');
  const pipe = () => tunnel() ? { a: 10, b: 5, er: 1 } : is('pulse') ? BOOK : { a: s.a / 1e3, b: s.b / 1e3, er: is('cross') ? 1 : s.er }, modeName = () => is('tunnel', 'pulse', 'cross') ? 'TE10' : is('box') && s.mode === 'TM11' ? 'TE11' : s.mode, mode = () => MODES[modeName()], freq = () => is('tunnel') ? s.fm * 1e6 : (is('pulse') ? s.fp : is('box') ? s.fb : s.f) * 1e9, probe = () => tunnel() ? s.zt : s.z / 1e3, upright = () => !mode()[2];
  const wide_ = () => $('of-size').open || s.a > 24, length = () => tunnel() ? 53 : wide_() ? 0.212 : 0.106, solved = () => tunnel() ? 60 : wide_() ? 0.36 : 0.2, edge = () => long() && Math.abs(freq() / r.fc - 1) < 4e-3, probing = () => tunnel() || long() && (!r.runs && !edge() || first || $('of-probe').open || !!rows && rows.includes('here')), sheetAt = () => s.sheet === null ? null : s.sheet === 'x' ? s.xs / 1e3 : s.sheet * r.gap;
  const sup = '⁰¹²³⁴⁵⁶⁷⁸⁹', two = v => Number(v.toPrecision(2));
  unit.speed = v => `${(v / 1e8).toFixed(2)} × 10${sup[8]} m/s`; unit.light = v => (v / G.C0 < 99.95 ? round3(v / G.C0) : (v / G.C0).toFixed(0)) + ' c'; unit.deg = v => neat(plain(v, 1)) + '°'; unit.mm = v => (v < 0.09995 ? round3(v * 1e3) : (v * 1e3).toFixed(0)) + ' mm'; unit.metre = v => round3(v) + ' m'; unit.span = v => tunnel() ? unit.metre(v) : unit.mm(v);
  unit.GHz = v => (v / 1e9).toFixed(2) + ' GHz'; unit.MHz = v => (v / 1e6).toFixed(2) + ' MHz'; unit.freq = v => tunnel() ? unit.MHz(v) : unit.GHz(v); unit.perM = v => round3(v) + ' rad/m'; unit.np = v => round3(v) + ' Np/m'; unit.nano = v => (v * 1e9).toFixed(2) + ' ns';
  unit.share = v => { const a = Math.abs(v); return a >= 0.0995 ? (100 * v).toFixed(0) + '%' : a >= 0.005 ? plain(100 * v, 1) + '%' : a < 1e-9 ? 'nothing' : '1/' + (1 / a > 1e6 ? 'over a million' : String(two(1 / a)).replace(/^(\d{2,})(\d{3})$/, '$1\u202f$2')); }; unit.part = v => neat((100 * v).toFixed(1).replace(/\.0$/, '')) + '%'; unit.signed = v => neat((Math.abs(v) < 5e-4 ? 0 : v).toFixed(3));

  // ---------- Work out what has changed: 'all', only the 'probe', or only the 'words'
  let written = 0, later = 0, pulse_ = null, sweep_ = null;
  function update(what, quick = false) {
    if (what === 'all') {
      const p = pipe(), f = freq(); image = null;
      if (is('cross')) { const k = TAU * f / G.C0, th = s.th * RAD, up = G.zeroLines(k, th, 0.12 / Math.max(0.17, Math.sin(th))); r = { k, th, gap: up[1], lines: up.length, lambda: G.C0 / f }; }
      if (long()) { r = G.run(p, mode(), f, solved()); r.count = G.count(p, f); r.open = r.u / f; }
      if (is('pulse')) { const key = `${s.fp},${s.w}`; if (!pulse_ || pulse_.key !== key) { const q = G.pulse(BOOK, MODES.TE10, f, { width: s.w * 1e-9 }), { speed } = G.track(q), c = G.chain(q, f), born = c.lives.find(([a]) => q.times[a] > 1.3 * q.before) || c.lives[c.lives.length - 1] || [0, 1]; pulse_ = { key, ...q, marks: c.places, lives: c.lives, crest: speed, one: [born[0] + 2, born[0] + born[1] >> 1, born[1] - 2].map(j => q.times[cap(j, 0, q.times.length - 1)]) }; } r = pulse_; now_ = cap(now_, from_(), r.end); }
      if (is('box')) { const key = [p.a, p.b, p.er, modeName(), s.d].join(); if (!sweep_ || sweep_.key !== key) sweep_ = { key, ...G.sweep(p, mode(), s.d / 1e3, 5e9, 20e9) }; if (lastBox !== key) { heard = new Set(); lastBox = key; } r = { ...sweep_, now: G.box(p, mode(), f, s.d / 1e3), fc: G.cutoffK(p, mode()) * G.speed(p) / TAU }; r.push = G.openEnds(p, mode()); const o = G.run(p, mode(), f, 0.1); r.times = r.now.most / r.push(f); r.free = o.runs ? o.crest : NaN; hear(s.fb); if (tab === 'lengths') pace_(p, f); r.loud = Math.min(1, r.times / GLOW); }
    }
    if (is('cross')) { const x = sheetAt(); r.change = x === null ? 0 : G.sheetChange(r.k, r.th, x, 0.03); }
    if (long()) { const q = G.at(r.wave, probe()); r.here = Math.hypot(...q); r.phasor = q; }
    showSettings(); showNow(); refresh();
    clearTimeout(later); if (quick && performance.now() - written < 140) { later = setTimeout(() => update('words'), 150); return; }
    written = performance.now(); writeEquations(); if (!quick) remember();
  }
  let last_ = null; function hear(f) { const a = Math.round(f * 20); if (last_ !== null && Math.abs(a - last_) < 60 && held !== 'jump') for (let j = Math.min(a, last_); j <= Math.max(a, last_); j++) heard.add(j); else heard.add(a); last_ = a; }     // the part of the graph that you've tuned through
  let length_ = null; function pace_(p, f) { // the same for the length of the box, at one frequency
    const key = [p.a, p.b, p.er, modeName(), s.fb].join(); if (!length_ || length_.key !== key) { const q = G.lengths(p, mode(), f, 0.01, 0.06); length_ = { key, ...q }; } r.L = length_;
    if (lastLong !== key) { paced = new Set(); lastLong = key; last_d = null; } const a = Math.round(s.d * 4); if (last_d !== null && Math.abs(a - last_d) < 60 && held !== 'jump') for (let j = Math.min(a, last_d); j <= Math.max(a, last_d); j++) paced.add(j); else paced.add(a); last_d = a;
  } let last_d = null;
  const from_ = () => r.start * 0.45;
  // The power along the pipe at the place z, from E and H at 48 places across it, averaged over a cycle. The second number is what they'd carry in step
  function carry(z) { const F = pattern(), p = pipe(), X = G.at(r.wave, z), dX = G.slope(r.wave, z); let flow = 0, most = 0; for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) { const { E, H } = F(p.a * (i + 0.5) / 8, p.b * (j + 0.5) / 6, X, dX), re = (a, b) => a[0] * b[0] + a[1] * b[1]; flow += re(E[0], H[1]) - re(E[1], H[0]); most += Math.hypot(...E[0], ...E[1]) * Math.hypot(...H[0], ...H[1]); } return [flow, most]; }
  function power() { const [a, b] = carry(0), [c, d] = carry(probe()); if (a / b < 0.02 && !(c / d > 0.02)) return 'none'; const q = c / a; return Math.abs(q - 1) < 0.01 ? 'all of it' : unit.share(q); }

  // ---------- Settings and readings on the page
  const word = v => neat(plain(v, 2)), value = key => key === 'xs' ? (sheetAt() ?? s.xs / 1e3) * 1e3 : s[key];
  function set(key, v) {
    const [a, b] = KNOBS[key]; v = Math.round(cap(v, a, b) * 100) / 100 || 0;
    if ((key === 'th' || key === 'f') && s.exp === 'cross' && typeof s.sheet === 'number') { s.xs = Math.round(sheetAt() * 1e5) / 100; s.sheet = 'x'; }
    if (key === 'f') fresh = false; s[key] = v; if (key === 'xs') s.sheet = 'x'; if (key === 'd' && is('box')) tab = 'lengths'; if (key === 'fb' && is('box')) tab = 'tuning'; if (key === 'z' || key === 'zt') moved = true;
  }
  function wire(key) {
    const box = $(key), bar = $(key + '-r'), act = quick => update(key === 'z' || key === 'zt' || key === 'xs' ? 'probe' : 'all', quick);
    bar.addEventListener('input', () => { set(key, +bar.value); act(true); }); bar.addEventListener('change', () => act(false));
    box.addEventListener('focus', () => box.select()); box.addEventListener('keydown', e => { if (e.key === 'Enter') box.blur(); });
    box.addEventListener('change', () => { const v = number(box.value); if (!Number.isNaN(v)) { held = 'jump'; set(key, v); act(false); held = null; } box.blur(); showSettings(); });
  }
  const press = (list, on) => { for (const b of document.querySelectorAll(list)) b.setAttribute('aria-pressed', on(b)); }, hideIf = (id, off) => { $(id).hidden = off; };
  const TABS = { cross: ['across'], pipe: ['along', 'modes', 'speeds'], tunnel: ['along', 'modes', 'speeds'], pulse: ['end'], box: ['tuning', 'lengths'] }, FEW = ['modes', 'speeds'];
  function showSettings() {
    for (const [key, k] of Object.entries(KNOBS)) { const box = $(key), bar = $(key + '-r'), v = value(key); if (document.activeElement !== box) box.value = word(v); bar.value = v; fill(bar); bar.setAttribute('aria-valuetext', word(v) + k[3]); }
    const lab = $('lab'); lab.dataset.exp = s.exp; for (const el of document.querySelectorAll('[data-in]')) el.hidden = !el.dataset.in.split(' ').includes(s.exp);
    if (!TABS[s.exp].includes(tab)) tab = TABS[s.exp][0]; if (!is('pipe', 'tunnel')) view.name = 'above';
    press('[data-exp]', b => b.dataset.exp === s.exp); press('[data-f]', b => +b.dataset.f === s.f); press('[data-fp]', b => +b.dataset.fp === s.fp); press('[data-fm]', b => +b.dataset.fm === s.fm); press('[data-er]', b => +b.dataset.er === s.er); press('[data-mode]', b => b.dataset.mode === modeName()); $('tm').hidden = is('box'); press('[data-view]', b => b.dataset.view === view.name); press('[data-tab]', b => b.dataset.tab === tab); press('[data-sheet]', b => b.dataset.sheet === (s.sheet === null ? 'none' : s.sheet === 'x' ? '' : 'line')); press('[data-close]', b => !!+b.dataset.close === close_);
    for (const b of document.querySelectorAll('[data-tab]')) b.hidden = !TABS[s.exp].includes(b.dataset.tab) || TABS[s.exp].length < 2 || long() && !tabs_; hideIf('more-tabs', !long() || tabs_ || first);
    $('key-H').setAttribute('aria-pressed', show.H); $('key-rays').setAttribute('aria-pressed', show.rays); $('key-crest').setAttribute('aria-pressed', show.crest); $('book').setAttribute('aria-pressed', s.a === start.a && s.b === start.b);
    hideIf('key-H', !long() || hid('h') || first); $('ask').hidden = !first; for (const b of document.querySelectorAll('.later')) b.hidden = first; $('lab').classList.toggle('alone', !paper); put($('open-eq'), paper ? 'Hide the equations' : first ? 'Show all readings, and the equations' : 'Show the equations'); $('open-eq').setAttribute('aria-expanded', paper); hideIf('key-rays', !(long() && view.name === 'above' && upright() && (r.runs || edge())) && !is('cross')); hideIf('key-crest', !is('pulse'));
    hideIf('k-xs', !is('cross') || s.sheet === null); if (s.walls) hideIf('of-sheet', true); hideIf('of-tri', !is('cross', 'pipe', 'tunnel') || !sees('tri')); put($('graph-name'), { cross: 'Along the dashed line', pipe: 'Along the pipe', tunnel: 'Along the tunnel', pulse: 'At the end of the pipe', box: 'How the box answers' }[s.exp]); hideIf('graph-name', long() && tabs_ || is('box')); hideIf('hear-all', !is('box') || hid('q') || hid('g') || (tab === 'lengths' ? paced : heard).has('all'));
    put($('go'), hid('c') ? 'First your prediction' : playing ? 'Pause' : still.matches ? 'Step' : is('pulse') && now_ >= r.end - 1e-12 ? 'Again' : 'Play'); $('go').disabled = $('clock').disabled = $('left').disabled = $('right').disabled = hid('c');
    hideIf('more-reads', !brief() || hid('r')); hideIf('open-eq', !!cover); hideIf('reads', hid('r')); hideIf('veil', !hid('r')); $('equations').hidden = !!cover; $('more-eq').hidden = !!cover || !spare; $('how').hidden = !!cover; readings(); put($('space-note'), note());
  }
  let told_ = ''; const BRIEF = ['open', 'edge', 'angle', 'depth', 'here', 'power', 'count'], brief = () => is('pipe') && !first && !rows && !all_ && tab !== 'speeds' && r.runs && !edge();
  function readings() {
    const list = [], few = first ? ['open', edge() ? 'edge' : 'here'] : rows ? [...rows, 'edge'] : brief() ? BRIEF : null, add = (id, name, value, cls = '') => { if (!few || few.includes(id)) list.push(`<tr class="${cls}"><th>${name}</th><td>${value}</td></tr>`); };
    if (is('cross')) { add('open', 'half a wavelength', unit.mm(r.lambda / 2)); add('gap', 'from zero line to zero line', unit.mm(r.gap), 'zero'); if (s.sheet !== null) add('change', 'the sheet changes', r.change < 5e-4 ? 'nothing' : 'the whole pattern'); }
    if (long()) {
      add('open', 'wavelength without the walls', unit.span(r.open));
      if (edge()) add('edge', 'right at the cutoff', 'no way along the pipe');
      else if (r.runs) { if (upright() || mode()[1] === 0) add('angle', 'angle of the zigzag', unit.deg(r.angle / RAD), 'orchid'); add('crest', 'from crest to crest', unit.span(r.crest), 'e'); add('up', 'speed of the crests', unit.light(r.up)); add('ug', 'speed of a signal', unit.light(r.ug)); }
      else { add('depth', 'down to 37% after', unit.span(r.depth), 'e'); }
      if (!edge() && (rows || first || !r.runs || probing())) add('here', tunnel() ? `highest E at the car, ${word(s.zt)} m in` : `highest E, ${word(s.z)} mm in`, unit.share(r.here)); if (!edge()) add('power', `power along the ${tunnel() ? 'tunnel' : 'pipe'}`, power()); if (!tunnel() && !edge() && (rows || tab === 'modes' || r.count > 1)) add('count', 'modes that get through', r.count ? String(r.count) : 'none');
    }
    if (is('pulse')) { const t = now_, done = q => t >= q; add('light', 'light needs, for 1 m', done(r.light) ? unit.nano(r.light) : '…'); add('arrive', 'the pulse needs', done(r.arrive) ? unit.nano(r.arrive) : '…', 'e'); add('crest', 'speed of the crests', unit.light(r.crest)); if (done(r.arrive) && r.after) add('wide', `its length, ${word(s.w)} ns at the start`, done(r.arrive + 0.9 * r.after) ? (r.after * 1e9).toFixed(1) + ' ns' : '…'); }
    if (is('box')) { add('loud', 'E, compared with a pipe without end walls', r.times < 9.95 ? plain(r.times, 1) + ' times' : r.times.toFixed(0) + ' times', 'e'); add('d', 'length of the box', word(s.d) + ' mm'); }
    const html = list.join(''); if (html !== told_) { told_ = html; $('reads').tBodies[0].innerHTML = html; }
  }
  function showNow() { // what changes with the clock
    const c = $('clock'), p = is('pulse'), at = p ? 360 * (now_ - from_()) / (r.end - from_()) : Math.round(turn * 360) % 360, period = 1 / freq(); c.value = at; fill(c);
    const text = p ? `${neat((now_ * 1e9).toFixed(1).replace(/^-0\.0$/, '0.0'))} ns` : `${(turn * period * (tunnel() ? 1e9 : 1e12)).toFixed(0)} ${tunnel() ? 'ns' : 'ps'}, ${at}°${phone.matches ? '' : ' of a cycle'}`; put($('clock-out'), text); c.setAttribute('aria-valuetext', text); if (p) readings();
  }
  const BRIGHT = 'From above: E points at you where it’s amber, and away where it’s black. Grey is zero.';
  function note() {
    const er = s.er > 1 && !is('cross', 'tunnel', 'pulse'), place = tunnel() ? 'tunnel' : 'pipe';
    if (is('cross')) return s.sheet === null ? show.rays && !cover ? BRIGHT + ' Solid marks are crests, dashed marks are troughs.' : BRIGHT : r.change < 5e-4 ? 'The sheet lies on a zero line. On each side of it, a wave comes in and bounces off.' : 'Off the line, the pattern moves until one of its zero lines lies on the metal.';
    if (is('pulse')) return hid('c') ? show.crest ? 'The orange dot marks one crest. First your prediction.' : 'Both start at the same moment. First your prediction.' : show.crest ? 'The orange dot marks one crest. When it’s gone, the dot jumps to the next one that’s born.' : 'Above, light in open space. Below, the same wave in the pipe. At 0 ns, the middle of each pulse enters.';
    if (is('box')) return `From above. A small antenna hums in a closed box. ${r.times < 2 ? 'Hardly any field builds up, so it’s nearly grey.' : 'The more amber, the stronger the field.'} Drag the end wall, or tune.`;
    if (hid('p')) return 'The wave is hidden until your prediction.';
    if (view.name === 'end') return `You stand at the far end of the ${place} and look back, so the wave comes at you. The arrows show E at the entrance. x is to the right, y is up.` + (modeName() === 'TM11' ? ' In the middle, E points along the pipe.' : '');
    if (view.name === 'angle') return `Drag to turn the ${place}. The arrows of E and H stand for strength, not for size.`;
    const plain_ = upright() ? BRIGHT : 'From above, cut at half the height. E lies in the picture here, and amber means strong, in either direction.' + (r.runs && !edge() ? ' So one wave is two amber patches.' : ''); if (cover) return plain_;
    if (edge()) return `Right at the cutoff, the wave only bounces ${upright() ? 'from wall to wall' : 'on the spot'}. It makes no way along the ${place}.`;
    if (!r.runs) return sees('quiet') ? 'Nothing runs here. The field only swells and sinks.' : `Nothing runs here. The field only swells and sinks, and the ${place} sends the wave back.`; if (show.H && tooClose()) return 'The crests are so close together here that arrows of H can’t show them. Turn the frequency down to see H.';
    if (show.rays && upright()) { const run = mode()[1] ? pipe().a / Math.tan(r.angle) : 0; return tunnel() && run > 53 ? `You see the first 53 m. At this flat angle, the path needs ${run.toFixed(0)} m to cross the tunnel.` : 'Solid marks are crests, dashed marks are troughs. At the wall, a crest comes back as a trough.'; }
    if (show.H) return upright() ? 'From above, cut at half the height. H (teal) runs in flat loops. E points at you where it’s amber, and away where it’s black.' : 'From above, cut at half the height. E lies in the picture (amber means strong), and H points at you or away.';
    return er && upright() ? plain_.replace('Grey is zero.', 'Violet-grey is zero, in the filling.') : plain_;
  }
  function remember() { try { if (first && s.f === OPEN) { history.replaceState(null, '', location.pathname); return; } const x = {}; for (const k in start) if (s[k] !== start[k] && s[k] !== null) x[k] = s[k]; if (!playing && !is('pulse') && turn) x.t = Math.round(turn * 360) % 360; const u = new URLSearchParams(x).toString(); history.replaceState(null, '', u ? '?' + u : location.pathname); } catch { /* not allowed in some frames */ } }
  function recall() {
    const u = new URLSearchParams(location.search); if (['cross', 'pipe', 'pulse', 'box', 'tunnel'].includes(u.get('exp'))) s.exp = u.get('exp'); if (MODES[u.get('mode')]) s.mode = u.get('mode'); for (const key of Object.keys(KNOBS)) { const v = u.has(key) ? number(u.get(key)) : NaN; if (!Number.isNaN(v) && key !== 'xs') set(key, v); }
    moved = false; const q = u.get('sheet'); if (q === 'x') { const v = number(u.get('xs') || '15'); s.sheet = 'x'; s.xs = Number.isNaN(v) ? 15 : cap(v, -10, 36); } else if (q !== null && /^-?\d$/.test(q)) s.sheet = +q; s.walls = +(u.get('walls') === '1'); const t = u.has('t') ? number(u.get('t')) : NaN; if (!Number.isNaN(t)) turn = ((t % 360) + 360) % 360 / 360; return !Number.isNaN(t);
  }

  // ---------- The fields of a pattern, at one place, from the lab's solution along the pipe. x and y in m, X and dX the solution and its
  // slope. H is multiplied by the ohms of the filling, so that it's as large as E in a plane wave. Everything is complex: [re, im]
  function pattern() {
    const [kind, m, n] = mode(), { a, b } = pipe(), k = TAU * freq() / G.speed(pipe()), A = m * Math.PI / a, B = n * Math.PI / b, big = Math.max(A, B), te = kind === 'TE';
    const parts = (x, y) => { const sx = Math.sin(A * x), cx = Math.cos(A * x), sy = Math.sin(B * y), cy = Math.cos(B * y); return te ? [-B / big * cx * sy, A / big * sx * cy, (A * A + B * B) / big * cx * cy] : [B / big * sx * cy, -A / big * cx * sy, (A * A + B * B) / big * sx * sy]; };
    let norm = 1; const raw = (x, y, X, dX) => { const [p, q, c] = parts(x, y), over = (z, f) => [z[1] * f / k * norm, -z[0] * f / k * norm], by = f => [X[0] * f * norm, X[1] * f * norm]; return te ? { E: [by(p), by(q), [0, 0]], H: [over(dX, q), over(dX, -p), over(X, -c)] } : { H: [by(p), by(q), [0, 0]], E: [over(dX, -q), over(dX, p), over(X, c)] }; };
    if (!te) { let most = 1e-9; const X = [1, 0], dX = r.runs ? [0, -r.beta] : [-r.alpha, 0]; for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) { const { E } = raw(a * i / 8, b * j / 8, X, dX); most = Math.max(most, Math.hypot(...E.flat())); } norm = 1 / most; }
    return raw;
  }
  const at_ = (z, t = TAU * turn) => z[0] * Math.cos(t) - z[1] * Math.sin(t);

  // ---------- Drawing: small helpers
  function arrow(g, a, b, color, width = 3, size = 12) { const len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 1.5) return; const n = Math.min(size, len * 0.6), ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len, c = [b[0] - ux * n, b[1] - uy * n]; stroke(g, color, width, [a, c]); g.fillStyle = color; g.beginPath(); g.moveTo(...b); g.lineTo(c[0] - uy * n * 0.5, c[1] + ux * n * 0.5); g.lineTo(c[0] + uy * n * 0.5, c[1] - ux * n * 0.5); g.fill(); }
  const shaded = (g, act) => { g.save(); g.shadowColor = '#101114'; g.shadowBlur = 5; act(); g.restore(); };
  function through(g, x, y, v, R0, color = AMBER) { const q = Math.abs(v); if (q < 0.14) return; const R = R0 * (0.5 + 0.5 * q); g.fillStyle = 'rgba(25,26,29,.88)'; g.strokeStyle = color; g.lineWidth = 1.8; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); g.stroke(); if (v > 0) dot(g, x, y, Math.max(1.8, R * 0.32), color); else { const k = R * 0.6; stroke(g, color, 1.8, [[x - k, y - k], [x + k, y + k]]); stroke(g, color, 1.8, [[x - k, y + k], [x + k, y - k]]); } }
  const tag = { size: 13, color: INK.soft, weight: 500 }, question = (g, x, y) => say(g, '?', x, y, { size: 40, weight: 800, color: AMBER, align: 'center' });
  const LUTS = [[RGB.zero, RGB.away], [RGB.zeroIn, RGB.awayIn]].map(([zero, away]) => Uint32Array.from({ length: 513 }, (_, j) => { const v = (j - 256) / 256, f = Math.abs(v) ** 0.9, to = v > 0 ? RGB.E : away, c = zero.map((b, n) => b + (to[n] - b) * f); return (255 << 24 | c[2] << 16 | c[1] << 8 | c[0]) >>> 0; })); let LUT = LUTS[0]; const tone = v => LUT[256 + 256 * cap(v, -1, 1) | 0];
  const small = document.createElement('canvas'); let image = null, geo = null;
  function raster(W, H) { if (!image || image.W !== W || image.H !== H) { small.width = W; small.height = H; const g = small.getContext('2d'), img = g.createImageData(W, H); image = { W, H, g, img, pix: new Uint32Array(img.data.buffer) }; } return image; }
  function flush(g, x, y, m) { m.g.putImageData(m.img, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(small, x, y, m.W * 2, m.H * 2); }

  // ---------- The picture from above: x is up, z is to the right, and y points at you
  function place(w, h) {
    const { a } = pipe(), far = wide_(), L = is('cross') ? 0.106 : is('box') ? 0.067 : length(), left = phone.matches ? 16 : 26, H = h - 32, k = Math.min((w - left) / L, is('cross') ? (H - 24) / 0.02286 : (H - 24 - (!long() ? 0 : sees('strip') || sees('inset') ? 74 : 32)) / (tunnel() ? 10 : far ? 0.07 : 0.024)), y0 = Math.round(H - 14), yc = is('cross') ? y0 - k * 0.01143 : y0 - k * a / 2; return { w, h, L, left, H, k, a, Z: z => left + k * z, Y: x => yc - k * (x - (is('cross') ? 0.01143 : a / 2)), z: X => (X - left) / k, x: Y => (yc - Y) / k + (is('cross') ? 0.01143 : a / 2) };
  }
  function ruler(g, q) { // along the bottom
    const u = tunnel() ? 1 : 1e-3, step = [5, 10, 20, 50].find(v => v * u * q.k > (phone.matches ? 52 : 62)) || 50, y = q.H + 5; stroke(g, INK.soft, 1.2, [[q.left, y], [q.w, y]]);
    for (let v = 0; v * u <= (q.w - q.left) / q.k + 1e-9; v += step) { const x = q.Z(v * u), last = (v + step) * u > (q.w - q.left) / q.k + 1e-9, edge = x > q.w - 26; stroke(g, INK.soft, 1.2, [[x, y], [x, y + 5]]); say(g, v && last ? `${v} ${tunnel() ? 'm' : 'mm'}` : String(v), edge ? q.w - 1 : x, y + 19, { ...tag, align: edge ? 'right' : 'center' }); }
  }
  function metalBar(g, x0, x1, y, up) { g.fillStyle = METAL; g.fillRect(x0, up ? y - 6 : y, x1 - x0, 6); }
  function drawAbove(g, w, h) {
    const q = geo = place(w, h), p = pipe(), [kind, m, n] = mode(), box = is('box'), L = box ? s.d / 1e3 : (w - q.left) / q.k, x0 = q.Z(0), x1 = box ? q.Z(L) : w, yt = q.Y(p.a), yb = q.Y(0), wave = box ? r.now : r.wave;
    if (!hid('p')) {
      const M = raster(Math.max(2, Math.ceil((x1 - x0) / 2)), Math.max(2, Math.ceil((yb - yt) / 2))), { W, H, pix } = M, scale = box ? r.loud / r.now.most : 1, ph = TAU * turn; g.save(); g.beginPath(); g.rect(x0, yt, x1 - x0, yb - yt); g.clip();
      if (!n) { const col = Float32Array.from({ length: W }, (_, j) => at_(G.at(wave, (j * 2 + 1) / q.k), ph) * scale); for (let y = 0, i = 0; y < H; y++) { const f = Math.sin(m * Math.PI * (yb - yt - 2 * y - 1) / (yb - yt)); for (let x = 0; x < W; x++, i++) pix[i] = tone(col[x] * f); } }
      else { // E lies in the picture: its size is the colour
        const F = pattern(), cols = Array.from({ length: W }, (_, j) => { const z = (j * 2 + 1) / q.k; return [G.at(wave, z), G.slope(wave, z)]; }), A = new Float32Array(W), B = new Float32Array(W), one = F(p.a / 2.7, p.b / 2, [1, 0], [0, 0]), par = (x, X, dX) => F(x, p.b / 2, X, dX).E;
        for (let y = 0, i = 0; y < H; y++) { const x = p.a * (yb - yt - 2 * y - 1) / (yb - yt), eX = par(x, [1, 0], [0, 0]), eD = par(x, [0, 0], [1, 0]); for (let j = 0; j < W; j++, i++) { const [X, D] = cols[j], a = at_(X, ph), b = at_([X[1], -X[0]], ph), c = at_(D, ph), d = at_([D[1], -D[0]], ph), ex = eX[0][0] * a - eX[0][1] * b + eD[0][0] * c - eD[0][1] * d, ez = eX[2][0] * a - eX[2][1] * b + eD[2][0] * c - eD[2][1] * d; pix[i] = tone(Math.hypot(ex, ez) * scale); } }
      }
      flush(g, x0, yt, M); g.restore();
    } else { g.fillStyle = '#33353d'; g.fillRect(x0, yt, x1 - x0, yb - yt); question(g, x0 + 0.78 * (w - x0), (yt + yb) / 2 + 14); }
    metalBar(g, x0 - (box ? 6 : 10), box ? x1 + 6 : w, yt, true); metalBar(g, x0 - (box ? 6 : 10), box ? x1 + 6 : w, yb, false);
    if (box) { g.fillStyle = METAL; g.fillRect(x0 - 6, yt, 6, yb - yt); g.fillRect(x1, yt, 6, yb - yt); }
    if (!hid('p')) marks(g, q, wave, box ? r.loud / r.now.most : 1, x0, x1, yt, yb);
    if (long()) { if (!r.runs && !edge() && !cover && !sees('quiet') && yb - yt > 44) sentBack(g, q, yb, yb - yt); if (show.H && !hid('p') && !hid('h')) flatH(g, q, x0, w, yt, yb); if (upright() && !hid('p')) { if (edge()) upAndDown(g, q, yt, yb); else if (show.rays && r.runs) zigzag(g, q, yt, yb, m); } arrow(g, [1, (yt + yb) / 2], [q.left - 4, (yt + yb) / 2], INK.soft, 2.4, 8); inset(g, q, yt); bare(g, q, yt); if (probing()) drawProbe(g, q, yt, yb); }
    if (box) { // the antenna, and the end wall to drag
      const X = q.Z(L * G.ANTENNA), y = (yt + yb) / 2; for (const [c, z] of [['#191a1d', 6], [INK.white, 2.4]]) { stroke(g, c, z, [[X, y + 13], [X, y - 9]]); stroke(g, c, z, [[X - 8, y - 12], [X, y - 2], [X + 8, y - 12]]); stroke(g, c, z, [[X - 6, y + 13], [X + 6, y + 13]]); } say(g, 'antenna', Math.max(X, x0 + 30), y + 30, { ...tag, align: 'center', halo: HALO });
      dot(g, x1 + 3, y, 13, '#191a1d'); dot(g, x1 + 3, y, 11, '#fff'); arrow(g, [x1 + 3, y], [x1 - 6, y], '#191a1d', 2, 6); arrow(g, [x1 + 3, y], [x1 + 12, y], '#191a1d', 2, 6); { const far = x1 + 112 > w; say(g, moved ? `{d} = ${word(s.d)} mm` : 'Drag me', far ? x1 - 20 : x1 + 24, y + 5, { weight: 700, align: far ? 'right' : 'left', halo: HALO }); } if (q.w - x1 > 190) inset(g, q, 999);
    }
    ruler(g, q);
  }
  // Arrows and dots at fixed places can only show a wave that moves if there are enough of them: at least six from crest to crest. Otherwise it seems to
  // run backwards, like a wheel in a film. Returns their distance in px, or 0 if they'd be too close
  const spaced = (crest, wish, least) => { const d = Number.isNaN(crest) ? wish : Math.min(wish, crest / 6); return d < least ? 0 : d; };
  const crestPx = q => (is('box') ? r.free : r.runs && !edge() ? r.crest : NaN) * q.k, stepH = q => upright() ? spaced(crestPx(q), phone.matches ? 20 : 25, 11.5) : spaced(crestPx(q), phone.matches ? 30 : 38, 18), tooClose = () => view.name === 'above' && !!geo && !stepH(geo);
  function marks(g, q, wave, scale, x0, x1, yt, yb) { // which way E points at some places
    const [, m, n] = mode(), step = spaced(crestPx(q), phone.matches ? 30 : 38, 18), tall = yb - yt; if (!step || box_(x1 - x0) || tall < 26 || long() && upright() && (show.H || show.rays && r.runs || edge())) return;
    if (!n) { const R = Math.min(10, 0.38 * step, tall / (m > 1 ? 7 : 5)); for (let j = 0; j < m; j++) for (let x = x0 + step * 0.6; x < x1 - 8; x += step) { if (is('box') && Math.abs(x - q.Z(s.d / 1e3 * G.ANTENNA)) < 20 && m === 1) continue; if (probing() && !hid('r') && Math.abs(x - q.Z(probe())) < 26 && !j) continue; through(g, x, yb - tall * (j + 0.5) / m, at_(G.at(wave, q.z(x))) * scale * (j % 2 ? -1 : 1), R); } return; }
    const F = pattern(), p = pipe(), k = 0.9 * Math.min(step, tall / 4) / 2; shaded(g, () => { for (let x = x0 + step * 0.6; x < x1 - 8; x += step) for (const f of [0.12, 0.37, 0.63, 0.88]) { const z = q.z(x), e = F(p.a * f, p.b / 2, G.at(wave, z), G.slope(wave, z)).E, ex = at_(e[0]) * scale, ez = at_(e[2]) * scale, l = Math.hypot(ex, ez), y = yb - tall * f; if (l < 0.08) continue; const c = k * (0.45 + 0.55 * Math.min(1, l)) / l; arrow(g, [x - ez * c, y + ex * c], [x + ez * c, y - ex * c], '#ffd9a0', 2.2, 7); } });
  }
  const box_ = wide => wide < 40;
  function flatH(g, q, x0, x1, yt, yb) { // H at half the height of the pipe: flat loops for a mode with E upright. For the others, it points at you or away
    const F = pattern(), p = pipe(), tall = yb - yt, step = stepH(q), rowsH = tall > 90 ? 5 : 4, k = 0.86 * Math.min(step, tall / rowsH) / 2, top = 1 / Math.max(1, r.q / r.k), at = (x, f) => { const z = q.z(x); return F(p.a * f, p.b / 2, G.at(r.wave, z), G.slope(r.wave, z)).H; };
    if (!step) return; if (!upright()) { for (let x = x0 + step * 1.1; x < x1 - 8; x += step) for (const f of [0.25, 0.5, 0.75]) through(g, x, yb - tall * f, at_(at(x, f)[1]) * top, Math.min(8, 0.38 * step, tall / 9), TEAL); return; }
    shaded(g, () => { for (let x = x0 + 9; x < x1 - 6; x += step) for (let j = 0; j < rowsH; j++) { const f = (j + 0.5) / rowsH, e = at(x, f), hx = at_(e[0]) * top, hz = at_(e[2]) * top, l = Math.hypot(hx, hz), y = yb - tall * f; if (l < 0.08) continue; const c = k * (0.4 + 0.6 * Math.min(1, l)) / l; arrow(g, [x - hz * c, y + hx * c], [x + hz * c, y - hx * c], TEAL, 2.2, 7); } });
  }
  function upAndDown(g, q, yt, yb) { // right at the cutoff: the path of the zigzag stands upright, so the wave bounces on the spot
    const wide = q.w - q.left, at = [0.28, 0.6].map(f => q.left + f * wide), X0 = q.Z(probe()), x = !probing() || Math.abs(at[0] - X0) > 90 || Math.abs(at[0] - X0) > Math.abs(at[1] - X0) ? at[0] : at[1], c = '#ffc778'; for (const [X, a, b] of [[x - 7, yb - 2, yt + 2], [x + 7, yt + 2, yb - 2]]) { stroke(g, 'rgba(25,26,29,.8)', 6, [[X, a], [X, b]]); arrow(g, [X, a], [X, b], c, 2.8, 12); }
    say(g, 'θ′ = 90°', x + 22, (yt + yb) / 2 + 5, { color: ORCHID, weight: 800, halo: HALO });
  }
  function sentBack(g, q, yb, tall) { // below the cutoff: what goes in comes back
    const x = q.left + Math.max(34, Math.min(70, 0.9 * r.depth * q.k)), R = Math.min(9, tall * 0.07), y = yb - 10 - R, a = [[1, y + R], [x, y + R]], turn_ = c => { g.strokeStyle = c[0]; g.lineWidth = c[1]; g.lineCap = 'round'; g.beginPath(); g.moveTo(...a[0]); g.lineTo(...a[1]); g.arc(x, y, R, Math.PI / 2, -Math.PI / 2, true); g.lineTo(9, y - R); g.stroke(); g.lineCap = 'butt'; }; turn_(['rgba(25,26,29,.85)', 7]); turn_([INK.white, 2.6]); arrow(g, [14, y - R], [0, y - R], INK.white, 2.6, 10);
  }
  // The marks on the path of a plane wave, from the phase of the field in the picture: a crest where the phase is a whole number of turns, and a
  // trough half a turn later. p0 is the phase at the start of the path, k how much it falls for each px, and `len` how long the path is
  function crestsOn(p0, k, len) { const out = []; for (let n = Math.ceil((p0 - k * len) / Math.PI); n <= p0 / Math.PI; n++) out.push([(p0 - n * Math.PI) / k, n % 2 === 0]); return out; }
  function zigzag(g, q, yt, yb, m) { // the path of one of the two plane waves, with its crests across it. At a wall, E of the wave turns over, so a crest comes back as a trough
    const list = zigzagMarks(q, yt, yb, m), A = r.angle, c = Math.cos(A), si = Math.sin(A), tall = yb - yt, run = tall / Math.tan(A); if (run < 1.2) return; const pts = [[q.left, yb]]; let up = true; for (let x = q.left; x < q.w && pts.length < 200; up = !up) { x += run; pts.push([x, up ? yt : yb]); }
    g.save(); g.beginPath(); g.rect(q.left - 2, yt, q.w - q.left + 2, tall); g.clip(); stroke(g, 'rgba(25,26,29,.8)', 6, pts); stroke(g, '#ffc778', 2.6, pts); const l = Math.min(13, tall * 0.16);
    for (const [X, Y, way, crest] of list) { const at = [[X - way * l * si, Y - l * c], [X + way * l * si, Y + l * c]]; stroke(g, 'rgba(25,26,29,.7)', 5, at); stroke(g, '#fff', crest ? 2.8 : 1.9, at, crest ? [] : [3, 3]); }
    g.restore(); const X0 = q.left, R = Math.min(40, 0.62 * run / Math.max(0.3, c), 0.8 * tall); g.strokeStyle = ORCHID; g.lineWidth = 2.6; g.beginPath(); g.arc(X0, yb, R, -A, 0); g.stroke(); if (!hid('r')) say(g, `θ′ = ${unit.deg(r.angle / RAD)}`, X0 + R * Math.cos(A / 2) + 8, yb - R * Math.sin(A / 2) + 4, { color: ORCHID, weight: 800, halo: HALO });
  }
  function zigzagMarks(q, yt, yb, m) { // [x, y, 1 for a path that rises and −1 for one that falls, crest or trough], in px. The field is cos(ωt − βz) sin(mπx/a)
    const A = r.angle, c = Math.cos(A), si = Math.sin(A), k = TAU / (r.open * q.k), len = (yb - yt) / si, out = []; if (len * c < 1.2) return out;
    for (let j = 0; j * len * c < q.w - q.left && j < 200; j++) { const down = j % 2, p0 = TAU * turn - k * c * c * j * len + (down ? m * Math.PI - Math.PI / 2 : Math.PI / 2); for (const [d, crest] of crestsOn(p0, k, len)) { const X = q.left + (j * len + d) * c; if (X < q.w) out.push([X, down ? yt + d * si : yb - d * si, down ? -1 : 1, crest]); } } return out;
  }
  function drawProbe(g, q, yt, yb) {
    const X = q.Z(probe()), y = upright() ? yb - (yb - yt) / 2 / mode()[1] : (yt + yb) / 2; stroke(g, 'rgba(255,255,255,.7)', 1.4, [[X, yt], [X, yb]], [3, 4]);
    if (tunnel()) { const l = Math.max(34, 4.4 * q.k), b = Math.max(16, 1.8 * q.k); g.fillStyle = '#f4f4f4'; g.strokeStyle = '#191a1d'; g.lineWidth = 2.5; g.beginPath(); g.roundRect(X - l / 2, y - b / 2, l, b, 6); g.fill(); g.stroke(); g.fillStyle = '#4a4e58'; g.beginPath(); g.roundRect(X + l * 0.1, y - b * 0.36, l * 0.16, b * 0.72, 3); g.fill(); g.beginPath(); g.roundRect(X - l * 0.36, y - b * 0.36, l * 0.12, b * 0.72, 3); g.fill(); }
    else { dot(g, X, y, 12, '#191a1d'); dot(g, X, y, 10, '#fff'); arrow(g, [X, y], [X - 8, y], '#191a1d', 2, 5); arrow(g, [X, y], [X + 8, y], '#191a1d', 2, 5); }
    if (!hid('r') && !(edge() && moved)) { const text = moved ? `highest E here: ${unit.share(r.here)}` : 'Drag me', half = moved ? 86 : 32; say(g, text, cap(X, q.left + half, q.w - half), yt - 13, { weight: 750, align: 'center', halo: HALO }); }      // above the pipe, so that it never covers the field
  }
  // The pipe from its end: x to the right, y up, and the wave comes at you
  function crossSection(g, x, y, W, H, arrows = [9, 5], full = true, loud = 1) {
    const F = pattern(), p = pipe(), beat = Math.cos(TAU * turn) * loud, [kind, m, n] = mode(), X = [loud, 0], dX = r.runs === false ? [-r.alpha * loud, 0] : [0, -loud * (r.beta || r.k || 1)], wall = full ? 9 : 4; g.fillStyle = METAL; g.fillRect(x - wall, y - wall, W + 2 * wall, H + 2 * wall); g.fillStyle = '#23252b'; g.fillRect(x, y, W, H); if (hid('p')) return;
    const [nx, ny] = arrows, list = []; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const a = p.a * (i + 0.5) / nx, b = p.b * (j + 0.5) / ny, q = F(a, b, X, dX); list.push([x + W * (i + 0.5) / nx, y + H - H * (j + 0.5) / ny, q]); }
    const cell = Math.min(W / nx, H / ny);
    if (kind === 'TE' && !n || kind === 'TE' && !m) { // straight from wall to wall: whole arrows
      const N = full ? (n ? 7 : 13) : (n ? 4 : 8); for (let j = 0; j < N; j++) { const f = (j + 0.5) / N, v = Math.sin((m || n) * Math.PI * f) * beat, l = Math.abs(v); if (l < 0.1) continue; const c = V.toward(RGB.E, 0.25 + 0.75 * l); if (!n) arrow(g, [x + W * f, v > 0 ? y + H - 1 : y + 1], [x + W * f, v > 0 ? y + 1 : y + H - 1], c, full ? 3 : 1.8, full ? 12 : 6); else arrow(g, [v > 0 ? x + W - 1 : x + 1, y + H - H * f], [v > 0 ? x + 1 : x + W - 1, y + H - H * f], c, full ? 3 : 1.6, full ? 12 : 6); }
    } else for (const [a, b, q] of list) { const e = [at_(q.E[0]), at_(q.E[1])], l = Math.hypot(...e); if (l < 0.06) continue; const c = 0.47 * cell * (0.45 + 0.55 * l) / l; arrow(g, [a - e[0] * c, b + e[1] * c], [a + e[0] * c, b - e[1] * c], V.toward(RGB.E, 0.4 + 0.6 * Math.min(1, l)), full ? 2.6 : 1.6, full ? 9 : 5); }
    if (show.H && full) for (const [a, b, q] of list) { const top = Math.max(1, r.q / r.k), e = [at_(q.H[0]) / top, at_(q.H[1]) / top], l = Math.hypot(...e); if (l < 0.06) continue; const c = 0.42 * Math.min(W / nx, 1.4 * H / ny) * (0.45 + 0.55 * Math.min(1, l)) / l; arrow(g, [a - e[0] * c, b + e[1] * c], [a + e[0] * c, b - e[1] * c], TEAL, 2.4, 8); }
  }
  function bare(g, q, yt) { // the same wave without the walls, to compare: a plane wave that runs straight along z
    const wide = q.w - Math.min(q.w * 0.3, 118) - 34 - q.left, top = 22, tall = Math.min(38, yt - top - (probing() ? 34 : 12)); if (tall < 14 || view.name !== 'above' || !sees('strip')) return; const lam = r.open * q.k, n = 120, flat = !upright(), wave = x => Math.cos(TAU * (turn - x / lam)), G_ = g.createLinearGradient(q.left, 0, q.left + wide, 0); for (let j = 0; j <= n; j++) { const v = wave(wide * j / n), c = tone(flat ? Math.abs(v) : v); G_.addColorStop(j / n, `rgb(${c & 255},${c >> 8 & 255},${c >> 16 & 255})`); }
    const inside = pipe().er > 1 ? `, in ${s.er === 2.25 ? 'plastic' : 'the filling'}` : ''; if (lam > 8) { g.fillStyle = G_; g.fillRect(q.left, top, wide, tall); } say(g, `${wide > 330 ? 'the same wave ' : ''}${wide > 260 || !inside ? 'without the walls' : 'no walls'}${inside}: ${unit.span(r.open)}`, q.left, 14, tag);
    const step = spaced(lam, phone.matches ? 30 : 38, 18); if (lam < wide * 1.6 && step) for (let x = q.left + 14; x < q.left + wide - 8; x += step) { const v = wave(x - q.left), y = top + tall / 2, l = 0.42 * tall * v; if (!flat) through(g, x, y, v, Math.min(8, 0.38 * step)); else if (Math.abs(v) > 0.14) shaded(g, () => arrow(g, [x, y + l], [x, y - l], '#ffd9a0', 2.2, 7)); }
  }
  function inset(g, q, yt) { const p = pipe(), tall = Math.min(yt, q.h - 30) - 42, W = Math.min(q.w * 0.3, 118, tall * p.a / p.b), H = W * p.b / p.a; if (view.name !== 'above' || tall < 10 || !sees('inset')) return; const x = q.w - W - 8, y = 8; crossSection(g, x, y, W, H, [7, 4], false, is('box') ? r.loud : 1); say(g, phone.matches ? nameOf(mode()) : `${nameOf(mode())}, from the end`, x + W + 4, y + H + 19, { ...tag, align: 'right' }); }
  function drawEnd(g, w, h) {
    const p = pipe(), W = Math.min(w - 90, (h - 96) * p.a / p.b), H = W * p.b / p.a, x = (w - W) / 2 + 8, y = 50 + (h - 96 - H) / 2; crossSection(g, x, y, W, H, [11, 5]); const [, m, n] = mode(); if (hid('p')) { question(g, x + W / 2, y + H / 2 + 14); return; }
    if (!n) { const mid = y + H / 2; g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2; g.beginPath(); for (let j = 0; j <= 80; j++) g.lineTo(x + W * j / 80, mid - 0.44 * H * Math.sin(m * Math.PI * j / 80) * Math.cos(TAU * turn)); g.stroke(); }
    say(g, w > 330 ? `${nameOf(mode())}: ${m} across the width, ${n} across the height` : `${nameOf(mode())}: ${m} wide, ${n} high`, w / 2, 20, { weight: 750, align: 'center' }); say(g, `{a} = ${tunnel() ? '10 m' : word(s.a) + ' mm'}`, x + W / 2, y + H + 27, { ...tag, size: 14, align: 'center' }); say(g, `{b}`, x - 24, y + H / 2 + 5, { ...tag, size: 15, align: 'center' });
  }

  // ---------- In 3D. z runs along the pipe, from −1 to 1
  let cam = null; function camera(w, h, A, B) {
    const { yaw, pitch } = view, [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)], u = [sy, 0, cy], n0 = [-cy, 0, sy], n = [n0[0] * cp, sp, n0[2] * cp], v = [-n0[0] * sp, cp, -n0[2] * sp], far = 4.6, dots = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], box = [9, -9, 9, -9];
    for (const z of [-1.04, 1.12]) for (const x of [-A, A]) for (const y of [-B, B]) { const p = [x, y, z], k = far / (far - dots(p, n)), X = k * dots(p, u), Y = k * dots(p, v); box[0] = Math.min(box[0], X); box[1] = Math.max(box[1], X); box[2] = Math.min(box[2], Y); box[3] = Math.max(box[3], Y); }
    const S = Math.min((w - 30) / (box[1] - box[0]), (h - 60) / (box[3] - box[2])), mx = w / 2 - S * (box[0] + box[1]) / 2, my = h / 2 + 8 + S * (box[2] + box[3]) / 2, at = p => { const t = dots(p, n), k = far / (far - t); return [mx + S * k * dots(p, u), my - S * k * dots(p, v), k, t]; }; return { at, deep: p => dots(p, n), S, B: 1, n, u, v, near: t => 0.62 + 0.5 * t };
  }
  function draw3D(g, w, h) {
    const p = pipe(), whole = tunnel() ? 40 : wide_() ? 0.16 : 0.08, crest = r.runs && !edge() ? r.crest : Infinity, L = whole / (whole / crest <= (phone.matches ? 5 : 7) ? 1 : whole / crest <= (phone.matches ? 10 : 14) ? 2 : 4), c = 2 / L, A = p.a * c / 2, B = p.b * c / 2, F = pattern(), [, m, n] = mode(), items = [], P = (x, y, z) => [(x - p.a / 2) * c, (y - p.b / 2) * c, z * c - 1]; cam = camera(w, h, A, B);
    items.push({ ...V.face([[-A, -B, -1], [A, -B, -1], [A, -B, 1], [-A, -B, 1]], RGB.metal, 0.16, 0.5), lift: -9 }, { ...V.face([[A, -B, -1], [A, B, -1], [A, B, 1], [A, -B, 1]], RGB.metal, 0.12, 0.5), lift: -9 });
    for (const [x, y] of [[-A, -B], [A, -B], [A, B], [-A, B]]) for (let j = 0; j < 10; j++) items.push(V.seg([x, y, -1 + j / 5], [x, y, -0.8 + j / 5], RGB.metal, 2.6, 1)); for (const z of [-1, 1]) items.push(...V.path([[-A, -B, z], [A, -B, z], [A, B, z], [-A, B, z], [-A, -B, z]], RGB.metal, 2.6, 1));
    if (!hid('p')) {
      const put_ = (at, v, len, rgb, l) => { const a = at.map((q, j) => q - v[j] * len / 2), b = at.map((q, j) => q + v[j] * len / 2); items.push(V.seg(a, b, rgb, 1.9, 0.35 + 0.65 * l), { kind: 'head', c: at.map((q, j) => q + v[j] * len * 0.46), way: v, size: 4.6, rgb, light: 0.35 + 0.65 * l, lift: 1e-3 }); }, nz = Math.max(phone.matches ? 22 : 30, Math.ceil(7 * L / crest));      // seven slices for each crest distance, and a shorter piece if the crests are close
      for (let j = 0; j < nz; j++) { const z = L * (j + 0.5) / nz, X = G.at(r.wave, z), dX = G.slope(r.wave, z);
        const xs = !n ? (m === 1 ? [0.25, 0.5, 0.75] : [0.125, 0.25, 0.375, 0.625, 0.75, 0.875]) : [0.12, 0.37, 0.63, 0.88], ys = !n ? [0.5] : [0.2, 0.5, 0.8];
        for (const fx of xs) for (const fy of ys) { const e = F(p.a * fx, p.b * fy, X, dX).E.map(q => at_(q)), l = Math.hypot(...e); if (l < 0.05) continue; put_(P(p.a * fx, p.b * fy, z), e.map(q => q / l), (n ? 0.62 * Math.min(2 * A / 4, 2 * B / 2.4) : 2 * B * 0.98) * Math.min(1, l), RGB.E, Math.min(1, l)); }
        if (show.H && !hid('h')) for (const fx of [0.1, 0.3, 0.5, 0.7, 0.9]) { const e = F(p.a * fx, p.b / 2, X, dX).H.map(q => at_(q) / Math.max(1, r.q / r.k)), l = Math.hypot(...e); if (l < 0.07) continue; put_(P(p.a * fx, p.b / 2, z), e.map(q => q / l), 0.074 * (0.45 + 0.55 * Math.min(1, l)), RGB.H, Math.min(1, l)); } }
    }
    V.paint(g, cam, items); if (hid('p')) question(g, w / 2, h / 2 + 14);
    const o = cam.at([0, 0, -1.02]), e = cam.at([0, 0, 1.12]); arrow(g, cam.at([0, 0, 1.02]).slice(0, 2), e.slice(0, 2), INK.soft, 2.4, 9);
    { const a = [42, 44], l = 22; for (const [j, t] of [[2, '{z}'], [1, '{y}'], [0, '{x}']]) { const d = [cam.u[j] * l, -cam.v[j] * l], q = Math.hypot(...d); if (q < 5) continue; arrow(g, a, [a[0] + d[0], a[1] + d[1]], '#a5a9b3', 1.6, 7); say(g, t, a[0] + d[0] * (1 + 11 / q), a[1] + d[1] * (1 + 11 / q) + 5, { size: 15, color: INK.soft, align: 'center', halo: HALO }); } }
    say(g, tunnel() ? `the first ${L} m` : `the first ${plain(L * 1e3)} mm`, w - 6, h - 8, { ...tag, align: 'right' });
  }

  // ---------- Two waves that cross in open space, with or without a thin sheet of metal. The field is sin(kx (x − sheet)) sin(ωt − kz z ± shift): half of
  // cos(ωt − kz z − kx x …), which runs up, minus half of cos(ωt − kz z + kx x …), which runs down
  const LINE = 0.08;       // the graph shows E along a line at this place, in m
  function crossMarks(q, xc, y, go, sides = [-1, 1]) { // [x, y, 1 for the wave that runs up and −1 for the other, crest or trough], in px, on two paths that cross at (xc, y).
    // `sides`: only below the crossing (-1), only above it (1), or both
    const th = r.th, c = Math.cos(th), si = Math.sin(th), k = r.k / q.k, ys = q.Y(sheetAt() ?? 0), shift = sheetAt() === null ? 0 : k * si * (q.Y(0) - ys), out = [];
    for (const way of [1, -1]) for (const half of [-1, 1]) { // before and behind the crossing: with a sheet, the two sides don't have the same phase
      const above = way * half > 0; if (!sides.includes(above ? 1 : -1)) continue; const p = TAU * turn - k * c * (xc - q.left) - way * k * si * (ys - y) + (above ? shift : -shift) + (way > 0 ? 0 : Math.PI), start = half < 0 ? -go + 14 : 0, len = go - 14;
      for (const [d, crest] of crestsOn(p - k * start, k, len)) { const e = start + d; out.push([xc + e * c, y - way * e * si, way, crest]); }
    } return out;
  }
  function drawCross(g, w, h) {
    const q = geo = place(w, h), x = sheetAt(), th = r.th, kx = r.k * Math.sin(th) / q.k, kz = r.k * Math.cos(th) / q.k, X = x ?? 0, t = TAU * turn, W = Math.ceil(w / 2), H = Math.ceil(q.H / 2), M = raster(W, H), ys = q.Y(X), y0 = q.Y(0), shift = kx * (y0 - ys); let i = 0;
    for (let y = 0; y < H; y++) { const Y = 2 * y + 1, f = Math.sin(kx * (ys - Y)), ph = x === null ? 0 : Y > ys ? -shift : shift; for (let j = 0; j < W; j++, i++) M.pix[i] = tone(f * Math.sin(t - kz * (2 * j + 1 - q.left) + ph)); } flush(g, 0, 0, M);
    const gap = r.gap * q.k, line = (y, color, dash = []) => { if (y > 3 && y < q.H - 2) stroke(g, color, 2.4, [[0, y], [w, y]], dash); }; if (x !== null && r.change > 5e-4) for (let j = -12; j < 13; j++) line(y0 - j * gap, 'rgba(255,128,144,.4)', [3, 7]);
    let mark = null; for (let j = -12; j < 13; j++) { const y = ys - j * gap; if (y < 3 || y > q.H - 2) continue; if (!(x !== null && !j)) line(y, CORAL); if (y > 24 && mark === null) mark = y; }
    if (s.walls) for (const [f, up] of [[q.Y(0), false], [q.Y(pipe().a), true]]) { metalBar(g, w * 0.55, w, f, up); } if (s.walls) { const e = w * 0.55 - 12, a = q.Y(0), b = q.Y(pipe().a); arrow(g, [e, (a + b) / 2], [e, a], INK.white, 2, 8); arrow(g, [e, (a + b) / 2], [e, b], INK.white, 2, 8); say(g, `${word(s.a)} mm`, e + 10, (a + b) / 2 + 5, { weight: 750, halo: HALO }); }
    if (show.rays) { // both waves, crossing on a line where E is zero, or on the sheet
      const on = y0 - gap * Math.max(1, Math.round((y0 - q.H * 0.42) / gap)), y = x !== null ? ys : on < 50 ? q.H * 0.45 : on, xc = w * (!phone.matches ? 0.27 : x === null ? 0.36 : 0.24), l = Math.min(xc - 8, 118) / Math.max(0.55, Math.cos(th)), c = Math.cos(th), si = Math.sin(th), reach = Math.min(l, (q.H - 8 - y) / si, (y - 8) / si) || 40, go = Math.max(46, reach);
      const ticks_ = list => { for (const [px, py, way, crest] of list) { const n = 13, at = [[px - n * si, py - way * n * c], [px + n * si, py + way * n * c]]; stroke(g, 'rgba(25,26,29,.7)', 5, at); stroke(g, '#fff', crest ? 2.8 : 1.9, at, crest ? [] : [3, 3]); } };
      if (x === null) { for (const way of [1, -1]) shaded(g, () => arrow(g, [xc - go * c, y + way * go * si], [xc + go * c, y - way * go * si], '#ffc778', 3, 12)); ticks_(crossMarks(q, xc, y, go)); }
      else for (const [side, x_] of [[1, xc], [-1, xc + Math.min(0.4 * w, go * c + 46)]]) { // on each side of the metal, one wave comes in and bounces off
        const room = side > 0 ? y - 8 : q.H - 8 - y, far = Math.min(l, room / si); if (far < 26) continue; const y_ = y - side * 4; g.save(); g.beginPath(); g.rect(0, side > 0 ? 0 : y + 2.5, w, side > 0 ? y - 2.5 : q.H); g.clip();
        shaded(g, () => { stroke(g, '#ffc778', 3, [[x_ - far * c, y_ - side * far * si], [x_, y_]]); arrow(g, [x_, y_], [x_ + far * c, y_ - side * far * si], '#ffc778', 3, 12); arrow(g, [x_ - 0.6 * far * c, y_ - side * 0.6 * far * si], [x_ - 0.42 * far * c, y_ - side * 0.42 * far * si], '#ffc778', 3, 12); }); ticks_(crossMarks(q, x_, y, far, [side])); g.restore();
      }
      stroke(g, 'rgba(255,255,255,.55)', 1.3, [[xc, y], [xc + 62, y]], [4, 4]); g.strokeStyle = ORCHID; g.lineWidth = 2.6; g.beginPath(); g.arc(xc, y, 38, -th, 0); g.stroke(); say(g, `θ′ = ${word(s.th)}°`, xc + 46 * Math.cos(th / 2) + 4, y - 46 * Math.sin(th / 2) + 4, { color: ORCHID, weight: 800, halo: HALO });
    }
    { const X1 = q.Z(LINE); stroke(g, 'rgba(255,255,255,.75)', 1.4, [[X1, 0], [X1, q.H]], [2, 5]); }
    if (x !== null) { const small_ = phone.matches, X_ = small_ ? 0.91 * w : Math.max(0.6 * w, 0.27 * w + 205); g.fillStyle = '#b4bac4'; g.fillRect(0, ys - 2.5, w, 5); dot(g, X_, ys, 13, '#191a1d'); dot(g, X_, ys, 11, '#fff'); arrow(g, [X_, ys], [X_, ys - 9], '#191a1d', 2, 6); arrow(g, [X_, ys], [X_, ys + 9], '#191a1d', 2, 6); say(g, moved ? 'metal' : 'Drag me', X_ + (small_ ? -20 : 20), ys - 10, { weight: 750, align: small_ ? 'right' : 'left', halo: HALO }); }
    else if (mark !== null && !(s.walls && w < 440)) say(g, '{E} = 0, at every moment', w - 8, mark - 8, { color: CORAL, align: 'right', weight: 750, halo: HALO });
    ruler(g, q);
  }

  // ---------- The pulse: above, a flash in open space, and below, the same pulse in the pipe. The dots mark one crest
  function drawPulse(g, w, h) {
    // While you follow one crest, there's no light beside it: nothing else should move
    const F = G.frameAt(r, now_), t = G.timeAt(r, now_), mid = G.middle(F, r.dz), left = 12, right = 14, wide = close_ ? 0.7 : r.view, z0 = close_ ? cap((Number.isNaN(mid) ? 0 : mid) - wide / 2, 0, r.view - wide) : 0, k = (w - left - right) / wide, X = z => left + (z - z0) * k, solo = show.crest && close_, R = solo ? Math.min(62, h * 0.22) : Math.min(34, h * 0.12), yA = 44 + R, yB = solo ? (h - 4) / 2 : h - 40 - R, om = TAU * s.fp * 1e9, width = r.before;
    const from = Math.max(0, z0), to = Math.min(r.view, z0 + wide); for (const [y, name] of [[yA, 'light, in open space'], [yB, 'the pulse, in the pipe']]) { if (solo && y === yA) continue; stroke(g, '#4a4d55', 1.2, [[X(from), y], [X(to), y]]); say(g, name, left, y - R - (y === yB ? 17 : 10), { weight: 700, color: INK.soft, halo: HALO }); }
    metalBar(g, X(from), X(to), yB - R - 5, true); metalBar(g, X(from), X(to), yB + R + 5, false);
    const flash = (z, c) => { const q = t - z / G.C0, e = Math.exp(-2 * Math.LN2 * (q / width) ** 2); return c === null ? e : e * Math.cos(om * q); }, read = (z, c, F_ = F) => { const F = F_, q = cap(z / r.dz, 0, r.points - 2), j = Math.floor(q), f = q - j, a = F[2 * j] * (1 - f) + F[2 * j + 2] * f, b = F[2 * j + 1] * (1 - f) + F[2 * j + 3] * f; return c === null ? Math.hypot(a, b) : a; };
    // Each pulse leaves its outline at the end, so that the race can still be read when it's over
    const there = hid('r') ? [] : [[yA, r.light, z => Math.exp(-2 * Math.LN2 * ((r.light - z / G.C0) / width) ** 2)], [yB, r.arrive, z => read(z, null, G.frameAt(r, r.arrive))]]; for (const [y, when, f] of there) if (now_ >= when && !(solo && y === yA)) { g.fillStyle = 'rgba(255,179,71,.2)'; g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.3; g.beginPath(); for (const sg of [1, -1]) for (let j = 0, x0 = X(from), x1 = X(to); j <= 300; j++) { const x = sg > 0 ? x0 + (x1 - x0) * j / 300 : x1 - (x1 - x0) * j / 300; g.lineTo(x, y - sg * R * f(z0 + (x - left) / k)); } g.closePath(); g.fill(); g.stroke(); }
    for (const [y, f] of [[yA, flash], [yB, read]]) { if (solo && y === yA) continue; for (const [c, color, size, sides] of [[0, AMBER, 2.2, [1]], [null, 'rgba(255,255,255,.85)', 1.5, [1, -1]]]) for (const sg of sides) { g.strokeStyle = color; g.lineWidth = size; g.setLineDash(c === null ? [5, 4] : []); g.beginPath(); for (let x = X(from); x <= X(to); x += 1) { const z = z0 + (x - left) / k; g.lineTo(x, y - sg * R * f(z, c)); } g.stroke(); g.setLineDash([]); } }
    if (z0 + wide > 1 && z0 < 1) { stroke(g, INK.white, 1.8, [[X(1), 24], [X(1), h - 28]], [6, 5]); say(g, '1 m', X(1), 16, { size: 14, align: 'center', weight: 750 }); }
    if (show.crest) { // the marked crest. When it has died at the front, the next one takes over at the tail
      const j = cap(Math.round((now_ - r.start) / (r.times[1] - r.times[0])), 0, r.frames.length - 1), c = r.marks[j], seen = z => z >= from && z <= to, life = c ? c[2] : -1, old = r.lives[(life < 0 ? r.lives.length : life) - 1], since = old ? r.times[j] - r.times[old[1]] : Infinity, end = old && r.marks[Math.max(0, old[1] - 1)];
      if (end && !cover && since >= 0 && since < 0.35e-9 && seen(end[0])) say(g, 'gone', X(end[0]), yB + 20, { size: 14, color: ORANGE, align: 'center', weight: 750, halo: HALO });
      if (c && seen(c[0])) { const y = yB - R * c[1]; dot(g, X(c[0]), y, 7.5, '#191a1d'); dot(g, X(c[0]), y, 6, ORANGE); if (life && !cover && r.times[j] - r.times[r.lives[life][0]] < 0.35e-9) say(g, 'a new crest', cap(X(c[0]), 44, w - 44), y - 13, { size: 14, color: ORANGE, align: 'center', weight: 750, halo: HALO }); }
    }
    for (const [y, when] of [[yA, r.light], [yB, r.arrive]]) if (now_ >= when && !hid('r') && !(solo && y === yA)) say(g, unit.nano(when), close_ ? w - 8 : X(1) - 8, y - R - (y === yB ? 17 : 10), { size: 17, weight: 800, align: 'right', halo: HALO });
    const step = close_ ? 0.1 : 0.2; for (let z = Math.ceil(from / step - 1e-9) * step; z <= to + 1e-9; z += step) { const x = X(z); stroke(g, INK.soft, 1.2, [[x, h - 24], [x, h - 19]]); const lastX = X(Math.floor(to / step + 1e-9) * step); if (x > lastX - 1 || x < lastX - 46) say(g, plain(z, 1) + (x > w - 40 ? ' m' : ''), Math.min(x, w - 3), h - 5, { ...tag, align: x > w - 30 ? 'right' : 'center' }); } stroke(g, INK.soft, 1.2, [[X(from), h - 24], [X(to), h - 24]]);
  }

  function drawSpace() {
    const c = sheet('space'); if (!c) return; const { g, w, h } = c; cam = null; LUT = LUTS[+(pipe().er > 1)]; if (is('cross')) return drawCross(g, w, h); if (is('pulse')) return drawPulse(g, w, h); if (long() && view.name === 'angle') return draw3D(g, w, h); if (long() && view.name === 'end') return drawEnd(g, w, h); drawAbove(g, w, h);
  }

  // ---------- The triangle: k along the ray, one side across the pipe, and what's left for the way along it
  function drawTri() {
    const c = sheet('tri'); if (!c || $('of-tri').hidden) return; const { g, w, h } = c, cross = is('cross'), k = r.k, across = cross ? k * Math.sin(r.th) : r.q, along = cross ? k * Math.cos(r.th) : r.runs && !edge() ? r.beta : 0, [, m, n] = mode(), name = cross ? 'across' : m && n ? 'across' : n ? 'π/b' : m > 1 ? '2π/a' : 'π/a', u = v => tunnel() ? plain(v, 2) : v.toFixed(0);
    if (hid('t')) { question(g, w / 2, h / 2 + 14); return; }
    const base = tunnel() ? [0.4, 0.8, 1.5, 2.6] : [80, 120, 160, 220, 320, 480, 700, 1000, 1400], top = Math.max(k, across), span = base.find(v => v >= top * 0.999) || top, H = h - 34, S = Math.min(H / span, (w - 170) / span), y0 = h - 24, stand = cross || r.runs && !edge(), x0 = 74, x1 = x0 + along * S, y1 = y0 - across * S;
    stroke(g, METAL, 5, [[x1, y0], [x1, y1]]); say(g, `${name} = ${u(across)}`, x1 + 10, (y0 + y1) / 2 + 5, { color: '#c3c8d0', weight: 750 });
    if (stand) { stroke(g, INK.white, 3, [[x0, y0], [x1, y0]]); arrow(g, [x0, y0], [x1, y1], AMBER, 4, 13); g.strokeStyle = ORCHID; g.lineWidth = 2.4; const R = Math.min(30, 0.55 * along * S + 8); g.beginPath(); g.arc(x0, y0, R, -Math.atan2(across, along), 0); g.stroke(); say(g, `${cross ? 'along' : 'β'} = ${u(along)}`, Math.max(x0 + 30, (x0 + x1) / 2), y0 + 18, { align: 'center', weight: 750 }); const mx = (x0 + x1) / 2, my = (y0 + y1) / 2; say(g, `{k} = ${u(k)}`, Math.max(70, mx - 14), my - 8, { color: AMBER, align: 'right', weight: 800, halo: HALO }); }
    else { arrow(g, [x0 - 32, y0], [x0 - 32, y0 - k * S], AMBER, 4, 13); say(g, `{k} = ${u(k)}`, x0 - 32, y0 + 18, { color: AMBER, align: 'center', weight: 800 }); for (const [j, t] of (edge() ? ['Just as long:', 'nothing is left', 'for the way along.'] : ['k is too short:', 'no angle fits.']).reverse().entries()) say(g, t, x0 + 88, y0 - 2 - 18 * j, { size: 14, color: INK.soft }); }
    say(g, 'rad/m', w - 4, 14, { ...tag, align: 'right' });
  }

  // ---------- The graphs
  const nice = v => { const p = 10 ** Math.floor(Math.log10(v)), m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; };
  function drawCurve() {
    const c = sheet('curve'); if (!c) return; const { g, w, h } = c; if (hid('g')) { question(g, w / 2, h / 2 + 8); say(g, 'first your prediction', w / 2, h / 2 + 34, { ...tag, size: 14, align: 'center' }); return; }
    ({ along: drawAlong, modes: drawPatterns, speeds: drawSpeeds, across: drawAcross, end: drawArrival, tuning: drawTuning, lengths: drawLengths })[tab](g, w, h);
  }
  function frame_(g, w, h, { x: [a, b], y: [lo, hi], xs, ys, top = 26, name = '', left = 40 }) { // axes with their numbers
    const x0 = left, x1 = w - 12, y0 = top, y1 = h - 24, X = v => x0 + (x1 - x0) * (v - a) / (b - a), Y = v => y1 - (y1 - y0) * (v - lo) / (hi - lo); for (const [v, t] of ys) { stroke(g, v === 0 ? '#5a5e68' : INK.rule, 1, [[x0, Y(v)], [x1, Y(v)]]); say(g, t, x0 - 6, Y(v) + 5, { ...tag, align: 'right' }); }
    const end = xs[xs.length - 1]; for (const v of xs) { stroke(g, INK.rule, 1, [[X(v), y1], [X(v), y1 + 4]]); if (v !== end && X(v) > Math.min(X(end), x1 + 8) - 18 - 8 * (name.length + String(end).length)) continue; say(g, plain(v, 2) + (v === end ? name : ''), Math.min(X(v), x1 + 8), y1 + 18, { ...tag, align: v === xs[xs.length - 1] ? 'right' : 'center' }); } return { X, Y, x0, x1, y0, y1 };
  }
  const ticks = (a, b, n) => { const d = nice((b - a) / n), out = []; for (let v = Math.ceil(a / d - 1e-9) * d; v <= b + 1e-9; v += d) out.push(Math.round(v / d) * d); return out; };
  function bracket(g, a, b, y, text, color, w) { stroke(g, color, 1.6, [[a, y + 6], [a, y], [b, y], [b, y + 6]]); const wide = 7.4 * text.length; say(g, text, cap((a + b) / 2, wide / 2, w - wide / 2), y - 5, { size: 14, color, align: 'center', weight: 750, halo: HALO }); }
  function drawAlong(g, w, h) { // E along the middle of the pipe
    const L = length(), u = tunnel() ? 1 : 1e3, f = frame_(g, w, h, { x: [0, L * u], y: [-1.05, 1.05], xs: ticks(0, L * u, phone.matches ? 4 : 6), ys: [[1, '100%'], [0, '0'], [-1, '−100%']], top: 48, name: tunnel() ? ' m' : ' mm', left: 50 }), { X, Y } = f, N = 400, path = (fn, color, size, dash = []) => { g.strokeStyle = color; g.lineWidth = size; g.setLineDash(dash); g.beginPath(); for (let j = 0; j <= N; j++) g.lineTo(X(L * u * j / N), Y(fn(G.at(r.wave, L * j / N)))); g.stroke(); g.setLineDash([]); };
    path(z => Math.hypot(...z), 'rgba(255,255,255,.75)', 1.5, [5, 4]); path(z => -Math.hypot(...z), 'rgba(255,255,255,.75)', 1.5, [5, 4]); path(z => at_(z), AMBER, 2.8);
    if (probing()) { const px = X(probe() * u), v = at_(r.phasor); stroke(g, 'rgba(255,255,255,.7)', 1.4, [[px, f.y0], [px, f.y1]]); dot(g, px, Y(v), 6.5, '#191a1d'); dot(g, px, Y(v), 5, AMBER); }
    say(g, upright() ? '{E}' : '{E}, across the pipe', 50, 15, { color: AMBER, size: 15, weight: 800 }); if (w > 330 || upright()) say(g, 'compared with the entrance', w - 8, 15, { ...tag, align: 'right' });
    if (r.runs && !edge()) { const phase = Math.atan2(r.wave.X[1], r.wave.X[0]) + TAU * turn; let z = ((phase / TAU) % 1 + 1) % 1 * r.crest; if (r.crest <= L && !first && !brief() && (!rows || rows.includes('crest'))) { if (z + r.crest > L) z = Math.max(0, z - r.crest * Math.ceil((z + r.crest - L) / r.crest)); if (z + r.crest <= L + 1e-9) bracket(g, X(z * u), X((z + r.crest) * u), 38, `${unit.span(r.crest)} from crest to crest`, ORANGE, w); } }
    else if (!edge()) { const d = r.depth; if (d < L) { stroke(g, ORANGE, 1.6, [[X(d * u), Y(Math.exp(-1))], [X(d * u), f.y1]], [4, 3]); dot(g, X(d * u), Y(Math.exp(-1)), 4.5, ORANGE); say(g, `37% after ${unit.span(d)}`, X(d * u) + 9, Y(0.62), { size: 14.5, color: ORANGE, weight: 750, halo: HALO }); } }
  }
  function drawPatterns(g, w, h) { // the cutoffs on one frequency axis
    const p = pipe(), one = tunnel() ? 1e6 : 1e9, top = tunnel() ? 120 : 20, f = freq() / one, list = Object.values(MODES).map(q => [q, G.cutoffK(p, q) * G.speed(p) / TAU / one]).sort((a, b) => a[1] - b[1]), x0 = 54, x1 = w - 14, y0 = 26, y1 = h - 24, X = v => x0 + (x1 - x0) * v / top, H = (y1 - y0) / list.length;
    for (const v of ticks(0, top, phone.matches ? 4 : 10)) { stroke(g, INK.rule, 1, [[X(v), y0], [X(v), y1 + 4]]); say(g, plain(v), X(v), y1 + 18, { ...tag, align: 'center' }); }
    const line = () => stroke(g, INK.white, 2, [[X(f), y0 - 6], [X(f), y1]]); line();
    list.forEach(([q, fc], j) => { const y = y0 + H * (j + 0.5), on = f > fc, sel = q === mode(); if (sel) { g.fillStyle = '#2b2d34'; g.fillRect(0, y - H / 2 + 1, w, H - 2); } say(g, nameOf(q), 4, y + 5, { size: 15, weight: on ? 800 : 600, color: on ? AMBER : INK.soft }); if (fc < top) { g.fillStyle = on ? 'rgba(255,179,71,.55)' : '#3b3e47'; g.fillRect(X(fc), y - 6, x1 - X(fc), 12); stroke(g, on ? AMBER : INK.soft, 3, [[X(fc), y - 9], [X(fc), y + 9]]); say(g, fc.toFixed(fc < 100 ? 2 : 0), X(fc) - 7, y + 5, { size: 13.5, color: on ? INK.white : INK.soft, align: 'right', weight: 700, halo: sel ? 'rgba(43,45,52,.9)' : HALO }); } else say(g, `from ${fc.toFixed(1)}`, x1, y + 5, { ...tag, align: 'right' }); });
    say(g, `${word(f)} ${tunnel() ? 'MHz' : 'GHz'}`, cap(X(f), 44, w - 44), 14, { align: 'center', weight: 800 }); say(g, tunnel() ? 'MHz' : 'GHz', 4, y1 + 18, tag);
  }
  function drawSpeeds(g, w, h) { // both speeds against the frequency, in units of light
    const one = tunnel() ? 1e6 : 1e9, top = tunnel() ? 120 : 20, f = freq() / one, fc = r.fc / one, F = frame_(g, w, h, { x: [0, top], y: [0, 3], xs: ticks(0, top, phone.matches ? 4 : 10), ys: [[0, '0'], [1, '{c}'], [2, '2{c}'], [3, '3{c}']], name: tunnel() ? ' MHz' : ' GHz' }), { X, Y } = F, u = r.u / G.C0; stroke(g, '#6a6e79', 1.2, [[F.x0, Y(u)], [F.x1, Y(u)]], [4, 4]);
    g.save(); g.beginPath(); g.rect(F.x0, F.y0 - 2, F.x1 - F.x0, F.y1 - F.y0 + 4); g.clip(); for (const [way, color] of [[-1, AMBER], [1, INK.white]]) { g.strokeStyle = color; g.lineWidth = 2.4; g.beginPath(); for (let j = 1; j <= 300; j++) { const v = fc + (top - fc) * (j / 300) ** 2; if (v > fc) g.lineTo(X(v), Y(u * Math.sqrt(1 - (fc / v) ** 2) ** way)); } g.stroke(); } g.restore();
    if (fc < top) { stroke(g, METAL, 1.6, [[X(fc), F.y0], [X(fc), F.y1]], [5, 4]); say(g, 'cutoff', X(fc) - 6, F.y1 - 8, { ...tag, align: 'right' }); } say(g, 'crests', 40, 14, { color: AMBER, weight: 800 }); say(g, 'signal', 96, 14, { weight: 800 }); say(g, w > 330 ? 'their speeds along the pipe' : 'along the pipe', 152, 14, tag);
    if (r.runs && !edge()) for (const [v, color] of [[r.up / G.C0, AMBER], [r.ug / G.C0, INK.white]]) { if (v > 3) { say(g, `↑ ${v.toFixed(1)} c`, Math.min(X(f) + 6, w - 60), 40, { color, weight: 800, halo: HALO }); continue; } dot(g, X(f), Y(v), 7, '#191a1d'); dot(g, X(f), Y(v), 5.5, color); }
  }
  function drawAcross(g, w, h) { // E at this moment, along the dashed line in the picture
    const lo = -12, hi = 36, F = frame_(g, w, h, { x: [lo, hi], y: [-1.05, 1.05], xs: ticks(lo, hi, phone.matches ? 5 : 8), ys: [[1, '100%'], [0, '0'], [-1, '−100%']], top: 46, name: ' mm', left: 50 }), { X, Y } = F, x = (sheetAt() ?? 0) * 1e3, q = r.k * Math.sin(r.th) / 1e3; const shift = q * x, at = TAU * turn - r.k * Math.cos(r.th) * LINE, now = v => Math.sin(at + (sheetAt() === null ? 0 : v < x ? -shift : shift));
    for (const [fn, color, size, dash] of [[v => Math.sin(q * (v - x)), 'rgba(255,255,255,.75)', 1.5, [5, 4]], [v => -Math.sin(q * (v - x)), 'rgba(255,255,255,.75)', 1.5, [5, 4]], [v => Math.sin(q * (v - x)) * now(v), AMBER, 2.8, []]]) { g.strokeStyle = color; g.lineWidth = size; g.setLineDash(dash); g.beginPath(); for (let j = 0; j <= 300; j++) { const v = lo + (hi - lo) * j / 300; g.lineTo(X(v), Y(fn(v))); } g.stroke(); g.setLineDash([]); }
    const gap = r.gap * 1e3, zeros = []; for (let j = -20; j < 21; j++) { const v = x + j * gap; if (v >= lo && v <= hi) zeros.push(v); } for (const v of zeros) { dot(g, X(v), Y(0), 6, '#191a1d'); dot(g, X(v), Y(0), 4.5, CORAL); } if (sheetAt() !== null) stroke(g, '#b4bac4', 5, [[X(x), F.y0], [X(x), F.y1]]); if (s.walls) for (const v of [0, s.a]) stroke(g, METAL, 5, [[X(v), F.y0], [X(v), F.y1]]);
    say(g, '{E}', 50, 15, { color: AMBER, size: 15, weight: 800 }); say(g, w > 330 ? 'from the bottom to the top of the picture' : 'from the bottom to the top', w - 8, 15, { ...tag, align: 'right' }); const j = zeros.findIndex(v => v > -0.5 && v + gap <= hi + 1e-6); if (j >= 0) bracket(g, X(zeros[j]), X(zeros[j] + gap), 38, unit.mm(r.gap), CORAL, w);
  }
  function drawArrival(g, w, h) { // what someone at the end of the pipe sees, up to now
    const end = Math.max(7, r.end * 1e9), F = frame_(g, w, h, { x: [0, end], y: [0, 1.05], xs: ticks(0, end, phone.matches ? 5 : 8), ys: [[0, '0'], [1, '100%']], name: ' ns', left: 50, top: 42 }), { X, Y } = F, t = now_ * 1e9, L = r.light * 1e9;
    for (const [list, color, dash] of [[Array.from({ length: 160 }, (_, j) => { const q = L + (j / 80 - 1) * 2.5 * s.w; return [q, Math.exp(-2 * Math.LN2 * ((q - L) / s.w) ** 2)]; }), '#8f95a1', [5, 4]], [r.there.map(q => [q[0] * 1e9, q[1]]), AMBER, []]]) { g.strokeStyle = color; g.lineWidth = 2.6; g.setLineDash(dash); g.beginPath(); for (const [a, b] of list) if (a <= t && a >= 0) g.lineTo(X(a), Y(b)); g.stroke(); g.setLineDash([]); }
    if (t >= 0) stroke(g, 'rgba(255,255,255,.7)', 1.4, [[X(t), F.y0], [X(t), F.y1]]); const a = r.arrive * 1e9; if (t >= L && !hid('r')) say(g, `light: ${unit.nano(r.light)}`, X(L) - 4, 32, { color: '#b4bac4', weight: 750, align: 'right', halo: HALO }); if (t >= a && !hid('r')) say(g, `pulse: ${unit.nano(r.arrive)}`, Math.min(X(a) + 4, w - 112), 32, { color: AMBER, weight: 800, halo: HALO });
    say(g, 'How strong E is, 1 m down the pipe', 50, 14, tag);
  }
  function peaks(g, w, X, list) { const full = [-99, -99]; for (const [v, text] of list) { const x = cap(X(v), 70, w - 22), row = full.findIndex(q => x - q > 48); if (row < 0) continue; say(g, text, x, 20 + 15 * row, { size: 14, color: ORANGE, align: 'center', weight: 800, halo: HALO }); full[row] = x; } }     // numbers above the peaks, in two rows if they're close
  const TIMES = [[0, '0'], [0.25, '10×'], [0.5, '20×'], [0.75, '30×'], [1, '40×']];
  function drawTuning(g, w, h) { // how strong the field in the box gets at each frequency: only where you've tuned
    const F = frame_(g, w, h, { x: [5, 20], y: [0, 1.05], xs: ticks(5, 20, phone.matches ? 4 : 8), ys: TIMES, name: ' GHz', left: 50, top: 42 }), { X, Y } = F, all = heard.has('all'); g.strokeStyle = AMBER; g.lineWidth = 2.6; g.beginPath(); let on = false; const curve = [...r.list, ...r.notes.map(q => [q, G.box(pipe(), mode(), q, s.d / 1e3).most])].sort((a, b) => a[0] - b[0]);
    for (const [f, v] of curve) { const seen = all || heard.has(Math.round(f / 5e7)); if (seen) on ? g.lineTo(X(f / 1e9), Y(v / r.push(f) / LOUD)) : g.moveTo(X(f / 1e9), Y(v / r.push(f) / LOUD)); on = seen; } g.stroke();
    peaks(g, w, X, r.notes.filter(q => all || heard.has(Math.round(q / 5e7))).map(q => [q / 1e9, (q / 1e9).toFixed(2)]));
    const x = X(s.fb); stroke(g, 'rgba(255,255,255,.75)', 1.6, [[x, F.y0], [x, F.y1]]); dot(g, x, Y(r.times / LOUD), 7, '#191a1d'); dot(g, x, Y(r.times / LOUD), 5.5, '#fff'); if (!all && heard.size < 12) for (const [j, line] of ['Tune through, and', 'the graph draws itself.'].entries()) say(g, line, x < w / 2 ? x + 14 : x - 14, h / 2 - 8 + 19 * j, { ...tag, size: 14, align: x < w / 2 ? 'left' : 'right' });
  }

  function drawLengths(g, w, h) { // the same at one frequency, while the end wall moves
    const F = frame_(g, w, h, { x: [10, 60], y: [0, 1.05], xs: ticks(10, 60, 5), ys: TIMES, name: ' mm', left: 50, top: 42 }), { X, Y } = F, all = paced.has('all'), L = r.L; g.strokeStyle = AMBER; g.lineWidth = 2.6; g.beginPath(); let on = false;
    for (const [d, v] of [...L.list, ...L.notes.map(d => [d, G.box(pipe(), mode(), freq(), d).most]), [s.d / 1e3, r.now.most]].sort((a, b) => a[0] - b[0])) { const seen = all || paced.has(Math.round(d * 4e3)), y = Y(v / r.push(freq()) / LOUD); if (seen) on ? g.lineTo(X(d * 1e3), y) : g.moveTo(X(d * 1e3), y); on = seen; } g.stroke();
    peaks(g, w, X, L.notes.filter(d => all || paced.has(Math.round(d * 4e3))).map(d => [d * 1e3, (d * 1e3).toFixed(1)]));
    const x = X(s.d); stroke(g, 'rgba(255,255,255,.75)', 1.6, [[x, F.y0], [x, F.y1]]); dot(g, x, Y(r.times / LOUD), 7, '#191a1d'); dot(g, x, Y(r.times / LOUD), 5.5, '#fff'); if (!all && paced.size < 10) for (const [j, line] of ['Move the end wall, and', 'the graph draws itself.'].entries()) say(g, line, x < w / 2 ? x + 14 : x - 14, h / 2 - 8 + 19 * j, { ...tag, size: 14, align: x < w / 2 ? 'left' : 'right' });
  }

  // ---------- Equations, each with the lab's own reading
  function equations() {
    const list = [], add = (kind, name, num, lines, star = false) => list.push({ kind, name, num, star, line: star, tag: '', lines }), p = pipe(), M = mode(), [, m, n] = M, f = freq(), q = G.formulas(p, M, f), big = tunnel() ? 'm' : 'mm', U = p.er > 1 ? `${(q.u / 1e8).toFixed(2)}\\times10^{8}` : '3\\times10^{8}', len = v => tunnel() ? n_(v) : `${n_(v * 1e3, 2)}\\,\\text{mm}`, F = tunnel() ? n_(s.fm) : n_(f / 1e9, 2), Fc = v => (v / (tunnel() ? 1e6 : 1e9)).toFixed(2), none = (text) => () => ({ wait: text, skip: true });
    const nm = `${m}${n}`, root = `\\sqrt{1-\\left(\\frac{${Fc(q.fc)}}{${F}}\\right)^2}`, half = m && n ? `\\sqrt{\\left(\\frac{1}{${len(p.a)}}\\right)^2+\\left(\\frac{1}{${len(p.b)}}\\right)^2}` : null, cut = () => add('C', 'The cutoff frequency', '27.2', [{ tex: [`f_{${nm}}=\\frac{u_{p0}}{2}\\sqrt{\\left(\\frac{m}{a}\\right)^2+\\left(\\frac{n}{b}\\right)^2}`, half ? `=\\frac{${U}}{2}${half}` : `=\\frac{${m > 1 ? '2\\times' : ''}${U}}{2\\times${len(n ? p.b : p.a)}}`], value: q.fc, unit: 'freq', how: 'the lab: the frequency at which this mode just fits between the walls', read: r => r.fc }], true);
    if (is('cross')) {
      const k = r.k, th = s.th * RAD, gap = Math.PI / (k * Math.sin(th));
      add('Z', 'The lines where E is zero', '', [{ tex: ["\\frac{\\lambda/2}{\\sin\\theta'}", `=\\frac{${n_(r.lambda * 500, 2)}\\,\\text{mm}}{\\sin${s.th}^\\circ}`], value: gap, unit: 'mm', how: 'the lab: from zero to zero, in the sum of the two waves', read: r => r.gap }], true);
      add('K', 'Two sides of a triangle', '', [{ tex: ["\\text{across}=k\\sin\\theta'", `=${k.toFixed(0)}\\times\\sin${s.th}^\\circ`], value: k * Math.sin(th), unit: 'perM', how: 'the lab: π, divided by the distance between two zero lines', read: r => Math.PI / r.gap }]); return list;
    }
    if (long()) {
      cut(); const at = edge(), flat = 'at cutoff';
      if (at) { add('B', 'Right at the cutoff', '27.3', [{ tex: [`\\beta=\\frac{\\omega}{u_{p0}}${root}`], value: 0, text: 'about 0', how: 'the wave makes no way along the pipe, so there’s nothing to compare', read: none(flat) }]); return list; }
      if (r.runs) {
        if (!(m && n)) add('A', 'The angle of the zigzag', '', [{ tex: [`\\sin\\theta'=\\frac{f_{${nm}}}{f}`, `=\\frac{${Fc(q.fc)}}{${F}}`], value: q.angle / RAD, unit: 'deg', how: 'the lab: two crossing waves whose zeros lie on both walls', read: r => r.angle / RAD }]);
        add('B', 'What’s left for the way along the pipe', '27.3', [{ tex: [`\\beta=\\frac{\\omega}{u_{p0}}\\sqrt{1-\\left(\\frac{f_{${nm}}}{f}\\right)^2}`, `=${tunnel() ? n_(q.k, 2) : q.k.toFixed(0)}\\times${n_(q.root)}`], value: q.beta, unit: 'perM', how: 'the lab: how far the wave turns along each metre', read: r => r.beta }, { tex: ['\\frac{2\\pi}{\\beta}'], value: q.crest, unit: 'span', how: 'the lab: from crest to crest', read: r => r.crest }]);
        add('V', 'Two speeds', '27.4', [{ tex: [`u_p=\\frac{u_{p0}}{\\sqrt{1-(f_{${nm}}/f)^2}}`, `=\\frac{${U}}{${n_(q.root)}}`], value: q.up, unit: 'speed', how: 'the crests. The lab: crests per second × their distance', read: r => r.up }, { tex: [`u_g=u_{p0}\\sqrt{1-(f_{${nm}}/f)^2}`, `=${U}\\times${n_(q.root)}`], value: q.ug, unit: 'speed', how: 'a signal. The lab: how fast a slow beat of two close frequencies runs', read: r => r.ug }]);
        if (upright()) add('E', 'The wave in the pipe', '27.1', [{ tex: [`\\tilde E_y\\propto\\sin\\!\\left(\\frac{${m > 1 ? m : ''}\\pi x}{a}\\right)e^{-j\\beta z}`], ...playing ? { text: ' ' } : {}, value: Math.cos(TAU * turn - q.beta * probe()), unit: 'signed', scale: 5, how: playing ? 'press “Pause” to compare' : 'E at your probe at this moment. 1 is the highest value at the entrance', read: () => playing ? { wait: 'moving', skip: true } : at_(r.phasor) }]);
      } else {
        const side = m && n ? 'k_c' : n ? '\\frac{\\pi}{b}' : m > 1 ? '\\frac{2\\pi}{a}' : '\\frac{\\pi}{a}', z = probe(), e = Math.exp(-q.alpha * z);
        add('F', 'How fast it fades', '', [{ tex: [`\\alpha=\\sqrt{\\left(${side}\\right)^2-k^2}`, `=\\sqrt{${tunnel() ? n_(q.q, 3) : q.q.toFixed(0)}^2-${tunnel() ? n_(q.k, 3) : q.k.toFixed(0)}^2}`], value: q.alpha, unit: 'np', how: 'the lab: how fast the size of E falls along the pipe', read: r => r.alpha }, { tex: ['\\frac{1}{\\alpha}'], value: 1 / q.alpha, unit: 'span', how: 'the lab: the way to 37%', read: r => r.depth }, { tex: ['e^{-\\alpha z}', `=e^{-${n_(q.alpha * z, 2)}}`], value: e, unit: 'share', scale: e * (1 + q.alpha * z), how: tunnel() ? 'the lab: at the car, compared with the entrance' : 'the lab: at your probe, compared with the entrance', read: r => r.here }]);
      }
      return list;
    }
    if (is('pulse')) {
      const near = (got, target, text) => () => ({ wait: text(got), ok: Math.abs(got / target - 1) < 0.01, skip: true }), t = now_, off = Math.abs(r.arrive * q.ug / r.far - 1) >= 0.01;
      add('L', 'Light, in open space', '', [{ tex: ['t=\\frac{1\\,\\text{m}}{c}'], value: r.light, unit: 'nano', how: 'the lab lets it run at c', read: none('given') }]);
      add('T', 'The pulse: group velocity', '27.4', [{ tex: [`u_g=c\\,\\sqrt{1-(f_{10}/f)^2}`, `=c\\times${n_(q.root)}`], value: q.ug, unit: 'light', how: 'the lab: 1 m, divided by the time that the pulse needs', read: () => t < r.arrive ? { wait: 'on its way', skip: true } : near(r.far / r.arrive, q.ug, unit.light)() }, { tex: ['t=\\frac{1\\,\\text{m}}{u_g}'], value: 1 / q.ug, unit: 'nano', how: off ? 'the lab: when it’s strongest at the end. So close to cutoff, the pulse spreads so much that it has no single speed. Try a longer pulse' : 'the lab: when it’s strongest at the end, within 1%. A short pulse holds many frequencies', read: () => t < r.arrive ? { wait: 'on its way', skip: true } : near(r.arrive, 1 / q.ug, unit.nano)() }], true);
      add('V', 'The crests: phase velocity', '27.4', [{ tex: [`u_p=\\frac{c}{\\sqrt{1-(f_{10}/f)^2}}`, `=\\frac{c}{${n_(q.root)}}`], value: q.up, unit: 'light', how: Math.abs(r.crest / q.up - 1) < 0.01 ? 'the lab: follows one crest in the middle of the pulse, within 1%' : 'the lab: follows one crest. So close to cutoff, the pulse spreads, and its crests change on the way', read: near(r.crest, q.up, unit.light) }]); return list;
    }
    const d = s.d / 1e3, notes = [1, 2, 3, 4].map(j => [j, G.note(p, M, j, d)]).filter(v => v[1] > 5.15e9 && v[1] < 19.85e9), known = v => heard.has('all') || heard.has(Math.round(v / 5e7));
    add('N', 'The notes of the box', '27.5', notes.length ? notes.map(([j, v], i) => ({ tex: [i ? `f_{${nm}${j}}` : `f_{${nm}${j}}=\\frac{u_{p0}}{2}\\sqrt{${m ? `\\left(\\frac{${m}}{a}\\right)^2+` : ''}${n ? `\\left(\\frac{${n}}{b}\\right)^2+` : ''}\\left(\\frac{${j}}{d}\\right)^2}`], value: v, unit: 'freq', how: known(v) ? 'the lab: where the box answers loudest' : 'tune there, and the lab finds it', read: r => { const got = r.notes.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a, Infinity); return !known(v) ? { wait: 'not yet', skip: true } : Math.abs(got / v - 1) < 0.02 ? got : { wait: 'not seen', skip: true }; } })) : [{ tex: ['f_{mnp}=\\frac{u_{p0}}{2}\\sqrt{\\left(\\frac{m}{a}\\right)^2+\\left(\\frac{n}{b}\\right)^2+\\left(\\frac{p}{d}\\right)^2}'], value: G.note(p, M, 1, d), unit: 'freq', how: 'the lowest note of this mode is out of your range', read: none('–') }], true);
    const run = f > r.fc * 1.01 ? q.crest / 2 : null; if (run) add('D', 'Half a wave along the pipe', '27.3', [{ tex: ['\\frac{\\pi}{\\beta}', `\\text{ at }${F}\\,\\text{GHz}`], value: run, unit: 'mm', how: 'a box of this length, or twice or three times as long, rings at your frequency. The lab: from zero to zero in an open pipe', read: () => G.run(p, M, f, 0.1).crest / 2 }]); cut(); return list;
  }
  const ORDER = ['Z', 'K', 'T', 'V', 'L', 'N', 'C', 'F', 'A', 'B', 'E', 'D'], mine = () => focus || { cross: ['Z'], pipe: r.runs && !edge() ? brief() && upright() ? ['C', 'A'] : ['C', 'B'] : edge() ? ['C', 'B'] : ['C', 'F'], tunnel: r.runs && !edge() ? ['C', 'B'] : ['C', 'F'], pulse: ['T', 'V'], box: ['N'] }[s.exp];
  function writeEquations() {
    const first = mine(), at = q => first.includes(q.kind) ? first.indexOf(q.kind) : 50 + ORDER.indexOf(q.kind), list = equations().sort((a, b) => at(a) - at(b)), rest = list.filter(q => !first.includes(q.kind)); lines = [...listEquations($('equations'), list.filter(q => first.includes(q.kind)), true), ...listEquations($('other-equations'), rest, true)]; put($('more-name'), `All equations (${rest.length} more)`); compare(lines, r, true, 1); spare = rest.length; $('more-eq').hidden = !!cover || !spare;
    const say_ = is('cross') ? '<b>Two plane waves, added up.</b>' : long() ? edge() ? '<b>Right at the cutoff.</b> Go a little up or down.' : r.runs ? `<b>Above the cutoff: it runs.</b>` : '<b>Below the cutoff: it fades.</b> Such a field is called evanescent.' : is('pulse') ? '<b>A pulse, stepped through the pipe.</b>' : r.times > 8 ? '<b>The box rings.</b>' : r.times > 3 ? '<b>Close to a note.</b>' : '<b>Hardly any answer.</b> Tune, or move the end wall.', html = cover ? '<b>First your prediction.</b> Then the equations appear here, with your numbers.' : say_ + (edge() && long() ? '' : ' The dark boxes are the lab’s own readings.'); if (verdict !== html) { verdict = html; $('verdict').innerHTML = html; }
  }

  // ---------- Drawing only when something changes. One period of 10 GHz takes four seconds here, and the pulse one second for each ns
  let raf = 0, last = 0, told = 0, stale = true, aim = null;
  const stills = () => still.matches && is('pulse') && show.crest ? r.one : null;       // without motion: one crest at its birth, in the middle and at its end
  const pace = () => tunnel() ? cap(s.fm / 200, 0.12, 0.6) : freq() / 4e10;
  const frame = now => {
    raf = 0; const dt = Math.min(50, Math.max(0, now - last)) / 1000; last = now;
    if (playing) { if (is('pulse')) { now_ += dt * slow_ * 1e-9; if (now_ >= r.end) { now_ = r.end; playing = false; showSettings(); writeEquations(); } else if (now_ >= r.arrive && now_ - dt * slow_ * 1e-9 < r.arrive) writeEquations(); } else turn = (turn + dt * pace()) % 1; if (now - told > 90) { told = now; showNow(); } stale = true; }
    if (stale) { drawSpace(); drawTri(); drawCurve(); stale = false; } if (playing && !raf) raf = requestAnimationFrame(frame);
  };
  const refresh = () => { stale = true; if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  function play(on) { if (playing === on) return; playing = on; if (on && is('pulse') && now_ >= r.end - 1e-12) now_ = from_(); if (!on && !is('pulse')) turn = Math.round(turn * 72) / 72 % 1; update('words'); }
  function step(way) { play(false); if (stills()) { const l = r.one, j = way > 0 ? l.findIndex(t => t > now_ + 1e-12) : l.findLastIndex(t => t < now_ - 1e-12); now_ = l[j < 0 ? way > 0 ? 0 : 2 : j]; } else if (is('pulse')) now_ = cap(now_ + way * 0.2e-9, from_(), r.end); else turn = ((Math.round(turn * 24) + way) / 24 % 1 + 1) % 1; update('words'); }
  function open(exp) { if (fresh) s.f = start.f; fresh = false; s.exp = exp; first = false; slow_ = 1; focus = null; rows = null; see = null; if (exp === 'pulse') { now_ = -1; update('all'); now_ = from_(); } update('all'); playing = !still.matches; update('words'); }

  // ---------- Events
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.closest('.task,.tries')) return; const d = b.dataset;
    if (d.exp) { cover = ''; s.walls = 0; if (d.exp !== 'pipe' || !first) open(d.exp); }
    if (d.view) { view.name = d.view; update('words'); } if (d.tab) { tab = d.tab; if (is('box')) update('all'); else { showSettings(); refresh(); } }
    if (d.f) { set('f', +d.f); update('all'); } if (d.fp) { set('fp', +d.fp); if (!hid('c')) { now_ = -1; update('all'); now_ = from_(); playing = !still.matches; } update('all'); } if (d.fm) { set('fm', +d.fm); update('all'); }
    if (d.er) { set('er', +d.er); update('all'); } if (d.mode) { s.mode = d.mode; if (first) more(); update('all'); }
    if (d.sheet) { s.sheet = d.sheet === 'none' ? null : 1; moved = false; if (s.sheet !== null && r.gap > 0.037) s.sheet = 0; update('probe'); } if (d.close) { close_ = !!+d.close; showSettings(); refresh(); }
  });
  function more() { first = false; paper = true; tabs_ = true; }
  $('more-reads').addEventListener('click', () => { all_ = true; update('words'); });
  $('open-eq').addEventListener('click', () => { const was = first; if (first) more(); else paper = !paper; update('words'); if (paper && phone.matches && !was) $('paper').scrollIntoView(); }); $('more-tabs').addEventListener('click', () => { tabs_ = true; showSettings(); });
  $('of-size').addEventListener('toggle', () => { if (is('pipe', 'box')) update('all'); }); $('of-probe').addEventListener('toggle', () => update('words'));
  $('more-eq').addEventListener('toggle', () => fit(lines)); for (const k of ['H', 'rays', 'crest']) $('key-' + k).addEventListener('click', () => { show[k] = !show[k]; showSettings(); refresh(); });
  $('book').addEventListener('click', () => { s.a = start.a; s.b = start.b; update('all'); }); $('hear-all').addEventListener('click', () => { (tab === 'lengths' ? paced : heard).add('all'); update('words'); });
  $('go').addEventListener('click', () => { if (still.matches && !is('pulse')) step(1); else if (stills()) step(1); else if (still.matches) { now_ = now_ >= r.end - 1e-12 ? from_() : cap(now_ + 0.5e-9, from_(), r.end); update('words'); } else play(!playing); });
  $('clock').addEventListener('input', e => { const v = +e.target.value / 360; if (playing) play(false); if (is('pulse')) now_ = from_() + v * (r.end - from_()); else turn = v % 1; showNow(); refresh(); }); $('clock').addEventListener('change', () => update('words'));
  $('left').addEventListener('click', () => step(-1)); $('right').addEventListener('click', () => step(1)); for (const key of Object.keys(KNOBS)) wire(key);

  { // On the picture: your probe, the sheet of metal, the end wall, the time of the pulse, or the 3D view
    const c = $('space'), spot = e => { const q = c.getBoundingClientRect(); return [e.clientX - q.left, e.clientY - q.top]; }; let at = null, sure = false;
    const what = (x, y, touch) => { if (is('pulse')) return hid('c') ? '' : 'time'; if (long()) return view.name === 'angle' ? 'view' : view.name === 'above' && geo && probing() ? 'probe' : ''; if (!geo) return ''; if (is('cross')) return s.sheet !== null && Math.abs(y - geo.Y(sheetAt())) < (touch ? 30 : 18) ? 'sheet' : ''; return Math.abs(x - geo.Z(s.d / 1e3)) < (touch ? 40 : 26) ? 'wall' : ''; };
    const near = (x, y) => { const q = what(x, y, true); return q === 'sheet' || q === 'wall' || q === 'probe' && Math.abs(x - geo.Z(probe())) < 30; };
    const act = (x, y) => {
      if (held === 'view') { view.yaw += (x - at[0]) * 0.0085; view.pitch = cap(view.pitch + (y - at[1]) * 0.0085, -0.2, Math.PI / 2); refresh(); }
      if (held === 'probe') { const v = geo.z(x); set(tunnel() ? 'zt' : 'z', tunnel() ? Math.round(v * 2) / 2 : Math.round(v * 1e3)); update('probe', true); }
      if (held === 'sheet') { const v = geo.x(y), n = Math.round(v / r.gap); moved = true; if (Math.abs(v - n * r.gap) * geo.k < 4 && v > -0.01 && v < 0.036) s.sheet = n; else { s.xs = Math.round(cap(v * 1e3, -10, 36) * 10) / 10; s.sheet = 'x'; } update('probe', true); }
      if (held === 'wall') { moved = true; set('d', Math.round(geo.z(x) * 1e4) / 10); update('all', true); }
      if (held === 'time') { if (playing) play(false); now_ = cap(now_ + (x - at[0]) / c.clientWidth * 6e-9, from_(), r.end); showNow(); refresh(); }
      at = [x, y];
    };
    c.addEventListener('pointerdown', e => { if (held) return; const [x, y] = spot(e); held = what(x, y, e.pointerType === 'touch'); at = [x, y]; if (!held) { held = null; return; } sure = e.pointerType !== 'touch' || near(x, y); c.setPointerCapture(e.pointerId); if (sure && held !== 'view' && held !== 'time') act(x, y); });
    c.addEventListener('pointermove', e => { const [x, y] = spot(e); if (!held) { c.style.cursor = { probe: 'ew-resize', wall: 'ew-resize', sheet: 'ns-resize', view: 'grab', time: 'ew-resize' }[what(x, y)] || 'default'; return; } if (sure ||= Math.abs(x - at[0]) > 6) act(x, y); });
    const drop = () => { if (held) { const was = held; held = null; update(was === 'wall' ? 'all' : was === 'probe' || was === 'sheet' ? 'probe' : 'words'); } }; c.addEventListener('pointerup', drop); c.addEventListener('pointercancel', drop);
    c.addEventListener('touchstart', e => { const q = c.getBoundingClientRect(), f = e.touches[0]; if (near(f.clientX - q.left, f.clientY - q.top)) e.preventDefault(); }, { passive: false });      // a finger on empty space may also scroll the page
    c.addEventListener('keydown', e => {
      const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!way) return; e.preventDefault();
      if (long() && view.name === 'angle') { view.yaw += 0.1 * way[0]; view.pitch = cap(view.pitch + 0.1 * way[1], -0.2, Math.PI / 2); refresh(); return; } const v = way[0] || way[1];
      if (long()) { const key = tunnel() ? 'zt' : 'z'; $('of-probe').open = true; set(key, s[key] + v * (tunnel() ? 1 : 2)); update('probe'); } else if (is('cross') && s.sheet !== null) { set('xs', value('xs') + v * 0.5); moved = true; update('probe'); } else if (is('box')) { set('d', s.d + v * 0.5); moved = true; update('all'); } else if (is('pulse') && !hid('c')) step(v);
    });
  }
  LabKit.drag('curve', (x, w) => {
    if (tab === 'along') { if (first) return; $('of-probe').open = true; const t = cap((x - 50) / (w - 62), 0, 1) * length(); set(tunnel() ? 'zt' : 'z', tunnel() ? Math.round(t * 2) / 2 : Math.round(t * 1e3)); update('probe', true); }
    if (tab === 'modes' || tab === 'speeds') { if (hid('g')) return; const x0 = tab === 'modes' ? 54 : 40, t = cap((x - x0) / (w - x0 - (tab === 'modes' ? 14 : 12)), 0, 1) * (tunnel() ? 120 : 20); set(tunnel() ? 'fm' : 'f', tunnel() ? Math.round(t) : Math.round(t * 10) / 10); update('all', true); }
    if (tab === 'tuning' && !hid('g')) { set('fb', Math.round((5 + 15 * cap((x - 50) / (w - 62), 0, 1)) * 20) / 20); update('all', true); }
    if (tab === 'lengths' && !hid('g')) { moved = true; set('d', Math.round((10 + 50 * cap((x - 50) / (w - 62), 0, 1)) * 10) / 10); update('all', true); }
    if (tab === 'end' && !hid('c')) { if (playing) play(false); now_ = cap(cap((x - 50) / (w - 62), 0, 1) * Math.max(7e-9, r.end), from_(), r.end); showNow(); refresh(); }
  }); $('curve').addEventListener('pointerup', () => update('words'));

  let need = '', told_eq = true; const uncover = () => { if (!cover) return; const ran = hid('c'); cover = ''; if (ran && !still.matches) { now_ = show.crest ? r.one[0] : from_(); playing = true; } else if (ran) now_ = show.crest ? r.one[0] : r.arrive; update('words'); };
  taskBar(({ task: set_, to }, byGuess) => {
    const { cover: hide = 'q', keys = '', look: from = 'above', tab: graph = '', eq = '', open: fold = '', rows: only = '', turn: t = 0, play: go = 1, near = 0, slow = 1, use = '', see: extra = '', ...rest } = JSON.parse(set_), guessed = byGuess || $('task-guess').querySelector('[aria-pressed=true]') || !$('task-a').hidden;
    Object.assign(s, start, rest); fresh = false; for (const k of Object.keys(show)) show[k] = keys.split(',').includes(k); first = false; paper = guessed && !$('task-a').hidden; tabs_ = !!graph && graph !== 'along' || eq.includes('V'); focus = eq ? eq.split(',') : null; rows = only ? only.split(',') : null; see = extra.split(','); view.name = from; tab = graph || TABS[s.exp][0]; turn = t; close_ = !!near; slow_ = slow; need = use; moved = long(); told_eq = paper; lastBox = lastLong = ''; last_ = last_d = null; playing = false; cover = guessed ? '' : hide;
    for (const k of ['size', 'modes', 'probe']) $('of-' + k).open = fold.split(',').includes(k); $('lab').dataset.first = fold; now_ = -1; update('all'); if (is('pulse')) { now_ = show.crest ? r.one[0] : guessed && still.matches ? r.arrive : from_(); } playing = !!go && !still.matches && !hid('c'); update('all');
    if (!byGuess) $(to || (phone.matches ? 'picture' : 'bench')).scrollIntoView();
  });
  // On a phone, what the task asks for has to be in view above the open task
  const inView = () => { const e = phone.matches && need && document.querySelector(need); if (!e || $('task').classList.contains('shut')) return; const over = e.getBoundingClientRect().bottom + 8 - $('task').getBoundingClientRect().top; if (over > 0) scrollBy({ top: over }); };
  // The equations come with the answer. Until then, the picture has their place
  $('task-guess').addEventListener('click', e => { if (e.target.closest('button')) { uncover(); requestAnimationFrame(inView); } }); $('task-check').addEventListener('click', () => { uncover(); if (!paper && !first && !$('task-a').hidden && !told_eq) { paper = told_eq = true; update('words'); } requestAnimationFrame(inView); }); $('unveil').addEventListener('click', uncover);

  // ---------- Start
  texOnPage(); first = is('pipe') && !/[?&](?!t=)\w+=/.test(location.search); paper = tabs_ = !first; const stopped = recall(); if (first) { s.f = OPEN; fresh = true; } if (s.a !== start.a || s.b !== start.b || s.er !== 1) $('of-size').open = true; if (s.mode !== 'TE10') $('of-modes').open = true; if (is('cross')) show.rays = true; if (is('pipe') && s.f * 1e9 && location.search.includes('z=')) $('of-probe').open = true; now_ = -1; update('all'); if (is('pulse')) now_ = still.matches ? r.arrive : from_(); playing = !still.matches && !stopped; update('all');
  const resized = new ResizeObserver(list => { for (const e of list) boxes.set(e.target, { w: e.contentRect.width, h: e.contentRect.height }); fit(lines); refresh(); }); for (const id of ['space', 'tri', 'curve']) resized.observe($(id));
  document.fonts?.ready.then(() => fit(lines)); document.fonts?.load('italic 17px KaTeX_Math').then(refresh, () => {}); document.fonts?.load('17px KaTeX_Main').then(refresh, () => {});
}
