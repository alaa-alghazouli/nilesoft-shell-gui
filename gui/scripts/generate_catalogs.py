#!/usr/bin/env python3
"""Generate Nilesoft Shell GUI JSON catalogs directly from upstream repo files.

Reads:
  - src/shared/FileSystemObjects.h
  - src/shared/Resource/Shell.ttf (copied to gui/public/fonts/Shell.ttf)
  - src/shared/Resource/main.ico (copied to gui/src-tauri/icons/icon.ico)
  - src/bin/imports/images.nss
  - src/bin/imports/lang/* (including es-ES without .nss extension)
  - docs/functions/*.html
  - docs/configuration/properties.html
  - templates/glyphs.shl
  - templates/themes/*.shl
  - templates/colors.shl

Writes JSON catalogs under gui/src/catalog/.
"""

from __future__ import annotations

import html
import json
import os
import re
import shutil
import struct
import zlib
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[2]
GUI_ROOT = REPO_ROOT / "gui"
CATALOG_DIR = GUI_ROOT / "src" / "catalog"
FONTS_DIR = GUI_ROOT / "public" / "fonts"
TAURI_ICONS_DIR = GUI_ROOT / "src-tauri" / "icons"


def strip_tags(s: str) -> str:
    s = re.sub(r"<br\s*/?>", "\n", s, flags=re.I)
    s = re.sub(r"</(p|li|tr|div|h\d|dt|dd)>", "\n", s, flags=re.I)
    s = re.sub(r"<[^>]+>", "", s)
    s = html.unescape(s)
    lines = [re.sub(r"[ \t]+", " ", ln).strip() for ln in s.splitlines()]
    return "\n".join(ln for ln in lines if ln).strip()


def extract_fso() -> list[dict[str, Any]]:
    """Extract all 29 FSO entries from src/shared/FileSystemObjects.h."""
    header = (REPO_ROOT / "src" / "shared" / "FileSystemObjects.h").read_text(
        encoding="utf-8", errors="replace"
    )
    enum_match = re.search(r"enum\s+FSO\s*:\s*int32_t\s*\{(.*?)FSO_SIZE", header, re.S)
    if not enum_match:
        raise RuntimeError("Could not find FSO enum in FileSystemObjects.h")
    raw_names = re.findall(r"\b(FSO_[A-Z0-9_]+)\b", enum_match.group(1))

    # Map C++ enum names to Shell type="..." syntax & friendly metadata
    meta: dict[str, tuple[str, str, str, list[str]]] = {
        "FSO_TITLEBAR": ("titlebar", "Titlebar", "window", []),
        "FSO_EDIT": ("edit", "Text Edit Box", "window", []),
        "FSO_START": ("start", "Start Button (Win+X)", "window", []),
        "FSO_TASKBAR": ("taskbar", "Taskbar", "window", []),
        "FSO_DESKTOP": ("desktop", "Desktop Icon", "object", []),
        "FSO_DIRECTORY": ("dir", "Folder", "object", ["directory"]),
        "FSO_FILE": ("file", "File", "object", []),
        "FSO_DRIVE": ("drive", "Drive (All)", "drive", ["root"]),
        "FSO_NAMESPACE": ("namespace", "Namespace (All)", "namespace", []),
        "FSO_DRIVE_FIXED": ("fixed", "Fixed Drive", "drive", []),
        "FSO_DRIVE_VHD": ("vhd", "Virtual Drive (VHD)", "drive", []),
        "FSO_DRIVE_USB": ("usb", "USB Drive", "drive", []),
        "FSO_DRIVE_DVD": ("dvd", "DVD / Optical Drive", "drive", []),
        "FSO_DRIVE_REMOVABLE": ("removable", "Removable Drive", "drive", []),
        "FSO_DRIVE_REMOTE": ("remote", "Network Drive", "drive", []),
        "FSO_NAMESPACE_COMPUTER": ("computer", "This PC", "namespace", []),
        "FSO_NAMESPACE_RECYCLEBIN": ("recyclebin", "Recycle Bin", "namespace", []),
        "FSO_BACK": ("back", "Background (All)", "background", []),
        "FSO_BACK_DIRECTORY": ("back.dir", "Folder Background", "background", ["back.directory", "dir.back"]),
        "FSO_BACK_NAMESPACE": ("back.namespace", "Namespace Background", "background", ["namespace.back"]),
        "FSO_BACK_NAMESPACE_COMPUTER": ("back.computer", "This PC Background", "background", ["computer.back"]),
        "FSO_BACK_NAMESPACE_RECYCLEBIN": ("back.recyclebin", "Recycle Bin Background", "background", ["recyclebin.back"]),
        "FSO_BACK_DRIVE": ("back.drive", "Drive Background (All)", "background", ["back.root", "drive.back"]),
        "FSO_BACK_DRIVE_FIXED": ("back.fixed", "Fixed Drive Background", "background", ["fixed.back"]),
        "FSO_BACK_DRIVE_USB": ("back.usb", "USB Drive Background", "background", ["usb.back"]),
        "FSO_BACK_DRIVE_VHD": ("back.vhd", "VHD Drive Background", "background", ["vhd.back"]),
        "FSO_BACK_DRIVE_DVD": ("back.dvd", "DVD Drive Background", "background", ["dvd.back"]),
        "FSO_BACK_DRIVE_REMOVABLE": ("back.removable", "Removable Drive Background", "background", ["removable.back"]),
        "FSO_BACK_DRIVE_REMOTE": ("back.remote", "Network Drive Background", "background", ["remote.back"]),
    }

    items: list[dict[str, Any]] = []
    for name in raw_names:
        value, label, group, aliases = meta.get(
            name, (name.removeprefix("FSO_").lower().replace("_", "."), name, "other", [])
        )
        items.append(
            {
                "enumName": name,
                "value": value,
                "label": label,
                "group": group,
                "aliases": aliases,
            }
        )
    return items


def extract_images() -> list[dict[str, Any]]:
    """Extract built-in SVG definitions from src/bin/imports/images.nss."""
    content = (REPO_ROOT / "src" / "bin" / "imports" / "images.nss").read_text(
        encoding="utf-8", errors="replace"
    )
    vars_map: dict[str, str] = {}
    for m in re.finditer(r"^\$([A-Za-z_][A-Za-z0-9_]*)\s*=\s*'([^']*)'", content, re.M):
        vars_map[m.group(1)] = m.group(2)

    clip_path = vars_map.get(
        "clipPath",
        '<defs><clipPath id="clip0"><path fill="#fff" d="M0 0h16v16H0z"/></clipPath></defs>',
    )

    items: list[dict[str, Any]] = []
    pattern = re.compile(r"^@([^\n=]+?)\s*=\s*'\s*(<svg[\s\S]*?</svg>)\s*'", re.M)
    for m in pattern.finditer(content):
        aliases = [a.strip().lstrip("@") for a in m.group(1).split(",") if a.strip()]
        if not aliases:
            continue
        svg = m.group(2)
        svg = svg.replace("@clipPath", clip_path)
        for vname, vval in vars_map.items():
            if vname.startswith("svg_"):
                svg = svg.replace(f"@{vname}", vval)
        if "xmlns=" not in svg:
            svg = svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"', 1)
        items.append(
            {
                "name": aliases[0],
                "aliases": aliases,
                "svg": svg.strip(),
            }
        )
    return items


