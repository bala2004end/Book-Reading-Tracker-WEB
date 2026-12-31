import { test, expect } from "@playwright/test";
test.use({ channel: "chrome", viewport: { width: 1366, height: 830 } });
test("reader journey", async ({ page }) => {
  test.setTimeout(65000);
  page.on("pageerror", (e) => console.error(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) console.log(r.status(), r.url());
  });
  const click = (t) =>
    page.getByText(t, { exact: true }).first().click({ timeout: 6500 });
  const fill = (name, v) =>
    page.getByLabel(name).first().fill(v, { timeout: 5000 });
  await page.goto("http://localhost:5173");
  await page.waitForSelector("form");
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: ".local/login.png" });
  await click("Create an account");
  const leaf = page.locator(".turnLeaf").first();
  await expect(leaf).toHaveCSS("animation-name", "turnPage");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(leaf).toHaveCSS("animation-name", "none");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await fill("Your name", "Quinn");
  await fill("Email address", "rq" + Date.now() + "@example.org");
  const password = crypto.randomUUID() + "Aa1!";
  const create = page.getByRole("button", { name: "Create account" });
  await page.locator("[name=password]").fill("letters");
  await expect(create).toBeDisabled();
  await page.locator("[name=password]").fill(password);
  await fill("Confirm password", "mismatch");
  await expect(page.getByText("Passwords do not match.")).toBeVisible();
  await expect(create).toBeDisabled();
  await fill("Confirm password", password);
  await expect(page.locator(".requirements .passed")).toHaveCount(5);
  await expect(create).toBeEnabled();
  await click("Create account");
  await click("Add Book");
  await fill("Book name", "My Reading Journal");
  await fill("Author", "Reader");
  await fill("Total pages", "100");
  await fill("Days to finish", "10");
  await page.locator("form .primary").click();
  await click("Add reading session");
  await fill("Pages read", "20");
  await click("Save reading session");
  await page.waitForSelector("text=20 / 100 pages");
  await click("Add note");
  await fill("Title, chapter", "An idea");
  await page.locator(".inputArea").fill("A small daily habit.");
  await expect(page.locator("form small")).toHaveText("Saved");
  await click("Save note");
  await click("Dashboard");
  await page.waitForSelector(".hero");
  await expect(
    page.locator(".recharts-bar-rectangle path").last(),
  ).toBeVisible();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: ".local/home.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: ".local/mobile.png", fullPage: true });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await click("Log Today’s Reading");
  await fill("Pages read", "80");
  await click("Save reading session");
  await fill("Rating", "5");
  await click("Save book review");
  await expect(page.locator(".overlay")).toHaveCount(0);
  await page.setViewportSize({ width: 1200, height: 850 });
  await page.locator("aside").getByText("Apply What You Learn").click();
  await click("Add lesson");
  await fill("What did I learn", "A daily practice");
  await page.getByLabel("Status").selectOption("Applied");
  await click("Save lesson");
  await expect(page.getByText("A daily practice")).toBeVisible();
  await page.locator("aside").getByText("Analytics").click();
  await expect(page.getByText("Pages per month")).toBeVisible();
  await page.locator("aside").getByText("Reading Calendar").click();
  await expect(page.locator(".met.selected")).toBeVisible();
  await page.locator("aside").getByText("Achievements").click();
  await expect(
    page.locator(".earned").getByText("Real-Life Learner"),
  ).toBeVisible();
  await page.locator("aside").getByText("Settings").click();
  await fill("Display name", "Quinn Lee");
  await click("Save settings");
  await expect(page.getByRole("status")).toHaveText("Saved");
  await click("Logout");
  await expect(
    page.getByRole("heading", { name: "Welcome back" }),
  ).toBeVisible();
});
