// Cross-stitch on canvas: any text or small pattern becomes a grid of raised X stitches,
// sewn one by one with a needle and a trailing thread. Shared by the hoop and sampler pages.
const Stitch = (() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const ratio = () => Math.min(devicePixelRatio || 1, 2);

  function hex(c) {
    const n = parseInt(c.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mix(c, to, k) {
    const a = hex(c),
      b = hex(to);
    return 'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',') + ')';
  }
  // a seeded random, so the same words are always sewn the same way
  function seeded(seed) {
    let s = seed % 2147483647 || 7;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  }

  // Text is drawn small, one pixel per stitch, and every inked pixel becomes a cross.
  function text(words, { rows = 18, font = 'Display, Georgia, serif', weight = 500, italic = false, bold = 0.5, threshold = 0.4, color = 0 } = {}) {
    const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const face = (italic ? 'italic ' : '') + weight + ' ' + rows + 'px ' + font;
    probe.font = face;
    const w = Math.ceil(probe.measureText(words).width + rows * 0.4),
      h = Math.ceil(rows * 1.45);
    probe.canvas.width = w;
    probe.canvas.height = h;
    probe.font = face;
    probe.fillStyle = probe.strokeStyle = '#000';
    probe.lineWidth = bold;
    probe.lineJoin = 'round';
    const base = Math.round(rows * 1.08);
    probe.fillText(words, rows * 0.2, base);
    if (bold) probe.strokeText(words, rows * 0.2, base);
    const px = probe.getImageData(0, 0, w, h).data;
    const cells = [];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > threshold * 255) cells.push({ x, y, c: color });
    return trim(cells);
  }

  // A pattern is a list of strings; each character names a colour from the palette, '.' is empty.
  function pattern(lines, keys = '123456789') {
    const cells = [];
    lines.forEach((line, y) =>
      [...line].forEach((ch, x) => {
        const c = keys.indexOf(ch);
        if (c >= 0) cells.push({ x, y, c });
      }),
    );
    return trim(cells);
  }

  function trim(cells) {
    if (!cells.length) return { cells, w: 0, h: 0 };
    const x0 = Math.min(...cells.map((s) => s.x)),
      y0 = Math.min(...cells.map((s) => s.y));
    for (const s of cells) {
      s.x -= x0;
      s.y -= y0;
    }
    return { cells, w: Math.max(...cells.map((s) => s.x)) + 1, h: Math.max(...cells.map((s) => s.y)) + 1 };
  }

  // Put several grids side by side or one under another, centred.
  function row(grids, gap = 2) {
    const h = Math.max(...grids.map((g) => g.h));
    const cells = [];
    let x = 0;
    for (const g of grids) {
      const dy = Math.round((h - g.h) / 2);
      for (const s of g.cells) cells.push({ ...s, x: s.x + x, y: s.y + dy });
      x += g.w + gap;
    }
    return { cells, w: x - gap, h };
  }
  function column(grids, gap = 2) {
    const w = Math.max(...grids.map((g) => g.w));
    const cells = [];
    let y = 0;
    grids.forEach((g, part) => {
      const dx = Math.round((w - g.w) / 2);
      // each line is sewn in its turn, like words are written
      for (const s of g.cells) cells.push({ ...s, x: s.x + dx, y: s.y + y, part });
      y += g.h + gap;
    });
    return { cells, w, h: y - gap };
  }

  // One raised cross: the under-stitch, the over-stitch, their shadow and the sheen of the floss.
  function cross(g, x, y, c, tone, r) {
    const m = c * (0.1 + r() * 0.05),
      j = () => (r() - 0.5) * c * 0.1;
    const a = [x + m + j(), y + c - m + j()],
      b = [x + c - m + j(), y + m + j()],
      d = [x + m + j(), y + m + j()],
      e = [x + c - m + j(), y + c - m + j()];
    g.lineCap = 'round';
    g.lineWidth = c * 0.42;
    g.strokeStyle = 'rgba(30,10,20,.26)';
    g.beginPath();
    g.moveTo(a[0] + c * 0.08, a[1] + c * 0.14);
    g.lineTo(b[0] + c * 0.08, b[1] + c * 0.14);
    g.moveTo(d[0] + c * 0.08, d[1] + c * 0.14);
    g.lineTo(e[0] + c * 0.08, e[1] + c * 0.14);
    g.stroke();
    g.lineWidth = c * 0.38;
    g.strokeStyle = tone.dark;
    g.beginPath();
    g.moveTo(...a);
    g.lineTo(...b);
    g.stroke();
    g.lineWidth = c * 0.4;
    g.strokeStyle = tone.base;
    g.beginPath();
    g.moveTo(...d);
    g.lineTo(...e);
    g.stroke();
    // the light runs along the top of the floss, broken by its twist
    g.lineWidth = Math.max(0.6, c * 0.1);
    g.strokeStyle = tone.light;
    g.setLineDash([c * 0.16, c * 0.11]);
    g.beginPath();
    g.moveTo(d[0] + c * 0.04, d[1] - c * 0.05);
    g.lineTo(e[0] - c * 0.08, e[1] - c * 0.17);
    g.stroke();
    g.setLineDash([]);
  }

  function needle(g, x, y, c, thread, from, time) {
    const len = Math.max(16, c * 6),
      bob = Math.sin(time * 14) * c * 0.6;
    g.save();
    g.lineCap = 'round';
    g.strokeStyle = thread;
    g.globalAlpha = 0.85;
    g.lineWidth = Math.max(1, c * 0.22);
    g.beginPath();
    g.moveTo(from[0], from[1]);
    g.quadraticCurveTo((from[0] + x) / 2, Math.min(from[1], y) - c * 3, x + len * 0.55, y - len * 0.85 + bob);
    g.stroke();
    g.globalAlpha = 1;
    const steel = g.createLinearGradient(x, y, x + len * 0.6, y - len);
    steel.addColorStop(0, '#fbfbff');
    steel.addColorStop(0.5, '#b9bcc8');
    steel.addColorStop(1, '#6f7280');
    g.strokeStyle = 'rgba(20,10,20,.25)';
    g.lineWidth = Math.max(1.6, c * 0.36);
    g.beginPath();
    g.moveTo(x + 1.5, y + 2 + bob);
    g.lineTo(x + len * 0.6 + 1.5, y - len + 2 + bob);
    g.stroke();
    g.strokeStyle = steel;
    g.lineWidth = Math.max(1.4, c * 0.3);
    g.beginPath();
    g.moveTo(x, y + bob);
    g.lineTo(x + len * 0.6, y - len + bob);
    g.stroke();
    g.restore();
  }

  // Sew a grid onto a canvas. Returns a handle with .done (a promise) and .finish().
  function sew(canvas, grid, { cell = 6, colors = ['#7a1f33'], order = 'sweep', duration = 2.4, delay = 0, seed = 11, pad = 1 } = {}) {
    const k = ratio();
    const w = (grid.w + pad * 2) * cell,
      h = (grid.h + pad * 2) * cell;
    canvas.width = Math.ceil(w * k);
    canvas.height = Math.ceil(h * k);
    canvas.style.aspectRatio = w + ' / ' + h;
    if (!canvas.style.width && !canvas.classList.contains('fluid')) canvas.style.width = w + 'px';
    const tones = colors.map((c) => ({ base: c, dark: mix(c, '#140611', 0.32), light: mix(c, '#fffaf0', 0.55) }));
    const r = seeded(seed);
    const list = grid.cells.map((s) => ({ ...s, n: r() }));
    if (order === 'sweep') list.sort((a, b) => (a.part || 0) - (b.part || 0) || a.x + a.n * 2.2 - (b.x + b.n * 2.2) || a.y - b.y);
    else if (order === 'rows') list.sort((a, b) => a.y - b.y || a.x - b.x);
    else if (order === 'centre') {
      const cx = grid.w / 2,
        cy = grid.h / 2;
      list.sort((a, b) => Math.hypot(a.x - cx, a.y - cy) + a.n * 3 - (Math.hypot(b.x - cx, b.y - cy) + b.n * 3));
    } else list.sort((a, b) => a.n - b.n);
    const sheet = document.createElement('canvas');
    sheet.width = canvas.width;
    sheet.height = canvas.height;
    const s = sheet.getContext('2d'),
      v = canvas.getContext('2d');
    s.scale(k, k);
    let sewn = 0,
      frame = 0,
      start = 0,
      resolve;
    const done = new Promise((ok) => (resolve = ok));
    const at = (i) => [(list[i].x + pad) * cell, (list[i].y + pad) * cell];
    function upTo(n) {
      for (; sewn < n; sewn++) {
        const p = list[sewn],
          [x, y] = at(sewn);
        cross(s, x, y, cell, tones[p.c] || tones[0], r);
      }
    }
    function show(time) {
      v.setTransform(1, 0, 0, 1, 0, 0);
      v.clearRect(0, 0, canvas.width, canvas.height);
      v.drawImage(sheet, 0, 0);
      if (sewn && sewn < list.length) {
        v.setTransform(k, 0, 0, k, 0, 0);
        const [x, y] = at(sewn - 1);
        const from = at(Math.max(0, sewn - 6));
        needle(v, x + cell / 2, y + cell / 2, cell, (tones[list[sewn - 1].c] || tones[0]).base, [from[0] + cell / 2, from[1] + cell / 2], time);
      }
    }
    function tick(now) {
      if (!start) start = now + delay * 1000;
      const u = Math.max(0, (now - start) / 1000 / duration);
      // the needle starts slowly, finds its rhythm, and eases into the last stitches
      const e = u >= 1 ? 1 : u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      upTo(Math.round(e * list.length));
      show(now / 1000);
      if (sewn < list.length) frame = requestAnimationFrame(tick);
      else {
        frame = 0;
        resolve();
      }
    }
    function finish() {
      cancelAnimationFrame(frame);
      frame = 0;
      upTo(list.length);
      show(0);
      resolve();
    }
    function begin() {
      if (reduced.matches || duration <= 0) finish();
      else if (!frame && sewn < list.length) frame = requestAnimationFrame(tick);
    }
    return { done, finish, begin, count: list.length };
  }

  // ---------- motifs ----------
  const HEART = [
    '..111...111..',
    '.12211.11111.',
    '1222111111111',
    '1221111111111',
    '1111111111111',
    '.11111111111.',
    '..111111111..',
    '...1111111...',
    '....11111....',
    '.....111.....',
    '......1......',
  ];
  const heart = () => pattern(HEART);

  // A hydrangea head: four-petal florets crowded into a dome, two leaves underneath.
  // Colours: 0-3 petals from shadow to light, 4 the cream eye, 5-6 leaf, 7 vein.
  function hydrangea(radius = 8, seed = 5, leaves = true) {
    const r = seeded(seed),
      cells = new Map();
    const put = (x, y, c) => cells.set(x + ',' + y, { x, y, c });
    if (leaves)
      for (const side of [-1, 1]) {
        const cx = side * radius * 0.85,
          cy = radius * 0.95,
          a = side * 0.6;
        for (let y = -radius; y <= radius; y++)
          for (let x = -radius; x <= radius; x++) {
            const u = (x * Math.cos(a) + y * Math.sin(a)) / (radius * 0.95),
              v = (-x * Math.sin(a) + y * Math.cos(a)) / (radius * 0.42);
            if (u * u + v * v <= 1) put(Math.round(cx + x), Math.round(cy + y), Math.abs(v) < 0.18 ? 7 : v < 0 ? 5 : 6);
          }
      }
    // the dome itself, shaded from the light at the top left to the shadow underneath
    for (let y = -radius; y <= radius; y++)
      for (let x = -radius; x <= radius; x++) {
        const d = Math.hypot(x, y) / radius;
        if (d > 1 + (r() - 0.5) * 0.12) continue;
        const shade = (-x - y) / (radius * 2.4) + 0.42 - d * 0.18 + (r() - 0.5) * 0.25;
        put(x, y, Math.max(0, Math.min(2, Math.floor(shade * 3))));
      }
    const pts = [];
    for (let y = -radius; y <= radius; y += 2.2)
      for (let x = -radius; x <= radius; x += 2.2) {
        const px = x + (r() - 0.5) * 1.2 + (Math.round(y / 2.2) % 2 ? 1.1 : 0),
          py = y + (r() - 0.5) * 1.2;
        if (px * px + py * py <= (radius - 0.6) ** 2) pts.push([px, py]);
      }
    // lower florets first, so the upper ones lie over them like on a real head
    pts.sort((a, b) => b[1] - a[1]);
    for (const [px, py] of pts) {
      const x = Math.round(px),
        y = Math.round(py);
      const light = (-px - py) / (radius * 2) + 0.5 + (r() - 0.5) * 0.5;
      const tone = Math.max(0, Math.min(3, Math.floor(light * 4)));
      for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) put(x + dx, y + dy, tone);
      put(x, y, r() < 0.7 ? 4 : Math.min(3, tone + 1));
    }
    return trim([...cells.values()]);
  }

  // Ornamental bands in the old sampler manner: diamonds, little crosses, a running wave.
  function band(length, kind = 0) {
    const tiles = [
      ['...1...', '..121..', '.12321.', '1232321', '.12321.', '..121..', '...1...'],
      ['1.....1', '.1...1.', '..1.1..', '...2...', '..1.1..', '.1...1.', '1.....1'],
      ['..11...', '.1..1..', '1....1.', '......1', '.......', '.......', '.......'],
    ][kind];
    const lines = tiles.map(() => '');
    const n = Math.max(1, Math.round(length / tiles[0].length));
    for (let i = 0; i < n; i++) tiles.forEach((t, y) => (lines[y] += t));
    return pattern(lines);
  }

  // Swap the plain digits of a timer for stitched ones.
  function digits(el, { rows = 22, cell = 3, colors = ['#7a1f33'], font } = {}) {
    const canvas = document.createElement('canvas');
    canvas.className = 'stitched fluid';
    canvas.setAttribute('aria-hidden', 'true');
    el.after(canvas);
    el.classList.add('sr-digits');
    let last = '';
    const draw = () => {
      const t = el.textContent.trim();
      if (t === last) return;
      const first = !last;
      last = t;
      const grids = [...t].map((ch) => text(ch, { rows, font, bold: 0.7 }));
      // fixed width per digit, so the row does not jump
      const wide = Math.max(...[...'0123456789'].map((ch) => text(ch, { rows, font, bold: 0.7 }).w));
      for (const g of grids) {
        const shift = Math.floor((wide - g.w) / 2);
        for (const s of g.cells) s.x += shift;
        g.w = wide;
      }
      // the first time the numbers are sewn; after that they change at once, without a blank moment
      const job = sew(canvas, row(grids, 2), { cell, colors, order: 'rows', duration: first ? 1.4 : 0, seed: 3 });
      job.begin();
    };
    draw();
    new MutationObserver(draw).observe(el, { childList: true, characterData: true, subtree: true });
  }

  return { text, pattern, row, column, sew, digits, mix, heart, hydrangea, band };
})();
