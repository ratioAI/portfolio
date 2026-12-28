// Titelbild nach Jahreszeit, dazu die Fotos für die Monatsblätter im Kalender.
import { onSwipe, tick } from './touch.js';
import { prefersReducedMotion } from './util.js';

const SEASONS = [
  { name: 'spring', photo: 'rapsfeld', focus: '60% 62%', alt: 'Blühendes Rapsfeld unter blauem Himmel' },
  { name: 'summer', photo: 'waldteich', focus: '60% 70%', alt: 'Teich im Wald mit kleiner Sandbucht' },
  { name: 'autumn', photo: 'waldrand-frost', focus: '60% 62%', alt: 'Wiese mit Raureif in der Morgensonne' },
  { name: 'winter', photo: 'garten-schnee', focus: '62% 62%', alt: 'Verschneiter Garten am Bungalow', tall: 'winterabend' },
];

const MONTH_PHOTOS = [
  ['winterabend', '50% 82%'], ['garten-schnee', '60% 55%'], ['waldrand-frost', '80% 60%'], ['rapsfeld', '20% 70%'],
  ['rapsfeld', '90% 62%'], ['waldteich', '70% 45%'], ['waldteich', '30% 85%'], ['waldteich', '90% 65%'],
  ['waldteich', '20% 45%'], ['waldrand-frost', '50% 45%'], ['waldrand-frost', '20% 65%'], ['garten-schnee', '30% 65%'],
];

export function photoForMonth(month) {
  const [name, focus] = MONTH_PHOTOS[month - 1];
  return { name, focus };
}

function currentSeasonIndex() {
  const month = new Date().getMonth() + 1;
  return month === 12 ? 3 : [3, 0, 1, 2][Math.floor(month / 3)];
}

function createPicture({ photo, tall, focus, alt }) {
  const picture = document.createElement('picture');
  picture.style.setProperty('--focus', focus);
  picture.innerHTML = `
    ${tall ? `<source media="(max-aspect-ratio: 1/1) and (max-width: 700px)" srcset="img/${tall}-1600.webp">` : ''}
    <img src="img/${photo}-1600.webp" alt="${alt}" draggable="false">`;
  return picture;
}

export function initSeasons() {
  const view = document.querySelector('[data-hero-view]');
  const canvas = view.querySelector('[data-hero-air]');
  const tabs = view.querySelector('[data-seasons]');
  const buttons = [...tabs.querySelectorAll('[data-season]')];
  const air = createAir(canvas, document.querySelector('[data-hero-range]'));
  let current = currentSeasonIndex();
  let change = null;

  /** Legt das neue Foto über das alte. Es wird von rechts (1) oder links (-1) aufgedeckt. */
  function beginChange(index, direction) {
    change?.incoming.remove();
    const outgoing = view.querySelector('picture');
    const incoming = createPicture(SEASONS[index]);
    change = { index, direction, incoming, outgoing, progress: 0 };
    reveal(0);
    view.insertBefore(incoming, canvas);
  }

  function reveal(progress) {
    const { incoming, outgoing, direction, index } = change;
    const hidden = (1 - progress) * 100;
    change.progress = progress;
    incoming.style.clipPath = direction > 0 ? `inset(0 0 0 ${hidden}%)` : `inset(0 ${hidden}% 0 0)`;
    incoming.style.transform = `translateX(${direction * (1 - progress) * 14}%)`;
    outgoing.style.transform = `translateX(${-direction * progress * 14}%)`;
    tabs.style.setProperty('--at', current + (index - current) * progress);
  }

  function animateTo(target, onDone) {
    const own = change;
    const from = own.progress;
    const duration = prefersReducedMotion() ? 0 : 250 + 450 * Math.abs(target - from);
    const startedAt = performance.now();
    const step = (now) => {
      if (change !== own) return;
      const time = duration ? Math.min(Math.max((now - startedAt) / duration, 0), 1) : 1;
      reveal(from + (target - from) * (1 - (1 - time) ** 4));
      if (time < 1) requestAnimationFrame(step);
      else onDone();
    };
    requestAnimationFrame(step);
  }

  function completeChange() {
    air.setSeason(SEASONS[change.index].name);
    markTab(change.index);
    animateTo(1, () => {
      change.outgoing.remove();
      change.incoming.removeAttribute('style');
      change.incoming.style.setProperty('--focus', SEASONS[change.index].focus);
      current = change.index;
      change = null;
    });
  }

  function cancelChange() {
    animateTo(0, () => {
      change.incoming.remove();
      change.outgoing.style.transform = '';
      change = null;
    });
  }

  function markTab(index) {
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
  }

  buttons.forEach((button, index) =>
    button.addEventListener('click', async () => {
      if (index === current || change) return;
      const direction = index > current ? 1 : -1;
      beginChange(index, direction);
      await change.incoming.querySelector('img').decode().catch(() => {});
      completeChange();
    }),
  );

  onSwipe(view, {
    ignore: '[data-seasons]',
    onStart(direction) {
      if (change) return false;
      beginChange((current + direction + SEASONS.length) % SEASONS.length, direction);
      return true;
    },
    onMove: reveal,
    onEnd(isDone) {
      if (!isDone) return cancelChange();
      tick();
      completeChange();
    },
  });

  view.insertBefore(createPicture(SEASONS[current]), canvas);
  tabs.style.setProperty('--at', current);
  markTab(current);
  air.setSeason(SEASONS[current].name);
  followTilt(view, air);
  addEventListener('load', preloadPhotos, { once: true });
}

