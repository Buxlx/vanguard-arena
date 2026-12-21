# Noir Plush brainstorm (ideas only, none built yet)
Written by Claude as honest brainstorming. Nothing here is tested.

1. **Fur shader for every enemy**: shell-fur pass so all enemies read as black plush with white scratch stripes, like the reference art.
2. **Googly-eye tell**: every enemy has huge eyes whose pupils point at the thing it will attack next, so players can read intent.
3. **Grin meter**: enemies show a bigger toothy grin as their HP drops (cute, then wrong).
4. **Eyes in the dark**: lights flicker out each wave and only the pets' eyes and enemy eyes glow.
5. **Pet bond**: petting a pet (existing P.petDrone idea) levels Fuzzo and Gawker; Gawker's beam gains a second eye at level 3.
6. **Stalk-neck boss "The Observer"**: a giant Gawker; you must shoot the eyes while it covers them with its hands, then the hands lower.
7. **Mimic plush edition**: The Mimic wears a fuzzy skin copy of your operator, grin only appears when it is behind you.
8. **Studio mode**: a photo-mode that gives the arena the grey studio backdrop and turntable view from the character sheets.
9. **Blood-red accent rule**: only dangerous things are red (projectiles, hit zones). Everything else stays monochrome so threats pop.
10. **Co-op pets**: a second player controls Gawker as a floating camera-turret.
11. **Real fur in Unreal**: Niagara or groom strands for the UE 5.8 version once the art is modelled.
12. **Sound**: soft squeaks and wet blinks for the pets, low drones for the enemies.

## Round 2 (new brainstorm, none built)
13. **Blood that matters**: low health makes your screen drip but also slows enemies you shoot less; bleeding feels like a cost, not just decoration.
14. **Bandage pickups**: a white plush-glove pickup wipes the lens clean and heals a little.
15. **Pet reactions**: Fuzzo hides behind you and Gawker's eyes go wide when your health is low; they growl at the Mimic before you see it.
16. **Pet shared kill streak**: every 10 kills a pet gets a short rage mode (Fuzzo spins, Gawker beam splits in two).
17. **Cracked lens**: a hit from a boss cracks the screen for a few seconds.
18. **Heartbeat sync**: the heartbeat from the Mimic fear layer speeds up as health drops, and pets blink in time.
19. **Sound of fur**: footsteps get a soft thump in the dark, enemy footsteps get a wet squelch.
20. **Daily nightmare**: one random modifier per day (only red enemies, pets half speed, endless Mimics) with a shared score.
21. **Unlockable plush skins**: swap the pets' colours (white fur with black stripes, blood-red Gawker).
22. **Flashlight horror mode**: a mode where the arena is nearly black and you only see what your gun light and pet eyes hit.

## Status after round 3 (js/extras.js)
Built: 14 bandage pickups, 15 pet reactions (Fuzzo shrinks, Gawker throbs at low health, both warn when the Mimic is behind you), 16 pet rage every 10 kills, 17 cracked lens on big hits, 18 low-health heartbeat, 21 plush skins (press K), 22 flashlight mode (press H), plus a white fluff pop on every kill.
Not built yet: 1-13, 19, 20.

## Round 3 (new brainstorm, none built)
23. **Pet pat**: hold a key near a pet to calm it; calm pets do 20% more damage.
24. **Last stand**: at 10% health time slows and both pets lunge at the nearest enemy together.
25. **Eye contact**: if you stare at a Gawker eye for 2 seconds it blinks and heals you 5.
26. **Plush graveyard**: killed enemies leave a faded plush toy that stays for the round, so the arena fills with a body count of toys.
27. **Whisper wave**: before each boss wave the pets whisper warnings; the HUD shows only symbols.
28. **Mirror Mimic**: the Mimic occasionally appears as a reflection in the floor before it spawns.
29. **Pet bank**: earn fluff from kills, spend it between rounds on pet upgrades.
30. **Tape mode**: record your best round as a VHS-grained replay with the Mimic highlighted.

## Round 4: fur ideas (new brainstorm, only the first is built)
31. **Fur physics** (built): strands curl and lag behind movement, overshoot when the pet stops, flare when it pounces, roars or stares.
32. **Bristle on fear**: fur stands up when the Mimic is behind you.
33. **Wet fur**: pets that get hit leave a dark wet patch that dries over 10 seconds.
34. **Static**: after Gawker's stare, nearby fur lifts for a second like static electricity.
35. **Shed fluff**: a few fur strands drift off a running pet and fade.
36. **Burnt tips**: standing near explosions singes the strand tips grey.
37. **Fur lighting**: a soft rim light from the flashlight mode so fur glows at the edges.
38. **Real groom**: export the pets' strands to Unreal as groom assets for the UE 5.8 version.

## Status after round 5 (gore.js, emotes.js, hudedit.js, crouch and slide in player.js)
Built: 39 gore creeping in as the Mimic gets close, 40 its bloody boot prints, 41 slide tackle, 42 emote camera, 43 HUD layout editor.
Not built yet: 1-13, 19, 20, 23-30, 32-38, 44-56.

## Round 5 (all written and tested by Claude directly, no real swarm of agents; 39-43 are built, 44 onwards are ideas)
39. **Gore creep** (built): the arena stays bright and cartoon-clean; the closer the Mimic's shadow, the more bloodshot veins, red curtain drips and splats take over the screen.
40. **Bloody boot prints** (built): the Mimic leaves red prints along the path it copies from you; they fade after about 16 seconds, so you can tell where it has been.
41. **Slide tackle** (built): slide at 7.5 speed or more to dash low; hitting an enemy does 22 damage and stuns it for about 0.9 seconds. Enemy shots aim chest-high, so a slide also dodges.
42. **Emote camera** (built): the camera swings to the front for Wave, Bow, Clap, Cheer, Thumbs Up and Dance; any action cancels it.
43. **HUD layout editor** (built): drag, resize and hide every HUD piece from the main menu or the pause menu, saved per orientation.
44. **HUD presets**: Lefty (mirrors the HUD and swaps the move and look zones), Minimal, Big Thumbs, saved as named slots and shareable as a short code.
45. **Snap guides**: while dragging, pieces snap to screen edges, the centre line and each other, with a faint grid toggle.
46. **HUD opacity and colour-blind palettes**: per-piece opacity slider, plus a palette that replaces red and green health with blue and orange.
47. **Emote unlocks**: bosses drop emotes; The Nightwarden drops a lullaby dance.
48. **Pet emotes**: when you emote, Fuzzo and Gawker copy it a beat later; Gawker blinks in time with the dance.
49. **Dance-off with the Mimic**: it already copies your footsteps, so emoting near it makes it mimic the pose and freeze for 2 seconds.
50. **Vault and wall slide**: low gaps already work for sliding; add mantling over crates and a short wall slide.
51. **Crouch-peek**: crouching at a corner leans the camera so you can fire from cover.
52. **Slide shove**: sliding bumps small props and kicks up sparks.
53. **Gore setting**: Off, Low or Full, plus an optional blood trail that points at the Mimic.
54. **Photo mode**: pause, free camera, strike an emote, hide the HUD (pairs with idea 8).
55. **Slide pip**: a small blue pip on the HUD while the slide dodge window is active, and a cooldown ring.
56. **Emote on the pause screen**: your operator performs your favourite emote behind the pause menu.
