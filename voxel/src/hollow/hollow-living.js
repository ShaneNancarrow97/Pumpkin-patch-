import * as THREE from "three";
import { nightMaterial } from "../ride/ride-night.js";
import { UNSEEN } from "../ride/ride-screen.js";

// Pictures that are alive. Somewhere in a room there is an eye that is not
// yours, and what it sees hangs framed on a wall: as a painting, done over again
// ten times a second by somebody with a broad brush, or as a looking-glass. Both
// are the room as it really is, and a little more: what stands on the layer
// UNSEEN is there for that eye alone.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

const FLAT = "out vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0., 1.); }";
const HASH = "float dab(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } float wash(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(dab(i), dab(i + vec2(1., 0.)), f.x), mix(dab(i + vec2(0., 1.)), dab(i + vec2(1., 1.)), f.x), f.y); }\n";
// The brush: of the four corners round a point the calmest is taken, and laid on flat (Kuwahara's way); it is never held twice alike. What was light becomes pigment, and old varnish lies over it.
const OILS = HASH + /* glsl */`
in vec2 vAt; uniform sampler2D uFrom; uniform vec2 uTexel; uniform vec3 uBrush; layout(location = 0) out highp vec4 pc_out;   // which stroke this is, how broad the brush, how much light it is done by
vec3 seen(vec2 p) { vec3 c = textureLod(uFrom, clamp(p, .002, .998), 0.).rgb * uBrush.z; float m = max(c.r, max(c.g, c.b)); return c * (1. + m * .16) / (1. + m); }
void main() {
  vec2 w = vec2(wash(vAt * vec2(17., 21.) + uBrush.x * 7.1), wash(vAt * vec2(19., 15.) - uBrush.x * 3.7)) - .5, p = vAt + w * uTexel * 9.; vec3 best = vec3(0.); float least = 1e9;
  for (int q = 0; q < 4; q++) { vec3 m = vec3(0.), s = vec3(0.); vec2 d = vec2(q % 2 == 0 ? 1. : -1., q < 2 ? 1. : -1.) * uTexel * uBrush.y; for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) { vec3 c = sqrt(seen(p + vec2(float(i), float(j)) * d)); m += c; s += c * c; } m /= 16.; s = abs(s / 16. - m * m); float v = s.r + s.g + s.b; if (v < least) { least = v; best = m; } }
  vec3 c = best * best; float l = dot(c, vec3(.3, .55, .15)); c = mix(vec3(l), c, .86) * vec3(1.06, .95, .74) + vec3(.011, .0066, .0030); pc_out = vec4(c, l);
}`;
const PAINTED = HASH + "uniform sampler2D uFilm; uniform vec3 uAlive; uniform vec4 uBare;\n";      // its own light, that of the varnish, and how old it is; and where there is no paint yet: a place, how far round it, and how much of the rest is missing
const PAINT = /* glsl */`
  float raw = 0.; vec3 oil = texture(uFilm, vUv).rgb; { vec3 cloth = texture(map, vUv * vec2(3.1, 3.9)).rgb; vec2 tooth = texture(relief, vUv * vec2(3.1, 3.9)).xy, e = min(vUv, 1. - vUv);
  float ragged = wash(vUv * vec2(26., 9.)) * .6 + wash(vUv * vec2(70., 31.)) * .4, hole = length((vUv - uBare.xy) * vec2(.82, 1.) ) - uBare.z * (.72 + .5 * ragged); raw = uBare.z > .001 ? 1. - smoothstep(-.006, .010, hole) : 0.; raw = max(raw, uBare.w * (1. - smoothstep(.02, .06, min(e.x, e.y) + .05 * (ragged - .5))));
  // under it the linen, and on that the charcoal: an oval, and the cross a face is hung upon
  vec2 q = (vUv - uBare.xy) * vec2(.82, 1.) / max(uBare.z, .01); float oval = abs(length(q * vec2(1.25, .95)) - .52), coal = (1. - smoothstep(.012, .045, oval)) + (1. - smoothstep(.010, .030, abs(q.x + .03 * sin(q.y * 5.)))) * step(abs(q.y), .62) + (1. - smoothstep(.010, .030, abs(q.y - .05 + .04 * q.x))) * step(abs(q.x), .50); coal *= .35 + .65 * wash(vUv * vec2(210., 260.));
  vec3 linen = cloth * vec3(1.9, 1.7, 1.35) * (1. - .8 * clamp(coal, 0., 1.)); // an old one is crazed all over, and brown, and dusty
  float web = min(abs(wash(vUv * vec2(33., 41.)) - .5), abs(wash(vUv * vec2(57., 49.) + 7.) - .5)), crack = (1. - smoothstep(.0, .030, web)) * (.12 + .60 * uAlive.z); oil = mix(oil, vec3(dot(oil, vec3(.35, .5, .15))) * vec3(1.02, .82, .55) + vec3(.012, .010, .007) * wash(vUv * vec2(5., 7.)), .62 * uAlive.z);
  body = mix(oil * (.90 + .25 * cloth.g) * (1. - crack), linen, raw) * .34; N = bump(n, vUv * vec2(3.1, 3.9), tooth); rough = mix(.46, .95, raw); F0 = vec3(.022) * (1. - raw) * uAlive.y; }`;
