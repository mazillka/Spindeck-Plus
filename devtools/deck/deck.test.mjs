// Drives the installed plugin on a real Steam Deck with the D-pad and buttons only, like a player:
//   DECK=192.168.1.209:8081 node --test devtools/deck/deck.test.mjs
// It checks what a Steam update can break and the browser mock can't show. It never launches a game or changes a setting.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { connect, DECKY_PLUGINS, resetFocus, sleep, TARGETS, waitFor } from "./cdp.mjs";

const NAME = "Spindeck Plus";
// Steam's GamepadButton values.
const BUTTON = { A: 1, B: 2, Y: 4, UP: 9, DOWN: 10, LEFT: 11, RIGHT: 12, MENU: 14 };
const MENUS = "SteamUIStore.WindowStore.GamepadUIMainWindowInstance.MenuStore";
const PATH = "SteamUIStore.WindowStore.GamepadUIMainWindowInstance.m_history.location.pathname";

let shared, main, quickAccess, settings;
const errors = [];

const press = async (button, wait = 400) => {
  await shared.eval(`FocusNavController.DispatchVirtualButtonClick(${button}); true`);
  await sleep(wait);
};
const title = () => main.eval(`document.querySelector('[data-dw="title"]')?.textContent ?? null`);
const goHome = async () => {
  await shared.eval(`${MENUS}.CloseSideMenus(); true`);
  await resetFocus(shared, "/library/home");
  await waitFor(main, `!!document.querySelector('[data-dw="title"]')`);
  await sleep(1000); // the wheel ignores ▲ / ▼ right after arriving
};

before(async () => {
  [shared, main, quickAccess] = await Promise.all([TARGETS.shared, TARGETS.main, TARGETS.quickAccess].map(connect));
  const plugins = await shared.eval(DECKY_PLUGINS);
  const plugin = plugins.find((p) => p.name === NAME);
  assert.ok(plugin && !plugin.disabled, `${NAME} isn't installed and on: run devtools/deck/deploy.mjs first`);
  assert.ok(!plugins.some((p) => p.name === "Spindeck" && !p.disabled), "The original Spindeck is on too: disable it first");
  settings = await shared.eval(`DeckyBackend.call("loader/call_plugin_method", ${JSON.stringify(NAME)}, "get_settings")`);
  assert.notEqual(settings?.homeEnabled, false, "Use the wheel as Home is off");
  console.log(`${NAME} ${plugin.version}`);
  for (const page of [shared, main]) {
    page.on(({ method, params }) => {
      const text = JSON.stringify(params);
      const failed = method === "Runtime.exceptionThrown" || (method === "Runtime.consoleAPICalled" && params.type === "error");
      if (failed && /spindeck[ -]plus/i.test(text)) errors.push(text.slice(0, 500));
    });
    await page.send("Runtime.enable");
  }
  await goHome();
});

after(async () => {
  await goHome().catch(() => {});
  for (const page of [shared, main, quickAccess]) page?.close();
});

test("the wheel is the home screen and fills it", async () => {
  const box = await main.eval(`(() => {
    const r = document.querySelector("[data-spindeck-root]").getBoundingClientRect();
    return [r.x, r.y, Math.round(r.width - innerWidth), Math.round(r.height - innerHeight)];
  })()`);
  assert.deepEqual(box, [0, 0, 0, 0]);
});

test("▶ and ◀ move one game and back", async () => {
  const start = await title();
  await press(BUTTON.RIGHT, 900);
  const next = await title();
  assert.notEqual(next, start);
  await press(BUTTON.LEFT, 900);
  assert.equal(await title(), start);
});

test("Ⓨ spins the roulette and it lands", async () => {
  // The pill by the title: a "Y" badge, then its text.
  const pill = `([...document.querySelectorAll("[data-spindeck-root] span")].find((el) => el.textContent === "Y")?.parentElement.textContent ?? null)`;
  const idle = await main.eval(pill);
  assert.ok(idle);
  await press(BUTTON.Y, 700);
  const picking = await main.eval(pill);
  assert.notEqual(picking, idle, "it says it's picking");
  await waitFor(main, `${pill} !== ${JSON.stringify(picking)}`, 25000);
  const result = await main.eval(pill);
  assert.notEqual(result, idle, "it stopped without picking a game");
  assert.ok(result.toUpperCase().endsWith((await title()).toUpperCase()), `"${result}" isn't the game on the wheel`);
  await waitFor(main, `${pill} === ${JSON.stringify(idle)}`, 10000);
});

