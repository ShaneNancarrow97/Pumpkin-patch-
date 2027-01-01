// The mountains' two files (tools/mountains/export.py makes them), handed over as soon as the page runs. Only the two pages
// import this; the village asks village-mountains.js, so tests need no pictures.
import range from "../assets/mountains/range.bin";
import paint from "../assets/mountains/range.webp";
import { loadRange } from "./village-mountains.js";

export const mountainsLoaded = loadRange(range, paint);
