(() => {
  const $ = (s) => document.querySelector(s);
  const name = new URLSearchParams(location.search).get('guest')?.trim().slice(0, 90);
  // short words stay with the next one: «Батразович и\u00a0Залина»
  if (name) $('#guest').textContent = name.replace(/[!,]+$/, '').replace(/ (и|с|в|к|а) /gi, ' $1\u00a0') + '!';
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
    $('#until').textContent = days === 0 ? (left > 0 ? 'сегодня' : 'Сегодня наша свадьба!') : '';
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

  // iPhone can keep page sound quiet when the ring switch is on silent. Asking for the media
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

  // Our own ambient piece (music/ambient.*): slow pad chords in D major with sparse bells, made for
  // the invitation. Its gentle rise and the soft end of each loop are in the file itself, because
  // phones ignore volume set from the page. Ogg Opus where the browser plays it, MP3 elsewhere.
  // It starts loading while the guest looks at the curtain, so it is ready at the first tap.
  const deck = new Audio(
    (document.createElement('audio').canPlayType('audio/ogg; codecs=opus') ? 'music/ambient.ogg' : 'music/ambient.mp3') + '?v=1',
  );
  deck.loop = true;
  deck.preload = 'auto';
  deck.setAttribute('playsinline', '');
  deck.addEventListener('error', unavailable, { once: true });
  let fading = 0;
  // Phones ignore volume set from the page, so there the music pauses at once instead of fading.
  const fades = (() => {
    const probe = new Audio();
    probe.volume = 0.5;
    return probe.volume === 0.5;
  })();

  // the button answers the tap at once; the sound follows as soon as the browser lets it
  function show(on) {
    music.classList.toggle('playing', on);
    music.setAttribute('aria-label', on ? 'Выключить музыку' : 'Включить музыку');
  }

  // a short fade on computers
  function fadeTo(to, ms, done) {
    clearTimeout(fading);
    const from = deck.volume,
      t0 = performance.now();
    const step = () => {
      const u = Math.min(1, (performance.now() - t0) / ms);
      try {
        deck.volume = from + (to - from) * u * u * (3 - 2 * u);
      } catch {}
      if (u < 1) fading = setTimeout(step, 30);
      else done?.();
    };
    step();
  }
  function unavailable() {
    stop();
    enabled = false;
    music.textContent = 'Звук недоступен';
    music.disabled = true;
  }
  function stop() {
    hush?.pause();
    playing = false;
    show(false);
    if (deck.paused) return;
    if (document.hidden || !fades) return deck.pause();
    fadeTo(0, 160, () => playing || deck.pause());
  }
  async function start(pressed) {
    if (!enabled || document.hidden || (playing && !deck.paused)) return;
    if (pressed) show(true);
    unmute();
    try {
      const back = deck.currentTime > 0 && fades;
      clearTimeout(fading);
      deck.volume = back ? 0 : 1;
      await deck.play();
      if (!enabled || document.hidden) return deck.pause();
      playing = true;
      show(true);
      if (back) fadeTo(1, 700);
    } catch (error) {
      if (!playing) show(false);
      // no permission yet: the next tap tries again
      if (error.name !== 'NotAllowedError' && error.name !== 'AbortError') unavailable();
    }
  }
  music.setAttribute('aria-label', 'Включить музыку');
  music.onclick = () => {
    // on, but held back by the browser until now: this tap starts it
    enabled = !(enabled && playing);
    music.setAttribute('aria-pressed', String(enabled));
    if (enabled) start(true);
    else stop();
  };
  for (const type of ['pointerdown', 'touchend', 'click', 'keydown']) {
    document.addEventListener(
      type,
      (event) => {
        if (event.isTrusted && !music.contains(event.target) && enabled && (!playing || deck.paused))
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

// Android saves an .ics file to Downloads with no "add event" sheet, so it gets Google Calendar.
{
  const add = document.querySelector('#place .calendar');
  if (add && /Android/i.test(navigator.userAgent)) {
    const q = new URLSearchParams({
      action: 'TEMPLATE',
      text: 'Свадьба Алимбека и Виктории',
      dates: '20270117T120000Z/20270117T200000Z',
      location: 'Ресторан «Торне», Владикавказ',
      details: 'Сбор гостей в 15:00',
    });
    add.href = 'https://calendar.google.com/calendar/render?' + q;
    add.removeAttribute('download');
    add.target = '_blank';
    add.rel = 'noopener noreferrer';
  }
}
