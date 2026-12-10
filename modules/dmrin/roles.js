/**
 * DM Rin: Role Ability helpers (Core Rulebook p.148-150), buttons on the Role tab.
 *  - MAKER (Tech): Upgrade / Fabricate / Invent. Picks the price category (from an item or by hand), shows the
 *    book's DV, time and materials, then rolls TECH + the item's TECH Skill + the Expertise rank + 1d10.
 *    Materials: Upgrade = same price category, Fabricate = one category lower (Super Luxury: half its price),
 *    Invent = none (the GM sets the category, Expensive or higher).
 *  - PHARMA (Medtech): synthesize a Pharmaceutical (DV13 Medical Tech Check, 200eb of materials make doses equal
 *    to the Medical Tech Skill, 1 hour), and give a dose to the targeted token: Speedheal heals BODY + WILL
 *    (not when Mortally Wounded), Stim is a 1-hour effect, Antibiotic adds 2 HP per day of REST for a week,
 *    Rapidetox and Surge are noted in chat. Doses are counted on the Medtech.
 */
import * as CPRRolls from "../rolls/cpr-rolls.js";
import CPRChat from "../chat/cpr-chat.js";
import { SCOPE, FLAG, esc, rinSetting, DialogV2, formObject, postCard, asGM, onRelay } from "./util.js";

/* ---------- price categories (p.149 table) ---------- */

const CATS = [
  { key: "cheap", label: "Cheap", price: 10, dv: 9, time: "1 hour" },
  { key: "everyday", label: "Everyday", price: 20, dv: 9, time: "1 hour" },
  { key: "costly", label: "Costly", price: 50, dv: 13, time: "6 hours" },
  { key: "premium", label: "Premium", price: 100, dv: 17, time: "1 day" },
  { key: "expensive", label: "Expensive", price: 500, dv: 21, time: "1 week" },
  { key: "veryExpensive", label: "Very Expensive", price: 1000, dv: 24, time: "2 weeks" },
  { key: "luxury", label: "Luxury", price: 5000, dv: 29, time: "1 month" },
  { key: "superLuxury", label: "Super Luxury", price: 10000, dv: 29, time: "1 month per 10,000eb" },
];
const catForPrice = (eb) => CATS.find((c) => eb <= c.price) ?? CATS.at(-1);
const TECH_SKILLS = ["Basic Tech", "Cybertech", "Weaponstech", "Electronics/Security Tech", "Land Vehicle Tech", "Sea Vehicle Tech", "Air Vehicle Tech", "Paint/Draw/Sculpt"];
const ACTIONS = {
  upgrade: { label: "Upgrade", ability: "Upgrade Expertise" },
  fabricate: { label: "Fabricate", ability: "Fabrication Expertise" },
  invent: { label: "Invent", ability: "Invention Expertise" },
};

const findRole = (actor, name) => actor.itemTypes.role.find((r) => r.name === name);
const abilityRank = (role, name) => Number(role?.system.abilities?.find((a) => a.name === name)?.rank ?? 0);

function materials(action, cat, price) {
  if (action === "invent") return "none (the GM sets the invention's Price Category, Expensive or higher)";
  if (action === "upgrade") return `${cat.label} materials (about ${cat.price}eb)`;
  if (cat.key === "superLuxury") return `half the item's price (${Math.ceil((price || cat.price) / 2)}eb)`;
  const idx = CATS.indexOf(cat);
  const lower = CATS[Math.max(0, idx - 1)];
  return cat.key === "cheap" ? "5eb (Fabricating a Cheap item, p.148)" : `${lower.label} materials (about ${lower.price}eb)`;
}

