// Photographs a model straight from the sculpting tools, in the game's own light, before it goes anywhere near the game.
//   node preview.mjs model.bin out.png '[[yaw, pitch, height looked at, how far, fov?], ...]' [width of one view] [height] [columns]
import { createRequire } from "node:module"; import { readFileSync, writeFileSync } from "node:fs"; import { dirname, resolve } from "node:path"; import { fileURLToPath } from "node:url";
import esbuild from "esbuild";
const require = createRequire(import.meta.url), here = dirname(fileURLToPath(import.meta.url)), { chromium } = require("playwright");
const [file, out, views, w = "640", h = "720", cols = "0"] = process.argv.slice(2);
const page_ = `
import * as THREE from "three"; import "${resolve(here, "../../src/cel.js")}";
window.show = (b64, views, W, H, C) => {
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)), n = new DataView(bytes.buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(bytes.slice(4, 4 + n))), base = 4 + n + (4 - n % 4) % 4;
  const take = (a, T) => new T(bytes.buffer.slice(base + a[0], base + a[0] + a[1] * T.BYTES_PER_ELEMENT));
  const cols = C || Math.min(views.length, 4), rows = Math.ceil(views.length / cols), renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.setSize(W * cols, H * rows); document.body.append(renderer.domElement);
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.1; renderer.setScissorTest(true); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(head.back ?? 0x8f86b8); scene.add(new THREE.HemisphereLight(0xc6c4ee, 0x85667c, 1.7));
  const sun = new THREE.DirectionalLight(0xfff0de, 2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -1.3, right: 1.3, top: 2, bottom: -.4, near: .1, far: 9 }); sun.shadow.normalBias = .006; sun.shadow.bias = -.0004; scene.add(sun, sun.target);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(1.4, 48).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xa398c0 })); floor.receiveShadow = true; if (!head.bare) scene.add(floor);
  let tris = 0; const image = head.map ? new Image() : null, draw = () => {
    for (const p of head.pieces) {
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(take(p.position, Float32Array), 3)); g.setAttribute("normal", new THREE.BufferAttribute(take(p.normal, Float32Array), 3)); g.setIndex(new THREE.BufferAttribute(take(p.index, Uint32Array), 1)); tris += p.index[1] / 3;
      if (p.colour) g.setAttribute("color", new THREE.BufferAttribute(take(p.colour, Float32Array), 3)); if (p.uv) g.setAttribute("uv", new THREE.BufferAttribute(take(p.uv, Float32Array), 2));
      let map = null; if (p.uv && image) { map = new THREE.Texture(image); map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 8; map.needsUpdate = true; }
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: !!p.colour, map, color: 0xffffff, roughness: p.rough ?? .8, side: p.double ? THREE.DoubleSide : THREE.FrontSide, wireframe: !!head.wire, transparent: !!p.glass, opacity: p.glass ? .16 : 1 })); m.castShadow = m.receiveShadow = !p.glass; scene.add(m);
      if (p.edges) { const e = new THREE.BufferGeometry(); e.setAttribute("position", g.getAttribute("position")); e.setIndex(new THREE.BufferAttribute(take(p.edges, Uint32Array), 1)); const l = new THREE.LineSegments(e, new THREE.LineBasicMaterial({ color: 0x1c1030, transparent: true, opacity: .55 })); l.material.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <project_vertex>", "#include <project_vertex> gl_Position.z -= .0004 * gl_Position.w;"); }; scene.add(l); }
      if (head.line && !p.glass && !head.wire && p.ink !== 0) { const ink = new THREE.MeshBasicMaterial({ color: 0x2a1530, side: THREE.BackSide }); ink.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <project_vertex>", "vec4 mvPosition = modelViewMatrix * vec4(transformed + normal * " + head.line + ", 1.); gl_Position = projectionMatrix * mvPosition;"); }; scene.add(new THREE.Mesh(g, ink)); }
    }
    views.forEach(([yaw, pitch, y, far, fov = 24, x = 0], i) => {
      const cam = new THREE.PerspectiveCamera(fov, W / H, .05, 40), a = yaw * Math.PI / 180, b = pitch * Math.PI / 180, at = new THREE.Vector3(x * Math.cos(a), y, -x * Math.sin(a)); cam.position.set(at.x + Math.sin(a) * Math.cos(b) * far, y + Math.sin(b) * far, at.z + Math.cos(a) * Math.cos(b) * far); cam.lookAt(at);
      sun.position.set(cam.position.x * .0 + Math.sin(a + (head.sun ?? .75)) * 2.4, 3.6, Math.cos(a + (head.sun ?? .75)) * 2.4); sun.target.position.set(0, .8, 0); sun.target.updateMatrixWorld();
      const X = (i % cols) * W, Y = (rows - 1 - Math.floor(i / cols)) * H; renderer.setViewport(X, Y, W, H); renderer.setScissor(X, Y, W, H); renderer.render(scene, cam);
    }); window.done = Math.round(tris); };
  if (image) { image.onload = draw; image.src = head.map; } else draw();
};`;
const { outputFiles } = await esbuild.build({ stdin: { contents: page_, resolveDir: here, loader: "js" }, bundle: true, write: false, format: "iife", minify: true });
const list = JSON.parse(views), browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? "/opt/pw-browsers/chromium", args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }), c = +cols || Math.min(list.length, 4), page = await browser.newPage({ viewport: { width: +w * c, height: +h * Math.ceil(list.length / c) } });
page.on("pageerror", (e) => console.log("page:", e.message)); page.on("console", (m) => m.type() === "error" && console.log("page:", m.text()));
await page.setContent("<style>body{margin:0}canvas{display:block}</style>"); await page.addScriptTag({ content: outputFiles[0].text });
await page.evaluate(([b, v, W, H, C]) => window.show(b, v, W, H, C), [readFileSync(file).toString("base64"), list, +w, +h, +cols]); await page.waitForFunction(() => window.done, null, { timeout: 90000 });
writeFileSync(out, await page.screenshot()); console.log("triangles", await page.evaluate(() => window.done)); await browser.close();
