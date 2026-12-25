"""Shared mesh, texture, preview and verified export utilities for the asset scripts."""

import json
import math
import struct
from pathlib import Path
import bpy
import numpy as np
from mathutils import Vector
import common

assets = common.ROOT / "assets"
manifest = assets / "MANIFEST.json"
scratch = common.ROOT / ".scratch/blender"


def start(family):
    global out, info, exported_atlases
    exported_atlases = set()
    common.setup(family)
    out = common.OUT
    info = (
        json.loads(manifest.read_text())
        if manifest.exists()
        else dict(version=1, models={}, fx={}, files={})
    )


def ship(path, data, limit):
    assert 0 < len(data) <= limit, (path, len(data), limit)
    dest = assets / path
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(data)
    info["files"][path] = len(data)


def finish():
    total = sum(n for k, n in info["files"].items() if k.startswith(("models/", "fx/")))
    print("Payload:", total, flush=True)
    assert total <= 16000000
    manifest.write_text(json.dumps(info, indent=2, sort_keys=True) + "\n")


def webp(name, pixels):
    """Encode top-down sRGB bytes (or raw data) without applying a look."""
    h, w, c = pixels.shape
    img = bpy.data.images.new(name, w, h, alpha=c == 4, float_buffer=True)
    img.colorspace_settings.name = "Non-Color"
    p = np.ones((h, w, 4), np.float32)
    p[:, :, :c] = np.clip(pixels[::-1], 0, 255) / 255.0
    if c == 4:
        p[:, :, :3] *= p[:, :, 3:]
    img.pixels.foreach_set(p.ravel())
    sc = bpy.context.scene
    sc.view_settings.view_transform = "Raw"
    settings = sc.render.image_settings
    settings.file_format = "WEBP"
    settings.color_mode = "RGBA" if c == 4 else "RGB"
    settings.quality = 86
    path = out / (name + ".webp")
    img.save_render(str(path), scene=sc)
    bpy.data.images.remove(img)
    sc.view_settings.view_transform = "Standard"
    return path


def noise(h, w, ny, nx, rng):
    grid = rng.standard_normal((ny, nx))

    def interp(g, dim, n):
        t = np.arange(n) * g.shape[dim] / n
        a = t.astype(int)
        f = t - a
        f = f * f * (3 - 2 * f)
        if dim == 0:
            f = f[:, None]
        return (
            np.take(g, a, axis=dim) * (1 - f)
            + np.take(g, a + 1, axis=dim, mode="wrap") * f
        )

    return interp(interp(grid, 0, h), 1, w)


def normal(height):
    def delta(i):
        return (np.roll(height, 1, i) - np.roll(height, -1, i)) * 0.5

    n = np.stack([delta(1), -delta(0), np.ones_like(height)], 2)
    return 127.5 + 127.5 * n / np.linalg.norm(n, axis=2, keepdims=True)


def material(name, base, alpha=False, n=None, orm=None):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    bs = tree.nodes.get("Principled BSDF")
    bs.inputs["Roughness"].default_value = 0.82
    im = tree.nodes.new("ShaderNodeTexImage")
    im.image = bpy.data.images.load(str(base))
    tree.links.new(im.outputs[0], bs.inputs["Base Color"])
    if alpha:
        mat.blend_method = "CLIP"
        tree.links.new(im.outputs[1], bs.inputs["Alpha"])

    def load(path):
        m = bpy.data.images.load(str(path))
        m.colorspace_settings.name = "Non-Color"
        return m

    if orm:
        common.wire_maps(mat, load(n), load(orm))
    elif n:
        tex = tree.nodes.new("ShaderNodeTexImage")
        tex.image = load(n)
        conv = tree.nodes.new("ShaderNodeNormalMap")
        tree.links.new(tex.outputs[0], conv.inputs["Color"])
        tree.links.new(conv.outputs[0], bs.inputs["Normal"])
    return mat


def rect(tile, cols=4, rows=4):
    x, y = tile % cols, tile // cols
    return (
        (x + 0.014) / cols,
        1 - (y + 0.986) / rows,
        (x + 0.986) / cols,
        1 - (y + 0.014) / rows,
    )


