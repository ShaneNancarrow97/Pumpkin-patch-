import { PORCH, GARDEN } from "./hollow-front.js";
import { FOYER } from "./hollow-foyer.js";
import { PASSAGE_1 } from "./hollow-passage.js";
import { PASSAGE_2 } from "./hollow-portrait.js";
import { CELLAR_SCENE } from "./hollow-cellar.js";
import { GAP } from "./hollow-gap.js";
import { PARLOUR } from "./hollow-parlour.js";
import { TORCH } from "./hollow-torch.js";
import { CHASE } from "./hollow-chase.js";
import { CRYPT } from "./hollow-crypt.js";
import { STAIRS, BEDROOM, LANDING } from "./hollow-window.js";
import { BATHROOM_SCENE } from "./hollow-bather.js";
import { PASSAGE_3 } from "./hollow-turn.js";
import { LABORATORY } from "./hollow-laboratory.js";

// What happens where: a scene for each place in the house (hollow-plan.js), run
// by the same prompt corner as the hayride's (ride/ride-cues.js), with what the
// house adds to it (hollow-company.js). `from` and `to` are metres past the
// threshold.
export const SCENES = { porch: PORCH, foyer: FOYER, "passage-1": PASSAGE_1, servants: GAP, cellar: CELLAR_SCENE, "passage-2": PASSAGE_2, parlour: PARLOUR, "landing-1": STAIRS, bedroom: BEDROOM, "landing-2": LANDING, bathroom: BATHROOM_SCENE, "passage-3": PASSAGE_3, laboratory: LABORATORY, "passage-4": TORCH, "passage-5": CHASE, crypt: CRYPT, garden: GARDEN };
