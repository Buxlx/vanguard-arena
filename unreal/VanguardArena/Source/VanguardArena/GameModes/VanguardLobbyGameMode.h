#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "VanguardLobbyGameMode.generated.h"

/**
 * Lobby game mode (spec sections 7, 9 & 10): tracks ready state across
 * connected players and travels the server to the Arena map once everyone is
 * ready with an operator picked. This is the "local development lobby" the
 * spec allows as a first pass - everyone here already shares the same
 * listen-server/standalone session; it does not implement session search or
 * matchmaking (see DESIGN_NOTES.md).
 */
UCLASS()
class VANGUARDARENA_API AVanguardLobbyGameMode : public AGameModeBase
{
	GENERATED_BODY()

public:
	AVanguardLobbyGameMode();

	UFUNCTION(BlueprintCallable, Category = "Vanguard|Lobby")
	bool AreAllPlayersReady() const;

	// Travels the server to ArenaMapName once every player is ready. Safe to
	// call repeatedly (e.g. from a Ready-button handler) since it checks first.
	UFUNCTION(BlueprintCallable, Category = "Vanguard|Lobby")
	void TryStartMatch();

	UPROPERTY(EditDefaultsOnly, Category = "Vanguard|Lobby")
	FName ArenaMapName = TEXT("Arena");
};
