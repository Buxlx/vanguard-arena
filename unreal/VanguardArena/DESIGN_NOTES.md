# Design Notes — what works, what doesn't, what's missing

This document exists because the spec that drove this work explicitly says:
*"Do not claim that a feature works unless it has been tested"* and
*"Document any feature that cannot yet be completed."* Here is that
documentation, as plainly as I can put it.

## The honest headline

**None of this has been compiled, opened in the Unreal Editor, or play-tested.**
The sandbox this was written in has no Unreal Engine installation, no Blender,
no GPU/display, and no other 3D content-creation tooling of any kind — I
checked (`which blender`, searched for `UnrealEditor`, listed `/opt`) before
starting rather than assume. There is no environment anywhere in this
conversation capable of building or running a UE5 project.

So everything below is **C++ source code, written by inspection against the
UE5.4 API, that has never been built**. It follows the patterns I'm confident
are correct (the Enhanced Input flow, `DOREPLIFETIME`/Server-RPC/NetMulticast
replication, `UPrimaryDataAsset` usage, spring-arm third-person camera setup
are all very standard, very stable UE5 idioms), but "I'm confident it's
correct" is not the same claim as "I tested it," and the spec asked me to be
explicit about that difference rather than blur it.

## What a compile in a real Editor would likely need fixing

Nothing jumps out as structurally wrong, but these are the realistic risk
points for first-compile errors, roughly in order of likelihood:

- **Module/include setup.** `VanguardArena.Build.cs`'s dependency list
  (`Core`, `CoreUObject`, `Engine`, `InputCore`, `EnhancedInput`, `NetCore`,
  plus private `Slate`/`SlateCore`) covers everything the code uses, but a
  missing module dependency is the single most common first-build error in
  any new UE project and I can't rule it out without an actual compile.
- **Enhanced Input assets don't exist yet.** `AVanguardCharacter` exposes
  `UInputMappingContext*` and `UInputAction*` properties
  (`DefaultMappingContext`, `MoveAction`, `LookAction`, `JumpAction`,
  `SprintAction`, `CrouchAction`, `AimAction`, `AbilityAction`) but they are
  never assigned in C++ — there are no `.uasset` Input Action/Mapping Context
  assets in this repo, because those are Editor-created assets, not source
  files. **Until you create them in the Editor and assign them on a Blueprint
  subclass (or a C++ default object) of each operator, no input will reach any
  of the `Input_*` handlers** — the game will compile and spawn a pawn that
  can't move.
- **No Skeletal Meshes, rigs, animations, or materials.** Every art reference
  on `UVanguardOperatorData` (`SkeletalMesh`, `AnimBlueprintClass`,
  `Materials`, `PortraitIcon`) is a soft reference left unset. Each operator
  will spawn as the default `ACharacter` capsule/mesh (i.e. invisible or the
  engine's placeholder) until real meshes are imported and assigned. **No
  mesh, rig, animation, or material of any kind was produced for this
  project** — producing those requires 3D content tools (Blender, the UE5
  Editor's own tools, Mixamo, etc.) that don't exist in this environment.
- **No lobby or arena level (map).** `AVanguardLobbyGameMode::ArenaMapName`
  defaults to `"Arena"`, but no `.umap` level was or could be created here.
  You'll need to build both a Lobby map and an Arena map in the Editor and
  point the lobby's travel at the right map name/path.
- **No UMG widgets.** The spec calls for a 3D operator-selection lobby UI;
  `AVanguardPlayerController::RequestSelectOperator` is the C++ entry point
  such a widget would call into, but no `UUserWidget` / UMG layout was
  authored — building widget visuals is Editor-only work.
- **No weapon class.** The spec's Section 6 describes a weapon-attachment
  system, and `AVanguardCharacter::AttachWeaponMeshToHand` /
  `WeaponSocketName` are the hook points for it, but Section 9's explicit
  class list doesn't include a weapon base class, so one wasn't invented here
  to avoid scope not actually requested. If you want actual shooting, you'll
  need an `AVanguardWeapon`-style actor (or component) that calls
  `AttachWeaponMeshToHand` and fires along the camera's aim line; Rook's
  `GetCurrentRecoilMultiplier()` is already there for such a class to read.
- **No team/faction system.** Mara's Field Medic ability
  (`MaraCharacter.cpp`) currently heals *every* `AVanguardCharacter` in range,
  not just teammates, because no team/faction concept exists yet anywhere in
  this pass. Harmless in a free-for-all or co-op mode, wrong for a team
  deathmatch — add a faction check before shipping a team mode.
- **"Book" vs "Rook."** The spec's Operator 03 is written as "Book" in the
  design document, but its stat profile matches this project's pre-existing
  "Rook" (Assault) operator exactly, which already had established colors and
  an existing browser-preview counterpart. I kept the name **Rook** rather
  than introduce a fifth, undescribed operator under a new name — if "Book"
  was meant to be a distinct character, say so and I'll split it out.
- **No save/replication testing.** The replication code (`DOREPLIFETIME`,
  `Server`/`NetMulticast` RPCs on the health, ability, and lobby-state
  components) follows the standard pattern but has obviously never been
  run across an actual client/server session, since nothing here has run at
  all.

## What I'm deliberately not pretending

- I have not opened this in Unreal Editor. I have not clicked Compile. I have
  not pressed Play. Nothing in this project has produced a single frame of
  rendered output.
- "Looks right by inspection" and "works" are different claims, and I'm only
  making the first one.

## On the reference images

One of the two reference images supplied alongside the spec is explicitly
branded "CRITICAL OPS" — the promotional art for a real, separate commercial
game — and the second "VANGUARD ARENA" mockup image appeared compositionally
close to it. I didn't copy either one. The operator names, classes, abilities,
and colors specified in the design document independently matched this
project's own pre-existing operator designs closely enough that I kept using
those original designs and palette rather than work from the images directly.

## Suggested next steps in a real Editor

1. Generate project files and do a first compile to surface any of the risk
   points above.
2. Create four Input Actions + one Input Mapping Context, assign them on a
   Blueprint child of each operator (or set them as defaults in each
   subclass's C++ constructor once you're comfortable editing this code).
3. Source or build four rigged character meshes — Mixamo (free, auto-rigged,
   exports FBX that UE5 imports directly) is the fastest path if you don't
   already have an art pipeline; Blender is the free option for custom
   meshes/rigs if you want to go further than Mixamo's catalog.
4. Build the Lobby and Arena maps, set `VanguardLobbyGameMode` /
   `VanguardGameMode` as their respective Game Modes in World Settings, and
   set `DefaultOperatorClass` on `VanguardGameMode` to one of the four
   operator subclasses as a fallback.
5. Build the operator-selection UMG widget calling
   `AVanguardPlayerController::RequestSelectOperator`.
6. If actual shooting matters for the next milestone, add a weapon
   class/component using `AttachWeaponMeshToHand`.
