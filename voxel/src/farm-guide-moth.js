// The guide moth: a small gold moth that shows where the guide card is
// pointing. On the overview it hovers over the spot, above a pool of light.
// While someone's walking it flies a little way ahead of them, and settles
// once they're close. It is three draw calls while it's out and none when it
// isn't, and it never touches the save.
import * as THREE from "three";

const GOLD = 0xffcb78, LEAD = 4.6, NEAR = 9;
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

// Both wings and the body as one mesh: `flap` says which side a corner swings
// on, so a single uniform beats them. Scalloped, a forewing over a hindwing.
function mothGeometry() {
  const at = [], tint = [], flap = [], index = [];
  const rim = new THREE.Color(0x9a4f1c), heart = new THREE.Color(0xe59a34), pale = new THREE.Color(0xf3c266), spot = new THREE.Color(0x8c3d1a);
  const fan = (side, hub, points, z) => {
    const start = at.length / 3; at.push(hub[0] * side, hub[1], z); tint.push(...pale.toArray()); flap.push(side);
    const n = points.length;
    for (const reach of [.62, .9, 1]) for (const [x, y] of points) {
      at.push((hub[0] + (x - hub[0]) * reach) * side, hub[1] + (y - hub[1]) * reach, z);
      tint.push(...(reach < .7 ? pale : reach < .95 ? heart : rim).toArray()); flap.push(side);
    }
    for (let i = 0; i < n - 1; i++) {
      const a = start + 1 + i, b = a + 1; index.push(start, a, b);
      for (let r = 0; r < 2; r++) { const p = start + 1 + r * n + i, q = p + 1, s = p + n, t = q + n; index.push(p, s, q, q, s, t); }
    }
  };
  const curve = (points, n = 16) => new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0))).getPoints(n).map((p) => [p.x, p.y]);
  const fore = curve([[.05, .2], [.26, .5], [.62, .66], [.8, .56], [.72, .38], [.66, .24], [.5, .1], [.28, .02], [.05, .04]]);
  const hind = curve([[.05, .06], [.3, .06], [.52, -.02], [.55, -.2], [.42, -.32], [.36, -.46], [.24, -.42], [.14, -.24], [.05, -.1]]);
  for (const side of [-1, 1]) { fan(side, [.05, .0], hind, -.012); fan(side, [.05, .12], fore, 0); }
  // An eye on each forewing, the way moths wear them.
  for (const side of [-1, 1]) { const start = at.length / 3; at.push(.5 * side, .4, .008); tint.push(...rim.toArray()); flap.push(side); for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI * 2; at.push((.5 + Math.cos(a) * .085) * side, .4 + Math.sin(a) * .085, .008); tint.push(...spot.toArray()); flap.push(side); if (i) index.push(start, start + i, start + i + 1); } }
  // A plump body and two curled feelers.
  const body = new THREE.SphereGeometry(1, 8, 6).toNonIndexed().getAttribute("position");
  for (const [y, w, h] of [[-.08, .062, .24], [.2, .075, .11]]) { const start = at.length / 3; for (let i = 0; i < body.count; i++) { at.push(body.getX(i) * w, y + body.getY(i) * h, .02 + body.getZ(i) * w); tint.push(...(body.getZ(i) > -.2 ? heart : rim).toArray()); flap.push(0); index.push(start + i); } }
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) { const p = (t) => [side * (.03 + t * .17), .29 + Math.sin(t * 1.9) * .17], a = p(i / 4), b = p((i + 1) / 4), start = at.length / 3; for (const [x, y, d] of [[...a, -.008], [...a, .008], [...b, -.008], [...b, .008]]) { at.push(x, y + d, .02); tint.push(...rim.toArray()); flap.push(0); } index.push(start, start + 2, start + 1, start + 1, start + 2, start + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(tint, 3)); g.setAttribute("flap", new THREE.Float32BufferAttribute(flap, 1)); g.setIndex(index);
  return g;
}

