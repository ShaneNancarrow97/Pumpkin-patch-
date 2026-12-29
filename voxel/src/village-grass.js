// Grass on Mothlight's lawns: clumps of five small cards painted with blades (content/village-grass.js), each clump
// taking the colour of the turf it stands in (village-ground-shader.js), so a lawn is one soft thing from root to tip
// and nothing grows where the ground is worn to earth. Flowers come in drifts of a colour. A breeze rolls across the
// lawn in waves and blades lean away from whoever walks through, all worked out on the GPU: one instanced mesh per
// patch of ground, patches far from the camera hidden, and no shadows cast. Drawn on the design grid like the rest.
import * as THREE from "three";
import { seeded } from "./voxels.js";
import { VILLAGE_GRASS_FADE as FADE } from "./village-visibility.js";
import { LAMP_PARS, lampLight } from "./village-lamp-shader.js";
import { TUFT, paintTufts } from "./content/village-grass.js";
import { villageGround } from "./village-ground-shader.js";
import { VILLAGE_DETAIL_DISTANCE as DETAIL, villageGrassDetailLevel } from "./village-distance-detail.js";

const PATCH = 20;
export const VILLAGE_GRASS_QUALITY = Object.freeze({
  off: Object.freeze({ density: 0, blades: 1, flowers: false }),
  low: Object.freeze({ density: .45, blades: 1, flowers: false }),
  balanced: Object.freeze({ density: .72, blades: 3, flowers: true }),
  high: Object.freeze({ density: 1, blades: 5, flowers: true }),
});
let tufts = null;
// Painted on first use and shared by every lawn.
export function villageTufts() {
  if (tufts) return tufts; const { data, w, h, layers } = paintTufts(), t = new THREE.DataArrayTexture(data, w, h, layers);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return (tufts = { tuftMap: { value: t } });
}
// A card is as wide and as tall as its picture, so a texel here is a texel of the ground: a short clump shows only the
// top of its picture. tip: 0 at the root, 1 at the top; card: how far along it (0 to 1) and which picture it takes.
const CARD = TUFT.w * TUFT.texel / 1.5;
function cardGeometry(cards) {
  const pos = [], tip = [], detail = [], card = [];
  for (const { x, z, turn, rank, picture } of cards) {
    const cx = Math.cos(turn) * CARD / 2, cz = Math.sin(turn) * CARD / 2, at = (u, v) => { pos.push(x + cx * (u * 2 - 1), v, z + cz * (u * 2 - 1)); tip.push(v); detail.push(rank); card.push(u, picture); };
    at(0, 0); at(1, 0); at(1, 1); at(0, 0); at(1, 1); at(0, 1);
  }
  const g = new THREE.BufferGeometry(), up = new Float32Array(pos.length); for (let i = 1; i < up.length; i += 3) up[i] = 1;
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(up, 3)); g.setAttribute("tip", new THREE.Float32BufferAttribute(tip, 1));
  g.setAttribute("bladeDetail", new THREE.Float32BufferAttribute(detail, 1)); g.setAttribute("card", new THREE.Float32BufferAttribute(card, 2)); return g;
}
// A clump: one card in the middle and four round it, looking every way. The far ones go first as the lawn recedes.
const tuftGeometry = () => cardGeometry([[0, 0, .3, 0], [.24, .1, 1.5, 1], [-.2, .18, 2.5, 1], [-.12, -.25, .9, 2], [.2, -.2, 2.1, 2]].map(([x, z, turn, rank], picture) => ({ x, z, turn, rank, picture })));
// A flower: two cards crossed, so it is a flower from any side.
const flowerGeometry = () => cardGeometry([{ x: 0, z: 0, turn: .4, rank: 2, picture: 100 }, { x: 0, z: 0, turn: .4 + Math.PI / 2, rank: 2, picture: 100 }]);
const noise = (x, z) => Math.sin(x * .23 + Math.sin(z * .17) * 1.7) * .5 + Math.sin(z * .31 + x * .07) * .5;

