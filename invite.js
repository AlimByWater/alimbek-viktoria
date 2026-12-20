(() => {
  const $ = (s) => document.querySelector(s);
  const name = new URLSearchParams(location.search).get('guest')?.trim().slice(0, 90);
  if (name) $('#guest').textContent = name.replace(/[!,]+$/, '') + '!';
  // Counts down to the moment guests gather: 17 January 2027, 15:00 in Vladikavkaz (UTC+3).
  const wedding = Date.parse('2027-01-17T15:00:00+03:00');
  const plural = (n, one, few, many) =>
    n % 100 >= 11 && n % 100 <= 14 ? many : n % 10 === 1 ? one : [2, 3, 4].includes(n % 10) ? few : many;
  const words = {
    d: ['день', 'дня', 'дней'],
    h: ['час', 'часа', 'часов'],
    m: ['минута', 'минуты', 'минут'],
    s: ['секунда', 'секунды', 'секунд'],
  };
  const clock = $('#countdown');
  let ticking = 0;
  function countdown() {
    const left = wedding - Date.now();
    const days = Math.ceil((Date.parse('2027-01-17T00:00:00+03:00') - Date.now()) / 86400000);
    $('#until').textContent = left > 0 ? '' : days === 0 ? 'Сегодня наша свадьба!' : '';
    if (left <= 0) {
      clock.hidden = true;
      clearInterval(ticking);
      return;
    }
    clock.hidden = false;
    const parts = {
      d: Math.floor(left / 86400000),
      h: Math.floor(left / 3600000) % 24,
      m: Math.floor(left / 60000) % 60,
      s: Math.floor(left / 1000) % 60,
    };
    for (const unit in parts) {
      const el = clock.querySelector('[data-unit=' + unit + ']');
      const text = String(parts[unit]).padStart(2, '0');
      if (el.textContent !== text) {
        el.textContent = text;
        // each change is sewn in like a fresh stitch
        el.classList.remove('tick');
        void el.offsetWidth;
        el.classList.add('tick');
      }
      el.nextElementSibling.textContent = plural(parts[unit], ...words[unit]);
    }
    clock.querySelector('.cells').setAttribute(
      'aria-label',
      ['d', 'h', 'm'].map((u) => parts[u] + ' ' + plural(parts[u], ...words[u])).join(', '),
    );
  }
  countdown();
  ticking = setInterval(countdown, 1000);
  document.addEventListener('visibilitychange', countdown);
  const form = $('#reply'),
    f = form.elements,
    send = $('button[type=submit]');
  const status = $('#status'),
    manual = $('#manual');
  let server = false,
    message = '';
  // A new invitation opened on a shared device starts with an empty form.
  const ticket = Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('');
  if (location.protocol.startsWith('http')) {
    fetch('/api/mode', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((m) => {
        if (m?.rsvp === true) {
          server = true;
          send.textContent = 'Отправить ответ';
        }
      })
      .catch(() => {});
  }
  function showFields() {
    const yes = f.going.value === 'yes',
      ask = yes && f.remind.checked;
    $('#extra').hidden = !yes;
    $('#partner').hidden = !(yes && f.plus.checked);
    $('#contact').hidden = !ask;
    f.contact.disabled = !ask;
    f.contact.required = ask;
    f.contact.setCustomValidity('');
  }
  form.addEventListener('change', showFields);
  // +7 900 123-45-67 as the guest types; 8… is read as +7…
  function phone(raw) {
    let d = raw.replace(/\D/g, '');
    if (!d) return '';
    if (d[0] === '8') d = '7' + d.slice(1);
    if (d[0] === '9') d = '7' + d;
    d = d.slice(0, 11);
    const p = [d.slice(1, 4), d.slice(4, 7), d.slice(7, 9), d.slice(9, 11)];
    return ('+' + d[0] + (p[0] ? ' ' + p[0] : '') + (p[1] ? ' ' + p[1] : '') + (p[2] ? '-' + p[2] : '') + (p[3] ? '-' + p[3] : ''));
  }
  f.contact.addEventListener('input', (e) => {
    f.contact.setCustomValidity('');
    if (e.inputType?.startsWith('delete')) return;
    f.contact.value = phone(f.contact.value);
  });
  showFields();
  function offerMessenger() {
    manual.hidden = false;
    $('blockquote').textContent = message;
    $('#tg').href =
      'https://t.me/share/url?url=' +
      encodeURIComponent(location.protocol === 'https:' ? location.origin + location.pathname : '') +
      '&text=' +
      encodeURIComponent(message);
    $('#wa').href = 'https://wa.me/?text=' + encodeURIComponent(message);
    $('#copy').textContent = 'Скопировать';
  }
  $('#copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(message);
      $('#copy').textContent = 'Скопировано';
    } catch {
      const range = document.createRange();
      range.selectNodeContents($('blockquote'));
      const s = window.getSelection();
      s.removeAllRanges();
      s.addRange(range);
      $('#copy').textContent = 'Скопируйте выделенный текст';
    }
  };
  $('#edit').onclick = () => {
    $('#edit').hidden = manual.hidden = true;
    form.hidden = false;
    status.textContent = '';
    f.guest.focus();
  };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (send.disabled) return;
    const yes = f.going.value === 'yes',
      plus = yes && f.plus.checked,
      remind = yes && f.remind.checked;
    const data = {
      guest: f.guest.value.trim(),
      going: yes,
      count: yes ? (plus ? 2 : 1) : 0,
      partner: plus ? f.partner.value.trim() : '',
      via: remind ? 'SMS' : '',
      contact: remind ? f.contact.value.trim() : '',
      note: f.note.value.trim(),
    };
    if (remind) {
      data.contact = phone(data.contact);
      f.contact.value = data.contact;
      if (!/^\+7 \d{3} \d{3}-\d{2}-\d{2}$/.test(data.contact)) {
        f.contact.setCustomValidity('Укажите номер полностью, например +7 900 123-45-67');
        f.contact.reportValidity();
        return;
      }
    }
    message = [
      'Свадьба Алимбека и Виктории · 17.01.2027',
      data.guest,
      !yes
        ? 'Не смогу прийти'
        : plus
          ? 'Будем вдвоём' + (data.partner ? ' · ' + data.partner : '')
          : 'Приду без пары',
      remind ? 'Напомните перед свадьбой по SMS · ' + data.contact : '',
      data.note,
    ]
      .filter(Boolean)
      .join('\n');
    document.dispatchEvent(new Event('confirmed'));
    if (server) {
      send.disabled = true;
      send.textContent = 'Отправляем…';
      try {
        const r = await fetch('/api/reply', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...data, ticket }),
          signal: AbortSignal.timeout(10000),
        });
        if (!r.ok || !(await r.json()).saved) throw Error();
        status.textContent = yes
          ? 'Спасибо, мы получили ваш ответ! До встречи на свадьбе.'
          : 'Спасибо, что сообщили. Будем скучать!';
        if (remind) status.textContent += ' Просьбу о напоминании записали.';
      } catch {
        status.textContent =
          'Не удалось подтвердить сохранение. Можно повторить отправку или написать нам напрямую.';
        offerMessenger();
      } finally {
        send.disabled = false;
        send.textContent = 'Отправить ответ';
      }
    } else offerMessenger();
    form.hidden = true;
    $('#edit').hidden = false;
    $('#rsvp').scrollIntoView();
  });

  // Keep the setting separate from browser permission to start sound.
  const music = $('#music');
  let audio,
    master,
    timer,
    index = 0;
  const chords = [
    [50, 57, 62, 66, 69, 76],
    [45, 52, 61, 64, 69, 73],
    [47, 54, 59, 62, 66, 73],
    [43, 50, 59, 62, 69, 71],
    [40, 47, 59, 64, 67, 74],
    [45, 52, 57, 61, 64, 71],
    [50, 57, 62, 66, 69, 73],
    [43, 50, 57, 62, 66, 69],
  ];
  const notes = [0, 2, 4, 3, 5, 4, 1, 3, 4, 2, 3, 1];
  function bar() {
    const chord = chords[index++ % chords.length];
    notes.forEach((v, i) => {
      const t = audio.currentTime + i * 0.43 + 0.04;
      const hz = 440 * Math.pow(2, (chord[v] - 69) / 12);
      const env = audio.createGain();
      env.connect(master);
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(i === 4 ? 0.085 : 0.053, t + 0.035);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 3.45);
      for (const ratio of [1, 2.002]) {
        const osc = audio.createOscillator(),
          amp = audio.createGain();
        osc.frequency.value = hz * ratio;
        amp.gain.value = ratio === 1 ? 1 : 0.14;
        osc.connect(amp);
        amp.connect(env);
        osc.start(t);
        osc.stop(t + 3.5);
      }
    });
    timer = setTimeout(bar, 5160);
  }

  // iPhone keeps Web Audio quiet when the ring switch is on silent. Asking for the media
  // channel (or, on older iOS, keeping a silent <audio> playing) lets the music through.
  let hush;
  function unmute() {
    if (navigator.audioSession) {
      try {
        navigator.audioSession.type = 'playback';
      } catch {}
      return;
    }
    if (!/iP(hone|ad|od)/.test(navigator.userAgent) && !(navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent)))
      return;
    if (!hush) {
      const rate = 8000,
        n = rate / 2,
        wav = new DataView(new ArrayBuffer(44 + n));
      const text = (at, str) => [...str].forEach((ch, i) => wav.setUint8(at + i, ch.charCodeAt(0)));
      text(0, 'RIFF');
      wav.setUint32(4, 36 + n, true);
      text(8, 'WAVEfmt ');
      wav.setUint32(16, 16, true);
      wav.setUint16(20, 1, true);
      wav.setUint16(22, 1, true);
      wav.setUint32(24, rate, true);
      wav.setUint32(28, rate, true);
      wav.setUint16(32, 1, true);
      wav.setUint16(34, 8, true);
      text(36, 'data');
      wav.setUint32(40, n, true);
      for (let i = 0; i < n; i++) wav.setUint8(44 + i, 128);
      hush = new Audio(URL.createObjectURL(new Blob([wav], { type: 'audio/wav' })));
      hush.loop = true;
      hush.setAttribute('playsinline', '');
      hush.setAttribute('x-webkit-airplay', 'deny');
    }
    hush.play().catch(() => {});
  }
  let enabled = true,
    playing = false;

  // The recorded track, already cut to start at 0:52 of the song. ?music=synth brings back the tune above.
  let song = new URLSearchParams(location.search).get('music') === 'synth' ? '' : 'music/hiders.mp3';
  let deck,
    level,
    heard = false,
    resting = 0;
  // volume moves along an S-curve: barely audible at first, then opening up, then settling
  function glide(to, seconds) {
    const g = level.gain,
      now = audio.currentTime,
      from = g.value;
    g.cancelScheduledValues(now);
    g.setValueAtTime(from, now);
    const steps = 12;
    for (let k = 1; k <= steps; k++) {
      const u = k / steps;
      g.linearRampToValueAtTime(from + (to - from) * u * u * (3 - 2 * u), now + seconds * u);
    }
  }
  function fallback() {
    // without the file the page plays its own tune
    song = '';
    const old = audio;
    audio = deck = level = null;
    old?.close().catch(() => {});
    playing = false;
    if (enabled && !document.hidden) start();
  }
  async function startSong() {
    if (!audio) {
      audio = new (window.AudioContext || window.webkitAudioContext)();
      deck = new Audio(song);
      deck.loop = true;
      deck.preload = 'auto';
      deck.setAttribute('playsinline', '');
      deck.addEventListener('error', fallback, { once: true });
      level = audio.createGain();
      level.gain.value = 0;
      audio.createMediaElementSource(deck).connect(level).connect(audio.destination);
    }
    const ctx = audio;
    if (ctx.state !== 'running') await ctx.resume();
    await deck.play();
    if (audio !== ctx || !enabled || document.hidden) return;
    clearTimeout(resting);
    playing = true;
    music.classList.add('playing');
    music.setAttribute('aria-label', 'Выключить музыку');
    // the first time it swells in slowly; coming back to the page it returns sooner
    glide(0.72, heard ? 2.5 : 9);
    heard = true;
  }
  function stopSong() {
    if (!audio) return;
    glide(0, 0.35);
    clearTimeout(resting);
    resting = setTimeout(() => {
      if (playing) return;
      deck.pause();
      audio.suspend().catch(() => {});
    }, 420);
  }

  function stop() {
    clearTimeout(timer);
    hush?.pause();
    playing = false;
    music.classList.remove('playing');
    if (song) return stopSong();
    if (!audio) return;
    const old = audio;
    old.onstatechange = null;
    master.gain.setTargetAtTime(0, old.currentTime, 0.055);
    audio = null;
    setTimeout(() => old.close().catch(() => {}), 330);
  }
  function play() {
    playing = true;
    music.classList.add('playing');
    music.setAttribute('aria-label', 'Выключить музыку');
    bar();
  }
  async function start() {
    if (!enabled || document.hidden || (playing && audio?.state === 'running')) return;
    unmute();
    if (song) {
      try {
        await startSong();
      } catch (error) {
        // no permission yet: the next tap tries again; a broken file falls back to the tune
        if (error.name !== 'NotAllowedError' && error.name !== 'AbortError') fallback();
      }
      return;
    }
    try {
      if (!audio) {
        audio = new (window.AudioContext || window.webkitAudioContext)();
        master = audio.createGain();
        master.gain.setValueAtTime(0, audio.currentTime);
        master.gain.linearRampToValueAtTime(0.45, audio.currentTime + 3.5);
        audio.onstatechange = () => {
          if (audio?.state === 'running' && !playing && enabled && !document.hidden) play();
        };
        master.connect(audio.destination);
      }
      const ctx = audio;
      if (ctx.state !== 'running') await ctx.resume();
      if (audio !== ctx || playing || ctx.state !== 'running') return;
      play();
    } catch (error) {
      if (error.name === 'NotAllowedError' || !audio) return;
      stop();
      music.textContent = 'Звук недоступен';
      music.disabled = true;
      enabled = false;
    }
  }
  music.setAttribute('aria-label', 'Включить музыку');
  music.onclick = () => {
    if (enabled && !playing) {
      start();
      return;
    }
    enabled = !enabled;
    music.setAttribute('aria-pressed', String(enabled));
    music.setAttribute('aria-label', enabled ? 'Выключить музыку' : 'Включить музыку');
    if (enabled) start();
    else stop();
  };
  for (const type of ['pointerdown', 'touchend', 'click', 'keydown']) {
    document.addEventListener(
      type,
      (event) => {
        if (event.isTrusted && !music.contains(event.target) && enabled && (!playing || audio?.state !== 'running'))
          start();
      },
      { passive: true },
    );
  }
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  window.addEventListener('pagehide', stop);
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) start();
  });
  if (!document.documentElement.hasAttribute('data-sealed')) start();
})();

