import * as THREE from "three";
import { nightMaterial } from "./ride-night.js";

// A film of you, while you are in it. Somewhere in a set stands a camera, and
// somewhere else hangs a sheet on which what it sees is thrown: the lane, the
// wagon, the one beside you, and you. It is the wood as it really is, taken a
// dozen times a second and shown in one cold ink; when you turn your head, so
// does the one on the sheet. But there is a layer of things only a camera sees.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
// And one of things that only you see, and no camera.
export const UNSEEN = 1, INNER = 2, WIDE = 400, HIGH = 300;

const PARS = /* glsl */`
uniform sampler2D uFilm; uniform vec4 uShow; uniform float uRoll;   // how bright, burnt how far, how white, how much is wrong with it
float reelHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;
const SHOWN = /* glsl */`
  {
    float k = floor(uTime * 16.), h1 = reelHash(vec2(k, 1.3)), h2 = reelHash(vec2(k, 7.1)), h3 = reelHash(vec2(k, 4.7)); vec2 m = vUv - .5; float r2 = dot(m, m);
    // the film weaves in its gate, and when it is torn it slips
    vec2 p = vUv + (vec2(h1, h2) - .5) * vec2(.0032, .006) * (1. + 9. * uShow.w); p.y = fract(p.y + uRoll); p.x += uShow.w * .05 * sin(p.y * 31. + k * 2.1) * step(.55, h3);
    vec2 o = vec2(.9 / ${WIDE}., .9 / ${HIGH}.); vec3 c = (texture(uFilm, p + o).rgb + texture(uFilm, p - o).rgb + texture(uFilm, p + vec2(o.x, -o.y)).rgb + texture(uFilm, p + vec2(-o.x, o.y)).rgb) * .25;
    float l = dot(c, vec3(.36, .48, .16)) * 3.1; l = l * l / (l * l + .42 * l + .13) * 1.10;
    l += (reelHash(floor(p * vec2(${WIDE}., ${HIGH}.) * .8) + k * 3.7) - .5) * (.05 + .16 * l);
    // scratches run for a few frames, dust sits for one
    float run = floor(k / 6.), sx = reelHash(vec2(run, 3.)); l += .30 * (1. - smoothstep(.0004, .0022, abs(p.x - sx - .002 * sin(p.y * 9.)))) * step(.45, reelHash(vec2(run, 9.)));
    vec2 dust = vec2(reelHash(vec2(k, 21.)), reelHash(vec2(k, 23.))); l *= 1. - .8 * (1. - smoothstep(.006, .016, length((p - dust) * vec2(1.33, 1.) + .004 * sin(p.yx * 90.)))) * step(.6, h3);
    l = mix(l, 1.15, uShow.z);
    vec2 e = abs(m); float gate = (1. - smoothstep(.482, .496, e.x + .004 * sin(vUv.y * 40.))) * (1. - smoothstep(.476, .494, e.y + .005 * sin(vUv.x * 33.))), lamp = uShow.x * (.94 + .06 * h1) * (1. - r2 * 1.35);
    vec3 f = vec3(.78, .93, 1.) * max(l + .008, 0.) * gate * lamp * (.86 + texel.g * .4);
    // the gate jams: the frame browns, blisters and is gone, and there is only the lamp behind it
    if (uShow.y > 0.) {
      float n = textureLod(uNoise, vec3(vUv * 1.5, .37), 0.).r * .62 + textureLod(uNoise, vec3(vUv * 4.7, .8), 0.).r * .38, b = uShow.y * 1.55 - length((m - vec2(.06, -.04)) * vec2(1.3, 1.)) - (n - .5) * 1.15;
      f = mix(f, vec3(.62, .24, .05) * lamp * (.35 + l), smoothstep(-.30, -.05, b)); f = mix(f, vec3(.045, .012, .003) * lamp, smoothstep(-.07, -.012, b)); f = mix(f, vec3(1.7, 1.5, 1.15) * lamp, smoothstep(.0, .035, b));
    }
    sum += f * 1.2;
  }
