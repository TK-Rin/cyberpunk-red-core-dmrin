/**
 * DM Rin: spend Improvement Points (Core Rulebook p.412).
 *  - Skill: next Level x 20 IP, or x 40 for Difficult (x2) skills. Role-granted skills are skipped.
 *  - Role Ability: next Rank x 60 IP.
 *  - Max Level / Rank 10, one step at a time. STATs can't be raised with IP.
 * Adds a small raise button next to each skill level and each main Role Ability rank on character sheets.
 */
import { esc, rinSetting, DialogV2 } from "./util.js";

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
}

export default function registerIp() {
  Hooks.on("renderActorSheet", (sheet, html) => {
    if (!rinSetting("ip")) return;
    decorate(sheet, html?.[0] ?? html);
  });
}
