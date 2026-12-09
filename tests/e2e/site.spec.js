import { test, expect } from "@playwright/test";
import { gotoReady, countFrames } from "./helpers.js";

test("Startseite lädt ohne JavaScript-Fehler", async ({ page }) => {
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await gotoReady(page);
  await expect(page.getByRole("heading", { level: 1, name: "Alexander Fink" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("Rolle steht im ersten Bildschirm", async ({ page }) => {
  await gotoReady(page);
  const role = page.locator(".hero .role .de");
  await expect(role).toHaveText("Fullstack-Entwickler · C#, .NET, TypeScript");
  const box = await role.boundingBox();
  expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize().height);
  await page.click("#lang-en");
  await expect(page.locator(".hero .role .en")).toHaveText("Full-stack developer · C#, .NET, TypeScript");
});

test("Rolle und Tagline überlappen nicht", async ({ page }) => {
  await gotoReady(page);
  const a = await page.locator(".hero .role").boundingBox();
  const b = await page.locator(".hero .tagline").boundingBox();
  expect(a.y + a.height <= b.y || b.y + b.height <= a.y).toBe(true);
});

test("Über mich bleibt lesbar", async ({ page }) => {
  await gotoReady(page);
  await expect(page.locator(".manifest-text .ch")).toHaveCount(0);
});

test("Ladebildschirm ist kurz", async ({ page }) => {
  // Zeitpunkte von "ready" und "settled" mitschreiben; gemessen wird die Dauer der Abblende,
  // damit langsame Rechner (CI ohne Grafikkarte) das Ergebnis nicht verfälschen
  await page.addInitScript(() => {
    window.__t = {};
    new MutationObserver(() => {
      for (const c of ["ready", "settled"])
        if (document.body?.classList.contains(c) && !(c in window.__t)) window.__t[c] = performance.now();
    }).observe(document, { attributes: true, subtree: true, attributeFilter: ["class"] });
  });
  await gotoReady(page);
  const t = await page.evaluate(() => window.__t);
  // Soll 1100 ms; ausgelastete Rechner feuern Timer etwas später. Das alte Timing (1500 ms) fällt trotzdem sicher durch
  expect(t.settled - t.ready).toBeLessThan(1450);
});

test("Reduzierte Bewegung: sofort alles sichtbar", async ({ page }, info) => {
  test.skip(info.project.name !== "reduced");
  await page.goto("/");
  await expect(page.locator("#loader")).toBeHidden();
  await expect(page.locator(".hero .role .de")).toBeVisible();
  await expect(page.locator(".manifest-text.de")).toBeVisible();
});

test("Highlights zeigen Name und Einzeiler", async ({ page }) => {
  await gotoReady(page);
  await expect(page.locator("#index-list .row")).toHaveCount(6);
  await expect(page.locator("#more-list .row")).toHaveCount(5);
  await expect(page.locator("#index-list .row").first()).toContainText("Werbefreie Alternative zu Blitz und op.gg");
});

test("Projekt ohne Code zeigt einen Hinweis", async ({ page }) => {
  await page.goto("/#p-ratiosky");
  await expect(page.locator("#detail .note")).toHaveText("Code auf Anfrage");
});

test("Knackpunkt bei RatioVPN", async ({ page }) => {
  await page.goto("/#p-ratiovpn");
  await expect(page.locator("#detail .hard")).toContainText("Knackpunkt");
});

test("Geteilter Link öffnet das Projekt, Zurück führt zur Liste", async ({ page }) => {
  await page.goto("/#p-ratiovpn");
  await expect(page.locator("#detail h2")).toHaveText("RatioVPN");
  await page.click("#detail-back");
  await expect(page.locator("#detail")).toBeHidden();
  await expect(page).toHaveURL(/#index$/);
});

test("Sprachwechsel bei offenem Projekt", async ({ page }) => {
  await gotoReady(page, "/#p-rascio");
  await page.click("#lang-en");
  await expect(page.locator("#detail .sum")).toContainText("Is tonight worth going outside?");
  await page.click("#detail-back");
  await expect(page.locator("#more-list .row")).toHaveCount(5);
});

test("Rascio zeigt drei Handy-Bilder nebeneinander, die Formel darunter", async ({ page }) => {
  await gotoReady(page, "/#p-rascio");
  const shots = page.locator("#detail .media.phones figure.phone");
  await expect(shots).toHaveCount(3);
  const boxes = await Promise.all([0, 1, 2].map(i => shots.nth(i).boundingBox()));
  expect(Math.abs(boxes[0].y - boxes[2].y)).toBeLessThan(2);
  expect(boxes[0].x).toBeLessThan(boxes[1].x);
  const formula = await page.locator("#detail .formula").boundingBox();
  expect(formula.y).toBeGreaterThan(boxes[0].y + boxes[0].height);
});

test("Nur Tastatur: öffnen, schließen, Fokus zurück", async ({ page }) => {
  await gotoReady(page);
  const first = page.locator("#index-list a").first();
  await first.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#detail")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#detail")).toBeHidden();
  await expect(first).toBeFocused();
});

const jpg = /\/img\/.+\.jpg$/;

test("Vorschau erscheint über der ganzen Zeile", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop");
  await gotoReady(page);
  await page.locator("#index-list .row-name").first().hover();
  await expect(page.locator("#preview")).toHaveClass(/show/);
});

test("Vorschaubilder laden erst beim Hover", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop");
  const loaded = [];
  page.on("request", r => jpg.test(r.url()) && loaded.push(r.url()));
  await gotoReady(page);
  await page.locator("#index").scrollIntoViewIfNeeded();
  expect(loaded).toEqual([]);
  await page.locator("#index-list .row-name").first().hover();
  await expect.poll(() => loaded.length).toBeGreaterThan(0);
});

test("Handy lädt keine Vorschaubilder", async ({ page }, info) => {
  test.skip(info.project.name !== "mobile");
  const loaded = [];
  page.on("request", r => jpg.test(r.url()) && loaded.push(r.url()));
  await gotoReady(page);
  await page.locator("#index").scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  expect(loaded).toEqual([]);
});

test("Im Leerlauf ruht die Seite", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop");
  await countFrames(page);
  await gotoReady(page);
  await page.locator("#kontakt").scrollIntoViewIfNeeded();
  // Nach dem Einschwingen muss eine ganze Sekunde ohne nennenswerte Frames kommen.
  // Ohne Grafikkarte schwingt alles langsamer ein, daher bis zu 15 s Zeit
  await expect.poll(async () => {
    await page.evaluate(() => (window.__frames = 0));
    await page.waitForTimeout(1000);
    return page.evaluate(() => window.__frames);
  }, { timeout: 15_000, intervals: [0] }).toBeLessThanOrEqual(2);
});

test("Im Hero läuft die Animation weiter", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop");
  await countFrames(page);
  await gotoReady(page);
  await page.evaluate(() => (window.__frames = 0));
  await page.waitForTimeout(1000);
  expect(await page.evaluate(() => window.__frames)).toBeGreaterThan(5);
});

test("Planeten ziehen sichtbar ihre Bahnen", async ({ page }, info) => {
  test.skip(info.project.name === "reduced");
  await gotoReady(page);
  const snap = () => page.evaluate(() => {
    const c = document.getElementById("orbit"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    let lit = 0, sum = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i]) { lit++; sum += i * d[i]; }
    return { lit, sum };
  });
  const before = await snap();
  expect(before.lit).toBeGreaterThan(500);
  await page.waitForTimeout(500);
  expect((await snap()).sum).not.toBe(before.sum);
});

test.describe("ohne JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("Rolle und alle Projekte lesbar", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".hero .role .de")).toBeVisible();
    await expect(page.locator(".fallback li")).toHaveCount(11);
  });
});

test("Lightbox-Knopf folgt der Sprache", async ({ page }) => {
  await gotoReady(page, "/#p-ratiovpn");
  await page.click("#lang-en");
  await expect(page.locator("#lightbox-close")).toHaveAttribute("aria-label", "Close");
});

test("Unbekannte Adresse zeigt die 404-Seite", async ({ page }) => {
  const res = await page.goto("/gibt-es-nicht");
  expect(res.status()).toBe(404);
  await expect(page.locator("body")).toContainText("Ereignishorizont");
});

test("Namens-Link oben hat auch am Handy einen Namen", async ({ page }) => {
  await gotoReady(page);
  await expect(page.locator("header.top").getByRole("link", { name: "Alexander Fink" })).toBeVisible();
});
