/**
 * Generates reference screenshots of every page in dark/light mode.
 * Output: website/screenshots/<project>-<page>-<theme>.png
 * Run: npm run screenshots
 */
import { test } from "@playwright/test";

const pages = [
  ["overview", "/"],
  ["map", "/map?model=3B"],
  ["compare", "/compare"],
  ["method", "/method"],
  ["about", "/about"],
] as const;

for (const theme of ["dark", "light"] as const) {
  for (const [name, path] of pages) {
    test(`${name} – ${theme}`, async ({ page }, info) => {
      await page.addInitScript((t) => {
        localStorage.setItem("wff.theme", t);
        localStorage.setItem("wff.lang", "de");
        localStorage.setItem("wff.tourSeen", "1");
      }, theme);
      await page.goto(`/#${path}`);
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(name === "overview" ? 7000 : 2500);
      // Scroll through once so scroll-triggered reveal animations have run.
      if (name !== "map") {
        await page.evaluate(async () => {
          for (let y = 0; y < document.body.scrollHeight; y += 400) {
            window.scrollTo(0, y);
            await new Promise((r) => setTimeout(r, 120));
          }
          window.scrollTo(0, 0);
        });
        await page.waitForTimeout(1200);
      }
      await page.screenshot({ path: `screenshots/${info.project.name}-${name}-${theme}.png`, fullPage: name !== "map" });
    });
  }
}
