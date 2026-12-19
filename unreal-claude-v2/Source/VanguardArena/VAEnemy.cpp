#include "VAEnemy.h"
#include "VACharacter.h"
#include "VAGameMode.h"
#include "Components/CapsuleComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "UObject/ConstructorHelpers.h"
#include "DrawDebugHelpers.h"
#include "Engine/World.h"

AVAEnemy::AVAEnemy()
{
	PrimaryActorTick.bCanEverTick = true;

	static ConstructorHelpers::FObjectFinder<UStaticMesh> CylFinder(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
	static ConstructorHelpers::FObjectFinder<UStaticMesh> SphFinder(TEXT("/Engine/BasicShapes/Sphere.Sphere"));
	if (CylFinder.Succeeded()) CylMesh = CylFinder.Object;
	if (SphFinder.Succeeded()) SphereMesh = SphFinder.Object;

	auto MakePart = [this](const TCHAR* Name) -> UStaticMeshComponent*
	{
		UStaticMeshComponent* C = CreateDefaultSubobject<UStaticMeshComponent>(Name);
		C->SetupAttachment(GetCapsuleComponent());
		C->SetCollisionEnabled(ECollisionEnabled::NoCollision);
		return C;
	};
	Body = MakePart(TEXT("Body"));
	EyeL = MakePart(TEXT("EyeL"));
	EyeR = MakePart(TEXT("EyeR"));
	PupilL = MakePart(TEXT("PupilL"));
	PupilR = MakePart(TEXT("PupilR"));
	if (SphereMesh)
	{
		EyeL->SetStaticMesh(SphereMesh); EyeR->SetStaticMesh(SphereMesh);
		PupilL->SetStaticMesh(SphereMesh); PupilR->SetStaticMesh(SphereMesh);
	}

	// Lets the player's shots hit the enemy
	GetCapsuleComponent()->SetCollisionResponseToChannel(ECC_Visibility, ECR_Block);
	GetCharacterMovement()->bRunPhysicsWithNoController = true;
}

void AVAEnemy::SetColor(UMaterialInstanceDynamic* Mat, const FLinearColor& C)
{
	if (Mat) Mat->SetVectorParameterValue(TEXT("Color"), C);
}

void AVAEnemy::InitKind(EVAEnemyKind InKind, int32 InWave, int32 InGeneration)
{
	Kind = InKind;
	Wave = InWave;
	Generation = InGeneration;
	const float WaveScale = 1.f + 0.15f * (Wave - 1);
	float HP = 50.f;
	UStaticMesh* Mesh = CylMesh;

	switch (Kind)
	{
	case EVAEnemyKind::Gnocco:
		Mesh = SphereMesh; BaseColor = FLinearColor(0.95f, 0.85f, 0.55f);
		Radius = 45.f; HalfHeight = 45.f; BaseBodyScale = FVector(0.9f, 0.9f, 0.8f);
		BaseSpeed = 300.f; HP = 45.f; ContactDamage = 8.f; Points = 120;
		break;
	case EVAEnemyKind::Cannolo:
		Mesh = CylMesh; BaseColor = FLinearColor(0.9f, 0.62f, 0.25f);
		Radius = 40.f; HalfHeight = 90.f; BaseBodyScale = FVector(0.8f, 0.8f, 1.8f);
		BaseSpeed = 240.f; HP = 80.f; ContactDamage = 8.f; Points = 220;
		break;
	case EVAEnemyKind::Polpetta:
		Mesh = SphereMesh; BaseColor = FLinearColor(0.55f, 0.17f, 0.1f);
		if (Generation == 0)
		{
			Radius = 90.f; HalfHeight = 90.f; BaseBodyScale = FVector(1.8f, 1.8f, 1.7f);
			BaseSpeed = 190.f; HP = 260.f; ContactDamage = 16.f; Points = 500;
		}
		else
		{
			Radius = 45.f; HalfHeight = 45.f; BaseBodyScale = FVector(0.9f, 0.9f, 0.85f);
			BaseSpeed = 300.f; HP = 65.f; ContactDamage = 8.f; Points = 80;
		}
		break;
	default: // Grunt
		Mesh = CylMesh; BaseColor = FLinearColor(0.8f, 0.05f, 0.05f);
		Radius = 45.f; HalfHeight = 95.f; BaseBodyScale = FVector(0.9f, 0.9f, 1.9f);
		BaseSpeed = 280.f; HP = 50.f; ContactDamage = 8.f; Points = 100;
		break;
	}
	Health = HP * WaveScale;

	GetCapsuleComponent()->SetCapsuleSize(Radius, HalfHeight);
	GetCharacterMovement()->MaxWalkSpeed = BaseSpeed;
	if (Mesh) Body->SetStaticMesh(Mesh);
	Body->SetRelativeScale3D(BaseBodyScale);
	BodyMat = Body->CreateAndSetMaterialInstanceDynamic(0);
	SetColor(BodyMat, BaseColor);

	// Googly eyes on the front (+X) so every kind has a face
	const float ES = Radius * 0.005f;
	const float EyeZ = HalfHeight * 0.4f;
	const float EyeX = Radius * 0.85f;
	const float EyeY = Radius * 0.38f;
	EyeL->SetRelativeScale3D(FVector(ES)); EyeR->SetRelativeScale3D(FVector(ES));
	EyeL->SetRelativeLocation(FVector(EyeX, -EyeY, EyeZ)); EyeR->SetRelativeLocation(FVector(EyeX, EyeY, EyeZ));
	const float PX = EyeX + ES * 50.f * 0.55f;
	PupilL->SetRelativeScale3D(FVector(ES * 0.5f)); PupilR->SetRelativeScale3D(FVector(ES * 0.5f));
	PupilL->SetRelativeLocation(FVector(PX, -EyeY, EyeZ)); PupilR->SetRelativeLocation(FVector(PX, EyeY, EyeZ));
	SetColor(EyeL->CreateAndSetMaterialInstanceDynamic(0), FLinearColor::White);
	SetColor(EyeR->CreateAndSetMaterialInstanceDynamic(0), FLinearColor::White);
	SetColor(PupilL->CreateAndSetMaterialInstanceDynamic(0), FLinearColor(0.01f, 0.01f, 0.02f));
	SetColor(PupilR->CreateAndSetMaterialInstanceDynamic(0), FLinearColor(0.01f, 0.01f, 0.02f));

	const float Now = GetWorld()->GetTimeSeconds();
	NextSpecialTime = Now + FMath::FRandRange(1.5f, 3.f);
	NextStrafeFlip = Now + FMath::FRandRange(2.f, 4.f);
	StrafeSign = FMath::RandBool() ? 1.f : -1.f;
}

void AVAEnemy::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	const float Now = GetWorld()->GetTimeSeconds();

	if (FlashUntil > 0.f && Now > FlashUntil)
	{
		SetColor(BodyMat, BaseColor);
		FlashUntil = 0.f;
	}

	AVACharacter* Player = Cast<AVACharacter>(UGameplayStatics::GetPlayerPawn(this, 0));
	if (!Player || Player->IsDead()) return;

	const FVector ToPlayer = Player->GetActorLocation() - GetActorLocation();
	const float Dist = ToPlayer.Size2D();
	const FVector Dir = ToPlayer.GetSafeNormal2D();
	const float Reach = Radius + 90.f;
	if (State != 2) SetActorRotation(Dir.Rotation());

	switch (Kind)
	{
	case EVAEnemyKind::Gnocco:
		if (State == 0)
		{
			if (Dist > Reach) AddMovementInput(Dir);
			else if (Now >= NextAttackTime) { NextAttackTime = Now + 1.f; UGameplayStatics::ApplyDamage(Player, ContactDamage, nullptr, this, nullptr); }
			if (Now >= NextSpecialTime && Dist > 400.f && Dist < 2000.f)
			{
				State = 1; StateEnd = Now + 0.7f;
			}
		}
		else if (State == 1) // wind-up: squash like a spring
		{
			const float W = FMath::Clamp(1.f - (StateEnd - Now) / 0.7f, 0.f, 1.f);
			Body->SetRelativeScale3D(BaseBodyScale * FVector(1.f + 0.25f * W, 1.f + 0.25f * W, 1.f - 0.35f * W));
			if (Now >= StateEnd)
			{
				State = 2; StateEnd = Now + 0.85f; DashDir = Dir; bDashHit = false;
				GetCharacterMovement()->MaxWalkSpeed = 1300.f;
				Body->SetRelativeScale3D(BaseBodyScale * FVector(1.3f, 0.85f, 0.85f));
			}
		}
		else // dash
		{
			AddMovementInput(DashDir, 1.f);
			if (!bDashHit && Dist < Reach)
			{
				bDashHit = true;
				UGameplayStatics::ApplyDamage(Player, 14.f, nullptr, this, nullptr);
			}
			if (Now >= StateEnd)
			{
				State = 0;
				GetCharacterMovement()->MaxWalkSpeed = BaseSpeed;
				Body->SetRelativeScale3D(BaseBodyScale);
				NextSpecialTime = Now + FMath::FRandRange(3.5f, 5.f);
			}
		}
		break;

	case EVAEnemyKind::Cannolo:
		if (Now > NextStrafeFlip) { StrafeSign = -StrafeSign; NextStrafeFlip = Now + FMath::FRandRange(2.f, 4.f); }
		if (Dist > 1500.f) AddMovementInput(Dir);
		else if (Dist < 900.f) AddMovementInput(-Dir);
		else AddMovementInput(Dir.RotateAngleAxis(90.f * StrafeSign, FVector::UpVector), 0.7f);
		if (State == 0 && Now >= NextSpecialTime && Dist < 2400.f)
		{
			State = 1; StateEnd = Now + 0.45f;
			SetColor(BodyMat, FLinearColor::White); // telegraph
			FlashUntil = StateEnd;
		}
		else if (State == 1 && Now >= StateEnd)
		{
			State = 0;
			NextSpecialTime = Now + 3.2f;
			FireSpread(Player);
		}
		break;

	default: // Grunt and Polpetta: walk up and smack
		if (Dist > Reach) AddMovementInput(Dir);
		else if (Now >= NextAttackTime)
		{
			NextAttackTime = Now + (Kind == EVAEnemyKind::Polpetta ? 1.2f : 1.f);
			UGameplayStatics::ApplyDamage(Player, ContactDamage, nullptr, this, nullptr);
		}
		break;
	}
}

