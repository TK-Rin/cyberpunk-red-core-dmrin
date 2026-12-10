/**
 * DM Bank: SCENE CLOCK — top-left HUD with the scene name, in-game time, date, temperature and
 * weather (Braindance-editor style). Everyone sees it; the GM clicks it to edit or step the time.
 * Stored in the world setting nc.sceneClock.
 */
import { NC_SCOPE } from "../util.js";
import { T } from "../net/i18n.js";
import { openCalendar, announceDate } from "../../dmrin/calendar.js";

const KEY = "nc.sceneClock";
const SHOW = "nc.sceneClockShow";
const WORLD = "nc.sceneClockWorld"; // DM Rin: GM switch for the whole table
const ROUNDS = "nc.sceneClockRounds"; // DM Rin: combat rounds move the clock
const esc = (s) => foundry.utils.escapeHTML?.(String(s ?? "")) ?? String(s ?? "");
const pad = (n) => String(n).padStart(2, "0");

export const WEATHER = {
  clear: { icon: "fa-sun", night: "fa-moon", label: "Clear" },
  cloudy: { icon: "fa-cloud", label: "Overcast" },
  rain: { icon: "fa-cloud-rain", label: "Rain" },
  acid: { icon: "fa-cloud-showers-heavy", label: "Acid rain", warn: true },
  storm: { icon: "fa-cloud-bolt", label: "Storm", warn: true },
  smog: { icon: "fa-smog", label: "Smog" },
  heat: { icon: "fa-temperature-high", label: "Heatwave", warn: true },
  wind: { icon: "fa-wind", label: "Windy" },
  snow: { icon: "fa-snowflake", label: "Snow" },
};
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

const DEFAULT = { minutes: 21 * 60 + 45, date: "2045-10-22", temp: 27, weather: "clear" };
let el = null;
let editor = null;

function data() {
  try {
    return { ...DEFAULT, ...(game.settings.get(NC_SCOPE, KEY) ?? {}) };
  } catch (err) {
    return { ...DEFAULT };
  }
}

const shown = () => {
  try {
    return game.settings.get(NC_SCOPE, WORLD) !== false && game.settings.get(NC_SCOPE, SHOW) !== false;
  } catch (err) {
    return true;
  }
};

function fmtDate(iso) {
  const m = /^(\d{1,5})-(\d{1,2})-(\d{1,2})$/.exec(String(iso ?? ""));
  if (!m) return String(iso ?? "");
  return `${pad(Number(m[3]))} ${MONTHS[Number(m[2]) - 1] ?? m[2]} ${m[1]}`;
}

