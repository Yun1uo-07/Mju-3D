"""
3D architectural geometry builders (v2) from 2D metric Shapely polygons (E, N in meters)
to glTF Y-up triangles (X=E, Y=Up, Z=-N) WITH world-space UV coordinates.

v2 realism upgrades:
  - True meter-scale UV mapping on every face (plus story-aligned UVs on exterior facades)
  - Architectural exterior building generator (plinth + facade + cornice + parapet + penthouse)
  - Multi-cluster organic trees & campus street lamps
  - Interior skirting baseboards, ajar wooden door leaves, stair handrails,
    corridor ceiling LED fixtures, and automatic classroom/library/auditorium furniture
"""

from __future__ import annotations

import math
from typing import List, Optional, Sequence, Tuple

import numpy as np
import shapely
from shapely.geometry import (
    GeometryCollection,
    LineString,
    MultiLineString,
    MultiPolygon,
    Point,
    Polygon,
)
from shapely.geometry.polygon import orient


def iter_polygons(geom) -> List[Polygon]:
    if geom is None or geom.is_empty:
        return []
    if isinstance(geom, Polygon):
        return [geom] if geom.area > 1e-4 else []
    if isinstance(geom, (MultiPolygon, GeometryCollection)):
        out: List[Polygon] = []
        for g in geom.geoms:
            out.extend(iter_polygons(g))
        return out
    return []


def iter_linestrings(geom) -> List[LineString]:
    if geom is None or geom.is_empty:
        return []
    if isinstance(geom, LineString):
        return [geom] if geom.length > 1e-4 else []
    if isinstance(geom, (MultiLineString, GeometryCollection)):
        out: List[LineString] = []
        for g in geom.geoms:
            out.extend(iter_linestrings(g))
        return out
    return []


def triangulate_polygon_2d(
    poly: Polygon,
) -> List[Tuple[Tuple[float, float], Tuple[float, float], Tuple[float, float]]]:
    """Triangulate any Shapely Polygon (including holes) into 2D CCW triangles in (E, N)."""
    if poly is None or poly.is_empty or poly.area < 1e-4:
        return []
    clean = poly if poly.is_valid else poly.buffer(0)
    tris: List[Tuple[Tuple[float, float], Tuple[float, float], Tuple[float, float]]] = []
    for p in iter_polygons(clean):
        if p.area < 1e-4:
            continue
        ps = p.simplify(0.02, preserve_topology=True)
        if ps.is_empty or not ps.is_valid:
            ps = p
        try:
            cdt = shapely.constrained_delaunay_triangles(ps)
        except Exception:
            try:
                cdt = shapely.constrained_delaunay_triangles(ps.buffer(0))
            except Exception:
                continue
        if cdt is None or cdt.is_empty:
            continue
        geoms = cdt.geoms if hasattr(cdt, "geoms") else [cdt]
        for t in geoms:
            if not isinstance(t, Polygon) or t.area < 1e-5:
                continue
            coords = list(t.exterior.coords)
            if len(coords) < 4:
                continue
            a, b, c = coords[0][:2], coords[1][:2], coords[2][:2]
            cross = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
            if abs(cross) < 1e-7:
                continue
            if cross < 0:
                b, c = c, b
            tris.append((a, b, c))
    return tris


def _tri_list_to_arrays(
    tris_2d: Sequence[Tuple[Tuple[float, float], Tuple[float, float], Tuple[float, float]]],
    y_val: float,
    up: bool = True,
    uv_scale: float = 1.0,
) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
    if not tris_2d:
        return (
            np.empty((0, 3), dtype=np.float32),
            np.empty((0, 3), dtype=np.float32),
            np.empty((0, 2), dtype=np.float32),
        )
    n = len(tris_2d)
    pos = np.empty((n * 3, 3), dtype=np.float32)
    nrm = np.zeros((n * 3, 3), dtype=np.float32)
    uv = np.empty((n * 3, 2), dtype=np.float32)
    s = float(uv_scale)
    if up:
        nrm[:, 1] = 1.0
        for i, (a, b, c) in enumerate(tris_2d):
            k = i * 3
            pos[k] = (a[0], y_val, -a[1])
            pos[k + 1] = (b[0], y_val, -b[1])
            pos[k + 2] = (c[0], y_val, -c[1])
            uv[k] = (a[0] * s, a[1] * s)
            uv[k + 1] = (b[0] * s, b[1] * s)
            uv[k + 2] = (c[0] * s, c[1] * s)
    else:
        nrm[:, 1] = -1.0
        for i, (a, b, c) in enumerate(tris_2d):
            k = i * 3
            pos[k] = (a[0], y_val, -a[1])
            pos[k + 1] = (c[0], y_val, -c[1])
            pos[k + 2] = (b[0], y_val, -b[1])
            uv[k] = (a[0] * s, a[1] * s)
            uv[k + 1] = (c[0] * s, c[1] * s)
            uv[k + 2] = (b[0] * s, b[1] * s)
    return pos, nrm, uv


def add_flat_polygon(
    mesh_builder,
    material: str,
    geom,
    y_val: float,
    up: bool = True,
    uv_scale: float = 1.0,
) -> None:
    all_tris: List[Tuple[Tuple[float, float], Tuple[float, float], Tuple[float, float]]] = []
    for p in iter_polygons(geom):
        all_tris.extend(triangulate_polygon_2d(p))
    if not all_tris:
        return
    pos, nrm, uv = _tri_list_to_arrays(all_tris, y_val, up=up, uv_scale=uv_scale)
    mesh_builder.add_triangles(material, pos, nrm, uv)


