"""Helpers for original Skystrike game meshes. Run inside Blender."""

from collections import Counter
from pathlib import Path
import math
import json
import struct
import shutil

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[2]
MATERIALS = {
    "hull": ("89949e", 0.1, 0.50),
    "hull_lower": ("737e87", 0.1, 0.50),
    "panel": ("697783", 0.1, 0.50),
    "canopy": ("1a2633", 0, 0.05),
    "radome": ("666e78", 0.1, 0.60),
    "intake": ("414b55", 0.1, 0.50),
    "nozzle": ("6e6a63", 0.9, 0.35),
    "accent": ("b5c1c8", 0.1, 0.50),
}


def setup(stem):
    global OUT
    OUT = ROOT / ".scratch" / "blender" / stem
    OUT.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    for name, (hexcolor, metal, rough) in MATERIALS.items():
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        shader = mat.node_tree.nodes.get("Principled BSDF")
        rgb = [int(hexcolor[i : i + 2], 16) / 255 for i in (0, 2, 4)]
        color = [((c + 0.055) / 1.055) ** 2.4 if c > 0.04045 else c / 12.92 for c in rgb] + [1]
        mat.diffuse_color = color
        shader.inputs["Base Color"].default_value = color
        shader.inputs["Metallic"].default_value = metal
        shader.inputs["Roughness"].default_value = rough


def mesh(name, vertices, faces, zones, smooth=True):
    data = bpy.data.meshes.new(name)
    data.from_pydata(vertices, [], faces)
    for zone in dict.fromkeys(zones):
        data.materials.append(bpy.data.materials[zone])
    for face, zone in zip(data.polygons, zones):
        face.material_index = data.materials.find(zone)
        face.use_smooth = smooth and len(face.vertices) <= 4
    bm = bmesh.new()
    bm.from_mesh(data)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    assert all(v.link_faces for v in bm.verts), name + ": loose vertex"
    assert all(e.is_manifold for e in bm.edges), name + ": open edge"
    bm.to_mesh(data)
    bm.free()
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    return obj


def rings(name, rows, zone, capzone, smooth=True):
    """Skin closed cross-sections. Caps have flat normals."""
    count = len(rows[0])
    faces, zones = [], []
    for i in range(len(rows) - 1):
        for j in range(count):
            a, b = i * count + j, i * count + (j + 1) % count
            faces.append((a, b, b + count, a + count))
            zones.append(zone(i, j))
    faces.extend(
        [tuple(reversed(range(count))), tuple(range((len(rows) - 1) * count, len(rows) * count))]
    )
    return mesh(name, [p for row in rows for p in row], faces, zones + list(capzone), smooth)


def select(objects):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[-1]


def audit(objects):
    # Closed pieces can be individually valid but float clear of the aircraft.
    graph = bpy.context.evaluated_depsgraph_get()
    remaining = {obj.name: BVHTree.FromObject(obj, graph) for obj in objects}
    pending = [remaining.pop(objects[0].name)]
    while pending and remaining:
        part = pending.pop()
        for name, other in list(remaining.items()):
            if part.overlap(other):
                pending.append(remaining.pop(name))
    assert not remaining, f"Disconnected geometry: {list(remaining)}"
    counts, area = Counter(), Counter()
    triangles = 0
    for obj in objects:
        for p in obj.data.polygons:
            zone = obj.data.materials[p.material_index].name
            counts[zone] += 1
            area[zone] += p.area
            triangles += len(p.vertices) - 2
    print(
        "Low triangles:",
        triangles,
        "faces:",
        dict(counts),
        "accent area:",
        area["accent"] / sum(area.values()),
        flush=True,
    )
    assert 15000 <= triangles <= 25000 and set(counts) == MATERIALS.keys()
    assert area["accent"] <= 0.05 * sum(area.values())


