export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ease = x => x * x * (3 - 2 * x);

// Gemeinsamer Takt: eine einzige requestAnimationFrame-Schleife für alle Effekte.
// Jeder Schritt meldet, ob er noch Frames braucht. Braucht zwei Frames lang keiner mehr einen,
// schläft die Schleife bis zum nächsten wake(), etwa durch Scrollen oder Mausbewegung.
export function createTicker({ onWake = () => {}, onIdle = () => {} } = {}) {
  const steps = new Set();
  let running = false, quiet = 0;
  function tick(now) {
    let busy = false;
    for (const step of [...steps]) if (step(now)) busy = true;
    quiet = busy ? 0 : quiet + 1;
    if (quiet >= 2) { running = false; onIdle(); return; }
    requestAnimationFrame(tick);
  }
  function wake() {
    quiet = 0;
    if (running) return;
    running = true;
    onWake();
    requestAnimationFrame(tick);
  }
  function add(step) {
    steps.add(step);
    wake();
    return () => steps.delete(step);
  }
  return { add, wake };
}

// Buchstaben zerlegen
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

// Text-Scramble
const GLYPHS = "01<>/{}[]#*+=_".split("");
export function scramble(el, duration = 700) {
  const target = el.dataset.text ?? (el.dataset.text = el.textContent);
  const start = performance.now();
  function frame(now) {
    const p = clamp((now - start) / duration);
    const fixed = Math.floor(p * target.length);
    let out = target.slice(0, fixed);
    for (let i = fixed; i < target.length; i++) out += target[i] === " " ? " " : GLYPHS[(Math.random() * GLYPHS.length) | 0];
    el.textContent = out;
    if (p < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// Eigener Cursor
export function initCursor(ticker) {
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
    ticker.wake();
  }, { passive: true });
  addEventListener("scroll", () => update(document.elementFromPoint(p.x, p.y)), { passive: true });
  addEventListener("pointerdown", () => root.classList.add("c-down"));
  addEventListener("pointerup", () => root.classList.remove("c-down"));
  document.addEventListener("pointerleave", () => { ring.style.opacity = dot.style.opacity = 0; });
  document.addEventListener("pointerenter", () => { ring.style.opacity = dot.style.opacity = 1; });
  // Der Ring zieht dem Punkt nach, bis er ihn eingeholt hat
  ticker.add(() => {
    p.rx = lerp(p.rx, p.x, .12); p.ry = lerp(p.ry, p.y, .12);
    ring.style.transform = `translate(${p.rx}px,${p.ry}px)`;
    return Math.abs(p.rx - p.x) + Math.abs(p.ry - p.y) > .1;
  });
  return p;
}

// Magnetische Elemente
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

// Buchstaben weichen aus
export function repel(chars, pointer, ticker, parent = chars[0].parentElement) {
  const parts = chars.map(el => ({ el, x: 0, y: 0, vx: 0, vy: 0, cx: 0, cy: 0 }));
  const measure = () => parts.forEach(p => {
    const r = p.el.getBoundingClientRect();
    p.cx = r.left + r.width / 2 - p.x; p.cy = r.top + r.height / 2 - p.y + scrollY;
  });
  measure(); addEventListener("resize", measure);
  parent.addEventListener("transitionend", measure);
  const RADIUS = 160, FORCE = 2600, K = .09, D = .78;
  let visible = false, dirty = false;
  const onScroll = () => dirty = true;
  addEventListener("scroll", onScroll, { passive: true });
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) { measure(); ticker.wake(); } });
  io.observe(parent);
  // Ein Schritt pro Frame; meldet "fertig", sobald kein Buchstabe sich mehr bewegt
  const off = ticker.add(() => {
    if (!visible) return false;
    if (dirty) { measure(); dirty = false; }
    let moving = false;
    for (const p of parts) {
      const dx = p.cx + p.x - pointer.x, dy = p.cy + p.y - scrollY - pointer.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < RADIUS * RADIUS) {
        // Die Kraft läuft zum Rand hin weich auf null aus; ein harter Schnitt ließe Buchstaben am Rand ewig pendeln
        const fade = (1 - d2 / (RADIUS * RADIUS)) ** 2;
        const d = Math.sqrt(d2) || 1, f = FORCE / (d2 + 900) * fade;
        p.vx += dx / d * f; p.vy += dy / d * f;
      }
      p.vx = (p.vx - p.x * K) * D; p.vy = (p.vy - p.y * K) * D;
      p.x += p.vx; p.y += p.vy;
      if (Math.abs(p.vx) + Math.abs(p.vy) > .01) moving = true;
      p.el.style.transform = Math.abs(p.x) + Math.abs(p.y) < .05 ? "" :
        `translate(${p.x.toFixed(2)}px,${p.y.toFixed(2)}px) rotate(${(p.x * .25).toFixed(2)}deg)`;
    }
    return moving;
  });
  return () => { off(); io.disconnect(); removeEventListener("resize", measure); removeEventListener("scroll", onScroll); };
}

// Ereignishorizont: wächst vom Punkt aus über den Bildschirm oder zieht sich dorthin zusammen
export async function horizon({ x, y }, opening, onPeak) {
  const hole = document.getElementById("horizon");
  const full = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 40 + "px";
  const run = (prop, from, to, duration, easing) => {
    hole.style.setProperty(prop, to);
    return hole.animate({ [prop]: [from, to] }, { duration, easing }).finished;
  };
  hole.style.setProperty("--ox", x + "px");
  hole.style.setProperty("--oy", y + "px");
  hole.hidden = false;
  if (opening) {
    hole.style.opacity = 1;
    await run("--r", "0px", full, 900, "cubic-bezier(.7,0,.25,1)");
    onPeak();
    await run("opacity", 1, 0, 500, "ease-out");
  } else {
    hole.style.setProperty("--r", full);
    await run("opacity", 0, 1, 300, "ease-in");
    onPeak();
    await run("--r", full, "0px", 900, "cubic-bezier(.75,0,.3,1)");
  }
  hole.hidden = true;
}

// 3D-Neigung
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
