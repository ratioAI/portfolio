import { lerp, clamp, ease } from "./fx.js";

// Planeten auf Bahnen um ein nicht rotierendes (Schwarzschild-)Loch, nach der Allgemeinen Relativitätstheorie.
// Einheiten G = c = M = 1: Horizont bei r = 2, innerste stabile Bahn bei r = 6, Schatten am Himmel bei 3√3.
export const SHADOW = 3 * Math.sqrt(3);
const TAU = 2 * Math.PI;

// Gebundene Bahn zwischen Perizentrum rp und Apozentrum ra.
// Darwin-Form r = p / (1 + e cos χ): bleibt an den Umkehrpunkten glatt, daher reicht die Trapezregel.
export function geodesic(rp, ra, steps = 512) {
  const p = 2 * rp * ra / (rp + ra), e = (ra - rp) / (ra + rp);
  if (p <= 6 + 2 * e) throw new RangeError(`Bahn ${rp}–${ra} ist instabil`);
  const E = Math.sqrt((p - 2 - 2 * e) * (p - 2 + 2 * e) / (p * (p - 3 - e * e)));
  const L = p / Math.sqrt(p - 3 - e * e);
  const radius = x => p / (1 + e * Math.cos(x));
  const dPhi = x => Math.sqrt(p / (p - 6 - 2 * e * Math.cos(x)));
  const dT = x => { const r = radius(x); return E * r * r / (L * (1 - 2 / r)) * dPhi(x); };

  const h = TAU / steps, t = new Float64Array(steps + 1), phi = new Float64Array(steps + 1);
  for (let i = 1; i <= steps; i++) {
    const a = (i - 1) * h, b = i * h;
    t[i] = t[i - 1] + (dT(a) + dT(b)) * h / 2;
    phi[i] = phi[i - 1] + (dPhi(a) + dPhi(b)) * h / 2;
  }
  const period = t[steps], turn = phi[steps];

  // Zustand zur Zeit t eines fernen Beobachters: Radius, Winkel, Geschwindigkeit radial und quer
  function at(time) {
    const n = Math.floor(time / period), rest = time - n * period;
    let lo = 0, hi = steps;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (t[mid] <= rest) lo = mid; else hi = mid;
    }
    const f = (rest - t[lo]) / (t[hi] - t[lo]), x = (lo + f) * h, r = radius(x);
    return {
      r,
      phi: n * turn + phi[lo] + f * (phi[hi] - phi[lo]),
      vr: r * r * e * Math.sin(x) / p / dT(x),
      vt: L * (1 - 2 / r) / (E * r)
    };
  }
  return { rp, ra, p, e, E, L, period, precession: turn - TAU, at };
}

// Bahnelemente aus dem Index, damit jedes neue Projekt von selbst eine Bahn bekommt.
// Innen eng und schnell, außen weit. Lage gestreut über irrationale Schritte:
// open = Blickwinkel auf die Bahnebene (klein: fast von der Kante wie die Scheibe), roll = Drehung im Bild.
export function orbitOf(i, n) {
  const u = n > 1 ? i / (n - 1) : 0, a = (i * .618034) % 1, b = (i * .754878 + .3) % 1, c = (i * .569840 + .5) % 1;
  const rp = 5 + 6 * u, ra = rp + 7 + 10 * a;
  return { ...geodesic(rp, ra), open: .14 + .5 * b * b, roll: (c - .5) * .7, peri: i * 1.7, start: a };
}

const TILT = .14;   // Neigung der Scheibe im Bild, wie im Shader

// Vektor (u, v) in der Bahnebene → Bild (x rechts, y unten) und Tiefe (positiv: vor dem Loch).
// u liegt quer im Bild, v zeigt vom Betrachter weg: Umlauf rechts → hinten → links wie die Scheibe.
function view(o, u, v) {
  const y = -v * Math.sin(o.open), c = Math.cos(o.roll), s = Math.sin(o.roll);
  return { x: u * c - y * s, y: u * s + y * c, depth: -v * Math.cos(o.open) };
}

