// Fotos der Zimmer zum Wischen. Nur das Foto in der Mitte schwenkt.
export function initGallery() {
  const gallery = document.querySelector('[data-gallery]');
  const slides = [...gallery.children];
  const bar = document.querySelector('[data-gallery-bar]');
  const previous = document.querySelector('[data-gallery-prev]');
  const next = document.querySelector('[data-gallery-next]');
  let current = 0;

  const observer = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        target.classList.toggle('is-current', isIntersecting);
        if (isIntersecting) current = slides.indexOf(target);
      }
      previous.disabled = current === 0;
      next.disabled = current === slides.length - 1;
    },
    { threshold: 0.6 },
  );
  slides.forEach((slide) => observer.observe(slide));

  function moveBar() {
    const range = gallery.scrollWidth - gallery.clientWidth;
    const progress = range > 0 ? gallery.scrollLeft / range : 0;
    bar.style.transform = `translateX(${progress * (slides.length - 1) * 100}%)`;
  }

  function show(index) {
    slides[index]?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }

  gallery.addEventListener('scroll', moveBar, { passive: true });
  previous.addEventListener('click', () => show(current - 1));
  next.addEventListener('click', () => show(current + 1));
}
