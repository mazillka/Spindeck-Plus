import { test } from "node:test";
import assert from "node:assert/strict";

const { watchControllers, notePadInput, deckInHands } = await import("../../src/controllers.ts");
const { teardownAll } = await import("../../src/safety.ts");

test("rubbing a Steam Controller's pad doesn't turn it into the Deck", () => {
  let onList;
  globalThis.SteamClient = { Input: { RegisterForControllerListChanges: (f) => (onList = f) } };
  watchControllers();
  onList([
    { nControllerIndex: 0, unVendorID: 0x28de, unProductID: 0x1205 },
    { nControllerIndex: 3, strName: "Steam Controller" },
  ]);
  notePadInput(3);
  assert.equal(deckInHands(), false);
  notePadInput(0);
  assert.equal(deckInHands(), true);
});

test("with no Deck in the controller list, the first pad used teaches which one it is", () => {
  let onList;
  globalThis.SteamClient = { Input: { RegisterForControllerListChanges: (f) => (onList = f) } };
  teardownAll(); // forget the previous controllers
  watchControllers();
  onList([{ nControllerIndex: 2, strName: "unnamed" }]);
  notePadInput(2);
  assert.equal(deckInHands(), true);
});

test("without the controller-list API, the Deck's number comes from Steam's controller store", () => {
  teardownAll();
  globalThis.SteamClient = { Input: {} };
  globalThis.ControllerStore = {
    GetControllers: () => [
      { nControllerIndex: 15, eControllerType: 4 },
      { nControllerIndex: 0, eControllerType: 38 },
    ],
  };
  watchControllers();
  notePadInput(0); // a Steam Controller's pad
  assert.equal(deckInHands(), false);
  notePadInput(15);
  assert.equal(deckInHands(), true);
  delete globalThis.ControllerStore;
});
