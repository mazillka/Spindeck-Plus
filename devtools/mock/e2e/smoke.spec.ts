// Smoke: the plugin loads in every entry point without errors.
import { expect, test } from "@playwright/test";
import { backend, open, openPage, title } from "./helpers";

test("home: the wheel replaces Steam's home, with the library on it", async ({ page }) => {
  const errors = await open(page);
  await expect(title(page)).toHaveText("AETHER DRIFT"); // most recently played first
  await expect(page.locator(".recent-row")).toBeHidden(); // Steam's recent row stays in the layout, invisible
  await expect(page.getByText("My Steam Deck")).toBeVisible();
  await expect(page.getByText("Today's game?")).toBeVisible();
  expect(errors).toEqual([]);
});

test("Quick Access panel: each page shows its sections and goes back to its row, with Back or Ⓑ", async ({ page }) => {
  const errors = await open(page, undefined, "?qam");
  const qam = page.getByLabel("Quick Access");
  const pages = [
    ["personalize", ["Personalize"]],
    ["library", ["Library"]],
    ["display", ["Display"]],
    ["controls", ["Wheel controls", "Haptics & sound"]],
    ["general", ["General", "About"]],
  ] as const;
  for (const [id, headings] of pages) {
    await openPage(page, id);
    for (const heading of headings) await expect(qam.getByRole("heading", { name: heading })).toBeVisible();
    await expect(page.locator("[data-back] .field")).toBeFocused();
    if (id === "general") {
      await expect(qam.getByText(/^Spindeck Plus v\d+\.\d+\.\d+(-[\w.]+)?$/)).toBeVisible();
      await page.keyboard.press("Escape");
    } else await page.locator("[data-back] .field").click();
    await expect(page.locator(`[data-cat="${id}"] .field`)).toBeFocused();
  }
  expect(errors).toEqual([]);
});

test("wheel turned off: Steam's own home, untouched", async ({ page }) => {
  await open(page, { homeEnabled: false });
  await expect(page.locator(".recent-row")).toBeVisible();
  await expect(title(page)).toHaveCount(0);
});

test("the /spindeck-plus page opens the wheel on its own route", async ({ page }) => {
  const errors = await open(page);
  await page.evaluate(() => (window as any).mock.go("/spindeck-plus"));
  await expect(title(page)).toHaveText("AETHER DRIFT");
  expect(errors).toEqual([]);
});

for (const [steam, text] of [
  ["koreana", "오늘의 게임은?"],
  ["german", "Spiel des Tages?"],
  ["japanese", "今日のゲームは？"],
]) {
  test(`${steam} Steam: the UI follows Steam's language`, async ({ page }) => {
    const errors = await open(page, undefined, `?lang=${steam}`);
    await expect(page.getByText(text)).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test("backend round-trip: settings written by the panel reach main.py", async ({ page }) => {
  await open(page, undefined, "?qam");
  await openPage(page, "controls");
  await page.getByLabel("Quick Access").locator(".field", { hasText: "Wheel sound" }).click();
  await expect.poll(async () => (await backend(page, "get_settings"))?.soundEnabled, { timeout: 3000 }).toBe(false);
});

test("the v1.3.0 hero art option is offered only for the side layouts, the wheel centre slider only for bottom / top", async ({ page }) => {
  for (const [layout, hero, slider] of [["side", 1, 0], ["opposite", 1, 0], ["bottom", 0, 1], ["top", 0, 1], ["center", 0, 0]] as const) {
    await open(page, { layout }, "?qam");
    await openPage(page, "display");
    const qam = page.getByLabel("Quick Access");
    await expect(qam.getByText("Wheel position")).toBeVisible();
    await expect(qam.getByText("Hero art v1.3.0 style"), layout).toHaveCount(hero);
    await expect(qam.getByText("Wheel centre", { exact: true }), layout).toHaveCount(slider);
  }
});
