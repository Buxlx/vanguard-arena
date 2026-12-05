#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "Data/VanguardOperatorData.h"
#include "VanguardCharacter.generated.h"

class USpringArmComponent;
class UCameraComponent;
class UStaticMeshComponent;
class UVanguardHealthComponent;
class UVanguardAbilityComponent;
class UInputMappingContext;
class UInputAction;
struct FInputActionValue;

/**
 * Base third-person operator (spec sections 6 & 9). Owns the camera/movement
 * rig, the weapon-hand attach socket, and the Health/Ability components; reads
 * its stats and art references from a UVanguardOperatorData asset rather than
 * hard-coding them here, so Vega/Brick/Rook/Mara are thin subclasses that only
 * configure data and react to their own ability (spec: "Use Data Assets for
 * operator configuration rather than hardcoding character statistics in
 * multiple Blueprints"). Movement replicates for free via
 * ACharacter/UCharacterMovementComponent; health/ability state replicate
 * through their own components. This class is Abstract - spawn one of the four
 * operator subclasses, never this one directly.
 *
 * STATUS: compiles by inspection only - there is no Unreal Engine installation
 * in the sandbox that produced this code, so it has not been opened in the
 * Editor, compiled, or play-tested. See DESIGN_NOTES.md at the project root
 * for the full list of what could and could not be verified.
 */
UCLASS(Abstract)
class VANGUARDARENA_API AVanguardCharacter : public ACharacter
{
	GENERATED_BODY()

public:
	AVanguardCharacter();

	virtual void SetupPlayerInputComponent(UInputComponent* PlayerInputComponent) override;
	virtual void PossessedBy(AController* NewController) override;
	virtual void PostInitializeComponents() override;

	UFUNCTION(BlueprintPure, Category = "Vanguard|Operator")
	UVanguardOperatorData* GetOperatorData() const { return OperatorData; }

	// Attaches a weapon's mesh to this character's hand socket (spec section 6:
	// weapon attachment system). No weapon base class exists yet in this pass
	// (Section 9's class list does not include one) - this is the hook point a
	// future AVanguardWeapon would call into.
	UFUNCTION(BlueprintCallable, Category = "Vanguard|Weapon")
	void AttachWeaponMeshToHand(UStaticMeshComponent* WeaponMesh);

	UPROPERTY(BlueprintReadOnly, VisibleAnywhere, Category = "Vanguard|Components")
	TObjectPtr<USpringArmComponent> CameraBoom;

	UPROPERTY(BlueprintReadOnly, VisibleAnywhere, Category = "Vanguard|Components")
	TObjectPtr<UCameraComponent> FollowCamera;

	UPROPERTY(BlueprintReadOnly, VisibleAnywhere, Category = "Vanguard|Components")
	TObjectPtr<UVanguardHealthComponent> HealthComponent;

	UPROPERTY(BlueprintReadOnly, VisibleAnywhere, Category = "Vanguard|Components")
	TObjectPtr<UVanguardAbilityComponent> AbilityComponent;

	// Right-hand weapon attach socket name expected on the skeletal mesh (spec
	// section 4). Rename to match whatever socket the real rig ends up using.
	UPROPERTY(EditDefaultsOnly, Category = "Vanguard|Sockets")
	FName WeaponSocketName = TEXT("hand_r_weapon");

protected:
	// Assigned in each operator subclass's own constructor.
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Vanguard|Operator")
	TObjectPtr<UVanguardOperatorData> OperatorData;

	UPROPERTY(EditDefaultsOnly, Category = "Vanguard|Input")
	TObjectPtr<UInputMappingContext> DefaultMappingContext;

	UPROPERTY(EditDefaultsOnly, Category = "Vanguard|Input")
	TObjectPtr<UInputAction> MoveAction;

	UPROPERTY(EditDefaultsOnly, Category = "Vanguard|Input")
	TObjectPtr<UInputAction> LookAction;

	UPROPERTY(EditDefaultsOnly, Category = "Vanguard|Input")
	TObjectPtr<UInputAction> JumpAction;

	UPROPERTY(EditDefaultsOnly, Category = "Vanguard|Input")
	TObjectPtr<UInputAction> SprintAction;

	UPROPERTY(EditDefaultsOnly, Category = "Vanguard|Input")
	TObjectPtr<UInputAction> CrouchAction;

	UPROPERTY(EditDefaultsOnly, Category = "Vanguard|Input")
	TObjectPtr<UInputAction> AimAction;

	UPROPERTY(EditDefaultsOnly, Category = "Vanguard|Input")
	TObjectPtr<UInputAction> AbilityAction;

	void Input_Move(const FInputActionValue& Value);
	void Input_Look(const FInputActionValue& Value);
	void Input_SprintStart();
	void Input_SprintEnd();
	void Input_CrouchToggle();
	void Input_AimStart();
	void Input_AimEnd();
	void Input_Ability();

	// Applies OperatorData's stats to this instance. Runs from
	// PostInitializeComponents so it fires for every spawned instance (in-editor
	// placed or runtime-spawned from the lobby's operator selection alike).
	UFUNCTION(BlueprintNativeEvent, Category = "Vanguard|Operator")
	void ApplyOperatorData();
	virtual void ApplyOperatorData_Implementation();

	// Bound to AbilityComponent::OnAbilityActiveChanged. Each operator subclass
	// overrides this to implement its own ability's effect (spec section 3).
	UFUNCTION()
	virtual void OnAbilityActiveChanged(bool bIsActive);

	UFUNCTION()
	virtual void OnDied(AActor* Killer);

	float BaseWalkSpeed = 600.f;
	bool bIsAiming = false;
};
