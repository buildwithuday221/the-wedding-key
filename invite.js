import { drawOpening, progress } from './key.js?v=8';
const $ = (s) => document.querySelector(s);
const root = document.documentElement,
  cover = $('#cover'),
  main = $('main');
const music = $('#song'),
  sound = $('#sound');
// Switch to editable script automatically if the couple's names are changed.
for (const title of document.querySelectorAll('h1,.invitation > div .script')) {
  if (title.textContent.trim() === 'Arthur & Lilit') title.classList.add('lettered');
}
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
history.scrollRestoration = 'manual';
scrollTo(0, 0);
function soundState() {
  sound.classList.toggle('muted', music.paused);
  sound.setAttribute('aria-label', music.paused ? 'Play music' : 'Pause music');
}
function play() {
  music.play().catch(soundState);
}
sound.addEventListener('click', () => (music.paused ? play() : music.pause()));
music.addEventListener('play', soundState);
music.addEventListener('pause', soundState);
const back = $('#back');
// Keep the top controls clear of the fields and the scrolling artwork.
let previousY = 0;
window.addEventListener(
  'scroll',
  () => {
    if (scrollY <= 12 || scrollY < previousY - 3) root.classList.remove('reading');
    else if (scrollY > previousY + 3) root.classList.add('reading');
    previousY = scrollY;
  },
  { passive: true },
);
let playback;
let guided = false;
function takeControl(event) {
  if (!cover.hidden || event.target.closest?.('#sound')) return;
  guided = false;
}
for (const event of ['pointerdown', 'touchstart', 'wheel', 'keydown']) {
  window.addEventListener(event, takeControl, { passive: true });
}
$('form').addEventListener('focusin', takeControl);

// Each swipe in the recording has a separate start, stop and rest.
// Targets are relative to the guest's viewport and actual text layout.
function scrollCues() {
  const at = (selector, fraction) => {
    const el = $(selector);
    // Layout offsets exclude the translateY applied by the reveal effect.
    let y = 0;
    for (let e = el; e; e = e.offsetParent) y += e.offsetTop;
    return y - innerHeight * fraction;
  };
  return [
    [11.24, 12.09, at('.invitation', 0.33)],
    [13.16, 13.7, at('.invitation', 0.017)],
    [14.18, 14.97, at('.portrait', 0.025)],
    [15.77, 16.4, at('.countdown', 0.094)],
    [17.67, 17.97, at('.countdown', -0.025)],
    [18.08, 18.8, at('.timeline', 0.032)],
    [19.18, 19.66, at('.dress', 0.54)],
    [20.26, 20.86, at('.dress', 0.276)],
    [21.32, 22.17, at('.light', 0.18)],
    [22.44, 22.96, at('.light', 0.055)],
    [23.82, 24.43, at('form', -0.008)],
    [25.1, 25.62, document.documentElement.scrollHeight - innerHeight],
  ];
}

function scrollPosition(cues, seconds) {
  let from = 0;
  for (const [start, end, target] of cues) {
    const to = Math.max(from, target);
    if (seconds < start) return from;
    if (seconds <= end) return from + (to - from) * progress(seconds, start, end);
    from = to;
  }
  return from;
}

// Use audio presentation time, including buffering, for the first pass.
// A blocked or unavailable audio file must never trap a guest on the cover.
function reelClock() {
  const tappedAt = Number(cover.dataset.started);
  let last = 0,
    movedAt = tappedAt,
    fallback;
  return () => {
    const now = performance.now();
    const seconds = music.currentTime;
    if (fallback !== undefined) return (now - fallback) / 1000;
    if (seconds < last - 0.5) return 27.5;
    if (seconds > last) {
      movedAt = now;
      last = seconds;
    }
    // Let the first lift respond even while the browser buffers the song.
    // Ease back onto the soundtrack before the key reaches the lock.
    const lag = Math.max(0, (now - tappedAt) / 1000 - last);
    const lead = 0.6 * (1 - Math.exp(-lag / 0.6));
    const elapsed = last + lead * (1 - progress(last, 0, 1.5));
    if (music.error || music.paused || now - movedAt > 1800) fallback = now - elapsed * 1000;
    return elapsed;
  };
}
function openInvitation() {
  for (const clip of document.querySelectorAll('video')) {
    clip.muted = true;
    if (!reduced.matches) clip.play().catch(() => {});
  }
  function reveal() {
    cover.hidden = true;
    main.inert = false;
    back.hidden = sound.hidden = false;
    soundState();
    root.classList.remove('locked');
    $('header').focus({ preventScroll: true });
  }
  if (reduced.matches) {
    reveal();
    return;
  }
  const elapsed = reelClock();
  guided = true;
  let cues, width, height, contentHeight;
  function frame() {
    const seconds = elapsed();
    if (!cover.hidden) {
      drawOpening(cover, seconds);
      if (seconds >= 8.72) reveal();
    }
    if (!root.classList.contains('titled') && seconds >= 9.02) root.classList.add('titled');
    if (!cover.hidden || seconds < 9.02) {
      playback = requestAnimationFrame(frame);
      return;
    }
    if (!guided) return;
    if (
      !cues ||
      width !== innerWidth ||
      height !== innerHeight ||
      contentHeight !== root.scrollHeight
    ) {
      contentHeight = root.scrollHeight;
      cues = scrollCues();
      width = innerWidth;
      height = innerHeight;
    }
    const target = scrollPosition(cues, seconds);
    scrollTo(0, seconds >= cues.at(-1)[1] ? root.scrollHeight : target);
    if (seconds < cues.at(-1)[1]) playback = requestAnimationFrame(frame);
  }
  playback = requestAnimationFrame(frame);
}
cover.addEventListener('unlock', openInvitation);
if (cover.dataset.started) openInvitation();
function closeInvitation() {
  cancelAnimationFrame(playback);
  guided = false;
  delete cover.dataset.started;
  drawOpening(cover, 0);
  scrollTo(0, 0);
  for (const clip of document.querySelectorAll('audio,video')) {
    clip.pause();
    clip.currentTime = 0;
  }
  sound.hidden = back.hidden = true;
  main.inert = true;
  root.classList.remove('opening', 'titled', 'reading');
  root.classList.add('locked');
  cover.hidden = false;
  cover.focus({ preventScroll: true });
  document.querySelectorAll('[data-show]').forEach((el) => {
    el.classList.remove('seen');
    observer.observe(el);
  });
}
back.addEventListener('click', closeInvitation);
$('#replay').addEventListener('click', closeInvitation);

