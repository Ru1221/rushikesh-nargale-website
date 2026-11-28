"""One continuous office gallery, walked through by the camera on the home page.

    blender -b --factory-startup --disable-autoexec --python scripts/gallery/gallery.py -- preview
    blender ... -- stills            # the six places the camera stops, full quality
    blender ... -- walk [from to]    # the frames in between (resumes: existing frames are skipped)

Furniture, plants and surfaces are CC0 assets from polyhaven.com, expected in ../tools/polyhaven
(or the folder in POLYHAVEN_DIR). Screens show this site's own demo recordings and logo.
"""
import json
import math
import os
import pathlib
import sys
import time

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

SITE = pathlib.Path(__file__).resolve().parents[2]
ASSETS = pathlib.Path(os.environ.get("POLYHAVEN_DIR", SITE.parent / "tools" / "polyhaven"))
OUT = SITE / "public" / "gallery"

L = 7.0          # depth of one room
HALF = 5.0       # half width of the gallery
H = 3.9          # ceiling height
STEPS = 32       # frames between two stops
LENS = 21.0

ZONES = [
    {"key": "lobby", "wall": "walnut", "floor": "stone", "screens": []},
    {"key": "ai", "wall": "umber", "floor": "parquet",
     "screens": [("ai-chatbots", "01"), ("ai-voice-agents", "02"), ("ai-agents", "03"), ("document-ai", "04"), ("ai-automation", "17")]},
    {"key": "estimation", "wall": "stone", "floor": "planks", "screens": [("ai-estimation", "05"), ("ai-tender-agent", "06")]},
    {"key": "accounts", "wall": "marble", "floor": "parquet",
     "screens": [("accounts-automation", "07"), ("tally-integration", "09"), ("zoho-automation", "10"), ("accounting-tally-services", "08"), ("mis-reports", "14")]},
    {"key": "hrsales", "wall": "clay", "floor": "planks", "screens": [("hr-automation", "11"), ("sales-automation", "12"), ("appointment-automation", "13")]},
    {"key": "software", "wall": "walnut", "floor": "stone",
     "screens": [("business-automation", "16"), ("custom-software", "19"), ("software-integration", "18"), ("workflow-automation", "15"), ("website-development", "21")]},
]


def side(i):
    """Which side of room i has the opening to the next room: right, left, right..."""
    return 1 if i % 2 == 0 else -1


def lin(h):
    h = h.lstrip("#")
    return tuple(((int(h[i:i + 2], 16) / 255) ** 2.2) for i in (0, 2, 4)) + (1.0,)


# ---------------------------------------------------------------- materials
MATS = {}


def material(name, colour="#888888", rough=0.5, metal=0.0, texture=None, scale=1.0, tint=None, emit=None, strength=0.0, rough_scale=1.0):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = lin(colour)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if texture:
        folder = ASSETS / texture
        coord = nt.nodes.new("ShaderNodeTexCoord")
        mapping = nt.nodes.new("ShaderNodeMapping")
        mapping.inputs["Scale"].default_value = (scale, scale, scale)
        geo = nt.nodes.new("ShaderNodeNewGeometry")
        nt.links.new(geo.outputs["Position"], mapping.inputs["Vector"])

        def image(kind, data=False):
            files = sorted(folder.rglob(f"*_{kind}_*.jpg")) + sorted(folder.rglob(f"*{kind}*.jpg"))
            if not files:
                return None
            n = nt.nodes.new("ShaderNodeTexImage")
            n.image = bpy.data.images.load(str(files[0]), check_existing=True)
            if data:
                n.image.colorspace_settings.name = "Non-Color"
            n.projection, n.projection_blend = "BOX", 0.15
            nt.links.new(mapping.outputs["Vector"], n.inputs["Vector"])
            return n

        diff, rg = image("diff"), image("rough", True)
        if diff:
            out = diff.outputs["Color"]
            if tint:
                mix = nt.nodes.new("ShaderNodeMix")
                mix.data_type, mix.blend_type = "RGBA", "MULTIPLY"
                mix.inputs[0].default_value = 1.0
                nt.links.new(out, mix.inputs[6])
                mix.inputs[7].default_value = lin(tint)
                out = mix.outputs[2]
            nt.links.new(out, bsdf.inputs["Base Color"])
            bump = nt.nodes.new("ShaderNodeBump")
            bump.inputs["Strength"].default_value = 0.25
            bump.inputs["Distance"].default_value = 0.02
            nt.links.new(diff.outputs["Color"], bump.inputs["Height"])
            nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
        if rg:
            mul = nt.nodes.new("ShaderNodeMath")
            mul.operation = "MULTIPLY"
            mul.inputs[1].default_value = rough_scale
            nt.links.new(rg.outputs["Color"], mul.inputs[0])
            nt.links.new(mul.outputs[0], bsdf.inputs["Roughness"])
    if emit:
        bsdf.inputs["Emission Color"].default_value = lin(emit)
        bsdf.inputs["Emission Strength"].default_value = strength
    MATS[name] = m
    return m


