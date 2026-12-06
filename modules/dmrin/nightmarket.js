/**
 * DM Rin: Night Market generator (Core Rulebook p.338-341), for the GM.
 * Follows the book's procedure: roll 1d6 twice for two different kinds of goods, then 1d10 per kind
 * for how many types of items are on the shelves. The items come from the system's compendiums
 * (grouped by kind below), and the result is a new shop container actor, ready to open.
 */
import { SCOPE, esc, rinSetting, DialogV2, postCard } from "./util.js";

const pack = (name) => `${game.system.id}.${name}`;
const FOOD = ["Food Stick", "Kibble Pack", "MRE"];
const ELECTRONICS = [
  "Agent", "Audio Recorder", "Braindance Viewer", "Bug Detector", "Chemical Analyzer", "Computer", "Cyberdeck",
  "Cyberdeck (Excellent)", "Cyberdeck (Poor)", "Disposable Cell Phone", "Drum Synthesizer", "Electric Guitar/Other Instrument",
  "Homing Tracer", "Medscanner", "Memory Chip", "Pocket Amplifier", "Radar Detector", "Radio Communicator",
  "Radio Scanner/Music Player", "Scrambler/Descrambler", "Smart Glasses", "Techscanner", "Tracer Button", "Video Camera",
  "Virtuality Goggles",
];
const NOT_SOLD = ["Cryopump", "Cryotank", "Linear Frame β (Beta)", "Linear Frame ∑ (Sigma)", "Battleglove"];

/** The six kinds of goods (book d6 order), each as a list of compendium sources. */
const KINDS = [
  { key: "food", label: "Food and Drugs", sources: [{ pack: "core_drugs" }, { pack: "core_gear", only: FOOD }] },
  { key: "electronics", label: "Personal Electronics", sources: [{ pack: "core_gear", only: ELECTRONICS }, { pack: "core_programs" }] },
  { key: "weapons", label: "Weapons and Armor", sources: [{ pack: "core_weapons" }, { pack: "core_armor" }, { pack: "core_ammo" }] },
  { key: "cyberware", label: "Cyberware", sources: [{ pack: "core_cyberware", typeNot: ["fashionware", "borgware"] }] },
  { key: "clothing", label: "Clothing and Fashionware", sources: [{ pack: "core_clothing" }, { pack: "core_cyberware", type: ["fashionware"] }] },
  { key: "survival", label: "Survival Gear", sources: [{ pack: "core_gear", not: [...FOOD, ...ELECTRONICS, ...NOT_SOLD] }] },
];

const d = (n) => Math.ceil(Math.random() * n);

async function pool(kind) {
  const entries = [];
  for (const src of kind.sources) {
    const p = game.packs.get(pack(src.pack));
    if (!p) continue;
    const index = await p.getIndex({ fields: ["system.type"] });
    for (const e of index) {
      if (src.only && !src.only.includes(e.name)) continue;
      if (src.not?.includes(e.name)) continue;
      if (src.type && !src.type.includes(e.system?.type)) continue;
      if (src.typeNot?.includes(e.system?.type)) continue;
      entries.push({ pack: p, id: e._id, name: e.name });
    }
  }
  return entries;
}

function pickDistinct(list, n) {
  const copy = [...list];
  const out = [];
  while (out.length < n && copy.length) out.push(copy.splice(d(copy.length) - 1, 1)[0]);
  return out;
}

async function generate({ name, kinds }) {
  const stock = [];
  const summary = [];
  for (const kind of kinds) {
    const count = d(10);
    const chosen = pickDistinct(await pool(kind), count);
    summary.push({ label: kind.label, count, names: chosen.map((c) => c.name) });
    for (const c of chosen) stock.push((await c.pack.getDocument(c.id)).toObject());
  }
  const folder = game.folders.find((f) => f.type === "Actor" && f.name === "Night Markets")
    ?? (await Folder.create({ name: "Night Markets", type: "Actor" }));
  // The system's container create() doesn't return the new actor, so look it up afterwards.
  const before = new Set(game.actors.map((a) => a.id));
  let shop = await CONFIG.Actor.documentClass.create({ name, type: "container", folder: folder.id, img: "icons/svg/coins.svg" });
  shop ??= game.actors.find((a) => a.type === "container" && a.name === name && !before.has(a.id));
  if (!shop) return ui.notifications.error("Night Market: the shop actor couldn't be created.");
  if (shop.setContainerType) await shop.setContainerType("shop");
  await shop.createEmbeddedDocuments("Item", stock);
  await shop.setFlag(SCOPE(), "dmrin.nightMarket", { kinds: kinds.map((k) => k.key) });
  postCard(
    `Night Market: ${name}`,
    `${summary.map((s) => `<p><b>${esc(s.label)}</b> (1d10 = ${s.count}): ${s.names.map(esc).join(", ")}</p>`).join("")}
     <p>Opened as a shop in the "Night Markets" folder. Cyberware is installed free by the seller's Ripperdoc; Fashionware can be installed on the spot (p.338).</p>`,
    { whisperGM: true }
  );
  shop.sheet.render(true);
}

async function openGenerator() {
  const checks = KINDS.map((k, i) => `<label class="checkbox"><input type="checkbox" name="${k.key}"/> ${i + 1}. ${esc(k.label)}</label>`).join("");
  const res = await DialogV2().wait({
    window: { title: "Night Market (Core p.338)" },
    content: `<div class="form-group"><label>Name</label><input type="text" name="name" value="Night Market"/></div>
      <p>Roll 1d6 twice for two different kinds of goods (book), or tick the kinds you want.</p>
      <div class="dmrin-kinds">${checks}</div>
      <p class="hint">Then 1d10 item types per kind are drawn from the compendiums (no duplicates).</p>`,
    buttons: [
      { action: "roll", label: "Roll 2d6 kinds", default: true, callback: (e, b) => ({ mode: "roll", name: b.form.elements.name.value }) },
      {
        action: "picked",
        label: "Use ticked kinds",
        callback: (e, b) => ({ mode: "picked", name: b.form.elements.name.value, keys: KINDS.filter((k) => b.form.elements[k.key].checked).map((k) => k.key) }),
      },
      { action: "cancel", label: "Cancel" },
    ],
    rejectClose: false,
  });
  if (!res?.mode) return;
  let kinds;
  if (res.mode === "picked") {
    kinds = KINDS.filter((k) => res.keys.includes(k.key));
    if (!kinds.length) return ui.notifications.warn("Tick at least one kind of goods.");
  } else {
    const first = d(6);
    let second = d(6);
    while (second === first) second = d(6);
    kinds = [KINDS[first - 1], KINDS[second - 1]];
  }
  return generate({ name: res.name || "Night Market", kinds });
}

export default function registerNightMarket() {
  Hooks.on("renderActorDirectory", (app, element) => {
    if (!rinSetting("nightMarket") || !game.user.isGM) return;
    const root = element?.[0] ?? element;
    if (root.querySelector(".dmrin-market-btn")) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "dmrin-market-btn";
    btn.innerHTML = '<i class="fas fa-store"></i> Night Market';
    btn.addEventListener("click", openGenerator);
    const actions = root.querySelector(".header-actions") ?? root.querySelector(".directory-header") ?? root;
    actions.append(btn);
  });
}