def parse_ttf_codepoints(ttf_path: Path) -> list[int]:
    """Parse Unicode cmap subtable (format 4 or 12) from a TTF font using stdlib struct."""
    data = ttf_path.read_bytes()
    if len(data) < 12:
        return []
    num_tables = struct.unpack_from(">H", data, 4)[0]
    cmap_offset = None
    for i in range(num_tables):
        off = 12 + i * 16
        tag = data[off : off + 4]
        if tag == b"cmap":
            cmap_offset = struct.unpack_from(">I", data, off + 8)[0]
            break
    if cmap_offset is None:
        return []

    num_subtables = struct.unpack_from(">H", data, cmap_offset + 2)[0]
    codepoints: set[int] = set()
    for i in range(num_subtables):
        s_off = cmap_offset + 4 + i * 8
        platform_id, encoding_id, rel_offset = struct.unpack_from(">HHI", data, s_off)
        sub_off = cmap_offset + rel_offset
        fmt = struct.unpack_from(">H", data, sub_off)[0]
        if (platform_id, encoding_id) not in ((3, 1), (3, 10), (0, 3), (0, 4)):
            continue
        if fmt == 4:
            seg_count = struct.unpack_from(">H", data, sub_off + 6)[0] // 2
            end_codes = struct.unpack_from(f">{seg_count}H", data, sub_off + 14)
            start_codes = struct.unpack_from(
                f">{seg_count}H", data, sub_off + 16 + seg_count * 2
            )
            id_deltas = struct.unpack_from(
                f">{seg_count}h", data, sub_off + 16 + seg_count * 4
            )
            id_range_offset_pos = sub_off + 16 + seg_count * 6
            id_range_offsets = struct.unpack_from(
                f">{seg_count}H", data, id_range_offset_pos
            )
            for idx in range(seg_count):
                start, end = start_codes[idx], end_codes[idx]
                if start == 0xFFFF and end == 0xFFFF:
                    break
                delta = id_deltas[idx]
                ro = id_range_offsets[idx]
                for cp in range(start, end + 1):
                    if ro == 0:
                        gid = (cp + delta) & 0xFFFF
                    else:
                        addr = id_range_offset_pos + idx * 2 + ro + (cp - start) * 2
                        if addr + 2 > len(data):
                            continue
                        gid = struct.unpack_from(">H", data, addr)[0]
                        if gid != 0:
                            gid = (gid + delta) & 0xFFFF
                    if gid != 0:
                        codepoints.add(cp)
        elif fmt == 12:
            num_groups = struct.unpack_from(">I", data, sub_off + 12)[0]
            for g in range(num_groups):
                start_cp, end_cp, _ = struct.unpack_from(
                    ">III", data, sub_off + 16 + g * 12
                )
                for cp in range(start_cp, end_cp + 1):
                    codepoints.add(cp)
    return sorted(cp for cp in codepoints if 0xE000 <= cp <= 0xF8FF)


def extract_glyphs() -> list[dict[str, Any]]:
    """Combine Shell.ttf Private Use Area codepoints with templates/glyphs.shl."""
    ttf_path = REPO_ROOT / "src" / "shared" / "Resource" / "Shell.ttf"
    ttf_cps = set(parse_ttf_codepoints(ttf_path)) if ttf_path.exists() else set()
    gt = (REPO_ROOT / "templates" / "glyphs.shl").read_text(
        encoding="utf-8", errors="replace"
    )
    shl_cps = {int(hx, 16) for hx in re.findall(r"\\u([0-9A-Fa-f]{4})", gt)}
    all_cps = sorted(ttf_cps | shl_cps)
    return [
        {
            "hex": f"E{cp - 0xE000:03X}" if 0xE000 <= cp <= 0xEFFF else f"{cp:04X}",
            "escape": f"\\u{cp:04X}",
            "codepoint": cp,
            "inFont": cp in ttf_cps,
            "inTemplate": cp in shl_cps,
        }
        for cp in all_cps
    ]


LANG_META: dict[str, tuple[str, str, bool]] = {
    "ar": ("Arabic", "العربية", True),
    "de-DE": ("German", "Deutsch", False),
    "en": ("English", "English", False),
    "es-ES": ("Spanish", "Español", False),
    "it": ("Italian", "Italiano", False),
    "ja": ("Japanese", "日本語", False),
    "ko": ("Korean", "한국어", False),
    "no": ("Norwegian", "Norsk", False),
    "pt-BR": ("Portuguese (Brazil)", "Português (Brasil)", False),
    "ro": ("Romanian", "Română", False),
    "ru": ("Russian", "Русский", False),
    "sl": ("Slovenian", "Slovenščina", False),
    "tr": ("Turkish", "Türkçe", False),
    "ua": ("Ukrainian", "Українська", False),
    "zh-CN": ("Chinese (Simplified)", "简体中文", False),
    "zh-TW": ("Chinese (Traditional)", "繁體中文", False),
}


def extract_languages() -> list[dict[str, Any]]:
    lang_dir = REPO_ROOT / "src" / "bin" / "imports" / "lang"
    results: list[dict[str, Any]] = []
    for path in sorted(lang_dir.iterdir()):
        if not path.is_file():
            continue
        code = path.stem if path.suffix == ".nss" else path.name
        text = path.read_text(encoding="utf-8", errors="replace")
        entries: dict[str, str] = {}
        for m in re.finditer(
            r'^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(?:"((?:\\.|[^"\\])*)"|\'((?:\\.|[^\'\\])*)\')',
            text,
            re.M,
        ):
            val = m.group(2) if m.group(2) is not None else m.group(3)
            entries[m.group(1)] = val
        name, native_name, rtl = LANG_META.get(code, (code, code, False))
        results.append(
            {
                "code": code,
                "fileName": path.name,
                "name": name,
                "nativeName": native_name,
                "rtl": rtl,
                "entries": entries,
            }
        )
    return results


def parse_ids() -> list[str]:
    text = (REPO_ROOT / "docs" / "functions" / "id.html").read_text(
        encoding="utf-8", errors="replace"
    )
    m = re.search(r"<pre>\s*<code>(.*?)</code>\s*</pre>", text, re.S)
    if not m:
        return []
    ids = [
        ln.strip()
        for ln in html.unescape(m.group(1)).splitlines()
        if ln.strip().startswith("id.")
    ]
    return sorted(set(ids))


def parse_commands() -> list[dict[str, Any]]:
    text = (REPO_ROOT / "docs" / "functions" / "command.html").read_text(
        encoding="utf-8", errors="replace"
    )
    commands: list[dict[str, Any]] = []
    seen: set[str] = set()
    for sec in re.finditer(r'<section[^>]*id="([^"]+)"[^>]*>(.*?)</section>', text, re.S):
        sid, body = sec.group(1), sec.group(2)
        if sid == "list":
            pre_m = re.search(r"<pre>\s*<code>(.*?)</code>\s*</pre>", body, re.S)
            if pre_m:
                for ln in html.unescape(pre_m.group(1)).splitlines():
                    cmd = ln.strip()
                    if cmd.startswith("command.") and cmd not in seen:
                        seen.add(cmd)
                        label = cmd.removeprefix("command.").replace("_", " ").title()
                        commands.append(
                            {
                                "name": cmd,
                                "syntax": cmd,
                                "description": f"Built-in Shell command: {label}",
                                "hasArgs": False,
                            }
                        )
        else:
            h5 = re.search(r"<h5>(.*?)</h5>", body, re.S)
            p = re.search(r"<p>(.*?)</p>", body, re.S)
            code = re.search(r"<code>(.*?)</code>", body, re.S)
            name = sid
            if name not in seen:
                seen.add(name)
                commands.append(
                    {
                        "name": name,
                        "syntax": strip_tags(code.group(1)) if code else (strip_tags(h5.group(1)) if h5 else name),
                        "description": strip_tags(p.group(1)) if p else "",
                        "hasArgs": True,
                    }
                )
    return commands


