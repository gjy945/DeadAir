using UnrealBuildTool;

public class DeadAir : ModuleRules
{
    public DeadAir(ReadOnlyTargetRules Target) : base(Target)
    {
        PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
        if (Target.bBuildEditor) PrivateDependencyModuleNames.AddRange(new [] { "RHI", "RenderCore" });
        PublicDependencyModuleNames.AddRange(new [] { "Core", "CoreUObject", "Engine", "InputCore", "Slate", "SlateCore" });
    }
}
