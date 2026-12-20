// The embroidered garden on the curtain: wisteria and hydrangeas sew themselves in, sway in a
// draught, drop a floret now and then; a butterfly visits the flowers; and a gold thread stitches
// three constellations into the dark cloth: the Northern Crown (the bride's wedding wreath in the
// old myth), the Swan and the Lyre.
(() => {
  const root = document.documentElement;
  const veil = document.querySelector('.opening');
  if (!veil || !root.hasAttribute('data-sealed')) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const seal = veil.querySelector('.seal');
  const canvas = document.createElement('canvas');
  canvas.className = 'flora';
  canvas.setAttribute('aria-hidden', 'true');
  veil.querySelector('canvas').after(canvas);
  const c = canvas.getContext('2d');
  const tau = Math.PI * 2;
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const ease = (x) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];

  let W = 0,
    H = 0,
    ratio = 1,
    box = null,
    pieces = [],
    skies = [],
    petals = [],
    glints = [],
    frame = 0,
    openAt = -1;
  const born = performance.now();
  const art = {};

  // ---------- images and the order in which their stitches appear ----------
  const files = ['hang-left', 'hang-right', 'hyd-left', 'hyd-right', 'butterfly'];
  const load = (name) =>
    new Promise((done) => {
      const img = new Image();
      img.onload = () => done([name, img]);
      img.onerror = () => done([name, null]);
      img.src = 'flora/' + name + '.webp';
    });
  // Cells are about one stitch on screen; nearer the stem they come first, with a little scatter.
  function stitchOrder(img, anchor, cell) {
    const cols = Math.ceil(img.width / cell),
      rows = Math.ceil(img.height / cell);
    const probe = document.createElement('canvas');
    probe.width = cols;
    probe.height = rows;
    const p = probe.getContext('2d', { willReadFrequently: true });
    p.drawImage(img, 0, 0, cols, rows);
    const alpha = p.getImageData(0, 0, cols, rows).data;
    const cells = [];
    const far = Math.hypot(Math.max(anchor[0], 1 - anchor[0]) * cols, Math.max(anchor[1], 1 - anchor[1]) * rows);
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        if (alpha[(y * cols + x) * 4 + 3] < 10) continue;
        const d = Math.hypot(x - anchor[0] * cols, y - anchor[1] * rows) / far;
        cells.push({ x: x * cell, y: y * cell, at: d * 0.82 + Math.random() * 0.18, solid: alpha[(y * cols + x) * 4 + 3] > 160 });
      }
    cells.sort((a, b) => a.at - b.at);
    return cells;
  }
  function prepare(name, img, anchor, start, length) {
    const cell = Math.max(6, Math.round(img.width / 110));
    const buffer = document.createElement('canvas');
    buffer.width = img.width;
    buffer.height = img.height;
    art[name] = { img, cells: stitchOrder(img, anchor, cell), cell, buffer, b: buffer.getContext('2d'), drawn: 0, start, length, fresh: [] };
  }
  // Sews the cells that are due; returns what to draw (the half-sewn buffer, then the image itself).
  function sewn(name, time) {
    const a = art[name];
    if (!a) return null;
    if (!a.buffer) {
      a.fresh.length = 0;
      return a.img;
    }
    const due = still ? a.cells.length : Math.floor(a.cells.length * clamp((time - a.start) / a.length) ** 1.15);
    a.fresh.length = 0;
    for (; a.drawn < due; a.drawn++) {
      const s = a.cells[a.drawn];
      a.b.drawImage(a.img, s.x, s.y, a.cell, a.cell, s.x, s.y, a.cell, a.cell);
      if (s.solid && a.fresh.length < 3 && Math.random() < 0.06) a.fresh.push(s);
    }
    if (a.drawn >= a.cells.length) {
      a.buffer = a.b = null;
      return a.img;
    }
    return a.drawn ? a.buffer : null;
  }

  // ---------- layout ----------
  function layout() {
    ratio = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth;
    H = innerHeight;
    canvas.width = Math.round(W * ratio);
    canvas.height = Math.round(H * ratio);
    const r = seal.getBoundingClientRect();
    box = { left: r.left + 18, right: r.right - 18, top: r.top + H * 0.05, bottom: r.bottom - H * 0.04 };
    // the last line of the text, which the bouquets must not cover
    const words = [...seal.children].filter((el) => el.offsetHeight).at(-1)?.getBoundingClientRect();
    const floor = words ? words.bottom : box.bottom;
    pieces = [];
    // the pictures run past the screen edge, so the drift of the layers never shows their cut edges
    const bleed = 22;
    // two separate sprays hang from the top corners and never meet over the names
    for (const [name, side] of [
      ['hang-left', -1],
      ['hang-right', 1],
    ]) {
      const img = art[name]?.img;
      if (!img) continue;
      let h = Math.min(W < 700 ? H * 0.4 : H * 0.6, 760);
      let w = (h * img.width) / img.height;
      const most = W * (W < 700 ? 0.46 : 0.3);
      if (w > most) {
        w = most;
        h = (w * img.height) / img.width;
      }
      pieces.push({ kind: 'garland', name, side, x: side < 0 ? -bleed : W + bleed, y: -bleed * 0.7, w, h, ax: side < 0 ? 0 : 1, ay: 0, flip: 1, phase: rnd(0, tau) });
    }
    for (const [name, side] of [
      ['hyd-left', -1],
      ['hyd-right', 1],
    ]) {
      const img = art[name]?.img;
      if (!img) continue;
      let h = Math.min(H * 0.48, ((W * 0.6) / img.width) * img.height, 640);
      // on a narrow phone the bouquets stay below the date
      if (W < 700) h = Math.min(h, Math.max(H * 0.2, H - floor - 10));
      const w = (h * img.width) / img.height;
      pieces.push({ kind: 'bouquet', name, side, x: side < 0 ? -bleed : W + bleed, y: H + bleed * 0.6, w, h, ax: side < 0 ? 0 : 1, ay: 1, flip: 1, phase: rnd(0, tau) });
    }
    skies = constellations();
    perches = [];
    for (const p of pieces) for (const spot of PERCH[p.name] || []) perches.push({ p, u: spot[0], v: spot[1] });
  }

  // ---------- drawing the flowers ----------
  function wind(time, x) {
    return 0.6 * Math.sin(time * 0.42 + x / 340) + 0.4 * Math.sin(time * 1.07 + 1.3 + x / 190);
  }
  function opening(time) {
    return openAt < 0 ? 0 : clamp((performance.now() - openAt) / 3600);
  }
  // a point of a piece, in screen space
  function place(p, u, v, time) {
    const a = p.angle || 0,
      lx = (u - p.ax) * p.w * p.flip,
      ly = (v - p.ay) * p.h;
    return [p.sx + lx * Math.cos(a) - ly * Math.sin(a), p.sy + lx * Math.sin(a) + ly * Math.cos(a)];
  }
  function drawPiece(p, time, part) {
    const img = sewn(p.name, time);
    const q = ease((part - 0.06) / 0.7);
    const near = p.kind === 'garland' ? 9 : 16;
    p.sx = p.x + p.side * W * 0.62 * q + depth.x * near;
    p.sy = p.y + (p.kind === 'bouquet' ? H * 0.12 * q : 0) + depth.y * near * 0.7;
    if (!img) return;
    const t = still ? 0 : time;
    c.save();
    {
      // the hanging sprays swing a little from their corner, so the long tails move the most
      const sway = still ? 0 : p.kind === 'garland' ? 0.011 * wind(t, p.x) + 0.005 * Math.sin(t * 0.7 + p.phase) : 0.007 * Math.sin(t * 0.5 + p.phase);
      p.angle = (p.kind === 'garland' ? sway * p.side * -1 : sway) + (p.kind === 'garland' ? -p.side * 0.08 * Math.sin(Math.PI * q) : 0);
      const breathe = p.kind === 'bouquet' && !still ? 1 + 0.006 * Math.sin(t * 0.9 + p.phase) : 1;
      c.translate(p.sx, p.sy);
      c.rotate(p.angle);
      c.scale(p.flip * breathe, breathe);
      c.drawImage(img, -p.ax * p.w, -p.ay * p.h, p.w, p.h);
    }
    c.restore();
    // a glint of light on threads that have just been sewn
    const a = art[p.name];
    if (!still && a.fresh.length)
      for (const s of a.fresh) glints.push({ at: place(p, (s.x + a.cell / 2) / img.width, (s.y + a.cell / 2) / img.height), born: time, life: 0.7, size: rnd(4, 7) });
  }

  // ---------- falling florets and glints ----------
  const LILAC = ['#c9b6f2', '#a993df', '#8a78cf', '#d8c8f6', '#b3a0e6', '#e3d5fa'];
  function drop(time, burst) {
    const garlands = pieces.filter((p) => p.kind === 'garland' && p.sx !== undefined);
    if (!garlands.length) return;
    const from = pick(garlands);
    const at = place(from, from.side < 0 ? rnd(0.1, 0.6) : rnd(0.4, 0.9), rnd(0.15, 0.85), time);
    const size = Math.max(1.6, Math.min(2.6, H / 360));
    petals.push({
      x: at[0],
      y: at[1],
      vx: burst ? from.side * rnd(40, 120) : rnd(-6, 6),
      vy: burst ? rnd(-30, 20) : rnd(16, 30),
      spin: rnd(-2, 2),
      a: rnd(0, tau),
      phase: rnd(0, tau),
      col: pick(LILAC),
      shape: pick([
        [[0, 0], [1, 0], [0, 1]],
        [[0, 0], [1, 0], [1, 1], [0, 1]],
        [[0, 0], [1, 1]],
        [[0, 0], [1, 0], [2, 0], [1, 1]],
      ]),
      size,
      born: time,
    });
  }
  function drawPetals(time, dt, part) {
    c.lineCap = 'round';
    petals = petals.filter((s) => s.y < H + 20 && time - s.born < 18);
    for (const s of petals) {
      s.vx *= 1 - 0.5 * dt;
      s.vy += (24 - s.vy) * 0.6 * dt;
      s.x += (s.vx + Math.sin(time * 1.7 + s.phase) * 14) * dt;
      s.y += s.vy * dt;
      s.a += s.spin * dt;
      c.save();
      c.translate(s.x, s.y);
      c.rotate(s.a);
      c.scale(1, 0.55 + 0.45 * Math.abs(Math.cos(time * 2.2 + s.phase)));
      c.globalAlpha = clamp((time - s.born) * 3) * (1 - ease((part - 0.6) / 0.4));
      c.strokeStyle = s.col;
      c.lineWidth = s.size * 0.75;
      const k = s.size;
      for (const [i, j] of s.shape) {
        const x = i * k * 1.4,
          y = j * k * 1.4;
        c.beginPath();
        c.moveTo(x - k / 2, y - k / 2);
        c.lineTo(x + k / 2, y + k / 2);
        c.moveTo(x + k / 2, y - k / 2);
        c.lineTo(x - k / 2, y + k / 2);
        c.stroke();
      }
      c.restore();
    }
  }
  // The curtain's trim and lettering are pale blue like the hydrangeas; ?curtain=gold keeps the old gold.
  const gilt = document.documentElement.classList.contains('gold-curtain');
  function sparkle(x, y, size, alpha, tint = gilt ? '255,240,210' : '220,232,255') {
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.translate(x, y);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, size * 1.6);
    g.addColorStop(0, `rgba(${tint},${0.55 * alpha})`);
    g.addColorStop(1, `rgba(${tint},0)`);
    c.fillStyle = g;
    c.fillRect(-size * 1.6, -size * 1.6, size * 3.2, size * 3.2);
    c.strokeStyle = `rgba(${tint},${0.85 * alpha})`;
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(-size * 1.5, 0);
    c.lineTo(size * 1.5, 0);
    c.moveTo(0, -size * 1.5);
    c.lineTo(0, size * 1.5);
    c.stroke();
    c.restore();
  }
  function drawGlints(time) {
    glints = glints.filter((g) => time - g.born < g.life);
    for (const g of glints) {
      const k = (time - g.born) / g.life;
      sparkle(g.at[0], g.at[1], g.size * (0.6 + 0.4 * Math.sin(Math.PI * k)), Math.sin(Math.PI * k));
    }
  }

  // ---------- the butterfly ----------
  // resting places on the flower heads, in each picture's own 0..1 coordinates
  const PERCH = {
    'hang-left': [
      [0.3, 0.12],
      [0.62, 0.12],
      [0.25, 0.45],
    ],
    'hang-right': [
      [0.55, 0.2],
      [0.75, 0.33],
      [0.5, 0.48],
    ],
    'hyd-left': [
      [0.18, 0.28],
      [0.3, 0.55],
      [0.62, 0.72],
    ],
    'hyd-right': [
      [0.72, 0.27],
      [0.38, 0.55],
      [0.66, 0.62],
    ],
  };
  let perches = [];
  const fly = { state: 'away', x: -60, y: 0, angle: 0, wait: 0, route: null, perch: null, born: 0 };
  function nextPerch() {
    // mostly it stays on its own side, now and then it crosses over the names
    const side = fly.perch ? fly.perch.p.side : -1,
      stay = Math.random() < 0.7;
    const choices = perches.filter((s) => s !== fly.perch && (!stay || s.p.side === side));
    return choices.length ? pick(choices) : pick(perches);
  }
  function route(to, time) {
    const end = place(to.p, to.u, to.v, time);
    const pts = [[fly.x, fly.y]];
    // crossing to the other side goes over the names, never across them
    if ((fly.x < W / 2) !== (end[0] < W / 2)) pts.push([W / 2 + rnd(-60, 60), Math.max(26, box.top * rnd(0.25, 0.55))]);
    pts.push(end);
    let length = 0;
    for (let i = 1; i < pts.length; i++) length += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    return { pts, start: time, duration: Math.max(1.4, length / Math.max(90, W * 0.09)), wobble: rnd(0, tau), lift: rnd(30, 70) };
  }
  function along(r, k) {
    // a soft curve through the points, rising in the middle of each hop like a real flight
    const n = r.pts.length - 1,
      f = k * n,
      i = Math.min(n - 1, Math.floor(f)),
      t = f - i;
    const a = r.pts[i],
      b = r.pts[i + 1];
    const s = ease(t);
    return [a[0] + (b[0] - a[0]) * s + Math.sin(t * Math.PI * 2 + r.wobble) * 18, a[1] + (b[1] - a[1]) * s - Math.sin(t * Math.PI) * r.lift + Math.sin(k * 40) * 3];
  }
  function drawButterfly(time, part) {
    const img = art.butterfly?.img;
    if (!img || !perches.length) return;
    const size = Math.max(50, Math.min(96, Math.min(W, H) * 0.11));
    if (still) {
      if (!fly.perch) fly.perch = perches.find((s) => s.p.name === 'hyd-left') || perches[0];
      const [x, y] = place(fly.perch.p, fly.perch.u, fly.perch.v, time);
      return wings(img, x, y, size, -0.3, 0.9);
    }
    if (fly.state === 'away' && time > 3.4 && part === 0) {
      fly.x = -size;
      fly.y = H * rnd(0.55, 0.75);
      fly.perch = null;
      fly.state = 'flying';
      fly.route = route((fly.perch = nextPerch()), time);
    }
    if (part > 0 && fly.state !== 'gone') {
      fly.state = 'gone';
      fly.route = { pts: [[fly.x, fly.y], [fly.x + (fly.x < W / 2 ? -1 : 1) * W * 0.2, -size * 2]], start: time, duration: 1.3, wobble: 0, lift: 0 };
    }
    let open;
    if (fly.state === 'flying' || fly.state === 'gone') {
      const k = clamp((time - fly.route.start) / fly.route.duration);
      const [x, y] = along(fly.route, k);
      const heading = Math.atan2(y - fly.y, x - fly.x) + Math.PI / 2;
      if (Math.hypot(x - fly.x, y - fly.y) > 0.3) fly.angle += (((heading - fly.angle + Math.PI * 3) % tau) - Math.PI) * 0.15;
      fly.x = x;
      fly.y = y;
      open = 0.5 + 0.5 * Math.cos(time * tau * 7.5);
      if (k >= 1 && fly.state === 'flying') {
        fly.state = 'resting';
        fly.wait = time + rnd(3.5, 7);
        fly.rest = rnd(-0.5, 0.5);
      }
      if (fly.state === 'gone' && k >= 1) return;
    } else if (fly.state === 'resting') {
      [fly.x, fly.y] = place(fly.perch.p, fly.perch.u, fly.perch.v, time);
      fly.angle += (fly.rest - fly.angle) * 0.05;
      // wings open and close slowly while it sits
      open = 0.62 + 0.38 * Math.cos(time * 1.9);
      if (time > fly.wait) {
        fly.state = 'flying';
        fly.route = route((fly.perch = nextPerch()), time);
      }
    } else return;
    wings(img, fly.x, fly.y, size, fly.angle, open);
  }
  function wings(img, x, y, size, angle, open) {
    const h = (size * img.height) / img.width,
      half = img.width / 2,
      s = 0.18 + 0.82 * open;
    c.save();
    c.translate(x, y - h * 0.1);
    c.rotate(angle);
    c.shadowColor = '#0008';
    c.shadowBlur = 8;
    c.shadowOffsetY = 6 + 8 * (1 - open);
    c.drawImage(img, 0, 0, half, img.height, (-size / 2) * s, -h / 2, (size / 2) * s, h);
    c.drawImage(img, half, 0, half, img.height, 0, -h / 2, (size / 2) * s, h);
    c.restore();
  }

  // ---------- gold-thread constellations ----------
  const SKY = {
    // Corona Borealis, a wreath of seven stars; Gemma, the brightest, is the bride's jewel
    crown: {
      stars: [[-0.95, 0.3, 1.4], [-0.7, -0.2, 1.8], [-0.2, -0.5, 3], [0.25, -0.46, 1.6], [0.6, -0.26, 1.7], [0.84, 0.08, 1.9], [0.95, 0.46, 1.4]],
      lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]],
    },
    // Cygnus, the swan with open wings
    swan: {
      stars: [[0, -1, 3], [0, -0.32, 2.2], [0.04, 0.28, 1.5], [0.1, 0.95, 2.2], [-0.55, -0.5, 1.8], [-0.9, -0.78, 1.4], [0.52, -0.12, 2], [0.88, 0.22, 1.5]],
      lines: [[0, 1], [1, 2], [2, 3], [1, 4], [4, 5], [1, 6], [6, 7]],
    },
    // Lyra: bright Vega and its little parallelogram
    lyre: {
      stars: [[-0.25, -0.95, 3.2], [0.15, -1, 1.3], [-0.05, -0.45, 1.5], [0.45, -0.32, 1.5], [0.32, 0.72, 2], [-0.18, 0.6, 2]],
      lines: [[0, 1], [1, 2], [0, 2], [2, 3], [3, 4], [4, 5], [5, 2]],
    },
  };
  function constellations() {
    const list = [];
    const add = (name, cx, cy, size, tilt, start) => {
      const sky = SKY[name];
      const pts = sky.stars.map(([x, y, m]) => {
        const rx = x * Math.cos(tilt) - y * Math.sin(tilt),
          ry = x * Math.sin(tilt) + y * Math.cos(tilt);
        return [cx + (rx * size) / 2, cy + (ry * size) / 2, m];
      });
      // the needle runs the lines in order; a jump between lines passes under the cloth
      const segs = sky.lines.map(([a, b]) => ({ a: pts[a], b: pts[b], ia: a, ib: b, len: Math.hypot(pts[b][0] - pts[a][0], pts[b][1] - pts[a][1]) }));
      list.push({ pts, segs, start, lit: new Map(), length: segs.reduce((s, x) => s + x.len, 0) });
    };
    const crown = Math.min(W * 0.34, 230, box.top * 0.9);
    if (crown > 70) add('crown', W / 2, box.top * 0.56, crown, 0, 1.6);
    const side = Math.min(box.left - 40, H * 0.3, 300);
    if (side > 110) {
      add('swan', box.left * 0.58, H * 0.56, side, -0.35, 5.5);
      add('lyre', W - box.left * 0.6, H * 0.5, side * 0.8, 0.2, 9);
    }
    return list;
  }
  const GOLD = gilt ? 'rgba(222,184,124,0.82)' : 'rgba(158,188,238,0.85)',
    GOLD_HI = gilt ? 'rgba(255,236,196,0.55)' : 'rgba(226,236,255,0.6)';
  function drawSky(time, part) {
    const fade = 1 - ease(part / 0.45);
    if (fade <= 0) return;
    const speed = Math.max(55, Math.min(W, H) * 0.12);
    c.save();
    c.globalAlpha = fade;
    c.lineCap = 'round';
    for (const sky of skies) {
      let run = still ? Infinity : (time - sky.start) * speed;
      if (run <= 0) continue;
      let needle = null;
      for (const s of sky.segs) {
        const k = clamp(run / s.len);
        run -= s.len + 14; // a short pause where the needle goes under and comes back up
        if (k <= 0) break;
        const x = s.a[0] + (s.b[0] - s.a[0]) * k,
          y = s.a[1] + (s.b[1] - s.a[1]) * k;
        c.setLineDash([4.6, 2.8]);
        c.lineWidth = 1.25;
        c.strokeStyle = GOLD;
        c.beginPath();
        c.moveTo(s.a[0], s.a[1]);
        c.lineTo(x, y);
        c.stroke();
        c.lineWidth = 0.55;
        c.strokeStyle = GOLD_HI;
        c.stroke();
        c.setLineDash([]);
        if (!sky.lit.has(s.ia)) sky.lit.set(s.ia, time);
        if (k >= 1 && !sky.lit.has(s.ib)) sky.lit.set(s.ib, time);
        if (k < 1) needle = { x, y, dx: (s.b[0] - s.a[0]) / s.len, dy: (s.b[1] - s.a[1]) / s.len };
      }
      // French knots for the stars; they pop in as the needle reaches them, then twinkle
      sky.lit.forEach((at, i) => {
        const [x, y, m] = sky.pts[i];
        const age = still ? 9 : time - at;
        const pop = age < 0.4 ? 1 + 0.6 * Math.sin((age / 0.4) * Math.PI) : 1;
        const tw = still ? 1 : 0.8 + 0.2 * Math.sin(time * (1.3 + i * 0.37) + i * 2.1);
        const r = (1.1 + m * 0.75) * pop;
        const knot = c.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
        knot.addColorStop(0, gilt ? '#fff6dc' : '#f4f8ff');
        knot.addColorStop(0.45, gilt ? '#e9c88e' : '#a9c3ee');
        knot.addColorStop(1, gilt ? '#8a6534' : '#46618f');
        c.fillStyle = knot;
        c.beginPath();
        c.arc(x, y, r, 0, tau);
        c.fill();
        if (m >= 2.5 || age < 0.8) sparkle(x, y, r * (age < 0.8 ? 3.2 - age * 2 : 2.2) * tw, (age < 0.8 ? 1 - age : 0.35 * tw) * fade);
      });
      if (needle && !still) drawNeedle(needle);
    }
    c.restore();
  }
  function drawNeedle(n) {
    const len = 24,
      ang = Math.atan2(n.dy, n.dx) + 0.5;
    const bx = n.x - Math.cos(ang) * len,
      by = n.y - Math.sin(ang) * len;
    // the thread runs from the eye back to the last stitch with a little slack
    c.strokeStyle = GOLD;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(bx, by);
    c.quadraticCurveTo(bx - n.dx * 26 + n.dy * 16, by - n.dy * 26 - n.dx * 16, n.x - n.dx * 10, n.y - n.dy * 10);
    c.stroke();
    const steel = c.createLinearGradient(bx, by, n.x, n.y);
    steel.addColorStop(0, '#9a9aa6');
    steel.addColorStop(0.5, '#f4f4fa');
    steel.addColorStop(1, '#b8b8c4');
    c.strokeStyle = steel;
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(bx, by);
    c.lineTo(n.x, n.y);
    c.stroke();
    sparkle(n.x, n.y, 3, 0.6);
  }

  // ---------- depth: the layers drift apart with the hand, the tilt of the phone, or the air ----------
  const depth = { x: 0, y: 0 },
    aim = { x: 0, y: 0, at: -1e9 };
  addEventListener('pointermove', (e) => {
    aim.x = (e.clientX / innerWidth) * 2 - 1;
    aim.y = (e.clientY / innerHeight) * 2 - 1;
    aim.at = performance.now();
  });
  addEventListener('deviceorientation', (e) => {
    if (e.gamma == null) return;
    aim.x = Math.max(-1, Math.min(1, e.gamma / 25));
    aim.y = Math.max(-1, Math.min(1, (e.beta - 45) / 25));
    aim.at = performance.now();
  });
  const threads = veil.querySelector('canvas');
  function drift(time, dt) {
    // with no hand and no tilt the room itself breathes, slowly
    const idle = clamp((performance.now() - aim.at - 2500) / 2000);
    const tx = aim.x * (1 - idle) + Math.sin(time * 0.21) * 0.55 * idle,
      ty = aim.y * (1 - idle) + Math.sin(time * 0.16 + 1.2) * 0.4 * idle;
    const k = 1 - Math.exp(-dt * 2.4);
    depth.x += (tx - depth.x) * k;
    depth.y += (ty - depth.y) * k;
    threads.style.transform = `translate(${(-depth.x * 5).toFixed(2)}px, ${(-depth.y * 4).toFixed(2)}px) scale(1.02)`;
    seal.style.translate = `${(depth.x * 3).toFixed(2)}px ${(depth.y * 2).toFixed(2)}px`;
  }

  // ---------- candlelight: a warm glow wanders over the curtain and flickers ----------
  const candle = document.createElement('div');
  candle.className = 'candle';
  candle.setAttribute('aria-hidden', 'true');
  canvas.after(candle);
  function flicker(time, part) {
    const x = 50 + Math.sin(time * 0.11) * 30 + Math.sin(time * 0.29 + 2) * 8 + depth.x * 3,
      y = 42 + Math.sin(time * 0.085 + 1) * 22 + Math.sin(time * 0.23) * 6 + depth.y * 3;
    const f = 0.82 + 0.1 * Math.sin(time * 7.3) * Math.sin(time * 2.9 + 1) + 0.08 * Math.sin(time * 13.1 + Math.sin(time * 3));
    candle.style.setProperty('--x', x.toFixed(2) + '%');
    candle.style.setProperty('--y', y.toFixed(2) + '%');
    candle.style.opacity = (f * (1 - ease(part / 0.5))).toFixed(3);
  }

  // ---------- the guest's name, sewn in cream thread ----------
  const welcome = seal.querySelector('.welcome');
  const guest = new URLSearchParams(location.search).get('guest')?.trim().replace(/[!,.]+$/, '').slice(0, 40);
  const line = guest || 'Мы ждём вас';
  const named = document.createElement('canvas');
  named.className = 'named';
  named.setAttribute('aria-hidden', 'true');
  const said = document.createElement('span');
  said.className = 'visually-hidden';
  said.textContent = guest ? guest + ', мы ждём вас' : 'Мы ждём вас';
  welcome.before(named);
  welcome.textContent = guest ? 'мы ждём вас' : '';
  welcome.hidden = !guest;
  welcome.after(said);
  const name = { art: null, w: 0, h: 0, base: 0, start: 1.1, length: 0 };
  function shapeName() {
    // The serif face has every Cyrillic letter, so any guest's name can be sewn in it.
    const size = Math.round(Math.min(52, Math.max(32, W * 0.095)) * (guest && guest.length > 14 ? 0.8 : 1));
    const font = '500 ' + size + 'px Display, Georgia, serif';
    const probe = document.createElement('canvas').getContext('2d');
    probe.font = font;
    const width = probe.measureText(line).width;
    const pad = size * 0.5,
      w = Math.ceil(width + pad * 2),
      h = Math.ceil(size * 1.55);
    const art = document.createElement('canvas');
    art.width = w * ratio;
    art.height = h * ratio;
    const g = art.getContext('2d');
    g.scale(ratio, ratio);
    g.font = font;
    const base = size * 1.1;
    const fill = gilt ? '#f6e6cf' : '#dfe9fb';
    // a soft shadow lifts the letters off the curtain
    for (const pass of [0, 1]) {
      g.save();
      if (!pass) {
        g.shadowColor = '#0009';
        g.shadowBlur = 4;
        g.shadowOffsetY = 2;
      }
      g.fillStyle = fill;
      g.fillText(line, pad, base);
      g.restore();
    }
    name.art = art;
    name.w = w;
    name.h = h;
    name.base = base;
    name.size = size;
    name.pad = pad;
    name.length = Math.min(3.2, Math.max(1.6, width / 140));
    named.width = w * ratio;
    named.height = h * ratio;
    named.style.width = w + 'px';
    named.style.height = h + 'px';
  }
  const ink = named.getContext('2d');
  function drawName(time) {
    if (!name.art) return;
    const k = still ? 1 : ease((time - name.start) / name.length);
    ink.setTransform(1, 0, 0, 1, 0, 0);
    ink.clearRect(0, 0, named.width, named.height);
    if (k <= 0) return;
    const edge = name.pad + (name.w - name.pad * 2) * k;
    ink.drawImage(name.art, 0, 0, edge * ratio + 2, named.height, 0, 0, edge * ratio + 2, named.height);
    ink.setTransform(ratio, 0, 0, ratio, 0, 0);
    // a sheen runs along the gold now and then
    if (k >= 1 && !still) {
      const sweep = ((time - name.start - name.length) % 6) / 1.4;
      if (sweep < 1) {
        const x = -name.w * 0.3 + sweep * name.w * 1.6;
        const band = ink.createLinearGradient(x - 40, 0, x + 40, 0);
        const sheen = gilt ? '255,250,236' : '244,248,255';
        band.addColorStop(0, `rgba(${sheen},0)`);
        band.addColorStop(0.5, `rgba(${sheen},0.4)`);
        band.addColorStop(1, `rgba(${sheen},0)`);
        ink.globalCompositeOperation = 'source-atop';
        ink.fillStyle = band;
        ink.fillRect(0, 0, name.w, name.h);
        ink.globalCompositeOperation = 'source-over';
      }
    }
    // the needle rides the edge of the work, up and down through the cloth
    if (k < 1 && !still) {
      const y = name.base - name.size * (0.35 + 0.3 * Math.sin(time * 16));
      ink.save();
      const len = name.size * 0.5;
      const steel = ink.createLinearGradient(edge, y, edge + len * 0.6, y - len);
      steel.addColorStop(0, '#f6f6fb');
      steel.addColorStop(1, '#8e909c');
      ink.strokeStyle = steel;
      ink.lineWidth = 1.6;
      ink.lineCap = 'round';
      ink.beginPath();
      ink.moveTo(edge, y);
      ink.lineTo(edge + len * 0.6, y - len);
      ink.stroke();
      ink.strokeStyle = gilt ? 'rgba(232,196,136,0.9)' : 'rgba(168,196,240,0.9)';
      ink.lineWidth = 1;
      ink.beginPath();
      ink.moveTo(edge + len * 0.55, y - len * 0.92);
      ink.quadraticCurveTo(edge + len * 1.3, y - len * 1.4, edge + len * 1.1, y - len * 0.2);
      ink.stroke();
      ink.restore();
      ink.save();
      ink.globalCompositeOperation = 'lighter';
      const glow = ink.createRadialGradient(edge, y, 0, edge, y, 9);
      const halo = gilt ? '255,230,170' : '205,224,255';
      glow.addColorStop(0, `rgba(${halo},0.8)`);
      glow.addColorStop(1, `rgba(${halo},0)`);
      ink.fillStyle = glow;
      ink.fillRect(edge - 9, y - 9, 18, 18);
      ink.restore();
    }
  }
  // The words on the curtain wait for their real fonts and for the sewn name, so nothing jumps;
  // then they come out line by line.
  Promise.all([
    document.fonts.load('500 48px Display', line + 'Алимбек и Виктория'),
    document.fonts.load('500 16px Sans', 'Свадебное приглашение Открыть 17 января 2027 Владикавказ'),
    document.fonts.load('400 30px Script', 'и'),
  ])
    .catch(() => {})
    .then(() => {
      ratio = Math.min(devicePixelRatio || 1, 2);
      W = innerWidth;
      shapeName();
      if (!frame) frame = requestAnimationFrame(paint);
      requestAnimationFrame(() => veil.classList.add('ready'));
    });

  // ---------- the loop ----------
  let last = 0,
    nextPetal = 2.5;
  function paint(now) {
    frame = 0;
    const time = (now - born) / 1000;
    const dt = Math.min(0.05, time - last);
    last = time;
    const part = opening();
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, W, H);
    c.globalAlpha = 1;
    if (!still) {
      drift(time, dt);
      flicker(time, part);
    }
    drawName(time);
    c.save();
    c.translate(-depth.x * 7, -depth.y * 5);
    drawSky(time, part);
    c.restore();
    c.globalAlpha = 1 - ease((part - 0.55) / 0.4);
    for (const p of pieces) drawPiece(p, time, part);
    c.globalAlpha = 1;
    if (!still) {
      if (time > nextPetal && part === 0) {
        drop(time);
        nextPetal = time + rnd(0.6, 1.6) * (W < 700 ? 1.6 : 1);
      }
      c.save();
      c.translate(depth.x * 14, depth.y * 10);
      drawPetals(time, dt, part);
      c.restore();
      drawGlints(time);
    }
    drawButterfly(time, part);
    if (!still && part < 1) frame = requestAnimationFrame(paint);
  }
  function start() {
    layout();
    if (!frame) frame = requestAnimationFrame(paint);
  }

  Promise.all(files.map(load)).then((loaded) => {
    const anchors = { 'hang-left': [0, 0], 'hang-right': [1, 0], 'hyd-left': [0, 1], 'hyd-right': [1, 1] };
    const starts = { 'hang-left': [0.15, 2.3], 'hang-right': [0.3, 2.3], 'hyd-left': [0.45, 2.4], 'hyd-right': [0.6, 2.4] };
    for (const [name, img] of loaded) {
      if (!img) continue;
      if (name === 'butterfly') art[name] = { img };
      else prepare(name, img, anchors[name], ...starts[name]);
    }
    start();
  });
  addEventListener('resize', () => {
    layout();
    if (name.art) shapeName();
    if (!frame) frame = requestAnimationFrame(paint);
  });
  document.addEventListener('opening', () => {
    openAt = performance.now();
    for (let k = 0; k < (W < 700 ? 16 : 34); k++) drop((performance.now() - born) / 1000, true);
    if (!frame) frame = requestAnimationFrame(paint);
  });
  document.addEventListener('opened', () => cancelAnimationFrame(frame));
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !frame && openAt < 0 && !still) frame = requestAnimationFrame(paint);
  });
})();
