/**
 * DM Rin: calendar panel for the scene clock (chosen by the user 2026-12-07).
 *  - Month view of the clock's date; everyone can open it from the clock (calendar icon).
 *  - The GM adds events and notes to dates (public, or GM only); players see the public ones.
 *  - The GM can jump the clock to a day. When the clock reaches a day with events, a chat card lists them.
 * Events live in the world setting dmrin.calendarEvents: [{ id, date: "YYYY-MM-DD", title, note, gmOnly }].
 */
import NetWindow from "../dmbank/net/app-base.js";
import { SCOPE, esc, postCard } from "./util.js";

const EVENTS = "dmrin.calendarEvents";
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const pad = (n) => String(n).padStart(2, "0");
const iso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;

function parse(date) {
  const m = /^(\d{1,5})-(\d{1,2})-(\d{1,2})$/.exec(String(date ?? ""));
  return m ? { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) } : null;
}

export function calendarEvents() {
  try {
    return game.settings.get(SCOPE(), EVENTS) ?? [];
  } catch (err) {
    return [];
  }
}
const visible = (e) => game.user.isGM || !e.gmOnly;
const clockDate = () => game.cprClock?.get()?.date ?? "2045-10-22";

class CalendarPanel extends NetWindow {
  static DEFAULT_OPTIONS = {
    id: "dmrin-calendar",
    classes: ["nc-netwin", "dmrin-calendar"],
    window: { title: "CALENDAR", icon: "fas fa-calendar-days", resizable: true },
    position: { width: 760, height: 620 },
  };

  constructor() {
    super();
    const c = parse(clockDate()) ?? { y: 2045, m: 10, d: 22 };
    this.view = { y: c.y, m: c.m };
    this.selected = iso(c.y, c.m, c.d);
  }

  async buildHTML() {
    const gm = game.user.isGM;
    const today = clockDate();
    const { y, m } = this.view;
    const first = new Date(Date.UTC(y, m - 1, 1));
    const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const lead = (first.getUTCDay() + 6) % 7; // Monday first
    const evs = calendarEvents().filter(visible);
    const byDate = {};
    for (const e of evs) (byDate[e.date] ??= []).push(e);
    let cells = "";
    for (let i = 0; i < lead; i++) cells += '<div class="cal-cell cal-pad"></div>';
    for (let d = 1; d <= days; d++) {
      const date = iso(y, m, d);
      const list = byDate[date] ?? [];
      cells += `<a class="cal-cell ${date === today ? "today" : ""} ${date === this.selected ? "sel" : ""} ${list.length ? "has" : ""}" data-a="pick" data-date="${date}">
          <b>${d}</b>${list
            .slice(0, 3)
            .map((e) => `<span class="cal-chip ${e.gmOnly ? "gm" : ""}">${esc(e.title)}</span>`)
            .join("")}${list.length > 3 ? `<span class="cal-more">+${list.length - 3}</span>` : ""}
        </a>`;
    }
    const sel = (byDate[this.selected] ?? []).map(
      (e) => `<div class="cal-ev ${e.gmOnly ? "gm" : ""}">
          <div class="cal-ev-head"><b>${esc(e.title)}</b>${e.gmOnly ? '<em>GM ONLY</em>' : ""}${gm ? `<a data-a="del" data-id="${e.id}" data-tooltip="Delete"><i class="fas fa-trash"></i></a>` : ""}</div>
          ${e.note ? `<p>${esc(e.note)}</p>` : ""}
        </div>`
    );
    const form = gm
      ? `<form class="cal-add">
          <input type="text" name="title" placeholder="Event title" required>
          <textarea name="note" rows="2" placeholder="Notes (optional)"></textarea>
          <label><input type="checkbox" name="gmOnly"> GM only</label>
          <div class="cal-btns"><a class="ncd-btn" data-a="add"><i class="fas fa-plus"></i> ADD TO ${esc(this.selected)}</a>
          <a class="ncd-btn ncd-btn-ghost" data-a="goto" data-tooltip="Set the scene clock to this day (time of day is kept)"><i class="fas fa-clock"></i> JUMP CLOCK HERE</a></div>
        </form>`
      : "";
    return `<div class="cal">
        <nav class="cal-nav">
          <a data-a="prev"><i class="fas fa-chevron-left"></i></a>
          <b>${MONTHS[m - 1].toUpperCase()} ${y}</b>
          <a data-a="next"><i class="fas fa-chevron-right"></i></a>
          <a class="cal-today" data-a="today">TODAY: ${esc(today)}</a>
        </nav>
        <div class="cal-body">
          <div class="cal-grid">${DAYS.map((d) => `<span class="cal-dow">${d}</span>`).join("")}${cells}</div>
          <aside class="cal-side">
            <div class="ncd-sec">${esc(this.selected)}</div>
            <div class="cal-list" data-keep-scroll>${sel.join("") || '<div class="ncd-dim">Nothing on this day.</div>'}</div>
            ${form}
          </aside>
        </div>
      </div>`;
  }

  async onAction(a, el) {
    const gm = game.user.isGM;
    switch (a) {
      case "prev":
      case "next": {
        const step = a === "prev" ? -1 : 1;
        let { y, m } = this.view;
        m += step;
        if (m < 1) [y, m] = [y - 1, 12];
        if (m > 12) [y, m] = [y + 1, 1];
        this.view = { y, m };
        break;
      }
      case "today": {
        const c = parse(clockDate());
        if (c) {
          this.view = { y: c.y, m: c.m };
          this.selected = iso(c.y, c.m, c.d);
        }
        break;
      }
      case "pick":
        this.selected = el.dataset.date;
        break;
      case "add": {
        if (!gm) return;
        const f = this.element.querySelector("form.cal-add");
        const title = f.elements.title.value.trim();
        if (!title) return ui.notifications.warn("Give the event a title.");
        const ev = { id: foundry.utils.randomID(8), date: this.selected, title, note: f.elements.note.value.trim(), gmOnly: f.elements.gmOnly.checked };
        await game.settings.set(SCOPE(), EVENTS, [...calendarEvents(), ev]);
        break;
      }
      case "del":
        if (!gm) return;
        await game.settings.set(SCOPE(), EVENTS, calendarEvents().filter((e) => e.id !== el.dataset.id));
        break;
      case "goto": {
        if (!gm || !game.cprClock) return;
        await game.cprClock.set({ date: this.selected });
        break;
      }
      default:
        return;
    }
    this.render();
  }
}

export function openCalendar() {
  const existing = foundry.applications.instances.get("dmrin-calendar");
  if (existing) return existing.render({ force: true });
  return new CalendarPanel().render({ force: true });
}

/** When the clock moves onto days with events, list them in chat (GM client only). */
export function announceDate(date) {
  if (!game.user.isGM || !date) return;
  const list = calendarEvents().filter((e) => e.date === date);
  if (!list.length) return;
  const pub = list.filter((e) => !e.gmOnly);
  const gmOnly = list.filter((e) => e.gmOnly);
  const fmt = (es) => `<ul>${es.map((e) => `<li><b>${esc(e.title)}</b>${e.note ? `: ${esc(e.note)}` : ""}</li>`).join("")}</ul>`;
  if (pub.length) postCard(`Today, ${date}`, fmt(pub));
  if (gmOnly.length) postCard(`Today, ${date} (GM only)`, fmt(gmOnly), { whisperGM: true });
}

export default function registerCalendar() {
  Hooks.once("init", () => {
    game.settings.register(SCOPE(), EVENTS, { scope: "world", config: false, type: Array, default: [], onChange: () => foundry.applications.instances.get("dmrin-calendar")?.render() });
  });
}
