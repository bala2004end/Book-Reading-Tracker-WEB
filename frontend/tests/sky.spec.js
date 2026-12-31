import { test, expect } from "@playwright/test";
test.use({
  channel: "chrome",
  viewport: { width: 1366, height: 830 },
  reducedMotion: "no-preference",
});
test("birds fly and pause for reduced motion", async ({ page }) => {
  await page.goto("http://localhost:5173");
  const scene = page.locator(".art");
  const birds = () => scene.locator("canvas").evaluate((el) => el.toDataURL());
  await page.evaluate(() => document.fonts.ready);
  const leadingEdge = () =>
    scene.locator("canvas").evaluate((el) => {
      const { width, height } = el;
      const pixels = el.getContext("2d").getImageData(0, 0, width, height).data;
      for (let x = width - 1; x >= 0; x--) {
        for (let y = 0; y < height; y++) {
          if (pixels[(y * width + x) * 4 + 3] > 80) return x / width;
        }
      }
      return -1;
    });
  const before = await leadingEdge();
  expect(before).toBeGreaterThan(0);
  await expect.poll(leadingEdge).toBeGreaterThan(before + 0.035);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForTimeout(150);
  const paused = await birds();
  await scene.screenshot({ path: ".local/valley.png" });
  expect((await birds()) === paused).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await scene.screenshot({ path: ".local/sky-mobile.png" });
});
