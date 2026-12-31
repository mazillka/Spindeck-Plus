// Regressions that once broke on device, ported from the old tests/*.mjs scripts.
import { expect, test, type Page } from "@playwright/test";
import { backend, events, homeReady, open, title, wheelReady, openPage } from "./helpers";

const REACT_BREAKAGE = /#130|invalid|Element type|Cannot read properties|not extensible|read only/i;

// #2: SteamGridDB's home patch ("Matching Recents Capsule") loaded before or after
// Spindeck Plus. Spindeck Plus keeps its patch last, so SteamGridDB patches Steam's real home
// (it reaches the recents row) and the wheel wraps the result: no React #130.
for (const order of ["first", "last"] as const) {
  test(`SteamGridDB's home patch loaded ${order}: wheel shown, SteamGridDB reaches Steam's recents row`, async ({ page }) => {
    const errors = await open(page, undefined, `?sgdb=${order}`);
    await expect(title(page)).toHaveText("AETHER DRIFT");
    await expect.poll(() => page.evaluate(() => (window as any).mock.sgdbHits)).toBeGreaterThan(0);
    expect(errors.filter((e) => REACT_BREAKAGE.test(e))).toEqual([]);
  });

  test(`SteamGridDB loaded ${order}, wheel turned off: Steam's own home, still patched by SteamGridDB`, async ({ page }) => {
    const errors = await open(page, { homeEnabled: false }, `?sgdb=${order}`);
    await expect(page.locator(".recent-row")).toBeVisible();
    await expect(title(page)).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => (window as any).mock.sgdbHits)).toBeGreaterThan(0);
    expect(errors.filter((e) => REACT_BREAKAGE.test(e))).toEqual([]);
  });
}

test("a rival plugin that also keeps its patch last: Spindeck Plus stops swapping, no loop", async ({ page }) => {
  const errors = await open(page, undefined, "?sgdb=last&rival");
  await expect(title(page)).toHaveText("AETHER DRIFT");
  await page.waitForTimeout(1500);
  const moves = await page.evaluate(() => (window as any).mock.rivalMoves);
  expect(moves).toBeLessThanOrEqual(5);
  await page.waitForTimeout(1000);
  expect(await page.evaluate(() => (window as any).mock.rivalMoves)).toBe(moves); // settled
  expect(errors.filter((e) => REACT_BREAKAGE.test(e))).toEqual([]);
});

test("installed and uninstalled while the home is open: the change shows at once", async ({ page }) => {
  await open(page, undefined, "?late");
  await expect(page.locator(".recent-row")).toBeVisible();
  await expect(page.locator("[data-spindeck-root]")).toHaveCount(0);
  await page.evaluate(() => (window as any).mock.install());
  await expect(page.locator("[data-spindeck-root]")).toBeVisible();
  await page.evaluate(() => (window as any).mock.unload());
  await expect(page.locator("[data-spindeck-root]")).toHaveCount(0);
  await expect(page.locator(".recent-row")).toBeVisible();
});

test("unload without React unmounting: everything done to Steam's UI is undone", async ({ page }) => {
  await open(page);
  await homeReady(page);
  await page.keyboard.press("ArrowDown"); // sections: the band styles Steam's header and the tab row
  await expect(page.locator(".tab-row")).toHaveAttribute("style", /margin-top/);
  await page.waitForTimeout(800);
  await page.keyboard.press("ArrowUp"); // back on the wheel: header cleared, circle input on
  await expect.poll(() => page.evaluate(() => (window as any).mock.keyboardActionset()), { timeout: 4000 }).toBe(true);
  const during = await page.evaluate(() => ({ cleared: document.querySelectorAll(".spindeck-clear-header").length, spacer: document.querySelectorAll("[data-spindeck-spacer]").length }));
  expect(during.cleared).toBeGreaterThan(0);
  expect(during.spacer).toBe(1);
  await page.evaluate(() => (window as any).mock.unload());
  const after = await page.evaluate(() => ({
    cleared: document.querySelectorAll(".spindeck-clear-header").length,
    style: !!document.getElementById("spindeck-clear-header-style"),
    spacer: document.querySelectorAll("[data-spindeck-spacer]").length,
    tabRowStyled: /margin-top|backdrop/.test(document.querySelector(".tab-row")!.getAttribute("style") ?? ""),
    headerBg: getComputedStyle(document.querySelector(".steam-header")!).backgroundColor,
    recentRow: getComputedStyle(document.querySelector(".recent-row")!).visibility,
    keyboardActionset: (window as any).mock.keyboardActionset(),
  }));
  expect(after).toEqual({ cleared: 0, style: false, spacer: 0, tabRowStyled: false, headerBg: "rgba(0, 0, 0, 0.5)", recentRow: "visible", keyboardActionset: false });
});

