#pragma once

#include "CoreMinimal.h"
#include "GameFramework/PlayerController.h"
#include "VanguardPlayerController.generated.h"

/**
 * Match/lobby player controller (spec section 9: AVanguardPlayerController).
 * Movement/camera input bindings live on AVanguardCharacter itself (so the
 * pawn keeps working if ever driven by an AI controller in a future bot
 * mode); this class is the entry point for UI-driven requests such as
 * picking an operator from the lobby's selection screen.
 */
UCLASS()
class VANGUARDARENA_API AVanguardPlayerController : public APlayerController
{
	GENERATED_BODY()

public:
	// Called from the operator-selection widget (client-side). Forwards to the
	// server, which stores the choice on this player's
	// AVanguardLobbyPlayerState. Swapping an already-possessed pawn's class
	// mid-match is out of scope here - see DESIGN_NOTES.md - so in an active
	// match this only takes effect on the next respawn/match start.
	UFUNCTION(BlueprintCallable, Category = "Vanguard|Selection")
	void RequestSelectOperator(TSubclassOf<APawn> OperatorClass);

protected:
	virtual void BeginPlay() override;

private:
	UFUNCTION(Server, Reliable)
	void ServerRequestSelectOperator(TSubclassOf<APawn> OperatorClass);
};
