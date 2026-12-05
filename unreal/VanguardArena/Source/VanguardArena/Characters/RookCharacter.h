#pragma once

#include "CoreMinimal.h"
#include "VanguardCharacter.h"
#include "RookCharacter.generated.h"

/**
 * Assault: balanced operator. Ability: Steady Aim (spec section 3, Operator 03)
 * - named "Book" in the design doc; kept as "Rook" here to match this
 * project's pre-existing Assault operator, colour scheme and stat profile.
 * If "Book" is meant to be a fifth, separate operator rather than the same
 * one under a different spelling, rename/duplicate this class accordingly.
 */
UCLASS()
class VANGUARDARENA_API ARookCharacter : public AVanguardCharacter
{
	GENERATED_BODY()

public:
	ARookCharacter();

	// Base recoil multiplier from OperatorData, further reduced while Steady
	// Aim is active. A future weapon class reads this to scale its recoil/spread.
	UFUNCTION(BlueprintPure, Category = "Vanguard|Combat")
	float GetCurrentRecoilMultiplier() const;

protected:
	virtual void OnAbilityActiveChanged(bool bIsActive) override;

private:
	bool bSteadyAimActive = false;
};
