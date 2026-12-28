// Fotos in groß ansehen. Das Bild wächst aus der Seite heraus, wenn der Browser View Transitions kann.
import { prefersReducedMotion } from './util.js';

export function initLightbox() {
  const dialog = document.querySelector('[data-lightbox]');
  const image = dialog.querySelector('img');
  const text = dialog.querySelector('p');
  const triggers = [...document.querySelectorAll('[data-photo]')];
  let index = 0;

  function load(next) {
    index = (next + triggers.length) % triggers.length;
    const source = triggers[index].querySelector('img');
    image.src = `img/${triggers[index].dataset.photo}-1600.webp`;
    image.alt = source.alt;
    text.textContent = source.alt;
    return image.decode().catch(() => {});
  }

  function transition(from, to, change) {
    if (!document.startViewTransition || prefersReducedMotion()) return change();
    from.style.viewTransitionName = 'photo';
    const running = document.startViewTransition(() => {
      from.style.viewTransitionName = '';
      change();
      to.style.viewTransitionName = 'photo';
    });
    running.finished.finally(() => (to.style.viewTransitionName = ''));
  }

  async function open(position) {
    await load(position);
    transition(triggers[position].querySelector('img'), image, () => dialog.showModal());
  }

  function close() {
    transition(image, triggers[index].querySelector('img'), () => dialog.close());
  }

  triggers.forEach((trigger, position) => trigger.addEventListener('click', () => open(position)));
  dialog.querySelector('[data-prev]').addEventListener('click', () => load(index - 1));
  dialog.querySelector('[data-next]').addEventListener('click', () => load(index + 1));
  dialog.querySelector('[data-close]').addEventListener('click', close);
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    close();
  });
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') load(index - 1);
    if (event.key === 'ArrowRight') load(index + 1);
  });

  let touchStart = null;
  image.addEventListener('pointerdown', (event) => (touchStart = event.clientX));
  image.addEventListener('pointerup', (event) => {
    const distance = event.clientX - (touchStart ?? event.clientX);
    if (Math.abs(distance) > 50) load(index + (distance < 0 ? 1 : -1));
    touchStart = null;
  });
  image.draggable = false;
  image.style.touchAction = 'pan-y pinch-zoom';
}
