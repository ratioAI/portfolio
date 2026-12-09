import { PROJECTS } from "./data.js";
import { createBlackHole, createSky } from "./blackhole.js";
import { lerp, clamp, splitChars, scramble, initCursor, magnetic, repel, horizon, tilt, createTicker } from "./fx.js";

// Einstellungen und Hilfen
const $ = id => document.getElementById(id);
const root = document.documentElement;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
const esc = s => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
let lang = "de";
const t = v => typeof v === "string" ? v : v[lang];
// Ein gemeinsamer Takt für alle Animationen. Schläft er ein, hält auch der Sternenhimmel an.
const ticker = createTicker({ onIdle: () => sky?.stop() });
const fmt = (n, d = 1) => n.toLocaleString(lang === "de" ? "de-DE" : "en-US", { minimumFractionDigits: d, maximumFractionDigits: d });

// Inhalte erzeugen
function rowHtml(p, i) {
  return `<li class="row" style="--c:${p.color}">
    <a href="#p-${p.id}" data-view="open" data-i="${i}">
      <span class="row-dot" aria-hidden="true"><i></i></span>
      <span class="row-text"><span class="row-name">${esc(t(p.name))}</span><span class="row-line">${esc(t(p.line))}</span></span>
      <span class="row-meta"><b>${esc(t(p.status))}</b>${p.stack.slice(0, 3).map(esc).join(", ")}</span>
    </a></li>`;
}
const HARD = { de: "Knackpunkt", en: "Hardest part" };
// Mehrere Handy-Bilder stehen nebeneinander, Formel und Tabelle darunter
function mediaClass(p) {
  if (p.shots.filter(s => s[2] === "phone").length > 1) return " phones";
  return p.shots.length + (p.table ? 1 : 0) > 1 ? " two" : "";
}
function panelHtml(p) {
  const points = p.points[lang].map(x => `<li>${esc(x)}</li>`).join("");
  const hard = p.hard ? `<p class="hard pt"><b>${esc(t(HARD))}</b>${esc(t(p.hard))}</p>` : "";
  const links = p.links.map(([l, u]) => `<a href="${esc(u)}" data-magnetic>${esc(l)}</a>`).join("");
  const note = !links && p.note ? `<p class="note pt">${esc(t(p.note))}</p>` : "";
  const shots = p.shots.map(([src, cap, kind]) => `<figure${kind ? ` class="${kind}"` : ""}>
      <button type="button" class="shot" data-src="${src}" data-cap="${esc(t(cap))}" data-view="zoom">
        <img src="${src}" alt="${esc(t(cap))}" loading="lazy"></button></figure>`).join("");
  const code = p.code ? `<pre class="formula">${esc(p.code)}</pre>` : "";
  const table = p.table ? `<div class="textonly"><dl>${p.table.map(([k, v]) =>
      `<div><dt>${esc(t(k))}</dt><dd>${esc(t(v))}</dd></div>`).join("")}</dl></div>` : "";
  return `<article class="panel" style="--c:${p.color}">
    <div>
      <h2 class="pt" id="detail-title"><i aria-hidden="true"></i>${esc(t(p.name))}</h2>
      <span class="status pt">${esc(t(p.status))}</span>
      <p class="sum pt">${esc(t(p.sum))}</p>
      ${points ? `<ul class="pt">${points}</ul>` : ""}
      ${hard}
      <div class="stack pt">${p.stack.map(s => `<span>${esc(s)}</span>`).join("")}</div>
      ${links ? `<div class="plinks pt">${links}</div>` : note}
    </div>
    <div class="media${mediaClass(p)}" style="--n:${p.shots.length}">${shots}${code ? `<div>${code}${table}</div>` : table}</div>
  </article>`;
}
function previewHtml() {
  return PROJECTS.map((p, i) => p.shots.length
    ? `<img src="${p.shots[0][0]}" alt="" data-i="${i}">`
    : `<div class="pv-text" data-i="${i}" style="--c:${p.color}">${esc(t(p.name))}</div>`).join("");
}
function render() {
  // Highlights oben, der Rest unter "Weitere Projekte"; data-i bleibt der Index in PROJECTS
  const rows = PROJECTS.map((p, i) => ({ p, html: rowHtml(p, i) }));
  $("index-list").innerHTML = rows.filter(r => r.p.featured).map(r => r.html).join("");
  $("more-list").innerHTML = rows.filter(r => !r.p.featured).map(r => r.html).join("");
  if (previewReady) $("preview-inner").innerHTML = previewHtml();
  orbit.innerHTML = PROJECTS.map(p => `<i style="--c:${p.color}"></i>`).join("");
  $("hud-n").textContent = String(PROJECTS.length).padStart(2, "0");
  document.querySelectorAll(".row").forEach(r => rowObserver.observe(r));
  stopRowRepel.forEach(stop => stop());
  stopRowRepel = finePointer && !reducedMotion
    ? [...document.querySelectorAll(".row-name")].map(el => repel(splitChars(el), pointer, ticker)) : [];
  measure();
}
let stopRowRepel = [];

