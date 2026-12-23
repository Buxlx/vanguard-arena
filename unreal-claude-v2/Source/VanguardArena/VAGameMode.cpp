#include "VAGameMode.h"
#include "VACharacter.h"
#include "VAHUD.h"
#include "Components/StaticMeshComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/SkyLightComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/StaticMeshActor.h"
#include "Engine/PointLight.h"
#include "Engine/DirectionalLight.h"
#include "Engine/SkyLight.h"
#include "Engine/SkyAtmosphere.h"
#include "Engine/ExponentialHeightFog.h"
#include "Engine/PostProcessVolume.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "TimerManager.h"
#include "UObject/ConstructorHelpers.h"
#include "Engine/World.h"

AVAGameMode::AVAGameMode()
{
	DefaultPawnClass = AVACharacter::StaticClass();
	HUDClass = AVAHUD::StaticClass();
	static ConstructorHelpers::FObjectFinder<UStaticMesh> CubeFinder(TEXT("/Engine/BasicShapes/Cube.Cube"));
	static ConstructorHelpers::FObjectFinder<UStaticMesh> CylFinder(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
	if (CubeFinder.Succeeded()) Cube = CubeFinder.Object;
	if (CylFinder.Succeeded()) Cylinder = CylFinder.Object;
}

void AVAGameMode::StartPlay()
{
	Super::StartPlay();

	SetupSkyAndPost();
	BuildArena();

	if (APawn* Player = UGameplayStatics::GetPlayerPawn(this, 0))
	{
		Player->SetActorLocation(Center + FVector(0.f, 0.f, 120.f));
		if (ACharacter* C = Cast<ACharacter>(Player)) C->GetCharacterMovement()->Velocity = FVector::ZeroVector;
	}

	GetWorldTimerManager().SetTimer(WaveTimer, this, &AVAGameMode::SpawnWave, 2.f, false);
}

// ----------------------------------------------------------------- look
void AVAGameMode::SetupSkyAndPost()
{
	UWorld* W = GetWorld();

	// Low dusk sun
	if (ADirectionalLight* Sun = W->SpawnActor<ADirectionalLight>(FVector::ZeroVector, FRotator(-12.f, 35.f, 0.f)))
	{
		Sun->SetMobility(EComponentMobility::Movable);
		UDirectionalLightComponent* L = Cast<UDirectionalLightComponent>(Sun->GetLightComponent());
		if (L)
		{
			L->SetIntensity(4.f);
			L->SetLightColor(FLinearColor(1.f, 0.62f, 0.4f));
		}
	}
	W->SpawnActor<ASkyAtmosphere>(FVector::ZeroVector, FRotator::ZeroRotator);

	if (ASkyLight* Sky = W->SpawnActor<ASkyLight>(FVector(0.f, 0.f, 500.f), FRotator::ZeroRotator))
	{
		Sky->SetMobility(EComponentMobility::Movable);
		if (USkyLightComponent* SC = Sky->GetLightComponent())
		{
			SC->bRealTimeCapture = true;
			SC->SetIntensity(1.f);
		}
	}

	if (AExponentialHeightFog* Fog = W->SpawnActor<AExponentialHeightFog>(FVector(0.f, 0.f, 1500.f), FRotator::ZeroRotator))
	{
		if (UExponentialHeightFogComponent* FC = Fog->GetComponent())
		{
			FC->SetFogDensity(0.02f);
			FC->SetVolumetricFog(true);
		}
	}

	// Grading: bloom, vignette, punchy colour, a touch of lens fringe
	if (APostProcessVolume* PP = W->SpawnActor<APostProcessVolume>(FVector::ZeroVector, FRotator::ZeroRotator))
	{
		PP->bUnbound = true;
		FPostProcessSettings& S = PP->Settings;
		S.bOverride_BloomIntensity = true;        S.BloomIntensity = 1.6f;
		S.bOverride_BloomThreshold = true;        S.BloomThreshold = 0.6f;
		S.bOverride_VignetteIntensity = true;     S.VignetteIntensity = 0.45f;
		S.bOverride_SceneFringeIntensity = true;  S.SceneFringeIntensity = 0.6f;
		S.bOverride_ColorSaturation = true;       S.ColorSaturation = FVector4(1.25, 1.25, 1.25, 1.0);
		S.bOverride_ColorContrast = true;         S.ColorContrast = FVector4(1.1, 1.1, 1.1, 1.0);
		S.bOverride_AmbientOcclusionIntensity = true; S.AmbientOcclusionIntensity = 0.6f;
		S.bOverride_AutoExposureBias = true;      S.AutoExposureBias = 0.5f;
	}
}

void AVAGameMode::SpawnNeon(const FVector& Location, const FLinearColor& Color, float Candelas, float Radius)
{
	APointLight* Light = GetWorld()->SpawnActor<APointLight>(Location, FRotator::ZeroRotator);
	if (!Light) return;
	Light->SetMobility(EComponentMobility::Movable);
	if (UPointLightComponent* C = Cast<UPointLightComponent>(Light->GetLightComponent()))
	{
		C->IntensityUnits = ELightUnits::Candelas;
		C->SetIntensity(Candelas);
		C->SetLightColor(Color);
		C->SetAttenuationRadius(Radius);
	}
}

void AVAGameMode::FlashLight(const FVector& Location, const FLinearColor& Color, float Candelas, float Life)
{
	APointLight* Light = GetWorld()->SpawnActor<APointLight>(Location + FVector(0.f, 0.f, 60.f), FRotator::ZeroRotator);
	if (!Light) return;
	Light->SetMobility(EComponentMobility::Movable);
	if (UPointLightComponent* C = Cast<UPointLightComponent>(Light->GetLightComponent()))
	{
		C->IntensityUnits = ELightUnits::Candelas;
		C->SetIntensity(Candelas);
		C->SetLightColor(Color);
		C->SetAttenuationRadius(700.f);
		C->SetCastShadows(false);
	}
	Light->SetLifeSpan(Life);
}

void AVAGameMode::SpawnBlock(UStaticMesh* Mesh, const FVector& Location, const FVector& Scale, const FLinearColor& Color)
{
	AStaticMeshActor* Block = GetWorld()->SpawnActor<AStaticMeshActor>(Location, FRotator::ZeroRotator);
	if (!Block || !Mesh) return;
	UStaticMeshComponent* M = Block->GetStaticMeshComponent();
	M->SetMobility(EComponentMobility::Movable);
	M->SetStaticMesh(Mesh);
	Block->SetActorScale3D(Scale);
	if (UMaterialInstanceDynamic* Mat = M->CreateAndSetMaterialInstanceDynamic(0))
	{
		Mat->SetVectorParameterValue(TEXT("Color"), Color);
	}
}

void AVAGameMode::BuildArena()
{
	const FLinearColor Floor(0.05f, 0.07f, 0.13f), Wall(0.08f, 0.22f, 0.55f), Pillar(0.85f, 0.88f, 0.95f), Cover(0.9f, 0.4f, 0.05f);
	const FLinearColor Cyan(0.1f, 0.9f, 0.9f), Magenta(1.f, 0.15f, 0.6f), Warm(1.f, 0.55f, 0.15f);

	// Cube/Cylinder are 100 units wide: scale 44 = 4400 units
	SpawnBlock(Cube, Center + FVector(0, 0, -50), FVector(44, 44, 1), Floor);
	SpawnBlock(Cube, Center + FVector(2200, 0, 250), FVector(1, 44, 6), Wall);
	SpawnBlock(Cube, Center + FVector(-2200, 0, 250), FVector(1, 44, 6), Wall);
	SpawnBlock(Cube, Center + FVector(0, 2200, 250), FVector(44, 1, 6), Wall);
	SpawnBlock(Cube, Center + FVector(0, -2200, 250), FVector(44, 1, 6), Wall);

	// Four cover blocks with warm lights
	for (int32 X : { -1, 1 })
	{
		for (int32 Y : { -1, 1 })
		{
			const FVector P = Center + FVector(X * 800.f, Y * 800.f, 75.f);
			SpawnBlock(Cube, P, FVector(2.5f, 2.5f, 1.5f), Cover);
			SpawnNeon(P + FVector(0, 0, 200), Warm, 120.f, 900.f);
		}
	}

	// Ring of eight pillars, each topped with an alternating cyan/magenta neon light
	for (int32 i = 0; i < 8; ++i)
	{
		const float A = i * (PI / 4.f);
		const FVector P = Center + FVector(FMath::Cos(A) * 1300.f, FMath::Sin(A) * 1300.f, 300.f);
		SpawnBlock(Cylinder, P, FVector(1.2f, 1.2f, 6.f), Pillar);
		SpawnNeon(P + FVector(0, 0, 380), (i % 2) ? Magenta : Cyan, 300.f, 1500.f);
	}

	// Rim lights along the walls
	for (int32 i = 0; i < 12; ++i)
	{
		const float A = i * (PI / 6.f);
		SpawnNeon(Center + FVector(FMath::Cos(A) * 1900.f, FMath::Sin(A) * 1900.f, 220.f), (i % 2) ? Cyan : Magenta, 200.f, 1400.f);
	}
}

// ----------------------------------------------------------------- waves
AVAEnemy* AVAGameMode::SpawnEnemy(EVAEnemyKind Kind, const FVector& Location, int32 InWave, int32 Generation)
{
	FActorSpawnParameters Params;
	Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AdjustIfPossibleButAlwaysSpawn;
	AVAEnemy* E = GetWorld()->SpawnActor<AVAEnemy>(AVAEnemy::StaticClass(), Location, FRotator::ZeroRotator, Params);
	if (!E) return nullptr;
	E->InitKind(Kind, InWave, Generation);
	++EnemiesAlive;
	return E;
}

void AVAGameMode::SpawnWave()
{
	++Wave;
	const int32 Count = FMath::Min(3 + Wave * 2, 30);
	Queue.Reset();
	QueueIdx = 0;
	for (int32 i = 0; i < Count; ++i)
	{
		// Easy early, more kinds unlock as waves go up
		const float WGrunt = 3.f;
		const float WGnocco = Wave >= 2 ? 2.f : 0.f;
		const float WCannolo = Wave >= 4 ? 1.5f : 0.f;
		const float WPolpetta = Wave >= 6 ? 1.2f : 0.f;
		float R = FMath::FRand() * (WGrunt + WGnocco + WCannolo + WPolpetta);
		EVAEnemyKind K = EVAEnemyKind::Grunt;
		if ((R -= WGrunt) < 0.f) K = EVAEnemyKind::Grunt;
		else if ((R -= WGnocco) < 0.f) K = EVAEnemyKind::Gnocco;
		else if ((R -= WCannolo) < 0.f) K = EVAEnemyKind::Cannolo;
		else K = EVAEnemyKind::Polpetta;
		Queue.Add(K);
	}
	GetWorldTimerManager().SetTimer(SpawnTimer, this, &AVAGameMode::SpawnNext, 0.6f, true, 0.2f);
}

void AVAGameMode::SpawnNext()
{
	if (QueueIdx >= Queue.Num())
	{
		GetWorldTimerManager().ClearTimer(SpawnTimer);
		return;
	}
	if (EnemiesAlive >= 20) return;

	const float A = FMath::FRand() * 2.f * PI;
	const FVector Loc = Center + FVector(FMath::Cos(A) * 1700.f, FMath::Sin(A) * 1700.f, 150.f);
	const EVAEnemyKind K = Queue[QueueIdx++];
	if (SpawnEnemy(K, Loc, Wave, 0))
	{
		FlashLight(Loc, FLinearColor(0.4f, 0.6f, 1.f), 300.f, 0.3f);
	}
}

void AVAGameMode::EnemyKilled(int32 Points)
{
	Score += Points;
	if (--EnemiesAlive <= 0 && QueueIdx >= Queue.Num())
	{
		GetWorldTimerManager().SetTimer(WaveTimer, this, &AVAGameMode::SpawnWave, 3.f, false);
	}
}
