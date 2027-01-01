# Pumpkin Patch: read this first

**The game being worked on is in [`voxel/`](voxel/), on the branch `voxel-reference`.** `main` holds the recovered
original game and has no `voxel/` folder. So name the branch whenever you fetch a file (`ref=voxel-reference`), or
you get "not found".

1. [`voxel/docs/handovers/77-what-codex-can-take-next.md`](voxel/docs/handovers/77-what-codex-can-take-next.md):
   what has landed, which files Claude is working in, and the packages that are free to take.
2. [`voxel/AGENTS.md`](voxel/AGENTS.md): commands, code map, conventions and known traps.

## In short

- **Start from the newest `voxel-reference`.** Older `contractor/*` branches hold older versions.
  `contractor/hollow-hayride`, for one, has the hayride and the Hollow House as they were in October, before both
  were rebuilt.
- **One package, one branch:** `contractor/<topic>`, with a draft pull request into `voxel-reference` and the
  package's number in its title. Don't push to `voxel-reference` itself.
- **Before handing back,** in `voxel/`: `npm ci`, `npm test`, `npm run build`, `npm run smoke`. Don't skip or loosen
  a test to get there.

| Looking for | It's in |
| --- | --- |
| The haunted hayride, a first-person ride | `voxel/src/ride/`, opened by `voxel/src/ui/hayride-night.js` |
| The Hollow House, being rebuilt the same way; not in the game yet | `voxel/src/hollow/` (its own page: `node build.mjs --hollow`) |
| **The figures of the haunted house and the hayride** (butler, clown, creature, …) | packed in `voxel/assets/hayride/*-models.pack`; see "Looking at the haunted house's figures" below. `voxel/assets/owners/` holds only the **village's** Shane and Natalie |
| What both cost, when they run, how they are saved | `voxel/src/rules/hayride.js`, `voxel/src/rules/hollow-house.js`, `saveData` in `voxel/src/model.js` |
| The older versions of both, still there as the fallback | `voxel/src/hayride-*.js`, `voxel/src/maze-*.js` |

## If the repository is too big for your workspace

It is 3.6 GB with its history. This gets a copy of about 535 MB that can build and test the game:

```sh
git clone --depth 1 --single-branch --branch voxel-reference --filter=blob:none --sparse https://github.com/ShaneNancarrow97/Pumpkin-patch-.git
cd Pumpkin-patch-
git sparse-checkout set --no-cone '/*' '!/assets/' '!/docs/' '!/android/' '!/voxel/docs/' '/voxel/docs/handovers/' '/voxel/docs/plans/life-play/walk-art/walk-metrics.json' '!/voxel/art-source/' '!/voxel/android/'
cd voxel && npm ci && npm test
```

Fetch the other folders when you need them (`git sparse-checkout add`).

## Looking at the haunted house's figures

They are not loose files: shapes and pictures are packed together, so a search for `.glb` or `.blend` finds nothing.
This takes them out as `.glb` files with their skeletons and colours. It needs only Node, after `npm ci`. From `voxel/`:

```sh
node tools/models/unpack.mjs                      # lists every model
node tools/models/unpack.mjs /tmp/models house    # bather, butler, caller, clown, lodger, neighbour, patient and the furniture
node tools/models/unpack.mjs /tmp/models mate-f mate-m bride   # by name; "ride" and "all" work too
```

With Blender (below), a picture of them side by side:

```sh
"$HOME/blender/bin/python" tools/models/sheet.py /tmp/models/sheet.png /tmp/models/butler.glb /tmp/models/clown.glb /tmp/models/patient.glb
```

It should look like [`voxel/docs/handovers/77-house-figures.jpg`](voxel/docs/handovers/77-house-figures.jpg): butler,
neighbour (only their upper half is ever seen), lodger, clown, caller, patient, bather (the bathroom's ghost, from
the front: her face is under the hair). `mate-m` and `mate-f` are your companion
in the house. The `.glb` files are copies to look at and learn from; the game reads the packs, which are Claude's.
To see the figures move, build the house's page: `node build.mjs --hollow`, then open `dist/hollow-house.html`.

## Making 3D models: Blender, without a window

Blender comes as a Python library, `bpy`, and the models here are made with it by scripts. It needs Python 3.11 and
about 1.1 GB. Install it in the environment's setup script, where there is internet:

```sh
python3.11 -m venv "$HOME/blender"
"$HOME/blender/bin/pip" install bpy==5.0.1 numpy==1.26.4 scipy pillow scikit-image trimesh xatlas fast-simplification
```

To see that it works, from `voxel/`. This example is the **village's** Shane, not a haunted house figure. It should give you the very file that the game has:

```sh
mkdir -p /tmp/out && "$HOME/blender/bin/python" tools/owners/export.py shane /tmp/out
cmp /tmp/out/shane.bin assets/owners/shane.bin && echo identical
```

- **Learn from** `tools/owners/retopo.py` (a rough sculpt becomes a clean mesh), `tools/hayride/bake.py` (thins a model
  and bakes its detail into textures) and `tools/owners/export.py` (packs a character for the game).
- **Don't edit `tools/hayride/`:** Claude is working there. Its figures also need MakeHuman and Poly Haven files that
  are not in the repository.
- **For a new model,** write a script in `tools/<topic>/` that starts with
  `bpy.ops.wm.read_factory_settings(use_empty=True)`. Render a preview with Cycles on the CPU and look at it before
  you hand it over. Original or CC0 material only.