// Trennlinien der Liste zeichnen sich, sobald die Zeile sichtbar wird
const once = cls => new IntersectionObserver((entries, io) => entries.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add(cls); io.unobserve(e.target); }
}), { threshold: .15 });
const rowObserver = once("in");

const scrambleObserver = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  e.target.querySelectorAll(".de,.en").forEach(s => scramble(s));
  scrambleObserver.unobserve(e.target);
}), { threshold: 1 });
if (!reducedMotion) document.querySelectorAll("[data-scramble]").forEach(el => scrambleObserver.observe(el));

// Sprache
function setLang(l, animate) {
  const apply = () => {
    lang = l;
    root.dataset.lang = l; root.lang = l;
    $("lang-de").setAttribute("aria-pressed", l === "de");
    $("lang-en").setAttribute("aria-pressed", l === "en");
    $("lightbox-close").setAttribute("aria-label", l === "de" ? "Schließen" : "Close");
    render();
    splitWords();
    if (openId) showProject(openId);
    ticker.wake();
    try { localStorage.setItem("lang", l); } catch (e) {  }
  };
  if (animate && document.startViewTransition && !reducedMotion) document.startViewTransition(apply);
  else apply();
}
$("lang-de").onclick = () => setLang("de", true);
$("lang-en").onclick = () => setLang("en", true);

// Text "Über mich": Wörter fliegen herein, weichen der Maus aber nicht aus, damit er lesbar bleibt
function splitWords() {
  for (const el of document.querySelectorAll("[data-words]")) {
    if (!el.dataset.src) el.dataset.src = el.textContent.trim();
    el.innerHTML = el.dataset.src.split(" ").map(w => `<span class="w fly">${esc(w)}</span>`).join(" ");
  }
  measureFly();
}

function measureFly() {
  const pin = document.querySelector(".manifest-pin");
  const cx = pin.offsetWidth / 2, cy = pin.offsetHeight / 2, reach = Math.hypot(cx, cy) || 1;
  for (const el of pin.querySelectorAll(".fly")) {
    if (!el.offsetWidth) continue;
    const dx = cx - (el.offsetLeft + el.offsetWidth / 2), dy = cy - (el.offsetTop + el.offsetHeight / 2);
    el.style.setProperty("--dx", `${dx.toFixed(1)}px`);
    el.style.setProperty("--dy", `${dy.toFixed(1)}px`);
    el.style.setProperty("--delay", `${(Math.hypot(dx, dy) / reach * .28).toFixed(3)}s`);
  }
}

// Ladebildschirm und Start
const nameChars = [...document.querySelectorAll(".name [data-split]")].flatMap(splitChars);
nameChars.forEach((c, i) => c.firstChild.style.transitionDelay = `${i * 45}ms`);

