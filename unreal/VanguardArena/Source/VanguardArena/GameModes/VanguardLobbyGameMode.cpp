#include "VanguardLobbyGameMode.h"
#include "PlayerState/VanguardLobbyPlayerState.h"
#include "Kismet/GameplayStatics.h"
#include "GameFramework/GameStateBase.h"
#include "GameFramework/PlayerState.h"

AVanguardLobbyGameMode::AVanguardLobbyGameMode()
{
	PlayerStateClass = AVanguardLobbyPlayerState::StaticClass();
}

bool AVanguardLobbyGameMode::AreAllPlayersReady() const
{
	if (!GameState)
	{
		return false;
	}

	const TArray<APlayerState*>& Players = GameState->PlayerArray;
	if (Players.Num() == 0)
	{
		return false;
	}

	for (APlayerState* PlayerState : Players)
	{
		const AVanguardLobbyPlayerState* LobbyState = Cast<AVanguardLobbyPlayerState>(PlayerState);
		if (!LobbyState || !LobbyState->IsReady() || !LobbyState->GetSelectedOperator())
		{
			return false;
		}
	}
	return true;
}

void AVanguardLobbyGameMode::TryStartMatch()
{
	if (!HasAuthority() || !AreAllPlayersReady())
	{
		return;
	}
	UGameplayStatics::OpenLevel(this, ArenaMapName, true, TEXT("listen"));
}
