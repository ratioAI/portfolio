// Nimmt img/og.jpg neu auf: den ersten Bildschirm der Seite in der Größe, die Linkvorschauen erwarten.
// Nach jeder Änderung an Rolle, Tagline oder Projektzahl laufen lassen, sonst zeigt die Vorschau den alten Stand.
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const PORT = 4179;
const SIZE = { width: 1200, height: 630 };
const JPEG_QUALITY = 88;
// So lange braucht das Schwarze Loch nach der Einstiegsanimation, bis es ruhig im Bild steht
const SETTLE_MS = 2500;

const root = fileURLToPath(new URL("..", import.meta.url));
const target = fileURLToPath(new URL("../img/og.jpg", import.meta.url));

const server = spawn(process.execPath, ["tests/serve.mjs", String(PORT)], { cwd: root, stdio: ["ignore", "pipe", "inherit"] });
await new Promise((resolve, reject) => {
  server.stdout.once("data", resolve);
  server.once("error", reject);
});

const executablePath = process.env.CHROME_PATH || undefined;
const browser = await chromium.launch({ executablePath });
try {
  const page = await browser.newPage({ viewport: SIZE });
  await page.goto(`http://localhost:${PORT}/`);
  await page.waitForSelector("body.settled");
  // Kopfzeile und Scroll-Hinweis sind Bedienelemente und haben in einem Standbild nichts zu suchen
  await page.addStyleTag({ content: "header.top,.scroll-cue{visibility:hidden!important}" });
  await page.waitForTimeout(SETTLE_MS);
  await page.screenshot({ path: target, type: "jpeg", quality: JPEG_QUALITY });
  console.log(`img/og.jpg neu aufgenommen (${SIZE.width}×${SIZE.height})`);
} finally {
  await browser.close();
  server.kill();
}
