"""Build public/models/mohit.glb: KayKit's Rogue (CC0, kaylousberg.itch.io) restyled as Mohit.

Run:
  blender -b --factory-startup --python tools/blender/build_mohit.py -- public/models

Sources live in tools/blender/source (KayKit Adventurers 2.0 FREE + Character Animations 1.1).
Each body part gets its own copy of the palette texture, recoloured by hue class, so the
painted face and the shading gradients survive: tunic -> orange hoodie, hair -> black,
skin -> warmer brown, trousers -> navy, boots -> white sneakers. Cape dropped; headphones
and a backpack added, skinned to the same rig.
"""
import colorsys
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "source")
CHARS = os.path.join(SRC, "kaykit_adventurers", "KayKit_Adventurers_2.0_FREE", "Characters", "gltf")
CHAR = os.path.join(CHARS, "Rogue.glb")
HEAD = os.path.join(CHARS, "Knight.glb")  # short hair, clean-shaven: reads as a young guy
MASK_SRC = os.path.join(CHARS, "Rogue_Hooded.glb")  # its face mask fits the same rig
ANIM_DIR = os.path.join(SRC, "kaykit_animations", "KayKit_Character_Animations_1.1", "Animations", "gltf", "Rig_Medium")
ANIM_FILES = ["Rig_Medium_MovementBasic.glb", "Rig_Medium_General.glb", "Rig_Medium_Simulation.glb"]
KEEP_CLIPS = ["Idle_A", "Idle_B", "Walking_A", "Running_A", "Waving", "Cheering", "Jump_Full_Short", "Interact"]
OUT = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else os.path.join(HERE, "..", "..", "public", "models")

SKIN = "#C98A62"
HAIR = "#2A2530"
HOODIE = "#F2692B"
HOODIE_DARK = "#C4511F"
PANTS = "#2B3252"
SHOE = "#F3F0E8"
PHONES = "#34343E"
PACK = "#3E7C74"
MASK = "#1E2126"

# "knight": the KayKit Knight, helmet and all, with an orange cape and plume (current pick).
# "street": Rogue body + Knight head in hoodie, mask, headphones and backpack.
STYLE = "knight"

# per body part: hue class -> new colour (None = leave alone)
RECOLOUR = {
    "Head": {"hair": HAIR, "faceskin": SKIN},
    # belt, buckle and chest lacing melt into the hoodie: the belt reads as a ribbed hem
    "Body": {"green": HOODIE, "brown": HOODIE, "grey": HOODIE, "skin": SKIN},
    "ArmLeft": {"green": HOODIE, "brown": HOODIE_DARK, "grey": HOODIE_DARK, "skin": SKIN},
    "ArmRight": {"green": HOODIE, "brown": HOODIE_DARK, "grey": HOODIE_DARK, "skin": SKIN},
    "Mask": {"green": MASK, "brown": HOODIE, "grey": MASK, "skin": MASK},
    "LegLeft": {"green": PANTS, "brown": SHOE, "grey": PANTS},
    "LegRight": {"green": PANTS, "brown": SHOE, "grey": PANTS},
}


def hex_rgb(h):
    h = h.lstrip("#")
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])


def lin(h):
    c = hex_rgb(h)
    return [*np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4), 1.0]


def flat(name, colour):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = lin(colour)
    b.inputs["Roughness"].default_value = 0.9
    return m


def gltf_import(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path, directory=os.path.dirname(path) + os.sep, files=[{"name": os.path.basename(path)}])
    return [o for o in bpy.data.objects if o not in before]


def kill(objs):
    for o in objs:
        bpy.data.objects.remove(o, do_unlink=True)


