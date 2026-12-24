r"""
MJU 3D Campus -> UE5 / glTF 2.0 (.glb) procedural export pipeline.

Source layers, design references and estimates are described in README.md.
  1. True 3D Pitched Hip Roofs (四坡瓦屋顶 + 挑檐) assigned per real MJU building:
     - Terracotta red hip roofs: 教学楼 1-3#, 新图书馆, 会议中心, 信息大楼, 行政楼(马江苑),
       工科楼 A/B/C, 大成/广成/务成/经成/福万/艺术/三创/福墨/海峡楼, 校门
     - Sky-blue hip roofs: 老图书馆(04012), 新图书馆连廊(04065), 新图书馆附楼(04064)
     - Dark charcoal Neo-Chinese hip roofs: 商学院教学/办公/综合楼, 美术学院(艺术楼二期)
     - Modern flat roofs: 音乐厅, 融侨文体中心, 宿舍区, 食堂, 体育馆, 科创/产教/实验实训楼
     - Indoor buildings (04063, 04001, 04002, 04003) place their pitched red roof inside
       the `B{mid}_Roof` node so "掀开屋顶 / 1F..6F" cutaway keeps working seamlessly!
  2. Complete GIS landscape layers previously missing:
     - 123 hard-paved plazas & walkways (`yzdm.geojson`)
     - 98 sports courts & stadium soccer turf (`gnm.geojson`) with crisp white outlines
     - Wide northeast river & surrounding roads (`envWaterways.geojson`, `envRoads.geojson`)
     - Bank-aligned bridges with approach ramps and balustrades
     - Boulevard & riverside treeline enrichment (~730 organic multi-cluster trees)
  3. Automatic Rigid GIS Alignment (04003 IoU 0.000 -> 0.935) + world-space UVs +
     interior baseboards, ajar wooden doors, stair handrails, LED strips, and furniture.
"""

from __future__ import annotations

import argparse
import json
import math
import os
import time
from typing import Dict, List, Optional, Sequence, Tuple

from shapely.affinity import rotate as shp_rotate
from shapely.affinity import translate as shp_translate
from shapely.geometry import LineString, Point, Polygon, shape, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union
from shapely.prepared import prep

from geom_builder import (
    add_architectural_building,
    add_box,
    add_corridor_ceiling_lights,
    add_extruded_polygon,
    add_flat_polygon,
    add_pitched_hip_roof,
    add_realistic_tree,
    add_room_furniture,
    add_stepped_stair,

    add_wall_segment_with_openings,
    iter_linestrings,
    iter_polygons,
)
from glb_writer import GlbScene
import campus_details as details
import crossings
import west_bank
import waterfront
import dining
import academic
import teaching
import residences
import promenades
import hotel
import landmarks

# Canonical origin matching walk.json & geo.js so 3D meshes align 1:1 with walk graph
ORIGIN_LNG = 119.162312
ORIGIN_LAT = 26.069234
MX = 111320.0 * math.cos(math.radians(ORIGIN_LAT))
MY = 110540.0

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
DEFAULT_DATA_DIR = os.path.abspath(
    os.path.join(SCRIPT_DIR, "data")
)
DEFAULT_OUT_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, "output"))
DEFAULT_STYLE_PATH = os.path.join(SCRIPT_DIR, "campus_style.json")
DEFAULT_INDOOR_IDS = ["04063", *academic.TEACH, "04061"]

ROAD_WIDTHS: Dict[str, float] = {
    "motorway": 9.0,
    "motorway_link": 6.8,
    "tertiary": 7.0,
    "residential": 5.2,
    "service": 3.8,
    "path": 2.4,
    "steps": 2.2,
}

INDOOR_FURNITURE_KIND: Dict[str, str] = {
    "04063": "library",
    "04012": "library",
    "04061": "auditorium",
}

INDOOR_EXT_WALL_MAT: Dict[str, str] = {
    "04063": "ext_wall_library",  # Bright white/light-gray stone colonnade
    **dict.fromkeys(academic.TEACH, "ext_wall_teach"),
    "04061": "ext_wall_concert",  # Modern crisp white-gray concert hall
}


def to_enu(lng: float, lat: float) -> Tuple[float, float]:
    return ((lng - ORIGIN_LNG) * MX, (lat - ORIGIN_LAT) * MY)


def _transform_coords_rec(coords):
    if isinstance(coords[0], (int, float)):
        return list(to_enu(coords[0], coords[1]))
    return [_transform_coords_rec(c) for c in coords]


def geojson_to_metric_shape(geom_dict: dict):
    if not geom_dict or not geom_dict.get("coordinates"):
        return None
    m_geom = {
        "type": geom_dict["type"],
        "coordinates": _transform_coords_rec(geom_dict["coordinates"]),
    }
    g = shape(m_geom)
    if not g.is_valid:
        g = g.buffer(0)
    return g


def load_style(style_path: str) -> dict:
    if os.path.exists(style_path):
        return json.load(open(style_path, encoding="utf-8"))
    return {"facade_bay_width_m": 3.2, "categories": {}, "mapid_overrides": {}, "category_default_roof": {}}


def resolve_building_appearance(mapid: str, raw_cat: str, style: dict) -> Tuple[str, str]:
    """Return (style_key, roof_type) for a building mapid using campus_style.json."""
    ov = style.get("mapid_overrides", {}).get(mapid)
    cats = style.get("categories", {})
    cat_roof = style.get("category_default_roof", {})
    if ov:
        skey = ov.get("style", raw_cat)
        rtype = ov.get("roof", cat_roof.get(skey, "flat"))
    else:
        skey = raw_cat if raw_cat in cats else "other"
        rtype = cat_roof.get(skey, "flat")
    if skey not in cats:
        skey = "other"
    return skey, rtype


def register_common_materials(scene: GlbScene, style: dict) -> None:
    details.detail_materials(scene)
    promenades.register(scene)
    teaching.register(scene)
    residences.register(scene)
    landmarks.register(scene)
    scene.add_material("lab_recess", (.27,.29,.29,1), roughness=.71)
    scene.add_material("lab_glass", (.085,.174,.221,1), roughness=.24)
    scene.add_material("clock_ochre", (.81, .48, .19, 1), roughness=.86)
    # Landscape, plazas, courts, water, roads, bridges
    scene.add_material("env_ground", (0.72, 0.75, 0.71, 1.0), roughness=0.96)
    scene.add_material("ground_base", (0.79, 0.80, 0.76, 1.0), roughness=0.95)
    scene.add_material("green_lawn", (0.37, 0.58, 0.34, 1.0), roughness=0.92)
    scene.add_material("yzdm_plaza", (0.83, 0.81, 0.77, 1.0), roughness=0.86)
    scene.add_material("water", (0.14, 0.50, 0.70, 1.0), roughness=0.10, metallic=0.12)
    scene.add_material("road_sidewalk", (0.76, 0.75, 0.72, 1.0), roughness=0.88)
    scene.add_material("road_asphalt", (0.32, 0.34, 0.37, 1.0), roughness=0.88)
    scene.add_material("env_road_asphalt", (0.48, 0.50, 0.53, 1.0), roughness=0.90)
    scene.add_material("road_marking", (0.95, 0.95, 0.93, 1.0), roughness=0.70)
    scene.add_material("road_marking_yellow", (.91, .63, .16, 1.0), roughness=.76)
    scene.add_material("parking_pad", (0.50, 0.51, 0.49, 1.0), roughness=0.90)
    scene.add_material("track_red", (0.74, 0.30, 0.23, 1.0), roughness=0.84)
    scene.add_material("court_turf", (0.29, 0.62, 0.35, 1.0), roughness=0.90)
    scene.add_material("court_red", (0.78, 0.38, 0.32, 1.0), roughness=0.80)
    scene.add_material("court_blue", (0.28, 0.58, 0.76, 1.0), roughness=0.78)
    scene.add_material("court_apron", (0.24, 0.41, 0.44, 1.0), roughness=0.84)
    scene.add_material("court_line", (0.96, 0.96, 0.96, 1.0), roughness=0.65)
    scene.add_material("bridge_deck", (0.72, 0.71, 0.68, 1.0), roughness=0.84)
    scene.add_material("bridge_rail", (0.90, 0.89, 0.85, 1.0), roughness=0.74)

    scene.add_material("podium_stone", (0.72, 0.72, 0.70, 1.0), roughness=0.84)
    scene.add_material("tree_trunk", (0.37, 0.26, 0.17, 1.0), roughness=0.94)
    scene.add_material("tree_canopy_dark", (0.17, 0.38, 0.20, 1.0), roughness=0.88)
    scene.add_material("tree_canopy_light", (0.27, 0.49, 0.25, 1.0), roughness=0.86)
    scene.add_material("lamp_pole", (0.22, 0.24, 0.27, 1.0), roughness=0.45, metallic=0.72)
    scene.add_material(
        "lamp_glow",
        (1.0, 0.93, 0.76, 1.0),
        roughness=0.2,
        emissive=(0.95, 0.82, 0.52),
    )

    # Pitched hip-roof clay/tile materials (MJU signature terracotta, sky-blue, neo-Chinese charcoal)
    for rname, rcfg in style.get("roof_materials", {}).items():
        scene.add_material(rname, tuple(rcfg["rgba"]), roughness=float(rcfg.get("roughness", 0.78)))
        scene.add_material(f"{rname}_eave", tuple(rcfg["eave_rgba"]), roughness=0.80)

    # Category exterior building materials (driven by campus_style.json)
    for cat, cfg in style.get("categories", {}).items():
        scene.add_material(f"bldg_{cat}", tuple(cfg["facade_rgba"]), roughness=float(cfg.get("roughness", 0.80)))
        scene.add_material(f"trim_{cat}", tuple(cfg["trim_rgba"]), roughness=0.82)
        scene.add_material(f"roof_{cat}", tuple(cfg["roof_rgba"]), roughness=0.86)

    # Indoor architectural & furniture materials
    scene.add_material("floor_slab", (0.82, 0.82, 0.80, 1.0), roughness=0.78)
    scene.add_material("corridor_tile", (0.89, 0.88, 0.85, 1.0), roughness=0.44)
    scene.add_material("ext_wall", (0.89, 0.86, 0.81, 1.0), roughness=0.78)
    scene.add_material("ext_wall_library", (0.93, 0.92, 0.89, 1.0), roughness=0.72)
    scene.add_material("ext_wall_teach", (0.92, 0.86, 0.73, 1.0), roughness=0.78)
    scene.add_material("ext_wall_concert", (0.91, 0.92, 0.93, 1.0), roughness=0.64)
    scene.add_material("int_wall", (0.94, 0.93, 0.91, 1.0), roughness=0.84)
    scene.add_material("baseboard_dark", (0.34, 0.35, 0.37, 1.0), roughness=0.62)
    scene.add_material("door_frame", (0.32, 0.24, 0.18, 1.0), roughness=0.52, metallic=0.12)
    scene.add_material("door_wood", (0.56, 0.39, 0.25, 1.0), roughness=0.58)
    scene.add_material("stair_step", (0.62, 0.64, 0.67, 1.0), roughness=0.76)
    scene.add_material("handrail_metal", (0.24, 0.27, 0.31, 1.0), roughness=0.35, metallic=0.78)
    scene.add_material(
        "window_glass",
        (0.42, 0.64, 0.80, 0.34),
        roughness=0.08,
        metallic=0.22,
        double_sided=True,
        alpha_mode="BLEND",
    )
    scene.add_material(
        "ceiling_light",
        (0.98, 0.98, 0.95, 1.0),
        roughness=0.25,
        emissive=(0.92, 0.94, 0.88),
    )
    scene.add_material("furniture_wood", (0.58, 0.42, 0.27, 1.0), roughness=0.62)
    scene.add_material("furniture_desk", (0.78, 0.66, 0.48, 1.0), roughness=0.56)
    scene.add_material("furniture_chair", (0.35, 0.45, 0.58, 1.0), roughness=0.68)
    scene.add_material("furniture_metal", (0.28, 0.30, 0.34, 1.0), roughness=0.42, metallic=0.65)
    scene.add_material("blackboard_green", (0.14, 0.28, 0.20, 1.0), roughness=0.82)
    scene.add_material("books_accent", (0.64, 0.32, 0.28, 1.0), roughness=0.85)
    scene.add_material("theater_seat", (0.58, 0.16, 0.18, 1.0), roughness=0.88)


