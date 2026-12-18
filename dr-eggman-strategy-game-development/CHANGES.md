# Changelog — Eggman Empire: Chaos Sovereign (Update v3)

## 1. World Map Fix (Under Westopolis & Global Alpha Rebuild)
- **Root cause:** The original `World Map (NO MARKS) Big island last revision.png` uses a true **RGBA alpha channel** where oceans, bays, and lakes are transparent (`alpha = 0`) and faint blue grid lines are semi-transparent (`alpha <= 64`). An earlier RGB-only hole-filling pass (`< 2500 px`) pinched off the narrow bay mouth south of Westopolis (`u≈0.208, v≈0.423`) and left a black-and-blue grid glitch patch on land, plus a smaller glitch near Soleanna.
- **Fix:** Rebuilt `src/assets/world_albedo.jpg` and `src/assets/world_data.png` directly from the original PNG's alpha channel (`alpha >= 145`), iteratively dilated clean land albedo into the ocean margin, and regenerated the 5/7 Chamfer SDF & elevation map.
- **Result:** The full bay under Westopolis, the gulf beside Soleanna, and the eastern desert crater are restored with razor-sharp coastlines, zero grid artifacts, zero cyan halos, and `0` pitch-black land pixels. All 41 surface/ocean locations (44 total with orbital/sky) were verified against the new mask with 0 misplacements.

## 2. Death Egg Blackout Repair Minigames + Settings Toggle
- Added `src/components/BlackoutMinigames.tsx` with 3 interactive, skill-based emergency repair minigames (solving a node repairs it **for free** — `0` Rings / `0` Scrap):
  1. **Node 01 — Auxiliary Power Bus (Wire Patch Matrix):** Connect 4 scrambled voltage buses (`+12V`, `HV-2`, `AUX`, `GND`) left-to-right with live SVG glowing conduits.
  2. **Node 02 — Chaos Resonance Purge (Phase Lock):** Lock 3 oscillating frequency needles inside moving green harmonic bands (click `LOCK PHASE` or press `Space`).
  3. **Node 03 — Orbital Core Ignition (3×3 Sequence Keypad):** Watch and repeat the reactor ignition pulse sequence (with a `REPLAY` button).
- Recalling Dr. Eggman to the Death Egg during blackout makes all 3 minigames easier (1 pre-wired conduit, wider/slower phase bands, 3-step sequence instead of 4) — or keeps the `-50%` discount in Buy-to-Fix mode.
- Added **`SettingsModal`** (`src/components/Modals.tsx`), accessible from the Title Screen, top HUD bar, **and directly inside the Blackout terminal** (gear icon `⚙`), persisted to `localStorage` (`eggman_sovereign_settings_v1`):
  - **Repair Minigames (ON/OFF):** Flip OFF anytime to use the classic instant Buy-to-Fix system.
  - **Auto-Attack New Armies (ON/OFF)**
  - **Audio & Synth FX (ON/OFF)**
  - **Language (RU/EN)** (also kept as a 1-click button in the top bar)
  - **Clear Saved Campaign** (with confirmation)

## 3. Secret Sol Emeralds (7) & Master Emerald Systems
- **Sol Emeralds (completely hidden until you obtain your first one):**
  - Added 7 canon-colored rectangular emerald-cut **Sol Emeralds** (`SolEmeraldSvg` in `src/components/Art.tsx`, `SOL_EMERALD_DEFS` in `src/game/data.ts`), each granting `+15–20 Power` and a unique empire bonus (ATK, Science, Rings, Assembly, unit speed, Intel, core stability).
  - Blaze spawns physically carrying a Sol Emerald in `ev_sol_rift` (and the blazing rift itself can yield one if challenged). Defeating Blaze or claiming a Sol Rift steals your first Sol Emerald, triggers the `sol_emerald_first` discovery cutscene, and reveals:
    - A **second Sol Emeralds row** directly underneath the Chaos Emeralds strip in the top HUD (`X/7`).
    - A **Sol Emeralds vault gallery** inside the Death Egg panel.
    - New once-in-a-lifetime Sol Rift events (`ev_sol_surge_shamar`, `ev_sol_flare_adabat`) and Blaze retrieving subsequent Sol Emeralds from the Sol Dimension after recovering from cooldown.
    - Alternate Phase V victory: `5+` Chaos Emeralds **or** `5+` Sol Emeralds can fire the Subjugation Beam.
  - Before discovery, Blaze's gem is referred to only as a "mysterious blazing crystal" and zero Sol Emerald UI is rendered.
