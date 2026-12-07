/* =========================================================
   Alexander Fink · Portfolio: Hauptskript
   Ablauf:
     1. Einstellungen und Hilfen       2. Inhalte aus data.js erzeugen
     3. Sprache                        4. Ladebildschirm und Start
     5. Eine Scroll-Schleife für alles: Fall ins Loch, Wort-Text, Galerie, Laufband
     6. Index-Vorschau am Cursor       7. Lightbox, Erdbewegung
   Ein ES-Modul: wird automatisch "defer" geladen, das HTML ist also schon da.
   ========================================================= */
import { PROJECTS, STACK } from "./data.js";
import { createBlackHole } from "./blackhole.js";
import { lerp, clamp, splitChars, scramble, initCursor, magnetic, repel, warp, tilt } from "./fx.js";

/* ---------- 1. Einstellungen und Hilfen ---------- */
const $ = id => document.getElementById(id);
const root = document.documentElement;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
const wide = () => innerWidth > 860;
const horizontal = () => wide() && !reducedMotion;      // waagerechte Galerie nur auf großen Bildschirmen
const esc = s => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
let lang = "de";
const t = v => typeof v === "string" ? v : v[lang];
const fmt = (n, d = 1) => n.toLocaleString(lang === "de" ? "de-DE" : "en-US", { minimumFractionDigits: d, maximumFractionDigits: d });

/* ---------- 2. Inhalte erzeugen ---------- */
function rowHtml(p, i) {
  return `<li class="row" style="--c:${p.color}">
    <a href="#p-${p.id}" data-view="open" data-i="${i}">
      <span class="row-num">${String(i + 1).padStart(2, "0")}</span>
      <span class="row-name">${esc(t(p.name))}</span>
      <span class="row-meta"><b>${esc(t(p.status))}</b>${p.stack.slice(0, 3).map(esc).join(" · ")}</span>
    </a></li>`;
}
function panelHtml(p, i) {
  const points = p.points[lang].map(x => `<li>${esc(x)}</li>`).join("");
  const links = p.links.map(([l, u]) => `<a href="${esc(u)}" data-magnetic>${esc(l)} ↗</a>`).join("");
  const shots = p.shots.map(([src, cap]) => `<figure>
      <button type="button" class="shot" data-src="${src}" data-cap="${esc(t(cap))}" data-view="zoom">
        <img src="${src}" alt="${esc(t(cap))}" loading="lazy"></button>
      <figcaption>${esc(t(cap))}</figcaption></figure>`).join("");
  const code = p.code ? `<pre class="formula">${esc(p.code)}</pre>` : "";
  const table = p.table ? `<div class="textonly"><dl>${p.table.map(([k, v]) =>
      `<div><dt>${esc(t(k))}</dt><dd>${esc(t(v))}</dd></div>`).join("")}</dl></div>` : "";
  return `<article class="panel" id="p-${p.id}" style="--c:${p.color}">
    <span class="panel-num" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span>
    <div>
      <h3 class="pt"><i aria-hidden="true"></i>${esc(t(p.name))}</h3>
      <span class="status pt">${esc(t(p.status))}</span>
      <p class="sum pt">${esc(t(p.sum))}</p>
      ${points ? `<ul class="pt">${points}</ul>` : ""}
      <div class="stack pt">${p.stack.map(s => `<span>${esc(s)}</span>`).join("")}</div>
      ${links ? `<div class="plinks pt">${links}</div>` : ""}
    </div>
    <div class="media${p.shots.length > 1 ? " two" : ""}">${shots}${code ? `<div>${code}${table}</div>` : table}</div>
  </article>`;
}
function previewHtml() {
  return PROJECTS.map((p, i) => p.shots.length
    ? `<img src="${p.shots[0][0]}" alt="" data-i="${i}">`
    : `<div class="pv-text" data-i="${i}" style="--c:${p.color}">${esc(t(p.name))}</div>`).join("");
}
function render() {
  $("index-list").innerHTML = PROJECTS.map(rowHtml).join("");
  $("track").innerHTML = PROJECTS.map(panelHtml).join("");
  $("preview-inner").innerHTML = previewHtml();
  $("hud-n").textContent = String(PROJECTS.length).padStart(2, "0");
  $("orbit-dots").innerHTML = PROJECTS.map(p => `<i style="--c:${p.color}"></i>`).join("");
  document.querySelectorAll(".row").forEach(r => rowObserver.observe(r));
  if (!horizontal()) document.querySelectorAll(".panel").forEach(p => panelObserver.observe(p));
  if (finePointer) magnetic(".plinks [data-magnetic]");
  // Projektnamen im Index federn vor dem Cursor weg. Die Zeilen sind neu, also alte Schleifen beenden.
  stopRowRepel.forEach(stop => stop());
  stopRowRepel = finePointer && !reducedMotion
    ? [...document.querySelectorAll(".row-name")].map(el => repel(splitChars(el), pointer)) : [];
  measure();
}
let stopRowRepel = [];
// Laufband: Liste zweimal hintereinander, damit beim Weiterschieben keine Lücke entsteht
$("marquee").innerHTML = [...STACK, ...STACK].map(s => `<span>${esc(s)}</span>`).join("");

