// Installs a zip on the Deck through Decky, from this computer: this checkout's build, or the zip you name.
//   DECK=192.168.1.209:8081 node devtools/deck/deploy.mjs [release/spindeckplus-1.5.0.zip]
// It confirms Decky's own dialog and keeps the settings, like the panel's Update button.
import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createSocket } from "node:dgram";
import { lookup } from "node:dns/promises";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { basename } from "node:path";
import { fileURLToPath } from "node:url";
import { connect, DECK, DECKY_PLUGINS, quote, resetFocus, sleep, TARGETS, waitFor } from "./cdp.mjs";

const NAME = "Spindeck Plus";
const root = fileURLToPath(new URL("../../", import.meta.url));
if (!process.argv[2]) execSync("bash scripts/package.sh", { cwd: root, stdio: "inherit" });
const { version: here } = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"));
const path = process.argv[2] ?? `${root}/release/spindeckplus-${here}.zip`;
const version = /^spindeckplus-(.+)\.zip$/.exec(basename(path))?.[1];
if (!version) throw new Error("Name the zip as the release does: spindeckplus-<version>.zip");
const zip = readFileSync(path);
const sha256 = createHash("sha256").update(zip).digest("hex");

const shared = await connect(TARGETS.shared);
const main = await connect(TARGETS.main);
const plugins = () => shared.eval(DECKY_PLUGINS);
const before = await plugins();
if (before.some((p) => p.name === "Spindeck" && !p.disabled)) {
  console.error("The original Spindeck is on, and both replace the home screen. Disable it in Decky's plugin list first.");
  process.exit(1);
}
const installed = before.some((p) => p.name === NAME);

// This computer's address on the Deck's network: the one a socket to it would use.
const { address: deckAddress } = await lookup(DECK.split(":")[0], { family: 4 });
const localAddress = await new Promise((resolve, reject) => {
  const socket = createSocket("udp4");
  socket.on("error", reject);
  socket.connect(9, deckAddress, () => {
    resolve(socket.address().address);
    socket.close();
  });
});
const server = createServer((_, response) => response.writeHead(200, { "Content-Type": "application/zip" }).end(zip)).listen(0, localAddress);
await new Promise((resolve) => server.once("listening", resolve));

try {
  // Decky removes the old copy first, and that deletes the settings unless the backend was told it's an update.
  if (installed && !(await shared.eval(`DeckyBackend.call("loader/call_plugin_method", ${quote(NAME)}, "prepare_update")`)))
    throw new Error("The plugin couldn't mark this as an update, so installing now would delete its settings.");
  const url = `http://${localAddress}:${server.address().port}/${basename(path)}`;
  await shared.eval(
    `SteamUIStore.WindowStore.GamepadUIMainWindowInstance.MenuStore.CloseSideMenus();
     DeckyBackend.call("utilities/install_plugin", ${quote(url)}, ${quote(NAME)}, ${quote(version)}, "${sha256}", ${installed ? 2 : 0}).then(() => true)`,
  );
  await waitFor(
    main,
    `(() => {
      const button = [...document.querySelectorAll("[class*=ConfirmDialog]")]
        .filter((el) => el.textContent.includes(${quote(NAME)}) && el.textContent.includes(${quote(version)}))
        .flatMap((el) => [...el.querySelectorAll("button, .DialogButton")])
        .find((el) => el.textContent.trim() === ${quote(installed ? "Update" : "Install")});
      button?.click();
      return !!button;
    })()`,
  );
  await sleep(installed ? 10000 : 2000); // the old copy is still listed until Decky has swapped the files
  await waitFor(shared, `${DECKY_PLUGINS}.then((all) => all.some((p) => p.name === ${quote(NAME)} && p.version === ${quote(version)}))`, 60000);
  await sleep(2000);
  await resetFocus(shared, "/library/home");
  console.log(`${NAME} ${version} is running on ${DECK}`);
} finally {
  shared.close();
  main.close();
  server.close();
}
