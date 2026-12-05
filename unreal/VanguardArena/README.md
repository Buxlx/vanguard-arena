# Vanguard Arena — UE5 Project

A third-person arena-shooter C++ gameplay skeleton for Unreal Engine 5.4, built
from the "VANGUARD ARENA — Unreal Engine 5 Character & Third-Person Lobby
Development Specification" design document. Four operators — **Vega**
(Scout/Sprinter), **Brick** (Heavy/Armoured), **Rook** (Assault/Steady Aim),
**Mara** (Medic/Field Medic) — share one base character class and a
data-asset-driven stat/ability system.

**Read `DESIGN_NOTES.md` before opening this in the Editor.** It states plainly
what is and is not actually working, per the spec's own instruction not to
claim a feature works until it has been tested.

## What's here

```
VanguardArena.uproject
Source/
  VanguardArena.Target.cs
  VanguardArenaEditor.Target.cs
  VanguardArena/
    VanguardArena.Build.cs
    VanguardArena.h / .cpp              - primary game module
    Data/
      VanguardTypes.h                   - shared enums/structs (operator class, ability config, stats)
      VanguardOperatorData.h / .cpp     - UPrimaryDataAsset: one operator's stats + art references
    Components/
      VanguardHealthComponent.h / .cpp  - replicated health/damage/heal/death
      VanguardAbilityComponent.h / .cpp - replicated, data-driven cooldown/duration ability activation
    Characters/
      VanguardCharacter.h / .cpp        - abstract base: camera, movement, input, sockets, components
      VegaCharacter.h / .cpp            - Scout, Sprinter ability
      BrickCharacter.h / .cpp           - Heavy, Armoured ability
      RookCharacter.h / .cpp            - Assault, Steady Aim ability
      MaraCharacter.h / .cpp            - Medic, Field Medic ability
    PlayerController/
      VanguardPlayerController.h / .cpp - operator-selection request entry point
    PlayerState/
      VanguardLobbyPlayerState.h / .cpp - replicated name/operator/ready state
    GameModes/
      VanguardGameMode.h / .cpp         - arena match: spawns the player's selected operator
      VanguardLobbyGameMode.h / .cpp    - lobby: tracks ready state, travels to the Arena map
```

## Requirements to open this project

- Unreal Engine **5.4** (change `EngineAssociation` in `VanguardArena.uproject`
  if you're on a different 5.x version — the C++ here doesn't depend on
  anything 5.4-specific).
- The Enhanced Input plugin (already listed as enabled in the `.uproject`;
  ships with the engine, nothing extra to install).
- A C++ toolchain the Editor can build with (Visual Studio on Windows, Xcode
  on Mac, or clang on Linux) — right-click `VanguardArena.uproject` and
  "Generate Visual Studio project files" (or run
  `UnrealBuildTool -projectfiles` from a terminal) before first opening it.

## Operators at a glance

| Operator | Class   | Ability      | Health stat | Speed stat | Recoil stat |
|----------|---------|--------------|:-----------:|:----------:|:-----------:|
| Vega     | Scout   | Sprinter     | 60          | 90         | 35           |
| Brick    | Heavy   | Armoured     | 100         | 30         | 55           |
| Rook     | Assault | Steady Aim   | 70          | 50         | 85           |
| Mara     | Medic   | Field Medic  | 65          | 50         | 40           |

Stats are 0–100 design-scale values (`FVanguardOperatorStats`, matching the
spec's suggested starting numbers); `UVanguardOperatorData::GetMaxHealth()` /
`GetMaxWalkSpeed()` / `GetRecoilMultiplier()` convert them to concrete engine
units. Each operator subclass builds its own `UVanguardOperatorData` directly
in its C++ constructor, so the gameplay numbers work with no `.uasset` data
asset required — swap in a real Data Asset later if you'd rather tune these
from the Editor than from code.
