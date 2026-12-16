"""blender -b --factory-startup --python-exit-code 1 -P scripts/blender/jet_detail.py"""

import sys

sys.dont_write_bytecode = True
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import subprocess

import assetkit as k
import bpy
import common

# Pin the input bake to the handoff base, so repeated invocations never stack weathering.
base = "642ec20b2c7359b8a29ed16ae54b07ab93f914ff"
k.start("jet_detail")
folder = k.out
root = common.ROOT
(folder / "assets/jets").mkdir(parents=True, exist_ok=True)


def extract(g, buf, index):
    view = g["bufferViews"][index]
    offset = view.get("byteOffset", 0)
    return buf[offset : offset + view["byteLength"]]


def build(stem):
    file = "jets/" + stem + ".glb"
    raw = subprocess.check_output(["git", "show", base + ":assets/" + file], cwd=root)
    g, buf = k.parse(raw)
    src = folder / "original.glb"
    src.write_bytes(raw)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(src))
    (ob,) = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    images = {}
    for image in g["images"]:
        path = folder / (image["name"] + ".webp")
        path.write_bytes(extract(g, buf, image["bufferView"]))
        img = bpy.data.images.load(str(path))
        img.colorspace_settings.name = "Non-Color"
        img.name = "detail" + image["name"]
        images[image["name"]] = img
    normal, orm = images[stem + "_n"], images[stem + "_orm"]
    common.bake_surface_detail(ob, normal, orm)
    for mat in ob.data.materials:
        for node in list(mat.node_tree.nodes):
            if node.type not in ["BSDF_PRINCIPLED", "OUTPUT_MATERIAL"]:
                mat.node_tree.nodes.remove(node)
        common.wire_maps(mat, normal, orm)
    # Run the original exporter and all of its checks in staging. Retain only its
    # two new images, avoiding an unnecessary lossy geometry round trip.
    common.ROOT = folder
    try:
        common.export(ob, stem, 44 if stem == "bomber" else 26, 2)
    finally:
        common.ROOT = root
    fresh, encoded = k.parse((folder / "assets" / file).read_bytes())
    replacements = {}
    for image in g["images"]:
        (replacement,) = [
            i for i in fresh["images"] if i["name"].endswith(image["name"])
        ]
        replacements[image["bufferView"]] = extract(
            fresh, encoded, replacement["bufferView"]
        )
    newbuf = bytearray()
    for i, view in enumerate(g["bufferViews"]):
        part = replacements.get(i, extract(g, buf, i))
        newbuf += bytes(-len(newbuf) % 4)
        view.update(byteOffset=len(newbuf), byteLength=len(part))
        newbuf += part
    g["buffers"][0]["byteLength"] = len(newbuf)
    data = k.pack(g, bytes(newbuf))
    count = sum(
        g["accessors"][p["indices"]]["count"] // 3
        for m in g["meshes"]
        for p in m["primitives"]
    )
    assert 15000 <= count <= 25000
    k.preview(stem, [ob])
    k.ship(file, data, len(raw) + 600000)
    k.info["models"][stem] = dict(
        file=file,
        nodes=[n["name"] for n in g["nodes"]],
        tris=[count],
        added_bytes=len(data) - len(raw),
    )
    print(stem, count, len(data), len(data) - len(raw), flush=True)


for path in sorted((k.assets / "jets").glob("*.glb")):
    build(path.stem)
assert (
    sum(m["added_bytes"] for m in k.info["models"].values() if "added_bytes" in m)
    <= 6000000
)
k.finish()
