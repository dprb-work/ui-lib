import { expect, test } from "@playwright/test";

const story = "/iframe.html?id=foundations-states--shared-controls&viewMode=story";

for (const width of [390, 1440]) {
  test(`Shared controls at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto(story);
    // Both theme scopes mount their controls after their portal containers attach.
    for (const theme of ["light", "dark"]) {
      await page.getByRole("button", { name: `${theme} data color 2`, exact: true }).waitFor();
    }
    await page.evaluate(() => globalThis.document.fonts.ready);
    await expect(page).toHaveScreenshot(`shared-controls-${width}.png`, {
      fullPage: true,
      maxDiffPixelRatio: 0.002,
    });
  });
}
