# Vanguard Arena: browser game (three.js r128, classic scripts, global VA)

Load order (index.html): three.min.js -> js/world.js -> js/player.js -> js/enemies.js -> js/pickups.js -> js/ui.js -> boot. No modules, no build. The code in js/ is the source of truth for existing APIs: READ the file you own and skim the others' public surfaces before editing. This file only summarises seams.

## Conventions
1 unit = 1 m, ground y=0, arena x,z in [-40,40], yaw 0 looks toward -Z, spawn `VA.SPAWN` (0,0,8). Eye height 1.6. `VA.colliders` = AABBs `{minX,maxX,minY,maxY,minZ,maxZ}`. Renderer outputs sRGB with ACES: every `THREE.MeshBasicMaterial` colour must call `.color.convertSRGBToLinear()` and set `toneMapped=false`. `VA.toon(color, opts)` makes materials (toon or PBR per `VA.settings.style`), `VA.addOutline(mesh, t)`, `VA.rayWorld(ox,oy,oz,dx,dy,dz,max)`, `VA.World.spawnBurst(x,y,z,hex,n)`.

## Globals from index.html
`VA.bus.on/emit`, `VA.state {playing,paused,score,wave}`, `VA.addScore`, `VA.settings` (+ `VA.saveSettings()`, fields sens, fov, quality low|medium|high, invertY, touchScale, touchOpacity, difficulty, showFps, style toon|real, view first|third), `VA.diff()`, `VA.CHARACTERS`, `VA.character()`, `VA.MODES`, `VA.profile`, `VA.Game.start/over`, `VA.input` {moveX,moveY,lookDX,lookDY,fire,jump,reload,switchWeapon,aim,grenade,grenadeSwitch,weaponSlot,viewToggle}.

## Bus events
'health'(cur,max) 'shield'(cur,max) 'ammo'(mag,reserve) 'weapon'(name) 'weapons'(names,activeIdx) 'reloading'(bool) 'grenades'(counts,selected) 'scope'(bool) 'damaged'(dirX,dirZ) 'status'(name,secs) 'hit'(isKill) 'killed'(x,y,z,basePoints) 'wave'(n) 'left'(n) 'score'(total) 'pickup'(kind,label,colorHex) 'settings'(settings) 'profile'(profile) 'view'(mode) 'start' 'gameover'(score,wave).

## Module surfaces
Player: `VA.Player.init/reset/update(dt)/takeDamage(a,fx,fz)/heal/healOverTime/addShield/boost/addAmmo/addGrenades/healthFull/hideViewmodel`, `pos,height,radius,yaw,pitch,health,maxHealth,shield,dead,weaponIndex,grenades`. Enemies: `VA.Enemies.init/clear/startWaves/stop/update/blast(x,y,z,r,dmg,kind)`, `VA.enemies[]` with `{kind,pos,radius,height,hp,dead,takeDamage(a,point)}`. Pickups: `VA.Pickups.init/clear/update/startRound`. UI: `VA.UI.init/showMenu`.

## v4 work items (this round) — STATUS: implemented, unverified in a live browser

Both sections below were implemented directly (no sandbox browser was ever available to
test any of this project in, so only `node --check` syntax validation was possible, as with
every prior round). Known gaps vs. the spec: hand/world-gun socket orientation on the body
rig is a best-guess (no way to see it render); dressing prop count does not reduce further at
medium quality (only dust/god-rays toggle live by quality); no grass tufts/rocks or separate
neon strips were added beyond the lamp glow and signage. Everything else below is in place.

### 1. Third-person view (player.js agent A, ui.js agent D)
- `VA.input.viewToggle` edge flag (Player reads then resets). `VA.Player.view` 'first'|'third' (default from `VA.settings.view`); `VA.Player.setView(mode)`, `toggleView()`. Emit `'view'`(mode) on change and on reset. Persist the choice in `VA.settings.view` via `VA.saveSettings()`.
- Third person: over-the-right-shoulder camera (about 0.55 right, 0.35 up from the head, 3.1 m behind), pulled forward when a collider/ground blocks it (`VA.rayWorld` from the head toward the camera spot, minus 0.25 margin), smoothed. ADS slides the camera to 1.3 m and tightens fov; sniper scope switches to first person + scope overlay (hide body then).
- Visible HUMAN body model (primitives via `VA.toon`, coloured from `VA.character()`: skin, hair, outfit, accent; head with hair, face, vest with straps, arms, legs, boots, backpack) with procedural animation: idle breathing, walk/run cycle from speed, jump/fall pose, strafe lean, aim pose with the gun raised, reload pose, throw pose, hit flinch, death fall (body stays visible a few seconds after death). Current weapon visible in hands (world model per weapon, simple). Body faces move direction, or camera yaw when aiming/firing. Hidden in first person; first-person viewmodel hidden in third person.
- In third person, hitscan and grenades aim at the crosshair target: cast from the camera through screen centre to find the aim point (default 80 m; `VA.rayWorld` and enemy tests), then shoot from the muzzle/chest toward it. Tracer starts at the muzzle; muzzle flash on the world weapon. Movement/health/collision unchanged; `VA.Player.pos` stays the feet position. First-person behaviour must stay exactly as is.
- UI: key `V` sets `VA.input.viewToggle=true` (only while playing, not paused, ignore key repeat); a small VIEW chip on touch under the pause button (respect touchScale/touchOpacity) sets the same flag; Settings gets 'Default camera view' (FIRST / THIRD) writing `VA.settings.view` then `VA.saveSettings()`; toast "THIRD PERSON"/"FIRST PERSON" on `'view'`; add V to the how-to-play text. Crosshair stays at screen centre.

### 2. Graphics upgrade
World (world.js agent C), keep both styles working: (1) arena dressing via merged/instanced geometry, solids registered in `VA.colliders`, spawn clear: barrels, tyres, sandbag walls, benches, bushes/low trees, light poles with glowing heads, signage panels with canvas text, neon strips, ground decals (scorch marks, lane lines, arrows, puddles), grass tufts and rocks beyond the walls; (2) atmosphere: shadow bias/normalBias tuned (no acne), weak fill light, sun disc, cheap god-ray sprites, dust motes (`THREE.Points`), additive glow sprites on lamps/neon; (3) materials: bump maps in 'real', per-object colour variation, anisotropy, textures <= 1024; (4) `VA.World.spawnBurst` variety plus new `VA.World.spawnDecal(x,y,z,nx,ny,nz,hex)` pooled bullet holes (40 planes, fade after 8 s); (5) quality tiers: low disables dust/god rays/small props, medium halves props, high all; apply live on `'settings'`.
Enemies (enemies.js agent B): pooled world-space health-bar sprites above damaged enemies (2 s, bosses always) at `pos.y+height+0.4`; richer death effects (kind-coloured burst, falling debris, ring); hit sparks; pulsing emissive accents (eyes, bulbs, coils).
Pickups (pickups.js agent E): vertical additive light beams in each kind's colour, glow sprites, spawn-in pop and collect animation (shrink and rise with a ring pulse), more detailed models with small canvas labels/emblems; beams off when quality is low.

## Rules
Edit only your own file. Keep existing API and behaviour. Reuse geometries/materials, no per-frame allocation, guard optional calls, never throw in the frame loop. Work in small steps: after each step the file must pass `node --check`, so a cut-off leaves it valid. Reply with a short summary and anything missing.