def camera(direction, scale):
    scene = bpy.context.scene
    data = bpy.data.cameras.new("inspection")
    cam = bpy.data.objects.new("inspection", data)
    scene.collection.objects.link(cam)
    direction = Vector(direction).normalized()
    cam.location = direction * 40
    cam.rotation_euler = (-direction).to_track_quat("-Z", "Y").to_euler()
    if direction.z == 1:
        cam.rotation_euler = (0, 0, 0)
    data.type = "ORTHO"
    data.ortho_scale = scale
    scene.camera = cam
    return cam


def preview(tag, extent=0):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_WORKBENCH"
    shading = scene.display.shading
    shading.light = "STUDIO"
    shading.color_type = "MATERIAL"
    shading.show_cavity = shading.show_object_outline = True
    shading.cavity_type = "WORLD"
    shading.background_type = "WORLD"
    scene.world = scene.world or bpy.data.worlds.new("Studio")
    scene.world.color = (0.12, 0.14, 0.17)
    scene.render.resolution_x = scene.render.resolution_y = 768
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    tiles = []
    for direction, scale in [
        ((0, 0, 1), 23),
        ((1, 0, 0), 23),
        ((0, -1, 0), 16),
        ((0.78, 1.3, 0.82), 21),
    ]:
        cam = camera(direction, max(scale, extent))
        scene.render.filepath = str(OUT / "view.png")
        bpy.ops.render.render(write_still=True)
        tile = bpy.data.images.load(scene.render.filepath, check_existing=False)
        pixels = np.empty(768 * 768 * 4, dtype=np.float32)
        tile.pixels.foreach_get(pixels)
        tiles.append(pixels.reshape(768, 768, 4))
        bpy.data.images.remove(tile)
        bpy.data.objects.remove(cam, do_unlink=True)
    grid = np.vstack([np.hstack(tiles[2:]), np.hstack(tiles[:2])])
    sheet = bpy.data.images.new(tag, 1536, 1536, alpha=True)
    sheet.pixels.foreach_set(grid.ravel())
    sheet.filepath_raw = str(OUT / (tag + ".png"))
    sheet.file_format = "PNG"
    sheet.save()
    bpy.data.images.remove(sheet)


def unwrap(parts, offsets, angle=72):
    # Unwrap all pieces together into a single atlas before separating bake pairs.
    select(parts)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=0.02)
    bpy.ops.object.mode_set(mode="OBJECT")
    for obj, offset in zip(parts, offsets):
        coords = np.empty(len(obj.data.vertices) * 3, np.float32)
        obj.data.vertices.foreach_get("co", coords)
        coords = coords.reshape(-1, 3)
        attr = obj.data.attributes.new("assembled_position", "FLOAT_VECTOR", "POINT")
        attr.data.foreach_set("vector", coords.ravel())
        obj.data.vertices.foreach_set("co", (coords + offset).ravel())
    select(parts)
    bpy.ops.object.join()
    low = bpy.context.object
    # Freeze the same diagonals for Cycles and glTF.
    mod = low.modifiers.new("Export triangulation", "TRIANGULATE")
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.context.scene.tool_settings.use_uv_select_sync = False
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.select_all(action="DESELECT")
    bpy.ops.uv.select_overlap(extend=False)
    bm = bmesh.from_edit_mesh(low.data)
    uv = bm.loops.layers.uv.active
    for face in bm.faces:
        for loop in face.loops:
            selected = loop.uv_select_vert if hasattr(loop, "uv_select_vert") else loop[uv].select
            assert not selected, "Overlapping UV triangles"
    bpy.ops.object.mode_set(mode="OBJECT")
    return low


def image_data(name, size):
    img = bpy.data.images.new(name, size, size, alpha=False)
    img.colorspace_settings.name = "Non-Color"
    return img


