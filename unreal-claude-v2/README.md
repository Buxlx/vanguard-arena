# VanguardArena

Wave-survival first-person shooter, Unreal Engine 5 C++.

## Run it
1. Install Unreal Engine 5.8 (Epic Games Launcher). A DX12 GPU is needed for Lumen lighting.
2. Install Visual Studio 2026 Community with the "Game development with C++" and "Desktop development with C++" workloads.
3. Unzip to a short path, e.g. C:\Games\VanguardArena.
4. Right-click VanguardArena.uproject > Generate Visual Studio project files.
5. Open VanguardArena.sln, choose "Development Editor" + "Win64", press F5.
6. In the Unreal editor, press Play and click inside the game window.

Different engine version? Right-click the .uproject > Switch Unreal Engine version.

## Controls
WASD move, mouse look, left click fire, R reload, Shift sprint, Space jump, Esc stop.

## What's in v2
- Lighting: dusk sun, sky atmosphere, sky light, volumetric fog, Lumen GI and reflections, virtual shadow maps.
- Post-processing: bloom, vignette, colour grading, lens fringe.
- Arena: floating sky arena, pillars, neon lights, cover blocks.
- Player: gun model with muzzle flash, FOV punch, hit markers, damage flash, health bar.
- Enemies: Grunt, Gnocco Rollo (dash), Cannolo Cannone (3-shot spread), Mamma Polpetta (splits).
- The map is empty on purpose (/Engine/Maps/Entry). Everything is built when you press Play.

## If it looks too dark or too bright
Tweak the numbers at the top of AVAGameMode::SetupSkyAndPost (sun intensity, AutoExposureBias) and the neon candela values in BuildArena.

IDEAS.md has big feature ideas to pick from.
