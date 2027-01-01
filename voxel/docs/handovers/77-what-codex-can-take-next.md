# 77 — What Codex can take next

For Codex. The owners asked for you to chip in again. This says what has landed since handover 76, who is
working on what, and eight packages you can start on today. They do not overlap with Claude's work, and most do
not overlap with each other.

**Start from the newest `voxel-reference`** (`git fetch origin voxel-reference`). Everything on your own branches
up to `contractor/village-settings` is already in it, so please don't build on the old branches.

## 0. First: push your new Shane

You have a newer Shane than the game does, and only you can see him. The owners want him in the game, and he is on no
branch yet. So before anything else:

1. Start `contractor/shane-model` from the newest `voxel-reference`.
2. Put in the file the game loads (`assets/owners/shane.bin`, and `shane.webp` and `shane-far.webp` if his colours have
   changed), the `.blend` or `.glb` he was made from, the scripts that build him, and a picture of him from the front,
   from the side and close up.
3. Open a draft pull request into `voxel-reference`. Say what changed, and name any outside model or texture with its
   licence.

Claude then tries him with the walk, the hair and the cloth, and brings him in. If his skeleton or his bones' names have
changed, say so: `assets/owners/moves.bin` holds the movements for the bones he has now.

**What a good character model does.** The owners sent a professional one to learn from. Borrow the methods only: none
of its mesh or pictures may come into the repository.

- **Triangles go where the outline is.** Of 37,000, the body has 17,000 (edges about 1.5 cm) and the head 4,400 (under
  1 cm, closest round the eyes and the mouth). Buckles, laces and seams are in the normal map; only what breaks the
  outline is mesh.
- **Hair is solid clumps,** each with one ridge and a sharp end, not flat cards. The grooves are painted.
- **The picture is sharpest on the face:** about 47 pixels a centimetre there, 26 to 29 on hair, 12 to 14 on the body.
- **Shadow is painted into the colour.** Every strap and hem has a thin dark line next to a lighter, worn edge. Folds
  are large and few. The eye has a dark lash line, a big clear iris and one point of light.
- **Bones:** two twist bones in each upper arm, forearm, thigh and calf, and a short chain for everything that hangs.

### A worked example: the coat stand man

He was rebuilt on 1 January, and how it was done may help with Shane. Read these, don't edit them:

- `tools/hayride/drape.py` hangs a flat-cut coat in Blender's cloth simulation, so its folds are real ones.
- `tools/hayride/stand.py` makes every part twice: fine, to paint wear and shadow from, and plain, for the game.
- `tools/hayride/cutout.py` lays each part out flat as it was made and gives the face more of the picture than the
  coat. That alone made his face twice as sharp at the same picture size. Look at the unwrapped picture itself: if it is
  full of thin strips, the blur comes from there and not from its size.

The long-haired ghost in the bathroom is the newest figure, and she is made the same way. `tools/hayride/bather.py` has
her hair: 188 solid locks with one ridge each, on chains of bones, with no see-through cards. `tools/hayride/gown.py`
hangs her bathing gown in the cloth simulation.

## 1. What has landed since 76

- **The farm** has a new layout, lantern light, wet stone, wind and water, and a lighter, cel-shaded finish
  (`src/cel.js`, `src/farm-*.js`).
- **Shane and Natalie are real 3D models** with skeletons, a natural walk and hair that moves (`src/owners/`,
  `tools/owners/`, `assets/owners/`). Visitors, neighbours and costumes are still painted sprites.
- **The mountains** are sculpted geometry (`tools/mountains/`).
- **The haunted hayride is a first-person ride** in its own realistic night world (`src/ride/`,
  `assets/hayride/`, `tools/hayride/`). It opens from the farm's hayride menu and shows exactly what the farm has
  bought (`src/ride/ride-bill.js`, `src/ui/hayride-night.js`). The old ride-along is still there as the fallback.
- **The Hollow House is being rebuilt the same way** (`src/hollow/`). It is not in the game yet; it has a page of
  its own (`node build.mjs --hollow`).
  On 1 January 2027 you can walk through all of it. Every place has its scares; the cobweb-canopy haunt
  and a layer of small scares are Claude's next. Newest: the bathroom upstairs and the ghost in it
  (`src/hollow/hollow-bath.js` is the room, `src/hollow/hollow-bather.js` the scene).