def parse_colors() -> list[dict[str, str]]:
    """Extract color.* names from docs/functions/color.html and templates/colors.shl."""
    text = (REPO_ROOT / "docs" / "functions" / "color.html").read_text(
        encoding="utf-8", errors="replace"
    )
    names: list[str] = []
    for pre in re.finditer(r"<pre>(.*?)</pre>", text, re.S):
        for ln in strip_tags(pre.group(1)).splitlines():
            ln = ln.strip()
            if ln.startswith("color.") and "(" not in ln and ln not in names:
                names.append(ln)
    return [{"name": n, "css": n.removeprefix("color.")} for n in names]


NAMESPACE_ALIASES: dict[str, list[str]] = {
    "appx": ["package"],
    "window": ["wnd"],
    "str": ["string"],
}

NAMESPACE_DESCS: dict[str, str] = {
    "app": "Application paths, version, and runtime metadata",
    "appx": "Windows Store / MSIX package queries (alias: package)",
    "clipboard": "Read, write, and inspect the system clipboard",
    "color": "Named colors, RGB/RGBA, lighten/darken, opacity, and accent colors",
    "command": "Built-in Explorer and Shell actions (copy, navigate, restart, toggle)",
    "id": "System context menu item identifiers and titles/icons",
    "image": "Glyph, SVG, icon resource, and shape generators",
    "ini": "Read and write INI configuration files",
    "input": "Prompt the user for text input",
    "io": "File system queries, attributes, timestamps, rename, and create",
    "key": "Keyboard modifier checks (shift, ctrl, alt, mouse buttons) and send keys",
    "msg": "Display modal message boxes and play system beeps",
    "path": "Path manipulation, exists checks, join, parent, name, and extension",
    "process": "Host process handle, name, ID, path, and Explorer detection",
    "reg": "Windows Registry read, write, and exists checks",
    "regex": "Regular expression match and replace helpers",
    "sel": "Currently selected files, folders, paths, counts, and extensions",
    "str": "String manipulation, casing, splitting, formatting, and GUIDs",
    "sys": "Operating system info, dark mode, language, datetime, and directories",
    "this": "Properties of the current context menu item being modified or rendered",
    "user": "Current username and standard user folders (desktop, downloads, appdata)",
    "window": "Target window metadata, type checks, and WM_COMMAND/SendMessage (alias: wnd)",
}


def parse_functions() -> list[dict[str, Any]]:
    fn_dir = REPO_ROOT / "docs" / "functions"
    namespaces: list[dict[str, Any]] = []
    for path in sorted(fn_dir.glob("*.html")):
        if path.name == "index.html":
            continue
        ns = path.stem
        text = path.read_text(encoding="utf-8", errors="replace")
        entries: list[dict[str, Any]] = []
        seen_names: set[str] = set()

        def add_entry(name: str, syntax: str, desc: str, params: list[dict[str, str]] | None = None, example: str = "") -> None:
            clean = name.strip().rstrip(",")
            if not clean or clean in seen_names:
                return
            seen_names.add(clean)
            entries.append(
                {
                    "name": clean,
                    "syntax": syntax.strip() or clean,
                    "description": desc.strip(),
                    "params": params or [],
                    "example": example.strip(),
                }
            )

        sections = list(re.finditer(r'<section[^>]*id="([^"]+)"[^>]*>(.*?)</section>', text, re.S))
        if sections and ns not in ("this", "process", "window", "id"):
            for sec in sections:
                sid, body = sec.group(1), sec.group(2)
                if sid == "list":
                    pre_m = re.search(r"<pre>\s*<code>(.*?)</code>\s*</pre>", body, re.S)
                    if pre_m:
                        for ln in html.unescape(pre_m.group(1)).splitlines():
                            cmd = ln.strip()
                            if cmd:
                                add_entry(cmd, cmd, "")
                    continue
                if ns == "user" and sid == "user-functions":
                    pre_m = re.search(r"<pre>\s*<code>(.*?)</code>\s*</pre>", body, re.S)
                    if pre_m:
                        for ln in html.unescape(pre_m.group(1)).splitlines():
                            item = ln.strip().split()[0] if ln.strip() else ""
                            if item:
                                add_entry(item, ln.strip(), f"User directory path: {item}")
                    continue
                h5_m = re.search(r"<h5>(.*?)</h5>", body, re.S)
                title = strip_tags(h5_m.group(1)) if h5_m else sid
                # First paragraph as description (skip "Syntax", "Parameters", "Example")
                desc = ""
                for pm in re.finditer(r"<p>(.*?)</p>", body, re.S):
                    pt = strip_tags(pm.group(1))
                    if pt.lower() not in ("syntax", "parameters", "parameter", "example", "examples", "return value", "returns"):
                        desc = pt
                        break
                code_m = re.search(r"(?:Syntax</p>\s*)?<code[^>]*>(.*?)</code>", body, re.S | re.I)
                syntax = strip_tags(code_m.group(1)) if code_m else title
                params: list[dict[str, str]] = []
                for dl in re.finditer(r"<dt>(.*?)</dt>\s*<dd>(.*?)</dd>", body, re.S):
                    params.append({"name": strip_tags(dl.group(1)), "description": strip_tags(dl.group(2))})
                ex_m = re.search(r"<pre[^>]*>\s*<code[^>]*>(.*?)</code>\s*</pre>", body, re.S)
                example = strip_tags(ex_m.group(1)) if ex_m else ""
                # Handle comma-separated names like "image.svg,"
                base_name = sid.rstrip(",")
                if "(" in title and base_name.startswith(ns):
                    add_entry(base_name, title, desc, params, example)
                else:
                    add_entry(base_name, syntax, desc, params, example)
        elif ns == "id":
            for ident in parse_ids():
                add_entry(ident, ident, f"System menu item identifier ({ident.removeprefix('id.').replace('_', ' ')})")
        elif ns in ("this", "process", "window"):
            pre_m = re.search(r"<pre>\s*<code>(.*?)</code>\s*</pre>", text, re.S)
            if pre_m:
                for raw in html.unescape(pre_m.group(1)).splitlines():
                    ln = raw.strip()
                    if not ln:
                        continue
                    parts = ln.split("//", 1)
                    sig = parts[0].strip()
                    cmt = parts[1].strip() if len(parts) > 1 else ""
                    name = sig.split("(")[0].strip()
                    add_entry(name, sig, cmt)
        elif ns == "color":
            for c in parse_colors():
                cname = c["name"]
                add_entry(cname, cname, f"Predefined color {c['css']}")
            for h5_m in re.finditer(r"<h5>(color\.[^<]+)</h5>", text):
                sig = strip_tags(h5_m.group(1))
                name = sig.split("(")[0].split()[0]
                add_entry(name, sig, f"Color helper function {name}")
        elif ns == "msg":
            add_entry("msg", "msg(text, title?, flags?)", "Displays a modal message box dialog and returns the clicked button ID.", [
                {"name": "text", "description": "The message text to display."},
                {"name": "title", "description": "Optional dialog title (defaults to Nilesoft Shell)."},
                {"name": "flags", "description": "Bitwise-OR combination of icon, button, default button, and modality flags."},
            ], 'msg("Hello!", "Nilesoft Shell", msg.info | msg.ok)')
            add_entry("msg.beep", "msg.beep(type?)", "Plays a system waveform sound.", [], "msg.beep(msg.warning)")
            for dt in re.finditer(r"<dt>(msg\.[a-z0-9_]+)(?:\s+or\s+\d+)?</dt>\s*<dd>(.*?)</dd>", text, re.S):
                add_entry(dt.group(1), dt.group(1), strip_tags(dt.group(2)))

        namespaces.append(
            {
                "name": ns,
                "aliases": NAMESPACE_ALIASES.get(ns, []),
                "description": NAMESPACE_DESCS.get(ns, ""),
                "entries": entries,
            }
        )
    return namespaces