def surfaces():
    material("parquet", texture="herringbone_parquet", scale=0.55, tint="#c2ab98", rough_scale=0.8)
    material("planks", texture="wood_floor", scale=0.45, tint="#b99a7c", rough_scale=0.6)
    material("stone", texture="stone_tiles_02", scale=0.4, tint="#b9a794", rough_scale=0.5)
    material("walnut", texture="walnut_veneer_02", scale=0.55, tint="#c9a183", rough_scale=0.8)
    material("marble", texture="marble_01", scale=0.35, tint="#8d7b6c", rough_scale=0.35)
    material("umber", texture="painted_plaster_wall", scale=0.4, tint="#6d4a38")
    material("clay", texture="painted_plaster_wall", scale=0.4, tint="#9a5c43")
    material("plaster", texture="painted_plaster_wall", scale=0.35, tint="#b3a291")
    material("ceiling", colour="#6f655c", rough=0.9)
    material("linen", texture="rough_linen", scale=0.9, tint="#b7a592")
    material("leather", texture="brown_leather", scale=0.9)
    material("black", colour="#0d0b0a", rough=0.35, metal=0.4)
    material("brass", colour="#b58a50", rough=0.25, metal=1.0)
    material("slot", colour="#000000", emit="#ffd9ad", strength=7.0)
    material("cove", colour="#000000", emit="#ffbd7a", strength=5.0)


# ---------------------------------------------------------------- geometry
def box(x0, y0, z0, x1, y1, z1, mat, bevel=0.008):
    mesh = bpy.data.meshes.new("box")
    v = [(x, y, z) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)]
    f = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]
    mesh.from_pydata(v, [], f)
    mesh.materials.append(MATS[mat])
    o = bpy.data.objects.new("box", mesh)
    bpy.context.scene.collection.objects.link(o)
    if bevel and min(x1 - x0, y1 - y0, z1 - z0) > bevel * 3:
        mod = o.modifiers.new("bevel", "BEVEL")
        mod.width, mod.segments = bevel, 2
    return o


def picture(name, path, centre, width, height, strength, facing="-y"):
    """A flat screen showing an image. facing: the direction its front looks (-y, +x or -x)."""
    cx, cy, cz = centre
    w, h = width / 2, height / 2
    if facing == "-y":
        v = [(cx - w, cy, cz - h), (cx + w, cy, cz - h), (cx + w, cy, cz + h), (cx - w, cy, cz + h)]
    elif facing == "-x":
        v = [(cx, cy + w, cz - h), (cx, cy - w, cz - h), (cx, cy - w, cz + h), (cx, cy + w, cz + h)]
    else:
        v = [(cx, cy - w, cz - h), (cx, cy + w, cz - h), (cx, cy + w, cz + h), (cx, cy - w, cz + h)]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(v, [], [(0, 1, 2, 3)])
    uv = mesh.uv_layers.new()
    for i, c in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]):
        uv.data[i].uv = c
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(str(path), check_existing=True)
    bsdf.inputs["Base Color"].default_value = (0, 0, 0, 1)
    bsdf.inputs["Roughness"].default_value = 0.12
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = strength
    mesh.materials.append(m)
    o = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(o)
    return o


def area(loc, size_x, size_y, power, colour="#ffd2a1", rot=(0, 0, 0)):
    d = bpy.data.lights.new("area", "AREA")
    d.shape, d.size, d.size_y, d.energy, d.color = "RECTANGLE", size_x, size_y, power, lin(colour)[:3]
    o = bpy.data.objects.new("area", d)
    o.location, o.rotation_euler = loc, rot
    o.visible_camera = False
    bpy.context.scene.collection.objects.link(o)