test("Ⓐ opens the game's page, Ⓑ comes back to the wheel", async (t) => {
  if (settings?.aLaunches) return t.skip("Ⓐ launches the game on this Deck");
  await press(BUTTON.A, 2000);
  assert.match(await shared.eval(PATH), /^\/library\/app\/\d+/);
  await press(BUTTON.B, 2000);
  assert.equal(await shared.eval(PATH), "/library/home");
  assert.ok(await title());
  await goHome();
});

test("≡ opens Steam's own game menu, Ⓑ closes it", async () => {
  // Steam draws the menu in a window or an overlay of its own, so count what its store has open.
  const visible = `[...document.querySelectorAll("[class*=contextMenu i], [role=menu]")].filter((el) => el.getBoundingClientRect().height > 40).length`;
  const before = await main.eval(visible);
  await press(BUTTON.MENU, 1200);
  const path = await shared.eval(PATH);
  const open = await main.eval(visible);
  await press(BUTTON.B, 900);
  assert.equal(path, "/library/home", "the plugin fell back to the game page: Steam's menu wasn't found");
  assert.ok(open > before, "no menu appeared");
  assert.equal(await main.eval(visible), before);
});

test("▼ shows Steam's own sections, ▲ brings the wheel back", async () => {
  const wheelTop = () => main.eval(`Math.round(document.querySelector("[data-spindeck-wheel]").getBoundingClientRect().bottom)`);
  const start = await wheelTop();
  await press(BUTTON.DOWN, 1500);
  assert.ok((await wheelTop()) < start / 2, "the wheel didn't move out of the way");
  for (let i = 0; i < 6 && (await wheelTop()) < start; i++) await press(BUTTON.UP, 900);
  assert.equal(await wheelTop(), start);
});

test("Steam still has the vibration call the wheel uses", async () => {
  assert.equal(await shared.eval(`!!(typeof SteamClient.Input.TriggerHapticPulse === "function" && window.ControllerStore.GetControllers().some((c) => [4, 10].includes(c.eControllerType)))`), true);
});

test("every control in the Quick Access panel can be reached with the D-pad", async () => {
  await shared.eval(`${MENUS}.OpenQuickAccessMenu(999); true`);
  await sleep(1500);
  // Opened by name when Decky shows its plugin list; it may already be on this panel.
  await quickAccess.eval(`[...document.querySelectorAll("button, .DialogButton")].find((el) => el.textContent.trim() === ${JSON.stringify(NAME)})?.click(); true`);
  await waitFor(quickAccess, `document.body.innerText.includes(${JSON.stringify(`${NAME} v`)})`);
  await press(BUTTON.RIGHT, 600);
  for (let i = 0; i < 30; i++) await press(BUTTON.UP, 60);
  // ▼ only: ◀ ▶ would move the sliders. Every focused control gets a mark, until focus stays put at the end.
  const mark = `(() => { const el = document.querySelector(".gpfocus"); const seen = el?.dataset.dpadSeen; if (el) el.dataset.dpadSeen = "1"; return !seen; })()`;
  for (let still = 0, i = 0; i < 80 && still < 3; i++) {
    still = (await quickAccess.eval(mark)) ? 0 : still + 1;
    await press(BUTTON.DOWN, 170);
  }
  const [count, missed] = await quickAccess.eval(`(() => {
    const seen = "[data-dpad-seen]";
    // The smallest element with both the home switch's section and the version line is the whole panel.
    let panel = [...document.querySelectorAll("div")].filter((el) => el.textContent.includes(${JSON.stringify(`${NAME} v`)})).pop();
    while (panel.querySelectorAll(".Focusable").length < 20) panel = panel.parentElement;
    const controls = [...panel.querySelectorAll(".Focusable")].filter((el) => !el.querySelector(".Focusable") && el.getBoundingClientRect().height > 0);
    // In a row of buttons (colours, the two pads) reaching one is enough: ◀ ▶ do the rest.
    const row = (el) => { const group = el.parentElement.closest(".Focusable"); return group && panel.contains(group) && group !== panel ? group : el; };
    return [controls.length, controls.filter((el) => !el.matches(seen) && !el.closest(seen) && !row(el).querySelector(seen)).map((el) => (el.textContent.trim() || el.className).slice(0, 80))];
  })()`);
  await shared.eval(`${MENUS}.CloseSideMenus(); true`);
  assert.ok(count > 20, `only ${count} controls found: the panel's markup changed`);
  assert.deepEqual(missed, []);
});

test("no errors from the plugin", () => assert.deepEqual(errors, []));