export function createGuideMoth() {
  const group = new THREE.Group(); group.name = "guide moth"; group.visible = false;
  const beat = { value: 0 }, pulse = { value: 0 }, shown = { value: 0 };
  const wings = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false });
  wings.onBeforeCompile = (shader) => {
    shader.uniforms.beat = beat;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute float flap;\nuniform float beat;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n  { float s = sin(beat) * .5 + .28, away = abs(position.x); transformed.x = position.x * cos(s); transformed.z += away * sin(s) * abs(flap); }");
  };
  wings.customProgramCacheKey = () => "guide-moth-1";
  const moth = new THREE.Mesh(mothGeometry(), wings); moth.name = "guide moth wings"; moth.renderOrder = 6; moth.frustumCulled = false;
  // Its own light: a soft halo round it, and a pool on the ground with a ring going out.
  const light = (body) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: { tint: { value: new THREE.Color(GOLD) }, pulse, shown },
    vertexShader: "varying vec2 at; void main() { at = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec2 at; uniform vec3 tint; uniform float pulse, shown; void main() { float r = length(at); if (r > 1.) discard; float a; ${body} gl_FragColor = vec4(tint * a * shown, 1.); #include <colorspace_fragment> }`.replace("#include", "\n#include").replace("> }", ">\n}") });
  const square = new THREE.PlaneGeometry(2, 2);
  const halo = new THREE.Mesh(square, light("a = pow(1. - r, 2.4) * .2;")); halo.name = "guide moth glow"; halo.renderOrder = 5;
  const pool = new THREE.Mesh(square, light("float ring = fract(pulse), edge = r - .25 - ring * .7; a = pow(1. - r, 1.6) * .2 + exp(-edge * edge * 420.) * (1. - ring) * .42 * smoothstep(1., .82, r);"));
  pool.name = "guide moth pool"; pool.rotation.x = -Math.PI / 2; pool.renderOrder = 2;
  group.add(moth, halo, pool);

  const at = new THREE.Vector3(), goal = new THREE.Vector3(), last = new THREE.Vector3();
  let spot = null, size = 0, wing = 0, settled = 0, out = false;
  return {
    group,
    get spot() { return spot; },
    set(next) { spot = next && Number.isFinite(next.x) && Number.isFinite(next.z) ? next : null; },
    // owner: where someone is walking, or null on the overview. pixels: how many a unit covers there.
    tick({ time, dt, camera, owner = null, pixels = 24, calm = false }) {
      const want = spot ? 1 : 0; size += (want - size) * ease(want ? 5 : 9, dt); shown.value = size;
      if (!spot && size < .02) { group.visible = out = false; return; }
      group.visible = true;
      let near = 1;
      if (spot) {
        goal.set(spot.x, spot.y ?? 2, spot.z);
        if (owner) {
          const dx = spot.x - owner.x, dz = spot.z - owner.z, far = Math.hypot(dx, dz);
          near = far < NEAR ? 1 : 0;
          if (!near) goal.set(owner.x + dx / far * LEAD, 1.9, owner.z + dz / far * LEAD);
        }
      }
      if (!out) { out = true; at.copy(goal); at.y += calm ? 0 : 2.6; if (owner && !calm) at.set(owner.x, 2.4, owner.z); last.copy(at); }
      if (calm) at.copy(goal); else at.lerp(goal, ease(near ? 3.4 : 5, dt));
      const speed = dt > 0 ? last.distanceTo(at) / dt : 0; last.copy(at);
      wing += dt * (calm ? 0 : 7 + Math.min(15, speed * 3)); beat.value = calm ? .6 : wing; pulse.value = calm ? .35 : time * .55;
      // At least a thumbnail across on the overview; its own size beside someone walking, growing with distance.
      const scale = (owner ? THREE.MathUtils.clamp(at.distanceTo(camera.position) / 15, .8, 2.4) * .78 : THREE.MathUtils.clamp(40 / Math.max(1, pixels), 1, 2.4)) * (.2 + .8 * size);
      const bob = calm ? 0 : Math.sin(time * 2.1) * .13;
      moth.position.set(at.x, at.y + bob, at.z); moth.quaternion.copy(camera.quaternion); moth.scale.setScalar(scale);
      if (!calm) moth.rotateZ(Math.sin(time * 1.3) * .12);
      halo.position.copy(moth.position); halo.quaternion.copy(camera.quaternion); halo.scale.setScalar(scale * 1.9);
      // The pool belongs to the spot itself, so it waits there until the moth has arrived over it.
      settled += ((spot && near && Math.hypot(at.x - spot.x, at.z - spot.z) < 1.2 ? 1 : 0) - settled) * ease(4, dt);
      pool.visible = settled > .03 && !!spot; if (pool.visible) { pool.position.set(spot.x, (spot.ground ?? 0) + .07, spot.z); pool.scale.setScalar(Math.max(.01, (.8 + scale * .55) * settled)); }
    },
    dispose() { group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); group.removeFromParent(); },
  };
}
