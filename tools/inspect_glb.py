#!/usr/bin/env python3
"""Inspect GLB files: meshes, triangles, skins/bones, animations, textures."""
import json
import struct
import sys
from pathlib import Path


def read_glb_json(path: Path):
    data = path.read_bytes()
    magic, version, length = struct.unpack("<III", data[:12])
    assert magic == 0x46546C67, "not a GLB"
    off = 12
    while off < length:
        clen, ctype = struct.unpack("<II", data[off:off + 8])
        if ctype == 0x4E4F534A:
            return json.loads(data[off + 8:off + 8 + clen].decode("utf-8"))
        off += 8 + clen
    raise ValueError("no JSON chunk")


def inspect(path: Path):
    g = read_glb_json(path)
    meshes = g.get("meshes", [])
    acc = g.get("accessors", [])
    nodes = g.get("nodes", [])
    skins = g.get("skins", [])
    anims = g.get("animations", [])
    mats = g.get("materials", [])
    texs = g.get("textures", [])
    imgs = g.get("images", [])

    total_tris = 0
    total_verts = 0
    prim_modes = {}
    mesh_rows = []
    for i, m in enumerate(meshes):
        tris = 0
        verts = 0
        for p in m.get("primitives", []):
            mode = p.get("mode", 4)
            prim_modes[mode] = prim_modes.get(mode, 0) + 1
            if "indices" in p:
                n = acc[p["indices"]]["count"]
            else:
                n = acc[p["attributes"]["POSITION"]]["count"]
            verts += acc[p["attributes"]["POSITION"]]["count"]
            if mode == 4:
                tris += n // 3
        total_tris += tris
        total_verts += verts
        mesh_rows.append((m.get("name", f"mesh_{i}"), tris, verts, len(m.get("primitives", []))))

    print(f"\n{'=' * 70}\nFILE: {path.name}  ({path.stat().st_size / 1e6:.2f} MB)")
    print(f"  nodes={len(nodes)} meshes={len(meshes)} materials={len(mats)} textures={len(texs)} images={len(imgs)}")
    print(f"  TOTAL: {total_tris:,} triangles, {total_verts:,} vertices, prim modes={prim_modes}")
    print(f"  skins={len(skins)} animations={len(anims)}")
    for name, tris, verts, prims in sorted(mesh_rows, key=lambda r: -r[1])[:12]:
        print(f"    mesh '{name}': {tris:,} tris, {verts:,} verts, {prims} prims")
    if len(mesh_rows) > 12:
        print(f"    ... +{len(mesh_rows) - 12} more meshes")
    for a in anims[:10]:
        print(f"    anim: '{a.get('name', '?')}' channels={len(a.get('channels', []))}")
    for si, s in enumerate(skins):
        joints = s.get("joints", [])
        names = [nodes[j].get("name", f"node_{j}") for j in joints]
        print(f"  SKIN {si}: {len(joints)} joints")
        for n in names:
            print(f"    bone: {n}")
    mins, maxs = [1e9] * 3, [-1e9] * 3
    for a in acc:
        if a.get("type") == "VEC3" and "min" in a and "max" in a and len(a["min"]) == 3:
            for k in range(3):
                mins[k] = min(mins[k], a["min"][k])
                maxs[k] = max(maxs[k], a["max"][k])
    if mins[0] < 1e8:
        size = [maxs[k] - mins[k] for k in range(3)]
        print(f"  rough bounds size (x,y,z): {size[0]:.2f} x {size[1]:.2f} x {size[2]:.2f}")
    ext = g.get("extensionsUsed", [])
    if ext:
        print(f"  extensions: {ext}")


if __name__ == "__main__":
    for p in sys.argv[1:]:
        inspect(Path(p))
