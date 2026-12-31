#!/usr/bin/env python3
"""Stage compiled Nilesoft Shell binaries and default imports for unified installer bundling.

Copies from src/bin/ (after building src/Shell.sln) into gui/src-tauri/resources/shell/.
"""

from __future__ import annotations

import shutil
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
SRC_BIN = REPO_ROOT / "src" / "bin"
DEST = REPO_ROOT / "gui" / "src-tauri" / "resources" / "shell"

CLEAN_SHELL_NSS = """// Nilesoft Shell GUI — Clean Default Configuration
// Leaves default Windows context menu items untouched until you customize them in the GUI.

settings
{
\tpriority = 0
\texclude.where = !process.is_explorer
\tmodify
\t{
\t\tenabled = false
\t\timage = 0
\t\ttitle = false
\t\tvisibility = false
\t\tparent = false
\t\tposition = false
\t\tseparator = false
\t\tauto = false
\t\tremove.duplicate = false
\t\tremove.disabled = false
\t\tremove.separator = false
\t}
}

theme
{
\tname = "system"
\tdark = auto
\tbackground
\t{
\t\tcolor = auto
\t\topacity = 100
\t\teffect = 0
\t}
\tborder
\t{
\t\tenabled = true
\t\tsize = 1
\t}
\tshadow
\t{
\t\tenabled = true
\t\tsize = 3
\t}
}
"""


def main() -> int:
    required = ["shell.dll", "shell.exe"]
    missing = [f for f in required if not (SRC_BIN / f).exists()]
    if missing:
        print(
            f"ERROR: Missing compiled Nilesoft Shell binaries in {SRC_BIN}: {', '.join(missing)}\n"
            "Build src/Shell.sln in Release configuration on Windows first (see .github/workflows/gui-build.yml).",
            file=sys.stderr,
        )
        return 1

    if DEST.exists():
        shutil.rmtree(DEST)
    DEST.mkdir(parents=True, exist_ok=True)

    for name in ["shell.dll", "shell.exe", "license.txt", "readme.txt"]:
        src = SRC_BIN / name
        if src.exists():
            shutil.copy2(src, DEST / name)
            print(f"Staged {name}")

    # Stage a neutral shell.nss instead of upstream src/bin/shell.nss so fresh
    # installs never add, hide, move, or restyle Windows menu items automatically.
    (DEST / "shell.nss").write_text(CLEAN_SHELL_NSS, encoding="utf-8")
    print("Staged clean default shell.nss")

    imports_src = SRC_BIN / "imports"
    if imports_src.exists():
        shutil.copytree(imports_src, DEST / "imports")
        print("Staged imports/")

    print(f"Done. Unified installer resources ready at {DEST}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