// Zeilen und Panels einblenden, sobald sie sichtbar werden (bei waagerechter Galerie übernimmt das die Scroll-Schleife)
const once = cls => new IntersectionObserver((entries, io) => entries.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add(cls); io.unobserve(e.target); }
}), { threshold: .15 });
const rowObserver = once("in"), panelObserver = once("in");

// Überschriften mit data-scramble entschlüsseln sich, wenn sie ins Bild kommen
const scrambleObserver = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  e.target.querySelectorAll(".de,.en").forEach(s => scramble(s));
  scrambleObserver.unobserve(e.target);
}), { threshold: 1 });
if (!reducedMotion) document.querySelectorAll("[data-scramble]").forEach(el => scrambleObserver.observe(el));

/* ---------- 3. Sprache ---------- */
function setLang(l, animate) {
  const apply = () => {
    lang = l;
    root.dataset.lang = l; root.lang = l;
    $("lang-de").setAttribute("aria-pressed", l === "de");
    $("lang-en").setAttribute("aria-pressed", l === "en");
    render();
    splitWords();
    if (horizontal()) document.querySelectorAll(".panel").forEach(p => p.classList.add("in"));
    try { localStorage.setItem("lang", l); } catch (e) { /* privater Modus */ }
  };
  // View Transitions API: der Browser blendet alten und neuen Zustand weich ineinander
  if (animate && document.startViewTransition && !reducedMotion) document.startViewTransition(apply);
  else apply();
}
$("lang-de").onclick = () => setLang("de", true);
$("lang-en").onclick = () => setLang("en", true);

/* ---------- Wort-für-Wort-Text ---------- */
const HIGHLIGHT = /^(Alexander|niemand|Problem|gestört|nobody|bugged)/;
let words = [];
function splitWords() {
  for (const el of document.querySelectorAll("[data-words]")) {
    if (!el.dataset.src) el.dataset.src = el.textContent.trim();
    el.innerHTML = el.dataset.src.split(" ").map(w => `<span class="w${HIGHLIGHT.test(w) ? " hi" : ""}">${esc(w)}</span>`).join(" ");
  }
  words = [...document.querySelectorAll(`.manifest-text.${lang} .w`)];
}

/* ---------- 4. Ladebildschirm und Start ---------- */
const nameChars = [...document.querySelectorAll(".name [data-split]")].flatMap(splitChars);
nameChars.forEach((c, i) => c.firstChild.style.transitionDelay = `${i * 45}ms`);
/* Alles, was beim Fall ins Loch gezogen wird: die Buchstaben des Namens, die Texte im Einstieg
   und die Kopfzeile. egg = reagiert aufs Easter Egg, fixed = hängt am Fenster statt am Einstieg. */