def add_extruded_polygon(
    mesh_builder,
    geom,
    y0: float,
    y1: float,
    wall_mat: str,
    top_mat: Optional[str] = None,
    bottom_mat: Optional[str] = None,
    include_top: bool = True,
    include_bottom: bool = False,
    wall_uv_u_scale: float = 1.0,
    wall_uv_v_scale: float = 1.0,
    top_uv_scale: float = 1.0,
) -> None:
    """
    Extrude 2D polygon(s) vertically from y0 to y1 with crisp normals and exact UVs.
    Set wall_uv_u_scale = 1/bay_width and wall_uv_v_scale = floors/(y1-y0) for
    story-aligned architectural facade textures!
    """
    if y1 <= y0 + 1e-4:
        return
    t_mat = top_mat or wall_mat
    b_mat = bottom_mat or wall_mat
    v_top = (y1 - y0) * wall_uv_v_scale

    wall_pos: List[Tuple[float, float, float]] = []
    wall_nrm: List[Tuple[float, float, float]] = []
    wall_uv: List[Tuple[float, float]] = []
    all_tris: List[Tuple[Tuple[float, float], Tuple[float, float], Tuple[float, float]]] = []

    for raw_p in iter_polygons(geom):
        p = orient(raw_p, sign=1.0)
        if include_top or include_bottom:
            all_tris.extend(triangulate_polygon_2d(p))

        rings = [p.exterior] + list(p.interiors)
        for ring in rings:
            coords = list(ring.coords)
            u_acc = 0.0
            for i in range(len(coords) - 1):
                ax, ay = coords[i][0], coords[i][1]
                bx, by = coords[i + 1][0], coords[i + 1][1]
                dx, dy = bx - ax, by - ay
                seg_len = math.hypot(dx, dy)
                if seg_len < 1e-4:
                    continue
                nx = dy / seg_len
                nz = dx / seg_len

                p00 = (ax, y0, -ay)
                p10 = (bx, y0, -by)
                p11 = (bx, y1, -by)
                p01 = (ax, y1, -ay)
                n_vec = (nx, 0.0, nz)

                u0 = u_acc * wall_uv_u_scale
                u_acc += seg_len
                u1 = u_acc * wall_uv_u_scale

                wall_pos.extend([p00, p10, p11, p00, p11, p01])
                wall_nrm.extend([n_vec] * 6)
                wall_uv.extend(
                    [
                        (u0, 0.0),
                        (u1, 0.0),
                        (u1, v_top),
                        (u0, 0.0),
                        (u1, v_top),
                        (u0, v_top),
                    ]
                )

    if wall_pos:
        mesh_builder.add_triangles(
            wall_mat,
            np.asarray(wall_pos, dtype=np.float32),
            np.asarray(wall_nrm, dtype=np.float32),
            np.asarray(wall_uv, dtype=np.float32),
        )
    if all_tris and include_top:
        pos, nrm, uv = _tri_list_to_arrays(all_tris, y1, up=True, uv_scale=top_uv_scale)
        mesh_builder.add_triangles(t_mat, pos, nrm, uv)
    if all_tris and include_bottom:
        pos, nrm, uv = _tri_list_to_arrays(all_tris, y0, up=False, uv_scale=top_uv_scale)
        mesh_builder.add_triangles(b_mat, pos, nrm, uv)


def add_box(
    mesh_builder,
    material: str,
    p0: Tuple[float, float],
    p1: Tuple[float, float],
    thickness: float,
    y0: float,
    y1: float,
    uv_scale: float = 1.0,
) -> None:
    """Solid rectangular prism aligned along 2D segment p0->p1 with meter-scale UVs."""
    ax, ay = p0
    bx, by = p1
    dx, dy = bx - ax, by - ay
    seg_len = math.hypot(dx, dy)
    if seg_len < 1e-3 or y1 <= y0 + 1e-4:
        return
    ux, uy = dx / seg_len, dy / seg_len
    rx, ry = uy * (thickness * 0.5), -ux * (thickness * 0.5)
    c0 = (ax + rx, ay + ry)
    c1 = (bx + rx, by + ry)
    c2 = (bx - rx, by - ry)
    c3 = (ax - rx, ay - ry)

    poly = Polygon([c0, c1, c2, c3, c0])
    add_extruded_polygon(
        mesh_builder,
        poly,
        y0,
        y1,
        wall_mat=material,
        top_mat=material,
        bottom_mat=material,
        include_top=True,
        include_bottom=True,
        wall_uv_u_scale=uv_scale,
        wall_uv_v_scale=uv_scale,
        top_uv_scale=uv_scale,
    )


