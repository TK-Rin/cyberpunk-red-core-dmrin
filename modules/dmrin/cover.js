/**
 * DM Rin: cover with hit points (Core Rulebook p.182-183).
 *  - A Region can be marked as cover in its config: material + thickness give its HP.
 *  - Damage cards get a HIT COVER button (GM): the damage goes to the chosen cover first.
 *    Normal attacks: excess damage is lost. Explosives: if the damage would destroy the cover,
 *    whoever is behind it takes the full damage; otherwise they take none.
 */
import { SCOPE, FLAG, esc, rinSetting, DialogV2, formObject, postCard } from "./util.js";

export const COVER_HP = {
  steel: { label: "Steel", thick: 50, thin: 25 },
  stone: { label: "Stone", thick: 40, thin: 20 },
  glass: { label: "Bulletproof Glass", thick: 30, thin: 15 },
  concrete: { label: "Concrete", thick: 25, thin: 10 },
  wood: { label: "Wood", thick: 20, thin: 5 },
  plaster: { label: "Plaster / Foam / Plastic", thick: 15, thin: 0 },
};
const EXPLOSIVE = ["grenade", "rocket"];

const getCover = (region) => region.getFlag(SCOPE(), `${FLAG}.cover`) ?? null;
const coverLabel = (c) => `${c.thickness === "thick" ? "Thick" : "Thin"} ${COVER_HP[c.material]?.label ?? c.material}`;

/* ---------- Region config: mark as cover ---------- */

function injectConfig(app, element) {
  const region = app.document;
  if (!region || !game.user.isGM || element.querySelector(".dmrin-cover-config")) return;
  const cover = getCover(region);
  const opts = Object.entries(COVER_HP)
    .map(([k, v]) => `<option value="${k}" ${cover?.material === k ? "selected" : ""}>${v.label}</option>`)
    .join("");
  const fs = document.createElement("fieldset");
  fs.className = "dmrin-cover-config";
  fs.innerHTML = `<legend>DM Rin: Cover (Core p.183)</legend>
    <div class="form-group"><label>Material</label><div class="form-fields"><select data-k="material"><option value="">Not cover</option>${opts}</select></div></div>
    <div class="form-group"><label>Thickness</label><div class="form-fields"><select data-k="thickness">
      <option value="thick" ${cover?.thickness !== "thin" ? "selected" : ""}>Thick</option>
      <option value="thin" ${cover?.thickness === "thin" ? "selected" : ""}>Thin</option></select></div></div>
    <div class="form-group"><label>HP</label><div class="form-fields"><input type="number" data-k="hp" min="0" value="${cover?.hp ?? ""}"/><span class="dmrin-cover-max">${cover ? `/ ${cover.max}` : ""}</span></div></div>
    <p class="hint">Saved as you change it. One square (2 x 2 m) of cover per Region. Steel can't be hurt by Brawling or Martial Arts unless the attacker has a Cyberarm or BODY 10+.</p>`;
  const save = async (changedKey) => {
    const material = fs.querySelector('[data-k="material"]').value;
    if (!material) {
      await region.setFlag(SCOPE(), `${FLAG}.cover`, null);
      return;
    }
    const thickness = fs.querySelector('[data-k="thickness"]').value;
    const max = COVER_HP[material][thickness];
    let hp = Number(fs.querySelector('[data-k="hp"]').value);
    if (changedKey !== "hp" || !Number.isFinite(hp)) hp = max;
    hp = Math.max(0, Math.min(max, hp));
    fs.querySelector('[data-k="hp"]').value = hp;
    fs.querySelector(".dmrin-cover-max").textContent = `/ ${max}`;
    await region.setFlag(SCOPE(), `${FLAG}.cover`, { material, thickness, max, hp });
    if (max === 0) ui.notifications.info("Thin plaster/foam/plastic is not cover (0 HP).");
  };
  fs.querySelectorAll("[data-k]").forEach((el) => el.addEventListener("change", () => save(el.dataset.k)));
  const anchor = element.querySelector(".tab[data-tab='identity'], .tab.active, form") ?? element;
  anchor.prepend(fs);
}

