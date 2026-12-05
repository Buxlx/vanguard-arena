#pragma once

#include "CoreMinimal.h"
#include "GameFramework/PlayerState.h"
#include "VanguardLobbyPlayerState.generated.h"

DECLARE_DYNAMIC_MULTICAST_DELEGATE(FOnVanguardLobbyStateChanged);

/**
 * Per-player lobby state (spec sections 7, 9 & 10): display name (inherited
 * from APlayerState), selected operator class, and ready flag. All relevant
 * fields replicate so every client's lobby UI can show every other
 * connected player's picks ("Support multiple players joining the same
 * lobby in the future"). This same PlayerState class is also set as the
 * arena match's PlayerStateClass (see AVanguardGameMode), so the operator
 * choice made in the lobby carries over into the match without a separate
 * save/load step.
 */
UCLASS()
class VANGUARDARENA_API AVanguardLobbyPlayerState : public APlayerState
{
	GENERATED_BODY()

public:
	UFUNCTION(BlueprintCallable, Category = "Vanguard|Lobby")
	void ServerSetSelectedOperator(TSubclassOf<APawn> OperatorClass);

	UFUNCTION(BlueprintCallable, Category = "Vanguard|Lobby")
	void ServerSetReady(bool bNewReady);

	UFUNCTION(BlueprintPure, Category = "Vanguard|Lobby")
	TSubclassOf<APawn> GetSelectedOperator() const { return SelectedOperatorClass; }

	UFUNCTION(BlueprintPure, Category = "Vanguard|Lobby")
	bool IsReady() const { return bIsReady; }

	UPROPERTY(BlueprintAssignable, Category = "Vanguard|Lobby")
	FOnVanguardLobbyStateChanged OnLobbyStateChanged;

protected:
	virtual void GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const override;

	UFUNCTION()
	void OnRep_LobbyState();

private:
	UPROPERTY(ReplicatedUsing = OnRep_LobbyState)
	TSubclassOf<APawn> SelectedOperatorClass;

	UPROPERTY(ReplicatedUsing = OnRep_LobbyState)
	bool bIsReady = false;
};
