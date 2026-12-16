#!/usr/bin/env python3
"""
Standalone Bambu Studio 4-slot AMS .3mf packager.

Can be imported from Blender (passing mesh vertex/triangle arrays or bpy objects)
or executed from the command line against 4 STL files.

Writes a standard OPC .3mf archive:
  - [Content_Types].xml
  - _rels/.rels
  - 3D/3dmodel.model (unit="millimeter", basematerials id="10", objects 1..4,
                      assembly object 5, <build><item objectid="5"/></build>)
  - Metadata/model_settings.config (object id="5", part id="1..4" -> extruder="1..4")
"""

from __future__ import annotations

import argparse
import math
import os
import struct
import zipfile
from typing import Any, Dict, Iterable, List, Sequence, Tuple
import xml.etree.ElementTree as ET
from xml.sax.saxutils import escape


def _escape_attr(value: str) -> str:
    return escape(value, {'"': "&quot;"})


def _format_coord(val: float) -> str:
    v = float(val)
    if abs(v) < 5e-9:
        v = 0.0
    s = f"{v:.8f}"
    if s == "-0.00000000":
        return "0.00000000"
    return s


DEFAULT_SLOTS = [
    ("part_1_black", "#1A1A1A", 1),
    ("part_2_skin", "#F5CBB6", 2),
    ("part_3_cream", "#F7F1E3", 3),
    ("part_4_coral", "#E07A5F", 4),
]


def _normalize_color_hex(color_hex: str) -> str:
    c = color_hex.strip().upper()
    if not c.startswith("#"):
        c = "#" + c
    if len(c) not in (7, 9):
        raise ValueError(f"Invalid 3MF hex color '{color_hex}'")
    return c


def _unpack_part(part: Any, idx: int) -> Tuple[str, Sequence[Tuple[float, float, float]], Sequence[Tuple[int, int, int]], str, int]:
    if isinstance(part, dict):
        name = str(part["name"])
        vertices = part["vertices"]
        triangles = part["triangles"]
        color_hex = _normalize_color_hex(part["color"])
        extruder_idx = int(part.get("extruder", idx + 1))
        return name, vertices, triangles, color_hex, extruder_idx
    if isinstance(part, (tuple, list)) and len(part) == 5:
        name, vertices, triangles, color_hex, extruder_idx = part
        return str(name), vertices, triangles, _normalize_color_hex(str(color_hex)), int(extruder_idx)
    raise TypeError(
        "Each part must be a 5-tuple (name, vertices, triangles, color_hex, extruder_idx) "
        "or dict with keys {name, vertices, triangles, color, extruder}."
    )


def _validate_mesh_data(
    name: str,
    vertices: Sequence[Sequence[float]],
    triangles: Sequence[Sequence[int]],
) -> None:
    if len(vertices) == 0:
        raise ValueError(f"Part '{name}' has zero vertices.")
    if len(triangles) == 0:
        raise ValueError(f"Part '{name}' has zero triangles.")
    v_count = len(vertices)

    # Validate post-formatting coordinate uniqueness (matches 3D/3dmodel.model %.8f serialization)
    formatted_coords: List[Tuple[float, float, float]] = []
    seen_coords: set[Tuple[str, str, str]] = set()
    dup_count = 0
    for v in vertices:
        sx, sy, sz = _format_coord(v[0]), _format_coord(v[1]), _format_coord(v[2])
        key = (sx, sy, sz)
        if key in seen_coords:
            dup_count += 1
        seen_coords.add(key)
        formatted_coords.append((float(sx), float(sy), float(sz)))
    if dup_count > 0:
        raise ValueError(f"Part '{name}' has {dup_count} duplicate vertex coordinates after 3MF formatting.")

    deg_area_count = 0
    for t_idx, tri in enumerate(triangles):
        if len(tri) != 3:
            raise ValueError(f"Part '{name}' triangle {t_idx} does not have 3 indices.")
        a, b, c = int(tri[0]), int(tri[1]), int(tri[2])
        if a < 0 or b < 0 or c < 0 or a >= v_count or b >= v_count or c >= v_count:
            raise ValueError(f"Part '{name}' triangle {t_idx} index out of range: {(a, b, c)} (verts={v_count}).")
        if a == b or b == c or a == c:
            raise ValueError(f"Part '{name}' triangle {t_idx} is degenerate: {(a, b, c)}.")
        p0, p1, p2 = formatted_coords[a], formatted_coords[b], formatted_coords[c]
        ux, uy, uz = p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]
        vx, vy, vz = p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]
        cx = uy * vz - uz * vy
        cy = uz * vx - ux * vz
        cz = ux * vy - uy * vx
        area = 0.5 * math.sqrt(cx * cx + cy * cy + cz * cz)
        if area <= 1e-12:
            deg_area_count += 1
    if deg_area_count > 0:
        raise ValueError(f"Part '{name}' has {deg_area_count} zero-area/degenerate triangles (area <= 1e-12) after 3MF formatting.")


