"""Failure and verification paths for the editor's imported material pass."""
from pathlib import Path
import sys
from types import SimpleNamespace
from unittest.mock import Mock, patch
from unittest import TestCase

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"Tools"))
from imported_materials import assets, share_textures, stream_scans, tiled_scans


def entry(name,asset):
    return SimpleNamespace(asset_class_path=SimpleNamespace(asset_name=name),get_asset=Mock(return_value=asset))


def reject(reason,write):
    try:
        share_textures(api,write)
    except RuntimeError as exc:
        assert reason in str(exc),str(exc)
    else:
        raise AssertionError(reason)


api=Mock()
registry=api.AssetRegistryHelpers.get_asset_registry.return_value
bind=api.DAMapAuthor.share_imported_textures
save=api.EditorAssetLibrary.save_loaded_assets
graph,instance=Mock(),Mock()
graph.get_path_name.return_value="/Game/Imported/Surfaces/M_Desk"
other=entry("Texture2D",Mock())
registry.get_assets_by_path.return_value=[other]
reject("Failed to load",True)
registry.get_assets_by_path.return_value=[entry("Material",graph),entry("MaterialInstanceConstant",None)]
reject("Failed to load",True)
bind.assert_not_called()
registry.get_assets_by_path.return_value=[entry("Material",graph),other,entry("MaterialInstanceConstant",instance)]
bind.return_value=[graph]
reject("/Game/Imported/Surfaces/M_Desk",False)
bind.assert_called_once_with([graph,instance],False)
save.assert_not_called()
save.return_value=False
reject("Could not save",True)
bind.assert_called_with([graph,instance],True)
save.assert_called_once_with([graph],False)
save.reset_mock()
save.return_value=True
share_textures(api,True)
save.assert_called_once_with([graph],False)
bind.return_value=[]
share_textures(api,False)
save.assert_called_once()
other.get_asset.assert_not_called()
print("Shared textures: missing material, failed save, stale reload and read-only verification passed.")

# Only the non-square repeating scan sets opt into the new UE import policy.
paths=list(tiled_scans())
assert len(paths)==len(set(paths))==21 and set(paths)<=set(assets())
assert all(p.startswith("Imported/Surfaces/") for p in paths)
assert all(paths[i].endswith("Color") and paths[i+1]==paths[i][:-5]+"NormalDX"
           and paths[i+2]==paths[i][:-5]+"Masks" for i in range(0,18,3))
assert paths[-2:]==[paths[-3]+"-arm",paths[-3]+"-n"]
textures={}
for path in paths:
    props={"power_of_two_mode":None,"mip_gen_settings":None,"never_stream":True,"srgb":True}
    textures[path]=SimpleNamespace(get_editor_property=props.__getitem__,set_editor_property=props.__setitem__)
save_one=api.EditorAssetLibrary.save_loaded_asset


def scan_failure(reason,load,write):
    try:
        stream_scans(api,load,write)
    except RuntimeError as exc:
        assert reason in str(exc) and paths[0] in str(exc),str(exc)
    else:
        raise AssertionError(reason)


scan_failure("Missing tiled texture",lambda _:None,True)
scan_failure("Missing streaming mips",textures.get,False)
save_one.assert_not_called()
save_one.return_value=False
scan_failure("Could not save",textures.get,True)
save_one.assert_called_once_with(textures[paths[0]],False)
textures[paths[0]].set_editor_property("never_stream",True)
save_one.reset_mock()
save_one.return_value=True
stream_scans(api,textures.get,True)
assert save_one.call_count==21
save_one.reset_mock()
stream_scans(api,textures.get,False)
stream_scans(api,textures.get,True)
save_one.assert_not_called()
for texture in textures.values():
    prop=texture.get_editor_property
    assert prop("power_of_two_mode")==api.TexturePowerOfTwoSetting.STRETCH_TO_POWER_OF_TWO
    assert prop("mip_gen_settings")==api.TextureMipGenSettings.TMGS_FROM_TEXTURE_GROUP
    assert prop("never_stream") is False and prop("srgb") is True
print("Tiled scans: 21 channels, reload, missing texture, failed save and repeat import passed.")

# UE 5.9 updates graph edits before reporting that a NullRHI session cannot
# return compile results. All other compiler and save failures remain fatal.
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"Content/Python"))
editor=Mock()
with patch.dict(sys.modules,{"unreal":editor}):
    import surfaces
    import thermal_light

check=TestCase()
compiler=editor.MaterialEditingLibrary.recompile_material
store=editor.EditorAssetLibrary.save_loaded_asset
store.return_value=True
compiler.side_effect=RuntimeError("this editor has no renderer")
editor.SystemLibrary.parse_param.return_value=True
assert surfaces.save(graph) is graph
editor.SystemLibrary.parse_param.return_value=False
with check.assertRaisesRegex(RuntimeError,"no renderer"):
    surfaces.save(graph)
editor.SystemLibrary.parse_param.return_value=True
compiler.side_effect=RuntimeError("invalid pin")
with check.assertRaisesRegex(RuntimeError,"invalid pin"):
    surfaces.save(graph)
compiler.side_effect=None
compiler.return_value=["sampler register limit"]
with check.assertRaisesRegex(RuntimeError,"sampler register limit"):
    surfaces.save(graph)
store.assert_called_once_with(graph,False)
compiler.return_value=[]
store.return_value=False
with check.assertRaisesRegex(RuntimeError,"Cannot save material"):
    surfaces.save(graph)

class Sample:
    def __init__(self,name):
        self.texture=Mock()
        self.texture.get_name.return_value=name
        self.sampler_source=editor.SamplerSourceMode.SSM_WRAP_WORLD_GROUP_SETTINGS

    def get_editor_property(self,key):
        return getattr(self,key)

editor.MaterialExpressionTextureSample=Sample
scans=[Sample(plane+suffix) for plane in ("Tufa","Drip","Chalk","Spar","Bar","Basalt")
       for suffix in ("Color","NormalDX","Masks")]
editor.MaterialEditingLibrary.get_material_expressions.return_value=scans
thermal_light.check_sinter(graph)
scans[0].sampler_source=None
with check.assertRaisesRegex(RuntimeError,"shared wrap"):
    thermal_light.check_sinter(graph)
scans[0]=scans[1]
with check.assertRaisesRegex(RuntimeError,"18 rock textures"):
    thermal_light.check_sinter(graph)
print("UE 5.9 material saves and Level 27 sampler checks passed.")
