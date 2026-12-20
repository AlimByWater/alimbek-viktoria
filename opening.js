(() => {
  const root = document.documentElement;
  const veil = document.querySelector('.opening');
  if (!veil || !root.hasAttribute('data-sealed')) {
    veil?.remove();
    return;
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = veil.querySelector('canvas');
  const c = canvas.getContext('2d');
  const button = veil.querySelector('.open');
  const guest = new URLSearchParams(location.search).get('guest')?.trim().slice(0, 40);
  if (guest) veil.querySelector('.welcome').textContent = guest + ', мы ждём вас';
  const tau = Math.PI * 2;
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const ease = (x) => {
    x = clamp(x);
    return 0.5 - 0.5 * Math.cos(Math.PI * x);
  };
  let seed = 11;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let W = 0,
    H = 0,
    ratio = 1,
    threads = [],
    shades = [],
    backdrop = null;
  // Three depths of red thread, like the curtains in the hall.
  function build() {
    ratio = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth;
    H = innerHeight;
    canvas.width = Math.round(W * ratio);
    canvas.height = Math.round(H * ratio);
    const count = Math.round(Math.min(220, Math.max(90, W / 2.6)));
    // The dark wine backdrop lives on the canvas, so it can part together with the threads.
    backdrop = document.createElement('canvas');
    backdrop.width = canvas.width;
    backdrop.height = canvas.height;
    const b = backdrop.getContext('2d');
    b.setTransform(ratio * W * 0.7, 0, 0, ratio * H * 0.55, ratio * W * 0.5, ratio * H * 0.46);
    const wine = b.createRadialGradient(0, 0, 0, 0, 0, 1);
    wine.addColorStop(0, '#4a1019');
    wine.addColorStop(0.55, '#240a10');
    wine.addColorStop(1, '#10060a');
    b.fillStyle = wine;
    b.fillRect(-2, -2, 4, 4);
    threads = [];
    for (let i = 0; i < count; i++) {
      const layer = i % 3;
      const x = ((i + rand()) / count) * W;
      threads.push({
        x,
        layer,
        width: [0.7, 1.15, 1.7][layer] + rand() * 0.6,
        phase: rand() * tau,
        speed: 0.35 + rand() * 0.4,
        swing: [2.5, 4, 6][layer] * (0.6 + rand() * 0.8),
        lag: rand() * 0.08,
        gather: 14 + rand() * 46,
        tone: Math.floor(rand() * 3),
        glint: rand(),
      });
    }
    threads.sort((a, b) => a.layer - b.layer);
    shades = [0, 1, 2].map((layer) =>
      [0, 1, 2].map((tone) => {
        const g = c.createLinearGradient(0, 0, 0, H * ratio);
        const base = [
          ['#3d050d', '#7d0d1c', '#2a0309'],
          ['#55060f', '#a3162a', '#3a050c'],
          ['#6d0a16', '#cf2a3b', '#4a0710'],
        ][layer];
        const lift = ['#000000', '#1a0306', '#22050a'][tone];
        g.addColorStop(0, base[0]);
        g.addColorStop(0.38, base[1]);
        g.addColorStop(0.62, base[1]);
        g.addColorStop(1, base[2]);
        return { g, lift };
      }),
    );
  }
  let opening = -1,
    frame = 0,
    start = performance.now(),
    done = false;
  function offset(t, y, f, part, at) {
    const sway = reduced.matches ? 0 : Math.sin(t.time * at.speed + at.phase + f * 2.1) * at.swing * f ** 1.4;
    if (part <= 0) return sway;
    const center = W / 2,
      side = at.x < center ? -1 : 1;
    // Every thread reaches the edge exactly when the animation ends: 0.22 + 0.08 + 0.12 + 0.58 = 1.
    const delay = (Math.abs(at.x - center) / (W / 2)) * 0.22 + at.lag;
    const q = ease((part - delay - f * 0.12) / 0.58);
    const goal = center + side * (W / 2 + at.gather);
    return sway * (1 - q) + (goal - at.x) * q + Math.sin(q * Math.PI) * side * 18 * f;
  }
  function paint(now) {
    frame = 0;
    const time = (now - start) / 1000;
    const part = opening < 0 ? 0 : clamp((now - opening) / 3600);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    if (part < 1) {
      // The dark opens from the middle like the threads and dissolves near the end,
      // so the light card is revealed gradually instead of at the moment of the tap.
      c.globalAlpha = 1 - ease((part - 0.45) / 0.55);
      c.drawImage(backdrop, 0, 0);
      const gap = (W / 2 + 40) * ease((part - 0.12) / 0.74),
        soft = W * 0.32 * Math.min(1, gap / (W * 0.15));
      if (gap > 0) {
        const x = W / 2;
        const hole = c.createLinearGradient((x - gap - soft) * ratio, 0, (x + gap + soft) * ratio, 0);
        const edge = soft / (2 * (gap + soft));
        hole.addColorStop(0, 'rgba(0,0,0,0)');
        hole.addColorStop(edge, '#000');
        hole.addColorStop(1 - edge, '#000');
        hole.addColorStop(1, 'rgba(0,0,0,0)');
        c.globalAlpha = 1;
        c.globalCompositeOperation = 'destination-out';
        c.fillStyle = hole;
        c.fillRect((x - gap - soft) * ratio, 0, (gap + soft) * 2 * ratio, canvas.height);
        c.globalCompositeOperation = 'source-over';
      }
      c.globalAlpha = 1;
    }
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.lineCap = 'round';
    for (const at of threads) {
      const shade = shades[at.layer][at.tone];
      const pts = [0, 0.34, 0.67, 1].map((f) => [at.x + offset({ time }, f * H, f, part, at), f * (H + 20) - 10]);
      c.beginPath();
      c.moveTo(pts[0][0], pts[0][1]);
      c.bezierCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1], pts[3][0], pts[3][1]);
      c.strokeStyle = shade.g;
      c.lineWidth = at.width;
      c.globalAlpha = 1;
      c.stroke();
      // a moving glint where the warm light catches the twist of the thread
      const glow = 0.5 + 0.5 * Math.sin(time * 0.9 + at.glint * 9);
      if (at.layer === 2 && glow > 0.55) {
        c.strokeStyle = '#ff9a7a';
        c.globalAlpha = (glow - 0.55) * 0.55;
        c.lineWidth = at.width * 0.45;
        c.stroke();
      }
    }
    c.globalAlpha = 1;
    if (part >= 1) return finish();
    if (part > 0 || !reduced.matches) frame = requestAnimationFrame(paint);
  }
  function finish() {
    if (done) return;
    done = true;
    cancelAnimationFrame(frame);
    veil.remove();
    root.removeAttribute('data-sealed');
    document.dispatchEvent(new Event('opened'));
    removeEventListener('resize', resize);
  }
  function open() {
    if (opening >= 0) return;
    document.dispatchEvent(new Event('sewn'));
    document.dispatchEvent(new Event('opening'));
    root.classList.add('unsealing');
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', '#0c1222');
    veil.classList.add('parting');
    button.disabled = true;
    if (reduced.matches) {
      veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, fill: 'forwards' }).onfinish = finish;
      return;
    }
    opening = performance.now();
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function resize() {
    build();
    if (!frame) frame = requestAnimationFrame(paint);
  }
  button.addEventListener('click', open);
  veil.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') open();
  });
  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !frame && !done) frame = requestAnimationFrame(paint);
  });
  build();
  frame = requestAnimationFrame(paint);
  // the threads fade in over the placeholder backdrop instead of appearing at once
  requestAnimationFrame(() => requestAnimationFrame(() => veil.classList.add('woven')));
  button.focus({ preventScroll: true });
})();
