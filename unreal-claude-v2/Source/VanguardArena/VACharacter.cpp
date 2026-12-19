#include "VACharacter.h"
#include "VAEnemy.h"
#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Components/PointLightComponent.h"
#include "Engine/StaticMesh.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/PlayerController.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "UObject/ConstructorHelpers.h"
#include "DrawDebugHelpers.h"
#include "TimerManager.h"
#include "Engine/World.h"

AVACharacter::AVACharacter()
{
	PrimaryActorTick.bCanEverTick = true;

	// Enemy shots (visibility traces) must be able to hit the player
	GetCapsuleComponent()->SetCollisionResponseToChannel(ECC_Visibility, ECR_Block);

	Camera = CreateDefaultSubobject<UCameraComponent>(TEXT("Camera"));
	Camera->SetupAttachment(GetCapsuleComponent());
	Camera->SetRelativeLocation(FVector(0.f, 0.f, 64.f));
	Camera->bUsePawnControlRotation = true;

	static ConstructorHelpers::FObjectFinder<UStaticMesh> CubeFinder(TEXT("/Engine/BasicShapes/Cube.Cube"));
	static ConstructorHelpers::FObjectFinder<UStaticMesh> CylFinder(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));

	GunBody = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("GunBody"));
	GunBody->SetupAttachment(Camera);
	GunBody->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	GunBody->SetCastShadow(false);
	GunBody->SetRelativeLocation(FVector(45.f, 20.f, -18.f));
	GunBody->SetRelativeScale3D(FVector(0.5f, 0.09f, 0.12f));
	if (CubeFinder.Succeeded()) GunBody->SetStaticMesh(CubeFinder.Object);

	GunBarrel = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("GunBarrel"));
	GunBarrel->SetupAttachment(Camera);
	GunBarrel->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	GunBarrel->SetCastShadow(false);
	GunBarrel->SetRelativeLocation(FVector(72.f, 20.f, -16.f));
	GunBarrel->SetRelativeRotation(FRotator(90.f, 0.f, 0.f));
	GunBarrel->SetRelativeScale3D(FVector(0.05f, 0.05f, 0.35f));
	if (CylFinder.Succeeded()) GunBarrel->SetStaticMesh(CylFinder.Object);

	MuzzleLight = CreateDefaultSubobject<UPointLightComponent>(TEXT("MuzzleLight"));
	MuzzleLight->SetupAttachment(Camera);
	MuzzleLight->SetRelativeLocation(FVector(100.f, 20.f, -14.f));
	MuzzleLight->IntensityUnits = ELightUnits::Candelas;
	MuzzleLight->SetIntensity(60.f);
	MuzzleLight->SetLightColor(FLinearColor(1.f, 0.75f, 0.3f));
	MuzzleLight->SetAttenuationRadius(700.f);
	MuzzleLight->SetCastShadows(false);
	MuzzleLight->SetVisibility(false);

	GetCharacterMovement()->JumpZVelocity = 500.f;
}

void AVACharacter::BeginPlay()
{
	Super::BeginPlay();
	Ammo = MagSize;
	Health = MaxHealth;
	if (UMaterialInstanceDynamic* M = GunBody->CreateAndSetMaterialInstanceDynamic(0))
		M->SetVectorParameterValue(TEXT("Color"), FLinearColor(0.04f, 0.1f, 0.25f));
	if (UMaterialInstanceDynamic* M = GunBarrel->CreateAndSetMaterialInstanceDynamic(0))
		M->SetVectorParameterValue(TEXT("Color"), FLinearColor(0.1f, 0.85f, 0.8f));
	if (APlayerController* PC = Cast<APlayerController>(GetController()))
	{
		PC->SetInputMode(FInputModeGameOnly());
	}
}