def compute_rigid_alignment(bldg_geom, l1_floor_geom) -> dict:
    if bldg_geom is None or bldg_geom.is_empty or l1_floor_geom is None or l1_floor_geom.is_empty:
        return {"applied": False, "raw_iou": 1.0, "aligned_iou": 1.0, "angle_deg": 0.0, "dx": 0.0, "dy": 0.0, "pivot": [0.0, 0.0]}

    def calc_iou(a, b) -> float:
        inter = a.intersection(b).area
        if inter <= 0.0:
            return 0.0
        uni = a.area + b.area - inter
        return inter / uni if uni > 1e-6 else 0.0

    raw_iou = calc_iou(bldg_geom, l1_floor_geom)
    pivot = (l1_floor_geom.centroid.x, l1_floor_geom.centroid.y)
    if raw_iou >= 0.93:
        return {
            "applied": False,
            "raw_iou": round(raw_iou, 4),
            "aligned_iou": round(raw_iou, 4),
            "angle_deg": 0.0,
            "dx": 0.0,
            "dy": 0.0,
            "pivot": [pivot[0], pivot[1]],
        }

    bc = bldg_geom.centroid
    base_dx = bc.x - pivot[0]
    base_dy = bc.y - pivot[1]

    candidate_angles = list(range(-20, 21, 2))
    for q in (90, 180, 270):
        candidate_angles.extend(range(q - 14, q + 15, 2))

    best_iou = raw_iou
    best_ang = 0.0
    best_dx = 0.0
    best_dy = 0.0

    for ang in candidate_angles:
        rot = shp_rotate(l1_floor_geom, ang, origin=pivot)
        cand = shp_translate(rot, base_dx, base_dy)
        iou = calc_iou(bldg_geom, cand)
        if iou > best_iou:
            best_iou = iou
            best_ang = float(ang)
            best_dx = base_dx
            best_dy = base_dy

    center_ang = best_ang
    for k in range(-8, 9):
        ang = center_ang + k * 0.25
        rot = shp_rotate(l1_floor_geom, ang, origin=pivot)
        cand = shp_translate(rot, best_dx, best_dy)
        iou = calc_iou(bldg_geom, cand)
        if iou > best_iou:
            best_iou = iou
            best_ang = ang

    rot_best = shp_rotate(l1_floor_geom, best_ang, origin=pivot)
    for step in (1.5, 0.5, 0.2):
        improved = True
        while improved:
            improved = False
            for ox, oy in ((step, 0), (-step, 0), (0, step), (0, -step)):
                cand = shp_translate(rot_best, best_dx + ox, best_dy + oy)
                iou = calc_iou(bldg_geom, cand)
                if iou > best_iou + 1e-4:
                    best_iou = iou
                    best_dx += ox
                    best_dy += oy
                    improved = True

    applied = best_iou > raw_iou + 0.015
    return {
        "applied": applied,
        "raw_iou": round(raw_iou, 4),
        "aligned_iou": round(best_iou if applied else raw_iou, 4),
        "angle_deg": round(best_ang if applied else 0.0, 3),
        "dx": round(best_dx if applied else 0.0, 3),
        "dy": round(best_dy if applied else 0.0, 3),
        "pivot": [round(pivot[0], 4), round(pivot[1], 4)],
    }


def apply_rigid_to_geom(geom, align: dict):
    if not align.get("applied") or geom is None or geom.is_empty:
        return geom
    px, py = align["pivot"]
    g = shp_rotate(geom, align["angle_deg"], origin=(px, py))
    return shp_translate(g, align["dx"], align["dy"])


def apply_rigid_to_point(pt: Tuple[float, float], align: dict) -> Tuple[float, float]:
    if not align.get("applied"):
        return pt
    px, py = align["pivot"]
    rad = math.radians(align["angle_deg"])
    ca, sa = math.cos(rad), math.sin(rad)
    rx = pt[0] - px
    ry = pt[1] - py
    return (px + rx * ca - ry * sa + align["dx"], py + rx * sa + ry * ca + align["dy"])


def _classify_gnm_material(props: dict) -> Tuple[str, float]:
    kind = (props.get("kind") or "").lower()
    fill = (props.get("fill") or "").upper()
    t = props.get("t") or ""
    if kind == "court_apron" or fill in ("#497583", "#295958"):
        return ("court_apron", 0.138)
    if kind == "tennis" or fill in ("#8DD3DF", "#1AFAF2", "#636E8F"):
        return ("court_blue", 0.165)
    if kind == "badminton" or fill in ("#EB9C8A", "#D5ABAC") or "红" in t:
        return ("court_red", 0.165)
    return ("court_turf", 0.162)


def align_floors(fl_data, bldg_footprint_geom):
    """Apply one ground-floor registration to every level, including setbacks."""
    raw_floors_by_lv: Dict[int, List[Polygon]] = {}
    for f in fl_data.get("features", []):
        lv = int((f.get("properties") or {}).get("level", 1))
        g = geojson_to_metric_shape(f.get("geometry"))
        if g and not g.is_empty:
            raw_floors_by_lv.setdefault(lv, []).extend(iter_polygons(g))

    ref_lv = 1 if 1 in raw_floors_by_lv else min(raw_floors_by_lv.keys())
    l1_raw_union = unary_union(raw_floors_by_lv[ref_lv]).buffer(0)
    alignment = compute_rigid_alignment(bldg_footprint_geom, l1_raw_union)

    floors_by_lv: Dict[int, List[Polygon]] = {}
    for lv, plist in raw_floors_by_lv.items():
        floors_by_lv[lv] = [p for raw_p in plist for p in iter_polygons(apply_rigid_to_geom(raw_p, alignment))]

    return floors_by_lv, alignment


def training_exterior(scene, data_dir, footprint):
    with open(os.path.join(data_dir,"floors","04068.json"),encoding="utf-8") as f:
        floors, alignment = align_floors(json.load(f),footprint)
    with open(os.path.join(data_dir,"rooms","04068.json"),encoding="utf-8") as f:
        rooms = [geojson_to_metric_shape(feature["geometry"]) for feature in json.load(f)["features"]
                 if feature["properties"]["level"]==9]
    return academic.training_block(scene.create_mesh("B04068_Training"), floors,
        [apply_rigid_to_geom(g,alignment) for g in rooms if g and not g.is_empty], alignment)


