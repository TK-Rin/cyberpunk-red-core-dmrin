/**
 * DM Rin: Night Market generator (Core Rulebook p.338-341), for the GM.
 * Follows the book's procedure: roll 1d6 twice for two different kinds of goods, then 1d10 per kind
 * for how many types of items are on the shelves, then d100 that many times on the kind's column
 * (the book's tables, p.339-340). Items come from the compendiums; goods with no compendium item are
 * made as plain gear at the book price. The result is a new shop container actor, opened in the market.
 */
import { SCOPE, esc, rinSetting, DialogV2, postCard } from "./util.js";
import { openMarket } from "./market-hud.js";

const pack = (name) => `${game.system.id}.${name}`;
/**
 * The six kinds of goods (book d6 order). Each kind has the book's 20 d100 rows (p.339-340): a row is
 * either compendium items (by name, type, style or price) or goods with no compendium item, which are
 * made as plain gear at the book price. "GM's choice" rows pick one at random and say so.
 */
// Generic weapons only (all quality ratings); a name pattern keeps branded and exotic weapons out.
const W = (types, name = /./) => ({ pack: "core_weapons", test: (e) => types.includes(e.system?.weaponType) && name.test(e.name) && price(e) <= 1000 });
const NAMES = (pack, ...names) => ({ pack, names });
const MADE = (name, eb) => ({ made: { name, eb } });
const PRICE = (pack, test, extra = () => true) => ({ pack, test: (e) => extra(e) && test(price(e)) });
const CYBER = (type, { foundational = false, test = () => true } = {}) => ({
  pack: "core_cyberware",
  test: (e) => e.system?.type === type && !!e.system?.isFoundational === foundational && test(price(e)),
});
const STYLE = (style) => ({ pack: "core_clothing", test: (e) => e.system?.style === style });
const GM = (src) => ({ ...src, gmChoice: true });
const price = (e) => Number(e.system?.price?.market ?? 0);
const lte = (n) => (p) => p <= n;
const eq = (n) => (p) => p === n;
const gte = (n) => (p) => p >= n;