const observer = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('seen');
        observer.unobserve(entry.target);
      }
    }
  },
  { rootMargin: '0px 0px -6% 0px' },
);
document.querySelectorAll('[data-show]').forEach((el) => observer.observe(el));
const wedding = Date.parse($('#reception').dateTime);
function tick() {
  const seconds = Math.max(0, Math.floor((wedding - Date.now()) / 1000));
  const values = [
    Math.floor(seconds / 86400),
    Math.floor(seconds / 3600) % 24,
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ];
  document
    .querySelectorAll('.clock span')
    .forEach((el, i) => (el.textContent = String(values[i]).padStart(2, '0')));
}
tick();
setInterval(tick, 1000);
const form = $('form'),
  fields = form.elements,
  status = $('#status');
const count = fields.guests;
let lastCount = '';
function clearError() {
  $('#field-error')?.remove();
  form.querySelector('[aria-describedby]')?.removeAttribute('aria-describedby');
  status.textContent = '';
  form.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
}
form.addEventListener('input', clearError);
form.addEventListener('change', (event) => {
  if (event.target.name !== 'choice') return;
  const absent = fields.choice.value === 'no';
  if (absent) lastCount = count.value;
  count.required = !absent;
  count.value = absent ? '0' : count.value === '0' ? lastCount : count.value;
});
count.addEventListener('focus', () => {
  if (count.value === '0') count.select();
});
count.addEventListener('input', () => {
  if (fields.choice.value === 'no' && /^[1-9]\d*$/.test(count.value)) {
    fields.choice.value = 'yes';
    count.required = true;
  }
});
count.addEventListener('blur', () => {
  if (fields.choice.value === 'no') count.value = '0';
});
fields.guest.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.isComposing) {
    event.preventDefault();
    count.focus();
  }
});
function invalid(field, message) {
  clearError();
  field.setAttribute('aria-invalid', 'true');
  const note = document.createElement('small');
  note.id = 'field-error';
  note.className = 'error';
  note.textContent = message;
  field.setAttribute('aria-describedby', note.id);
  (field.closest('fieldset') || field.closest('label')).append(note);
  field.focus();
  field.scrollIntoView({ block: 'center' });
}
let id = crypto.randomUUID();
try {
  id = localStorage.getItem('reply') || id;
} catch {}
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const choice = fields.choice.value;
  const data = {
    id,
    name: fields.guest.value.trim(),
    choice,
    size: choice === 'yes' ? Number(fields.guests.value) : 0,
  };
  if (!data.name) return invalid(fields.guest, 'Please enter your name.');
  if (!choice) return invalid(fields.choice[0], 'Please choose whether you can attend.');
  if (choice === 'yes' && !/^(?:[1-9]|1[0-9]|20)$/.test(count.value.trim()))
    return invalid(count, 'Please enter a guest count from 1 to 20.');
  const submit = $('form button');
  submit.disabled = true;
  status.textContent = 'Sending…';
  try {
    const result = await fetch(form.action, {
      credentials: 'omit',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (result.status !== 204) throw new Error();
    try {
      localStorage.setItem('reply', id);
    } catch {}
    status.textContent =
      choice === 'yes'
        ? 'Thank you! We’ll see you in September.'
        : 'Thank you for letting us know. You’ll be missed.';
    submit.textContent = 'Update RSVP';
  } catch {
    status.textContent = 'Your reply wasn’t saved. Please try again.';
  } finally {
    submit.disabled = false;
  }
});
$('#share').addEventListener('click', async () => {
  const url = $('link[rel=canonical]').href;
  try {
    if (navigator.share) {
      await navigator.share({ title: document.title, url });
      return;
    }
  } catch (error) {
    if (error.name === 'AbortError') return;
  }
  try {
    await navigator.clipboard.writeText(url);
    $('#copied').textContent = 'Invitation link copied.';
  } catch {
    $('#copied').textContent = url;
  }
});
