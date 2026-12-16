#!/usr/bin/env python3
"""
Automated geometry, printability, non-overlap, STL unit, render, and Bambu .3mf audit script.

Run via:
  /Applications/Blender.app/Contents/MacOS/Blender --background "/Users/hittoutech/Desktop/3d printing/keychain/chibi_keychain.blend" --python "/Users/hittoutech/Desktop/3d printing/keychain/verify_mesh.py"
"""

from __future__ import annotations

import itertools
import math
import os
import sys
import zipfile
import xml.etree.ElementTree as ET
from typing import Dict, List, Tuple

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import intersect_ray_tri

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import export_bambu_3mf  # noqa: E402


STL_DIR = os.path.join(SCRIPT_DIR, "stl")
RENDER_DIR = os.path.join(SCRIPT_DIR, "renders")
THREEMF_PATH = os.path.join(SCRIPT_DIR, "chibi_keychain_bambu_ams.3mf")

EXPECTED_PARTS = [
    ("part_1_black", "#1A1A1A", "1"),
    ("part_2_skin", "#F5CBB6", "2"),
    ("part_3_cream", "#F7F1E3", "3"),
    ("part_4_coral", "#E07A5F", "4"),
]


class AuditError(Exception):
    pass


def check_bmesh_integrity(name: str, bm: bmesh.types.BMesh) -> Dict[str, float]:
    bm.verts.ensure_lookup_table()
    bm.edges.ensure_lookup_table()
    bm.faces.ensure_lookup_table()

    nm_edges = sum(1 for e in bm.edges if not e.is_manifold)
    non_contig = sum(1 for e in bm.edges if not e.is_contiguous)
    loose_verts = sum(1 for v in bm.verts if len(v.link_edges) == 0)
    loose_edges = sum(1 for e in bm.edges if len(e.link_faces) == 0)
    deg_faces = sum(1 for f in bm.faces if f.calc_area() <= 1e-8)
    vol = bm.calc_volume(signed=True)

    # Check connected island volumes
    visited = set()
    min_island_vol = float("inf")
    island_count = 0
    for f in bm.faces:
        if f.index in visited:
            continue
        island_count += 1
        stack = [f]
        comp = []
        visited.add(f.index)
        while stack:
            cur = stack.pop()
            comp.append(cur)
            for e in cur.edges:
                for nf in e.link_faces:
                    if nf.index not in visited:
                        visited.add(nf.index)
                        stack.append(nf)
        c_vol = 0.0
        for cf in comp:
            if len(cf.verts) >= 3:
                v0 = cf.verts[0].co
                for i in range(1, len(cf.verts) - 1):
                    c_vol += v0.dot(cf.verts[i].co.cross(cf.verts[i + 1].co)) / 6.0
        min_island_vol = min(min_island_vol, abs(c_vol))

    zs = [v.co.z for v in bm.verts]
    xs = [v.co.x for v in bm.verts]
    ys = [v.co.y for v in bm.verts]

    stats = {
        "verts": len(bm.verts),
        "faces": len(bm.faces),
        "nm_edges": nm_edges,
        "non_contig": non_contig,
        "loose_verts": loose_verts,
        "loose_edges": loose_edges,
        "deg_faces": deg_faces,
        "volume": vol,
        "islands": island_count,
        "min_island_vol": min_island_vol if island_count > 0 else 0.0,
        "z_min": min(zs) if zs else 0.0,
        "z_max": max(zs) if zs else 0.0,
        "x_min": min(xs) if xs else 0.0,
        "x_max": max(xs) if xs else 0.0,
        "y_min": min(ys) if ys else 0.0,
        "y_max": max(ys) if ys else 0.0,
    }
    print(
        f"  [{name}] verts={stats['verts']} faces={stats['faces']} "
        f"nm={nm_edges} non_contig={non_contig} loose_v={loose_verts} loose_e={loose_edges} "
        f"deg_f={deg_faces} vol={vol:.3f} mm3 islands={island_count} "
        f"min_island={stats['min_island_vol']:.3f} Z=[{stats['z_min']:.3f}, {stats['z_max']:.3f}]"
    )
    if nm_edges != 0:
        raise AuditError(f"{name}: non-manifold edges = {nm_edges}")
    if non_contig != 0:
        raise AuditError(f"{name}: non-contiguous edges = {non_contig}")
    if loose_verts != 0 or loose_edges != 0:
        raise AuditError(f"{name}: loose verts={loose_verts}, loose edges={loose_edges}")
    if deg_faces != 0:
        raise AuditError(f"{name}: degenerate zero-area faces = {deg_faces}")
    if vol <= 0.0:
        raise AuditError(f"{name}: non-positive signed volume = {vol}")
    if stats["min_island_vol"] < 0.2:
        raise AuditError(f"{name}: micro-island detected ({stats['min_island_vol']:.4f} mm3 < 0.2)")
    return stats


