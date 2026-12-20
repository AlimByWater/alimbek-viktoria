// Образец: one long page; a red thread follows the reader down the margin,
// and every chapter is opened by a band of cross-stitch that sews itself.
(() => {
  const $ = (s) => document.querySelector(s),
    $$ = (s) => [...document.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const WINE = '#7a1f33',
    ROSE = '#b8475e',
    BLUES = ['#3f5f9e', '#5c7fc0', '#86a5dc'],
    GOLD = '#b8924f';
  const tint = (grid, map) => ({ ...grid, cells: grid.cells.map((s) => ({ ...s, c: map[s.c] ?? map[0] })) });

  // sew each piece when it comes into view
  const waiting = new Map();
  const watch = new IntersectionObserver(
    (list) => {
      for (const e of list)
        if (e.isIntersecting) {
          watch.unobserve(e.target);
          waiting.get(e.target)?.();
          e.target.classList.add('in');
        }
    },
    { rootMargin: '0px 0px -12% 0px' },
  );
  function when(el, fn) {
    waiting.set(el, fn);
    watch.observe(el);
  }
  for (const el of $$('.chapter > *:not(.num), .chapter .num')) {
    el.classList.add('reveal');
    when(el, () => {});
  }

  document.fonts.load('500 40px Display', 'АлимбекиВиктория').finally(() => {
    const { text, row, column, heart, band, sew } = Stitch;
    const names = column(
      [
        text('Алимбек', { rows: 22, bold: 0.7 }),
        tint(text('и', { rows: 13, italic: true, bold: 0.5 }), [1]),
        text('Виктория', { rows: 22, bold: 0.7 }),
      ],
      3,
    );
    sew($('.names'), names, { colors: [WINE, ROSE], cell: 6, duration: 3.6, delay: 0.5 }).begin();

    for (const canvas of $$('.band')) {
      const kind = Number(canvas.dataset.kind);
      const width = canvas.getBoundingClientRect().width || 320;
      const cells = Math.max(28, Math.round(width / 5 / 7) * 7);
      const colors = [
        [BLUES[0], BLUES[1], WINE],
        [WINE, GOLD],
        [BLUES[1], BLUES[2]],
      ][kind];
      const job = sew(canvas, band(cells, kind), { colors, cell: 5, duration: 1.8, order: 'sweep', seed: 7 + kind });
      when(canvas, job.begin);
    }

    const day = $('.day-x');
    const ring = document.createElement('canvas');
    ring.className = 'fluid';
    ring.setAttribute('aria-hidden', 'true');
    day.append(ring);
    const love = sew(ring, heart(), { colors: [WINE, ROSE], cell: 6, duration: 1.3, order: 'rows', pad: 0 });
    when($('.month'), () => setTimeout(love.begin, 500));

    const seal = sew(
      $('.seal'),
      row([text('А', { rows: 18, bold: 0.6 }), tint(heart(), [1, 2]), text('В', { rows: 18, bold: 0.6 })], 3),
      { colors: ['#f3dcb6', '#e7a1b0', '#f8d9df'], cell: 5, duration: 2.2 },
    );
    when($('.end'), seal.begin);
  });

  // ---------- the thread ----------
  const svg = $('.thread'),
    line = svg.querySelector('.line'),
    trace = svg.querySelector('.trace'),
    eye = svg.querySelector('.needle');
  let length = 0,
    top = 0,
    bottom = 0;
  function lay() {
    const doc = document.documentElement;
    const gutter = parseFloat(getComputedStyle($('.hero')).marginLeft) || 30;
    const main = $('main').getBoundingClientRect();
    const x0 = Math.max(Math.min(gutter / 2, 15), $('.hero').getBoundingClientRect().left + scrollX - 40);
    top = $('.hero .begin').getBoundingClientRect().bottom + scrollY + 30;
    bottom = main.bottom + scrollY - 40;
    svg.setAttribute('width', doc.clientWidth);
    svg.setAttribute('height', bottom + 40);
    svg.style.height = bottom + 40 + 'px';
    // a loop around each chapter number, like a knot that holds the work
    const knots = $$('.chapter .num').map((n) => n.getBoundingClientRect().top + scrollY + 12);
    const pts = [];
    for (let y = top; y <= bottom; y += 5) {
      const k = knots.find((v) => y < v && y + 5 >= v);
      pts.push([x0 + Math.sin(y / 46) * 5 + Math.sin(y / 17) * 1.4, y]);
      if (k) for (let a = 0; a <= Math.PI * 2; a += Math.PI / 12) pts.push([x0 + 10 - 10 * Math.cos(a), k - 11 * Math.sin(a)]);
    }
    const d = 'M' + pts.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');
    line.setAttribute('d', d);
    trace.setAttribute('d', d);
    length = line.getTotalLength();
    line.style.strokeDasharray = length + ' ' + length;
    draw();
  }
  let frame = 0;
  function draw() {
    frame = 0;
    const reach = reduced.matches ? 1 : Math.max(0, Math.min(1, (scrollY + innerHeight * 0.72 - top) / (bottom - top)));
    const l = length * reach;
    line.style.strokeDashoffset = String(length - l);
    if (l > 2 && reach < 1) {
      const p = line.getPointAtLength(l),
        q = line.getPointAtLength(Math.max(0, l - 6));
      const angle = (Math.atan2(p.y - q.y, p.x - q.x) * 180) / Math.PI - 60;
      eye.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${angle.toFixed(1)})`);
      eye.style.opacity = 1;
    } else eye.style.opacity = 0;
  }
  addEventListener('scroll', () => frame || (frame = requestAnimationFrame(draw)), { passive: true });
  new ResizeObserver(() => lay()).observe(document.body);
  document.fonts.ready.then(lay);
})();
