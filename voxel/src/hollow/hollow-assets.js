// What the house is made of: its own models, pictures and sounds, and all that
// it borrows of the hayride's. Only a page with the house in it asks for this
// file (build.mjs stands the packs behind the script; nothing reads them until
// somebody goes in).
import models from "../../assets/hayride/ride-models.pack";
import pictures from "../../assets/hayride/ride-pictures.pack";
import sounds from "../../assets/hayride/ride-sounds.pack";
import ownModels from "../../assets/hayride/hollow-models.pack";
import ownPictures from "../../assets/hayride/hollow-pictures.pack";
import ownSounds from "../../assets/hayride/hollow-sounds.pack";
import { joined, openPack } from "../ride/ride-pack.js";

export async function openHollow() { const [m, om, p, op, s, os] = await Promise.all([models, ownModels, pictures, ownPictures, sounds, ownSounds].map(openPack)); return { models: [m, om], pictures: [p, op], sounds: joined([s, os]) }; }
