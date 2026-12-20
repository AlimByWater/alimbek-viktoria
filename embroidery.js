(() => {
  if (atelier.artwork) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const sky = document.querySelector('.sky');
  let seed = 127;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const ease = (x) => x * x * (3 - 2 * x);
  const mix = (a, b, f) => a + (b - a) * f;
  const tau = Math.PI * 2;
  function cubic(a, b, c, d, t) {
    return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  }
  function constellation(name, points, lines) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'stars ' + name);
    svg.setAttribute('viewBox', '0 0 146 100');
    svg.innerHTML =
      lines
        .map(
          (indices) =>
            '<path d="M' + indices.map((i) => points[i].slice(0, 2).join(' ')).join(' L') + '"/>',
        )
        .join('') +
      points
        .map(
          ([x, y, r = 1.35]) =>
            '<circle class="' +
            (r > 2 ? 'bright' : '') +
            '" cx="' +
            x +
            '" cy="' +
            y +
            '" r="' +
            r +
            '"/>',
        )
        .join('');
    sky.append(svg);
  }
  constellation(
    'pisces',
    [
      [6, 89, 2.4],
      [20, 65],
      [27, 52],
      [42, 37],
      [47, 23],
      [46, 10, 2.1],
      [57, 8],
      [60, 22],
      [55, 29],
      [30, 82],
      [53, 77],
      [76, 69, 2],
      [96, 67],
      [110, 62],
      [116, 53],
      [128, 51],
      [139, 58, 2.3],
      [134, 69],
      [124, 73],
      [114, 69],
    ],
    [
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 4],
      [0, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 13],
    ],
  );
  constellation(
    'leo',
    [
      [4, 80, 2.5],
      [35, 43, 1.9],
      [50, 68],
      [89, 42, 2.6],
      [104, 65, 2.75],
      [85, 27],
      [95, 10, 1.9],
      [117, 8],
      [131, 19, 1.7],
      [127, 31],
    ],
    [
      [0, 1, 2, 0],
      [1, 3, 4, 2],
      [3, 5, 6, 7, 8, 9],
    ],
  );
  for (let i = 0; i < 95; i++) {
    const x = random(),
      y = 0.1 + random() * 0.72;
    if ((x > 0.21 && x < 0.79) || y < 0.31) continue;
    const star = document.createElement('i');
    const size = i % 5 ? 1 + random() * 2 : 7 + random() * 7;
    if (size < 5) star.className = 'tiny';
    star.style.cssText =
      'left:' + x * 100 + '%;top:' + y * 100 + '%;--s:' + size + 'px;--o:' + (0.29 + random() * 0.52);
    sky.append(star);
  }

  // One clock for visible canvases. Going off screen freezes the local clock.
  const active = new Map(),
    visible = new Set();
  let frame = 0;
  function wake() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(run);
  }
  function run(now) {
    frame = 0;
    for (const [node, task] of active) {
      if (!visible.has(node) && !reduced.matches) continue;
      if (atelier.hold && node.closest('#cover') && !reduced.matches) {
        task.last = 0;
        continue;
      }
      if (task.last) task.elapsed += Math.min(65, now - task.last);
      task.last = now;
      const done = reduced.matches || task.elapsed >= task.duration;
      task.draw(done ? task.duration : task.elapsed, done);
      if (done) {
        active.delete(node);
        if (node.dataset.art !== 'poppy') {
          observer.unobserve(node);
          visible.delete(node);
        }
        if (!active.size)
          for (const id of ['reed', 'swans', 'fruit', 'eclipse', 'ridge', 'bird']) patterns.delete(id);
      } else wake();
    }
  }
  function animate(node, duration, draw) {
    active.set(node, { duration, draw, elapsed: 0, last: 0 });
    wake();
  }
  document.addEventListener('visibilitychange', () => {
    for (const task of active.values()) task.last = 0;
    if (!document.hidden) wake();
  });
  reduced.addEventListener('change', wake);
  document.addEventListener('unroll', wake);

  // The tool moves independently of the finished stitches. Only this small window is cleared.
  function needle(node, w, h) {
    const canvas = document.createElement('canvas');
    const large = node.dataset.art === 'poppy',
      east = node.dataset.art === 'east';
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const size = large ? 164 : 138;
    canvas.className = 'stitch-tool';
    canvas.width = canvas.height = Math.round(size * 2 * ratio);
    canvas.style.width = canvas.style.height = size * 2 + 'px';
    canvas.style.margin = -size + 'px';
    const c = canvas.getContext('2d');
    c.scale(ratio, ratio);
    c.translate(size, size);
    const parent = node.parentElement;
    parent.append(canvas);
    let sx, sy, ox, oy;
    const measure = () => {
      sx = node.offsetWidth / w;
      sy = node.offsetHeight / h;
      ox = node.offsetLeft;
      oy = node.offsetTop;
    };
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(parent);
    resize.observe(node);
    const metal = c.createLinearGradient(0, -1.7, 0, 1.7);
    ['#414a54', '#dae7f8', '#fffef3', '#989fa8', '#45424a'].forEach((v, i) =>
      metal.addColorStop(i / 4, v),
    );
    function paint(x, y, color, time, phase, opacity = 1) {
      const X = ox + x * sx,
        Y = oy + y * sy;
      canvas.style.transform = 'translate3d(' + X + 'px,' + Y + 'px,0)';
      c.clearRect(-size, -size, size * 2, size * 2);
      c.globalAlpha = clamp(opacity);
      const travel = large ? 1 : 0.05 + 0.95 * ease(clamp(Math.sin(phase * Math.PI) * 1.32));
      c.globalAlpha *= clamp(travel * 3);
      const lift = Math.sin(phase * Math.PI);
      const length = (large ? 105 : 88) * (1 - 0.05 * (1 - lift));
      const overText = !large && sy < 2.1 ? clamp((155 - y) / 50) : 0;
      const angle =
        (large || east ? Math.PI : 0) +
        (large || east ? 1 : -1) *
          (0.46 + 0.135 * Math.sin(time * 0.002) + 0.055 * lift - 1.42 * overText);
      if (!large) {
        c.save();
        c.rotate(angle);
        const hole = c.createRadialGradient(0, 0, 0, 0, 0, 5);
        hole.addColorStop(0, '#080311');
        hole.addColorStop(0.31, '#130614b5');
        hole.addColorStop(1, '#0d071200');
        c.fillStyle = hole;
        c.fillRect(-6, -6, 12, 12);
        c.scale(travel, 1);
        c.rotate(-angle);
      }
      const ex = (length - 5) * Math.cos(angle),
        ey = (length - 5) * Math.sin(angle);
      const dir = large || east ? -1 : 1;
      const drop = (large ? 32 : 21) + 8 * lift + 8 * Math.cos(time * 0.003);
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(0.3, 0.3);
      c.bezierCurveTo(ex * 0.29, drop, ex * 0.91, ey + drop, ex, ey);
      c.bezierCurveTo(
        ex + dir * 13,
        ey - 23,
        ex + dir * 35,
        ey - 3,
        ex + dir * 53,
        ey + 4 + drop * 0.28,
      );
      const under = c.createLinearGradient(0, 0, ex + dir * 53, 0);
      under.addColorStop(0, large ? '#4d1f2328' : '#060c2199');
      under.addColorStop(1, '#060c2100');
      c.strokeStyle = under;
      c.lineWidth = 2.65;
      c.stroke();
      const thread = c.createLinearGradient(0, 0, ex + dir * 53, 0);
      thread.addColorStop(0, color);
      thread.addColorStop(0.63, color);
      thread.addColorStop(0.98, color + '00');
      c.strokeStyle = thread;
      c.lineWidth = 1.55;
      c.stroke();
      c.save();
      c.rotate(angle);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(length - 9, -1.65);
      c.quadraticCurveTo(length + 1, -2.5, length, 0.1);
      c.quadraticCurveTo(length + 1, 2.5, length - 9, 1.65);
      c.closePath();
      c.shadowColor = '#08081977';
      c.shadowBlur = 3;
      c.shadowOffsetY = 1.5 + lift * 2;
      c.fillStyle = metal;
      c.fill();
      c.shadowColor = 'transparent';
      c.lineWidth = 0.85;
      c.strokeStyle = '#fffef4';
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(length - 11, -0.18);
      c.stroke();
      c.beginPath();
      c.ellipse(length - 5, 0, 3.8, 0.85, 0, 0, tau);
      c.fillStyle = '#414050';
      c.fill();
      c.strokeStyle = color;
      c.lineWidth = 1.45;
      c.beginPath();
      c.moveTo(length - 5, 0);
      c.lineTo(length - 5, dir * 2.7);
      c.stroke();
      c.restore();
      c.beginPath();
      c.arc(0, 0, 1.45, 0, tau);
      c.fillStyle = color;
      c.fill();
      if (lift > 0.7) {
        c.globalAlpha *= (lift - 0.7) * 2;
        const shine = 2.2 + 1.6 * lift;
        c.fillStyle = '#fff8e4';
        c.translate(ex * 0.69, ey * 0.69);
        c.beginPath();
        c.moveTo(0, -shine);
        c.lineTo(1, 0);
        c.lineTo(shine * 0.8, 0);
        c.lineTo(0, 1);
        c.lineTo(0, shine);
        c.lineTo(-1, 0);
        c.lineTo(-shine * 0.8, 0);
        c.lineTo(0, -1);
        c.fill();
        c.translate(-ex * 0.69, -ey * 0.69);
      }
      if (!large) c.restore();
    }
    return {
      paint,
      remove() {
        resize.disconnect();
        canvas.remove();
      },
    };
  }
  const patterns = new Map();
  async function pixels(key) {
    const img = new Image();
    img.src = 'data:image/png;base64,' + charts[key];
    await img.decode();
    const map = document.createElement('canvas');
    const w = (map.width = img.width),
      h = (map.height = img.height);
    const c = map.getContext('2d', { willReadFrequently: true });
    c.drawImage(img, 0, 0);
    return { w, h, data: c.getImageData(0, 0, w, h).data };
  }
  async function prepare(key) {
    const garden = key === 'east' || key === 'west';
    const [{ w, h, data }, map] = await Promise.all([pixels(key), garden ? pixels(key + '-map') : null]);
    const colors = new Map(),
      stitches = [],
      groups = new Map();
    const scale = key === 'bird' ? 6 : innerWidth < 700 ? 4 : 6;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 120) continue;
      const color = atelier.tint(data, i, key);
      if (!colors.has(color)) colors.set(color, colors.size);
      const x = (i / 4) % w,
        y = Math.floor(i / 4 / w);
      const id = map?.data[i];
      const s = scale * colors.get(color);
      if (id) {
        if (!groups.has(id)) groups.set(id, { x: 0, y: 0, r: 0, b: 0, cells: [] });
        const group = groups.get(id);
        group.cells.push({ x, y, s });
        group.x += x;
        group.y += y;
        group.r += data[i];
        group.b += data[i + 2];
        continue;
      }
      let t = (1 - y / h) * 0.72 + (key === 'east' ? 1 - x / w : x / w) * 0.19 + random() * 0.09;
      if (key === 'ridge') t = (1 - y / h) * 0.47 + Math.abs(x / w - 0.5) * 0.8 + random() * 0.11;
      if (key === 'fruit')
        t = 0.55 * Math.hypot((x - 111) / 111, (y - 90) / 100) + (0.19 * y) / h + random() * 0.08;
      if (key === 'eclipse')
        t =
          (0.7 * Math.hypot(x - 138, y - 138)) / 138 +
          0.16 * ((Math.atan2(y - 138, x - 138) + Math.PI) / tau) +
          random() * 0.04;
      if (key === 'swans') t = 0.32 * (Math.abs(x - 150) / 150) + (0.55 * y) / h + random() * 0.075;
      if (key === 'bird') t = (1 - x / w) * 0.71 + (y / h) * 0.21 + random() * 0.08;
      stitches.push({ x: x * scale, y: y * scale, s, t });
    }
    stitches.sort((a, b) => a.t - b.t);
    for (const group of groups.values()) {
      const { cells, r, b } = group;
      group.x /= cells.length;
      group.y /= cells.length;
      group.color = r > b * 1.35 ? '#e05375' : b > r * 1.19 ? '#8fbdff' : '#ffe6ad';
      // Concentric runs of crosses, working around the corolla then into its centre.
      const radius = Math.sqrt(cells.length / Math.PI);
      const turns = Math.max(1, radius / (radius > 11 ? 5 : 3.3));
      for (const cell of cells) {
        const dx = cell.x - group.x,
          dy = cell.y - group.y;
        const angle = (Math.atan2(dy, dx) / tau + 1.25) % 1;
        const distance = Math.hypot(dx, dy * 1.09) / radius;
        const ring = Math.max(0, Math.round((1 - distance) * turns - angle));
        cell.order = ring + angle;
        cell.edge = distance > 0.9;
      }
      cells.sort((a, b) => a.order - b.order);
    }
    const atlas = document.createElement('canvas');
    atlas.width = colors.size * scale;
    atlas.height = scale * 2;
    const c = atlas.getContext('2d');
    for (const [color, id] of colors) {
      const col = [color >> 16, (color >> 8) & 255, color & 255];
      const shade = (k) => 'rgb(' + col.map((v) => Math.round(v * k)).join(',') + ')';
      c.save();
      c.translate(scale * id, 0);
      for (let j = 0; j < 2; j++) {
        if (j) c.translate(0, scale);
        c.save();
        c.beginPath();
        c.rect(0, 0, scale, scale);
        c.clip();
        if (j && ['fruit', 'swans', 'eclipse', 'bird', 'ridge'].includes(key)) {
          c.globalAlpha = 0.7;
          c.fillStyle = shade(0.9);
          c.fillRect(0, 0, scale, scale);
          c.globalAlpha = 1;
        }
        for (let side = 0; side <= j; side++) {
          c.save();
          if (side) {
            c.translate(scale, 0);
            c.scale(-1, 1);
          }
          const m = scale / 2,
            d = scale * 0.16;
          const g = c.createLinearGradient(m - d, m + d, m + d, m - d);
          g.addColorStop(0, shade(0.51));
          g.addColorStop(0.37, shade(1.05));
          g.addColorStop(0.69, shade(1.32));
          g.addColorStop(1, shade(0.73));
          c.lineWidth = scale * 0.48;
          c.strokeStyle = g;
          c.beginPath();
          c.moveTo(0.4, 0.4);
          c.lineTo(scale - 0.4, scale - 0.4);
          c.stroke();
          c.restore();
        }
        c.restore();
      }
      c.restore();
    }
    return { w, h, stitches, atlas, scale, groups: [...groups.values()] };
  }

  function orderFlowers(node, groups, w) {
    const rect = node.getBoundingClientRect();
    const start = Math.max(0, (-rect.left * w) / rect.width);
    const end = Math.min(w, ((innerWidth - rect.left) * w) / rect.width);
    const waiting = [],
      hidden = [];
    for (const group of groups) {
      const inFrame = group.cells.some((c) => c.x >= start - 1 && c.x <= end + 1);
      (inFrame && group.cells.length >= 4 ? waiting : hidden).push(group);
    }
    let x = node.dataset.art === 'east' ? 76 : 73,
      y = 190,
      time = 650;
    const queue = [];
    while (waiting.length) {
      let best = 0,
        score = Infinity;
      for (let j = 0; j < waiting.length; j++) {
        const next = waiting[j];
        const d = Math.hypot(next.x - x, next.y - y) - 0.17 * Math.sqrt(next.cells.length);
        if (d < score) {
          score = d;
          best = j;
        }
      }
      const [group] = waiting.splice(best, 1);
      const { cells } = group;
      const gap = Math.min(510, 26 + Math.hypot(group.x - x, group.y - y) * 4.5);
      const duration = 42 + cells.length * 1.46 + Math.sqrt(cells.length) * 3;
      const begin = time + gap;
      time = begin + duration;
      const path = [];
      // Sample short sections on the spiral to soften changes of direction at cell boundaries.
      const stride = Math.max(2, Math.round((cells.length * 40) / duration));
      for (let k = 0; k < cells.length; k += stride) {
        let px = 0,
          py = 0;
        const count = Math.min(stride, cells.length - k);
        for (let i = 0; i < count; i++) {
          px += cells[k + i].x;
          py += cells[k + i].y;
        }
        path.push([px / count + 0.5, py / count + 0.5]);
      }
      // Filter the route, not the frame rate, to avoid jitter on the small blue florets.
      const route = path.map((pt, i) => {
        const before = path[i - 1] || pt,
          after = path[i + 1] || pt;
        return pt.map((v, k) => (before[k] + 2 * v + after[k]) / 4);
      });
      queue.push({ begin, end: time, duration, path: route, group });
      x = group.x;
      y = group.y;
    }
    return { queue, hidden, duration: time + 360 };
  }
  function gardenTool(node, chart, ctx) {
    const { w, h, scale, groups, atlas } = chart;
    if (reduced.matches) {
      for (const group of groups)
        for (const { x, y, s } of group.cells)
          ctx.drawImage(atlas, s, scale, scale, scale, x * scale, y * scale, scale, scale);
      return null;
    }
    const { queue, hidden, duration } = orderFlowers(node, groups, w);
    // the reply page is sewn with no needle, like its beadwork
    const tool = node.closest('#rsvp') ? null : needle(node, w, h);
    function cross(cell, full) {
      const { s, x, y } = cell;
      ctx.drawImage(atlas, s, full ? scale : 0, scale, scale, x * scale, y * scale, scale, scale);
    }
    for (const part of hidden) for (const cell of part.cells) cross(cell, true);
    ctx.save();
    for (const { group } of queue) {
      ctx.fillStyle = group.color;
      for (const cell of group.cells) {
        ctx.globalAlpha = cell.edge && (cell.x + cell.y) % 3 === 0 ? 0.58 : 0.14;
        ctx.fillRect(cell.x * scale, cell.y * scale, scale * 0.86, scale * 0.86);
      }
    }
    ctx.restore();
    let index = 0,
      first = 0,
      second = 0;
    function draw(ms, done) {
      while (index < queue.length) {
        const { begin, end, duration, group, path } = queue[index];
        const { cells, color } = group;
        const t = clamp((ms - begin) / duration);
        const upto = Math.floor(cells.length * t);
        const complete = Math.max(0, Math.floor(cells.length * (t - 0.018)));
        while (first < upto) {
          if (first >= complete) cross(cells[first], false);
          first++;
        }
        while (second < (ms >= end ? cells.length : complete)) cross(cells[second++], true);
        if (ms >= end) {
          index++;
          first = second = 0;
          continue;
        }
        if (!tool) break;
        const alpha = clamp((ms - 310) / 350);
        let x, y;
        if (ms < begin) {
          const prev = queue[index - 1],
            from = prev?.path.at(-1) || [path[0][0], h + 32];
          const gap = prev?.end ?? 300;
          const f = ease(clamp((ms - gap) / (begin - gap)));
          x = mix(from[0], path[0][0], f);
          y = mix(from[1], path[0][1], f) - Math.sin(f * Math.PI) * Math.min(10, (begin - gap) / 25);
        } else {
          const pos = t * (path.length - 1),
            k = Math.floor(pos),
            f = pos - k;
          const a = path[k],
            b = path[k + 1] || a;
          const pre = path[k - 1] || a,
            post = path[k + 2] || b;
          x = cubic(pre[0], a[0], b[0], post[0], f);
          y = cubic(pre[1], a[1], b[1], post[1], f);
        }
        tool.paint(x, y, color, ms, (ms % 650) / 650, alpha);
        return;
      }
      if (done) tool?.remove();
      else if (queue.length) {
        const last = queue.at(-1),
          [x, y] = last.path.at(-1);
        const p = clamp((ms - last.end) / 360);
        tool?.paint(x, y - 17 * p, last.group.color, ms, 0.4, 1 - ease(p));
      }
    }
    return { draw, duration };
  }

  async function embroider(node) {
    if (active.has(node)) return;
    const key = node.dataset.art;
    if (key === 'poppy') return sewPoppy(node);
    if (!patterns.has(key)) patterns.set(key, prepare(key));
    const chart = await patterns.get(key);
    const { w, h, stitches, atlas, scale } = chart;
    node.width = w * scale;
    node.height = h * scale;
    const g = node.getContext('2d', { willReadFrequently: key === 'bird' });
    const bed = chart.groups.length ? gardenTool(node, chart, g) : null;
    const motif = ['fruit', 'eclipse', 'swans'].includes(key);
    const shuttle = motif && !reduced.matches ? needle(node, w, h) : null;
    const delay = key === 'bird' ? 0 : 100;
    const duration =
      { bird: 1700, ridge: 2360, fruit: 5100, eclipse: 5350, swans: 4900, reed: 3850 }[key] || 2250;
    let first = 0,
      second = 0;
    animate(node, bed?.duration ?? duration * 1.1 + delay, (ms, done) => {
      const progress = done ? 2 : (ms - delay) / duration;
      const len = stitches.length;
      while (first < len && stitches[first].t <= progress) {
        const { x, y, s, t } = stitches[first++];
        if (t > progress - 0.055) g.drawImage(atlas, s, 0, scale, scale, x, y, scale, scale);
      }
      while (second < first && stitches[second].t <= progress - 0.055) {
        const { x, y, s } = stitches[second++];
        g.drawImage(atlas, s, scale, scale, scale, x, y, scale, scale);
      }
      bed?.draw(ms, done);
      if (shuttle) {
        const p = clamp(progress);
        let x, y, color;
        if (key === 'eclipse') {
          const radius = Math.min(131, Math.max(0, (p - 0.08) * 196));
          const theta = p * tau * 2.7;
          x = 138 + radius * Math.cos(theta);
          y = 138 + radius * Math.sin(theta);
          color = '#ffda8b';
        } else if (key === 'fruit') {
          const theta = p * tau * 2.75;
          const radius = Math.max(0, (p - 0.11) * 174);
          x = 111 + radius * Math.cos(theta);
          y = 90 + 0.77 * radius * Math.sin(theta);
          color = radius < 56 ? '#ae1f40' : '#527ab4';
        } else {
          x = 150 + Math.sin(p * 15) * Math.min(126, p * 270);
          y = Math.max(21, ((p - (0.32 * Math.abs(x - 150)) / 150 - 0.04) * h) / 0.55);
          color = '#e5efff';
        }
        shuttle.paint(x, y, color, ms, (ms % 735) / 735, clamp((0.81 - p) * 7) * clamp((p - 0.06) * 6));
        if (done) shuttle.remove();
      }
      if (done) {
        if (key === 'bird' && node.clientWidth * devicePixelRatio < w * 4) {
          // Average each 2x2 group of yarn pixels before scaling the small birds.
          const src = g.getImageData(0, 0, node.width, node.height);
          const dest = g.createImageData(node.width / 2, node.height / 2);
          const raw = src.data,
            out = dest.data,
            row = src.width * 4;
          for (let y = 0, d = 0; y < dest.height; y++) {
            for (let x = 0; x < dest.width; x++) {
              const i = y * 2 * row + x * 8;
              const alpha = raw[i + 3] + raw[i + 7] + raw[i + row + 3] + raw[i + row + 7];
              if (alpha) {
                for (let k = 0; k < 3; k++) {
                  const j = i + k;
                  out[d + k] =
                    (raw[j] * raw[i + 3] +
                      raw[j + 4] * raw[i + 7] +
                      raw[j + row] * raw[i + row + 3] +
                      raw[j + row + 4] * raw[i + row + 7]) /
                    alpha;
                }
                out[d + 3] = alpha / 4;
              }
              d += 4;
            }
          }
          node.width = dest.width;
          node.height = dest.height;
          g.putImageData(dest, 0, 0);
        }
      }
    });
  }
  // Satin stitches radiate from each petal's throat. The needle and the thread
  // sample the same ordered punctures, independently of the refresh rate.
  function sewPoppy(node) {
    const W = 300,
      H = 264,
      dpr = Math.max(2, Math.min(3, devicePixelRatio));
    node.width = W * dpr;
    node.height = H * dpr;
    const c = node.getContext('2d');
    c.scale(dpr, dpr);
    const tool = reduced.matches ? null : needle(node, W, H);
    const plan = [];
    let clock = 350;
    const red = '#ba2035',
      green = '#496b43',
      gold = '#ce8e30';
    const guide = document.createElement('canvas');
    guide.width = node.width;
    guide.height = node.height;
    guide.className = 'outline';
    node.before(guide);
    const ink = guide.getContext('2d');
    ink.scale(dpr, dpr);
    ink.setLineDash([2.6, 3.8]);
    ink.lineWidth = 1.1;
    ink.lineCap = 'round';
    function line(ctx, points, color, width) {
      ctx.beginPath();
      ctx.moveTo(...points[0]);
      for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i]);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }
    function batch(rows, color, speed, pause) {
      clock += pause;
      for (const row of rows) {
        plan.push({ ...row, color, at: clock });
        clock += speed;
      }
    }
    const stalk = [];
    for (let i = 0; i <= 26; i++) {
      const u = i / 26;
      stalk.push([106 + 59 * u - 24 * Math.sin(u * Math.PI), 254 - 152 * u]);
    }
    line(ink, stalk, green, 1);
    batch(
      stalk.slice(1).map((tip, i) => ({
        tip,
        draw() {
          line(c, [stalk[i], tip], '#304535', 4);
          line(
            c,
            [
              [stalk[i][0] - 1, stalk[i][1]],
              [tip[0] - 1, tip[1]],
            ],
            '#9da367',
            1.2,
          );
        },
      })),
      green,
      36,
      100,
    );
    function blade(x, y, angle, length, breadth, isPetal, count, shade) {
      const dx = Math.cos(angle),
        dy = Math.sin(angle);
      const point = (u, v) => [x + dx * u - dy * v, y + dy * u + dx * v];
      const list = [],
        edge = [];
      for (let i = 0; i <= count; i++) {
        const f = i / count,
          s = f * 2 - 1;
        const rad = Math.pow(Math.max(0.00001, Math.sin(f * Math.PI)), 0.58);
        let start, end;
        if (isPetal) {
          const tipLength =
            length *
            (1 -
              0.38 * Math.pow(Math.abs(s), 2.6) +
              0.02 * Math.sin(f * 13 + angle) +
              0.024 * Math.cos(21 * f) +
              0.029 * Math.sin(i * 2.7) +
              0.018 * Math.cos(31 * f));
          start = point(3 + random() * 5, s * 6);
          end = point(tipLength, breadth * s * (1 - 0.19 * Math.abs(s) ** 4));
        } else {
          start = point(f * length, Math.sin(f * Math.PI) * 6);
          end = point(f * length + rad * 12, rad * breadth + Math.sin(f * Math.PI) * 6);
        }
        edge.push(end);
        const sheen = 0.65 + random() * 0.45;
        const tip = end;
        list.push({
          tip,
          draw() {
            const g = c.createLinearGradient(...start, ...end);
            if (isPetal) {
              g.addColorStop(0, '#47162c');
              g.addColorStop(0.24, '#7b102b');
              g.addColorStop(0.51 + 0.14 * Math.sin(6 * f + angle), shade);
              g.addColorStop(0.88, Math.abs(s) > 0.78 ? '#99102d' : '#ed3542');
              g.addColorStop(1, '#ff7461');
            } else {
              g.addColorStop(0, '#2c4735');
              g.addColorStop(0.55, breadth < 0 ? '#687c41' : '#46613e');
              g.addColorStop(1, '#96a266');
            }
            c.globalAlpha = 1;
            line(c, [start, end], g, isPetal ? 4.8 : 3.85);
            c.globalAlpha = 0.35 * (1.17 - sheen) * 3;
            line(c, [start, end], isPetal ? '#5c0c2a' : '#17351e', 1.15);
            c.globalAlpha = 0.17 + random() * 0.23;
            line(
              c,
              [
                [start[0] - dy * 0.7, start[1] + dx * 0.7],
                [end[0] - dy * 0.7, end[1] + dx * 0.7],
              ],
              isPetal ? '#ffb598' : '#f0ebae',
              0.65,
            );
            c.globalAlpha = 1;
          },
        });
      }
      line(ink, [[x, y], ...edge, isPetal ? [x, y] : point(length, 0)], isPetal ? red : green, 1);
      batch(list, isPetal ? red : green, isPetal ? 42 : 25, isPetal ? 280 : 170);
    }
    for (const [x, y, a, l, b] of [
      [105, 232, -2.46, 92, 16],
      [101, 214, -0.25, 122, 20],
    ]) {
      blade(x, y, a, l, b, false, 32);
      blade(x, y, a, l, -b, false, 32);
    }
    const cx = 165,
      cy = 102;
    for (const [a, l, w, shade] of [
      [-1.66, 88, 49, '#b51331'],
      [-0.37, 90, 45, '#d32139'],
      [0.82, 78, 43, '#a81235'],
      [2.05, 76, 45, '#d22238'],
      [3.43, 91, 46, '#c31931'],
    ]) {
      blade(cx, cy, a, l, w, true, 46, shade);
    }
    const heart = [];
    for (let i = 0; i < 42; i++) {
      const t = (i / 42) * tau;
      const r = 19 + Math.sin(5 * t) * 3 + 2 * random();
      const tip = [cx + Math.cos(t) * r, cy + Math.sin(t) * r * 0.9];
      heart.push({
        tip,
        draw() {
          line(c, [[cx, cy], tip], '#411525', 1.7);
          c.beginPath();
          c.arc(...tip, 1.4 + random(), 0, tau);
          c.fillStyle = i % 3 ? '#392037' : '#edaa45';
          c.fill();
          c.beginPath();
          c.arc(tip[0] - 0.4, tip[1] - 0.7, 0.7, 0, tau);
          c.fillStyle = '#ffdc8a';
          c.fill();
        },
      });
    }
    for (let i = 0; i < 38; i++) {
      const t = i * 0.55,
        r = Math.sqrt(38 - i) * 1.87;
      const tip = [cx + r * Math.cos(t), cy + r * Math.sin(t)];
      heart.push({
        tip,
        draw() {
          c.beginPath();
          c.arc(...tip, 2.4, 0, tau);
          c.fillStyle = '#875122';
          c.fill();
          c.beginPath();
          c.arc(tip[0] - 0.4, tip[1] - 0.6, 1.65, 0, tau);
          c.fillStyle = i % 3 ? '#f2bd52' : '#ffe19b';
          c.fill();
        },
      });
    }
    batch(heart, gold, 23, 260);
    let next = 0;
    c.lineCap = 'round';
    animate(node, clock + 650, (ms, done) => {
      while (next < plan.length && plan[next].at <= ms) plan[next++].draw();
      if (done) {
        tool?.remove();
        guide.remove();
        return;
      }
      const prev = plan[next - 1] || { tip: [11, 247], at: 0 };
      const current = plan[next] || { tip: [cx - 67, cy - 73], at: clock + 650, color: gold };
      const f = clamp((ms - prev.at) / (current.at - prev.at));
      const travel = current.at - prev.at > 120;
      const u = travel ? ease(f) : f;
      const pre = plan[next - 2] || prev,
        post = plan[next + 1] || current;
      const smooth = (k) =>
        cubic(
          prev.at - pre.at > 110 ? prev.tip[k] : pre.tip[k],
          prev.tip[k],
          current.tip[k],
          post.at - current.at > 110 ? current.tip[k] : post.tip[k],
          u,
        );
      const x = travel ? mix(prev.tip[0], current.tip[0], u) : smooth(0);
      const y = travel ? mix(prev.tip[1], current.tip[1], u) - 13 * Math.sin(f * Math.PI) : smooth(1);
      const alpha = clamp(ms / 350) * clamp((clock + 570 - ms) / 450);
      guide.style.opacity = 0.56 * clamp((clock - 1700 - ms) / 1300);
      tool?.paint(x, y, current.color, ms, (ms % 230) / 230, alpha);
    });
  }

  const started = new WeakSet();
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { target: node, isIntersecting, intersectionRatio } of entries) {
        if (!isIntersecting || intersectionRatio < 0.055) {
          visible.delete(node);
          continue;
        }
        visible.add(node);
        if (node.classList.contains('sampler')) {
          node.classList.add('sewn');
          observer.unobserve(node);
          continue;
        }
        if (!started.has(node)) {
          if (node.dataset.art === 'poppy' && intersectionRatio < 0.42 && !reduced.matches) continue;
          started.add(node);
          embroider(node);
        } else if (active.has(node)) {
          active.get(node).last = 0;
          wake();
        }
      }
    },
    { threshold: [0, 0.055, 0.42] },
  );
  document.querySelectorAll('canvas[data-art],.sampler').forEach((node) => observer.observe(node));
  const cover = document.querySelector('#cover');
  cover.addEventListener(
    'pointerdown',
    (event) => {
      if (reduced.matches || atelier.busy || event.target.closest('button,a')) return;
      const rect = cover.getBoundingClientRect();
      const x = event.clientX,
        y = event.clientY - rect.top;
      for (const node of cover.querySelectorAll(
        '.picture canvas[data-art],.gardens canvas[data-art],.pair canvas[data-art]',
      )) {
        const box = node.getBoundingClientRect();
        if (
          event.clientX >= box.left &&
          event.clientX <= box.right &&
          event.clientY >= box.top &&
          event.clientY <= box.bottom
        )
          return;
      }
      const heart = document.createElement('img');
      heart.src = 'heart.svg';
      heart.alt = '';
      heart.className = 'touch-heart';
      heart.style.left = x + 'px';
      heart.style.top = y + 'px';
      cover.append(heart);
      heart.animate(
        [
          { opacity: 0, transform: 'scale(.4)' },
          { opacity: 1, transform: 'translateY(-13px)', offset: 0.28 },
          { opacity: 0, transform: 'translateY(-65px) rotate(10deg)' },
        ],
        { duration: 1200 },
      ).onfinish = () => heart.remove();
    },
    { passive: true },
  );
  document.querySelector('.poppy').addEventListener('click', () => {
    if (!reduced.matches) embroider(document.querySelector('.poppy canvas[data-art]'));
  });
  let lastX = -100,
    lastY = -100,
    lastAt = 0;
  cover.addEventListener(
    'pointermove',
    (event) => {
      if (reduced.matches || atelier.busy || event.target.closest('button,a')) return;
      if (performance.now() - lastAt < 32 || event.pointerType === 'touch') return;
      const x = event.clientX,
        y = event.clientY + scrollY;
      if (Math.hypot(x - lastX, y - lastY) < 11) return;
      lastAt = performance.now();
      lastX = x;
      lastY = y;
      const knot = document.createElement('span');
      knot.className = 'cross';
      knot.style.left = x + 'px';
      knot.style.top = y + 'px';
      cover.append(knot);
      knot.animate(
        [
          { opacity: 0, transform: 'scale(.4)' },
          { opacity: 1, transform: 'scale(1.15)', offset: 0.18 },
          { opacity: 0, transform: 'translateY(-8px)' },
        ],
        { duration: 880 },
      ).onfinish = () => knot.remove();
    },
    { passive: true },
  );
})();
