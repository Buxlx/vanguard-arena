#include "VanguardArena.h"

DEFINE_LOG_CATEGORY(LogVanguardArena);

void FVanguardArenaModule::StartupModule()
{
	UE_LOG(LogVanguardArena, Log, TEXT("Vanguard Arena module started"));
}

void FVanguardArenaModule::ShutdownModule()
{
}

IMPLEMENT_PRIMARY_GAME_MODULE(FVanguardArenaModule, VanguardArena, "VanguardArena");
