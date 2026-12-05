#pragma once

#include "CoreMinimal.h"
#include "VanguardTypes.generated.h"

UENUM(BlueprintType)
enum class EVanguardOperatorClass : uint8
{
	Scout		UMETA(DisplayName = "Scout"),
	Heavy		UMETA(DisplayName = "Heavy"),
	Assault		UMETA(DisplayName = "Assault"),
	Medic		UMETA(DisplayName = "Medic")
};

UENUM(BlueprintType)
enum class EVanguardAbilityType : uint8
{
	None			UMETA(DisplayName = "None"),
	Sprinter		UMETA(DisplayName = "Sprinter"),
	Armoured		UMETA(DisplayName = "Armoured"),
	SteadyAim		UMETA(DisplayName = "Steady Aim"),
	FieldMedic		UMETA(DisplayName = "Field Medic")
};

// Relative design-time stats (0-100 scale, matching the design spec's starting
// values). Keep this as the single source of designer-facing truth; gameplay
// code converts these into concrete engine units (see
// UVanguardOperatorData::GetMaxHealth / GetMaxWalkSpeed / GetRecoilMultiplier).
USTRUCT(BlueprintType)
struct FVanguardOperatorStats
{
	GENERATED_BODY()

	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Stats", meta = (ClampMin = "0", ClampMax = "100"))
	float Health = 70.f;

	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Stats", meta = (ClampMin = "0", ClampMax = "100"))
	float Speed = 50.f;

	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Stats", meta = (ClampMin = "0", ClampMax = "100"))
	float RecoilControl = 50.f;
};

USTRUCT(BlueprintType)
struct FVanguardAbilityConfig
{
	GENERATED_BODY()

	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Ability")
	EVanguardAbilityType AbilityType = EVanguardAbilityType::None;

	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Ability")
	FText AbilityName;

	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Ability")
	FText AbilityDescription;

	// How long the ability's effect lasts once activated, in seconds.
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Ability", meta = (ClampMin = "0"))
	float Duration = 6.f;

	// How long after activation ends before it can be used again, in seconds.
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Ability", meta = (ClampMin = "0"))
	float Cooldown = 20.f;

	// Sprinter: speed multiplier while active. Armoured: damage-taken multiplier
	// while active. SteadyAim: extra recoil multiplier while active. FieldMedic:
	// heal amount applied per activation.
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Ability")
	float Magnitude = 1.5f;

	// FieldMedic only: radius (cm) in which nearby teammates are also healed.
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Ability", meta = (ClampMin = "0"))
	float Range = 600.f;
};