/** Lädt die übrigen Titelbilder vor, damit beim Wischen sofort ein Foto da ist. */
function preloadPhotos() {
  if (navigator.connection?.saveData) return;
  const load = () => SEASONS.forEach(({ photo }) => (new Image().src = `img/${photo}-1600.webp`));
  window.requestIdleCallback ? requestIdleCallback(load) : setTimeout(load, 1500);
}

/** Beim Neigen des Handys verschiebt sich das Bild leicht, und der Schnee treibt mit. */
function followTilt(view, air) {
  const needsPermission = typeof window.DeviceOrientationEvent?.requestPermission === 'function';
  if (!window.DeviceOrientationEvent || needsPermission || prefersReducedMotion()) return;
  addEventListener('deviceorientation', ({ gamma }) => {
    if (gamma === null) return;
    const tilt = Math.min(Math.max(gamma / 25, -1), 1);
    view.style.setProperty('--tilt', tilt.toFixed(2));
    air.setWind(tilt * 70);
  });
}

// Was in der Luft liegt: Pollen, Pappelflaum, Blätter oder Schnee.
const AIR = {
  spring: { count: 34, color: '#ffe98a', size: [1, 2.4], fall: [-6, 6], drift: 22 },
  summer: { count: 22, color: '#ffffff', size: [1.2, 2.6], fall: [-8, 4], drift: 14 },
  autumn: { count: 16, color: '#b5651d', size: [4, 7], fall: [26, 48], drift: 30, leaf: true },
  winter: { count: 110, color: '#ffffff', size: [1, 3.4], fall: [22, 62], drift: 12 },
};

function createAir(canvas, visibleRange) {
  if (prefersReducedMotion()) return { setSeason() {}, setWind() {} };
  const context = canvas.getContext('2d');
  const between = ([low, high]) => low + Math.random() * (high - low);
  let style = null;
  let particles = [];
  let width = 0;
  let height = 0;
  let last = 0;
  let visible = true;
  let wind = 6;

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
  }).observe(visibleRange);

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
      p.x += ((Math.sin(p.phase * p.sway) * style.drift + wind) / width) * seconds;
      if (p.y > 1.03) p.y = -0.03;
      if (p.y < -0.03) p.y = 1.03;
      if (p.x > 1.02) p.x = -0.02;
      if (p.x < -0.02) p.x = 1.02;
      context.globalAlpha = p.alpha;
      context.beginPath();
      if (style.leaf) context.ellipse(p.x * width, p.y * height, p.size, p.size * Math.abs(Math.sin(p.phase * 1.4)) * 0.6 + 0.6, p.phase, 0, 7);
      else context.arc(p.x * width, p.y * height, p.size, 0, 7);
      context.fill();
    }
    requestAnimationFrame(draw);
  }

  return {
    setWind(speed) {
      wind = 6 + speed;
    },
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
