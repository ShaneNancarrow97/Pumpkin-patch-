// The pond's water (content/farm-plan.js POND): pale at the bank and deep blue in the middle, the evening sky and the
// lamps lying on it, thin bright lines wandering over it. One flat oval and no lights: it reads the farm's baked
// lamplight (ground-light.js) and its clock.
import * as THREE from "three";
import { farmLightUniforms } from "./ground-light.js";
import { POND } from "./content/farm-plan.js";

export const POND_LEVEL = -.075;
export function createPondWater() {
  const material = new THREE.ShaderMaterial({
    uniforms: { ...farmLightUniforms, pond: { value: new THREE.Vector4(POND.x, POND.z, POND.rx, POND.rz) } },
    vertexShader: "varying vec2 vAt; void main() { vec4 at = modelMatrix * vec4(position, 1.); vAt = at.xz; gl_Position = projectionMatrix * viewMatrix * at; }",
    fragmentShader: `
varying vec2 vAt; uniform sampler2D farmLightMap; uniform vec4 farmLightRect; uniform float farmClock; uniform vec4 pond;
float dot2(vec2 p) { p = fract(p * vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float drift(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(dot2(i), dot2(i + vec2(1., 0.)), f.x), mix(dot2(i + vec2(0., 1.)), dot2(i + 1.), f.x), f.y); }
void main() {
  // Drawn in the farm's own small squares, like the ground round it.
  vec2 at = (floor(vAt * 20.) + .5) / 20., q = (at - pond.xy) / pond.zw, w = at + vec2(sin(at.y * 3.1 + farmClock * .7), cos(at.x * 2.7 - farmClock * .6)) * .06;
  float r = length(q), deep = smoothstep(1.02, .3, r + (drift(at * 1.7) - .5) * .3); deep = mix(deep, floor(deep * 3. + .5) / 3., .7);
  vec3 c = mix(vec3(.06, .235, .31), vec3(.018, .042, .17), deep);
  c += vec3(.045, .032, .13) * drift(w * .8 + farmClock * .03) * (.4 + .6 * deep);
  float vein = smoothstep(.05, .018, abs(drift(w * 2.1 + vec2(farmClock * .1, -farmClock * .07)) - .5)); c += vec3(.06, .19, .25) * vein * (.8 - .5 * deep);
  float lap = smoothstep(.9, .97, r + sin(farmClock * 1.1 + atan(q.y, q.x) * 7.) * .012 + (drift(at * 5.) - .5) * .07); c = mix(c, vec3(.26, .47, .56), lap * .5);
  vec3 lamp = texture2D(farmLightMap, (w - farmLightRect.xy) * farmLightRect.zw).rgb; lamp *= lamp;
  c += lamp * vec3(1., .62, .26) * (.05 + .5 * smoothstep(.7, .78, drift(vec2(w.x * 3.4, w.y * 11. - farmClock * .5))));   // lamplight, broken into short bright dashes
  vec2 s = floor(at * 6.); c += step(.965, dot2(s + 11.)) * (.5 + .5 * sin(farmClock * 1.7 + dot2(s) * 40.)) * vec3(.42, .46, .62) * deep * step(length(fract(at * 6.) - .5), .2);
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
  const water = new THREE.Mesh(new THREE.CircleGeometry(1, 56).rotateX(-Math.PI / 2).scale(POND.rx + .14, 1, POND.rz + .14), material); water.position.set(POND.x, POND_LEVEL, POND.z); water.name = "The pond's water"; return water;
}
