// Builds the voxel reference into one offline file: dist/pumpkin-patch-voxel.html.
//   node build.mjs          one build
//   node build.mjs --dev    serve on http://localhost:8001 and rebuild on change
//   node build.mjs --out f  one build, written to f instead
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const root = path.dirname(fileURLToPath(import.meta.url));
// --readable leaves the code unminified, for profiling.
// --village builds the Mothlight explorer instead: dist/mothlight-village.html.
const village = process.argv.includes("--village");
// --hayride builds the haunted hayride by itself: dist/haunted-hayride.html.
// --hollow builds the Hollow House by itself: dist/hollow-house.html.
const solo = process.argv.includes("--hayride") ? { page: "hayride-solo", out: "haunted-hayride.html" } : process.argv.includes("--hollow") ? { page: "hollow-solo", out: "hollow-house.html" } : null;
const dev = process.argv.includes("--dev"), readable = process.argv.includes("--readable"), at = process.argv.indexOf("--out"), outFile = at > 0 ? path.resolve(process.argv[at + 1]) : null;
const MIME = { ".woff": "font/woff", ".woff2": "font/woff2", ".png": "image/png", ".webp": "image/webp" };
// A heavy picture goes in as its light copy (tools/light_pictures.py), as long as that was made from the picture as it is now.
const light = JSON.parse(fs.readFileSync(path.join(root, "assets/light/manifest.json"), "utf8"));
function dataUrl(file) {
  let bytes = fs.readFileSync(file), type = MIME[path.extname(file)]; const name = path.relative(path.join(root, "assets"), file).split(path.sep).join("/"), copy = light[name];
  if (copy) { if (createHash("sha256").update(bytes).digest("hex") === copy.of) { bytes = fs.readFileSync(path.join(root, "assets/light", `${name}.webp`)); type = MIME[".webp"]; } else console.warn(`assets/${name} has changed: run tools/light_pictures.py for its light copy`); }
  return `data:${type};base64,${bytes.toString("base64")}`;
}
const inline = (css) => css.replace(/url\('(assets\/[^']+)'\)/g, (m, rel) => `url('${dataUrl(path.join(root, rel))}')`);
// The hayride's packs stand in the page as text of their own, after the script: the game begins without reading a word of them (ride-pack.js, openPack).
const packs = new Map(), packed = () => [...packs].map(([id, file]) => `\n<script type="text/plain" id="${id}">${fs.readFileSync(file).toString("base64")}</script>`).join("");
const assets = {
  name: "assets",
  setup(build) {
    build.onLoad({ filter: /\.pack$/ }, ({ path: file }) => { const id = path.basename(file, ".pack"); packs.set(id, file); return { contents: `export default "#${id}"`, loader: "js", watchFiles: [file] }; });
    build.onLoad({ filter: /[\\/]assets[\\/].*\.(png|webp)$/ }, ({ path: file }) => ({ contents: dataUrl(file), loader: "text", watchFiles: [file] }));
  },
};