async function maker(actor, event) {
  const role = findRole(actor, "Tech");
  const skills = actor.itemTypes.skill.filter((s) => TECH_SKILLS.includes(s.name));
  const items = actor.items.filter((i) => Number(i.system?.price?.market) > 0).sort((a, b) => a.name.localeCompare(b.name));
  const res = await DialogV2().wait({
    window: { title: `Maker: ${actor.name}` },
    position: { width: 460 },
    content: `<div class="form-group"><label>Job</label><select name="action">${Object.entries(ACTIONS)
      .map(([k, a]) => `<option value="${k}">${a.label} (${a.ability} ${abilityRank(role, a.ability)})</option>`)
      .join("")}</select></div>
      <div class="form-group"><label>Item (sets the category)</label><select name="item"><option value="">(choose the category below)</option>${items
        .map((i) => `<option value="${i.id}">${esc(i.name)} (${i.system.price.market}eb)</option>`)
        .join("")}</select></div>
      <div class="form-group"><label>Price Category</label><select name="cat">${CATS.map((c) => `<option value="${c.key}">${c.label}: DV ${c.dv}, ${c.time}</option>`).join("")}</select></div>
      <div class="form-group"><label>TECH Skill used to repair it</label><select name="skill">${skills.map((s) => `<option value="${s.id}">${esc(s.name)} (${s.system.level})</option>`).join("")}</select></div>
      <p class="hint">Roll: TECH + that Skill + the Expertise rank + 1d10, must beat the DV. A failed roll is found halfway: start again, the materials aren't lost (p.148).</p>`,
    buttons: [
      { action: "roll", label: "Roll", default: true, callback: (e, b) => formObject(b) },
      { action: "cancel", label: "Cancel" },
    ],
    rejectClose: false,
  });
  if (!res?.action) return;
  const job = ACTIONS[res.action];
  const item = res.item ? actor.items.get(res.item) : null;
  const price = Number(item?.system.price?.market ?? 0);
  let cat = item ? catForPrice(price) : CATS.find((c) => c.key === res.cat);
  if (res.action === "invent" && CATS.indexOf(cat) < CATS.indexOf(CATS.find((c) => c.key === "expensive"))) {
    cat = CATS.find((c) => c.key === "expensive");
  }
  const skill = actor.items.get(res.skill);
  if (!skill) return ui.notifications.warn("The character has none of the TECH Skills.");
  const rank = abilityRank(role, job.ability);

  const cprRoll = skill.createRoll(CPRRolls.rollTypes.SKILL, actor);
  cprRoll.rollTitle = `${job.label}: ${item?.name ?? cat.label}`;
  if (rank) cprRoll.addMod([{ value: rank, source: job.ability }]);
  if (!(await cprRoll.handleRollDialog(event, actor, skill))) return;
  await cprRoll.roll();
  cprRoll.entityData = { actor: actor.id, token: null, tokens: [] };
  await CPRChat.RenderRollCard(cprRoll);
  const ok = cprRoll.resultTotal > cat.dv;
  postCard(
    `${job.label}${item ? `: ${item.name}` : ""}`,
    `<p>${cat.label} item: DV <b>${cat.dv}</b>, takes <b>${cat.time}</b>. Rolled <b>${cprRoll.resultTotal}</b>: <b>${ok ? "success" : "failed halfway, start again"}</b>.</p>
     <p>Materials: ${materials(res.action, cat, price)}${ok && res.action === "upgrade" ? ", used up by the upgrade" : ""}${ok ? "" : " (not lost on a failure)"}.</p>`,
    { speaker: ChatMessage.getSpeaker({ actor }) }
  );
}

/* ---------- Medtech Pharmaceuticals ---------- */

const PHARMA = {
  Antibiotic: "Heals 2 extra HP per day of natural healing for a week (one at a time).",
  Rapidetox: "Immediately purges a drug, poison or intoxicant.",
  Speedheal: "Heals BODY + WILL HP, not when Mortally Wounded (once per day).",
  Stim: "Ignores Seriously Wounded penalties for an hour (once per day).",
  Surge: "No sleep needed for 24 hours (once per week).",
};
const DAY = 86400;

function medTechSkill(role) {
  const direct = abilityRank(role, "Medical Tech Skill");
  return direct || abilityRank(role, "Medical Tech (Pharmaceuticals)") + abilityRank(role, "Medical Tech (Cryosystem Operation)");
}
const doses = (actor) => actor.getFlag(SCOPE(), `${FLAG}.doses`) ?? {};