/** Add minutes, rolling the date over at midnight. */
function shift(d, delta) {
  let mins = d.minutes + delta;
  let date = d.date;
  const m = /^(\d{1,5})-(\d{1,2})-(\d{1,2})$/.exec(String(date));
  while (mins < 0 || mins >= 1440) {
    const dir = mins < 0 ? -1 : 1;
    mins += dir < 0 ? 1440 : -1440;
    if (m) {
      const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
      dt.setUTCDate(dt.getUTCDate() + dir);
      m[1] = String(dt.getUTCFullYear());
      m[2] = String(dt.getUTCMonth() + 1);
      m[3] = String(dt.getUTCDate());
      date = `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
    }
  }
  return { ...d, minutes: mins, date };
}

/** Clock state as minutes since 0000-01-01 (used to keep Foundry's world time in step). */
function absMinutes(d) {
  const m = /^(\d{1,5})-(\d{1,2})-(\d{1,2})$/.exec(String(d.date ?? ""));
  if (!m) return null;
  const days = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86400000;
  return days * 1440 + Number(d.minutes || 0);
}

async function save(patch) {
  if (!game.user.isGM) return;
  const before = data();
  const after = { ...before, ...patch };
  await game.settings.set(NC_SCOPE, KEY, after);
  // DM Rin: Foundry's world time follows the clock, so timed rules (Pharma once a day, effect durations) see it.
  const a = absMinutes(before);
  const b = absMinutes(after);
  const secs = a !== null && b !== null ? (b - a) * 60 + (Number(after.sec || 0) - Number(before.sec || 0)) : 0;
  if (secs) await game.time.advance(secs);
  if (after.date !== before.date) announceDate(after.date, before.date);
}

/** DM Rin: advance by seconds (3 s per combat round); minutes roll over, the rest is kept. */
export async function advanceSeconds(seconds) {
  const d = data();
  const total = Number(d.sec || 0) + Number(seconds || 0);
  const mins = Math.floor(total / 60);
  const next = shift(d, mins);
  await save({ ...next, sec: ((total % 60) + 60) % 60 });
}

function place() {
  if (!el) return;
  // V14 lists scenes in a column next to the controls: sit just right of it, at the top.
  const nav = document.getElementById("scene-navigation") ?? document.getElementById("navigation");
  const ctrls = document.getElementById("scene-controls")?.getBoundingClientRect();
  let left = ctrls && ctrls.width ? ctrls.right + 14 : 110;
  if (nav?.offsetParent) {
    const rights = [nav, ...nav.querySelectorAll("li, a, .ui-control")].map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.height).map((r) => r.right);
    if (rights.length) left = Math.max(left, ...rights) + 14;
  }
  el.style.left = `${left}px`;
  el.style.top = "16px";
  Hooks.callAll("dmbClockPlaced");
}

function render() {
  if (!shown() || !canvas?.scene) {
    el?.remove();
    el = null;
    return;
  }
  if (!el || !el.isConnected) {
    el = document.createElement("div");
    el.id = "dmb-clock";
    document.body.append(el);
    el.addEventListener("click", onClick);
  }
  const d = data();
  const h = Math.floor(d.minutes / 60);
  const min = d.minutes % 60;
  const night = h < 6 || h >= 19;
  const w = WEATHER[d.weather] ?? WEATHER.clear;
  const icon = night && w.night ? w.night : w.icon;
  const hours = [];
  for (let i = -3; i <= 3; i++) hours.push((h + i + 24) % 24);
  const name = canvas.scene.navName || canvas.scene.name;
  el.classList.toggle("gm", game.user.isGM);
  el.innerHTML = `
    <div class="ck-mark"><svg viewBox="0 0 44 44" aria-hidden="true"><path class="o" d="M8 2 H36 L42 8 V36 Q42 42 36 42 H8 L2 36 V8 Z"/><circle class="r" cx="22" cy="22" r="13"/><path class="hand" d="M22 22 L22 12" style="transform:rotate(${(d.minutes / 1440) * 720}deg)"/><path class="hand m" d="M22 22 L29 22" style="transform:rotate(${min * 6 - 90}deg)"/></svg></div>
    <div class="ck-main">
      <div class="ck-name">${esc(name)}</div>
      <div class="ck-line">
        <span class="ck-time">${pad(h)}<i>:</i>${pad(min)}</span>
        <span class="ck-sep"></span>
        <span class="ck-date">${esc(fmtDate(d.date))}</span>
        <span class="ck-sep"></span>
        <span class="ck-temp ${d.temp >= 35 ? "hot" : d.temp <= 0 ? "cold" : ""}">${Number(d.temp)}°C</span>
        <span class="ck-wx ${w.warn ? "warn" : ""}" data-tooltip="${esc(T(w.label))}"><i class="fas ${icon}"></i> ${esc(T(w.label))}</span>
      </div>
      <div class="ck-ruler" style="--m:${(min / 60) * 100}%">${hours.map((x, i) => `<span class="${i === 3 ? "now" : ""}">${pad(x)}</span>`).join("")}</div>
    </div>
    <a class="ck-cal" data-act="calendar" data-tooltip="${esc(T("Calendar"))}"><i class="fas fa-calendar-days"></i></a>
    ${game.user.isGM ? `<div class="ck-gm"><a data-step="-60">−1h</a><a data-step="-10">−10m</a><a data-step="10">+10m</a><a data-step="60">+1h</a><a data-act="edit" data-tooltip="${esc(T("Edit time, weather, rest and travel"))}"><i class="fas fa-sliders"></i></a></div>` : ""}`;
  place();
}

function onClick(ev) {
  const a = ev.target.closest("[data-step], [data-act]");
  if (!a) return;
  ev.preventDefault();
  if (a.dataset.act === "calendar") return openCalendar();
  if (!game.user.isGM) return;
  if (a.dataset.step) save(shift(data(), Number(a.dataset.step)));
  else if (a.dataset.act === "edit") openEditor();
}

function openEditor() {
  if (editor) {
    editor.remove();
    editor = null;
    return;
  }
  const d = data();
  editor = document.createElement("form");
  editor.id = "dmb-clock-edit";
  editor.innerHTML = `
    <label><span>${esc(T("Time"))}</span><input type="time" name="time" value="${pad(Math.floor(d.minutes / 60))}:${pad(d.minutes % 60)}"></label>
    <label><span>${esc(T("Date"))}</span><input type="text" name="date" value="${esc(d.date)}" placeholder="2045-10-22"></label>
    <label><span>${esc(T("Temperature"))} °C</span><input type="number" name="temp" value="${Number(d.temp)}" min="-40" max="60"></label>
    <label><span>${esc(T("Weather"))}</span><select name="weather">${Object.entries(WEATHER).map(([k, w]) => `<option value="${k}" ${k === d.weather ? "selected" : ""}>${esc(T(w.label))}</option>`).join("")}</select></label>
    <div class="ce-adv"><span>${esc(T("Pass time"))}</span>
      <a data-adv="480" data-tooltip="${esc(T("A night's sleep"))}">+8h</a>
      <a data-adv="1440" data-tooltip="${esc(T("A full day of rest (REST heals BODY per day)"))}">+1 ${esc(T("day"))}</a>
      <a data-adv="10080">+1 ${esc(T("week"))}</a></div>
    <label><span>${esc(T("Travel / other"))}</span><span class="ce-travel"><input type="number" name="advN" value="1" min="0" step="1"><select name="advU"><option value="1">${esc(T("minutes"))}</option><option value="60" selected>${esc(T("hours"))}</option><option value="1440">${esc(T("days"))}</option></select><a data-adv-custom>${esc(T("Go"))}</a></span></label>
    <div class="ce-btns"><button type="submit">${esc(T("Save"))}</button><button type="button" data-close>${esc(T("CANCEL"))}</button></div>`;
  document.body.append(editor);
  const r = el?.getBoundingClientRect();
  if (r) {
    editor.style.left = `${r.left}px`;
    editor.style.top = `${r.bottom + 8}px`;
  }
  editor.addEventListener("click", async (ev) => {
    if (ev.target.closest("[data-close]")) {
      editor.remove();
      editor = null;
      return;
    }
    // DM Rin: rest / travel advance the clock (and Foundry's world time) from where it is now.
    const adv = ev.target.closest("[data-adv]");
    const custom = ev.target.closest("[data-adv-custom]");
    if (!adv && !custom) return;
    ev.preventDefault();
    const f = new FormData(editor);
    const mins = adv ? Number(adv.dataset.adv) : Math.round(Number(f.get("advN") || 0) * Number(f.get("advU") || 1));
    if (mins > 0) await save(shift(data(), mins));
    editor.remove();
    editor = null;
  });
  editor.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = new FormData(editor);
    const [hh, mm] = String(f.get("time") || "00:00").split(":").map(Number);
    await save({ minutes: ((hh || 0) * 60 + (mm || 0)) % 1440, date: String(f.get("date") || d.date).trim(), temp: Number(f.get("temp")) || 0, weather: String(f.get("weather") || "clear") });
    editor.remove();
    editor = null;
  });
}

export function registerSceneClock() {
  Hooks.once("init", () => {
    game.settings.register(NC_SCOPE, KEY, { scope: "world", config: false, type: Object, default: DEFAULT, onChange: () => render() });
    game.settings.register(NC_SCOPE, SHOW, {
      name: "DM Bank: Scene clock (top left)",
      hint: "Shows the scene name, in-game time, date, temperature and weather. The GM clicks it to change them.",
      scope: "client",
      config: true,
      type: Boolean,
      default: true,
      onChange: () => render(),
    });
    game.settings.register(NC_SCOPE, ROUNDS, {
      name: "DM Bank: Combat rounds move the clock",
      hint: "Each new combat round adds 3 seconds to the scene clock (Core p.126).",
      scope: "world",
      config: true,
      type: Boolean,
      default: true,
    });
    game.settings.register(NC_SCOPE, WORLD, {
      name: "DM Bank: Scene clock for everyone",
      hint: "GM switch: turn the scene clock (time, date, weather) off for the whole table. Each player can also hide it just for themselves with the setting above.",
      scope: "world",
      config: true,
      type: Boolean,
      default: true,
      onChange: () => render(),
    });
  });
  Hooks.once("ready", () => {
    render();
    window.addEventListener("resize", place);
    game.cprClock = { get: data, set: save, advance: (m) => save(shift(data(), m)), advanceSeconds, calendar: openCalendar };
  });
  Hooks.on("canvasReady", () => render());
  // DM Rin: each combat round is 3 seconds (Core p.126); the active GM moves the clock.
  Hooks.on("updateCombat", (combat, changed, options) => {
    if (!game.users.activeGM?.isSelf || !("round" in changed)) return;
    const before = Number(combat.previous?.round ?? 0);
    const rounds = Number(changed.round) - before;
    if (rounds > 0 && before > 0 && game.settings.get(NC_SCOPE, ROUNDS) !== false) advanceSeconds(rounds * 3);
  });
  Hooks.on("updateScene", (s) => {
    if (s.id === canvas.scene?.id) render();
  });
  for (const h of ["renderSceneNavigation", "renderSceneControls", "collapseSceneNavigation"]) Hooks.on(h, () => setTimeout(place, 50));
}