// grow(x, z) says whether grass grows there (and what kind), height(x, z) how high the ground is.
export function createGrass({ x0, z0, x1, z1, density = 2.1, grow, height, scale = 1.5 }) {
  const group = new THREE.Group(), r = seeded(1213), uniforms = { uTime: { value: 0 }, uGrassPlayer: { value: new THREE.Vector2(1e6,1e6) }, uGrassCamera: { value: new THREE.Vector2(1e6,1e6) } };
  const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, alphaHash: true }); material.userData.villageLamp = "grass";
  material.customProgramCacheKey=()=>"village-grass-distance-v7";
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms,uniforms,lampLight,villageTufts(),{groundMap:villageGround.groundMap,groundRect:villageGround.groundRect});
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
        uniform float uTime; uniform vec2 uGrassPlayer; uniform vec2 uGrassCamera; uniform sampler2D groundMap; uniform vec4 groundRect; attribute float tip; attribute float bladeDetail; attribute vec2 card;
        varying float vTip; varying float vGrassVisibility; varying float vGrassDistanceFade; varying vec4 vGrassLamp; varying vec3 vGrassTurf; varying vec2 vGrassCard; flat varying float vGrassPicture;${LAMP_PARS}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vTip = tip;
        vec4 root = instanceMatrix * vec4(0., 0., 0., 1.);
        vec4 worldRoot = modelMatrix * root;
        vGrassLamp.rgb = villageLamp(worldRoot.xyz + vec3(0., .3, 0.), vec3(0.)) * (.6 + .4 * tip); vGrassLamp.a = lampHere.b * lampShade(worldRoot.xz);
        // Which picture this card shows, and how much of it: a short clump is the top of a tall one.
        float grassTall = length(instanceMatrix[1].xyz); vGrassCard = vec2(card.x, 1. - (1. - tip) * min(1., grassTall / ${(TUFT.h * TUFT.texel / 1.5).toFixed(4)}));
        float grassPick = floor(fract(sin(dot(root.xz, vec2(12.9898, 78.233))) * 43758.5453) * 8.); vGrassPicture = card.y > 50. ? 8. + grassPick : mod(grassPick + card.y * 3., 8.);
        vec4 turf = textureLod(groundMap, (worldRoot.xz - groundRect.xy) * groundRect.zw, 1.); vGrassTurf = turf.rgb; float grassGrows = smoothstep(.62, .84, turf.a);
        vGrassVisibility=smoothstep(${FADE.playerNear.toFixed(2)},${FADE.playerFar.toFixed(2)},distance(worldRoot.xz,uGrassPlayer)) * smoothstep(${FADE.cameraNear.toFixed(2)},${FADE.cameraFar.toFixed(2)},distance(worldRoot.xz,uGrassCamera));
        float grassDistance = distance(worldRoot.xz,uGrassCamera);
        float bladeFade = bladeDetail > 1.5 ? 1. - smoothstep(${DETAIL.grassNearFrom.toFixed(1)}, ${DETAIL.grassNearTo.toFixed(1)}, grassDistance)
          : bladeDetail > .5 ? 1. - smoothstep(${DETAIL.grassMiddleFrom.toFixed(1)}, ${DETAIL.grassMiddleTo.toFixed(1)}, grassDistance) : 1.;
        vGrassDistanceFade = (1. - smoothstep(${DETAIL.grassFarFrom.toFixed(1)}, ${DETAIL.grassFarTo.toFixed(1)}, grassDistance)) * bladeFade;
        transformed.y *= mix(.08,1.,vGrassVisibility) * grassGrows;
        // The breeze comes out of the south-west; a walker presses the blades aside. Both are the world's directions, turned to the clump's own.
        float wave = sin(uTime * 1.3 - (root.x * .9 + root.z * .5) * .35) * .5 + .5, sway = (sin(uTime * 2.1 + root.x * .7 + root.z * .4) * .35 + wave * .9) * tip * tip * min(1., grassTall * 3.);
        vec2 aside = worldRoot.xz - uGrassPlayer, blow = vec2(.13, -.07) * sway + normalize(aside + 1e-4) * (1. - smoothstep(1.4, 4.2, length(aside))) * tip * .2;
        transformed.x += dot(blow, instanceMatrix[0].xz) / dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz); transformed.z += dot(blow, instanceMatrix[2].xz) / dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz);`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform highp sampler2DArray tuftMap; varying float vTip; varying float vGrassVisibility; varying float vGrassDistanceFade; varying vec4 vGrassLamp; varying vec3 vGrassTurf; varying vec2 vGrassCard; flat varying float vGrassPicture;")
      .replace("vec4 diffuseColor = vec4( diffuse, opacity );", `vec2 bladeUv = vGrassCard * ${TUFT.w.toFixed(1)}, bladeWide = fwidth(bladeUv), bladeAt = floor(bladeUv + .5);
        vec4 blade = textureGrad(tuftMap, vec3((bladeAt + clamp((bladeUv - bladeAt) / clamp(bladeWide, .001, 1.), -.5, .5)) / ${TUFT.w.toFixed(1)}, vGrassPicture), dFdx(vGrassCard), dFdy(vGrassCard));
        vec4 diffuseColor = vec4( diffuse, opacity * vGrassVisibility * vGrassDistanceFade * clamp(blade.a * 2.2 - .6, 0., 1.) );`)
      // Blades are the turf's colour, lightening upwards, with a little of their own; petals are the flower's.
      .replace("#include <color_fragment>", `vec3 bladeOwn = vGrassPicture > 7.5 ? vGrassTurf : mix(vColor, vGrassTurf, .7);
        diffuseColor.rgb = mix(mix(bladeOwn * mix(vec3(.94, .95, .99), vec3(1.46, 1.4, 1.04), smoothstep(.1, .95, vTip)), vColor * 1.1, blade.g), vec3(.95, .66, .16), blade.b) * mix(1., blade.r * 1.25, .4);`)
      // Both sides of a card take the light the ground takes.
      .replace("#include <normal_fragment_begin>", "vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;")
      .replace("#include <lights_lambert_fragment>", "totalEmissiveRadiance += diffuseColor.rgb * vGrassLamp.rgb;\n#include <lights_lambert_fragment>")
      .replace("#include <aomap_fragment>", "#include <aomap_fragment>\nreflectedLight.directDiffuse *= vGrassLamp.a; reflectedLight.indirectDiffuse *= vGrassLamp.a;");
  };
  const geo = tuftGeometry(), bloom = flowerGeometry(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  // Three fixed wrappers share the exact attribute buffers. Instanced draws
  // submit 30/18/6 vertices instead of processing invisible distant blades.
  const detailGeometry = { 5: geo };
  for (const blades of [3, 1]) {
    const reduced = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(geo.attributes)) reduced.setAttribute(name, attribute);
    reduced.setDrawRange(0, blades * 6); detailGeometry[blades] = reduced;
  }
  const patches = [], petals = [0xf6f0f5, 0xf5c94a, 0xf28fb5, 0xa47cf0, 0xf0803a];
  for (let px = x0; px < x1; px += PATCH) for (let pz = z0; pz < z1; pz += PATCH) {
    const spots = [], blooms = [], n = Math.round(PATCH * PATCH * density);
    for (let i = 0; i < n; i++) {
      const x = px + r() * PATCH, z = pz + r() * PATCH, wild = noise(x, z), kind = grow(x, z);
      if (!kind || r() > .66 + wild * .5) continue;
      spots.push([x, z, kind, wild]);
      // Flowers gather in drifts, a colour to each.
      if (kind.flowers && r() < .04 + .4 * Math.max(0, noise(x * 1.9 + 60, z * 1.9) - .35)) blooms.push([x + .05, z, kind]);
    }
    if (!spots.length) continue;
    const mesh = new THREE.InstancedMesh(geo, material, spots.length);
    spots.forEach(([x, z, kind, wild], i) => {
      const h = Math.min(TUFT.h * TUFT.texel / 1.5, kind.h * (.8 + r() * .5) * (1 + Math.max(0, wild) * .6) + .05), w = .9 + r() * .3;
      m.compose(p.set(x, height(x, z) + .01, -z), q.setFromAxisAngle(up, r() * 6.283), s.set(w, h, w)); mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c.set(kind.colours[(r() * kind.colours.length) | 0]).multiplyScalar(.92 + r() * .16));
    });
    mesh.castShadow = false; mesh.receiveShadow = true; mesh.computeBoundingSphere(); group.add(mesh);
    let flowers = null;
    if (blooms.length) {
      flowers = new THREE.InstancedMesh(bloom, material, blooms.length);
      blooms.forEach(([x, z, kind], i) => { m.compose(p.set(x, height(x, z) + .01, -z), q.identity(), s.set(1, TUFT.h * TUFT.texel / 1.5, 1)); flowers.setMatrixAt(i, m); flowers.setColorAt(i, c.set(petals[Math.floor((noise(x * .7 + 9, z * .7) * .5 + .5) * 4.99 + r() * .9) % petals.length])); });
      flowers.castShadow = false; flowers.computeBoundingSphere(); group.add(flowers);
    }
    patches.push({ mesh, flowers, count: spots.length, flowerCount: blooms.length, x: px + PATCH / 2, z: pz + PATCH / 2, detail: 5, rangeVisible: true, flowerRangeVisible: true });
  }
  group.userData.proximityFade={...FADE,mode:"gpu-alpha-hash",worldUnits:true};
  // Counts describe the last selected surface; visible marks a hidden ancestor.
  const stats = { patches: patches.length, activePatches: 0, fullPatches: 0, middlePatches: 0, farPatches: 0, vertices: 0, fullVertices: 0, instances: 0, fullInstances: 0, flowerInstances: 0, visible: true, quality: "high", selectionPasses: 0, patchChecks: 0 };
  let selectedX = NaN, selectedZ = NaN, wasVisible = false, quality = "high";
  group.userData.distanceDetail = stats;
  return {
    group,
    // The deterministic instance order is spatially scattered. Its prefix is
    // a thinner lawn without buffer edits, new meshes or shader variants.
    setQuality(value) {
      const next = Object.hasOwn(VILLAGE_GRASS_QUALITY, value) ? value : "high";
      if (next === quality) return quality;
      quality = next; stats.quality = next; wasVisible = false;
      const setting = VILLAGE_GRASS_QUALITY[next];
      for (const patch of patches) {
        patch.mesh.count = Math.floor(patch.count * setting.density);
        if (patch.flowers) patch.flowers.count = setting.flowers ? Math.floor(patch.flowerCount * setting.density) : 0;
        if (!setting.density) { patch.mesh.visible = false; if (patch.flowers) patch.flowers.visible = false; }
      }
      if (!setting.density) {
        stats.visible = false;
        stats.activePatches = stats.fullPatches = stats.middlePatches = stats.farPatches = stats.vertices = stats.fullVertices = stats.instances = stats.fullInstances = stats.flowerInstances = 0;
      }
      return quality;
    },
    // The breeze, and patches beyond the view's reach hidden (the camera in world units).
    // Player and camera are Three world positions; only shared uniforms change, never blade matrices.
    tick(time, camera, player) {
      if (quality === "off") return;
      const setting = VILLAGE_GRASS_QUALITY[quality];
      uniforms.uTime.value = time;
      uniforms.uGrassPlayer.value.set(Number.isFinite(player?.x)?player.x:1e6,Number.isFinite(player?.z)?player.z:1e6);
      uniforms.uGrassCamera.value.set(Number.isFinite(camera?.position.x)?camera.position.x:1e6,Number.isFinite(camera?.position.z)?camera.position.z:1e6);
      if (!camera) return;
      // Interiors hide the surface at an ancestor. Keep the breeze/proximity
      // uniforms current, but don't inspect every lawn while it cannot draw.
      stats.visible = true;
      for (let parent = group; parent; parent = parent.parent) if (!parent.visible) { stats.visible = false; break; }
      if (!stats.visible) { wasVisible = false; return; }
      // Only horizontal camera movement changes this existing LOD policy.
      // Returning from a hidden surface always refreshes the kept selection.
      const sameView = wasVisible && selectedX === camera.position.x && selectedZ === camera.position.z;
      wasVisible = true;
      if (sameView) return;
      selectedX = camera.position.x; selectedZ = camera.position.z;
      stats.selectionPasses++; stats.patchChecks += patches.length;
      const cx = camera.position.x / scale, cz = -camera.position.z / scale;
      // The +1 design metre covers clumps which grow just outside their tile.
      const radius = (Math.SQRT2 * PATCH / 2 + 1) * scale;
      stats.activePatches = stats.fullPatches = stats.middlePatches = stats.farPatches = stats.vertices = stats.fullVertices = stats.instances = stats.fullInstances = stats.flowerInstances = 0;
      for (const pt of patches) {
        const nearest = Math.max(0, Math.hypot(pt.x - cx, pt.z - cz) * scale - radius);
        // Keep distance hysteresis separate from the quality cap. Turning a
        // lawn off or drawing one blade must not erase its saved range state.
        const on = nearest < DETAIL.grassFarTo + (pt.rangeVisible ? DETAIL.switchMargin : 0);
        pt.rangeVisible = on; pt.detail = villageGrassDetailLevel(nearest, pt.detail);
        const drawnDetail = Math.min(setting.blades, pt.detail);
        pt.mesh.geometry = detailGeometry[drawnDetail]; pt.mesh.visible = on;
        // Flower heads share the close-detail fade and are not submitted once
        // every head in the patch is invisible. No plant or collision is removed.
        if (pt.flowers) {
          pt.flowerRangeVisible = on && nearest < DETAIL.grassNearTo + (pt.flowerRangeVisible ? DETAIL.switchMargin : 0);
          pt.flowers.visible = setting.flowers && pt.flowerRangeVisible;
        }
        if (on) {
          stats.activePatches++; stats[drawnDetail === 5 ? "fullPatches" : drawnDetail === 3 ? "middlePatches" : "farPatches"]++;
          stats.vertices += pt.mesh.count * drawnDetail * 6; stats.fullVertices += pt.count * 30;
          stats.instances += pt.mesh.count; stats.fullInstances += pt.count;
          if (pt.flowers?.visible) stats.flowerInstances += pt.flowers.count;
        }
      }
    },
    stats: () => ({ ...stats }),
  };
}
