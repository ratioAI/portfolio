// Fotos in groß: seitlich blättern, nach unten ziehen zum Schließen.
import { prefersReducedMotion } from './util.js';

const CLOSE_DISTANCE = 110;

export function initLightbox() {
  const dialog = document.querySelector('[data-lightbox]');
  const track = dialog.querySelector('[data-track]');
  const count = dialog.querySelector('[data-count]');
  const triggers = [...document.querySelectorAll('[data-photo]')];

  const photos = triggers.map((trigger) => {
    const image = new Image();
    image.loading = 'lazy';
    image.src = `img/${trigger.dataset.photo}-1600.webp`;
    image.alt = trigger.querySelector('img').alt;
    image.draggable = false;
    return image;
  });
  track.append(...photos);

  const currentIndex = () => Math.round(track.scrollLeft / track.clientWidth);
  const showCount = () => (count.textContent = `${currentIndex() + 1} von ${photos.length}`);

  function show(index, behavior = 'smooth') {
    track.scrollTo({ left: index * track.clientWidth, behavior });
  }

  /** Lässt das Foto zwischen Seite und Großansicht wachsen, wenn der Browser View Transitions kann. */
  function morph(from, to, change) {
    if (!document.startViewTransition || prefersReducedMotion()) return change();
    from.style.viewTransitionName = 'photo';
    const transition = document.startViewTransition(() => {
      from.style.viewTransitionName = '';
      change();
      to.style.viewTransitionName = 'photo';
    });
    transition.finished.finally(() => (to.style.viewTransitionName = ''));
  }

  async function open(index) {
    photos[index].loading = 'eager';
    await photos[index].decode().catch(() => {});
    morph(triggers[index].querySelector('img'), photos[index], () => {
      dialog.showModal();
      show(index, 'instant');
      showCount();
    });
  }

  function close() {
    const index = currentIndex();
    const trigger = triggers[index];
    if (trigger.parentElement.matches('[data-gallery]')) trigger.scrollIntoView({ behavior: 'instant', inline: 'center', block: 'nearest' });
    morph(photos[index], trigger.querySelector('img'), () => {
      dialog.close();
      followFinger(0);
    });
  }

  function followFinger(distance) {
    track.style.transform = distance ? `translateY(${distance}px) scale(${1 - distance / 2500})` : '';
    dialog.style.setProperty('--shade', distance ? Math.max(1 - distance / 450, 0.3) : 1);
  }

  triggers.forEach((trigger, index) => trigger.addEventListener('click', () => open(index)));
  track.addEventListener('scroll', showCount, { passive: true });
  dialog.querySelector('[data-close]').addEventListener('click', close);
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    close();
  });
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') show(currentIndex() - 1);
    if (event.key === 'ArrowRight') show(currentIndex() + 1);
  });

  let startY = null;
  track.addEventListener('pointerdown', (event) => (startY = event.isPrimary && event.pointerType !== 'mouse' ? event.clientY : null));
  track.addEventListener('pointermove', (event) => {
    if (startY !== null && event.isPrimary) followFinger(Math.max(event.clientY - startY, 0));
  });
  track.addEventListener('pointerup', (event) => {
    if (startY === null) return;
    const isClosing = event.clientY - startY > CLOSE_DISTANCE;
    startY = null;
    if (isClosing) close();
    else followFinger(0);
  });
  track.addEventListener('pointercancel', () => {
    startY = null;
    followFinger(0);
  });
}