def add_pitched_hip_roof(
    mesh_builder,
    geom,
    y_eave: float,
    roof_mat: str,
    eave_mat: str,
    overhang: float = 0.55,
    slope: float = 0.36,
    max_rise: float = 4.2,
    uv_scale: float = 0.38,
) -> None:
    """
    Generate a true 3D pitched hipped roof (四坡瓦屋顶) with cantilevered eaves
    for arbitrary polygons (including curved wings, L/U/H plans, and courtyards).

    Method:
      1. Expand footprint outward by `overhang` for crisp overhanging eaves + fascia trim.
      2. Build nested inward-offset strips S_k = P_k - P_{k+1} down to the medial ridge.
      3. Lift every vertex (x, y) smoothly by distance-to-eave-boundary:
           z(x, y) = y_eave + min(max_rise, slope * dist((x, y), boundary(P_eave)))
         Guarantees 100% watertight seams, crisp 45-degree corner hip ridges,
         and accurate per-facet sloped normals for dramatic sunlight shading!
    """
    pos_out: List[Tuple[float, float, float]] = []
    nrm_out: List[Tuple[float, float, float]] = []
    uv_out: List[Tuple[float, float]] = []

    for raw_p in iter_polygons(geom):
        base = raw_p.simplify(0.22, preserve_topology=True)
        if base.is_empty or not isinstance(base, Polygon) or base.area < 6.0:
            base = raw_p
        if base.area < 4.0:
            continue

        eave_geom = base.buffer(overhang, join_style=2, mitre_limit=2.5).simplify(0.20, preserve_topology=True)
        for p_eave in iter_polygons(eave_geom):
            if p_eave.area < 4.0:
                continue
            # White/stone fascia & cantilevered eave soffit slab
            add_extruded_polygon(
                mesh_builder,
                p_eave,
                y_eave - 0.26,
                y_eave,
                wall_mat=eave_mat,
                top_mat=eave_mat,
                bottom_mat=eave_mat,
                include_top=False,
                include_bottom=True,
                wall_uv_u_scale=0.5,
                wall_uv_v_scale=0.5,
            )

            eave_boundary = p_eave.boundary
            # Estimate effective half-width from area/perimeter (~inradius)
            perim = max(p_eave.length, 1.0)
            est_inradius = max(1.8, min(max_rise / max(slope, 0.15), (2.2 * p_eave.area) / perim))
            max_inset = min(max_rise / max(slope, 0.15), est_inradius * 1.15)
            # 3 progressive inset levels capture narrow wings, wide wings, and main ridge cleanly
            insets = [0.0, max_inset * 0.36, max_inset * 0.72, max_inset * 0.96]

            rings_geom = [p_eave]
            for d in insets[1:]:
                g_in = p_eave.buffer(-d, join_style=2, mitre_limit=2.5)
                if g_in is not None and not g_in.is_empty and g_in.area > 0.35:
                    rings_geom.append(g_in.simplify(0.20, preserve_topology=True))
                else:
                    break

            strips = []
            for k in range(len(rings_geom) - 1):
                diff = rings_geom[k].difference(rings_geom[k + 1])
                if diff is not None and not diff.is_empty:
                    strips.append(diff)
            strips.append(rings_geom[-1])

            height_cache: dict = {}

            def roof_y(pt: Tuple[float, float]) -> float:
                key = (round(pt[0], 3), round(pt[1], 3))
                val = height_cache.get(key)
                if val is None:
                    d_b = eave_boundary.distance(Point(pt[0], pt[1]))
                    val = y_eave + min(max_rise, slope * d_b)
                    height_cache[key] = val
                return val

            for strip in strips:
                for sp in iter_polygons(strip):
                    for a, b, c in triangulate_polygon_2d(sp):
                        ya, yb, yc = roof_y(a), roof_y(b), roof_y(c)
                        pa = (a[0], ya, -a[1])
                        pb = (b[0], yb, -b[1])
                        pc = (c[0], yc, -c[1])
                        e1 = (pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2])
                        e2 = (pc[0] - pa[0], pc[1] - pa[1], pc[2] - pa[2])
                        nx = e1[1] * e2[2] - e1[2] * e2[1]
                        ny = e1[2] * e2[0] - e1[0] * e2[2]
                        nz = e1[0] * e2[1] - e1[1] * e2[0]
                        ln = math.sqrt(nx * nx + ny * ny + nz * nz)
                        if ln < 1e-6:
                            continue
                        nv = (nx / ln, ny / ln, nz / ln)
                        if nv[1] < 0:
                            pb, pc = pc, pb
                            b, c = c, b
                            nv = (-nv[0], -nv[1], -nv[2])
                        pos_out.extend([pa, pb, pc])
                        nrm_out.extend([nv, nv, nv])
                        uv_out.extend(
                            [
                                (a[0] * uv_scale, a[1] * uv_scale),
                                (b[0] * uv_scale, b[1] * uv_scale),
                                (c[0] * uv_scale, c[1] * uv_scale),
                            ]
                        )

    if pos_out:
        mesh_builder.add_triangles(
            roof_mat,
            np.asarray(pos_out, dtype=np.float32),
            np.asarray(nrm_out, dtype=np.float32),
            np.asarray(uv_out, dtype=np.float32),
        )