def extract_theme_presets() -> list[dict[str, Any]]:
    """Return built-in + templates/themes/*.shl theme presets."""
    presets: list[dict[str, Any]] = [
        {
            "id": "system-auto",
            "label": "System (Default)",
            "source": "builtin",
            "description": "Follows the default Windows light/dark menu appearance without automatic item changes.",
            "theme": {
                "presetId": "system-auto",
                "name": "system",
                "dark": "auto",
                "view": "auto",
                "background": {"color": "auto", "opacity": "auto", "effect": "auto", "tintColor": None, "image": None, "gradient": None},
                "image": {"enabled": True, "colors": [], "gap": None, "size": None, "glyph": None, "scale": True, "align": 2},
                "layout": {"width": None, "rtl": False, "popupAlign": 0},
            },
        },
        {
            "id": "modern-auto",
            "label": "Modern (Auto)",
            "source": "builtin",
            "description": "Follows Windows light/dark theme with modern acrylic styling.",
            "theme": {
                "presetId": "modern-auto",
                "name": "modern",
                "dark": "auto",
                "view": "auto",
                "background": {"color": "auto", "opacity": "auto", "effect": "auto", "tintColor": None, "image": None, "gradient": None},
                "image": {"enabled": True, "colors": [], "gap": None, "size": None, "glyph": None, "scale": True, "align": 2},
                "layout": {"width": None, "rtl": False, "popupAlign": 0},
            },
        },
        {
            "id": "modern-dark",
            "label": "Modern Dark",
            "source": "builtin",
            "description": "Crisp dark fluent menu with subtle blur.",
            "theme": {
                "presetId": "modern-dark",
                "name": "modern",
                "dark": True,
                "view": "auto",
                "background": {"color": "#1f1f23", "opacity": 88, "effect": 2, "tintColor": "#18181b", "image": None, "gradient": None},
                "item": {
                    "radius": 2,
                    "text": {"normal": "#f4f4f5", "normalDisabled": "#71717a", "select": "#ffffff", "selectDisabled": "#a1a1aa", "align": None},
                    "back": {"normal": "transparent", "normalDisabled": "transparent", "select": "#2e3138", "selectDisabled": "transparent"},
                    "border": {"normal": "transparent", "normalDisabled": "transparent", "select": "#3f444d", "selectDisabled": "transparent"},
                },
                "border": {"enabled": True, "size": 1, "color": "#383842", "opacity": 85, "radius": 2},
                "shadow": {"enabled": True, "size": 12, "color": "#000000", "opacity": 45, "offset": 4},
                "separator": {"size": 1, "color": "#383842", "opacity": 70},
                "image": {"enabled": True, "colors": ["#a1a1aa", "#60a5fa", "#1e3a5f"], "gap": None, "size": None, "glyph": None, "scale": True, "align": 2},
            },
        },
        {
            "id": "modern-light",
            "label": "Modern Light",
            "source": "builtin",
            "description": "Bright clean Windows 11 surface with subtle drop shadow.",
            "theme": {
                "presetId": "modern-light",
                "name": "modern",
                "dark": False,
                "view": "auto",
                "background": {"color": "#fbfbfc", "opacity": 92, "effect": 2, "tintColor": "#ffffff", "image": None, "gradient": None},
                "item": {
                    "radius": 2,
                    "text": {"normal": "#18181b", "normalDisabled": "#9ca3af", "select": "#0f172a", "selectDisabled": "#9ca3af", "align": None},
                    "back": {"normal": "transparent", "normalDisabled": "transparent", "select": "#e8eef7", "selectDisabled": "transparent"},
                    "border": {"normal": "transparent", "normalDisabled": "transparent", "select": "#cbd5e1", "selectDisabled": "transparent"},
                },
                "border": {"enabled": True, "size": 1, "color": "#d4d4d8", "opacity": 90, "radius": 2},
                "shadow": {"enabled": True, "size": 10, "color": "#000000", "opacity": 20, "offset": 4},
                "separator": {"size": 1, "color": "#e4e4e7", "opacity": 100},
                "image": {"enabled": True, "colors": ["#3f3f46", "#2563eb", "#dbeafe"], "gap": None, "size": None, "glyph": None, "scale": True, "align": 2},
            },
        },
        {
            "id": "acrylic-glass",
            "label": "Acrylic Glass",
            "source": "community",
            "description": "Translucent frosted acrylic menu with cyan/indigo accent.",
            "theme": {
                "presetId": "acrylic-glass",
                "name": "modern",
                "dark": True,
                "view": "auto",
                "background": {"color": "#141824", "opacity": 72, "effect": 3, "tintColor": "#0f172a", "image": None, "gradient": None},
                "item": {
                    "radius": 3,
                    "text": {"normal": "#e2e8f0", "normalDisabled": "#64748b", "select": "#ffffff", "selectDisabled": "#64748b", "align": None},
                    "back": {"normal": "transparent", "normalDisabled": "transparent", "select": "#2563eb", "selectDisabled": "transparent"},
                    "border": {"normal": "transparent", "normalDisabled": "transparent", "select": "#60a5fa", "selectDisabled": "transparent"},
                },
                "border": {"enabled": True, "size": 1, "color": "#64748b", "opacity": 40, "radius": 3},
                "shadow": {"enabled": True, "size": 16, "color": "#020617", "opacity": 60, "offset": 6},
                "separator": {"size": 1, "color": "#475569", "opacity": 45},
                "image": {"enabled": True, "colors": ["#cbd5e1", "#38bdf8", "#0c4a6e"], "gap": None, "size": None, "glyph": None, "scale": True, "align": 2},
            },
        },
        {
            "id": "midnight-glass",
            "label": "Midnight Glass",
            "source": "community",
            "description": "Deep indigo acrylic glass with crisp violet-indigo selection glow.",
            "theme": {
                "presetId": "midnight-glass",
                "name": "modern",
                "dark": True,
                "view": "auto",
                "background": {"color": "#0f1224", "opacity": 72, "effect": 3, "tintColor": "#0b0d1e", "image": None, "gradient": None},
                "item": {
                    "radius": 3,
                    "text": {"normal": "#eef2ff", "normalDisabled": "#6b7280", "select": "#ffffff", "selectDisabled": "#818cf8", "align": None},
                    "back": {"normal": "transparent", "normalDisabled": "transparent", "select": "#312e81", "selectDisabled": "transparent"},
                    "border": {"normal": "transparent", "normalDisabled": "transparent", "select": "#818cf8", "selectDisabled": "transparent"},
                },
                "border": {"enabled": True, "size": 1, "color": "#6366f1", "opacity": 38, "radius": 3},
                "shadow": {"enabled": True, "size": 16, "color": "#020617", "opacity": 65, "offset": 6},
                "separator": {"size": 1, "color": "#4338ca", "opacity": 35},
                "image": {"enabled": True, "colors": ["#c7d2fe", "#818cf8", "#1e1b4b"], "gap": None, "size": None, "glyph": None, "scale": True, "align": 2},
            },
        },
        {
            "id": "emerald-glass",
            "label": "Emerald Glass",
            "source": "community",
            "description": "Obsidian-teal frosted acrylic with vibrant emerald highlights.",
            "theme": {
                "presetId": "emerald-glass",
                "name": "modern",
                "dark": True,
                "view": "auto",
                "background": {"color": "#0b1816", "opacity": 70, "effect": 3, "tintColor": "#04100e", "image": None, "gradient": None},
                "item": {
                    "radius": 3,
                    "text": {"normal": "#ecfdf5", "normalDisabled": "#5c7a72", "select": "#ffffff", "selectDisabled": "#6ee7b7", "align": None},
                    "back": {"normal": "transparent", "normalDisabled": "transparent", "select": "#065f46", "selectDisabled": "transparent"},
                    "border": {"normal": "transparent", "normalDisabled": "transparent", "select": "#34d399", "selectDisabled": "transparent"},
                },
                "border": {"enabled": True, "size": 1, "color": "#34d399", "opacity": 35, "radius": 3},
                "shadow": {"enabled": True, "size": 16, "color": "#000a08", "opacity": 62, "offset": 6},
                "separator": {"size": 1, "color": "#10b981", "opacity": 28},
                "image": {"enabled": True, "colors": ["#a7f3d0", "#34d399", "#064e3b"], "gap": None, "size": None, "glyph": None, "scale": True, "align": 2},
            },
        },
        {
            "id": "aurora-glass",
            "label": "Aurora Glass",
            "source": "community",
            "description": "Glassy acrylic gradient fading from deep navy into violet.",
            "theme": {
                "presetId": "aurora-glass",
                "name": "modern",
                "dark": True,
                "view": "auto",
                "background": {
                    "color": "#0c1428",
                    "opacity": 74,
                    "effect": 3,
                    "tintColor": "#091026",
                    "image": None,
                    "gradient": {
                        "enabled": True,
                        "mode": "linear",
                        "linear": [0, 1, 0, 1],
                        "radial": [0.5, 0.5, 0.8, 0.5, 0.5],
                        "stops": [
                            {"offset": 0, "color": "#0f172a", "opacity": 82},
                            {"offset": 1, "color": "#1e1b4b", "opacity": 80},
                        ],
                    },
                },
                "item": {
                    "radius": 3,
                    "text": {"normal": "#f0f9ff", "normalDisabled": "#64748b", "select": "#ffffff", "selectDisabled": "#7dd3fc", "align": None},
                    "back": {"normal": "transparent", "normalDisabled": "transparent", "select": "#0c4a6e", "selectDisabled": "transparent"},
                    "border": {"normal": "transparent", "normalDisabled": "transparent", "select": "#38bdf8", "selectDisabled": "transparent"},
                },
                "border": {"enabled": True, "size": 1, "color": "#7dd3fc", "opacity": 38, "radius": 3},
                "shadow": {"enabled": True, "size": 18, "color": "#020617", "opacity": 65, "offset": 6},
                "separator": {"size": 1, "color": "#38bdf8", "opacity": 28},
                "image": {"enabled": True, "colors": ["#bae6fd", "#38bdf8", "#4c1d95"], "gap": None, "size": None, "glyph": None, "scale": True, "align": 2},
            },
        },
        {
            "id": "velvet-violet",
            "label": "Velvet Violet",
            "source": "community",
            "description": "Rich plum-black acrylic glass with soft lavender accents.",
            "theme": {
                "presetId": "velvet-violet",
                "name": "modern",
                "dark": True,
                "view": "auto",
                "background": {"color": "#151022", "opacity": 72, "effect": 3, "tintColor": "#120d1f", "image": None, "gradient": None},
                "item": {
                    "radius": 3,
                    "text": {"normal": "#f5f3ff", "normalDisabled": "#7c7292", "select": "#ffffff", "selectDisabled": "#c4b5fd", "align": None},
                    "back": {"normal": "transparent", "normalDisabled": "transparent", "select": "#4c1d95", "selectDisabled": "transparent"},
                    "border": {"normal": "transparent", "normalDisabled": "transparent", "select": "#a78bfa", "selectDisabled": "transparent"},
                },
                "border": {"enabled": True, "size": 1, "color": "#a78bfa", "opacity": 38, "radius": 3},
                "shadow": {"enabled": True, "size": 16, "color": "#090412", "opacity": 65, "offset": 6},
                "separator": {"size": 1, "color": "#7c3aed", "opacity": 30},
                "image": {"enabled": True, "colors": ["#ddd6fe", "#a78bfa", "#3b0764"], "gap": None, "size": None, "glyph": None, "scale": True, "align": 2},
            },
        },
        {
            "id": "tokyo-night-glass",
            "label": "Tokyo Night Glass",
            "source": "community",
            "description": "Translucent night-blue acrylic inspired by Tokyo Night.",
            "theme": {
                "presetId": "tokyo-night-glass",
                "name": "modern",
                "dark": True,
                "view": "auto",
                "background": {"color": "#16161e", "opacity": 76, "effect": 3, "tintColor": "#1a1b26", "image": None, "gradient": None},
                "item": {
                    "radius": 2,
                    "text": {"normal": "#c0caf5", "normalDisabled": "#565f89", "select": "#ffffff", "selectDisabled": "#565f89", "align": None},
                    "back": {"normal": "transparent", "normalDisabled": "transparent", "select": "#283457", "selectDisabled": "transparent"},
                    "border": {"normal": "transparent", "normalDisabled": "transparent", "select": "#7aa2f7", "selectDisabled": "transparent"},
                },
                "border": {"enabled": True, "size": 1, "color": "#414868", "opacity": 60, "radius": 2},
                "shadow": {"enabled": True, "size": 14, "color": "#0b0c12", "opacity": 62, "offset": 5},
                "separator": {"size": 1, "color": "#3b4261", "opacity": 60},
                "image": {"enabled": True, "colors": ["#7aa2f7", "#bb9af7", "#1f2335"], "gap": None, "size": None, "glyph": None, "scale": True, "align": 2},
            },
        },
        {
            "id": "frosted-slate",
            "label": "Frosted Slate",
            "source": "community",
            "description": "Airy cool-steel blur glass with crisp sky focus rings.",
            "theme": {
                "presetId": "frosted-slate",
                "name": "modern",
                "dark": True,
                "view": "auto",
                "background": {"color": "#111827", "opacity": 68, "effect": 2, "tintColor": "#0f172a", "image": None, "gradient": None},
                "item": {
                    "radius": 3,
                    "text": {"normal": "#f1f5f9", "normalDisabled": "#64748b", "select": "#ffffff", "selectDisabled": "#94a3b8", "align": None},
                    "back": {"normal": "transparent", "normalDisabled": "transparent", "select": "#1e3a5f", "selectDisabled": "transparent"},
                    "border": {"normal": "transparent", "normalDisabled": "transparent", "select": "#60a5fa", "selectDisabled": "transparent"},
                },
                "border": {"enabled": True, "size": 1, "color": "#94a3b8", "opacity": 32, "radius": 3},
                "shadow": {"enabled": True, "size": 14, "color": "#020617", "opacity": 55, "offset": 5},
                "separator": {"size": 1, "color": "#475569", "opacity": 42},
                "image": {"enabled": True, "colors": ["#cbd5e1", "#60a5fa", "#1e293b"], "gap": None, "size": None, "glyph": None, "scale": True, "align": 2},
            },
        },
        {
            "id": "nord-frost",
            "label": "Nord Frost",
            "source": "community",
            "description": "Polar Night blurred glass paired with Frost cyan highlights.",
            "theme": {
                "presetId": "nord-frost",
                "name": "modern",
                "dark": True,
                "view": "auto",
                "background": {"color": "#242933", "opacity": 80, "effect": 2, "tintColor": "#2e3440", "image": None, "gradient": None},
                "item": {
                    "radius": 2,
                    "text": {"normal": "#eceff4", "normalDisabled": "#616e88", "select": "#ffffff", "selectDisabled": "#7b88a1", "align": None},
                    "back": {"normal": "transparent", "normalDisabled": "transparent", "select": "#3b4252", "selectDisabled": "transparent"},
                    "border": {"normal": "transparent", "normalDisabled": "transparent", "select": "#88c0d0", "selectDisabled": "transparent"},
                },
                "border": {"enabled": True, "size": 1, "color": "#4c566a", "opacity": 70, "radius": 2},
                "shadow": {"enabled": True, "size": 12, "color": "#0e1116", "opacity": 50, "offset": 4},
                "separator": {"size": 1, "color": "#434c5e", "opacity": 70},
                "image": {"enabled": True, "colors": ["#d8dee9", "#88c0d0", "#3b4252"], "gap": None, "size": None, "glyph": None, "scale": True, "align": 2},
            },
        },
        {
            "id": "catppuccin-mocha",
            "label": "Catppuccin Mocha",
            "source": "community",
            "description": "Soft dark Mocha palette with subtle blur and mauve accents.",
            "theme": {
                "presetId": "catppuccin-mocha",
                "name": "modern",
                "dark": True,
                "view": "auto",
                "background": {"color": "#1e1e2e", "opacity": 88, "effect": 2, "tintColor": "#181825", "image": None, "gradient": None},
                "item": {
                    "radius": 2,
                    "text": {"normal": "#cdd6f4", "normalDisabled": "#6c7086", "select": "#ffffff", "selectDisabled": "#6c7086", "align": None},
                    "back": {"normal": "transparent", "normalDisabled": "transparent", "select": "#313244", "selectDisabled": "transparent"},
                    "border": {"normal": "transparent", "normalDisabled": "transparent", "select": "#cba6f7", "selectDisabled": "transparent"},
                },
                "border": {"enabled": True, "size": 1, "color": "#45475a", "opacity": 80, "radius": 2},
                "shadow": {"enabled": True, "size": 12, "color": "#11111b", "opacity": 55, "offset": 4},
                "separator": {"size": 1, "color": "#313244", "opacity": 90},
                "image": {"enabled": True, "colors": ["#bac2de", "#cba6f7", "#313244"], "gap": None, "size": None, "glyph": None, "scale": True, "align": 2},
            },
        },
        {
            "id": "mica-charcoal",
            "label": "Mica Charcoal",
            "source": "community",
            "description": "Native Windows 11 dark Mica surface with crisp blue focus.",
            "theme": {
                "presetId": "mica-charcoal",
                "name": "modern",
                "dark": True,
                "view": "auto",
                "background": {"color": "#1b1d24", "opacity": 88, "effect": 4, "tintColor": "#171920", "image": None, "gradient": None},
                "item": {
                    "radius": 2,
                    "text": {"normal": "#f3f4f6", "normalDisabled": "#6b7280", "select": "#ffffff", "selectDisabled": "#9ca3af", "align": None},
                    "back": {"normal": "transparent", "normalDisabled": "transparent", "select": "#2b303c", "selectDisabled": "transparent"},
                    "border": {"normal": "transparent", "normalDisabled": "transparent", "select": "#3b82f6", "selectDisabled": "transparent"},
                },
                "border": {"enabled": True, "size": 1, "color": "#323746", "opacity": 80, "radius": 2},
                "shadow": {"enabled": True, "size": 12, "color": "#000000", "opacity": 48, "offset": 4},
                "separator": {"size": 1, "color": "#2f3442", "opacity": 85},
                "image": {"enabled": True, "colors": ["#cbd5e1", "#60a5fa", "#1e293b"], "gap": None, "size": None, "glyph": None, "scale": True, "align": 2},
            },
        },
        {
            "id": "tabbed-graphite",
            "label": "Tabbed Graphite",
            "source": "community",
            "description": "Sleek Windows 11 Tabbed backdrop in neutral dark graphite.",
            "theme": {
                "presetId": "tabbed-graphite",
                "name": "modern",
                "dark": True,
                "view": "auto",
                "background": {"color": "#181a1f", "opacity": 86, "effect": 5, "tintColor": "#14161a", "image": None, "gradient": None},
                "item": {
                    "radius": 2,
                    "text": {"normal": "#e4e4e7", "normalDisabled": "#71717a", "select": "#ffffff", "selectDisabled": "#71717a", "align": None},
                    "back": {"normal": "transparent", "normalDisabled": "transparent", "select": "#272a32", "selectDisabled": "transparent"},
                    "border": {"normal": "transparent", "normalDisabled": "transparent", "select": "#52525b", "selectDisabled": "transparent"},
                },
                "border": {"enabled": True, "size": 1, "color": "#3f3f46", "opacity": 75, "radius": 2},
                "shadow": {"enabled": True, "size": 12, "color": "#000000", "opacity": 50, "offset": 4},
                "separator": {"size": 1, "color": "#2e3138", "opacity": 85},
                "image": {"enabled": True, "colors": ["#a1a1aa", "#e4e4e7", "#27272a"], "gap": None, "size": None, "glyph": None, "scale": True, "align": 2},
            },
        },
        {
            "id": "amber-slate",
            "label": "Amber Slate",
            "source": "community",
            "description": "Warm dark Mica slate paired with crisp amber highlights.",
            "theme": {
                "presetId": "amber-slate",
                "name": "modern",
                "dark": True,
                "view": "auto",
                "background": {"color": "#18181b", "opacity": 88, "effect": 4, "tintColor": "#141416", "image": None, "gradient": None},
                "item": {
                    "radius": 2,
                    "text": {"normal": "#fafaf9", "normalDisabled": "#78716c", "select": "#ffffff", "selectDisabled": "#78716c", "align": None},
                    "back": {"normal": "transparent", "normalDisabled": "transparent", "select": "#2c2822", "selectDisabled": "transparent"},
                    "border": {"normal": "transparent", "normalDisabled": "transparent", "select": "#f59e0b", "selectDisabled": "transparent"},
                },
                "border": {"enabled": True, "size": 1, "color": "#3f3a32", "opacity": 80, "radius": 2},
                "shadow": {"enabled": True, "size": 12, "color": "#000000", "opacity": 52, "offset": 4},
                "separator": {"size": 1, "color": "#33302c", "opacity": 85},
                "image": {"enabled": True, "colors": ["#d6d3d1", "#fbbf24", "#451a03"], "gap": None, "size": None, "glyph": None, "scale": True, "align": 2},
            },
        },
        {
            "id": "carbon-rose",
            "label": "Carbon Rose",
            "source": "community",
            "description": "Matte carbon dark menu accented with muted rose borders.",
            "theme": {
                "presetId": "carbon-rose",
                "name": "modern",
                "dark": True,
                "view": "auto",
                "background": {"color": "#141417", "opacity": 100, "effect": 0, "tintColor": None, "image": None, "gradient": None},
                "item": {
                    "radius": 2,
                    "text": {"normal": "#f4f4f5", "normalDisabled": "#71717a", "select": "#ffffff", "selectDisabled": "#71717a", "align": None},
                    "back": {"normal": "transparent", "normalDisabled": "transparent", "select": "#2c1920", "selectDisabled": "transparent"},
                    "border": {"normal": "transparent", "normalDisabled": "transparent", "select": "#fb7185", "selectDisabled": "transparent"},
                },
                "border": {"enabled": True, "size": 1, "color": "#3f2730", "opacity": 95, "radius": 2},
                "shadow": {"enabled": True, "size": 14, "color": "#000000", "opacity": 60, "offset": 4},
                "separator": {"size": 1, "color": "#2e2e36", "opacity": 100},
                "image": {"enabled": True, "colors": ["#d4d4d8", "#fb7185", "#4c0519"], "gap": None, "size": None, "glyph": None, "scale": True, "align": 2},
            },
        },
        {
            "id": "classic",
            "label": "Classic",
            "source": "builtin",
            "description": "Traditional compact solid Win32 menu look.",
            "theme": {
                "presetId": "classic",
                "name": "classic",
                "dark": False,
                "view": "compact",
                "background": {"color": "#f0f0f0", "opacity": 100, "effect": 0, "tintColor": None, "image": None, "gradient": None},
                "item": {
                    "radius": 0,
                    "text": {"normal": "#111111", "normalDisabled": "#808080", "select": "#ffffff", "selectDisabled": "#b0b0b0", "align": None},
                    "back": {"normal": "transparent", "normalDisabled": "transparent", "select": "#0078d7", "selectDisabled": "transparent"},
                },
                "border": {"enabled": True, "size": 1, "color": "#a0a0a0", "opacity": 100, "radius": 0},
                "shadow": {"enabled": False, "size": 0, "color": "#000000", "opacity": 0, "offset": 0},
                "separator": {"size": 1, "color": "#d7d7d7", "opacity": 100},
            },
        },
        {
            "id": "high-contrast",
            "label": "High Contrast",
            "source": "community",
            "description": "Pure black canvas with crisp white text and yellow highlight border.",
            "theme": {
                "presetId": "high-contrast",
                "name": "black",
                "dark": True,
                "view": "medium",
                "background": {"color": "#000000", "opacity": 100, "effect": 0, "tintColor": None, "image": None, "gradient": None},
                "item": {
                    "radius": 0,
                    "text": {"normal": "#ffffff", "normalDisabled": "#7f7f7f", "select": "#000000", "selectDisabled": "#7f7f7f", "align": None},
                    "back": {"normal": "#000000", "normalDisabled": "#000000", "select": "#ffff00", "selectDisabled": "#000000"},
                    "border": {"normal": "transparent", "normalDisabled": "transparent", "select": "#ffffff", "selectDisabled": "transparent"},
                },
                "border": {"enabled": True, "size": 2, "color": "#ffffff", "opacity": 100, "radius": 0},
                "shadow": {"enabled": False, "size": 0, "color": "#000000", "opacity": 0, "offset": 0},
                "separator": {"size": 1, "color": "#ffffff", "opacity": 100},
                "image": {"enabled": True, "colors": ["#ffffff", "#ffff00", "#111111"], "gap": None, "size": None, "glyph": None, "scale": True, "align": 2},
            },
        },
        {
            "id": "minimal-white",
            "label": "Minimal White",
            "source": "builtin",
            "description": "Ultra-clean monochrome white theme with generous spacing.",
            "theme": {
                "presetId": "minimal-white",
                "name": "white",
                "dark": False,
                "view": "wide",
                "background": {"color": "#ffffff", "opacity": 98, "effect": 1, "tintColor": None, "image": None, "gradient": None},
                "item": {
                    "radius": 2,
                    "text": {"normal": "#171717", "normalDisabled": "#a3a3a3", "select": "#171717", "selectDisabled": "#a3a3a3", "align": None},
                    "back": {"normal": "transparent", "normalDisabled": "transparent", "select": "#f3f4f6", "selectDisabled": "transparent"},
                },
                "border": {"enabled": True, "size": 1, "color": "#e5e7eb", "opacity": 100, "radius": 3},
                "shadow": {"enabled": True, "size": 10, "color": "#000000", "opacity": 12, "offset": 3},
                "separator": {"size": 1, "color": "#f1f5f9", "opacity": 100},
            },
        },
        {
            "id": "black",
            "label": "Obsidian Black",
            "source": "builtin",
            "description": "Deep OLED black theme with subtle steel separators.",
            "theme": {
                "presetId": "black",
                "name": "black",
                "dark": True,
                "view": "auto",
                "background": {"color": "#0a0a0c", "opacity": 96, "effect": 1, "tintColor": None, "image": None, "gradient": None},
                "item": {
                    "radius": 2,
                    "text": {"normal": "#f5f5f5", "normalDisabled": "#6b7280", "select": "#ffffff", "selectDisabled": "#6b7280", "align": None},
                    "back": {"normal": "transparent", "normalDisabled": "transparent", "select": "#222228", "selectDisabled": "transparent"},
                },
                "border": {"enabled": True, "size": 1, "color": "#26262e", "opacity": 100, "radius": 2},
                "shadow": {"enabled": True, "size": 12, "color": "#000000", "opacity": 65, "offset": 4},
                "separator": {"size": 1, "color": "#26262e", "opacity": 100},
            },
        },
    ]

    # Parse legacy templates/themes/*.shl presets
    themes_dir = REPO_ROOT / "templates" / "themes"
    for shl_path in sorted(themes_dir.glob("*.shl")):
        raw = shl_path.read_text(encoding="utf-8", errors="replace")
        pid = shl_path.stem

        def grab_list(key: str) -> list[str]:
            m = re.search(rf"{key}\s*=\s*\[([^\]]+)\]", raw)
            return [p.strip() for p in m.group(1).split(",")] if m else []

        def grab_val(key: str) -> str | None:
            m = re.search(rf"^\s*{key}\s*=\s*([^\s/\[]+)", raw, re.M)
            return m.group(1).strip() if m else None

        def expand_hex(h: str) -> str:
            h = h.strip()
            if re.fullmatch(r"#[0-9a-fA-F]{3}", h):
                return f"#{h[1]*2}{h[2]*2}{h[3]*2}"
            return h

        text_vals = grab_list("text")
        block_vals = grab_list("block")
        sep_vals = grab_list("separator")
        frame_vals = grab_list("frame")
        sym_val = grab_val("symbol") or "#ffffff"

        presets.append(
            {
                "id": f"template-{pid}",
                "label": f"Template: {pid.title()}",
                "source": "template",
                "description": f"Imported from templates/themes/{shl_path.name}",
                "theme": {
                    "presetId": f"template-{pid}",
                    "name": "classic",
                    "dark": pid != "green",
                    "view": "auto",
                    "background": {
                        "color": expand_hex(block_vals[0]) if block_vals else "#222222",
                        "opacity": 100,
                        "effect": 0,
                        "tintColor": None,
                        "image": None,
                        "gradient": None,
                    },
                    "item": {
                        "radius": int(block_vals[2]) if len(block_vals) > 2 and block_vals[2].isdigit() else 0,
                        "text": {
                            "normal": expand_hex(text_vals[0]) if len(text_vals) > 0 else "#ffffff",
                            "select": expand_hex(text_vals[1]) if len(text_vals) > 1 else "#ffffff",
                            "normalDisabled": expand_hex(text_vals[2]) if len(text_vals) > 2 else "#888888",
                            "selectDisabled": expand_hex(text_vals[2]) if len(text_vals) > 2 else "#888888",
                        },
                        "back": {
                            "normal": "transparent",
                            "select": expand_hex(block_vals[1]) if len(block_vals) > 1 else "#444444",
                            "normalDisabled": "transparent",
                            "selectDisabled": "transparent",
                        },
                    },
                    "border": {
                        "enabled": len(frame_vals) > 0,
                        "color": expand_hex(frame_vals[0]) if frame_vals else "#ffffff",
                        "size": int(frame_vals[1]) if len(frame_vals) > 1 and frame_vals[1].isdigit() else 1,
                        "opacity": 100,
                        "radius": 0,
                    },
                    "shadow": {"enabled": False, "size": 0, "color": "#000000", "opacity": 0, "offset": 0},
                    "separator": {
                        "color": expand_hex(sep_vals[0]) if sep_vals else "#888888",
                        "size": int(sep_vals[1]) if len(sep_vals) > 1 and sep_vals[1].isdigit() else 1,
                        "opacity": 100,
                    },
                    "symbol": {
                        "normal": expand_hex(sym_val),
                        "select": expand_hex(sym_val),
                    },
                },
            }
        )
    return presets