(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const cover = document.querySelector('#cover');
  const letter = document.querySelector('#letter');
  const reply = document.querySelector('#rsvp');
  // the other designs bring their own movement
  if (!cover || !letter || !reply) return;
  let motion = 0;
  function cancel() {
    cancelAnimationFrame(motion);
    motion = 0;
  }
  for (const name of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
    window.addEventListener(name, cancel, { passive: true });
  }
  // The eased travel belongs to an explicit press. Wheel and touch keep native momentum.
  document.addEventListener('click', (e) => {
    const jump = e.target.closest('a[href^="#"]');
    if (!jump || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button)
      return;
    const target = document.getElementById(jump.hash.slice(1));
    if (!target) return;
    e.preventDefault();
    cancel();
    const from = scrollY,
      top = target.getBoundingClientRect().top + from;
    const delta = Math.min(top, document.documentElement.scrollHeight - innerHeight) - from;
    const start = performance.now();
    const duration = reduced.matches ? 0 : Math.min(990, 520 + Math.abs(delta) * 0.31);
    const step = (now) => {
      const u = duration ? Math.min(1, Math.max(0, (now - start) / duration)) : 1;
      const t = u * u * u * (10 + u * (6 * u - 15));
      window.scrollTo({ top: from + delta * t, behavior: 'instant' });
      if (u < 1) motion = requestAnimationFrame(step);
      else {
        motion = 0;
        target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
        if (location.hash !== jump.hash) history.pushState(null, '', jump.hash);
      }
    };
    step(start);
  });
  const targets = [...document.querySelectorAll('#letter .message,#place,#rsvp .response')];
  const visible = new IntersectionObserver(
    (list) => {
      for (const entry of list)
        if (entry.isIntersecting) {
          const el = entry.target;
          visible.unobserve(el);
          if (!reduced.matches && el.getBoundingClientRect().top > innerHeight * 0.42) {
            el.animate(
              [
                { opacity: 0.55, transform: 'translateY(25px)' },
                { opacity: 1, transform: 'translateY(0)' },
              ],
              { duration: 760, easing: 'cubic-bezier(.15,.64,.19,1)' },
            );
          }
        }
    },
    { threshold: 0.035 },
  );
  targets.forEach((n) => visible.observe(n));
  if (!CSS.supports('animation-timeline: scroll()')) {
    let pending = false;
    const tick = () => {
      pending = false;
      const ratio = reduced.matches ? 0 : Math.max(0, Math.min(scrollY / cover.offsetHeight, 1));
      cover.querySelector('.hero').style.translate = '0 ' + Math.round(ratio * 75) + 'px';
    };
    addEventListener(
      'scroll',
      () => {
        if (!pending && scrollY < innerHeight * 1.5) {
          pending = true;
          requestAnimationFrame(tick);
        }
      },
      { passive: true },
    );
    reduced.addEventListener('change', tick);
  }
})();
