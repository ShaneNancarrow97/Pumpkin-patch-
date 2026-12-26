import * as THREE from "three";

// The light a ripe pumpkin gives: a soft pool on the soil that breathes, with faint rays turning in it, and a few
// motes rising. Every plot's together, one additive draw however many are ready.
const MOTES = 6;
export function createReadyGlow(scene, plots) {
  const time = { value: 0 }, per = MOTES + 1, n = plots.length * per, spots = new Float32Array(n * 4), tint = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3), quad = new THREE.PlaneGeometry(1, 1), geometry = new THREE.InstancedBufferGeometry();
  plots.forEach((p, i) => { for (let k = 0; k < per; k++) spots.set([p.x, .2, p.z, k], (i * per + k) * 4); });
  geometry.index = quad.index; geometry.setAttribute("position", quad.getAttribute("position")); geometry.setAttribute("uv", quad.getAttribute("uv")); geometry.setAttribute("spot", new THREE.InstancedBufferAttribute(spots, 4)); geometry.setAttribute("tint", tint); geometry.instanceCount = n;
  const material = new THREE.ShaderMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide, uniforms: { time },
    vertexShader: `attribute vec4 spot; attribute vec3 tint; uniform float time; varying vec2 vUv; varying vec3 vTint; varying float vMote;
      void main() { vUv = uv; float beat = fract(spot.x * .37 + spot.z * .61) * 6.2832; vMote = step(.5, spot.w); vTint = tint; vec4 at;
        if (vMote < .5) { at = viewMatrix * vec4(spot.x + position.x * 2.7, spot.y, spot.z - position.y * 2.5 + .06, 1.); vTint *= .82 + .18 * sin(time * 2.2 + beat); }
        else { float life = fract(time * (.13 + .02 * fract(spot.w * .57)) + spot.w * .618 + beat), turn = spot.w * 2.4 + beat + time * .25, out_ = .42 + .22 * fract(spot.w * .71);
          at = viewMatrix * vec4(spot.x + cos(turn) * out_, spot.y + .12 + life * 1.35, spot.z + sin(turn) * out_ * .8 + .1, 1.); float show = sin(life * 3.1416); at.xy += position.xy * (.1 + .12 * show); vTint *= show; }
        if (tint.r + tint.g + tint.b < .001) at = vec4(0., 0., 9., 1.); gl_Position = projectionMatrix * at; }`,
    fragmentShader: `uniform float time; varying vec2 vUv; varying vec3 vTint; varying float vMote;
      void main() { vec2 p = vUv * 2. - 1.; float a;
        if (vMote > .5) { vec2 q = abs(p); a = pow(max(0., 1. - pow(q.x, .55) - pow(q.y, .55)), 1.3) * 2.6 + .25 * exp(-dot(p, p) * 9.); }
        else { float r = length(p), ray = .5 + .5 * cos(atan(p.y, p.x) * 9. + time * .22) * cos(atan(p.y, p.x) * 4. - time * .13); a = exp(-r * r * 4.6) * (.34 + .2 * ray * smoothstep(.15, .5, r)) * (1. - smoothstep(.78, 1., r)); }
        gl_FragColor = vec4(vTint * a, 1.); }` });
  const mesh = new THREE.Mesh(geometry, material); mesh.name = "Ripe pumpkins' light"; mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.raycast = () => {}; scene.add(mesh);
  const now = new Array(plots.length).fill(0), colour = new THREE.Color();
  return {
    // The colour plot i glows in, or nought for dark.
    set(i, hex) { if (now[i] === hex) return; now[i] = hex; if (hex) colour.setHex(hex); else colour.setRGB(0, 0, 0); for (let k = 0; k < per; k++) tint.setXYZ(i * per + k, colour.r, colour.g, colour.b); tint.needsUpdate = true; mesh.visible = now.some(Boolean); },
    tick(seconds, still = false) { if (!still) time.value = seconds % 3600; },
  };
}