void AVAEnemy::FireSpread(AVACharacter* Player)
{
	const FVector Muzzle = GetActorLocation() + GetActorForwardVector() * Radius + FVector(0.f, 0.f, HalfHeight * 0.3f);
	const FVector Target = Player->GetActorLocation();
	const FVector Base = (Target - Muzzle).GetSafeNormal();
	const float Angles[3] = { -16.f, 0.f, 16.f };
	for (int32 i = 0; i < 3; ++i)
	{
		const FVector Dir = Base.RotateAngleAxis(Angles[i], FVector::UpVector);
		const FVector End = Muzzle + Dir * 3000.f;
		FHitResult Hit;
		FCollisionQueryParams Params;
		Params.AddIgnoredActor(this);
		const bool bHit = GetWorld()->LineTraceSingleByChannel(Hit, Muzzle, End, ECC_Visibility, Params);
		if (bHit && Hit.GetActor() == Player)
		{
			UGameplayStatics::ApplyDamage(Player, 14.f, nullptr, this, nullptr);
		}
		DrawDebugLine(GetWorld(), Muzzle, bHit ? Hit.ImpactPoint : End, FColor(255, 160, 40), false, 0.2f, 0, 5.f);
	}
}

float AVAEnemy::TakeDamage(float Amount, FDamageEvent const& Event, AController* EventInstigator, AActor* DamageCauser)
{
	if (Health <= 0.f) return 0.f;
	Health -= Amount;
	if (Health <= 0.f)
	{
		Die();
	}
	else
	{
		SetColor(BodyMat, FLinearColor::White);
		FlashUntil = GetWorld()->GetTimeSeconds() + 0.08f;
	}
	return Amount;
}

void AVAEnemy::Die()
{
	AVAGameMode* GM = GetWorld()->GetAuthGameMode<AVAGameMode>();
	if (GM)
	{
		if (Kind == EVAEnemyKind::Polpetta && Generation == 0)
		{
			// Spawn the mini meatballs before reporting the kill so the wave doesn't end early
			for (int32 s = -1; s <= 1; s += 2)
			{
				GM->SpawnEnemy(EVAEnemyKind::Polpetta, GetActorLocation() + GetActorRightVector() * (110.f * s), Wave, 1);
			}
		}
		GM->FlashLight(GetActorLocation(), BaseColor, 400.f, 0.25f);
		GM->EnemyKilled(Points);
	}
	DrawDebugSphere(GetWorld(), GetActorLocation(), Radius * 1.4f, 12, BaseColor.ToFColor(true), false, 0.25f, 0, 3.f);
	Destroy();
}
