// Lab 10, the page: the two materials and the layer between them, the picture of the waves, the graph of what comes back, and
// the equations beside the lab's readings. The physics is in surface-engine.js, and what the labs share in lab-kit.js.
{
  const F = SurfaceEngine, V = SpaceView, { $, INK, neat, round3, plain, unit, ohms, number, put, fill, n_, tex, sheet, boxes, stroke, say, dot, listEquations, compare, fit, texOnPage, taskBar } = LabKit;
  const still = matchMedia('(prefers-reduced-motion: reduce)'), AMBER = '#ffb347', TEAL = '#5fd0b8', HALO = 'rgba(25,26,29,.82)', RAD = Math.PI / 180, TAU = 2 * Math.PI, E0 = 100, REST = 0.9; // REST: the instant that stands still, chosen so that no standing wave is at zero just then

  // ---------- State. Lengths are in nm and angles in degrees. d = 0 means that there's no layer. B is the height of the picture,
  // x what the graph and the slider at the foot run along. The light is a 'steady' wave or a short 'flash', and the picture is
  // 'flat', seen from the side, or in '3d'. `cover` hides what a task asks for until there's a prediction: 'all' (everything but
  // the incoming wave), 'behind' (what's beyond the surface), 'next' (the graph beyond the present place) or 'layer' (which layer
  // is the best one). The last two hide everything as soon as the setting leaves the one that the task started with, `was`.
  // With 'turn', the student turns the crests behind the surface by hand, and `mine` is their tilt.
  const start = { n1: 1, n2: 1.5, nl: 1.38, d: 0, t: 45, w: 600, pol: 'across', B: 4000, x: 't', wave: 'steady', look: 'flat' }, s = { ...start };
  const show = { rays: true, fields: true, meet: false, wide: false, close: false }, FAR = [1000, 2000, 4000];
  const RANGE = { n1: [1, 3, 0.01], n2: [1, 3, 0.01], nl: [1, 3, 0.01], d: [0, 600, 1], t: [0, 89, 0.1], w: [380, 780, 1] }, MATTER = [[1, 'air'], [1.33, 'water'], [1.5, 'glass'], [2.42, 'diamond'], [Infinity, 'metal']];
  const AXIS = { t: { lo: 0, hi: 90, sym: '{θ_i}', unit: '°', digits: 1, ticks: [0, 15, 30, 45, 60, 75, 90], word: 'angle' }, w: { lo: 380, hi: 780, sym: '{λ_0}', unit: ' nm', digits: 0, ticks: [400, 500, 600, 700], word: 'wavelength' }, d: { lo: 0, hi: 600, sym: '{d}', unit: ' nm', digits: 0, ticks: [0, 100, 200, 300, 400, 500, 600], word: 'thickness' }, nl: { lo: 1, hi: 3, sym: '{n_2}', unit: '', digits: 2, ticks: [1, 1.5, 2, 2.5, 3], word: 'index n₂' } };
  let q = {}, r = {}, bottom = 2, cover = null, was = null, mine = null, found = false, running = !still.matches, sweeping = false, phase = REST, curves = null, maps = null, held = null, seen = true, profile = null, items = null;
  const FLAT = [0, 0], ANGLE = [-0.62, 0.34], view = { yaw: 0, pitch: 0 }; let aim = null, solid = 0;                                     // the camera of the 3D picture, and how far it has come from the flat one
  const cap = (v, a, b) => Math.min(b, Math.max(a, v)), strayed = () => (cover === 'next' || cover === 'layer') && Object.keys(RANGE).some(k => s[k] !== was[k]), shade = () => cover === 'all' || cover === 'turn' || strayed() ? 'all' : cover === 'behind' ? cover : null, hidden = () => !!shade(), metal = () => s.n2 === Infinity, layer = () => s.d > 0, kinds = () => s.pol === 'both' ? ['across', 'plane'] : [s.pol];
  const called = n => MATTER.find(m => Math.abs(m[0] - n) < 1e-9 || m[0] === n)?.[1], p3 = v => { const a = Math.abs(v); return a >= 99.95 ? v.toFixed(0) : a >= 9.995 ? v.toFixed(1) : a >= 0.0995 ? v.toFixed(2) : a < 5e-4 ? '0' : String(Number(v.toPrecision(2))); };
  const comes = v => v < 1e-4 ? v < 1e-9 ? '0%' : 'under 0.01%' : percent(v), percent = v => { const p = 100 * v; return (p > 99.95 ? p > 99.9999 ? '100' : plain(Math.floor(p * 1000) / 1000, 3) : p3(p)) + '%'; }, volts = v => neat(v > 99.5 && v < 100.5 ? plain(v, 1) : round3(Math.abs(v) < 5e-3 ? 0 : v)) + ' V/m', deg = v => plain(v, 1) + '°', nm = v => plain(v, 0) + '\u00a0nm';
  Object.assign(unit, { share: percent, field: volts, deg: v => plain(v, 2) + '°', nm: v => v === Infinity ? '∞' : plain(v * 1e9, 1) + ' nm', index: v => plain(v, 3), watt: v => round3(v) + ' W/m²', amp: v => round3(Math.abs(v) < 1e-9 ? 0 : v * 1e3) + ' mA/m' });
  const media = (o = s) => [{ n: o.n1 }, ...o.d > 0 ? [{ n: o.nl, d: o.d * 1e-9 }] : [], { n: o.n2 }], light = (kind, o = s) => ({ media: media(o), t: o.t, lam: o.w * 1e-9, across: kind === 'across', E: E0 });
  const canTurn = () => !layer() && !metal() && s.t > 0 && s.look === 'flat', lost = () => !metal() && s.n1 * Math.sin(s.t * RAD) > s.n2;      // lost: no wave in the last material fits the crests

  // ---------- Work out what has changed. `quick` while a slider moves: the equations follow a little later
  let written = 0, later = 0, stale = true;
  function update(quick = false, graph = true) {
    found = false; if (cover === 'turn' && !canTurn()) { cover = null; mine = null; }
    for (const kind of ['across', 'plane']) { const sol = F.solve(light(kind)); q[kind] = { sol, m: F.measure(sol), th: F.theory(light(kind)) }; }
    const all = kinds().map(k => q[k].m), mean = key => all.reduce((a, m) => a + m[key], 0) / all.length; r = { R: mean('R'), T: mean('T'), t: all[0].t };
    maps = null; profile = null; items = null; if (graph) curves = null; showSettings(); refresh();
    clearTimeout(later); if (quick && performance.now() - written < 160) { later = setTimeout(() => { written = performance.now(); writeEquations(); }, 170); return; }
    written = performance.now(); writeEquations(); if (!quick) remember();
  }
  const turned = () => layer() || metal() || s.n1 === s.n2 ? null : F.brewster(s.n1, s.n2), limit = () => metal() ? null : F.critical(s.n1, s.n2);
  function set(key, v) { const [lo, hi, step] = RANGE[key]; s[key] = key === 'n2' && v === Infinity ? v : cap(Math.round(v / step) * step, lo, hi); if (key !== 'n2' || v !== Infinity) s[key] = Number(s[key].toFixed(3)); }

  // ---------- Settings on the page
  function wire(key) {
    const box = $(key), bar = $(key + '-r');
    bar.addEventListener('input', () => { stop(); set(key, +bar.value); update(true, s.x !== key || cover); }); bar.addEventListener('change', () => update());
    box.addEventListener('focus', () => box.select()); box.addEventListener('keydown', e => { if (e.key === 'Enter') box.blur(); });
    box.addEventListener('change', () => { stop(); const text = box.value.trim().toLowerCase(), name = MATTER.find(m => m[1] === text), v = name && key[0] === 'n' ? name[0] : number(text); if (!Number.isNaN(v) && (v < Infinity || key === 'n2')) set(key, v); box.blur(); update(); });
  }
  const written_ = (key, v) => v === Infinity ? 'metal' : plain(v, { t: 1, d: 0, w: 0 }[key] ?? 2);
  function showSettings() {
    for (const key of Object.keys(RANGE)) { const box = $(key), bar = $(key + '-r'); if (document.activeElement !== box) box.value = written_(key, s[key]); bar.value = s[key] === Infinity ? bar.max : s[key]; fill(bar); bar.setAttribute('aria-valuetext', written_(key, s[key]) + { t: '°', d: ' nm', w: ' nm' }[key]); }
    for (const b of document.querySelectorAll('[data-n]')) b.setAttribute('aria-pressed', s[b.dataset.for] === (b.dataset.n === 'metal' ? Infinity : +b.dataset.n));
    for (const b of document.querySelectorAll('[data-pol]')) b.setAttribute('aria-pressed', b.dataset.pol === s.pol);
    put($('pol-is'), { across: 'E swings in and out: ⊥, perpendicular', plane: 'E swings within the screen: ∥, parallel', both: 'As much of ⊥ as of ∥, like daylight' }[s.pol]);
    { const b = document.querySelector('[data-wave]'); b.setAttribute('aria-pressed', flash()); b.disabled = layer() || cover === 'turn'; } for (const b of document.querySelectorAll('[data-look]')) b.setAttribute('aria-pressed', b.dataset.look === s.look);
    for (const b of document.querySelectorAll('[data-x]')) { b.setAttribute('aria-pressed', b.dataset.x === s.x); b.hidden = 'nl d'.includes(b.dataset.x) && !layer() && !'nl d'.includes(s.x); }
    for (const b of document.querySelectorAll('[data-key]')) b.setAttribute('aria-pressed', show[b.dataset.key]);
    const kind = !layer() ? 'none' : Math.abs(s.nl - Math.sqrt(s.n1 * s.n2)) < 1e-6 && Math.abs(s.d - s.w / 4 / s.nl) < 1e-6 ? 'quarter' : s.nl === 1.38 && s.d === 100 ? 'mgf' : s.nl === 1 && s.d === 100 ? 'gap' : 'own';
    for (const b of document.querySelectorAll('[data-layer]')) b.setAttribute('aria-pressed', b.dataset.layer === kind);
    const flat = s.look === 'flat', off = { meet: !flat || flash() || metal() || !s.t || cover === 'turn' || blurred(), wide: !flat || cover === 'turn', fields: flat && (s.pol === 'both' || flash() || cover === 'turn') }; for (const key in off) document.querySelector(`[data-key=${key}]`).disabled = off[key];
    $('own').disabled = !canTurn() || !!cover && cover !== 'turn'; $('own').setAttribute('aria-pressed', cover === 'turn'); 
    $('lab').classList.toggle('layered', layer()); $('nearer').disabled = s.look === '3d' || s.B === FAR[0]; $('further').disabled = s.look === '3d' || s.B === FAR.at(-1); $('other-way').disabled = metal();
    const a = AXIS[s.x], w = $('walk'), shut = hidden(), own = cover === 'turn'; w.min = own ? 0 : a.lo; w.max = own ? 90 : RANGE[s.x][1]; w.step = own ? 0.5 : RANGE[s.x][2]; w.value = own ? mine : s[s.x]; fill(w); w.setAttribute('aria-valuetext', own ? deg(mine) : written_(s.x, s[s.x]) + a.unit);
    put($('walk-name'), own ? 'The tilt of your crests' : a.word[0].toUpperCase() + a.word.slice(1)); if (own) tally(); else put($('walk-out'), `${s.x === 'nl' ? 'n₂ = ' : ''}${written_(s.x, s[s.x])}${a.unit}: ${shut ? '?' : comes(r.R).replace('under ', '<')} back`); $('go').disabled = $('play').disabled = own;
    $('reads').hidden = $('bars').hidden = shut; $('veil').hidden = !shut; put($('veil-is'), own ? 'What comes back? Turn the crests until they all meet. Then the numbers appear.' : 'What comes back? First your prediction, in the task.'); $('equations').hidden = $('rest').hidden = $('cable-is').hidden = shut; $('how').hidden = $('special').hidden = !!cover; if (bottom !== (layer() ? 3 : 2)) { bottom = layer() ? 3 : 2; tex($('n2').parentNode.querySelector('.tex'), 'n_' + bottom); }
    put($('q-R'), comes(r.R)); put($('q-T'), percent(r.T)); put($('q-t'), metal() ? '' : lost() ? '(no angle fits)' : r.t === null ? '' : 'at ' + deg(r.t));
    const two = s.t > 0 && s.pol === 'both', pairs = (s.t ? kinds() : ['across']).map(k => [F.level(q[k].sol, -F.NEAR), F.level(q[k].sol, -F.NEAR, true)]), list = (j, f) => pairs.map((p, i) => (two ? '⊥∥'[i] + ' ' : '') + f(p[j])).join(', '); put($('q-E'), list(0, v => round3(v < 5e-3 ? 0 : v)) + ' V/m'); put($('q-H'), list(1, v => round3(v * 1e3)) + ' mA/m'); if (!shut) bars();
    { const code = !s.t ? '\\eta_1\\text{ and }\\eta_2' : s.pol === 'plane' ? '\\eta_1\\cos\\theta_i\\text{ and }\\eta_2\\cos\\theta_t' : '\\eta_1/\\cos\\theta_i\\text{ and }\\eta_2/\\cos\\theta_t', el = $('fit-z'); if (el.dataset.now !== code) { el.dataset.now = code; tex(el, code); } }
    put($('scene-note'), note()); if (!shut) cable();
  }
  function note() {
    if (found) return `They all meet, at ${deg(r.t)}. No other tilt fits. That’s Snell’s law.`;
    if (cover === 'turn') return mine > 89 && lost() ? `Even upright, your crests meet the surface every ${nm(s.w / s.n2)}, and the dots are only ${nm(s.w / s.n1 / Math.sin(s.t * RAD))} apart. No tilt fits, so no wave goes on.` : `Your crests are ${nm(s.w / s.n2)} apart, and that’s fixed. Drag below the surface to turn them, until each one meets a white dot.`;
    if (shade() === 'all') return 'Only the incoming wave is shown, until you’ve made your prediction.'; if (hidden()) return 'What’s behind the surface is hidden until you’ve made your prediction.';
    const both = s.pol === 'both', what = both ? 'Amber: E of the ⊥ light. Teal: H of the ∥ light. Yellow-green: a crest of both.' : s.pol === 'across' ? 'Amber crests: here E points out of the screen.' : 'Teal crests: here H points out of the screen, and E swings within it.';
    if (s.look === '3d') return both ? 'The violet sheet is the plane of incidence. ⊥ swings across it, and ∥ within it.' : s.pol === 'across' ? 'The violet sheet is the plane of incidence. E, in amber, is perpendicular to it.' : 'The violet sheet is the plane of incidence. E, in amber, swings within it.';
    if (dotted()) return meets();
    if (metal()) return what + ' No wave gets into the metal.'; if (lost()) return what + ' Behind the surface, the field only hugs it.'; if (faded()) return what + ' In the gap, the wave only fades.';
    return what;
  }
  const faded = () => layer() && s.n1 * Math.sin(s.t * RAD) > s.nl;                                                                          // the wave in the layer only fades
  // The white dots run along with the crests of the whole field at the surface. With both polarizations at once, that's only one
  // place if no wave is late. Then every crest on one side meets a crest on the other
  const blurred = () => s.pol === 'both' && (layer() || lost()), dotted = () => show.meet && s.t > 0 && s.look === 'flat' && !metal() && !flash() && !blurred() && !shade();
  const echoOf = kind => F.scale(q[kind].sol.waves[0].up, (kind === 'across' ? 1 : -1) / E0);                                                  // of the field that's drawn: E for ⊥, H for ∥
  function meets() {
    if (layer()) return 'White dots: the crests of the whole field at the front of the layer.';
    const kind = kinds()[0], g = echoOf(kind); if (lost()) return `White dots: the crests of the field behind the surface. The incoming crests are ${nm(Math.abs(Math.atan2(g[1], g[0])) / 2 / q[kind].sol.kx * 1e9)} to one side of them, and the echo’s are as far to the other. The dots are where their sum peaks.`;
    if (s.pol === 'both') return 'White dots: here the crests meet. They’re equally far apart on both sides.';
    return r.R < 1e-4 || g[0] > 0 ? `White dots: here the crests ${r.R < 1e-4 ? 'on both sides' : 'of all three waves'} meet.` : `White dots: here the crests on both sides meet. The echo’s ${kind === 'across' ? 'E' : 'H'} is upside down, so its troughs meet the dots.`;
  }
  // The two impedances along the surface, as bars. The second one is what the surface sees: through the layer, if there is one
  const LONGEST = 600;
  function bars() {
    const use = s.t ? kinds() : ['across']; $('bars').classList.toggle('two', use.length > 1);
    for (const kind of ['across', 'plane']) {
      const on = use.includes(kind); for (const j of [1, 2]) {
        const row = $(`z-${kind}-${j}`); row.hidden = !on; if (!on) continue; const { th } = q[kind], z = j === 1 ? th.Z[0] : th.see, size = F.size(z), [name, bar, out] = row.children, wave = Math.abs(z[1]) > 1e-3 * size;
        const mark = use.length > 1 ? kind === 'across' ? '\\perp\\;' : '\\parallel\\;' : '', code = mark + (j === 2 && layer() ? 'Z_{in}' : !s.t ? `\\eta_${j}` : kind === 'across' ? `\\eta_${j}/\\cos\\theta_${j === 1 ? 'i' : 't'}` : `\\eta_${j}\\cos\\theta_${j === 1 ? 'i' : 't'}`); if (name.dataset.now !== code) { name.dataset.now = code; tex(name, code); }
        bar.firstElementChild.style.width = Math.min(100, 100 * size / LONGEST) + '%'; bar.classList.toggle('over', size > LONGEST); bar.classList.toggle('late', wave); put(out, metal() && j === 2 ? '0 Ω' : ohms(wave ? z : [z[0], 0]));
      }
    }
    const { th } = q[use[0]], g = th.gamma; put($('bars-say'), metal() ? 'The metal is a short circuit.' : lost() ? 'The second one is a reactance: no power.' : use.length > 1 ? 'The closer they are, the weaker the echo.' : r.R < 1e-4 ? 'The same: a matched load, so no echo.' : layer() ? 'The second one is seen through the layer.' : neat(`Γ = ${plain(g[0], 3)}, so ${percent(r.R)} comes back.`));
  }
  function remember() { try { const x = {}; for (const k in start) if (s[k] !== start[k]) x[k] = s[k] === Infinity ? 'metal' : typeof s[k] === 'number' ? plain(s[k], 6) : s[k]; const u = new URLSearchParams(x).toString(); history.replaceState(null, '', u ? '?' + u : location.pathname); } catch { /* not allowed in some frames */ } }
  function recall() {
    const u = new URLSearchParams(location.search); for (const key in RANGE) if (u.has(key)) { const v = u.get(key) === 'metal' ? Infinity : number(u.get(key)); if (!Number.isNaN(v) && (v < Infinity || key === 'n2')) s[key] = v === Infinity ? v : cap(v, RANGE[key][0], RANGE[key][1]); }
    if (['across', 'plane', 'both'].includes(u.get('pol'))) s.pol = u.get('pol'); if (u.get('wave') === 'flash') s.wave = 'flash'; if (u.get('look') === '3d') s.look = '3d'; if (AXIS[u.get('x')]) s.x = u.get('x'); if (FAR.includes(+u.get('B'))) s.B = +u.get('B');
  }
  // The same echo on a cable, with a link to the lab that has it
  function cable() {
    const kind = kinds()[0], th = q[kind].th, Z = th.Z.map(z => z[0]), one = s.pol !== 'both' || s.t === 0, real = one && th.Z.every(z => Math.abs(z[1]) < 1e-9), ohm = v => round3(v) + ' Ω', el = $('cable-is');
    if (!real) { el.innerHTML = !one ? 'Choose one of the two polarizations to see its cable. At an angle, each one has its own.' : lost() ? 'Beyond the critical angle, the load of this cable is a pure reactance: it takes no power, so all of it comes back.' : `The gap is a piece of cable on which the wave only fades. It’s short, so some of the power still reaches the load: ${percent(r.T)}.`; return; }
    const ratio = Z.map(z => z / Z[0]); let best = null; for (const z of [50, 60, 75, 80, 90, 100, 120, 150]) { const err = ratio.slice(1).reduce((a, f) => { const v = z * f; return Math.max(a, v ? Math.abs((v < 20 ? Math.round(v * 2) / 2 : Math.round(v)) / v - 1) : 0); }, 0); if (!best || err < best.err - 1e-4) best = { z, err }; }
    const snap = v => v < 20 ? Math.round(v * 2) / 2 : Math.round(v), [z, a, b] = ratio.map(f => snap(best.z * f)), d = layer() ? s.d / (s.w / Math.sqrt(s.nl ** 2 - th.s ** 2)) : 0, long = layer() ? d - (d > 0.5 ? 0.5 * Math.floor(2 * d) : 0) : 0, near = 'about ';
    const link = layer() ? long > 0.005 && a >= 10 && a <= 300 && b >= 5 ? `<a href="matching.html?Z01=${z}&Z02=${a}&RL=${b}&l=${plain(2 * long, 3)}&XL=0&d=0&f=100">Lab 2 with ${z}, ${a} and ${b} Ω</a>` : '' : `<a href="transmission-line.html?source=sine&Rg=${z}&Z0=${z}&RL=${a}&l=1">Lab 1 with Z<sub>0</sub> = ${z} Ω and Z<sub>L</sub> = ${a} Ω</a>`;
    el.innerHTML = `A cable of <b>${ohm(Z[0])}</b>${layer() ? `, then ${plain(d, 3)} wavelengths of a cable of <b>${ohm(Z[1])}</b>,` : ''} with a load of <b>${ohm(Z.at(-1))}</b> has the same Γ and the same S.${link ? ` Open ${link}, and look at Γ and S there: ${best.err < 1e-3 ? '' : near}the same ratio${layer() ? 's' : ''}, so ${best.err < 1e-3 ? '' : near}the same echo.` : ''}`;
  }

  // ---------- The picture. The surface is at the height y0, and k is the number of pixels for one nm
  let geo = null; const small = document.createElement('canvas'), level = v => 1 - Math.exp(-1.7 * Math.max(0, v) ** 1.5);
  const tint = n => n === Infinity ? [92, 97, 108] : [25, 26, 29].map((v, j) => v + (Math.min(1.5, n - 1) ** 0.75) * [26, 28, 33][j]);
  const window_ = u => { const a = Math.abs(u), { p, e } = geo; return a < p ? 1 : a > e ? 0 : 0.5 + 0.5 * Math.cos(Math.PI * (a - p) / (e - p)); };
  function measureUp(w, h) { // where everything goes
    const P = w < 440 ? 88 : 122, pw = w - P - (w < 440 ? 10 : 18), k = h / s.B, y0 = Math.round(h / 2 - (layer() ? Math.min(0.2 * h, s.d * k / 2) : 0)), cx = Math.round(pw / 2), half = (pw < 300 ? 34 : 46) * (dotted() ? 2.1 : 1), c = Math.cos(s.t * RAD);
    const a = show.wide || cover === 'turn' ? 1e9 : Math.min(0.4 * pw, half / Math.max(c, 0.05)); return { w, h, P, pw, k, y0, cx, p: 0.72 * a, e: 1.15 * a };
  }
  function buildMaps() { // the complex size of the summed wave at every second pixel
    const { pw, h, k, y0, cx } = geo, st = 2, W = Math.ceil(pw / st), H = Math.ceil(h / st), list = [], rows = new Uint8Array(H), ends = media().length - 1, dark = shade();
    for (const kind of kinds()) {
      const { sol } = q[kind], re = new Float32Array(W * H), im = new Float32Array(W * H), cs = new Float32Array(W), sn = new Float32Array(W); for (let c = 0; c < W; c++) { const a = -sol.kx * ((c + 0.5) * st - cx) / k * 1e-9; cs[c] = Math.cos(a); sn[c] = Math.sin(a); }
      for (let y = 0, i = 0; y < H; y++) {
        const Y = (y + 0.5) * st - y0, z = Y / k * 1e-9; let j = 0; while (j < ends && z >= sol.waves[j].end) j++; rows[y] = j; const w = sol.waves[j]; if (w.n === Infinity || dark === 'all' && j || dark && j === ends) { i += W; continue; }
        const f = (kind === 'across' ? 1 : w.n / s.n1) / E0, hh = z - w.top, D = F.scale(F.mul(w.down, F.exp(F.mul([0, -hh], w.kz))), f), U = dark === 'all' ? [0, 0] : F.scale(F.mul(w.up, F.exp(F.mul([0, hh], w.kz))), kind === 'across' ? f : -f);
        const lean = j === 0 ? Math.tan(s.t * RAD) : w.kz[0] > 0 ? sol.kx / w.kz[0] : 0, off = (j === 0 ? Y : Y - w.top * 1e9 * k) * Math.min(lean, 1e3);
        for (let c = 0; c < W; c++, i++) { const X = (c + 0.5) * st - cx, a = window_(X - off), b = j === 0 ? window_(X + off) : a; if (!a && !b) continue; const x = D[0] * a + U[0] * b, v = D[1] * a + U[1] * b; re[i] = x * cs[c] - v * sn[c]; im[i] = x * sn[c] + v * cs[c]; }
      }
      list.push({ kind, re, im });
    }
    small.width = W; small.height = H; const g = small.getContext('2d'), img = g.createImageData(W, H), pix = new Uint32Array(img.data.buffer), rgb = { across: [255, 179, 71], plane: [95, 208, 184] };
    const pack = c => (255 << 24 | Math.min(255, c[2]) << 16 | Math.min(255, c[1]) << 8 | Math.min(255, c[0])) >>> 0, dim = (base, v) => { const f = 1 - 0.34 * level(-v); return base.map(b => b * f); };
    const luts = media().map(m => { const base = tint(m.n), t = new Uint32Array(769); for (let j = 0; j <= 768; j++) { const v = (j - 384) / 128, f = level(v), b = dim(base, v); t[j] = pack(rgb[list[0].kind].map((c, n) => b[n] + (c - b[n]) * f)); } return t; });
    maps = { list, rows, W, H, g, img, pix, luts, base: media().map(m => tint(m.n)), pack, soft: Float32Array.from({ length: 769 }, (_, j) => level((j - 384) / 128)) };
    if (flash()) { Object.assign(maps, flashMaps()); if (phase < maps.from || phase > maps.to) phase = running ? maps.from : 9; }
  }
  // A flash: a short piece of a wave, so that one sees it arrive and split. Every pixel has the size of up to two waves, and
  // their phases, which tell how far the flash still has to go
  const flash = () => s.wave === 'flash' && !layer(), SHORT = 7.2, table = [0, 1].map(j => Float32Array.from({ length: 4001 }, (_, n) => { const a = (n - 2000) / 50; return (j ? Math.sin(a) : Math.cos(a)) * Math.exp(-((a / SHORT) ** 2)); }));
  function flashMaps() {
    const { pw, h, k, y0, cx } = geo, st = 2, W = Math.ceil(pw / st), H = Math.ceil(h / st), list = [], nm_ = 1e-9 / k; let from = 0, to = 0;
    for (const kind of kinds()) {
      const { sol } = q[kind], waves = [], [first, last] = sol.waves, make = (w, amp, way) => { const a = new Float32Array(W * H), p = new Float32Array(W * H); waves.push({ a, p, amp }); const lean = Math.abs(w.kz[0]) > 0 ? sol.kx / w.kz[0] : 0; for (let y = 0, i = 0; y < H; y++) { const Y = (y + 0.5) * st - y0; if (w === first ? Y >= 0 : Y < 0) { i += W; continue; } const fade = w.kz[1] ? Math.exp(w.kz[1] * Y * nm_) : 1; for (let c = 0; c < W; c++, i++) { const X = (c + 0.5) * st - cx, f = window_(X - way * Y * lean); if (!f) continue; a[i] = f * fade; p[i] = -(sol.kx * X + way * w.kz[0] * Y) * nm_; if (f > 0.3) { from = Math.min(from, -p[i]); to = Math.max(to, -p[i]); } } } };
      make(first, [1, 0], 1); if (shade() !== 'all') make(first, F.scale(first.up, (kind === 'across' ? 1 : -1) / E0), -1); if (!hidden() && !metal()) make(last, F.scale(last.down, (kind === 'across' ? 1 : last.n / s.n1) / E0), 1);
      list.push({ kind, waves });
    }
    return { flash: list, from: from - 1.6 * SHORT, to: to + 1.6 * SHORT };
  }
  function flashNow() { // the picture of the flash at this moment, written as if it were a steady wave
    const { list, flash: f, W, H } = maps, [C, D] = table;
    f.forEach(({ waves }, n) => { const { re, im } = list[n]; re.fill(0); im.fill(0); for (const { a, p, amp } of waves) for (let i = 0; i < W * H; i++) { if (!a[i]) continue; const u = (phase + p[i]) * 50 + 2000; if (u > 0 && u < 4000) { const m = u | 0; re[i] += a[i] * (amp[0] * C[m] - amp[1] * D[m]); } } });
  }
  function paintWaves(g) {
    if (maps.flash) flashNow(); const steady = !maps.flash;
    const { list, rows, W, H, pix, luts, base, pack, soft } = maps, c = steady ? Math.cos(phase) : 1, d = steady ? Math.sin(phase) : 0, [A, B] = list;
    for (let y = 0, i = 0; y < H; y++) {
      const lut = luts[rows[y]], b = base[rows[y]];
      if (!B) for (let x = 0; x < W; x++, i++) { const v = A.re[i] * c - A.im[i] * d; pix[i] = lut[v > 3 ? 768 : v < -3 ? 0 : v * 128 + 384 | 0]; }
      else for (let x = 0; x < W; x++, i++) { const v = A.re[i] * c - A.im[i] * d, u = B.re[i] * c - B.im[i] * d, a = 0.72 * soft[cap(v * 128 + 384 | 0, 0, 768)], e = 0.72 * soft[cap(u * 128 + 384 | 0, 0, 768)], f = 1 - 0.5 * (a + e); pix[i] = pack([b[0] * f + 255 * a + 95 * e, b[1] * f + 179 * a + 208 * e, b[2] * f + 71 * a + 184 * e]); }
    }
    maps.g.putImageData(maps.img, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(small, 0, 0, W * 2, H * 2);
  }
  function arrow(g, a, b, color, width = 3, size = 12) { const len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 1.5) return; const n = Math.min(size, len * 0.6), ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len, c = [b[0] - ux * n, b[1] - uy * n]; stroke(g, color, width, [a, c]); g.fillStyle = color; g.beginPath(); g.moveTo(...b); g.lineTo(c[0] - uy * n * 0.5, c[1] + ux * n * 0.5); g.lineTo(c[0] + uy * n * 0.5, c[1] - ux * n * 0.5); g.fill(); }
  const shaded = (g, act) => { g.save(); g.shadowColor = '#101114'; g.shadowBlur = 6; act(); g.restore(); };
  // Through the screen: a dot comes out of it, and a cross goes in
  function through(g, [x, y], v, color, R0 = 11) { const R = R0 * (0.55 + 0.45 * Math.abs(v)); g.fillStyle = '#191a1d'; g.strokeStyle = color; g.lineWidth = 2.4; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); g.stroke(); if (Math.abs(v) < 0.08) return; if (v > 0) dot(g, x, y, Math.max(2, R * 0.32), color); else { const k = R * 0.62; stroke(g, color, 2.2, [[x - k, y - k], [x + k, y + k]]); stroke(g, color, 2.2, [[x - k, y + k], [x + k, y - k]]); } }

  // ---------- Turning the crests by hand. The ones that come in meet the surface at the white dots. The ones behind it have their
  // own, fixed distance, and only their tilt is free. Where they meet the surface between two dots, they get a coral ring
  const CORAL = INK.zero;
  function match(g = geo || { k: 424 / 4000, cx: 220 }) {
    const step = s.w / s.n1 / Math.sin(s.t * RAD) * g.k, gap = s.w / s.n2 * g.k, sin_ = Math.sin(mine * RAD), wide = g.cx - 6, dots = [], feet = [], near = (x, d) => Math.abs(x / d - Math.round(x / d)) * d < 0.05 * step;
    for (let m = -Math.floor(wide / step); m * step <= wide; m++) dots.push(m * step); if (sin_ > 0.02) for (let m = -Math.floor(wide * sin_ / gap); m * gap / sin_ <= wide; m++) feet.push([m * gap / sin_, near(m * gap / sin_, step)]);
    const met = dots.filter(x => sin_ > 0.02 && near(x, gap / sin_)).length, extra = feet.filter(f => !f[1]).length; return { dots, feet, met, extra, step, all: met === dots.length && !extra && dots.length > 2 && !lost() || !lost() && Math.abs(mine - q.across.th.angle.at(-1)) < 0.75 };
  }
  function tally() { const m = match(); put($('walk-out'), m.all ? `${deg(mine)}: they all meet` : m.met === m.dots.length && m.extra ? `${deg(mine)}: ${m.extra} too many` : `${deg(mine)}: ${m.met} of ${m.dots.length} meet`); }
  function drawTurned(g) {
    const { pw, h, k, y0, cx } = geo, color = s.pol === 'plane' ? TEAL : AMBER, m = match(), a = mine * RAD;
    const comb = (top, foot, angle, lam) => { // straight crests, `lam` apart, one of them through the middle of the surface
      const [x, y] = [Math.sin(angle), Math.cos(angle)], ends = [[-cx, top], [pw - cx, top], [-cx, foot], [pw - cx, foot]].map(p => p[0] * x + (p[1] - y0) * y); g.save(); g.beginPath(); g.rect(0, top, pw, foot - top); g.clip();
      for (let n = Math.ceil(Math.min(...ends) / lam); n * lam < Math.max(...ends); n++) { const px = cx + n * lam * x, py = y0 + n * lam * y; stroke(g, color, 2.4, [[px - 900 * y, py + 900 * x], [px + 900 * y, py - 900 * x]]); } g.restore();
    };
    comb(0, y0, s.t * RAD, s.w / s.n1 * k); comb(y0, h, a, s.w / s.n2 * k);
    const L = Math.min(0.4 * h, (pw - cx - 14) / Math.max(Math.sin(a), 0.01)), tip = [cx + L * Math.sin(a), y0 + L * Math.cos(a)]; shaded(g, () => { stroke(g, '#f4f4f4', 3, [[cx, y0], tip], [9, 6]); dot(g, ...tip, 12, '#191a1d'); dot(g, ...tip, 10, '#f4f4f4'); dot(g, ...tip, 4, '#191a1d'); }); geo.tip = tip;
    for (const [x, good] of m.feet) if (!good) { g.strokeStyle = CORAL; g.lineWidth = 3; g.beginPath(); g.arc(cx + x, y0, 9, 0, 7); g.stroke(); }
    for (const x of m.dots) { dot(g, cx + x, y0, 6.5, '#191a1d'); dot(g, cx + x, y0, 5, '#fff'); if (m.feet.some(f => f[1] && Math.abs(f[0] - x) < 0.051 * m.step)) { g.strokeStyle = '#4fd1a5'; g.lineWidth = 2.6; g.beginPath(); g.arc(cx + x, y0, 9, 0, 7); g.stroke(); } }
    say(g, `your tilt: ${deg(mine)}`, cap(tip[0], 66, pw - 66), tip[1] > h - 44 ? tip[1] - 22 : tip[1] + 32, { size: 15, weight: 800, color: '#f4f4f4', align: 'center', halo: HALO }); tally();
  }
  function turnBy(v) { mine = cap(Math.round(2 * v) / 2, 0, 90); showSettings(); refresh(); }
  function settle() { if (cover !== 'turn' || !match().all) return; cover = mine = null; show.meet = true; maps = null; phase = 0; update(); found = true; showSettings(); }
  function own(on) { stop(); if (on && canTurn()) { s.wave = 'steady'; cover = 'turn'; mine = s.t; phase = 0; } else { cover = mine = null; } maps = null; update(); }
  function drawScene() {
    const c = sheet('scene'); if (!c) return; const { g, w, h } = c; if (s.look === '3d' || solid > 0) return drawSpace(g, w, h); if (!maps || !geo || geo.w !== w || geo.h !== h) { geo = measureUp(w, h); buildMaps(); }
    const { pw, k, y0, cx } = geo, ends = media().length - 1, foot = y0 + (layer() ? s.d * k : 0), t = s.t * RAD, both = s.pol === 'both', kind = kinds()[0], { sol, th } = q[kind], out = sol.waves[ends], on = !metal() && out.kz[0] > 0 && r.T > 1e-6;
    g.save(); g.beginPath(); g.rect(0, 0, pw, h); g.clip(); paintWaves(g);
    stroke(g, 'rgba(244,244,244,.75)', 1.5, [[0, y0], [pw, y0]]); if (layer()) stroke(g, 'rgba(244,244,244,.75)', 1.5, [[0, foot], [pw, foot]]);
    if (metal()) for (let x = -h; x < pw; x += 14) stroke(g, 'rgba(25,26,29,.45)', 1.5, [[x, h], [x + h - foot, foot]]);
    const tag = { size: 14, color: '#e3e5ea', weight: 700, halo: 'rgba(25,26,29,.62)' }, word = n => called(n) || 'n = ' + plain(n, 2), edge = 9; say(g, word(s.n1), edge, 20, tag); say(g, word(s.n2), edge, h - 34, tag);
    if (layer()) { const y = (y0 + foot) / 2 + 5; if (foot - y0 > 17) say(g, `${word(s.nl)}, ${nm(s.d)}`, edge, y, tag); else say(g, `${word(s.nl)}, ${nm(s.d)}`, edge, foot + 18, tag); }
    // The normal, the rays and their angles
    stroke(g, 'rgba(244,244,244,.8)', 1.4, [[cx, y0 - 0.4 * h], [cx, y0]], [6, 5]); if (!metal()) stroke(g, 'rgba(244,244,244,.8)', 1.4, [[cx, foot], [cx, foot + 0.36 * h]], [6, 5]);
    const shut = shade() === 'all', own = cover === 'turn', side = s.t < 9 ? 24 * (1 - s.t / 9) : 0, tt = on ? Math.atan2(sol.kx, out.kz[0]) : 0, far = (a, room) => Math.min((cx - 8) / Math.max(Math.sin(a), 1e-3), (room - 10) / Math.max(Math.cos(a), 1e-3)), li = far(t, y0), lt = far(tt, h - foot);
    const inn = d => [cx - side - d * Math.sin(t), y0 - d * Math.cos(t)], back = d => [cx + side + d * Math.sin(t), y0 - d * Math.cos(t)], go = d => [cx + d * Math.sin(tt), foot + d * Math.cos(tt)];
    geo.li = li; geo.in = inn; if (own) drawTurned(g);
    if (show.rays) shaded(g, () => {
      arrow(g, inn(li), inn(4), INK.fwd, 3.4, 14); if (!shut && r.R >= 1e-4) arrow(g, back(4), back(li), INK.echo, 1.4 + 2.4 * Math.sqrt(r.R), 9 + 5 * Math.sqrt(r.R)); if (!hidden() && on) arrow(g, go(4), go(lt), '#f4f4f4', 1.4 + 2.4 * Math.sqrt(r.T), 9 + 5 * Math.sqrt(r.T));
    });
    if (s.t > 0) {
      const arc = (x, y, a, b, color) => { g.strokeStyle = color; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 44, Math.min(a, b), Math.max(a, b)); g.stroke(); }, up = -Math.PI / 2, name = (a, x, y, text, color, flip) => say(g, text, x, y, { size: 15, weight: 750, color, align: flip ? 'right' : 'left', halo: HALO });
      arc(cx, y0, up - t, up, INK.fwd); const at = (a, R = 58) => [cx + R * Math.sin(a), y0 - R * Math.cos(a)];
      { const [x, y] = at(-t / 2); name(0, Math.min(x + 2, cx - 6), Math.min(y, y0 - 10), `{θ_i} = ${deg(s.t)}`, '#c9b5ff', true); }
      if (!shut && r.R >= 1e-4) { arc(cx, y0, up, up + t, INK.echo); const [x, y] = at(t / 2); name(0, Math.max(x - 2, cx + 6), Math.min(y, y0 - 10), `{θ_r} = ${deg(s.t)}`, INK.echo); }
      if (!hidden() && on) { arc(cx, foot, Math.PI / 2 - tt, Math.PI / 2, '#f4f4f4'); const x = cx + 58 * Math.sin(tt / 2), y = foot + 58 * Math.cos(tt / 2); name(0, cx - 8, Math.max(y + 4, foot + 34), `{θ_t} = ${deg(r.t)}`, '#f4f4f4', true); }
      if (!shut && !hidden() && on && !layer() && Math.abs(s.t + r.t - 90) < 0.06) { const e = [18 * Math.sin(t), -18 * Math.cos(t)], f = [18 * Math.sin(tt), 18 * Math.cos(tt)]; stroke(g, '#fff', 2, [[cx + e[0], y0 + e[1]], [cx + e[0] + f[0], y0 + e[1] + f[1]], [cx + f[0], y0 + f[1]]]); name(0, cx + e[0] + f[0] + 7, y0 + e[1] + f[1] - 4, '90°', '#fff'); }     // Brewster's angle
    }
    if (show.fields && !both && !own && !flash()) { // E and H of each wave. The markers stand a whole number of wavelengths from the surface, if there's room, so they swing in step with E at the surface
      const waves = [[inn, li, s.n1, 1, [Math.cos(t), -Math.sin(t)], [1, 0], 1]], spot = (len, lam) => { const m = Math.max(1, Math.round((len < 190 ? 0.72 : 0.6) * len / lam)); return m * lam < 0.88 * len ? m * lam : m > 1 ? (m - 1) * lam : 0.6 * len; };
      if (!shut && r.R >= 1e-4) waves.push([back, li, s.n1, -1, [Math.cos(t), Math.sin(t)], F.scale(sol.waves[0].up, 1 / E0), -1]); if (!hidden() && on) waves.push([go, lt, s.n2, -1, [Math.cos(tt), -Math.sin(tt)], F.scale(out.down, 1 / E0), s.n2 / s.n1]);
      shaded(g, () => { for (const [ray, len, n, way, u, a, h_] of waves) {
        const lam = s.w / n * k, d = spot(len, lam), p = ray(d), psi = phase + way * TAU * d / lam, size = Math.min(F.size(a), 1.8), c = (a[0] * Math.cos(psi) - a[1] * Math.sin(psi)) / F.size(a), plane = kind === 'plane', R = 5 + 5 * Math.sqrt(Math.min(1.7, plane ? size * Math.abs(h_) : size)), f = plane ? c : -c * Math.sign(h_), L = Math.abs(c) * (10 + 34 * (plane ? size : Math.min(1.8, size * Math.abs(h_)))), way_ = Math.sign(f), at = v => [p[0] + u[0] * v * way_, p[1] + u[1] * v * way_];
        if (L > 5) arrow(g, at(R + 1), at(R + 1 + L), plane ? AMBER : TEAL, plane ? 3.6 : 3, plane ? 12 : 11); through(g, p, plane ? c * Math.sign(h_) : c, plane ? TEAL : AMBER, R);
      } });
    }
    if (dotted()) { // where the whole field at the surface has its crests, running along it
      const f = F.crossing(sol, 0, -F.NEAR), step = TAU / sol.kx * 1e9 * k, x0 = ((phase + Math.atan2(f[1], f[0])) / TAU % 1) * step; for (let m = Math.floor(-cx / step) - 1; m < cx / step + 1; m++) { const x = m * step + x0; if (Math.abs(x) < geo.e) { dot(g, cx + x, y0, 5.5, '#191a1d'); dot(g, cx + x, y0, 4, '#fff'); } }
    }
    // What each wave is called, and how large it is
    const slim = pw < 300 && s.t < 20, brief = v => slim ? volts(v).replace('\u00a0', ' ').replace(' V/m', '') : volts(v), amp = v => both ? '' : ' ' + volts(v), size = { size: 15, weight: 800, halo: HALO }, G = F.scale(sol.waves[0].up, 1 / E0), whole = Math.abs(G[1]) < 1e-3; { const p = inn(li), low = p[1] > 30 ? p[1] - 10 : 24; say(g, 'in' + (both ? '' : amp(E0)), cap(p[0] + (s.t < 20 ? -10 : 6), s.t < 20 ? 64 : 8, pw), Math.max(low, 42), { ...size, color: '#c9b5ff', align: s.t < 20 ? 'right' : 'left' }); }
    if (!shut) { const p = back(li); say(g, r.R < 1e-4 ? 'no echo' : both ? 'echo ' + percent(r.R) : `echo ${brief(whole ? G[0] * E0 : F.size(G) * E0)}`, Math.min(p[0] + (s.t < 20 ? 10 : -6), pw - 6), Math.max(p[1] > 30 ? p[1] - 10 : 24, 42), { ...size, color: INK.echo, align: s.t < 20 ? 'left' : 'right' }); }
    if (!hidden() && !metal()) { if (on) { const p = go(lt), o = go(0), v = F.size(out.down), right = pw - p[0] > (slim ? 104 : 142), high = !right && p[1] > h - 60 && p[0] < 150 + 9 + (s.B / 8 >= 500 ? 500 : s.B / 8 >= 250 ? 250 : 125) * k + 62, y = high ? h - 54 : Math.min(p[1] - 8, h - 12), x = high ? o[0] + (p[0] - o[0]) * (y - 14 - o[1]) / (p[1] - o[1]) - 8 : p[0] - 14; // high: clear of the scale at the lower left
      say(g, both ? 'through ' + percent(r.T) : `through ${brief(v)}`, right ? p[0] + 12 : Math.min(x, pw - 6), y, { ...size, color: '#f4f4f4', align: right ? 'left' : 'right' }); } else say(g, 'no wave gets out', pw - 8, h - 12, { ...size, color: INK.zero, align: 'right' }); }
    if (hidden() && !own) say(g, '?', shut ? cx + 0.3 * pw : cx + 30, shut ? y0 - 0.2 * h : foot + 0.2 * h, { size: 34, weight: 850, color: INK.orange, align: 'center' });
    { const L = s.B / 8 >= 500 ? 500 : s.B / 8 >= 250 ? 250 : 125, px = L * k; stroke(g, INK.soft, 1.5, [[edge, h - 18], [edge, h - 12], [edge + px, h - 12], [edge + px, h - 18]]); say(g, `${L} nm`, edge + px + 7, h - 9, { size: 13, color: INK.soft, weight: 600, halo: 'rgba(25,26,29,.5)' }); }
    g.restore(); drawProfile(g, w, h, foot);
  }
  // The same thing in 3D: the surface, the plane of incidence, and E and H as arrows along the three rays
  function drawSpace(g, w, h) {
    const cam = V.camera(view, 1.14, w, h), t = s.t * RAD, up = !metal() && s.n1 > s.n2, both = s.pol === 'both', shut = shade() === 'all', { sol } = q[kinds()[0]], ends = sol.waves.length - 1, last = sol.waves[ends], thick = layer() ? cap(0.0006 * s.d, 0.05, 0.3) : 0, on = !metal() && last.kz[0] > 0 && r.T > 1e-6 && !hidden(), tt = on ? Math.atan2(sol.kx, last.kz[0]) : 0, VIOLET = V.VIOLET, PINK = V.PINK, far = a => Math.min(0.98 / Math.max(Math.sin(Math.abs(a)), 1e-3), 0.92 / Math.max(Math.cos(a), 1e-3));
    if (!items) { // what stands still
      const X = 1, Y = 0.62, deep = 0.92, col = n => tint(n).map(v => Math.min(255, 1.5 * v + 30)), box = (z, n) => [V.face([[-X, -Y, z], [X, -Y, z], [X, Y, z], [-X, Y, z]], col(n), n === 1 ? 0.12 : 0.42, 0.9)]; items = [...box(0, layer() ? s.nl : s.n2), ...layer() ? box(-thick, s.n2) : []];
      const from = up ? 0 : -thick, to = up ? 0.92 : -deep, body = col(up ? s.n1 : s.n2), rim = [[-X, -Y], [X, -Y], [X, Y], [-X, Y]];      // the block is the denser one of the two
      rim.forEach(([x, y], j) => { const [a, b] = rim[(j + 1) % 4]; items.push(...V.path([[x, y, from], [x, y, to]], V.GREY, 1.4, 0.75), ...V.path([[x, y, to], [a, b, to]], V.GREY, 1.4, 0.75), V.face([[x, y, from], [a, b, from], [a, b, to], [x, y, to]], body, 0.13)); });
      items.push(V.face([[-X, 0, 0], [X, 0, 0], [X, 0, 0.92], [-X, 0, 0.92]], V.VIOLET, 0.1, 0.45), V.face([[-X, 0, -deep], [X, 0, -deep], [X, 0, -thick], [-X, 0, -thick]], V.VIOLET, 0.1, 0.45));
      for (let j = -11; j < 11; j += 2) { const z = 0.8 * j / 11; items.push(V.seg([0, 0, z], [0, 0, z + 0.06], V.WHITE, 1.4, 0.9)); }
      const ray = (a, b, rgb, size) => { items.push(...V.path(Array.from({ length: 9 }, (_, j) => a.map((v, n) => v + (b[n] - v) * j / 8)), rgb, 1 + 2 * Math.sqrt(size), 1)); const d = Math.hypot(...b.map((v, n) => v - a[n])); items.push({ kind: 'head', c: a.map((v, n) => v + (b[n] - v) * 0.97), way: a.map((v, n) => (b[n] - v) / d), size: 9, rgb, light: 1, lift: 0.01 }); }, L = far(t);
      ray([-L * Math.sin(t), 0, L * Math.cos(t)], [0, 0, 0], VIOLET, 1); if (!shut && r.R >= 1e-4) ray([0, 0, 0], [L * Math.sin(t), 0, L * Math.cos(t)], PINK, r.R); if (on) { const M = far(tt) - thick; ray([0, 0, -thick], [M * Math.sin(tt), 0, -thick - M * Math.cos(tt)], V.WHITE, r.T); }
    }
    const waves = [], long = 0.52, size = 0.2, comb = (at, u, len, k, way, amps, n) => { // arrows of E (and H) every so far along a ray
      const N = Math.round(len / 0.026), E = [], H = [];
      for (let j = 1; j < N; j++) { const d = len * j / N, p = at(d), psi = phase - way * k * d, f = flash() ? table : null, val = a => { if (!f) return a[0] * Math.cos(psi) - a[1] * Math.sin(psi); const m = Math.round(cap((phase * 0.36 - way * k * d) * 50 + 2000, 0, 4000)); return a[0] * f[0][m] - a[1] * f[1][m]; }, e = [0, 0, 0], m = [0, 0, 0];
        for (const [kind, a] of amps) { const v = val(a) * size * (both ? 0.75 : 1); if (kind === 'across') { e[1] -= v; m[0] += v * n * u.hx[0]; m[2] += v * n * u.hx[1]; } else { e[0] += v * u.ex[0]; e[2] += v * u.ex[1]; m[1] -= v * n * u.hy; } }
        const add = (list, d_) => list.push(p.map((v, i) => v + d_[i])); add(E, e); add(H, m); if (show.fields) waves.push(V.seg(p, H.at(-1), V.TEAL, 1, 0.62)); waves.push(V.seg(p, E.at(-1), V.AMBER, 1.5, 0.85));
      }
      if (show.fields) waves.push(...V.path(H, V.TEAL, 1.6, 0.8)); waves.push(...V.path(E, V.AMBER, 2.4, 1));
    };
    const k1 = TAU / long, amps = f => kinds().map(kind => [kind, F.scale(f(q[kind].sol), 1 / E0)]), L = far(t) * 0.93, c = Math.cos(t), z = Math.sin(t);
    comb(d => [-d * z, 0, d * c], { hx: [-c, -z], ex: [c, z], hy: 1 }, L, k1, -1, amps(() => [E0, 0]), 1); if (!shut && r.R >= 1e-4) comb(d => [d * z, 0, d * c], { hx: [c, -z], ex: [c, -z], hy: -1 }, L, k1, 1, amps(o => o.waves[0].up), 1);
    if (on) { const [a, b] = [Math.cos(tt), Math.sin(tt)]; comb(d => [d * b, 0, -thick - d * a], { hx: [-a, -b], ex: [a, b], hy: 1 }, far(tt) * 0.93 - thick, k1 * s.n2 / s.n1, 1, amps(o => o.waves[ends].down), s.n2 / s.n1); }
    g.fillStyle = '#191a1d'; g.fillRect(0, 0, w, h); V.paint(g, cam, [...items, ...waves]);
    const tag = { size: 14, weight: 700, halo: HALO }, at = p => cam.at(p), word = (text, p, color, dx = 0, dy = 0, align = 'center') => { const [x, y] = at(p); say(g, text, cap(x + dx, align === 'left' ? 4 : 50, w - (align === 'right' ? 4 : 50)), cap(y + dy, 16, h - 6), { ...tag, color, align }); }, R = far(t), name = n => called(n) || 'n = ' + plain(n, 2);
    word('in', [-R * z, 0, R * c], '#c9b5ff', -6, -8); if (!shut) word(r.R < 1e-4 ? 'no echo' : `echo ${percent(r.R)}`, [R * z, 0, R * c], INK.echo, s.t < 12 ? 64 : 0, -8); if (on) { const M = far(tt); word(`through ${percent(r.T)}`, [M * Math.sin(tt), 0, -M * Math.cos(tt)], '#f4f4f4', 0, 18); } else if (!hidden()) word('no wave gets out', [0.55, 0, -0.7], INK.zero);
    if (hidden()) word('?', [0.35, 0, -0.45], INK.orange); if (view.pitch > 0.05) { word('plane of incidence', [-0.98, 0, -0.92], '#b7a4f2', 4, 20, 'left'); word(layer() ? `${name(s.nl)}, then ${name(s.n2)}` : name(s.n2), [-0.97, -0.6, 0], '#e3e5ea', 6, 20, 'left'); } word(name(s.n1), [-1, 0, 0.9], '#e3e5ea', 0, view.pitch > 0.05 ? -14 : 18, 'left');
  }
  // Beside the picture, at the same height: the peak of E along the surface, for the wide wave. Head-on, the peak of H is there
  // too, drawn so that E and H of the incoming wave have the same length
  function drawProfile(g, w, h, foot) {
    const { P, k, y0 } = geo, x0 = w - P, x1 = w - 6, list = kinds(), tag = { size: 13, color: INK.soft, weight: 500 }, mid = (x0 + x1) / 2, small_ = w < 440;
    if (flash()) { for (const [j, text] of ['A steady wave', 'has a pattern', 'here. A flash', 'has none.'].entries()) say(g, text, mid, y0 - 24 + 18 * j, { ...tag, align: 'center' }); return; }
    const withH = s.t === 0; profile ||= hidden() ? [] : list.map(kind => { const { sol } = q[kind], E = [], H = []; for (let y = 0; y <= h; y += 2) { const z = (y - y0) / k * 1e-9; E.push(F.level(sol, z)); if (withH) H.push(F.level(sol, z, true) * F.ETA0 / s.n1); } return { E, H }; });
    const top = [150, 200, 250, 300, 400].find(v => v >= 1.03 * Math.max(120, ...profile.flatMap(p => [...p.E, ...p.H]))) || 500, X = v => x0 + (x1 - x0) * v / top, into = list.map(kind => kind === 'plane' ? E0 * Math.cos(s.t * RAD) : E0), Y0 = 40;
    for (const v of [0, 100, 200, 300, 400]) if (v <= top) stroke(g, v ? INK.rule : INK.zero, 1, [[X(v), Y0], [X(v), h - 24]]); for (const v of new Set(into)) stroke(g, '#8f7fd0', 1.4, [[X(v), Y0], [X(v), h - 24]], [5, 5]);
    stroke(g, 'rgba(244,244,244,.4)', 1.2, [[x0, y0], [x1, y0]]); if (layer()) stroke(g, 'rgba(244,244,244,.4)', 1.2, [[x0, foot], [x1, foot]]);
    if (withH) { say(g, '{E}', mid - 24, 15, { ...tag, size: 14, color: AMBER, align: 'right' }); say(g, 'and', mid - 18, 15, tag); say(g, '{H}', mid + 12, 15, { ...tag, size: 14, color: TEAL }); } else say(g, small_ ? '{E}, peak' : '{E} along the surface', mid, 15, { ...tag, align: 'center' }); say(g, 'wide wave', mid, 31, { ...tag, align: 'center' });
    const text = small_ ? 'in' : 'coming in', wide = small_ ? 14 : 58, x = X(into[0]); say(g, '0', X(0) - 3, h - 8, { ...tag, color: INK.zero }); say(g, text, Math.max(Math.min(x, x1 - wide / 2 + 4), x0 + 14 + wide / 2), h - 8, { ...tag, align: 'center', color: '#a99cf0' });
    if (hidden()) { say(g, '?', mid, y0 + 10, { size: 26, weight: 850, color: INK.orange, align: 'center' }); return; }
    const line = (v, color, width, gaps) => stroke(g, color, width, v.map((a, y) => [X(a), 2 * y]).filter(p => p[1] > Y0 && p[1] < h - 22), gaps); profile.forEach((p, j) => { if (withH && !j) line(p.H, TEAL, 2, []); line(p.E, AMBER, 3, list[j] === 'plane' && list.length > 1 ? [7, 5] : []); });
    if (list.length === 1 || withH) { const v = F.level(q[list[0]].sol, -F.NEAR); dot(g, X(v), y0, 6, '#191a1d'); dot(g, X(v), y0, 4.5, '#fff'); const right = X(v) > mid; say(g, volts(v), right ? Math.max(X(v) - 9, x0 + 66) : Math.min(X(v) + 10, w - 68), y0 - 11, { size: 14, weight: 800, color: AMBER, align: right ? 'right' : 'left', halo: HALO }); if (withH) { const u = F.level(q[list[0]].sol, -F.NEAR, true), x = X(u * F.ETA0 / s.n1), side = x > mid; dot(g, x, y0, 6, '#191a1d'); dot(g, x, y0, 4.5, TEAL); say(g, `${round3(u * 1e3)} mA/m`, side ? Math.max(x - 4, x0 + 72) : Math.min(x + 4, w - 74), y0 + 22, { size: 14, weight: 800, color: TEAL, align: side ? 'right' : 'left', halo: HALO }); } }
  }

  // ---------- The graph: which share comes back
  const NICE = [1, 2, 5, 10, 20, 50, 100];
  function sweep() { const a = AXIS[s.x], N = 180, out = { N, across: [], plane: [] }; for (const kind of kinds()) for (let j = 0; j <= N; j++) { const v = Math.min(a.lo + (a.hi - a.lo) * j / N, s.x === 't' ? 89.99 : Infinity), sol = F.solve(light(kind, { ...s, [s.x]: v })); out[kind].push(Math.min(1, (F.size(sol.waves[0].up) / E0) ** 2)); } return out; }
  function drawGraph() {
    const c = sheet('graph'); if (!c) return; const { g, w, h, small: narrow } = c, a = AXIS[s.x], x0 = 46, x1 = w - 10, y0 = 14, y1 = h - 26; curves ||= sweep();
    const use = s.pol === 'both' ? ['across', 'plane'] : [s.pol], most = 100 * Math.max(...curves.across, ...curves.plane), top = !show.close ? 100 : s.x === 't' ? 20 : NICE.find(v => v >= 1.12 * most) || 100, X = v => x0 + (x1 - x0) * (v - a.lo) / (a.hi - a.lo), Y = v => y1 - (y1 - y0) * v * 100 / top, tag = { size: 13, color: INK.soft, weight: 500 }, now = s[s.x];
    if (s.x === 'w') for (let x = x0; x < x1; x += 2) { g.fillStyle = seenAs(a.lo + (a.hi - a.lo) * (x - x0) / (x1 - x0)); g.fillRect(x, y1, 2.5, 5); }
    for (const v of a.ticks) { stroke(g, INK.rule, 1, [[X(v), y0], [X(v), y1]]); if (X(v) < x1 - (s.x === 't' ? 96 : 62)) say(g, plain(v), X(v), y1 + 19, { ...tag, align: 'center' }); } say(g, a.unit ? `${a.sym} in${a.unit === '°' ? ' degrees' : a.unit}` : a.sym, x1, y1 + 19, { ...tag, align: 'right' });
    for (const f of [0, 0.25, 0.5, 0.75, 1]) { const v = f * top; stroke(g, v ? INK.rule : INK.zero, v ? 1 : 1.4, [[x0, Y(v / 100)], [x1, Y(v / 100)]]); say(g, plain(v, 2) + '%', x0 - 6, Y(v / 100) + 5, { ...tag, align: 'right', color: v ? INK.soft : INK.zero }); }
    if (hidden() || cover === 'layer') return say(g, cover === 'turn' ? 'first find the tilt' : 'first your prediction', (x0 + x1) / 2, (y0 + y1) / 2, { align: 'center', color: INK.soft, halo: HALO });
    const upTo = cover === 'next' ? now : Infinity, same = s.x !== 't' && s.t === 0, taken = [], c_ = s.x === 't' ? limit() : null, b = s.x === 't' && !cover && use.includes('plane') ? turned() : null;
    g.save(); g.beginPath(); g.rect(x0, y0 - 3, x1 - x0 + 2, y1 - y0 + 6); g.clip();
    if (c_ !== null && c_ < upTo) stroke(g, 'rgba(244,244,244,.55)', 1.3, [[X(c_), y0], [X(c_), y1]], [3, 4]);
    for (const kind of same ? [use[0]] : use) { const pts = curves[kind].map((v, j) => [a.lo + (a.hi - a.lo) * j / curves.N, v]).filter(p => p[0] <= upTo); if (upTo < Infinity) pts.push([now, q[kind].m.R]); stroke(g, INK.echo, 3, pts.map(p => [X(p[0]), Math.max(Y(p[1]), y0 - 20)]), kind === 'plane' && !same ? [8, 5] : []); }
    g.restore();
    const meet = (p, m) => p[0] < m[2] && m[0] < p[2] && p[1] < m[3] && m[1] < p[3], put_ = (text, spots, style) => { const wide = text.replace(/[{}_]/g, '').length * (style.size || 14) * 0.56; let best = null; for (const [x, y, al, extra = 0] of spots) { const left = al === 'right' ? x - wide : al === 'center' ? x - wide / 2 : x, box = [left, y - 12, left + wide, y + 4]; let cost = left < x0 || left + wide > x1 + 2 || box[1] < y0 - 8 || box[3] > y1 - 1 ? 200 : extra; for (const m of taken) if (meet(m, box)) cost += 20; for (const kind of use) curves[kind].forEach((v, j) => { const px = X(a.lo + (a.hi - a.lo) * j / curves.N), py = Y(v); if (px > box[0] && px < box[2] && py > box[1] && py < box[3]) cost += 0.6; }); if (!best || cost < best.cost - 1e-9) best = { cost, x, y, al, box }; } taken.push(best.box); say(g, text, best.x, best.y, { size: 14, weight: 700, ...style, align: best.al, halo: HALO }); };
    for (const kind of use) { const v = q[kind].m.R, y = Math.max(Y(v), y0); dot(g, X(now), y, 7, '#191a1d'); dot(g, X(now), y, 5.5, '#fff'); taken.push([X(now) - 7, y - 7, X(now) + 7, y + 7]); }
    stroke(g, 'rgba(244,244,244,.4)', 1.2, [[X(now), y0], [X(now), y1]]);
    const spots = (x, y) => [[x + 10, y - 10, 'left'], [x - 10, y - 10, 'right'], [x - 10, y + 20, 'right'], [x + 10, y + 20, 'left'], [x + 10, y - 28, 'left'], [x - 10, y - 28, 'right'], [x + 10, y + 38, 'left']]; for (const kind of use) { const v = q[kind].m.R; put_(percent(v), spots(X(now), Math.max(Y(v), y0)), { color: '#fff', weight: 800, size: 15 }); }
    if (b !== null) { dot(g, X(b), y1, 5, INK.zero); put_(`${deg(b)}: no ∥ echo`, [[X(b), y1 - 12, 'center'], [X(b) - 6, y1 - 12, 'right'], [X(b) + 8, y1 - 12, 'left'], [X(b), y1 - 30, 'center'], [X(b) - 8, y1 - 48, 'right'], [x1, y1 - 12, 'right', 2], [x1, y1 - 28, 'right', 4], [x0 + 8, y0 + 16, 'left', 8], [x1 - 4, y0 + 20, 'right', 8]], { color: INK.zero }); }
    if (c_ !== null && c_ < upTo) put_(`all of it from ${deg(c_)}`, [[X(c_) + 8, y0 + 32, 'left'], [X(c_) + 8, y0 + 52, 'left'], [X(c_) - 8, y0 + 32, 'right']], { color: '#e3e5ea', size: 13 });
    if (!same) for (const kind of use) { const list = []; for (const f of [0.72, 0.8, 0.64, 0.86, 0.5, 0.4, 0.3, 0.2, 0.9]) { const v = a.lo + (a.hi - a.lo) * f; if (v > upTo) continue; const y = Y(curves[kind][Math.round(f * curves.N)]); list.push([X(v) - 6, y - 8, 'right'], [X(v) + 6, y + 19, 'left']); } if (list.length) put_(kind === 'across' ? '⊥' : '∥', list, { color: INK.echo, size: 17, weight: 800 }); }
  }
  // Roughly the colour of light of one wavelength
  function seenAs(l) { const ramp = [[380, 60, 0, 90], [430, 70, 40, 220], [470, 0, 120, 255], [500, 0, 200, 150], [530, 60, 220, 40], [570, 220, 230, 0], [595, 255, 160, 0], [630, 250, 60, 20], [700, 190, 0, 0], [780, 60, 0, 0]]; let j = 1; while (j < ramp.length - 1 && l > ramp[j][0]) j++; const [a, b] = [ramp[j - 1], ramp[j]], f = cap((l - a[0]) / (b[0] - a[0]), 0, 1); return `rgb(${[1, 2, 3].map(n => Math.round(a[n] + (b[n] - a[n]) * f)).join()})`; }

  // ---------- The equations, with their numbers and the lab's readings
  let lines = [], told = '';
  const Ei = '\\textcolor{#9a5b00}{E}', G_ = kind => `\\textcolor{#b02e8c}{\\Gamma${kind ? '_{' + kind + '}' : ''}}`, sin = a => Math.sin(a * RAD), cos = a => Math.cos(a * RAD), o3 = v => { const a = Math.abs(v); return n_(v, a >= 99.95 ? 0 : a >= 9.995 ? 1 : 2); }, sq = v => `${n_(v, 3)}^2`;
  function equations() {
    const list = [], end = layer() ? 3 : 2, tilt = s.t > 0, c = limit(), b = turned(), across = q.across, use = kinds(), beyond = !metal() && across.th.angle.at(-1) === null, both = s.pol === 'both', lam = s.w * 1e-9, n1 = s.n1, n3 = s.n2;
    // `main`: on the sheet at once. The others are in the fold below
    const add = (name, num, lines, star, main = star) => list.push({ name, num, star, main, line: star, tag: '', lines }), dash = (text = ' ') => ({ wait: text, skip: true }), pn = k => k === 'across' ? '\\perp' : '\\parallel';
    // Where the light goes
    if (tilt && !metal()) {
      const foot = { tex: ['\\frac{\\lambda_0}{n_1\\sin\\theta_i}', `=\\frac{${n_(s.w)}\\;\\text{nm}}{${n_(n1, 2)}\\times${n_(sin(s.t))}}`], value: lam / (n1 * sin(s.t)), unit: 'nm', how: 'from crest to crest along the surface, read on both sides', read: () => { const a = F.footprint(across.sol), d = F.footprint(across.sol, true); return Math.abs(a / d - 1) < 1e-4 ? a : d; } };
      const snell = beyond ? { tex: [`\\sin\\theta_t=\\frac{n_1}{n_${end}}\\sin\\theta_i=${n_(n1 * sin(s.t) / n3)}>1`], text: ' ', how: 'no angle has such a sine, so no wave can go on', read: () => dash('no angle') }
        : { tex: [`\\theta_t=\\sin^{-1}\\Big(\\frac{n_1}{n_${end}}\\sin\\theta_i\\Big)`, `=\\sin^{-1}\\Big(\\frac{${n_(n1, 2)}}{${n_(n3, 2)}}\\times${n_(sin(s.t))}\\Big)`], value: across.th.angle.at(-1), unit: 'deg', how: 'the way in which the power flows on', read: () => across.m.T === 0 ? dash('–') : F.heading(across.sol) };
      add('Snell: the crests must meet', '26.1', [snell, foot], true);
    }
    if (c !== null && tilt) add('Critical angle', '26.2', [{ tex: [`\\theta_c=\\sin^{-1}\\frac{n_${end}}{n_1}`, `=\\sin^{-1}\\frac{${n_(n3, 2)}}{${n_(n1, 2)}}`], value: c, unit: 'deg', how: 'the lab tilts the beam until nothing gets out', read: () => F.lastAngle(light('across')) }], false, beyond || n1 < 1.1 * n3);
    if (beyond) { const a = n1 * sin(s.t), v = lam / (TAU * Math.sqrt(a * a - n3 * n3)); add('How far the field reaches', '', [{ tex: [`\\frac{\\lambda_0}{2\\pi\\sqrt{n_1^2\\sin^2\\theta_i-n_${end}^2}}`, `=\\frac{${n_(s.w)}\\;\\text{nm}}{2\\pi\\sqrt{${sq(a)}-${sq(n3)}}}`], value: v, unit: 'nm', how: 'behind the surface, here E is down to 1/e, about a third', read: () => F.reach(across.sol) }], false, true); }
    if (faded()) { const a = n1 * sin(s.t), v = lam / (TAU * Math.sqrt(a * a - s.nl * s.nl)); add('In the gap, the wave only fades', '26.2', [{ tex: [`\\sin\\theta_2=\\frac{n_1}{n_2}\\sin\\theta_i=${n_(a / s.nl)}>1`], text: ' ', how: 'no angle has such a sine, so no wave fits in there', read: () => dash('no angle') },
      { tex: [`\\frac{\\lambda_0}{2\\pi\\sqrt{n_1^2\\sin^2\\theta_i-n_2^2}}`, `=\\frac{${n_(s.w)}\\;\\text{nm}}{2\\pi\\sqrt{${sq(a)}-${sq(s.nl)}}}`], value: v, unit: 'nm', how: `over this distance it falls to about a third. Your gap has ${nm(s.d)}`, read: () => fading(across.sol) }], false, true); }
    if (b !== null && tilt && s.pol !== 'across' && !cover) add('Brewster’s angle', '26.5', [{ tex: [`\\theta_{B\\parallel}=\\tan^{-1}\\sqrt{\\frac{\\varepsilon_2}{\\varepsilon_1}}`, `=\\tan^{-1}\\frac{${n_(n3, 2)}}{${n_(n1, 2)}}`], value: b, unit: 'deg', how: 'the lab tilts the beam until the ∥ echo is gone', read: () => F.quietAngle(light('plane')) }], !both && Math.abs(s.t - b) < 0.05);
    // How much comes back: load minus line, over load plus line
    const waveZ = (sol, j) => { const z = j ? sol.waves[j].top + F.NEAR : -F.NEAR, f = F.field(sol, 0, z, 'in'), [e, m] = sol.across ? [f.E[1], F.scale(f.H[0], -1)] : [f.E[0], f.H[1]]; return F.div(e, m); };
    const total = sol => { const f = F.field(sol, 0, -F.NEAR), [e, m] = sol.across ? [f.E[1], F.scale(f.H[0], -1)] : [f.E[0], f.H[1]]; return F.div(e, m); }, ratio = (sol, what) => { const pick = f => sol.across ? f.E[1] : f.E[0]; return F.div(pick(F.field(sol, 0, -F.NEAR, what)), pick(F.field(sol, 0, -F.NEAR, 'in'))); };
    if (!both || !tilt) {
      const kind = both ? 'across' : s.pol, { sol, th } = q[kind], sub = tilt ? pn(kind) : '', ang = j => j === 0 ? '\\theta_i' : j === end - 1 ? '\\theta_t' : '\\theta_2', eta = j => `\\eta_${j + 1}`, name = j => !tilt ? eta(j) : kind === 'across' ? `\\frac{${eta(j)}}{\\cos${ang(j)}}` : `${eta(j)}\\cos${ang(j)}`;
      const one = (j, how) => { const Z = th.Z[j], cj = th.cos[j][0], im = Math.abs(Z[1]) > 1e-9; return { tex: metal() && j === end - 1 ? [`${eta(j)}\\approx0`] : [`Z_${j + 1}=${name(j)}`, ...im ? [] : [`=${!tilt ? `\\frac{377}{${n_(media()[j].n, 3)}}` : kind === 'across' ? `\\frac{${o3(th.eta[j])}}{${n_(cj)}}` : `${o3(th.eta[j])}\\times${n_(cj)}`}`]], value: im ? Z : [Z[0], 0], unit: 'ohms', how, read: () => metal() && j === end - 1 ? [0, 0] : waveZ(sol, j) }; };
      const zs = [one(0, 'E over H along the surface, of the incoming wave'), ...layer() ? [one(1, 'the same, of the wave that runs down in the layer')] : [], one(end - 1, metal() ? 'E at the surface of the metal is zero' : beyond ? 'the field behind the surface: E and H a quarter period apart' : 'the same, of the wave that goes on')];
      if (!tilt) zs.forEach((l, j) => { l.tex[0] = l.tex[0].replace('Z_', '\\eta_').replace(`=\\eta_${j + 1}`, metal() && j === end - 1 ? '' : `=\\frac{\\eta_0}{n_${j + 1}}`); });
      add(tilt ? 'Impedances along the surface' : 'The impedance of each material', '', zs);
      const z = j => tilt ? `Z_${j}` : `\\eta_${j}`;
      if (layer()) {
        const quarter = !beyond && Math.abs(th.angle[1] ?? -1) >= 0 && Math.abs(2 * s.nl * s.d * cos(th.angle[1] ?? 0) / s.w - 0.5) < 5e-4, half = th.angle[1] !== null && s.d > 0 && Math.abs(2 * s.nl * s.d * cos(th.angle[1]) / s.w - 1) < 1e-3;
        add('What the surface sees through the layer', quarter ? '8.2' : '6.2', [{ tex: quarter ? [`Z_{in}=\\frac{${z(2)}^2}{${z(3)}}`, `=\\frac{${sq(Number(o3(th.Z[1][0])))}}{${o3(th.Z[2][0])}}`] : half ? [`Z_{in}=${z(3)}`, '\\;\\text{(half a wavelength changes nothing)}'] : [`Z_{in}=${z(2)}\\frac{${z(3)}+j${z(2)}\\tan\\varphi}{${z(2)}+j${z(3)}\\tan\\varphi}`, `\\;\\text{with }\\varphi=k_2d${tilt ? '\\cos\\theta_2' : ''}`], value: th.see, unit: 'ohms', how: 'all of E over all of H, along the front surface', read: () => total(sol) }]);
        const near1 = (v, want, text) => ({ wait: text, ...Math.abs(v / want - 1) < 0.01 ? { ok: true } : { skip: true } }), wantN = Math.sqrt(n1 * n3), wantD = tilt ? null : lam / (4 * s.nl); if (!tilt && !metal() && cover !== 'layer') add('The layer that stops the echo', '25.4', [
          { tex: ['\\eta_2=\\sqrt{\\eta_1\\eta_3}', `\\Rightarrow n_2=\\sqrt{${n_(n1, 2)}\\times${n_(n3, 2)}}`], value: wantN, unit: 'index', how: 'the n of your layer: within 1% is good enough', read: () => near1(s.nl, wantN, plain(s.nl, 2)) },
          { tex: ['d=\\frac{\\lambda_2}{4}', `=\\frac{${n_(s.w)}\\;\\text{nm}}{4\\times${n_(s.nl, 3)}}`], value: wantD, unit: 'nm', how: 'the thickness of your layer', read: () => near1(s.d * 1e-9, wantD, nm(s.d)) }], true);
      }
      const from = layer() ? ['Z_{in}', z(1)] : [z(2), z(1)], see = th.see, real = Math.abs(see[1]) < 1e-9 * Math.max(1, Math.abs(see[0])), num = !tilt || layer() ? '25.2' : kind === 'across' ? '26.3' : '26.4', g = th.gamma, gReal = Math.abs(g[1]) < 1e-6, tau = kind === 'across' || !tilt ? F.add([1, 0], g) : F.scale(F.mul(F.add([1, 0], g), F.div([cos(s.t), 0], th.cos.at(-1))), 1);
      const gline = { tex: [`${G_(sub)}=\\frac{${from[0]}-${from[1]}}{${from[0]}+${from[1]}}`, ...real ? [`=\\frac{${o3(see[0])}-${o3(th.Z[0][0])}}{${o3(see[0])}+${o3(th.Z[0][0])}}`] : []], value: g, unit: 'polar', how: 'E of the echo over E of the incoming wave', read: () => ratio(sol, 'echo') };
      const full = tilt && !layer() && !beyond && !metal() ? { tex: [kind === 'across' ? `=\\frac{\\eta_2\\cos\\theta_i-\\eta_1\\cos\\theta_t}{\\eta_2\\cos\\theta_i+\\eta_1\\cos\\theta_t}` : `=\\frac{\\eta_2\\cos\\theta_t-\\eta_1\\cos\\theta_i}{\\eta_2\\cos\\theta_t+\\eta_1\\cos\\theta_i}`], text: ' ', how: '', read: () => dash('the same') } : null;
      const tline = layer() || metal() || beyond && kind === 'plane' ? null : { tex: [kind === 'across' || !tilt ? `\\tau${sub ? '_{' + sub + '}' : ''}=1+${G_(sub)}` : `\\tau_\\parallel=(1+${G_(sub)})\\frac{\\cos\\theta_i}{\\cos\\theta_t}`], value: tau, unit: 'polar', how: 'E of the wave that goes on, over E of the incoming one', read: () => { const f = F.field(sol, 0, F.NEAR), i = F.field(sol, 0, -F.NEAR, 'in'); return sol.across ? F.div(f.E[1], i.E[1]) : F.div(f.E[0], F.scale(i.E[0], F.size(th.cos.at(-1)) / cos(s.t))); } };
      add(`Load minus line, over load plus line`, num, [gline, ...full ? [full] : [], ...tline ? [tline] : []], true);
      const T = th.T, lossless = metal() || beyond, tauSq = F.size(tau) ** 2;
      add('Follow the power', '25.3', [{ tex: [`R=|${G_(sub)}|^2`], value: th.R, unit: 'share', scale: Math.max(th.R, 1e-3), how: `the echo carries ${unit.watt(q[kind].m.back)} of ${unit.watt(q[kind].m.into)}`, read: () => q[kind].m.R },
        { tex: layer() || lossless ? ['T=1-R'] : [`T=|\\tau|^2\\,\\frac{${tilt ? '\\eta_1\\cos\\theta_t' : '\\eta_1'}}{${tilt ? '\\eta_2\\cos\\theta_i' : '\\eta_2'}}`, `=${n_(tauSq)}\\times${n_(th.eta[0] * (tilt ? th.cos.at(-1)[0] : 1) / (th.eta.at(-1) * (tilt ? cos(s.t) : 1)))}`], value: T, unit: 'share', scale: Math.max(T, 1e-3), how: `${unit.watt(q[kind].m.on)} flow on${lossless ? '' : ' behind the surface'}. Together, that’s all of it`, read: () => q[kind].m.T }], false, true);
      const all = F.size(g) > 1 - 1e-7, S = all ? Infinity : (1 + F.size(g)) / (1 - F.size(g)), much = S > 1000, rip = F.ripple(sol); add('The pattern in front of the surface', '5.4', [{ tex: [`S=\\frac{1+|\\Gamma|}{1-|\\Gamma|}`, ...!much ? [`=\\frac{1+${n_(F.size(g))}}{1-${n_(F.size(g))}}`] : []], value: all ? Infinity : much ? 1e9 : S, unit: 'ratio', how: `highest E, ${volts(rip.max)}, over lowest, ${volts(rip.min)}`, read: () => rip.S > 1000 && much ? all ? Infinity : 1e9 : rip.S }]);
    } else {
      const two = use.map(kind => ({ kind, th: q[kind].th, sol: q[kind].sol })), z = layer() ? 'Z_{in}' : 'Z_2';
      add('Two polarizations, two echoes', layer() ? '25.2' : '26.3, 26.4', two.map(({ kind, th, sol }) => ({ tex: [`${G_(pn(kind))}=\\frac{${z}-Z_1}{${z}+Z_1}`, ...Math.abs(th.see[1]) < 1e-9 * Math.max(1, Math.abs(th.see[0])) ? [`=\\frac{${o3(th.see[0])}-${o3(th.Z[0][0])}}{${o3(th.see[0])}+${o3(th.Z[0][0])}}`] : []], value: th.gamma, unit: 'polar', how: `with Z = ${kind === 'across' ? 'η/cos θ' : 'η cos θ'}: E of the echo over E of the incoming wave`, read: () => ratio(sol, 'echo') })), true);
      add('Follow the power', '25.3', [...two.map(({ kind, th }) => ({ tex: [`R_{${pn(kind)}}=|${G_(pn(kind))}|^2`], value: th.R, unit: 'share', scale: Math.max(th.R, 1e-3), how: `the ${kind === 'across' ? '⊥' : '∥'} echo carries ${unit.watt(q[kind].m.back)} of ${unit.watt(q[kind].m.into)}`, read: () => q[kind].m.R })), { tex: ['R=\\tfrac12(R_\\perp+R_\\parallel)'], value: (two[0].th.R + two[1].th.R) / 2, unit: 'share', scale: Math.max(r.R, 1e-3), how: 'light with as much of one as of the other, like daylight', read: () => r.R }], false, true);
    }
    if (c !== null && !layer() && n1 * n1 - n3 * n3 < 1 && tilt) { const NA = Math.sqrt(n1 * n1 - n3 * n3); add('If this were the wall of a fibre', '26.6', [{ tex: ['\\theta_a=\\sin^{-1}\\sqrt{n_f^2-n_c^2}', `=\\sin^{-1}\\sqrt{${sq(n1)}-${sq(n3)}}`], value: Math.asin(NA) / RAD, unit: 'deg', how: 'the last ray that stays, followed back to the end of the fibre and out into the air', read: () => F.heading(F.solve({ media: [{ n: n1 }, { n: 1 }], t: 90 - F.lastAngle(light('across')), lam, across: true })) }], false, n1 < 1.1 * n3); }
    return list;
  }
  // How far down the wave in the layer falls to 1/e
  function fading(sol) { const top = sol.waves[1].top, f = z => F.size(F.crossing(sol, 0, top + z, 'in', 1)), want = f(0) / Math.E; let a = 0, b = sol.lam / 10; while (f(b) > want && b < 1e3 * sol.lam) b *= 2; for (let j = 0; j < 60; j++) { const c = (a + b) / 2; if (f(c) > want) a = c; else b = c; } return (a + b) / 2; }
  function writeEquations() {
    const every = equations(), open = $('rest').open; lines = listEquations($('equations'), every.filter(e => e.main), true); if (open) lines = [...lines, ...listEquations($('others'), every.filter(e => !e.main), true)]; const all = compare(lines, r, true, F.ETA0) || lines.every(l => /ok|none/.test(l.eChip.className)), name = n => called(n) || 'n = ' + plain(n, 2), way = `From ${name(s.n1)} ${layer() ? `through ${nm(s.d)} of ${name(s.nl)} ` : ''}${metal() ? 'onto metal' : 'into ' + name(s.n2)}, ${s.t ? 'at ' + deg(s.t) : 'head-on'}.`;
    const html = cover === 'turn' ? '<b>First find the tilt.</b> Then the equations appear here, with your numbers.' : hidden() ? '<b>First your prediction.</b> Then the equations appear here, with your numbers.' : `<b>${way}</b> ${all ? 'Every reading in the dark boxes agrees with its equation.' : 'The dark boxes are the lab’s own readings.'}`; if (told !== html) { told = html; $('verdict').innerHTML = html; }
  }

  // ---------- The frames: the waves run, and the slider at the foot can run too
  let raf = 0, last = 0; const moves = () => running && seen && cover !== 'turn';                            // while the student turns the crests, everything else stands still
  const frame = now => {
    raf = 0; const dt = Math.min(50, Math.max(0, now - last)) / 1000; last = now; if (moves()) { phase += TAU * dt / 1.8 * (flash() ? 2.6 : 1); if (flash()) { const { from = -40, to = 60 } = maps || {}; if (phase > to || phase < from - 1) phase = from; } else if (phase > 1e4) phase -= 1e4; }
    if (aim) { const f = still.matches ? 1 : 1 - Math.exp(-6 * dt); view.yaw += (aim[0] - view.yaw) * f; view.pitch += (aim[1] - view.pitch) * f; if (Math.abs(aim[0] - view.yaw) + Math.abs(aim[1] - view.pitch) < 0.004) { [view.yaw, view.pitch] = aim; aim = null; if (s.look === 'flat') solid = 0; } stale = true; }
    if (sweeping) { const [lo, hi, step] = RANGE[s.x], v = s[s.x] + (hi - lo) / 9 * dt; if (v >= hi) { s[s.x] = hi; stop(); } else { s[s.x] = v; update(true, false); } }
    if (stale || moves()) { const all = stale; stale = false; drawScene(); if (all) drawGraph(); }
    if ((moves() || sweeping || aim) && !raf) raf = requestAnimationFrame(frame);
  };
  const refresh = () => { stale = true; if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  function stop() { if (!sweeping) return; sweeping = false; set(s.x, s[s.x]); put($('go'), 'Sweep'); update(); }
  function go() { const [lo, hi] = RANGE[s.x]; if (still.matches) { set(s.x, s[s.x] >= hi ? lo : s[s.x] + (hi - lo) / 12); update(); return; } if (s[s.x] >= hi - 1e-9) s[s.x] = lo; sweeping = true; put($('go'), 'Stop'); refresh(); }
  function look(way, jump) { s.look = way; if (cover === 'turn' && way === '3d') { cover = mine = null; update(); } if (way === '3d') solid = 1; aim = way === '3d' ? [...ANGLE] : [Math.round(view.yaw / TAU) * TAU, 0]; if (way === 'flat' && !solid) aim = null; if (jump) { [view.yaw, view.pitch] = way === '3d' ? ANGLE : FLAT; aim = null; solid = way === '3d' ? 1 : 0; } items = null; showSettings(); refresh(); remember(); }
  function run(on) { running = on; $('play').setAttribute('aria-pressed', !on); $('play').innerHTML = `${on ? 'Hold' : 'Run'}<span class="long"> the waves</span>`; refresh(); }

  // ---------- Events
  const LAYER = { none: () => ({ d: 0 }), quarter: () => { const n = metal() ? 1.22 : Math.sqrt(s.n1 * s.n2); return { nl: n, d: s.w / 4 / n }; }, mgf: () => ({ nl: 1.38, d: 100 }), gap: () => ({ nl: 1, d: 100 }) };
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.n) { stop(); s[d.for] = d.n === 'metal' ? Infinity : +d.n; update(); }
    if (d.layer) { stop(); Object.assign(s, LAYER[d.layer]()); if (d.layer === 'none' && s.x !== 'w') s.x = 't'; update(); }
    if (d.pol) { s.pol = d.pol; update(); }
    if (d.x) { stop(); s.x = d.x; update(); }
    if (d.wave) { s.wave = s.wave === 'flash' ? 'steady' : 'flash'; maps = null; phase = s.wave === 'steady' ? REST : running ? -1e3 : 9; update(); }
    if (d.look) look(d.look);
    if (d.key) { show[d.key] = !show[d.key]; maps = items = null; showSettings(); refresh(); }
  });
  $('other-way').addEventListener('click', () => { stop(); [s.n1, s.n2] = [s.n2, s.n1]; update(); });
  $('go').addEventListener('click', () => sweeping ? stop() : go()); $('play').addEventListener('click', () => run(!running));
  $('own').addEventListener('click', () => own(cover !== 'turn')); $('rest').addEventListener('toggle', writeEquations);
  $('walk').addEventListener('input', e => { if (cover === 'turn') return turnBy(+e.target.value); stop(); set(s.x, +e.target.value); update(true, !!cover); }); $('walk').addEventListener('change', () => cover === 'turn' ? settle() : update());
  for (const [id, way] of [['left', -1], ['right', 1]]) $(id).addEventListener('click', () => { if (cover === 'turn') { turnBy(mine + way * 0.5); settle(); return; } stop(); set(s.x, s[s.x] + way * { t: 0.5, w: 5, d: 5, nl: 0.02 }[s.x]); update(); });
  const zoom = way => { const B = FAR[FAR.indexOf(s.B) + way]; if (B) { s.B = B; update(); } }; $('nearer').addEventListener('click', () => zoom(-1)); $('further').addEventListener('click', () => zoom(1));
  for (const key of Object.keys(RANGE)) wire(key);
  { // Drag the incoming ray, or tap where it should come from
    let at = null, sure = false; const c = $('scene'), spot = e => { const b = c.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }, tilt = ([x, y]) => { const { cx, y0 } = geo; let t = Math.atan2(Math.abs(cx - x), Math.max(1, y0 - y)) / RAD; if (t < 1.5) t = 0; set('t', Math.round(2 * t) / 2); update(true, s.x !== 't' || cover); };
    const swing = ([x, y]) => turnBy(Math.atan2(Math.max(0, x - geo.cx), Math.max(0.001, y - geo.y0)) / RAD), below = p => cover === 'turn' && geo && p[1] > geo.y0 + 8 && p[0] < geo.pw;
    // The incoming ray, or its echo, which has the same angle
    const near = p => near_(p) || geo && near_([2 * geo.cx - p[0], p[1]]), near_ = ([x, y]) => { if (!geo) return false; const [a, b] = [geo.in(0), geo.in(geo.li)], L = Math.hypot(b[0] - a[0], b[1] - a[1]), f = cap(((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / L / L, 0, 1); return f > 0.12 && Math.hypot(a[0] + f * (b[0] - a[0]) - x, a[1] + f * (b[1] - a[1]) - y) < 34; };
    c.addEventListener('pointerdown', e => { const p = spot(e); if (s.look === '3d') { held = 'view'; at = p; sure = e.pointerType !== 'touch'; aim = null; c.setPointerCapture(e.pointerId); return; } if (below(p)) { held = 'crests'; c.setPointerCapture(e.pointerId); swing(p); return; } if (!geo || p[1] > geo.y0 || p[0] > geo.pw || e.pointerType === 'touch' && !near(p)) return; held = 'ray'; stop(); c.setPointerCapture(e.pointerId); tilt(p); });
    c.addEventListener('pointermove', e => { const p = spot(e); if (held === 'view') { if (sure ||= Math.abs(p[0] - at[0]) > 6) { view.yaw -= (p[0] - at[0]) * 0.0085; view.pitch = cap(view.pitch + (p[1] - at[1]) * 0.0085, -Math.PI / 2, Math.PI / 2); at = p; refresh(); } } else if (held === 'crests') swing(p); else if (held) tilt(p); else if (e.pointerType !== 'touch') c.style.cursor = s.look === '3d' || below(p) ? 'grab' : geo && p[1] < geo.y0 && p[0] < geo.pw ? 'grab' : ''; });
    for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => { const was_ = held; held = null; if (was_ === 'crests') settle(); else if (was_ === 'ray') update(); });
    c.addEventListener('touchstart', e => { const b = c.getBoundingClientRect(), f = e.touches[0]; const p = [f.clientX - b.left, f.clientY - b.top]; if (s.look === 'flat' && (near(p) || below(p))) e.preventDefault(); }, { passive: false });
    c.addEventListener('keydown', e => { const k = { ArrowLeft: 1, ArrowUp: 1, ArrowRight: -1, ArrowDown: -1 }[e.key]; if (k && cover === 'turn') { e.preventDefault(); turnBy(mine + k * (e.shiftKey ? 0.5 : 1)); settle(); } else if (k) { e.preventDefault(); stop(); set('t', s.t + k * (e.shiftKey ? 0.1 : 1)); update(); } if (e.key === '+' || e.key === '=') zoom(-1); if (e.key === '-') zoom(1); });
  }
  { // Press on the graph, or drag along it
    const c = $('graph'); let on = false; const move = e => { const b = c.getBoundingClientRect(), a = AXIS[s.x], f = cap((e.clientX - b.left - 46) / (b.width - 56), 0, 1); stop(); const v = a.lo + f * (a.hi - a.lo); set(s.x, s.x === 't' ? Math.round(2 * v) / 2 : v); update(true, !!cover); };
    c.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') { on = 'wait'; return; } on = true; c.setPointerCapture(e.pointerId); move(e); }); c.addEventListener('pointermove', e => { if (on) move(e); }); for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, e => { if (on === 'wait' && n === 'pointerup') move(e); if (on) update(); on = false; });
  }
  const uncover = all => { if (!cover || cover === 'turn' && !all) return; cover = mine = null; update(); };                                  // a prediction doesn't end the turning: the student tests it
  taskBar(({ task, to }, byGuess) => {
    const { cover: hide = 'all', keys = 'rays,fields', n2 = 1.5, ...rest } = JSON.parse(task), done = !$('task-a').hidden, guessed = byGuess || $('task-guess').querySelector('[aria-pressed=true]') || done;
    stop(); Object.assign(s, { n1: 1, nl: 1.38, d: 0, t: 0, w: 600, pol: 'across', B: 4000, x: 't', wave: 'steady' }, rest, { n2: n2 === 'metal' ? Infinity : n2 }); for (const k in show) show[k] = keys.split(',').includes(k);
    was = { ...s }; mine = null; cover = null; if (hide === 'turn' ? !done : !guessed) cover = hide; if (cover === 'turn') { mine = s.t; phase = 0; } $('between').open = layer(); look(rest.look || 'flat', s.look !== '3d'); update();
    if (!byGuess) $(matchMedia('(max-width: 680px)').matches ? 'scene' : to || 'bench').scrollIntoView();
  });
  $('task-guess').addEventListener('click', e => { if (e.target.closest('button')) uncover(); }); $('task-check').addEventListener('click', () => uncover(true)); $('unveil').addEventListener('click', () => uncover(true));

  // ---------- Start
  texOnPage(); recall(); $('between').open = layer() || s.w !== start.w; run(running); update(); look(s.look, true);
  const resized = new ResizeObserver(list => { for (const e of list) boxes.set(e.target, { w: e.contentRect.width, h: e.contentRect.height }); fit(lines); maps = profile = null; refresh(); });
  for (const id of ['scene', 'graph']) resized.observe($(id));
  new IntersectionObserver(list => { seen = list.at(-1).isIntersecting; if (seen) refresh(); }).observe($('scene'));
  document.fonts?.ready.then(() => fit(lines)); document.fonts?.load('italic 17px KaTeX_Math').then(refresh, () => {}); document.fonts?.load('17px KaTeX_Main').then(refresh, () => {});
}
