/* =========================================================
   Wiederverwendbare Effekte. Jede Funktion ist für sich verständlich und hängt
   nur an Klassen oder data-Attributen im HTML.
     splitChars   Text in einzelne Buchstaben zerlegen
     scramble     Text "entschlüsselt" sich aus Zufallszeichen
     initCursor   eigener Cursor mit Punkt und trägem Ring
     magnetic     Elemente werden vom Cursor leicht angezogen
     repel        Buchstaben weichen dem Cursor aus und federn zurück (gibt eine Stopp-Funktion zurück)
     warp         Hyperspace-Sprung über den ganzen Bildschirm
     tilt         3D-Neigung von Screenshots zur Maus
   ========================================================= */

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/* ---------- Buchstaben zerlegen ----------
   Aus "Fink" wird <span class="ch"><span class="ch-in">F</span></span>...
   Zwei Ebenen: die äußere bewegt der Scroll-Effekt, die innere der Einflug beim Start.
   So kommen sich die beiden transform-Werte nicht in die Quere. */
export function splitChars(el) {
  const text = el.textContent;
  el.textContent = "";
  return [...text].map(c => {
    const outer = document.createElement("span"), inner = document.createElement("span");
    outer.className = "ch"; inner.className = "ch-in";
    inner.textContent = c;
    outer.appendChild(inner); el.appendChild(outer);
    return outer;
  });
}

/* ---------- Text-Scramble ----------
   Jedes Zeichen zeigt erst zufällige Glyphen und rastet dann von links nach rechts ein. */
const GLYPHS = "01<>/{}[]#*+=_".split("");
export function scramble(el, duration = 700) {
  const target = el.dataset.text ?? (el.dataset.text = el.textContent);
  const start = performance.now();
  function frame(now) {
    const p = clamp((now - start) / duration);
    const fixed = Math.floor(p * target.length);          // so viele Zeichen sind schon fertig
    let out = target.slice(0, fixed);
    for (let i = fixed; i < target.length; i++) out += target[i] === " " ? " " : GLYPHS[(Math.random() * GLYPHS.length) | 0];
    el.textContent = out;
    if (p < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

/* ---------- Eigener Cursor ----------
   Punkt sitzt genau auf der Maus, der Ring folgt mit Lerp (12 % des Restwegs pro Frame).
   Zustände als Klassen am <html>: c-link (über Links), c-view (über Projekten und Screenshots). */
export function initCursor() {
  const root = document.documentElement;
  root.classList.add("has-cursor");
  const dot = document.querySelector(".cursor-dot"), ring = document.querySelector(".cursor-ring");
  const p = { x: innerWidth / 2, y: innerHeight / 2, rx: innerWidth / 2, ry: innerHeight / 2 };
  // Zustand aus dem Element unter dem Cursor ableiten
  function update(target) {
    const view = target?.closest?.("[data-view]");
    const link = !view && target?.closest?.("a,button,[data-magnetic]");
    root.classList.toggle("c-view", !!view);
    root.classList.toggle("c-link", !!link);
  }
  addEventListener("pointermove", e => {
    p.x = e.clientX; p.y = e.clientY;
    dot.style.transform = `translate(${p.x}px,${p.y}px)`;
    update(e.target);
  }, { passive: true });
  // Beim Scrollen bewegt sich die Seite unter der stillstehenden Maus: dann neu nachschauen
  addEventListener("scroll", () => update(document.elementFromPoint(p.x, p.y)), { passive: true });
  addEventListener("pointerdown", () => root.classList.add("c-down"));
  addEventListener("pointerup", () => root.classList.remove("c-down"));
  document.addEventListener("pointerleave", () => { ring.style.opacity = dot.style.opacity = 0; });
  document.addEventListener("pointerenter", () => { ring.style.opacity = dot.style.opacity = 1; });
  (function loop() {
    p.rx = lerp(p.rx, p.x, .12); p.ry = lerp(p.ry, p.y, .12);
    ring.style.transform = `translate(${p.rx}px,${p.ry}px)`;
    requestAnimationFrame(loop);
  })();
  return p;   // aktuelle Mausposition für andere Effekte
}

/* ---------- Magnetische Elemente ----------
   Solange die Maus in der Nähe ist, wandert das Element ein Drittel des Abstands zur Maus.
   Beim Verlassen springt es mit einer CSS-Transition zurück. */
export function magnetic(selector = "[data-magnetic]", strength = .3) {
  for (const el of document.querySelectorAll(selector)) {
    el.style.transition = "transform .5s cubic-bezier(.2,.7,.1,1)";
    el.addEventListener("pointermove", e => {
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      el.style.transition = "transform .15s linear";
      el.style.transform = `translate(${dx * strength}px,${dy * strength}px)`;
    });
    el.addEventListener("pointerleave", () => {
      el.style.transition = "transform .7s cubic-bezier(.2,.7,.1,1)";
      el.style.transform = "";
    });
  }
}

/* ---------- Buchstaben weichen aus ----------
   Kleine Physik pro Buchstabe: Abstoßung vom Cursor plus Feder zurück zur Ruheposition plus Dämpfung.
       a = Abstoßung - k · Auslenkung - d · Geschwindigkeit
   Das ist dieselbe Formel wie bei einem gedämpften Federpendel. */
export function repel(chars, pointer) {
  const parts = chars.map(el => ({ el, x: 0, y: 0, vx: 0, vy: 0, cx: 0, cy: 0 }));
  const measure = () => parts.forEach(p => {
    const r = p.el.getBoundingClientRect();
    p.cx = r.left + r.width / 2 - p.x; p.cy = r.top + r.height / 2 - p.y + scrollY;  // Ruheposition im Dokument
  });
  const parent = chars[0].parentElement;
  measure(); addEventListener("resize", measure);
  parent.addEventListener("transitionend", measure);     // nach dem Einblenden steht der Text woanders
  const RADIUS = 160, FORCE = 2600, K = .09, D = .78;
  let visible = false, running = true;
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) measure(); });
  io.observe(parent);
  (function loop() {
    if (!running) return;
    if (visible) for (const p of parts) {
      const dx = p.cx + p.x - pointer.x, dy = p.cy + p.y - scrollY - pointer.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < RADIUS * RADIUS) {
        const d = Math.sqrt(d2) || 1, f = FORCE / (d2 + 900);
        p.vx += dx / d * f; p.vy += dy / d * f;
      }
      p.vx = (p.vx - p.x * K) * D; p.vy = (p.vy - p.y * K) * D;
      p.x += p.vx; p.y += p.vy;
      p.el.style.transform = Math.abs(p.x) + Math.abs(p.y) < .05 ? "" :
        `translate(${p.x.toFixed(2)}px,${p.y.toFixed(2)}px) rotate(${(p.x * .25).toFixed(2)}deg)`;
    }
    requestAnimationFrame(loop);
  })();
  // Aufräumen, wenn die Buchstaben neu erzeugt werden (z. B. beim Sprachwechsel)
  return () => { running = false; io.disconnect(); removeEventListener("resize", measure); };
}

