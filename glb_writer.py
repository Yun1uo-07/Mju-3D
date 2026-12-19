"""
Zero-external-dependency binary glTF 2.0 (.glb) writer (v2) using numpy.

v2 upgrades:
  - Full TEXCOORD_0 (real-world meter UVs) on every primitive so PBR textures
    tile cleanly in both Three.js and Unreal Engine 5 (1m = 100cm).
  - Emissive factor support (for corridor LED strips, street lamps, lit windows).
  - Clean named material slots ready for UE5 MaterialInstance remapping.

Coordinate convention:
  Right-handed glTF Y-up meters:
    X = East (m)
    Y = Up (m)
    Z = -North (m)
"""

from __future__ import annotations

import json
import struct
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple

import numpy as np


@dataclass
class MaterialSpec:
    name: str
    color: Tuple[float, float, float, float]  # RGBA in [0, 1]
    roughness: float = 0.82
    metallic: float = 0.0
    double_sided: bool = False
    alpha_mode: str = "OPAQUE"  # "OPAQUE" or "BLEND"
    emissive: Optional[Tuple[float, float, float]] = None


def _auto_box_uvs(positions: np.ndarray, normals: np.ndarray) -> np.ndarray:
    """Fallback world-space triplanar/box UV projection in meters."""
    if positions.size == 0:
        return np.empty((0, 2), dtype=np.float32)
    uv = np.empty((len(positions), 2), dtype=np.float32)
    an = np.abs(normals)
    is_y = (an[:, 1] >= an[:, 0]) & (an[:, 1] >= an[:, 2])
    is_x = (~is_y) & (an[:, 0] >= an[:, 2])
    is_z = (~is_y) & (~is_x)

    uv[is_y, 0] = positions[is_y, 0]
    uv[is_y, 1] = -positions[is_y, 2]
    uv[is_x, 0] = -positions[is_x, 2]
    uv[is_x, 1] = positions[is_x, 1]
    uv[is_z, 0] = positions[is_z, 0]
    uv[is_z, 1] = positions[is_z, 1]
    return uv


@dataclass
class MeshBuilder:
    """Accumulates triangles grouped by material name for a single glTF node."""

    name: str
    buckets: Dict[str, List[Tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]]] = field(
        default_factory=dict
    )

    def add_triangles(
        self,
        material: str,
        positions: np.ndarray,
        normals: np.ndarray,
        uvs: Optional[np.ndarray] = None,
        indices: Optional[np.ndarray] = None,
    ) -> None:
        if positions.size == 0:
            return
        pos = np.asarray(positions, dtype=np.float32)
        nrm = np.asarray(normals, dtype=np.float32)
        if uvs is None:
            uv = _auto_box_uvs(pos, nrm)
        else:
            uv = np.asarray(uvs, dtype=np.float32)
        if indices is None:
            idx = np.arange(len(pos), dtype=np.uint32)
        else:
            idx = np.asarray(indices, dtype=np.uint32)
        if idx.size == 0:
            return
        self.buckets.setdefault(material, []).append((pos, nrm, uv, idx))

    def has_geometry(self) -> bool:
        return any(len(v) > 0 for v in self.buckets.values())


