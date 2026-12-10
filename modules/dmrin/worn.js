/**
 * DM Rin: worn cyberware housings (Core p.347 Battleglove; Black Chrome p.37 MechaMan Smart Glove;
 * 12 Days of Gearmas Xtra-Dex Smart Glove). They are worn, not implanted, so (house ruling, chosen by
 * the user 2026-12-07):
 *  - options installed in them cause no Humanity Loss and don't lower max Humanity;
 *  - the housing is "worn" while it is installed on the actor (putting it on / taking it off is an Action);
 *    options in a housing that isn't worn don't apply their effects.
 * External linear frames are plain gear in the packs, so they already cost no Humanity.
 */

const WORN_NAMES = /battleglove|smart glove/i;

/** Is this item a worn housing (flag, or a known name for items made before the flag existed)? */
export function isWorn(item) {
  if (!item || item.type !== "cyberware") return false;
  const flag = item.getFlag?.(game.system.id, "dmrin.worn");
  if (flag !== undefined && flag !== null) return !!flag;
  return WORN_NAMES.test(item.name ?? "");
}

/** The item this one is installed in, up to the top (the actor's directly installed piece). */
export function topParent(item) {
  let current = item;
  const seen = new Set();
  while (current?.actor && !seen.has(current.id)) {
    seen.add(current.id);
    const parent = current.actor.items.get(current.system?.installedIn?.[0]);
    if (!parent) return current;
    current = parent;
  }
  return current;
}

/** Is this cyberware inside (or itself) a worn housing? */
export function inWornHousing(item) {
  let current = item;
  const seen = new Set();
  while (current && !seen.has(current.id)) {
    if (isWorn(current)) return true;
    seen.add(current.id);
    current = current.actor?.items.get(current.system?.installedIn?.[0]);
  }
  return false;
}

/** Let a worn housing hold Cyberarm options (the Battleglove in the packs only took upgrades). */
export async function allowCyberwareIn(housing) {
  const allowed = housing?.system?.installedItems?.allowedTypes ?? [];
  if (!isWorn(housing) || allowed.includes("cyberware")) return;
  await housing.update({ "system.installedItems.allowedTypes": [...allowed, "cyberware"] });
}
