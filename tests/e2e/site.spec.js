import { test, expect } from "@playwright/test";
import { gotoReady } from "./helpers.js";

test("Startseite lädt ohne JavaScript-Fehler", async ({ page }) => {
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await gotoReady(page);
  await expect(page.getByRole("heading", { level: 1, name: "Alexander Fink" })).toBeVisible();
  expect(errors).toEqual([]);
});
