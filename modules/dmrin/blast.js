/**
 * DM Rin: blast areas for explosives (Core Rulebook p.174).
 * Explosives damage everything in a 10 x 10 m area centred on the intended target square, with one
 * damage roll for all targets. A BLAST button on grenade / rocket damage cards (GM) marks that area as a
 * Region and selects every token inside, so the card's normal "apply damage to selected" does the rest.
 * Targets with REF 8+ may dodge by beating the attack Check (listed in the chat card).
 */
import { SCOPE, FLAG, esc, rinSetting, postCard, DialogV2 } from "./util.js";

const EXPLOSIVE = ["grenade", "rocket"];
const BLAST_METERS = 10;
// House ruling (user's choice 2026-12-07): tokens more than 5 m above or below the blast aren't caught.
const BLAST_HEIGHT_METERS = 5;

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

function blastToken(card) {
  const ids = [...card.querySelectorAll('[data-action="applyDamage"][data-scope="local"][data-token-id]')].map((a) => a.dataset.tokenId);
  const fromCard = ids.map((id) => canvas.tokens.get(id)).find(Boolean);
  return fromCard ?? [...game.user.targets][0] ?? null;
}

export async function placeBlast(card) {
  if (!canvas.scene) return;
  const centreToken = blastToken(card);
  let centre = centreToken?.center ?? null;
  if (centre) {
    // Core p.174: on a miss the GM decides where in the 10 x 10 m square around the target it landed.
    const hit = await DialogV2().wait({
      window: { title: "Blast" },
      content: `<p>Did the explosive hit its intended target (${esc(centreToken.name)})?</p>`,
      buttons: [
        { action: "hit", label: "Hit: centre on the target", default: true },
        { action: "miss", label: "Missed: pick where it landed" },
      ],
      rejectClose: false,
    });
    if (!hit) return;
    if (hit === "miss") {
      const half = (BLAST_METERS / 2 / canvas.scene.grid.distance) * canvas.scene.grid.size;
      const spot = await pickPoint();
      if (!spot) return;
      if (Math.abs(spot.x - centre.x) > half || Math.abs(spot.y - centre.y) > half) {
        ui.notifications.warn("A miss lands inside the 10 x 10 m square around the target; using the nearest point in it.");
      }
      centre = { x: Math.min(centre.x + half, Math.max(centre.x - half, spot.x)), y: Math.min(centre.y + half, Math.max(centre.y - half, spot.y)) };
    }
  }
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

  // Blast height: elevation is in scene units; the blast sits at the target token's elevation (or 0).
  const metresPerUnit = /ft|feet/i.test(canvas.scene.grid.units ?? "") ? 0.3048 : 1;
  const blastElev = centreToken?.document.elevation ?? 0;
  const maxGap = BLAST_HEIGHT_METERS / metresPerUnit;
  const inArea = canvas.tokens.placeables.filter((t) =>
    region.testPoint({ x: t.center.x, y: t.center.y, elevation: t.document.elevation ?? 0 })
  );
  const inside = inArea.filter((t) => Math.abs((t.document.elevation ?? 0) - blastElev) <= maxGap);
  const outOfReach = inArea.filter((t) => !inside.includes(t));
  canvas.tokens.releaseAll();
  inside.forEach((t) => t.control({ releaseOthers: false }));

  const dodgers = inside.filter((t) => Number(t.actor?.system?.stats?.ref?.value ?? 0) >= 8);
  const list = inside.length ? inside.map((t) => esc(t.name)).join(", ") : "nobody";
  postCard(
    "Blast area",
    `<p><b>${inside.length}</b> token(s) in the 10 x 10 m area: ${list}. They are now <b>selected</b>: use the damage card's lightning button to apply the damage to all of them (one roll).</p>
     ${outOfReach.length ? `<p>More than ${BLAST_HEIGHT_METERS} m above or below the blast, not caught: ${outOfReach.map((t) => esc(t.name)).join(", ")}.</p>` : ""}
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