def spot(loc, target, power, angle=58, blend=0.7, colour="#ffc88f"):
    d = bpy.data.lights.new("spot", "SPOT")
    d.energy, d.spot_size, d.spot_blend, d.color, d.shadow_soft_size = power, math.radians(angle), blend, lin(colour)[:3], 0.05
    o = bpy.data.objects.new("spot", d)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(o)


# ---------------------------------------------------------------- downloaded models
LIB = {}
WIDTHS = {}


def library(asset):
    if asset not in LIB:
        blend = next((ASSETS / asset).glob("*.blend"))
        with bpy.data.libraries.load(str(blend), link=False) as (src, dst):
            dst.objects = list(src.objects)
        LIB[asset] = [o for o in dst.objects if o is not None and o.type == "MESH" and not o.name.startswith("Sphere_stash")]
    return LIB[asset]


def place(asset, x, y, z=0.0, turn=0.0, scale=1.0, only=None):
    """Puts a copy of a model with its footprint centred on (x, y) and its bottom at z."""
    objs = [o for o in library(asset) if only is None or o.name.endswith(only)]
    assert objs, (asset, only)
    pts = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]
    lo = Vector([min(p[i] for p in pts) for i in range(3)])
    hi = Vector([max(p[i] for p in pts) for i in range(3)])
    pivot = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
    root = bpy.data.objects.new(asset, None)
    bpy.context.scene.collection.objects.link(root)
    root.location, root.rotation_euler, root.scale = (x, y, z), (0, 0, math.radians(turn)), (scale,) * 3
    for o in objs:
        c = o.copy()
        bpy.context.scene.collection.objects.link(c)
        world = o.matrix_world.copy()
        c.parent = root
        c.matrix_parent_inverse.identity()
        world.translation -= pivot
        c.matrix_basis = world
    return root


# ---------------------------------------------------------------- the building
def shell():
    total = L * len(ZONES)
    for i, zone in enumerate(ZONES):
        y0 = L * i
        box(-HALF, y0, -0.2, HALF, y0 + L, 0.0, zone["floor"], bevel=0)
    box(-HALF, -3.0, -0.2, HALF, 0.0, 0.0, ZONES[0]["floor"], bevel=0)
    box(-HALF - 0.2, -3.0, H, HALF + 0.2, total + 0.4, H + 0.2, "ceiling", bevel=0)
    box(-HALF, -3.2, 0, HALF, -3.0, H, "plaster", bevel=0)
    for s in (-1, 1):
        a, b = sorted((s * HALF, s * (HALF + 0.2)))
        box(a, -3.0, 0, b, total + 0.4, H, "plaster", bevel=0)
    box(-HALF, total + 0.3, 0, HALF, total + 0.5, H, "walnut", bevel=0)

    for i, zone in enumerate(ZONES):
        y0, y1, s = L * i, L * i + L, side(i)
        edge = s * 2.35
        a, b = sorted((-s * HALF, edge))
        box(a, y1, 0, b, y1 + 0.3, H, zone["wall"], bevel=0.015)
        a, b = sorted((edge, s * HALF))
        box(a, y1, 3.05, b, y1 + 0.3, H, zone["wall"], bevel=0.015)
        box(edge - 0.03, y1 - 0.02, 0, edge + 0.03, y1 + 0.32, 3.07, "brass")
        # light along the foot and the head of the feature wall
        a, b = sorted((-s * HALF, edge))
        box(a + 0.05, y1 - 0.03, 3.78, b - 0.05, y1 - 0.005, 3.82, "cove", bevel=0)
        box(a + 0.05, y1 - 0.02, 0.02, b - 0.05, y1 - 0.004, 0.045, "cove", bevel=0)
        # timber fins on the wall opposite the opening
        wx = -s * (HALF - 0.06)
        for k in range(18):
            fy = y0 + 0.6 + k * 0.22
            box(wx - 0.05, fy, 0, wx + 0.05, fy + 0.07, H, "walnut")
        # ceiling: two light slots and a wash of spotlights on the feature wall
        for sx in (-2.2, 1.9):
            box(sx - 0.035, y0 + 0.9, H - 0.012, sx + 0.035, y0 + L - 1.4, H - 0.004, "slot", bevel=0)
            area((sx, y0 + L * 0.42, H - 0.06), 0.3, 4.0, 38)
        for sx in (-s * 4.3, -s * 2.9, -s * 1.2, s * 0.5, s * 1.7):
            spot((sx, y1 - 0.85, H - 0.08), (sx, y1 - 0.05, 1.5), 55)
        area((-s * 4.6, y0 + 3.0, 2.2), 2.4, 2.0, 18, "#ffdfc0", rot=(0, math.radians(90) * -s, 0))
        spot((s * 3.7, y1 + 0.9, H - 0.1), (s * 3.7, y1 + 0.2, 0.0), 90, angle=80)


