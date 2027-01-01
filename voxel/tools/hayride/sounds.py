"""Packs the hayride's recorded sounds.

  python -I sounds.py RAW_DIR OUT_DIR [--report]
  python -I sounds.py RAW_DIR OUT_DIR --house      the Hollow House's own, as hollow-sounds.pack

RAW_DIR holds the takes as they came from ElevenLabs (NAME.k.mp3) and book.json
(what each was asked for). OUT_DIR gets two files:

  ride-sounds.pack            u32 length, a JSON index, then the MP3s end to end
  ride-sounds.manifest.json  which take each sound is, its prompt and its voice

One-shots are cut to where they begin, so a scare lands on the frame it is asked
for, and levelled, so that the mix is made in one place (src/ride/ride-sound.js).
A loop is folded over its own tail and stored with a little of itself on either
side: however a browser pads an MP3, the stretch from `from` to `from + long`
runs into itself without a seam. Spoken takes hold several lines, and are cut at
the pauses between them.
"""
import json, struct, subprocess, sys
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from scipy import ndimage, signal

RATE = 44100
FFMPEG = "/usr/local/bin/ffmpeg"

# name: the takes to use, best first. A scare that is heard twice in one ride
# never plays the same take twice running.
SHOTS = {
    "shriek": "0123", "gasp-f": "012", "gasp-m": "012", "bones": "012", "hit": "012",
    "yelp-f": "032", "yelp-m": "132", "scream-f": "012", "scream-m": "120",
    "whimper-f": "012", "whimper-m": "012", "relief-f": "01", "relief-m": "012",
    "gulp": "01", "heart": "32", "ringing": "1", "sleeve": "012", "grab": "23", "brush": "13",
    "click": "023", "slap": "012", "buzz": "01", "gust": "01", "tree": "01", "twig": "0123",
    "step": "012", "gallop": "02", "owl": "0", "fox": "1", "crows": "01", "wolf": "01",
    "bell": "0", "thunder-far": "01", "thunder": "20", "far-scream": "012", "gate": "01",
    "bushes": "012", "engine-die": "0", "engine-crank": "01", "engine-catch": "0",
    "bump": "421", "creak": "012", "chains": "01", "lantern": "12", "puff": "01", "roof": "301",
    "board": "102", "nails": "20", "murmur": "0", "hum": "0", "straw": "012", "neck": "031",
    "husk": "12", "legs": "012", "hiss": "012", "web": "01", "growl": "021", "roar": "01",
    "behind": "01", "laugh": "30", "claws": "012", "split": "01", "whump": "201", "wraith": "3",
    "wail": "01", "snarl": "1", "fists": "30", "glass": "013", "crowd-gasp": "21", "giggle": "13",
    "soil": "023", "slab": "1", "boom": "120", "bowed": "0", "suck": "21", "whoosh": "210",
    "lunge": "312", "rope": "0", "blade": "012", "barefoot": "03", "teeth": "012", "drag": "01",
    "stab": "1", "riser": "13", "saw-start": "10", "saw-rev": "10", "match": "01", "shutter": "01", "arc": "0",
    "cannon": "01", "attic": "10", "title": "0", "film-burn": "01", "earth-fall": "0123", "spade": "23", "saw-fail": "03",
    "saw-die": "10", "thud": "10", "palms": "01", "bus-door": "10",
    "tap": "021", "twang": "10", "strain": "1", "tear": "01", "knock-wood": "201", "chitter": "102",
}
# A thousand claws is the one claw, a thousand times over: these are woven here (see `weave`), out of so many single takes each.
WOVEN = {"wave": 3, "knock": 4, "skitter": 3, "cut-off": 2}
# Of a long take only the end is wanted: it begins here.
BEGIN = {"film-burn.0": 6.04, "film-burn.1": 6.54, "saw-die.0": 6.1, "saw-die.1": 3.4, "strain.1": 2.75}
# These are heard for their blow, not for what leads up to it: they begin there.
SHARP = {"saw-rev": 9, "shutter": 16, "cannon": 14, "match": 20, "bus-door": 18, "thud": 24, "knock-wood": 13, "tear": 11}
# Longest each may ring, in seconds; the rest are let ring for up to LONGEST.
LONGEST = 4.2
RING = {
    "engine-die": 9.2, "engine-crank": 6, "engine-catch": 6, "thunder": 6.5, "thunder-far": 6.5, "wail": 5.5,
    "bell": 5.5, "wolf": 5, "riser": 5.4, "roar": 5, "growl": 4.5, "wraith": 5, "laugh": 5, "slab": 5, "ringing": 5,
    "murmur": 5, "hum": 6, "giggle": 4, "gust": 5, "tree": 5, "crows": 5, "bowed": 5, "suck": 3.4, "scream-f": 4.6,
    "scream-m": 4.6, "fists": 5, "rope": 5, "drag": 5, "gallop": 5, "barefoot": 4.5, "buzz": 2.5, "step": 3,
    "twig": 1.6, "click": .7, "slap": 1.2, "heart": 1.4, "gulp": 1.2, "grab": 1.2, "hit": 3, "stab": 3,
    "whimper-f": 3.4, "whimper-m": 3.4, "saw-start": 4.6, "saw-rev": 4.4, "shutter": 1.8, "match": 2, "cannon": 1.5, "attic": 6.5, "title": 6, "arc": 4, "gasp-f": 1.8, "gasp-m": 1.8, "yelp-f": 1.6, "yelp-m": 1.6, "neck": 5, "earth-fall": 2.4, "spade": 3.4, "saw-fail": 2, "thud": 2, "tap": .4, "twang": 3.6, "strain": 6.8, "knock-wood": .8, "tear": 2.8,
}
LOOPS = {
    "breath-calm-f": "0", "breath-calm-m": "0", "breath-tense-f": "0", "breath-tense-m": "0",
    "breath-panic-f": "0", "breath-panic-m": "0", "night": "0", "drip": "0", "swing": "0",
    "engine-run": "0", "engine-idle": "0", "wagon": "0", "whispers": "0", "weeping": "0", "swarm": "0",
    "moans": "0", "drone": "0", "strings": "0", "pulse": "0", "radio": "0", "flies": "0", "choir": "0",
    "saw-idle": "0", "fire": "0", "boat": "1", "projector": "0", "drumming": "0",
}
# Only so much of a long one is kept; one with a burst in it is evened out; breathing is parted from the hiss between the breaths.
PART = {"boat": 11.0}
EVEN = {"fire", "saw-idle"}
BREATH = 2.1
# A loop that finds its feet late begins here.
LATE = {"drumming": 2.35}
MUSIC = {"music-box": ("01", [12.0, 9.7])}
# The lines of each spoken file, and how many phrases (with a pause between) each has.
SAID = {
    "driver": [("driver-hands", 2), ("driver-count", 2)],
    "whisperer": [("whisper-behind", 1), ("whisper-see", 1), ("whisper-found", 1), ("whisper-turn", 1), ("whisper-look", 1)],
    "say1": [("hear", 1), ("shine", 1), ("moved", 1), ("keep-light", 1), ("whos-that", 1)],
    "say2": [("post", 2), ("wasnt-me", 1), ("dont-let-go", 1), ("roof-line", 1), ("dont-look", 1)],
    "say3": [("go", 1), ("behind-you", 1), ("help-me", 2), ("what-is-that", 1)],
    "say4": [("stopped", 1), ("on-your-hand", 2), ("is-it-over", 2), ("never-again", 1)],
    "driver2": [("driver-threads", 2)],
    "say5": [("are-those-legs", 2), ("dont-like-light", 1), ("they-felt-that", 1)],
    "say6": [("not-afraid", 1), ("in-the-walls", 2), ("hiding-from", 1)],
    "cry1": [("get-up", 1)], "cry2": [("take-my-hand", 1)], "cry3": [("just-run", 1)], "cry4": [("got-you", 1)],
}
# The Hollow House's own (src/hollow), in a pack of their own, so that the hayride's page carries none of them.
HOUSE = {
    "servant-bell": "01", "bells": "10", "scrape": "102", "gap-breath": "01", "crumbs": "01", "plaster": "012", "wall-scream": "20", "paper": "01",
    "step-carpet": "0123", "latch": "01", "door-creak": "012", "door-shut": "10", "door-slam": "012", "knob": "01", "pound": "01", "groan": "012",
    "chime": "0", "desk-bell": "01", "cloth": "01", "chair": "01",
    "joints": "012", "clack": "012", "wall-slap": "0123", "caller-scream": "102", "squeak": "210", "jingle": "01", "honk": "0", "trunk": "10", "crank": "0", "clown-scream": "201",
    "knuckles": "012", "clank": "120", "bellow": "210", "snuffle": "01", "sparks": "01", "rock": "012", "tap-torch": "12", "gas-out": "01", "picture": "01",
    "planchette": "01", "hand-bell": "10", "bolt": "0",
    "nail-drum": "01", "stretch": "01", "dragged": "1", "lamp-off": "01", "house-turns": "01", "lullaby": "0", "glass-sing": "01", "above": "01", "marble": "10", "fall": "01",
    "splinter": "10", "door-ram": "01", "spin-silk": "01", "bristle": "0", "drum": "12", "nail-paper": "01", "sits": "10",
    "tap-on": "10", "pipes": "01", "drowned": "12", "wet-hair": "01", "wet-lungs": "01",
}
# A take that holds several steps, ticks or blows is cut up into them, so that the scene can time each: (take, the second it begins).
APART = {
    "step-boards": ("step-boards", [(0, .80), (0, 1.30), (1, .82), (1, 1.41), (1, 2.25), (2, .98), (2, 1.96), (3, .76), (3, 1.76)]),
    "step-tiles": ("step-tiles", [(0, 1.26), (1, .91), (2, .97), (3, .73)]), "step-stone": ("step-stone", [(0, .68), (1, .68), (2, .65), (3, .80)]),
    "step-water": ("step-water", [(0, .18), (1, .35), (2, .54)]), "tick": ("clock", [(0, .20), (0, 1.26), (0, 2.18), (0, 3.28)]), "blow": ("pound", [(1, 1.98)]),
    "nail": ("nail-tap", [(1, .47), (1, 1.18), (1, 1.87), (1, 2.78), (1, 3.50), (1, 4.34)]),
}
HOUSE_LOOPS = {"room": "0", "wet-breath": "0", "gramophone": "0", "rain-glass": "0", "velvet": "1", "many-legs": "0", "shuffle": "0", "tap-run": "0"}
HOUSE_SAID = {
    "say7": [("butler-who", 1), ("coat-stand", 1), ("stand-moved", 2), ("been-here", 1)],
    "say8": [("lights-gone", 1), ("hit-it", 2), ("only-a-toy", 1), ("a-dummy", 1), ("thats-us", 1)],
    "cry5": [("locked", 2), ("over-here", 1)],
    "say9": [("lost-it", 1), ("breath-back", 2), ("a-branch", 1), ("come-on", 2), ("what-room", 2)],
    "say10": [("go-home", 1), ("is-that-you", 1), ("what-branch", 1), ("that-room", 1), ("hello", 1)],
    "say11": [("you-fell", 2), ("foot-caught", 2), ("try-that", 1), ("still-moving", 1), ("dont-move", 1)],
    "say12": [("behind-us", 1), ("the-mirror", 1), ("dont-look-up", 1), ("hide", 2), ("lost-you", 1)],
    "cry6": [("shut-it", 2), ("no-no", 2), ("where-are-you", 1)],
    "cry7": [("worst-of-it", 1), ("my-leg", 1), ("hold-me", 1), ("only-me", 1)],
    "cry8": [("still-sitting", 1), ("letter-s", 1), ("letter-t", 1), ("letter-a", 1), ("letter-y", 1), ("letters-stay", 1)],
    "cry9": [("on-ceiling", 1), ("anybody", 1), ("breathing", 1), ("off-table", 1), ("help-us", 1)],
    "cry10": [("with-you", 2), ("let-go", 1)],
    "cry11": [("wash-this", 1), ("in-corner", 1), ("her-back", 1), ("by-the-bath", 1), ("her-feet", 1), ("where-she", 1)],
    "butler": [("butler-expecting", 1), ("butler-way", 1), ("butler-step", 1), ("butler-again", 1)],
    "serve": [("butler-portrait", 2), ("butler-seat", 1), ("butler-staying", 1)],
    "clown": [("clown-guess", 2), ("clown-peek", 1)],
}
SHARP.update({"caller-scream": 13, "clown-scream": 12, "bellow": 16, "wall-scream": 20})
RING.update({
    "scrape": 3.4, "paper": 3.6, "door-creak": 2.6, "step-boards": .46, "step-carpet": .5, "step-tiles": .55, "step-stone": .62, "step-water": .95, "tick": .3, "blow": .9,
    "joints": 5.2, "squeak": .95, "crank": 2.8, "bellow": 4.6, "clown-scream": 3.4, "snuffle": 4, "sparks": 5, "tap-torch": .6, "picture": 3, "clack": .5, "jingle": .8,
    "nail": .55, "nail-drum": 5.2, "stretch": 9.6, "dragged": 9.4, "lamp-off": 2.6, "house-turns": 8, "lullaby": 14.6, "glass-sing": 6.4, "above": 13.4, "marble": 4.4, "fall": 1.5, "splinter": 2.1, "door-ram": 1.5, "spin-silk": 7, "bristle": 14.6, "drum": 3, "nail-paper": 5.9, "sits": 5.2,
})
VOICES = {
    "butler": ("Silas", "ynn8KJEA6ppmo0QnMgHg"), "serve": ("Silas", "ynn8KJEA6ppmo0QnMgHg"), "clown": ("Clowny", "UafGxvF2q1XMC9Qy4tPR"),
    "f": ("Alice", "Xb7hH8MSUJpSbSDYk0k2"), "m": ("Daniel", "onwK4e9ZLuTAKqWW03F9"),
    "driver": ("Declan Graves", "1BfrkuYXmEwp8AWqSLWk"), "driver2": ("Declan Graves", "1BfrkuYXmEwp8AWqSLWk"), "whisperer": ("Declan Graves", "1BfrkuYXmEwp8AWqSLWk"),
}


