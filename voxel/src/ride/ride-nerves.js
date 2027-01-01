// What the ride does to the person on it: how frightened they are, their heart,
// their breath, their eyelids and the shake in their hands. Pure: no picture,
// no sound; both of those, and the hands, only read what is worked out here.
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const dice = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const HEART = Object.freeze({ calm: 72, most: 168 }), BREATH = Object.freeze({ calm: 14, most: 46 });

export function createNerves({ seed = 1, gentle = false } = {}) {
  const r = dice(seed), n = {
    // fear follows what is going on; shock is the jolt of the moment; both 0 to 1
    fear: .12, dread: .12, shock: 0, adrenaline: 0, heart: 0, pulse: 0, bpm: HEART.calm, breath: 0, breathing: 0, held: 0, gasp: 0, open: 1, squeeze: 0, daze: 0, tremble: 0, panic: 0, dart: null, gentle,
    beats: 0, breaths: 0, startles: 0,
  };
  let blinkIn = 3, blink = null, shutFor = 0, since = 99, flinch = 0, staring = 0, wide = 0, sharp = 0, next = 0, side = 1;
  const events = [];
  return Object.assign(n, {
    // A fright: `power` 0 to 1. A flinch at once; the lids only slam when you have seen what it was. The breath goes, the heart trips.
    startle(power = 1) {
      const p = clamp(power) * (n.gentle ? .45 : 1); n.shock = Math.max(n.shock, p); n.adrenaline = clamp(n.adrenaline + p * .55); n.gasp = Math.max(n.gasp, p); n.held = Math.max(n.held, .35 + p * .5); since = 0; n.startles++; if (!n.gentle) { n.panic = Math.max(n.panic, p); next = .5 + r() * .15; }
      if (p > .25 && wide <= 0) { blink = { t: -.34, down: .06, hold: .04 + p * .04, up: .17 }; flinch = p; blinkIn = 2.5 + r() * 2; } events.push({ type: "startle", power: p }); return p;
    },
    blinkNow(hold = .06) { blink = { t: 0, down: .07, hold, up: .15 }; },
    // Eyes shut on purpose, for this long.
    shut(seconds) { shutFor = Math.max(shutFor, seconds); },
    hold(seconds) { n.held = Math.max(n.held, seconds); },
    // Unable to look away, or to blink, for this long.
    stare(seconds) { staring = Math.max(staring, seconds); },
    // Too frightened to shut them at all, whatever happens, for this long.
    wide(seconds) { wide = Math.max(wide, seconds); blinkIn = Math.max(blinkIn, seconds); },
    // And every hair of it is seen: a fright does not blur the sight, for this long.
    keen(seconds) { sharp = Math.max(sharp, seconds); },
    // `dread` is how bad things are just now. Hands back what happened: beats, breaths, startles.
    tick(dt, dread = n.dread) {
      n.dread = clamp(dread) * (n.gentle ? .6 : 1); since += dt; wide = Math.max(0, wide - dt); n.shock = Math.max(0, n.shock - dt * (.55 + .5 * (1 - n.shock))); n.adrenaline = Math.max(0, n.adrenaline - dt * .028);
      const to = clamp(Math.max(n.dread, n.shock) + n.adrenaline * .35); n.fear += (to - n.fear) * (1 - Math.exp(-dt * (to > n.fear ? 3.2 : .22)));
      // the heart: quick to race, slow to settle; every beat is two knocks
      const rate = HEART.calm + (HEART.most - HEART.calm) * n.fear ** 1.15; n.bpm += (rate - n.bpm) * (1 - Math.exp(-dt * (rate > n.bpm ? 1.7 : .16))); const was = n.heart; n.heart = (n.heart + dt * n.bpm / 60) % 1; if (n.heart < was) { n.beats++; events.push({ type: "beat", force: .3 + .7 * n.fear }); }
      n.pulse = (Math.exp(-(((n.heart - .06) / .045) ** 2)) + .55 * Math.exp(-(((n.heart - .3) / .055) ** 2))) * smooth(.15, .8, n.fear);
      // the breath: held in a silence, snatched after a fright
      n.gasp = Math.max(0, n.gasp - dt * 1.6); if (n.held > 0) { n.held = Math.max(0, n.held - dt); n.breathing *= Math.exp(-dt * 7); if (n.held === 0) { n.breath = .02; events.push({ type: "breath", force: .5 + .5 * n.fear, let: true }); } }
      else { const old = n.breath; n.breath = (n.breath + dt * (BREATH.calm + (BREATH.most - BREATH.calm) * n.fear) / 60) % 1; if (n.breath < old) { n.breaths++; events.push({ type: "breath", force: .25 + .75 * n.fear }); } n.breathing += (Math.sin(n.breath * Math.PI * 2) * (.5 + .5 * n.fear) - n.breathing) * (1 - Math.exp(-dt * 9)); }
      // panic: for a few seconds after a fright the eyes go everywhere for it, this side, that side, and behind
      n.panic = n.panic < .02 ? 0 : n.panic - dt * (.07 + .11 * n.panic); if (n.panic > .14 && since > .45) { if ((next -= dt) <= 0) { side = r() < .78 ? -side : side; const far = r(); n.dart = { yaw: side * (far > .8 ? 1.5 + r() * .8 : .35 + r() * .8), pitch: -.16 + r() * (far < .2 ? .7 : .26) }; next = (.26 + r() * .5) * (1.5 - .7 * n.panic); } } else n.dart = null;
      // the lids: wide and slow to blink in dread, shut hard in a fright
      let shut = 0; if (blink) { blink.t += dt; const { t, down, hold, up } = blink; shut = t < 0 ? .42 * flinch * Math.exp(-(((t + .27) / .05) ** 2)) : t < down ? smooth(0, down, t) : t < down + hold ? 1 : 1 - smooth(down + hold, down + hold + up, t); if (t > down + hold + up) blink = null; }
      else if (staring > 0) { staring -= dt; blinkIn = Math.max(blinkIn, .5); }
      else if ((blinkIn -= dt) <= 0) { blink = { t: 0, down: .075, hold: .03, up: .14 }; blinkIn = (2.4 + r() * 4.2) * (1 + 1.4 * n.dread); if (n.shock > .1) blinkIn += 1; }
      if (shutFor > 0) { shutFor = Math.max(0, shutFor - dt); shut = Math.max(shut, .985); } n.open = 1 - shut;
      n.squeeze = clamp(.3 * smooth(.5, 1, n.fear) + .34 * n.shock ** 2); n.daze = clamp(n.shock * smooth(1.6, .05, since) * .9 + .25 * smooth(.8, 1, n.fear) * (.5 + .5 * Math.sin(n.heart * 6.28))); if (sharp > 0) { sharp -= dt; n.daze *= .12; } n.tremble = clamp(.06 + .9 * n.fear ** 1.6 + .4 * n.shock);
      return events.splice(0);
    },
  });
}