void AVACharacter::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);

	// Muzzle flash, FOV kick and gun recoil settle back every frame
	if (GetWorld()->GetTimeSeconds() > MuzzleOffTime) MuzzleLight->SetVisibility(false);
	CamFOV = FMath::FInterpTo(CamFOV, 90.f, DeltaSeconds, 12.f);
	Camera->SetFieldOfView(CamFOV);
	GunKick = FMath::FInterpTo(GunKick, 0.f, DeltaSeconds, 18.f);
	GunBody->SetRelativeLocation(FVector(45.f - GunKick * 8.f, 20.f, -18.f));
	GunBarrel->SetRelativeLocation(FVector(72.f - GunKick * 8.f, 20.f, -16.f));

	APlayerController* PC = Cast<APlayerController>(GetController());
	if (!PC || IsDead()) return;

	// Look: mouse, or right stick (gamepad / phone virtual stick)
	float MouseX = 0.f, MouseY = 0.f;
	PC->GetInputMouseDelta(MouseX, MouseY);
	const float StickX = PC->GetInputAnalogKeyState(EKeys::Gamepad_RightX);
	const float StickY = PC->GetInputAnalogKeyState(EKeys::Gamepad_RightY);
	AddControllerYawInput(MouseX + StickX * 60.f * DeltaSeconds);
	AddControllerPitchInput(-(MouseY + StickY * 45.f * DeltaSeconds));

	// Move: WASD or left stick
	float Forward = PC->GetInputAnalogKeyState(EKeys::Gamepad_LeftY);
	float Right = PC->GetInputAnalogKeyState(EKeys::Gamepad_LeftX);
	if (PC->IsInputKeyDown(EKeys::W)) Forward += 1.f;
	if (PC->IsInputKeyDown(EKeys::S)) Forward -= 1.f;
	if (PC->IsInputKeyDown(EKeys::D)) Right += 1.f;
	if (PC->IsInputKeyDown(EKeys::A)) Right -= 1.f;
	AddMovementInput(GetActorForwardVector(), Forward);
	AddMovementInput(GetActorRightVector(), Right);

	GetCharacterMovement()->MaxWalkSpeed = PC->IsInputKeyDown(EKeys::LeftShift) ? 900.f : 600.f;
	if (PC->WasInputKeyJustPressed(EKeys::SpaceBar)) Jump();
	if (PC->WasInputKeyJustPressed(EKeys::R)) StartReload();
	if (PC->IsInputKeyDown(EKeys::LeftMouseButton) || PC->IsInputKeyDown(EKeys::Gamepad_RightTrigger)) Fire();
}

void AVACharacter::Fire()
{
	const float Now = GetWorld()->GetTimeSeconds();
	if (bReloading || Now < NextShotTime) return;
	if (Ammo <= 0) { StartReload(); return; }

	NextShotTime = Now + 0.12f;
	--Ammo;

	// Juice: muzzle flash, FOV punch, gun kick
	MuzzleLight->SetVisibility(true);
	MuzzleOffTime = Now + 0.04f;
	CamFOV = 86.f;
	GunKick = 1.f;

	const FVector Start = Camera->GetComponentLocation();
	const FVector End = Start + Camera->GetForwardVector() * 10000.f;
	FHitResult Hit;
	FCollisionQueryParams Params;
	Params.AddIgnoredActor(this);
	const bool bHit = GetWorld()->LineTraceSingleByChannel(Hit, Start, End, ECC_Visibility, Params);
	if (bHit && Hit.GetActor())
	{
		UGameplayStatics::ApplyDamage(Hit.GetActor(), GunDamage, GetController(), this, nullptr);
		if (Cast<AVAEnemy>(Hit.GetActor())) LastHitMarkerTime = Now;
		DrawDebugSphere(GetWorld(), Hit.ImpactPoint, 8.f, 6, FColor(255, 220, 80), false, 0.1f, 0, 1.5f);
	}
	const FVector Muzzle = Camera->GetComponentLocation() + Camera->GetForwardVector() * 80.f
		- Camera->GetUpVector() * 15.f + Camera->GetRightVector() * 20.f;
	DrawDebugLine(GetWorld(), Muzzle, bHit ? Hit.ImpactPoint : End, FColor(80, 255, 240), false, 0.06f, 0, 2.f);
}

void AVACharacter::StartReload()
{
	if (bReloading || Ammo == MagSize) return;
	bReloading = true;
	FTimerHandle Handle;
	GetWorldTimerManager().SetTimer(Handle, this, &AVACharacter::FinishReload, 1.5f, false);
}

void AVACharacter::FinishReload()
{
	Ammo = MagSize;
	bReloading = false;
}

float AVACharacter::TakeDamage(float Amount, FDamageEvent const& Event, AController* EventInstigator, AActor* DamageCauser)
{
	if (IsDead()) return 0.f;
	Health = FMath::Max(0.f, Health - Amount);
	LastDamagedTime = GetWorld()->GetTimeSeconds();
	if (IsDead())
	{
		FTimerHandle Handle;
		GetWorldTimerManager().SetTimer(Handle, this, &AVACharacter::ReloadArena, 3.f, false);
	}
	return Amount;
}

void AVACharacter::ReloadArena()
{
	UGameplayStatics::OpenLevel(this, FName(*UGameplayStatics::GetCurrentLevelName(this)));
}