def add_architectural_building(
    mesh_builder,
    geom,
    y0: float,
    y1: float,
    floors: int,
    wall_mat: str,
    trim_mat: str,
    roof_mat: str,
    bay_width: float = 3.2,
    roof_type: str = "flat",
    eave_mat: Optional[str] = None,
    add_parapet: bool = True,
    add_penthouse: bool = True,
) -> None:
    """
    Build a detailed architectural exterior building block:
      - Stone plinth (0.55m)
      - Story-aligned UV facade (1 UV_V = 1 exact floor, 1 UV_U = 1 window bay)
      - Either true 3D pitched hipped roof (terracotta / sky-blue / charcoal tile)
        OR modern flat roof with parapet wall + rooftop mechanical penthouse.
    """
    h = y1 - y0
    if h < 0.4:
        return

    plinth_h = min(0.55, h * 0.16) if y0 < 0.2 else 0.0
    body_y0 = y0 + plinth_h
    body_h = y1 - body_y0
    n_floors = max(1, int(round(floors))) if body_h >= 2.6 else 1

    if plinth_h > 0.05:
        add_extruded_polygon(
            mesh_builder,
            geom,
            y0,
            body_y0,
            wall_mat="podium_stone",
            top_mat="podium_stone",
            include_top=False,
            wall_uv_u_scale=0.5,
            wall_uv_v_scale=0.5,
        )

    is_pitched = roof_type.startswith("hip_") and h >= 2.5
    # Main story-tiled facade body (UV_U = bays, UV_V = exact floor count)
    add_extruded_polygon(
        mesh_builder,
        geom,
        body_y0,
        y1,
        wall_mat=wall_mat,
        top_mat=roof_mat,
        include_top=(not is_pitched),
        wall_uv_u_scale=1.0 / max(bay_width, 1.5),
        wall_uv_v_scale=float(n_floors) / max(body_h, 0.5),
        top_uv_scale=0.25,
    )

    if is_pitched:
        add_pitched_hip_roof(
            mesh_builder,
            geom,
            y_eave=y1,
            roof_mat=roof_type,
            eave_mat=eave_mat or trim_mat,
            overhang=0.55 if h >= 6.0 else 0.35,
            slope=0.36,
            max_rise=4.4 if h >= 10.0 else 2.6,
        )
        return

    if not add_parapet or h < 3.5:
        return

    # Roof cornice band + parapet wall around outer perimeter
    for p in iter_polygons(geom):
        sp = orient(p.simplify(0.18, preserve_topology=True), sign=1.0)
        if not isinstance(sp, Polygon) or sp.is_empty:
            continue
        coords = list(sp.exterior.coords)
        parapet_h = 0.72 if h >= 8.0 else 0.45
        for i in range(len(coords) - 1):
            p0 = coords[i][:2]
            p1 = coords[i + 1][:2]
            if math.hypot(p1[0] - p0[0], p1[1] - p0[1]) < 0.35:
                continue
            add_box(mesh_builder, trim_mat, p0, p1, 0.32, y1 - 0.12, y1 + parapet_h, uv_scale=0.5)

        # Rooftop mechanical/stair penthouse for realism on buildings >= 350 m2
        if add_penthouse and sp.area >= 350.0 and h >= 7.5:
            inset = sp.buffer(-4.0)
            if not inset.is_empty:
                rp = inset.representative_point()
                pw = min(9.0, max(4.2, math.sqrt(sp.area) * 0.18))
                pd = min(6.0, max(3.2, pw * 0.65))
                mrr = sp.minimum_rotated_rectangle
                ang = 0.0
                if isinstance(mrr, Polygon):
                    mc = list(mrr.exterior.coords)
                    if len(mc) >= 3:
                        ang = math.atan2(mc[1][1] - mc[0][1], mc[1][0] - mc[0][0])
                ca, sa = math.cos(ang), math.sin(ang)
                hp0 = (rp.x - ca * pw * 0.5, rp.y - sa * pw * 0.5)
                hp1 = (rp.x + ca * pw * 0.5, rp.y + sa * pw * 0.5)
                add_box(mesh_builder, trim_mat, hp0, hp1, pd, y1, y1 + 2.35, uv_scale=0.4)


def add_wall_segment_with_openings(
    mesh_builder,
    wall_mat: str,
    frame_mat: Optional[str],
    p0: Tuple[float, float],
    p1: Tuple[float, float],
    y0: float,
    y1: float,
    thickness: float,
    openings: Sequence[Tuple[float, float, float, float]],
    baseboard_mat: Optional[str] = None,
    door_leaf_mat: Optional[str] = None,
    door_swing_inward: float = 1.0,
) -> None:
    """
    Build a solid thick wall from p0 to p1, y0..y1, with rectangular openings,
    optional 12cm skirting baseboards, door frames, and open wooden door leaves.
    """
    ax, ay = p0
    bx, by = p1
    dx, dy = bx - ax, by - ay
    L = math.hypot(dx, dy)
    if L < 0.05 or y1 <= y0 + 1e-4:
        return
    ux, uy = dx / L, dy / L
    # Inward normal for CCW ring is (-uy, ux)
    inx, iny = -uy * door_swing_inward, ux * door_swing_inward
    wall_h = y1 - y0

    def pt_at(u: float) -> Tuple[float, float]:
        return (ax + ux * u, ay + uy * u)

    cleaned: List[Tuple[float, float, float, float]] = []
    for u0, u1, sh, hh in sorted(openings, key=lambda t: t[0]):
        cu0 = max(0.05, min(L - 0.05, u0))
        cu1 = max(0.05, min(L - 0.05, u1))
        if cu1 - cu0 < 0.25:
            continue
        csh = max(0.0, min(wall_h - 0.2, sh))
        chh = max(csh + 0.3, min(wall_h, hh))
        if cleaned and cu0 <= cleaned[-1][1] + 0.05:
            prev = cleaned[-1]
            cleaned[-1] = (prev[0], max(prev[1], cu1), min(prev[2], csh), max(prev[3], chh))
        else:
            cleaned.append((cu0, cu1, csh, chh))

    def _add_solid_span(sa: float, sb: float) -> None:
        if sb - sa <= 0.03:
            return
        pa, pb = pt_at(sa), pt_at(sb)
        add_box(mesh_builder, wall_mat, pa, pb, thickness, y0, y1, uv_scale=0.5)
        if baseboard_mat:
            add_box(mesh_builder, baseboard_mat, pa, pb, thickness + 0.025, y0, y0 + 0.13, uv_scale=1.0)

    if not cleaned:
        _add_solid_span(0.0, L)
        return

    cursor = 0.0
    for u0, u1, sh, hh in cleaned:
        _add_solid_span(cursor, u0)
        if sh > 0.03:
            add_box(mesh_builder, wall_mat, pt_at(u0), pt_at(u1), thickness, y0, y0 + sh, uv_scale=0.5)
            if baseboard_mat:
                add_box(mesh_builder, baseboard_mat, pt_at(u0), pt_at(u1), thickness + 0.025, y0, y0 + 0.13)
        if y0 + hh < y1 - 0.03:
            add_box(mesh_builder, wall_mat, pt_at(u0), pt_at(u1), thickness, y0 + hh, y1, uv_scale=0.5)
        if frame_mat and sh < 0.05:
            jamb_w = 0.07
            add_box(mesh_builder, frame_mat, pt_at(u0), pt_at(u0 + jamb_w), thickness + 0.04, y0, y0 + hh)
            add_box(mesh_builder, frame_mat, pt_at(u1 - jamb_w), pt_at(u1), thickness + 0.04, y0, y0 + hh)
            add_box(mesh_builder, frame_mat, pt_at(u0), pt_at(u1), thickness + 0.04, y0 + hh - 0.07, y0 + hh)
            # Swung-open wooden door leaf (~65 degrees inward) so players walk freely through real doors
            if door_leaf_mat and (u1 - u0) <= 1.65:
                leaf_len = min(0.92, (u1 - u0) - 0.16)
                hinge = pt_at(u0 + 0.08)
                ang_open = math.radians(68.0)
                ca, sa = math.cos(ang_open), math.sin(ang_open)
                lx = hinge[0] + (ux * ca + inx * sa) * leaf_len
                ly = hinge[1] + (uy * ca + iny * sa) * leaf_len
                add_box(mesh_builder, door_leaf_mat, hinge, (lx, ly), 0.045, y0 + 0.01, y0 + hh - 0.08)
        cursor = u1

    _add_solid_span(cursor, L)


