#!/usr/bin/env python3
"""
Procedural Blender 5.3.0 builder for the Bambu Lab AMS 4-color chibi figurine keychain.

Run via:
  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python "/Users/hittoutech/Desktop/3d printing/keychain/build_keychain.py"

Coordinate convention:
  1 Blender Unit = 1.0 millimeter
  -Y = front (face, buttons, toes)
  +Y = back (back of hair, keychain loop)
  +Z = up (Z = 0.0 mm flat coplanar shoe soles, Z ≈ 65.0 mm hair crown)
  +X = character's left (viewer's right from front)
  -X = character's right (viewer's left from front)
"""

from __future__ import annotations

import math
import os
import sys
from typing import List, Optional, Tuple

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import export_bambu_3mf  # noqa: E402


STL_DIR = os.path.join(SCRIPT_DIR, "stl")
RENDER_DIR = os.path.join(SCRIPT_DIR, "renders")
BLEND_PATH = os.path.join(SCRIPT_DIR, "chibi_keychain.blend")
THREEMF_PATH = os.path.join(SCRIPT_DIR, "chibi_keychain_bambu_ams.3mf")

FILAMENTS = {
    "black": ("part_1_black", "#1A1A1A", 1),
    "skin": ("part_2_skin", "#F5CBB6", 2),
    "cream": ("part_3_cream", "#F7F1E3", 3),
    "coral": ("part_4_coral", "#E07A5F", 4),
}


def smoothstep(edge0: float, edge1: float, x: float) -> float:
    if edge1 == edge0:
        return 0.0
    t = max(0.0, min(1.0, (x - edge0) / (edge1 - edge0)))
    return t * t * (3.0 - 2.0 * t)


def ensure_collection(name: str, parent: Optional[bpy.types.Collection] = None) -> bpy.types.Collection:
    col = bpy.data.collections.get(name)
    if col is None:
        col = bpy.data.collections.new(name)
        if parent is None:
            bpy.context.scene.collection.children.link(col)
        else:
            parent.children.link(col)
    return col


def link_only_to_collection(obj: bpy.types.Object, col: bpy.types.Collection) -> None:
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)


def create_mesh_object(name: str, bm: bmesh.types.BMesh, col: bpy.types.Collection) -> bpy.types.Object:
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    col.objects.link(obj)
    return obj


def set_smooth_shading(obj: bpy.types.Object) -> None:
    for poly in obj.data.polygons:
        poly.use_smooth = True


def apply_boolean(
    target: bpy.types.Object,
    cutter: bpy.types.Object,
    operation: str = "UNION",
    solver: str = "MANIFOLD",
) -> None:
    mod = target.modifiers.new(name=f"Bool_{operation}", type="BOOLEAN")
    mod.operation = operation
    mod.operand_type = "OBJECT"
    mod.object = cutter
    mod.solver = solver
    bpy.context.view_layer.objects.active = target
    bpy.ops.object.select_all(action="DESELECT")
    target.select_set(True)
    bpy.ops.object.modifier_apply(modifier=mod.name)


def duplicate_object(obj: bpy.types.Object, name: str, col: bpy.types.Collection) -> bpy.types.Object:
    dup = obj.copy()
    dup.data = obj.data.copy()
    dup.name = name
    col.objects.link(dup)
    return dup


def union_object_list(name: str, objs: List[bpy.types.Object], col: bpy.types.Collection) -> bpy.types.Object:
    if not objs:
        raise ValueError(f"Cannot union empty object list for '{name}'.")
    base = objs[0]
    base.name = name
    link_only_to_collection(base, col)
    for extra in objs[1:]:
        apply_boolean(base, extra, operation="UNION", solver="MANIFOLD")
        bpy.data.objects.remove(extra, do_unlink=True)
    return base


def clean_and_prune_mesh(obj: bpy.types.Object, min_island_volume: float = 0.2) -> None:
    """Triangulate, remove loose geometry, dissolve sub-micron boolean slivers, recalc outward normals."""
    me = obj.data
    bm = bmesh.new()
    bm.from_mesh(me)

    bmesh.ops.triangulate(bm, faces=bm.faces[:])

    # Remove loose vertices/edges
    loose_edges = [e for e in bm.edges if len(e.link_faces) == 0]
    if loose_edges:
        bmesh.ops.delete(bm, geom=loose_edges, context="EDGES")
    loose_verts = [v for v in bm.verts if len(v.link_edges) == 0]
    if loose_verts:
        bmesh.ops.delete(bm, geom=loose_verts, context="VERTS")

    # Merge sub-micron vertices (< 1e-4 mm = 0.1 um) and dissolve degenerate edges/faces
    # without moving vertices over macroscopic distances (prevents foldover self-intersections).
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-4)
    bmesh.ops.dissolve_degenerate(bm, dist=1e-4, edges=bm.edges[:])
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if f.is_valid])

    for _ in range(3):
        sliver_edges = [
            e for e in bm.edges
            if e.is_valid and e.calc_length() < 1e-4
        ]
        if not sliver_edges:
            deg_faces = [f for f in bm.faces if f.is_valid and f.calc_area() <= 1e-9]
            if not deg_faces:
                break
            bmesh.ops.delete(bm, geom=deg_faces, context="FACES")
            bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if f.is_valid])
            continue
        bmesh.ops.collapse(bm, edges=sliver_edges, uvs=False)
        deg_after = [f for f in bm.faces if f.is_valid and (len(f.verts) < 3 or f.calc_area() <= 1e-9)]
        if deg_after:
            bmesh.ops.delete(bm, geom=deg_after, context="FACES")
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if f.is_valid])

    # Fix any remaining collinear cap triangles (area <= 1e-7) by rotating their longest shared edge
    # (eliminates zero-area caps without moving vertices or creating foldovers).
    for _ in range(4):
        cap_faces = [f for f in bm.faces if f.is_valid and f.calc_area() <= 1e-7]
        if not cap_faces:
            break
        rot_edges = []
        seen_e = set()
        for f in cap_faces:
            if not f.is_valid or len(f.edges) < 3:
                continue
            le = max(f.edges, key=lambda e: e.calc_length())
            if le.is_manifold and le.index not in seen_e:
                seen_e.add(le.index)
                rot_edges.append(le)
        if rot_edges:
            bmesh.ops.rotate_edges(bm, edges=rot_edges, use_ccw=False)
        # If any still remain <= 1e-7, collapse their shortest edge if < 0.01 mm
        rem_faces = [f for f in bm.faces if f.is_valid and f.calc_area() <= 1e-7]
        if not rem_faces:
            break
        short_e = []
        for f in rem_faces:
            if f.is_valid and len(f.edges) >= 3:
                se = min(f.edges, key=lambda e: e.calc_length())
                if se.calc_length() < 0.01 and se not in short_e:
                    short_e.append(se)
        if not short_e:
            break
        bmesh.ops.collapse(bm, edges=short_e, uvs=False)
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if f.is_valid])

    # Connected component island pruning
    bm.faces.ensure_lookup_table()
    visited = set()
    to_delete_faces = []
    for f in bm.faces:
        if f.index in visited:
            continue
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
        vol = 0.0
        for cf in comp:
            if len(cf.verts) >= 3:
                v0 = cf.verts[0].co
                for i in range(1, len(cf.verts) - 1):
                    vol += v0.dot(cf.verts[i].co.cross(cf.verts[i + 1].co)) / 6.0
        if abs(vol) < min_island_volume:
            to_delete_faces.extend(comp)

    if to_delete_faces:
        bmesh.ops.delete(bm, geom=to_delete_faces, context="FACES")

    loose_verts = [v for v in bm.verts if len(v.link_edges) == 0]
    if loose_verts:
        bmesh.ops.delete(bm, geom=loose_verts, context="VERTS")

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(me)
    bm.free()
    me.update()


