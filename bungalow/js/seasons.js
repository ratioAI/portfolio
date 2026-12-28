import { createAir } from './air.js';
import { onSwipe, tick } from './touch.js';
import { prefersReducedMotion } from './util.js';

const PARALLAX_PERCENT = 14;

/** Titelbild mit vier Jahreszeiten: umschalten per Knopf oder mit dem Finger. */
export function initSeasons() {
  const root = document.documentElement;
  const view = document.querySelector('[data-hero-view]');
  const tabs = view.querySelector('[data-seasons]');
  const buttons = [...tabs.querySelectorAll('[data-season]')];
  const pictures = [...view.querySelectorAll('picture')];
  const air = createAir(view.querySelector('[data-hero-air]'), document.querySelector('[data-hero-range]'));
  let current = pictures.findIndex((picture) => picture.dataset.season === root.dataset.season);
  let change = null;

  /** Legt das neue Foto über das alte. Es wird von rechts (1) oder links (-1) aufgedeckt. */
  function beginChange(index, direction) {
    change = { index, direction, progress: 0, incoming: pictures[index], outgoing: pictures[current] };
    change.incoming.classList.add('is-incoming');
    change.outgoing.classList.add('is-outgoing');
    reveal(0);
  }

  function reveal(progress) {
    const { incoming, outgoing, direction, index } = change;
    const hidden = `${(1 - progress) * 100}%`;
    change.progress = progress;
    incoming.style.clipPath = direction > 0 ? `inset(0 0 0 ${hidden})` : `inset(0 ${hidden} 0 0)`;
    incoming.style.transform = `translateX(${direction * (1 - progress) * PARALLAX_PERCENT}%)`;
    outgoing.style.transform = `translateX(${-direction * progress * PARALLAX_PERCENT}%)`;
    moveMark(current + (index - current) * progress);
  }

  function animateTo(target) {
    const from = change.progress;
    const duration = prefersReducedMotion() ? 0 : 250 + 450 * Math.abs(target - from);
    const startedAt = performance.now();
    return new Promise((resolve) => {
      const step = (now) => {
        const time = duration ? Math.min(Math.max((now - startedAt) / duration, 0), 1) : 1;
        reveal(from + (target - from) * (1 - (1 - time) ** 4));
        if (time < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
  }

  async function completeChange() {
    markSeason(change.index);
    await animateTo(1);
    current = change.index;
    endChange();
  }

  async function cancelChange() {
    await animateTo(0);
    endChange();
  }

  function endChange() {
    for (const picture of [change.incoming, change.outgoing]) {
      picture.classList.remove('is-incoming', 'is-outgoing');
      picture.style.clipPath = '';
      picture.style.transform = '';
    }
    change = null;
  }

  /** Die Jahreszeit bestimmt auch die Akzentfarbe der ganzen Seite. */
  function markSeason(index) {
    root.dataset.season = pictures[index].dataset.season;
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    air.setSeason(root.dataset.season);
  }

  function moveMark(position) {
    tabs.style.setProperty('--at', position);
  }

  buttons.forEach((button, index) =>
    button.addEventListener('click', async () => {
      if (index === current || change) return;
      beginChange(index, index > current ? 1 : -1);
      await change.incoming.querySelector('img').decode().catch(() => {});
      completeChange();
    }),
  );

  onSwipe(view, {
    ignore: '[data-seasons]',
    onStart(direction) {
      if (change) return false;
      beginChange((current + direction + pictures.length) % pictures.length, direction);
      return true;
    },
    onMove: reveal,
    onEnd(isDone) {
      if (!isDone) return cancelChange();
      tick();
      completeChange();
    },
  });

  markSeason(current);
  moveMark(current);
  followTilt(view, air);
  loadWhenIdle(pictures);
}

/** Lädt die übrigen Titelbilder nach, damit beim Wischen sofort ein Foto da ist. */
function loadWhenIdle(pictures) {
  if (navigator.connection?.saveData) return;
  const load = () => pictures.forEach((picture) => (picture.querySelector('img').loading = 'eager'));
  const wait = () => (window.requestIdleCallback ? requestIdleCallback(load) : setTimeout(load, 1500));
  if (document.readyState === 'complete') wait();
  else addEventListener('load', wait, { once: true });
}

/** Beim Neigen des Handys verschiebt sich das Bild leicht, und der Schnee treibt mit. */
function followTilt(view, air) {
  const FULL_TILT_DEGREES = 25;
  const needsPermission = typeof window.DeviceOrientationEvent?.requestPermission === 'function';
  if (!window.DeviceOrientationEvent || needsPermission || prefersReducedMotion()) return;
  addEventListener('deviceorientation', ({ beta, gamma }) => {
    if (gamma === null) return;
    const angle = screen.orientation?.angle ?? 0;
    const sideways = angle === 90 ? beta : angle === 270 ? -beta : gamma;
    const tilt = Math.min(Math.max(sideways / FULL_TILT_DEGREES, -1), 1);
    view.style.setProperty('--tilt', tilt.toFixed(2));
    air.setWind(tilt * 70);
  });
}