- **Master Emerald (completely hidden until you actually steal it):**
  - Added large iconic `MasterEmeraldSvg` (`src/components/Art.tsx`).
  - Can be stolen by **conquering Angel Island** or investigating the unguarded altar during `ev_knuckles_away`. (Angel Island's 3D floating crystal also visually disappears once stolen.)
  - Stealing it triggers the `master_emerald_stolen` cutscene, places the **larger Master Emerald icon to the right** of the Emeralds UI in the top HUD, installs it in the center of the Death Egg vault (`+60 Power`, `+20%` all Badnik ATK, `-50%` stability drain after discovery), and sets `knucklesVendetta = 100` (unlocking `ev_knuckles_fury`).
- **Emeralds HUD Click:** Clicking the Emeralds widget in the top bar (and mobile bar) now opens the **Death Egg** menu directly instead of the Intel tab.

## 4. Zero-Spoiler First Blackout & 5 New Death Egg Techs
- Removed all pre-discovery spoilers across `intro`, `first_emerald`, `EmeraldStorageModal`, `DeathEggPanel`, `LocationDrawer`, `LabPanel`, and `ev_cubot_espresso`:
  - Storage modal & Death Egg now display **`X/7`** (not `1/1`) with all 7 open slots before the first overload.
  - Removed the Stability meter, Dampener buttons, `RAW` clamp labels, and `CLASSIFIED` Lab placeholder cards before overload occurs.
  - Surface Pillars of Light (e.g., Sonic & Shadow colliding) no longer spoil `discoveredOverload` — only actually overloading the Death Egg triggers the surprise white-flash blackout and `overload_discovery` dialogue.
  - After overload occurs, real safe capacity (`1 → 2 → 3 → 5 → 7`), Stability bar, Dampeners, and `Chaos Dampeners I & II` dynamically appear.
- Added **5 new Death Egg orbital technologies** in the Lab (`DEATH EGG & ORBIT` branch) and wired their mechanics into `src/game/engine.ts` (plus a live Orbital Modules checklist inside `DeathEggPanel`):
  1. `tractor_beam` (**Orbital Tractor Array**): `+70 Rings`, `+90 Scrap`/turn, `+30%` battle loot. Gates Phase II.
  2. `badnik_drop_pods` (**Orbital Drop Pods**): Launch any unit from Death Egg to anywhere in `1` turn + global `+15 HP`/turn repair.
  3. `egg_fleet_dock` (**Orbital Dreadnought Dock**): `+45 Assembly`/turn, max mobile armies `6 → 8`, `+20%` Egg Carrier ATK.
  4. `gravity_well` (**Orbital Gravity Well**): Slows long Hero & G.U.N. trips by `+1` turn.
  5. `eclipse_amplifier` (**Eclipse Super-Capacitor**): Orbital Strike cooldown `4 → 2` turns and `-75% DEF` (up from `-58%`). Gates Phase IV.
- Death Egg Phase II & IV also grant direct combat/economy bonuses (`+25 Assembly` and `+20% Army ATK`) alongside their reactor output so upgrading feels great before knowing about containment.

## 5. Riskier, Richer Narrative Events (`src/game/events.ts`)
- Replaced guaranteed 100% hero-tricking options with a **dynamic persuasion/bluff `% chance`** (`computeChoiceChance`, scaled by Eggman XP, Intel, and Sage, clamped `15%–90%`, plus `+35%` on Commander Tower's bluff if Death Egg Phase III is actually built).
- Added color-coded **`XX%`** badges on risky choices and **`SUCCESS` / `FAILED`** badges + SFX on epilogues, with real failure consequences (e.g., Sonic rushing your home base, Shadow dropping `-28` placation, Silver turning on you, Espio exposing you to G.U.N., Tails stealing `+20%` Tornado-X, Omega marching on Metropolis, Amy smashing `-200 DEF`).
- Expanded thin 1–2 choice events to **3–4 fitting options** and added special gated bonus choices (`[SAGE]`, `[METAL SONIC]`, `[DECOY]`).
- Added 3 new one-shot events (`ev_sol_surge_shamar`, `ev_sol_flare_adabat`, `ev_knuckles_fury`) and updated `InteractiveEventModal` + `advanceNarrativeLine` to support **multi-line epilogues**.
- Fixed a minor Cyrillic/Latin typo (`резонaнс` → `резонанс`) in `ev_sol_rift`.

## 6. Character Portraits & Icons on the Map (`src/components/WorldViewport.tsx`)
- Replaced all text initials (`EGG`, `S`, `MT`, `SH`, `G1`, `FF`, etc.) on map pins with **actual SVG character portraits and badges**:
  - Circular framed `PortraitSvg` for Eggman, Metal Sonic, Sage, Sonic, Tails, Knuckles, Amy, Shadow, Rouge, Omega, Vector, Espio, Blaze, and Silver.
  - `BadnikIcon` showing each army's strongest robot (with a crisp robot-count pip) and `egg_carrier` for the Egg Carrier.
  - New `GunCorpsBadge` (shield crest with `I / II / III`) for G.U.N. corps and `FlyingFortressIcon` for the G.U.N. Flying Fortress.
  - Added matching mini portraits/icons to the left-side squad dock in `src/App.tsx`.
  - Widened unit/rival fan radius around locations (`38px`) so larger circular portrait pins stay cleanly separated.

---

# Update v4 — Harder World, Team-Up Heroes & Debug Lab

## 1. Brutal Rebalance (Eggman is no longer a one-army wrecking ball)
- **Badniks are genuinely breakable:** Every Badnik's defensive contribution drops to `72%` and attack to `90%` whenever a real hero/G.U.N. unit is present (`getRosterPower`); the global roster multiplier is now `×0.78 ATK / ×0.85 DEF`.
- **Commanders nerfed:** Eggman base ATK `175 → 128`, Metal Sonic `340 → 260`, Egg Carrier `520 → 380` (`448` with Fleet Dock). Co-located Eggman support `+35% → +18%`, other army support `55% → 32%`.
- **Heroes & G.U.N. are dangerous:** `getRivalCombatPower` now scales `×1.18` in Act II and `×1.4` in Act III (was `1.1/1.22`), carries Emeralds at `×1.3`, gains faction project bonuses, and Knuckles/Shadow get up to `×1.35` when enraged.
- **Actual win chances lowered:** Both battle preview formulas now cap at `92%` (removed all guaranteed `100%` outcomes) and use a shallower slope (`42` instead of `52–56`). Starter army vs Central City now averages `~18%` win chance in a fresh campaign (was near-auto-win).
- **Casualties & fortifications up:** Expected losses use `58–72%` of the power ratio (was `46–58%`), caps raised to `84%`; newly captured sectors start at `34%` of their original garrison (was `42%`), G.U.N. cities regenerate `+26 garrison/turn` up to `145%` of base (was `+18/125%`), and Eggman's own garrison regenerates `+24/turn`.
- **Economy tightened:** Global income multiplier `1.18/1.0/0.85 → 1.05/0.82/0.62`, base Assembly `65 → 52`, unit upkeep `0.30 → 0.46 Rings/Badnik`, Egg Carrier upkeep `35 → 45`. Mass armies now cost real money.

## 2. Heroes & G.U.N. Attack as ONE Squad (never one by one)
- Added `getRivalSquadPower()`: all hostile rivals inside one sector combine their power and receive `+50%` for each additional member. A duel against Sonic when Tails is standing next to him now fights `900` PWR instead of `300` — verified in simulation.
- Rewrote the A-LIFE arrival loop with `resolvedRaidLocs`: a sector is raided **once per turn** by the full assembled squad; remaining arrivals neither trickle in separately nor split the battle. Defenders also face the whole squad, and every victorious/defeated squad member gets the correct cooldown.
- Heroes can liberate weakly held neutral towns back to neutral, G.U.N. recaptures sectors, and squads physically tear down base garrisons (`-45%` on success) rather than only adding a small damage marker.

## 3. Attack the Sector You Just Moved Into + Cancel Orders
- Arriving anywhere now leaves `actedThisTurn = false`, so **Eggman and every unit can immediately assault a hostile sector on the same turn they reach it** (auto-assault still works independently via the `⚔ AUTO` toggle).
- Added `cancelMove(state, unitId)`: cancel an in-flight order at any time — including multi-turn flights — with a full refund of the action and restored mission state. A red `✕` cancel button is shown on each moving unit in the left squad dock and an `✕ CANCEL` chip inside the Location Drawer.

## 4. Death Egg Under Siege (New Stealth Pressure System)
- Added `rivalProgress.deathEggRaid` (`0–100`), shown as a live red pressure meter in the Intel panel. It climbs when the Death Egg vaults multiple Chaos Emeralds, Sol Emeralds, and especially the Master Emerald, and decays when the vault is quiet.
- At `100%`, G.U.N. and the Heroes launch a coordinated orbital assault event: **`deathegg_raid`** with four meaningful options (ram with engines `[62%]`, jettison an Emerald decoy, `[SAGE]` navigation spoof, or tank the barrage) and real consequences for citadel garrison/stability.
- Raiders above `62%` pressure actively plot routes toward the Death Egg itself.

## 5. New Rival Units
- **G.U.N. Hunter-Unit** (`gun_hunter`): activates from turn 5 when alert is high; orbital Badnik-hunter mech (uses the Omega mechanical portrait on the map).
- **Dark Rogue** (`dark_rogue`): activates from turn 7 once you hold multiple Emeralds or discover Sol Emeralds; a mercenary who actively hunts your gems (Rouge portrait).
- Both have unique duel banter and participate in team-up raids.

## 6. Movable Sol Emeralds & Master Emerald + Cross-Realm incidents
- Added `assignSpecialGem()` — Sol Emeralds and the Master Emerald are now moved exactly like Chaos Emeralds between **Death Egg / Eggmobile / owned Generator bases** from the Death Egg panel, all with proper holder checks.
- Added `triggerGemInterference()`: mixing realms (Chaos + Sol + Master) inside the same vault or Eggmobile has an `82%` chance of a **violent dimensional incident** with a top-priority cutscene (`WHAT JUST HAPPENED?!`):
  - A Chaos Emerald can be physically ripped out into your Eggmobile (`-32` containment stability, reactor fault),
  - A Sol Emerald can be thrown into a new **public square-rift mystery** on the globe,
  - or the Master Emerald's gravity can crush the bridge (`-22 HP` to all units but `+180 Science`).
- These incidents interrupt all other queued story events immediately (urgent-front injection). Sol Emerald spectral points are visible in the Scanner filter only after discovery.

## 7. "The Guardian's Rock Vanished" — Master Emerald Heist Happens FIRST
- New one-shot global scandal `master_disappearance` (from turn 7) fires **before the player can ever steal it**: Orbot, Rouge and an furious Knuckles report that the Master Emerald vanished from Angel Island. Choices: chase the violet trail (spawns a timed public mystery), plant a fake trail on G.U.N. (`44%` bluff with real failure consequences), or ignore it.
- Investigating that trail completes the actual heist cutscene (`master_emerald_stolen`) — the HUD Master Emerald icon still only appears when the player **actually possesses it**, never merely when they learn about it.
- Blaze physically carries what looks like a **normal glowing Emerald** on the map before the player discovers Sol Emeralds (switching to the rectangular Sol gem only after discovery).

## 8. Shorter, Sharper Events
- Mystery clocks are compressed to `68%` of their old values (minimum 3 turns) and the main event director now fires after `1–2` turns instead of `2–3`, making the world feel far more urgent.

## 9. Debug Lab (Settings → Debug Lab)
- Added a debug section in `SettingsModal`, available while paused and while in a blackout:
  - `+5000` of every resource, `+1 Chaos Emerald`, `+1 Sol Emerald`, steal Master Emerald, trigger a real Blackout, and `+5 turns`.
  - One-click buttons to fire 17 story events (Intro, Overload, Sol discovery, Master heist/vanishing, Death Egg Raid, Pillars, Silver, Blaze, Amy, Tower, Omega, Act III, …).
- All debug actions go through the normal engine paths, so cutscenes, visibility and victory conditions behave identically to organic gameplay.