const pick = (selector, extra) => [...document.querySelectorAll(selector)].map(el => ({ el, rest: null, last: 0, ...extra }));
const fallItems = [
  ...nameChars.map(el => ({ el, rest: null, last: 0, egg: true })),
  ...pick(".tagline, .role, .hud > div, .scroll-cue"),
  ...pick(".top .brand > *, .top nav a > span, .top .lang", { fixed: true })
];
const repelChars =[...document.querySelectorAll("[data-repel]")].map(el => splitChars(el));

const bh = createBlackHole($("bh")), sky = createSky($("sky"));
if (!bh || !sky) root.classList.add("no-webgl");

async function boot() {
  let saved = null;
  try { saved = localStorage.getItem("lang"); } catch (e) {  }
  setLang(saved === "en" ? "en" : "de");

  if (reducedMotion) { document.body.classList.add("ready", "settled"); bh?.renderOnce(); sky?.renderOnce(); measure(); return; }
  bh?.start();
  const loader = $("loader"), count = $("loader-count"), start = performance.now();
  const fonts = document.fonts?.ready ?? Promise.resolve();
  let fontsDone = false; fonts.then(() => fontsDone = true);
  await new Promise(res => (function tick(now) {
    const p = clamp((now - start) / 700);
    const shown = fontsDone ? p : Math.min(p, .9);
    count.textContent = String(Math.round(shown * 100)).padStart(3, "0");
    loader.style.setProperty("--p", shown);
    shown >= 1 ? res() : requestAnimationFrame(tick);
  })(start));
  loader.classList.add("done");
  document.body.classList.add("ready");
  setTimeout(() => { loader.classList.add("gone"); document.body.classList.add("settled"); measure(); ticker.wake(); }, 1100);
}

// Scroll-Schleife
const hero = document.querySelector(".hero"), heroPin = document.querySelector(".hero-pin");
const manifest = $("manifest"), orbit = $("orbit");
const M = { heroH: 0, mTop: 0, mH: 0, reach: 1, pin: 1 };

function measure() {
  M.heroH = hero.offsetHeight;
  M.mTop = manifest.offsetTop; M.mH = manifest.offsetHeight;
  const pin = heroPin.getBoundingClientRect();
  M.pin = Math.min(pin.width, pin.height);
  const keep = fallItems.map(it => it.el.style.transform);
  fallItems.forEach(it => it.el.style.transform = "");
  for (const it of fallItems) {
    const r = it.el.getBoundingClientRect();
    if (!r.width) { it.rest = null; continue; }
    const cx = it.fixed ? innerWidth / 2 : pin.left + pin.width / 2, cy = it.fixed ? innerHeight / 2 : pin.top + pin.height / 2;
    const dx = cx - (r.left + r.width / 2), dy = cy - (r.top + r.height / 2), angle = Math.atan2(dy, dx);
    it.rest = { dx, dy, dist: Math.hypot(dx, dy) || 1, angle, size: Math.abs(r.width * Math.cos(angle)) + Math.abs(r.height * Math.sin(angle)) };
  }
  M.reach = Math.hypot(innerWidth / 2, innerHeight / 2);
  measureFly();
  fallItems.forEach((it, i) => it.el.style.transform = keep[i]);
}
addEventListener("resize", measure);

const ease = x => x * x * (3 - 2 * x);

const LENS = 110;
function lens(rest, vw, vh) {
  if (!finePointer) return "";
  const x = vw / 2 - rest.dx - pointer.x, y = vh / 2 - rest.dy - pointer.y;
  const r2 = x * x + y * y;
  if (r2 > (LENS * 6) ** 2) return "";
  const k = (LENS * LENS / (r2 + LENS * LENS)) ** 2, angle = Math.atan2(y, x);
  return `translate(${(x * k).toFixed(1)}px,${(y * k).toFixed(1)}px) rotate(${angle.toFixed(3)}rad) scale(${(1 - k * .45).toFixed(3)},${(1 + k * .7).toFixed(3)}) rotate(${(-angle).toFixed(3)}rad)`;
}
let manifestOut = false, heroPassed = false;

