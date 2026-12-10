/**
 * DM Rin: mook sheet overhaul (chosen by the user 2026-12-07, options A + C).
 * Simplified 2026-12-07: one tab row, COMBAT first, then the character sheet's Skills / Gear / Cyber / Effects and FIGHT;
 * no bottom pane. The COMBAT tab is
 * a stat block for running mooks fast (ATTACK / DAMAGE per weapon, armor SP, trained skills as roll chips,
 * Critical Injuries and gear). The old mook sheet stays selectable under Sheet configuration.
 */
import CPRCharacterActorSheet from "../actor/sheet/cpr-character-sheet.js";

function armorSp(actor) {
  const sp = { head: 0, body: 0, shield: 0 };
  for (const a of actor.itemTypes.armor ?? []) {
    if (a.system.equipped !== "equipped") continue;
    const s = a.system;
    if (s.isHeadLocation) sp.head = Math.max(sp.head, Number(s.headLocation?.sp ?? 0) - Number(s.headLocation?.ablation ?? 0));
    if (s.isBodyLocation) sp.body = Math.max(sp.body, Number(s.bodyLocation?.sp ?? 0) - Number(s.bodyLocation?.ablation ?? 0));
    if (s.isShield) sp.shield = Math.max(sp.shield, Number(s.shieldHitPoints?.value ?? 0));
  }
  return sp;
}

function combatData(actor) {
  const stats = actor.system.stats ?? {};
  const weapons = (actor.itemTypes.weapon ?? [])
    .filter((w) => w.system.equipped === "equipped" || !(actor.itemTypes.weapon ?? []).some((x) => x.system.equipped === "equipped"))
    .map((w) => ({
      id: w.id,
      name: w.name,
      img: w.img,
      skill: w.system.weaponSkill ?? "",
      damage: w.system.damage ?? "",
      rof: w.system.rof ?? 1,
      ammo: w.system.magazine?.value ?? 0,
      mag: w.system.magazine?.max ?? 0,
    }));
  const skills = (actor.itemTypes.skill ?? [])
    .filter((s) => Number(s.system.level ?? 0) > 0)
    .map((s) => {
      const stat = String(s.system.stat ?? "").toLowerCase();
      const statValue = Number(stats[stat]?.value ?? 0);
      const level = Number(s.system.level ?? 0);
      return { id: s.id, name: s.name, stat: stat.toUpperCase(), statValue, level, base: statValue + level };
    })
    .sort((a, b) => b.base - a.base || a.name.localeCompare(b.name));
  const crits = (actor.itemTypes.criticalInjury ?? []).map((c) => ({ id: c.id, name: c.name }));
  const gearTypes = ["gear", "drug", "ammo", "clothing", "cyberdeck", "program"];
  const gear = actor.items.filter((i) => gearTypes.includes(i.type)).map((i) => (Number(i.system.amount ?? 1) > 1 ? `${i.name} x${i.system.amount}` : i.name));
  return { weapons, armor: armorSp(actor), skills, crits, gear };
}

export class DmRinMookSheet extends CPRCharacterActorSheet {
  static get defaultOptions() {
    const opts = super.defaultOptions;
    opts.template = `systems/${game.system.id}/templates/actor/dmrin-mook-sheet.hbs`;
    opts.classes = [...(opts.classes ?? []), "dmrin-mook-sheet"];
    // Simple layout: one tab row on the right, COMBAT first; no bottom pane.
    opts.tabs = [{ navSelector: ".navtabs-right", contentSelector: ".right-content-section", initial: "combat" }];
    opts.width = 960;
    opts.height = 620;
    return opts;
  }

  get template() {
    return `systems/${game.system.id}/templates/actor/dmrin-mook-sheet.hbs`;
  }

  async getData() {
    const data = await super.getData();
    data.dmrinCombat = combatData(this.actor);
    return data;
  }
}

export default function registerMookSheet() {
  Hooks.once("init", () => {
    foundry.documents.collections.Actors.registerSheet(game.system.id, DmRinMookSheet, {
      label: "DM Rin Mook Sheet",
      types: ["mook"],
      makeDefault: true,
    });
  });
}