def check_pairwise_intersections(objs: List[bpy.types.Object]) -> None:
    print("[2/6] Checking pairwise MANIFOLD INTERSECT non-overlap (< 0.05 mm3)...")
    tmp_col = bpy.data.collections.new("TmpVerify")
    bpy.context.scene.collection.children.link(tmp_col)
    try:
        for obj_a, obj_b in itertools.combinations(objs, 2):
            dup_a = obj_a.copy()
            dup_a.data = obj_a.data.copy()
            dup_a.name = f"tmp_isect_{obj_a.name}_{obj_b.name}"
            tmp_col.objects.link(dup_a)

            mod = dup_a.modifiers.new(name="Isect", type="BOOLEAN")
            mod.operation = "INTERSECT"
            mod.operand_type = "OBJECT"
            mod.object = obj_b
            mod.solver = "MANIFOLD"
            bpy.context.view_layer.objects.active = dup_a
            bpy.ops.object.select_all(action="DESELECT")
            dup_a.select_set(True)
            bpy.ops.object.modifier_apply(modifier=mod.name)

            bm = bmesh.new()
            bm.from_mesh(dup_a.data)
            vol = abs(bm.calc_volume(signed=True)) if len(bm.faces) > 0 else 0.0
            bm.free()
            bpy.data.objects.remove(dup_a, do_unlink=True)
            print(f"  {obj_a.name} ∩ {obj_b.name}: {vol:.6f} mm3")
            if vol >= 0.05:
                raise AuditError(f"Color overlap between {obj_a.name} and {obj_b.name}: {vol:.4f} mm3 >= 0.05")
    finally:
        bpy.data.collections.remove(tmp_col)


def slice_components_at_z(
    obj: bpy.types.Object,
    z_plane: float,
    x_filter=None,
    y_filter=None,
) -> List[Tuple[float, float, float, float, float]]:
    """
    Slice mesh with plane Z=z_plane and return connected slice component stats:
    (x_min, x_max, y_min, y_max, min_xy_caliper).
    """
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.transform(obj.matrix_world)
    res = bmesh.ops.bisect_plane(
        bm,
        geom=bm.verts[:] + bm.edges[:] + bm.faces[:],
        plane_co=(0.0, 0.0, z_plane),
        plane_no=(0.0, 0.0, 1.0),
    )
    cut_edges = [g for g in res["geom_cut"] if isinstance(g, bmesh.types.BMEdge)]
    visited = set()
    comps = []
    edge_set = set(cut_edges)
    for e in cut_edges:
        if e.index in visited:
            continue
        stack = [e]
        visited.add(e.index)
        verts = set()
        while stack:
            cur = stack.pop()
            for v in cur.verts:
                verts.add(v)
                for ne in v.link_edges:
                    if ne in edge_set and ne.index not in visited:
                        visited.add(ne.index)
                        stack.append(ne)
        pts = [v.co for v in verts]
        if not pts:
            continue
        cx = sum(p.x for p in pts) / len(pts)
        cy = sum(p.y for p in pts) / len(pts)
        if x_filter is not None and not x_filter(cx):
            continue
        if y_filter is not None and not y_filter(cy):
            continue
        # Compute minimum rotating-caliper width across 18 angles [0, 90) deg
        min_cal = float("inf")
        for k in range(18):
            ang = 0.5 * math.pi * k / 18.0
            ca, sa = math.cos(ang), math.sin(ang)
            u_vals = [p.x * ca + p.y * sa for p in pts]
            v_vals = [-p.x * sa + p.y * ca for p in pts]
            min_cal = min(min_cal, max(u_vals) - min(u_vals), max(v_vals) - min(v_vals))
        comps.append((
            min(p.x for p in pts),
            max(p.x for p in pts),
            min(p.y for p in pts),
            max(p.y for p in pts),
            min_cal,
        ))
    bm.free()
    return comps


