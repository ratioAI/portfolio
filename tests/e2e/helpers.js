import { expect } from "@playwright/test";

// Seite laden und warten, bis Ladebildschirm und Einstiegsanimation durch sind
export async function gotoReady(page, path = "/") {
  await page.goto(path);
  await expect(page.locator("body")).toHaveClass(/settled/, { timeout: 4000 });
}

// Zählt jeden ausgeführten requestAnimationFrame-Callback in window.__frames (vor gotoReady aufrufen)
export async function countFrames(page) {
  await page.addInitScript(() => {
    window.__frames = 0;
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = cb => raf(t => { window.__frames++; cb(t); });
  });
}
