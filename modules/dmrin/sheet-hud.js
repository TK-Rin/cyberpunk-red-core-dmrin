/**
 * DM Rin: PC sheet HUD restyle (layout unchanged, chosen by the user 2026-12-07).
 *  - segmented vital bars under Hit Points and Humanity, coloured by state (Seriously / Mortally Wounded)
 *  - a 10-pip power bar under each STAT, with a glow for 8+
 *  - animated tabs and section headers live in dmrin.css
 */

function segBar(value, max, cls, segs = 20) {
  const ratio = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  const on = Math.round(ratio * segs);
  let html = "";
  for (let i = 0; i < segs; i++) html += `<i class="${i < on ? "on" : ""}" style="--i:${i}"></i>`;
  return `<div class="dmrin-vbar ${cls}" data-tooltip="${value} / ${max}">${html}</div>`;
}

function hpState(hp) {
  if (hp.value < 1) return "mortal";
  if (hp.value < Math.ceil(hp.max / 2)) return "serious";
  return "ok";
}

function decorate(app, element) {
  const actor = app.actor;
  if (!actor || !["character", "mook"].includes(actor.type)) return;
  const root = element instanceof HTMLElement ? element : element?.[0];
  if (!root) return;
  const ds = actor.system.derivedStats ?? {};

  const hp = { value: Number(ds.hp?.value ?? 0), max: Number(ds.hp?.max ?? 0) };
  const hpBox = root.querySelector(".actor-details-hp");
  if (hpBox) {
    hpBox.querySelector(":scope > .dmrin-vbar")?.remove();
    const state = hpState(hp);
    hpBox.insertAdjacentHTML("beforeend", segBar(hp.value, hp.max, `dmrin-vbar-hp dmrin-${state}`));
    hpBox.dataset.dmrinState = state;
  }
  const hu = { value: Number(ds.humanity?.value ?? 0), max: Number(ds.humanity?.max ?? 0) };
  const huBox = root.querySelector(".actor-details-humanity");
  if (huBox && hu.max) {
    huBox.querySelector(":scope > .dmrin-vbar")?.remove();
    const low = hu.value <= Math.ceil(hu.max * 0.3);
    huBox.insertAdjacentHTML("beforeend", segBar(hu.value, hu.max, `dmrin-vbar-hum ${low ? "dmrin-serious" : "dmrin-ok"}`));
  }

  for (const stat of root.querySelectorAll(".actor-stats-stat")) {
    stat.querySelector(":scope > .dmrin-statbar")?.remove();
    const key = stat.querySelector(".rollable")?.dataset.rollTitle;
    const val = Number(actor.system.stats?.[key]?.value ?? 0);
    if (!key) continue;
    let pips = "";
    for (let i = 1; i <= 10; i++) pips += `<i class="${i <= val ? "on" : ""}"></i>`;
    stat.insertAdjacentHTML("beforeend", `<div class="dmrin-statbar ${val >= 8 ? "dmrin-elite" : ""}">${pips}</div>`);
  }
  root.classList.add("dmrin-hud");
  decorateClassicMook(actor, root, hp);
}

/** DM Rin: the classic mook sheet (option B, 2026-12-07) gets the same bars and pips. */
function decorateClassicMook(actor, root, hp) {
  const sheet = root.querySelector(".mook-sheet");
  if (!sheet) return;
  sheet.classList.add("dmrin-mook-classic");
  const hpBox = sheet.querySelector(".mook-hp");
  if (hpBox) {
    hpBox.querySelector(":scope > .dmrin-vbar")?.remove();
    hpBox.insertAdjacentHTML("beforeend", segBar(hp.value, hp.max, `dmrin-vbar-hp dmrin-${hpState(hp)}`));
    hpBox.dataset.dmrinState = hpState(hp);
  }
  for (const stat of sheet.querySelectorAll(".mook-stats > div")) {
    stat.querySelector(":scope > .dmrin-statbar")?.remove();
    const key = stat.querySelector(".rollable")?.dataset.rollTitle;
    if (!key) continue;
    const val = Number(actor.system.stats?.[key]?.value ?? 0);
    let pips = "";
    for (let i = 1; i <= 10; i++) pips += `<i class="${i <= val ? "on" : ""}"></i>`;
    stat.insertAdjacentHTML("beforeend", `<div class="dmrin-statbar ${val >= 8 ? "dmrin-elite" : ""}">${pips}</div>`);
  }
  sheet.querySelectorAll(":scope > .mook-details > div").forEach((el, i) => el.style.setProperty("--dmrin-i", i));
}

export default function registerSheetHud() {
  Hooks.on("renderActorSheet", (app, html) => {
    if (document.documentElement.dataset.cprTheme !== "nightcity") return;
    try {
      decorate(app, html);
    } catch (err) {
      console.error("DM Rin | sheet HUD", err);
    }
  });
}