def add_stepped_stair(
    mesh_builder,
    stair_mat: str,
    handrail_mat: Optional[str],
    poly: Polygon,
    treads_m: Sequence[Tuple[Tuple[float, float], Tuple[float, float]]],
    y0: float,
    y1: float,
) -> Optional[dict]:
    """
    Build solid, physically walkable stepped stairs inside `poly` rising from y0 to y1,
    with optional dark metallic side handrails.
    """
    if poly is None or poly.is_empty or poly.area < 0.6 or y1 <= y0 + 0.2:
        return None

    mrr = poly.minimum_rotated_rectangle
    if not isinstance(mrr, Polygon) or len(list(mrr.exterior.coords)) < 5:
        return None
    mc = list(mrr.exterior.coords)[:4]
    e0 = (mc[1][0] - mc[0][0], mc[1][1] - mc[0][1])
    e1 = (mc[2][0] - mc[1][0], mc[2][1] - mc[1][1])
    l0 = math.hypot(*e0)
    l1 = math.hypot(*e1)
    if min(l0, l1) < 0.45 or max(l0, l1) < 0.8:
        return None

    if treads_m and len(treads_m) >= 2:
        t_vecs = []
        for a, b in treads_m:
            dx, dy = b[0] - a[0], b[1] - a[1]
            ll = math.hypot(dx, dy)
            if ll > 0.2:
                if dx < 0 or (abs(dx) < 1e-6 and dy < 0):
                    dx, dy = -dx, -dy
                t_vecs.append((dx / ll, dy / ll))
        if t_vecs:
            vx = float(np.mean([v[0] for v in t_vecs]))
            vy = float(np.mean([v[1] for v in t_vecs]))
            vn = math.hypot(vx, vy)
            if vn > 1e-3:
                dir_v = (vx / vn, vy / vn)
                dir_u = (-dir_v[1], dir_v[0])
            else:
                dir_u = (e0[0] / l0, e0[1] / l0) if l0 >= l1 else (e1[0] / l1, e1[1] / l1)
                dir_v = (-dir_u[1], dir_u[0])
        else:
            dir_u = (e0[0] / l0, e0[1] / l0) if l0 >= l1 else (e1[0] / l1, e1[1] / l1)
            dir_v = (-dir_u[1], dir_u[0])
    else:
        dir_u = (e0[0] / l0, e0[1] / l0) if l0 >= l1 else (e1[0] / l1, e1[1] / l1)
        dir_v = (-dir_u[1], dir_u[0])

    pts = np.asarray(poly.exterior.coords, dtype=np.float64)[:, :2]
    us = pts[:, 0] * dir_u[0] + pts[:, 1] * dir_u[1]
    vs = pts[:, 0] * dir_v[0] + pts[:, 1] * dir_v[1]
    u_min, u_max = float(us.min()), float(us.max())
    v_min, v_max = float(vs.min()), float(vs.max())
    flight_len = u_max - u_min
    flight_wid = v_max - v_min
    if flight_len < 0.7 or flight_wid < 0.45:
        return None

    rise = y1 - y0
    n_steps = max(6, min(20, int(round(rise / 0.18))))
    du = flight_len / n_steps
    dy_step = rise / n_steps
    v_mid = 0.5 * (v_min + v_max)

    for i in range(n_steps):
        su0 = u_min + i * du
        su1 = u_min + (i + 1) * du
        sy_top = y0 + (i + 1) * dy_step
        sy_bot = max(y0, sy_top - max(dy_step * 2.2, 0.35))
        p_start = (dir_u[0] * su0 + dir_v[0] * v_mid, dir_u[1] * su0 + dir_v[1] * v_mid)
        p_end = (dir_u[0] * su1 + dir_v[0] * v_mid, dir_u[1] * su1 + dir_v[1] * v_mid)
        add_box(mesh_builder, stair_mat, p_start, p_end, flight_wid, sy_bot, sy_top, uv_scale=1.0)

    # Side stair handrails (vertical posts + stepped top rail segments)
    if handrail_mat and flight_wid >= 0.85:
        for side_v in (v_min + 0.05, v_max - 0.05):
            # 3 vertical balusters (bottom, mid, top)
            for frac in (0.05, 0.5, 0.95):
                su = u_min + frac * flight_len
                sy = y0 + frac * rise
                pp = (dir_u[0] * su + dir_v[0] * side_v, dir_u[1] * su + dir_v[1] * side_v)
                add_box(
                    mesh_builder,
                    handrail_mat,
                    (pp[0] - dir_u[0] * 0.025, pp[1] - dir_u[1] * 0.025),
                    (pp[0] + dir_u[0] * 0.025, pp[1] + dir_u[1] * 0.025),
                    0.05,
                    sy,
                    sy + 0.92,
                )
            # Sloped handrail beam in 4 clean segments
            segs = 4
            for k in range(segs):
                f0, f1 = k / segs, (k + 1) / segs
                su0, su1 = u_min + f0 * flight_len, u_min + f1 * flight_len
                sy = y0 + 0.5 * (f0 + f1) * rise + 0.90
                q0 = (dir_u[0] * su0 + dir_v[0] * side_v, dir_u[1] * su0 + dir_v[1] * side_v)
                q1 = (dir_u[0] * su1 + dir_v[0] * side_v, dir_u[1] * su1 + dir_v[1] * side_v)
                add_box(mesh_builder, handrail_mat, q0, q1, 0.05, sy, sy + 0.06)

    b_pt = (dir_u[0] * u_min + dir_v[0] * v_mid, dir_u[1] * u_min + dir_v[1] * v_mid)
    t_pt = (dir_u[0] * u_max + dir_v[0] * v_mid, dir_u[1] * u_max + dir_v[1] * v_mid)
    return {
        "bottom": [round(b_pt[0], 2), round(y0, 2), round(-b_pt[1], 2)],
        "top": [round(t_pt[0], 2), round(y1, 2), round(-t_pt[1], 2)],
        "steps": n_steps,
        "width": round(flight_wid, 2),
        "length": round(flight_len, 2),
    }