def bake(stem, parts, highs, angle=72):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 24
    scene.render.bake.use_selected_to_active = True
    scene.render.bake.cage_extrusion = 0.046
    scene.render.bake.max_ray_distance = 0.12
    scene.render.bake.margin = 8
    offsets = [np.array([i * 28, 0, 0], np.float32) for i in range(len(parts))]
    # Excluding neighboring pieces during projection prevents them bleeding into thin foils.
    for h, offset in zip(highs, offsets):
        h.location = offset
    low = unwrap(parts, offsets, angle)
    source_mats = {}
    for h in highs:
        for slot in h.material_slots:
            mat = slot.material
            if mat.name not in source_mats:
                source = mat.copy()
                source.name = "Bake " + mat.name
                nodes = source.node_tree.nodes
                shader = nodes.get("Principled BSDF")
                att = nodes.new("ShaderNodeAttribute")
                att.attribute_name = "finish_variation"
                add = nodes.new("ShaderNodeMath")
                add.operation = "ADD"
                add.inputs[1].default_value = MATERIALS[mat.name][2]
                source.node_tree.links.new(att.outputs["Fac"], add.inputs[0])
                source.node_tree.links.new(add.outputs[0], shader.inputs["Roughness"])
                source_mats[mat.name] = source
            slot.material = source_mats[mat.name]
    select([*highs, low])
    targets = {}
    for mat in low.data.materials:
        node = mat.node_tree.nodes.new("ShaderNodeTexImage")
        targets[mat.name] = node
        mat.node_tree.nodes.active = node

    def bake_to(kind, img):
        for node in targets.values():
            node.image = img
        bpy.ops.object.bake(type=kind)
        return img

    normal = bake_to("NORMAL", image_data(stem + "_n", 2048))

    def channel(kind, label):
        img = bake_to(kind, image_data(label, 1024))
        pixels = np.empty(1024 * 1024 * 4, np.float32)
        img.pixels.foreach_get(pixels)
        bpy.data.images.remove(img)
        return pixels[::4]

    rough = channel("ROUGHNESS", "Roughness")
    for name, mat in source_mats.items():
        nodes = mat.node_tree.nodes
        emit = nodes.new("ShaderNodeEmission")
        metal = MATERIALS[name][1]
        emit.inputs["Color"].default_value = (metal, metal, metal, 1)
        mat.node_tree.links.new(emit.outputs[0], nodes.get("Material Output").inputs["Surface"])
    metal = channel("EMIT", "Metallic")
    for mat in source_mats.values():
        nodes = mat.node_tree.nodes
        mat.node_tree.links.new(
            nodes.get("Principled BSDF").outputs[0], nodes.get("Material Output").inputs["Surface"]
        )
    coords = np.empty(len(low.data.vertices) * 3, np.float32)
    attr = low.data.attributes["assembled_position"]
    attr.data.foreach_get("vector", coords)
    low.data.vertices.foreach_set("co", coords)
    low.data.attributes.remove(attr)
    low.data.update()
    for h in highs:
        h.location = (0, 0, 0)
    bpy.context.view_layer.update()
    ao = channel("AO", "Occlusion")
    orm = image_data(stem + "_orm", 1024)
    channels = np.column_stack((ao, rough, metal, np.ones_like(ao))).astype(np.float32)
    orm.pixels.foreach_set(channels.ravel())
    for img in (normal, orm):
        img.pack()
    for mat in low.data.materials:
        mat.node_tree.nodes.remove(targets[mat.name])
        wire_maps(mat, normal, orm)
    for h in highs:
        h.hide_render = True
        h.hide_set(True)
    select([low])
    return low