const pick = (selector, extra) => [...document.querySelectorAll(selector)].map(el => ({ el, rest: null, last: 0, ...extra }));
const fallItems = [
  ...nameChars.map(el => ({ el, rest: null, last: 0, egg: true })),
  ...pick(".tagline, .hud > div, .scroll-cue"),
  ...pick(".top .brand > *, .top nav a > span, .top .lang", { fixed: true })
];
const repelChars =[...document.querySelectorAll("[data-repel]")].map(el => splitChars(el));

const bh = createBlackHole($("bh"));
if (!bh) root.classList.add("no-webgl");

async function boot() {
  let saved = null;
  try { saved = localStorage.getItem("lang"); } catch (e) { /* kein Zugriff */ }
  setLang(saved === "en" ? "en" : "de");

  if (reducedMotion) { document.body.classList.add("ready", "settled"); bh?.renderOnce(); measure(); return; }
  bh?.start();
  // Zähler läuft mindestens 1,2 s und wartet auf die Schriften, damit nichts nachträglich springt
  const loader = $("loader"), count = $("loader-count"), start = performance.now();
  const fonts = document.fonts?.ready ?? Promise.resolve();
  let fontsDone = false; fonts.then(() => fontsDone = true);
  await new Promise(res => (function tick(now) {
    const p = clamp((now - start) / 1200);
    const shown = fontsDone ? p : Math.min(p, .9);
    count.textContent = String(Math.round(shown * 100)).padStart(3, "0");
    loader.style.setProperty("--p", shown);
    shown >= 1 ? res() : requestAnimationFrame(tick);
  })(start));
  loader.classList.add("done");
  document.body.classList.add("ready");
  setTimeout(() => { loader.classList.add("gone"); document.body.classList.add("settled"); measure(); }, 1500);
}

/* ---------- 5. Scroll-Schleife ----------
   Alles, was vom Scrollen abhängt, wird einmal pro Frame aus scrollY berechnet.
   Maße (Positionen, Höhen) werden nur bei Größenänderung gemessen, nicht pro Frame. */
const hero = document.querySelector(".hero"), heroPin = document.querySelector(".hero-pin");
const manifest = $("manifest"), work = $("projekte"), track = $("track"), marquee = $("marquee");
const M = { heroH: 0, mTop: 0, mH: 0, workTop: 0, workH: 0, travel: 0, rest: [] };

function measure() {
  M.heroH = hero.offsetHeight;
  M.mTop = manifest.offsetTop; M.mH = manifest.offsetHeight;
  if (horizontal()) {
    // Die Sektion wird genau so hoch, dass der senkrechte Scrollweg der waagerechten Strecke entspricht
    M.travel = track.scrollWidth - innerWidth;
    work.style.height = `${M.travel + innerHeight}px`;
  } else { work.style.height = ""; M.travel = 0; }
  M.workTop = work.offsetTop; M.workH = work.offsetHeight;
  // Je Element: Weg von der Ruheposition zum Loch in der Bildmitte, dessen Richtung und die
  // Ausdehnung in dieser Richtung (alles ohne Verformung gemessen).
  const pin = heroPin.getBoundingClientRect();
  const keep = fallItems.map(it => it.el.style.transform);
  fallItems.forEach(it => it.el.style.transform = "");
  for (const it of fallItems) {
    const r = it.el.getBoundingClientRect();
    if (!r.width) { it.rest = null; continue; }                    // gerade unsichtbar, z. B. die andere Sprache
    const cx = it.fixed ? innerWidth / 2 : pin.left + pin.width / 2, cy = it.fixed ? innerHeight / 2 : pin.top + pin.height / 2;
    const dx = cx - (r.left + r.width / 2), dy = cy - (r.top + r.height / 2), angle = Math.atan2(dy, dx);
    it.rest = { dx, dy, dist: Math.hypot(dx, dy) || 1, angle, size: Math.abs(r.width * Math.cos(angle)) + Math.abs(r.height * Math.sin(angle)) };
  }
  M.reach = Math.hypot(innerWidth / 2, innerHeight / 2);
  fallItems.forEach((it, i) => it.el.style.transform = keep[i]);
}
addEventListener("resize", measure);

const ease = x => x * x * (3 - 2 * x);   // Smoothstep
let lastY = scrollY, vel = 0, mx = 0, skew = 0;

