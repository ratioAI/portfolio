import { prefersReducedMotion } from './util.js';

// Was in der Luft liegt: Pollen, Pappelflaum, Blätter oder Schnee.
const AIR = {
  spring: { count: 34, color: '#ffe98a', size: [1, 2.4], fall: [-6, 6], drift: 22 },
  summer: { count: 22, color: '#ffffff', size: [1.2, 2.6], fall: [-8, 4], drift: 14 },
  autumn: { count: 16, color: '#b5651d', size: [4, 7], fall: [26, 48], drift: 30, leaf: true },
  winter: { count: 110, color: '#ffffff', size: [1, 3.4], fall: [22, 62], drift: 12 },
};

export function createAir(canvas, visibleRange) {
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
