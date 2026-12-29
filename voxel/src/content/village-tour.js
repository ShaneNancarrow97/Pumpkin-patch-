// The grand tour: one low, slowly gliding shot to a stop. World units, [x east, height, z north]: the camera glides
// from `at` to `to`, looking at `look` (and on to `lookTo`), while the title rises and the narrator reads it.
// `first`: shown on your first arrival. The districts whose gates are still shut wait for the full tour (Map, Take the
// tour), and `district` is the one a stop shows as its own gate opens.
export const TOUR = Object.freeze([
  { at: [87, 15, -54], to: [87, 9, -40], look: [87, 7, 20], lookTo: [87, 6, 24], first: true, title: "Mothlight Village", sub: "Over the hill from your farm" },
  { at: [110, 6.5, 14.6], to: [104.6, 5.4, 13.4], look: [88, 6, 34], lookTo: [88, 7, 34], first: true, title: "Hollow Green", sub: "The square, the well and the noticeboard" },
  { at: [62, 5.4, 29], to: [56, 4.4, 31], look: [35, 4, 37], first: true, title: "Elowen's library", sub: "A conservatory, one day" },
  { at: [112, 5.4, 29], to: [118, 4.4, 31], look: [141, 4, 37], first: true, title: "Rowan's workshop", sub: "More plans than walls" },
  { at: [60, 5.5, -22], to: [52, 4.6, -19], look: [22, 2, -7], lookTo: [18, 2, -7], first: true, title: "The woodland clearings", sub: "Fallen timber and flax, a little off the main path" },
  { at: [114, 5.5, -22], to: [122, 4.6, -19], look: [152, 2, -7], lookTo: [156, 2, -7], first: true, title: "Moonflowers and old stone", sub: "Four clearings to explore, with your axe and pickaxe" },
  { at: [204, 6.5, 68], to: [200, 5.4, 66], look: [187, 7, 44], title: "The Velvet Bat", sub: "A tavern for bats and night folk · Vesper keeps the door" },
  { at: [203, 10.5, 50], to: [208, 9.4, 50.3], look: [250, 10, 70], lookTo: [250, 10, 73], district: "moor", title: "Carnival Moor", sub: "Corvus's tents and the Baron's manor · level 12" },
  { at: [103, 9.4, 224], to: [107, 7.8, 226.6], look: [127.5, 11, 246], district: "marsh", title: "Mirror Marsh", sub: "Where the observatory waits · level 15" },
  { at: [96, 9, 122], to: [94, 8, 127], look: [87, 13, 164], lookTo: [87, 14, 166], district: "quarry", title: "Lantern Quarry", sub: "Beyond the broken bridge · opens at level 9" },
  { at: [-33.5, 8.4, 120], to: [-35, 7, 126], look: [-46, 6, 158], district: "copse", title: "Moonroot Copse", sub: "Mabel and Tansy, behind the brambles · level 6" },
  { at: [87, 20, 40], to: [87, 30, 48], look: [87, 30, 200], lookTo: [87, 46, 300], first: true, title: "…and beyond", sub: "" },
  { at: [87, 5, -36], to: [87, 3.6, -26], look: [87, 6, 20], lookTo: [87, 6.4, 24], first: true, title: "Welcome to Mothlight", sub: "" },
].map((p) => Object.freeze(Object.fromEntries(Object.entries(p).map(([k, v]) => [k, Array.isArray(v) ? Object.freeze(v) : v])))));
export const FIRST_TOUR = Object.freeze(TOUR.filter((stop) => stop.first));

// The same visible words identify the packaged narration.
export const tourVoiceText = stop => [stop.title, stop.sub].filter(Boolean).join(". ");