// Planeten der Projekte kreisen auf der Akkretionsscheibe, innen schneller als außen.
// Beim Fallen zieht das Loch sie von innen nach außen auf einer Spirale hinein.
const TILT = .14, FLAT = .16, INNER = 1.8, STEP = .18;
let orbitTime = 0, orbitLast = 0;
function moveOrbit(now, fall) {
  if (!reducedMotion) orbitTime += Math.min(now - orbitLast, 50) / 1000;
  orbitLast = now;
  orbit.hidden = fall > .7;
  if (orbit.hidden) return;
  const rs = lerp(.095, 1.25, fall ** 2.4) * M.pin, c = bh?.offset() ?? { x: 0, y: 0 };
  orbit.style.transform = `translate(${c.x.toFixed(1)}px,${c.y.toFixed(1)}px)`;
  [...orbit.children].forEach((el, i) => {
    const home = INNER + i * STEP, pull = ease(clamp(fall * 2.4 - i * .05));
    const R = lerp(home, .8, pull), a = i * 2.4 + orbitTime * .22 * (INNER / home) ** 1.5 + pull * pull * 5;
    const depth = Math.sin(a), px = R * rs * Math.cos(a), py = R * rs * FLAT * depth;
    const x = px * Math.cos(TILT) - py * Math.sin(TILT), y = px * Math.sin(TILT) + py * Math.cos(TILT);
    el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${(1 + depth * .25).toFixed(2)})`;
    el.style.opacity = clamp((R - 1) / .35).toFixed(2);
    el.style.visibility = depth < 0 && Math.hypot(x, y) < rs * 1.08 ? "hidden" : "";
  });
}

function frame(now) {
  const y = scrollY, vh = innerHeight, vw = innerWidth;
  // --- Fall ins schwarze Loch ---
  const fall = reducedMotion ? 0 : clamp(y / Math.max(1, M.heroH - vh));
  if (bh) { bh.setFall(fall); fall >= .999 || y > M.heroH ? bh.stop() : !reducedMotion && bh.start(); }
  const r = 1 + 39 * (1 - fall) ** 2;
  if (y < M.heroH) moveOrbit(now, fall);
  $("hud-r").textContent = `${fmt(r)} rₛ`;
  $("hud-t").textContent = r < 1.02 ? "∞" : `${fmt(1 / Math.sqrt(1 - 1 / r), 2)}×`;
  if (document.body.classList.contains("settled") && !reducedMotion) {
    const back = clamp((y - (M.heroH - vh)) / (vh * .4));
    for (const it of fallItems) {
      if (!it.rest) continue;
      const { dx, dy, dist, angle, size } = it.rest, s = it.el.style;
      if (it.fixed && fall >= 1) {
        if (it.last !== 2 + back) { s.transform = s.color = ""; s.opacity = back; it.last = 2 + back; }
        continue;
      }
      const order = 1 - dist / M.reach;
      const e = ease(clamp(fall * 1.6 - (1 - order) * .45));
      if (e <= 0) {
        if (it.egg) {
          const bent = Math.abs(egg.s) < .002 ? lens(it.rest, vw, vh) : `translate(${-dx * egg.s}px,${-dy * egg.s}px) rotate(${-Math.sign(dx) * egg.s * 30}deg)`;
          if (bent !== it.bent) s.transform = it.bent = bent;
        }
        if (it.last !== 0) { if (!it.egg) s.transform = ""; s.opacity = s.color = ""; it.last = 0; }
        continue;
      }
      if (e === it.last) continue;
      it.last = e; it.bent = null;
      const move = e ** 2.2;
      const long = Math.max(.02, Math.min(1 + e * 14, 2 * dist * (1 - move) / size));
      const thin = .04 + .96 * (1 - e) ** 2.5;
      s.transform = `translate(${dx * move}px,${dy * move}px) rotate(${angle}rad) scale(${long},${thin}) rotate(${-angle}rad)`;
      s.color = `color-mix(in oklab,currentColor,#ff5a1f ${Math.round(e * 80)}%)`;
      s.opacity = 1 - clamp((move - .8) / .2);
    }
  }

  const out = reducedMotion || y >= M.mTop + vh * .1;
  if (out !== manifestOut) { manifest.classList.toggle("out", out); manifestOut = out; }
  const passed = !reducedMotion && y >= M.mTop;
  if (passed !== heroPassed) { hero.classList.toggle("passed", passed); heroPassed = passed; }
  if (sky && !reducedMotion) {
    sky.setShift((openId ? detail.scrollTop : y) / M.pin * .12);
    passed || openId ? sky.start() : sky.stop();
  }

  // Im Hero kreisen Planeten und Loch weiter; darunter reicht ein Frame pro Ereignis
  return y < M.heroH;
}