def slice_bounds_at_z(obj: bpy.types.Object, z_plane: float, x_filter=None, y_filter=None) -> List[Tuple[float, float, float, float]]:
    return [c[:4] for c in slice_components_at_z(obj, z_plane, x_filter=x_filter, y_filter=y_filter)]


def check_feature_thicknesses_and_loop(
    part_black: bpy.types.Object,
    part_skin: bpy.types.Object,
    part_cream: bpy.types.Object,
) -> None:
    print("[3/6] Checking FDM feature thicknesses, full ankle Z-sweep, skirt bevel, bed contact, and upper-back loop...")

    # 1) Sole contact area at Z <= 0.05 mm
    bm_b = bmesh.new()
    bm_b.from_mesh(part_black.data)
    bm_b.transform(part_black.matrix_world)
    sole_area_l = 0.0
    sole_area_r = 0.0
    for f in bm_b.faces:
        if all(v.co.z <= 0.05 for v in f.verts):
            cx = sum(v.co.x for v in f.verts) / len(f.verts)
            if cx > 0:
                sole_area_l += f.calc_area()
            else:
                sole_area_r += f.calc_area()
    print(f"  Flat sole contact area (Z<=0.05): L={sole_area_l:.2f} mm2, R={sole_area_r:.2f} mm2")
    if sole_area_l < 5.0 or sole_area_r < 5.0:
        raise AuditError(f"Insufficient flat sole contact area: L={sole_area_l:.2f}, R={sole_area_r:.2f}")

    # 2) Full exposed leg/ankle Z-sweep from shoe top to skirt bottom (step <= 0.1 mm)
    z_shoe_top = max(v.co.z for v in bm_b.verts if v.co.z < 10.0)
    z_skirt_bot = min(v.co.z for v in part_cream.data.vertices)
    sweep_start = z_shoe_top
    sweep_end = z_skirt_bot - 0.50
    step = 0.05
    worst_cal = float("inf")
    worst_z = sweep_start
    slice_count = 0
    z_cur = sweep_start
    while z_cur <= sweep_end + 1e-6:
        comps = slice_components_at_z(part_skin, z_cur)
        if len(comps) < 2:
            raise AuditError(f"Expected 2 leg cross-sections at Z={z_cur:.2f} mm, found {len(comps)}")
        for x0, x1, y0, y1, cal in comps:
            if cal < worst_cal:
                worst_cal = cal
                worst_z = z_cur
            if cal < 4.20:
                raise AuditError(
                    f"Exposed ankle/leg constriction at Z={z_cur:.2f} mm: "
                    f"min_caliper={cal:.3f} mm (dx={x1-x0:.2f}, dy={y1-y0:.2f}) < 4.20 mm"
                )
        slice_count += 1
        z_cur += step
    print(
        f"  Exposed leg Z-sweep [{sweep_start:.2f}..{sweep_end:.2f}] mm "
        f"({slice_count} slices, step={step} mm): min_caliper={worst_cal:.3f} mm at Z={worst_z:.2f} mm (>= 4.20 mm)"
    )

    # 2b) Skirt hem underside 90-deg horizontal cantilever check (flat downward area normal.z < -0.95)
    bm_c = bmesh.new()
    bm_c.from_mesh(part_cream.data)
    bm_c.transform(part_cream.matrix_world)
    bm_c.normal_update()
    flat_hem_area = sum(
        f.calc_area()
        for f in bm_c.faces
        if f.normal.z < -0.95 and 16.0 <= f.calc_center_median().z <= 17.5
    )
    bm_c.free()
    print(f"  Skirt hem flat 90-deg overhang area (Z=16.0..17.5, nz<-0.95): {flat_hem_area:.2f} mm2")
    if flat_hem_area >= 25.0:
        raise AuditError(f"Skirt hem still has large flat 90-deg cantilever ({flat_hem_area:.2f} mm2 >= 25.0)")

    # 3) Neck diameter (Z = 42.2 mm, |X| < 5.5)
    neck_boxes = slice_bounds_at_z(part_skin, 42.2, x_filter=lambda x: abs(x) < 5.5)
    if not neck_boxes:
        raise AuditError("Could not find neck cross-section at Z=42.2 mm")
    nx0, nx1, ny0, ny1 = max(neck_boxes, key=lambda b: (b[1] - b[0]) * (b[3] - b[2]))
    neck_dx, neck_dy = nx1 - nx0, ny1 - ny0
    print(f"  Neck core (Z=42.2): dx={neck_dx:.2f} mm, dy={neck_dy:.2f} mm")
    if min(neck_dx, neck_dy) < 6.5:
        raise AuditError(f"Neck core diameter {min(neck_dx, neck_dy):.2f} mm < 6.5 mm minimum")

    # 4) Glasses frame thickness check (bridge at X=0, Y<-8, 52<Z<55; temple at Y=-6, X>5.5, 51<Z<55)
    depsgraph = bpy.context.evaluated_depsgraph_get()
    bvh_black = BVHTree.FromObject(part_black, depsgraph)

    # Probe bridge cross-section at X = 0.0, shooting rays in Y-Z
    # Find bridge centroid around X=0, Y in [-10.5, -7.5], Z in [52.0, 55.0]
    bridge_verts = [v.co for v in bm_b.verts if abs(v.co.x) < 0.8 and -10.5 < v.co.y < -7.5 and 52.0 < v.co.z < 55.0]
    if not bridge_verts:
        raise AuditError("Glasses bridge vertices not found")
    bz_min, bz_max = min(p.z for p in bridge_verts), max(p.z for p in bridge_verts)
    by_min, by_max = min(p.y for p in bridge_verts), max(p.y for p in bridge_verts)
    print(f"  Glasses bridge thickness: dY={by_max - by_min:.2f} mm, dZ={bz_max - bz_min:.2f} mm")
    if (by_max - by_min) < 1.2 or (bz_max - bz_min) < 1.2:
        raise AuditError("Glasses bridge cross-section < 1.2 mm")

    # Probe left temple cross-section at Y in [-6.5, -5.5], X > 5.5, Z in [52.0, 55.0]
    temple_verts = [v.co for v in bm_b.verts if v.co.x > 5.5 and -6.5 < v.co.y < -5.5 and 52.0 < v.co.z < 55.0]
    if not temple_verts:
        raise AuditError("Glasses temple vertices not found")
    tx_min, tx_max = min(p.x for p in temple_verts), max(p.x for p in temple_verts)
    tz_min, tz_max = min(p.z for p in temple_verts), max(p.z for p in temple_verts)
    print(f"  Glasses temple thickness (Y=-6): dX={tx_max - tx_min:.2f} mm, dZ={tz_max - tz_min:.2f} mm")
    if (tx_max - tx_min) < 1.2 or (tz_max - tz_min) < 1.2:
        raise AuditError("Glasses temple cross-section < 1.2 mm")

    # 5) Upper-back keychain loop check via BVHTree in Y-Z plane (X = 0.0)
    # Find loop X thickness and hole clearance around Y > 10.5, Z in [53, 63]
    loop_verts = [v.co for v in bm_b.verts if v.co.y > 10.6 and 52.5 <= v.co.z <= 63.5]
    if not loop_verts:
        raise AuditError("Keychain loop geometry not found behind hair (Y > 10.6)")
    loop_z_min, loop_z_max = min(p.z for p in loop_verts), max(p.z for p in loop_verts)
    loop_y_max = max(p.y for p in loop_verts)
    loop_x_max = max(abs(p.x) for p in loop_verts)
    print(f"  Keychain loop bounds (Y>10.6): |X|<={loop_x_max:.2f}, Y_max={loop_y_max:.2f}, Z=[{loop_z_min:.2f}, {loop_z_max:.2f}]")

    # Locate open hole center in Y-Z by grid search on X = 0.0 plane where ray along +X/-X misses mesh
    best_pt = None
    best_r = 0.0
    for iy in range(25):
        cy = 10.8 + 0.25 * iy
        for iz in range(25):
            cz = 55.0 + 0.25 * iz
            # Check if (0, cy, cz) is in free air (no hit along +X or -X)
            hit_p, _, _, _ = bvh_black.ray_cast(Vector((0.0, cy, cz)), Vector((1.0, 0.0, 0.0)), 5.0)
            hit_n, _, _, _ = bvh_black.ray_cast(Vector((0.0, cy, cz)), Vector((-1.0, 0.0, 0.0)), 5.0)
            if hit_p is not None or hit_n is not None:
                continue
            # Measure radial distance to ring inner surface in 24 directions in Y-Z plane
            r_min = float("inf")
            all_hit = True
            for k in range(24):
                ang = 2.0 * math.pi * k / 24
                dvec = Vector((0.0, math.cos(ang), math.sin(ang)))
                loc, _, _, dist = bvh_black.ray_cast(Vector((0.0, cy, cz)), dvec, 10.0)
                if loc is None:
                    all_hit = False
                    break
                r_min = min(r_min, dist)
            if all_hit and r_min > best_r:
                best_r = r_min
                best_pt = Vector((0.0, cy, cz))

    if best_pt is None:
        raise AuditError("Could not detect enclosed open keychain hole at upper-back of head")
    hole_dia = 2.0 * best_r
    print(f"  Keychain loop inner hole center=({best_pt.x:.2f}, {best_pt.y:.2f}, {best_pt.z:.2f}), min open diameter={hole_dia:.2f} mm")
    if hole_dia < 4.0:
        raise AuditError(f"Keychain loop inner hole diameter {hole_dia:.2f} mm < 4.0 mm")

    # Measure ring wall thickness around hole (radial thickness in Y-Z & X thickness at outer ring)
    wall_min_radial = float("inf")
    for k in range(24):
        ang = 2.0 * math.pi * k / 24
        dvec = Vector((0.0, math.cos(ang), math.sin(ang)))
        loc_in, _, _, d_in = bvh_black.ray_cast(best_pt, dvec, 10.0)
        # Cast inward from outside (20 mm out) along -dvec
        far_pt = best_pt + dvec * 15.0
        loc_out, _, _, d_out_far = bvh_black.ray_cast(far_pt, -dvec, 15.0)
        if loc_in is not None and loc_out is not None:
            r_out = (loc_out - best_pt).length
            wall = r_out - d_in
            # Only check outer exposed arc (avoid hair attachment side where wall blends into head!)
            if dvec.y > -0.25:
                wall_min_radial = min(wall_min_radial, wall)

    ring_x_thickness = 2.0 * loop_x_max
    print(f"  Keychain loop wall thickness: min_radial={wall_min_radial:.2f} mm, X_thickness={ring_x_thickness:.2f} mm")
    if wall_min_radial < 2.6 or ring_x_thickness < 2.6:
        raise AuditError(f"Keychain loop wall too thin: radial={wall_min_radial:.2f}, X={ring_x_thickness:.2f} (< 2.6 mm)")

    # Front-view occlusion check from front camera position (0, -165, 32.8)
    cam_pos = Vector((0.0, -165.0, 32.8))
    visible_loop_pts = 0
    for p in loop_verts:
        ray_dir = (p - cam_pos)
        total_dist = ray_dir.length
        ray_dir.normalize()
        hit_loc, _, _, hit_dist = bvh_black.ray_cast(cam_pos, ray_dir, total_dist)
        if hit_loc is None or abs(hit_dist - total_dist) < 0.08:
            visible_loop_pts += 1
    print(f"  Loop front-view occlusion check: {visible_loop_pts}/{len(loop_verts)} loop verts visible from straight-on front")
    if visible_loop_pts > 0:
        raise AuditError(f"Keychain loop peeks out in straight-on front view ({visible_loop_pts} visible vertices)")

    bm_b.free()


