#include "RookCharacter.h"

ARookCharacter::ARookCharacter()
{
	UVanguardOperatorData* Data = CreateDefaultSubobject<UVanguardOperatorData>(TEXT("RookOperatorData"));
	Data->OperatorName = FText::FromString(TEXT("Rook"));
	Data->OperatorClass = EVanguardOperatorClass::Assault;
	Data->PrimaryColor = FLinearColor(0.247f, 0.431f, 0.333f);
	Data->AccentColor = FLinearColor(1.f, 0.824f, 0.247f);
	Data->Stats.Health = 70.f;
	Data->Stats.Speed = 50.f;
	Data->Stats.RecoilControl = 85.f;
	Data->Ability.AbilityType = EVanguardAbilityType::SteadyAim;
	Data->Ability.AbilityName = FText::FromString(TEXT("Steady Aim"));
	Data->Ability.AbilityDescription = FText::FromString(TEXT("Temporarily improves weapon stability and reduces recoil."));
	Data->Ability.Duration = 6.f;
	Data->Ability.Cooldown = 20.f;
	Data->Ability.Magnitude = 0.4f; // extra recoil multiplier while active
	OperatorData = Data;
}

void ARookCharacter::OnAbilityActiveChanged(bool bIsActive)
{
	Super::OnAbilityActiveChanged(bIsActive);
	bSteadyAimActive = bIsActive;
}

float ARookCharacter::GetCurrentRecoilMultiplier() const
{
	const float Base = OperatorData ? OperatorData->GetRecoilMultiplier() : 1.f;
	return (bSteadyAimActive && OperatorData) ? Base * OperatorData->Ability.Magnitude : Base;
}