def make_loft_closed(
    rings: List[List[Vector]],
    cap_bottom: bool = True,
    cap_top: bool = True,
) -> bmesh.types.BMesh:
    """Create a watertight lofted BMesh from a list of equal-length vertex rings."""
    bm = bmesh.new()
    n_seg = len(rings[0])
    bm_rings: List[List[bmesh.types.BMVert]] = []
    for ring in rings:
        assert len(ring) == n_seg
        bm_rings.append([bm.verts.new(p) for p in ring])

    for r_idx in range(len(bm_rings) - 1):
        r0 = bm_rings[r_idx]
        r1 = bm_rings[r_idx + 1]
        for i in range(n_seg):
            j = (i + 1) % n_seg
            bm.faces.new((r0[i], r0[j], r1[j], r1[i]))

    if cap_bottom:
        c_bot = sum((v.co for v in bm_rings[0]), Vector()) / n_seg
        vb = bm.verts.new(c_bot)
        r0 = bm_rings[0]
        for i in range(n_seg):
            j = (i + 1) % n_seg
            bm.faces.new((vb, r0[j], r0[i]))

    if cap_top:
        c_top = sum((v.co for v in bm_rings[-1]), Vector()) / n_seg
        vt = bm.verts.new(c_top)
        rt = bm_rings[-1]
        for i in range(n_seg):
            j = (i + 1) % n_seg
            bm.faces.new((vt, rt[i], rt[j]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm


def make_swept_tube(
    points: List[Vector],
    radii_xy: List[Tuple[float, float]],
    n_seg: int = 16,
    closed_loop: bool = False,
    rect_power: float = 2.0,
) -> bmesh.types.BMesh:
    """
    Sweep a superellipse cross-section (rect_power=2 -> ellipse, >2 -> rounded rectangle)
    along a 3D spine curve.
    """
    bm = bmesh.new()
    n_pts = len(points)
    rings: List[List[bmesh.types.BMVert]] = []

    prev_tangent: Optional[Vector] = None
    prev_binorm: Optional[Vector] = None

    for idx in range(n_pts):
        p = points[idx]
        if closed_loop:
            p_prev = points[(idx - 1) % n_pts]
            p_next = points[(idx + 1) % n_pts]
            tangent = (p_next - p_prev).normalized()
        else:
            if idx == 0:
                tangent = (points[1] - points[0]).normalized()
            elif idx == n_pts - 1:
                tangent = (points[-1] - points[-2]).normalized()
            else:
                tangent = (points[idx + 1] - points[idx - 1]).normalized()

        if closed_loop or prev_tangent is None or prev_binorm is None:
            ref = Vector((0.0, 1.0, 0.0)) if abs(tangent.y) < 0.85 else Vector((0.0, 0.0, 1.0))
            binorm = tangent.cross(ref).normalized()
        else:
            # Parallel transport (Bishop frame) avoids discontinuous 90-deg axis flips
            rot_q = prev_tangent.rotation_difference(tangent)
            binorm = (rot_q @ prev_binorm).normalized()
            # Re-orthogonalize against tangent
            binorm = (binorm - tangent * binorm.dot(tangent)).normalized()
        norm = binorm.cross(tangent).normalized()
        prev_tangent = tangent
        prev_binorm = binorm

        rx, ry = radii_xy[idx]
        ring: List[bmesh.types.BMVert] = []
        for s in range(n_seg):
            ang = 2.0 * math.pi * s / n_seg
            ca, sa = math.cos(ang), math.sin(ang)
            if rect_power != 2.0:
                ca_s = math.copysign(abs(ca) ** (2.0 / rect_power), ca)
                sa_s = math.copysign(abs(sa) ** (2.0 / rect_power), sa)
            else:
                ca_s, sa_s = ca, sa
            offset = binorm * (rx * ca_s) + norm * (ry * sa_s)
            ring.append(bm.verts.new(p + offset))
        rings.append(ring)

    ring_count = len(rings)
    limit = ring_count if closed_loop else ring_count - 1
    for r_idx in range(limit):
        r0 = rings[r_idx]
        r1 = rings[(r_idx + 1) % ring_count]
        for i in range(n_seg):
            j = (i + 1) % n_seg
            bm.faces.new((r0[i], r0[j], r1[j], r1[i]))

    if not closed_loop:
        c0 = sum((v.co for v in rings[0]), Vector()) / n_seg
        v0 = bm.verts.new(c0)
        for i in range(n_seg):
            j = (i + 1) % n_seg
            bm.faces.new((v0, rings[0][j], rings[0][i]))

        c1 = sum((v.co for v in rings[-1]), Vector()) / n_seg
        v1 = bm.verts.new(c1)
        for i in range(n_seg):
            j = (i + 1) % n_seg
            bm.faces.new((v1, rings[-1][i], rings[-1][j]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm


def make_beveled_disc(
    center: Vector,
    normal: Vector,
    radius: float,
    front_height: float,
    back_depth: float,
    n_seg: int = 24,
) -> bmesh.types.BMesh:
    """Create a domed/beveled circular button/disc aligned to `normal`."""
    n = normal.normalized()
    ref = Vector((0.0, 0.0, 1.0)) if abs(n.z) < 0.9 else Vector((1.0, 0.0, 0.0))
    u = ref.cross(n).normalized()
    v = n.cross(u).normalized()

    profile = [
        (-back_depth, radius * 0.96),
        (0.0, radius),
        (front_height * 0.45, radius * 0.98),
        (front_height * 0.72, radius * 0.80),
        (front_height * 0.88, radius * 0.65),
        (front_height, radius * 0.30),
    ]
    rings = []
    for h, rad in profile:
        ring = []
        for i in range(n_seg):
            ang = 2.0 * math.pi * i / n_seg
            p = center + n * h + u * (rad * math.cos(ang)) + v * (rad * math.sin(ang))
            ring.append(p)
        rings.append(ring)
    return make_loft_closed(rings, cap_bottom=True, cap_top=True)


# ---------------------------------------------------------------------------
# 1. HEAD, NECK, EARS, HANDS, LEGS (SLOT 2 - SKIN)
# ---------------------------------------------------------------------------

def build_head_skin(col: bpy.types.Collection) -> bpy.types.Object:
    """
    Build sculpted chibi head (Z ≈ 44.3..62.6 mm) with full cheeks, smooth tapered chin,
    subtle eye socket cradle, cute button nose bridge/tip, and natural mouth cushion.
    """
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=5, radius=1.0)

    head_center = Vector((0.0, -0.35, 53.3))
    for v in bm.verts:
        p = v.co.copy()
        x = p.x * 7.60
        y = p.y * 7.55
        z = p.z * 8.95

        # Gentle lower-face / chin taper below Z_local = 0
        if z < 0.0:
            t_chin = smoothstep(0.0, -8.95, z)
            x *= (1.0 - 0.24 * t_chin)
            y *= (1.0 - 0.04 * t_chin)  # keep lower face full enough for lips!
            if y < 0.0:
                y -= 0.55 * t_chin * smoothstep(-2.0, -6.5, y)

        wx = x + head_center.x
        wy = y + head_center.y
        wz = z + head_center.z

        if wy < -1.0:
            # 1) Soft cheek fullness around (X=±4.1, Z=49.3)
            for sign in (-1.0, 1.0):
                d_cheek = ((wx - sign * 4.1) / 2.9) ** 2 + ((wz - 49.4) / 2.7) ** 2
                if d_cheek < 4.5:
                    wy -= 0.58 * math.exp(-d_cheek)
                    wx += sign * 0.25 * math.exp(-d_cheek)

            # 2) Subtle eye socket recess around (X=±3.22, Z=52.45)
            for sign in (-1.0, 1.0):
                d_eye = ((wx - sign * 3.22) / 1.95) ** 2 + ((wz - 52.45) / 1.30) ** 2
                if d_eye < 4.5:
                    wy += 0.36 * math.exp(-d_eye)

            # 3) Cute stylized nose bridge & rounded tip (X=0, Z=50.0..53.5)
            if 50.2 <= wz <= 54.0:
                t_b = smoothstep(54.0, 50.9, wz)
                d_bridge = (wx / 0.92) ** 2
                if d_bridge < 4.5:
                    wy -= (0.42 + 0.52 * t_b) * math.exp(-d_bridge)
            d_tip = (wx / 1.12) ** 2 + ((wz - 50.35) / 1.02) ** 2
            if d_tip < 4.5:
                wy -= 1.20 * math.exp(-d_tip)
            for sign in (-1.0, 1.0):
                d_wing = ((wx - sign * 0.82) / 0.62) ** 2 + ((wz - 49.95) / 0.52) ** 2
                if d_wing < 4.5:
                    wy -= 0.40 * math.exp(-d_wing)

            # 4) Lower face / mouth-region fullness so wider (~5 mm) coral lips sit cleanly flush on skin
            d_mouth = (wx / 3.6) ** 2 + ((wz - 47.45) / 1.85) ** 2
            if d_mouth < 4.5:
                wy -= 0.84 * math.exp(-d_mouth)

            # 5) Soft chin cushion
            d_chin = (wx / 2.1) ** 2 + ((wz - 45.3) / 1.4) ** 2
            if d_chin < 4.5:
                wy -= 0.42 * math.exp(-d_chin)

        v.co = Vector((wx, wy, wz))

    obj = create_mesh_object("skin_head", bm, col)
    set_smooth_shading(obj)
    return obj


def build_neck_skin(col: bpy.types.Collection) -> bpy.types.Object:
    """Reinforced neck core (>= 6.9 mm dia inside collar) connecting torso and head."""
    rings = []
    n_seg = 24
    profile = [
        (38.2, 4.15, 3.90, 0.20),
        (40.5, 3.70, 3.65, 0.05),
        (42.5, 3.65, 3.60, -0.05),
        (44.5, 3.70, 3.65, -0.15),
        (46.8, 4.15, 3.95, -0.20),
    ]
    for z, rx, ry, yc in profile:
        ring = []
        for i in range(n_seg):
            ang = 2.0 * math.pi * i / n_seg
            ring.append(Vector((rx * math.cos(ang), yc + ry * math.sin(ang), z)))
        rings.append(ring)
    bm = make_loft_closed(rings, cap_bottom=True, cap_top=True)
    obj = create_mesh_object("skin_neck", bm, col)
    set_smooth_shading(obj)
    return obj


def build_ears_skin(col: bpy.types.Collection) -> List[bpy.types.Object]:
    objs = []
    for side, sign in [("L", 1.0), ("R", -1.0)]:
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1.0)
        for v in bm.verts:
            v.co = Vector((
                sign * (7.20 + v.co.x * 1.10),
                0.75 + v.co.y * 1.30,
                51.2 + v.co.z * 2.0,
            ))
        obj = create_mesh_object(f"skin_ear_{side}", bm, col)
        set_smooth_shading(obj)
        objs.append(obj)
    return objs


def build_hands_skin(col: bpy.types.Collection) -> List[bpy.types.Object]:
    """
    Tucked hands emerging from wrist cuffs (Z = 23.6..25.6) down to Z = 19.3 mm.
    Inner side penetrates >= 1.2 mm into cream skirt hip before boolean subtraction.
    """
    objs = []
    for side, sign in [("L", 1.0), ("R", -1.0)]:
        n_seg = 20
        profile = [
            (25.2, sign * 7.15, -0.20, 1.35, 1.30),
            (23.7, sign * 7.35, -0.25, 1.22, 1.25),
            (22.3, sign * 7.55, -0.30, 1.32, 1.48),
            (21.0, sign * 7.60, -0.25, 1.22, 1.32),
            (19.9, sign * 7.50, -0.15, 0.92, 1.02),
            (19.3, sign * 7.42, -0.10, 0.48, 0.52),
        ]
        rings = []
        for z, cx, cy, rx, ry in profile:
            ring = []
            for i in range(n_seg):
                ang = 2.0 * math.pi * i / n_seg
                ring.append(Vector((cx + rx * math.cos(ang), cy + ry * math.sin(ang), z)))
            rings.append(ring)
        bm_hand = make_loft_closed(rings, cap_bottom=True, cap_top=True)
        hand_obj = create_mesh_object(f"skin_hand_{side}", bm_hand, col)

        bm_thumb = bmesh.new()
        bmesh.ops.create_icosphere(bm_thumb, subdivisions=3, radius=1.0)
        for v in bm_thumb.verts:
            p = Vector((v.co.x * 0.52, v.co.y * 0.62, v.co.z * 1.12))
            rot = Euler((0.25, sign * -0.20, 0.0), "XYZ").to_matrix()
            p = rot @ p
            v.co = Vector((sign * 6.98, -1.30, 22.0)) + p
        thumb_obj = create_mesh_object(f"skin_thumb_{side}", bm_thumb, col)

        apply_boolean(hand_obj, thumb_obj, operation="UNION", solver="MANIFOLD")
        bpy.data.objects.remove(thumb_obj, do_unlink=True)
        set_smooth_shading(hand_obj)
        objs.append(hand_obj)
    return objs


def build_legs_skin(col: bpy.types.Collection) -> List[bpy.types.Object]:
    """
    Reinforced legs (ankle dia >= 4.40 mm >= 4.20 mm spec across the entire exposed leg
    from shoe collar Z ~ 2.75 mm up into the solid dress core Z = 22.0 mm).
    """
    objs = []
    n_seg = 24
    for side, sign in [("L", 1.0), ("R", -1.0)]:
        profile = [
            (22.0, sign * 2.95, 0.05, 2.85, 2.85),   # buried solidly inside dress pelvis core
            (15.6, sign * 2.95, 0.05, 2.75, 2.75),   # strictly below Z=16.2 dress outer hem
            (13.2, sign * 2.98, -0.20, 2.42, 2.45),
            (9.6, sign * 3.00, 0.20, 2.55, 2.62),
            (6.2, sign * 3.03, 0.08, 2.28, 2.34),
            (4.4, sign * 3.05, 0.02, 2.24, 2.28),    # 4.48 mm dia >= 4.20 mm
            (3.4, sign * 3.05, -0.02, 2.22, 2.25),   # 4.44 mm dia >= 4.20 mm at heel collar
            (2.8, sign * 3.05, -0.08, 2.20, 2.22),   # 4.40 mm dia >= 4.20 mm entering shoe
            (2.2, sign * 3.05, -0.45, 1.82, 2.25),   # instep tapering cleanly inside low-cut vamp
            (1.5, sign * 3.05, -1.25, 1.52, 2.55),   # forefoot instep visible in U-vamp
            (0.8, sign * 3.05, -1.60, 1.35, 2.45),   # footbed embedded inside shoe sole
        ]
        rings = []
        for z, cx, cy, rx, ry in profile:
            ring = []
            for i in range(n_seg):
                ang = 2.0 * math.pi * i / n_seg
                ring.append(Vector((cx + rx * math.cos(ang), cy + ry * math.sin(ang), z)))
            rings.append(ring)
        bm = make_loft_closed(rings, cap_bottom=True, cap_top=True)
        pivot = Vector((sign * 3.05, 0.0, 0.0))
        # Gentle +3.5 deg outward toe splay (natural standing pose)
        splay = Matrix.Rotation(sign * math.radians(3.5), 3, "Z")
        for v in bm.verts:
            if v.co.z < 4.5:
                t = smoothstep(4.5, 2.0, v.co.z)
                rel = v.co - pivot
                rot_p = splay @ rel + pivot
                v.co = v.co.lerp(rot_p, t)
        obj = create_mesh_object(f"skin_leg_{side}", bm, col)
        set_smooth_shading(obj)
        objs.append(obj)
    return objs


# ---------------------------------------------------------------------------
# 2. SHIRT-DRESS, COLLAR, PLACKET, 5 BUTTONS, CUFFS, SCLERA (SLOT 3 - CREAM)
# ---------------------------------------------------------------------------

def dress_front_y_at_z(z: float) -> float:
    knots = [
        (16.2, -5.65),
        (20.0, -5.15),
        (24.5, -4.55),
        (28.0, -4.05),
        (31.5, -3.65),
        (34.5, -4.25),
        (36.8, -4.55),
        (39.2, -4.15),
        (40.6, -3.85),
        (41.6, -3.65),
    ]
    if z <= knots[0][0]:
        return knots[0][1]
    if z >= knots[-1][0]:
        return knots[-1][1]
    for i in range(len(knots) - 1):
        z0, y0 = knots[i]
        z1, y1 = knots[i + 1]
        if z0 <= z <= z1:
            t = (z - z0) / (z1 - z0)
            return y0 + t * (y1 - y0)
    return -4.2


def build_shirt_dress_cream(col: bpy.types.Collection) -> List[bpy.types.Object]:
    objs: List[bpy.types.Object] = []

    # 1) Main torso / A-line skirt body with ~45 deg inner-underside vault
    #    (eliminates flat 90 deg horizontal cantilever while preserving crisp A-line hem)
    n_seg = 40
    dress_profile = [
        (20.60, 3.85, -1.25, 1.15),
        (19.20, 5.25, -2.65, 2.55),
        (17.80, 6.65, -4.05, 3.95),
        (16.55, 7.90, -5.25, 5.15),
        (16.20, 8.15, -5.45, 5.35),
        (16.20, 8.40, -5.65, 5.55),
        (18.0, 8.10, -5.40, 5.30),
        (21.0, 7.55, -5.00, 4.90),
        (24.5, 6.85, -4.55, 4.45),
        (28.0, 6.00, -4.05, 3.95),
        (31.5, 5.20, -3.65, 3.55),
        (34.5, 5.95, -4.25, 3.85),
        (36.8, 6.45, -4.55, 4.05),
        (39.2, 6.90, -4.15, 3.95),
        (40.4, 5.65, -3.95, 3.85),
        (41.55, 4.50, -3.85, 3.75),
    ]
    rings = []
    for z, rx, yf, yb in dress_profile:
        yc = 0.5 * (yf + yb)
        ry = 0.5 * (yb - yf)
        ring = []
        for i in range(n_seg):
            ang = 2.0 * math.pi * i / n_seg
            ca, sa = math.cos(ang), math.sin(ang)
            ca_s = math.copysign(abs(ca) ** 0.94, ca)
            sa_s = math.copysign(abs(sa) ** 0.94, sa)
            ring.append(Vector((rx * ca_s, yc + ry * sa_s, z)))
        rings.append(ring)
    bm_dress = make_loft_closed(rings, cap_bottom=True, cap_top=True)
    dress_obj = create_mesh_object("cream_dress_body", bm_dress, col)
    set_smooth_shading(dress_obj)
    objs.append(dress_obj)

    # 2) Collar stand ring (inner dia = 6.90 mm >= 6.5 mm neck core spec)
    bm_stand = bmesh.new()
    n_c = 32
    stand_rings = []
    for z, r_out in [(40.8, 4.65), (41.8, 4.55), (42.8, 4.40), (42.8, 3.45), (40.8, 3.45)]:
        ring = []
        for i in range(n_c):
            ang = 2.0 * math.pi * i / n_c
            ring.append(Vector((r_out * math.cos(ang), -0.05 + r_out * math.sin(ang), z)))
        stand_rings.append(ring)
    bm_stand_verts = [[bm_stand.verts.new(p) for p in r] for r in stand_rings]
    for r_i in range(len(bm_stand_verts)):
        r0 = bm_stand_verts[r_i]
        r1 = bm_stand_verts[(r_i + 1) % len(bm_stand_verts)]
        for i in range(n_c):
            j = (i + 1) % n_c
            bm_stand.faces.new((r0[i], r0[j], r1[j], r1[i]))
    bmesh.ops.recalc_face_normals(bm_stand, faces=bm_stand.faces[:])
    stand_obj = create_mesh_object("cream_collar_stand", bm_stand, col)
    set_smooth_shading(stand_obj)
    objs.append(stand_obj)

    # 3) Folded pointed shirt collar flaps
    for side, sign in [("L", 1.0), ("R", -1.0)]:
        bm_flap = bmesh.new()
        nu, nv = 6, 14
        top_grid = []
        bot_grid = []
        for iv in range(nv):
            tv = iv / (nv - 1)
            theta = 0.18 * math.pi + 0.74 * math.pi * tv
            ix = sign * 4.05 * math.sin(theta)
            iy = 3.90 * math.cos(theta) - 0.10
            iz = 42.85 - 1.75 * (tv ** 1.55)
            inner_p = Vector((ix, iy, iz))

            flap_drop = 1.05 + 1.95 * (tv ** 1.30)
            flap_flare = 0.85 + 1.05 * math.sin(math.pi * 0.65 * tv)
            ox = sign * (4.05 + flap_flare) * math.sin(theta)
            if tv > 0.58:
                t_tip = (tv - 0.58) / 0.42
                ox = ox * (1.0 - 0.30 * t_tip) + sign * 2.75 * t_tip
            oy = (3.90 + flap_flare * 0.70) * math.cos(theta) - 0.32
            oz = iz - flap_drop
            outer_p = Vector((ox, oy, oz))

            thick_n = Vector((sign * math.sin(theta), math.cos(theta), 0.35)).normalized()
            t_row = []
            b_row = []
            for iu in range(nu):
                tu = iu / (nu - 1)
                base_p = inner_p.lerp(outer_p, tu)
                arch = 0.18 * math.sin(math.pi * tu)
                thick = 0.88 * (1.0 - 0.32 * tu)
                t_row.append(bm_flap.verts.new(base_p + thick_n * (0.5 * thick + arch)))
                b_row.append(bm_flap.verts.new(base_p - thick_n * (0.5 * thick)))
            top_grid.append(t_row)
            bot_grid.append(b_row)

        for iv in range(nv - 1):
            for iu in range(nu - 1):
                bm_flap.faces.new((top_grid[iv][iu], top_grid[iv + 1][iu], top_grid[iv + 1][iu + 1], top_grid[iv][iu + 1]))
                bm_flap.faces.new((bot_grid[iv][iu], bot_grid[iv][iu + 1], bot_grid[iv + 1][iu + 1], bot_grid[iv + 1][iu]))
        for iv in range(nv - 1):
            bm_flap.faces.new((top_grid[iv][0], bot_grid[iv][0], bot_grid[iv + 1][0], top_grid[iv + 1][0]))
            bm_flap.faces.new((top_grid[iv][-1], top_grid[iv + 1][-1], bot_grid[iv + 1][-1], bot_grid[iv][-1]))
        for iu in range(nu - 1):
            bm_flap.faces.new((top_grid[0][iu], top_grid[0][iu + 1], bot_grid[0][iu + 1], bot_grid[0][iu]))
            bm_flap.faces.new((top_grid[-1][iu], bot_grid[-1][iu], bot_grid[-1][iu + 1], top_grid[-1][iu + 1]))

        bmesh.ops.recalc_face_normals(bm_flap, faces=bm_flap.faces[:])
        flap_obj = create_mesh_object(f"cream_collar_flap_{side}", bm_flap, col)
        set_smooth_shading(flap_obj)
        objs.append(flap_obj)

    # 4) Vertical center-front placket strip
    n_pz = 24
    placket_rings = []
    for iz in range(n_pz):
        z = 16.55 + (41.2 - 16.55) * iz / (n_pz - 1)
        yf = dress_front_y_at_z(z)
        y_in = yf + 0.65
        y_out = yf - 0.36
        hw = 1.12
        placket_rings.append([
            Vector((-hw, y_in, z)),
            Vector((-hw, y_out + 0.08, z)),
            Vector((-hw * 0.85, y_out, z)),
            Vector((hw * 0.85, y_out, z)),
            Vector((hw, y_out + 0.08, z)),
            Vector((hw, y_in, z)),
        ])
    bm_placket = make_loft_closed(placket_rings, cap_bottom=True, cap_top=True)
    placket_obj = create_mesh_object("cream_placket", bm_placket, col)
    objs.append(placket_obj)

    # 5) 5 evenly spaced raised circular buttons
    button_zs = [40.1, 35.7, 31.3, 26.9, 22.5]
    for b_idx, bz in enumerate(button_zs, start=1):
        yf = dress_front_y_at_z(bz) - 0.36
        dz = 0.4
        dy = dress_front_y_at_z(bz + dz) - dress_front_y_at_z(bz - dz)
        normal = Vector((0.0, -(2.0 * dz), dy)).normalized()
        if normal.y > 0:
            normal = -normal
        bm_btn = make_beveled_disc(
            center=Vector((0.0, yf, bz)),
            normal=normal,
            radius=1.04,
            front_height=0.62,
            back_depth=0.55,
            n_seg=24,
        )
        btn_obj = create_mesh_object(f"cream_button_{b_idx}", bm_btn, col)
        set_smooth_shading(btn_obj)
        objs.append(btn_obj)

    # 6) Smooth rounded-shoulder long sleeves + wrist cuffs (tucked cleanly into skirt hips)
    for side, sign in [("L", 1.0), ("R", -1.0)]:
        sleeve_spine = [
            Vector((sign * 4.8, -0.05, 38.6)),   # buried smoothly inside upper chest
            Vector((sign * 6.5, -0.08, 38.0)),   # soft rounded shoulder slope
            Vector((sign * 7.5, -0.14, 36.2)),   # upper arm
            Vector((sign * 7.65, -0.18, 33.5)),  # mid arm
            Vector((sign * 7.45, -0.22, 30.2)),  # elbow
            Vector((sign * 7.35, -0.22, 27.0)),  # forearm
            Vector((sign * 7.30, -0.22, 25.0)),  # cuff top
            Vector((sign * 7.28, -0.22, 23.6)),  # cuff bottom (overlaps skirt)
        ]
        sleeve_radii = [
            (1.90, 1.95),
            (1.85, 1.90),
            (1.75, 1.80),
            (1.68, 1.72),
            (1.62, 1.66),
            (1.56, 1.60),
            (1.54, 1.58),
            (1.42, 1.48),
        ]
        bm_slv = make_swept_tube(sleeve_spine, sleeve_radii, n_seg=22, closed_loop=False)
        slv_obj = create_mesh_object(f"cream_sleeve_{side}", bm_slv, col)
        set_smooth_shading(slv_obj)
        objs.append(slv_obj)

        cuff_spine = [
            Vector((sign * 7.28, -0.22, 23.7)),
            Vector((sign * 7.30, -0.22, 24.7)),
            Vector((sign * 7.32, -0.22, 25.7)),
        ]
        cuff_radii = [
            (1.82, 1.86),
            (1.88, 1.92),
            (1.82, 1.86),
        ]
        bm_cuff = make_swept_tube(cuff_spine, cuff_radii, n_seg=24, closed_loop=False)
        cuff_obj = create_mesh_object(f"cream_cuff_{side}", bm_cuff, col)
        set_smooth_shading(cuff_obj)
        objs.append(cuff_obj)

    return objs


def build_sclera_cream(col: bpy.types.Collection) -> List[bpy.types.Object]:
    """Build almond-oval eye whites (Cream-White) cradled cleanly in the face orbits."""
    objs = []
    for side, sign in [("L", 1.0), ("R", -1.0)]:
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1.0)
        rot = Euler((0.0, 0.0, sign * math.radians(-14.0)), "XYZ").to_matrix()
        for v in bm.verts:
            px, py, pz = v.co.x, v.co.y, v.co.z
            almond_z = pz * (1.0 - 0.36 * (px * px))
            p = Vector((
                px * 1.70,
                py * 0.85,
                almond_z * 1.04,
            ))
            p = rot @ p
            v.co = Vector((sign * 3.22, -7.22, 52.35)) + p
        obj = create_mesh_object(f"cream_sclera_{side}", bm, col)
        set_smooth_shading(obj)
        objs.append(obj)
    return objs


# ---------------------------------------------------------------------------
# 3. SCULPTED LIPS (SLOT 4 - CORAL-PEACH)
# ---------------------------------------------------------------------------

def build_lips_coral(col: bpy.types.Collection) -> bpy.types.Object:
    """
    Build sculpted coral-peach closed-smile upper/lower lip cushion (~5.0 mm wide, ~0.6 mm proud)
    with soft Cupid's bow and gentle smile corners seated flush against lower-face skin.
    """
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1.0)
    center = Vector((0.0, -6.96, 47.45))
    for v in bm.verts:
        nx, ny, nz = v.co.x, v.co.y, v.co.z
        wx = nx * 2.50  # 5.00 mm full width matching d71deb70.jpg smile
        wrap_y = 0.85 * (nx * nx)

        corner_taper = max(0.16, 1.0 - 0.82 * (abs(nx) ** 1.75))
        smile_lift = 0.28 * (nx * nx)
        cupid = 0.14 * math.cos(math.pi * min(1.0, abs(nx) * 2.1)) if abs(nx) < 0.48 else -0.04
        if nz > 0.0:
            wz = nz * 0.54 * corner_taper + cupid * nz + smile_lift
        else:
            wz = nz * 0.68 * corner_taper + smile_lift

        crease = 0.11 * math.exp(-((nz / 0.17) ** 2)) * (1.0 - 0.28 * nx * nx) if ny < 0 else 0.0
        wy = ny * 0.66 + wrap_y + crease

        v.co = center + Vector((wx, wy, wz))

    obj = create_mesh_object("part_4_coral", bm, col)
    set_smooth_shading(obj)
    return obj


