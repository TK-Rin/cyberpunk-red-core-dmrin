/**
 * DM Rin: world settings, one switch per QOL feature (Configure Settings > System).
 */
import { SCOPE } from "./util.js";

const FEATURES = {
  medical: ["DM Rin: Stabilize and Rest buttons", "Adds STABILIZE and REST to character and mook sheets (Core Rulebook p.223)."],
  ip: ["DM Rin: Spend IP to raise skills", "Adds a raise button to skills and Role Ability ranks that spends Improvement Points (Core Rulebook p.412), and a MULTICLASS button on the Role tab (p.144)."],
  blast: ["DM Rin: Blast areas", "Adds a BLAST button to grenade and rocket damage cards: marks the 10 x 10 m area and selects every token in it (Core Rulebook p.174)."],
  cover: ["DM Rin: Cover with HP", "Regions can be marked as cover with HP by material, and damage cards get a COVER button (Core Rulebook p.183)."],
  upkeep: ["DM Rin: Monthly upkeep", "Adds a MONTHLY UPKEEP button to the Actors sidebar for the GM: charges housing, lifestyle and Trauma Team (player characters ticked by default) (Core Rulebook p.378)."],
  hazards: ["DM Rin: Hazards", "Adds a HAZARDS button to the Actors sidebar for the GM: fire, radiation, drowning, poison, exposure, electrocution and falling on the selected tokens (Core Rulebook p.180-182)."],
  nightMarket: ["DM Rin: Night Market generator", "Adds a NIGHT MARKET button to the Actors sidebar for the GM: rolls the kinds of goods and fills a new shop from the compendiums (Core Rulebook p.338)."],
  roles: ["DM Rin: Role Ability helpers", "Adds MAKER (Tech: upgrade, fabricate, invent) and PHARMA (Medtech: synthesize and give Pharmaceuticals) to the Role tab (Core Rulebook p.148-150)."],
};

export default function registerRinSettings() {
  Hooks.once("init", () => {
    for (const [key, [name, hint]] of Object.entries(FEATURES)) {
      game.settings.register(SCOPE(), `dmrin.${key}`, {
        name,
        hint,
        scope: "world",
        config: true,
        type: Boolean,
        default: true,
        requiresReload: true,
      });
    }
  });
}