def build_content_types_xml() -> str:
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">\n'
        '  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>\n'
        '  <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>\n'
        '  <Default Extension="config" ContentType="text/xml"/>\n'
        '</Types>\n'
    )


def build_root_rels_xml() -> str:
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n'
        '  <Relationship Target="/3D/3dmodel.model" Id="rel-1" '
        'Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>\n'
        '</Relationships>\n'
    )


def build_3dmodel_xml(
    unpacked_parts: List[Tuple[str, Sequence[Tuple[float, float, float]], Sequence[Tuple[int, int, int]], str, int]],
    model_name: str = "chibi_keychain",
) -> str:
    lines: List[str] = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<model unit="millimeter" xml:lang="en-US" '
        'xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">',
        f'  <metadata name="Title">{escape(model_name)}</metadata>',
        '  <metadata name="Application">Blender 5.3 Procedural Keychain Pipeline</metadata>',
        '  <resources>',
        '    <basematerials id="10">',
    ]

    for name, _, _, color_hex, _ in unpacked_parts:
        lines.append(f'      <base name="{_escape_attr(name)}" displaycolor="{_escape_attr(color_hex)}"/>')
    lines.append('    </basematerials>')

    for idx, (name, vertices, triangles, _, _) in enumerate(unpacked_parts):
        obj_id = idx + 1
        lines.append(f'    <object id="{obj_id}" name="{_escape_attr(name)}" type="model" pid="10" pindex="{idx}">')
        lines.append('      <mesh>')
        lines.append('        <vertices>')
        for v in vertices:
            lines.append(
                f'          <vertex x="{_format_coord(v[0])}" y="{_format_coord(v[1])}" z="{_format_coord(v[2])}"/>'
            )
        lines.append('        </vertices>')
        lines.append('        <triangles>')
        for t in triangles:
            lines.append(f'          <triangle v1="{int(t[0])}" v2="{int(t[1])}" v3="{int(t[2])}"/>')
        lines.append('        </triangles>')
        lines.append('      </mesh>')
        lines.append('    </object>')

    assembly_id = len(unpacked_parts) + 1
    lines.append(f'    <object id="{assembly_id}" name="{_escape_attr(model_name)}" type="model">')
    lines.append('      <components>')
    for idx in range(len(unpacked_parts)):
        obj_id = idx + 1
        lines.append(f'        <component objectid="{obj_id}" transform="1 0 0 0 1 0 0 0 1 0 0 0"/>')
    lines.append('      </components>')
    lines.append('    </object>')
    lines.append('  </resources>')
    lines.append('  <build>')
    lines.append(f'    <item objectid="{assembly_id}" transform="1 0 0 0 1 0 0 0 1 0 0 0"/>')
    lines.append('  </build>')
    lines.append('</model>')
    return "\n".join(lines) + "\n"


