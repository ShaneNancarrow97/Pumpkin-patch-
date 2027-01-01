import * as THREE from "three";
import { SHORE, CLOUDS, paintFarShore, paintClouds } from "./content/far-shore.js";
import { buildFarmRange, farmRange, paintRange } from "./farm-range.js";

// The far shore in the scene (content/far-shore.js paints it): a canvas that leans back to face the farm's camera,
// just over the back row of trees, and the same painting run all the way round for walking the farm. Its shader
// keeps every texel one even size at any zoom, ripples the water and nothing standing in it, flickers the lamps,
// lets the smoke rise and carries cloud across the sky.
function shoreMaterial(map, uniforms, open = null) {
  const material = new THREE.MeshBasicMaterial({ map, fog: false, toneMapped: false, side: open ? THREE.BackSide : THREE.FrontSide });
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms, open ? { shoreOpen: { value: open.map }, shoreOpenAt: { value: new THREE.Vector4(open.x, open.y, open.w, open.h) } } : {});
    sh.fragmentShader = sh.fragmentShader.replace("#include <map_pars_fragment>", `#include <map_pars_fragment>
uniform float shoreTime, shoreAlive; uniform sampler2D shoreClouds; uniform vec2 shoreSize, shoreLake, shoreMoon;
float shoreHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec2 shoreCrisp(vec2 p, vec2 w) { vec2 s = floor(p + .5); return s + clamp((p - s) / w, -.5, .5); }
${open ? "uniform sampler2D shoreOpen; uniform vec4 shoreOpenAt;\nvec4 shoreTexel(vec2 p) { vec2 q = p - shoreOpenAt.xy; return q.x > .5 && q.y > 0. && q.x < shoreOpenAt.z - .5 && q.y < shoreOpenAt.w - .5 ? texture2D(shoreOpen, q / shoreOpenAt.zw) : texture2D(map, p / shoreSize); }" : "vec4 shoreTexel(vec2 p) { return texture2D(map, p / shoreSize); }"}
float shoreMark(vec2 p) { return shoreTexel(floor(p) + .5).a; }
bool shoreWet(float m) { return m > .4 && m < .7; }`)
      .replace("#include <map_fragment>", `{
  vec2 p = vMapUv * shoreSize, w = max(fwidth(p), vec2(1e-4)); float t = shoreTime, line = floor(shoreSize.y - p.y), mark = shoreMark(p), high = p.y - shoreSize.y + shoreLake.x;
  if (shoreAlive > .5 && shoreWet(mark)) {
    float near = (line - shoreLake.x) / (shoreLake.y - shoreLake.x); vec2 q = p; q.x += (sin(line * 1.7 + t * (.9 + near * .7)) + .6 * sin(line * .53 - t * .5)) * (.3 + near * 1.2);
    float m = shoreMark(q); if (shoreWet(m)) { p = q; mark = m; }
  }
  vec3 tone = shoreTexel(shoreCrisp(p, w)).rgb;
  if (shoreAlive > .5 && mark > .03) {
    vec2 cell = floor(p); float h = shoreHash(floor(cell / 3.)), k = 1.;
    if (mark > .9) k = .86 + .14 * sin(t * (1.5 + h * 2.5) + h * 40.) * (.75 + .25 * sin(t * 6.1 + h * 13.));
    else if (mark > .55) k = .74 + .4 * sin(t * 1.8 + shoreHash(cell) * 30. + line * .6);
    else if (mark > .25 && mark < .4) { float g = shoreHash(cell); k = g < .4 ? .3 + .8 * smoothstep(-.3, 1., sin(t * (.5 + g * 2.) + g * 50.)) : .9 + .1 * sin(t * 1.2 + g * 20.); }
    else if (mark > .15 && mark < .25) k = 1. + .16 * sin(line * .55 + t * 1.7 + floor(cell.x / 9.) * 2.1);
    tone *= k;
  }
  if (mark > .03 && mark < .1 || mark > .25 && mark < .4) {
    float up = high - 22.;
    if (up > .5 && up < ${CLOUDS.high - 1}.) {
      vec4 puff = texture2D(shoreClouds, shoreCrisp(vec2(p.x + t * .5, up), w) / vec2(${CLOUDS.wide}., ${CLOUDS.high}.)); float lit = puff.r, by = exp(-length(p - shoreMoon) / 64.);
      vec3 body = mix(vec3(.018, .009, .06), vec3(.058, .027, .155), smoothstep(.05, .5, lit)); body = mix(body, vec3(.17, .092, .29), smoothstep(.42, .95, lit)); body += vec3(.42, .22, .19) * by * lit * lit;
      tone = mix(tone, body, puff.a * .9 * smoothstep(0., 7., up));
    }
    if (shoreAlive > .5) {
      float n = floor(t / 11.), go = t - n * 11.;                                             // a shooting star now and then
      if (go < .9) { float a = shoreHash(vec2(n, 3.)), b = shoreHash(vec2(n, 7.)); vec2 dir = normalize(vec2(b > .5 ? 1. : -1., -.36)), d = p - vec2(a * shoreSize.x, shoreSize.y - shoreLake.x + 48. + b * 40.) - dir * go * 120.; float along = dot(d, -dir), side = abs(dot(d, vec2(dir.y, -dir.x))); if (along > 0. && side < .9) tone += vec3(.8, .72, .95) * smoothstep(30., 0., along) * (1. - go / .9); }
    }
  }
  tone = mix(vec3(dot(tone, vec3(.2126, .7152, .0722))), tone, .9);
  diffuseColor.rgb *= tone;
}`);
  };
  material.customProgramCacheKey = () => "far-shore-2" + (open ? "|open" : "");
  return material;
}

