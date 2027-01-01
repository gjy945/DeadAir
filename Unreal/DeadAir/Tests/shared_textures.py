"""Failure and verification paths for the editor's imported material pass."""
from pathlib import Path
import sys
from types import SimpleNamespace
from unittest.mock import Mock

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"Tools"))
from imported_materials import share_textures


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