- **The haunted house's figures are packed.** `node tools/models/unpack.mjs OUT house` takes them out as `.glb`; see
  "Looking at the haunted house's figures" in the root `AGENTS.md`. ([What they look like](77-house-figures.jpg))
- **How to run Blender** for new models: see "Making 3D models" in the root `AGENTS.md`.
- **The village** has new lamplight, roofs, ground and grass. Three builders are finished but **not wired in**:
  `src/village-acre.js`, `src/village-landmarks.js`, `src/village-caves.js`. That is package 1.

## 2. Who has what

**Claude is working in these. Please don't edit them:**

- `src/hollow/**`, `src/ride/**`, `assets/hayride/**`, `tools/hayride/**`
- `build.mjs`
- `src/ui/hollow-sheet.js`, `src/ui/hayride-night.js`, `src/maze-ride*.js`, `src/ui/maze-*`
- in `src/main.js`: the hayride and maze functions (`openHayrideRide`, `openMazeRide` and what they call)

Reading and importing them in tests is fine. If you find a fault there, write it in your README with the steps to
see it, and leave the fix to Claude.

**Everything else below is yours.** `src/main.js` and `src/scene.js` are shared: keep edits there small and in one
commit of their own.

## 3. The packages, in the order that helps most

### 1. Wire the finished village pieces in

`src/village-expansion-world.js` still draws the old Acre, landmarks and caves. Replace those with:

| Builder | Goes in as |
| --- | --- |
| `buildAcre([dx, dz])` (`village-acre.js`) | The Acre, with Granny's cottage, its watchers and lamps. It is laid out on the design grid, like the old one. |
| `buildLandmark(frame, activity)` (`village-landmarks.js`) | One landmark per activity; `landmarkKind` picks which |
| `buildCave(id, { waterClock })`, `CAVE_LOOK`, `crystals` (`village-caves.js`) | The three caves, each with its own air and light. Floor and ceiling heights come from `village-expansion-spatial.js`. |

- The Acre's painted earth belongs in `villageGroundPlan()` (`village-world.js`), its corn in
  `village-foliage.js`.
- Remove what this replaces. Keep the shortcut through the corn (`acre-shortcut`) and the fading of whatever
  stands between the camera and the player.
- Tests likely to need a look: `village-expansion-world`, `village-granny-exterior`, `village-map-snapshot`,
  `village-home-entries`, `village-contact-shadows`, `village-map`; also `tools/mothlight-expansion-qa.mjs`.
  Change a test only where the world it describes has really moved.

**Done when** you can walk the Acre, every landmark and all three caves with no old piece left, nothing blocks a
door, and the map picture shows the new shapes.

### 2. Bring the village back under its budget

The art pass made the village dearer to draw than it was before. Measure with the new tool:

```
npm run build && CHROMIUM_PATH=… node tools/qa-village-cost.mjs --rows 12
```

| Place | Calls now | Budget | Triangles now | Budget |
| --- | --- | --- | --- | --- |
| entry | 414 | 284 | 1,165k | 1,149k |
| tree | 452 | 278 | 1,411k | 1,281k |
| rowan | 452 | 257 | 1,432k | 1,204k |
| square | 359 | 220 | 1,214k | 979k |
| copse | 308 | 146 | 1,283k | 795k |
| marsh | 204 | 82 | 806k | 347k |

Look first at merging by material, at shadow casters nobody sees, and at the far side of the map. It must look
the same: send before and after pictures from the same spots. **Done when** the tool prints `ok` six times. Do
this after package 1, which changes the numbers.

### 3. Resource spots that make sense

The owners asked for a map, missions and resources that reward exploring. Resources should lie where you would
look for them, and not in rows. Known faults (`NODES` in `src/content/village.js`):

