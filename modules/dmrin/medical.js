/**
 * DM Rin: Stabilization and natural healing (Core Rulebook p.223-224).
 *  - STABILIZE (sheet header): a healer rolls TECH + First Aid or Paramedic + 1d10 and must beat
 *    the DV of the patient's Wound State (Lightly 10, Seriously 13, Mortally 15).
 *    Mortally Wounded patients go to 1 HP, fall Unconscious and their Death Save Penalty resets.
 *  - REST (sheet header): a stabilized character heals BODY HP per full day of rest, up to max HP.
 *  - Losing HP again clears "stabilized" (new wounds need stabilizing again).
 */
import * as CPRRolls from "../rolls/cpr-rolls.js";
import CPRChat from "../chat/cpr-chat.js";
import { SCOPE, FLAG, esc, rinSetting, DialogV2, formObject, postCard, asGM, onRelay } from "./util.js";
import { antibioticBonus } from "./roles.js";

const DV = { lightlyWounded: 10, seriouslyWounded: 13, mortallyWounded: 15 };
const WOUND_LABEL = {
  notWounded: "Not Wounded",
  lightlyWounded: "Lightly Wounded",
  seriouslyWounded: "Seriously Wounded",
  mortallyWounded: "Mortally Wounded",
};
const HEAL_SKILLS = ["First Aid", "Paramedic"];
const isStabilized = (actor) => !!actor.getFlag(SCOPE(), `${FLAG}.stabilized`);

/**
 * Wound State from HP (Core p.220). Computed here because the system's derived
 * currentWoundState isn't prepared for users who only observe the actor.
 */
function woundState(actor) {
  const { value, max } = actor.system.derivedStats.hp;
  if (value < 1) return "mortallyWounded";
  if (value < Math.ceil(max / 2)) return "seriouslyWounded";
  if (value < max) return "lightlyWounded";
  return "notWounded";
}

/** Actors this user can roll for that have a healing skill (patient first). */
function healerChoices(patient) {
  const owned = game.actors.filter(
    (a) => ["character", "mook"].includes(a.type) && a.isOwner && a.itemTypes?.skill?.some((s) => HEAL_SKILLS.includes(s.name))
  );
  const list = [patient, ...owned.filter((a) => a.id !== patient.id)];
  return list.filter((a) => a.isOwner);
}

function skillBase(actor, skill) {
  return Number(skill.system.level || 0) + Number(actor.getStat(skill.system.stat) || 0);
}

async function stabilize(patient, event) {
  const state = woundState(patient);
  const dv = DV[state];
  if (!dv) {
    ui.notifications.info(`${patient.name} is not wounded.`);
    return;
  }
  const healers = healerChoices(patient);
  if (!healers.length) {
    ui.notifications.warn("You don't own a character with First Aid or Paramedic.");
    return;
  }
  const options = [];
  for (const h of healers) {
    for (const name of HEAL_SKILLS) {
      const skill = h.itemTypes.skill.find((s) => s.name === name);
      if (skill) options.push({ value: `${h.id}|${skill.id}`, label: `${h.name}: ${name} (base ${skillBase(h, skill)})`, base: skillBase(h, skill) });
    }
  }
  options.sort((a, b) => b.base - a.base);
  const content = `<p><b>${esc(patient.name)}</b> is <b>${WOUND_LABEL[state]}</b>: Stabilize DV <b>${dv}</b> (TECH + First Aid or Paramedic + 1d10, must beat the DV).</p>
    <div class="form-group"><label>Healer and skill</label><select name="pick">${options.map((o) => `<option value="${o.value}">${esc(o.label)}</option>`).join("")}</select></div>`;
  const pick = await DialogV2().wait({
    window: { title: `Stabilize ${patient.name}` },
    content,
    buttons: [
      { action: "roll", label: "Roll", default: true, callback: (e, b) => formObject(b).pick },
      { action: "cancel", label: "Cancel" },
    ],
    rejectClose: false,
  });
  if (!pick || pick === "cancel") return;
  const [healerId, skillId] = pick.split("|");
  const healer = game.actors.get(healerId);
  const skill = healer?.items.get(skillId);
  if (!skill) return;

  let cprRoll = skill.createRoll(CPRRolls.rollTypes.SKILL, healer);
  const keepRolling = await cprRoll.handleRollDialog(event, healer, skill);
  if (!keepRolling) return;
  await cprRoll.roll();
  cprRoll.entityData = { actor: healer.id, token: null, tokens: [] };
  await CPRChat.RenderRollCard(cprRoll);

  const success = cprRoll.resultTotal > dv;
  const result = await asGM("stabilize", { patientUuid: patient.uuid, success, total: cprRoll.resultTotal, dv, healer: healer.name });
  if (result === null && !patient.isOwner) ui.notifications.info("Sent to the GM to apply.");
}