def classify(px):
    """Hue classes for an (N,3) sRGB array."""
    hsv = np.array([colorsys.rgb_to_hsv(*p) for p in px])
    h, s, v = hsv[:, 0], hsv[:, 1], hsv[:, 2]
    warm = (h < 0.13) | (h > 0.95)
    return {
        "grey": s < 0.14,
        "green": (h > 0.2) & (h < 0.55) & (s >= 0.14),
        "skin": warm & (s >= 0.14) & (s < 0.42) & (v > 0.72),
        "brown": warm & (s >= 0.42),
        "red": ((h > 0.95) | (h < 0.03)) & (s > 0.5) & (v > 0.35),
        # the Knight head: blond hair is yellower and a touch darker than skin
        "hair": warm & (s >= 0.3) & ((h >= 0.085) | (v < 0.9)),
        "faceskin": warm & (s >= 0.3) & (h < 0.085) & (v >= 0.9),
    }, v


def recoloured(img, rules, name):
    w, hgt = img.size
    px = np.array(img.pixels[:]).reshape(-1, 4)
    rgb = px[:, :3]
    # classify unique colours only (palette textures have few)
    uniq, inv = np.unique(np.round(rgb, 3), axis=0, return_inverse=True)
    cls, v = classify(uniq)
    out = uniq.copy()
    for key, target in rules.items():
        m = cls[key]
        if not m.any():
            continue
        ref = np.median(v[m])
        out[m] = np.clip(hex_rgb(target)[None, :] * (v[m] / max(ref, 1e-3))[:, None], 0, 1)
    new = bpy.data.images.new(name, w, hgt, alpha=True)
    px2 = px.copy()
    px2[:, :3] = out[inv.reshape(-1)]
    new.pixels[:] = px2.ravel()
    new.pack()
    return new


def bind(obj, arm, groups):
    for g, wgt in groups.items():
        obj.vertex_groups.new(name=g).add(range(len(obj.data.vertices)), wgt, "REPLACE")
    obj.modifiers.new("Armature", "ARMATURE").object = arm
    obj.parent = arm


def world_verts(o):
    return [o.matrix_world @ v.co for v in o.data.vertices]