def screens(i, zone):
    """Wall screens for the room's services. Returns [(slug, clip, centre)]."""
    y, s = L * i + L, side(i)
    mid = -s * 1.05
    n = len(zone["screens"])
    ratio = 472 / 960
    if n == 2:
        layout = [(mid - 1.28, 2.0, 2.4), (mid + 1.28, 2.0, 2.4)]
    elif n == 3:
        layout = [(mid, 2.05, 2.7), (mid - 2.28, 2.05, 1.6), (mid + 2.28, 2.05, 1.6)]
    else:
        layout = [(mid, 2.05, 2.7), (mid - 2.28, 2.52, 1.6), (mid - 2.28, 1.58, 1.6), (mid + 2.28, 2.52, 1.6), (mid + 2.28, 1.58, 1.6)]
    out = []
    for (slug, clip), (x, z, w) in zip(zone["screens"], layout):
        hgt = w * ratio
        box(x - w / 2 - 0.035, y - 0.07, z - hgt / 2 - 0.035, x + w / 2 + 0.035, y - 0.002, z + hgt / 2 + 0.035, "black")
        picture(slug, SITE / "public" / "office" / "screens" / f"{clip}.webp", (x, y - 0.073, z), w, hgt, 0.85)
        WIDTHS[slug] = (w, hgt)
        out.append((slug, clip, Vector((x, y - 0.073, z))))
    return out


