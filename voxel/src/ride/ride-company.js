import * as THREE from "three";
import { posed, STAND } from "./ride-puppet.js";

// Who rides with you: the one at the wheel, who has his back to you, and the
// one beside you, who is as frightened as you are.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI;
const DRIVE = posed(STAND, { hips: [0, -.1, 0, .12, 0, 0], spine: [.34, 0, 0], head: [.12, 0, 0], armL: [.02, -.34, .82, .35, .2, 0, 0, 1.0, 0, .7], armR: [.02, -.34, .82, .35, .2, 0, 0, 1.0, 0, .7], legL: [.09, .34, .46, -.1, .1, .25], legR: [.09, .34, .46, -.1, .1, .25] });

export function createCompany(stage) {
  const { tractor, wagon, models, wardrobe, wood } = stage, driver = stage.actor("scarecrow", "driver"); let gone = false, round = 0, turnTo = 0;
  tractor.add(driver.root); driver.root.position.set(0, .53, -.24); driver.root.rotation.y = PI; driver.set(DRIVE); driver.show(true);
  let hat = null; if (models.has("hat")) { hat = new THREE.Mesh(models.geometry("hat", "near"), wardrobe.scan("hat")); hat.frustumCulled = false; const top = models.of("scarecrow").bones.find(([n]) => n === "head")[2]; driver.carry(hat, "head", new THREE.Matrix4().compose(V(top[0], top[1] + .115, top[2] + .02), new THREE.Quaternion().setFromEuler(new THREE.Euler(-.16, .3, .05)), V(1.3, 1.25, 1.3))); wood.add(hat); }
  const mouth = V(-.62, 2.2, 1.3);
  return {
    driver, hat, mouth,
    away(v) { gone = v; driver.show(!v); }, get gone() { return gone; },
    // He looks round, slowly: 0 the road, 1 you.
    round(v) { turnTo = v; },
    speak(line, wait = 0) { const at = wagon.localToWorld(mouth.clone()); at.aboard = mouth.clone(); stage.say(`${line}-${stage.voice === "f" ? "m" : "f"}`, { at, wait, partner: true }); },
    tick(dt, t) {
      if (gone) return; round += (turnTo - round) * (1 - Math.exp(-dt * 1.1)); const j = stage.speed * .5, steer = .06 * Math.sin(t * .8) + .03 * Math.sin(t * 2.3);
      driver.to({ hips: [0, -.1 + .006 * Math.sin(t * 9) * j, 0, .12, .5 * round, 0], spine: [.34 - .2 * round, 1.0 * round, .03 * Math.sin(t * 1.3)], head: [.12 - .1 * round + .03 * Math.sin(t * 1.7), 1.35 * round, .04 * Math.sin(t * .9) + .3 * round], armL: [.02, -.34 + steer, .82, .35, .2, 0, 0, 1.0, 0, .7], armR: [.02, -.34 - steer, .82 - .3 * round, .35, .2, 0, 0, 1.0, 0, .7] }, 2.2, .8);
    },
    after() {}, dispose() {},
  };
}
