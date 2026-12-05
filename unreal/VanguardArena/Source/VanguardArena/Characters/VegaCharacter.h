#pragma once

#include "CoreMinimal.h"
#include "VanguardCharacter.h"
#include "VegaCharacter.generated.h"

/** Scout: fastest, lowest-health operator. Ability: Sprinter (spec section 3, Operator 01). */
UCLASS()
class VANGUARDARENA_API AVegaCharacter : public AVanguardCharacter
{
	GENERATED_BODY()

public:
	AVegaCharacter();

protected:
	virtual void OnAbilityActiveChanged(bool bIsActive) override;
};