def furnish(i, zone):
    y0, y1, s = L * i, L * i + L, side(i)
    near = -s          # the side away from the way out
    key = zone["key"]
    if key == "lobby":
        x = near * 1.05
        box(x - 1.45, y1 - 2.0, 0.08, x + 1.45, y1 - 1.35, 1.02, "walnut", bevel=0.03)
        box(x - 1.58, y1 - 2.1, 1.02, x + 1.58, y1 - 1.27, 1.09, "marble", bevel=0.012)
        box(x - 1.38, y1 - 2.012, 0.09, x + 1.38, y1 - 1.99, 0.115, "cove", bevel=0)
        lw, lh = 2.15, 2.15 * 849 / 1156
        box(x - lw / 2 - 0.04, y1 - 0.075, 2.35 - lh / 2 - 0.04, x + lw / 2 + 0.04, y1 - 0.002, 2.35 + lh / 2 + 0.04, "brass")
        picture("logo", SITE / "public" / "brand" / "rushitech-logo.jpg", (x, y1 - 0.078, 2.35), lw, lh, 0.62)
        for dx in (-0.8, 0.0, 0.8):
            place("modern_ceiling_lamp_01", x + dx, y1 - 1.7, H - 0.95)
            area((x + dx, y1 - 1.7, H - 1.0), 0.16, 0.16, 9)
        place("sofa_03", near * 4.0, y0 + 4.5, turn=70 * s)
        place("coffee_table_round_01", near * 2.75, y0 + 4.1, scale=0.7)
        place("ceramic_vase_01", near * 2.75, y0 + 4.1, 0.34)
        place("potted_plant_01", near * 4.35, y1 - 0.75, scale=1.7)
        place("potted_plant_02", s * 1.75, y1 - 0.75, scale=1.35, turn=40)
    else:
        mid = -s * 1.05
        place("modern_wooden_cabinet", mid, y1 - 0.38, scale=0.95)
        place("ceramic_vase_01", mid - 0.85, y1 - 0.38, 0.65, scale=0.9)
        place("ceramic_vase_02", mid - 0.55, y1 - 0.38, 0.65, scale=0.8)
        place("brass_vase_03", mid + 0.5, y1 - 0.36, 0.65, scale=1.4)
        place("potted_plant_04", mid + 0.85, y1 - 0.38, 0.65, scale=1.2)
        place("potted_plant_01", s * 2.05, y1 - 0.5, scale=0.78, turn=i * 70)

    if key == "ai":
        place("sofa_02", near * 3.75, y0 + 4.9, turn=62 * s, scale=1.15)
        place("modern_coffee_table_01", near * 2.75, y0 + 4.35, turn=62 * s)
        place("throw_pillows_01", near * 3.85, y0 + 4.95, 0.45, turn=62 * s, scale=0.6)
        place("book_encyclopedia_set_01", near * 2.75, y0 + 4.35, 0.4, turn=62 * s)
        place("potted_plant_02", near * 4.4, y0 + 6.2, scale=1.8)
    elif key == "estimation":
        place("round_wooden_table_01", near * 3.2, y0 + 4.7, scale=0.85)
        for ang in (30, 150, 270):
            a = math.radians(ang)
            place("dining_chair_02", near * 3.2 + math.cos(a) * 0.9, y0 + 4.7 + math.sin(a) * 0.9, turn=ang - 90)
        place("ceramic_vase_02", near * 3.2, y0 + 4.7, 0.85)
        place("modern_ceiling_lamp_01", near * 3.2, y0 + 4.7, H - 0.95)
        area((near * 3.2, y0 + 4.7, H - 1.0), 0.18, 0.18, 22)
        place("potted_plant_01", near * 4.45, y0 + 6.2, scale=1.7)
    elif key == "accounts":
        place("steel_frame_shelves_03", near * 4.5, y0 + 5.4, turn=90 * s)
        place("mid_century_lounge_chair", near * 3.2, y0 + 4.6, turn=40 * s)
        place("side_table_tall_01", near * 3.85, y0 + 4.0)
        place("brass_vase_03", near * 3.85, y0 + 4.0, 0.76, scale=1.6)
        place("potted_plant_02", near * 2.55, y0 + 6.3, scale=1.2)
    elif key == "hrsales":
        place("coffee_table_round_01", near * 3.15, y0 + 4.55, scale=0.85)
        place("modern_arm_chair_01", near * 4.2, y0 + 4.8, turn=75 * s)
        place("modern_arm_chair_01", near * 3.3, y0 + 5.65, turn=15 * s)
        place("mid_century_lounge_chair", near * 4.0, y0 + 3.5, turn=125 * s)
        place("ceramic_vase_01", near * 3.15, y0 + 4.55, 0.42)
        place("potted_plant_01", near * 4.5, y0 + 6.3, scale=1.9)
    elif key == "software":
        place("wooden_display_shelves_01", near * 4.6, y0 + 4.4, turn=90 * s, scale=1.3)
        place("wooden_display_shelves_01", near * 4.6, y0 + 5.9, turn=90 * s, scale=1.3)
        place("book_encyclopedia_set_01", near * 4.55, y0 + 4.4, 2.03, turn=90 * s)
        place("ceramic_vase_01", near * 4.55, y0 + 5.9, 2.03)
        place("sofa_02", near * 3.25, y0 + 4.5, turn=55 * s)
        place("bar_chair_round_01", s * 1.5, y1 - 1.4)
        place("potted_plant_02", near * 2.4, y0 + 6.35, scale=1.15)


# ---------------------------------------------------------------- the walk
def stop_view(i):
    s = side(i)
    return Vector((s * 0.55, L * i + 0.75, 1.62)), Vector((-s * 0.85, L * i + L, 1.62))


def catmull(p0, p1, p2, p3, t):
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3)


def walk_view(i, u):
    """Camera between stop i and stop i+1, u from 0 to 1: round the wall through the opening."""
    s, y = side(i), L * i
    a, ta = stop_view(i)
    b, tb = stop_view(i + 1)
    pos = [a, Vector((s * 2.7, y + 4.3, 1.6)), Vector((s * 3.65, y + L + 0.15, 1.6)), Vector((s * 2.0, y + L + 0.85, 1.61)), b]
    aim = [ta, Vector((s * 2.6, y + L + 0.5, 1.55)), Vector((s * 2.8, y + L + 4.5, 1.5)), Vector((s * 1.4, y + 2 * L - 0.5, 1.58)), tb]
    u = u * u * (3 - 2 * u)
    k = min(int(u * 4), 3)
    t = u * 4 - k

    def along(p):
        ext = [p[0] * 2 - p[1]] + p + [p[-1] * 2 - p[-2]]
        return catmull(ext[k], ext[k + 1], ext[k + 2], ext[k + 3], t)

    return along(pos), along(aim)


