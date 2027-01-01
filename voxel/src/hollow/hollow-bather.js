import * as THREE from "three";
import { createKit } from "../ride/ride-kit.js";
import { nightMaterial } from "../ride/ride-night.js";
import { STAND, posed } from "../ride/ride-puppet.js";
import { UNSEEN } from "../ride/ride-screen.js";
import { BATHROOM } from "./hollow-bath.js";
import { createDouble } from "./hollow-double.js";
import { createFigure } from "./hollow-figure.js";
import { living, sheet } from "./hollow-living.js";

// The bathroom, and who is in it.
//
// A good many pale things hang in there, and one of them has hair. She has
// her back to you: in the glass, by the bath, in the middle of the floor, and
// right before you, and every time that you can see nothing she is nearer. And
// then somebody tells you to look at her feet.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t, PI = Math.PI, UP = V(0, 1, 0);

// Where you stop: at the basin; and where she is in your way.
export const BASIN = 2.70, BEFORE = 3.34;
// Between the two the torch fails: where, and for how long.
export const FAILS = Object.freeze({ at: 2.90, long: .80 });
// Where she stands, each time: in the corner behind the curtain, at the end of the bath, in the middle of the floor, between you and the door. She never turns round. She has no need to.
export const STANDS = Object.freeze([[-1.62, -4.55], [-.98, -4.02], [-.34, -4.44], [.84, -4.50]]);
// At the basin, in seconds: what your friend wants there; the tap, and when it runs; the pipes; when you look up; who has seen whom in the glass; when the tap coughs, and the candles go down, and come up; when you turn round; and on.
export const WASH = Object.freeze({ wash: .5, tap: 2.1, runs: 2.9, knock: 4.5, up: 5.1, corner: 6.7, back: 8.9, cough: 10.8, dark: 11.5, lit: 12.5, turn: 13.6, go: 15.2 });
// And before her: somebody has noticed that she was over there; the torch goes, and comes back; her feet, and you look down at them, and up again; her hands, and the hair drawn back; her eyes; her mouth; her. When you can see again, and there is nobody; and on.
export const PARTS = Object.freeze({ bath: .4, out: 2.5, lit: 3.7, feet: 5.0, down: 6.1, up: 9.3, hands: 9.0, part: 11.0, mouth: 13.2, rush: 14.4, dark: 14.75, back: 16.5, where: 17.4, go: 18.9 });
// Gently: she only wants to know who it is, and then she shows you the door.
const MEETS = Object.freeze({ feet: .6, down: 1.5, up: 3.3, hands: 3.1, part: 4.4, points: 6.2, go: 8.4 });

const HANGS = posed(STAND, { spine: [.07, 0, 0], head: [.20, 0, .03], armL: [.07, -.985, .06, .1, 0, 0, 0, .22, .2, .35], armR: [.07, -.985, .06, .1, 0, 0, 0, .22, .2, .35] });