# ---------------------------------------------------------------------------
# 4. BOB HAIR, LOOP, GLASSES, IRISES, LASHES, BROWS, SHOES (SLOT 1 - BLACK)
# ---------------------------------------------------------------------------

def build_bob_hair_black(col: bpy.types.Collection) -> bpy.types.Object:
    """
    Build a unified, silky-smooth chin-length bob hair shell (Z = 42.4..65.0 mm)
    with off-center parting, rounded crown dome, full 3D back dome, and smooth
    inward-curled chin lobes framing an open chin/neck/collar area.
    """
    bm_cap = bmesh.new()
    bmesh.ops.create_icosphere(bm_cap, subdivisions=5, radius=1.0)
    for v in bm_cap.verts:
        px, py, pz = v.co.x, v.co.y, v.co.z
        # Slightly fuller superellipsoid crown silhouette (less pointy top)
        pz_s = math.copysign(abs(pz) ** 0.86, pz)
        z = 53.70 + pz_s * 11.30  # spans Z = 42.40 .. 65.00 mm

        t_down = smoothstep(64.8, 45.8, z)
        t_curl_in = smoothstep(45.8, 42.4, z)

        half_w = 8.95 + 2.55 * t_down - 2.15 * t_curl_in
        y_back = 8.05 + 2.25 * t_down - 1.55 * t_curl_in

        wx = px * half_w
        wy = py * y_back + 0.55

        # Gentle off-center crown part indentation at X = -0.55 mm
        if z > 58.8 and wy < 2.8:
            part_dip = 0.38 * math.exp(-(((wx + 0.55) / 0.90) ** 2)) * smoothstep(58.8, 64.2, z)
            z -= part_dip

        # Very subtle silky strand flow sheen on front/top crown only (keep back dome silky smooth)
        r_xy = math.hypot(wx, wy)
        if r_xy > 4.0 and wy < 2.0:
            ang_xy = math.atan2(wx, wy)
            front_fade = smoothstep(2.0, -2.5, wy)
            strand = 0.025 * front_fade * math.sin(ang_xy * 26.0) * smoothstep(64.5, 58.0, z) * smoothstep(42.5, 45.0, z)
            wx += strand * (wx / r_xy)
            wy += strand * (wy / r_xy)

        v.co = Vector((wx, wy, z))

    cap_obj = create_mesh_object("hair_base_cap", bm_cap, col)

    # Subtract smooth face + lower chin/neck opening so bob lobes frame sides of chin cleanly
    # without pinching across the front neck!
    n_cz = 30
    n_cseg = 32
    cut_rings = []
    for iz in range(n_cz):
        z = 39.5 + (62.8 - 39.5) * iz / (n_cz - 1)
        if z >= 55.0:
            t_top = smoothstep(55.0, 61.9, z)
            open_hw = 7.20 * (1.0 - 0.88 * (t_top ** 1.35))
            x_shift = -0.55 * (t_top ** 1.2)
            y_back_cut = -1.6 - 2.7 * t_top
        elif z >= 47.0:
            t_mid = smoothstep(55.0, 47.0, z)
            open_hw = 7.20 + 0.20 * math.sin(math.pi * t_mid)
            x_shift = 0.0
            y_back_cut = -1.6 - 0.6 * t_mid
        else:
            # Below Z=47.0, keep center chin/neck opening deep in +Y (+1.2) so hair never bridges across front of neck!
            t_bot = smoothstep(47.0, 42.0, z)
            open_hw = 7.20 - 1.25 * t_bot
            x_shift = 0.0
            y_back_cut = -2.2 + 3.4 * t_bot

        y_front_cut = -14.5
        yc = 0.5 * (y_front_cut + y_back_cut)
        ry = 0.5 * (y_back_cut - y_front_cut)
        ring = []
        for i in range(n_cseg):
            ang = 2.0 * math.pi * i / n_cseg
            ring.append(Vector((x_shift + open_hw * math.cos(ang), yc + ry * math.sin(ang), z)))
        cut_rings.append(ring)

    bm_cut = make_loft_closed(cut_rings, cap_bottom=True, cap_top=True)
    cut_obj = create_mesh_object("hair_face_cutout", bm_cut, col)
    apply_boolean(cap_obj, cut_obj, operation="DIFFERENCE", solver="MANIFOLD")
    bpy.data.objects.remove(cut_obj, do_unlink=True)

    # Voxel remesh + extra smooth pass to keep back hair dome silky-smooth without dimpling!
    remesh = cap_obj.modifiers.new(name="HairVoxel", type="REMESH")
    remesh.mode = "VOXEL"
    remesh.voxel_size = 0.19
    remesh.use_smooth_shade = True
    bpy.context.view_layer.objects.active = cap_obj
    bpy.ops.object.select_all(action="DESELECT")
    cap_obj.select_set(True)
    bpy.ops.object.modifier_apply(modifier=remesh.name)

    smooth_mod = cap_obj.modifiers.new(name="HairSmooth", type="SMOOTH")
    smooth_mod.factor = 0.55
    smooth_mod.iterations = 8
    bpy.ops.object.modifier_apply(modifier=smooth_mod.name)

    # Normalize hair crown peak strictly to Z_max = 65.00 mm
    max_z = max(v.co.z for v in cap_obj.data.vertices)
    if abs(max_z - 65.0) > 0.05:
        dz = 65.0 - max_z
        for v in cap_obj.data.vertices:
            if v.co.z > 42.5:
                t = (v.co.z - 42.5) / (max_z - 42.5)
                v.co.z += dz * t
        cap_obj.data.update()

    set_smooth_shading(cap_obj)
    return cap_obj