def count_piercing_self_intersections(bm: bmesh.types.BMesh) -> int:
    """Detect non-adjacent piercing triangle-triangle self-intersections via BVHTree + edge-ray tests."""
    bm.verts.ensure_lookup_table()
    bm.edges.ensure_lookup_table()
    bm.faces.ensure_lookup_table()
    bvh = BVHTree.FromBMesh(bm)
    piercing = 0
    for i, j in bvh.overlap(bvh):
        if i >= j:
            continue
        fi = bm.faces[i]
        fj = bm.faces[j]
        if set(fi.verts) & set(fj.verts):
            continue
        hit_pair = False
        for f_src, f_dst in ((fi, fj), (fj, fi)):
            v0, v1, v2 = (v.co for v in f_dst.verts)
            for e in f_src.edges:
                a, b = e.verts[0].co, e.verts[1].co
                d = b - a
                length = d.length
                if length < 1e-9:
                    continue
                dir_n = d / length
                hit = intersect_ray_tri(v0, v1, v2, dir_n, a, True)
                if hit is not None:
                    t = (hit - a).dot(dir_n) / length
                    if 1e-6 < t < 1.0 - 1e-6:
                        hit_pair = True
                        break
            if hit_pair:
                break
        if hit_pair:
            piercing += 1
    return piercing


