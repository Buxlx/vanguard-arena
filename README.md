# Vanguard Arena

A browser-playable first/third-person shooter preview, built with three.js
(classic `<script>` tags, no build step, global `VA` namespace). It's a
stand-in preview for a planned native mobile shooter — graphics styled
between Fortnite and Apex Legends, original characters, first/third-person
toggle, multiple weapons and grenades, selectable operators, and five game
modes (Survival, Blitz, Boss Rush, Unplugged, Adventure).

This branch merges two lines of work: the Freebuff line (Adventure Acts I–VI
and bosses, UNPLUGGED, Fridge Notes, Ara battle emotes, performance pooling,
Juice, pointer-lock and touch-control fixes) and Claude's
`claude/mimic-offline-pwa` line (The Mimic, new enemies, pets Fuzzo and Gawker,
Noir Plush look, blood and gore, crouch and slide, emote menu, HUD layout
editor, offline PWA and Capacitor setup).

## Play online (GitHub Pages web preview)

The game is published as a web app by GitHub Pages at:

**https://buxlx.github.io/vanguard-arena/**

Every push to `main` runs `.github/workflows/pages.yml`. The workflow stages
the static game with `node scripts/make-www.mjs` and deploys it with GitHub's
official Pages actions. It is not a plain HTML file: the staged site ships the
service worker (`sw.js`), the web app manifest, icons, local fonts and the
local three.js libraries. After the first load the game installs as a PWA and
runs offline, including its full-screen mobile layout.

## Running it locally

This is a static site with no build step. Serve the folder with any static
HTTP server and open it, for example:

```
npx serve .
# or
python3 -m http.server 8000
```

Then open the printed URL in a browser. three.js and the post-processing files
load from local `lib/`, so the game runs offline. Only the optional online Ara
3D characters come from a CDN; without a connection the lobby and arena use
the built-in chibi figures.

To make the Capacitor/Pages staging folder yourself, run `node scripts/make-www.mjs`.

## Layout

- `index.html` — boot script, global `VA` state/settings/bus, script load order, service worker registration.
- `js/world.js` — renderer, scene, arena geometry, dressing, atmosphere, bullet decals.
- `js/player.js` — first/third-person controller, stance (crouch and slide), emotes, weapons, grenades, characters, viewmodel, Ara body.
- `js/enemies.js` — enemy roster, waves, health bars, death effects, boss fights, The Mimic and instanced enemies.
- `js/pickups.js` — healing/ammo/grenade pickups, spawn logic.
- `js/ui.js` — HUD, home screen, settings, touch controls, pointer-lock fallback.
- `js/juice.js` — hit-stop, camera shake, kill-chain combos and score pops.
- `js/story.js` — Adventure mode: six acts, chapters, endings, collectible items, secrets, loop tally, Fridge Notes.
- `js/progression.js` — pet story beats: Pip, Gawker, Fuzzo, The Collector, the Nightwarden and the Lullabell.
- `js/pets.js` — Fuzzo and Gawker pets: fur, attacks, passives and skills.
- `js/fear.js`, `js/gore.js`, `js/blood.js` — Mimic fear layer, gore near the Mimic, blood on the lens.
- `js/style.js` — Noir Plush look toggle.
- `js/emotes.js` — emote menu.
- `js/hudedit.js` — HUD layout editor.
- `js/extras.js` — bandages, pet reactions, cracked lens, heartbeat, plush skins, flashlight mode.
- `js/world.js`, `js/enemies.js` etc. also contain the performance work: pooled allocations and instanced enemy drawing.
- `lib/`, `fonts/`, `icons/`, `manifest.webmanifest`, `sw.js` — offline PWA assets.
- `scripts/make-www.mjs` — copies the web game into `www/` for Capacitor and GitHub Pages.
- `CONTRACT.md` — the interface contract these modules were built against (useful background on module boundaries and pending/known gaps).

## Status

Built iteratively across many rounds and merged from two branches. All
scripts pass `node --check`. The merged build is smoke-tested in a headless
browser (boot, menu, game start, movement, shooting, emote menu). Expect some
rough edges, especially around the third-person body/weapon pose.

## Ara characters and emotes

The lobby operator stage shows a full-detail Ara 3D Gen character (when the
CDN is reachable, otherwise a chibi figure). Drag the stage figure to spin it,
and use the emote buttons to play a clip. The same Ara character becomes the
player body in third-person view. In the arena, press `E` (or tap `EMOTE`) and
choose Wave, Bow, Clap, Cheer, Thumbs Up or Dance. The camera swings in front
of your operator, and Ara emote clips are used when available. Clear a boss to
trigger a victory cheer.

## The Mimic and new enemies (`js/enemies.js`, `js/fear.js`)

- **The Mimic** (wave 3+): a silhouette that replays your exact footsteps with a delay that shrinks as you progress. Hits rewind it; it never counts toward wave clear. `js/fear.js` adds the desaturation, heartbeat and warning text.
- New enemies: Gnocco (dash), Cannolo (3-shot fan), Polpetta (splits).
- The five appliance bosses (Spindown, Broil, Freezer Burn, Kettlebell, The Ding) and big Bumble/Toaster remain. They appear in Adventure Acts and Boss Rush.