// Bare feet, and wet: where they have been. From here to there, and which way the toes point is there for anybody to see.
function soles(k, from, to, { size = 1, step = .30, tone = .045 } = {}) {
  const a = V(from[0], 0, from[1]), b = V(to[0], 0, to[1]), long = a.distanceTo(b), on = b.clone().sub(a).normalize(), side = V(on.z, 0, -on.x), n = Math.max(2, Math.round(long / step));
  const blot = (c, along, wide, t) => k.sheet("spilt water", 14, 3, (u, v) => { const q = u * 2 * PI, r = v * (1 + .10 * Math.sin(q * 3 + along * 90)); return [c.x + on.x * Math.cos(q) * along * r + side.x * Math.sin(q) * wide * r, .0028 - .0010 * v, c.z + on.z * Math.cos(q) * along * r + side.z * Math.sin(q) * wide * r]; }, { flip: true, tone: [t, t * .98, t * .92] });
  for (let i = 0; i <= n; i++) { const s = i % 2 ? 1 : -1, t = tone * (.7 + .5 * k.r()), at = a.clone().lerp(b, i / n).addScaledVector(side, s * .062).addScaledVector(on, .03 * (k.r() - .5)), put = (f, w, al, wi) => blot(at.clone().addScaledVector(on, f * size).addScaledVector(side, -s * w * size), al * size, wi * size, t); put(-.088, 0, .030, .024); put(-.02, -.018, .055, .013); put(.052, 0, .034, .038); [[.108, .024, .013, .012], [.110, .006, .010, .008], [.104, -.008, .009, .007], [.096, -.020, .008, .007], [.084, -.031, .008, .006]].forEach((q) => put(...q)); }
}
// Three walks of hers, the last of them up to you; and what drips off her while she stands.
function traces(stage, group) {
  // (a little water on a floor: what it lies on is darker, and what shines on it shines back)
  stage.wardrobe.own("spilt water", () => nightMaterial(stage.night, null, { name: "spilt water", shaded: true, casts: false, rough: [0, .05], alpha: "clamp(.58 + .4 * pow(1. - abs(dot(N, V)), 2.) + dot(sum, vec3(.33)) * .9, 0., 1.)", paint: "body *= .35; F0 = vec3(.07);" }));
  const made = (name, draw, seed) => { const k = createKit({ seed }); draw(k); const m = k.build((n) => stage.wardrobe.of(n), { name, casts: false }); m.visible = false; group.add(m); return m; }, short = ([ax, az], [bx, bz], off) => { const l = Math.hypot(bx - ax, bz - az); return [bx - (bx - ax) / l * off, bz - (bz - az) / l * off]; };
  const walks = [[STANDS[0], STANDS[1]], [STANDS[1], STANDS[2]], [STANDS[2], STANDS[3]], [STANDS[3], short(STANDS[3], [.71, -3.33], .14)]].map(([a, b], i) => made(`wet feet ${i}`, (k) => soles(k, a, b), 900 + i));
  const pool = made("what drips off her", (k) => k.sheet("spilt water", 56, 6, (u, v) => { const a = u * 2 * PI, r = v * .27 * (1 + .13 * Math.sin(a * 2 + 1) + .08 * Math.sin(a * 3 + 2) + .025 * Math.sin(a * 7)); return [Math.cos(a) * r, .0026 - .0012 * v * v, Math.sin(a) * r * .9]; }, { flip: true, tone: [.030, .031, .027] }), 911);
  return { walks, pool };
}