def check_stl_exports(expected_names: List[str]) -> None:
    print("[4/6] Checking exported STLs in millimeter units & self-intersection freedom...")
    for name in expected_names + ["chibi_keychain_combined"]:
        path = os.path.join(STL_DIR, f"{name}.stl")
        if not os.path.isfile(path):
            raise AuditError(f"Missing STL file: {path}")
        verts, tris = export_bambu_3mf.read_stl_indexed(path)
        if not verts or not tris:
            raise AuditError(f"Empty STL mesh: {path}")
        z_min = min(v[2] for v in verts)
        z_max = max(v[2] for v in verts)

        # Import via Blender's native STL importer and check manifoldness + self-intersections
        bpy.ops.object.select_all(action="DESELECT")
        bpy.ops.wm.stl_import(filepath=path)
        imp_obj = bpy.context.selected_objects[0]
        bm_stl = bmesh.new()
        bm_stl.from_mesh(imp_obj.data)
        bmesh.ops.recalc_face_normals(bm_stl, faces=bm_stl.faces[:])
        si_count = count_piercing_self_intersections(bm_stl)
        print(
            f"  STL {name}.stl: verts={len(verts)} tris={len(tris)} "
            f"Z=[{z_min:.3f}, {z_max:.3f}] mm self_intersections={si_count}"
        )
        if si_count != 0:
            bm_stl.free()
            bpy.data.objects.remove(imp_obj, do_unlink=True)
            raise AuditError(f"{name}.stl has {si_count} piercing triangle-triangle self-intersections")
        if name == "chibi_keychain_combined":
            check_bmesh_integrity("chibi_keychain_combined.stl", bm_stl)
        bm_stl.free()
        bpy.data.objects.remove(imp_obj, do_unlink=True)

        if name == "part_1_black" or name == "chibi_keychain_combined":
            if abs(z_min) > 0.02:
                raise AuditError(f"{name}.stl Z_min={z_min:.4f} != 0.0")
            if not (63.5 <= z_max <= 67.0):
                raise AuditError(f"{name}.stl Z_max={z_max:.3f} outside expected mm range [63.5, 67.0]")