// Projektliste: Vorschaubild folgt dem Cursor über jeder Zeile beider Listen.
// Die Bilder kommen erst beim ersten Hover dazu, auf Touch-Geräten nie.
const indexSection = $("index"), preview = $("preview");
let previewReady = false;
function ensurePreview() {
  if (previewReady) return;
  previewReady = true;
  $("preview-inner").innerHTML = previewHtml();
}
if (finePointer && !reducedMotion) {
  const pv = { x: 0, y: 0, tx: 0, ty: 0 };
  indexSection.addEventListener("pointermove", e => {
    pv.tx = e.clientX; pv.ty = e.clientY;
    const row = e.target.closest("a[data-i]");
    preview.classList.toggle("show", !!row);
    if (!row) return;
    ensurePreview();
    preview.querySelectorAll("[data-i]").forEach(el => el.classList.toggle("active", el.dataset.i === row.dataset.i));
  });
  indexSection.addEventListener("pointerleave", () => preview.classList.remove("show"));
  // Die Vorschau zieht dem Cursor nach, bis sie ihn eingeholt hat
  ticker.add(() => {
    const px = pv.x, py = pv.y;
    pv.x = lerp(pv.x, pv.tx, .1); pv.y = lerp(pv.y, pv.ty, .1);
    const vx = pv.x - px;
    preview.style.transform = `translate(${pv.x + 56}px,${pv.y - preview.offsetHeight / 2}px) rotate(${clamp(vx * .35, -12, 12)}deg) skewX(${clamp(-vx * .25, -10, 10)}deg)`;
    return Math.abs(pv.tx - pv.x) + Math.abs(pv.ty - pv.y) > .5;
  });
}
// Projektansicht
const detail = $("detail"), detailBody = $("detail-body");
let openId = null, lastRow = null, pushed = false, busy = false;
let origin = { x: innerWidth / 2, y: innerHeight / 2 };
function showProject(id) {
  const p = PROJECTS.find(x => x.id === id);
  if (!p) return hideProject();
  openId = id;
  detailBody.innerHTML = panelHtml(p);
  detail.hidden = false; detail.scrollTop = 0;
  root.classList.add("locked");
  preview.classList.remove("show");
  if (finePointer) magnetic(".plinks [data-magnetic]");
  requestAnimationFrame(() => requestAnimationFrame(() => detailBody.firstElementChild?.classList.add("in")));
  $("detail-back").focus({ preventScroll: true });
}
function hideProject() {
  if (!openId) return;
  openId = null; detail.hidden = true; detailBody.innerHTML = "";
  root.classList.remove("locked");
  lastRow?.focus({ preventScroll: true });
}
async function syncToHash() {
  const hash = location.hash.startsWith("#p-") ? location.hash.slice(3) : null;
  const id = PROJECTS.some(p => p.id === hash) ? hash : null;
  if (busy || id === openId) return;
  const apply = () => id ? showProject(id) : hideProject();
  if (reducedMotion || !document.body.classList.contains("ready")) return apply();
  busy = true;
  await horizon(origin, !!id, apply);
  busy = false;
  syncToHash();
}
addEventListener("hashchange", syncToHash);
function closeProject() {
  if (pushed) { pushed = false; history.back(); } else location.hash = "index";
}
$("detail-back").addEventListener("click", closeProject);
addEventListener("keydown", e => { if (e.key === "Escape" && openId && !lightbox.open) closeProject(); });