def build_keychain_loop_black(col: bpy.types.Collection, hair_obj: bpy.types.Object) -> bpy.types.Object:
    """
    Build integrated upper-back keychain loop in Y-Z plane (hole axis along X):
      - Inner hole diameter: 4.30 mm (>= 4.0 mm)
      - Ring cross-section thickness: 2.84 mm (>= 2.6 mm)
      - Anchored >= 4.2 mm deep into the back of the hair dome
      - Completely hidden behind hair crown from straight-on -Y front view!
    """
    hair_back_y = max(
        (v.co.y for v in hair_obj.data.vertices if abs(v.co.x) < 1.8 and 55.0 <= v.co.z <= 60.5),
        default=9.8,
    )
    r_in = 2.15
    tube_rx = 1.45
    tube_r = 1.42
    r_major = r_in + tube_r

    loop_y = hair_back_y + 0.35 + r_in
    loop_z = 57.5

    n_major = 40
    n_minor = 20
    rings = []
    for i in range(n_major):
        phi = 2.0 * math.pi * i / n_major
        cy = loop_y + r_major * math.cos(phi)
        cz = loop_z + r_major * math.sin(phi)
        rad_dir = Vector((0.0, math.cos(phi), math.sin(phi)))
        x_dir = Vector((1.0, 0.0, 0.0))
        ring = []
        for j in range(n_minor):
            theta = 2.0 * math.pi * j / n_minor
            p = Vector((0.0, cy, cz)) + x_dir * (tube_rx * math.cos(theta)) + rad_dir * (tube_r * math.sin(theta))
            ring.append(p)
        rings.append(ring)

    bm_loop = bmesh.new()
    bm_rings = [[bm_loop.verts.new(p) for p in r] for r in rings]
    for i in range(n_major):
        r0 = bm_rings[i]
        r1 = bm_rings[(i + 1) % n_major]
        for j in range(n_minor):
            k = (j + 1) % n_minor
            bm_loop.faces.new((r0[j], r0[k], r1[k], r1[j]))
    bmesh.ops.recalc_face_normals(bm_loop, faces=bm_loop.faces[:])
    loop_obj = create_mesh_object("black_keychain_loop", bm_loop, col)

    # Solid root anchor embedded >= 4.2 mm deep inside hair (stopping cleanly before hole)
    anchor_y_back = hair_back_y + 0.15
    anchor_y_front = hair_back_y - 4.30
    anchor_rings = []
    for y_pos, rx_a, rz_a in [
        (anchor_y_front, 1.85, 3.60),
        (0.5 * (anchor_y_front + anchor_y_back), 1.72, 3.80),
        (anchor_y_back, 1.50, 3.65),
    ]:
        ring = []
        for s in range(20):
            ang = 2.0 * math.pi * s / 20
            ring.append(Vector((rx_a * math.cos(ang), y_pos, loop_z + rz_a * math.sin(ang))))
        anchor_rings.append(ring)
    bm_anchor = make_loft_closed(anchor_rings, cap_bottom=True, cap_top=True)
    anchor_obj = create_mesh_object("black_loop_anchor", bm_anchor, col)

    apply_boolean(loop_obj, anchor_obj, operation="UNION", solver="MANIFOLD")
    bpy.data.objects.remove(anchor_obj, do_unlink=True)
    set_smooth_shading(loop_obj)
    return loop_obj


