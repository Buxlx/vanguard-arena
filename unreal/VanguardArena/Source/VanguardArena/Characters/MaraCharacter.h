#pragma once

#include "CoreMinimal.h"
#include "VanguardCharacter.h"
#include "MaraCharacter.generated.h"

/** Medic: support operator. Ability: Field Medic (spec section 3, Operator 04). */
UCLASS()
class VANGUARDARENA_API AMaraCharacter : public AVanguardCharacter
{
	GENERATED_BODY()

public:
	AMaraCharacter();

protected:
	virtual void OnAbilityActiveChanged(bool bIsActive) override;
};
