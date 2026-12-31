// The woodland attraction's economy and timing; its measured site lives elsewhere.
// rideAlongSeconds: the owner's ride-along runs the whole woodland route at a
// walking pace. Paying guests' circuits stay circuitSeconds, so their visits and
// the farm's economy are unchanged.
export const HAYRIDE_PROPERTY = Object.freeze({ name: "The Hollow Hayride", rideAlongSeconds: 150, level: 11, price: 7500, approachSeconds: 12, returnSeconds: 10, queuePatience: 220, maxWait: 15, departureSeconds: 3, arrivalSeconds: 3, unloadSeconds: 6, routeVersion: 1 });
// The hayride's own guests: a party up the lane every `seconds`, sooner with a
// scarier ride and a second tractor, while the queue has room. They come on
// top of the farm's own visitors, and shop at the stall after their ride.
export const HAYRIDE_GUESTS = Object.freeze({ seconds: 45, quickest: 14, sizes: Object.freeze([2, 3, 4]) });
export const HAYRIDE_TIERS = [
  { level: 1, name: "The first fearful circuit", patchLevel: 11, cost: 0, seats: 4, queueCapacity: 8, minTicket: 4, maxTicket: 12, circuitSeconds: 90, boardingSeconds: 1.5, scare: 20 },
  { level: 2, name: "Lantern convoy", patchLevel: 13, cost: 6500, seats: 6, queueCapacity: 12, minTicket: 4, maxTicket: 16, circuitSeconds: 90, boardingSeconds: 1.25, scare: 28 },
  { level: 3, name: "Midnight procession", patchLevel: 16, cost: 14000, seats: 8, queueCapacity: 16, minTicket: 4, maxTicket: 20, circuitSeconds: 90, boardingSeconds: 1, scare: 36 },
];
// Every landmark exists in the basic circuit; these purchases strengthen its show.
export const HAYRIDE_SCARES = [
  { id: "turning-scarecrows", name: "Watching scarecrows", tier: 1, cost: 900, scare: 12, text: "Straw heads turn to follow the wagon. One of the posts is empty." },
  { id: "spider-drop", name: "The spider descent", tier: 1, cost: 1400, scare: 14, text: "Something lives in the shaft above the tunnel. The silk holds the wagon under it, and it comes down." },
  { id: "hollow-man", name: "The Hollow Man", tier: 1, cost: 3600, scare: 20, text: "On the way home the tractor dies and the lamps go out. Something is on the wagon already, and it isn't in front of you." },
  { id: "bride-procession", name: "The bride's procession", tier: 2, cost: 2200, scare: 17, text: "The bride only moves while the light is out. The light keeps going out." },
  { id: "spectral-burst", name: "Spectral pursuit", tier: 2, cost: 3200, scare: 18, text: "The picture house by the lane shows the wagon you are sitting on, and who is standing behind it." },
  { id: "bus-breakout", name: "Prison bus breakout", tier: 3, cost: 4500, scare: 20, text: "The prison bus is not empty. They get out at the back, then at the sides." },
  { id: "grannys-last-light", name: "Granny’s last light", tier: 1, cost: 0, scare: 10, requiresVillage: "granny-invited", text: "Earned in Mothlight: Granny waits at her window with the lamp. When it goes out, she is nearer." },
];
export const HAYRIDE_SCARE_BY_ID = Object.fromEntries(HAYRIDE_SCARES.map(p => [p.id, p]));
// Extra vehicles run their own paid circuit; quicker loading never skips it.
export const HAYRIDE_OPERATIONS = Object.freeze([
  Object.freeze({ id: "fleet", name: "A second tractor", level: 15, tier: 2, costs: Object.freeze([12000]), text: "A second tractor and hay wagon use their own bay while the first is in the woods." }),
  Object.freeze({ id: "dispatch", name: "Station crew", level: 11, tier: 1, costs: Object.freeze([1800, 4200]), text: "Two paid crew tiers cut boarding time and the wait before a part-filled wagon leaves." }),
]);
export const HAYRIDE_ROUTE_UPGRADES = Object.freeze([
  Object.freeze({ level: 1, name: "The forgotten graveyard", patchLevel: 14, tier: 2, cost: 8500, seconds: 20, scare: 8, text: "A longer way home, by the old graveyard. One of the graves has been dug for somebody on the wagon." }),
  Object.freeze({ level: 2, name: "The crooked thicket", patchLevel: 18, tier: 3, cost: 16000, seconds: 20, scare: 12, text: "The longest way home, through the thicket: the lane where something drags you off the wagon, and the man with the saw." }),
]);
