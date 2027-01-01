// What each place in Mothlight draws: calls, triangles, shadows, and the heaviest meshes.
//   npm run build && node tools/qa-village-cost.mjs [--file game.html] [--rows 12] [--only square,marsh]
//   CHROMIUM_PATH   a Chromium to use instead of Playwright's own
// It counts what reaches the card, so a machine without a graphics card gives the same numbers as one with.
import fs from "node:fs/promises";
import { createServer } from "node:http";
import { chromium } from "playwright";
import * as M from "../src/model.js";
import { OUTSIDE_VIEW } from "../src/village-camera.js";

const arg = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? or : process.argv[i + 1]; }, rows = +arg("rows", 0), only = arg("only", "")?.split(",").filter(Boolean);
// Where you stand, and what the village drew there before its art pass (calls, thousands of triangles): that is the budget.
const PLACES = [["entry", 87, -29, 0, 284, 1149], ["tree", 87, 24, 0, 278, 1281], ["rowan", 141, 24, 0, 257, 1204], ["square", 87, 74, 0, 220, 979], ["copse", -50, 170, 0, 146, 795], ["marsh", 127, 232, 0, 82, 347]].filter(([name]) => !only.length || only.includes(name));

const s = M.freshState(); Object.assign(s, { introSeen: true, coins: 48250, earned: M.LEVELS[13].at + 900 }); s.progression.claimed = M.LEVELS.slice(0, 14).map((l) => l.level); s.progression.pending = []; s.upgrades.plots = 4; M.inviteToVillage(s); M.finishTour(s); s.house.level = 3; s.shop.unlocked = true;
s.village.clock = 1800; s.village.quests.invitation = { step: 3, done: true }; s.village.quests["two-doorbells"] = { step: 3, done: true }; s.village.built["elowen-conservatory"] = s.village.built["rowan-workshop"] = true;
const html = await fs.readFile(arg("file", new URL("../dist/pumpkin-patch-voxel.html", import.meta.url))), server = createServer((q, r) => { if (q.url === "/favicon.ico") return r.writeHead(204).end(); r.setHeader("Content-Type", "text/html; charset=utf-8"); r.end(html); }); await new Promise((r) => server.listen(0, "127.0.0.1", r));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), page = await browser.newPage({ viewport: { width: 1280, height: 800 } }); page.setDefaultTimeout(180000);
// Nothing needs to be painted to be counted: the card's own draw calls are held back, everything else goes on.
await page.addInitScript(({ save, prefs }) => { const P = WebGL2RenderingContext.prototype; for (const k of ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced"]) P[k] = () => {}; localStorage.setItem("pumpkin-patch-voxel-reference-v1", JSON.stringify(save)); localStorage.setItem("pumpkin-patch-voxel-reference-v1-prefs", JSON.stringify(prefs)); }, { save: M.saveData(s), prefs: { music: false, sound: false, voiceEnabled: false, renderQuality: "sharp", glow: true, shadows: true, villageRenderer: "webgl", tvHinted: true } });
await page.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: "domcontentloaded" }); await page.waitForSelector("body[data-ready]");
await page.evaluate(() => { PumpkinVoxel.scene.player.setEnabled(true, "natalie"); PumpkinVoxel.openVillage(); }); await page.waitForFunction(() => PumpkinVoxel.village.active && !PumpkinVoxel.village.blocked); await page.evaluate(() => PumpkinVoxel.scene.villageView.lamplight?.finish());
let over = 0; for (const [name, x, z, yaw, calls, kilo] of PLACES) {
  await page.evaluate(({ x, z, yaw, pitch, distance }) => { PumpkinVoxel.village.place(x, z, { x: 0, z: -1 }); const v = PumpkinVoxel.scene.villageView; v.play.reset(v.play.state.subject, { x, z, yaw, pitch, distance }); }, { x, z, yaw, pitch: OUTSIDE_VIEW.pitch, distance: OUTSIDE_VIEW.distance });
  await page.evaluate(() => new Promise((r) => { let n = 12; const f = () => --n ? requestAnimationFrame(f) : r(); requestAnimationFrame(f); }));
  const got = await page.evaluate((rows) => {
    const d = PumpkinVoxel.scene.debug, r = d.renderer, info = r.info, v = PumpkinVoxel.scene.villageView, by = new Map(), real = r.renderBufferDirect; let calls = 0;
    r.renderBufferDirect = function (cam, scene, geo, mat, obj) { const t = info.render.triangles; real.apply(this, arguments); const n = info.render.triangles - t; calls++; let name = obj.name || (Array.isArray(mat) ? "" : mat.name) || obj.type, p = obj.parent; for (let i = 0; i < 5 && p; i++, p = p.parent) if (p.name) name = `${p.name}/${name}`; const key = (mat.isMeshDepthMaterial ? "shadow " : "") + name.slice(0, 80), a = by.get(key) ?? [0, 0]; a[0] += n; a[1]++; by.set(key, a); };
    info.autoReset = false; info.reset(); v.scene.traverse((o) => { if (o.isLight && o.castShadow) o.shadow.needsUpdate = true; }); r.setRenderTarget(null); r.render(v.scene, v.camera); const tri = info.render.triangles; r.renderBufferDirect = real; info.autoReset = true;
    return { calls, kilo: Math.round(tri / 1e3), heavy: [...by].sort((a, b) => b[1][0] - a[1][0]).slice(0, rows).map(([k, [n, c]]) => `    ${String(Math.round(n / 1e3)).padStart(5)}k ${String(c).padStart(4)}  ${k}`) };
  }, rows), good = got.calls <= calls && got.kilo <= kilo; if (!good) over++;
  console.log(`${good ? "ok  " : "OVER"} ${name.padEnd(7)} ${got.calls} calls of ${calls}, ${got.kilo}k triangles of ${kilo}k`); if (rows) console.log(got.heavy.join("\n"));
}
await browser.close(); server.close(); process.exit(over ? 1 : 0);
