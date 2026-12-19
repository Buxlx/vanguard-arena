#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "VACharacter.generated.h"

class UCameraComponent;
class UStaticMeshComponent;
class UPointLightComponent;

UCLASS()
class AVACharacter : public ACharacter
{
	GENERATED_BODY()

public:
	AVACharacter();
	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;
	virtual float TakeDamage(float Amount, struct FDamageEvent const& Event, AController* EventInstigator, AActor* DamageCauser) override;

	UPROPERTY(EditAnywhere) float MaxHealth = 150.f;
	UPROPERTY(EditAnywhere) float Health = 150.f;
	UPROPERTY(EditAnywhere) int32 MagSize = 30;
	UPROPERTY(EditAnywhere) float GunDamage = 25.f;
	int32 Ammo = 30;
	bool bReloading = false;
	float LastHitMarkerTime = -10.f;
	float LastDamagedTime = -10.f;
	bool IsDead() const { return Health <= 0.f; }

private:
	void Fire();
	void StartReload();
	void FinishReload();
	void ReloadArena();

	UPROPERTY(VisibleAnywhere) TObjectPtr<UCameraComponent> Camera;
	UPROPERTY(VisibleAnywhere) TObjectPtr<UStaticMeshComponent> GunBody;
	UPROPERTY(VisibleAnywhere) TObjectPtr<UStaticMeshComponent> GunBarrel;
	UPROPERTY(VisibleAnywhere) TObjectPtr<UPointLightComponent> MuzzleLight;
	float NextShotTime = 0.f;
	float MuzzleOffTime = 0.f;
	float CamFOV = 90.f;
	float GunKick = 0.f;
};