## Pets (`js/pets.js`, `js/progression.js`, `STORY.md`)

- **Fuzzo** (striped fuzz monster): Pounce leap-and-slam attack (38 dmg area), passive Thick Fur (slow shield regen), skill **Z / ROAR** stuns and damages everything within 10m (14s cooldown).
- **Gawker** (stalk-neck eyeball): Gaze beam (continuous damage on nearest enemy), passive Third Eye (+12% move speed), skill **B / STARE** freezes and hits everything in front (16s cooldown).
- On mobile, tap the ROAR / STARE badges. The pet drone (Pip) and the two pets join through the story.

## Story and progression (`js/progression.js`, `STORY.md`)

You start alone. Pip the drone joins at wave 2, Gawker at wave 4 and Fuzzo at
wave 6, each with a short story card. The Collector speaks at waves 8 and 10.
Controls: **F** pat the drone, **E** emote menu, **B** Gawker's STARE, **Z**
Fuzzo's ROAR, **K** plush skins, **H** flashlight mode, **N** original look.

Pets join drowsy. Their skills only wake after you kill the superboss **The
Nightwarden** (wave 8) and pick up **The Lullabell**.

Adventure mode (`js/story.js`) adds six acts and 24 chapters, dialogue, boss
fights, endings, collectible items, secrets, a loop tally and Fridge Notes.

## Fur (`js/pets.js`)

Pets use thousands of instanced curly strands, curled and swayed in the vertex
shader. A spring makes the fur lag behind movement, overshoot and settle, and
flare when a pet pounces, roars or stares. Strand count is reduced on phones.
Textures for skin and eyes are 512 pixels.

## Crouch and slide (`js/player.js`)

Hold **C** or **Ctrl** to crouch (lower, slower, tighter spread, lower hit
zone; it stays crouched under a low ceiling). Tap crouch while running to
**slide**: a speed burst that fades out over about 0.9 seconds, steerable a
little, slides under low gaps and dodges chest-high shots. Sliding into an
enemy tackles it for 22 damage and a short stun. There is a short cooldown
between slides. On touch there is a **CROUCH** button next to GREN.

## Emotes (`js/emotes.js`, `js/player.js`)

Press **E** (or tap **EMOTE**), then **1-6** or tap: Wave, Bow, Clap, Cheer,
Thumbs Up, Dance. The camera swings in front of your operator while it
performs; Dance loops. Moving, shooting, aiming, jumping, ducking, reloading,
switching weapons or taking a hit cancels the emote, and you can't start one
in the air or while sliding. When the online character (Ara) is loaded the
emote clips are requested from it and the built-in poses are the fallback.

## Noir Plush look (`js/style.js`)

Whole-game dark studio grade (desaturated world, bone-white and blood-red UI,
vignette, film grain), matching the plush-monster art direction. Press **N**
to switch the Noir grade on or off (it remembers your choice). Ideas:
`IDEAS-NOIR.md`.

## Blood and gore (`js/blood.js`, `js/gore.js`, `js/fear.js`)

Getting hit splatters blood on the screen, which then runs down the lens.
Below about half health the screen edge goes wet red and keeps dripping. Near
the Mimic the game fills with bloodshot veins, drips, splatters and bloody
boot prints; moving away lets it fade.

## HUD layout editor (`js/hudedit.js`)

Open **HUD LAYOUT** from the main menu or the pause menu (the game stays frozen
behind it). Drag any piece to move it, use the slider (or **+ / -**) to resize
it, **HIDE / SHOW**, **RESET PIECE** or **RESET ALL**. Arrow keys nudge the
selected piece (Shift for bigger steps), **H** hides, **R** resets, **Esc** is
DONE. Layouts are saved separately for landscape and portrait. PAUSE can be
moved and resized but never hidden. Needs a browser with the CSS `translate`
and `scale` properties (any recent Chrome, Safari or Firefox).

## Unplugged mode

UNPLUGGED turns healing off for one cold run with a 1.5x score multiplier. It
is one of the five modes on the home screen.

## Android (Capacitor)

`capacitor.config.json` and `scripts/make-www.mjs` prepare an Android wrapper:

```
npm i -D @capacitor/core @capacitor/cli @capacitor/android
node scripts/make-www.mjs
npx cap add android
npx cap sync
```

## `unreal/VanguardArena/` and `unreal-claude-v2/`

Two separate, parallel efforts: `unreal/VanguardArena/` is a from-scratch
Unreal Engine 5.4 C++ gameplay skeleton built from a formal design spec (see
`unreal/VanguardArena/DESIGN_NOTES.md`), and `unreal-claude-v2/` is Claude's
uncompiled UE 5.8 C++ sketch. Both share this project's names and colours, and
neither is compiled or tested.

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
