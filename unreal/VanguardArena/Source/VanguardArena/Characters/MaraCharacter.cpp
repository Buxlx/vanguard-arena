#include "MaraCharacter.h"
#include "Components/VanguardHealthComponent.h"
#include "Components/VanguardAbilityComponent.h"
#include "Kismet/GameplayStatics.h"

AMaraCharacter::AMaraCharacter()
{
	UVanguardOperatorData* Data = CreateDefaultSubobject<UVanguardOperatorData>(TEXT("MaraOperatorData"));
	Data->OperatorName = FText::FromString(TEXT("Mara"));
	Data->OperatorClass = EVanguardOperatorClass::Medic;
	Data->PrimaryColor = FLinearColor(0.91f, 0.933f, 0.949f);
	Data->AccentColor = FLinearColor(1.f, 0.365f, 0.365f);
	Data->Stats.Health = 65.f;
	Data->Stats.Speed = 50.f;
	Data->Stats.RecoilControl = 40.f;
	Data->Ability.AbilityType = EVanguardAbilityType::FieldMedic;
	Data->Ability.AbilityName = FText::FromString(TEXT("Field Medic"));
	Data->Ability.AbilityDescription = FText::FromString(TEXT("Restores health to Mara and nearby teammates."));
	Data->Ability.Duration = 1.f; // instant pulse - see OnAbilityActiveChanged
	Data->Ability.Cooldown = 22.f;
	Data->Ability.Magnitude = 50.f; // heal amount
	Data->Ability.Range = 600.f;
	OperatorData = Data;
}

void AMaraCharacter::OnAbilityActiveChanged(bool bIsActive)
{
	Super::OnAbilityActiveChanged(bIsActive);

	if (!bIsActive || !HasAuthority())
	{
		return;
	}

	if (HealthComponent)
	{
		HealthComponent->Heal(AbilityComponent->Config.Magnitude);
	}

	// Heal nearby operators. This project has no team/faction system defined
	// yet (spec section 9's class list doesn't include one), so for now Field
	// Medic heals every operator in range, friend or foe - add a faction check
	// here once a team-based mode exists. See DESIGN_NOTES.md.
	TArray<AActor*> Found;
	UGameplayStatics::GetAllActorsOfClass(this, AVanguardCharacter::StaticClass(), Found);
	for (AActor* Actor : Found)
	{
		AVanguardCharacter* Other = Cast<AVanguardCharacter>(Actor);
		if (!Other || Other == this || !Other->HealthComponent)
		{
			continue;
		}
		if (FVector::Dist(Other->GetActorLocation(), GetActorLocation()) <= AbilityComponent->Config.Range)
		{
			Other->HealthComponent->Heal(AbilityComponent->Config.Magnitude);
		}
	}
}
