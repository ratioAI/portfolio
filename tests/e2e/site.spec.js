import { test, expect } from "@playwright/test";
import { gotoReady } from "./helpers.js";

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

test("Seite steht nach spätestens 2,5 Sekunden", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("body")).toHaveClass(/settled/, { timeout: 2500 });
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