def _add_octa_cluster(
    pos_out: list,
    nrm_out: list,
    uv_out: list,
    cx: float,
    cy: float,
    cz: float,
    rx: float,
    ry: float,
    rz: float,
    sides: int = 7,
) -> None:
    """Add an organic faceted foliage cluster ellipsoid centered at (cx, cy, cz)."""
    angles = [2.0 * math.pi * i / sides for i in range(sides)]
    y_lo = cy - ry * 0.42
    y_hi = cy + ry * 0.35
    r_lo = 0.88
    r_hi = 0.72
    ring_lo = [(cx + math.cos(a) * rx * r_lo, y_lo, cz + math.sin(a) * rz * r_lo) for a in angles]
    ring_hi = [
        (cx + math.cos(a + 0.28) * rx * r_hi, y_hi, cz + math.sin(a + 0.28) * rz * r_hi)
        for a in angles
    ]
    top = (cx, cy + ry, cz)
    bot = (cx, cy - ry * 0.82, cz)

    def _tri(pa, pb, pc):
        e1 = (pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2])
        e2 = (pc[0] - pa[0], pc[1] - pa[1], pc[2] - pa[2])
        nx = e1[1] * e2[2] - e1[2] * e2[1]
        ny = e1[2] * e2[0] - e1[0] * e2[2]
        nz = e1[0] * e2[1] - e1[1] * e2[0]
        ln = math.sqrt(nx * nx + ny * ny + nz * nz) or 1.0
        nv = (nx / ln, ny / ln, nz / ln)
        pos_out.extend([pa, pb, pc])
        nrm_out.extend([nv, nv, nv])
        uv_out.extend([(0.0, 0.0), (1.0, 0.0), (0.5, 1.0)])

    for i in range(sides):
        j = (i + 1) % sides
        _tri(ring_hi[j], ring_hi[i], top)
        _tri(ring_lo[j], ring_lo[i], ring_hi[i])
        _tri(ring_lo[j], ring_hi[i], ring_hi[j])
        _tri(ring_lo[i], ring_lo[j], bot)


def add_realistic_tree(
    mesh_builder,
    trunk_mat: str,
    canopy_dark_mat: str,
    canopy_light_mat: str,
    x: float,
    n: float,
    y_ground: float = 0.0,
    scale: float = 1.0,
    seed: int = 0,
) -> None:
    """Multi-cluster organic 3D tree with tapered bark trunk + 3 layered foliage crowns."""
    z = -n
    trunk_h = 2.9 * scale
    r_bot = 0.25 * scale
    r_top = 0.13 * scale
    sides = 6
    angles = [2.0 * math.pi * i / sides for i in range(sides)]

    t_pos, t_nrm, t_uv = [], [], []
    for i in range(sides):
        a0, a1 = angles[i], angles[(i + 1) % sides]
        am = 0.5 * (a0 + a1)
        nv = (math.cos(am), 0.0, math.sin(am))
        p00 = (x + math.cos(a1) * r_bot, y_ground, z + math.sin(a1) * r_bot)
        p10 = (x + math.cos(a0) * r_bot, y_ground, z + math.sin(a0) * r_bot)
        p11 = (x + math.cos(a0) * r_top, y_ground + trunk_h, z + math.sin(a0) * r_top)
        p01 = (x + math.cos(a1) * r_top, y_ground + trunk_h, z + math.sin(a1) * r_top)
        t_pos.extend([p00, p10, p11, p00, p11, p01])
        t_nrm.extend([nv] * 6)
        t_uv.extend([(0, 0), (0.4, 0), (0.4, trunk_h), (0, 0), (0.4, trunk_h), (0, trunk_h)])

    mesh_builder.add_triangles(
        trunk_mat,
        np.asarray(t_pos, dtype=np.float32),
        np.asarray(t_nrm, dtype=np.float32),
        np.asarray(t_uv, dtype=np.float32),
    )

    ang0 = (seed * 1.61803) % (2.0 * math.pi)
    c_pos, c_nrm, c_uv = [], [], []
    # Main upper crown
    _add_octa_cluster(c_pos, c_nrm, c_uv, x, y_ground + trunk_h + 1.45 * scale, z, 2.2 * scale, 1.85 * scale, 2.1 * scale)
    # Side lower cluster 1
    _add_octa_cluster(
        c_pos, c_nrm, c_uv,
        x + math.cos(ang0) * 1.15 * scale,
        y_ground + trunk_h + 0.55 * scale,
        z + math.sin(ang0) * 1.15 * scale,
        1.65 * scale, 1.35 * scale, 1.65 * scale,
    )
    # Side lower cluster 2
    _add_octa_cluster(
        c_pos, c_nrm, c_uv,
        x + math.cos(ang0 + 2.3) * 1.05 * scale,
        y_ground + trunk_h + 0.72 * scale,
        z + math.sin(ang0 + 2.3) * 1.05 * scale,
        1.5 * scale, 1.28 * scale, 1.5 * scale,
    )
    canopy_mat = canopy_light_mat if (seed % 2 == 0) else canopy_dark_mat
    mesh_builder.add_triangles(
        canopy_mat,
        np.asarray(c_pos, dtype=np.float32),
        np.asarray(c_nrm, dtype=np.float32),
        np.asarray(c_uv, dtype=np.float32),
    )


