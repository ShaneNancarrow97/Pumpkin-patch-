import { createCues } from "../ride/ride-cues.js";
import { createRidePlayer } from "../ride/ride-player.js";
import { CHAPTERS, EVERYTHING, billKey, programme } from "./hollow-bill.js";
import { SCENES } from "./hollow-scenes.js";
import { createHollowStage } from "./hollow-stage.js";
import { walker } from "./hollow-walk.js";

// The Hollow House, for the hayride's player and the hayride's cards
// (ride/ride-player.js, ride/ride-house.js): what its stage is, how you go
// through it, what is to be heard in it, and what the cards say.
const EARS = ["night", "drip", "breath-calm", "breath-tense", "breath-panic", "heart", "gasp", "yelp", "scream", "whimper", "relief", "gulp", "owl", "crows", "gust", "tree", "twig", "creak", "board", "brush", "slap", "click", "buzz", "ringing", "hit", "boom", "stab", "thud", "grab", "husk"].flatMap((n) => [n, `${n}-f`, `${n}-m`]);
// What doors and floors and the house itself do anywhere.
const HOUSE = ["room", "groan", "tap", "latch", "knob", "pound", "door-creak", "door-shut", "door-slam", "step-boards", "step-carpet", "step-tiles", "step-stone", "step-water"];
export const HOLLOW = Object.freeze({
  first: "porch", chapters: CHAPTERS, everything: EVERYTHING, key: billKey, scenes: SCENES, also: {}, seat: 0, near: 3, over: 1.6, indoors: true,
  // a room is to be heard until its door has shut behind you, and the next one from then on: so its sounds are kept for as long
  hears: -2.6,
  always: [...EARS, ...HOUSE], stage: (o) => createHollowStage({ ...o, SCENES, createCues }), drive: (s) => walker(s.walk),
});
export const createHollowPlayer = (o) => createRidePlayer({ ...o, show: HOLLOW });

// What the cards say of it.
export const HOUSE_WORDS = Object.freeze({
  label: "The Hollow House", over: "", title: ["The Hollow", "House"], lead: "You own the place. You have a torch, and a friend with a lantern. Nobody hired a butler.", note: "Loud noises, sudden frights and flickering light. Best in the dark, with headphones on.", home: "Leave the house", end: "We look forward to your next visit.", gentleEnd: "Everybody out, and nobody else.",
  as: "Going in as", go: "Go in", fresh: "From the front steps", choose: "Choose a room", hold: "Stand still", waits: "The house waits.", on: "Go on", done: "Out again", again: "Go in again", where: "Where would you like to come in?", view: "The view through your own eyes", halt: "Stop here", sorry: "The door is stuck", stuck: "Something is in the way.", other: "Take the old way round", need: "This browser can't draw the house.",
  asks: { tap: { pad: "Press A to hit the torch", touch: "Tap to hit the torch", mouse: "Click to hit the torch" } },
  hints: { pad: "Right stick to look round. Start stops.", touch: "Drag to look round. Turn your phone on its side for the widest view.", mouse: "Move the mouse to look round. Esc stops." },
});
const MAKING = { porch: "Lighting the front steps", foyer: "Winding the hall clock", "passage-1": "Hanging the pictures straight", servants: "Knocking on the walls", cellar: "Letting the water in", "passage-2": "Hanging them again", parlour: "Laying the table for six", "landing-1": "Counting the stairs", bedroom: "Turning down the bed", "landing-2": "Locking the end room", bathroom: "Running a bath", "passage-3": "Turning them round", laboratory: "Charging the jars", "passage-4": "Putting out the coat stand", "passage-5": "Oiling the hinges", crypt: "Airing the velvet", garden: "Unlocking the way out", players: "Everybody to their places" };
export const HOUSE_TOUR = Object.freeze({ first: "porch", everything: EVERYTHING, programme, making: MAKING, words: HOUSE_WORDS, titles: false, getOn: ({ title }) => `Begin at ${title.replace(/^The /, "the ")}` });