/* ---------- Damage card: hit cover ---------- */

function coversOnScene() {
  return (canvas.scene?.regions ?? []).filter((r) => getCover(r));
}

async function hitCover(element, apply) {
  const covers = coversOnScene();
  if (!covers.length) {
    ui.notifications.warn("No cover on this scene. Mark a Region as cover in its config first.");
    return;
  }
  const damage = Number(apply.dataset.totalDamage || 0);
  const explosive = EXPLOSIVE.includes(apply.dataset.ammoVariety);
  const targetId = element.querySelector('[data-scope="local"][data-token-id]')?.dataset.tokenId;
  const target = targetId ? canvas.tokens.get(targetId) : null;
  const dist = (r) => (target ? Math.hypot(r.bounds.center.x - target.center.x, r.bounds.center.y - target.center.y) : 0);
  covers.sort((a, b) => dist(a) - dist(b));
  const options = covers
    .map((r) => {
      const c = getCover(r);
      return `<option value="${r.id}">${esc(r.name)}: ${coverLabel(c)} ${c.hp}/${c.max} HP${c.hp <= 0 ? " (destroyed)" : ""}</option>`;
    })
    .join("");
  const id = await DialogV2().wait({
    window: { title: "Hit cover" },
    content: `<p>${damage} damage${explosive ? " (explosive)" : ""} to which cover?${target ? ` Nearest to ${esc(target.name)} first.` : ""}</p>
      <div class="form-group"><label>Cover</label><select name="id">${options}</select></div>`,
    buttons: [
      { action: "hit", label: "Apply", default: true, callback: (e, b) => formObject(b).id },
      { action: "cancel", label: "Cancel" },
    ],
    rejectClose: false,
  });
  if (!id || id === "cancel") return;
  const region = canvas.scene.regions.get(id);
  const c = getCover(region);
  const before = c.hp;
  const after = Math.max(0, before - damage);
  await region.setFlag(SCOPE(), `${FLAG}.cover`, { ...c, hp: after });
  if (after <= 0 && before > 0) await region.update({ color: "#555555" });

  let outcome;
  if (explosive) {
    outcome = damage >= before
      ? `The blast <b>destroys</b> it: whoever was behind it is no longer in cover and takes the <b>full ${damage}</b> damage.`
      : "The cover holds: whoever is behind it takes <b>no damage</b> from the blast.";
  } else {
    outcome = after <= 0
      ? "Cover <b>destroyed</b>. Excess damage is lost; the target can be hit by the next attack."
      : "The cover stops the attack: the target behind it takes <b>no damage</b>.";
  }
  postCard(`Cover hit: ${region.name}`, `<p>${coverLabel(c)}: ${before} → <b>${after}</b> / ${c.max} HP.</p><p>${outcome}</p>`);
}

export default function registerCover() {
  Hooks.on("renderRegionConfig", (app, element) => {
    if (!rinSetting("cover")) return;
    injectConfig(app, element);
  });
  Hooks.on("renderChatMessageHTML", (message, element) => {
    if (!rinSetting("cover") || !game.user.isGM) return;
    const apply = element.querySelector('[data-action="applyDamage"][data-scope="global"]');
    if (!apply || element.querySelector(".dmrin-hit-cover")) return;
    const btn = document.createElement("a");
    btn.className = "dmrin-hit-cover dmrin-card-btn";
    btn.dataset.tooltip = "Apply this damage to a piece of cover first (Core p.183)";
    btn.innerHTML = '<i class="fas fa-shield-halved"></i> COVER';
    btn.addEventListener("click", (event) => {
      event.preventDefault();
      hitCover(element, apply);
    });
    apply.after(btn);
  });
}