function frame() {
  const y = scrollY, vh = innerHeight, vw = innerWidth;
  vel = lerp(vel, y - lastY, .2); lastY = y;

  // --- Fall ins schwarze Loch ---
  const fall = reducedMotion ? 0 : clamp(y / Math.max(1, M.heroH - vh));   // max(1, …): nie durch 0 teilen
  if (bh) { bh.setFall(fall); fall >= .999 || y > M.heroH ? bh.stop() : !reducedMotion && bh.start(); }
  // Messwerte: Abstand in Schwarzschild-Radien und Zeitdilatation 1/√(1 − rₛ/r)
  const r = 1 + 39 * (1 - fall) ** 2;
  $("hud-r").textContent = `${fmt(r)} rₛ`;
  $("hud-t").textContent = r < 1.02 ? "∞" : `${fmt(1 / Math.sqrt(1 - 1 / r), 2)}×`;
  // Spaghettifizierung: Die Gezeitenkraft streckt jedes Element in Richtung Loch und staucht es quer dazu,
  // bis nur noch ein dünner Faden übrig ist. Das Element selbst dreht sich dabei nicht.
  // it.last merkt sich den zuletzt gesetzten Zustand, damit nur bei Änderung ins DOM geschrieben wird.
  if (document.body.classList.contains("settled") && !reducedMotion) {
    const back = clamp((y - (M.heroH - vh)) / (vh * .4));           // hinter dem Horizont: 0 bis 1
    for (const it of fallItems) {
      if (!it.rest) continue;
      const { dx, dy, dist, angle, size } = it.rest, s = it.el.style;
      if (it.fixed && fall >= 1) {
        // Der Fall ist vorbei: die Kopfzeile blendet für den Rest der Seite wieder ein
        if (it.last !== 2 + back) { s.transform = s.color = ""; s.opacity = back; it.last = 2 + back; }
        continue;
      }
      const order = 1 - dist / M.reach;                             // was näher am Loch ist, fällt zuerst
      const e = ease(clamp(fall * 1.6 - (1 - order) * .45));
      if (e <= 0) {
        // Kein Fall: höchstens das Easter Egg drückt die Buchstaben nach außen (negativer Weg zum Zentrum)
        if (it.egg) s.transform = Math.abs(egg.s) < .002 ? "" : `translate(${-dx * egg.s}px,${-dy * egg.s}px) rotate(${-Math.sign(dx) * egg.s * 30}deg)`;
        if (it.last !== 0) { if (!it.egg) s.transform = ""; s.opacity = s.color = ""; it.last = 0; }
        continue;
      }
      if (e === it.last) continue;
      it.last = e;
      const move = e ** 2.2;                                        // erst strecken, dann fallen
      // Länge: wächst mit dem Fall. Die Spitze darf aber nie über die Lochmitte hinausragen,
      // deshalb wird der Faden am Ende kürzer, als würde er Stück für Stück verschluckt.
      const long = Math.max(.02, Math.min(1 + e * 14, 2 * dist * (1 - move) / size));
      const thin = .04 + .96 * (1 - e) ** 2.5;                      // Breite: schnell auf einen Strich
      // rotate(angle) legt die x-Achse in Fallrichtung, scale streckt und staucht, rotate(-angle) dreht zurück
      s.transform = `translate(${dx * move}px,${dy * move}px) rotate(${angle}rad) scale(${long},${thin}) rotate(${-angle}rad)`;
      s.color = `color-mix(in oklab,currentColor,#ff5a1f ${Math.round(e * 80)}%)`;   // Rotverschiebung
      s.opacity = 1 - clamp((move - .8) / .2);
    }
  }

  // --- Wort für Wort ---
  if (!reducedMotion && words.length) {
    const p = clamp((y - M.mTop + vh * .55) / (M.mH * .7));
    const lit = Math.round(p * words.length);
    words.forEach((w, i) => w.classList.toggle("on", i < lit));
  }

  // --- Waagerechte Galerie ---
  if (horizontal() && M.travel > 0) {
    const p = clamp((y - M.workTop) / Math.max(1, M.workH - vh));
    track.style.transform = `translate3d(${-p * M.travel}px,0,0)`;
    $("orbit-fill").style.setProperty("--p", p);
    const active = Math.round(p * (PROJECTS.length - 1));
    document.querySelectorAll(".orbit-dots i").forEach((d, i) => d.classList.toggle("on", i <= active));
    for (const panel of track.children) {
      const rr = panel.getBoundingClientRect(), off = rr.left + rr.width / 2 - vw / 2;
      if (rr.left < vw * .78 && y > M.workTop - vh) panel.classList.add("in");
      panel.style.setProperty("--px", `${(-off * .25).toFixed(1)}px`);           // Nummer läuft langsamer
      panel.querySelectorAll(".shot img").forEach(img => img.style.setProperty("--ix", `${(off * .04).toFixed(1)}px`));
    }
  }

  // --- Laufband: Grundtempo plus Scrolltempo, Richtung folgt der Scrollrichtung ---
  if (!reducedMotion) {
    const dir = vel < -.5 ? -1 : 1;
    mx -= (0.6 + Math.abs(vel) * .5) * dir;
    const half = marquee.scrollWidth / 2;
    if (mx < -half) mx += half; if (mx > 0) mx -= half;
    skew = lerp(skew, clamp(-vel * .35, -14, 14), .15);
    marquee.style.transform = `translate3d(${mx}px,0,0) skewX(${skew.toFixed(2)}deg)`;
  }
  requestAnimationFrame(frame);
}

