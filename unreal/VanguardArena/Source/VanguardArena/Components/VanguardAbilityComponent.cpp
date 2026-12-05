#include "VanguardAbilityComponent.h"
#include "Net/UnrealNetwork.h"
#include "GameFramework/Actor.h"

UVanguardAbilityComponent::UVanguardAbilityComponent()
{
	PrimaryComponentTick.bCanEverTick = true;
	SetIsReplicatedByDefault(true);
}

void UVanguardAbilityComponent::BeginPlay()
{
	Super::BeginPlay();
}

void UVanguardAbilityComponent::GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const
{
	Super::GetLifetimeReplicatedProps(OutLifetimeProps);
	DOREPLIFETIME(UVanguardAbilityComponent, bIsActive);
}

void UVanguardAbilityComponent::TryActivate()
{
	if (Config.AbilityType == EVanguardAbilityType::None || bIsActive || IsOnCooldown())
	{
		return;
	}

	// UFUNCTION(Server) routes this to the server automatically when called
	// from an owning client; calling it while already on the server just runs
	// it locally, since the server is always authoritative over itself.
	ServerActivate();
}

void UVanguardAbilityComponent::ServerActivate_Implementation()
{
	if (bIsActive || IsOnCooldown())
	{
		return;
	}

	DurationRemaining = Config.Duration;
	CooldownRemaining = Config.Duration + Config.Cooldown;
	MulticastSetActive(true);
}

void UVanguardAbilityComponent::MulticastSetActive_Implementation(bool bNewActive)
{
	bIsActive = bNewActive;
	OnAbilityActiveChanged.Broadcast(bIsActive);
}

void UVanguardAbilityComponent::TickComponent(float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction)
{
	Super::TickComponent(DeltaTime, TickType, ThisTickFunction);

	if (!GetOwner() || !GetOwner()->HasAuthority())
	{
		return;
	}

	if (CooldownRemaining > 0.f)
	{
		CooldownRemaining = FMath::Max(0.f, CooldownRemaining - DeltaTime);
		OnCooldownTick.Broadcast(GetCooldownRemaining01());
	}

	if (bIsActive)
	{
		DurationRemaining -= DeltaTime;
		if (DurationRemaining <= 0.f)
		{
			MulticastSetActive(false);
		}
	}
}
