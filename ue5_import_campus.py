"""
Unreal Engine 5 Editor Python Auto-Import Script for MJU 3D Campus.

How to use (on your GPU PC or remote Parsec/Moonlight workstation):
  1. Create a UE5 Third Person C++ project (UE 5.3 / 5.4 / 5.5) with Python Editor Script Plugin enabled.
  2. Open Output Log -> switch command bar to "Python" (or Tools -> Execute Python Script).
  3. Run:
       py "path/to/Mju-3D/ue5_import_campus.py"
     (Or update OUTPUT_DIR below if you synced the folder elsewhere.)

What this script automates:
  - Imports campus_exterior.glb and indoor_*.glb into /Game/Campus/Meshes/
  - Sets Complex-As-Simple collision on walkable indoor slabs, walls, and stairs
    so a ThirdPersonCharacter can immediately walk in, pass through doorways, and climb stairs
  - Places all imported assets cleanly at World Origin (0, 0, 0) in the active level
  - Spawns labeled room signposts (TextRenderActor) from campus_meta.json
"""

from __future__ import annotations

import json
import os

try:
    import unreal
except ImportError as exc:
    raise RuntimeError(
        "This script must be executed inside Unreal Engine 5 Editor Python environment."
    ) from exc


SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
OUTPUT_DIR = os.path.join(SCRIPT_DIR, "output")
DEST_CONTENT_PATH = "/Game/Campus/Meshes"


def gltf_to_ue_location(pos_gltf):
    """
    Convert glTF right-handed Y-up meters (X=East, Y=Up, Z=-North)
    to UE5 left-handed Z-up centimeters matching UE5 Interchange/glTF importer.
    Verify on first import: if rotated 90 deg, adjust yaw of spawned root actors.
    """
    x, y, z = pos_gltf
    return unreal.Vector(float(x) * 100.0, float(z) * 100.0, float(y) * 100.0)


def import_glb(glb_path: str, dest_subfolder: str, complex_collision: bool) -> list:
    dest = f"{DEST_CONTENT_PATH}/{dest_subfolder}"
    task = unreal.AssetImportTask()
    task.filename = glb_path
    task.destination_path = dest
    task.automated = True
    task.replace_existing = True
    task.save = True

    unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])

    asset_reg = unreal.AssetRegistryHelpers.get_asset_registry()
    assets = asset_reg.get_assets_by_path(dest, recursive=True)
    imported_meshes = []

    for ad in assets:
        obj = ad.get_asset()
        if isinstance(obj, unreal.StaticMesh):
            imported_meshes.append(obj)
            if complex_collision:
                body = obj.get_editor_property("body_setup")
                if body:
                    body.set_editor_property(
                        "collision_trace_flag",
                        unreal.CollisionTraceFlag.CTF_USE_COMPLEX_AS_SIMPLE,
                    )
                    unreal.EditorAssetLibrary.save_loaded_asset(obj)
    return imported_meshes


def spawn_static_meshes(meshes: list, folder_label: str) -> None:
    actor_sub = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    for sm in meshes:
        actor = actor_sub.spawn_actor_from_object(
            sm, unreal.Vector(0.0, 0.0, 0.0), unreal.Rotator(0.0, 0.0, 0.0)
        )
        if actor:
            actor.set_actor_label(sm.get_name())
            actor.set_folder_path(folder_label)


def spawn_room_labels(meta: dict, max_labels: int = 120) -> None:
    actor_sub = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    count = 0
    for r in meta.get("indoor_rooms", []):
        if count >= max_labels:
            break
        label = r.get("no") or r.get("name")
        if not label:
            continue
        loc = gltf_to_ue_location(r["pos"])
        actor = actor_sub.spawn_actor_from_class(unreal.TextRenderActor, loc, unreal.Rotator(0, 0, 0))
        if actor:
            comp = actor.get_component_by_class(unreal.TextRenderComponent)
            if comp:
                comp.set_text(unreal.Text(label))
                comp.set_world_size(32.0)
                comp.set_horizontal_alignment(unreal.HorizTextAligment.EHTA_CENTER)
            actor.set_actor_label(f"Room_{r['mapid']}_{label}")
            actor.set_folder_path(f"Campus/Labels/{r['mapid']}")
            count += 1


def run() -> None:
    meta_path = os.path.join(OUTPUT_DIR, "campus_meta.json")
    if not os.path.exists(meta_path):
        unreal.log_error(f"Missing {meta_path}. Run export_campus_3d.py first.")
        return

    meta = json.load(open(meta_path, encoding="utf-8"))

    ext_glb = os.path.join(OUTPUT_DIR, meta["exterior_glb"])
    if os.path.exists(ext_glb):
        unreal.log(f"Importing exterior: {ext_glb}")
        ext_meshes = import_glb(ext_glb, "Exterior", complex_collision=True)
        spawn_static_meshes(ext_meshes, "Campus/Exterior")

    for mid, info in meta.get("indoor_buildings", {}).items():
        in_glb = os.path.join(OUTPUT_DIR, info["glb_file"])
        if os.path.exists(in_glb):
            unreal.log(f"Importing walkable indoor building {mid}: {in_glb}")
            in_meshes = import_glb(in_glb, f"Indoor_{mid}", complex_collision=True)
            spawn_static_meshes(in_meshes, f"Campus/Indoor_{mid}")

    spawn_room_labels(meta)
    unreal.log("MJU 3D Campus import complete! Press Play (Alt+P) to walk inside.")


if __name__ == "__main__":
    run()
