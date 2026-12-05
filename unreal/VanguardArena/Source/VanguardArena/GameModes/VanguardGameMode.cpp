#include "VanguardGameMode.h"
#include "PlayerState/VanguardLobbyPlayerState.h"
#include "GameFramework/Controller.h"

AVanguardGameMode::AVanguardGameMode()
{
	PlayerStateClass = AVanguardLobbyPlayerState::StaticClass();
}

UClass* AVanguardGameMode::GetDefaultPawnClassForController_Implementation(AController* InController)
{
	if (InController)
	{
		if (AVanguardLobbyPlayerState* LobbyState = InController->GetPlayerState<AVanguardLobbyPlayerState>())
		{
			if (TSubclassOf<APawn> Selected = LobbyState->GetSelectedOperator())
			{
				return Selected;
			}
		}
	}
	return DefaultOperatorClass ? DefaultOperatorClass.Get() : Super::GetDefaultPawnClassForController_Implementation(InController);
}