def read(path):
    raw = subprocess.run([FFMPEG, "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)


def write(x, fine):
    pcm = np.clip(x, -1, 1).astype(np.float32).tobytes()
    return subprocess.run([FFMPEG, "-v", "error", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-map_metadata", "-1", "-c:a", "libmp3lame", "-q:a", "5" if fine else "7", "-f", "mp3", "-"],
                          input=pcm, capture_output=True, check=True).stdout


def power(x, span):
    return np.maximum(ndimage.uniform_filter1d(x * x, max(1, int(span * RATE)), mode="constant"), 0)


def level(x, span=.02):
    """Loudness in dB every 5 ms, over `span` seconds."""
    return 10 * np.log10(power(x, span)[::int(.005 * RATE)] + 1e-12)


# What the ear makes of it: the K-weighting of ITU-R BS.1770, at 44.1 kHz.
K1 = signal.butter(2, 60, "high", fs=RATE, output="sos")
def loud(x):
    y = signal.sosfilt(K1, x)
    b, a = signal.iirfilter(1, 1500, btype="high", ftype="butter", fs=RATE)
    y = y + .58 * signal.lfilter(b, a, y)
    return 10 * np.log10(power(y, .3).max() + 1e-12)


def limit(x, top=.89):
    """A fast look-ahead limiter: nothing passes `top`, and nothing is clipped."""
    n = int(.004 * RATE)
    need = np.minimum(1, top / np.maximum(np.abs(x), 1e-9))
    low = ndimage.minimum_filter1d(need, 2 * n + 1, mode="constant", cval=1)
    win = np.hanning(2 * n + 1); win /= win.sum()
    g = np.convolve(np.pad(low, n, mode="edge"), win, "valid")
    return x * np.minimum(g, need)


def shape(x, want):
    gain = 10 ** ((want - loud(x)) / 20)
    return limit(x * min(gain, 40))


def fades(x, up, down):
    x = x.copy(); a, b = min(len(x), int(up * RATE)), min(len(x), int(down * RATE))
    if a: x[:a] *= np.linspace(0, 1, a)
    if b: x[-b:] *= np.cos(np.linspace(0, np.pi / 2, b)) ** 2
    return x


def onset(x):
    """Where a sound begins, and where it has died away."""
    db = level(x); top = db.max()
    live = np.flatnonzero(db > max(top - 34, -58))
    if not len(live): return 0, len(x)
    hop = int(.005 * RATE)
    return max(0, live[0] * hop - int(.012 * RATE)), min(len(x), live[-1] * hop + int(.12 * RATE))


def shot(x, name, begin=0.):
    x = x[int(begin * RATE):]; a, b = onset(x)
    if begin: a = 0
    if name in SHARP:
        db = level(x); a = max(0, int(np.flatnonzero(db > db.max() - SHARP[name])[0]) * int(.005 * RATE) - int(.02 * RATE))
    b = min(b, a + int(RING.get(name, LONGEST) * RATE))
    return shape(fades(x[a:b], .003, min(.35, (b - a) / RATE * .25)), -15)


def faster(x, by):
    return np.interp(np.arange(0, len(x) - 1, by), np.arange(len(x)), x)


def claws(raw, at, loudness, dice, big=.7):
    """One claw on brick, set down at each of the times in `at`, never twice alike."""
    single = []
    for k in "012":
        x = read(raw / f"tap.{k}.mp3"); a, _ = onset(x); x = fades(x[a:a + int(.12 * RATE)], .0005, .07); single.append(x / np.abs(x).max())
    out = np.zeros(int((max(at) + .4) * RATE))
    for t, v in zip(at, loudness):
        x = faster(single[dice.integers(3)], float(np.exp(dice.normal(np.log(big), .34)))); i = int(t * RATE); out[i:i + len(x)] += x[:len(out) - i] * v
    return out


def under(top, body, share):
    """A body laid under the claws, `share` as loud as they are."""
    n = max(len(top), len(body)); top, body = (np.pad(x, (0, n - len(x))) for x in (top, body))
    return top + body * share * 10 ** ((loud(top) - loud(body)) / 20)


def weave(raw, name, take):
    dice = np.random.default_rng(1000 * len(name) + take); raw = Path(raw)
    if name == "wave":                                            # they unfold one after another, all along the wall, and it goes by
        crest = .95 + .12 * take; at = np.sort(np.concatenate([crest - dice.gamma(1.6, .26, 420), crest + dice.gamma(1.5, .42, 380)])); at = at[(at > 0) & (at < 3)]
        x = claws(raw, at, dice.gamma(1.4, .5, len(at)) * (.25 + np.exp(-np.abs(at - crest) / .5)), dice, .8); b = read(raw / f"wave.{take}.mp3"); peak = int(level(b, .2).argmax() * .005 * RATE)
        return shape(fades(under(x, b[max(0, peak - int(crest * RATE)):][:len(x)], .8), .05, .7), -15)
    if name == "knock":                                           # as one: the few hundredths by which they miss each other are what make it many
        at = np.abs(dice.normal(.012, .008, 170)); b = read(raw / f"knock.{take}.mp3"); a, _ = onset(b)
        return shape(fades(under(claws(raw, at, dice.gamma(1.4, .6, len(at)), dice, .5), faster(b[a:a + int(1.5 * RATE)], .8), 1.1), .001, .6), -15)
    if name == "skitter":                                         # gone, all legs at once
        at = np.sort(dice.gamma(1.3, .13, 70)); at = at[at < .9]; b = read(raw / f"skitter.{take}.mp3"); a, _ = onset(b)
        return shape(fades(under(claws(raw, at, dice.gamma(1.4, .5, len(at)) * np.exp(-at * 2.4), dice, 1.05), faster(b[a:a + int(1.9 * RATE)], 1.9), .7), .001, .3), -15)
    # cut-off: a scream through silk, that ends in the middle
    x = faster(read(raw / f"scream-m.{'12'[take]}.mp3"), (.93, .88)[take]); a, _ = onset(x); long = (1.32, 1.12)[take]; x = x[a:a + int(long * RATE)]
    x = signal.sosfilt(signal.butter(4, 950, "low", fs=RATE, output="sos"), x); x = x + 1.4 * signal.sosfilt(signal.butter(2, [320, 620], "band", fs=RATE, output="sos"), x)
    b = read(raw / "cut-off.2.mp3"); a, _ = onset(b); x = under(x, b[a:a + len(x)], .35)
    return shape(fades(x, .05, .03), -15)


def ride(x, span, by):
    """Its own loudness, over `span` seconds, raised to `by`: under 1 evens it out, over 1 sets the loud apart from the quiet."""
    env = np.sqrt(power(ndimage.gaussian_filter1d(x, 1), span)) + 1e-5; top = np.percentile(env, 85)
    return x * np.clip(env / top, 1e-3, 4) ** (by - 1)


def loop(x, name, fold=.45):
    """Fold the tail over the head, then keep a little of the loop on either side."""
    a = int(.03 * RATE); x = x[int(LATE.get(name, 0) * RATE) + a:len(x) - a]                      # the encoder's own silence
    if name in PART: x = x[:int(PART[name] * RATE)]
    if name in EVEN: x = ride(x, .5, .25)
    if name.startswith("breath"): x = ride(x, .16, BREATH)
    n = int(fold * RATE); body = x[:-n].copy(); t = np.linspace(0, np.pi / 2, n)
    body[:n] = x[:n] * np.sin(t) + x[-n:] * np.cos(t)
    body = shape(body, -20)
    side = int(.2 * RATE)
    return np.concatenate([body[-side:], body, body[:side]]), .2, len(body) / RATE


def phrases(x, want):
    """The stretches of speech in a spoken take: the quietest gaps that part it often enough."""
    for floor in range(38, 16, -2):
        for quiet in (.32, .22):
            found = spoken(x, floor, quiet)
            if len(found) >= want: return found
    raise SystemExit("cannot part a spoken take")


def spoken(x, floor, quiet):
    db = level(x, .03); talk = db > max(db.max() - floor, -52); hop = .005
    out, start, last = [], None, None
    for i, on in enumerate(talk):
        if on:
            if start is None: start = i
            last = i
        elif start is not None and (i - last) * hop > quiet:
            if (last - start) * hop > .09: out.append([start * hop, last * hop])
            start = None
    if start is not None and (last - start) * hop > .09: out.append([start * hop, last * hop])
    return out


def group(found, want):
    """Join phrases across their shortest pauses until there are as many as were written."""
    found = [list(p) for p in found]
    while len(found) > want:
        gaps = [found[i + 1][0] - found[i][1] for i in range(len(found) - 1)]
        i = int(np.argmin(gaps)); found[i][1] = found[i + 1][1]; del found[i + 1]
    return found


# Sounds with a bright, dense top are kept finer than the rest.
FINE = ("shriek", "scream-f", "scream-m", "roar", "hit", "stab", "glass", "music-box")


def work(job):
    """One take, cut and levelled: rows of (name, take, source, voice, extra, seconds, MP3)."""
    raw, kind, source, take, more = job; out = []
    x = None if kind == "woven" else read(Path(raw) / f"{source}.{take}.mp3")

    def keep(name, y, voice=None, extra=None):
        out.append((name, take, source, voice, extra or {}, round(len(y) / RATE, 3), write(y, name in FINE)))

    if kind == "woven": keep(source, weave(raw, source, take))
    elif kind == "shot": keep(source, shot(x, source, BEGIN.get(f"{source}.{take}", 0.)))
    elif kind == "apart": keep(more[0], shot(x, more[0], more[1]))
    elif kind == "loop":
        if source == "drumming": n = len(x) / RATE; dice = np.random.default_rng(7); at = np.sort(dice.uniform(0, n - .2, int(n * 210))); x = under(claws(Path(raw), at, dice.gamma(1.2, .5, len(at)), dice, .62)[:len(x)], x, .9)
        y, at, long = loop(x, source); keep(source, y, extra={"from": at, "loop": round(long, 5)})
    elif kind == "music":
        a, _ = onset(x); keep(source, shape(fades(x[a:int(more * RATE)], .003, 1.2), -18))
    else:
        lines, who, voice = more
        found = group(phrases(x, sum(n for _, n in lines)), sum(n for _, n in lines)); i = 0
        for name, n in lines:
            a, b = found[i][0], found[i + n - 1][1]; i += n
            y = x[max(0, int((a - .04) * RATE)):int((b + .22) * RATE)]
            keep(name + who, shape(fades(y, .01, .14), -19 if source == "whisperer" else -17), voice, {"cut": [round(a, 2), round(b, 2)]})
    return out


def main():
    raw, out = Path(sys.argv[1]), Path(sys.argv[2]); report, house = "--report" in sys.argv, "--house" in sys.argv
    book = json.loads((raw / "book.json").read_text())
    asked = {(r["name"], int(r["take"])): r for r in (book if isinstance(book, list) else book.values())}
    shots, loops, said, pack = (HOUSE, HOUSE_LOOPS, HOUSE_SAID, "hollow-sounds") if house else (SHOTS, LOOPS, SAID, "ride-sounds")
    jobs = [(str(raw), "shot", n, int(t), None) for n, ts in shots.items() for t in ts]
    jobs += [(str(raw), "loop", n, int(t), None) for n, ts in loops.items() for t in ts]
    if house: jobs += [(str(raw), "apart", source, t, (n, begin)) for n, (source, cuts) in APART.items() for t, begin in cuts]
    else:
        jobs += [(str(raw), "woven", n, t, None) for n, many in WOVEN.items() for t in range(many)]
        jobs += [(str(raw), "music", n, int(t), end) for n, (ts, ends) in MUSIC.items() for t, end in zip(ts, ends)]
    for source, lines in said.items():
        for who in ([""] if source in VOICES else ["-f", "-m"]):
            jobs += [(str(raw), "said", source + who, t, (lines, who, VOICES[source if not who else who[1:]])) for t in (0, 1) if not house or (source + who, t) in asked]
    blobs, index, notes, at = [], {}, [], 0
    with Pool(4) as pool:
        for rows in pool.imap(work, jobs, 4):
            for name, take, source, voice, extra, seconds, data in rows:
                cut = extra.pop("cut", None); r = asked.get((source, take), {})
                index.setdefault(name, []).append({"long": seconds, **extra, "at": at, "size": len(data)})
                blobs.append(data); at += len(data)
                notes.append({"sound": name, "take": take, "generation": r.get("id"), "model": r.get("model"), "asked": r.get("prompt"),
                              **({"voice": voice[0], "voice_id": voice[1], "cut": cut} if voice else {})})
                if report and cut: print(f"{name:18s} {take} {cut[0]:6.2f}-{cut[1]:5.2f}")
    head = json.dumps(index, separators=(",", ":")).encode(); head += b" " * (-len(head) % 4)
    out.mkdir(parents=True, exist_ok=True)
    (out / f"{pack}.pack").write_bytes(struct.pack("<I", len(head)) + head + b"".join(blobs))
    (out / f"{pack}.manifest.json").write_text(json.dumps({
        "made_with": "ElevenLabs (sound effects v3, music v2.5, speech v4)",
        "voices": "Alice and Daniel speak for whoever goes with you; Silas is the butler and Clowny the clown. All four are ElevenLabs library voices playing parts, not impressions of anybody." if house else "Alice and Daniel speak for whoever sits beside you; Declan Graves is the driver and the whisperer. All three are ElevenLabs library voices playing parts, not impressions of anybody.",
        "sounds": notes}, indent=1) + "\n")
    if report: print(" ".join(f"{n}:{sum(r['size'] for r in v) // 1000}" for n, v in sorted(index.items(), key=lambda kv: -sum(r["size"] for r in kv[1]))))
    print(len(index), "sounds", len(blobs), "takes", round(sum(map(len, blobs)) / 1e6, 2), "MB", round(sum(r["long"] for v in index.values() for r in v)), "s")


main()
