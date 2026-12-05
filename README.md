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
from cdnjs, so an internet connection is required.

## Layout

- `index.html` — boot script, global `VA` state/settings/bus, script load order.
- `js/world.js` — renderer, scene, arena geometry, dressing, atmosphere, bullet decals.
- `js/player.js` — first/third-person controller, weapons, grenades, characters, viewmodel.
- `js/enemies.js` — enemy roster, waves, health bars, death effects, boss fights.
- `js/pickups.js` — healing/ammo/grenade pickups, spawn logic.
- `js/ui.js` — HUD, home screen, settings, touch controls.
- `CONTRACT.md` — the interface contract these modules were built against (useful background on module boundaries and pending/known gaps).

## Status

Built iteratively across many rounds; never tested in a real browser during
development (no sandboxed browser was available), only checked for valid
JavaScript (`node --check`) at every step. Expect some rough edges, especially
around the third-person body/weapon pose.
