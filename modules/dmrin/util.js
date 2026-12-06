/**
 * DM Rin: shared helpers for the QOL features (settings, GM relay, small DOM helpers).
 */

export const SCOPE = () => game.system.id;
export const FLAG = "dmrin";

export const esc = (s) => foundry.utils.escapeHTML?.(String(s ?? "")) ?? String(s ?? "");

/** Read a DM Rin world setting ("dmrin.<key>"). Defaults to true if it isn't registered yet. */
export function rinSetting(key) {
  try {
    return game.settings.get(SCOPE(), `dmrin.${key}`);
  } catch (err) {
    return true;
  }
}

export const DialogV2 = () => foundry.applications.api.DialogV2;

/** Read a DialogV2 button's form into a plain object. */
export function formObject(button) {
  const FDE = foundry.applications.ux.FormDataExtended;
  return new FDE(button.form).object;
}

/** Post a small DM Rin chat card. */
export function postCard(title, bodyHtml, { speaker, whisperGM = false } = {}) {
  const content = `<div class="dmrin-card"><header class="dmrin-card-title">${esc(title)}</header><div class="dmrin-card-body">${bodyHtml}</div></div>`;
  const data = { content, speaker: speaker ?? ChatMessage.getSpeaker() };
  if (whisperGM) data.whisper = ChatMessage.getWhisperRecipients("GM").map((u) => u.id);
  return ChatMessage.create(data);
}

/* ---------- GM relay: players ask the active GM to update documents they don't own ---------- */

const SOCKET = () => `system.${game.system.id}`;
const NS = "dmrin";
const handlers = {};

/** Register a GM-side handler for a relayed operation. */
export function onRelay(op, fn) {
  handlers[op] = fn;
}

/**
 * Run an operation as the GM. If this user is the active GM, run it here;
 * otherwise send it to the active GM over the system socket.
 */
export async function asGM(op, payload) {
  if (game.user.isActiveGM || game.users.activeGM?.isSelf) return handlers[op]?.(payload, game.user.id);
  if (!game.users.activeGM) {
    ui.notifications.warn("DM Rin: no GM is connected to apply this.");
    return null;
  }
  game.socket.emit(SOCKET(), { ns: NS, op, payload, userId: game.user.id });
  return null;
}

export function registerRelay() {
  Hooks.once("ready", () => {
    game.socket.on(SOCKET(), (msg) => {
      if (msg?.ns !== NS) return;
      if (!game.users.activeGM?.isSelf) return;
      handlers[msg.op]?.(msg.payload, msg.userId);
    });
  });
}

/** Load a DM Rin stylesheet at runtime (no world relaunch needed). */
export function loadStyle(file) {
  Hooks.once("init", () => {
    if ([...document.styleSheets].some((s) => s.href?.includes(file))) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = `systems/${game.system.id}/styles/${file}?v=${game.system.version}`;
    document.head.append(link);
  });
}
