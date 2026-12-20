// Cross-stitch with beads: a small hoop in the letter and the garland, band and vines on the reply
// page. The crosses lay themselves in with no needle: the first leg, then the second, at the pace of
// a hand that starts slowly, finds its rhythm and slows to finish. Glass beads pop in on a little
// spring and keep shimmering.
const beadwork = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  let uid = 0;

  const C = {
    leafDark: '#4e7d47',
    leaf: '#64965b',
    leafLight: '#8fbd74',
    wine: '#a1324f',
    red: '#d0404f',
    pink: '#f0a0aa',
    blue: '#8cacea',
    blueLight: '#c8d8f7',
  };
  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    const f = (v) => Math.round(v * (1 - k));
    return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
  }

  // The pace of the work. u is how far along the pattern a stitch is (0..1); the result is when it
  // is laid (0..1). Slow at both ends, quick in the middle, with a small pulse like a sewing hand.
  function pace(u) {
    return u + (0.3 * Math.sin(2 * Math.PI * u)) / (2 * Math.PI) + (0.4 * Math.sin(12 * Math.PI * u)) / (12 * Math.PI);
  }

  // Turns a list of steps into an SVG. A step is a cross {x, y, color} or a bead {bead, x, y, kind};
  // `at` is its place in the sewing order in arbitrary units.
  function render(host, steps, cols, rows, cell, seconds) {
    const id = 'bw' + ++uid;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${cols * cell} ${rows * cell}`);
    svg.setAttribute('width', cols * cell);
    svg.setAttribute('height', rows * cell);
    svg.setAttribute('aria-hidden', 'true');
    const leg = cell * 0.7 * Math.SQRT2;
    svg.style.setProperty('--leg', leg.toFixed(2));
    svg.innerHTML =
      `<defs>` +
      `<radialGradient id="${id}g" cx="35%" cy="32%" r="75%"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="#cfe0ff"/><stop offset="1" stop-color="#4f6fb4"/></radialGradient>` +
      `<radialGradient id="${id}p" cx="35%" cy="32%" r="75%"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#f2ecf4"/><stop offset="1" stop-color="#a99cb8"/></radialGradient>` +
      `<radialGradient id="${id}r" cx="35%" cy="32%" r="75%"><stop offset="0" stop-color="#ffd6dc"/><stop offset=".4" stop-color="#d9475c"/><stop offset="1" stop-color="#6e1226"/></radialGradient>` +
      `</defs>`;
    const end = Math.max(1, ...steps.map((s) => s.at));
    const crosses = document.createElementNS(NS, 'g');
    crosses.setAttribute('class', 'crosses');
    const beads = document.createElementNS(NS, 'g');
    let d = '';
    let html = '';
    const lo = cell * 0.15,
      hi = cell * 0.85;
    let beadHtml = '';
    for (const s of steps) {
      const delay = (seconds * pace(s.at / end)).toFixed(3);
      const x = s.x * cell,
        y = s.y * cell;
      if (s.bead) {
        const r = cell * (s.size || 0.36);
        const fill = { glass: 'g', pearl: 'p', ruby: 'r' }[s.kind || 'glass'];
        const twinkle = (2.2 + ((s.x * 7.3 + s.y * 3.1) % 2.6)).toFixed(2);
        const flare = (5 + ((s.x * 2.9 + s.y * 5.7) % 6)).toFixed(2);
        const cx = x + cell / 2,
          cy = y + cell / 2;
        beadHtml +=
          `<g class="bead" style="--d:${delay}s;--t:${twinkle}s;--w:${flare}s" transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)})">` +
          `<g class="pop"><circle r="${r.toFixed(2)}" fill="url(#${id}${fill})"/>` +
          `<circle class="hi" cx="${(-r * 0.32).toFixed(2)}" cy="${(-r * 0.34).toFixed(2)}" r="${(r * 0.34).toFixed(2)}" fill="#fff"/>` +
          (s.flare
            ? `<path class="flare" d="M0 ${(-r * 3).toFixed(1)}V${(r * 3).toFixed(1)}M${(-r * 3).toFixed(1)} 0H${(r * 3).toFixed(1)}" stroke="#eef4ff" stroke-width=".7" stroke-linecap="round"/>`
            : '') +
          `</g></g>`;
        continue;
      }
      // first leg, slightly darker, then the crossing leg on top
      html +=
        `<path d="M${(x + lo).toFixed(1)} ${(y + hi).toFixed(1)}L${(x + hi).toFixed(1)} ${(y + lo).toFixed(1)}" stroke="${shade(s.color, 0.2)}" style="--d:${delay}s"/>` +
        `<path d="M${(x + lo).toFixed(1)} ${(y + lo).toFixed(1)}L${(x + hi).toFixed(1)} ${(y + hi).toFixed(1)}" stroke="${s.color}" style="--d:${(+delay + 0.13).toFixed(3)}s"/>`;
    }
    crosses.innerHTML = html;
    crosses.setAttribute('stroke-width', (cell * 0.3).toFixed(2));
    beads.innerHTML = beadHtml;
    svg.append(crosses, beads);
    host.querySelector(':scope > svg')?.remove();
    host.prepend(svg);
    return svg;
  }
  return { render, C, NS };
})();

