# DM Rin Night City Edition

**A Foundry VTT system for use with Cyberpunk RED.** Free and unofficial. Foundry V13–V14.

DM Rin Night City Edition is a personal fork of **[DM Bank Night City Edition](https://github.com/dm-bank-vtt/cyberpunk-red-core-dmbank)** by **DM Bank**, which is itself a fork of **Cyberpunk RED Core v0.92.4** by The Project Red Team. Almost everything here is their work: the rules automation, compendia and sheets come from The Project Red Team, and the V13–V14 port and the Night City UI come from DM Bank. All credit for that goes to them. See [Credits & License](#credits--license).

> DM Rin Night City Edition is unofficial content provided under the Homebrew Content Policy of R. Talsorian Games and is not approved or endorsed by RTG. This content references materials that are the property of R. Talsorian Games and its licensees.
>
> This is an unofficial fan work and is not approved/endorsed by CD PROJEKT RED. Cyberpunk is a registered trademark of CD PROJEKT S.A.
>
> DM Rin Night City Edition, first release 2026-12-11. This is an unofficial fork of DM Bank Night City Edition (https://github.com/dm-bank-vtt/cyberpunk-red-core-dmbank), which is an unofficial fork of Cyberpunk RED Core v0.92.4 by The Project Red Team (https://gitlab.com/cyberpunk-red-team/fvtt-cyberpunk-red-core). It is not affiliated with or endorsed by DM Bank or The Project Red Team. Licensed under the GNU GPL v3; see [LICENSE](LICENSE). Third-party art, icons, maps and fonts are credited in [CREDITS-UPSTREAM.md](CREDITS-UPSTREAM.md) under their own terms. You need the Cyberpunk RED core rulebook to play.

![DM Bank Night City Edition](https://dm-bank-vtt.com/media/cyberpunk-red-core-dmbank/banner-1.webp)

## What DM Rin changes

The system id is `cyberpunk-red-core-dmrin`, so it installs next to DM Bank Night City Edition without clashing. Changes on top of DM Bank are listed in [CHANGELOG.md](CHANGELOG.md) under "DM Rin".

## Features (from DM Bank Night City Edition)

The screenshots below are DM Bank's, hosted on dm-bank-vtt.com.

- **Holographic character sheet**: translucent panels, scanlines, a boot-up animation and an optional 3D tilt.

  ![Holographic character sheet](https://dm-bank-vtt.com/media/cyberpunk-red-core-dmbank/banner-2.webp)

- **Cyberware body scan**: the Cyber tab shows a holographic body with a panel per system (Neuralware, Ocular, Auditory, Internal, Fashionware, Arms, External, Legs, Borgware). Click an empty slot to install matching cyberware; the system's own install rules and Humanity Loss rolls still apply.

  ![Cyberware body scan](https://dm-bank-vtt.com/media/cyberpunk-red-core-dmbank/banner-3.webp)

- **Skills with Quick Skills**: pin skills as roll buttons, filter to trained skills, click a row to roll.

  ![Skills with Quick Skills](https://dm-bank-vtt.com/media/cyberpunk-red-core-dmbank/banner-4.webp)

- **Gear grid**: weapons, armor and cyberdecks as tiles with category chips, quality colours and a detail panel.

  ![Gear grid: weapons, armor, cyberdecks](https://dm-bank-vtt.com/media/cyberpunk-red-core-dmbank/banner-5.webp)

- **INCOMING TRANSMISSION chat cards**: plain messages arrive as calls, and roll cards get hologram dice.

  ![INCOMING TRANSMISSION chat cards](https://dm-bank-vtt.com/media/cyberpunk-red-core-dmbank/banner-6.webp)

- **Token HUD and combat tracker**: animated turn rings, target reticles, a turn order bar with END TURN, and a combat HUD that uses the system's own modifiers.

  ![Token HUD and combat tracker](https://dm-bank-vtt.com/media/cyberpunk-red-core-dmbank/banner-7.webp)

- **NET ARCHITECT**: the GM builds a NET Architecture floor by floor, from presets, a saved library or the core random tables.

  ![NET ARCHITECT: build the NET floor by floor](https://dm-bank-vtt.com/media/cyberpunk-red-core-dmbank/banner-12.webp)

- **NET RUN**: Netrunning plays out over the board, with the NET Actions, the architecture floors and the GM's run controls on screen.

  ![NET RUN: Netrunning on the board](https://dm-bank-vtt.com/media/cyberpunk-red-core-dmbank/banner-8.webp)

- **NET DECK and NET MARKET**: build the cyberdeck from program cards and buy programs when the GM opens the shop.

  ![NET DECK and NET MARKET program shop](https://dm-bank-vtt.com/media/cyberpunk-red-core-dmbank/banner-9.webp)

- **Roll request**: the GM calls for a skill or stat check and everyone rolls on the same hologram screen.

  ![Roll request: hologram group checks](https://dm-bank-vtt.com/media/cyberpunk-red-core-dmbank/banner-10.webp)

- **Combat HUD**: a shortcut bar for weapons, quick-use items, Evasion and Luck, with ammo, fire modes and range rings.

  ![Combat HUD shortcut bar](https://dm-bank-vtt.com/media/cyberpunk-red-core-dmbank/banner-11.webp)

Also: Humanity automation (EMP follows Humanity, with an optional Cyberpsychosis takeover), a Night City theme, and the fix for values that Foundry V14 never saved (skill levels, equip state, ammo, item amounts, cyberdeck rez, armor tracking). Most features have a switch in Configure Settings.

## Install

In Foundry: **Game Systems → Install System**, paste this into **Manifest URL**, and click Install:

```
https://github.com/TK-Rin/cyberpunk-red-core-dmrin/releases/latest/download/system.json
```

Then create a **new world** with DM Rin Night City Edition. Foundry V13 and V14 are supported; it is tested on V14.

## Existing worlds

Use a **new world**. Worlds made with DM Bank Night City Edition or the official Cyberpunk RED Core can't be moved to this system, because the system id is different.

**Don't edit `world.json` yourself** to switch a world over. The world opens, but its settings, situational modifiers, shops and compendium links silently break.

## For Module authors

Foundry matches Modules to systems by id, so a Module made only for the official `cyberpunk-red-core` does not show in worlds using this system. If your Module works with this system, add `cyberpunk-red-core-dmrin` next to `cyberpunk-red-core` in your `module.json`:

```json
"relationships": {
  "systems": [
    { "id": "cyberpunk-red-core", "type": "system" },
    { "id": "cyberpunk-red-core-dmrin", "type": "system" }
  ]
}
```

Compendium and document links use the system id too: `Compendium.cyberpunk-red-core-dmrin.<pack>…` and `systems/cyberpunk-red-core-dmrin/…`.

## Reporting bugs

Report bugs in this fork on [GitHub Issues](https://github.com/TK-Rin/cyberpunk-red-core-dmrin/issues). Include your Foundry version, the system version, whether the world is new, your active Modules and the console log (F12).

**Please don't report bugs in this fork to DM Bank or The Project Red Team.** They are not responsible for it.

## Credits & License

- **DM Bank Night City Edition** by **DM Bank** ([GitHub](https://github.com/dm-bank-vtt/cyberpunk-red-core-dmbank), [page](https://dm-bank-vtt.com/modules/cyberpunk-red-core-dmbank/)): the Foundry V13–V14 port, the Night City UI, the NET tools, the combat HUD and the README screenshots. This fork starts from DM Bank's source. If you like it, you can thank DM Bank on [Ko-fi](https://ko-fi.com/dmbank).
- The original system is **Cyberpunk RED Core** by The Project Red Team and contributors: almost everything that makes this system work is their work. See [CREDITS.md](CREDITS.md).
- Third-party art, icons, maps and fonts: [CREDITS-UPSTREAM.md](CREDITS-UPSTREAM.md) (upstream's v0.92.4 credits, verbatim, plus additions) and [fonts/OFL.txt](fonts/OFL.txt).
- What DM Bank changed from Cyberpunk RED Core, with dates: [CHANGES-FROM-UPSTREAM.md](CHANGES-FROM-UPSTREAM.md). What DM Rin changed from DM Bank: [CHANGELOG.md](CHANGELOG.md).
- **Source**: the compendium packs are built from the JSON in [`src/packs/`](src/packs) with `npm ci && npm run pack` (`npm run unpack` goes the other way). `main.css` is edited directly; its original LESS source is `src/less` at upstream's [`v0.92.4` tag](https://gitlab.com/cyberpunk-red-team/fvtt-cyberpunk-red-core/-/tree/v0.92.4/src/less).
- Licensed under the **GNU General Public License v3**; see [LICENSE](LICENSE).
