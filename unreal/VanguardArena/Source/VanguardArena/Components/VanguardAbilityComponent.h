#pragma once

#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "Data/VanguardTypes.h"
#include "VanguardAbilityComponent.generated.h"

DECLARE_DYNAMIC_MULTICAST_DELEGATE_OneParam(FOnVanguardAbilityActive, bool, bIsActive);
DECLARE_DYNAMIC_MULTICAST_DELEGATE_OneParam(FOnVanguardAbilityCooldown, float, CooldownRemaining01);

/**
 * Generic, data-driven cooldown/duration ability activation (spec section 9:
 * UVanguardAbilityComponent). Configure once via FVanguardAbilityConfig
 * (copied from the operator's UVanguardOperatorData at BeginPlay). This
 * component only owns timing and replication - it deliberately does not know
 * what Sprinter/Armoured/SteadyAim/FieldMedic actually DO. The owning
 * character binds to OnAbilityActiveChanged and applies/removes its own
 * gameplay effect there (speed multiplier, damage multiplier, recoil
 * multiplier, an AoE heal, etc), so this component stays reusable across every
 * current and future operator.
 */
UCLASS(ClassGroup = (VanguardArena), meta = (BlueprintSpawnableComponent))
class VANGUARDARENA_API UVanguardAbilityComponent : public UActorComponent
{
	GENERATED_BODY()

public:
	UVanguardAbilityComponent();

	UPROPERTY(EditDefaultsOnly, BlueprintReadWrite, Category = "Ability")
	FVanguardAbilityConfig Config;

	// Call from input (client or server). Routes to the server automatically
	// and no-ops if on cooldown, already active, or AbilityType is None.
	UFUNCTION(BlueprintCallable, Category = "Ability")
	void TryActivate();

	UFUNCTION(BlueprintPure, Category = "Ability")
	bool IsActive() const { return bIsActive; }

	UFUNCTION(BlueprintPure, Category = "Ability")
	bool IsOnCooldown() const { return CooldownRemaining > 0.f; }

	// 0 = ready, 1 = just used - convenient for a HUD radial cooldown fill.
	UFUNCTION(BlueprintPure, Category = "Ability")
	float GetCooldownRemaining01() const { return Config.Cooldown > 0.f ? FMath::Clamp(CooldownRemaining / Config.Cooldown, 0.f, 1.f) : 0.f; }

	UPROPERTY(BlueprintAssignable, Category = "Ability")
	FOnVanguardAbilityActive OnAbilityActiveChanged;

	UPROPERTY(BlueprintAssignable, Category = "Ability")
	FOnVanguardAbilityCooldown OnCooldownTick;

protected:
	virtual void BeginPlay() override;
	virtual void TickComponent(float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction) override;
	virtual void GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const override;

	UFUNCTION(Server, Reliable)
	void ServerActivate();

	UFUNCTION(NetMulticast, Reliable)
	void MulticastSetActive(bool bNewActive);

private:
	UPROPERTY(Replicated)
	bool bIsActive = false;

	float DurationRemaining = 0.f;
	float CooldownRemaining = 0.f;
};