// ---------- the hoop in the letter ----------
// A small wooden embroidery hoop hangs under the letter's title. In it a pomegranate is sewn open,
// its seeds are ruby beads, with a crown, two leaves and two forget-me-nots. A tap swings the hoop
// and sews it all again.
(() => {
  const host = document.querySelector('#letter .keepsake');
  if (!host) return;
  const { render, C, NS } = beadwork;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const N = 23;

  function pomegranate() {
    const steps = [];
    const cx = 11,
      cy = 12.6,
      R = 7.9;
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const dx = x - cx,
          dy = y - cy;
        const r = Math.hypot(dx, dy);
        if (r > R) continue;
        const turn = (Math.atan2(dx, -dy) / (2 * Math.PI) + 1) % 1;
        // the fruit is split open in front: pale pith round a cluster of seeds
        const open = (dx / 4.7) ** 2 + ((dy - 1) / 3.9) ** 2;
        if (open <= 1) {
          if (open > 0.6) steps.push({ x, y, color: '#f6d6c6', at: 60 + turn * 10 });
          else {
            steps.push({ x, y, color: '#5e1022', at: 70 + turn * 6 + open * 6 });
            if ((x + y) % 2 === 0)
              steps.push({ bead: true, x, y, kind: 'ruby', size: 0.62, flare: (x * 7 + y * 3) % 11 === 0, at: 84 + open * 16 + turn * 3 });
          }
          continue;
        }
        const color =
          r > R - 1.05
            ? '#8e2236'
            : dx + dy < -8.4 && r > 4
              ? '#f29aa3'
              : dx + dy < -6.2 && r > 4
                ? '#e46a76'
                : dx * 0.6 + dy > 5
                  ? '#a52c40'
                  : '#c63c4e';
        // the outline first, round the rim, then the fill inwards, the way a hand fills a shape
        steps.push({ x, y, color, at: 8 + turn * 34 + (R - r) * 4 });
      }
    // the crown, flaring into five points
    const crown = [
      [10, 5, '#8e2236'],
      [11, 5, '#8e2236'],
      [12, 5, '#8e2236'],
      [10, 4, '#9a2a3d'],
      [11, 4, '#9a2a3d'],
      [12, 4, '#9a2a3d'],
      [9, 3, '#b23a4c'],
      [10, 3, '#b23a4c'],
      [11, 3, '#b23a4c'],
      [12, 3, '#b23a4c'],
      [13, 3, '#b23a4c'],
      [9, 2, '#c84a5a'],
      [11, 2, '#c84a5a'],
      [13, 2, '#c84a5a'],
      [8, 1, '#d9707c'],
      [11, 1, '#d9707c'],
      [14, 1, '#d9707c'],
    ];
    for (const [x, y, color] of crown) steps.push({ x, y, color, at: 6 - y });
    // two leaves from under the crown
    const leaf = [
      [8, 5, C.leafDark],
      [7, 5, C.leaf],
      [7, 4, C.leaf],
      [6, 4, C.leaf],
      [6, 3, C.leafLight],
      [5, 4, C.leafLight],
      [5, 3, C.leafLight],
      [4, 2, C.leafLight],
    ];
    leaf.forEach(([x, y, color], i) => {
      steps.push({ x, y, color, at: 5 + i * 0.9 });
      steps.push({ x: N - 1 - x, y, color, at: 5.4 + i * 0.9 });
    });
    // forget-me-nots at the foot of the fruit
    for (const [x, side] of [
      [4, -1],
      [18, 1],
    ]) {
      const y = 19;
      steps.push({ x: x - side, y: y - 1, color: C.leaf, at: 50 });
      steps.push({ x: x - side, y: y + 1, color: C.leafDark, at: 50.5 });
      for (const [dx, dy] of [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ])
        steps.push({ x: x + dx, y: y + dy, color: C.blue, at: 51 + dx + dy * 0.5 });
      steps.push({ x, y, color: C.blueLight, at: 53 });
      steps.push({ bead: true, x, y, kind: 'pearl', size: 0.5, flare: true, at: 56 });
    }
    // a drop of dew on each leaf
    steps.push({ bead: true, x: 5, y: 3, kind: 'glass', size: 0.36, flare: false, at: 30 });
    steps.push({ bead: true, x: 17, y: 3, kind: 'glass', size: 0.36, flare: true, at: 31 });
    return steps;
  }

  // the hoop itself: linen at the back, the stitches, the wooden rings and brass clamp in front
  host.innerHTML =
    '<span class="swing">' +
    '<svg class="back" viewBox="0 0 200 214" aria-hidden="true"><defs>' +
    '<pattern id="weave" width="3" height="3" patternUnits="userSpaceOnUse"><rect width="3" height="3" fill="#f6efe3"/><path d="M0 .5h3M.5 0v3" stroke="#e6dac6" stroke-width=".6"/></pattern>' +
    '<radialGradient id="cloth-shade" r=".5"><stop offset=".72" stop-color="#5a3a2a" stop-opacity="0"/><stop offset="1" stop-color="#5a3a2a" stop-opacity=".2"/></radialGradient>' +
    '</defs><circle cx="100" cy="114" r="86" fill="url(#weave)"/><circle cx="100" cy="114" r="86" fill="url(#cloth-shade)"/></svg>' +
    '<span class="beadwork"></span>' +
    '<svg class="front" viewBox="0 0 200 214" aria-hidden="true"><defs>' +
    '<linearGradient id="wood" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ecc28a"/><stop offset=".45" stop-color="#c38b52"/><stop offset=".7" stop-color="#d9a76a"/><stop offset="1" stop-color="#9c6536"/></linearGradient>' +
    '<linearGradient id="brass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6e2a8"/><stop offset=".5" stop-color="#c9a253"/><stop offset="1" stop-color="#8d6a2c"/></linearGradient>' +
    '</defs>' +
    '<circle cx="100" cy="114" r="90" fill="none" stroke="url(#wood)" stroke-width="10"/>' +
    '<circle cx="100" cy="114" r="85.4" fill="none" stroke="#7d4b24" stroke-opacity=".45" stroke-width="1.1"/>' +
    '<circle cx="100" cy="114" r="94.6" fill="none" stroke="#6e3f1c" stroke-opacity=".35" stroke-width=".8"/>' +
    '<path d="M38 52a88 88 0 0 1 40-22" fill="none" stroke="#fff6e4" stroke-opacity=".6" stroke-width="1.6" stroke-linecap="round"/>' +
    '<rect x="86" y="16" width="28" height="15" rx="3" fill="url(#brass)"/>' +
    '<path d="M86 21h28M86 26h28" stroke="#7a5a22" stroke-opacity=".45" stroke-width=".8"/>' +
    '<rect x="96" y="5" width="8" height="12" rx="2" fill="url(#brass)"/>' +
    '<circle cx="100" cy="6" r="6" fill="url(#brass)"/><path d="M96.5 6h7" stroke="#6e5220" stroke-width="1.2" stroke-linecap="round"/>' +
    '</svg></span>';
  const swing = host.querySelector('.swing');
  const piece = host.querySelector('.beadwork');
  render(piece, pomegranate(), N, N, 6.6, 5.6);

  function sway(strength) {
    if (reduced.matches) return;
    swing.animate(
      [0, -5, 3.6, -2.2, 1.2, -0.5, 0].map((k) => ({ rotate: k * strength + 'deg' })),
      { duration: 1900, easing: 'cubic-bezier(.3,.6,.4,1)' },
    );
  }
  function sew() {
    piece.classList.add('still');
    piece.classList.remove('sewn');
    void piece.offsetWidth;
    piece.classList.remove('still');
    piece.classList.add('sewn');
  }
  if (reduced.matches) piece.classList.add('still', 'sewn');
  else
    new IntersectionObserver(
      (entries, io) => {
        if (!entries.some((e) => e.intersectionRatio >= 0.5)) return;
        io.disconnect();
        sway(0.6);
        setTimeout(sew, 350);
      },
      { threshold: [0, 0.5] },
    ).observe(host);
  host.addEventListener('click', () => {
    sway(1);
    document.dispatchEvent(new Event('sewn'));
    if (!reduced.matches) setTimeout(sew, 250);
  });
})();