def build_glasses_black(col: bpy.types.Collection) -> List[bpy.types.Object]:
    """
    Build sleek rounded-panto glasses frames matching d71deb70.jpg & c73dd4ae.jpg:
      - Cross-section 1.24 mm x 1.32 mm (>= 1.20 mm spec for 0.4 mm nozzle)
      - Sleek nose bridge anchored into nasal bridge with clear ~1.18 mm rim gap
      - Left/right temple arms cleanly centered into rim corners & embedded in hair
    """
    objs: List[bpy.types.Object] = []
    n_rim = 48
    rx_tube = 0.62   # 1.24 mm cross-section width (>= 1.20 mm)
    ry_tube = 0.66   # 1.32 mm depth in Y (>= 1.20 mm)

    for side, sign in [("L", 1.0), ("R", -1.0)]:
        pts: List[Vector] = []
        radii: List[Tuple[float, float]] = []
        cx = 3.45
        cz = 52.50
        for i in range(n_rim):
            ang = 2.0 * math.pi * i / n_rim
            ca, sa = math.cos(ang), math.sin(ang)
            if sa >= 0.0:
                ca_s = math.copysign(abs(ca) ** 0.78, ca)
                sa_s = (abs(sa) ** 0.84)
                lx = cx + 2.24 * ca_s
                lz = cz + 2.02 * sa_s
            else:
                ca_s = math.copysign(abs(ca) ** 0.90, ca)
                sa_s = -(abs(sa) ** 0.94)
                lx = cx + 2.16 * ca_s
                lz = cz + 2.15 * sa_s

            t_outer = max(0.0, (lx - 1.2) / 4.5)
            ly = -9.10 + 0.78 * (t_outer ** 1.3)
            pts.append(Vector((sign * lx, ly, lz)))
            radii.append((rx_tube, ry_tube))

        bm_rim = make_swept_tube(pts, radii, n_seg=14, closed_loop=True, rect_power=2.2)
        rim_obj = create_mesh_object(f"glasses_rim_{side}", bm_rim, col)
        set_smooth_shading(rim_obj)
        objs.append(rim_obj)

        # Temple arm starts cleanly inside outer-upper rim centerline with sleeker
        # cross-section (1.24 x 1.30 mm >= 1.20 mm) and Bishop-frame sweep (0 self-intersections)
        temple_pts = [
            Vector((sign * 5.52, -8.35, 53.50)),
            Vector((sign * 6.20, -8.05, 53.56)),
            Vector((sign * 6.85, -5.90, 53.56)),
            Vector((sign * 7.30, -3.15, 53.50)),
            Vector((sign * 7.45, -0.50, 53.40)),
        ]
        temple_radii = [
            (0.62, 0.65),
            (0.62, 0.65),
            (0.62, 0.65),
            (0.62, 0.64),
            (0.62, 0.64),
        ]
        bm_temple = make_swept_tube(temple_pts, temple_radii, n_seg=14, closed_loop=False, rect_power=2.2)
        temple_obj = create_mesh_object(f"glasses_temple_{side}", bm_temple, col)
        set_smooth_shading(temple_obj)
        objs.append(temple_obj)

    # Nose bridge anchored inside inner rims (X = ±1.30)
    bridge_pts = [
        Vector((-1.30, -9.00, 53.34)),
        Vector((-0.65, -9.00, 53.58)),
        Vector((0.0, -8.92, 53.64)),
        Vector((0.65, -9.00, 53.58)),
        Vector((1.30, -9.00, 53.34)),
    ]
    bridge_radii = [(0.62, 0.66)] * len(bridge_pts)
    bm_bridge = make_swept_tube(bridge_pts, bridge_radii, n_seg=14, closed_loop=False, rect_power=2.2)
    bridge_obj = create_mesh_object("glasses_bridge", bm_bridge, col)
    set_smooth_shading(bridge_obj)
    objs.append(bridge_obj)

    return objs


