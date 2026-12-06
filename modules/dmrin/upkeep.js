/**
 * DM Rin: monthly upkeep (Core Rulebook p.378-381).
 * A GM button in the Actors sidebar charges characters' monthly Housing (rent),
 * Lifestyle and Trauma Team costs from their Wealth ledger. Characters who can't pay are skipped
 * and listed, so the GM decides what happens (eviction, debt, a quick job...).
 */
import { esc, rinSetting, DialogV2, postCard } from "./util.js";

function costs(actor) {
  const ls = actor.system.lifestyle ?? {};
  const row = (k) => ({ cost: Number(ls[k]?.cost ?? 0) || 0, desc: (ls[k]?.description ?? "").replace(/<[^>]*>/g, "").trim() });
  const housing = row("housing");
  const lifestyle = row("lifeStyle");
  const trauma = row("traumaTeam");
  return { housing, lifestyle, trauma, total: housing.cost + lifestyle.cost + trauma.cost };
}

async function runUpkeep() {
  // All characters are listed; player-owned ones are ticked by default.
  const pcs = game.actors
    .filter((a) => a.type === "character")
    .sort((a, b) => Number(b.hasPlayerOwner) - Number(a.hasPlayerOwner) || a.name.localeCompare(b.name));
  if (!pcs.length) {
    ui.notifications.info("No characters found.");
    return;
  }
  const rows = pcs
    .map((a) => {
      const c = costs(a);
      const wealth = Number(a.system.wealth?.value ?? 0);
      const short = wealth < c.total ? ' class="dmrin-short"' : "";
      return `<tr${short}><td><input type="checkbox" name="${a.id}" ${a.hasPlayerOwner ? "checked" : ""}/></td><td>${esc(a.name)}</td>
        <td>${c.housing.cost}${c.housing.desc ? ` <small>${esc(c.housing.desc)}</small>` : ""}</td>
        <td>${c.lifestyle.cost}${c.lifestyle.desc ? ` <small>${esc(c.lifestyle.desc)}</small>` : ""}</td>
        <td>${c.trauma.cost}</td><td><b>${c.total}</b></td><td>${wealth}</td></tr>`;
    })
    .join("");
  const picked = await DialogV2().wait({
    window: { title: "Monthly upkeep" },
    position: { width: 640 },
    content: `<p>Charge one month of Housing + Lifestyle + Trauma Team (eb) from each character's Wealth. Costs come from the Lifestyle section of each sheet.</p>
      <table class="dmrin-upkeep"><thead><tr><th></th><th>Character</th><th>Housing</th><th>Lifestyle</th><th>Trauma Team</th><th>Total</th><th>Wealth</th></tr></thead><tbody>${rows}</tbody></table>
      <p class="hint">Player characters are ticked. Rows in red can't pay in full; they are skipped and listed.</p>`,
    buttons: [
      { action: "charge", label: "Charge", default: true, callback: (e, b) => [...b.form.querySelectorAll("input[type=checkbox]:checked")].map((i) => i.name) },
      { action: "cancel", label: "Cancel" },
    ],
    rejectClose: false,
  });
  if (!Array.isArray(picked) || !picked.length) return;

  const paid = [];
  const unpaid = [];
  for (const id of picked) {
    const actor = game.actors.get(id);
    const c = costs(actor);
    if (c.total <= 0) continue;
    const wealth = Number(actor.system.wealth?.value ?? 0);
    if (wealth < c.total) {
      unpaid.push(`${esc(actor.name)} (needs ${c.total}eb, has ${wealth}eb)`);
      continue;
    }
    const reason = `Monthly upkeep: housing ${c.housing.cost}, lifestyle ${c.lifestyle.cost}, trauma team ${c.trauma.cost}`;
    actor.deltaLedgerProperty("wealth", -c.total, reason);
    paid.push(`${esc(actor.name)}: -${c.total}eb (${wealth - c.total}eb left)`);
  }
  postCard(
    "Monthly upkeep",
    `${paid.length ? `<p><b>Paid</b></p><ul>${paid.map((p) => `<li>${p}</li>`).join("")}</ul>` : ""}
     ${unpaid.length ? `<p><b>Can't pay</b></p><ul>${unpaid.map((p) => `<li>${p}</li>`).join("")}</ul>` : ""}`
  );
}

export default function registerUpkeep() {
  Hooks.on("renderActorDirectory", (app, element) => {
    if (!rinSetting("upkeep") || !game.user.isGM) return;
    const root = element?.[0] ?? element;
    if (root.querySelector(".dmrin-upkeep-btn")) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "dmrin-upkeep-btn";
    btn.innerHTML = '<i class="fas fa-file-invoice-dollar"></i> Monthly upkeep';
    btn.addEventListener("click", runUpkeep);
    const actions = root.querySelector(".header-actions") ?? root.querySelector(".directory-header") ?? root;
    actions.append(btn);
  });
}