/* ---------- 6. Index: Vorschaubild folgt dem Cursor ----------
   Position per Lerp hinterhergezogen. Aus der Geschwindigkeit wird Drehung und Scherung:
   schnelle Bewegung kippt das Bild, als hätte es Masse. */
const list = $("index-list"), preview = $("preview");
if (finePointer && !reducedMotion) {
  const pv = { x: 0, y: 0, tx: 0, ty: 0 };
  list.addEventListener("pointermove", e => {
    pv.tx = e.clientX; pv.ty = e.clientY;
    // Das Vorschaubild erscheint nur über der Zahl, die Bilder selbst stehen ja bei den Projekten
    const num = e.target.closest(".row-num");
    preview.classList.toggle("show", !!num);
    if (!num) return;
    const i = num.closest("a[data-i]").dataset.i;
    preview.querySelectorAll("[data-i]").forEach(el => el.classList.toggle("active", el.dataset.i === i));
  });
  list.addEventListener("pointerleave", () => preview.classList.remove("show"));
  (function loop() {
    const px = pv.x, py = pv.y;
    pv.x = lerp(pv.x, pv.tx, .1); pv.y = lerp(pv.y, pv.ty, .1);
    const vx = pv.x - px;
    // rechts neben dem Cursor: die Zahlen stehen am linken Rand, mittig würde das Bild abgeschnitten
    preview.style.transform = `translate(${pv.x + 56}px,${pv.y - preview.offsetHeight / 2}px) rotate(${clamp(vx * .35, -12, 12)}deg) skewX(${clamp(-vx * .25, -10, 10)}deg)`;
    requestAnimationFrame(loop);
  })();
}
// Klick auf eine Zeile: Hyperspace-Sprung direkt zum Projekt in der Galerie
list.addEventListener("click", e => {
  const a = e.target.closest("a[data-i]");
  if (!a) return;
  e.preventDefault();
  const i = +a.dataset.i, panel = track.children[i];
  const go = () => {
    if (horizontal()) {
      // Scrollposition so wählen, dass das Panel mittig steht
      const x = panel.offsetLeft + panel.offsetWidth / 2 - innerWidth / 2;
      scrollTo({ top: M.workTop + clamp(x / M.travel) * (M.workH - innerHeight), behavior: "instant" });
      panel.classList.add("in");
    } else panel.scrollIntoView({ behavior: "instant", block: "start" });
    panel.setAttribute("tabindex", "-1"); panel.focus({ preventScroll: true });
  };
  reducedMotion ? go() : warp(e.clientX, e.clientY, go);
});