def build_eyes_and_brows_black(col: bpy.types.Collection) -> List[bpy.types.Object]:
    objs: List[bpy.types.Object] = []
    for side, sign in [("L", 1.0), ("R", -1.0)]:
        rot = Euler((0.0, 0.0, sign * math.radians(-14.0)), "XYZ").to_matrix()

        bm_iris = make_beveled_disc(
            center=Vector((sign * 3.08, -7.73, 52.35)),
            normal=rot @ Vector((0.0, -1.0, 0.0)),
            radius=0.90,
            front_height=0.50,
            back_depth=0.95,
            n_seg=24,
        )
        iris_obj = create_mesh_object(f"black_iris_{side}", bm_iris, col)
        set_smooth_shading(iris_obj)
        objs.append(iris_obj)

        lash_pts = []
        lash_radii = []
        n_l = 12
        for i in range(n_l):
            t = -1.0 + 2.0 * i / (n_l - 1)
            lx = sign * t * 1.82
            lz = 0.76 * (1.0 - 0.54 * t * t) + (0.12 if t > 0.4 else 0.0)
            ly = -0.40 + 0.44 * (t * t)
            local_p = rot @ Vector((lx, ly, lz))
            lash_pts.append(Vector((sign * 3.22, -7.38, 52.45)) + local_p)
            r_thick = 0.34 * (1.0 - 0.30 * (t * t))
            lash_radii.append((r_thick, 0.56))
        bm_lash = make_swept_tube(lash_pts, lash_radii, n_seg=12, closed_loop=False)
        lash_obj = create_mesh_object(f"black_lash_{side}", bm_lash, col)
        set_smooth_shading(lash_obj)
        objs.append(lash_obj)

        brow_pts = []
        brow_radii = []
        n_b = 12
        for i in range(n_b):
            t = -1.0 + 2.0 * i / (n_b - 1)
            bx = sign * t * 1.84
            bz = 0.30 * (1.0 - t * t) - 0.12 * t
            by = -0.25 + 0.48 * (t * t)
            local_p = rot @ Vector((bx, by, bz))
            brow_pts.append(Vector((sign * 3.28, -7.22, 55.45)) + local_p)
            r_b = 0.32 * (1.0 - 0.35 * (t * t))
            brow_radii.append((r_b, 0.60))
        bm_brow = make_swept_tube(brow_pts, brow_radii, n_seg=12, closed_loop=False)
        brow_obj = create_mesh_object(f"black_brow_{side}", bm_brow, col)
        set_smooth_shading(brow_obj)
        objs.append(brow_obj)

    return objs


