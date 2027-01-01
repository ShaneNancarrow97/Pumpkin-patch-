// What the ride is made of: its models, its pictures and its sounds. Only a
// page that has the ride in it asks for this file, for it is most of the page
// (build.mjs stands the packs behind the script, and nothing reads them until
// somebody walks up to the wagon).
import models from "../../assets/hayride/ride-models.pack";
import pictures from "../../assets/hayride/ride-pictures.pack";
import sounds from "../../assets/hayride/ride-sounds.pack";
import { openPack } from "./ride-pack.js";

export async function openRide() { const [m, p, s] = await Promise.all([models, pictures, sounds].map(openPack)); return { models: m, pictures: p, sounds: s }; }
