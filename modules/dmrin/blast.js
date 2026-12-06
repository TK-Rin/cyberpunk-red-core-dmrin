/**
 * DM Rin: blast areas for explosives (Core Rulebook p.174).
 * Explosives damage everything in a 10 x 10 m area centred on the intended target square, with one
 * damage roll for all targets. A BLAST button on grenade / rocket damage cards (GM) marks that area as a
 * Region and selects every token inside, so the card's normal "apply damage to selected" does the rest.
 * Targets with REF 8+ may dodge by beating the attack Check (listed in the chat card).
 */
import { SCOPE, FLAG, esc, rinSetting, postCard } from "./util.js";

const EXPLOSIVE = ["grenade", "rocket"];
const BLAST_METERS = 10;

/** Ask the user to click a point on the canvas. */
function pickPoint() {
  ui.notifications.info("Click the blast centre on the map (Esc to cancel).");
  return new Promise((resolve) => {
    const onDown = (event) => {
      cleanup();
      resolve(event.getLocalPosition(canvas.stage));
    };
    const onKey = (event) => {
      if (event.key !== "Escape") return;
      cleanup();
      resolve(null);
    };
    const cleanup = () => {
      canvas.stage.off("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
    canvas.stage.once("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
  });
}

function blastCentre(card) {
  const ids = [...card.querySelectorAll('[data-action="applyDamage"][data-scope="local"][data-token-id]')].map((a) => a.dataset.tokenId);
  const fromCard = ids.map((id) => canvas.tokens.get(id)).find(Boolean);
  const token = fromCard ?? [...game.user.targets][0];
  return token ? token.center : null;
}

export async function placeBlast(card) {
  if (!canvas.scene) return;
  let centre = blastCentre(card);
  if (!centre) centre = await pickPoint();
  if (!centre) return;
  const c = canvas.grid.getCenterPoint(centre);
  const side = (BLAST_METERS / canvas.scene.grid.distance) * canvas.scene.grid.size;
  const [region] = await canvas.scene.createEmbeddedDocuments("Region", [
    {
      name: "Blast (10 x 10 m)",
      color: "#ff2a3d",
      shapes: [{ type: "rectangle", x: c.x - side / 2, y: c.y - side / 2, width: side, height: side, rotation: 0 }],
      visibility: CONST.REGION_VISIBILITY.ALWAYS,
      flags: { [SCOPE()]: { [FLAG]: { blast: true } } },
    },
  ]);
  if (!region) return;

  const inside = canvas.tokens.placeables.filter((t) =>
    region.testPoint({ x: t.center.x, y: t.center.y, elevation: t.document.elevation ?? 0 })
  );
  canvas.tokens.releaseAll();
  inside.forEach((t) => t.control({ releaseOthers: false }));

  const dodgers = inside.filter((t) => Number(t.actor?.system?.stats?.ref?.value ?? 0) >= 8);
  const list = inside.length ? inside.map((t) => esc(t.name)).join(", ") : "nobody";
  postCard(
    "Blast area",
    `<p><b>${inside.length}</b> token(s) in the 10 x 10 m area: ${list}. They are now <b>selected</b>: use the damage card's lightning button to apply the damage to all of them (one roll).</p>
     ${dodgers.length ? `<p>REF 8+ may dodge by beating the attack Check: ${dodgers.map((t) => esc(t.name)).join(", ")}. Deselect anyone who dodges first.</p>` : ""}
     <p>Cover the blast can't destroy protects whoever is behind it; use the COVER button on the damage card.</p>
     <p><a class="dmrin-clear-blast" data-region-uuid="${region.uuid}"><i class="fas fa-eraser"></i> Remove the blast area</a></p>`,
    { whisperGM: true }
  );
}

export default function registerBlast() {
  Hooks.on("renderChatMessageHTML", (message, element) => {
    if (!rinSetting("blast") || !game.user.isGM) return;
    element.querySelectorAll(".dmrin-clear-blast").forEach((a) =>
      a.addEventListener("click", async () => (await fromUuid(a.dataset.regionUuid))?.delete())
    );
    const apply = element.querySelector('[data-action="applyDamage"][data-scope="global"]');
    if (!apply || !EXPLOSIVE.includes(apply.dataset.ammoVariety) || element.querySelector(".dmrin-blast")) return;
    const btn = document.createElement("a");
    btn.className = "dmrin-blast dmrin-card-btn";
    btn.dataset.tooltip = "Mark the 10 x 10 m blast area and select every token in it";
    btn.innerHTML = '<i class="fas fa-burst"></i> BLAST';
    btn.addEventListener("click", (event) => {
      event.preventDefault();
      placeBlast(element);
    });
    apply.after(btn);
  });
}
