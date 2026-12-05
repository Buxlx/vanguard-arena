#pragma once

#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "VanguardHealthComponent.generated.h"

DECLARE_DYNAMIC_MULTICAST_DELEGATE_FourParams(FOnVanguardHealthChanged, UVanguardHealthComponent*, Component, float, NewHealth, float, MaxHealth, float, Delta);
DECLARE_DYNAMIC_MULTICAST_DELEGATE_OneParam(FOnVanguardDeath, AActor*, Killer);

/**
 * Server-authoritative health/damage/heal/death tracking (spec section 9:
 * UVanguardHealthComponent). Attach to any actor that can take damage. Health
 * replicates with an OnRep so every client's HUD updates immediately without
 * waiting on an RPC round trip; ApplyDamage/Heal are server-only and silently
 * no-op if called on a client (callers should route damage through a server
 * RPC first - this component does not do networking of the damage event
 * itself, only of the resulting health value).
 */
UCLASS(ClassGroup = (VanguardArena), meta = (BlueprintSpawnableComponent))
class VANGUARDARENA_API UVanguardHealthComponent : public UActorComponent
{
	GENERATED_BODY()

public:
	UVanguardHealthComponent();

	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Health")
	float MaxHealth = 150.f;

	UFUNCTION(BlueprintCallable, Category = "Health")
	void InitializeHealth(float InMaxHealth);

	// Server-only: applies damage, clamps at zero, broadcasts OnHealthChanged
	// and (once, the first frame health reaches zero) OnDeath.
	UFUNCTION(BlueprintCallable, Category = "Health")
	void ApplyDamage(float DamageAmount, AController* InstigatedBy, AActor* DamageCauser);

	// Server-only: heals up to MaxHealth. Ignored once dead, or for <= 0 amounts.
	UFUNCTION(BlueprintCallable, Category = "Health")
	void Heal(float HealAmount);

	UFUNCTION(BlueprintPure, Category = "Health")
	float GetHealth() const { return Health; }

	UFUNCTION(BlueprintPure, Category = "Health")
	float GetHealthPct() const { return MaxHealth > 0.f ? Health / MaxHealth : 0.f; }

	UFUNCTION(BlueprintPure, Category = "Health")
	bool IsDead() const { return bIsDead; }

	// Multiplies incoming damage; e.g. Brick's Armoured ability lowers this
	// temporarily, then restores it to 1 when the ability ends.
	UFUNCTION(BlueprintCallable, Category = "Health")
	void SetDamageMultiplier(float NewMultiplier) { DamageMultiplier = FMath::Max(0.f, NewMultiplier); }

	UPROPERTY(BlueprintAssignable, Category = "Health")
	FOnVanguardHealthChanged OnHealthChanged;

	UPROPERTY(BlueprintAssignable, Category = "Health")
	FOnVanguardDeath OnDeath;

protected:
	virtual void BeginPlay() override;
	virtual void GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const override;

	UFUNCTION()
	void OnRep_Health(float OldHealth);

private:
	UPROPERTY(ReplicatedUsing = OnRep_Health)
	float Health = 150.f;

	UPROPERTY(Replicated)
	bool bIsDead = false;

	float DamageMultiplier = 1.f;
};