def build_shoes_black(col: bpy.types.Collection) -> List[bpy.types.Object]:
    """
    Build sleek low-cut rounded-toe ballet flats (Z = 0.000 mm flat soles, low ~2.15 mm
    front/side vamp collar rising cleanly to ~3.15 mm sculpted heel cup) with U-vamp cutout
    exposing the top of the foot instep while keeping ankles >= 4.40 mm everywhere.
    """
    objs: List[bpy.types.Object] = []
    n_seg = 36

    for side, sign in [("L", 1.0), ("R", -1.0)]:
        # (z_front, z_heel, rx, yf, yb)
        shoe_profile = [
            (0.00, 0.00, 2.22, -6.00, 2.58),
            (0.55, 0.55, 2.40, -6.18, 2.74),
            (1.35, 1.40, 2.50, -5.95, 2.86),
            (1.95, 2.35, 2.52, -5.15, 2.95),
            (2.15, 3.15, 2.44, -4.15, 2.92),
        ]
        rings = []
        for z_f, z_h, rx, yf, yb in shoe_profile:
            yc = 0.5 * (yf + yb)
            ry = 0.5 * (yb - yf)
            ring = []
            for i in range(n_seg):
                ang = 2.0 * math.pi * i / n_seg
                ca, sa = math.cos(ang), math.sin(ang)
                # Slightly sleeker almond-rounded toe taper
                width_mod = 1.0 + (0.04 if sa < 0 else -0.05) * abs(sa)
                if sa < -0.5:
                    width_mod *= 1.0 - 0.14 * ((-sa - 0.5) / 0.5)
                z_val = z_f + (z_h - z_f) * smoothstep(0.05, 0.78, sa)
                ring.append(Vector((rx * width_mod * ca, yc + ry * sa, z_val)))
            rings.append(ring)

        bm_shoe = make_loft_closed(rings, cap_bottom=True, cap_top=True)
        splay = Matrix.Rotation(sign * math.radians(3.5), 3, "Z")
        pivot = Vector((sign * 3.05, 0.0, 0.0))
        for v in bm_shoe.verts:
            v.co = (splay @ v.co) + pivot
        shoe_obj = create_mesh_object(f"black_shoe_{side}", bm_shoe, col)

        # Clean low-cut U-vamp cutout showing the top of the foot instep
        vamp_rings = []
        for z, rx_v, yf_v, yb_v in [
            (1.45, 1.42, -3.55, 0.75),
            (2.15, 1.62, -3.75, 1.05),
            (3.60, 1.85, -3.95, 1.28),
        ]:
            yc = 0.5 * (yf_v + yb_v)
            ry = 0.5 * (yb_v - yf_v)
            ring = []
            for i in range(28):
                ang = 2.0 * math.pi * i / 28
                p = Vector((rx_v * math.cos(ang), yc + ry * math.sin(ang), z))
                ring.append((splay @ p) + pivot)
            vamp_rings.append(ring)
        bm_vamp = make_loft_closed(vamp_rings, cap_bottom=True, cap_top=True)
        vamp_obj = create_mesh_object(f"shoe_vamp_cut_{side}", bm_vamp, col)

        apply_boolean(shoe_obj, vamp_obj, operation="DIFFERENCE", solver="MANIFOLD")
        bpy.data.objects.remove(vamp_obj, do_unlink=True)
        set_smooth_shading(shoe_obj)
        objs.append(shoe_obj)

    return objs


# ---------------------------------------------------------------------------
# MATERIALS, STUDIO LIGHTING, CAMERAS & RENDERS
# ---------------------------------------------------------------------------

