import { expect, test, type Page } from "@playwright/test";

const errors: string[] = [];

async function open(page: Page, path: string, lang: "de" | "en" = "de") {
  errors.length = 0;
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript((l) => {
    localStorage.setItem("wff.lang", l);
    localStorage.setItem("wff.tourSeen", "1");
  }, lang);
  await page.goto(`/#${path}`);
}

test.describe("navigation & content", () => {
  test("overview shows claim, KPIs and disclaimer-free hero", async ({ page }) => {
    await open(page, "/");
    await expect(page.locator("h1")).toContainText("Waldbrandrisiko");
    await expect(page.getByText("775").first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("all pages load in both languages", async ({ page }) => {
    for (const lang of ["de", "en"] as const) {
      for (const path of ["/", "/map", "/compare", "/method", "/about"]) {
        await open(page, path, lang);
        await page.evaluate((l) => localStorage.setItem("wff.lang", l), lang);
        await page.reload(); // hash navigation alone does not reload the document
        await expect(page.locator("main")).toBeVisible();
        await expect(page.locator("html")).toHaveAttribute("lang", new RegExp(`^${lang}`));
      }
    }
    expect(errors).toEqual([]);
  });

  test("language switch translates the navigation and persists", async ({ page, isMobile }) => {
    test.skip(isMobile, "switch is in the mobile menu");
    await open(page, "/");
    await page.getByRole("radio", { name: "EN", exact: true }).click();
    await expect(page.getByRole("link", { name: "Model Comparison" }).first()).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem("wff.lang"))).toBe("en");
  });

  test("theme toggle switches data-theme", async ({ page }) => {
    await open(page, "/about");
    const html = page.locator("html");
    const before = await html.getAttribute("data-theme");
    await page.getByRole("button", { name: /Design aktivieren/ }).click();
    await expect(html).not.toHaveAttribute("data-theme", before ?? "");
  });

  test("unknown route shows the 404 page", async ({ page }) => {
    await open(page, "/does-not-exist");
    await expect(page.getByText("404")).toBeVisible();
  });
});

test.describe("risk map", () => {
  test("renders the map, the disclaimer and all 8 models", async ({ page, isMobile }) => {
    await open(page, "/map");
    await expect(page.locator('[data-testid="maplibre"] canvas').first()).toBeVisible();
    // Full disclaimer on desktop, short version on phones.
    await expect(page.getByText(isMobile ? /Historisch · 2021–2022/ : /Keine operative Echtzeit-Waldbrandwarnung/).first()).toBeVisible();
    if (!isMobile) {
      const options = page.locator("select").first().locator("option");
      await expect(options).toHaveCount(8);
    }
    expect(errors).toEqual([]);
  });

  test("deep link opens a sample detail panel", async ({ page }) => {
    await open(page, "/map?model=2B&sample=negatives_16992");
    await expect(page.getByText("negatives_16992").first()).toBeVisible();
  });

  test("filter: only wrong predictions reduces the visible count", async ({ page, isMobile }) => {
    test.skip(isMobile, "filters live in the bottom sheet on mobile");
    await open(page, "/map?model=3B");
    await page.getByRole("radio", { name: "Nur falsche" }).click();
    // 3B: 66 false positives + 42 false negatives = 108 wrong predictions
    await expect(page.getByText("108 von 775").first()).toBeVisible();
  });
});

test.describe("model comparison", () => {
  test("official numbers for 3B are shown", async ({ page }) => {
    await open(page, "/compare");
    await expect(page.getByText("93.31%").first()).toBeVisible();
  });

  test("scientific mode reveals ROC curves and the full table", async ({ page, isMobile }) => {
    test.skip(isMobile, "detail switch is in the mobile menu");
    await open(page, "/compare");
    await page.getByRole("radio", { name: "Wissenschaftlich", exact: true }).click();
    await expect(page.getByRole("heading", { name: /ROC/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Alle offiziellen Testkennzahlen" })).toBeVisible();
  });
});