def wire_maps(mat, normal, orm):
    nodes, link = mat.node_tree.nodes, mat.node_tree.links.new
    shader = nodes.get("Principled BSDF")
    n = nodes.new("ShaderNodeTexImage")
    n.image = normal
    tangent = nodes.new("ShaderNodeNormalMap")
    link(n.outputs["Color"], tangent.inputs["Color"])
    link(tangent.outputs["Normal"], shader.inputs["Normal"])
    packed = nodes.new("ShaderNodeTexImage")
    packed.image = orm
    separate = nodes.new("ShaderNodeSeparateColor")
    link(packed.outputs["Color"], separate.inputs["Color"])
    link(separate.outputs["Green"], shader.inputs["Roughness"])
    link(separate.outputs["Blue"], shader.inputs["Metallic"])
    group = bpy.data.node_groups.get("glTF Material Output")
    if group is None:
        group = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
        group.interface.new_socket(name="Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
    gltf = nodes.new("ShaderNodeGroup")
    gltf.node_tree = group
    link(separate.outputs["Red"], gltf.inputs["Occlusion"])
    for node, xy in (
        (n, (-760, 120)),
        (tangent, (-440, 120)),
        (packed, (-760, -240)),
        (separate, (-440, -240)),
        (gltf, (-200, -390)),
    ):
        node.location = xy


def shaded(extent=24):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 32
    scene.cycles.use_denoising = True
    scene.world = scene.world or bpy.data.worlds.new("Studio")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (0.25, 0.30, 0.37, 1)
    cam = camera((0.70, 1.05, 0.95), extent)
    lights = []
    for pos, power, size in [((3, 6, 12), 1650, 10), ((-8, 1, 6), 1000, 8), ((3, -11, 5), 1800, 7)]:
        light = bpy.data.lights.new("Softbox", "AREA")
        light.energy, light.shape, light.size = power, "DISK", size
        obj = bpy.data.objects.new("Softbox", light)
        scene.collection.objects.link(obj)
        obj.location = pos
        obj.rotation_euler = (-Vector(pos)).to_track_quat("-Z", "Y").to_euler()
        lights.append(obj)
    scene.render.resolution_x, scene.render.resolution_y = 1400, 950
    scene.render.resolution_percentage = 100
    scene.render.filepath = str(OUT / "s3-shaded.png")
    bpy.ops.render.render(write_still=True)
    for obj in [cam, *lights]:
        bpy.data.objects.remove(obj, do_unlink=True)


def burner_report(low, game_length, engines):
    """Measure rim centroids in the same centred and scaled frame as jetTemplate in js/models.js."""
    points = np.asarray([tuple(v.co) for v in low.data.vertices])
    size = points.max(axis=0) - points.min(axis=0)
    center = (points.max(axis=0) + points.min(axis=0)) / 2
    scale = game_length / max(size)
    nozzle = low.data.materials.find("nozzle")
    # Follow the outermost connected can. A plane cut could split a wide centre nozzle.
    neighbours = {}
    for face in low.data.polygons:
        if face.material_index == nozzle:
            for vertex in face.vertices:
                neighbours.setdefault(vertex, set()).update(face.vertices)
    pending = [max(neighbours, key=lambda i: points[i, 0])]
    visited = set()
    while pending:
        vertex = pending.pop()
        if vertex not in visited:
            visited.add(vertex)
            pending.extend(neighbours[vertex] - visited)
    outer = points[sorted(visited)]
    rim = outer[outer[:, 1] < outer[:, 1].min() + 0.075]
    x, y, z = (rim.mean(axis=0) - center) * scale
    values = {"dy": z + 0.12 * size[2] * scale, "dz": -y - (size[1] * scale / 2 - 0.5)}
    if engines > 1:
        values["xw"] = abs(x) / (2 if engines == 3 else 1)
    overrides = {}
    for k, value in values.items():
        rounded = round(round(float(value) * 20) / 20, 2)
        default = 1.1 if k == "xw" else 0
        if abs(rounded - default) > 0.050001:
            overrides[k] = rounded
    print("Burner measurements:", values, "BURN_OVERRIDE:", overrides, flush=True)


def export(low, stem, game_length, engines):
    select([low])
    dest = ROOT / "assets" / "jets" / (stem + ".glb")
    options = dict(
        export_format="GLB",
        export_yup=True,
        export_apply=True,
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
    supported = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
    assert options.keys() <= set(supported), options.keys() - set(supported)
    # Keep the previous game asset intact until a complete export passes its format checks.
    candidate = OUT / (stem + ".glb")
    bpy.ops.export_scene.gltf(filepath=str(candidate), **options)
    data = candidate.read_bytes()
    gltf = json.loads(data[20 : 20 + struct.unpack_from("<I", data, 12)[0]])
    assert len(data) <= 2500000 and len(gltf["images"]) == 2
    assert all(img["mimeType"] == "image/webp" for img in gltf["images"])
    assert {"KHR_draco_mesh_compression", "EXT_texture_webp"} <= set(gltf["extensionsUsed"])
    for mat in gltf["materials"]:
        pbr = mat["pbrMetallicRoughness"]
        assert "baseColorTexture" not in pbr
        assert mat["normalTexture"] and mat["occlusionTexture"] and pbr["metallicRoughnessTexture"]
    triangles = sum(
        gltf["accessors"][p["indices"]]["count"] // 3
        for m in gltf["meshes"]
        for p in m["primitives"]
    )
    assert 15000 <= triangles <= 25000
    print("GLB:", triangles, "triangles,", len(data), "bytes, 2 WebP images", flush=True)
    burner_report(low, game_length, engines)
    shutil.copyfile(candidate, dest)


def pod(name, stations, x, zones, across=32, steps=3):
    """Closed longitudinal loft. Stations give y, radius X/Z, and Z offset."""
    keys = np.asarray(stations)
    ys = np.concatenate(
        [np.linspace(a, b, steps, endpoint=False) for a, b in zip(keys[:-1, 0], keys[1:, 0])]
        + [keys[-1:, 0]]
    )
    # Monotone cubic interpolation softens the canopy without overshooting its stations.
    slopes = np.diff(keys[:, 1:], axis=0) / np.diff(keys[:, 0])[:, None]
    tangent = np.zeros_like(keys[:, 1:])
    tangent[0], tangent[-1] = slopes[0], slopes[-1]
    for i, (a, b) in enumerate(zip(slopes, slopes[1:]), 1):
        np.divide(2 * a * b, a + b, out=tangent[i], where=a * b > 0)
    rows = []
    for y in ys:
        i = min(len(keys) - 2, np.searchsorted(keys[1:, 0], y))
        interval = keys[i + 1, 0] - keys[i, 0]
        t = (y - keys[i, 0]) / interval
        w, h, z = (
            (1 + 2 * t) * (1 - t) ** 2 * keys[i, 1:]
            + t * (1 - t) ** 2 * interval * tangent[i]
            + t * t * (3 - 2 * t) * keys[i + 1, 1:]
            + t * t * (t - 1) * interval * tangent[i + 1]
        )
        rows.append(
            [
                (
                    x + w * math.cos(j * math.tau / across),
                    y,
                    z + h * math.sin(j * math.tau / across),
                )
                for j in range(across)
            ]
        )

    def paint(i, j):
        return zones(ys[i], (j + 0.5) * math.tau / across) if callable(zones) else zones

    return rings(name, rows, paint, (paint(0, 0), paint(len(ys) - 2, 0)))


def foil(name, side, stations, vertical=False, control=True):
    """Spanwise sections: extent, leading Y, trailing Y, datum, half-thickness."""
    keys = np.asarray(stations)
    samples = np.unique(np.r_[np.linspace(keys[0, 0], keys[-1, 0], 13), keys[:, 0]])
    rows = []
    segments = 20
    for s in samples:
        lead, trail, datum, thick = [np.interp(s, keys[:, 0], keys[:, i]) for i in range(1, 5)]
        row = []
        for j in range(segments):
            a = j * math.tau / segments
            chord = (1 - math.cos(a)) * 0.5
            y = lead + (trail - lead) * chord
            camber = thick * math.sin(a) * (1.16 - 0.48 * chord)
            row.append(
                (side * (datum + camber), y, s) if vertical else (side * s, y, datum + camber)
            )
        rows.append(row)

    def zone(i, j):
        span = (samples[i] + samples[i + 1]) * 0.5
        chord = (1 - math.cos((j + 0.5) * math.tau / segments)) * 0.5
        if span > keys[-1, 0] - 0.12:
            return "accent"
        if control and chord > 0.78:
            return "panel"
        return "hull" if vertical or j < segments // 2 else "hull_lower"

    return rings(name, rows, zone, ("hull", "accent"))


def detail_meshes(parts, panel_relief, finish):
    sources = []
    for obj in parts:
        name = obj.name
        high = obj.copy()
        high.data = obj.data.copy()
        high.name = name + " • high"
        bpy.context.collection.objects.link(high)
        detailed = (
            "Mainplane",
            "Chined",
            "Engine fairing",
            "DSI",
            "Canard",
            "All-moving",
            "Petalled",
            "Fin boom",
        )
        if not name.startswith(detailed):
            sources.append(high)
            continue
        # Preserve split normals at lip and end-cap borders as well as smooth flanks.
        corners = high.data.attributes.new("corner_normal", "FLOAT_VECTOR", "CORNER")
        corner_normals = np.empty(len(high.data.loops) * 3, np.float32)
        high.data.corner_normals.foreach_get("vector", corner_normals)
        corners.data.foreach_set("vector", corner_normals)
        attr = high.data.attributes.new("surface_normal", "FLOAT_VECTOR", "POINT")
        normals = np.empty(len(high.data.vertices) * 3, np.float32)
        high.data.vertices.foreach_get("normal", normals)
        attr.data.foreach_set("vector", normals)
        levels = (
            4
            if name.startswith(("Mainplane", "Chined"))
            else (
                3
                if name.startswith(("Engine fairing", "DSI", "Canard", "All-moving", "Petalled"))
                else 1
            )
        )
        sub = high.modifiers.new("Engraving resolution", "SUBSURF")
        sub.subdivision_type = "SIMPLE"
        sub.levels = levels
        select([high])
        bpy.ops.object.modifier_apply(modifier=sub.name)
        data = high.data
        coords = np.empty(len(data.vertices) * 3, np.float32)
        original = np.empty_like(coords)
        data.vertices.foreach_get("co", coords)
        data.attributes["surface_normal"].data.foreach_get("vector", original)
        coords, original = coords.reshape(-1, 3), original.reshape(-1, 3)
        original /= np.maximum(np.linalg.norm(original, axis=1, keepdims=True), 1e-9)
        relief = panel_relief(name, coords)
        gradient = np.zeros_like(coords)
        for axis in range(3):
            delta = np.zeros(3, dtype=np.float32)
            delta[axis] = 0.003
            gradient[:, axis] = (
                panel_relief(name, coords + delta) - panel_relief(name, coords - delta)
            ) / 0.006
        gradient -= np.sum(gradient * original, axis=1, keepdims=True) * original
        corners = np.empty(len(data.loops) * 3, np.float32)
        data.attributes["corner_normal"].data.foreach_get("vector", corners)
        indices = np.empty(len(data.loops), np.int32)
        data.loops.foreach_get("vertex_index", indices)
        shading = corners.reshape(-1, 3) - gradient[indices]
        shading /= np.maximum(np.linalg.norm(shading, axis=1, keepdims=True), 1e-9)
        data.vertices.foreach_set("co", (coords + original * relief[:, None]).ravel())
        data.update()
        data.normals_split_custom_set(shading.tolist())
        data.attributes.remove(data.attributes["corner_normal"])
        data.attributes.remove(data.attributes["surface_normal"])
        wear = finish(name, coords)
        wear -= relief * 1.6
        attr = data.attributes.new("finish_variation", "FLOAT", "POINT")
        attr.data.foreach_set("value", wear)
        sources.append(high)
    print(
        "High triangles:",
        sum(sum(len(p.vertices) - 2 for p in h.data.polygons) for h in sources),
        flush=True,
    )
    return sources


def bake_surface_detail(obj, normal, orm):
    """Rasterize airframe coordinates into existing UVs and layer detail on the prior bake."""
    size = 1024
    mesh = obj.data
    xyz = np.array([tuple(v.co) for v in mesh.vertices], dtype=np.float32)
    uv = np.empty(2 * len(mesh.loops), np.float32)
    mesh.uv_layers.active.data.foreach_get("uv", uv)
    uv = uv.reshape(-1, 2) * size - 0.5
    coords = np.zeros((size, size, 3), np.float32)
    valid = np.zeros((size, size), bool)
    tris = [
        tri
        for tri in mesh.loop_triangles
        if mesh.materials[tri.material_index].name
        in {"hull", "hull_lower", "accent", "panel"}
    ]
    # Evaluate pixel centres in batches to limit scratch memory.
    for start in range(0, len(tris), 512):
        batch = tris[start : start + 512]
        tex = uv[[tuple(t.loops) for t in batch]]
        pos = xyz[[tuple(t.vertices) for t in batch]]
        low = np.maximum(np.ceil(tex.min(1)).astype(int), 0)
        high = np.minimum(np.floor(tex.max(1)).astype(int), size - 1)
        dims = np.maximum(high - low + 1, 0)
        lengths = dims.prod(1)
        idx = np.repeat(np.arange(len(batch)), lengths)
        offset = np.arange(len(idx)) - (lengths.cumsum() - lengths)[idx]
        col = low[idx, 0] + offset % dims[idx, 0]
        row = low[idx, 1] + offset // dims[idx, 0]
        a, b, c = tex.transpose(1, 0, 2)
        dx, dy = col - a[idx, 0], row - a[idx, 1]
        bx, by = (b - a)[idx].T
        cx, cy = (c - a)[idx].T
        det = bx * cy - by * cx
        det[abs(det) < 1e-8] = np.nan
        u, v = (dx * cy - dy * cx) / det, (dy * bx - dx * by) / det
        inside = (u >= 0) & (v >= 0) & (u + v <= 1)
        tri = pos[idx[inside]]
        target = (row[inside], col[inside])
        coords[target] = (
            tri[:, 0]
            + (tri[:, 1] - tri[:, 0]) * u[inside, None]
            + (tri[:, 2] - tri[:, 0]) * v[inside, None]
        )
        valid[target] = True
    assert valid.sum() > 10000
    x, y, z = coords.transpose(2, 0, 1)
    span = abs(x) + 0.37 * z
    chord = y + 0.43 * abs(x)

    def dist(value, pitch):
        return abs((value + pitch / 2) % pitch - pitch / 2)

    edge = np.minimum(dist(span, 1.62), dist(chord, 2.1))
    seam = np.exp(-((edge / 0.038) ** 2))
    studs = np.exp(
        -((dist(chord, 0.23) / 0.035) ** 2 + ((dist(span, 1.62) - 0.105) / 0.034) ** 2)
    )
    relief = (0.17 * studs - 0.24 * seam) * valid
    dv, du = np.gradient(relief)
    streak = np.maximum(np.sin(41 * span + np.sin(0.82 * y) + z), 0) ** 10
    wear = streak * np.exp(-((-chord) % 2.1) * 1.9)

    def pixels(image):
        image.scale(size, size)
        data = np.empty(size * size * 4, np.float32)
        image.pixels.foreach_get(data)
        return data.reshape(size, size, 4)

    n, p = pixels(normal), pixels(orm)
    direction = n[:, :, :3] * 2 - 1
    direction[:, :, 0] -= du
    direction[:, :, 1] -= dv
    direction /= np.maximum(np.linalg.norm(direction, axis=2, keepdims=True), 1e-6)
    n[valid, :3] = direction[valid] * 0.5 + 0.5
    p[:, :, 0] *= 1 - valid * (0.12 * seam + 0.055 * wear)
    p[:, :, 1] += valid * (0.095 * wear + 0.06 * seam + 0.024 * np.sin(8 * span + y))
    for image, values in [(normal, n), (orm, p)]:
        image.pixels.foreach_set(np.clip(values, 0, 1).ravel())
        image.update()
        image.pack()