const GLASSED = HASH + "uniform sampler2D uFilm; uniform vec3 uAlive; uniform vec4 uBare;\n", GLASS = "body = vec3(.002); rough = .08; F0 = vec3(.03) * uAlive.y;";
// Old silver: it has gone at the edges, and in spots, and gives back a little less than it gets.
const SILVER = /* glsl */`{ vec2 e = min(vUv, 1. - vUv); float rim = min(e.x, e.y), rot = wash(vUv * vec2(13., 17.)) * .6 + wash(vUv * vec2(61., 47.)) * .4, gone = smoothstep(.10 * rot + .012, .004, rim) * .9 + .55 * smoothstep(.70, .84, rot) * smoothstep(.34, .0, rim); vec2 bend = (vec2(wash(vUv * 6.), wash(vUv * 6. + 9.)) - .5) * .0035; sum += texture(uFilm, vec2(1. - vUv.x, vUv.y) + bend).rgb * vec3(.80, .84, .80) * uAlive.x * (1. - gone) + vec3(.0009, .0011, .0010) * gone; }`;

// Whether it is to be seen at all: every room it hangs in has to be.
const shownAll = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
const quad = () => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)); return g; };

// One of them, by name: it is made once and kept, however often its scene is begun again. `mirror` for a glass; otherwise it is oils. `rate`: how many times a second it is done.
export function living(stage, name, { wide = 400, high = 500, rate = 10, mirror = false, brush = 1.25, light = 5, glow = .10 } = {}) {
  stage.living ??= new Map(); if (stage.living.has(name)) return stage.living.get(name);
  const { night } = stage, U = night.uniforms, target = (samples) => new THREE.WebGLRenderTarget(wide, high, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, samples }), raw = target(mirror ? 4 : 2), eye = new THREE.PerspectiveCamera(50, wide / high, .08, 30);
  let done = mirror ? raw : target(0), kept = null;
  const alive = { value: V(mirror ? 1 : glow, mirror ? 1 : .16, 0) }, bare = { value: new THREE.Vector4(.5, .5, 0, 0) }, uniforms = { uFilm: { value: done.texture }, uAlive: alive, uBare: bare };
  const material = nightMaterial(night, stage.pictures.surface("linen"), { name: mirror ? "looking-glass" : "oils", shaded: true, casts: false, uniforms, bump: .55, rough: [0, .5], pars: mirror ? GLASSED : PAINTED, paint: mirror ? GLASS : PAINT, extra: mirror ? SILVER : "{ float falls = dot(sum, vec3(.35, .5, .15)) / max(dot(body, vec3(.35, .5, .15)), .012); sum *= 1.5 / (1. + .55 * falls); } sum += oil * (1. - raw) * uAlive.x;"   /* (a torch held to it does not burn a hole in it: the light is evened out, not the paint) */ });
  const oils = mirror ? null : new THREE.ShaderMaterial({ name: "the brush", glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { uFrom: { value: raw.texture }, uTexel: { value: new THREE.Vector2(1 / wide, 1 / high) }, uBrush: { value: V(0, brush, light) } }, vertexShader: FLAT, fragmentShader: OILS }), easel = mirror ? null : new THREE.Mesh(quad(), oils), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); if (easel) easel.frustumCulled = false;
  const p = V(), q = V(), n = V(), right = V(), up = V(), m = new THREE.Matrix4(); let shot = -1;
  eye.layers.enable(UNSEEN); const me = {
    name, eye, material, alive, bare, raw, get done() { return done; }, on: false, /* one more has to be taken, whatever else */ must: false, fresh: true, sheet: null, /* what is set up for it alone, and struck again: (true | false) => … */ staged: null, /* (dt) => where its eye is now */ aim: null, /* () => what is to be noted of a picture that has just been taken */ mark: null, hides: [],
    // Another canvas in the same frame: the one that was there is kept as it is, and comes back the next time.
    swap() { kept ??= target(0); [done, kept] = [kept, done]; uniforms.uFilm.value = done.texture; },
    // Look from a place at a place, both in the world.
    from(place, to, fov = 50) { eye.position.copy(place); eye.up.set(0, 1, 0); eye.fov = fov; eye.aspect = wide / high; eye.updateProjectionMatrix(); eye.lookAt(to); eye.updateMatrixWorld(true); return me; },
    // A looking-glass shows what your own eye would see from behind it, through it as through a window. (Its sheet is a plane of `w` by `h` about its middle, facing +z.)
    reflect(w, h) {
      const sheet = me.sheet; sheet.updateWorldMatrix(true, false); m.copy(sheet.matrixWorld); right.setFromMatrixColumn(m, 0); up.setFromMatrixColumn(m, 1); const sx = right.length(), sy = up.length(); right.normalize(); up.normalize(); n.copy(right).cross(up); q.setFromMatrixPosition(m); p.copy(stage.camera.position).sub(q); const off = p.dot(n); if (off < .02) return false;
      const x = p.dot(right), y = p.dot(up), near = off, W = w * sx / 2, H = h * sy / 2; eye.position.copy(stage.camera.position).addScaledVector(n, -2 * off);
      // (the other way about: from in there, what is on your right is on its left)
      eye.matrixAutoUpdate = false; eye.matrix.makeBasis(right.clone().negate(), up, n.clone().negate()).setPosition(eye.position); eye.matrixWorld.copy(eye.matrix); eye.matrixWorldInverse.copy(eye.matrix).invert(); eye.projectionMatrix.makePerspective(-W + x, W + x, H - y, -H - y, near, near + 24); eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert(); return true;
    },
    tick(dt) { if (me.on) me.aim?.(dt); }, living: true, /* once more, however short a while ago the last was */ again() { shot = -1; },
    // Is anybody looking? It is done as often as its rate says, and only if it hangs somewhere before you.
    due(time) { if (!me.on || !me.sheet || !shownAll(me.sheet)) return false; const c = stage.camera; me.sheet.getWorldPosition(p).sub(c.position); const far = p.length(); if (!me.must && far > 1.6 && p.dot(c.getWorldDirection(q)) < far * .30) return false; return mirror || me.must || Math.floor(time * rate) !== shot; },
    expose(renderer, time) {
      shot = Math.floor(time * rate); const { camera, desk, flames, body } = stage, { meshes, left, right: r } = body.hands, own = stage.cues?.company.own?.a.mesh, hidden = [meshes, left.wear, left.high, r.wear, r.high, own, mirror ? me.sheet : null, ...me.hides].filter((o) => o?.visible), near = U.uNearColour.value.clone(); me.staged?.(true); U.uNearColour.value.set(0, 0, 0); for (const o of hidden) o.visible = false;
      desk.tick(0, time, eye.position); flames.tick(eye.position); stage.picture.peek(renderer, stage.wood, eye, raw); for (const o of hidden) o.visible = true; me.staged?.(false); U.uNearColour.value.copy(near); desk.tick(0, time, camera.position); flames.tick(camera.position);
      if (!mirror) { const was = renderer.getRenderTarget(), tone = renderer.toneMapping; oils.uniforms.uBrush.value.x = shot % 97; renderer.toneMapping = THREE.NoToneMapping; renderer.setRenderTarget(done); renderer.render(easel, flat); renderer.setRenderTarget(was); renderer.toneMapping = tone; } me.mark?.(); me.fresh = me.must = false;
    },
    // Where a place in the world comes in the picture: across and up, 0 to 1.
    lands(place, out = V()) { out.copy(place).project(eye); return out.set(out.x * .5 + .5, out.y * .5 + .5, out.z); },
    dispose() { raw.dispose(); kept?.dispose(); if (done !== raw) done.dispose(); material.dispose(); oils?.dispose(); easel?.geometry.dispose(); },
  };
  stage.living.set(name, me); stage.screens.push(me); return me;
}

// A plane to hang one on, `w` by `h`, facing +z. (The kit's surfaces want to know how light they are; this one is as light as it is.)
export function sheet(material, w, h, name = "a living picture") { const g = new THREE.PlaneGeometry(w, h), n = g.attributes.position.count; g.setAttribute("shade", new THREE.BufferAttribute(new Float32Array(n * 4).fill(1), 4)); const m = new THREE.Mesh(g, material); m.name = name; m.userData.casts = false; return m; }