def point_camera(cam, pos, target):
    cam.location = pos
    cam.rotation_euler = (target - pos).to_track_quat("-Z", "Y").to_euler()


def setup(width, height, samples):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = samples
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.03
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = "OPENIMAGEDENOISE"
    sc.cycles.max_bounces, sc.cycles.diffuse_bounces, sc.cycles.glossy_bounces = 6, 3, 3
    sc.cycles.sample_clamp_indirect = 6.0
    sc.cycles.use_light_tree = True
    sc.render.use_persistent_data = True
    sc.render.resolution_x, sc.render.resolution_y = width, height
    sc.render.image_settings.file_format = "WEBP"
    sc.render.image_settings.quality = 84
    sc.view_settings.view_transform = "AgX"
    try:
        sc.view_settings.look = "AgX - Medium High Contrast"
    except TypeError:
        pass
    sc.view_settings.exposure = 0.75


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    world = bpy.data.worlds.new("w")
    sc.world = world
    world.use_nodes = True
    bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs["Color"].default_value = (0.01, 0.008, 0.006, 1)
    surfaces()
    shell()
    marks = []
    for i, zone in enumerate(ZONES):
        marks.append(screens(i, zone) if zone["screens"] else [])
        furnish(i, zone)
    cam_data = bpy.data.cameras.new("cam")
    cam_data.lens, cam_data.sensor_width = LENS, 36
    cam = bpy.data.objects.new("cam", cam_data)
    sc.collection.objects.link(cam)
    sc.camera = cam
    return sc, cam, marks


def render(sc, path):
    sc.render.filepath = str(path)
    started = time.time()
    bpy.ops.render.render(write_still=True)
    print(f"FRAME {path.name} {time.time() - started:.0f}s", flush=True)


def project(sc, cam, point):
    v = world_to_camera_view(sc, cam, point)
    return round(v.x * 100, 2), round((1 - v.y) * 100, 2)


def main():
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else ["preview"]
    mode = args[0]
    OUT.mkdir(parents=True, exist_ok=True)
    sc, cam, marks = build()
    if mode in ("preview", "stills"):
        setup(640, 360, 24) if mode == "preview" else setup(1920, 1080, 56)
        info = []
        for i, zone in enumerate(ZONES):
            pos, aim = stop_view(i)
            point_camera(cam, pos, aim)
            bpy.context.view_layer.update()
            spots = []
            for slug, clip, p in marks[i]:
                x, y = project(sc, cam, p)
                w, h = WIDTHS[slug]
                quad = [list(project(sc, cam, p + Vector((dx * w / 2, 0, dz * h / 2)))) for dx, dz in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
                spots.append({"slug": slug, "clip": clip, "x": x, "y": y, "quad": quad})
            dx, dy = project(sc, cam, Vector((side(i) * 3.65, L * i + L, 1.35)))
            info.append({"key": zone["key"], "spots": spots, "door": {"x": dx, "y": dy}})
            if (mode == "preview" or not (OUT / f"stop-{i}.webp").exists()) and (len(args) == 1 or zone["key"] in args[1:]):
                render(sc, OUT / (f"preview-{i}.webp" if mode == "preview" else f"stop-{i}.webp"))
        (SITE / "lib" / "gallery.json").write_text(json.dumps({"steps": STEPS, "stops": info}, indent=1) + "\n")
    elif mode == "walk":
        setup(960, 540, 20)
        first = int(args[1]) if len(args) > 1 else 0
        last = int(args[2]) if len(args) > 2 else (len(ZONES) - 1) * STEPS
        for n in range(first, last + 1):
            path = OUT / f"walk-{n:03d}.webp"
            if path.exists() or n % STEPS == 0:  # the stops are rendered separately, in higher quality
                continue
            i = min(n // STEPS, len(ZONES) - 2)
            pos, aim = walk_view(i, (n - i * STEPS) / STEPS)
            point_camera(cam, pos, aim)
            render(sc, path)
    else:
        raise SystemExit(f"unknown mode {mode}")
    print("DONE", mode, flush=True)


main()
