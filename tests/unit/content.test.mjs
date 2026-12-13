import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PROJECTS } from "../../js/data.js";

const read = f => readFile(new URL(`../../${f}`, import.meta.url), "utf8");
// Die IDs stehen in geteilten Links (#p-rascio) und dürfen sich nicht ändern
const IDS = ["rascio", "boratio", "ratiovpn", "ratioai-league", "partyspiel"];

test("Fünf Projekte in fester Reihenfolge, Rascio zuerst", () =>
  assert.deepEqual(PROJECTS.map(p => p.id), IDS));

test("Einzeiler auf Deutsch und Englisch, höchstens 60 Zeichen", () => {
  for (const p of PROJECTS) for (const l of ["de", "en"]) {
    assert.ok(p.line?.[l], `${p.id} ${l}`);
    assert.ok(p.line[l].length <= 60, `${p.id} ${l}`);
  }
});

test("Punkte sagen, was die Tests absichern, statt sie zu zählen", () => {
  for (const p of PROJECTS) for (const l of ["de", "en"]) for (const point of p.points[l])
    assert.doesNotMatch(point, /\d+\+?\s+tests/i, `${p.id} ${l}`);
});

test("Zusammenfassung wiederholt den Einzeiler nicht", () => {
  const plain = text => text.toLowerCase().replace(/[.,:]/g, "").trim();
  for (const p of PROJECTS) for (const l of ["de", "en"])
    assert.ok(!plain(p.sum[l]).includes(plain(p.line[l])), `${p.id} ${l}`);
});

test("Boratio nennt die Datenbank im Stack", () => {
  const stack = PROJECTS.find(p => p.id === "boratio").stack;
  assert.ok(stack.includes("EF Core") && stack.includes("SQLite"));
});

test("Ohne Link gibt es einen Hinweis", () => {
  for (const p of PROJECTS) assert.ok(p.links.length || (p.note?.de && p.note?.en), p.id);
});

test("noscript nennt alle Projekte in derselben Reihenfolge", async () => {
  const block = (await read("index.html")).match(/<noscript>([\s\S]*?)<\/noscript>/)[1];
  const names = [...block.matchAll(/<strong>(.*?)<\/strong>/g)].map(m => m[1]);
  assert.deepEqual(names, PROJECTS.map(p => typeof p.name === "string" ? p.name : p.name.de));
});

test("Zahlen im ersten Bildschirm stimmen mit den Projektdaten", async () => {
  const html = await read("index.html");
  const withCode = PROJECTS.filter(p => p.links.some(([label]) => label === "GitHub")).length;
  assert.match(html, new RegExp(`id="hud-projects">${PROJECTS.length}<`));
  assert.match(html, new RegExp(`id="hud-open">${withCode}<`));
});

test("Über mich nennt den Beruf in beiden Sprachen", async () => {
  const html = await read("index.html");
  assert.match(html, /class="manifest-text de"[^>]*>[^<]*seit 2021 Softwareentwickler/);
  assert.match(html, /class="manifest-text en"[^>]*>[^<]*software developer since 2021/);
});

test("Kein Ladebildschirm im HTML", async () =>
  assert.doesNotMatch(await read("index.html"), /loader/));

test("Beschreibung nennt die Rolle", async () => {
  const html = await read("index.html");
  assert.match(html, /<meta name="description" content="[^"]*Fullstack/);
  assert.match(html, /property="og:description" content="[^"]*Fullstack/);
});

test("Linkvorschau nennt Bildgröße und großes Kartenformat", async () => {
  const html = await read("index.html");
  assert.match(html, /property="og:image:width" content="1200"/);
  assert.match(html, /property="og:image:height" content="630"/);
  assert.match(html, /name="twitter:card" content="summary_large_image"/);
});

test("404, robots und Sitemap sind da", async () => {
  assert.match(await read("sitemap.xml"), /<loc>https:\/\/fink-alexander\.de\/<\/loc>/);
  assert.match(await read("robots.txt"), /Sitemap: https:\/\/fink-alexander\.de\/sitemap\.xml/);
  assert.match(await read("404.html"), /href="\/style\.css"/);
});

test("Jedes Bild der Projekte liegt im Ordner img", async () => {
  for (const p of PROJECTS) for (const [src] of p.shots)
    await assert.doesNotReject(readFile(new URL(`../../${src}`, import.meta.url)), `${p.id}: ${src}`);
});

test("Eine Live-Demo wird auf ihrer eigenen Adresse geweckt", () => {
  const demos = PROJECTS.filter(p => p.links.some(([label]) => label === "Live-Demo"));
  assert.deepEqual(demos.map(p => p.id), ["boratio"]);
  for (const p of demos) {
    const [, demo] = p.links.find(([label]) => label === "Live-Demo");
    assert.equal(p.wake, new URL("/api/health", demo).href, p.id);
  }
});

test("Die Rascio-API wird auf der Adresse ihrer Doku angestoßen", () => {
  const rascio = PROJECTS.find(p => p.id === "rascio");
  const [, docs] = rascio.links.find(([label]) => label === "API-Doku");
  assert.equal(docs, "https://rascio.fink-alexander.de/scalar");
  assert.equal(rascio.warm, new URL("/health", docs).href);
});

test("Datenschutz nennt den Aufruf der Rascio-API", async () => {
  assert.match(await read("datenschutz.html"), /rascio\.fink-alexander\.de/);
});

test("Datenschutz nennt den Aufruf der Demo bei Render", async () => {
  const html = await read("datenschutz.html");
  assert.match(html, /Render Services, Inc\./);
  assert.match(html, /boratio\.fink-alexander\.de/);
  assert.doesNotMatch(html, /keine Inhalte von Drittanbietern/);
});