def build_model_settings_config_xml(
    unpacked_parts: List[Tuple[str, Sequence[Tuple[float, float, float]], Sequence[Tuple[int, int, int]], str, int]],
    model_name: str = "chibi_keychain",
) -> str:
    assembly_id = len(unpacked_parts) + 1
    lines: List[str] = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<config>',
        f'  <object id="{assembly_id}">',
        f'    <metadata key="name" value="{_escape_attr(model_name)}"/>',
        '    <metadata key="extruder" value="1"/>',
    ]
    for idx, (name, _, _, _, extruder_idx) in enumerate(unpacked_parts):
        part_id = idx + 1
        lines.extend([
            f'    <part id="{part_id}" subtype="normal_part">',
            f'      <metadata key="name" value="{_escape_attr(name)}"/>',
            f'      <metadata key="extruder" value="{int(extruder_idx)}"/>',
            '      <metadata key="matrix" value="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1"/>',
            '    </part>',
        ])
    lines.extend([
        '  </object>',
        '  <plate>',
        '    <metadata key="plater_id" value="1"/>',
        '    <metadata key="plater_name" value="Plate 1"/>',
        '    <metadata key="locked" value="false"/>',
        '    <model_instance>',
        f'      <metadata key="object_id" value="{assembly_id}"/>',
        '      <metadata key="instance_id" value="0"/>',
        f'      <metadata key="identify_id" value="{assembly_id}"/>',
        '    </model_instance>',
        '  </plate>',
        '</config>',
    ])
    return "\n".join(lines) + "\n"