/* ---------- 7. Lightbox, Erdbewegung, Kopfzeile ---------- */
const lightbox = $("lightbox");
/* Der Dialog liegt im "Top Layer" des Browsers, über allem, auch über dem eigenen Cursor.
   Deshalb wird beim Öffnen der normale Mauszeiger zurückgeholt und beim Schließen wieder versteckt.
   Schließen: Klick irgendwohin, Mausrad, Esc oder das X. */
let hadCursor = false;
track.addEventListener("click", e => {
  const b = e.target.closest(".shot"); if (!b) return;
  $("lightbox-img").src = b.dataset.src; $("lightbox-img").alt = b.dataset.cap; $("lightbox-cap").textContent = b.dataset.cap;
  hadCursor = root.classList.contains("has-cursor");
  root.classList.remove("has-cursor");
  lightbox.showModal();
});
lightbox.addEventListener("click", () => lightbox.close());
lightbox.addEventListener("wheel", () => lightbox.close(), { passive: true });
lightbox.addEventListener("close", () => { if (hadCursor) root.classList.add("has-cursor"); });

// Die Erde läuft mit rund 29,78 km/s um die Sonne
const arrived = performance.now();
setInterval(() => {
  const km = (performance.now() - arrived) / 1000 * 29.78;
  $("earth-de").textContent = Math.round(km).toLocaleString("de-DE");
  $("earth-en").textContent = Math.round(km).toLocaleString("en-US");
}, 100);

/* ---------- Easter Egg: das weiße Loch ----------
   Wer ganz oben steht und trotzdem weiter nach oben scrollt (oder am Handy nach unten zieht),
   lädt eine "Ladung" auf. Ist sie voll, kehrt sich das schwarze Loch um: ein weißes Loch, die
   zeitumgekehrte Lösung derselben Gleichungen. Es stößt Licht und Buchstaben ab statt sie zu schlucken.
   Die Buchstaben hängen an einer gedämpften Feder (s = Auslenkung, v = Geschwindigkeit). */
const egg = { charge: 0, s: 0, v: 0, white: 0, until: 0 };
function pushUp(amount) {
  if (scrollY > 2 || performance.now() < egg.until) return;
  egg.charge = Math.min(1, egg.charge + amount);
  if (egg.charge >= 1) {
    egg.charge = 0; egg.v += .09;                        // Stoß nach außen
    egg.until = performance.now() + 4500;                // so lange strahlt das weiße Loch
    $("egg-toast").classList.add("show");
    setTimeout(() => $("egg-toast").classList.remove("show"), 4200);
  }
}
addEventListener("wheel", e => { if (e.deltaY < 0) pushUp(-e.deltaY / 900); }, { passive: true });
let touchY = 0;
addEventListener("touchstart", e => touchY = e.touches[0].clientY, { passive: true });
addEventListener("touchmove", e => { const dy = e.touches[0].clientY - touchY; touchY = e.touches[0].clientY; if (dy > 0) pushUp(dy / 500); }, { passive: true });
(function eggLoop() {
  egg.charge *= .985;                                       // Ladung verfliegt, wenn man aufhört
  const target = egg.charge * .05;                          // beim Aufladen leicht nach außen spannen
  egg.v = (egg.v + (target - egg.s) * .08) * .86;           // Feder plus Dämpfung
  egg.s += egg.v;
  egg.white = lerp(egg.white, performance.now() < egg.until ? 1 : 0, .05);
  bh?.setWhite(egg.white);
  requestAnimationFrame(eggLoop);
})();

// Maus fürs schwarze Loch (Parallaxe und Cursor-Linse), Werte von -1 bis 1
addEventListener("pointermove", e => bh?.setPointer(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), { passive: true });

/* ---------- Start ---------- */
let pointer = { x: -999, y: -999 };
if (finePointer && !reducedMotion) {
  pointer = initCursor();
  magnetic();
  tilt(track);
  repelChars.forEach(chars => repel(chars, pointer));
}
boot();
requestAnimationFrame(frame);
