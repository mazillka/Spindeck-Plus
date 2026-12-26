// Opens Steam's own library context menu (the one ≡ shows on a game tile:
// Play, Properties, Favorites, Manage…) for a game on the wheel.
//
// Found by *content*, not by its minified name (names change between client
// updates). Since the 2026-12 client Steam no longer exports it: only findVar
// (Decky 4) reaches it there. Decky 3 has no findVar, but runs on clients that export it.
// Confirmed on device (SteamOS 3.10, 2026-12): the library tile calls
//   showContextMenu(<Menu overview client="mostavailable" launchSource
//                     bInGamepadUI ownerWindow …/>, event, menuOptions())
import { findModuleExport, findVar, Navigation, showContextMenu } from "@decky/ui";
import { createElement } from "react";
import { debug } from "./log";

// Only a hit is cached: not found is looked up again on the next ≡ press (Steam
// may not have loaded the menu's module yet).
let cached: { Menu: any; options: any } | null = null;

const source = (v: any) => (typeof v === "function" ? Function.prototype.toString.call(v) : "");
/** The small wrapper that hands the menu its navigator and window instance. */
const isMenu = (v: any) => {
  const t = source(v);
  return t.length < 400 && t.includes("navigator:") && t.includes("instance:");
};
const isMenuOptions = (v: any) => {
  const t = source(v);
  return t.length < 200 && v.length === 0 && t.includes("bFitToWindow");
};

function findAppMenu() {
  if (cached) return cached;
  try {
    const find = findVar ?? findModuleExport;
    const Menu = find(isMenu);
    if (Menu) return (cached = { Menu, options: find(isMenuOptions) });
    debug("menu", "library context menu not found");
  } catch (e) {
    debug("menu", "search failed", e);
  }
  return cached;
}

const LAUNCH_SOURCE_LIBRARY = 100; // same value used for RunGame from the library

export function openNativeGameMenu(appid: number, overview: any, anchor: EventTarget | undefined, ownerWindow: any) {
  const found = findAppMenu();
  if (!found || !overview) {
    debug("menu", "falling back to the game page", { found: !!found, overview: !!overview });
    Navigation.Navigate(`/library/app/${appid}`); // fallback: game page has the ≡ menu
    return;
  }
  try {
    const el = createElement(found.Menu, {
      overview,
      client: "mostavailable",
      launchSource: LAUNCH_SOURCE_LIBRARY,
      bInGamepadUI: true,
      ownerWindow,
    });
    showContextMenu(el, anchor as any, found.options ? found.options() : undefined);
  } catch (e: any) {
    debug("menu", "open failed", e);
    Navigation.Navigate(`/library/app/${appid}`);
  }
}
