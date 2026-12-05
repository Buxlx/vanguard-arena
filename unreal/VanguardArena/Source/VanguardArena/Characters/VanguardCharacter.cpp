#include "VanguardCharacter.h"
#include "Components/VanguardHealthComponent.h"
#include "Components/VanguardAbilityComponent.h"
#include "GameFramework/SpringArmComponent.h"
#include "Camera/CameraComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/Controller.h"
#include "GameFramework/PlayerController.h"
#include "Components/CapsuleComponent.h"
#include "Components/StaticMeshComponent.h"
#include "EnhancedInputComponent.h"
#include "EnhancedInputSubsystems.h"
#include "InputActionValue.h"

AVanguardCharacter::AVanguardCharacter()
{
	PrimaryActorTick.bCanEverTick = false;
	bReplicates = true;

	GetCapsuleComponent()->InitCapsuleSize(42.f, 96.f);

	bUseControllerRotationPitch = false;
	bUseControllerRotationYaw = false;
	bUseControllerRotationRoll = false;

	UCharacterMovementComponent* Movement = GetCharacterMovement();
	Movement->bOrientRotationToMovement = true;
	Movement->RotationRate = FRotator(0.f, 540.f, 0.f);
	Movement->JumpZVelocity = 600.f;
	Movement->AirControl = 0.35f;
	Movement->MaxWalkSpeed = BaseWalkSpeed;
	Movement->MinAnalogWalkSpeed = 20.f;
	Movement->BrakingDecelerationWalking = 2000.f;
	Movement->bCanWalkOffLedgesWhenCrouching = true;

	// Spec section 6: boom length ~300-400cm, lag enabled, collision enabled,
	// shoulder-offset framing rather than dead-centre.
	CameraBoom = CreateDefaultSubobject<USpringArmComponent>(TEXT("CameraBoom"));
	CameraBoom->SetupAttachment(RootComponent);
	CameraBoom->TargetArmLength = 350.f;
	CameraBoom->SocketOffset = FVector(0.f, 55.f, 70.f);
	CameraBoom->bUsePawnControlRotation = true;
	CameraBoom->bEnableCameraLag = true;
	CameraBoom->CameraLagSpeed = 12.f;
	CameraBoom->bDoCollisionTest = true;
	CameraBoom->ProbeSize = 12.f;

	FollowCamera = CreateDefaultSubobject<UCameraComponent>(TEXT("FollowCamera"));
	FollowCamera->SetupAttachment(CameraBoom, USpringArmComponent::SocketName);
	FollowCamera->bUsePawnControlRotation = false;
	FollowCamera->FieldOfView = 90.f;

	HealthComponent = CreateDefaultSubobject<UVanguardHealthComponent>(TEXT("HealthComponent"));
	AbilityComponent = CreateDefaultSubobject<UVanguardAbilityComponent>(TEXT("AbilityComponent"));
}

void AVanguardCharacter::PostInitializeComponents()
{
	Super::PostInitializeComponents();
	ApplyOperatorData();

	if (HealthComponent)
	{
		HealthComponent->OnDeath.AddDynamic(this, &AVanguardCharacter::OnDied);
	}
	if (AbilityComponent)
	{
		AbilityComponent->OnAbilityActiveChanged.AddDynamic(this, &AVanguardCharacter::OnAbilityActiveChanged);
	}
}

void AVanguardCharacter::ApplyOperatorData_Implementation()
{
	if (!OperatorData)
	{
		return;
	}

	BaseWalkSpeed = OperatorData->GetMaxWalkSpeed();
	GetCharacterMovement()->MaxWalkSpeed = BaseWalkSpeed;

	if (HealthComponent)
	{
		HealthComponent->InitializeHealth(OperatorData->GetMaxHealth());
	}
	if (AbilityComponent)
	{
		AbilityComponent->Config = OperatorData->Ability;
	}
}

void AVanguardCharacter::PossessedBy(AController* NewController)
{
	Super::PossessedBy(NewController);

	if (APlayerController* PC = Cast<APlayerController>(NewController))
	{
		if (UEnhancedInputLocalPlayerSubsystem* Subsystem = ULocalPlayer::GetSubsystem<UEnhancedInputLocalPlayerSubsystem>(PC->GetLocalPlayer()))
		{
			if (DefaultMappingContext)
			{
				Subsystem->AddMappingContext(DefaultMappingContext, 0);
			}
		}
	}
}

