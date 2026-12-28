// Leiste am unteren Rand: führt auf Handy und Tablet zum Kalender und danach zum Formular.
import { formatMoney, formatRange } from './util.js';

export function initDock() {
  const dock = document.querySelector('[data-dock]');
  const text = dock.querySelector('[data-dock-text]');
  const link = dock.querySelector('[data-dock-link]');
  const booking = document.querySelector('#belegung');
  const planner = booking.querySelector('[data-planner]');
  const footer = document.querySelector('.footer');
  const form = planner.querySelector('[data-request]');
  let hasDates = false;
  let isQueued = false;

  function shouldShow() {
    const height = window.innerHeight;
    if (footer.getBoundingClientRect().top < height) return false;
    if (hasDates) {
      const { top, bottom } = form.getBoundingClientRect();
      return top > height * 0.7 || bottom < 0;
    }
    const { top, bottom } = booking.getBoundingClientRect();
    return window.scrollY > height * 0.7 && (top > height * 0.75 || bottom < height * 0.25);
  }

  function update() {
    isQueued = false;
    const isVisible = shouldShow();
    dock.classList.toggle('is-visible', isVisible);
    dock.inert = !isVisible;
  }

  function queueUpdate() {
    if (isQueued) return;
    isQueued = true;
    requestAnimationFrame(update);
  }

  link.addEventListener('click', (event) => {
    event.preventDefault();
    (hasDates ? planner : booking).scrollIntoView();
  });
  addEventListener('scroll', queueUpdate, { passive: true });
  addEventListener('resize', queueUpdate);

  return {
    showSelection({ arrival, departure, total }) {
      hasDates = Boolean(arrival && departure);
      text.textContent = hasDates ? [formatRange(arrival, departure), total && formatMoney(total)].filter(Boolean).join(', ') : '';
      link.textContent = hasDates ? 'Weiter' : 'Freie Termine';
      queueUpdate();
    },
  };
}
