# Vanguard Arena

A browser-playable first/third-person shooter preview, built with three.js
(classic `<script>` tags, no build step, global `VA` namespace). It's a
stand-in preview for a planned native mobile shooter — graphics styled
between Fortnite and Apex Legends, original characters, first/third-person
toggle, multiple weapons and grenades, selectable operators, and three game
modes (Survival, Blitz, Boss Rush).

## Running it

This is a static site with no build step. Serve the folder with any static
HTTP server and open it, for example:

```
npx serve .
# or
python3 -m http.server 8000
```

Then open the printed URL in a browser. A local three.js engine is loaded
from local `lib/` (three r128 + postprocessing bundled), so the game runs offline.

## Layout

- `index.html` — boot script, global `VA` state/settings/bus, script load order.
- `js/world.js` — renderer, scene, arena geometry, dressing, atmosphere, bullet decals.
- `js/player.js` — first/third-person controller, weapons, grenades, characters, viewmodel.
- `js/enemies.js` — enemy roster, waves, health bars, death effects, boss fights.
- `js/pickups.js` — healing/ammo/grenade pickups, spawn logic.
- `js/ui.js` — HUD, home screen, settings, touch controls.
- `js/gore.js`, `js/emotes.js`, `js/hudedit.js` — gore near the Mimic, the emote menu, and the HUD layout editor (details below).
- `CONTRACT.md` — the interface contract these modules were built against (useful background on module boundaries and pending/known gaps).

## Status

Built iteratively across many rounds; never tested in a real browser during
development (no sandboxed browser was available), only checked for valid
JavaScript (`node --check`) at every step. Expect some rough edges, especially
around the third-person body/weapon pose.

## `unreal/VanguardArena/`

A separate, parallel effort: a from-scratch Unreal Engine 5.4 C++ gameplay
skeleton (operator data assets, health/ability components, a shared
third-person character base class, four operator subclasses, lobby/match game
modes) built from a formal UE5 design specification. It shares this project's
operator names, classes, and colors but is otherwise independent of the
three.js code above — no meshes, animations, levels, or UI were produced for
it (no 3D tooling or Unreal Engine installation was available to build it
with), and none of its code has been compiled or tested. See
`unreal/VanguardArena/DESIGN_NOTES.md` for the full, specific list of what
works, what's unverified, and what's genuinely missing before it would run.

## Server-side camelRun agent

`scripts/camelrun-agent.mjs` is a server-side Node script that uses the Claude
Managed Agents-compatible camelRun API (beta `managed-agents-2026-04-01` via
`@anthropic-ai/sdk`, base URL `https://run.camelai.com/anthropic`). It creates
a cloud environment, an agent and a session, sends a user message, requires an
`agent.message` and a clean `end_turn` idle (no `session.error`), then sends a
follow-up in the same session and checks the agent recalls the codeword from
the first turn.

Set `CAMELRUN_API_KEY` to a camelRun tenant key (`cr_live_...`, see
`.env.example`), for example in a git-ignored `.env.local`. The agent uses
`claude-sonnet-5-5` by default; set `CAMELRUN_AGENT_MODEL` to another camelRun
model id if your plan covers a different model. Then run the script with the
project's dependencies installed:

```
npm run camelrun:agent
```


## Added on branch `claude/mimic-offline-pwa`
- **The Mimic** (wave 3+): a silhouette that replays your exact footsteps with a delay that shrinks as you progress. Hits rewind it; it never counts toward wave clear. `js/fear.js` adds the desaturation, heartbeat and warning text.
- New enemies: Gnocco (dash), Cannolo (3-shot fan), Polpetta (splits).
- Offline PWA: bundled `lib/`, `fonts/`, `icons/`, `manifest.webmanifest`, `sw.js`.
- Android: `npm i -D @capacitor/core @capacitor/cli @capacitor/android && node scripts/make-www.mjs && npx cap add android && npx cap sync` (config in `capacitor.config.json`).
- `unreal-claude-v2/` is an uncompiled UE 5.8 C++ sketch, separate from `unreal/VanguardArena`.