// Punktlinse: Was im Abstand d hinter dem Loch liegt, erscheint bei b = (β ± √(β² + 16d)) / 2,
// außen (+) und gespiegelt innen (−). Davor (d ≤ 0) wird nichts abgelenkt.
export function lens(x, y, d, sign = 1) {
  if (d <= 0) return sign > 0 ? [x, y] : null;
  const b = Math.hypot(x, y) || 1e-9, k = (b + sign * Math.sqrt(b * b + 16 * d)) / (2 * b);
  return [x * k, y * k];
}

// g = beobachtete / ausgesandte Frequenz: Gravitationsrotverschiebung mal Doppler
export function redshift(o, s) {
  const a = s.phi + o.peri, c = Math.cos(a), sn = Math.sin(a);
  const toward = view(o, s.vr * c - s.vt * sn, s.vr * sn + s.vt * c).depth;
  return (1 - 2 / s.r) / (o.E * (1 - toward));
}

const SPEED = 12;   // Zeit in M pro Sekunde

export function createOrbits(canvas, colors) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const planets = colors.map((color, i) => ({ color, ...orbitOf(i, colors.length) }));
  let width = 0, height = 0, dpr = 1;

  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    width = canvas.clientWidth; height = canvas.clientHeight;
    canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
  }
  resize();
  addEventListener("resize", resize);

  // Ort und Helligkeit eines Planeten. Beim Fallen wird die Bahn zum Horizont hin gestaucht und aufgewickelt.
  // Helligkeit ∝ g³: kommt der Planet auf uns zu, leuchtet er auf
  function locate(o, time, pull, size) {
    const s = o.at(time), r = lerp(s.r, SHADOW * .8, pull), a = s.phi + o.peri + pull * pull * 5;
    const q = view(o, r * Math.cos(a), r * Math.sin(a)), light = clamp(.85 * redshift(o, s) ** 3, .25, 1);
    return { ...q, color: o.color, size: size * (1 + q.depth / 80), alpha: light * (1 - clamp((pull - .6) / .4)) };
  }

  // Rand der Planetenscheibe durch die Linse abbilden: so entstehen Bögen und genau dahinter ein Einsteinring
  function outline(f, sign) {
    const { x, y, depth, size } = f;
    for (let k = 0; k < 24; k++) {
      const a = k / 24 * TAU, pt = lens(x + size * Math.cos(a), y + size * Math.sin(a), -depth, sign);
      if (!pt) return;
      if (k) ctx.lineTo(...pt); else ctx.moveTo(...pt);
    }
    ctx.closePath();
  }

  function planet(f, back) {
    if ((f.depth < 0) !== back) return;
    ctx.globalAlpha = f.alpha;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    outline(f, 1); outline(f, -1);
    ctx.fill("evenodd");
    // Schein, der der Form folgt, auch bei Bögen
    ctx.globalAlpha = f.alpha * .25;
    ctx.strokeStyle = f.color;
    ctx.lineWidth = f.size * 1.6;
    ctx.stroke();
  }

  // time in Sekunden, offset: Lage des Lochs zur Bildmitte in px, shadow: Schattenradius in px
  function draw(time, fall, offset, shadow) {
    canvas.hidden = fall > .7;
    if (canvas.hidden) return;
    const scale = shadow / SHADOW;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.translate(width / 2 + offset.x, height / 2 + offset.y);
    ctx.rotate(TILT);
    ctx.scale(scale, scale);
    ctx.lineJoin = "round";
    const size = clamp(Math.min(width, height) * .0045, 2.2, 3.5) / scale;
    const all = planets.map((o, i) => locate(o, time * SPEED + o.start * o.period, ease(clamp(fall * 2.4 - i * .05)), size));
    // Erst alles hinter dem Loch, dann den Schatten ausstanzen, dann alles davor
    for (const back of [true, false]) {
      for (const f of all) planet(f, back);
      if (!back) continue;
      ctx.globalCompositeOperation = "destination-out";
      ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(0, 0, SHADOW, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = "source-over";
    }
  }
  return { draw };
}
