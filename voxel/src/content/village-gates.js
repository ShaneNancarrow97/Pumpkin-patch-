// The gates between the Green and the districts, on the design grid as first drawn. `into` is the way they lead (x
// east, z north), `sign` what stands over each. village-gates.js builds them; village-navigation.js walks round the piers.
const gate = (id, x, z, into, sign, lamp, more = {}) => Object.freeze({ id, x, z, into: Object.freeze(into), sign, lamp, arch: true, drop: 0, ...more });
export const VILLAGE_GATES = Object.freeze([
  gate("copse", 0, 52, [0, 1], "leaf", 0xd8e08a),
  gate("quarry", 58, 62, [0, 1], "crystal", 0xe7bc7f),
  gate("moor", 124, 34, [1, 0], "star", 0xffc06a, { arch: false, drop: 1.4 }), // The Carnival's own arch stands behind it.
  gate("marsh", 58, 106, [0, 1], "moon", 0xbfe0e8),
  gate("acre", -40, 82, [-1, 0], "pumpkin", 0xffb05a),
]);
export const GATE_PIER = Object.freeze({ out: 2.95, r: .55 });
