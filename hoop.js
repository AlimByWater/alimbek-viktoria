// Пяльцы: one page per screen, turned with big buttons, a swipe or the arrow keys.
(() => {
  const $ = (s) => document.querySelector(s),
    $$ = (s) => [...document.querySelectorAll(s)];
  const pages = $$('.page'),
    track = $('.track'),
    bars = $$('.progress i'),
    steps = $('.steps'),
    back = $('.steps .back'),
    next = $('.steps .next'),
    label = next.querySelector('span');
  const labels = ['Открыть приглашение', 'Когда', 'Где', 'Ответить', ''];
  const tones = ['#c3d8ef', '#f6f1e7', '#f8eee6', '#dfe8f3', '#1d3358'];
  const theme = $('meta[name=theme-color]');
  let at = -1;
  const sewing = pages.map(() => []);

  function go(i, { instant = false, focus = false } = {}) {
    i = Math.max(0, Math.min(pages.length - 1, i));
    if (i === at) return;
    at = i;
    if (instant) track.classList.add('dragging');
    track.style.setProperty('--at', i);
    if (instant) requestAnimationFrame(() => requestAnimationFrame(() => track.classList.remove('dragging')));
    pages.forEach((p, k) => {
      p.inert = k !== i;
    });
    bars.forEach((b, k) => b.style.setProperty('--fill', k <= i ? 1 : 0));
    back.setAttribute('aria-hidden', String(i === 0));
    back.tabIndex = i === 0 ? -1 : 0;
    const last = i === pages.length - 1;
    next.setAttribute('aria-hidden', String(last));
    next.tabIndex = last ? -1 : 0;
    if (labels[i]) label.textContent = labels[i];
    steps.classList.toggle('first', i === 0);
    steps.classList.toggle('last', last);
    steps.classList.toggle('away', last && pages[i].scrollTop > 40);
    document.body.classList.toggle('dark', last);
    theme.content = tones[i];
    const page = pages[i];
    // the page shows its words, then the needle starts on its picture
    setTimeout(() => page.classList.add('seen'), instant ? 0 : 160);
    for (const job of sewing[i]) job.begin();
    history.replaceState(null, '', i ? '#' + page.id : location.pathname + location.search);
    if (focus) {
      page.tabIndex = -1;
      page.focus({ preventScroll: true });
    }
  }
  const answer = pages[pages.length - 1];
  answer.addEventListener('scroll', () => steps.classList.toggle('away', at === pages.length - 1 && answer.scrollTop > 40), { passive: true });
  back.onclick = () => go(at - 1, { focus: true });
  next.onclick = () => go(at + 1, { focus: true });
  $('.mono').onclick = (e) => {
    e.preventDefault();
    go(0, { focus: true });
  };
  addEventListener('keydown', (e) => {
    if (e.target.closest('input, textarea, select')) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') go(at + 1);
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(at - 1);
  });

  // a finger drags the page; past a short distance it turns
  let drag = null;
  track.addEventListener('pointerdown', (e) => {
    if (e.button || e.target.closest('input, textarea, select, button, a, label')) return;
    drag = { x: e.clientX, y: e.clientY, on: false, id: e.pointerId };
  });
  track.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (!drag.on) {
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
      drag.on = true;
      track.classList.add('dragging');
      track.setPointerCapture(e.pointerId);
    }
    const edge = (at === 0 && dx > 0) || (at === pages.length - 1 && dx < 0);
    track.style.setProperty('--drag', (edge ? dx * 0.25 : dx) + 'px');
  });
  const release = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    const moved = drag.on;
    drag = null;
    track.classList.remove('dragging');
    track.style.setProperty('--drag', '0px');
    if (!moved) return;
    if (dx < -innerWidth * 0.16) go(at + 1);
    else if (dx > innerWidth * 0.16) go(at - 1);
  };
  track.addEventListener('pointerup', release);
  track.addEventListener('pointercancel', release);

  // ---------- the needlework on each page ----------
  const WINE = '#7a1f33',
    ROSE = '#b8475e';
  const FLOWER = ['#3f5f9e', '#5c7fc0', '#86a5dc', '#b9c9ef', '#f3e6c8', '#7f9c5a', '#55713b', '#3c5530'];
  const tint = (grid, map) => ({ ...grid, cells: grid.cells.map((s) => ({ ...s, c: map[s.c] ?? map[0] })) });
  const flower = (r, seed, leaves) => tint(Stitch.hydrangea(r, seed, leaves), [2, 3, 4, 5, 6, 7, 8, 9]);
  const palette = [WINE, ROSE, ...FLOWER];

  function sew(page, canvas, grid, options) {
    const job = Stitch.sew(canvas, grid, { colors: palette, ...options });
    sewing[page].push(job);
    return job;
  }

  document.fonts.load('500 40px Display', 'АВ17').finally(() => {
    const { text, row, column, heart } = Stitch;
    const letters = row([text('А', { rows: 30, bold: 0.8 }), tint(heart(), [0, 1]), text('В', { rows: 30, bold: 0.8 })], 4);
    const posy = row([flower(5, 3, false), flower(7, 7, true), flower(5, 12, false)], -1);
    const date = tint(text('17.01.2027', { rows: 8, font: 'Sans, sans-serif', weight: 500, bold: 0.2, threshold: 0.45 }), [2]);
    sew(0, $('.monogram'), column([letters, date, posy], 4), { cell: 6, duration: 5.2, delay: 0.5, order: 'sweep' });
    sew(1, $('.sprig'), flower(6, 4, true), { cell: 6, duration: 2.4, delay: 0.5, order: 'centre' });
    sew(2, $('.seventeen'), text('17', { rows: 40, bold: 1 }), { cell: 6, duration: 2.8, delay: 0.4, order: 'sweep' });
    sew(3, $('.bloom'), flower(10, 9, true), { cell: 6, duration: 3.2, delay: 0.4, order: 'centre' });
    sew(4, $('.heart'), heart(), { colors: ['#e7a1b0', '#f8d9df'], cell: 6, duration: 1.4, delay: 0.3, order: 'rows' });
    for (const b of $$('#countdown b')) Stitch.digits(b, { rows: 16, cell: 3, colors: [WINE] });
    const start = Math.max(0, pages.findIndex((p) => '#' + p.id === location.hash));
    go(start, { instant: true });
  });
})();
