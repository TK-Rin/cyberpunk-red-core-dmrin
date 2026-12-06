/**
 * DM Rin: spend Improvement Points (Core Rulebook p.412).
 *  - Skill: next Level x 20 IP, or x 40 for Difficult (x2) skills. Role-granted skills are skipped.
 *  - Role Ability: next Rank x 60 IP.
 *  - Max Level / Rank 10, one step at a time. STATs can't be raised with IP.
 * Adds a small raise button next to each skill level and each main Role Ability rank on character sheets.
 *  - Multiclassing (p.144): once the latest Role is Rank 4+, buy Rank 1 in a new Role for 60 IP.
 */
import { SCOPE, FLAG, esc, rinSetting, DialogV2, formObject, postCard } from "./util.js";

const MAX = 10;

export function skillCost(skill, next) {
  const difficulty = skill.system.difficulty;
  if (difficulty === "role") return null;
  return next * (difficulty === "difficult" ? 40 : 20);
}

export const roleCost = (next) => next * 60;

async function confirmAndSpend(actor, { name, from, to, cost, apply }) {
  const have = Number(actor.system.improvementPoints?.value ?? 0);
  if (to > MAX) {
    ui.notifications.info(`${name} is already at ${MAX}.`);
    return;
  }
  if (have < cost) {
    ui.notifications.warn(`${name} ${from} → ${to} costs ${cost} IP; ${actor.name} has ${have} IP.`);
    return;
  }
  const ok = await DialogV2().confirm({
    window: { title: "Spend Improvement Points" },
    content: `<p>Raise <b>${esc(name)}</b> from ${from} to <b>${to}</b> for <b>${cost} IP</b>?</p><p>${actor.name} has ${have} IP, ${have - cost} left after.</p>`,
    rejectClose: false,
  });
  if (!ok) return;
  await apply();
  actor.deltaLedgerProperty("improvementPoints", -cost, `Raised ${name} to ${to}`);
}

function addButton(cell, tooltip, onClick) {
  if (!cell || cell.querySelector(".dmrin-raise")) return;
  const btn = document.createElement("a");
  btn.className = "dmrin-raise";
  btn.dataset.tooltip = tooltip;
  btn.innerHTML = '<i class="fas fa-caret-up"></i>';
  btn.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    onClick();
  });
  cell.append(btn);
}

function decorate(sheet, root) {
  const { actor } = sheet;
  if (actor?.type !== "character" || !sheet.isEditable) return;

  root.querySelectorAll("li.item[data-item-id] .skill-level").forEach((cell) => {
    const skill = actor.items.get(cell.closest("li[data-item-id]").dataset.itemId);
    if (skill?.type !== "skill") return;
    const level = Number(skill.system.level || 0);
    const cost = skillCost(skill, level + 1);
    if (cost === null || level >= MAX) return;
    addButton(cell, `Raise to ${level + 1}: ${cost} IP`, () =>
      confirmAndSpend(actor, {
        name: skill.name,
        from: level,
        to: level + 1,
        cost,
        apply: () => skill.update({ "system.level": level + 1 }),
      })
    );
  });

  root.querySelectorAll("input.ability-input[data-role-name]").forEach((input) => {
    const role = actor.itemTypes.role.find((r) => r.name === input.dataset.roleName);
    if (!role || input.dataset.abilityName !== role.system.mainRoleAbility) return;
    const rank = Number(role.system.rank || 0);
    if (rank >= MAX) return;
    const cost = roleCost(rank + 1);
    addButton(input.parentElement, `Raise ${role.system.mainRoleAbility} to ${rank + 1}: ${cost} IP`, () =>
      confirmAndSpend(actor, {
        name: role.system.mainRoleAbility || role.name,
        from: rank,
        to: rank + 1,
        cost,
        apply: () => role.update({ "system.rank": rank + 1 }),
      })
    );
  });

  addMulticlassButton(actor, root);
}

/* ---------- Multiclassing (Core Rulebook p.144) ---------- */

const MULTICLASS_MIN_RANK = 4;

