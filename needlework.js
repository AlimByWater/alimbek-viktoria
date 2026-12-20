// A red thread runs down the left margin of the letter as the guest reads, as on a sampler:
// it starts from a small knot, ties a loop beside each part of the letter, and a needle leads it.
(() => {
  const section = document.querySelector('#letter');
  if (!section) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'thread');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML =
    '<path class="trace"/><path class="line"/><circle class="knot" r="3"/>' +
    '<g class="needle"><line x1="0" y1="0" x2="10" y2="-22"/><ellipse cx="9.1" cy="-19.6" rx="0.9" ry="2.1" transform="rotate(24 9.1 -19.6)"/></g>';
  section.prepend(svg);
  const line = svg.querySelector('.line'),
    trace = svg.querySelector('.trace'),
    knot = svg.querySelector('.knot'),
    eye = svg.querySelector('.needle');
  let length = 0,
    top = 0,
    bottom = 0,
    origin = 0;

  function lay() {
    const box = section.getBoundingClientRect();
    if (!box.height) return;
    origin = box.top + scrollY;
    const W = section.clientWidth,
      H = section.offsetHeight;
    svg.setAttribute('width', W);
    svg.setAttribute('height', H);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    // keep the thread close to the words on a wide screen, and in the margin on a phone
    const wide = ['.cells', '.links', '.note']
      .map((s) => section.querySelector(s))
      .filter((el) => el?.offsetWidth)
      .map((el) => {
        const r = document.createRange();
        r.selectNodeContents(el);
        return r.getBoundingClientRect().left - box.left;
      });
    const x0 = Math.max(13, Math.min(...wide, W) - 46);
    top = 34;
    bottom = H - 46;
    const knots = ['#guest', '#place .when', '#place .countdown:not([hidden])', '#place h3:not(.when)']
      .map((s) => section.querySelector(s))
      .filter((el) => el?.offsetHeight)
      .map((el) => {
        const r = el.getBoundingClientRect();
        return r.top - box.top + Math.min(r.height / 2, 22);
      });
    const pts = [];
    for (let y = top; y <= bottom; y += 5) {
      const k = knots.find((v) => y < v && y + 5 >= v);
      pts.push([x0 + Math.sin(y / 46) * 4.5 + Math.sin(y / 17) * 1.3, y]);
      if (k) for (let a = 0; a <= Math.PI * 2; a += Math.PI / 12) pts.push([x0 + 10 - 10 * Math.cos(a), k - 11 * Math.sin(a)]);
    }
    const d = 'M' + pts.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');
    line.setAttribute('d', d);
    trace.setAttribute('d', d);
    knot.setAttribute('cx', pts[0][0].toFixed(1));
    knot.setAttribute('cy', top);
    length = line.getTotalLength();
    line.style.strokeDasharray = length + ' ' + length;
    draw();
  }

  let frame = 0;
  function draw() {
    frame = 0;
    if (!length) return;
    const reach = reduced.matches ? 1 : Math.max(0, Math.min(1, (scrollY + innerHeight * 0.72 - origin - top) / (bottom - top)));
    const l = length * reach;
    line.style.strokeDashoffset = String(length - l);
    knot.style.opacity = l > 1 ? 1 : 0;
    if (l > 2 && reach < 1) {
      const p = line.getPointAtLength(l),
        q = line.getPointAtLength(Math.max(0, l - 6));
      const angle = (Math.atan2(p.y - q.y, p.x - q.x) * 180) / Math.PI - 60;
      eye.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${angle.toFixed(1)})`);
      eye.style.opacity = 1;
    } else eye.style.opacity = 0;
  }
  addEventListener('scroll', () => frame || (frame = requestAnimationFrame(draw)), { passive: true });
  const watch = new ResizeObserver(() => lay());
  watch.observe(section);
  document.addEventListener('opened', lay);
  document.fonts.ready.then(lay);
})();
