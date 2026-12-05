#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "VanguardGameMode.generated.h"

/**
 * Arena match game mode (spec section 9: AVanguardGameMode). Spawns each
 * player using whichever operator class their AVanguardLobbyPlayerState
 * carries over from the lobby, falling back to DefaultOperatorClass when
 * none was selected (e.g. testing the Arena map directly without going
 * through the lobby map first).
 */
UCLASS()
class VANGUARDARENA_API AVanguardGameMode : public AGameModeBase
{
	GENERATED_BODY()

public:
	AVanguardGameMode();

	virtual UClass* GetDefaultPawnClassForController_Implementation(AController* InController) override;

	UPROPERTY(EditDefaultsOnly, Category = "Vanguard|Match")
	TSubclassOf<APawn> DefaultOperatorClass;
};