export function buildBackdrop(pitch) {
  // As the camera sees it the water starts just above the back row of trees (about 6 tall, a unit in front of it),
  // so the lake and the village show over them at any tilt. The sky runs on up for a zoomed-out tall phone.
  const { U, X0, WIDE, HIGH, JETTY } = SHORE, shoreHigh = 6 * Math.cos(pitch) - 1.6 * Math.sin(pitch) + .4, laid = farmRange(shoreHigh), art = paintFarShore(shoreHigh, (put, size) => paintRange(laid, put, size)), cloud = paintClouds();
  const texture = (a, colorSpace) => { const t = new THREE.DataTexture(a.data, a.width, a.height); Object.assign(t, { colorSpace, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, generateMipmaps: false, needsUpdate: true }); return t; };
  const uniforms = { shoreTime: { value: 0 }, shoreAlive: { value: 1 }, shoreClouds: { value: texture(cloud, THREE.NoColorSpace) }, shoreSize: { value: new THREE.Vector2(art.width, art.height) }, shoreLake: { value: new THREE.Vector2(...art.lake) }, shoreMoon: { value: new THREE.Vector2(art.moon[0], art.height - art.moon[1]) } };
  const map = texture(art, THREE.SRGBColorSpace), plane = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, HIGH), shoreMaterial(map, uniforms));
  plane.name = "The far shore"; plane.geometry.translate(X0 + WIDE / 2, HIGH / 2, 0); plane.position.set(0, 0, -.6); plane.rotation.x = -pitch;
  const range = buildFarmRange(laid, { ...uniforms, map: { value: map } }); plane.add(range.flat);

  // Round the walker: a drum painted inside, north where the canvas shows the jetty, its waterline at eye height.
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 96, 1, true), shoreMaterial(map, uniforms, { ...art.open, map: texture({ data: art.open.data, width: art.open.w, height: art.open.h }, THREE.SRGBColorSpace) })), uv = drum.geometry.attributes.uv, north = (JETTY - X0) / WIDE;
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i) + north - .5);
  drum.name = "The shore all round"; drum.frustumCulled = false; drum.raycast = () => {}; drum.renderOrder = -1;
  const waterline = shoreHigh / HIGH, around = new THREE.Group(); around.name = "All round the walker"; around.visible = false; around.add(drum, range.round);
  plane.userData = { uniforms, around, stand(at, far) { const unit = 2 * Math.PI * far / WIDE, tall = HIGH * unit; drum.scale.set(far, tall, far); drum.position.set(at.x, at.y + tall * (.5 - waterline), at.z); range.round.scale.setScalar(far); range.round.position.copy(at); } };
  return plane;
}