`;

// `at` is where the lens is, in the world, whenever it is asked. `rate` is how many frames a second it takes.
export function createScreen(stage, { at, rate = 14 } = {}) {
  const { night } = stage, U = night.uniforms, eye = new THREE.PerspectiveCamera(30, WIDE / HIGH, .25, 45), target = new THREE.WebGLRenderTarget(WIDE, HIGH, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, samples: 2 }), show = { value: new THREE.Vector4(0, 0, 0, 0) }, roll = { value: 0 };
  eye.layers.enable(UNSEEN); const material = nightMaterial(night, stage.pictures.surface("linen"), { name: "film", shaded: true, both: true, uniforms: { uFilm: { value: target.texture }, uShow: show, uRoll: roll }, pars: PARS, paint: "body *= .010; F0 *= 0.;", extra: SHOWN, rough: [0, 1] });
  // the torch in your own hand, as it looks to a lens it is pointed at
  const flare = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ name: "flare", glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uBright: { value: 0 } }, vertexShader: "out vec2 q; void main() { q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "in vec2 q; layout(location = 0) out highp vec4 pc_out; uniform float uBright; void main() { float r = length(q), v = exp(-r * r * 190.) * 8. + exp(-r * r * 26.) * .30 + exp(-abs(q.y) * 70.) * exp(-abs(q.x) * 3.4) * .4; pc_out = vec4(vec3(v * uBright * (1. - smoothstep(.6, 1., r))), 1.); }" }));
  flare.name = "flare"; flare.visible = false; flare.frustumCulled = false; flare.renderOrder = 50; stage.wood.add(flare);
  const aim = V(), at_ = V(), want = V(), way = V(), to = V(), { wagon } = stage; let shot = -1, wide = 3, wanted = 3, ease = 2, aimed = false;
  const me = {
    eye, material, target, show, roll, aim, on: false, lamp: 1, sheet: null, fresh: true,
    // Turn the lens on a place in the wagon, so that so many metres of it fill the sheet from side to side.
    point(p, metres = 3, speed = 2) { want.copy(p); wanted = metres; ease = speed; if (!aimed) { aimed = true; at_.copy(want); wide = wanted; } }, get metres() { return wide; },
    tick(dt) {
      if (!me.on) { aimed = false; return; } const k = 1 - Math.exp(-dt * ease); at_.lerp(want, k); wagon.localToWorld(aim.copy(at_)); wide += (wanted - wide) * k; eye.position.copy(at()); const far = Math.max(.4, aim.distanceTo(eye.position)); eye.lookAt(aim); eye.fov = clamp(THREE.MathUtils.radToDeg(2 * Math.atan(wide * HIGH / WIDE / 2 / far)), 1.5, 80); eye.updateProjectionMatrix(); eye.updateMatrixWorld(true);
    },
    due: (time) => me.on && show.value.x > .003 && Math.floor(time * rate) !== shot,
    // Take a frame. Only the camera's own lamp is added to what light there is, and only what it is pointed at stands in it.
    expose(renderer, time) {
      shot = Math.floor(time * rate); const was = [U.uHeadAt, U.uHeadAim, U.uHeadColour, U.uTorchColour, U.uNearColour].map((u) => [u, u.value.clone()]), { meshes, left, right } = stage.body.hands, hidden = [meshes, left.wear, left.high, right.wear, right.high, me.sheet].filter((m) => m?.visible), far = aim.distanceTo(eye.position); eye.getWorldDirection(way);
      U.uHeadAt.value.copy(eye.position); U.uHeadAim.value.copy(way); U.uHeadColour.value.set(.9, 1, 1).multiplyScalar(me.lamp * (far * far + 1)); U.uTorchColour.value.multiplyScalar(.25); U.uNearColour.value.set(0, 0, 0); for (const m of hidden) m.visible = false;
      to.copy(eye.position).sub(U.uTorchAt.value).normalize(); const lit = was[3][1].x / 120, into = Math.max(0, to.dot(U.uTorchAim.value)); flare.material.uniforms.uBright.value = lit * (.05 + .25 * into ** 3 + 1.6 * into ** 28); flare.visible = lit > .01; flare.position.copy(U.uTorchAt.value); flare.quaternion.copy(eye.quaternion); flare.scale.setScalar(wide * .62); flare.updateMatrixWorld();
      stage.fill(eye); stage.picture.peek(renderer, stage.wood, eye, target); flare.visible = false; for (const m of hidden) m.visible = true; for (const [u, v] of was) u.value.copy(v); me.fresh = false;
    },
    dispose() { target.dispose(); flare.geometry.dispose(); flare.material.dispose(); },
  };
  return me;
}
