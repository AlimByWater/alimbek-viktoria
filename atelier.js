const atelier = (() => {
  const params = new URLSearchParams(location.search);
  const theme = 'porcelain';
  document.documentElement.dataset.scene = theme;
  const cover = document.querySelector('#cover');
  const q = (s) => cover.querySelector(s);
  function tint(data, i, key) {
    let r = data[i],
      g = data[i + 1],
      b = data[i + 2];
    if (key === 'west' || key === 'east') {
      if (r > g * 1.6 && r > b * 1.22) {
        r *= 0.72;
        g *= 0.81;
        b = Math.min(255, b * 0.78 + r * 0.14);
      } else if (b > r * 1.17 && b > g * 1.08) {
        r = Math.min(255, r * 0.7 + b * 0.31);
        g = Math.min(255, g * 0.77 + b * 0.23);
        b *= 0.91;
      } else if (g > r * 1.08) {
        r = r * 0.67 + g * 0.2;
        b = b * 0.45 + g * 0.52;
        g *= 0.79;
      }
    }
    return ((r | 0) << 16) + ((g | 0) << 8) + (b | 0);
  }
  const header = q('header');
  const chooser = params.has('preview') || document.documentElement.hasAttribute('data-preview');
  if (chooser) {
    // the three designs live on their own pages; the arrows walk between them
    const steps = document.createElement('div');
    steps.className = 'edition';
    const href = (page) => {
      const p = new URLSearchParams(params);
      p.delete('v');
      p.set('preview', '1');
      return page + '?' + p;
    };
    steps.innerHTML =
      '<a aria-label="Предыдущий вариант" href="' + href('sampler.html') + '">‹</a><span>01 / 03</span>' +
      '<a aria-label="Следующий вариант" href="' + href('hoop.html') + '">›</a>';
    header.insertBefore(steps, q('nav'));
    q('nav').remove();
  }
  q('.pair').remove();
  q('.gardens').remove();
  q('.land').remove();
  q('.rewind').remove();
  const scene = document.createElement('div');
  scene.className = 'picture';
  q('.hero').prepend(scene);
  q('.ornament').innerHTML = '<i></i><i></i><i></i><i></i>';
  return { tint, theme, hold: false, busy: false };
})();