def export_exterior(
    data_dir: str,
    out_path: str,
    indoor_ids: Sequence[str],
    style: dict,
) -> Tuple[dict, List[dict], Dict[str, object], dict]:
    scene = GlbScene()
    register_common_materials(scene, style)
    indoor_set = set(indoor_ids)
    bay_width = float(style.get("facade_bay_width_m", 3.2))

    # 1. Campus ground baseplate + separate off-campus surround (toggled in Hybrid/Satellite mode)
    m_env_ground = scene.create_mesh("Campus_EnvGround")
    m_ground = scene.create_mesh("Campus_Ground")
    ground_data = json.load(open(os.path.join(data_dir, "ground.geojson"), encoding="utf-8"))
    ground_polys = []
    for f in ground_data.get("features", []):
        g = geojson_to_metric_shape(f.get("geometry"))
        if g and not g.is_empty:
            ground_polys.append(g)
    campus_poly = unary_union(ground_polys) if ground_polys else None
    if campus_poly is not None:
        # Outer backdrop ring only OUTSIDE campus so zero overlap under campus ground
        outer_ring = campus_poly.buffer(480.0).difference(campus_poly.buffer(8.0))
        add_flat_polygon(m_env_ground, "env_ground", outer_ring, y_val=-0.12, up=True, uv_scale=0.04)
        # Campus island ground
        add_flat_polygon(m_ground, "ground_base", campus_poly.buffer(10.0), y_val=0.0, up=True, uv_scale=0.12)

    # 2. Green lawns (green.geojson)
    m_green = scene.create_mesh("Campus_Green")
    green_data = json.load(open(os.path.join(data_dir, "green.geojson"), encoding="utf-8"))
    for f in green_data.get("features", []):
        g = geojson_to_metric_shape(f.get("geometry"))
        if g and not g.is_empty:
            add_flat_polygon(m_green, "green_lawn", g, y_val=0.035, up=True, uv_scale=0.16)

    # 3. Water: internal lakes/canals + wide northeast river (water, envWater, envWaterways)
    m_water = scene.create_mesh("Campus_Water")
    campus_water_polys = []
    all_water_polys = []
    for wf in ("water.geojson", "envWater.geojson"):
        wp = os.path.join(data_dir, wf)
        if not os.path.exists(wp):
            continue
        wd = json.load(open(wp, encoding="utf-8"))
        for f in wd.get("features", []):
            g = geojson_to_metric_shape(f.get("geometry"))
            if g and not g.is_empty:
                all_water_polys.append(g)
                if wf == "water.geojson":
                    campus_water_polys.append(g)
    ew_path = os.path.join(data_dir, "envWaterways.geojson")
    if os.path.exists(ew_path):
        ewd = json.load(open(ew_path, encoding="utf-8"))
        clip_zone = campus_poly.buffer(480.0) if campus_poly is not None else None
        for f in ewd.get("features", []):
            g = geojson_to_metric_shape(f.get("geometry"))
            if g is None or g.is_empty:
                continue
            if clip_zone is not None:
                g = g.intersection(clip_zone)
            if not g.is_empty:
                all_water_polys.append(g.buffer(18.0, cap_style=1, join_style=1, quad_segs=3))

    if campus_water_polys:
        gaps = list(crossings.water_gaps())
        campus_water_polys.extend(gaps)
        all_water_polys.extend(gaps)
    water_union = unary_union(campus_water_polys).buffer(0) if campus_water_polys else None
    if all_water_polys:
        all_water_merged = unary_union(all_water_polys).simplify(0.25, preserve_topology=True)
        add_flat_polygon(m_water, "water", all_water_merged, y_val=0.055, up=True, uv_scale=0.08)

    if water_union is not None:
        bank = water_union.buffer(1.05).difference(water_union).simplify(0.12)
        add_flat_polygon(m_water, "bank", bank, 0.068)

    # 4. Hard-paved stone plazas & walkways (yzdm.geojson — 123 polygons!)
    m_plazas = scene.create_mesh("Campus_Plazas")
    yzdm_polys = []
    yzdm_path = os.path.join(data_dir, "yzdm.geojson")
    if os.path.exists(yzdm_path):
        yd = json.load(open(yzdm_path, encoding="utf-8"))
        for f in yd.get("features", []):
            g = geojson_to_metric_shape(f.get("geometry"))
            if g and not g.is_empty:
                yzdm_polys.append(g)
        if yzdm_polys:
            y_merged = unary_union(yzdm_polys).simplify(0.15, preserve_topology=True)
            if water_union is not None:
                y_merged = y_merged.difference(water_union.intersection(crossings.KEEP_CLEAR.buffer(8)))
            add_flat_polygon(m_plazas, "yzdm_plaza", y_merged, y_val=0.075, up=True, uv_scale=0.22)

    # 5. Roads, perimeter roads (separate node), sidewalks, lane markings, street lamps & 3D bridges
    m_env_roads = scene.create_mesh("Campus_EnvRoads")
    m_roads = scene.create_mesh("Campus_Roads")
    m_lamps = scene.create_mesh("Campus_StreetLamps")
    m_bridges = scene.create_mesh("Campus_Bridges")
    boardwalk = waterfront.build(scene)

    parking = []
    road_buffers = []
    sidewalk_buffers = []
    road_lines_for_trees: List[Tuple[LineString, float]] = []
    lamp_positions: List[list] = []
    lamp_placed_2d: List[Tuple[float, float]] = []
    for crossing in crossings.DECKS:
        crossings.build_bridge(m_bridges, crossing)
    bridge_count = len(crossings.DECKS)
    crossings.avenue_details(m_roads)
    for lane in crossings.LANES:
        road_lines_for_trees.append((lane, 4.7))
        for d in range(1, int(lane.length)-3, 6):
            if not crossings.KEEP_CLEAR.intersects(lane.interpolate(d)):
                add_box(m_roads, "road_marking", lane.interpolate(d).coords[0],
                        lane.interpolate(d+2.4).coords[0], .14, .14, .152)
    road_lines_for_trees.extend((b["line"], b["width"]/2) for b in crossings.CROSSINGS[6:])

    er_bufs = []
    env_roads = Polygon()
    er_path = os.path.join(data_dir, "envRoads.geojson")
    if os.path.exists(er_path) and campus_poly is not None:
        erd = json.load(open(er_path, encoding="utf-8"))
        er_clip = campus_poly.buffer(380.0)
        for f in erd.get("features", []):
            g = geojson_to_metric_shape(f.get("geometry"))
            if g is None or g.is_empty:
                continue
            g = g.intersection(er_clip)
            if not g.is_empty:
                fc = (f.get("properties") or {}).get("fclass", "residential")
                hw = 5.5 if fc in ("motorway", "trunk", "primary") else 3.2
                er_bufs.append(g.buffer(hw, cap_style=2, join_style=2, quad_segs=2))
        if er_bufs:
            add_flat_polygon(
                m_env_roads,
                "env_road_asphalt",
                unary_union(er_bufs).simplify(0.3, preserve_topology=True),
                y_val=0.015,
                up=True,
                uv_scale=0.14,
            )

    ra_path = os.path.join(data_dir, "roadArea.geojson")
    if os.path.exists(ra_path):
        rad = json.load(open(ra_path, encoding="utf-8"))
        for f in rad.get("features", []):
            g = geojson_to_metric_shape(f.get("geometry"))
            if g and not g.is_empty:
                road_buffers.append(g)

    # Keep the detailed roadArea outline where the route graph drifts into
    # courtyards or runs parallel to an already surveyed paved surface.
    road_buffers.append(teaching.FIELD_ASPHALT)
    surveyed = unary_union(road_buffers)
    survey_band = surveyed.buffer(.45)
    survey_interior = surveyed.buffer(-1.72)
    dorms = unary_union([geojson_to_metric_shape(f["geometry"]) for f in
        json.load(open(os.path.join(data_dir,"buildings.geojson"),encoding="utf-8"))["features"]
        if f["properties"].get("cat")=="dorm"])
    for axis in residences.SPINES:
        for ls in iter_linestrings(axis.intersection(survey_interior)):
            if ls.length<6:
                continue
            road_lines_for_trees.append((ls,3.1))
            for d in range(3,int(ls.length)-4,6):
                add_box(m_roads,'road_marking',ls.interpolate(d).coords[0],
                        ls.interpolate(d+2.4).coords[0],.12,.134,.148)
    park_paths = []
    roads_data = json.load(open(os.path.join(data_dir, "roads.geojson"), encoding="utf-8"))
    seen_roads = set()
    for f in roads_data.get("features", []):
        g = geojson_to_metric_shape(f.get("geometry"))
        if g is None or g.is_empty or g in seen_roads:
            continue
        seen_roads.add(g)
        g = g.difference(crossings.SURFACE_ONLY).difference(promenades.SURFACE_ONLY)
        if g.intersects(teaching.FIELD_ZONE):
            # Preserve the east-west junction and terminate the obsolete
            # parallel route at the southern fork.
            if 390 < -g.centroid.y < 401 and g.bounds[2]>436 and g.bounds[0]<390:
                g=LineString([(363.7,-396.8),(409,-395.85),(435,-395.1)])
            else:
                g = g.difference(teaching.FIELD_ZONE)
        if not g.is_empty and (f.get('properties') or {}).get('fclass')=='residential':
            if g.intersection(dorms).length>3:
                continue
            if not (300<g.centroid.y<316 and g.bounds[2]-g.bounds[0]>40):
                g=g.difference(residences.ROUTE_CUT)
        if g.is_empty:
            continue
        fclass = (f.get("properties") or {}).get("fclass", "residential")
        # The inner loop and diagonal paths through the central lawn are pedestrian.
        if fclass == "residential" and Point(138,-243).buffer(124).covers(g):
            park_paths.append(g.buffer(2.3, cap_style=1))
            road_lines_for_trees.extend((ls,2.3) for ls in iter_linestrings(g))
            continue
        half_w = ROAD_WIDTHS.get(fclass, 4.0) * 0.5
        strip=g.buffer(half_w,cap_style=2,join_style=1,quad_segs=4)
        # Do not widen narrow streets by overlaying a second off-axis strip.
        # Keep isolated route segments where no surveyed road exists.
        mapped = fclass=='residential' and survey_band.covers(g) and surveyed.intersects(g)
        if not mapped:
            road_buffers.append(strip)
        if fclass in ("motorway", "tertiary", "residential"):
            if not mapped:
                sidewalk_buffers.append(strip.buffer(1.25,quad_segs=3))

        for ls in iter_linestrings(g):
            L = ls.length
            if fclass in ("motorway", "tertiary", "residential", "path") and L >= 12.0:
                road_lines_for_trees.append((ls, half_w))

            # Center dashed markings & roadside street lamps on main roads
            if fclass in ("tertiary", "residential", "motorway") and L >= 8.0:
                d = 2.0
                while d + 2.4 < L:
                    p_a = ls.interpolate(d)
                    p_b = ls.interpolate(d + 2.4)
                    if not mapped or survey_interior.covers(LineString([p_a,p_b])):
                        add_box(m_roads, "road_marking", (p_a.x, p_a.y), (p_b.x, p_b.y), 0.14, 0.140, 0.152)
                    d += 6.2

                d_lamp = 10.0
                while d_lamp < L - 6.0 and len(lamp_placed_2d) < 160:
                    p0 = ls.interpolate(max(0.0, d_lamp - 0.5))
                    p1 = ls.interpolate(min(L, d_lamp + 0.5))
                    tx, ty = p1.x - p0.x, p1.y - p0.y
                    tn = math.hypot(tx, ty)
                    if tn > 1e-3:
                        nx, ny = ty / tn, -tx / tn
                        pm = ls.interpolate(d_lamp)
                        lx, ly = pm.x + nx * (half_w + 0.8), pm.y + ny * (half_w + 0.8)
                        in_water = water_union is not None and water_union.contains(Point(lx, ly))
                        if not in_water and surveyed.distance(Point(lx,ly))>.25 and all(math.hypot(lx - q[0], ly - q[1]) >= 26.0 for q in lamp_placed_2d):
                            add_street_lamp(m_lamps, "lamp_pole", "lamp_glow", lx, ly, -nx, -ny, y_ground=0.10)
                            lamp_placed_2d.append((lx, ly))
                            lamp_positions.append([round(lx, 2), 4.60, round(-ly, 2)])
                    d_lamp += 32.0

    road_lines_for_trees.extend([(promenades.CLOCK_ROAD,3.1),(promenades.INNER_ARC,10.5),(teaching.FIELD_LANE,3.48)])
    # The garden paths and the area layer overlap. Clip both at the bridge heads.
    roads_merged = None
    paths = Polygon()
    if sidewalk_buffers:
        sw_merged = unary_union(sidewalk_buffers+[surveyed.buffer(1.14)]).difference(teaching.VERGES).difference(dorms).simplify(.12)
        add_flat_polygon(m_roads, "road_sidewalk", sw_merged, y_val=0.095, up=True, uv_scale=0.35)
    if road_buffers:
        roads_merged = unary_union(road_buffers).simplify(0.15, preserve_topology=True).difference(dorms)
        roads_merged, paths = promenades.road_surfaces(scene.create_mesh("Teaching_Promenade"),roads_merged)
        central_lawn = Point(138,-243).buffer(123).difference(crossings.KEEP_CLEAR)
        walks = unary_union(park_paths + [roads_merged.intersection(central_lawn)])
        paths = paths.union(walks)
        roads_merged = roads_merged.difference(walks)
        add_flat_polygon(m_roads, "granite_path", walks, .161, uv_scale=.245)
        add_flat_polygon(m_roads, "road_asphalt", roads_merged, y_val=0.125, up=True, uv_scale=0.18)

    landmarks.streets(scene.create_mesh("Campus_Kerbs"), roads_merged)
    footways=landmarks.plaza(scene.create_mesh("Garden_Squares"), roads_merged)
    paths=paths.union(unary_union(footways))
    park_path = os.path.join(data_dir, "parking.geojson")
    if os.path.exists(park_path):
        pd = json.load(open(park_path, encoding="utf-8"))
        for f in pd.get("features", []):
            g = geojson_to_metric_shape(f.get("geometry"))
            if g and not g.is_empty:
                if g.intersects(box(275,-254,441,-48)):
                    g=g.difference(roads_merged)
                    add_flat_polygon(m_roads,"granite_path",g,y_val=.114,uv_scale=.25)
                    parking.append(g)
                    continue
                parking.append(g)
                add_flat_polygon(m_roads, "parking_pad", g, y_val=0.105, up=True, uv_scale=0.25)

    # 6. Athletic running tracks (track.geojson) + 98 Sports courts & soccer fields (gnm.geojson!)
    m_track = scene.create_mesh("Campus_Track")
    m_courts = scene.create_mesh("Campus_SportsCourts")
    sports_exclusion = []

    track_path = os.path.join(data_dir, "track.geojson")
    if os.path.exists(track_path):
        td = json.load(open(track_path, encoding="utf-8"))
        t_bufs = []
        for f in td.get("features", []):
            g = geojson_to_metric_shape(f.get("geometry"))
            if g and not g.is_empty:
                t_bufs.append(g.buffer(0.9, cap_style=2, join_style=2, quad_segs=2))
        if t_bufs:
            t_union = unary_union(t_bufs).simplify(0.15, preserve_topology=True)
            sports_exclusion.append(t_union)
            add_flat_polygon(m_track, "track_red", t_union, y_val=0.148, up=True, uv_scale=0.25)

    gnm_count = 0
    gnm_path = os.path.join(data_dir, "gnm.geojson")
    if os.path.exists(gnm_path):
        gd = json.load(open(gnm_path, encoding="utf-8"))
        for f in gd.get("features", []):
            g = geojson_to_metric_shape(f.get("geometry"))
            if g is None or g.is_empty:
                continue
            mat_name, y_h = _classify_gnm_material(f.get("properties") or {})
            add_flat_polygon(m_courts, mat_name, g, y_val=y_h, up=True, uv_scale=0.14)
            sports_exclusion.append(g)
            gnm_count += 1
            if mat_name != "court_apron":
                for p in iter_polygons(g):
                    if p.area < 40.0:
                        continue
                    if mat_name == "court_red" and p.area > 6500:
                        details.track_lanes(m_courts, p, y_h)
                    if mat_name == "court_turf" and p.area > 7000:
                        details.football_pitch(m_courts, p, y_h)
                    sp = p.simplify(0.12, preserve_topology=True)
                    coords = list(sp.exterior.coords)
                    for i in range(len(coords) - 1):
                        p0, p1 = coords[i][:2], coords[i + 1][:2]
                        if math.hypot(p1[0] - p0[0], p1[1] - p0[1]) >= 0.6:
                            add_box(m_courts, "court_line", p0, p1, 0.14, y_h + 0.012, y_h + 0.024)

    # 7. Buildings & building tiers with real MJU pitched roofs (terracotta / sky-blue / charcoal) & flat roofs
    bldg_data = json.load(open(os.path.join(data_dir, "buildings.geojson"), encoding="utf-8"))
    tier_data = json.load(open(os.path.join(data_dir, "building-tiers.geojson"), encoding="utf-8"))

    tiers_by_mapid: Dict[str, List[dict]] = {}
    for tf in tier_data.get("features", []):
        mid = str((tf.get("properties") or {}).get("mapid", ""))
        if mid:
            tiers_by_mapid.setdefault(mid, []).append(tf)

    m_bldgs = scene.create_mesh("Campus_Buildings_Exterior")
    m_admin = scene.create_mesh("Landmark_04010_Admin")
    # Keep the GIS proxy for split exports. The full scene has a detailed gate.
    m_gate = scene.create_mesh("SouthGate_Proxy")
    building_meta: List[dict] = []
    bldg_geom_by_id: Dict[str, object] = {}
    pitched_count = 0

    for f in bldg_data.get("features", []):
        props = f.get("properties") or {}
        mid = str(props.get("mapid", ""))
        name = props.get("name", "") or f"建筑{mid}"
        raw_cat = props.get("cat", "other") or "other"
        skey, rtype = resolve_building_appearance(mid, raw_cat, style)
        floors = int(props.get("floors") or 3)
        render_h = float(props.get("renderHeight") or props.get("height") or (floors * 3.0))
        podium_h = float(props.get("podiumHeight") or render_h)
        base_h = float(props.get("baseHeight") or 0.0)

        g = geojson_to_metric_shape(f.get("geometry"))
        if g is None or g.is_empty:
            continue
        if mid == '04043':
            g = g.intersection(box(-290,463.96,-222,576.5))
        bldg_geom_by_id[mid] = g
        rep = g.representative_point()
        building_meta.append(
            {
                "mapid": mid,
                "name": name,
                "cat": raw_cat,
                "style": skey,
                "roof": rtype,
                "catLabel": props.get("catLabel", ""),
                "floors": floors,
                "height": round(render_h, 2),
                "center": [round(rep.x, 2), round(render_h, 2), round(-rep.y, 2)],
                "has_indoor": mid in indoor_set,
            }
        )

        if mid in indoor_set:
            if mid in academic.TEACH:
                main_height = .24 + academic.STOREY * (9 if mid=="04001" else 6)
                building_meta[-1].update(source_height=render_h, height=main_height,
                                         height_basis="estimated", main_floors=6)
                building_meta[-1]["center"][1] = round(.24 + 6*academic.STOREY,2)
            continue
        if mid=="04043":
            landmarks.gym(scene.create_mesh("B04043_Gym"),g)
            landmarks.court_roofs(scene.create_mesh("Sports_Sheds"))
            building_meta[-1].update(roof="barrel",source_height=render_h,height=18.23,height_basis="estimated")
            building_meta[-1]["center"][1]=18.23
            continue
        if mid=="04051":
            landmarks.xinhua(scene.create_mesh("B04051_Business"),g)
            building_meta[-1].update(height=20.2,height_basis="estimated",roof="hip_charcoal",
                                     source_height=render_h, visible_levels=[3,4])
            building_meta[-1]["center"][1]=20.2
            pitched_count+=1
            continue
        if mid in ("04011","04012"):
            landmarks.towers(scene.create_mesh(f"B{mid}_Octagons"),mid)
            rtype="hip_skyblue"
            skey="library_old"
            building_meta[-1].update(style=skey,roof=rtype,octagon_count=2)

        if mid=="04013":
            with open(os.path.join(data_dir,"floors",mid+".json"),encoding="utf-8") as f:
                storeys,_ = align_floors(json.load(f),g)
            report = hotel.exterior(scene.create_mesh("B04013_Hotel"),storeys)
            building_meta[-1].update(roof="hip_charcoal",style="hotel",source_height=render_h,
                                     height=21.74,height_basis="estimated",hotel=report)
            building_meta[-1]["center"][1]=21.74
            pitched_count+=1
            continue
        if mid in ("04064","04065"):
            g=promenades.skywalk(scene.create_mesh(f"B{mid}_Skywalk"),mid,g)
            building_meta[-1]["road_clearance_m"]=4.33
            if g is None:
                building_meta[-1].update(roof="flat",height=7.16)
                continue
        if mid == academic.LAB:
            report = training_exterior(scene, data_dir, g)
            building_meta[-1].update(source_height=render_h, source_floors=floors,
                height=report["deck_elevations_m"][-1], floors=8,
                height_basis="2023-design-page-78", training=report)
            building_meta[-1]["center"][1] = building_meta[-1]["height"]
            continue

        if rtype.startswith("hip_"):
            pitched_count += 1

        target_mesh = m_admin if mid == "04010" else m_gate if mid == "04086" else m_bldgs
        wall_mat = f"bldg_{skey}"
        trim_mat = f"trim_{skey}"
        roof_mat = f"roof_{skey}"
        eave_mat = f"{rtype}_eave" if rtype.startswith("hip_") else trim_mat

        has_tiers = mid in tiers_by_mapid and mid!="04064"
        if skey == "dorm" and has_tiers:
            # Some upper tiers are bounding rectangles spanning a U-shaped courtyard.
            # Keep the mapped footprint at full height only where the tier spills over it.
            for tier in tiers_by_mapid[mid]:
                tg = geojson_to_metric_shape(tier["geometry"])
                if tg is not None and tg.area > g.area*1.45 and tg.intersection(g).area < tg.area*.65:
                    has_tiers=False
                    building_meta[-1].update(courtyard=True, footprint_basis="buildings.geojson")
                    break
        if skey=="dorm":
            building_meta[-1].update(residences.build(target_mesh,mid,g,render_h,floors))
            continue
        if not has_tiers:
            details.building_trim(target_mesh, g, skey, render_h, base_h)
        if has_tiers:
            tier_list = sorted(
                tiers_by_mapid[mid],
                key=lambda x: float((x.get("properties") or {}).get("height") or 0.0),
            )
            # Base plinth/podium (clamped cleanly below lowest tier base to prevent coplanar wall flicker)
            min_tier_base = min(float((tf.get("properties") or {}).get("baseHeight") or 0.0) for tf in tier_list)
            eff_podium_top = min(podium_h, min_tier_base) if min_tier_base > base_h + 0.15 else (base_h + 0.55)
            if eff_podium_top > base_h + 0.15:
                p_floors = max(1, int(round((eff_podium_top - base_h) / 3.2)))
                add_architectural_building(
                    target_mesh,
                    g,
                    base_h,
                    eff_podium_top,
                    floors=p_floors,
                    wall_mat="podium_stone" if eff_podium_top < 2.4 else wall_mat,
                    trim_mat=trim_mat,
                    roof_mat=roof_mat,
                    bay_width=bay_width,
                    roof_type="flat",
                    add_parapet=False,
                    add_penthouse=False,
                )
            for idx_t, tf in enumerate(tier_list):
                tp = tf.get("properties") or {}
                tb = max(float(tp.get("baseHeight") or 0.0), eff_podium_top if idx_t == 0 and min_tier_base <= base_h + 0.15 else float(tp.get("baseHeight") or 0.0))
                th = float(tp.get("height") or render_h)
                tg = geojson_to_metric_shape(tf.get("geometry"))
                if tg and not tg.is_empty and th > tb + 0.15:
                    # Tiny 2cm radial step per tier index prevents any coplanar vertical Z-fighting
                    if idx_t > 0:
                        tg_in = tg.buffer(-0.02 * idx_t)
                        if tg_in and not tg_in.is_empty:
                            tg = tg_in
                    t_floors = max(1, int(round((th - tb) / 3.2)))
                    is_top_tier = idx_t == len(tier_list) - 1
                    t_roof = rtype if is_top_tier else "flat"
                    details.building_trim(target_mesh, tg, skey, th, tb)
                    add_architectural_building(
                        target_mesh,
                        tg,
                        tb,
                        th,
                        floors=t_floors,
                        wall_mat=wall_mat,
                        trim_mat=trim_mat,
                        roof_mat=roof_mat,
                        bay_width=bay_width,
                        roof_type=t_roof,
                        eave_mat=eave_mat,
                        add_parapet=(is_top_tier and not t_roof.startswith("hip_")),
                        add_penthouse=(is_top_tier and not t_roof.startswith("hip_")),
                    )
        else:
            add_architectural_building(
                target_mesh,
                g,
                base_h,
                render_h,
                floors=floors,
                wall_mat=wall_mat,
                trim_mat=trim_mat,
                roof_mat=roof_mat,
                bay_width=bay_width,
                roof_type=rtype,
                eave_mat=eave_mat,
                add_parapet=(not rtype.startswith("hip_")),
                add_penthouse=(not rtype.startswith("hip_")),
            )

    # 8. Trees: 279 mapped trees + procedural boulevard & riverside lush treeline (~720 total)
    m_trees = scene.create_mesh("Campus_Trees")
    tree_pts: List[Tuple[float, float]] = []

    trees_path = os.path.join(data_dir, "trees.geojson")
    if os.path.exists(trees_path):
        trd = json.load(open(trees_path, encoding="utf-8"))
        for idx, f in enumerate(trd.get("features", [])):
            geom = f.get("geometry")
            if not geom or geom.get("type") != "Point":
                continue
            ex, ny = to_enu(*geom["coordinates"][:2])
            if paths.distance(Point(ex,ny))<1.2 or roads_merged.distance(Point(ex,ny))<.8:
                continue
            if crossings.KEEP_CLEAR.contains(Point(ex,ny)) or hotel.APPROACH.contains(Point(ex,ny)) or waterfront.CLEAR.contains(Point(ex,ny)):
                continue
            scale = 0.90 + ((idx * 37) % 100) / 220.0
            add_realistic_tree(
                m_trees, "tree_trunk", "tree_canopy_dark", "tree_canopy_light", ex, ny, 0.0, scale=scale, seed=idx
            )
            tree_pts.append((ex, ny))

    # Build fast spatial exclusion mask so procedural treeline never spawns inside buildings/roads/water/courts
    excl_parts = [paths.buffer(.8),crossings.KEEP_CLEAR,hotel.APPROACH,waterfront.CLEAR,dining.APRON] + [g.buffer(2.8) for g in bldg_geom_by_id.values()]
    if roads_merged is not None:
        excl_parts.append(roads_merged.buffer(1.4))
    if water_union is not None:
        excl_parts.append(water_union.buffer(1.6))
    for sg in sports_exclusion:
        excl_parts.append(sg.buffer(2.2))
    excl_prep = prep(unary_union(excl_parts)) if excl_parts else None
    campus_prep = prep(campus_poly) if campus_poly is not None else None

    # Spatial grid for O(1) tree spacing checks (>= 11m apart)
    tree_grid: Dict[Tuple[int, int], List[Tuple[float, float]]] = {}
    CELL = 12.0

    def _register_tree_pt(px: float, py: float) -> None:
        tree_grid.setdefault((int(math.floor(px / CELL)), int(math.floor(py / CELL))), []).append((px, py))

    def _too_close(px: float, py: float, min_d: float = 11.5) -> bool:
        gx, gy = int(math.floor(px / CELL)), int(math.floor(py / CELL))
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for qx, qy in tree_grid.get((gx + dx, gy + dy), ()):
                    if (px - qx) ** 2 + (py - qy) ** 2 < min_d * min_d:
                        return True
        return False

    for tx, ty in tree_pts:
        _register_tree_pt(tx, ty)

    extra_trees = 0
    MAX_EXTRA_TREES = 460
    # Roadside avenues (both sides)
    for ls, hw in road_lines_for_trees:
        if extra_trees >= MAX_EXTRA_TREES:
            break
        L = ls.length
        d = 8.0
        while d < L - 6.0 and extra_trees < MAX_EXTRA_TREES:
            p0 = ls.interpolate(max(0.0, d - 0.5))
            p1 = ls.interpolate(min(L, d + 0.5))
            vx, vy = p1.x - p0.x, p1.y - p0.y
            vn = math.hypot(vx, vy)
            if vn > 1e-3:
                nx, ny = vy / vn, -vx / vn
                pm = ls.interpolate(d)
                for side in (-1.0, 1.0):
                    tx = pm.x + nx * side * (hw + 2.6)
                    ty = pm.y + ny * side * (hw + 2.6)
                    pt = Point(tx, ty)
                    if campus_prep is not None and not campus_prep.contains(pt):
                        continue
                    if excl_prep is not None and excl_prep.contains(pt):
                        continue
                    if _too_close(tx, ty, 12.0):
                        continue
                    seed = len(tree_pts) + extra_trees
                    sc = 0.85 + ((seed * 53) % 100) / 230.0
                    add_realistic_tree(
                        m_trees, "tree_trunk", "tree_canopy_dark", "tree_canopy_light", tx, ty, 0.0, scale=sc, seed=seed
                    )
                    _register_tree_pt(tx, ty)
                    extra_trees += 1
            d += 17.5

    # Riverside bank trees around campus lakes/canals
    if water_union is not None and extra_trees < MAX_EXTRA_TREES:
        bank_ring = water_union.buffer(3.2).boundary
        for ls in iter_linestrings(bank_ring):
            d = 4.0
            while d < ls.length and extra_trees < MAX_EXTRA_TREES:
                pm = ls.interpolate(d)
                tx, ty = pm.x, pm.y
                pt = Point(tx, ty)
                if (campus_prep is None or campus_prep.contains(pt)) and (
                    excl_prep is None or not excl_prep.contains(pt)
                ) and not _too_close(tx, ty, 11.0):
                    seed = len(tree_pts) + extra_trees
                    sc = 0.92 + ((seed * 29) % 100) / 210.0
                    add_realistic_tree(
                        m_trees, "tree_trunk", "tree_canopy_dark", "tree_canopy_light", tx, ty, 0.0, scale=sc, seed=seed
                    )
                    _register_tree_pt(tx, ty)
                    extra_trees += 1
                d += 14.0

    # Retain the standalone GLB trees for UE. The viewer replaces them with instanced groves.
    excl_parts.extend(p.buffer(0.8) for p in parking + yzdm_polys + park_paths)
    excl_parts.extend(Point(x, y).buffer(1.8) for x, y in lamp_placed_2d)
    if "04063" in bldg_geom_by_id:
        excl_parts.extend(p.buffer(1.8) for p in details.entrance_court(m_plazas))
    planted = details.planting(campus_poly, unary_union(excl_parts), water_union,
                              road_lines_for_trees, tree_pts) if campus_poly is not None else []
    directories = teaching.streets(scene.create_mesh("Teaching_Forecourt"),promenades.INNER_ARC,planted)
    planted=[t for t in planted if not residences.APRON.contains(Point(t[0],-t[1]))]
    for sign in (-1,1):
        for i,k in enumerate([.69,.82,.65]):
            planted.append([round(-264.33+sign*(8.35+i*5.03),2),-796.48-.37*i,k,4])
    if "04063" in indoor_set:
        # Trees flanking the sculpture, placed outside both traffic lanes.
        for u,scale in details.LIBRARY_BEDS:
            x,y=details.lib_point(u,2.5)
            planted=[tree for tree in planted if math.hypot(tree[0]-x,tree[1]+y)>4.5]
            planted.append([round(x,2),round(-y,2),scale,4])
    for k in range(19):
        angle=math.tau*k/19
        distance=22.4+2.7*math.sin(k*3.93)
        x=landmarks.CHIME.x+distance*math.cos(angle)
        y=landmarks.CHIME.y+distance*math.sin(angle)
        if not excl_prep.intersects(Point(x,y)) and all(math.hypot(t[0]-x,t[1]+y)>5.7 for t in planted):
            planted.append([round(x,2),round(-y,2),round(1.03+.15*math.cos(k*1.9),2),4])
    # The canopy over the four sports courts has no trees underneath.
    planted=[t for t in planted if not (abs(.829*(t[0]+224.77)-.5592*(t[1]+411.97))<22
                                        and abs(.5592*(t[0]+224.77)+.829*(t[1]+411.97))<35)]
    for u in (-34,16):
        for v in (-37,-70,-83):
            x,y=details.lib_point(u,v)
            planted.append([round(x,2),round(-y,2),.92,4])
    plan = {
        "boardwalk": boardwalk,
        "land": details.outline_data(campus_poly, 3) if campus_poly is not None else [],
        "water": details.outline_data(water_union, 2) if water_union is not None else [],
        "buildings": [p for g in bldg_geom_by_id.values() for p in details.outline_data(g, 2)],
        "roads": [[[round(x), round(-y)] for x,y in ls.simplify(2).coords]
                  for ls, hw in road_lines_for_trees if hw >= 2.6],
        "paths": [[[round(x), round(-y)] for x,y in ls.simplify(1.3).coords]
                  for ls in axes if ls.length > 5 and paths.covers(ls.interpolate(.5, normalized=True))],
    }
    stats = scene.write_glb(out_path)
    extra_summary = {
        "planting": planted,
        "teaching_directories": directories,
        "outer_groves": details.outer_groves(campus_poly, bldg_geom_by_id.values(), all_water_polys, er_bufs)
                        if campus_poly is not None else [],
        "plan": plan,
        "street_lamps": lamp_positions,
        "bridges": bridge_count,
        "sports_courts": gnm_count,
        "plazas": len(yzdm_polys),
        "pitched_exterior_buildings": pitched_count,
        "total_trees": len(tree_pts) + extra_trees,
    }
    return stats, building_meta, bldg_geom_by_id, extra_summary