export const BATHROOM_SCENE = {
  from: -.6, to: 99,
  play(s) {
    const { set, stage, gentle, mate } = s, { glass: G, basin: B, half: W } = BATHROOM, yaw = set.frame.yaw, L = PARTS, K = WASH, place = (x, y, z) => s.at(x, y, z), at = (i, y = 0) => place(STANDS[i][0], y, STANDS[i][1]), MX = W - .05;
    // --- the glass, and the two of you in it
    const art = living(stage, "the bathroom glass", { wide: 768, high: 648, mirror: true }), pane = sheet(art.material, G.w, G.h, "the bathroom glass"); set.mirror.g.add(pane); pane.position.z = .014; art.sheet = pane; art.aim = () => art.reflect(G.w, G.h); art.alive.value.y = 0;
    const twin = createDouble(stage, s.id).layer(UNSEEN), she = createFigure(stage, "bather", s.id, { brow: [0, .060, .100], tone: .62 }), { a } = she, { lamps, moon } = set, moonlit = moon.level, wet = (stage.spare ??= new Map()).get("her wet feet") ?? traces(stage, set.group); stage.spare.set("her wet feet", wet); she.show(false); twin.show(false);
    const near = s.lamp({ at: place(.9, 1.2, -3.4), colour: [.80, .92, 1], level: 0, reach: 5 }), eye = V(), p = V(), q = V(), out = V(), tap = place(B.x - .02, B.y + .16, B.z), face = V(); let bare = 0, failed = 0, mouth = .02, shakes = 0, dripped = 0, spot = -1;
    // (what stands in the room, as the glass has it: look there and you look at that)
    const seen = (x, y, z) => place(2 * MX - x, y, z), her = (y = 1.25) => place(STANDS[spot][0], y, STANDS[spot][1]), toYou = () => Math.atan2(eye.x - she.at.x, eye.z - she.at.z);
    const stands = (i, turn = null) => { spot = i; she.at.copy(at(i)); she.put(at(i), turn ?? toYou(), HANGS); bare = a.bare = 0; mouth = .02; a.look.at = null; wet.walks.forEach((m, j) => { m.visible = !gentle && j < i; }); wet.pool.visible = true; wet.pool.position.set(STANDS[i][0], 0, STANDS[i][1]); wet.pool.rotation.y = i * 1.7; }, gone = () => { she.show(false); a.bare = bare = 0; a.look.at = null; };
    // every light there is, the moon as well
    const dims = (v) => { lamps.forEach((l) => l.now(v)); moon.level = moonlit * v; stage.power.torch = v; stage.mood.sky = lerp(.12, 1, v); };
    s.undo(() => { gone(); a.mesh.layers.set(0); a.look.head = 0; twin.show(false); pane.removeFromParent(); pane.geometry.dispose(); art.on = art.must = false; art.staged = art.aim = null; dims(1); stage.mood.sky = 1; near.level = 0; wet.walks.forEach((m) => { m.visible = false; }); wet.pool.visible = false; if (s.own) s.own.hidden = false; mate?.light(1); mate?.go(null); });
    s.late(() => twin.after());

    // Both hands in her own hair, and it is drawn back like a curtain: `k`, how far. They come up from in front of her, at their own pace.
    const draws = (k, turns = 2.6) => {
      she.face(face); out.set(Math.sin(she.yaw), 0, Math.cos(she.yaw)); q.set(out.z, 0, -out.x); for (const [arm, side] of [["armL", 1], ["armR", -1]]) {
        const along = V(0, lerp(.80, .42, k), 0).addScaledVector(q, -side * lerp(.34, .80, k)).addScaledVector(out, lerp(-.16, -.30, k)).normalize(), tips = p.copy(face).addScaledVector(q, side * lerp(.012, .104, k)).addScaledVector(out, lerp(.070, .025, k)).setY(face.y + lerp(.005, .030, k) + .004 * shakes);
        s.reach(a, arm, tips.addScaledVector(along, -.150).clone(), [lerp(-.05, -.22, k), ...a.wrist(arm, along, out.clone().addScaledVector(q, side * lerp(.25, .9, k)).normalize()), .50, .22, .45], turns, 1);
      }
    };
    const be = (dt, t, { bowed = .20, breathes = 1 } = {}) => { a.bare = bare; a.to({ hips: [0, 0, 0, 0, 0, .012 * Math.sin(t * .7)], spine: [.07 + .012 * breathes * Math.sin(t * 1.3), 0, 0], head: [bowed, 0, .03 + .02 * Math.sin(t * .5)], jaw: [mouth], lids: [-.25 * bare] }, 3, 1); she.tick(); };
    const drips = (t) => { if (t > dripped) { dripped = t + .7 + .9 * ((Math.sin(t * 91.7) + 1) / 2); s.say("drip", { at: her(.1), gain: .5, rate: .9 + .2 * ((Math.sin(t * 37) + 1) / 2) }); } };

    return (d, dt, t) => {
      if (d < -.55) return; eye.copy(stage.camera.position); s.dread(.30); s.walk(d < BASIN ? .74 : d < BEFORE && !gentle ? .38 : .5);
      if (s.first("laid", true)) { art.on = true; twin.show(true); twin.follow(dt); twin.a.settle(); if (stage.models.has("bather")) stands(gentle ? 1 : 0, yaw + Math.atan2(.62 - STANDS[gentle ? 1 : 0][0], -2.74 - STANDS[gentle ? 1 : 0][1])); }
      if (s.first("in", d > .35)) mate?.stand(place(1.28, 0, -2.10), yaw + PI / 2 + .5, 1.15);
      const T = s.halt("basin", BASIN, gentle ? K.back + 2.2 : K.go), U = s.halt("her", BEFORE, gentle ? MEETS.go : L.go), now = (name, clock, when) => s.first(name, clock >= when && clock < when + 1.5);
      if (art.on) { if (d < BEFORE) twin.follow(dt); else twin.follow(dt); }
      if (!gentle) fails(d);
      if (U < 0) basin(d, dt, t, T, now); else if (U < 900 && !s.has("leaves")) (gentle ? meets : parts)(d, dt, t, U, now); if (U > (gentle ? MEETS.go : L.go)) leaves(d, dt, t, U, now);
      if (d > .12 && !s.has("rush")) s.bed("drip", .22, { at: tap });
    };

    // On your way to the door the torch goes out, as they do; and she was not there before it did.
    function fails(d) {
      if (s.first("fails", d > FAILS.at && d < BEFORE - .05)) { s.say("click", { own: true, gain: .7 }); mate?.light(.03, .08); } const u = s.since("fails"); failed = u < 0 || u > FAILS.long + .3 ? 0 : smooth(0, .10, u) * (1 - smooth(FAILS.long, FAILS.long + .12, u));
      if (s.on("fails", .28)) { stands(2); s.say("barefoot", { at: at(2), gain: .9 }); } if (s.on("fails", FAILS.long)) { s.say("click", { own: true, gain: .7 }); mate?.light(1, .2); } if (s.on("fails", FAILS.long + .15)) s.mine("gasp", .5);
    }

    // ---- at the basin -------------------------------------------------------------------------------------------------
    function basin(d, dt, t, T, now) {
      if (T > 900) return; if (she.shown) be(dt, t);
      if (T < 0) { if (d > .2) s.look(d < 1.2 ? place(-.9, 1.1, -2.9) : place(MX, G.y - .1, G.z), .85, 1.1); return; }
      if (now("wash", T, K.wash)) s.partner("wash-this"); if (now("tap", T, K.tap - .35)) mate?.take(place(B.x + .03, B.y + .12, B.z + .11), 1.5, "armR", null, 3); if (now("squeak", T, K.tap)) s.say("tap-on", { at: tap, gain: 1.3 }); const runs = smooth(K.runs, K.runs + .5, T) * (gentle ? 1 : 1 - smooth(K.cough + .5, K.cough + .7, T)); s.bed("tap-run", 1.1 * runs, { at: tap });
      if (now("knock", T, K.knock)) { s.say("pipes", { at: place(W, .4, -4.2), gain: .8 }); mate?.watch(place(W, .6, -4.2), .9); }
      // what you look at: what your friend is doing; yourself; and something over your shoulder that you had taken for the curtain
      const turned = !gentle && T > K.turn; if (T < K.up) s.look(T > K.knock + .15 && T < K.up ? place(W, .9, -3.9) : place(B.x, B.y + .05, B.z), .92, 1.6, .3); else if (T < K.corner + .5) { s.look(seen(.62, 1.52, -2.74), .96, 1.5, .5); s.zoom(6 * smooth(K.up, K.corner, T)); } else if (!turned) { s.look(seen(STANDS[spot][0] + .12, 1.18, STANDS[spot][1]), .975, T < K.back ? 1.2 : 2.0, .6); s.zoom(6 + 20 * smooth(K.corner + .5, K.back + .4, T)); } else { s.look(her(1.15), .97, 3.2, .6); s.zoom(8 * smooth(K.turn + .3, K.go, T)); }
      s.dread(.3 + .4 * smooth(K.corner, K.back, T)); s.hush(.6 * smooth(K.cough + .6, K.cough + .9, T)); if (now("corner", T, K.corner)) { mate?.watch(seen(...[STANDS[spot][0], 1.3, STANDS[spot][1]]), 4); s.partner("in-corner"); } if (now("her back", T, K.back)) s.partner("her-back"); if (now("held", T, K.corner + 1.7)) s.hold(1.5);
      if (gentle) return;
      if (T > K.corner) drips(t);
      // the water stops. Then the light does; and when it is back she has come as far as the bath
      if (now("cough", T, K.cough)) { s.say("pipes", { at: tap, gain: .55, rate: 1.25 }); s.cease("tap-run", .5); } const out_ = smooth(K.dark, K.dark + .16, T) * (1 - smooth(K.lit, K.lit + .22, T)); dims(1 - Math.max(out_, failed) * .985);
      if (now("dark", T, K.dark)) { s.say("blow", { at: place(1.9, 1, -2.3), gain: .6 }); mate?.light(.04, .12); } if (now("comes", T, K.dark + .25)) { [0, .42].forEach((w, i) => s.say("barefoot", { at: at(i ? 1 : 0), gain: .8, wait: w })); stands(1, null); } if (now("lit", T, K.lit)) { mate?.light(1, .2); s.say("glass-sing", { at: place(MX, G.y, G.z), gain: .4 }); } if (now("nearer", T, K.lit + .45)) s.mine("gasp", .6);
      if (now("round", T, K.turn - .25)) mate?.stand(place(1.36, 0, -2.02), yaw - PI / 2 - .7, .7);
    }

    // ---- before her ---------------------------------------------------------------------------------------------------
    function parts(d, dt, t, U, now) {
      const dark = smooth(L.out, L.out + .12, U) * (1 - smooth(L.lit, L.lit + .12, U)), black = smooth(L.dark, L.dark + .03, U) * (1 - smooth(L.back, L.back + .7, U) * (U > L.back + .16 && U < L.back + .30 ? .2 : 1)); dims(1 - Math.max(dark, black, failed) * .99); near.level = 0;
      if (spot < 2) stands(2);
      if (now("by the bath", U, L.bath)) s.partner("by-the-bath"); s.dread(.6 + .35 * smooth(L.feet, L.rush, U)); s.hush(U < L.rush ? .55 + .4 * smooth(L.part, L.mouth, U) : .5); if (U < L.rush) s.stare(.3);
      // the torch goes, and there are feet on the tiles, and then a breath that is not any of yours
      if (now("out", U, L.out)) { s.say("click", { own: true, gain: .7 }); mate?.light(.03, .1); } [.25, .55, .82].forEach((w, i) => { if (now(`foot ${i}`, U, L.out + w)) s.say("barefoot", { at: place(lerp(STANDS[2][0], STANDS[3][0], i / 2), 0, lerp(STANDS[2][1], STANDS[3][1], i / 2)), gain: .9 + .1 * i }); }); if (now("steps up", U, L.out + .5)) { stands(3); mate?.stand(place(1.30, 0, -2.45), yaw + PI + .35, .8); } if (now("lungs", U, L.out + .95)) s.say("wet-lungs", { at: at(3, 1.4), gain: 1.3 }); if (now("lit again", U, L.lit)) { s.say("click", { own: true, gain: .7 }); mate?.light(1, .25); s.fright(.30, { at: at(3, 1.4), left: false }); s.mine("gasp", .7); }
      if (U < L.dark) {
        // --- she has her back to you. She has had her back to you all the time
        const looksDown = smooth(L.down, L.down + .5, U) * (1 - smooth(L.up, L.up + .9, U)), k = smooth(L.part, L.part + 1.35, U), jaw = smooth(L.mouth, L.rush - .1, U), rush = smooth(L.rush, L.rush + .17, U);
        if (now("feet", U, L.feet)) { s.partner("her-feet"); mate?.watch(at(3, .1), 3.5); } if (now("gasp", U, L.down + 1.7)) { s.mine("gasp", .5); s.hold(2.6); } if (now("hair", U, L.part - .25)) s.say("wet-hair", { at: at(3, 1.5), gain: 1.6 }); if (now("seen", U, L.part + 1.0)) s.say("heart", { own: true, gain: 1 });
        bare = k * (1 - smooth(L.rush + .16, L.dark, U)); mouth = lerp(.02, 1.25, jaw); shakes = U > L.part && U < L.rush ? .3 * Math.sin(t * 23) : 0; she.tone = lerp(.66, .95, k); she.yaw += (toYou() - she.yaw) * (1 - Math.exp(-dt * 2)); a.look.at = k > .25 ? eye : null; a.look.eyes = 1; a.look.head = .7 * k;
        be(dt, t, { bowed: lerp(.20, -.02, smooth(L.hands, L.part, U)) - .12 * jaw }); if (U > L.hands && U < L.rush) draws(k, U < L.part ? 1.7 : 4);
        if (U > L.rush) { stage.camera.getWorldDirection(out); if (stage.steady) { she.faceTo(p.copy(eye).addScaledVector(out, .52)); } else { she.face(face); she.faceTo(q.copy(face).lerp(p.copy(eye).addScaledVector(out, .235), rush)); } for (const [arm, side] of [["armL", -1], ["armR", 1]]) { const right = V(-out.z, 0, out.x), along = out.clone().multiplyScalar(-1).addScaledVector(right, side * -.10).setY(.25).normalize(); q.copy(eye).addScaledVector(right, side * .25).addScaledVector(out, .20).setY(eye.y - .10); s.reach(a, arm, q.clone(), [.2, ...a.wrist(arm, along, right.clone().multiplyScalar(side)), .35, .8, .3], 9, .9); } s.strike(() => stage.camera.position.clone().add(V(0, -.10, 0)), [.86, .94, 1], 1.25, .05, .02); }
        if (now("rush", U, L.rush)) { stage.nerves.wide(.9); stage.nerves.keen(.9); s.say("drowned", { at: s.eyes(a), gain: 1.25 }); s.say("hit", { own: true, gain: .9 }); s.fright(1, { at: s.eyes(a), burn: .35, left: false }); s.mine("scream", 1, .1); }
        // where you look: at the back of her head; down, as far as it goes; and, because you have to, up again
        const low = she.at.clone().addScaledVector(out.set(Math.sin(she.yaw), 0, Math.cos(she.yaw)), .06).setY(she.at.y + .16); if (U < L.out) s.look(her(1.2), .97, 2.2, .6); else if (U < L.rush) { she.face(face); s.look(p.copy(face).lerp(low, looksDown), .985, U < L.up ? 1.5 : 1.15, .75); near.at.copy(low).addScaledVector(out, .34).setY(low.y + .30); near.level = .24 * looksDown; s.zoom(6 + 32 * looksDown + 22 * smooth(L.part, L.mouth, U) * (1 - .6 * jaw)); } else s.look(s.eyes(a), .99, 9, .9);
      }
      // --- and then there is nobody; and wet feet on the floor that come as far as yours
      if (now("black", U, L.dark)) { gone(); stage.nerves.shut(.25); mate?.light(.02, .05); s.cease("drowned", .05); wet.walks.forEach((m) => { m.visible = true; }); wet.pool.visible = true; if (mate) { mate.stand(place(1.15, 0, -2.60), yaw + PI + .25, 1); } } if (now("breath", U, L.dark + .7)) s.say("wet-lungs", { at: eye.clone().add(V(0, 0, 0)), own: true, gain: .8, rate: 1.1 });
      if (now("back", U, L.back)) { s.say("click", { own: true }); mate?.light(1, .4); s.mine("whimper", .8); } if (U > L.back) { const g = U - L.back; if (s.own) s.own.hidden = true; near.at.copy(place(.98, .42, -4.95)); near.level = .30 * smooth(0, .8, g); s.look(g < .8 ? at(3, 1.3) : g < 1.9 ? place(.76, .0, -3.95) : place(.95, 1.3, -5.2), .95, 2.4, .5); s.bed("tap-run", 1.1 * smooth(0, .3, g), { at: tap }); } if (now("where", U, L.where)) s.partner("where-she");
    }

    // ---- gently --------------------------------------------------------------------------------------------------------
    function meets(d, dt, t, U, now) {
      const M = MEETS, looksDown = smooth(M.down, M.down + .6, U) * (1 - smooth(M.up, M.up + .8, U)), k = .8 * smooth(M.part, M.part + 1.4, U), points = smooth(M.points, M.points + .6, U); s.dread(.3); if (!she.shown) return;
      if (now("feet", U, M.feet)) s.partner("her-feet"); if (now("hair", U, M.part - .2)) s.say("wet-hair", { at: her(1.5), gain: 1.1 }); if (now("relief", U, M.points + .4)) s.mine("relief", .8);
      bare = k; she.tone = lerp(.66, .95, k); she.yaw += (toYou() - she.yaw) * (1 - Math.exp(-dt * 1.5)); a.look.at = k > .25 ? eye : null; a.look.eyes = 1; a.look.head = .6 * k; be(dt, t, { bowed: lerp(.2, .02, k) }); if (U > M.hands) draws(k, 1.8); if (points > 0) s.reach(a, "armL", place(STANDS[1][0] + .62, 1.18, STANDS[1][1] - .25), [.2, 0, 0, 0, .15, .1, .3], 2, 1);
      she.face(face); s.look(p.copy(points > .5 ? place(.95, 1.3, -5.2) : face).lerp(her(.06), looksDown), .95, 1.4, .5); s.zoom(14 * looksDown + 16 * k * (1 - points));
    }

    // ---- and out: with one look over your shoulder, at the glass --------------------------------------------------------
    function leaves(d, dt, t, U, now) {
      if (s.first("leaves", true)) { if (s.own) s.own.hidden = false; dims(1); near.level = 0; mate?.go({ ahead: -.80, side: .10, file: false }); if (gentle) { a.look.head = .6; } }
      if (gentle) { if (she.shown) { if (d > 6.2) gone(); else { bare += (.8 - bare) * .05; be(dt, t, { bowed: .05 }); } } s.bed("tap-run", .8, { at: tap }); return; }
      const shown = d > 3.95 && d < 4.85; s.bed("tap-run", 1.1 * (1 - smooth(4.9, 5.0, d)), { at: tap }); s.dread(.5); if (d < 3.95) { s.look(place(.98, 1.3, -5.3), .9, 1.6); return; }
      // she is in there; and in there she is standing where you were
      if (s.first("in the glass", shown)) { a.mesh.layers.set(UNSEEN); she.at.copy(place(.30, 0, -1.30)); she.put(place(.30, 0, -1.30), yaw + PI / 2 + .45, HANGS); bare = a.bare = .9; a.look.at = art.eye.position; a.look.eyes = 1; a.look.head = .5; she.tone = 1; wet.pool.visible = false; s.say("glass-sing", { at: place(MX, G.y, G.z), gain: .55, take: 1 }); }
      if (shown && she.shown) { mouth = .05; be(dt, t, { bowed: .05 }); s.walk(.42); if (d < 4.65) { s.look(seen(.30, 1.42, -1.30), .97, 3.6, .6); s.zoom(14 * smooth(4.0, 4.3, d)); if (s.first("there", d > 4.3)) s.mine("gasp", .45); } } else if (she.shown) { gone(); a.mesh.layers.set(0); }
      if (s.first("stops", d > 4.95)) s.cease("tap-run", .04);
    }
  },
};
