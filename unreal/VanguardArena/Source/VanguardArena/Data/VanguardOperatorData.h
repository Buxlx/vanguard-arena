#pragma once

#include "CoreMinimal.h"
#include "Engine/DataAsset.h"
#include "VanguardTypes.h"
#include "VanguardOperatorData.generated.h"

class USkeletalMesh;
class UAnimInstance;
class UMaterialInterface;
class UTexture2D;

/**
 * Designer-facing configuration for one playable operator (spec section 9:
 * "Use Data Assets for operator configuration rather than hardcoding character
 * statistics in multiple Blueprints"). One instance per operator; the four
 * operator subclasses (Vega/Brick/Rook/Mara) each construct and own one of
 * these directly in C++ so they are fully functional with no .uasset required,
 * but every art reference below is a soft reference an artist can point at a
 * real Skeletal Mesh / Anim Blueprint / Material / icon once those exist,
 * without touching any gameplay code.
 */
UCLASS(BlueprintType)
class VANGUARDARENA_API UVanguardOperatorData : public UPrimaryDataAsset
{
	GENERATED_BODY()

public:
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Identity")
	FText OperatorName;

	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Identity")
	EVanguardOperatorClass OperatorClass = EVanguardOperatorClass::Assault;

	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Identity")
	FLinearColor PrimaryColor = FLinearColor::White;

	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Identity")
	FLinearColor AccentColor = FLinearColor::Yellow;

	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Stats")
	FVanguardOperatorStats Stats;

	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Ability")
	FVanguardAbilityConfig Ability;

	// --- Art references. Soft so this asset (and the character that owns it)
	// loads and runs fine before the real art exists; assign in the Editor. ---

	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Art")
	TSoftObjectPtr<USkeletalMesh> SkeletalMesh;

	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Art")
	TSoftClassPtr<UAnimInstance> AnimBlueprintClass;

	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Art")
	TArray<TSoftObjectPtr<UMaterialInterface>> Materials;

	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Art")
	TSoftObjectPtr<UTexture2D> PortraitIcon;

	// Converts the 0-100 design-scale Health stat into concrete hit points.
	UFUNCTION(BlueprintCallable, Category = "Stats")
	float GetMaxHealth() const { return 100.f + Stats.Health * 2.f; }

	// Converts the 0-100 design-scale Speed stat into cm/s ground speed.
	UFUNCTION(BlueprintCallable, Category = "Stats")
	float GetMaxWalkSpeed() const { return 300.f + Stats.Speed * 3.f; }

	// Converts the 0-100 design-scale RecoilControl stat into a recoil
	// multiplier (higher control -> lower multiplier applied to weapon
	// recoil/spread by whatever weapon system consumes it).
	UFUNCTION(BlueprintCallable, Category = "Stats")
	float GetRecoilMultiplier() const { return FMath::GetMappedRangeValueClamped(FVector2D(0.f, 100.f), FVector2D(1.4f, 0.5f), Stats.RecoilControl); }
};