test("a crash inside the wheel falls back to Steam's original home", async ({ page }) => {
  await open(page, undefined, "?crash");
  await expect(page.locator(".recent-row")).toBeVisible();
  await expect(page.locator(".recent-row")).toHaveCSS("visibility", "visible");
  await expect(title(page)).toHaveCount(0);
});

test("an unknown Steam home layout: no errors, ▼ / ▲ still switch screens", async ({ page }) => {
  const errors = await open(page, undefined, "?flat");
  await homeReady(page);
  const slider = page.locator("[data-spindeck-root] > div");
  await page.keyboard.press("ArrowDown");
  await expect(slider).toHaveAttribute("style", /top: -100%/);
  await page.waitForTimeout(800);
  await page.keyboard.press("ArrowUp");
  await expect(slider).toHaveAttribute("style", /top: 0%/, { timeout: 3000 });
  expect(errors).toEqual([]);
});

test("Steam replacing only the tab row: the new row gets the band", async ({ page }) => {
  await open(page);
  await homeReady(page);
  await page.keyboard.press("ArrowDown");
  const row = page.locator(".tab-row");
  await expect(row).toHaveAttribute("style", /margin-top/);
  await row.evaluate((r) => {
    const fresh = r.cloneNode(true) as HTMLElement;
    fresh.removeAttribute("style");
    r.replaceWith(fresh);
  });
  await expect(row).toHaveAttribute("style", /margin-top/);
});

const field = (page: Page, label: string) => page.locator(`.dropdown[aria-label="${label}"]`);

test("picking a shorter list mid-roulette stops the spin instead of blanking the wheel", async ({ page }) => {
  await open(page, { baseView: "base:all" });
  await wheelReady(page);
  await page.keyboard.press("y");
  await page.keyboard.press("`"); // Quick Access
  await expect(page.getByText("Picking today")).toBeVisible();
  await openPage(page, "library");
  await field(page, "Main wheel").click(); // whole library → Favorites
  await expect(field(page, "Main wheel")).toContainText("Favorites");
  await expect(page.getByText("Picking today")).toHaveCount(0);
  await expect(title(page)).not.toBeEmpty();
});

test("L1 / R1: the art goes straight to the new view's game, never through another one's", async ({ page }) => {
  await open(page, { r1View: "base:all", r1Sort: "alpha", viewAnim: false });
  await wheelReady(page);
  for (let i = 0; i < 9; i++) await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(800);
  await page.evaluate(() => {
    const seen = ((window as any).artSeen = new Set<string>());
    const note = () => document.querySelectorAll("img.dw-hero").forEach((i) => seen.add(i.getAttribute("src")!));
    note();
    new MutationObserver(note).observe(document.body, { subtree: true, childList: true, attributes: true });
  });
  await page.keyboard.press("e");
  await expect.poll(() => page.evaluate(() => (window as any).artSeen.size)).toBeGreaterThan(1);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => (window as any).artSeen.size)).toBe(2); // the game before, the game after
});

test("a library refresh asked for too early still happens", async ({ page }) => {
  await open(page);
  await wheelReady(page);
  await page.evaluate(() => {
    (window as any).mock.apps.push({ appid: 4243, app_type: 1, display_name: "Late Install", installed: true, rt_last_time_played: Math.floor(Date.now() / 1000) + 60 });
    window.dispatchEvent(new Event("blur"));
    window.dispatchEvent(new Event("focus"));
  });
  await page.waitForTimeout(11_500); // LIBRARY_REFRESH_MS after the start-up read
  await page.keyboard.press("ArrowLeft");
  await expect(title(page)).toHaveText("LATE INSTALL");
});

test("panel: a new position resets the wheel centre; the default bottom text follows the language and isn't saved by passing through", async ({ page }) => {
  await open(page, { layout: "bottom", wheelXPct: 80 });
  await wheelReady(page);
  await page.keyboard.press("`");
  const saved = async () => (await backend(page, "get_settings")) as Record<string, unknown>;
  await openPage(page, "personalize");
  const own = page.locator("label.field", { hasText: "Bottom text" }).locator("input");
  await own.focus();
  await own.blur();
  await page.locator("[data-back] .field").click();
  await openPage(page, "controls");
  await field(page, "Rotating trackpad").click();
  await expect.poll(async () => (await saved()).rotatePad).toBe("right");
  expect(await saved()).toMatchObject({ wheelXPct: -1, ownerText: null });
  await expect(page.locator('[data-dw="owner-main"]')).toHaveText("My Steam Deck");
});

