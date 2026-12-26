// Labs 6 and 7, the picture: things in 3D on a plain canvas. Lengths are in m.
// Everything is a list of small items with a place in space. They are drawn from the back to the front. The charged shapes are in
// field-view.js, and the currents in magnet-view.js.
const SpaceView = (() => {
  const { INK, say } = LabKit, TAU = 2 * Math.PI, TURN = TAU * (1 - 2 / (1 + Math.sqrt(5)));        // the golden angle spreads places evenly
  const AMBER = [255, 179, 71], WHITE = [244, 244, 244], GREY = [150, 156, 168], TEAL = [95, 208, 184], PINK = [239, 143, 208], VIOLET = [157, 123, 240], DARK = [25, 26, 29];
  const made = new Map(), ink = (c, a = 1) => { const n = Math.round(a * 40), key = `${c[0]},${c[1]},${c[2]},${n}`; let s = made.get(key); if (!s) made.set(key, s = `rgba(${c[0]},${c[1]},${c[2]},${n / 40})`); return s; };
  const mixed = new Map(), toward = (c, a) => { const n = Math.round(a * 24), key = c.join() + n; let s = mixed.get(key); if (!s) mixed.set(key, s = `rgb(${c.map((v, j) => Math.round(DARK[j] + (v - DARK[j]) * n / 24)).join()})`); return s; };   // fades into the background, and stays opaque
  const mean = list => { const c = [0, 0, 0]; for (const p of list) for (let j = 0; j < 3; j++) c[j] += p[j] / list.length; return c; };

  // The camera looks at the middle. yaw turns it around z, pitch lifts it. B is how far one can see, in m.
  function camera({ yaw, pitch }, B, w, h) {
    const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)], u = [cy, sy, 0], v = [sy * -sp, cy * sp, cp], n = [sy * cp, -cy * cp, sp], far = 4.6 * B, S = (Math.min(w, h) / 2 - 8) / (1.08 * B), cx = w / 2, cz = h / 2;
    const deep = p => p[0] * n[0] + p[1] * n[1] + p[2] * n[2], at = p => { const t = deep(p), k = far / (far - t); return [cx + S * k * (p[0] * u[0] + p[1] * u[1]), cz - S * k * (p[0] * v[0] + p[1] * v[1] + p[2] * v[2]), k, t]; };
    const ray = (x, y) => { const a = (x - cx) / S, b = (cz - y) / S; return { from: n.map(q => q * far), way: [0, 1, 2].map(j => a * u[j] + b * v[j] - far * n[j]) }; };      // from the eye through a place on the screen
    return { at, deep, ray, S, B, n, u, v, near: t => 0.5 + t / (2 * B) };
  }

  // ---------- Items
  const seg = (a, b, rgb, width, light = 1) => ({ kind: 'seg', c: mean([a, b]), a, b, rgb, width, light });
  const face = (pts, rgb, alpha, edge = 0, c = mean(pts)) => ({ kind: 'face', c, pts, rgb, alpha, edge });
  const sign = (c, plus, size = 4.2, light = 1) => ({ kind: 'sign', c, plus, size, light });
  const mark = (c, plus, size, lift) => ({ kind: 'mark', c, plus, size, lift });
  const path = (pts, rgb, width, light) => pts.slice(1).map((p, j) => seg(pts[j], p, rgb, width, light));
  const circle = (c, a, b, r, n = 40) => Array.from({ length: n + 1 }, (_, j) => { const t = TAU * j / n; return c.map((q, k) => q + r * (a[k] * Math.cos(t) + b[k] * Math.sin(t))); });
  const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
  const DRAW = {
    seg(g, q, cam) { const a = cam.at(q.a), b = cam.at(q.b), near = Math.min(1, Math.max(0, cam.near((a[3] + b[3]) / 2))); g.strokeStyle = toward(q.rgb, q.light * (q.flat ? 1 : 0.38 + 0.62 * near)); g.lineWidth = q.width * (q.flat ? 0.4 + near : 0.7 + 0.45 * near); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); },
    face(g, q, cam) { g.beginPath(); for (const p of q.pts) { const a = cam.at(p); g.lineTo(a[0], a[1]); } g.closePath(); g.fillStyle = ink(q.rgb, q.alpha); g.fill(); if (q.edge) { g.strokeStyle = ink(q.rgb, q.edge); g.lineWidth = 1; g.stroke(); } },
    sign(g, q, cam) { const [x, y, k, t] = cam.at(q.c), r = q.size * k; g.strokeStyle = toward(WHITE, q.light * (0.45 + 0.55 * Math.min(1, Math.max(0, cam.near(t))))); g.lineWidth = 1.8; g.beginPath(); g.moveTo(x - r, y); g.lineTo(x + r, y); if (q.plus) { g.moveTo(x, y - r); g.lineTo(x, y + r); } g.stroke(); },
    // A round charge: light with a plus, dark with a minus
    mark(g, q, cam) { const [x, y, k] = cam.at(q.c), r = q.size * k, ink = q.plus ? '#191a1d' : '#f4f4f4'; g.fillStyle = q.plus ? '#f4f4f4' : '#2b2d33'; g.strokeStyle = ink; g.lineWidth = r / 2.6; g.beginPath(); g.arc(x, y, r * 1.8, 0, 7); g.fill(); g.stroke(); g.lineWidth = r / 2; g.beginPath(); g.moveTo(x - r, y); g.lineTo(x + r, y); if (q.plus) { g.moveTo(x, y - r); g.lineTo(x, y + r); } g.stroke(); },
    globe(g, q, cam) { // the far or the near side of a ball
      const [x, y, k] = cam.at([0, 0, 0]), r = q.r * cam.S * k; g.beginPath(); g.arc(x, y, r, 0, 7);
      if (q.back) { g.fillStyle = ink(GREY, q.alpha); g.fill(); return; }
      const f = g.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.05, x, y, r); f.addColorStop(0, ink(WHITE, q.alpha * 1.5)); f.addColorStop(0.6, ink(GREY, q.alpha)); f.addColorStop(1, ink(GREY, q.alpha * 1.6)); g.fillStyle = f; g.fill(); g.strokeStyle = ink(WHITE, 0.55); g.lineWidth = 1.4; g.stroke();
    },
    head(g, q, cam) { // an arrowhead, which shrinks as it turns towards the eye
      const [x, y, k, t] = cam.at(q.c), b = cam.at(q.c.map((v, j) => v + q.way[j] * cam.B * 0.02)), dx = b[0] - x, dy = b[1] - y, len = Math.hypot(dx, dy), full = cam.S * k * cam.B * 0.02; if (len < 0.12 * full) return;
      const near = Math.min(1, Math.max(0, cam.near(t))), r = q.size * k * (q.flat ? 0.6 + 0.6 * near : 1) * Math.min(1, 0.35 + len / full), ux = dx / len, uy = dy / len; g.fillStyle = toward(q.rgb, (q.light || 1) * (q.flat ? 1 : 0.38 + 0.62 * near)); g.beginPath(); g.moveTo(x + ux * r, y + uy * r); g.lineTo(x - ux * r * 0.7 - uy * r * 0.72, y - uy * r * 0.7 + ux * r * 0.72); g.lineTo(x - ux * r * 0.7 + uy * r * 0.72, y - uy * r * 0.7 - ux * r * 0.72); g.fill();
    },
    word(g, q, cam) { const [x, y] = cam.at(q.c); say(g, q.text, x, y + 5, { size: 14, color: '#8b8f99', align: 'center', weight: 500 }); },
  };
  function paint(g, cam, items) {
    for (const q of items) q.t = cam.deep(q.c) + (q.lift || 0);
    items.sort((a, b) => a.t - b.t); for (const q of items) DRAW[q.kind](g, q, cam);
  }

  // The three axes
  const axes = B => [[X, '{x}'], [Y, '{y}'], [Z, '{z}']].flatMap(([d, name]) => [...path(Array.from({ length: 11 }, (_, j) => d.map(v => v * B * (j / 5 - 1))), [110, 114, 126], 1, 0.75), { kind: 'word', c: d.map(v => v * B * 1.05), text: name }]);

  // Turn a place [r, z] by the angle t around the z axis
  const rotate = ([r, z], t) => [r * Math.cos(t), r * Math.sin(t), z];
  // Lines of a field: each is a list of places
  function lineItems(list, B, light = 1, rgb = AMBER, closed = false) { // with one arrowhead on each line, and two on a closed one
    const out = [];
    for (const pts of list) {
      let len = 0; const steps = pts.slice(1).map((p, j) => { const d = Math.hypot(p[0] - pts[j][0], p[1] - pts[j][1], p[2] - pts[j][2]); len += d; return d; }), marks = closed ? [0.25 * len, 0.75 * len] : [len * (len > 0.5 * B ? 0.5 : 0.55)]; let sum = 0, put = 0;
      steps.forEach((d, j) => { const a = pts[j], b = pts[j + 1]; out.push(seg(a, b, rgb, 1.7, light)); if (put < marks.length && sum + d >= marks[put] && d > 0) { const f = (marks[put++] - sum) / d; if (len > 0.03 * B) out.push({ kind: 'head', c: a.map((v, k) => v + (b[k] - v) * f), way: a.map((v, k) => (b[k] - v) / d), size: len > 0.12 * B ? 6 : 4, rgb, light, lift: 0.002 * B }); } sum += d; });
    }
    return out;
  }


  // ---------- Arrows of the same length. A brighter one stands for a stronger field, and a thinner one is further back.
  // field(x, y, z) is the field there, and gap(x, y, z) how far the nearest charge or current is.
  function arrows(field, gap, B, { slice = false, rgb = AMBER } = {}) {
    const out = [], spots = [], L = 0.11 * B, n = slice ? 6 : 4;
    if (slice) { for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) spots.push([(i + 0.5 * (j & 1)) * B / (n + 0.5), 0, j * B / (n + 0.5)]); } else for (let k = -n; k <= n; k++) for (let i = 1; i <= n; i++) { const m = [0, 6, 10, 14, 18][i]; for (let j = 0; j < m; j++) spots.push([...rotate([i * B / (n + 0.4), 0], TAU * (j + 0.5 * (i & 1)) / m).slice(0, 2), k * B / (n + 0.4)]); }
    const all = spots.filter(p => Math.hypot(...p) < 0.98 * B && gap(...p) > 0.03 * B).map(p => { const E = field(...p); return { p, E, size: Math.hypot(...E) }; }), sizes = all.map(q => q.size).sort((a, b) => a - b), top = sizes[Math.floor(0.93 * (sizes.length - 1))] || 1;
    for (const { p, E, size } of all) { if (!(size > 1e-4 * top) || size < 1e-6) continue; const light = Math.min(1, 0.16 + 0.84 * Math.min(1, size / top) ** 0.6), d = E.map(v => v / size * L / 2), a = p.map((v, j) => v - d[j]), b = p.map((v, j) => v + d[j] * 0.7); out.push({ ...seg(a, b, rgb, 2.2, light), flat: true }, { kind: 'head', flat: true, c: p.map((v, j) => v + d[j] * 0.75), way: E.map(v => v / size), size: 5, rgb, light, lift: 0.002 * B }); }
    return out;
  }

  const nice = v => { const p = 10 ** Math.floor(Math.log10(v)), m = v / p; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p; };

  // ---------- A closed surface. Teal tiles let flux out, and pink ones let it in.
  function surface(tiles) {
    const top = Math.max(...tiles.map(t => Math.abs(t.D))), sorted = tiles.map(t => Math.abs(t.D)).sort((a, b) => a - b), most = Math.min(top, 1.6 * sorted[Math.floor(0.85 * (sorted.length - 1))] || top);
    return tiles.map(t => { const f = most > 1e-16 ? Math.min(1, Math.abs(t.D) / most) : 0; return face(t.corners, f < 0.02 ? GREY : t.D > 0 ? TEAL : PINK, 0.06 + 0.42 * f ** 0.7, 0.28, t.centre); });
  }

  return { TAU, TURN, X, Y, Z, AMBER, WHITE, GREY, TEAL, PINK, VIOLET, DARK, ink, toward, mean, camera, seg, face, sign, mark, path, circle, paint, axes, rotate, lineItems, arrows, nice, surface, kinds: DRAW };
})();