async function synthesize(actor, role, event) {
  const skill = medTechSkill(role);
  const res = await DialogV2().wait({
    window: { title: "Synthesize Pharmaceutical" },
    content: `<p>DV13 Medical Tech Check (TECH + ${skill} + 1d10). Success: 200eb of materials make <b>${skill}</b> doses in 1 hour; failure wastes them (p.150).</p>
      <div class="form-group"><label>Pharmaceutical</label><select name="drug">${Object.keys(PHARMA).map((k) => `<option>${k}</option>`).join("")}</select></div>
      <div class="form-group"><label>Pay 200eb from Wealth</label><input type="checkbox" name="pay" checked/></div>`,
    buttons: [
      { action: "roll", label: "Roll", default: true, callback: (e, b) => formObject(b) },
      { action: "cancel", label: "Cancel" },
    ],
    rejectClose: false,
  });
  if (!res?.drug) return;
  if (res.pay) {
    if (Number(actor.system.wealth?.value ?? 0) < 200) return ui.notifications.warn("Not enough eb for 200eb of materials.");
    actor.deltaLedgerProperty("wealth", -200, `Materials for ${res.drug} (Pharmaceuticals)`);
  }
  const tech = Number(actor.getStat("tech") || 0);
  const cprRoll = new CPRRolls.CPRSkillRoll("TECH", tech, "Medical Tech", skill);
  if (!(await cprRoll.handleRollDialog(event, actor, null))) return;
  await cprRoll.roll();
  cprRoll.entityData = { actor: actor.id, token: null, tokens: [] };
  await CPRChat.RenderRollCard(cprRoll);
  const ok = cprRoll.resultTotal > 13;
  if (ok) {
    const d = doses(actor);
    await actor.setFlag(SCOPE(), `${FLAG}.doses`, { ...d, [res.drug]: (d[res.drug] ?? 0) + skill });
  }
  postCard(
    `Synthesize: ${res.drug}`,
    `<p>Rolled <b>${cprRoll.resultTotal}</b> vs DV 13: ${ok ? `<b>${skill} doses</b> made (now ${doses(actor)[res.drug]}).` : "<b>failed</b>, the materials are wasted."}</p>`,
    { speaker: ChatMessage.getSpeaker({ actor }) }
  );
}

// Core p.150: Speedheal and Stim once per day, Surge once per week, one Antibiotic at a time.
const DOSE_COOLDOWN = { Speedheal: 1, Stim: 1, Surge: 7 };

/** Why the target can't benefit from this dose right now, or null. */
function doseBlocked(target, drug) {
  const now = game.time.worldTime;
  if (drug === "Antibiotic") {
    const until = Number(target.getFlag(SCOPE(), `${FLAG}.antibioticUntil`) ?? 0);
    return until > now ? `${target.name} is already on Antibiotic (one at a time).` : null;
  }
  const days = DOSE_COOLDOWN[drug];
  if (!days) return null;
  const last = target.getFlag(SCOPE(), `${FLAG}.lastDose`)?.[drug];
  if (last === undefined || last === null) return null;
  return now - Number(last) < days * DAY ? `${target.name} already had ${drug} ${days === 1 ? "today" : "this week"} (once per ${days === 1 ? "day" : "week"}).` : null;
}

async function giveDose(actor) {
  const have = doses(actor);
  const available = Object.entries(have).filter(([, n]) => n > 0);
  if (!available.length) return ui.notifications.warn(`${actor.name} has no doses. Synthesize some first.`);
  const target = [...game.user.targets][0]?.actor ?? actor;
  const drug = await DialogV2().wait({
    window: { title: `Give a dose to ${target.name}` },
    content: `<p>Target: <b>${esc(target.name)}</b> (target a token to choose someone else). Takes an Action.</p>
      <div class="form-group"><label>Dose</label><select name="drug">${available.map(([k, n]) => `<option value="${k}">${k} (${n} left)</option>`).join("")}</select></div>`,
    buttons: [
      { action: "give", label: "Give", default: true, callback: (e, b) => formObject(b).drug },
      { action: "cancel", label: "Cancel" },
    ],
    rejectClose: false,
  });
  if (!drug || drug === "cancel") return;
  const blocked = doseBlocked(target, drug);
  if (blocked) return ui.notifications.warn(`${blocked} The dose isn't used. (Advance game time to reset.)`);
  await actor.setFlag(SCOPE(), `${FLAG}.doses`, { ...have, [drug]: have[drug] - 1 });
  if (target.isOwner) await applyDose({ targetUuid: target.uuid, drug, by: actor.name });
  else await asGM("dose", { targetUuid: target.uuid, drug, by: actor.name });
}

