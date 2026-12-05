#include "VanguardPlayerController.h"
#include "PlayerState/VanguardLobbyPlayerState.h"

void AVanguardPlayerController::BeginPlay()
{
	Super::BeginPlay();
	bShowMouseCursor = false;
}

void AVanguardPlayerController::RequestSelectOperator(TSubclassOf<APawn> OperatorClass)
{
	ServerRequestSelectOperator(OperatorClass);
}

void AVanguardPlayerController::ServerRequestSelectOperator_Implementation(TSubclassOf<APawn> OperatorClass)
{
	if (AVanguardLobbyPlayerState* LobbyState = GetPlayerState<AVanguardLobbyPlayerState>())
	{
		LobbyState->ServerSetSelectedOperator(OperatorClass);
	}
}