// where the packs go: right behind the script that asks for them
const behind = (page) => { const at = page.lastIndexOf("</script>") + "</script>".length; return page.slice(0, at) + packed() + page.slice(at); };
const writeHtml = {
  name: "write-html",
  setup(build) {
    build.onEnd((result) => {
      if (result.errors.length) return;
      const js = result.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
      if (solo) {
        const fonts = inline(fs.readFileSync(path.join(root, "src/style.css"), "utf8").split("\n").filter((l) => l.startsWith("@font-face")).join("\n"));
        const page = fs.readFileSync(path.join(root, `src/${solo.page}.html`), "utf8").replace("/* @build:style */", () => fonts + "\n" + fs.readFileSync(path.join(root, "src/ui/ride-house.css"), "utf8")).replace("/* @build:script */", () => js);
        const out = outFile ?? path.join(root, "dist", solo.out); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, behind(page));
        console.log(`${new Date().toLocaleTimeString()} built ${path.relative(root, out)} (${(fs.statSync(out).size / 1024).toFixed(0)} KB)`); return;
      }
      if (village) {
        const fonts = inline(fs.readFileSync(path.join(root, "src/style.css"), "utf8").split("\n").filter((l) => l.startsWith("@font-face")).join("\n"));
        const villageStyle = ["src/ui/village-ui.css", "src/ui/village-tokens.css", "src/ui/narration-controls.css"].map(f => fs.readFileSync(path.join(root, f), "utf8")).join("\n");
        const page = fs.readFileSync(path.join(root, "src/village-explorer.html"), "utf8").replace("/* @build:style */", () => fonts + "\n" + villageStyle).replace("/* @build:script */", () => js);
        const out = outFile ?? path.join(root, "dist", "mothlight-village.html");
        fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, page);
        console.log(`${new Date().toLocaleTimeString()} built ${path.relative(root, out)} (${(page.length / 1024).toFixed(0)} KB)`);
        return;
      }
      const css = inline(["src/style.css", "src/icons.css", "src/ui/house-skins.css", "src/ui/maze-commerce.css", "src/ui/house-placement.css", "src/ui/intro.css", "src/ui/maze-ride.css", "src/ui/meadow-chat.css", "src/ui/upgrade-menu.css", "src/ui/hayride.css", "src/ui/hayride-ride.css", "src/ui/ride-house.css", "src/ui/hollow-exterior.css", "src/ui/cooking.css", "src/ui/workshop-polish.css", "src/ui/service-menus.css", "src/ui/play-controls.css", "src/ui/carving.css", "src/ui/build-catalogue.css", "src/ui/service-premium.css", "src/ui/polish.css", "src/ui/menus.css", "src/ui/farm-work.css", "src/ui/home-customisation.css", "src/ui/garden-icons.css", "src/ui/cooking-simple.css", "src/ui/fishing.css", "src/ui/tv-mode.css", "src/ui/pad-cursor.css", "src/ui/village-ui.css", "src/ui/village-tokens.css", "src/ui/village-game.css", "src/ui/village-controls.css", "src/ui/village-decorate.css", "src/ui/village-chapters.css", "src/ui/village-conversation.css", "src/ui/village-polish.css", "src/ui/build-controls-polish.css", "src/ui/village-menu-refinement.css", "src/ui/level-rewards.css", "src/ui/farm-hud-navigation.css", "src/ui/guide-card.css", "src/ui/crossing.css", "src/ui/village-tour.css", "src/ui/village-feedback.css", "src/ui/village-expansion-pages.css", "src/ui/village-premium.css", "src/ui/idle-break.css", "src/ui/village-fidelity.css", "src/ui/village-couture.css", "src/ui/village-story-couture.css", "src/ui/village-catalogue-couture.css", "src/ui/homecoming.css", "src/ui/village-settings.css", "src/ui/farm-couture.css"].map((f) => fs.readFileSync(path.join(root, f), "utf8")).join("\n"));
      const voiceCss = fs.readFileSync(path.join(root, "src/ui/narration-controls.css"), "utf8");
      const html = fs.readFileSync(path.join(root, "src/index.html"), "utf8")
        .replace("/* @build:style */", () => css + "\n" + voiceCss).replace("/* @build:script */", () => js);
      const out = outFile ?? path.join(root, "dist", dev ? "index.html" : "pumpkin-patch-voxel.html");
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, behind(html));
      console.log(`${new Date().toLocaleTimeString()} built ${path.relative(root, out)} (${(fs.statSync(out).size / 1024).toFixed(0)} KB)`);
    });
  },
};
const options = { entryPoints: [path.join(root, solo ? `src/${solo.page}.js` : village ? "src/village-explorer.js" : "src/main.js")], bundle: true, loader: { ".mp3": "dataurl", ".mid": "binary", ".bin": "binary" }, format: "iife", minify: !dev && !readable, target: ["es2020"], write: false, outfile: "game.js", logLevel: "warning", plugins: [assets, writeHtml] };
if (dev) {
  const ctx = await esbuild.context(options);
  await ctx.watch();
  for (const f of ["src/index.html", "src/style.css", "src/icons.css"]) fs.watchFile(path.join(root, f), { interval: 300 }, () => ctx.rebuild());
  const { port } = await ctx.serve({ servedir: path.join(root, "dist"), port: 8001 });
  console.log(`Voxel reference: http://localhost:${port}/`);
} else {
  await esbuild.build(options);
}