## Pets (`js/pets.js`)
- **Fuzzo** (striped fuzz monster): Pounce leap-and-slam attack (38 dmg area), passive Thick Fur (slow shield regen), skill **Z / ROAR** stuns and damages everything within 10m (14s cooldown).
- **Gawker** (stalk-neck eyeball): Gaze beam (continuous damage on nearest enemy), passive Third Eye (+12% move speed), skill **B / STARE** freezes and hits everything in front (16s cooldown).
- On mobile, tap the ROAR / STARE badges bottom-left. The existing pet drone is unchanged.

## Noir Plush look (`js/style.js`)
Whole-game dark studio grade (desaturated world, bone-white and blood-red UI, vignette, film grain), matching the plush-monster art direction. The game starts in the original bright look; press **N** to switch the Noir grade on or off (it remembers your choice). Ideas: `IDEAS-NOIR.md`.

## Blood (`js/blood.js`)
Getting hit splatters blood on the screen, which then runs down the lens. Below about half health the screen edge goes wet red and keeps dripping.

## Story and progression (`js/story.js`, `STORY.md`)
You start alone. Pip the drone joins at wave 2, Gawker at wave 4 and Fuzzo at wave 6, each with a short story card. The Collector speaks at waves 8 and 10. Controls: **F** pat the drone, **B** Gawker's STARE, **Z** Fuzzo's ROAR, **K** plush skins, **H** flashlight mode, **N** original look.

Pets join drowsy. Their skills only wake after you kill the superboss **The Nightwarden** (wave 8) and pick up **The Lullabell**.

## Fur (`js/pets.js`)
Pets use thousands of instanced curly strands, curled and swayed in the vertex shader. A spring makes the fur lag behind movement, overshoot and settle, and flare when a pet pounces, roars or stares. Strand count is reduced on phones. Textures for skin and eyes are 512 pixels.

## Crouch and slide (`js/player.js`)
Hold **C** or **Ctrl** to crouch (lower, slower, tighter spread, lower hit zone; it stays crouched under a low ceiling). Tap crouch while running to **slide**: a speed burst that fades out over about 0.9 seconds, steerable a little, slides under low gaps and dodges chest-high shots. Sliding into an enemy tackles it for 22 damage and a short stun. There is a short cooldown between slides. On touch there is a **CROUCH** button next to GREN.

## Emotes (`js/emotes.js`)
Press **E** (or tap **EMOTE**), then **1-6** or tap: Wave, Bow, Clap, Cheer, Thumbs Up, Dance. The camera swings in front of your operator while it performs; Dance loops. Moving, shooting, aiming, jumping, ducking, reloading, switching weapons or taking a hit cancels the emote, and you can't start one in the air or while sliding. When the online character (Ara) is loaded the emote clips are requested from it and the built-in poses are the fallback.

## Gore near the Mimic (`js/gore.js`, `js/blood.js`, `js/fear.js`)
The game looks bright and clean until the Mimic's shadow gets close. The closer it is, the more the screen fills with bloodshot veins, red drips from the top edge and splatters; the fear vignette turns blood red; the Mimic leaves bloody boot prints along the path it copies from you and drips from its hands. Moving away lets it fade. Getting hit still splatters the lens as before.

## HUD layout editor (`js/hudedit.js`)
Open **HUD LAYOUT** from the main menu or the pause menu (the game stays frozen behind it). Drag any piece to move it, use the slider (or **+ / -**) to resize it, **HIDE / SHOW**, **RESET PIECE** or **RESET ALL**. Arrow keys nudge the selected piece (Shift for bigger steps), **H** hides, **R** resets, **Esc** is DONE. The toolbar can be dragged out of the way and folded; picking a piece from the chip list moves the toolbar off it. Layouts are saved separately for landscape and portrait. PAUSE can be moved and resized but never hidden. Needs a browser with the CSS `translate` and `scale` properties (any recent Chrome, Safari or Firefox).
