#pragma once

#include "CoreMinimal.h"
#include "VanguardCharacter.h"
#include "BrickCharacter.generated.h"

/** Heavy: most durable operator. Ability: Armoured (spec section 3, Operator 02). */
UCLASS()
class VANGUARDARENA_API ABrickCharacter : public AVanguardCharacter
{
	GENERATED_BODY()

public:
	ABrickCharacter();

protected:
	virtual void OnAbilityActiveChanged(bool bIsActive) override;
};
