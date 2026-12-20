// In the comparison view (?preview=1) a small switcher walks between the three designs.
(() => {
  const params = new URLSearchParams(location.search);
  if (!params.has('preview') && !document.documentElement.hasAttribute('data-preview')) return;
  const pages = ['index.html', 'hoop.html', 'sampler.html'];
  const file = location.pathname.split('/').pop();
  const here = Math.max(0, pages.indexOf(file));
  const href = (i) => {
    const p = new URLSearchParams(params);
    p.delete('v');
    p.set('preview', '1');
    return pages[(i + pages.length) % pages.length] + '?' + p;
  };
  const nav = document.createElement('div');
  nav.className = 'chooser';
  nav.innerHTML =
    '<a aria-label="Предыдущий вариант" href="' + href(here - 1) + '">‹</a><span>0' + (here + 1) +
    ' / 03</span><a aria-label="Следующий вариант" href="' + href(here + 1) + '">›</a>';
  document.body.append(nav);
  document.documentElement.classList.add('previewing');
})();