// UI review on a real Deck (2026-12): Steam's 2026-12 client and its 42 px button bar.
test("≡ opens Steam's own game menu, not the game page", async ({ page }) => {
  await open(page);
  await wheelReady(page);
  await page.keyboard.press("m");
  await expect.poll(() => events(page, "showContextMenu")).toEqual([[1000, { bFitToWindow: true }]]);
  expect(await events(page, "navigate")).toEqual([]);
});

test("side layout: long custom text stays above Steam's button bar and off the wheel", async ({ page }) => {
  await open(page, { ownerText: "A wonderful and very long Steam Deck title that never seems to end", subtitleText: "Subtitle" });
  await wheelReady(page);
  const bar = (await page.locator(".steam-footer").boundingBox())!;
  const sub = (await page.locator('[data-dw="corner-subtitle"]').boundingBox())!;
  expect(sub.y + sub.height).toBeLessThanOrEqual(bar.y);
  const owner = (await page.locator('[data-dw="corner-owner"]').boundingBox())!;
  const picked = await page.locator('[data-dw="capsule"]').evaluateAll((els) => Math.max(...els.map((e) => e.getBoundingClientRect().right)));
  expect(owner.x).toBeGreaterThan(picked);
});

test("touch: tapping a game selects it, tapping the selected one opens its page", async ({ page }) => {
  await open(page);
  await homeReady(page);
  const middle = page.viewportSize()!.height / 2;
  // The game right below the selected one, on the part that isn't covered by it.
  const spot = await page.locator('[data-dw="capsule"]').evaluateAll((els, y) => {
    const boxes = els.map((e) => e.getBoundingClientRect()).filter((r) => r.top + r.height / 2 > y + 20).sort((a, b) => a.top - b.top);
    return { x: boxes[0].left + boxes[0].width / 2, y: boxes[0].bottom - 8 };
  }, middle);
  const before = await title(page).textContent();
  await page.mouse.click(spot.x, spot.y);
  await expect(title(page)).not.toHaveText(before!);
  expect(await events(page, "navigate")).toEqual([]);
  await page.waitForTimeout(500);
  await page.mouse.click(spot.x, middle);
  await expect.poll(async () => (await events(page, "navigate")).length).toBe(1);
});

test("games that aren't installed carry a badge, installed ones don't", async ({ page }) => {
  await open(page);
  await wheelReady(page);
  await expect(page.locator('[data-dw="not-installed"]')).toHaveCount(0);
  await open(page, { baseView: "base:all" });
  await wheelReady(page);
  await expect(page.locator('[data-dw="not-installed"]').first()).toBeVisible();
});

// (Up to 10 s: LIBRARY_REFRESH_MS.)
test("an empty wheel says where to pick another list", async ({ page }) => {
  await open(page);
  await wheelReady(page);
  await page.evaluate(() => {
    (window as any).mock.apps.length = 0;
    window.dispatchEvent(new Event("focus"));
  });
  await expect(page.getByText("Pick another list in Quick Access (…) → Spindeck Plus")).toBeVisible({ timeout: 12_000 });
});

test("Game title size: the big title follows it, and keeps its look at the default", async ({ page }) => {
  for (const [textScale, px] of [[0.7, "20px"], [1.4, "27px"]] as const) {
    await open(page, { textScale });
    await wheelReady(page);
    await expect(title(page)).toHaveCSS("font-size", px);
  }
});

test("panel: the size captions name the real defaults", async ({ page }) => {
  await open(page, undefined, "?qam");
  await openPage(page, "display");
  await expect(page.locator(".qam").getByText("120 = default")).toBeVisible();
  await expect(page.locator(".qam").getByText("70 = default")).toBeVisible();
});

test("side layouts: the art starts at the top of the screen, on the side away from the wheel, with no strip above it", async ({ page }) => {
  for (const [layout, side] of [["side", "right"], ["opposite", "left"]] as const) {
    await open(page, { layout });
    await wheelReady(page);
    const art = (await page.locator("img.dw-hero").last().boundingBox())!;
    const width = page.viewportSize()!.width;
    expect(art.y, layout).toBeLessThanOrEqual(0);
    expect(art.width / art.height, layout).toBeCloseTo(2.4, 1);
    if (side === "right") expect(art.x + art.width, layout).toBeGreaterThanOrEqual(width);
    else expect(art.x, layout).toBeLessThanOrEqual(0);
  }
});