// ---------- the date ----------
// The big «17» next to «января 2027» is sewn in wine cross-stitch, darker toward the bottom like a
// thread pulled tighter, with a few pearl beads on its serifs. It sews itself when it comes into view
// and again on a tap.
(() => {
  const host = document.querySelector('#place .day .number');
  if (!host) return;
  const { render } = beadwork;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const one = ['..##..', '.###..', '#.##..', '..##..', '..##..', '..##..', '..##..', '..##..', '..##..', '..##..', '######'];
  const seven = ['#######', '#....##', '.....##', '....##.', '....##.', '...##..', '...##..', '..##...', '..##...', '.##....', '.##....'];
  const tones = ['#a1324f', '#9a2b47', '#932640', '#8c223b', '#862037', '#801d34', '#7a1b31', '#75192f', '#70172c', '#6c162a', '#68142a'];
  const steps = [];
  const digit = (rows, left, start) =>
    rows.forEach((row, y) =>
      [...row].forEach((c, x) => {
        if (c === '#') steps.push({ x: left + x, y, color: tones[y], at: start + y * 2 + x * 0.3 });
      }),
    );
  digit(one, 0, 0);
  digit(seven, 7, 26);
  // light pearls on the serifs: the flag and foot of the 1, the corner and tail of the 7
  for (const [x, y, at, flare] of [
    [0, 2, 54, false],
    [0, 10, 55, false],
    [5, 10, 56, true],
    [7, 0, 57, false],
    [8, 10, 58, true],
  ])
    steps.push({ bead: true, x, y, kind: 'pearl', size: 0.42, flare, at });
  host.textContent = '';
  const piece = document.createElement('span');
  piece.className = 'beadwork digits';
  host.append(piece);
  render(piece, steps, 14, 11, 6, 2.6);
  function sew() {
    piece.classList.add('still');
    piece.classList.remove('sewn');
    void piece.offsetWidth;
    piece.classList.remove('still');
    piece.classList.add('sewn');
  }
  if (reduced.matches) piece.classList.add('still', 'sewn');
  else {
    new IntersectionObserver(
      (entries, io) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        setTimeout(sew, 200);
      },
      { threshold: [0, 0.6] },
    ).observe(host);
    host.addEventListener('click', sew);
  }
})();

