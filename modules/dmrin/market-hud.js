/**
 * DM Rin: Night Market HUD. Any shop container opens in the NET MARKET look (card grid, category tabs).
 *  - Players pick which of their characters buys; the GM's client does the purchase (so players
 *    don't need Owner on the shop), using the shop sheet's own purchase rules (price, stock, ledger).
 *  - GM: open / close the market to players (they get Observer on it while open) and post a link card.
 */
import NetWindow from "../dmbank/net/app-base.js";
import { SCOPE, esc, rinSetting, asGM, onRelay, postCard } from "./util.js";

const OPEN_FLAG = "dmrin.marketOpen";
const TABS = [
  ["all", "ALL", null],
  ["weapon", "WEAPONS", ["weapon", "ammo"]],
  ["armor", "ARMOR", ["armor"]],
  ["cyberware", "CYBERWARE", ["cyberware"]],
  ["gear", "GEAR", ["gear", "cyberdeck", "itemUpgrade", "vehicle"]],
  ["program", "PROGRAMS", ["program"]],
  ["drug", "DRUGS", ["drug"]],
  ["clothing", "CLOTHING", ["clothing"]],
];
const TONE = { weapon: "atk", ammo: "atk", armor: "def", cyberware: "ice", program: "boost", cyberdeck: "deck", drug: "hw", clothing: "deck" };
const plain = (html) => String(html ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

export const isShop = (actor) => actor?.type === "container" && actor.getFlag(SCOPE(), "container-type") === "shop";
const isOpen = (shop) => !!shop.getFlag(SCOPE(), OPEN_FLAG);

/** Unit price as the shop sheet charges it (ammo is priced per 10, Core p.344). */
function unitPrice(item) {
  const p = Number(item.system.price?.market ?? 0);
  return item.type === "ammo" && !["grenade", "rocket"].includes(item.system.variety) ? p / 10 : p;
}

function buyers() {
  return game.actors.filter((a) => a.type === "character" && (game.user.isGM ? a.hasPlayerOwner || a.isOwner : a.isOwner));
}

class NightMarketHud extends NetWindow {
  static DEFAULT_OPTIONS = {
    classes: ["nc-netwin", "nc-netdeck", "dmrin-market"],
    window: { title: "NIGHT MARKET", icon: "fas fa-store", resizable: true },
    position: { width: 980, height: 720 },
  };

  constructor(shop) {
    super({ id: `dmrin-market-${shop.id}` });
    this.shop = shop;
    this.tab = "all";
    this.buyerId = game.user.character?.id ?? buyers()[0]?.id ?? "";
  }

  get title() {
    return `NIGHT MARKET // ${this.shop.name}`;
  }

  async buildHTML() {
    const shop = this.shop;
    const gm = game.user.isGM;
    const list = buyers();
    if (!list.some((a) => a.id === this.buyerId)) this.buyerId = list[0]?.id ?? "";
    const buyer = game.actors.get(this.buyerId);
    const eb = Number(buyer?.system.wealth?.value ?? 0);
    const open = isOpen(shop);
    const free = !!shop.getFlag(SCOPE(), "items-free");
    const items = shop.items.filter((i) => i.system.price !== undefined);
    const tabs = TABS.filter(([k, , types]) => !types || items.some((i) => types.includes(i.type)));
    if (!tabs.some(([k]) => k === this.tab)) this.tab = "all";
    const types = TABS.find(([k]) => k === this.tab)?.[2];
    const shown = items.filter((i) => !types || types.includes(i.type)).sort((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name));
    const cards = shown
      .map((i) => {
        const s = i.system;
        const amount = Number(s.amount ?? 1);
        const price = free ? 0 : unitPrice(i) * amount;
        const can = !!buyer && (open || gm) && eb >= price;
        const stats = [];
        if (i.type === "weapon") stats.push(["DMG", s.damage], ["ROF", s.rof]);
        if (i.type === "armor") stats.push(["SP", s.bodyLocation?.sp || s.headLocation?.sp]);
        if (i.type === "cyberware") stats.push(["HL", s.humanityLoss?.static], ["TYPE", s.type]);
        if (s.price?.category) stats.push(["", s.price.category]);
        return `<div class="ncd-card ncd-${TONE[i.type] ?? "hw"} ${can ? "" : "dim"}">
            <div class="ncd-band">${esc(i.type.toUpperCase())}${amount > 1 ? `<em>x${amount}</em>` : ""}</div>
            <div class="ncd-art"><img src="${esc(i.img)}" alt=""></div>
            <div class="ncd-name">${esc(i.name)}</div>
            <div class="ncd-stats">${stats.filter(([, v]) => v !== undefined && v !== "" && v !== null).map(([k, v]) => `<span>${k}<b>${esc(String(v).toUpperCase())}</b></span>`).join("")}</div>
            <div class="ncd-text">${esc(plain(s.description?.value).slice(0, 140))}</div>
            <div class="ncd-price">${price} eb</div>
            <div class="ncd-foot">
              <a class="ncd-btn" data-a="buy" data-id="${i.id}" ${can ? "" : "disabled"}><i class="fas fa-cart-shopping"></i> BUY</a>
              <a class="ncd-btn ncd-btn-ghost" data-a="view" data-id="${i.id}" data-tooltip="Details"><i class="fas fa-eye"></i></a>
            </div>
          </div>`;
      })
      .join("");
    const gmBar = gm
      ? `<div class="ncd-gmbar">
          <a class="ncd-tog ${open ? "on" : ""}" data-a="open"><i class="fas fa-power-off"></i> ${open ? "OPEN TO PLAYERS" : "CLOSED"}</a>
          <a class="ncd-tog" data-a="post" data-tooltip="Post a chat card players can click to open this market"><i class="fas fa-bullhorn"></i> POST LINK</a>
          <a class="ncd-tog" data-a="sheet"><i class="fas fa-table-list"></i> CLASSIC SHEET</a>
          <span class="ncd-dim">While open, players can see this shop (Observer) and buy with their own characters.</span>
        </div>`
      : "";
    const kinds = shop.getFlag(SCOPE(), "dmrin.nightMarket")?.kinds ?? [];
    return `<div class="ncd">
        <nav class="ncd-tabs">
          <a class="on"><i class="fas fa-store"></i> ${esc(shop.name.toUpperCase())} ${open ? '<b class="ncd-open">OPEN</b>' : '<b class="ncd-closed">CLOSED</b>'}</a>
          ${kinds.map((k) => `<span class="dmrin-mk-kind">${esc(k.toUpperCase())}</span>`).join("")}
          <span class="ncd-eb">
            <select data-k="buyer">${list.map((a) => `<option value="${a.id}" ${a.id === this.buyerId ? "selected" : ""}>${esc(a.name)}</option>`).join("") || "<option>No character</option>"}</select>
            <i class="fas fa-coins"></i> ${eb} eb
          </span>
        </nav>
        ${gmBar}
        <nav class="ncd-sub">${tabs.map(([k, l]) => `<a class="${this.tab === k ? "on" : ""}" data-a="tab" data-t="${k}">${l}</a>`).join("")}</nav>
        <div class="ncd-grid ncd-shop" data-keep-scroll>${cards || '<div class="ncd-dim">Sold out.</div>'}</div>
      </div>`;
  }

  async onAction(a, el) {
    const shop = this.shop;
    switch (a) {
      case "tab":
        this.tab = el.dataset.t;
        break;
      case "view":
        shop.items.get(el.dataset.id)?.sheet.render(true, { editable: false });
        return;
      case "buy":
        await asGM("marketBuy", { shopId: shop.id, itemId: el.dataset.id, buyerId: this.buyerId });
        return;
      case "open":
        if (!game.user.isGM) return;
        await setOpen(shop, !isOpen(shop));
        break;
      case "post":
        postCard(`Night Market: ${shop.name}`, `<p>The market is open.</p><p><a class="dmrin-btn dmrin-open-market" data-shop-id="${shop.id}"><i class="fas fa-store"></i> Open the Night Market</a></p>`);
        return;
      case "sheet":
        shop.sheet.render(true);
        return;
      default:
        return;
    }
    this.render();
  }

  async onInput(t) {
    if (t.dataset.k === "buyer") {
      this.buyerId = t.value;
      this.render();
    }
  }
}

async function setOpen(shop, open) {
  const ownership = { ...shop.ownership, default: open ? CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER : CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE };
  await shop.update({ ownership, [`flags.${SCOPE()}.${OPEN_FLAG}`]: open });
}

export function openMarket(shop) {
  if (!shop) return null;
  const existing = foundry.applications.instances.get(`dmrin-market-${shop.id}`);
  if (existing) return existing.render({ force: true });
  return new NightMarketHud(shop).render({ force: true });
}

/** GM side: check the request, then buy through the shop sheet's own purchase code. */
async function marketBuy({ shopId, itemId, buyerId }, userId) {
  const user = game.users.get(userId);
  const shop = game.actors.get(shopId);
  const buyer = game.actors.get(buyerId);
  const item = shop?.items.get(itemId);
  if (!user || !isShop(shop) || !buyer || !item) return;
  if (!user.isGM && (!isOpen(shop) || !buyer.testUserPermission(user, "OWNER"))) return;
  const sheet = shop.sheet;
  sheet.tradePartnerId = buyer.id;
  await sheet._purchaseItem(item, true);
}

function refresh(actor) {
  if (!actor) return;
  const shop = actor.type === "container" ? actor : null;
  for (const app of foundry.applications.instances.values()) {
    if (!(app instanceof NightMarketHud)) continue;
    if (app.shop === shop || app.buyerId === actor.id) app.render();
  }
}

export default function registerMarketHud() {
  onRelay("marketBuy", marketBuy);

  // Shop sheets get a MARKET button; Night Markets open straight in the HUD.
  Hooks.on("getActorSheetHeaderButtons", (sheet, buttons) => {
    if (!rinSetting("nightMarket") || !isShop(sheet.actor)) return;
    buttons.unshift({ label: "Market", class: "dmrin-market-hud", icon: "fas fa-store", onclick: () => openMarket(sheet.actor) });
  });

  // Chat link card: open the market.
  Hooks.on("renderChatMessageHTML", (message, html) => {
    html.querySelectorAll?.(".dmrin-open-market").forEach((btn) =>
      btn.addEventListener("click", (ev) => {
        ev.preventDefault();
        const shop = game.actors.get(btn.dataset.shopId);
        if (!shop?.testUserPermission(game.user, "OBSERVER")) return ui.notifications.warn("This Night Market is closed.");
        openMarket(shop);
      })
    );
  });

  const touch = (doc) => refresh(doc?.documentName === "Actor" ? doc : doc?.parent);
  Hooks.on("updateActor", touch);
  Hooks.on("createItem", touch);
  Hooks.on("updateItem", touch);
  Hooks.on("deleteItem", touch);
}