def check_3mf_archive(mesh_counts: Dict[str, Tuple[int, int]]) -> None:
    print("[5/6] Checking Bambu Studio .3mf archive integrity & metadata...")
    if not os.path.isfile(THREEMF_PATH):
        raise AuditError(f"Missing .3mf file: {THREEMF_PATH}")

    required_entries = {
        "[Content_Types].xml",
        "_rels/.rels",
        "3D/3dmodel.model",
        "Metadata/model_settings.config",
    }
    with zipfile.ZipFile(THREEMF_PATH, "r") as zf:
        bad = zf.testzip()
        if bad is not None:
            raise AuditError(f"Corrupt ZIP entry in .3mf: {bad}")
        names = set(zf.namelist())
        missing = required_entries - names
        if missing:
            raise AuditError(f"Missing required .3mf entries: {missing}")

        ct_root = ET.fromstring(zf.read("[Content_Types].xml"))
        rels_root = ET.fromstring(zf.read("_rels/.rels"))
        model_root = ET.fromstring(zf.read("3D/3dmodel.model"))
        cfg_root = ET.fromstring(zf.read("Metadata/model_settings.config"))

    if model_root.attrib.get("unit") != "millimeter":
        raise AuditError(f"3dmodel.model unit='{model_root.attrib.get('unit')}' != 'millimeter'")

    ns = {"m": "http://schemas.microsoft.com/3dmanufacturing/core/2015/02"}
    basemats = model_root.find(".//m:basematerials", ns)
    if basemats is None:
        raise AuditError("3dmodel.model missing <basematerials>")
    bases = basemats.findall("m:base", ns)
    if len(bases) != 4:
        raise AuditError(f"Expected 4 <base> materials, found {len(bases)}")
    for idx, (_, exp_color, _) in enumerate(EXPECTED_PARTS):
        got_color = bases[idx].attrib.get("displaycolor", "").upper()
        if got_color != exp_color:
            raise AuditError(f"Base material {idx} color '{got_color}' != '{exp_color}'")

    objects = model_root.findall("./m:resources/m:object", ns)
    obj_by_id = {o.attrib["id"]: o for o in objects}
    for idx, (slot_name, _, _) in enumerate(EXPECTED_PARTS, start=1):
        obj_el = obj_by_id.get(str(idx))
        if obj_el is None:
            raise AuditError(f"3dmodel.model missing mesh <object id='{idx}'>")
        v_el = obj_el.findall("./m:mesh/m:vertices/m:vertex", ns)
        t_el = obj_el.findall("./m:mesh/m:triangles/m:triangle", ns)
        exp_v, exp_t = mesh_counts[slot_name]
        if len(v_el) != exp_v or len(t_el) != exp_t:
            raise AuditError(f"3MF {slot_name} count mismatch: 3mf=({len(v_el)}, {len(t_el)}) vs blend=({exp_v}, {exp_t})")

        # Parse exact vertex coordinates & validate uniqueness + non-zero triangle areas
        coords = [
            (float(v.attrib["x"]), float(v.attrib["y"]), float(v.attrib["z"]))
            for v in v_el
        ]
        dup_coords = len(coords) - len(set(coords))
        if dup_coords != 0:
            raise AuditError(f"3MF {slot_name} has {dup_coords} duplicate vertex coordinates")

        deg_tris = 0
        min_tri_area = float("inf")
        for t in t_el:
            p0 = coords[int(t.attrib["v1"])]
            p1 = coords[int(t.attrib["v2"])]
            p2 = coords[int(t.attrib["v3"])]
            ux, uy, uz = p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]
            vx, vy, vz = p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]
            cx = uy * vz - uz * vy
            cy = uz * vx - ux * vz
            cz = ux * vy - uy * vx
            area = 0.5 * math.sqrt(cx * cx + cy * cy + cz * cz)
            min_tri_area = min(min_tri_area, area)
            if area <= 1e-12:
                deg_tris += 1
        print(f"  3MF {slot_name}: dup_coords={dup_coords}, deg_tris(<=1e-12)={deg_tris}, min_area={min_tri_area:.3e}")
        if deg_tris != 0:
            raise AuditError(f"3MF {slot_name} has {deg_tris} zero-area/degenerate triangles (<= 1e-12)")

    asm_el = obj_by_id.get("5")
    if asm_el is None:
        raise AuditError("3dmodel.model missing assembly <object id='5'>")
    comps = asm_el.findall("./m:components/m:component", ns)
    if [c.attrib.get("objectid") for c in comps] != ["1", "2", "3", "4"]:
        raise AuditError("3dmodel.model assembly components do not reference objectid 1..4")

    build_items = model_root.findall("./m:build/m:item", ns)
    if not build_items or build_items[0].attrib.get("objectid") != "5":
        raise AuditError("3dmodel.model <build><item> does not reference assembly objectid='5'")

    # Validate Metadata/model_settings.config
    cfg_obj = cfg_root.find("./object[@id='5']")
    if cfg_obj is None:
        raise AuditError("model_settings.config missing <object id='5'>")
    parts_el = cfg_obj.findall("./part")
    if len(parts_el) != 4:
        raise AuditError(f"model_settings.config expected 4 <part> entries, found {len(parts_el)}")
    for idx, (slot_name, _, exp_ext) in enumerate(EXPECTED_PARTS, start=1):
        pel = cfg_obj.find(f"./part[@id='{idx}']")
        if pel is None or pel.attrib.get("subtype") != "normal_part":
            raise AuditError(f"model_settings.config missing normal_part id='{idx}'")
        ext_meta = pel.find("./metadata[@key='extruder']")
        if ext_meta is None or ext_meta.attrib.get("value") != exp_ext:
            raise AuditError(f"model_settings.config part {idx} ({slot_name}) extruder != '{exp_ext}'")

    print(f"  3MF valid: unit=millimeter, 4 base colors, assembly id=5, extruders 1..4 verified.")


