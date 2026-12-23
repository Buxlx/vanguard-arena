using UnrealBuildTool;

public class VanguardArenaEditorTarget : TargetRules
{
	public VanguardArenaEditorTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Editor;
		DefaultBuildSettings = BuildSettingsVersion.V7;
		IncludeOrderVersion = EngineIncludeOrderVersion.Unreal5_8;
		ExtraModuleNames.Add("VanguardArena");
	}
}