def _find_corridor_doorway_on_room(
    room_poly: Polygon,
    corridor_buf,
    ext_boundary_buf,
    door_width: float = 1.28,
) -> Optional[Tuple[int, float, float, Tuple[float, float]]]:
    coords = list(room_poly.exterior.coords)
    best = None

    for i in range(len(coords) - 1):
        p0 = (coords[i][0], coords[i][1])
        p1 = (coords[i + 1][0], coords[i + 1][1])
        seg_len = math.hypot(p1[0] - p0[0], p1[1] - p0[1])
        if seg_len < 0.85:
            continue
        seg = LineString([p0, p1])
        if ext_boundary_buf is not None:
            if seg.intersection(ext_boundary_buf).length > seg_len * 0.65:
                continue
        inter = seg.intersection(corridor_buf)
        if inter.is_empty:
            continue
        sub_lines = iter_linestrings(inter)
        if not sub_lines:
            continue
        longest = max(sub_lines, key=lambda ls: ls.length)
        if longest.length < 0.72:
            continue

        dx, dy = (p1[0] - p0[0]) / seg_len, (p1[1] - p0[1]) / seg_len
        c0 = longest.coords[0]
        c1 = longest.coords[-1]
        t0 = (c0[0] - p0[0]) * dx + (c0[1] - p0[1]) * dy
        t1 = (c1[0] - p0[0]) * dx + (c1[1] - p0[1]) * dy
        lo, hi = min(t0, t1), max(t0, t1)
        overlap_len = hi - lo
        if overlap_len < 0.72:
            continue

        w = min(door_width, max(0.84, overlap_len - 0.16))
        mid = 0.5 * (lo + hi)
        u0 = max(0.08, mid - w * 0.5)
        u1 = min(seg_len - 0.08, mid + w * 0.5)
        if u1 - u0 < 0.70:
            continue
        cx = p0[0] + dx * (0.5 * (u0 + u1))
        cy = p0[1] + dy * (0.5 * (u0 + u1))
        score = overlap_len + min(seg_len, 6.0) * 0.1
        if best is None or score > best[0]:
            best = (score, i, u0, u1, (cx, cy))

    if best is None:
        return None
    return (best[1], best[2], best[3], best[4])


