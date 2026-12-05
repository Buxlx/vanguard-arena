#include "VegaCharacter.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Components/VanguardAbilityComponent.h"

AVegaCharacter::AVegaCharacter()
{
	UVanguardOperatorData* Data = CreateDefaultSubobject<UVanguardOperatorData>(TEXT("VegaOperatorData"));
	Data->OperatorName = FText::FromString(TEXT("Vega"));
	Data->OperatorClass = EVanguardOperatorClass::Scout;
	Data->PrimaryColor = FLinearColor(0.078f, 0.329f, 0.663f);
	Data->AccentColor = FLinearColor(0.098f, 0.827f, 0.773f);
	Data->Stats.Health = 60.f;
	Data->Stats.Speed = 90.f;
	Data->Stats.RecoilControl = 35.f;
	Data->Ability.AbilityType = EVanguardAbilityType::Sprinter;
	Data->Ability.AbilityName = FText::FromString(TEXT("Sprinter"));
	Data->Ability.AbilityDescription = FText::FromString(TEXT("Temporarily increases movement speed."));
	Data->Ability.Duration = 5.f;
	Data->Ability.Cooldown = 18.f;
	Data->Ability.Magnitude = 1.6f;
	OperatorData = Data;
}

void AVegaCharacter::OnAbilityActiveChanged(bool bIsActive)
{
	Super::OnAbilityActiveChanged(bIsActive);

	const float Multiplier = bIsActive ? AbilityComponent->Config.Magnitude : 1.f;
	GetCharacterMovement()->MaxWalkSpeed = BaseWalkSpeed * Multiplier;
}
