import { expect } from "@playwright/test";

// Seite laden und warten, bis Ladebildschirm und Einstiegsanimation durch sind
export async function gotoReady(page, path = "/") {
  await page.goto(path);
  await expect(page.locator("body")).toHaveClass(/settled/, { timeout: 4000 });
}
