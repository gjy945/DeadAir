"""Exercise both UAT's loose output and Unreal's package listing."""
from pathlib import Path
from tempfile import TemporaryDirectory
import sys

project = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(project / "Tools"))
from cook_audit import check, required


def reject(path, missing):
    try:
        check(project, path)
    except ValueError as error:
        assert missing in str(error)
    else:
        raise AssertionError(f"Accepted missing package {missing}")


with TemporaryDirectory(prefix="失频 cook ") as tmp:
    folder = Path(tmp) / "Content"
    items = required(project)
    assert sum(key.endswith(".umap") for key in items) == 30
    log = folder.parent / "cook.log"
    lines = {}
    for key in sorted(items):
        path = folder / key
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(b"x")
        lines[key] = "LogCookList: Display: /Game/" + key.rsplit(".", 1)[0] + ", Instigator: test\n"
    log.write_text("".join(lines.values()), encoding="utf-8-sig")
    check(project, folder)
    check(project, log)
    shell = "Imported/Surfaces/M_FootlightsShell.uasset"
    (folder / shell).write_bytes(b"")
    reject(folder, shell)
    (folder / shell).write_bytes(b"x")
    (folder / "Generated/L074.umap").unlink()
    reject(folder, "Generated/L074.umap")
    lines[shell] = lines[shell].replace("Display: ", "Display: Rejected: ")
    log.write_text("".join(lines.values()), encoding="utf8")
    reject(log, shell)
print("Cook audit rejected missing maps, empty materials and rejected cook entries.")