// ---------- the reply page ----------
// A garland grows out of the heart to both sides, a small beaded band sits under the title and
// thin vines climb along the form.
(() => {
  const box = document.querySelector('#rsvp .response');
  const heart = box?.querySelector(':scope > img');
  const title = box?.querySelector('h2');
  const form = box?.querySelector('#reply');
  if (!box || !heart || !title || !form) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const { render, C } = beadwork;

  // ---------- the garland around the heart ----------
  function garland(cols, rows, heartCols) {
    const steps = [];
    const mid = (cols - 1) / 2;
    const row0 = Math.floor(rows / 2);
    const len = Math.floor(mid) - Math.ceil(heartCols / 2) - 2;
    for (const side of [-1, 1]) {
      let t = 0,
        prevY = row0,
        flowerKind = side > 0 ? 0 : 1;
      const at = (n) => (t += n);
      for (let i = 0; i <= len; i++) {
        const x = Math.round(mid + side * (Math.ceil(heartCols / 2) + 1 + i));
        const y = Math.round(row0 + 0.5 + 2.4 * Math.sin(i * 0.34 + 0.4) * Math.min(1, i / 4));
        // keep the stem continuous where it steps up or down
        for (let k = prevY; k !== y; k += Math.sign(y - prevY)) if (k !== prevY) steps.push({ x, y: k, color: C.leafDark, at: at(1) });
        steps.push({ x, y, color: i % 2 ? C.leafDark : C.leaf, at: at(1) });
        prevY = y;
        // leaves on alternating sides of the stem
        if (i % 5 === 2 && i < len - 1) {
          const dir = Math.floor(i / 5) % 2 ? -1 : 1;
          const leaf = [
            [x, y + dir, C.leaf],
            [x + side, y + dir, C.leaf],
            [x + side, y + 2 * dir, C.leafLight],
            [x + 2 * side, y + 2 * dir, C.leafLight],
          ];
          for (const [lx, ly, color] of leaf) if (ly >= 0 && ly < rows) steps.push({ x: lx, y: ly, color, at: at(0.8) });
        }
        // a flower on a short stalk every ten stitches, blue forget-me-not and red blossom in turn
        if (i % 10 === 7 && i < len - 2) {
          let dir = Math.floor(i / 10) % 2 ? 1 : -1;
          if (y + 4 * dir < 2 || y + 4 * dir > rows - 3) dir = -dir;
          const cy = y + 4 * dir;
          if (cy < 2 || cy > rows - 3) continue;
          steps.push({ x, y: y + dir, color: C.leafDark, at: at(1.4) });
          const blue = flowerKind++ % 2 === 0;
          const petal = blue ? C.blue : C.red,
            inner = blue ? C.blueLight : C.pink;
          // a folk diamond flower: the outer petals open round the centre, then the inner ring
          const outer = [
            [0, -2],
            [1, -1],
            [2, 0],
            [1, 1],
            [0, 2],
            [-1, 1],
            [-2, 0],
            [-1, -1],
          ];
          for (const [dx, dy] of outer) steps.push({ x: x + dx, y: cy + dy, color: petal, at: at(1.5) });
          for (const [dx, dy] of [
            [0, -1],
            [1, 0],
            [0, 1],
            [-1, 0],
          ])
            steps.push({ x: x + dx, y: cy + dy, color: inner, at: at(1.2) });
          steps.push({ x, y: cy, color: C.wine, at: at(1) });
          steps.push({ bead: true, x, y: cy, kind: blue ? 'pearl' : 'ruby', size: 0.44, flare: true, at: at(2) });
        }
        // seed beads like dew along the stem
        if (i % 6 === 4) steps.push({ bead: true, x, y: y + (i % 12 === 4 ? -1 : 1), kind: 'glass', size: 0.26, flare: i % 12 === 10, at: at(0.5) });
      }
      // a bud at the end of each stem
      const ex = Math.round(mid + side * (Math.ceil(heartCols / 2) + 2 + len));
      steps.push({ x: ex, y: prevY, color: C.red, at: at(1.4) });
      steps.push({ x: ex + side, y: prevY, color: C.pink, at: at(1.4) });
      steps.push({ bead: true, x: ex + side, y: prevY, kind: 'ruby', size: 0.32, flare: true, at: at(1.6) });
    }
    // two pearls at the shoulders of the heart
    steps.push({ bead: true, x: Math.round(mid - heartCols / 2 - 0.5), y: row0 - 2, kind: 'pearl', size: 0.4, flare: true, at: 0 });
    steps.push({ bead: true, x: Math.round(mid + heartCols / 2 + 0.5), y: row0 - 2, kind: 'pearl', size: 0.4, flare: true, at: 0 });
    return steps;
  }

  // ---------- the band under the title ----------
  function band(cols, rows) {
    const steps = [];
    const mid = (cols - 1) / 2,
      cy = (rows - 1) / 2;
    // a diamond in the middle
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++)
        if (Math.abs(dx) + Math.abs(dy) === 2) steps.push({ x: mid + dx, y: cy + dy, color: C.wine, at: Math.atan2(dy, dx) + Math.PI });
    steps.push({ bead: true, x: mid, y: cy, kind: 'ruby', size: 0.45, flare: true, at: 7 });
    for (let k = 3; k <= mid; k++) {
      for (const side of [-1, 1]) {
        const x = mid + side * k;
        if (k % 4 === 2) {
          for (const [dx, dy] of [
            [0, -1],
            [1, 0],
            [0, 1],
            [-1, 0],
          ])
            steps.push({ x: x + dx * side, y: cy + dy, color: C.blue, at: 6 + k * 1.2 });
          steps.push({ bead: true, x, y: cy, kind: 'glass', size: 0.32, flare: k % 8 === 6, at: 7 + k * 1.2 });
        } else if (k % 4 !== 3 && k % 4 !== 1) {
          steps.push({ x, y: cy, color: k < mid * 0.55 ? C.wine : C.blueLight, at: 6 + k * 1.2 });
        }
      }
    }
    return steps.filter((s) => s.x >= 0 && s.x < cols);
  }

  // ---------- the vines along the form ----------
  function vine(rows, phase, mirror) {
    const steps = [];
    let prev = null;
    for (let r = 0; r < rows; r++) {
      const wobble = Math.round(Math.sin(r * 0.27 + phase));
      const x0 = 1 + wobble;
      const x = mirror ? 2 - x0 : x0;
      if (prev !== null && Math.abs(prev - x) > 1) steps.push({ x: (prev + x) / 2, y: r, color: C.leafDark, at: r - 0.5 });
      prev = x;
      const flower = r % 24 === 12;
      if (flower && r > 1 && r < rows - 2) {
        for (const [dx, dy] of [
          [0, -1],
          [1, 0],
          [0, 1],
          [-1, 0],
        ])
          steps.push({ x: 1 + dx, y: r + dy, color: (r / 24) % 2 < 1 ? C.blue : C.red, at: r + 0.4 });
        steps.push({ bead: true, x: 1, y: r, kind: 'pearl', size: 0.4, flare: true, at: r + 0.9 });
        continue;
      }
      steps.push({ x, y: r, color: r % 2 ? C.leafDark : C.leaf, at: r });
      if (r % 6 === 3) {
        const lx = x === 0 ? 1 : x === 2 ? 1 : r % 12 === 3 ? 0 : 2;
        steps.push({ x: lx, y: r - 1, color: C.leafLight, at: r + 0.3 });
      }
      if (r % 9 === 6) steps.push({ bead: true, x: x === 1 ? (mirror ? 0 : 2) : 1, y: r, kind: 'glass', size: 0.28, flare: r % 18 === 15, at: r + 0.5 });
    }
    return steps;
  }

  // ---------- placing it on the page ----------
  const crown = document.createElement('div');
  crown.className = 'beadwork crown';
  heart.before(crown);
  crown.append(heart);
  const strip = document.createElement('div');
  strip.className = 'beadwork band';
  title.after(strip);
  const sides = ['left', 'right'].map((side) => {
    const el = document.createElement('div');
    el.className = 'beadwork vine ' + side;
    box.append(el);
    return el;
  });
  box.classList.add('beaded');

  let topSewn = false,
    sideSewn = false,
    lastW = 0,
    lastH = 0;
  function drawTop() {
    const width = Math.min(box.clientWidth, 520);
    if (!width) return;
    const cell = width < 420 ? 7 : 8;
    const cols = Math.floor(width / cell) | 1;
    const rows = 15;
    const heartCols = Math.ceil(heart.width / cell) + 1;
    const svg = render(crown, garland(cols, rows, heartCols), cols, rows, cell, 3.2);
    crown.style.height = rows * cell + 'px';
    const bandCols = Math.min(cols, 31) | 1;
    render(strip, band(bandCols, 5), bandCols, 5, 6, 1.5);
    if (topSewn) {
      crown.classList.add('still', 'sewn');
      strip.classList.add('still', 'sewn');
    }
    return svg;
  }
  function drawSides() {
    const h = form.offsetHeight;
    if (!h) return;
    const cell = 6,
      rows = Math.floor(h / cell);
    sides.forEach((el, i) => {
      render(el, vine(rows, i * 1.7, i === 1), 3, rows, cell, 4.6);
      el.style.top = form.offsetTop + 'px';
      // as much air beside the fields as the margin allows, from 2 to 14 px
      const room = form.getBoundingClientRect().left - 3 * cell - 2;
      const gap = Math.max(2, Math.min(14, room));
      if (i === 0) el.style.left = form.offsetLeft - gap - 3 * cell + 'px';
      else el.style.left = form.offsetLeft + form.offsetWidth + gap + 'px';
      if (sideSewn) el.classList.add('still', 'sewn');
    });
  }
  drawTop();
  drawSides();
  // the form grows when a guest ticks a box, so the vines follow it; finished work stays finished
  new ResizeObserver(() => {
    if (box.clientWidth !== lastW) {
      lastW = box.clientWidth;
      drawTop();
    }
    if (form.offsetHeight !== lastH) {
      lastH = form.offsetHeight;
      drawSides();
    }
  }).observe(form);
  addEventListener('resize', () => {
    if (box.clientWidth !== lastW) {
      lastW = box.clientWidth;
      drawTop();
      drawSides();
    }
  });

  if (reduced) {
    topSewn = sideSewn = true;
    for (const el of [crown, strip, ...sides]) el.classList.add('still', 'sewn');
    return;
  }
  const watch = (target, threshold, fn) => {
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        fn();
      },
      { threshold },
    );
    io.observe(target);
  };
  watch(crown, 0.6, () => {
    topSewn = true;
    crown.classList.add('sewn');
    setTimeout(() => strip.classList.add('sewn'), 1500);
  });
  watch(form, 0.12, () => {
    sideSewn = true;
    setTimeout(() => sides.forEach((el) => el.classList.add('sewn')), 500);
  });
})();
