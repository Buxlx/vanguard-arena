#include "VanguardHealthComponent.h"
#include "Net/UnrealNetwork.h"
#include "GameFramework/Controller.h"

UVanguardHealthComponent::UVanguardHealthComponent()
{
	PrimaryComponentTick.bCanEverTick = false;
	SetIsReplicatedByDefault(true);
}

void UVanguardHealthComponent::BeginPlay()
{
	Super::BeginPlay();
	Health = MaxHealth;
}

void UVanguardHealthComponent::GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const
{
	Super::GetLifetimeReplicatedProps(OutLifetimeProps);
	DOREPLIFETIME(UVanguardHealthComponent, Health);
	DOREPLIFETIME(UVanguardHealthComponent, bIsDead);
}

void UVanguardHealthComponent::InitializeHealth(float InMaxHealth)
{
	MaxHealth = InMaxHealth;
	Health = InMaxHealth;
	bIsDead = false;
}

void UVanguardHealthComponent::ApplyDamage(float DamageAmount, AController* InstigatedBy, AActor* DamageCauser)
{
	if (!GetOwner() || !GetOwner()->HasAuthority() || bIsDead || DamageAmount <= 0.f)
	{
		return;
	}

	const float OldHealth = Health;
	Health = FMath::Clamp(Health - DamageAmount * DamageMultiplier, 0.f, MaxHealth);
	OnHealthChanged.Broadcast(this, Health, MaxHealth, Health - OldHealth);

	if (Health <= 0.f && !bIsDead)
	{
		bIsDead = true;
		OnDeath.Broadcast(DamageCauser ? DamageCauser : (InstigatedBy ? InstigatedBy->GetPawn() : nullptr));
	}
}

void UVanguardHealthComponent::Heal(float HealAmount)
{
	if (!GetOwner() || !GetOwner()->HasAuthority() || bIsDead || HealAmount <= 0.f)
	{
		return;
	}

	const float OldHealth = Health;
	Health = FMath::Clamp(Health + HealAmount, 0.f, MaxHealth);
	if (Health != OldHealth)
	{
		OnHealthChanged.Broadcast(this, Health, MaxHealth, Health - OldHealth);
	}
}

void UVanguardHealthComponent::OnRep_Health(float OldHealth)
{
	OnHealthChanged.Broadcast(this, Health, MaxHealth, Health - OldHealth);
}