def write_logo_png(path: Path, size: int = 32) -> None:
    """Render the official 3-diamond Nilesoft Shell SVG logo from src/exe/src/Main.cpp:702.

    Uses pure Python with 8x8 supersampling on edge pixels so icons remain crisp with zero
    third-party dependencies.
    """
    # Exact SVG polygons from src/exe/src/Main.cpp:702 (viewBox 0 0 512 512), top-to-bottom paint order
    raw_shapes: list[tuple[tuple[int, int, int], list[tuple[float, float]]]] = [
        ((0x14, 0xDC, 0xFE), [(200, 100), (300, 0), (406, 106), (306, 206)]),
        ((0x14, 0xA0, 0xFF), [(100, 200), (200, 100), (412, 312), (312, 412)]),
        ((0x14, 0x65, 0xFF), [(106, 406), (206, 306), (312, 412), (212, 512)]),
    ]
    # Add ~4% breathing room around (256, 256) so top/bottom tips never touch the canvas edge
    pad_scale = 0.92
    shapes: list[tuple[tuple[int, int, int], list[tuple[float, float, float]], tuple[float, float, float, float]]] = []
    for rgb, pts in raw_shapes:
        scaled = [((x - 256.0) * pad_scale + 256.0, (y - 256.0) * pad_scale + 256.0) for x, y in pts]
        edges: list[tuple[float, float, float]] = []
        n = len(scaled)
        # Ensure consistent outward-normal orientation via signed polygon area
        area2 = sum(
            scaled[i][0] * scaled[(i + 1) % n][1] - scaled[(i + 1) % n][0] * scaled[i][1]
            for i in range(n)
        )
        sign = 1.0 if area2 >= 0 else -1.0
        for i in range(n):
            x0, y0 = scaled[i]
            x1, y1 = scaled[(i + 1) % n]
            # Signed distance edge coefficients: a*x + b*y + c >= 0 means inside
            dx, dy = x1 - x0, y1 - y0
            a = -dy * sign
            b = dx * sign
            c = -(a * x0 + b * y0)
            edges.append((a, b, c))
        xs = [p[0] for p in scaled]
        ys = [p[1] for p in scaled]
        shapes.append((rgb, edges, (min(xs), min(ys), max(xs), max(ys))))

    def sample(vx: float, vy: float) -> tuple[int, int, int, int]:
        # Painter's order: later shapes draw over earlier ones
        for rgb, edges, (minx, miny, maxx, maxy) in reversed(shapes):
            if minx <= vx <= maxx and miny <= vy <= maxy:
                if all(a * vx + b * vy + c >= 0.0 for a, b, c in edges):
                    return (rgb[0], rgb[1], rgb[2], 255)
        return (0, 0, 0, 0)

    inv = 512.0 / size
    ss = 8 if size <= 64 else 4
    ss_total = ss * ss
    offsets = [(i + 0.5) / ss for i in range(ss)]

    pixels = bytearray()
    for y in range(size):
        pixels.append(0)  # PNG filter type 0 (None)
        vy0, vy1 = y * inv, (y + 1) * inv
        for x in range(size):
            vx0, vx1 = x * inv, (x + 1) * inv
            c0 = sample(vx0, vy0)
            if (
                sample(vx1, vy0) == c0
                and sample(vx0, vy1) == c0
                and sample(vx1, vy1) == c0
                and sample((vx0 + vx1) * 0.5, (vy0 + vy1) * 0.5) == c0
            ):
                pixels.extend(c0)
                continue
            rs = gs = bs = as_ = 0
            for oy in offsets:
                vy = (y + oy) * inv
                for ox in offsets:
                    r, g, b, a = sample((x + ox) * inv, vy)
                    if a:
                        rs += r * a
                        gs += g * a
                        bs += b * a
                        as_ += a
            if as_ == 0:
                pixels.extend((0, 0, 0, 0))
            else:
                pixels.extend((rs // as_, gs // as_, bs // as_, as_ // ss_total))

    def chunk(ctype: bytes, data: bytes) -> bytes:
        crc = zlib.crc32(ctype + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + ctype + data + struct.pack(">I", crc)

    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(pixels), 9)) + chunk(b"IEND", b"")
    path.write_bytes(png)


def copy_assets() -> None:
    FONTS_DIR.mkdir(parents=True, exist_ok=True)
    TAURI_ICONS_DIR.mkdir(parents=True, exist_ok=True)

    ttf_src = REPO_ROOT / "src" / "shared" / "Resource" / "Shell.ttf"
    if ttf_src.exists():
        shutil.copy2(ttf_src, FONTS_DIR / "Shell.ttf")

    ico_src = REPO_ROOT / "src" / "shared" / "Resource" / "main.ico"
    if ico_src.exists():
        shutil.copy2(ico_src, TAURI_ICONS_DIR / "icon.ico")

    # Supersampled 3-diamond Tauri PNG icons matching src/exe/src/Main.cpp:702
    write_logo_png(TAURI_ICONS_DIR / "32x32.png", 32)
    write_logo_png(TAURI_ICONS_DIR / "128x128.png", 128)
    write_logo_png(TAURI_ICONS_DIR / "128x128@2x.png", 256)
    write_logo_png(GUI_ROOT / "public" / "favicon.png", 32)


def main() -> None:
    CATALOG_DIR.mkdir(parents=True, exist_ok=True)
    copy_assets()

    fso = extract_fso()
    images = extract_images()
    glyphs = extract_glyphs()
    languages = extract_languages()
    ids = parse_ids()
    commands = parse_commands()
    colors = parse_colors()
    functions = parse_functions()
    themes = extract_theme_presets()

    outputs = {
        "fso.json": fso,
        "images.json": images,
        "glyphs.json": glyphs,
        "languages.json": languages,
        "ids.json": ids,
        "commands.json": commands,
        "colors.json": colors,
        "functions.json": functions,
        "themes.json": themes,
    }

    for fname, data in outputs.items():
        out_path = CATALOG_DIR / fname
        out_path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"Wrote {out_path.relative_to(REPO_ROOT)} ({len(data)} entries)")


if __name__ == "__main__":
    main()