def build_knight():
    objs = gltf_import(HEAD)
    arm = next(o for o in objs if o.type == "ARMATURE")
    arm.name = "Rig_Medium"
    kill([o for o in objs if o.type == "MESH" and o.name.startswith("Icosphere")])
    parts = {o.name.split("_", 1)[1]: o for o in bpy.data.objects if o.type == "MESH" and o.name.startswith("Knight_")}
    for part, o in parts.items():
        mat = o.data.materials[0].copy()
        mat.name = f"mohit_{part.lower()}"
        tex = next(n for n in mat.node_tree.nodes if n.type == "TEX_IMAGE")
        tex.image = recoloured(tex.image, {"red": HOODIE}, f"mohit_{part.lower()}")
        o.data.materials[0] = mat
    return arm, parts


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)

    # 1. Clips first so their action slots are bound to the name "Rig_Medium".
    for f in ANIM_FILES:
        objs = gltf_import(os.path.join(ANIM_DIR, f))
        for o in objs:
            o.name = "_anim_" + o.name
        kill(objs)
    for a in list(bpy.data.actions):
        if a.name in KEEP_CLIPS:
            a.use_fake_user = True
        else:
            bpy.data.actions.remove(a)

    if STYLE == "knight":
        arm, parts = build_knight()
    else:
        # 2. Rogue.
        objs = gltf_import(CHAR)
        arm = next(o for o in objs if o.type == "ARMATURE")
        arm.name = "Rig_Medium"
        junk = [o for o in objs if o.type == "MESH" and (o.name.startswith("Icosphere") or o.name.endswith("Cape"))]
        objs = [o for o in objs if o not in junk]
        kill(junk)
        parts = {o.name.split("_", 1)[1]: o for o in objs if o.type == "MESH"}
        # swap in the Knight's head (same Rig_Medium rest pose)
        kill([parts.pop("Head")])
        kobjs = gltf_import(HEAD)
        head = next(o for o in kobjs if o.name == "Knight_Head")
        for mod in head.modifiers:
            if mod.type == "ARMATURE":
                mod.object = arm
        mw = head.matrix_world.copy()
        head.parent = arm
        head.matrix_world = mw
        kill([o for o in kobjs if o is not head])
        parts["Head"] = head
        # cool face mask over nose and mouth, borrowed from the hooded rogue
        mobjs = gltf_import(MASK_SRC)
        mask = next(o for o in mobjs if o.name.endswith("_Mask"))
        for mod in mask.modifiers:
            if mod.type == "ARMATURE":
                mod.object = arm
        mw = mask.matrix_world.copy()
        mask.parent = arm
        mask.matrix_world = mw
        kill([o for o in mobjs if o is not mask])
        mask.name = "Mohit_Mask"
        # the Knight's nose is longer than the rogue's: puff the mask out so it doesn't poke through
        bm = bmesh.new()
        bm.from_mesh(mask.data)
        c = sum((v.co for v in bm.verts), Vector()) / len(bm.verts)
        for v in bm.verts:  # uniform scale keeps the seams closed
            v.co = c + (v.co - c) * 1.06
        bm.to_mesh(mask.data)
        bm.free()
        parts["Mask"] = mask

        # 3. Recolour: each part gets its own material + texture copy.
        for part, o in parts.items():
            rules = RECOLOUR.get(part)
            if not rules:
                continue
            src = o.data.materials[0]
            mat = src.copy()
            mat.name = f"mohit_{part.lower()}"
            tex = next(n for n in mat.node_tree.nodes if n.type == "TEX_IMAGE")
            tex.image = recoloured(tex.image, rules, f"mohit_{part.lower()}")
            o.data.materials[0] = mat

        # 4. Headphones: cups on the head surface at ear height, band over the hair.
        hv = world_verts(parts["Head"])
        lo = Vector((min(p.x for p in hv), min(p.y for p in hv), min(p.z for p in hv)))
        hi = Vector((max(p.x for p in hv), max(p.y for p in hv), max(p.z for p in hv)))
        ear_z = lo.z + (hi.z - lo.z) * 0.4
        band = [p for p in hv if abs(p.z - ear_z) < 0.06]
        half_w = max(abs(p.x - (lo.x + hi.x) / 2) for p in band)
        cx = (lo.x + hi.x) / 2
        cy = sum(p.y for p in band) / len(band) + 0.03
        r = half_w + 0.02
        bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=0.03, location=(cx, cy, ear_z),
                                         rotation=(1.5708, 0, 0), major_segments=40, minor_segments=10)
        hb = bpy.context.active_object
        bm = bmesh.new()
        bm.from_mesh(hb.data)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.y < -0.02], context="VERTS")
        bm.to_mesh(hb.data)
        bm.free()
        hb.scale = (1, 1, (hi.z - ear_z + 0.03) / r)
        pieces = [hb]
        for sx in (-1, 1):
            bpy.ops.mesh.primitive_cylinder_add(radius=0.11, depth=0.08, vertices=24,
                                                location=(cx + sx * (half_w + 0.02), cy, ear_z), rotation=(0, 1.5708, 0))
            pieces.append(bpy.context.active_object)
        bpy.ops.object.select_all(action="DESELECT")
        for p in pieces:
            p.select_set(True)
        bpy.context.view_layer.objects.active = hb
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        bpy.ops.object.join()
        phones = bpy.context.active_object
        phones.name = "Headphones"
        phones.data.materials.append(flat("phones", PHONES))
        for poly in phones.data.polygons:
            poly.use_smooth = True
        bind(phones, arm, {"head": 1.0})

        # 5. Backpack on the chest bone (Rogue faces -Y, so the back is +Y).
        bv = world_verts(parts["Body"])
        top, bot = max(p.z for p in bv), min(p.z for p in bv)
        back_y = max(p.y for p in bv)
        bpy.ops.mesh.primitive_cube_add(size=1, location=(cx, back_y + 0.12, bot + (top - bot) * 0.55))
        pack = bpy.context.active_object
        pack.name = "Backpack"
        pack.scale = (0.5, 0.24, (top - bot) * 0.62)
        bpy.ops.object.transform_apply(scale=True)
        bev = pack.modifiers.new("Bevel", "BEVEL")
        bev.width = 0.07
        bev.segments = 4
        bpy.ops.object.modifier_apply(modifier="Bevel")
        pack.data.materials.append(flat("pack", PACK))
        for poly in pack.data.polygons:
            poly.use_smooth = True
        bind(pack, arm, {"chest": 1.0})

        # 5b. Hood bunched behind the neck + two drawstrings: the shapes that say "hoodie".
        neck = arm.matrix_world @ arm.data.bones["head"].head_local
        body_w = max(p.x for p in bv) - min(p.x for p in bv)
        bpy.ops.mesh.primitive_torus_add(major_radius=body_w * 0.27, minor_radius=body_w * 0.11,
                                         location=(cx, neck.y + body_w * 0.12, neck.z - body_w * 0.02),
                                         rotation=(1.15, 0, 0), major_segments=32, minor_segments=12)
        hood = bpy.context.active_object
        hood.name = "Hood"
        hood.scale = (1.0, 1.25, 1.0)
        hood.data.materials.append(bpy.data.materials["mohit_body"])
        uv = hood.data.uv_layers.new()
        # sample one hoodie texel so the hood matches the recoloured top exactly
        img = next(n for n in bpy.data.materials["mohit_body"].node_tree.nodes if n.type == "TEX_IMAGE").image
        px = np.array(img.pixels[:]).reshape(img.size[1], img.size[0], 4)
        bdata = parts["Body"].data
        best = None
        for poly in bdata.polygons:
            u = sum(bdata.uv_layers.active.data[i].uv.x for i in poly.loop_indices) / poly.loop_total
            v = sum(bdata.uv_layers.active.data[i].uv.y for i in poly.loop_indices) / poly.loop_total
            c = px[min(img.size[1] - 1, int(v * img.size[1])), min(img.size[0] - 1, int(u * img.size[0])), :3]
            if np.abs(c - hex_rgb(HOODIE)).sum() < 0.12:
                best = (u, v)
                break
        for d in uv.data:
            d.uv = best or (0.5, 0.5)
        for poly in hood.data.polygons:
            poly.use_smooth = True
        bind(hood, arm, {"chest": 1.0})
        front_y = min(p.y for p in bv if p.z > neck.z - body_w * 0.5)
        strings = []
        for sx in (-1, 1):
            bpy.ops.mesh.primitive_cylinder_add(radius=body_w * 0.022, depth=body_w * 0.32, vertices=10,
                                                location=(cx + sx * body_w * 0.09, front_y - 0.015, neck.z - body_w * 0.3))
            strings.append(bpy.context.active_object)
        bpy.ops.object.select_all(action="DESELECT")
        for o in strings:
            o.select_set(True)
        bpy.context.view_layer.objects.active = strings[0]
        bpy.ops.object.join()
        ds = bpy.context.active_object
        ds.name = "Drawstrings"
        ds.data.materials.append(flat("strings", SHOE))
        bind(ds, arm, {"chest": 1.0})

    # 6. Clips onto the rig as NLA tracks.
    ad = arm.animation_data or arm.animation_data_create()
    ad.action = None
    for name in KEEP_CLIPS:
        act = bpy.data.actions.get(name)
        if not act:
            print("missing clip", name)
            continue
        tr = ad.nla_tracks.new()
        tr.name = name
        st = tr.strips.new(name, 0, act)
        if hasattr(st, "action_slot") and len(act.slots):
            st.action_slot = act.slots[0]
        tr.mute = True

    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, "mohit.glb")
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_animation_mode="NLA_TRACKS",
                              export_image_format="WEBP", export_yup=True, export_optimize_animation_size=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(SRC, "mohit_build.blend"))
    print("WROTE", path, os.path.getsize(path) // 1024, "KB; clips", [t.name for t in ad.nla_tracks],
          "height", round(max(p.z for o in parts.values() for p in world_verts(o)), 3))


main()
