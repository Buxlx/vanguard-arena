using UnrealBuildTool;
using System.Collections.Generic;

public class VanguardArenaTarget : TargetRules
{
	public VanguardArenaTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Game;
		DefaultBuildSettings = BuildSettingsVersion.V5;
		IncludeOrderVersion = EngineIncludeOrderVersion.Unreal5_4;
		ExtraModuleNames.Add("VanguardArena");
	}
}
