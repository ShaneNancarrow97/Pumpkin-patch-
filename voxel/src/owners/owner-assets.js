// The owners' models, their pictures and their moves (tools/owners/ makes them), handed over as soon as the page runs.
// Only the two pages import this; everything else asks owner-actor.js, so tests need no pictures.
import moves from "../../assets/owners/moves.bin";
import shane from "../../assets/owners/shane.bin";
import shaneNear from "../../assets/owners/shane.webp";
import shaneFar from "../../assets/owners/shane-far.webp";
import natalie from "../../assets/owners/natalie.bin";
import natalieNear from "../../assets/owners/natalie.webp";
import natalieFar from "../../assets/owners/natalie-far.webp";
import { loadOwners } from "./owner-actor.js";

export const ownersLoaded = loadOwners({ moves, shane: { model: shane, near: shaneNear, far: shaneFar }, natalie: { model: natalie, near: natalieNear, far: natalieFar } });