/** Apply a dose's effect (here if owner, else on the GM). */
async function applyDose({ targetUuid, drug, by }) {
  const target = await fromUuid(targetUuid);
  if (!target) return;
  let result = esc(PHARMA[drug]);
  if (DOSE_COOLDOWN[drug]) await target.setFlag(SCOPE(), `${FLAG}.lastDose`, { ...(target.getFlag(SCOPE(), `${FLAG}.lastDose`) ?? {}), [drug]: game.time.worldTime });
  if (drug === "Speedheal") {
    const { hp } = target.system.derivedStats;
    if (hp.value < 1) result = "No effect: Speedheal doesn't work on a Mortally Wounded target.";
    else {
      const heal = Number(target.system.stats.body.value || 0) + Number(target.system.stats.will.value || 0);
      const next = Math.min(hp.max, hp.value + heal);
      await target.update({ "system.derivedStats.hp.value": next }, { dmrinHeal: true });
      result = `Healed <b>${next - hp.value}</b> HP (BODY + WILL), ${hp.value} → ${next} / ${hp.max}.`;
    }
  } else if (drug === "Stim") {
    await target.createEmbeddedDocuments("ActiveEffect", [
      {
        name: "Stim (1 hr)",
        img: "icons/svg/aura.svg",
        duration: { seconds: 3600 },
        flags: { [SCOPE()]: { changes: { cats: { 0: "misc" } } } },
        system: { changes: [{ key: "bonuses.allActions", value: "2", type: "add" }] },
      },
    ]);
    result = "Stim effect for 1 hour: +2 to all Actions, cancelling the Seriously Wounded -2. Remove it if the target isn't Seriously Wounded.";
  } else if (drug === "Antibiotic") {
    await target.setFlag(SCOPE(), `${FLAG}.antibioticUntil`, game.time.worldTime + 7 * DAY);
    result = "Antibiotic for a week: REST heals 2 extra HP per day.";
  }
  postCard(`${drug}: ${target.name}`, `<p>${esc(by)} gives a dose of <b>${drug}</b>. ${result}</p>`);
}

async function pharma(actor, event) {
  const role = findRole(actor, "Medtech");
  const have = Object.entries(doses(actor)).filter(([, n]) => n > 0).map(([k, n]) => `${k} ${n}`).join(", ") || "none";
  const choice = await DialogV2().wait({
    window: { title: `Pharmaceuticals: ${actor.name}` },
    content: `<p>Medical Tech Skill <b>${medTechSkill(role)}</b>. Doses carried: ${esc(have)}.</p>`,
    buttons: [
      { action: "make", label: "Synthesize", default: true },
      { action: "give", label: "Give a dose" },
      { action: "cancel", label: "Cancel" },
    ],
    rejectClose: false,
  });
  if (choice === "make") return synthesize(actor, role, event);
  if (choice === "give") return giveDose(actor);
}

/* ---------- Role tab buttons ---------- */

function addButton(tab, cls, label, tooltip, onClick) {
  if (tab.querySelector(`.${cls}`)) return;
  const btn = document.createElement("a");
  btn.className = `${cls} dmrin-card-btn`;
  btn.dataset.tooltip = tooltip;
  btn.innerHTML = label;
  btn.addEventListener("click", (event) => {
    event.preventDefault();
    onClick(event);
  });
  tab.prepend(btn);
}

/** Antibiotic: extra 2 HP per day when resting (used by medical.js). */
export function antibioticBonus(actor, days) {
  const until = Number(actor.getFlag(SCOPE(), `${FLAG}.antibioticUntil`) ?? 0);
  return until > game.time.worldTime ? 2 * days : 0;
}

export default function registerRoles() {
  onRelay("dose", applyDose);
  Hooks.on("renderActorSheet", (sheet, html) => {
    if (!rinSetting("roles")) return;
    const { actor } = sheet;
    if (actor?.type !== "character" || !sheet.isEditable) return;
    const tab = (html?.[0] ?? html).querySelector(".role-tab-content");
    if (!tab) return;
    if (findRole(actor, "Tech")) addButton(tab, "dmrin-maker", '<i class="fas fa-screwdriver-wrench"></i> MAKER', "Upgrade / Fabricate / Invent: DV, time, materials and roll (Core p.148)", (ev) => maker(actor, ev));
    if (findRole(actor, "Medtech")) addButton(tab, "dmrin-pharma", '<i class="fas fa-syringe"></i> PHARMA', "Synthesize and give Pharmaceuticals (Core p.149)", (ev) => pharma(actor, ev));
  });
}