const KINDS = [
  {
    key: "food",
    label: "Food and Drugs",
    rows: [
      MADE("Canned Goods", 10), MADE("Packaged Goods", 10), MADE("Frozen Goods", 10), MADE("Bags of Grain", 20),
      NAMES("core_gear", "Kibble Pack"), MADE("Bags of Prepak", 20), PRICE("core_drugs", lte(20)), MADE("Poor Quality Alcohol", 10),
      MADE("Alcohol", 20), MADE("Excellent Quality Alcohol", 100), NAMES("core_gear", "MRE"), MADE("Live Chicken", 50),
      MADE("Live Fish", 50), MADE("Fresh Fruits", 50), MADE("Fresh Vegetables", 50), MADE("Root Vegetables", 20),
      MADE("Live Pigs", 100), MADE("Exotic Fruits", 100), MADE("Exotic Vegetables", 100), PRICE("core_drugs", eq(50)),
    ],
  },
  {
    key: "electronics",
    label: "Personal Electronics",
    rows: [
      NAMES("core_gear", "Agent"), { multi: [PRICE("core_programs", lte(100)), PRICE("core_upgrades", lte(100), (e) => e.system?.type === "cyberdeck")] },
      NAMES("core_gear", "Audio Recorder"), NAMES("core_gear", "Bug Detector"),
      NAMES("core_gear", "Chemical Analyzer"), NAMES("core_gear", "Computer"), NAMES("core_gear", "Cyberdeck", "Cyberdeck (Poor)", "Cyberdeck (Excellent)"),
      NAMES("core_gear", "Disposable Cell Phone"), NAMES("core_gear", "Electric Guitar/Other Instrument"),
      { multi: [PRICE("core_programs", eq(500)), PRICE("core_upgrades", eq(500), (e) => e.system?.type === "cyberdeck")] },
      NAMES("core_gear", "Medscanner"), NAMES("core_gear", "Homing Tracer"), NAMES("core_gear", "Radio Communicator"), NAMES("core_gear", "Techscanner"),
      NAMES("core_gear", "Smart Glasses"), NAMES("core_gear", "Radar Detector"), NAMES("core_gear", "Scrambler/Descrambler"),
      NAMES("core_gear", "Radio Scanner/Music Player"), NAMES("core_gear", "Braindance Viewer"), NAMES("core_gear", "Virtuality Goggles"),
    ],
  },
  {
    key: "weapons",
    label: "Weapons and Armor",
    rows: [
      W(["medPistol"], /^Medium Pistol/), W(["heavyPistol", "vHeavyPistol"], /^(Very )?Heavy Pistol/), W(["smg"], /^SMG/), W(["heavySmg"], /^Heavy SMG/),
      W(["shotgun"], /^Shotgun/), W(["assaultRifle"], /^Assault Rifle/), W(["sniperRifle"], /^Sniper Rifle/), W(["bow", "crossbow"], /^(Bow|Crossbow)/),
      W(["grenadeLauncher", "rocketLauncher"], /^(Grenade|Rocket) Launcher/), PRICE("core_ammo", lte(500)),
      GM({ pack: "core_weapons", test: (e) => price(e) > 1000 }), W(["lightMelee"]), W(["medMelee"]), W(["heavyMelee"]), W(["vHeavyMelee"]),
      PRICE("core_armor", lte(100)), PRICE("core_armor", eq(500)), PRICE("core_armor", eq(1000)),
      PRICE("core_upgrades", lte(100), (e) => e.system?.type === "weapon"), PRICE("core_upgrades", gte(500), (e) => e.system?.type === "weapon"),
    ],
  },
  {
    key: "cyberware",
    label: "Cyberware",
    rows: [
      CYBER("cyberEye", { foundational: true }), CYBER("cyberAudioSuite", { foundational: true }), CYBER("neuralWare", { foundational: true }),
      CYBER("cyberArm", { foundational: true }), CYBER("cyberLeg", { foundational: true }),
      CYBER("cyberwareExternal", { test: eq(1000) }), CYBER("cyberwareExternal", { test: lte(500) }),
      CYBER("cyberwareInternal", { test: eq(1000) }), CYBER("cyberwareInternal", { test: lte(500) }),
      CYBER("cyberEye", { test: eq(1000) }), CYBER("cyberEye", { test: lte(500) }),
      CYBER("cyberAudioSuite", { test: eq(1000) }), CYBER("cyberAudioSuite", { test: lte(500) }),
      CYBER("neuralWare", { test: eq(1000) }), CYBER("neuralWare", { test: lte(500) }),
      { multi: [CYBER("cyberArm", { test: eq(1000) }), CYBER("cyberLeg", { test: eq(1000) })] },
      { multi: [CYBER("cyberArm", { test: lte(500) }), CYBER("cyberLeg", { test: lte(500) })] },
      GM(CYBER("fashionware")), GM(CYBER("borgware")), GM({ pack: "core_cyberware", test: () => true }),
    ],
  },
  {
    key: "clothing",
    label: "Clothing and Fashionware",
    rows: [
      STYLE("bagLadyChic"), STYLE("gangColors"), STYLE("genericChic"), STYLE("bohemian"), STYLE("leisurewear"), STYLE("nomadLeathers"),
      STYLE("asiaPop"), STYLE("urbanFlash"), STYLE("businesswear"), STYLE("highFashion"),
      NAMES("core_cyberware", "Biomonitor"), NAMES("core_cyberware", "Chemskin"), NAMES("core_cyberware", "EMP Threading"),
      NAMES("core_cyberware", "Light Tattoo"), NAMES("core_cyberware", "Shift Tacts"), NAMES("core_cyberware", "Skinwatch"),
      NAMES("core_cyberware", "Techhair"), STYLE("genericChic"), STYLE("leisurewear"), STYLE("gangColors"),
    ],
  },
  {
    key: "survival",
    label: "Survival Gear",
    rows: [
      NAMES("core_gear", "Anti-Smog Breathing Mask"), NAMES("core_gear", "Auto Level Dampening Ear Protectors"), NAMES("core_gear", "Binoculars"),
      NAMES("core_gear", "Carryall"), NAMES("core_gear", "Flashlight"), NAMES("core_gear", "Duct Tape"), NAMES("core_gear", "Inflatable Bed & Sleep-bag"),
      NAMES("core_gear", "Lock Picking Set"), NAMES("core_gear", "Handcuffs"), NAMES("core_gear", "Medtech Bag"), NAMES("core_gear", "Tent and Camping Equipment"),
      NAMES("core_gear", "Rope (60m/yd)"), NAMES("core_gear", "Techtool"), NAMES("core_gear", "Personal CarePak"), NAMES("core_gear", "Radiation Suit"),
      NAMES("core_gear", "Road Flare"), NAMES("core_gear", "Grapple Gun"), NAMES("core_gear", "Tech Bag"), MADE("Shovel or Axe", 50), NAMES("core_gear", "Airhypo"),
    ],
  },
];