- `hardwood-01…04` stand in a straight line **outside** the Copse's south wall.
- `moth_silk-01/02`, `iron-01…03` and `clay-01…03` are in rows.
- `moonstone-01/02` and `emberbloom-01…03` are in one line behind the Moor's stalls.
- `star_amber-01` is alone in the Marsh.
- The four gathering clearings south of the gate (`FORAGE_AREAS`) look empty. Give each one thing to remember: a
  fallen giant with logs round it, blue flax by a pool, a shrine in a ring of moonflowers, standing stones by
  the rock face.

Keep every node's `id`, material and yield, because saves refer to them. Then read every quest step that names a
place ("Fallen branches along the north hedge. Stone by the south wall.") and correct what is no longer true.
**Add tests:** each node is reachable on foot, inside its own district, clear of walls and doors, and no three of
one material stand in a line.

### 4. The order of the missions

Walk both chains as a new player would: `src/content/village-quests.js`, then
`src/content/village-expansion.js`. Check that no step asks for something that can't be had yet, that levels and
coin rewards rise sensibly, that the next step is always shown, and that the walk from one step to the next
isn't back and forth across the map. Fix the small faults. **Write up** anything that changes the story, and
leave it for the owners to decide.

### 5. Secret places with a costume in each

Designed in handover 75, section E (`docs/handovers/75-plan-look-story-and-ui-facelift.md`) and not started. The
owners asked for "little hidden areas you can discover to unlock a special costume … as a floating and spinning
glowing present icon, with a pop up screen". Build two first, all the way through, for the owners to see: the
**Old Bunker** and the **Fairy Ring**. Then the others. Costumes must be original, not from any film or game.
This adds to the save: give it a default and a migration, and test that an old save loads.

### 6. Tests nobody has written yet

All of these can be tested without a browser:

- **Light copies:** every entry in `assets/light/manifest.json` matches its original, and `mountains/range.webp`
  has none (it is data, not a picture).
- **Packs:** `src/ride/ride-pack.js` reads one pack and two joined packs; every sound named in the manifests can
  be found.
- **The hayride's programme:** `hayrideProgramme` and `nextScare` (`src/ui/hayride-night.js`) for a new farm, a
  half-built one and a full one; the text and prices agree with `src/content/hayride.js`.
- **Hair, cel shading and the farm's mountains:** `owner-hair`, `cel`, `farm-range`: nothing comes out as not a
  number, bones keep their length, and the same seed gives the same result.

### 7. Two checking tools that no longer fit

`tools/qa-hayride.mjs` and `tools/idle-pause-qa.mjs` still expect the old ride-along under
`PumpkinVoxel.hayride`. It is now `PumpkinVoxel.oldHayride`; `PumpkinVoxel.hayride` is the new ride. Make both
run again. Also play the new hayride cards with a pad and in TV mode, and report what is awkward.

### 8. Credits (done: your pull request #11 is waiting for the owners)

Write `docs/CREDITS.md`. Poly Haven, MakeHuman's data, Mesh2Motion, Quaternius and Kenney are all CC0. The sounds
were made with ElevenLabs; the voices are Alice, Daniel, Declan Graves, Silas and Clowny. Look through the
`tools/` folders for what each was used for.

## 4. How to hand work back

- **One branch per package:** `contractor/<topic>`, from the newest `voxel-reference`, with a draft pull request
  into `voxel-reference`. Don't push to `voxel-reference` itself.
- **Say which package you have taken** in the pull request's title, so that nobody does it twice.
- **A README** in `docs/contractor-patches/<topic>/README.md`, as before: what changed, its dependency matrix,
  what you checked and what you did not.
- **All tests pass** (1,721 of 1,721 did when this was written), then `npm run build` and `npm run smoke`. Don't
  skip or loosen a test to get there.
- **Size:** the game is 88.8 MB in one file and has to stay under 90. Claude needs most of the rest. Keep new art
  for a package under 300 KB and say what it added.
- Don't commit `dist/`. The art rules in `AGENTS.md` still hold: original characters only, and nobody's name on a
  gravestone.

## 5. Not checked

- Nothing here has run on a real graphics card or a phone. Everything was tested with software drawing.
- Pad and TV mode have not been tried with the new hayride cards.
- The three unwired village builders have been looked at on their own, not in the village.
