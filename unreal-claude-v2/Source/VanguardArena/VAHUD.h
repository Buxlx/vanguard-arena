#pragma once

#include "CoreMinimal.h"
#include "GameFramework/HUD.h"
#include "VAHUD.generated.h"

UCLASS()
class AVAHUD : public AHUD
{
	GENERATED_BODY()

public:
	virtual void DrawHUD() override;
};