/* ---------- Hyperspace-Sprung ----------
   Lichtstreifen schießen aus einem Fluchtpunkt heraus. Auf dem Höhepunkt (onPeak) springt die Seite,
   danach läuft der Tunnel aus. Tempo steigt quadratisch an und fällt weich ab. */
const warpCanvas = document.getElementById("warp"), wctx = warpCanvas.getContext("2d");
let warping = false;
export function warp(cx, cy, onPeak) {
  if (warping) return;
  warping = true;
  const dpr = Math.min(devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight;
  warpCanvas.width = w * dpr; warpCanvas.height = h * dpr; wctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  warpCanvas.classList.add("on");
  const COLORS = ["#ecebe6", "#ecebe6", "#ecebe6", "#ffb25e", "#8aaaff"];
  const streaks = Array.from({ length: 360 }, () => ({ a: Math.random() * Math.PI * 2, d: Math.random(), c: COLORS[(Math.random() * 5) | 0] }));
  const TOTAL = 1000, PEAK = 450, start = performance.now();
  let peaked = false, last = start;
  function frame(now) {
    const ms = now - start, dt = Math.min(now - last, 50) / 1000; last = now;
    const speed = ms < PEAK ? (ms / PEAK) ** 2 : 1 - ((ms - PEAK) / (TOTAL - PEAK)) ** .7;
    const fx = ms < PEAK ? cx : w / 2, fy = ms < PEAK ? cy : h / 2, maxR = Math.hypot(w, h);
    wctx.clearRect(0, 0, w, h);
    wctx.globalAlpha = Math.min(1, speed * 1.2) * .94;
    wctx.fillStyle = "#03040a"; wctx.fillRect(0, 0, w, h);
    wctx.lineCap = "round";
    for (const s of streaks) {
      s.d += (.15 + s.d) * speed * dt * 2.2;                 // außen schneller: Perspektive
      if (s.d > 1.1) s.d = Math.random() * .08;
      const r1 = s.d * s.d * maxR * .7, r2 = r1 * (1 + speed * 1.1) + 1, c = Math.cos(s.a), si = Math.sin(s.a);
      wctx.globalAlpha = Math.min(1, speed * 1.3) * (.35 + s.d * .65);
      wctx.strokeStyle = s.c; wctx.lineWidth = .6 + s.d * 1.8;
      wctx.beginPath(); wctx.moveTo(fx + c * r1, fy + si * r1); wctx.lineTo(fx + c * r2, fy + si * r2); wctx.stroke();
    }
    if (ms >= PEAK && !peaked) { peaked = true; onPeak(); }
    if (ms < TOTAL) requestAnimationFrame(frame);
    else { wctx.clearRect(0, 0, w, h); warpCanvas.classList.remove("on"); warping = false; }
  }
  requestAnimationFrame(frame);
}

/* ---------- 3D-Neigung ----------
   Mausposition im Bild (0 bis 1) wird zu höchstens 6 Grad Neigung, der Lichtfleck wandert mit.
   Ein Listener am Container reicht für alle Bilder (Event Delegation). */
export function tilt(container, max = 6) {
  container.addEventListener("pointermove", e => {
    const el = e.target.closest(".shot");
    if (!el) return;
    const r = el.getBoundingClientRect(), u = (e.clientX - r.left) / r.width, v = (e.clientY - r.top) / r.height;
    el.classList.add("tilt");
    el.style.setProperty("--ry", ((u - .5) * 2 * max).toFixed(2) + "deg");
    el.style.setProperty("--rx", ((.5 - v) * 2 * max).toFixed(2) + "deg");
    el.style.setProperty("--gx", (u * 100).toFixed(1) + "%");
    el.style.setProperty("--gy", (v * 100).toFixed(1) + "%");
  });
  container.addEventListener("pointerout", e => {
    const el = e.target.closest(".shot");
    if (el && !el.contains(e.relatedTarget)) { el.classList.remove("tilt"); el.style.removeProperty("--rx"); el.style.removeProperty("--ry"); }
  });
}