def check_renders() -> None:
    print("[6/6] Checking studio verification PNG renders...")
    for name in ("front.png", "three_quarter.png", "side.png", "back.png"):
        path = os.path.join(RENDER_DIR, name)
        if not os.path.isfile(path):
            raise AuditError(f"Missing render: {path}")
        sz = os.path.getsize(path)
        with open(path, "rb") as f:
            hdr = f.read(8)
        if hdr != b"\x89PNG\r\n\x1a\n" or sz < 10000:
            raise AuditError(f"Invalid or tiny PNG render {path} (size={sz})")
        print(f"  {name}: {sz} bytes (valid PNG)")


def main() -> int:
    print("=== Bambu Lab AMS Chibi Keychain Verification Audit ===")
    print("[1/6] Checking Blender mesh integrity for all 4 color parts...")
    part_objs: List[bpy.types.Object] = []
    mesh_counts: Dict[str, Tuple[int, int]] = {}
    stats_map: Dict[str, Dict[str, float]] = {}

    for slot_name, _, _ in EXPECTED_PARTS:
        obj = bpy.data.objects.get(slot_name)
        if obj is None or obj.type != "MESH":
            raise AuditError(f"Missing mesh object '{slot_name}' in .blend file")
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        bm.transform(obj.matrix_world)
        bmesh.ops.triangulate(bm, faces=bm.faces[:])
        st = check_bmesh_integrity(slot_name, bm)
        mesh_counts[slot_name] = (int(st["verts"]), int(st["faces"]))
        stats_map[slot_name] = st
        bm.free()
        part_objs.append(obj)

    global_z_min = min(st["z_min"] for st in stats_map.values())
    global_z_max = max(st["z_max"] for st in stats_map.values())
    print(f"  Global bounds Z=[{global_z_min:.4f}, {global_z_max:.3f}] mm")
    if abs(global_z_min) > 0.01:
        raise AuditError(f"Global Z_min = {global_z_min:.4f} mm != 0.0 mm")
    if not (63.5 <= global_z_max <= 66.5):
        raise AuditError(f"Global Z_max = {global_z_max:.3f} mm outside [63.5, 66.5] mm")

    check_pairwise_intersections(part_objs)
    check_feature_thicknesses_and_loop(part_objs[0], part_objs[1], part_objs[2])
    check_stl_exports([p[0] for p in EXPECTED_PARTS])
    check_3mf_archive(mesh_counts)
    check_renders()

    print("=== ALL VERIFICATION CHECKS PASSED ===")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except AuditError as exc:
        print(f"AUDIT FAILED: {exc}", file=sys.stderr)
        raise SystemExit(1)
