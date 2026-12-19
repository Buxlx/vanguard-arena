#include "VAHUD.h"
#include "VACharacter.h"
#include "VAGameMode.h"
#include "Engine/Canvas.h"
#include "Engine/World.h"

void AVAHUD::DrawHUD()
{
	Super::DrawHUD();
	const AVACharacter* Player = Cast<AVACharacter>(GetOwningPawn());
	const AVAGameMode* Mode = GetWorld()->GetAuthGameMode<AVAGameMode>();
	if (!Canvas || !Player || !Mode) return;

	const float Now = GetWorld()->GetTimeSeconds();
	const float X = Canvas->ClipX * 0.5f, Y = Canvas->ClipY * 0.5f;

	// Red flash when hurt
	const float Hurt = FMath::Clamp(1.f - (Now - Player->LastDamagedTime) / 0.35f, 0.f, 1.f);
	if (Hurt > 0.f) DrawRect(FLinearColor(1.f, 0.05f, 0.05f, 0.25f * Hurt), 0.f, 0.f, Canvas->ClipX, Canvas->ClipY);

	// Crosshair; turns into an X marker for a moment when a shot lands
	const bool bMarker = (Now - Player->LastHitMarkerTime) < 0.15f;
	const FLinearColor C = bMarker ? FLinearColor(1.f, 0.2f, 0.2f) : FLinearColor::White;
	if (bMarker)
	{
		DrawLine(X - 12, Y - 12, X - 4, Y - 4, C, 3.f); DrawLine(X + 12, Y - 12, X + 4, Y - 4, C, 3.f);
		DrawLine(X - 12, Y + 12, X - 4, Y + 4, C, 3.f); DrawLine(X + 12, Y + 12, X + 4, Y + 4, C, 3.f);
	}
	else
	{
		DrawLine(X - 10, Y, X - 3, Y, C, 2.f); DrawLine(X + 3, Y, X + 10, Y, C, 2.f);
		DrawLine(X, Y - 10, X, Y - 3, C, 2.f); DrawLine(X, Y + 3, X, Y + 10, C, 2.f);
	}

	DrawText(TEXT("VANGUARD ARENA"), FLinearColor(1.f, 0.82f, 0.25f), 30, 20, nullptr, 1.8f);
	DrawText(FString::Printf(TEXT("Wave %d    Enemies %d    Score %d"), Mode->Wave, Mode->EnemiesAlive, Mode->Score), FLinearColor::White, 30, 60, nullptr, 1.4f);

	// Health bar
	const float BarW = 320.f, BarH = 18.f, BX = 30.f, BY = Canvas->ClipY - 60.f;
	const float Frac = FMath::Clamp(Player->Health / Player->MaxHealth, 0.f, 1.f);
	DrawRect(FLinearColor(0.f, 0.f, 0.f, 0.55f), BX - 3, BY - 3, BarW + 6, BarH + 6);
	DrawRect(FMath::Lerp(FLinearColor(1.f, 0.2f, 0.2f), FLinearColor(0.1f, 0.9f, 0.5f), Frac), BX, BY, BarW * Frac, BarH);
	DrawText(FString::Printf(TEXT("HP %.0f"), Player->Health), FLinearColor::White, BX, BY - 30.f, nullptr, 1.4f);

	const FString AmmoText = Player->bReloading ? FString(TEXT("RELOADING")) : FString::Printf(TEXT("%d / %d"), Player->Ammo, Player->MagSize);
	DrawText(AmmoText, FLinearColor(0.2f, 0.95f, 0.9f), Canvas->ClipX - 260, Canvas->ClipY - 70, nullptr, 2.2f);

	if (Player->IsDead())
	{
		DrawText(TEXT("YOU DIED - restarting..."), FLinearColor::Red, X - 200, Y - 60, nullptr, 2.5f);
	}
}
