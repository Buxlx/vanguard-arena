#include "BrickCharacter.h"
#include "Components/VanguardHealthComponent.h"
#include "Components/VanguardAbilityComponent.h"

ABrickCharacter::ABrickCharacter()
{
	UVanguardOperatorData* Data = CreateDefaultSubobject<UVanguardOperatorData>(TEXT("BrickOperatorData"));
	Data->OperatorName = FText::FromString(TEXT("Brick"));
	Data->OperatorClass = EVanguardOperatorClass::Heavy;
	Data->PrimaryColor = FLinearColor(0.306f, 0.137f, 0.137f);
	Data->AccentColor = FLinearColor(1.f, 0.624f, 0.11f);
	Data->Stats.Health = 100.f;
	Data->Stats.Speed = 30.f;
	Data->Stats.RecoilControl = 55.f;
	Data->Ability.AbilityType = EVanguardAbilityType::Armoured;
	Data->Ability.AbilityName = FText::FromString(TEXT("Armoured"));
	Data->Ability.AbilityDescription = FText::FromString(TEXT("Activates temporary additional protection."));
	Data->Ability.Duration = 6.f;
	Data->Ability.Cooldown = 24.f;
	Data->Ability.Magnitude = 0.5f; // damage multiplier while active (50% reduction)
	OperatorData = Data;
}

void ABrickCharacter::OnAbilityActiveChanged(bool bIsActive)
{
	Super::OnAbilityActiveChanged(bIsActive);

	if (HealthComponent)
	{
		HealthComponent->SetDamageMultiplier(bIsActive ? AbilityComponent->Config.Magnitude : 1.f);
	}
}