def create_preview_material(name: str, hex_color: str, roughness: float, subsurface: float = 0.0) -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if bsdf is None:
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")

    h = hex_color.lstrip("#")
    r, g, b = [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]

    def srgb_to_lin(c: float) -> float:
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    bsdf.inputs["Base Color"].default_value = (srgb_to_lin(r), srgb_to_lin(g), srgb_to_lin(b), 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Specular IOR Level"].default_value = 0.45
    bsdf.inputs["Subsurface Weight"].default_value = subsurface
    if subsurface > 0.0:
        bsdf.inputs["Subsurface Scale"].default_value = 0.5
    return mat


def setup_studio_and_render(col_studio: bpy.types.Collection) -> None:
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 1024
    scene.render.resolution_y = 1024
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"

    if scene.world is None:
        scene.world = bpy.data.worlds.new("StudioWorld")
    scene.world.use_nodes = True
    bg = scene.world.node_tree.nodes.get("Background")
    if bg is not None:
        bg.inputs["Color"].default_value = (0.93, 0.94, 0.96, 1.0)
        bg.inputs["Strength"].default_value = 0.85

    bm_floor = bmesh.new()
    bmesh.ops.create_circle(bm_floor, cap_ends=True, radius=120.0, segments=48)
    for v in bm_floor.verts:
        v.co.z = -0.02
    floor_obj = create_mesh_object("studio_floor", bm_floor, col_studio)
    floor_mat = create_preview_material("Mat_StudioFloor", "#EFF2F6", roughness=0.85)
    floor_obj.data.materials.append(floor_mat)

    def add_area_light(name: str, loc: Tuple[float, float, float], target: Tuple[float, float, float], energy: float, size: float, color=(1.0, 1.0, 1.0)):
        ldata = bpy.data.lights.new(name=name, type="AREA")
        ldata.energy = energy
        ldata.size = size
        ldata.color = color
        lobj = bpy.data.objects.new(name=name, object_data=ldata)
        lobj.location = Vector(loc)
        direction = Vector(target) - Vector(loc)
        lobj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
        col_studio.objects.link(lobj)

    add_area_light("KeyLight", (-65.0, -90.0, 85.0), (0.0, 0.0, 34.0), energy=185000.0, size=65.0, color=(1.0, 0.98, 0.95))
    add_area_light("FillLight", (75.0, -70.0, 48.0), (0.0, 0.0, 34.0), energy=90000.0, size=75.0, color=(0.94, 0.97, 1.0))
    add_area_light("RimLight", (25.0, 95.0, 80.0), (0.0, 0.0, 38.0), energy=125000.0, size=55.0, color=(1.0, 1.0, 1.0))

    cam_data = bpy.data.cameras.new("StudioCam")
    cam_data.lens = 75.0
    cam_data.clip_start = 0.5
    cam_data.clip_end = 2000.0
    cam_obj = bpy.data.objects.new("StudioCam", cam_data)
    col_studio.objects.link(cam_obj)
    scene.camera = cam_obj

    os.makedirs(RENDER_DIR, exist_ok=True)
    target = Vector((0.0, 0.0, 32.8))
    views = [
        ("front", Vector((0.0, -165.0, 32.8))),
        ("three_quarter", Vector((-105.0, -130.0, 42.0))),
        ("side", Vector((-165.0, 2.0, 33.5))),
        ("back", Vector((0.0, 165.0, 36.0))),
    ]
    for view_name, cam_pos in views:
        cam_obj.location = cam_pos
        cam_obj.rotation_euler = (target - cam_pos).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = os.path.join(RENDER_DIR, f"{view_name}.png")
        bpy.ops.render.render(write_still=True)


# ---------------------------------------------------------------------------
# MAIN BUILD PIPELINE
# ---------------------------------------------------------------------------

def clear_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


def export_stl(obj: bpy.types.Object, filepath: str) -> None:
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.wm.stl_export(
        filepath=filepath,
        export_selected_objects=True,
        use_scene_unit=False,
        global_scale=1.0,
        ascii_format=False,
    )


def main() -> int:
    clear_scene()
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 0.001
    scene.unit_settings.length_unit = "MILLIMETERS"

    col_black = ensure_collection("01_Black")
    col_skin = ensure_collection("02_Skin")
    col_cream = ensure_collection("03_CreamWhite")
    col_coral = ensure_collection("04_CoralPeach")
    col_studio = ensure_collection("Studio")

    # 1. Build intra-color unioned raw parts
    print("[build_keychain] Building Slot 1 (Black)...")
    hair_obj = build_bob_hair_black(col_black)
    loop_obj = build_keychain_loop_black(col_black, hair_obj)
    black_parts = (
        [hair_obj, loop_obj]
        + build_glasses_black(col_black)
        + build_eyes_and_brows_black(col_black)
        + build_shoes_black(col_black)
    )
    part_1_black = union_object_list("part_1_black", black_parts, col_black)

    print("[build_keychain] Building Slot 4 (Coral-Peach)...")
    part_4_coral = build_lips_coral(col_coral)

    print("[build_keychain] Building Slot 3 (Cream-White)...")
    cream_parts = build_shirt_dress_cream(col_cream) + build_sclera_cream(col_cream)
    part_3_cream = union_object_list("part_3_cream", cream_parts, col_cream)

    print("[build_keychain] Building Slot 2 (Skin)...")
    skin_parts = (
        [build_head_skin(col_skin), build_neck_skin(col_skin)]
        + build_ears_skin(col_skin)
        + build_hands_skin(col_skin)
        + build_legs_skin(col_skin)
    )
    part_2_skin = union_object_list("part_2_skin", skin_parts, col_skin)

    # Save raw copies BEFORE inter-color subtractions so:
    # (a) combined single-color STL can union raw overlapping meshes cleanly without coplanar glitches
    # (b) Skin subtraction uses a single unioned cutter (Black U Cream_raw U Coral_raw) so no coplanar boundary is cut twice!
    raw_black = duplicate_object(part_1_black, "tmp_raw_black", col_studio)
    raw_cream = duplicate_object(part_3_cream, "tmp_raw_cream", col_studio)
    raw_coral = duplicate_object(part_4_coral, "tmp_raw_coral", col_studio)
    raw_skin = duplicate_object(part_2_skin, "tmp_raw_skin", col_studio)

    # 2. Strict inter-color Boolean priority partitioning: Black > Coral-Peach > Cream-White > Skin
    print("[build_keychain] Running MANIFOLD priority Boolean subtractions...")
    apply_boolean(part_3_cream, part_1_black, operation="DIFFERENCE", solver="MANIFOLD")
    apply_boolean(part_3_cream, part_4_coral, operation="DIFFERENCE", solver="MANIFOLD")
    apply_boolean(part_4_coral, part_1_black, operation="DIFFERENCE", solver="MANIFOLD")

    skin_cutter = union_object_list(
        "tmp_skin_cutter",
        [
            duplicate_object(part_1_black, "tmp_sc_1", col_studio),
            duplicate_object(raw_cream, "tmp_sc_3", col_studio),
            duplicate_object(raw_coral, "tmp_sc_4", col_studio),
        ],
        col_studio,
    )
    apply_boolean(part_2_skin, skin_cutter, operation="DIFFERENCE", solver="MANIFOLD")
    bpy.data.objects.remove(skin_cutter, do_unlink=True)

    ordered_parts = [
        (part_1_black, *FILAMENTS["black"], 0.35, 0.0),
        (part_2_skin, *FILAMENTS["skin"], 0.45, 0.15),
        (part_3_cream, *FILAMENTS["cream"], 0.50, 0.05),
        (part_4_coral, *FILAMENTS["coral"], 0.38, 0.10),
    ]

    # 3. Clean, triangulate, prune micro-islands, ensure Z_min = 0.000 mm
    global_z_min = min(v.co.z for obj, *_ in ordered_parts for v in obj.data.vertices)
    for obj, slot_name, color_hex, extruder_idx, rough, sss in ordered_parts:
        if abs(global_z_min) > 1e-6:
            for v in obj.data.vertices:
                v.co.z -= global_z_min
            obj.data.update()
        for v in obj.data.vertices:
            if abs(v.co.z) < 0.02:
                v.co.z = 0.0
        obj.data.update()
        clean_and_prune_mesh(obj, min_island_volume=0.2)
        set_smooth_shading(obj)

        mat = create_preview_material(f"Mat_{slot_name}", color_hex, roughness=rough, subsurface=sss)
        obj.data.materials.clear()
        obj.data.materials.append(mat)

    # 4. Export 4 per-color STLs + combined single-manifold STL
    print("[build_keychain] Exporting STL files...")
    for obj, slot_name, *_ in ordered_parts:
        export_stl(obj, os.path.join(STL_DIR, f"{slot_name}.stl"))

    # Combined single-color manifold STL from raw overlapping parts
    combined_obj = union_object_list("tmp_combined", [raw_black, raw_skin, raw_cream, raw_coral], col_studio)
    if abs(global_z_min) > 1e-6:
        for v in combined_obj.data.vertices:
            v.co.z -= global_z_min
        combined_obj.data.update()
    for v in combined_obj.data.vertices:
        if abs(v.co.z) < 0.02:
            v.co.z = 0.0
    combined_obj.data.update()
    clean_and_prune_mesh(combined_obj, min_island_volume=0.2)
    export_stl(combined_obj, os.path.join(STL_DIR, "chibi_keychain_combined.stl"))
    bpy.data.objects.remove(combined_obj, do_unlink=True)

    # 5. Export Bambu Studio 4-slot AMS .3mf
    print("[build_keychain] Packaging Bambu Studio AMS .3mf...")
    threemf_parts = []
    for obj, slot_name, color_hex, extruder_idx, *_ in ordered_parts:
        verts, tris = export_bambu_3mf.extract_blender_object_mesh(obj)
        threemf_parts.append((slot_name, verts, tris, color_hex, extruder_idx))
    export_bambu_3mf.package_bambu_3mf(threemf_parts, THREEMF_PATH, model_name="chibi_keychain")

    # 6. Studio lighting & 4-angle EEVEE renders
    print("[build_keychain] Rendering 4-angle EEVEE verification views...")
    setup_studio_and_render(col_studio)

    # 7. Save .blend
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
    print(f"[build_keychain] Done! Saved {BLEND_PATH} and {THREEMF_PATH}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
