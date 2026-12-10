# Changelog

All notable changes to DM Rin Night City Edition are listed here, followed by DM Bank Night City Edition's own history.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).
The in-game changelog compendium is upstream's and is not updated for this fork.

## 1.0.0 - 2026-12-11

First release of DM Rin Night City Edition. Page numbers refer to the Cyberpunk RED Core Rulebook.

### Added

- Rules helpers: Stabilize and Rest (p.222-223), spend IP on skills and Role Abilities (p.413), Multiclassing (p.144), Maker and Pharma Role helpers (p.148-150), monthly upkeep (p.378), Hazards (p.180-182), BLAST areas for explosives with a hit/miss landing spot (p.174), cover HP by material (p.182), ripperdoc surgery roll (p.226).
- Night Market generator on the book's d100 tables (p.338-340), and a Night Market window in the NET MARKET style that the GM can open to players.
- Cyberware: left and right panels for arms, legs, eyes and ears, a totals strip, a lock-on highlight, and worn housings (Battleglove, Smart Gloves) whose options cause no Humanity Loss (house rule).
- NET: several Netrunners in one run, Demons (p.213) with optional automatic turns, a deck rack with one tab per owned cyberdeck, and player jack-in on architectures the GM opens to them.
- Calendar panel with events, time that moves with combat rounds and rest/travel buttons, Foundry world time that follows the scene clock, and a switch to hide the clock for everyone.
- A new default mook sheet (COMBAT stat block plus the character panes) and a restyled classic mook sheet.
- Sheet HUD bars and stat pips, animated DV range rings and highlights.

### Changed

- Moving between floors in a NET Architecture costs no NET Action (p.199).
- Meeting Black ICE rolls Interface + Speed; if the ICE wins its effect hits at once; anti-program Black ICE attacks a Program's DEF; Kraken and Hellhound timing follow p.205-207. Skunk costs 500eb.
- Falling with two Cyberlegs, Pharma once-per-day limits, aimed-shot texts now follow the book.
- Bigger fire-mode buttons on the combat HUD.

### Fixed

- Armor SP did not drop when PCs or mooks took damage.
- Mouse-wheel scrolling on sheets and long item tabs; the skill hover icon (Font Awesome 7).

## DM Rin - before 1.0.0

### Based on

- [DM Bank Night City Edition](https://github.com/dm-bank-vtt/cyberpunk-red-core-dmbank) by DM Bank, `main` at commit 079600f (after 1.0.0).

### Changed

- New system id `cyberpunk-red-core-dmrin` and title "DM Rin Night City Edition", so it installs next to DM Bank's system. All compendium, flag, setting and template references use the new id.
- Manifest, download, issue and readme links point at https://github.com/TK-Rin/cyberpunk-red-core-dmrin. README and CREDITS credit DM Bank.

### Fixed

- Creating an Active Effect on an actor while its sheet was open failed with `Cannot read properties of undefined (reading 'mixins')`: effects were sent into the item-stacking code (`CPRActor#createEmbeddedDocuments`).
- No more "global Ruler" deprecation warning on world load: the Foundry V12 ruler fallback only reads the global `Ruler` when the V13+ ruler API is missing.

# DM Bank Night City Edition

## DM Bank 1.0.0 - 2026-11-24

### Based on

- [Cyberpunk RED Core v0.92.4](https://gitlab.com/cyberpunk-red-team/fvtt-cyberpunk-red-core/-/releases/v0.92.4) by The Project Red Team (GPL v3).

### Added

- Night City theme: red/black glass UI with cyan accents.
- Holographic character sheets with a boot-up animation and an optional 3D tilt.
- Cyberware body scan on the Cyber tab: install cyberware into slots on a holographic body.
- Skills with Quick Skills, a TRAINED ONLY filter and click-to-roll rows.
- Gear grid for weapons, armor and cyberdecks, with a detail panel and a loadout panel.
- INCOMING TRANSMISSION chat cards, hologram dice on roll cards, and roll requests.
- Token HUD turn rings and target reticles, a turn order bar with END TURN, and a combat HUD.
- Humanity automation: EMP follows Humanity, with an optional Cyberpsychosis takeover.
- Agent: the players list as a phone-style Agent.
- Netrunning: NET Architect, a NET overlay and a Virtuality AR view.
- Compendium sources as JSON in `src/packs/`, built with `npm run pack`.

### Fixed

- Foundry V14 save bug: skill levels, equip state, ammo, item amounts, cyberdeck rez and armor tracking changed on screen but were never saved.
- New worlds now record `dataModelVersion` 38 on their first start. Upstream leaves it at `"newCprWorld"`, so a later data migration would skip them.

### Changed

- Runs on Foundry V13–V14 (upstream v0.92.4 stops at V12).
- New name "DM Bank Night City Edition: for use with Cyberpunk RED" and the system id `cyberpunk-red-core-dmrin`, so it installs beside the official system.

### Removed

- The Q-Workshop branded Dice So Nice dice theme. Dice So Nice support and the colorsets "Blood over Chrome" and "Wet Work" remain.
- `images/Repo-Header.webp`.
- Upstream's setup background, replaced by DM Bank's own Night City background.

### Known limitations

- New worlds only. Worlds from the official Cyberpunk RED Core can't be moved yet; don't edit `world.json` by hand.
- Modules made only for `cyberpunk-red-core` don't show in worlds using this system until their authors add `cyberpunk-red-core-dmrin` to their manifest.
- Actor and item sheets are still ApplicationV1.
- Tested on Foundry V14 (build 368). Foundry V13 is supported but this release was not tested on it yet.
