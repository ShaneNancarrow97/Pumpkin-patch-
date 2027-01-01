// Fog.
//
// Where the farm has built nothing yet there is nothing to see, and the wagon
// goes through it in fog. For as long as that lasts you have your own two hands
// and the glare of your torch, and no way of telling who is on the bale beside
// you. Somebody calls for help out there, and it is their voice. And they have
// not moved.
//
// The lane that the fog hides is left out altogether: while your light is gone
// the wagon is set down at the far end of it (`set.leap`, ride-stage.js).
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;

// Its moments, in seconds from where it closes in on you; and, gently, only the fog itself.
export const LOST = Object.freeze({ thick: 4.4, lamp: 5.3, call: 7.0, side: 9.2, eyes: 10.8, turn: 11.7, mouth: 13.7, lunge: 15.2, dark: 15.44, leap: 15.9, light: 16.6, hear: 17.9, clear: 23 });
export const MISTY = Object.freeze({ ...LOST, thick: 4.4, leap: 6.4, light: 6.6, clear: 13 });
// How much thicker than the night's own air it gets: past your own knees there is nothing left.
const THICK = 30;

export function fog(s) {
  const { set, stage, mate } = s, calm = s.gentle, L = calm ? MISTY : LOST, theirs = `help-me-${stage.voice === "f" ? "m" : "f"}`, not = { eyes: 0, turn: 0, lean: 0, jaw: 0, tilt: 0 }, lantern = () => s.beside(.52, 2.28, -1.9);
  s.undo(() => { mate.wrong = null; stage.mood.fog = stage.mood.sky = 1; stage.crawl = null; });
  return (d, dt, t) => {
    s.first("in"); const T = s.since("in"), shut = smooth(0, L.thick, T) * (1 - smooth(L.light + .4, L.clear, T)), alone = !calm && T > L.lamp && T < L.light;
    stage.mood.fog = Math.exp(Math.log(THICK) * shut * (!calm && T > L.lunge && T < L.light ? .5 : 1)); stage.mood.sky = 1 - .5 * shut; stage.crawl = T < L.clear ? lerp(1.35, 1.0, shut) : null; s.hush(.9 * shut);
    s.dread(calm ? .3 : T < L.light ? .36 + .2 * smooth(L.lamp, L.call, T) + .3 * smooth(L.side, L.mouth, T) : .5);
    if (T < L.thick) s.look(s.beside(.1, 1.9, -5), .7, .5); if (s.first("hold", T > 1.5)) s.partner("dont-let-go"); if (s.first("leap", T > L.leap)) { stage.leap = s.missed = set.leap ?? 0; if (calm) stage.nerves.shut(.25); }
    if (calm) return;
    // the lantern goes; and then there is one voice less on the wagon than there should be
    if (s.first("lamp", T > L.lamp)) { s.say("puff", { at: lantern() }); s.say("lantern", { at: lantern(), gain: .5 }); s.hold(1.6); } s.candle.mute = alone ? 1 : 0; if (T > L.lamp - .3 && T < L.call) s.look(lantern(), .8, .9);
    if (s.first("call", T > L.call)) { s.say(theirs, { at: s.beside(5.4, 1.5, 4.2), gain: 1.5, through: 2100 }); s.fright(.3, { act: null }); } if (T > L.call + .35 && T < L.side) { s.look(s.beside(2.6, 2.0, 2.3), 1, 1.5, .5); s.zoom(6 * smooth(L.call + .5, L.side, T)); }
    // the one beside you: quite still, and looking straight ahead. The eyes come round first
    if (T > L.call - .2 && T < L.dark + .3) { mate.wrong = not; not.eyes = smooth(L.eyes, L.eyes + .5, T); not.turn = smooth(L.turn, L.turn + 1.9, T); not.tilt = .34 * smooth(L.turn + .8, L.mouth + .8, T); not.jaw = 1.25 * smooth(L.mouth - .1, L.mouth + .9, T) + .5 * smooth(L.lunge, L.lunge + .12, T); not.lean = .72 * smooth(L.turn + 1.0, L.lunge - .3, T) + .85 * smooth(L.lunge, L.lunge + .12, T); }
    if (T > L.side && T < L.dark) { s.look(mate.face, 1, T < L.eyes ? .55 : T < L.lunge ? 1.2 : 4, .9); s.zoom(9 * smooth(L.eyes, L.mouth, T) + 6 * smooth(L.lunge, L.lunge + .1, T)); } if (s.first("dim", T > L.side + .7)) s.torch(.6, L.dark - L.side); if (s.first("creak", T > L.turn)) { s.say("neck", { at: mate.face, gain: .55 }); s.hold(3); }
    // and it is their voice that comes out of it, a good deal too slow
    if (s.first("mouth", T > L.mouth)) s.say(theirs, { at: mate.face, gain: .8, rate: .56 }); if (s.first("lunge", T > L.lunge)) { s.say("shriek", { at: mate.face, gain: 1 }); s.say("lunge", { at: mate.face, gain: 1.1 }); stage.nerves.wide(.4); s.strike(() => s.beside(.02, 1.98, 1.22), [1, .93, .84], .3, .08, .22); s.fright(.85, { at: mate.face, act: "startle", left: false }); s.mine("scream", .9); }
    if (s.first("dark", T > L.dark)) { s.torch(0, L.light - L.dark); stage.nerves.shut(L.light - L.dark - .05); s.say("click", {}); s.cease("shriek", .1); s.cease(theirs, .1); }
    // light; and there they are, as frightened as you, and they have heard it too
    if (s.first("light", T > L.light)) { mate.wrong = null; s.say("slap", {}); s.mate.feel("tense", 5); s.jerk(.3); } if (s.first("hear", T > L.hear)) s.partner("hear"); if (T > L.light && T < L.hear + 1.6) s.look(mate.face, 1, 1.1, .5); if (s.first("over", T > L.hear + 2.4)) s.mine("relief");
  };
}