def export_indoor_building(
    data_dir: str,
    out_path: str,
    mapid: str,
    bldg_info: dict,
    bldg_footprint_geom,
    style: dict,
    circulation=None,
) -> dict:
    scene = GlbScene()
    register_common_materials(scene, style)

    skey, rtype = resolve_building_appearance(mapid, bldg_info.get("cat", "other"), style)
    ext_wall_mat = INDOOR_EXT_WALL_MAT.get(mapid, "ext_wall")

    fl_data = json.load(open(os.path.join(data_dir, "floors", f"{mapid}.json"), encoding="utf-8"))
    rm_data = json.load(open(os.path.join(data_dir, "rooms", f"{mapid}.json"), encoding="utf-8"))
    st_path = os.path.join(data_dir, "stairs", f"{mapid}.json")
    st_data = json.load(open(st_path, encoding="utf-8")) if os.path.exists(st_path) else {"features": []}

    floors_by_lv, alignment = align_floors(fl_data, bldg_footprint_geom)

    rooms_by_lv: Dict[int, List[Tuple[dict, Polygon]]] = {}
    for f in rm_data.get("features", []):
        props = f.get("properties") or {}
        lv = int(props.get("level", 1))
        g = geojson_to_metric_shape(f.get("geometry"))
        if g and not g.is_empty:
            ag = apply_rigid_to_geom(g, alignment)
            for p in iter_polygons(ag):
                if p.area >= 1.5:
                    rooms_by_lv.setdefault(lv, []).append((props, p))

    stairs_by_lv: Dict[int, List[Tuple[dict, Polygon, List[Tuple[Tuple[float, float], Tuple[float, float]]]]]] = {}
    for f in st_data.get("features", []):
        props = f.get("properties") or {}
        lv = int(props.get("level", 1))
        g = geojson_to_metric_shape(f.get("geometry"))
        if g is None or g.is_empty:
            continue
        ag = apply_rigid_to_geom(g, alignment)
        for p in iter_polygons(ag):
            if p.area >= 0.6:
                stairs_by_lv.setdefault(lv, []).append((props, p, []))

    source_areas = {str(k):round(unary_union(v).area,1) for k,v in floors_by_lv.items()}
    court_area = None
    if mapid in academic.TEACH:
        court_area = getattr(circulation, "open_court", academic.open_court)(mapid, floors_by_lv, rooms_by_lv,
                                          scene.create_mesh(f"B{mapid}_L1_Court"))
    promenades.passage_floors(mapid,floors_by_lv,rooms_by_lv)
    tower = unary_union(floors_by_lv[7]).buffer(.28) if mapid=="04001" else None
    layout = circulation or details
    stairs_by_lv, inferred = layout.fit_stairs(stairs_by_lv, floors_by_lv, rooms_by_lv)
    levels = sorted(floors_by_lv.keys())
    above_levels = [lv for lv in levels if lv >= 1]
    n_above = max(len(above_levels), 1)
    target_h = float(bldg_info.get("height") or (n_above * 3.6))
    floor_h = academic.STOREY if mapid in academic.TEACH else max(3.3, min(4.6, target_h / n_above))
    slab_thick = 0.22
    ground_step = 0.24

    def level_y(lv: int) -> float:
        if lv >= 1:
            return ground_step + (lv - 1) * floor_h
        return ground_step + lv * floor_h

    furn_kind = INDOOR_FURNITURE_KIND.get(mapid, "classroom")
    rooms_meta: List[dict] = []
    entrances_meta: List[dict] = []
    stairs_meta: List[dict] = []
    total_rooms = 0
    rooms_with_doors = 0
    total_stairs = 0
    total_furniture = 0
    total_lights = 0

    for lv in levels:
        y0 = level_y(lv)
        y1 = y0 + floor_h
        clear_top = y1 - slab_thick

        fl_union = unary_union(floors_by_lv[lv]).buffer(0)
        fl_polys = iter_polygons(fl_union)
        if not fl_polys:
            continue

        if mapid=="04001" and lv>=7:
            academic.clock_storey(scene.create_mesh(f"B{mapid}_L{lv}_Clock"), fl_union, lv, y0, y1)
            continue
        if mapid in academic.TEACH[:2]:
            if lv==1:
                promenades.gallery(scene.create_mesh(f"B{mapid}_L1_Pillars"),mapid,level_y(3))
            if lv in (1,3):
                academic.connector(scene.create_mesh(f"B{mapid}_L{lv}_Gallery"), mapid, y0, y1, lv)
            if lv==3:
                academic.upper_halls(scene.create_mesh(f"B{mapid}_L3_HallEnvelope"), floors_by_lv, y0, y1)
        # 1. Floor slab with stairwell cutouts from floor below
        slab_geom = fl_union
        prev_lv = lv - 1 if lv != 1 else -1
        if prev_lv in stairs_by_lv and lv > min(levels):
            stair_holes = [p.buffer(0 if circulation else 0.08) for _, p, _ in stairs_by_lv[prev_lv]]
            if stair_holes:
                cut_slab = fl_union.difference(unary_union(stair_holes))
                if not cut_slab.is_empty:
                    slab_geom = cut_slab

        m_slab = scene.create_mesh(f"B{mapid}_L{lv}_Slab")
        add_extruded_polygon(
            m_slab,
            slab_geom,
            y0 - slab_thick,
            y0,
            wall_mat="podium_stone" if lv == 1 else "floor_slab",
            top_mat="corridor_tile",
            bottom_mat="floor_slab",
            include_top=True,
            include_bottom=(lv > min(levels)),
            wall_uv_u_scale=0.5,
            wall_uv_v_scale=0.5,
            top_uv_scale=0.5,
        )

        # Corridor polygon
        lv_rooms = rooms_by_lv.get(lv, [])
        closed_room_polys = []
        for props, rp in lv_rooms:
            label_str = f"{props.get('name', '')}{props.get('no', '')}"
            if any(k in label_str for k in ("走廊", "过道", "门厅", "大厅", "中庭")):
                continue
            closed_room_polys.append(rp)

        if closed_room_polys:
            corridor_geom = fl_union.difference(unary_union(closed_room_polys).buffer(0.04))
        else:
            corridor_geom = fl_union
        corridor_buf = corridor_geom.buffer(0.32) if not corridor_geom.is_empty else fl_union.buffer(0.1)

        if circulation:
            corridor_geom = circulation.level(lv, corridor_geom)
            corridor_buf = corridor_geom.buffer(0.15)

        # 2. Exterior walls + ground entrances + daylight windows
        m_ext = scene.create_mesh(f"B{mapid}_L{lv}_ExtWalls")
        m_glass = scene.create_mesh(f"B{mapid}_L{lv}_Glass")
        if circulation:
            circulation.arcade(m_ext, lv, y0, y1)
        if mapid in academic.TEACH and 1<=lv<=4:
            teaching.front(m_ext,m_glass,mapid,lv,y0,y1)
            if lv==3 and mapid in promenades.LINKS:
                teaching.gallery_windows(m_ext,m_glass,promenades.LINKS[mapid],y0,y1,
                                         7 if mapid=="04001" else 6)
        ext_boundary_lines = []
        entrance_candidates = []
        simplified_fl_polys = []

        for p in fl_polys:
            sp = orient(p.simplify(0.08, preserve_topology=True), sign=1.0)
            if sp.is_empty or not isinstance(sp, Polygon):
                sp = orient(p, sign=1.0)
            simplified_fl_polys.append(sp)
            ext_boundary_lines.append(sp.boundary)

        if lv == 1:
            for pi, sp in enumerate(simplified_fl_polys):
                coords = list(sp.exterior.coords)
                for si in range(len(coords) - 1):
                    p0 = (coords[si][0], coords[si][1])
                    p1 = (coords[si + 1][0], coords[si + 1][1])
                    seg_len = math.hypot(p1[0] - p0[0], p1[1] - p0[1])
                    if promenades.in_arcade(mapid,p0,p1,lv) or (circulation and circulation.open_edge(p0,p1)):
                        continue
                    if seg_len < 3.2 or academic.connector_opening(mapid,p0,p1,lv) is not None:
                        continue
                    mx, my = 0.5 * (p0[0] + p1[0]), 0.5 * (p0[1] + p1[1])
                    in_nx = -(p1[1] - p0[1]) / seg_len
                    in_ny = (p1[0] - p0[0]) / seg_len
                    if mapid in academic.TEACH and fl_union.intersects(LineString([
                            (mx-in_nx, my-in_ny),(mx-in_nx*10,my-in_ny*10)])):
                        continue
                    if corridor_buf.contains(Point(mx + in_nx * 0.75, my + in_ny * 0.75)):
                        entrance_candidates.append((seg_len, pi, si, p0, p1, (mx, my)))

        chosen_entrances: Dict[Tuple[int, int], Tuple[float, float]] = {}
        chosen_pts: List[Tuple[float, float]] = []
        for seg_len, pi, si, p0, p1, mid_pt in sorted(entrance_candidates, key=lambda x: -x[0]):
            if len(chosen_pts) >= 4:
                break
            if all(math.hypot(mid_pt[0] - q[0], mid_pt[1] - q[1]) >= 14.0 for q in chosen_pts):
                ew = min(3.4, seg_len - 0.8)
                u0 = 0.5 * (seg_len - ew)
                chosen_entrances[(pi, si)] = (u0, u0 + ew)
                chosen_pts.append(mid_pt)
                entrances_meta.append(
                    {
                        "mapid": mapid,
                        "level": lv,
                        "pos": [round(mid_pt[0], 2), round(y0, 2), round(-mid_pt[1], 2)],
                        "outward": [round((p1[1]-p0[1])/seg_len, 5), round((p1[0]-p0[0])/seg_len, 5)],
                        "width": round(ew, 2),
                    }
                )

        if lv == 1 and not chosen_entrances and simplified_fl_polys:
            best_seg = None
            for pi, sp in enumerate(simplified_fl_polys):
                coords = list(sp.exterior.coords)
                for si in range(len(coords) - 1):
                    p0, p1 = coords[si][:2], coords[si + 1][:2]
                    sl = math.hypot(p1[0] - p0[0], p1[1] - p0[1])
                    if best_seg is None or sl > best_seg[0]:
                        best_seg = (sl, pi, si, p0, p1)
            if best_seg and best_seg[0] >= 2.4:
                sl, pi, si, p0, p1 = best_seg
                ew = min(3.2, sl - 0.6)
                u0 = 0.5 * (sl - ew)
                chosen_entrances[(pi, si)] = (u0, u0 + ew)
                mx, my = 0.5 * (p0[0] + p1[0]), 0.5 * (p0[1] + p1[1])
                entrances_meta.append(
                    {
                        "mapid": mapid,
                        "level": lv,
                        "pos": [round(mx, 2), round(y0, 2), round(-my, 2)],
                        "width": round(ew, 2),
                    }
                )

        win_sill = 0.72 if mapid in ("04063", "04061") else 0.94
        win_head = min(clear_top - y0 - 0.42, 3.52)
        door_head_main = min(clear_top - y0 - 0.22, 2.80)
        lv_ext_mat = ext_wall_mat

        for pi, sp in enumerate(simplified_fl_polys):
            rings = [sp.exterior] + list(sp.interiors)
            for ri, ring in enumerate(rings):
                coords = list(ring.coords)
                for si in range(len(coords) - 1):
                    p0 = (coords[si][0], coords[si][1])
                    p1 = (coords[si + 1][0], coords[si + 1][1])
                    seg_len = math.hypot(p1[0] - p0[0], p1[1] - p0[1])
                    if seg_len < 0.08:
                        continue
                    if promenades.in_arcade(mapid,p0,p1,lv) or (circulation and circulation.open_edge(p0,p1)):
                        continue
                    if teaching.is_loggia(mapid,p0,p1,lv):
                        continue
                    if tower is not None and tower.covers(LineString([p0,p1])):
                        # Broad ochre panels and narrow glazed corners continue
                        # down the shaft. Keep the existing room and internal door.
                        add_box(m_ext,"clock_ochre",p0,p1,.27,y0,clear_top)
                        add_box(m_ext,"limestone",p0,p1,.48,clear_top-.06,y1+.15)
                        if 1.65 < seg_len < 2.85:
                            add_box(m_ext,"blue_glaze",p0,p1,.32,y0+.15,clear_top-.06)
                            add_box(m_ext,"limestone",p0,p1,.36,y0+2.42,y0+2.51)
                            mid=((p0[0]+p1[0])/2,(p0[1]+p1[1])/2)
                            add_box(m_ext,"bronze",(mid[0]-.048,mid[1]),(mid[0]+.048,mid[1]),.41,y0+.15,clear_top)
                        continue
                    openings = []
                    portal = promenades.library_portal(p0,p1) if mapid=="04063" and lv==1 else None
                    if portal:
                        openings.append((*portal,0.0,door_head_main))
                    elif ri == 0 and (pi, si) in chosen_entrances:
                        u0, u1 = chosen_entrances[(pi, si)]
                        openings.append((u0, u1, 0.0, door_head_main))
                    passage = academic.connector_opening(mapid,p0,p1,lv)
                    if passage is not None and passage>0:
                        openings.append((passage-1.6, passage+1.6, 0, door_head_main))
                    ux, uy = (p1[0] - p0[0]) / seg_len, (p1[1] - p0[1]) / seg_len
                    if passage is None and lv >= 1 and seg_len >= 3.0 and win_head > win_sill + 0.6:
                        margin = 0.60
                        usable = seg_len - 2 * margin
                        is_teach = mapid in academic.TEACH
                        n_wins = max(1, round(usable/3.48) if is_teach else int(usable//4.2))
                        bay = usable / n_wins
                        for wi in range(n_wins):
                            wu0 = margin + wi * bay + 0.22
                            wu1 = margin + (wi + 1) * bay - 0.22
                            if any(sh == 0 and wu0 < b+0.32 and wu1 > a-0.32 for a,b,sh,_ in openings):
                                continue
                            if wu1 - wu0 >= 1.15:
                                openings.append((wu0, wu1, win_sill, win_head))
                                gp0 = (p0[0] + ux * wu0, p0[1] + uy * wu0)
                                gp1 = (p0[0] + ux * wu1, p0[1] + uy * wu1)
                                add_box(m_glass, "glass_teal" if is_teach else "window_glass",
                                        gp0, gp1, 0.04, y0 + win_sill, y0 + win_head)

                                # Projecting sill and dark mullion shade the glazing at street level.
                                add_box(m_ext, "limestone", gp0, gp1, 0.54, y0+win_sill-0.11, y0+win_sill)
                                if mapid in academic.TEACH:
                                    add_box(m_ext,"cream_stone",gp0,gp1,.135,y0+win_head-.51,y0+win_head-.43)
                                mu = (wu0+wu1)/2
                                add_box(m_ext, "cream_stone" if is_teach else "bronze", (p0[0]+ux*(mu-0.055), p0[1]+uy*(mu-0.055)),
                                        (p0[0]+ux*(mu+0.055), p0[1]+uy*(mu+0.055)),
                                        0.18, y0+win_sill, y0+win_head)
                    if ri == 0 and lv >= 1 and seg_len >= 2.4:
                        if mapid in academic.TEACH and lv==1:
                            teaching.plinth(m_ext,p0,p1,openings,y0)
                        add_box(m_ext, "limestone", p0, p1, 0.76, clear_top-0.10, y1+0.03)
                        if (mapid in academic.TEACH or mapid=="04061") and seg_len > 6 and passage is None:
                            count = max(1, round(seg_len/6))
                            for i in range(count+1):
                                u = 0.3 + (seg_len-0.6)*i/count
                                if any(sh == 0 and a-0.5 < u < b+0.5 for a,b,sh,_ in openings):
                                    continue
                                add_box(m_ext, "sand_pillar" if mapid in academic.TEACH else "limestone",
                                        (p0[0]+ux*(u-0.23), p0[1]+uy*(u-0.23)),
                                        (p0[0]+ux*(u+0.23), p0[1]+uy*(u+0.23)), 0.88, y0, clear_top)
                    add_wall_segment_with_openings(
                        m_ext,
                        wall_mat=lv_ext_mat,
                        frame_mat="door_frame",
                        p0=p0,
                        p1=p1,
                        y0=y0,
                        y1=clear_top,
                        thickness=0.24,
                        openings=openings,
                        baseboard_mat="baseboard_dark" if lv >= 1 else None,
                    )

        # 3. Interior room walls + doorways + open wooden doors + baseboards + furniture
        # Deduplicate shared room-to-room partition walls to eliminate coplanar Z-fighting & shrink GLB!
        m_int = scene.create_mesh(f"B{mapid}_L{lv}_IntWalls")
        m_furn = scene.create_mesh(f"B{mapid}_L{lv}_Furniture")
        ext_boundary_buf = unary_union(ext_boundary_lines).buffer(0.35) if ext_boundary_lines else None
        door_head_room = min(clear_top - y0 - 0.25, 2.28)
        emitted_int_walls: List[Tuple[Tuple[float, float], Tuple[float, float], float, float, float]] = []

        def _is_duplicate_shared_wall(a: Tuple[float, float], b: Tuple[float, float]) -> bool:
            dx, dy = b[0] - a[0], b[1] - a[1]
            L = math.hypot(dx, dy)
            if L < 0.12:
                return True
            ux, uy = dx / L, dy / L
            mx, my = 0.5 * (a[0] + b[0]), 0.5 * (a[1] + b[1])
            for wa, wb, wux, wuy, wL in emitted_int_walls:
                if abs(ux * wux + uy * wuy) < 0.985:
                    continue
                # Perpendicular distance from midpoint to existing wall line
                px, py = mx - wa[0], my - wa[1]
                perp = abs(px * (-wuy) + py * wux)
                if perp > 0.24:
                    continue
                # Projection overlap along existing wall
                t0 = (a[0] - wa[0]) * wux + (a[1] - wa[1]) * wuy
                t1 = (b[0] - wa[0]) * wux + (b[1] - wa[1]) * wuy
                ov = min(max(t0, t1), wL + 0.15) - max(min(t0, t1), -0.15)
                if ov >= 0.72 * L:
                    return True
            emitted_int_walls.append((a, b, ux, uy, L))
            return False

        for props, rp in lv_rooms:
            label_str = f"{props.get('name', '')}{props.get('no', '')}"
            if any(k in label_str for k in ("走廊", "过道", "门厅", "大厅", "中庭")):
                continue
            total_rooms += 1
            sp = orient(rp.simplify(0.06, preserve_topology=True), sign=1.0)
            if sp.is_empty or not isinstance(sp, Polygon):
                sp = orient(rp, sign=1.0)

            door_hit = (circulation.door(sp, props, ext_boundary_buf) if circulation else
                        _find_corridor_doorway_on_room(sp, corridor_buf, ext_boundary_buf, door_width=1.28))
            door_edge_idx = -1
            door_opening = None
            door_pos_3d = None
            door_xy = None
            if door_hit is not None:
                rooms_with_doors += 1
                door_edge_idx, du0, du1, door_xy = door_hit
                door_opening = (du0, du1, 0.0, door_head_room)
                door_pos_3d = [round(door_xy[0], 2), round(y0, 2), round(-door_xy[1], 2)]

            coords = list(sp.exterior.coords)
            for si in range(len(coords) - 1):
                p0 = (coords[si][0], coords[si][1])
                p1 = (coords[si + 1][0], coords[si + 1][1])
                seg_len = math.hypot(p1[0] - p0[0], p1[1] - p0[1])
                if seg_len < 0.12:
                    continue
                if ext_boundary_buf is not None:
                    if LineString([p0, p1]).intersection(ext_boundary_buf).length > seg_len * 0.72:
                        continue
                if mapid=="04063" and lv==1 and promenades.library_portal(p0,p1):
                    # The public foyer shares its entrance with the outer wall.
                    continue
                is_door_edge = si == door_edge_idx and door_opening is not None
                if not is_door_edge and _is_duplicate_shared_wall(p0, p1):
                    continue
                add_wall_segment_with_openings(
                    m_int,
                    wall_mat="int_wall",
                    frame_mat="door_frame",
                    p0=p0,
                    p1=p1,
                    y0=y0,
                    y1=clear_top,
                    thickness=0.14,
                    openings=([door_opening] if is_door_edge else
                              circulation.sidelight(m_int, props, p0, p1, y0, sp, door_hit)
                              if circulation else []),
                    baseboard_mat="baseboard_dark",
                    door_leaf_mat="door_wood" if is_door_edge else None,
                    door_swing_inward=1.0,
                )

            lobby = (mapid=="04063" and lv==1 and sp.area>850 and
                     sp.intersects(promenades.lib_box(-35,42,14,53)))
            sample_no = props.get("no")
            if mapid in academic.TEACH and lv==1 and sample_no in teaching.SAMPLES:
                total_furniture += teaching.classroom(m_furn,sample_no,y0,door_xy if circulation else None)
            elif lv >= 1 and not lobby and (mapid not in academic.TEACH or (
                    not props.get("name") and str(props.get("no") or "")[1:2] in ("A","B","C"))):
                total_furniture += add_room_furniture(
                    m_furn, sp, y0, door_xy, bldg_kind=furn_kind, room_name=label_str
                )

            no_raw = str(props.get("no") or "").strip()
            if no_raw.lower() == "null":
                no_raw = ""
            name_raw = str(props.get("name") or "").strip()
            if name_raw.lower() == "null":
                name_raw = ""
            if no_raw or name_raw:
                rc = sp.representative_point()
                rooms_meta.append(
                    {
                        "mapid": mapid,
                        "level": lv,
                        "no": no_raw,
                        "name": name_raw,
                        "dept": str(props.get("dept") or ""),
                        "pos": [round(rc.x, 2), round(y0 + 1.85, 2), round(-rc.y, 2)],
                        "door": door_pos_3d,
                    }
                )

        if lv == 1 and mapid == "04063":
            details.library_square(scene.create_mesh("B04063_L1_Boxue"))
            # Keep the camera and navigation origin at the square entrance.
            x,y=details.lib_point(-10.5,19.1)
            entrances_meta.insert(0,dict(mapid=mapid,level=1,pos=[round(x,2),.21,round(-y,2)],
                                         outward=[.55919,.82904],width=17.9))

        # 4. Recessed corridor ceiling LED strips
        if lv >= 1:
            m_lights = scene.create_mesh(f"B{mapid}_L{lv}_Lights")
            lit = corridor_geom
            if lv==1 and mapid in promenades.BAYS:
                lit = lit.difference(promenades.BAYS[mapid])
            total_lights += add_corridor_ceiling_lights(m_lights, "ceiling_light", lit, clear_top, spacing=7.5)

        if circulation and lv == 6:
            circulation.guards(scene.create_mesh(f"B{mapid}_L{lv}_Stairs"), y0)

        # 5. Walkable 3D stepped stairs + handrails
        next_lv = lv + 1 if lv != -1 else 1
        if lv in stairs_by_lv and next_lv in floors_by_lv and not (mapid=="04001" and lv==6):
            m_stairs = scene.create_mesh(f"B{mapid}_L{lv}_Stairs")
            y_next = level_y(next_lv)
            for _, spoly, treads_m in stairs_by_lv[lv]:
                sinfo = (circulation.build if circulation else add_stepped_stair)(
                    m_stairs, "stair_step", "handrail_metal", spoly, treads_m, y0, y_next
                )
                if sinfo:
                    total_stairs += 1
                    sinfo["mapid"] = mapid
                    sinfo["from_level"] = lv
                    sinfo["to_level"] = next_lv
                    stairs_meta.append(sinfo)

    if mapid in academic.TEACH:
        porches=scene.create_mesh(f"B{mapid}_L1_Arcade")
        for entry in entrances_meta:
            academic.porch(porches,entry)
    if mapid == "04063":
        details.library_front(scene.create_mesh("B04063_Arcade"))

    # 6. Roof node (`B{mid}_Roof`) — true 3D pitched hip roof for 新图书馆 & 教学楼3#, flat for 音乐厅!
    if mapid == "04001":
        above_levels = [lv for lv in above_levels if lv<=6]
    top_lv = max(above_levels)
    y_roof_bot = level_y(top_lv) + floor_h - slab_thick
    y_roof_top = level_y(top_lv) + floor_h
    top_union = unary_union(floors_by_lv[top_lv]).buffer(0)
    if mapid=="04001":
        top_union = top_union.difference(tower.buffer(.52))
    m_roof = scene.create_mesh(f"B{mapid}_Roof")

    # Ceiling underside slab so interior top floor has a real ceiling
    add_extruded_polygon(
        m_roof,
        top_union,
        y_roof_bot,
        y_roof_top,
        wall_mat=ext_wall_mat,
        top_mat=f"roof_{skey}",
        bottom_mat="floor_slab",
        include_top=(mapid == "04063" or not rtype.startswith("hip_")),
        include_bottom=True,
        top_uv_scale=0.25,
    )

    if mapid == "04063" and rtype == "hip_terracotta":
        details.library_roof(m_roof, top_union, y_roof_top)
    elif rtype.startswith("hip_"):
        # True 3D terracotta pitched hip roof over the top floor (and any exposed lower-tier wing roofs!)
        add_pitched_hip_roof(
            m_roof,
            top_union,
            y_eave=y_roof_top,
            roof_mat=rtype,
            eave_mat=f"{rtype}_eave",
            overhang=0.65,
            slope=0.36,
            max_rise=4.6,
        )
        # Also cap exposed setback terrace wings on lower floors (e.g. 教学楼3# L2 wings wider than L3-L6!)
        covered = top_union.union(tower.buffer(.56)) if tower is not None else top_union
        for lv_lower in reversed(above_levels[:-1]):
            u_low = unary_union(floors_by_lv[lv_lower]).buffer(0)
            exposed = u_low.difference(covered.buffer(0.6))
            if mapid in academic.TEACH and not exposed.is_empty:
                cap = level_y(lv_lower) + floor_h
                add_extruded_polygon(m_roof, exposed, cap-slab_thick, cap,
                                     "limestone", "roof_teach", "floor_slab", include_bottom=True)
                # Keep the courtyard terraces flat below the taller wings.
                if lv_lower == 3 and mapid in academic.TEACH[:2]:
                    covered = unary_union([covered,u_low])
                    continue
            if not exposed.is_empty and exposed.area > 35.0:
                add_pitched_hip_roof(
                    m_roof,
                    exposed,
                    y_eave=level_y(lv_lower) + floor_h,
                    roof_mat=rtype,
                    eave_mat=f"{rtype}_eave",
                    overhang=0.45,
                    slope=0.34,
                    max_rise=2.8,
                )
            covered = unary_union([covered, u_low])
    else:
        for p in iter_polygons(top_union):
            sp = orient(p.simplify(0.12, preserve_topology=True), sign=1.0)
            coords = list(sp.exterior.coords)
            for si in range(len(coords) - 1):
                add_box(m_roof, ext_wall_mat, coords[si][:2], coords[si + 1][:2], 0.28, y_roof_top, y_roof_top + 0.90)

    stats = scene.write_glb(out_path)
    return {
        "mapid": mapid,
        "name": bldg_info.get("name", mapid),
        "style": skey,
        "roof": rtype,
        "levels": levels,
        "floor_height": round(floor_h, 3),
        "source_footprint_m2": source_areas,
        "court_cutout_m2": court_area,
        "footprint_m2": {str(k):round(unary_union(v).area,1) for k,v in floors_by_lv.items()},
        "tower_levels": [7,8,9] if mapid=="04001" else [],
        "ground_step": ground_step,
        "level_elevations": {str(lv): round(level_y(lv), 3) for lv in levels},
        "alignment": alignment,
        "total_rooms": total_rooms,
        "rooms_with_auto_doors": rooms_with_doors,
        "door_coverage_pct": round(100.0 * rooms_with_doors / max(total_rooms, 1), 1),
        "stairs_built": total_stairs,
        "inferred_stair_from_levels": inferred,
        "furniture_pieces": total_furniture,
        "corridor_lights": total_lights,
        "entrances": entrances_meta,
        "rooms": rooms_meta,
        "stairs": stairs_meta,
        "glb_stats": stats,
    }


def export_pois(data_dir: str) -> List[dict]:
    poi_path = os.path.join(data_dir, "poi.json")
    if not os.path.exists(poi_path):
        return []
    raw = json.load(open(poi_path, encoding="utf-8"))
    out = []
    for p in raw.get("poi", []):
        try:
            lng = float(p.get("lng") or p.get("lon"))
            lat = float(p.get("lat"))
        except (TypeError, ValueError):
            continue
        ex, ny = to_enu(lng, lat)
        out.append({"name": p.get("name", ""), "address": p.get("address", ""), "pos": [round(ex, 2), 1.5, round(-ny, 2)]})
    return out


def main() -> None:
    import sys
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description="Export MJU 3D Campus (Pitched Roofs + Full GIS Landscape).")
    parser.add_argument("--data-dir", default=DEFAULT_DATA_DIR)
    parser.add_argument("--out-dir", default=DEFAULT_OUT_DIR)
    parser.add_argument("--style", default=DEFAULT_STYLE_PATH)
    parser.add_argument("--indoor", nargs="+", default=DEFAULT_INDOOR_IDS)
    args = parser.parse_args()

    os.makedirs(args.out_dir, exist_ok=True)
    style = load_style(args.style)
    t0 = time.time()

    print(f"[1/3] Exporting MJU v8 campus exterior (pitched roofs, plazas, courts, bridges, treeline) ...")
    ext_glb = os.path.join(args.out_dir, "campus_exterior.glb")
    ext_stats, building_meta, bldg_geom_by_id, ext_extra = export_exterior(
        args.data_dir, ext_glb, args.indoor, style
    )
    print(
        f"  -> campus_exterior.glb: {ext_stats['triangles']:,} tris ({ext_stats['bytes'] / 1024:.1f} KB) | "
        f"pitched_bldgs={ext_extra['pitched_exterior_buildings']}, plazas={ext_extra['plazas']}, "
        f"courts={ext_extra['sports_courts']}, bridges={ext_extra['bridges']}, "
        f"trees={ext_extra['total_trees']}, lamps={len(ext_extra['street_lamps'])}"
    )

    bldg_by_id = {b["mapid"]: b for b in building_meta}
    indoor_reports: Dict[str, dict] = {}
    all_indoor_rooms: List[dict] = []

    print(f"[2/3] Exporting {len(args.indoor)} walkable indoor buildings: {args.indoor} ...")
    for mid in args.indoor:
        binfo = bldg_by_id.get(mid, {"mapid": mid, "name": mid, "height": 15.0})
        in_glb = os.path.join(args.out_dir, f"indoor_{mid}.glb")
        rep = export_indoor_building(
            args.data_dir, in_glb, mid, binfo, bldg_geom_by_id.get(mid), style
        )
        indoor_reports[mid] = {k: v for k, v in rep.items() if k not in ("rooms", "stairs")}
        indoor_reports[mid]["glb_file"] = f"indoor_{mid}.glb"
        indoor_reports[mid]["named_room_count"] = len(rep["rooms"])
        all_indoor_rooms.extend(rep["rooms"])
        gs = rep["glb_stats"]
        al = rep["alignment"]
        al_str = (
            f"ALIGNED dx={al['dx']:+.1f}m dy={al['dy']:+.1f}m ang={al['angle_deg']:+.2f}° IoU {al['raw_iou']:.3f}->{al['aligned_iou']:.3f}"
            if al["applied"]
            else f"OK IoU={al['raw_iou']:.3f}"
        )
        print(
            f"  -> indoor_{mid}.glb ({rep['name']}, roof={rep['roof']}): {al_str} | "
            f"doors={rep['rooms_with_auto_doors']}/{rep['total_rooms']} ({rep['door_coverage_pct']}%), "
            f"stairs={rep['stairs_built']}, furn={rep['furniture_pieces']}, "
            f"{gs['triangles']:,} tris ({gs['bytes'] / 1024:.1f} KB)"
        )

    print("[3/3] Writing campus_meta.json & walk_graph.json ...")
    walk_src = os.path.join(args.data_dir, "walk.json")
    walk_dst = os.path.join(args.out_dir, "walk_graph.json")
    walk_stats = {}
    if os.path.exists(walk_src):
        wk = json.load(open(walk_src, encoding="utf-8"))
        with open(walk_dst, "w", encoding="utf-8") as wf:
            json.dump({"center": wk["center"], "n": wk["n"], "e": wk["e"]}, wf, separators=(",", ":"))
        walk_stats = {"nodes": len(wk["n"]) // 2, "edges": len(wk["e"]) // 3}
        print(f"  -> walk_graph.json: {walk_stats['nodes']:,} nodes, {walk_stats['edges']:,} edges")

    meta = {
        "version": 8,
        "crossings": crossings.records(),
        "planting": ext_extra["planting"],
        "teaching_directories": ext_extra["teaching_directories"],
        "outer_groves": ext_extra["outer_groves"],
        "plan": ext_extra["plan"],
        "origin": {
            "lng": ORIGIN_LNG,
            "lat": ORIGIN_LAT,
            "mx": round(MX, 6),
            "my": round(MY, 6),
            "coord_note": "glTF right-handed Y-up meters (X=East, Y=Up, Z=-North) with TEXCOORD_0. UE5 imports 1m = 100cm.",
        },
        "exterior_glb": "campus_exterior.glb",
        "walk_graph": "walk_graph.json" if walk_stats else None,
        "walk_stats": walk_stats,
        "exterior_stats": ext_stats,
        "landscape_stats": {
            "plazas": ext_extra["plazas"],
            "sports_courts": ext_extra["sports_courts"],
            "bridges": ext_extra["bridges"],
            "total_trees": len(ext_extra["planting"]) or ext_extra["total_trees"],
            "glb_trees": ext_extra["total_trees"],
            "street_lamps": len(ext_extra["street_lamps"]),
            "pitched_buildings": ext_extra["pitched_exterior_buildings"]
            + sum(1 for v in indoor_reports.values() if v.get("roof", "").startswith("hip_")),
        },
        "street_lamps": ext_extra["street_lamps"],
        "indoor_buildings": indoor_reports,
        "buildings": building_meta,
        "indoor_rooms": all_indoor_rooms,
        "pois": export_pois(args.data_dir),
    }
    meta_path = os.path.join(args.out_dir, "campus_meta.json")
    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, separators=(",", ":"))

    print(f"Done in {time.time() - t0:.2f}s -> {args.out_dir}")


if __name__ == "__main__":
    main()
