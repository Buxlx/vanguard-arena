#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "VAEnemy.generated.h"

class UStaticMesh;
class UStaticMeshComponent;
class UMaterialInstanceDynamic;

UENUM()
enum class EVAEnemyKind : uint8
{
	Grunt,    // plain melee runner
	Gnocco,   // winds up, then rolls in a fast dash
	Cannolo,  // keeps its distance and fires a 3-shot spread
	Polpetta  // tanky meatball, bursts into two mini meatballs
};

UCLASS()
class AVAEnemy : public ACharacter
{
	GENERATED_BODY()

public:
	AVAEnemy();
	virtual void Tick(float DeltaSeconds) override;
	virtual float TakeDamage(float Amount, struct FDamageEvent const& Event, AController* EventInstigator, AActor* DamageCauser) override;

	// Call right after spawning: sets look, stats and behaviour for this kind.
	void InitKind(EVAEnemyKind InKind, int32 InWave, int32 InGeneration);

private:
	void Die();
	void FireSpread(class AVACharacter* Player);
	void SetColor(UMaterialInstanceDynamic* Mat, const FLinearColor& C);

	UPROPERTY() TObjectPtr<UStaticMesh> CylMesh;
	UPROPERTY() TObjectPtr<UStaticMesh> SphereMesh;
	UPROPERTY() TObjectPtr<UStaticMeshComponent> Body;
	UPROPERTY() TObjectPtr<UStaticMeshComponent> EyeL;
	UPROPERTY() TObjectPtr<UStaticMeshComponent> EyeR;
	UPROPERTY() TObjectPtr<UStaticMeshComponent> PupilL;
	UPROPERTY() TObjectPtr<UStaticMeshComponent> PupilR;
	UPROPERTY() TObjectPtr<UMaterialInstanceDynamic> BodyMat;

	EVAEnemyKind Kind = EVAEnemyKind::Grunt;
	int32 Wave = 1;
	int32 Generation = 0;
	int32 Points = 100;
	float Health = 50.f;
	float ContactDamage = 8.f;
	float BaseSpeed = 280.f;
	float Radius = 45.f;
	float HalfHeight = 95.f;
	FVector BaseBodyScale = FVector(1.f);
	FLinearColor BaseColor = FLinearColor::Red;
	float FlashUntil = 0.f;
	float NextAttackTime = 0.f;

	// gnocco dash: 0 chase, 1 wind-up, 2 dash
	int32 State = 0;
	float StateEnd = 0.f;
	float NextSpecialTime = 0.f;
	FVector DashDir = FVector::ForwardVector;
	bool bDashHit = false;
	float StrafeSign = 1.f;
	float NextStrafeFlip = 0.f;
};
