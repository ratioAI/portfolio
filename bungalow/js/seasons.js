// Titelbild nach Jahreszeit, dazu die Fotos für die Monatsblätter im Kalender.
import { prefersReducedMotion } from './util.js';

const SEASONS = {
  spring: { photo: 'rapsfeld', caption: 'Rapsblüte bei Schmannewitz', focus: '60% 62%', alt: 'Blühendes Rapsfeld unter blauem Himmel, dahinter Wald' },
  summer: { photo: 'waldteich', caption: 'Teich im Wald in der Nähe', focus: '60% 70%', alt: 'Teich im Wald mit kleiner Sandbucht' },
  autumn: { photo: 'waldrand-frost', caption: 'Erster Raureif am Waldrand', focus: '60% 62%', alt: 'Wiese mit Raureif, dahinter Bäume in der Morgensonne' },
  winter: { photo: 'garten-schnee', caption: 'Blick in den verschneiten Garten', focus: '62% 62%', alt: 'Verschneiter Garten mit Hecken und Bäumen, vom Vordach aus gesehen', tall: 'winterabend' },
};

const MONTH_PHOTOS = [
  ['winterabend', '50% 82%'], ['garten-schnee', '60% 55%'], ['waldrand-frost', '80% 60%'], ['rapsfeld', '20% 70%'],
  ['rapsfeld', '90% 62%'], ['waldteich', '70% 45%'], ['waldteich', '30% 85%'], ['waldteich', '90% 65%'],
  ['waldteich', '20% 45%'], ['waldrand-frost', '50% 45%'], ['waldrand-frost', '20% 65%'], ['garten-schnee', '30% 65%'],
];

export function photoForMonth(month) {
  const [name, focus] = MONTH_PHOTOS[month - 1];
  return { name, focus };
}

function currentSeason() {
  const month = new Date().getMonth() + 1;
  if (month <= 2 || month === 12) return 'winter';
  if (month <= 5) return 'spring';
  return month <= 8 ? 'summer' : 'autumn';
}

export function initSeasons() {
  const view = document.querySelector('[data-hero-view]');
  const caption = view.querySelector('[data-hero-caption]');
  const buttons = [...view.querySelectorAll('[data-season]')];
  const air = createAir(view.querySelector('[data-hero-air]'));
  let active = null;

  function show(name) {
    if (name === active) return;
    const season = SEASONS[name];
    const previous = view.querySelectorAll('picture');
    const picture = document.createElement('picture');
    picture.style.setProperty('--focus', season.focus);
    picture.innerHTML = `
      ${season.tall ? `<source media="(max-width: 600px)" srcset="img/${season.tall}-1600.webp">` : ''}
      <img src="img/${season.photo}-1600.webp" alt="${season.alt}" fetchpriority="high">`;
    if (active) picture.classList.add('is-new');
    active = name;

    const image = picture.querySelector('img');
    const reveal = () => {
      view.insertBefore(picture, view.querySelector('canvas'));
      setTimeout(() => previous.forEach((old) => old.remove()), 1200);
    };
    image.decode().then(reveal, reveal);

    caption.textContent = season.caption;
    buttons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.season === name)));
    air.setSeason(name);
  }

  buttons.forEach((button) => button.addEventListener('click', () => show(button.dataset.season)));
  show(currentSeason());
}

// Was in der Luft liegt: Pollen, Pappelflaum, Blätter oder Schnee.
const AIR = {
  spring: { count: 34, color: '#ffe98a', size: [1, 2.4], fall: [-6, 6], drift: 22 },
  summer: { count: 22, color: '#ffffff', size: [1.2, 2.6], fall: [-8, 4], drift: 14 },
  autumn: { count: 16, color: '#b5651d', size: [4, 7], fall: [26, 48], drift: 30, leaf: true },
  winter: { count: 110, color: '#ffffff', size: [1, 3.4], fall: [22, 62], drift: 12 },
};

function createAir(canvas) {
  if (prefersReducedMotion()) return { setSeason() {} };
  const context = canvas.getContext('2d');
  const between = ([low, high]) => low + Math.random() * (high - low);
  let style = null;
  let particles = [];
  let width = 0;
  let height = 0;
  let last = 0;
  let visible = true;

  new ResizeObserver(() => {
    const scale = Math.min(devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = width * scale;
    canvas.height = height * scale;
    context.setTransform(scale, 0, 0, scale, 0, 0);
  }).observe(canvas);

  new IntersectionObserver(([entry]) => {
    const wasVisible = visible;
    visible = entry.isIntersecting;
    if (visible && !wasVisible) requestAnimationFrame(start);
  }).observe(canvas);

  function start(now) {
    last = now;
    draw(now);
  }

  function draw(now) {
    if (!visible) return;
    const seconds = Math.min((now - last) / 1000, 0.05);
    last = now;
    context.clearRect(0, 0, width, height);
    context.fillStyle = style.color;
    for (const p of particles) {
      p.phase += seconds;
      p.y += (p.fall / height) * seconds;
      p.x += ((Math.sin(p.phase * p.sway) * style.drift + 6) / width) * seconds;
      if (p.y > 1.03) p.y = -0.03;
      if (p.y < -0.03) p.y = 1.03;
      if (p.x > 1.02) p.x = -0.02;
      context.globalAlpha = p.alpha;
      context.beginPath();
      if (style.leaf) context.ellipse(p.x * width, p.y * height, p.size, p.size * Math.abs(Math.sin(p.phase * 1.4)) * 0.6 + 0.6, p.phase, 0, 7);
      else context.arc(p.x * width, p.y * height, p.size, 0, 7);
      context.fill();
    }
    requestAnimationFrame(draw);
  }

  return {
    setSeason(name) {
      const isFirst = style === null;
      style = AIR[name];
      particles = Array.from({ length: style.count }, () => ({
        x: Math.random(), y: Math.random(), size: between(style.size), fall: between(style.fall),
        sway: 0.4 + Math.random() * 0.8, phase: Math.random() * 9, alpha: 0.5 + Math.random() * 0.45,
      }));
      if (isFirst) requestAnimationFrame(start);
    },
  };
}
