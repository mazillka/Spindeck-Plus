// Renders docs/promo/hero.png (1920x1080), social.png (1280x640) and square.png (1080x1080) from docs/screenshots/:
//   npm ci --prefix devtools/mock && node devtools/promo/render.mjs
// The screenshots and docs/demo.gif are taken on a real Steam Deck; replace the JPGs, then run this again.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "../mock/node_modules/playwright/index.mjs";

const docs = new URL("../../docs/", import.meta.url);
const shot = (name) => `data:image/jpeg;base64,${readFileSync(new URL(`screenshots/${name}.jpg`, docs)).toString("base64")}`;
const logo = readFileSync(new URL("favicon.svg", docs), "utf8");
const device = (name, x, y, w) => `<div class=device style="left:${x}px;top:${y}px;width:${w}px"><img src="${shot(name)}"></div>`;

const page = ({ w, h, k, text, devices }) => `<!doctype html><meta charset=utf-8><style>
*{box-sizing:border-box;margin:0}
body{position:relative;width:${w}px;height:${h}px;overflow:hidden;font-family:"Segoe UI",Inter,system-ui,sans-serif;color:#eef4ff;background:radial-gradient(ellipse at 78% 45%,#1d3f5e 0%,#0c1119 68%)}
.text{position:absolute;left:${text.x}px;top:${text.y}px;width:${text.w}px}
.brand{display:flex;align-items:center;gap:${18 * k}px;font-size:${40 * k}px;font-weight:700}
.brand svg{width:${62 * k}px;height:${62 * k}px}
h1{margin-top:${34 * k}px;font-size:${58 * k}px;line-height:1.08;font-weight:800;letter-spacing:-.02em}
h1 b{color:#66c0f4}
p{margin-top:${22 * k}px;font-size:${25 * k}px;line-height:1.4;color:#b6c3d4}
.device{position:absolute;border-radius:36px;padding:16px;background:#1a1f2b;border:3px solid #3a4457;box-shadow:0 30px 80px #000a}
.device img{display:block;width:100%;border-radius:22px}
</style>${devices.join("")}
<div class=text><div class=brand>${logo}Spindeck Plus</div><h1>Your library,<br>on a <b>wheel</b>.</h1><p>A rotary home screen for Steam Deck. Rub the trackpad in a circle and feel every game click by.</p></div>`;

const images = {
  hero: { w: 1920, h: 1080, k: 1.4, text: { x: 110, y: 250, w: 640 }, devices: [device("bottom", 1020, 520, 820), device("side", 800, 70, 960)] },
  social: { w: 1280, h: 640, k: 1, text: { x: 64, y: 120, w: 440 }, devices: [device("side", 545, 86, 760)] },
  square: { w: 1080, h: 1080, k: 1.15, text: { x: 70, y: 60, w: 940 }, devices: [device("side", 100, 500, 880)] },
};

const browser = await chromium.launch();
for (const [name, image] of Object.entries(images)) {
  const tab = await browser.newPage({ viewport: { width: image.w, height: image.h } });
  await tab.setContent(page(image), { waitUntil: "load" });
  await tab.screenshot({ path: fileURLToPath(new URL(`promo/${name}.png`, docs)) });
  await tab.close();
  console.log("wrote", name);
}
await browser.close();