/** GM side: apply a stabilization result. */
async function applyStabilize({ patientUuid, success, total, dv, healer }) {
  const patient = await fromUuid(patientUuid);
  if (!patient) return;
  const state = woundState(patient);
  let body;
  if (!success) {
    body = `<p>${esc(healer)} rolled <b>${total}</b> vs DV ${dv}: <b>failed</b>. ${esc(patient.name)} is still ${WOUND_LABEL[state]}.</p>`;
  } else if (state === "mortallyWounded") {
    await patient.update({
      "system.derivedStats.hp.value": 1,
      "system.derivedStats.deathSave.penalty": 0,
      [`flags.${SCOPE()}.${FLAG}.stabilized`]: true,
    });
    if (CONFIG.statusEffects.some((s) => s.id === "unconscious")) {
      await patient.toggleStatusEffect("unconscious", { active: true });
    }
    body = `<p>${esc(healer)} rolled <b>${total}</b> vs DV ${dv}: <b>stabilized</b>.</p>
      <p>${esc(patient.name)} is back to <b>1 HP</b> and <b>Unconscious</b> for one minute. Death Save Penalty reset to its base.</p>`;
  } else {
    await patient.setFlag(SCOPE(), `${FLAG}.stabilized`, true);
    body = `<p>${esc(healer)} rolled <b>${total}</b> vs DV ${dv}: <b>stabilized</b>.</p>
      <p>${esc(patient.name)} now heals <b>${patient.system.stats.body.value} HP</b> (BODY) per full day of rest. Use REST on the sheet.</p>`;
  }
  postCard(`Stabilize: ${patient.name}`, body);
}

async function rest(actor) {
  const { hp } = actor.system.derivedStats;
  if (hp.value >= hp.max) {
    ui.notifications.info(`${actor.name} is at full HP.`);
    return;
  }
  if (!isStabilized(actor)) {
    ui.notifications.warn(`${actor.name} must be stabilized before natural healing starts (STABILIZE).`);
    return;
  }
  const body = Number(actor.system.stats.body.value || 0);
  const days = await DialogV2().wait({
    window: { title: `Rest: ${actor.name}` },
    content: `<p>Heals <b>${body} HP</b> (BODY) per full day of rest with only light activity. Pushing it heals nothing and reopens the wounds.</p>
      <div class="form-group"><label>Full days of rest</label><input type="number" name="days" value="1" min="1" max="60"/></div>`,
    buttons: [
      { action: "rest", label: "Rest", default: true, callback: (e, b) => Number(formObject(b).days) || 0 },
      { action: "pushed", label: "Pushed it (reopen)", callback: () => -1 },
      { action: "cancel", label: "Cancel" },
    ],
    rejectClose: false,
  });
  if (!days || days === "cancel") return;
  // Players resting someone they don't own (a friend, an NPC) go through the GM.
  if (actor.isOwner) await applyRest({ actorUuid: actor.uuid, days });
  else if ((await asGM("rest", { actorUuid: actor.uuid, days })) === null) ui.notifications.info("Sent to the GM to apply.");
}

/** Apply a REST result (here if owner, or on the GM's client). days -1 = pushed it. */
async function applyRest({ actorUuid, days }) {
  const actor = await fromUuid(actorUuid);
  if (!actor) return;
  const { hp } = actor.system.derivedStats;
  const body = Number(actor.system.stats.body.value || 0);
  if (days === -1) {
    await actor.setFlag(SCOPE(), `${FLAG}.stabilized`, false);
    postCard(`Rest: ${actor.name}`, `<p>${esc(actor.name)} pushed it: no healing, the wounds reopen. Needs stabilizing again.</p>`);
    return;
  }
  if (!isStabilized(actor)) return;
  const extra = antibioticBonus(actor, days);
  const healed = Math.min(hp.max - hp.value, body * days + extra);
  const next = hp.value + healed;
  const update = { "system.derivedStats.hp.value": next };
  if (next >= hp.max) update[`flags.${SCOPE()}.${FLAG}.stabilized`] = false;
  await actor.update(update, { dmrinHeal: true });
  postCard(
    `Rest: ${actor.name}`,
    `<p>${days} day(s) of rest${extra ? ` (Antibiotic +${extra})` : ""}: +<b>${healed} HP</b> (${hp.value} → ${next} / ${hp.max}).${next >= hp.max ? " Fully healed." : ""}</p>`
  );
}

export default function registerMedical() {
  onRelay("stabilize", applyStabilize);
  onRelay("rest", applyRest);

  Hooks.on("getActorSheetHeaderButtons", (sheet, buttons) => {
    if (!rinSetting("medical")) return;
    const { actor } = sheet;
    if (!actor || !["character", "mook"].includes(actor.type)) return;
    buttons.unshift(
      { label: "Rest", class: "dmrin-rest", icon: "fas fa-bed", onclick: () => rest(actor) },
      { label: "Stabilize", class: "dmrin-stabilize", icon: "fas fa-kit-medical", onclick: (ev) => stabilize(actor, ev) }
    );
  });

  // Show the state on the header button: "Stabilized" (green) while natural healing is running.
  Hooks.on("renderActorSheet", (sheet, html) => {
    if (!rinSetting("medical")) return;
    const root = (html?.[0] ?? html)?.closest?.(".app") ?? sheet.element?.[0];
    const btn = root?.querySelector(".window-header .dmrin-stabilize");
    if (!btn) return;
    const on = isStabilized(sheet.actor);
    btn.classList.toggle("dmrin-is-stable", on);
    btn.dataset.tooltip = on ? "Stabilized: heals BODY HP per day of REST. New damage cancels it." : "Not stabilized";
    btn.innerHTML = `<i class="fas ${on ? "fa-heart-pulse" : "fa-kit-medical"}"></i>${on ? "Stabilized" : "Stabilize"}`;
  });

  // New HP loss means new wounds: stabilization has to be done again.
  Hooks.on("preUpdateActor", (actor, changes, options) => {
    if (options.dmrinHeal) return;
    const next = foundry.utils.getProperty(changes, "system.derivedStats.hp.value");
    if (next === undefined || !isStabilized(actor)) return;
    if (next < actor.system.derivedStats.hp.value) {
      foundry.utils.setProperty(changes, `flags.${SCOPE()}.${FLAG}.stabilized`, false);
    }
  });
}
