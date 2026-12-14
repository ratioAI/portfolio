import { test, expect } from "@playwright/test";
import { gotoReady, countFrames } from "./helpers.js";

const DEMO = "https://boratio.fink-alexander.de/**";
const RASCIO_API = "https://rascio.fink-alexander.de/**";
// Die Tests wecken die echten Dienste nicht: Hier antworten sie sofort
test.beforeEach(async ({ page }) => {
  await page.route(DEMO, route => route.fulfill({ json: { status: "ok" }, headers: { "Access-Control-Allow-Origin": "*" } }));
  await page.route(RASCIO_API, route => route.fulfill({ body: "Healthy" }));
});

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

test("Rolle ist groß genug zum Lesen und passt in die Breite", async ({ page }, info) => {
  await gotoReady(page);
  const role = page.locator(".hero .role");
  const size = await role.evaluate(el => parseFloat(getComputedStyle(el).fontSize));
  expect(size).toBeGreaterThanOrEqual(info.project.name === "mobile" ? 14 : 17);
  const box = await role.boundingBox();
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize().width);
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

test("Kein Ladebildschirm: die Rolle ist sofort lesbar", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loader")).toHaveCount(0);
  await expect(page.locator(".hero .role .de")).toBeVisible();
});

test("Projekte beginnen spätestens nach zwei Bildschirmhöhen", async ({ page }, info) => {
  test.skip(info.project.name === "reduced");
  await gotoReady(page);
  const top = await page.locator("#index").evaluate(el => el.offsetTop);
  expect(top).toBeLessThanOrEqual(2 * page.viewportSize().height);
});

test("Reduzierte Bewegung: sofort alles sichtbar", async ({ page }, info) => {
  test.skip(info.project.name !== "reduced");
  await page.goto("/");
  await expect(page.locator(".hero .role .de")).toBeVisible();
  await expect(page.locator(".manifest-text.de")).toBeVisible();
});

test("Liste zeigt fünf Projekte mit Name und Einzeiler", async ({ page }) => {
  await gotoReady(page);
  await expect(page.locator("#index-list .row")).toHaveCount(5);
  await expect(page.locator("#index-list .row").first()).toContainText("Bewertet den Nachthimmel von 0 bis 100");
});

test("Projekt ohne Code zeigt einen Hinweis", async ({ page }) => {
  await page.goto("/#p-partyspiel");
  await expect(page.locator("#detail .note")).toHaveText("Teamprojekt, Code nicht öffentlich");
});

test("Boratio meldet, dass die Demo läuft, sobald sie antwortet", async ({ page }) => {
  await page.goto("/#p-boratio");
  await expect(page.locator("#detail .demo-state")).toHaveText("Demo läuft");
  await expect(page.locator("#detail .plinks a", { hasText: "Live-Demo" })).toHaveAttribute("href", "https://boratio.fink-alexander.de/");
});

test("Antwortet die Demo noch nicht, sagt die Seite, dass sie startet", async ({ page }) => {
  await page.route(DEMO, route => route.abort());
  await page.goto("/#p-boratio");
  await expect(page.locator("#detail .demo-state")).toHaveText("Demo startet, das dauert etwa eine Minute");
});

test("Projekte ohne Demo zeigen keinen Demo-Stand", async ({ page }) => {
  await page.goto("/#p-ratiovpn");
  await expect(page.locator("#detail .plinks")).toBeVisible();
  await expect(page.locator("#detail .demo-state")).toHaveCount(0);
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
  await expect(page.locator("#index-list .row")).toHaveCount(5);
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

test("Bei offenem Projekt ist die Seite dahinter gesperrt", async ({ page }) => {
  await gotoReady(page, "/#p-rascio");
  await expect(page.locator("main")).toHaveJSProperty("inert", true);
  await expect(page.locator("footer")).toHaveJSProperty("inert", true);
  await page.click("#detail-back");
  await expect(page.locator("main")).toHaveJSProperty("inert", false);
  await expect(page.locator("footer")).toHaveJSProperty("inert", false);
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

test("Planeten bewegen sich sichtbar", async ({ page }, info) => {
  test.skip(info.project.name === "reduced");
  await gotoReady(page);
  const snap = () => page.evaluate(() => {
    const c = document.getElementById("orbit"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    let lit = 0, sum = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i]) { lit++; sum += i * d[i]; }
    return { lit, sum };
  });
  const before = await snap();
  expect(before.lit).toBeGreaterThan(200);
  await page.waitForTimeout(500);
  expect((await snap()).sum).not.toBe(before.sum);
});

test.describe("ohne JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("Rolle und alle Projekte lesbar", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".hero .role .de")).toBeVisible();
    await expect(page.locator(".fallback li")).toHaveCount(5);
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

test("Der Mauszeiger des Systems bleibt sichtbar", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop");
  await gotoReady(page);
  await page.mouse.move(300, 300);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).cursor)).not.toBe("none");
  await expect(page.locator(".cursor")).toHaveCount(0);
});

test("Die Rascio-Formel passt am Handy in die Breite", async ({ page }, info) => {
  test.skip(info.project.name !== "mobile");
  await gotoReady(page, "/#p-rascio");
  const formula = page.locator("#detail .formula");
  await expect(formula).toBeVisible();
  expect(await formula.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test("Die Seite stößt die Rascio-API beim Laden an", async ({ page }) => {
  const called = page.waitForRequest("https://rascio.fink-alexander.de/health");
  await gotoReady(page);
  await called;
});

test("Rascio verlinkt die API-Doku", async ({ page }) => {
  await gotoReady(page, "/#p-rascio");
  await expect(page.locator("#detail .plinks a", { hasText: "API-Doku" })).toHaveAttribute("href", "https://rascio.fink-alexander.de/scalar");
});
