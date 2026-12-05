#include "VanguardLobbyPlayerState.h"
#include "Net/UnrealNetwork.h"

void AVanguardLobbyPlayerState::GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const
{
	Super::GetLifetimeReplicatedProps(OutLifetimeProps);
	DOREPLIFETIME(AVanguardLobbyPlayerState, SelectedOperatorClass);
	DOREPLIFETIME(AVanguardLobbyPlayerState, bIsReady);
}

void AVanguardLobbyPlayerState::ServerSetSelectedOperator(TSubclassOf<APawn> OperatorClass)
{
	if (!HasAuthority()) return;
	SelectedOperatorClass = OperatorClass;
	OnLobbyStateChanged.Broadcast();
}

void AVanguardLobbyPlayerState::ServerSetReady(bool bNewReady)
{
	if (!HasAuthority()) return;
	bIsReady = bNewReady;
	OnLobbyStateChanged.Broadcast();
}

void AVanguardLobbyPlayerState::OnRep_LobbyState()
{
	OnLobbyStateChanged.Broadcast();
}