$("index").addEventListener("click", e => {
  const a = e.target.closest("a[data-i]");
  if (!a) return;
  const dot = a.querySelector(".row-dot").getBoundingClientRect();
  origin = e.detail ? { x: e.clientX, y: e.clientY } : { x: dot.x + dot.width / 2, y: dot.y + dot.height / 2 };
  lastRow = a; pushed = true;
});

// Lightbox, Erdbewegung, Kopfzeile
const lightbox = $("lightbox");

let hadCursor = false;
detailBody.addEventListener("click", e => {
  const b = e.target.closest(".shot"); if (!b) return;
  $("lightbox-img").src = b.dataset.src; $("lightbox-img").alt = b.dataset.cap;
  hadCursor = root.classList.contains("has-cursor");
  root.classList.remove("has-cursor");
  lightbox.showModal();
});
lightbox.addEventListener("click", () => lightbox.close());
lightbox.addEventListener("wheel", () => lightbox.close(), { passive: true });
lightbox.addEventListener("close", () => { if (hadCursor) root.classList.add("has-cursor"); });

// Die Erde läuft mit rund 29,78 km/s um die Sonne. Gezählt wird nur, solange der Satz sichtbar ist.
const arrived = performance.now();
function updateEarth() {
  const km = (performance.now() - arrived) / 1000 * 29.78;
  $("earth-de").textContent = Math.round(km).toLocaleString("de-DE");
  $("earth-en").textContent = Math.round(km).toLocaleString("en-US");
}
let earthTimer = 0;
new IntersectionObserver(([e]) => {
  clearInterval(earthTimer);
  if (e.isIntersecting) { updateEarth(); earthTimer = setInterval(updateEarth, 100); }
}).observe(document.querySelector(".earth"));

// Easter Egg: das weiße Loch
const egg = { charge: 0, s: 0, v: 0, white: 0, until: 0 };
function pushUp(amount) {
  if (scrollY > 2 || performance.now() < egg.until) return;
  egg.charge = Math.min(1, egg.charge + amount);
  if (egg.charge >= 1) {
    egg.charge = 0; egg.v += .09;
    egg.until = performance.now() + 4500;
    $("egg-toast").classList.add("show");
    setTimeout(() => $("egg-toast").classList.remove("show"), 4200);
  }
}
addEventListener("wheel", e => { if (e.deltaY < 0) pushUp(-e.deltaY / 900); }, { passive: true });
let touchY = 0;
addEventListener("touchstart", e => touchY = e.touches[0].clientY, { passive: true });
addEventListener("touchmove", e => { const dy = e.touches[0].clientY - touchY; touchY = e.touches[0].clientY; if (dy > 0) pushUp(dy / 500); }, { passive: true });
ticker.add(now => {
  egg.charge *= .985;
  const target = egg.charge * .05;
  egg.v = (egg.v + (target - egg.s) * .08) * .86;
  egg.s += egg.v;
  egg.white = lerp(egg.white, now < egg.until ? 1 : 0, .05);
  bh?.setWhite(egg.white);
  return egg.charge > .001 || Math.abs(egg.s) > .0005 || Math.abs(egg.v) > .0005 || egg.white > .001 || now < egg.until;
});

addEventListener("pointermove", e => {
  const x = e.clientX / innerWidth * 2 - 1, y = 1 - e.clientY / innerHeight * 2;
  bh?.setPointer(x, y); sky?.setPointer(x, y);
}, { passive: true });

// Ereignisse, die den Takt wecken
for (const type of ["scroll", "pointermove", "resize", "wheel", "touchmove", "hashchange"])
  addEventListener(type, ticker.wake, { passive: true });
detail.addEventListener("scroll", ticker.wake, { passive: true });

// Start
let pointer = { x: -999, y: -999 };
if (finePointer && !reducedMotion) {
  pointer = initCursor(ticker);
  magnetic();
  tilt(detailBody);
  repelChars.forEach(chars => repel(chars, pointer, ticker));
}
boot();
syncToHash();
ticker.add(frame);