def add_street_lamp(
    mesh_builder,
    pole_mat: str,
    glow_mat: str,
    x: float,
    n: float,
    dir_x: float,
    dir_n: float,
    y_ground: float = 0.03,
) -> None:
    """Modern campus LED street lamp with slender dark metal pole + arm + glowing head."""
    # Pole base
    add_box(mesh_builder, pole_mat, (x - 0.08, n), (x + 0.08, n), 0.16, y_ground, y_ground + 0.55)
    # Main slender post (4.6m tall)
    add_box(mesh_builder, pole_mat, (x - 0.05, n), (x + 0.05, n), 0.10, y_ground + 0.55, y_ground + 4.75)
    # Cantilever arm pointing toward road
    arm_end = (x + dir_x * 1.15, n + dir_n * 1.15)
    add_box(mesh_builder, pole_mat, (x, n), arm_end, 0.08, y_ground + 4.62, y_ground + 4.72)
    # Emissive lamp fixture head
    head_a = (x + dir_x * 0.85, n + dir_n * 0.85)
    head_b = (x + dir_x * 1.32, n + dir_n * 1.32)
    add_box(mesh_builder, glow_mat, head_a, head_b, 0.24, y_ground + 4.54, y_ground + 4.63)


def add_room_furniture(
    mesh_builder,
    room_poly: Polygon,
    y_floor: float,
    door_xy: Optional[Tuple[float, float]],
    bldg_kind: str,  # 'classroom', 'library', 'auditorium'
    room_name: str = "",
) -> int:
    """
    Automatically furnish a room safely inside its interior (never blocking the door):
      - classroom: podium + blackboard + rows of student desks & chairs
      - library: tall wooden bookshelves + study tables
      - auditorium: tiered/row theater seating in large halls, tables in smaller rooms
    Returns count of furniture pieces added.
    """
    if room_poly is None or room_poly.is_empty or room_poly.area < 20.0:
        return 0
    safe = room_poly.buffer(-1.15)
    if safe.is_empty or safe.area < 8.0:
        return 0
    # Use largest contiguous safe interior region
    safe_polys = iter_polygons(safe)
    if not safe_polys:
        return 0
    sp = max(safe_polys, key=lambda g: g.area)
    mrr = sp.minimum_rotated_rectangle
    if not isinstance(mrr, Polygon):
        return 0
    mc = list(mrr.exterior.coords)[:4]
    e0 = (mc[1][0] - mc[0][0], mc[1][1] - mc[0][1])
    e1 = (mc[2][0] - mc[1][0], mc[2][1] - mc[1][1])
    l0, l1 = math.hypot(*e0), math.hypot(*e1)
    if min(l0, l1) < 2.2 or max(l0, l1) < 3.0:
        return 0

    # Local basis (du = room long axis, dv = room short axis)
    if l0 >= l1:
        du = (e0[0] / l0, e0[1] / l0)
        dv = (e1[0] / l1, e1[1] / l1)
    else:
        du = (e1[0] / l1, e1[1] / l1)
        dv = (e0[0] / l0, e0[1] / l0)

    c = sp.centroid
    cx, cy = c.x, c.y
    pts = np.asarray(sp.exterior.coords, dtype=np.float64)[:, :2]
    us = (pts[:, 0] - cx) * du[0] + (pts[:, 1] - cy) * du[1]
    vs = (pts[:, 0] - cx) * dv[0] + (pts[:, 1] - cy) * dv[1]
    u_min, u_max = float(us.min()), float(us.max())
    v_min, v_max = float(vs.min()), float(vs.max())

    def to_xy(u: float, v: float) -> Tuple[float, float]:
        return (cx + du[0] * u + dv[0] * v, cy + du[1] * u + dv[1] * v)

    def near_door(pt: Tuple[float, float]) -> bool:
        if door_xy is None:
            return False
        return math.hypot(pt[0] - door_xy[0], pt[1] - door_xy[1]) < 2.1

    count = 0

    if bldg_kind == "classroom" and not any(k in room_name for k in ("厕", "卫", "配电", "水", "机房")):
        # Teacher podium & green blackboard at the u_min end
        podium_c = to_xy(u_min + 0.5, 0.0)
        if sp.contains(Point(podium_c)) and not near_door(podium_c):
            pa = to_xy(u_min + 0.5, -0.95)
            pb = to_xy(u_min + 0.5, 0.95)
            add_box(mesh_builder, "furniture_wood", pa, pb, 0.65, y_floor, y_floor + 0.92)
            # Blackboard mounted slightly behind podium
            ba = to_xy(u_min - 0.55, -1.75)
            bb = to_xy(u_min - 0.55, 1.75)
            # A podium can clear the aperture while the end of the board covers it.
            # Offset the board only if both ends still lie inside the actual room.
            count += 1
            for shift in (0.0, -.88, .88, -1.62, 1.62):
                ba = to_xy(u_min - 0.55, -1.75+shift)
                bb = to_xy(u_min - 0.55, 1.75+shift)
                board = LineString([ba,bb])
                if door_xy is not None and board.distance(Point(door_xy))<1.16:
                    continue
                if room_poly.covers(board):
                    add_box(mesh_builder, "blackboard_green", ba, bb, 0.08, y_floor + 1.05, y_floor + 2.25)
                    count += 1
                    break

        # Rows of student desks (2-seat tables + bench/chairs)
        u_cur = u_min + 2.1
        while u_cur <= u_max - 0.55 and count < 48:
            v_cur = v_min + 0.75
            while v_cur <= v_max - 0.75 and count < 48:
                pt = to_xy(u_cur, v_cur)
                if sp.contains(Point(pt)) and not near_door(pt):
                    # Desk top (1.25m wide x 0.48m deep at y=0.74m)
                    da = to_xy(u_cur, v_cur - 0.60)
                    db = to_xy(u_cur, v_cur + 0.60)
                    add_box(mesh_builder, "furniture_desk", da, db, 0.48, y_floor + 0.70, y_floor + 0.75)
                    # Desk legs/apron
                    add_box(mesh_builder, "furniture_metal", da, db, 0.36, y_floor, y_floor + 0.70)
                    # Chair bench slightly behind desk
                    ca = to_xy(u_cur + 0.44, v_cur - 0.52)
                    cb = to_xy(u_cur + 0.44, v_cur + 0.52)
                    add_box(mesh_builder, "furniture_chair", ca, cb, 0.34, y_floor + 0.42, y_floor + 0.47)
                    count += 1
                v_cur += 1.85
            u_cur += 1.45

    elif bldg_kind == "library":
        # Alternate tall bookshelves & reading tables
        is_reading_hall = sp.area >= 45.0
        u_step = 2.6 if is_reading_hall else 2.2
        u_cur = u_min + 1.0
        row_idx = 0
        while u_cur <= u_max - 0.8 and count < 44:
            v_cur = v_min + 1.1
            while v_cur <= v_max - 1.1 and count < 44:
                pt = to_xy(u_cur, v_cur)
                if sp.contains(Point(pt)) and not near_door(pt):
                    if row_idx % 2 == 0:
                        # Tall bookshelf (1.8m wide x 0.45m deep x 2.05m tall)
                        sa = to_xy(u_cur, v_cur - 0.88)
                        sb = to_xy(u_cur, v_cur + 0.88)
                        add_box(mesh_builder, "furniture_wood", sa, sb, 0.46, y_floor, y_floor + 2.05)
                        # Book rows accent strip
                        add_box(mesh_builder, "books_accent", sa, sb, 0.50, y_floor + 0.45, y_floor + 0.78)
                        add_box(mesh_builder, "books_accent", sa, sb, 0.50, y_floor + 1.15, y_floor + 1.48)
                    else:
                        # Wide study table
                        ta = to_xy(u_cur, v_cur - 0.95)
                        tb = to_xy(u_cur, v_cur + 0.95)
                        add_box(mesh_builder, "furniture_desk", ta, tb, 0.92, y_floor + 0.72, y_floor + 0.78)
                        add_box(mesh_builder, "furniture_metal", ta, tb, 0.72, y_floor, y_floor + 0.72)
                    count += 1
                v_cur += 2.6
            u_cur += u_step
            row_idx += 1

    elif bldg_kind == "auditorium":
        if sp.area >= 120.0:
            # Red velvet theater seating rows in main concert hall
            u_cur = u_min + 2.5
            while u_cur <= u_max - 1.0 and count < 80:
                v_cur = v_min + 1.2
                while v_cur <= v_max - 1.2 and count < 80:
                    pt = to_xy(u_cur, v_cur)
                    if sp.contains(Point(pt)) and not near_door(pt):
                        sa = to_xy(u_cur, v_cur - 0.95)
                        sb = to_xy(u_cur, v_cur + 0.95)
                        add_box(mesh_builder, "theater_seat", sa, sb, 0.52, y_floor + 0.35, y_floor + 0.88)
                        count += 1
                    v_cur += 2.4
                u_cur += 1.35
        else:
            # Prep/work tables in smaller backstage/music rooms
            pa = to_xy(0.0, -0.8)
            pb = to_xy(0.0, 0.8)
            if sp.contains(Point(to_xy(0.0, 0.0))) and not near_door(to_xy(0.0, 0.0)):
                add_box(mesh_builder, "furniture_desk", pa, pb, 0.75, y_floor + 0.72, y_floor + 0.78)
                add_box(mesh_builder, "furniture_metal", pa, pb, 0.55, y_floor, y_floor + 0.72)
                count += 1

    return count


def add_corridor_ceiling_lights(
    mesh_builder,
    light_mat: str,
    corridor_geom,
    y_ceiling: float,
    spacing: float = 7.5,
) -> int:
    """Place recessed glowing LED light panels along open corridors right under the upper slab."""
    if corridor_geom is None or corridor_geom.is_empty:
        return 0
    eroded = corridor_geom.buffer(-0.75)
    if eroded.is_empty:
        return 0
    minx, miny, maxx, maxy = eroded.bounds
    count = 0
    x = minx + spacing * 0.4
    while x <= maxx and count < 120:
        y = miny + spacing * 0.4
        while y <= maxy and count < 120:
            if eroded.contains(Point(x, y)):
                add_box(
                    mesh_builder,
                    light_mat,
                    (x - 0.55, y),
                    (x + 0.55, y),
                    0.28,
                    y_ceiling - 0.05,
                    y_ceiling - 0.005,
                )
                count += 1
            y += spacing
        x += spacing
    return count
