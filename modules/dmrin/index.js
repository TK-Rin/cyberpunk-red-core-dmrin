/**
 * DM Rin Night City Edition: entry point for DM Rin's QOL features (rules from the Core Rulebook).
 * Each feature has an on/off switch in Configure Settings.
 */
import registerRinSettings from "./settings.js";
import registerMedical from "./medical.js";
import registerIp from "./ip.js";
import registerBlast from "./blast.js";
import registerCover from "./cover.js";
import registerUpkeep from "./upkeep.js";
import registerHazards from "./hazards.js";
import registerNightMarket from "./nightmarket.js";
import registerRoles from "./roles.js";
import { registerRelay, loadStyle } from "./util.js";

export default function registerDmRin() {
  registerRinSettings();
  registerRelay();
  loadStyle("dmrin.css");
  registerMedical();
  registerIp();
  registerBlast();
  registerCover();
  registerUpkeep();
  registerHazards();
  registerNightMarket();
  registerRoles();
}
