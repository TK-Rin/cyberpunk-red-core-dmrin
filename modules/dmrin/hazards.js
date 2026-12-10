/**
 * DM Rin: "Other ways to get hurt" (Core Rulebook p.180-182) for the GM.
 * A HAZARDS button in the Actors sidebar applies one hazard to every selected token, through the
 * system's own damage code (wound states, death saves, chat cards):
 *  - Direct to HP, armor ignored and not ablated: fire (2/4/6), high radiation (as Mild or Deadly fire),
 *    drowning (BODY), poison (1d6/2d6/3d6 after a failed Resist Torture/Drugs), exposure (1d6 per day).
 *  - Soaked by armor and ablated as normal: electrocution (6d6), falling (2d6 per full 10 m).
 * Each target rolls its own damage.
 */
import { esc, rinSetting, DialogV2, formObject, postCard } from "./util.js";

const HAZARDS = {
  "fire-mild": { label: "On Fire: Mild (wood fire)", formula: "2", direct: true, note: "End of their Turn, until they use an Action to put it out." },
  "fire-strong": { label: "On Fire: Strong (gasoline)", formula: "4", direct: true, note: "End of their Turn, until they use an Action to put it out." },
  "fire-deadly": { label: "On Fire: Deadly (thermite)", formula: "6", direct: true, note: "End of their Turn, until they use an Action to put it out." },
  "rad-high": { label: "Radiation: hot zone", formula: "2", direct: true, note: "Every Turn in the hot zone (as Mild fire, can't be put out while there)." },
  "rad-extreme": { label: "Radiation: extremely hot (leaking reactor)", formula: "6", direct: true, note: "Every Turn in the zone (as Deadly fire)." },
  drowning: { label: "Drowning / asphyxiation", formula: "@body", direct: true, note: "Start of each Turn after holding their breath for BODY minutes." },
  "poison-mild": { label: "Poison: Mild (failed DV11)", formula: "1d6", direct: true, note: "Only targets who failed Resist Torture/Drugs." },
  "poison-strong": { label: "Poison: Strong (failed DV13)", formula: "2d6", direct: true, note: "Only targets who failed Resist Torture/Drugs." },
  "poison-deadly": { label: "Poison: Deadly (failed DV15)", formula: "3d6", direct: true, note: "Only targets who failed Resist Torture/Drugs." },
  exposure: { label: "Exposure (one day)", formula: "1d6", direct: true, note: "End of each day of exposure; no natural healing while exposed." },
  electrocution: { label: "Electrocution", formula: "6d6", direct: false, note: "Repeats at the end of each of their Turns until they move away from the source." },
  falling: { label: "Falling", formula: "fall", direct: false, note: "Then a DV15 Athletics Check or the Broken Leg Critical Injury. Two Cyberlegs: no damage up to 30 m." },
};

function selectedActors() {
  const types = ["character", "mook"];
  return canvas.tokens?.controlled.filter((t) => types.includes(t.actor?.type)).map((t) => t.actor) ?? [];
}

/** Two installed foundational Cyberlegs (Core p.181: no falling damage up to 30 m). */
function cyberlegCount(actor) {
  return actor.items.filter((i) => i.type === "cyberware" && i.system.type === "cyberLeg" && i.system.isFoundational && i.system.isInstalled).length;
}

async function rollFor(actor, hazard, meters) {
  let formula = hazard.formula;
  if (formula === "@body") formula = String(Number(actor.system.stats.body.value || 0));
  if (formula === "fall") {
    const dice = Math.floor(meters / 10) * 2;
    if (dice <= 0) return null;
    formula = `${dice}d6`;
  }
  const roll = await new Roll(formula).evaluate();
  return roll;
}

/** Apply through the system: direct damage ignores armor entirely and doesn't ablate it. */
function apply(actor, total, direct) {
  const formData = { damageReductionRole: false, damageReductionAE: false, useShield: false, brainDamageReduction: false };
  return direct
    ? actor._applyDamage(total, 0, "body", 0, "", 0, Number.MAX_SAFE_INTEGER, true, formData)
    : actor._applyDamage(total, 0, "body", 1, "", 0, 0, true, { ...formData, damageReductionRole: true, damageReductionAE: true });
}

async function runHazard() {
  const actors = selectedActors();
  if (!actors.length) {
    ui.notifications.warn("Select the tokens that are affected first.");
    return;
  }
  const opts = Object.entries(HAZARDS).map(([k, h]) => `<option value="${k}">${esc(h.label)}</option>`).join("");
  const pick = await DialogV2().wait({
    window: { title: "Hazards (Core p.180-182)" },
    content: `<p>Apply to <b>${actors.length}</b> selected: ${actors.map((a) => esc(a.name)).join(", ")}.</p>
      <div class="form-group"><label>Hazard</label><select name="key">${opts}</select></div>
      <div class="form-group"><label>Fall distance (m)</label><input type="number" name="meters" value="10" min="0" step="1"/></div>
      <p class="hint">Fire, radiation, drowning, poison and exposure go straight to HP (armor isn't ablated). Electrocution and falling are soaked by armor.</p>`,
    buttons: [
      { action: "apply", label: "Apply", default: true, callback: (e, b) => formObject(b) },
      { action: "cancel", label: "Cancel" },
    ],
    rejectClose: false,
  });
  if (!pick?.key) return;
  const hazard = HAZARDS[pick.key];
  const meters = Number(pick.meters) || 0;
  const lines = [];
  for (const actor of actors) {
    if (hazard.formula === "fall" && meters <= 30 && cyberlegCount(actor) >= 2) {
      lines.push(`${esc(actor.name)}: two Cyberlegs, no damage and no Broken Leg (falls up to 30 m)`);
      continue;
    }
    const roll = await rollFor(actor, hazard, meters);
    if (!roll) {
      lines.push(`${esc(actor.name)}: under 10 m, no damage`);
      continue;
    }
    await apply(actor, roll.total, hazard.direct);
    lines.push(`${esc(actor.name)}: <b>${roll.total}</b> (${esc(roll.formula)})`);
  }
  const what = hazard.formula === "fall" ? `${hazard.label} ${meters} m` : hazard.label;
  postCard(
    `Hazard: ${what}`,
    `<ul>${lines.map((l) => `<li>${l}</li>`).join("")}</ul><p>${hazard.direct ? "Direct to HP, armor ignored." : "Soaked by armor (ablated)."} ${esc(hazard.note)}</p>`
  );
}

export default function registerHazards() {
  Hooks.on("renderActorDirectory", (app, element) => {
    if (!rinSetting("hazards") || !game.user.isGM) return;
    const root = element?.[0] ?? element;
    if (root.querySelector(".dmrin-hazard-btn")) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "dmrin-hazard-btn";
    btn.innerHTML = '<i class="fas fa-fire"></i> Hazards';
    btn.addEventListener("click", runHazard);
    const actions = root.querySelector(".header-actions") ?? root.querySelector(".directory-header") ?? root;
    actions.append(btn);
  });
}