class Mesh:
    def __init__(self):
        self.v, self.f, self.uv = [], [], []

    def face(self, pts, tile=0, uv=None):
        pts = list(pts)
        count = len(pts)
        self.f.append(tuple(range(len(self.v), len(self.v) + count)))
        self.v.extend(pts)
        u, v, s, t = rect(tile) if isinstance(tile, int) else tile
        if uv is None:
            if count <= 4:
                uv = [(0, 0), (1, 0), (1, 1), (0, 1)][:count]
            else:
                uv = [
                    (
                        0.5 + 0.49 * math.cos(i * math.tau / count),
                        0.5 + 0.49 * math.sin(i * math.tau / count),
                    )
                    for i in range(count)
                ]
        self.uv.extend((u + (s - u) * x, v + (t - v) * y) for x, y in uv)

    def loft(self, rows, tile, cap=None):
        for a, b in zip(rows, rows[1:]):
            for i in range(len(a)):
                self.face(
                    [a[i - 1], a[i], b[i], b[i - 1]],
                    tile(i) if callable(tile) else tile,
                )
        if cap is None:
            cap = tile(0) if callable(tile) else tile
        self.face(reversed(rows[0]), cap)
        self.face(rows[-1], cap)

    def box(self, x, y, z, w, d, h, tile=0, cap=None, top=1):
        self.loft(
            [
                [
                    (x + i * w * k / 2, y + j * d * k / 2, Z)
                    for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))
                ]
                for Z, k in ((z, 1), (z + h, top))
            ],
            tile,
            cap,
        )

    def rod(self, a, b, r, tile=0, sides=8, end=None, cap=None):
        a, b = Vector(a), Vector(b)
        axis = (b - a).normalized()
        u = axis.orthogonal().normalized()
        v = axis.cross(u)
        dirs = [
            u * math.cos(i * math.tau / sides) + v * math.sin(i * math.tau / sides)
            for i in range(sides)
        ]
        self.loft(
            [
                [c + q * rad for q in dirs]
                for c, rad in ((a, r), (b, end if end is not None else r))
            ],
            tile,
            cap,
        )

    def build(self, name, mat, ao=False):
        data = bpy.data.meshes.new(name)
        data.from_pydata(self.v, [], self.f)
        data.materials.append(mat)
        data.uv_layers.new().data.foreach_set(
            "uv", np.asarray(self.uv, np.float32).ravel()
        )
        if ao:
            attr = data.color_attributes.new(
                name="AO", type="BYTE_COLOR", domain="POINT"
            )
            high = max(p[2] for p in self.v)
            for dest, (x, y, z) in zip(attr.data, self.v):
                dest.color = (
                    min(1, 0.42 + 0.5 * z / high + 1.8 * math.hypot(x, y) / high),
                    1,
                    1,
                    1,
                )
        data.update()
        obj = bpy.data.objects.new(name, data)
        bpy.context.collection.objects.link(obj)
        return obj


def parse(data):
    size = struct.unpack_from("<I", data, 12)[0]
    return json.loads(data[20 : 20 + size]), data[28 + size :]


def pack(g, buf):
    meta = json.dumps(g, separators=(",", ":")).encode()
    meta += b" " * (-len(meta) % 4)
    buf += b"\0" * (-len(buf) % 4)
    return (
        struct.pack(
            "<4sIII4s", b"glTF", 2, len(meta) + len(buf) + 28, len(meta), b"JSON"
        )
        + meta
        + struct.pack("<I4s", len(buf), b"BIN\0")
        + buf
    )


def share_atlases(path, g, buf):
    """Keep the family's WebPs beside its GLBs. Geometry stays compressed verbatim."""
    folder = Path(path).parent
    views = g["bufferViews"]
    images = set()
    for image in g["images"]:
        i = image.pop("bufferView")
        images.add(i)
        view = views[i]
        start = view.get("byteOffset", 0)
        data = buf[start : start + view["byteLength"]]
        image["uri"] = image["name"] + ".webp"
        filename = str(folder / image["uri"])
        if filename in exported_atlases:
            assert (assets / filename).read_bytes() == data, filename
        else:
            ship(filename, data, 800000)
            exported_atlases.add(filename)

    # Blender emits only Draco primitives here. Remove the image views and remap
    # compressed payload indices without touching vertices, materials or transforms.
    assert all("bufferView" not in a and "sparse" not in a for a in g["accessors"])
    packed = bytearray()
    remap = {}
    g["bufferViews"] = []
    for i, view in enumerate(views):
        if i in images:
            continue
        start = view.get("byteOffset", 0)
        packed.extend(b"\0" * (-len(packed) % 4))
        remap[i] = len(g["bufferViews"])
        g["bufferViews"].append(dict(view, byteOffset=len(packed)))
        packed.extend(buf[start : start + view["byteLength"]])
    for mesh in g["meshes"]:
        for primitive in mesh["primitives"]:
            draco = primitive["extensions"]["KHR_draco_mesh_compression"]
            draco["bufferView"] = remap[draco["bufferView"]]
    g["buffers"][0]["byteLength"] = len(packed)
    return bytes(packed)


