using UnrealBuildTool;

public class DeadAir : ModuleRules
{
    public DeadAir(ReadOnlyTargetRules Target) : base(Target)
    {
        PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
        PrivateDependencyModuleNames.AddRange(new [] { "RHI", "RenderCore", "Voice", "EngineSettings" });
        AddEngineThirdPartyPrivateStaticDependencies(Target, "libOpus");
        if (Target.Platform == UnrealTargetPlatform.Win64)
        {
            PrivateDependencyModuleNames.Add("D3D12RHI");
            AddEngineThirdPartyPrivateStaticDependencies(Target, "DX12");
            PublicSystemLibraries.Add("dxgi.lib");
            PublicSystemLibraries.Add("iphlpapi.lib");
        }
        PublicDependencyModuleNames.AddRange(new [] { "Core", "CoreUObject", "Engine", "InputCore", "Slate", "SlateCore", "Sockets", "ApplicationCore" });
    }
}
