using UnrealBuildTool;

public class DeadAir : ModuleRules
{
    public DeadAir(ReadOnlyTargetRules Target) : base(Target)
    {
        PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
        if (Target.bBuildEditor) PrivateDependencyModuleNames.AddRange(new [] { "RHI", "RenderCore" });
        if (Target.bBuildEditor && Target.Platform == UnrealTargetPlatform.Win64)
        {
            PrivateDependencyModuleNames.Add("D3D12RHI");
            AddEngineThirdPartyPrivateStaticDependencies(Target, "DX12");
            PublicSystemLibraries.Add("dxgi.lib");
        }
        PublicDependencyModuleNames.AddRange(new [] { "Core", "CoreUObject", "Engine", "InputCore", "Slate", "SlateCore", "Sockets", "ApplicationCore" });
    }
}