const d = (n) => Math.ceil(Math.random() * n);
const norm = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
const OPTION_TYPES = ["cyberEye", "cyberAudioSuite", "neuralWare", "cyberArm", "cyberLeg"];

const indexes = new Map();
async function index(name) {
  if (!indexes.has(name)) {
    const p = game.packs.get(pack(name));
    const idx = p ? await p.getIndex({ fields: ["system.price.market", "system.type", "system.style", "system.weaponType", "system.isFoundational"] }) : [];
    indexes.set(name, { p, entries: [...idx] });
  }
  return indexes.get(name);
}

async function rowEntries(row) {
  if (row.multi) return (await Promise.all(row.multi.map(rowEntries))).flat();
  if (!row.pack) return [];
  const { p, entries } = await index(row.pack);
  if (!p) return [];
  const hits = row.names ? entries.filter((e) => row.names.some((n) => norm(e.name) === norm(n))) : entries.filter(row.test);
  return hits.map((e) => ({ pack: p, entry: e }));
}

/** One d100 row: its items (all quality ratings), or one pick for "GM's choice", or plain goods. */
async function stockRow(row) {
  if (row.made) {
    return {
      label: `${row.made.name} (${row.made.eb}eb)`,
      docs: [{ name: row.made.name, type: "gear", img: "icons/svg/item-bag.svg", system: { price: { market: row.made.eb }, description: { value: "<p>Night Market goods (Core p.339).</p>" } } }],
    };
  }
  let hits = await rowEntries(row);
  if (!hits.length) return { label: "(nothing in the compendiums for this row)", docs: [] };
  if (row.gmChoice) hits = [hits[d(hits.length) - 1]];
  const docs = [];
  for (const h of hits) docs.push((await h.pack.getDocument(h.entry._id)).toObject());
  // A Cyberware Option brings the Foundational Cyberware it needs (p.338).
  const needs = new Set(docs.filter((x) => x.type === "cyberware" && OPTION_TYPES.includes(x.system?.type) && !x.system?.isFoundational).map((x) => x.system.type));
  for (const type of needs) {
    const { p, entries } = await index("core_cyberware");
    for (const e of entries.filter((e) => e.system?.type === type && e.system?.isFoundational)) docs.push((await p.getDocument(e._id)).toObject());
  }
  const names = [...new Set(hits.map((h) => h.entry.name))];
  const label = `${names.slice(0, 4).join(", ")}${names.length > 4 ? ` +${names.length - 4} more` : ""}${row.gmChoice ? " (GM's choice, picked at random)" : ""}${needs.size ? " + its foundational cyberware" : ""}`;
  return { label, docs };
}

async function generate({ name, kinds }) {
  const stock = [];
  const seen = new Set();
  const summary = [];
  for (const kind of kinds) {
    // p.338: 1d10 item types per kind, then d100 that many times on the kind's column (reroll repeats).
    const count = d(10);
    const picked = [];
    while (picked.length < count) {
      const row = Math.min(19, Math.floor((d(100) - 1) / 5));
      if (!picked.includes(row)) picked.push(row);
    }
    const lines = [];
    for (const r of picked.sort((a, b) => a - b)) {
      const res = await stockRow(kind.rows[r]);
      lines.push(`${r * 5 + 1}-${r * 5 + 5}: ${res.label}`);
      for (const doc of res.docs) {
        if (seen.has(doc.name)) continue;
        seen.add(doc.name);
        stock.push(doc);
      }
    }
    summary.push({ label: kind.label, count, lines });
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
    `${summary.map((s) => `<p><b>${esc(s.label)}</b> (1d10 = ${s.count}):</p><ul>${s.lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>`).join("")}
     <p>Opened as a shop in the "Night Markets" folder. Cyberware is installed free by the seller's Ripperdoc; Fashionware can be installed on the spot (p.338).</p>`,
    { whisperGM: true }
  );
  openMarket(shop);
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