def export(path, objects, limits, limit, mask=False, aliases=None):
    common.select(objects)
    tmp = out / Path(path).name
    bpy.ops.export_scene.gltf(
        filepath=str(tmp),
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_vertex_color="ACTIVE",
        use_selection=True,
        export_animations=False,
        export_cameras=False,
        export_lights=False,
        export_image_format="WEBP",
        export_image_quality=86,
        export_draco_mesh_compression_enable=True,
        export_draco_position_quantization=16,
        export_draco_normal_quantization=12,
        export_draco_texcoord_quantization=14,
    )
    g, buf = parse(tmp.read_bytes())
    assert {"KHR_draco_mesh_compression", "EXT_texture_webp"} <= set(
        g["extensionsUsed"]
    )
    assert all(i["mimeType"] == "image/webp" for i in g["images"])
    if mask:
        for mat in g["materials"]:
            mat.update(alphaMode="MASK", alphaCutoff=0.46, doubleSided=True)
    counts = {}
    for node in g["nodes"]:
        if "mesh" not in node:
            continue
        (p,) = g["meshes"][node["mesh"]]["primitives"]
        assert "KHR_draco_mesh_compression" in p["extensions"]
        if mask:
            assert "COLOR_0" in p["attributes"]
        count = g["accessors"][p["indices"]]["count"] // 3
        counts[node["name"]] = count
        assert 0 < count <= limits[node["name"]], (
            node["name"],
            count,
            limits[node["name"]],
        )
    assert counts.keys() == limits.keys()
    if aliases:
        for node in g["nodes"]:
            node["name"] = aliases.get(node["name"], node["name"])
    if Path(path).parent.name in ("units", "veg"):
        buf = share_atlases(path, g, buf)
    data = pack(g, buf)
    print(path, counts, len(data), flush=True)
    ship(path, data, limit)
    return counts


def render(objects, target, direction, width, path, height=None, samples=4):
    sc = bpy.context.scene
    for ob in sc.objects:
        ob.hide_render = ob not in objects
    sc.render.engine = "CYCLES"
    sc.cycles.samples = samples
    sc.cycles.max_bounces = 2
    sc.cycles.transparent_max_bounces = 24
    sc.cycles.use_denoising = True
    sc.world = sc.world or bpy.data.worlds.new("Studio")
    sc.world.color = (0.46, 0.51, 0.58)
    sc.render.film_transparent = True
    sc.view_settings.view_transform = "Standard"
    sc.render.resolution_x, sc.render.resolution_y = (
        (2048, 1024) if height else (1024, 1024)
    )
    sc.render.resolution_percentage = 100
    sc.render.filepath = str(path)
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    bpy.ops.object.camera_add(
        location=Vector(target) + Vector(direction).normalized() * width * 2
    )
    cam = sc.camera = bpy.context.object
    cam.rotation_euler = (-Vector(direction)).to_track_quat("-Z", "Y").to_euler()
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = width
    cam.data.clip_end = 2000
    bpy.ops.object.light_add(type="SUN", rotation=(0.55, 0.45, -0.4))
    light = bpy.context.object
    light.data.energy = 2.25
    light.data.angle = 0.18
    bpy.ops.render.render(write_still=True)
    for ob in [cam, light]:
        bpy.data.objects.remove(ob, do_unlink=True)


def preview(name, objects):
    bpy.context.view_layer.update()
    points = np.array(
        [
            tuple(ob.matrix_world @ Vector(p))
            for ob in objects
            if ob.type == "MESH"
            for p in ob.bound_box
        ]
    )
    low, high = points.min(0), points.max(0)

    x, y, z = high - low
    bpy.ops.mesh.primitive_cube_add(
        size=1.8, location=(high[0] + 1.35, low[1] - 0.95, low[2] + 0.9)
    )
    cube = bpy.context.object
    m = bpy.data.materials.new("Scale")
    m.diffuse_color = (0.95, 0.32, 0.07, 1)
    cube.data.materials.append(m)
    direction = Vector((0.79, 1, 0.54 if z < max(x, y) else 0.22))
    if z < 1.3 and y > x:
        direction = Vector((1, 0.33, 0.45))
    rot = direction.to_track_quat("Z", "Y")
    pts = np.vstack(
        (points, [tuple(Vector(p) + cube.location) for p in cube.bound_box])
    )
    proj = pts @ np.array(rot.to_matrix())
    mid = (proj.max(0) + proj.min(0)) / 2
    render(
        objects + [cube],
        rot @ Vector(mid),
        direction,
        1.15 * max(np.ptp(proj, axis=0)[:2]),
        out / (name + ".png"),
    )
    bpy.data.objects.remove(cube, do_unlink=True)


def surface_atlas(name, tiles):
    """Pack matching color, tangent-space relief and ORM tiles without edge bleed."""

    def pack_channel(index):
        rows = [
            np.hstack([t[index] for t in tiles[i : i + 4]]) for i in range(0, 16, 4)
        ]
        return np.vstack(rows)

    assert len(tiles) == 16
    return material(
        name,
        webp(name, pack_channel(0)),
        n=webp(name + "_n", pack_channel(1)),
        orm=webp(name + "_orm", pack_channel(2)),
    )


def surface_tile(color, height, rough, metal, ao):
    # Texture borders are inset by rect(), so take derivatives inside each tile.
    return (
        color,
        normal(height),
        np.stack(np.broadcast_arrays(ao, rough, metal), axis=2),
    )