def package_bambu_3mf(
    parts: Iterable[Any],
    output_path: str,
    model_name: str = "chibi_keychain",
) -> str:
    """
    Package ordered parts into a Bambu Studio OPC .3mf archive.

    Args:
        parts: Ordered list of 4 parts:
               (name, vertices_xyz_mm, triangles_idx, color_hex, extruder_idx)
               or dict {"name", "vertices", "triangles", "color", "extruder"}.
        output_path: Destination .3mf path.
        model_name: Assembly object name in 3MF & model_settings.config.

    Returns:
        Absolute path to the written .3mf archive.
    """
    raw_parts = list(parts)
    if len(raw_parts) != 4:
        raise ValueError(f"Expected 4 AMS parts, got {len(raw_parts)}.")

    unpacked: List[Tuple[str, Sequence[Tuple[float, float, float]], Sequence[Tuple[int, int, int]], str, int]] = []
    seen_extruders = set()
    for idx, p in enumerate(raw_parts):
        item = _unpack_part(p, idx)
        _validate_mesh_data(item[0], item[1], item[2])
        if item[4] < 1 or item[4] > 4 or item[4] in seen_extruders:
            raise ValueError(f"Invalid or duplicate extruder index {item[4]} on part '{item[0]}'.")
        seen_extruders.add(item[4])
        unpacked.append(item)

    content_types_xml = build_content_types_xml()
    rels_xml = build_root_rels_xml()
    model_xml = build_3dmodel_xml(unpacked, model_name=model_name)
    settings_xml = build_model_settings_config_xml(unpacked, model_name=model_name)

    # Validate XML well-formedness prior to writing
    for label, xml_str in [
        ("[Content_Types].xml", content_types_xml),
        ("_rels/.rels", rels_xml),
        ("3D/3dmodel.model", model_xml),
        ("Metadata/model_settings.config", settings_xml),
    ]:
        try:
            ET.fromstring(xml_str)
        except ET.ParseError as exc:
            raise ValueError(f"Generated invalid XML for {label}: {exc}") from exc

    abs_out = os.path.abspath(output_path)
    out_dir = os.path.dirname(abs_out)
    if out_dir:
        os.makedirs(out_dir, exist_ok=True)

    with zipfile.ZipFile(abs_out, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("[Content_Types].xml", content_types_xml.encode("utf-8"))
        zf.writestr("_rels/.rels", rels_xml.encode("utf-8"))
        zf.writestr("3D/3dmodel.model", model_xml.encode("utf-8"))
        zf.writestr("Metadata/model_settings.config", settings_xml.encode("utf-8"))

    return abs_out


def extract_blender_object_mesh(obj: Any) -> Tuple[List[Tuple[float, float, float]], List[Tuple[int, int, int]]]:
    """Extract world-space triangulated vertices and triangle index tuples from a Blender object."""
    import bpy  # noqa: WPS433 (only imported when running inside Blender)
    import bmesh  # noqa: WPS433

    depsgraph = bpy.context.evaluated_depsgraph_get()
    eval_obj = obj.evaluated_get(depsgraph)
    mesh = eval_obj.to_mesh()
    bm = bmesh.new()
    try:
        bm.from_mesh(mesh)
        bm.transform(obj.matrix_world)
        bmesh.ops.triangulate(bm, faces=bm.faces[:])
        bm.verts.ensure_lookup_table()
        bm.faces.ensure_lookup_table()
        verts = [(float(v.co.x), float(v.co.y), float(v.co.z)) for v in bm.verts]
        tris = [tuple(int(v.index) for v in f.verts) for f in bm.faces if len(f.verts) == 3]
        return verts, tris
    finally:
        bm.free()
        eval_obj.to_mesh_clear()


def read_stl_indexed(stl_path: str) -> Tuple[List[Tuple[float, float, float]], List[Tuple[int, int, int]]]:
    """Read binary or ASCII STL and return deduplicated indexed (vertices, triangles)."""
    with open(stl_path, "rb") as f:
        data = f.read()

    if len(data) < 84:
        raise ValueError(f"STL file '{stl_path}' is too short ({len(data)} bytes).")

    is_binary = False
    tri_count = struct.unpack("<I", data[80:84])[0]
    expected_len = 84 + tri_count * 50
    if len(data) == expected_len:
        is_binary = True

    vert_map: Dict[Tuple[float, float, float], int] = {}
    verts: List[Tuple[float, float, float]] = []
    tris: List[Tuple[int, int, int]] = []

    def add_vert(x: float, y: float, z: float) -> int:
        key = (x, y, z)
        idx = vert_map.get(key)
        if idx is None:
            idx = len(verts)
            vert_map[key] = idx
            verts.append((x, y, z))
        return idx

    if is_binary:
        offset = 84
        for _ in range(tri_count):
            vals = struct.unpack_from("<12fH", data, offset)
            offset += 50
            i0 = add_vert(vals[3], vals[4], vals[5])
            i1 = add_vert(vals[6], vals[7], vals[8])
            i2 = add_vert(vals[9], vals[10], vals[11])
            if i0 != i1 and i1 != i2 and i0 != i2:
                tris.append((i0, i1, i2))
    else:
        text = data.decode("utf-8", errors="replace")
        current: List[int] = []
        for raw_line in text.splitlines():
            line = raw_line.strip()
            if line.startswith("vertex "):
                parts = line.split()
                if len(parts) >= 4:
                    idx = add_vert(float(parts[1]), float(parts[2]), float(parts[3]))
                    current.append(idx)
                    if len(current) == 3:
                        if current[0] != current[1] and current[1] != current[2] and current[0] != current[2]:
                            tris.append((current[0], current[1], current[2]))
                        current = []

    return verts, tris


def main() -> int:
    parser = argparse.ArgumentParser(description="Package 4 color STL files into a Bambu Studio AMS .3mf archive.")
    parser.add_argument(
        "--stl",
        nargs=4,
        required=True,
        metavar=("BLACK_STL", "SKIN_STL", "CREAM_STL", "CORAL_STL"),
        help="Paths to the 4 ordered STL files (Slot 1..4).",
    )
    parser.add_argument(
        "--out",
        required=True,
        help="Output .3mf file path.",
    )
    parser.add_argument(
        "--name",
        default="chibi_keychain",
        help="Model assembly name (default: chibi_keychain).",
    )
    args = parser.parse_args()

    parts = []
    for stl_path, (slot_name, color_hex, extruder_idx) in zip(args.stl, DEFAULT_SLOTS):
        verts, tris = read_stl_indexed(stl_path)
        parts.append((slot_name, verts, tris, color_hex, extruder_idx))

    out_path = package_bambu_3mf(parts, args.out, model_name=args.name)
    print(f"Wrote Bambu AMS .3mf archive: {out_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
