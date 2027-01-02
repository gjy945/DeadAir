"""Check packages used during play, including assets loaded by name at runtime."""
from pathlib import Path
import re


def required(project):
    config = (project / "Config/DefaultGame.ini").read_text(encoding="utf8")
    maps = re.findall(r'^\+MapsToCook=\(FilePath="/Game/(Generated/L\d{3})"\)$', config, re.M)
    if not maps or len(set(maps)) != len(maps):
        raise ValueError("关卡清单缺失或重复")
    result = {name + ".umap" for name in maps}
    wardrobe = (project / "Source/DeadAir/TheatreWardrobe.h").read_text(encoding="utf8")
    costumes = re.findall(r'"/Game/(Imported/Surfaces/M_Footlights\w+)"', wardrobe)
    if len(costumes) != 4 or len(set(costumes)) != 4:
        raise ValueError("剧场衣料和面罩清单不完整")
    result.update(name + ".uasset" for name in costumes)
    # NightShift is a transient world. Its string references do not cause
    # Unreal to cook an asset just because it appears on the title screen.
    lobby = (project / "Source/DeadAir/NightShift.cpp").read_text(encoding="utf8")
    walls = re.findall(r'Wall\(TEXT\("(\w+)"\)', lobby)
    props = re.findall(r'Prop\(TEXT\("(\w+)"\),([^,]+),', lobby)
    if not walls or not props:
        raise ValueError("未能读取前厅的运行时资源")
    result.update(f"Imported/Surfaces/M_{key}.uasset" for key in walls)
    for group, expression in props:
        # Also include both alternatives of the window / pillar selection.
        keys = re.findall(r'TEXT\("(\w+)"\)', expression)
        if not keys:
            raise ValueError("前厅模型名无法解析 " + expression)
        result.update(f"Imported/{group}/{key}/{key}/StaticMeshes/{key}.uasset" for key in keys)
    result.update(path + ".uasset" for path in re.findall(r'"/Game/(Imported/[\w/]+)\.\w+"', lobby))
    content = project / "Content"
    for folder in ("Audio", "Kit/Pictures"):
        for path in (content / "Imported" / folder).glob("*.uasset"):
            result.add(path.relative_to(content).as_posix())
    return result


def check(project, cooked):
    """Accept a loose Cook output directory or Unreal's -CookList log."""
    needed = required(project)
    if cooked.is_file():
        log = cooked.read_text(encoding="utf-8-sig", errors="replace")
        found = set(re.findall(r'LogCookList:\s*(?:Display:\s*)?/Game/([^,\s]+)', log))
        missing = [name for name in needed if name.rsplit(".", 1)[0] not in found]
    else:
        missing = [name for name in needed if not (cooked / name).is_file()
                   or not (cooked / name).stat().st_size]
    if missing:
        raise ValueError("打包资源缺失或为空\n" + "\n".join(sorted(missing)))
    levels = sum(path.endswith(".umap") for path in needed)
    print(f"已核对 {len(needed)} 个打包条目，含 {levels} 关和 4 种剧场材质。")


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cooked", type=Path, help="Cook 输出的 Content 目录或 -CookList 日志")
    try:
        check(Path(__file__).resolve().parents[1], parser.parse_args().cooked)
    except ValueError as exc:
        parser.error(str(exc))
