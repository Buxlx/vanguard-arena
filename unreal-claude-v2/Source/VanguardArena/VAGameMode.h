#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "VAEnemy.h"
#include "VAGameMode.generated.h"

class UStaticMesh;

UCLASS()
class AVAGameMode : public AGameModeBase
{
	GENERATED_BODY()

public:
	AVAGameMode();
	virtual void StartPlay() override;

	AVAEnemy* SpawnEnemy(EVAEnemyKind Kind, const FVector& Location, int32 InWave, int32 Generation);
	void EnemyKilled(int32 Points);
	void FlashLight(const FVector& Location, const FLinearColor& Color, float Candelas, float Life);

	int32 Wave = 0;
	int32 Score = 0;
	int32 EnemiesAlive = 0;

private:
	void BuildArena();
	void SetupSkyAndPost();
	void SpawnWave();
	void SpawnNext();
	void SpawnBlock(UStaticMesh* Mesh, const FVector& Location, const FVector& Scale, const FLinearColor& Color);
	void SpawnNeon(const FVector& Location, const FLinearColor& Color, float Candelas, float Radius);

	UPROPERTY() TObjectPtr<UStaticMesh> Cube;
	UPROPERTY() TObjectPtr<UStaticMesh> Cylinder;
	// The arena floats high above the world so the sky is the backdrop
	const FVector Center = FVector(0.f, 0.f, 3000.f);

	TArray<EVAEnemyKind> Queue;
	int32 QueueIdx = 0;
	FTimerHandle SpawnTimer;
	FTimerHandle WaveTimer;
};