void AVanguardCharacter::SetupPlayerInputComponent(UInputComponent* PlayerInputComponent)
{
	Super::SetupPlayerInputComponent(PlayerInputComponent);

	if (UEnhancedInputComponent* EIC = Cast<UEnhancedInputComponent>(PlayerInputComponent))
	{
		if (MoveAction) EIC->BindAction(MoveAction, ETriggerEvent::Triggered, this, &AVanguardCharacter::Input_Move);
		if (LookAction) EIC->BindAction(LookAction, ETriggerEvent::Triggered, this, &AVanguardCharacter::Input_Look);
		if (JumpAction)
		{
			EIC->BindAction(JumpAction, ETriggerEvent::Started, this, &ACharacter::Jump);
			EIC->BindAction(JumpAction, ETriggerEvent::Completed, this, &ACharacter::StopJumping);
		}
		if (SprintAction)
		{
			EIC->BindAction(SprintAction, ETriggerEvent::Started, this, &AVanguardCharacter::Input_SprintStart);
			EIC->BindAction(SprintAction, ETriggerEvent::Completed, this, &AVanguardCharacter::Input_SprintEnd);
		}
		if (CrouchAction) EIC->BindAction(CrouchAction, ETriggerEvent::Started, this, &AVanguardCharacter::Input_CrouchToggle);
		if (AimAction)
		{
			EIC->BindAction(AimAction, ETriggerEvent::Started, this, &AVanguardCharacter::Input_AimStart);
			EIC->BindAction(AimAction, ETriggerEvent::Completed, this, &AVanguardCharacter::Input_AimEnd);
		}
		if (AbilityAction) EIC->BindAction(AbilityAction, ETriggerEvent::Started, this, &AVanguardCharacter::Input_Ability);
	}
}

void AVanguardCharacter::Input_Move(const FInputActionValue& Value)
{
	const FVector2D MoveInput = Value.Get<FVector2D>();
	if (!Controller) return;

	const FRotator YawRotation(0.f, Controller->GetControlRotation().Yaw, 0.f);
	const FVector Forward = FRotationMatrix(YawRotation).GetUnitAxis(EAxis::X);
	const FVector Right = FRotationMatrix(YawRotation).GetUnitAxis(EAxis::Y);

	AddMovementInput(Forward, MoveInput.Y);
	AddMovementInput(Right, MoveInput.X);
}

void AVanguardCharacter::Input_Look(const FInputActionValue& Value)
{
	const FVector2D LookInput = Value.Get<FVector2D>();
	AddControllerYawInput(LookInput.X);
	AddControllerPitchInput(LookInput.Y);
}

void AVanguardCharacter::Input_SprintStart()
{
	GetCharacterMovement()->MaxWalkSpeed = BaseWalkSpeed * 1.4f;
}

void AVanguardCharacter::Input_SprintEnd()
{
	GetCharacterMovement()->MaxWalkSpeed = bIsAiming ? BaseWalkSpeed * 0.6f : BaseWalkSpeed;
}

void AVanguardCharacter::Input_CrouchToggle()
{
	if (GetCharacterMovement()->IsCrouching())
	{
		UnCrouch();
	}
	else
	{
		Crouch();
	}
}

void AVanguardCharacter::Input_AimStart()
{
	bIsAiming = true;
	GetCharacterMovement()->MaxWalkSpeed = BaseWalkSpeed * 0.6f;
	CameraBoom->TargetArmLength = 180.f;
}

void AVanguardCharacter::Input_AimEnd()
{
	bIsAiming = false;
	GetCharacterMovement()->MaxWalkSpeed = BaseWalkSpeed;
	CameraBoom->TargetArmLength = 350.f;
}

void AVanguardCharacter::Input_Ability()
{
	if (AbilityComponent)
	{
		AbilityComponent->TryActivate();
	}
}

void AVanguardCharacter::OnAbilityActiveChanged(bool bIsActive)
{
	// Base implementation intentionally does nothing - each operator subclass
	// applies its own effect by overriding this (see Vega/Brick/Rook/Mara).
}

void AVanguardCharacter::OnDied(AActor* Killer)
{
	GetCharacterMovement()->DisableMovement();
	SetActorEnableCollision(false);
	if (Controller)
	{
		Controller->UnPossess();
	}
}

void AVanguardCharacter::AttachWeaponMeshToHand(UStaticMeshComponent* WeaponMesh)
{
	if (WeaponMesh)
	{
		WeaponMesh->AttachToComponent(GetMesh(), FAttachmentTransformRules::SnapToTargetNotIncludingScale, WeaponSocketName);
	}
}