class GlbScene:
    def __init__(self) -> None:
        self.materials: Dict[str, MaterialSpec] = {}
        self.meshes: List[MeshBuilder] = []

    def add_material(
        self,
        name: str,
        rgba: Tuple[float, float, float, float],
        roughness: float = 0.82,
        metallic: float = 0.0,
        double_sided: bool = False,
        alpha_mode: str = "OPAQUE",
        emissive: Optional[Tuple[float, float, float]] = None,
    ) -> str:
        self.materials[name] = MaterialSpec(
            name=name,
            color=rgba,
            roughness=roughness,
            metallic=metallic,
            double_sided=double_sided,
            alpha_mode=alpha_mode,
            emissive=emissive,
        )
        return name

    def create_mesh(self, name: str) -> MeshBuilder:
        mb = MeshBuilder(name=name)
        self.meshes.append(mb)
        return mb

    def write_glb(self, out_path: str) -> Dict[str, int]:
        """Serialize scene to a standards-compliant binary glTF 2.0 (.glb) file."""
        bin_chunks: List[bytes] = []
        bin_offset = 0

        buffer_views: List[dict] = []
        accessors: List[dict] = []
        gltf_materials: List[dict] = []
        mat_name_to_idx: Dict[str, int] = {}

        def _mat_to_dict(m: MaterialSpec) -> dict:
            d: dict = {
                "name": m.name,
                "pbrMetallicRoughness": {
                    "baseColorFactor": [float(c) for c in m.color],
                    "metallicFactor": float(m.metallic),
                    "roughnessFactor": float(m.roughness),
                },
                "doubleSided": bool(m.double_sided),
            }
            if m.alpha_mode != "OPAQUE":
                d["alphaMode"] = m.alpha_mode
            if m.emissive is not None:
                d["emissiveFactor"] = [float(c) for c in m.emissive]
            return d

        for m in self.materials.values():
            mat_name_to_idx[m.name] = len(gltf_materials)
            gltf_materials.append(_mat_to_dict(m))

        def append_buffer(data: bytes, target: int) -> int:
            nonlocal bin_offset
            pad = (4 - (len(data) % 4)) % 4
            if pad:
                data = data + b"\x00" * pad
            bv_idx = len(buffer_views)
            buffer_views.append(
                {
                    "buffer": 0,
                    "byteOffset": bin_offset,
                    "byteLength": len(data) - pad,
                    "target": target,
                }
            )
            bin_chunks.append(data)
            bin_offset += len(data)
            return bv_idx

        gltf_meshes: List[dict] = []
        gltf_nodes: List[dict] = []
        total_verts = 0
        total_tris = 0

        for mb in self.meshes:
            if not mb.has_geometry():
                continue
            primitives: List[dict] = []
            for mat_name, parts in mb.buckets.items():
                if mat_name not in mat_name_to_idx:
                    self.add_material(mat_name, (0.78, 0.78, 0.78, 1.0))
                    m = self.materials[mat_name]
                    mat_name_to_idx[mat_name] = len(gltf_materials)
                    gltf_materials.append(_mat_to_dict(m))

                pos_list: List[np.ndarray] = []
                nrm_list: List[np.ndarray] = []
                uv_list: List[np.ndarray] = []
                idx_list: List[np.ndarray] = []
                v_offset = 0
                for pos, nrm, uv, idx in parts:
                    pos_list.append(pos)
                    nrm_list.append(nrm)
                    uv_list.append(uv)
                    idx_list.append(idx + v_offset)
                    v_offset += len(pos)

                all_pos = np.vstack(pos_list).astype(np.float32, copy=False)
                all_nrm = np.vstack(nrm_list).astype(np.float32, copy=False)
                all_uv = np.vstack(uv_list).astype(np.float32, copy=False)
                all_idx = np.concatenate(idx_list).astype(np.uint32, copy=False)

                if all_pos.shape[0] == 0 or all_idx.shape[0] == 0:
                    continue

                total_verts += int(all_pos.shape[0])
                total_tris += int(all_idx.shape[0] // 3)

                pos_bv = append_buffer(all_pos.tobytes(), 34962)
                nrm_bv = append_buffer(all_nrm.tobytes(), 34962)
                uv_bv = append_buffer(all_uv.tobytes(), 34962)
                idx_bv = append_buffer(all_idx.tobytes(), 34963)

                pmin = all_pos.min(axis=0).tolist()
                pmax = all_pos.max(axis=0).tolist()

                pos_acc = len(accessors)
                accessors.append(
                    {
                        "bufferView": pos_bv,
                        "componentType": 5126,
                        "count": int(all_pos.shape[0]),
                        "type": "VEC3",
                        "min": [float(x) for x in pmin],
                        "max": [float(x) for x in pmax],
                    }
                )
                nrm_acc = len(accessors)
                accessors.append(
                    {
                        "bufferView": nrm_bv,
                        "componentType": 5126,
                        "count": int(all_nrm.shape[0]),
                        "type": "VEC3",
                    }
                )
                uv_acc = len(accessors)
                accessors.append(
                    {
                        "bufferView": uv_bv,
                        "componentType": 5126,
                        "count": int(all_uv.shape[0]),
                        "type": "VEC2",
                    }
                )
                idx_acc = len(accessors)
                accessors.append(
                    {
                        "bufferView": idx_bv,
                        "componentType": 5125,
                        "count": int(all_idx.shape[0]),
                        "type": "SCALAR",
                    }
                )

                primitives.append(
                    {
                        "attributes": {
                            "POSITION": pos_acc,
                            "NORMAL": nrm_acc,
                            "TEXCOORD_0": uv_acc,
                        },
                        "indices": idx_acc,
                        "material": mat_name_to_idx[mat_name],
                        "mode": 4,
                    }
                )

            if not primitives:
                continue

            mesh_idx = len(gltf_meshes)
            gltf_meshes.append({"name": mb.name, "primitives": primitives})
            gltf_nodes.append({"name": mb.name, "mesh": mesh_idx})

        bin_blob = b"".join(bin_chunks)
        gltf_doc = {
            "asset": {
                "version": "2.0",
                "generator": "mju-ue5-campus-pipeline-v2",
            },
            "scene": 0,
            "scenes": [{"name": "CampusScene", "nodes": list(range(len(gltf_nodes)))}],
            "nodes": gltf_nodes,
            "meshes": gltf_meshes,
            "materials": gltf_materials,
            "buffers": [{"byteLength": len(bin_blob)}],
            "bufferViews": buffer_views,
            "accessors": accessors,
        }

        json_bytes = json.dumps(gltf_doc, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
        json_pad = (4 - (len(json_bytes) % 4)) % 4
        if json_pad:
            json_bytes += b" " * json_pad

        bin_pad = (4 - (len(bin_blob) % 4)) % 4
        if bin_pad:
            bin_blob += b"\x00" * bin_pad

        total_length = 12 + 8 + len(json_bytes) + 8 + len(bin_blob)
        header = struct.pack("<III", 0x46546C67, 2, total_length)
        json_chunk = struct.pack("<II", len(json_bytes), 0x4E4F534A) + json_bytes
        bin_chunk = struct.pack("<II", len(bin_blob), 0x004E4942) + bin_blob

        with open(out_path, "wb") as f:
            f.write(header)
            f.write(json_chunk)
            f.write(bin_chunk)

        return {
            "nodes": len(gltf_nodes),
            "vertices": total_verts,
            "triangles": total_tris,
            "bytes": total_length,
        }