/** The role the character switched to last (or their only / active role). */
function latestRole(actor) {
  const roles = actor.itemTypes.role;
  const name = actor.getFlag(SCOPE(), `${FLAG}.latestRole`) ?? (roles.length === 1 ? roles[0].name : actor.system.roleInfo?.activeRole);
  return roles.find((r) => r.name === name) ?? null;
}

async function multiclass(actor) {
  const latest = latestRole(actor);
  if (!latest) {
    ui.notifications.warn("Give the character a role first (drag one from the Roles compendium).");
    return;
  }
  const rank = Number(latest.system.rank || 0);
  if (rank < MULTICLASS_MIN_RANK) {
    ui.notifications.warn(`${latest.name} is Rank ${rank}: you can change Roles once your latest Role is at least Rank ${MULTICLASS_MIN_RANK}.`);
    return;
  }
  const pack = game.packs.get(`${game.system.id}.core_roles`);
  const owned = new Set(actor.itemTypes.role.map((r) => r.name));
  const choices = (await pack.getIndex()).filter((i) => !owned.has(i.name)).sort((a, b) => a.name.localeCompare(b.name));
  if (!choices.length) return;
  const cost = roleCost(1);
  const have = Number(actor.system.improvementPoints?.value ?? 0);
  const id = await DialogV2().wait({
    window: { title: `Multiclass: ${actor.name}` },
    content: `<p>Buy <b>Rank 1</b> in a new Role for <b>${cost} IP</b> (${actor.name} has ${have} IP). Your other Roles keep their Ranks and can still be raised, but The Street now sees you as the new Role, and you can't change again until it reaches Rank ${MULTICLASS_MIN_RANK}.</p>
      <div class="form-group"><label>New Role</label><select name="id">${choices.map((c) => `<option value="${c._id}">${esc(c.name)}</option>`).join("")}</select></div>`,
    buttons: [
      { action: "buy", label: `Buy for ${cost} IP`, default: true, callback: (e, b) => formObject(b).id },
      { action: "cancel", label: "Cancel" },
    ],
    rejectClose: false,
  });
  if (!id || id === "cancel") return;
  if (have < cost) {
    ui.notifications.warn(`Rank 1 costs ${cost} IP; ${actor.name} has ${have} IP.`);
    return;
  }
  const data = (await pack.getDocument(id)).toObject();
  data.system.rank = 1;
  await actor.createEmbeddedDocuments("Item", [data]);
  await actor.update({ "system.roleInfo.activeRole": data.name, [`flags.${SCOPE()}.${FLAG}.latestRole`]: data.name });
  actor.deltaLedgerProperty("improvementPoints", -cost, `Multiclassed into ${data.name} (Rank 1)`);
  postCard(`Multiclass: ${actor.name}`, `<p>${esc(actor.name)} is now a <b>${esc(data.name)}</b> (Rank 1) for ${cost} IP. ${esc(latest.name)} stays at Rank ${rank}.</p>`);
}

function addMulticlassButton(actor, root) {
  const tab = root.querySelector(".role-tab-content");
  if (!tab || tab.querySelector(".dmrin-multiclass") || !actor.itemTypes.role.length) return;
  const latest = latestRole(actor);
  const ready = Number(latest?.system.rank ?? 0) >= MULTICLASS_MIN_RANK;
  const btn = document.createElement("a");
  btn.className = "dmrin-multiclass dmrin-card-btn";
  btn.dataset.tooltip = ready
    ? `Buy Rank 1 in a new Role for ${roleCost(1)} IP (Core p.144)`
    : `Needs ${latest?.name ?? "your latest Role"} at Rank ${MULTICLASS_MIN_RANK} (now ${latest?.system.rank ?? 0})`;
  btn.innerHTML = `<i class="fas fa-shuffle"></i> MULTICLASS${ready ? "" : " (locked)"}`;
  btn.addEventListener("click", (event) => {
    event.preventDefault();
    multiclass(actor);
  });
  tab.prepend(btn);
}

export default function registerIp() {
  Hooks.on("renderActorSheet", (sheet, html) => {
    if (!rinSetting("ip")) return;
    decorate(sheet, html?.[0] ?? html);
  });
}
