// An owner's figure as three.js sees it: one mesh near by and a lighter one far off (which also throws the shadow), both
// hung on one set of bones whose places owner-motion.js works out, and a thin drawn line round the near one.
import * as THREE from "three";
import { OWNER_LOOK } from "./owner-look.js";

// Bones worked out elsewhere: this only turns their places and turns into what the shader reads.
export class OwnerSkeleton extends THREE.Skeleton {
  constructor(motion) {
    const blank = new THREE.Matrix4();
    super(motion.names.map(() => new THREE.Bone()), motion.names.map(() => blank));
    this.motion = motion;
  }
  update() {
    this.motion?.matrices(this.boneMatrices);
    if (this.boneTexture) this.boneTexture.needsUpdate = true;
  }
  pose() {}
}

const buffers = new WeakMap();
function geometryOf(mesh) {
  let g = buffers.get(mesh);
  if (!g) {
    g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(mesh.position, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(mesh.normal, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(mesh.uv, 2));
    g.setAttribute("skinIndex", new THREE.BufferAttribute(mesh.bones, 4));
    g.setAttribute("skinWeight", new THREE.BufferAttribute(mesh.shares, 4, true));
    g.setAttribute("marks", new THREE.BufferAttribute(mesh.marks, 4, true));
    g.setIndex(new THREE.BufferAttribute(mesh.index, 1));
    g.userData.shared = true;
    buffers.set(mesh, g);
  }
  return g;
}
// The same geometry, with places of its own that a blink may move.
function ownFace(shared, mesh) {
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(shared.attributes)) g.setAttribute(name, a);
  g.setAttribute("position", new THREE.BufferAttribute(mesh.position.slice(), 3).setUsage(THREE.DynamicDrawUsage));
  g.setIndex(shared.index);
  return g;
}

// From this many pixels tall the full model is drawn.
const NEAR = 230;

export function ownerModel(owner, motion, textures, dye = null) {
  const root = new THREE.Group(), skeleton = new OwnerSkeleton(motion), round = new THREE.Sphere(new THREE.Vector3(0, owner.high * .5, 0), owner.high * .75), flat = new THREE.Matrix4();
  root.name = `Owner ${owner.who}`;
  const near = ownFace(geometryOf(owner.near), owner.near), far = geometryOf(owner.far), look = OWNER_LOOK.materials(textures, dye);
  const part = (geometry, material, name) => {
    const m = new THREE.SkinnedMesh(geometry, material);
    m.name = name; m.bindMode = "detached"; m.bind(skeleton, flat); m.boundingSphere = round; m.matrixAutoUpdate = false;
    root.add(m);
    return m;
  };
  const body = part(near, look.near, "Body"), line = part(near, look.line, "Line"), lite = part(far, look.far, "Body from far off"), shade = part(far, look.shade, "Shadow");
  body.receiveShadow = lite.receiveShadow = true;
  lite.castShadow = shade.castShadow = true;
  line.renderOrder = -1;
  let close = null;
  const mood = { shut: 0, talk: 0 };
  // Lids and mouth are moved here, a few hundred points, and only when they change.
  function face(shut, talk) {
    if (Math.abs(shut - mood.shut) < .02 && Math.abs(talk - mood.talk) < .02 && (shut !== 0 || mood.shut === 0) && (talk !== 0 || mood.talk === 0)) return;
    mood.shut = shut; mood.talk = talk;
    const { position, moods } = owner.near, a = near.attributes.position, p = a.array;
    const half = shut < .5 ? shut * 2 : 2 - shut * 2, full = shut < .5 ? 0 : shut * 2 - 1;   // half way first, then on to closed: a lid turns, it does not slide
    for (const { at } of Object.values(moods)) for (let i = 0; i < at.length; i++) { const k = at[i] * 3; p[k] = position[k]; p[k + 1] = position[k + 1]; p[k + 2] = position[k + 2]; }
    for (const [d, w] of [[moods.half, half], [moods.shut, full], [moods.talk, talk]]) if (w) for (let i = 0; i < d.at.length; i++) { const k = d.at[i] * 3, j = i * 3; p[k] += d.by[j] * w; p[k + 1] += d.by[j + 1] * w; p[k + 2] += d.by[j + 2] * w; }
    a.needsUpdate = true;
  }
  function detail(on) {
    if (on === close) return;
    close = on;
    body.visible = line.visible = shade.visible = on;
    lite.visible = !on;
  }
  detail(true);
  // Near or far goes by how tall they stand on the screen; the line needs to know the size of its pixels.
  const size = new THREE.Vector2(), here = new THREE.Vector3();
  const watch = (renderer, scene, camera) => {
    const target = renderer.getRenderTarget?.(); if (target) size.set(target.width, target.height); else renderer.getDrawingBufferSize(size);
    const e = camera.projectionMatrix.elements, away = e[15] ? 1 : Math.max(.1, here.setFromMatrixPosition(root.matrixWorld).applyMatrix4(camera.matrixWorldInverse).z * -1), tall = e[5] * owner.high * root.scale.y / away * size.y * .5;
    look.line.userData.line.size.value.copy(size);
    detail(tall > (close ? NEAR * .92 : NEAR * 1.08));
  };
  lite.onBeforeRender = shade.onBeforeRender = watch;
  return { root, body, line, lite, shade, skeleton, look, face, detail, get close() { return close; }, dispose() { near.dispose(); skeleton.dispose(); look.dispose(); } };
}
