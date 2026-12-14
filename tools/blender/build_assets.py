"""
Builds the portfolio's 3D assets procedurally in Blender and exports GLB files.

Run (from the project root):
  blender -b --factory-startup --python tools/blender/build_assets.py -- public/models

Outputs:
  boy.glb  — stylised Mohit: a hierarchy of named pivot nodes (hips, thigh_L, knee_L, ...)
             with rigid mesh parts. Animated procedurally in three.js (no skinning).
  kit.glb  — street props, one mesh per prop, each with role-named materials
             ("wall", "wall2", "accent" are tinted per instance in three.js).

Blender axes: X right, Y forward (toward the road / where the boy looks), Z up.
The glTF exporter converts to three.js (Y up, Blender +Y becomes three -Z).
"""

import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

OUT_DIR = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "public/models"
os.makedirs(OUT_DIR, exist_ok=True)
random.seed(7)
PI = math.pi

# ---------------------------------------------------------------- materials


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


MATS = {}


def mat(name, hexcol):
    if name in MATS:
        return MATS[name]
    h = hexcol.lstrip("#")
    rgb = [srgb_to_linear(int(h[i : i + 2], 16) / 255) for i in (0, 2, 4)]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*rgb, 1)
    bsdf.inputs["Roughness"].default_value = 0.9
    m.diffuse_color = (*rgb, 1)
    MATS[name] = m
    return m


PALETTE = {
    # character
    "skin": "#C98E66",
    "hair": "#1F1B2B",
    "hoodie": "#F2692B",
    "hoodie2": "#C9501E",
    "pants": "#2B3252",
    "shoe": "#F3F0E8",
    "sole": "#F2692B",
    "bag": "#DCD8CE",
    "bag2": "#BDB7AA",
    "strap": "#3A3A46",
    "phones": "#34343E",
    "eye": "#1B1824",
    "mouth": "#7E3B33",
    "blush": "#E58B78",
    "mitt": "#C98E66",
    # kit
    "wall": "#FFFFFF",
    "wall2": "#FFFFFF",
    "accent": "#FFFFFF",
    "trim": "#ECE7DA",
    "concrete": "#B8B3A6",
    "dark": "#2F3039",
    "glass": "#3C4C5E",
    "roof": "#8A5A4C",
    "metal": "#8E959E",
    "green": "#78BE5A",
    "green2": "#4F9447",
    "wood": "#8C5E3E",
    "yellow": "#F2C230",
    "red": "#D9453B",
    "white": "#F4F1E8",
    "orange": "#F28C28",
    "blue": "#3B7DD8",
    "asphalt": "#5E6470",
}


def M(name):
    return mat(name, PALETTE[name])


# ---------------------------------------------------------------- builder


class B:
    """Accumulates parts into one bmesh with per-face material indices."""

    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.mats = []

    def _mi(self, m):
        if m not in self.mats:
            self.mats.append(m)
        return self.mats.index(m)

    def _xf(self, verts, size, loc, rot):
        m4 = (
            Matrix.Translation(Vector(loc))
            @ (rot.to_matrix().to_4x4() if hasattr(rot, "to_matrix") else Euler(rot).to_matrix().to_4x4())
            @ Matrix.Diagonal((*size, 1.0))
        )
        bmesh.ops.transform(self.bm, matrix=m4, verts=verts)

    def _fin(self, verts, m, smooth, bevel=0.0, seg=1):
        idx = self._mi(m)
        faces = {f for v in verts for f in v.link_faces}
        for f in faces:
            f.material_index = idx
            f.smooth = smooth
        if bevel > 0:
            edges = list({e for v in verts for e in v.link_edges})
            r = bmesh.ops.bevel(
                self.bm,
                geom=edges,
                offset=bevel,
                offset_type="OFFSET",
                segments=seg,
                profile=0.5,
                affect="EDGES",
                clamp_overlap=True,
            )
            for f in r["faces"]:
                f.material_index = idx
                f.smooth = smooth

    def box(self, size, loc, m, rot=(0, 0, 0), bevel=0.0, seg=1):
        v = bmesh.ops.create_cube(self.bm, size=1.0)["verts"]
        self._xf(v, size, loc, rot)
        self._fin(v, M(m), False, bevel, seg)

    def cyl(self, r1, r2, h, loc, m, rot=(0, 0, 0), seg=14, smooth=True, scale=(1, 1, 1)):
        v = bmesh.ops.create_cone(
            self.bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r1, radius2=r2, depth=h
        )["verts"]
        self._xf(v, scale, loc, rot)
        self._fin(v, M(m), smooth)

    def sph(self, size, loc, m, rot=(0, 0, 0), u=16, vseg=10, smooth=True):
        v = bmesh.ops.create_uvsphere(self.bm, u_segments=u, v_segments=vseg, radius=1.0)["verts"]
        self._xf(v, size, loc, rot)
        self._fin(v, M(m), smooth)

    def ico(self, size, loc, m, sub=1, jitter=0.0, rot=(0, 0, 0)):
        v = bmesh.ops.create_icosphere(self.bm, subdivisions=sub, radius=1.0)["verts"]
        if jitter:
            for vv in v:
                vv.co *= 1.0 + random.uniform(-jitter, jitter)
        self._xf(v, size, loc, rot)
        self._fin(v, M(m), False)

    def torus(self, R, r, loc, m, rot=(0, 0, 0), seg=20, rseg=8, arc=2 * PI):
        closed = arc >= 2 * PI - 1e-6
        n = seg if closed else seg + 1
        rings = []
        for i in range(n):
            a = arc * i / seg
            ring = []
            for j in range(rseg):
                b = 2 * PI * j / rseg
                p = Vector(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b)))
                ring.append(self.bm.verts.new(p))
            rings.append(ring)
        for i in range(seg if closed else n - 1):
            a, b2 = rings[i], rings[(i + 1) % n]
            for j in range(rseg):
                k = (j + 1) % rseg
                self.bm.faces.new((a[j], b2[j], b2[k], a[k]))
        verts = [v for ring in rings for v in ring]
        self._xf(verts, (1, 1, 1), loc, rot)
        self._fin(verts, M(m), True)

    def rod(self, a, b, r, m, seg=8):
        a, b = Vector(a), Vector(b)
        d = b - a
        q = Vector((0, 0, 1)).rotation_difference(d.normalized())
        v = bmesh.ops.create_cone(
            self.bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r, radius2=r, depth=d.length
        )["verts"]
        self._xf(v, (1, 1, 1), (a + b) / 2, q)
        self._fin(v, M(m), True)

    def prism_roof(self, w, d, h, z, m, overhang=0.35, cy=0.0):
        """Gable roof: ridge along X."""
        w2, d2 = w / 2 + overhang, d / 2 + overhang
        bm = self.bm
        p = [
            bm.verts.new(c)
            for c in [(-w2, cy - d2, z), (w2, cy - d2, z), (w2, cy + d2, z), (-w2, cy + d2, z), (-w2, cy, z + h), (w2, cy, z + h)]
        ]
        thick = 0.12
        q = [bm.verts.new((c.co.x, c.co.y, c.co.z - thick)) for c in p]
        F = bm.faces.new
        faces = [
            F((p[0], p[1], p[5], p[4])),
            F((p[3], p[4], p[5], p[2])),
            F((q[4], q[5], q[1], q[0])),
            F((q[2], q[5], q[4], q[3])),
            F((p[0], p[4], q[4], q[0])),
            F((p[4], p[3], q[3], q[4])),
            F((p[1], q[1], q[5], p[5])),
            F((p[5], q[5], q[2], p[2])),
            F((p[0], q[0], q[1], p[1])),
            F((p[2], q[2], q[3], p[3])),
        ]
        idx = self._mi(M(m))
        for f in faces:
            f.material_index = idx
        # gable walls
        g = [bm.verts.new(c) for c in [(-w / 2, cy - d / 2, z), (-w / 2, cy + d / 2, z), (-w / 2, cy, z + h - 0.12)]]
        g2 = [bm.verts.new(c) for c in [(w / 2, cy + d / 2, z), (w / 2, cy - d / 2, z), (w / 2, cy, z + h - 0.12)]]
        wi = self._mi(M("wall"))
        bm.faces.new(g).material_index = wi
        bm.faces.new(g2).material_index = wi

    def obj(self, origin=(0, 0, 0)):
        if origin != (0, 0, 0):
            bmesh.ops.translate(self.bm, vec=-Vector(origin), verts=self.bm.verts)
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        me = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(me)
        self.bm.free()
        for m in self.mats:
            me.materials.append(m)
        o = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(o)
        return o


def empty(name, loc, parent=None, parent_loc=(0, 0, 0)):
    e = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(e)
    e.location = Vector(loc) - Vector(parent_loc)
    e.parent = parent
    return e


def attach(o, parent, parent_world):
    """Mesh built in world coords with origin at parent_world; parent it with no offset."""
    o.parent = parent
    o.location = (0, 0, 0)


# ================================================================= BOY


def build_boy():
    """Stylised kid, about 3.6 heads tall (big head, short chunky limbs, mitten hands).

    Built from smooth primitives only. The face is flat painted shapes (eyes, brows, mouth,
    blush) sitting on the head surface, not modelled bead eyes. Eyes sit on their own pivots so
    the game can blink them; a hair tuft has its own pivot for spring motion.
    Pivot names match src/experience/street/Boy.tsx.
    """
    W = {}

    def piv(name, loc, parent):
        W[name] = Vector(loc)
        p = OBJ.get(parent)
        e = empty(name, loc, p, W[parent] if parent else (0, 0, 0))
        OBJ[name] = e
        return e

    OBJ = {}
    HEAD_C = (0, 0.0, 1.17)  # head centre
    HR = 0.205  # head radius
    piv("boy", (0, 0, 0), None)
    piv("hips", (0, 0, 0.6), "boy")
    piv("spine", (0, 0, 0.63), "hips")
    piv("head", (0, 0, 0.97), "spine")
    piv("tuft", (0.02, -0.05, HEAD_C[2] + HR * 0.98), "head")
    piv("backpack", (0, -0.17, 0.83), "spine")
    for side, x in (("R", 1), ("L", -1)):
        piv(f"eye_{side}", (0.075 * x, HR * 0.93, HEAD_C[2] - 0.005), "head")
        piv(f"thigh_{side}", (0.085 * x, 0, 0.6), "hips")
        piv(f"knee_{side}", (0.085 * x, 0, 0.34), f"thigh_{side}")
        piv(f"ankle_{side}", (0.085 * x, 0, 0.09), f"knee_{side}")
        piv(f"shoulder_{side}", (0.175 * x, 0, 0.9), "spine")
        piv(f"elbow_{side}", (0.2 * x, 0, 0.72), f"shoulder_{side}")

    def part(name, fn, pivot):
        b = B(f"{name}_mesh")
        fn(b)
        o = b.obj(origin=tuple(W[pivot]))
        o.parent = OBJ[pivot]
        o.location = (0, 0, 0)
        return o

    # ---- pelvis: soft rounded block
    def pelvis(b):
        b.box((0.24, 0.18, 0.12), (0, 0, 0.6), "pants", bevel=0.055, seg=4)

    part("pelvis", pelvis, "hips")

    for side, x in (("R", 1), ("L", -1)):
        X = 0.085 * x

        def thigh(b, X=X):
            b.cyl(0.07, 0.078, 0.27, (X, 0, 0.47), "pants", seg=20)
            b.sph((0.07, 0.07, 0.06), (X, 0.0, 0.34), "pants", u=20, vseg=12)

        part(f"thigh_{side}", thigh, f"thigh_{side}")

        def shin(b, X=X):
            b.cyl(0.066, 0.07, 0.2, (X, 0, 0.23), "pants", seg=20)
            b.torus(0.06, 0.022, (X, 0, 0.13), "pants", seg=20, rseg=10)  # bunched cuff
            b.cyl(0.042, 0.044, 0.07, (X, 0, 0.1), "white", seg=16)  # sock

        part(f"shin_{side}", shin, f"knee_{side}")

        def shoe(b, X=X):
            # chunky, rounded sneaker that reads at a distance: sole, body, toe cap, one stripe
            b.box((0.12, 0.24, 0.045), (X, 0.03, 0.022), "sole", bevel=0.02, seg=3)
            b.box((0.112, 0.21, 0.085), (X, 0.025, 0.075), "shoe", bevel=0.04, seg=4)
            b.sph((0.056, 0.07, 0.045), (X, 0.11, 0.07), "shoe", u=20, vseg=12)
            b.box((0.004, 0.11, 0.022), (X + 0.056 * (1 if X > 0 else -1), 0.02, 0.07), "sole", bevel=0.002)

        part(f"shoe_{side}", shoe, f"ankle_{side}")

        def upper_arm(b, X=X):
            b.sph((0.07, 0.07, 0.068), (0.175 * x, 0, 0.885), "hoodie", u=20, vseg=12)
            b.cyl(0.056, 0.06, 0.17, (0.19 * x, 0, 0.8), "hoodie", seg=18)
            b.sph((0.056, 0.056, 0.05), (0.2 * x, 0, 0.72), "hoodie", u=18, vseg=10)

        part(f"upper_arm_{side}", upper_arm, f"shoulder_{side}")

        def fore_arm(b, X=X):
            b.cyl(0.05, 0.056, 0.13, (0.202 * x, 0, 0.65), "hoodie", seg=18)
            b.torus(0.048, 0.016, (0.203 * x, 0, 0.585), "hoodie2", seg=18, rseg=8)  # cuff
            # mitten hand: one soft shape + thumb, no fingers
            b.sph((0.045, 0.04, 0.055), (0.205 * x, 0.004, 0.535), "mitt", u=20, vseg=12)
            b.sph((0.02, 0.018, 0.028), (0.19 * x, 0.035, 0.552), "mitt", rot=(0.4, 0, 0.3 * x), u=12, vseg=8)

        part(f"fore_arm_{side}", fore_arm, f"elbow_{side}")

    # ---- torso: oversized hoodie, rounded, hood bunched behind the neck
    def torso(b):
        b.box((0.33, 0.23, 0.3), (0, 0, 0.79), "hoodie", bevel=0.11, seg=5)
        b.box((0.34, 0.235, 0.05), (0, 0, 0.645), "hoodie2", bevel=0.024, seg=3)  # hem rib
        b.box((0.19, 0.02, 0.085), (0, 0.112, 0.715), "hoodie2", bevel=0.03, seg=3)  # kangaroo pocket
        b.torus(0.075, 0.03, (0, -0.06, 0.945), "hoodie2", rot=(0.5, 0, 0), seg=22, rseg=10)  # hood rim
        b.sph((0.13, 0.085, 0.07), (0, -0.1, 0.93), "hoodie", u=22, vseg=12)  # hood mass
        for x in (-1, 1):  # drawstrings
            b.cyl(0.007, 0.007, 0.1, (0.035 * x, 0.118, 0.85), "white", seg=8)
            b.sph((0.012, 0.012, 0.014), (0.035 * x, 0.12, 0.795), "white", u=8, vseg=6)
        for x in (-0.11, 0.11):  # bag straps over the shoulders
            b.box((0.045, 0.24, 0.026), (x, -0.01, 0.95), "strap", rot=(0.15, 0, 0), bevel=0.01, seg=2)
            b.box((0.045, 0.026, 0.22), (x, 0.112, 0.83), "strap", bevel=0.01, seg=2)

    part("torso", torso, "spine")

    # ---- head
    def head(b):
        hx, hy, hz = HEAD_C
        b.cyl(0.05, 0.055, 0.08, (0, -0.01, 0.98), "skin", seg=16)  # short neck
        b.sph((HR, HR * 0.95, HR * 1.0), (hx, hy, hz), "skin", u=36, vseg=22)
        for x in (-1, 1):
            b.sph((0.03, 0.022, 0.042), (HR * 0.98 * x, -0.01, hz - 0.01), "skin", u=14, vseg=10)  # ears
            # flat painted brow
            b.box((0.055, 0.012, 0.014), (0.078 * x, HR * 0.9, hz + 0.062), "hair", rot=(-0.25, 0.34 * x, -0.1 * x), bevel=0.006, seg=2)
            # blush
            b.sph((0.026, 0.005, 0.013), (0.112 * x, HR * 0.86, hz - 0.055), "blush", rot=(0, 0.55 * x, 0), u=14, vseg=6)
        b.sph((0.016, 0.014, 0.014), (0, HR * 0.98, hz - 0.035), "skin", u=10, vseg=8)  # nose bump
        # mouth: small flat smile arc
        b.torus(0.022, 0.005, (0, HR * 0.9, hz - 0.075), "mouth", rot=(PI / 2 - 0.25, PI, 0), seg=10, rseg=5, arc=PI * 0.9)
        # hair: a few big chunky clumps, not dozens of beads
        b.sph((HR * 1.05, HR * 1.0, HR * 0.78), (0, -0.045, hz + 0.1), "hair", u=32, vseg=18)  # cap, hairline above the brows
        b.sph((HR * 0.98, HR * 0.8, HR * 0.8), (0, -0.075, hz - 0.03), "hair", u=28, vseg=16)  # back
        for i, (x, tilt) in enumerate(((-0.12, -0.5), (-0.045, -0.15), (0.04, 0.2), (0.115, 0.55))):
            b.sph((0.064, 0.045, 0.075), (x, 0.13 - abs(x) * 0.35, hz + 0.14 - abs(x) * 0.25), "hair", rot=(1.05, tilt, 0), u=18, vseg=10)
        for x in (-1, 1):  # sideburn clumps over the ears' top
            b.sph((0.04, 0.06, 0.07), (0.17 * x, 0.0, hz + 0.05), "hair", rot=(0.2, 0, 0.25 * x), u=16, vseg=10)
        # headphones: band over the hair, cups over the ears
        b.torus(HR * 1.12, 0.015, (0, -0.02, hz + 0.01), "phones", rot=(PI / 2, 0, 0), seg=28, rseg=8, arc=PI)
        for x in (-1, 1):
            b.cyl(0.065, 0.065, 0.06, (HR * 1.08 * x, -0.015, hz - 0.01), "phones", rot=(0, PI / 2, 0), seg=22)
            b.cyl(0.05, 0.05, 0.012, (HR * 1.08 * x + 0.032 * x, -0.015, hz - 0.01), "hoodie", rot=(0, PI / 2, 0), seg=22)

    part("head", head, "head")

    for side, x in (("R", 1), ("L", -1)):
        def eye(b, x=x):
            # painted eye: a flat tall oval with a small highlight, sitting on the face
            ex, ey, ez = 0.075 * x, HR * 0.93, HEAD_C[2] - 0.005
            b.sph((0.019, 0.008, 0.03), (ex, ey, ez), "eye", rot=(0, 0.36 * x, 0), u=16, vseg=10)
            b.sph((0.007, 0.003, 0.008), (ex + 0.008 * x, ey + 0.008, ez + 0.014), "white", u=8, vseg=6)

        part(f"eye_{side}", eye, f"eye_{side}")

    def tuft(b):
        b.sph((0.045, 0.03, 0.08), (0.02, -0.05, HEAD_C[2] + HR * 0.98 + 0.05), "hair", rot=(-0.5, 0.2, 0), u=14, vseg=8)
        b.sph((0.03, 0.024, 0.06), (0.05, -0.02, HEAD_C[2] + HR * 0.98 + 0.04), "hair", rot=(0.3, 0.6, 0), u=12, vseg=8)

    part("tuft", tuft, "tuft")

    # ---- backpack: simple, rounded, one pocket, one charm
    def backpack(b):
        b.box((0.27, 0.12, 0.3), (0, -0.17, 0.82), "bag", bevel=0.06, seg=4)
        b.box((0.2, 0.05, 0.12), (0, -0.24, 0.74), "bag2", bevel=0.03, seg=3)
        b.torus(0.04, 0.01, (0, -0.17, 0.98), "strap", rot=(PI / 2, 0, 0), seg=14, arc=PI)
        b.sph((0.022, 0.018, 0.022), (0.1, -0.25, 0.7), "hoodie", u=10, vseg=8)  # charm

    part("backpack", backpack, "backpack")
    return OBJ["boy"]


# ================================================================= KIT


def window(b, x, z, w, h, y=0.0, sill=True, bars=True, shade=False):
    b.box((w, 0.08, h), (x, y - 0.02, z), "glass")
    t = 0.09
    b.box((w + 2 * t, 0.1, t), (x, y + 0.03, z + h / 2 + t / 2), "trim")
    b.box((w + 2 * t, 0.1, t), (x, y + 0.03, z - h / 2 - t / 2), "trim")
    b.box((t, 0.1, h), (x - w / 2 - t / 2, y + 0.03, z), "trim")
    b.box((t, 0.1, h), (x + w / 2 + t / 2, y + 0.03, z), "trim")
    b.box((0.05, 0.06, h), (x, y + 0.01, z), "trim")  # mullion
    if sill:
        b.box((w + 0.3, 0.2, 0.07), (x, y + 0.1, z - h / 2 - 0.12), "concrete")
    if bars:
        for i in range(1, 4):
            b.box((0.025, 0.03, h), (x - w / 2 + i * w / 4, y + 0.09, z), "dark")
    if shade:
        b.box((w + 0.45, 0.5, 0.07), (x, y + 0.25, z + h / 2 + 0.22), "concrete", rot=(-0.18, 0, 0))


def door(b, x, w=1.0, h=2.15, y=0.0, m="wood"):
    b.box((w, 0.08, h), (x, y - 0.02, h / 2 + 0.1), m)
    t = 0.1
    b.box((w + 2 * t, 0.12, t), (x, y + 0.03, h + 0.15), "trim")
    b.box((t, 0.12, h), (x - w / 2 - t / 2, y + 0.03, h / 2 + 0.1), "trim")
    b.box((t, 0.12, h), (x + w / 2 + t / 2, y + 0.03, h / 2 + 0.1), "trim")
    b.box((w + 0.5, 0.5, 0.14), (x, y + 0.25, 0.07), "concrete")  # step
    b.sph((0.03, 0.03, 0.03), (x + w * 0.35, y + 0.05, 1.1), "metal")
    b.box((w * 0.7, 0.03, h * 0.35), (x, y + 0.03, h * 0.7), "dark")  # door panel


def ac_unit(b, x, z, y=0.0):
    b.box((0.82, 0.32, 0.56), (x, y + 0.16, z), "white", bevel=0.03)
    b.cyl(0.19, 0.19, 0.02, (x - 0.12, y + 0.33, z), "dark", rot=(PI / 2, 0, 0), seg=16)
    for i in range(4):
        b.box((0.008, 0.01, 0.34), (x - 0.2 + i * 0.055, y + 0.345, z), "metal")
    b.box((0.06, 0.25, 0.06), (x - 0.3, y + 0.15, z - 0.31), "metal")
    b.box((0.06, 0.25, 0.06), (x + 0.3, y + 0.15, z - 0.31), "metal")


def pipe(b, x, z0, z1, y=0.06, r=0.045):
    b.rod((x, y, z0), (x, y, z1), r, "metal")
    for z in (z0 + 0.6, (z0 + z1) / 2, z1 - 0.4):
        b.box((0.14, 0.08, 0.04), (x, y - 0.03, z), "metal")


def tank(b, x, y, z):
    b.box((1.2, 1.2, 0.2), (x, y, z + 0.1), "concrete")
    b.cyl(0.55, 0.52, 1.05, (x, y, z + 0.72), "dark", seg=18)
    b.cyl(0.25, 0.22, 0.12, (x, y, z + 1.3), "dark", seg=12)
    for k in range(3):
        b.torus(0.555, 0.012, (x, y, z + 0.42 + k * 0.28), "dark", seg=18, rseg=4)


def railing(b, x0, x1, z, y, posts=10, h=0.9):
    b.box((x1 - x0 + 0.05, 0.06, 0.06), ((x0 + x1) / 2, y, z + h), "metal")
    b.box((x1 - x0 + 0.05, 0.04, 0.04), ((x0 + x1) / 2, y, z + 0.15), "metal")
    for i in range(posts + 1):
        x = x0 + (x1 - x0) * i / posts
        b.box((0.03, 0.03, h), (x, y, z + h / 2), "metal")


def house_a():
    b = B("house_a")
    W, D, H = 5.2, 4.6, 6.4
    b.box((W, D, H), (0, -D / 2, H / 2), "wall", bevel=0.05)
    b.box((W + 0.08, D + 0.08, 0.55), (0, -D / 2, 0.27), "concrete", bevel=0.02)
    b.box((W + 0.16, D + 0.16, 0.16), (0, -D / 2, 3.15), "trim")
    b.box((W + 0.2, D + 0.2, 0.36), (0, -D / 2, H + 0.18), "trim", bevel=0.02)
    door(b, -1.5)
    window(b, 1.05, 1.75, 1.5, 1.2, shade=True)
    window(b, -1.2, 4.6, 1.2, 1.3, shade=True, bars=False)
    window(b, 1.3, 4.6, 1.2, 1.3, shade=True)
    b.box((2.4, 1.0, 0.16), (-1.2, 0.5, 3.35), "concrete")
    railing(b, -2.35, -0.05, 3.42, 0.95, posts=12)
    ac_unit(b, 2.1, 5.4)
    pipe(b, 2.5, 0.3, 6.5)
    tank(b, 1.3, -3.2, H + 0.36)
    b.box((0.5, 0.06, 0.35), (-0.5, 0.04, 2.3), "accent", bevel=0.02)  # house number plate
    b.box((1.2, 0.04, 0.5), (-2.0, 0.04, 5.9), "wall2", bevel=0.02)  # painted panel
    # potted plants on balcony
    for x in (-2.0, -0.4):
        b.cyl(0.16, 0.12, 0.25, (x, 0.75, 3.55), "red", seg=10)
        b.ico((0.25, 0.25, 0.3), (x, 0.75, 3.85), "green", sub=1, jitter=0.15)
    return b.obj()


def house_b():
    b = B("house_b")
    W, D, H = 4.3, 4.4, 8.8
    b.box((W, D, H), (0, -D / 2, H / 2), "wall", bevel=0.05)
    b.box((W + 0.2, D + 0.2, 0.3), (0, -D / 2, H + 0.15), "trim")
    for z in (3.4, 6.1):
        b.box((W + 0.14, D + 0.14, 0.14), (0, -D / 2, z), "trim")
    # shop shutter
    b.box((3.5, 0.1, 2.6), (0, -0.04, 1.4), "dark")
    for i in range(12):
        b.box((3.4, 0.05, 0.16), (0, 0.03, 0.25 + i * 0.205), "metal", bevel=0.015)
    b.box((3.7, 0.16, 0.18), (0, 0.06, 2.78), "dark")
    b.box((4.0, 0.14, 0.75), (0, 0.12, 3.15), "accent", bevel=0.03)  # signboard
    b.box((3.7, 0.04, 0.5), (0, 0.2, 3.15), "white")
    b.box((4.0, 1.1, 0.05), (0, 0.6, 2.85), "wall2", rot=(-0.22, 0, 0))  # awning
    for i in range(5):
        b.box((0.4, 1.12, 0.055), (-1.6 + i * 0.8, 0.6, 2.86), "white", rot=(-0.22, 0, 0))
    for z in (4.75, 7.45):
        window(b, -1.05, z, 1.1, 1.25, shade=True)
        window(b, 1.05, z, 1.1, 1.25, shade=True, bars=False)
    ac_unit(b, 1.4, 6.6)
    pipe(b, -2.25, 0.2, 8.8)
    b.box((1.7, 1.7, 2.2), (-1.0, -3.0, H + 1.1), "wall", bevel=0.04)
    b.box((2.1, 2.1, 0.12), (-1.0, -3.0, H + 2.25), "roof", rot=(0.12, 0, 0))
    b.rod((1.2, -1.0, H), (1.2, -1.0, H + 2.6), 0.03, "metal")  # antenna
    b.rod((0.8, -1.0, H + 2.3), (1.6, -1.0, H + 2.3), 0.015, "metal")
    b.rod((0.9, -1.0, H + 2.0), (1.5, -1.0, H + 2.0), 0.015, "metal")
    return b.obj()


def house_c():
    b = B("house_c")
    W, D, H = 5.6, 5.0, 3.4
    b.box((W, D, H), (0, -D / 2, H / 2), "wall", bevel=0.05)
    b.box((W + 0.1, D + 0.1, 0.5), (0, -D / 2, 0.25), "concrete")
    b.prism_roof(W, D, 1.7, H, "roof", cy=-D / 2)
    door(b, 0.0, w=1.1)
    window(b, -1.75, 1.75, 1.2, 1.1)
    window(b, 1.75, 1.75, 1.2, 1.1)
    b.box((W + 0.3, 1.4, 0.1), (0, 0.65, 2.75), "roof", rot=(-0.25, 0, 0))  # porch roof
    for x in (-2.4, 2.4):
        b.cyl(0.09, 0.09, 2.6, (x, 1.2, 1.3), "trim", seg=10)
    b.box((0.4, 0.06, 0.3), (0.9, 0.04, 2.25), "accent")
    return b.obj()


def house_d():
    b = B("house_d")
    W, D, H = 6.2, 5.2, 11.6
    b.box((W, D, H), (0, -D / 2, H / 2), "wall", bevel=0.05)
    b.box((W + 0.1, D + 0.1, 0.6), (0, -D / 2, 0.3), "concrete")
    b.box((W + 0.2, D + 0.2, 0.35), (0, -D / 2, H + 0.17), "trim")
    door(b, 0.0, w=1.4, h=2.3, m="glass")
    window(b, -2.1, 1.7, 1.2, 1.2)
    window(b, 2.1, 1.7, 1.2, 1.2)
    for f in range(3):
        z = 3.3 + f * 2.8
        b.box((W + 0.14, D + 0.14, 0.12), (0, -D / 2, z - 0.15), "trim")
        b.box((2.4, 0.9, 0.12), (-1.5, 0.45, z), "concrete")
        railing(b, -2.65, -0.35, z + 0.06, 0.88, posts=11, h=0.95)
        window(b, -1.5, z + 1.25, 1.3, 1.3, bars=False)
        window(b, 1.7, z + 1.25, 1.2, 1.2, shade=True)
        if f != 1:
            ac_unit(b, 2.6, z + 0.6)
        # clothes line on balcony
        b.rod((-2.6, 0.75, z + 1.9), (-0.4, 0.75, z + 1.9), 0.008, "dark")
        for k in range(3):
            col = ("accent", "wall2", "white")[k]
            b.box((0.35, 0.03, 0.45), (-2.2 + k * 0.6, 0.75, z + 1.62), col)
    pipe(b, 3.15, 0.3, H)
    tank(b, -1.6, -3.4, H + 0.35)
    tank(b, 0.0, -3.4, H + 0.35)
    b.cyl(0.4, 0.05, 0.15, (2.0, -1.5, H + 1.0), "white", rot=(0.8, 0, 0), seg=14)  # dish
    b.rod((2.0, -1.5, H + 0.35), (2.0, -1.5, H + 0.95), 0.03, "metal")
    return b.obj()


def wall_seg():
    b = B("wall_seg")
    b.box((4.0, 0.26, 1.5), (0, 0, 0.75), "wall2", bevel=0.02)
    b.box((4.12, 0.38, 0.1), (0, 0, 1.55), "trim")
    b.box((0.44, 0.44, 1.8), (2.0, 0, 0.9), "trim", bevel=0.02)
    b.box((0.52, 0.52, 0.1), (2.0, 0, 1.85), "concrete")
    b.box((3.9, 0.28, 0.25), (0, 0, 0.12), "concrete")
    for i in range(3):  # poster scraps
        b.box((0.45, 0.02, 0.6), (-1.2 + i * 0.9, 0.14, 0.85 + (i % 2) * 0.1), ("white", "accent", "yellow")[i])
    return b.obj()


def power_pole():
    b = B("power_pole")
    b.cyl(0.11, 0.075, 8.2, (0, 0, 4.1), "concrete", seg=10)
    b.box((1.9, 0.1, 0.12), (0, 0, 7.6), "dark")
    b.box((1.4, 0.1, 0.1), (0, 0, 7.0), "dark")
    b.rod((-0.6, 0, 7.6), (0, 0, 7.0), 0.02, "dark")
    b.rod((0.6, 0, 7.6), (0, 0, 7.0), 0.02, "dark")
    for x in (-0.85, 0.0, 0.85):
        b.cyl(0.04, 0.03, 0.16, (x, 0, 7.74), "white", seg=8)
    for x in (-0.6, 0.6):
        b.cyl(0.035, 0.028, 0.14, (x, 0, 7.12), "white", seg=8)
    b.box((0.62, 0.48, 0.8), (0, -0.36, 5.4), "metal", bevel=0.03)
    for i in range(5):
        b.box((0.66, 0.02, 0.6), (0, -0.62, 5.2 + i * 0.0), "dark")
    b.box((0.12, 1.4, 0.07), (0, 0.7, 6.4), "dark")
    b.box((0.3, 0.42, 0.12), (0, 1.38, 6.36), "dark", bevel=0.03)
    b.box((0.24, 0.32, 0.02), (0, 1.38, 6.29), "white")
    b.box((0.4, 0.04, 0.55), (0, 0.13, 2.4), "yellow")  # pole notice
    for k in range(4):
        b.box((0.08, 0.2, 0.02), (0, 0.11, 1.0 + k * 0.4), "dark")  # climbing pegs
    return b.obj()


def mirror_pole():
    b = B("mirror_pole")
    b.cyl(0.045, 0.045, 3.0, (0, 0, 1.5), "metal", seg=8)
    b.cyl(0.38, 0.38, 0.08, (0, 0.1, 2.95), "orange", rot=(PI / 2 - 0.2, 0, 0), seg=24)
    b.cyl(0.31, 0.31, 0.1, (0, 0.11, 2.95), "glass", rot=(PI / 2 - 0.2, 0, 0), seg=24)
    b.box((0.08, 0.12, 0.08), (0, 0.04, 2.95), "metal")
    return b.obj()


def sign_round():
    b = B("sign_round")
    b.cyl(0.04, 0.04, 2.6, (0, 0, 1.3), "metal", seg=8)
    b.cyl(0.34, 0.34, 0.04, (0, 0.05, 2.45), "red", rot=(PI / 2, 0, 0), seg=24)
    b.cyl(0.26, 0.26, 0.05, (0, 0.05, 2.45), "white", rot=(PI / 2, 0, 0), seg=24)
    b.box((0.36, 0.05, 0.06), (0, 0.08, 2.45), "dark")
    return b.obj()


def sign_rect():
    b = B("sign_rect")
    for x in (-0.55, 0.55):
        b.cyl(0.04, 0.04, 2.8, (x, 0, 1.4), "metal", seg=8)
    b.box((1.5, 0.06, 0.9), (0, 0.05, 2.35), "accent", bevel=0.03)
    b.box((1.36, 0.03, 0.76), (0, 0.09, 2.35), "white")
    return b.obj()


def cone():
    b = B("cone")
    b.box((0.4, 0.4, 0.04), (0, 0, 0.02), "orange", bevel=0.02)
    b.cyl(0.16, 0.03, 0.55, (0, 0, 0.31), "orange", seg=14)
    b.cyl(0.115, 0.09, 0.09, (0, 0, 0.3), "white", seg=14)
    return b.obj()


def bollard():
    b = B("bollard")
    b.cyl(0.08, 0.08, 0.8, (0, 0, 0.4), "yellow", seg=12)
    b.cyl(0.083, 0.083, 0.12, (0, 0, 0.62), "dark", seg=12)
    b.sph((0.08, 0.08, 0.05), (0, 0, 0.8), "yellow")
    return b.obj()


def wheelie_bin():
    b = B("bin")
    b.box((0.56, 0.62, 0.9), (0, 0, 0.5), "green2", bevel=0.04)
    b.box((0.62, 0.68, 0.06), (0, 0.02, 0.97), "green", bevel=0.02)
    b.box((0.5, 0.06, 0.06), (0, -0.33, 0.92), "dark")
    for x in (-0.24, 0.24):
        b.cyl(0.07, 0.07, 0.05, (x, -0.28, 0.07), "dark", rot=(0, PI / 2, 0))
    b.box((0.3, 0.02, 0.2), (0, 0.32, 0.6), "white")
    return b.obj()


def wheel(b, x, y, z, R=0.17, r=0.06, axis_x=True):
    b.torus(R, r, (x, y, z), "dark", rot=(0, PI / 2, 0), seg=16, rseg=6)
    b.cyl(R * 0.6, R * 0.6, 0.05, (x, y, z), "metal", rot=(0, PI / 2, 0), seg=12)


def scooter():
    b = B("scooter")
    wheel(b, 0, 0.55, 0.22)
    wheel(b, 0, -0.55, 0.22)
    b.box((0.34, 0.9, 0.36), (0, -0.3, 0.52), "accent", bevel=0.12, seg=3)
    b.box((0.3, 0.5, 0.08), (0, 0.15, 0.3), "dark", bevel=0.02)
    b.box((0.38, 0.16, 0.72), (0, 0.46, 0.66), "accent", rot=(-0.22, 0, 0), bevel=0.06, seg=2)
    b.box((0.3, 0.62, 0.1), (0, -0.28, 0.78), "dark", bevel=0.05, seg=2)
    b.rod((0, 0.5, 0.95), (0, 0.55, 0.22), 0.03, "metal")
    b.box((0.64, 0.05, 0.05), (0, 0.52, 1.06), "dark")
    b.sph((0.07, 0.05, 0.06), (0, 0.58, 0.98), "white")
    b.box((0.25, 0.2, 0.06), (0, 0.6, 0.38), "accent", bevel=0.03)  # mudguard
    for x in (-0.25, 0.25):
        b.rod((x, 0.52, 1.06), (x * 1.1, 0.5, 1.25), 0.008, "dark")
        b.cyl(0.04, 0.04, 0.01, (x * 1.1, 0.5, 1.26), "glass", rot=(PI / 2, 0, 0), seg=10)
    return b.obj()


def bicycle():
    b = B("bicycle")
    for y in (0.52, -0.52):
        b.torus(0.33, 0.022, (0, y, 0.35), "dark", rot=(0, PI / 2, 0), seg=24, rseg=5)
        b.cyl(0.04, 0.04, 0.06, (0, y, 0.35), "metal", rot=(0, PI / 2, 0), seg=8)
    P = {"bb": (0, -0.05, 0.3), "seat": (0, -0.2, 0.82), "head": (0, 0.38, 0.85), "rear": (0, -0.52, 0.35), "front": (0, 0.52, 0.35)}
    for a, c in (("bb", "seat"), ("seat", "head"), ("bb", "head"), ("bb", "rear"), ("seat", "rear"), ("head", "front")):
        b.rod(P[a], P[c], 0.022, "red")
    b.box((0.12, 0.22, 0.05), (0, -0.22, 0.88), "dark", bevel=0.02)
    b.rod((0, 0.38, 0.85), (0, 0.36, 1.0), 0.02, "metal")
    b.box((0.5, 0.03, 0.03), (0, 0.36, 1.0), "dark")
    b.box((0.25, 0.3, 0.03), (0, 0.55, 0.78), "metal")  # basket base
    return b.obj()


def tree_round():
    b = B("tree_round")
    b.cyl(0.2, 0.13, 2.8, (0, 0, 1.4), "wood", seg=8)
    b.rod((0, 0, 2.2), (0.8, 0.2, 3.1), 0.07, "wood")
    b.rod((0, 0, 2.4), (-0.7, -0.3, 3.3), 0.07, "wood")
    for (x, y, z, s) in ((0, 0, 3.6, 1.35), (0.95, 0.3, 3.2, 0.95), (-0.9, -0.3, 3.35, 1.0), (0.2, -0.8, 3.1, 0.9), (0.1, 0.6, 4.3, 0.9), (-0.4, 0.3, 4.0, 0.85)):
        b.ico((s, s, s * 0.85), (x, y, z), "green", sub=1, jitter=0.12, rot=(random.random(), random.random(), random.random()))
    for (x, y, z, s) in ((0.3, 0.4, 2.85, 0.8), (-0.5, -0.2, 2.9, 0.75)):
        b.ico((s, s, s * 0.7), (x, y, z), "green2", sub=1, jitter=0.12)
    return b.obj()


def tree_tall():
    b = B("tree_tall")
    pts = [(0, 0, 0), (0.15, 0.05, 1.8), (-0.1, 0.1, 3.4), (0.2, -0.05, 5.0)]
    for a, c in zip(pts, pts[1:]):
        b.rod(a, c, 0.12, "wood")
    for (x, y, z, s) in ((0.2, 0, 5.4, 1.0), (-0.6, 0.2, 4.8, 0.8), (0.7, -0.2, 4.6, 0.75), (0.0, 0.3, 6.1, 0.75), (-0.2, -0.4, 3.9, 0.6), (0.6, 0.4, 3.6, 0.55)):
        b.ico((s, s, s * 0.8), (x, y, z), "green", sub=1, jitter=0.15, rot=(random.random(), random.random(), 0))
    return b.obj()


def banyan():
    b = B("banyan")
    b.cyl(0.6, 0.4, 4.0, (0, 0, 2.0), "wood", seg=10)
    for i in range(7):
        a = i / 7 * 2 * PI
        r = 2.0 + (i % 2) * 0.8
        b.rod((math.cos(a) * 0.3, math.sin(a) * 0.3, 3.4), (math.cos(a) * r, math.sin(a) * r, 5.0), 0.16, "wood")
        b.rod((math.cos(a) * r * 0.85, math.sin(a) * r * 0.85, 4.8), (math.cos(a) * r * 0.9, math.sin(a) * r * 0.9, 0.0), 0.04, "wood")  # aerial root
        b.ico((1.6, 1.6, 1.1), (math.cos(a) * r, math.sin(a) * r, 5.6), "green", sub=1, jitter=0.12, rot=(0, 0, a))
    b.ico((2.6, 2.6, 1.6), (0, 0, 6.4), "green", sub=1, jitter=0.1)
    b.ico((1.8, 1.8, 1.0), (0.5, 0.4, 7.4), "green2", sub=1, jitter=0.1)
    b.cyl(1.6, 1.7, 0.5, (0, 0, 0.25), "concrete", seg=16)  # platform (katta)
    b.torus(0.7, 0.04, (0, 0, 1.4), "red", seg=18, rseg=5)  # sacred thread
    return b.obj()


def bush():
    b = B("bush")
    for (x, y, z, s) in ((0, 0, 0.35, 0.55), (0.45, 0.1, 0.3, 0.42), (-0.42, -0.05, 0.28, 0.4), (0.1, 0.25, 0.55, 0.35)):
        b.ico((s, s, s * 0.85), (x, y, z), "green2" if z < 0.32 else "green", sub=1, jitter=0.15)
    return b.obj()


def chai_cart():
    b = B("chai_cart")
    b.box((1.5, 0.85, 0.85), (0, 0, 0.75), "wood", bevel=0.03)
    for i in range(4):
        b.box((1.52, 0.87, 0.03), (0, 0, 0.45 + i * 0.2), "dark")
    b.box((1.6, 0.95, 0.06), (0, 0, 1.2), "metal")
    for x in (-0.6, 0.6):
        b.torus(0.32, 0.04, (x, 0.47, 0.35), "dark", rot=(PI / 2, 0, 0), seg=18, rseg=5)
        b.rod((x, 0.45, 0.35), (x, -0.45, 0.35), 0.025, "metal")
    for x, y in ((-0.72, -0.42), (0.72, -0.42), (-0.72, 0.42), (0.72, 0.42)):
        b.rod((x, y, 1.2), (x, y, 2.15), 0.025, "metal")
    for i in range(6):
        b.box((0.3, 1.15, 0.06), (-0.75 + i * 0.3, 0, 2.2), ("accent", "white")[i % 2], rot=(0, 0, 0))
    b.box((1.8, 0.05, 0.25), (0, 0.6, 2.08), "accent")  # valance
    b.cyl(0.18, 0.18, 0.12, (-0.4, 0, 1.3), "dark", seg=12)  # stove
    b.sph((0.15, 0.15, 0.14), (-0.4, 0, 1.48), "metal")  # kettle
    b.rod((-0.28, 0, 1.48), (-0.15, 0, 1.6), 0.02, "metal")
    b.torus(0.08, 0.012, (-0.4, 0, 1.62), "dark", rot=(PI / 2, 0, 0), seg=10, arc=PI)
    for i in range(5):
        b.cyl(0.035, 0.03, 0.1, (0.15 + i * 0.1, 0.15, 1.28), "glass", seg=8)
    b.box((0.5, 0.3, 0.04), (0.35, 0.15, 1.24), "metal")
    b.box((0.6, 0.02, 0.35), (0, 0.44, 0.95), "yellow")  # menu plate
    b.box((0.6, 0.3, 0.6), (0.9, -0.1, 0.3), "blue", bevel=0.03)  # water can
    return b.obj()


def bench():
    b = B("bench")
    for i in range(3):
        b.box((1.6, 0.12, 0.04), (0, -0.15 + i * 0.14, 0.45), "wood", bevel=0.01)
    for i in range(2):
        b.box((1.6, 0.04, 0.12), (0, -0.26, 0.65 + i * 0.16), "wood", bevel=0.01)
    for x in (-0.7, 0.7):
        b.box((0.06, 0.45, 0.06), (x, 0, 0.42), "dark")
        b.box((0.06, 0.06, 0.45), (x, 0.17, 0.22), "dark")
        b.box((0.06, 0.06, 0.85), (x, -0.22, 0.42), "dark")
    return b.obj()


def planter():
    b = B("planter")
    b.box((0.6, 0.6, 0.5), (0, 0, 0.25), "concrete", bevel=0.03)
    b.box((0.5, 0.5, 0.05), (0, 0, 0.5), "wood")
    for (x, y, z, s) in ((0, 0, 0.8, 0.35), (0.15, 0.1, 1.05, 0.25), (-0.12, -0.08, 1.0, 0.25)):
        b.ico((s, s, s), (x, y, z), "green", sub=1, jitter=0.15)
    return b.obj()


def street_lamp():
    b = B("street_lamp")
    b.cyl(0.09, 0.06, 5.5, (0, 0, 2.75), "dark", seg=10)
    b.cyl(0.15, 0.15, 0.4, (0, 0, 0.2), "dark", seg=10)
    pts = [(0, 0, 5.5), (0, 0.4, 5.85), (0, 1.0, 5.9)]
    for a, c in zip(pts, pts[1:]):
        b.rod(a, c, 0.045, "dark")
    b.box((0.25, 0.5, 0.12), (0, 1.15, 5.85), "dark", bevel=0.04)
    b.box((0.18, 0.38, 0.03), (0, 1.15, 5.78), "white")
    return b.obj()


def guardrail():
    b = B("guardrail")
    for x in (-1.45, 1.45):
        b.box((0.12, 0.14, 0.8), (x, 0, 0.4), "metal")
        b.box((0.16, 0.18, 0.04), (x, 0, 0.82), "metal")
    b.box((3.1, 0.08, 0.32), (0, 0.1, 0.58), "white", bevel=0.03, seg=2)
    b.box((3.1, 0.04, 0.06), (0, 0.15, 0.58), "metal")
    for x in (-1.45, 1.45):
        for z in (0.5, 0.66):
            b.cyl(0.025, 0.025, 0.03, (x, 0.16, z), "metal", rot=(PI / 2, 0, 0), seg=8)
    return b.obj()


def vending():
    b = B("vending")
    b.box((0.95, 0.78, 1.85), (0, 0, 0.95), "accent", bevel=0.04, seg=2)
    b.box((0.98, 0.8, 0.08), (0, 0, 0.04), "dark")
    b.box((0.66, 0.04, 0.9), (-0.08, 0.38, 1.3), "glass")
    cols = ("red", "blue", "yellow", "white", "green", "orange")
    for r in range(3):
        for c in range(5):
            b.cyl(0.04, 0.04, 0.14, (-0.32 + c * 0.12, 0.4, 1.0 + r * 0.28), cols[(r * 5 + c) % 6], seg=8)
        b.box((0.62, 0.06, 0.02), (-0.08, 0.4, 0.92 + r * 0.28), "white")
    b.box((0.16, 0.04, 0.5), (0.36, 0.39, 1.25), "dark")
    b.box((0.6, 0.05, 0.2), (-0.08, 0.4, 0.4), "dark")
    b.box((0.9, 0.03, 0.18), (0, 0.39, 1.8), "white")
    return b.obj()


def crates():
    b = B("crates")
    for (x, y, z, r) in ((0, 0, 0.22, 0.0), (0.5, 0.05, 0.22, 0.2), (0.22, 0.0, 0.66, -0.15)):
        b.box((0.48, 0.38, 0.42), (x, y, z), "accent", rot=(0, 0, r), bevel=0.02)
        b.box((0.5, 0.4, 0.04), (x, y, z + 0.05), "dark", rot=(0, 0, r))
    return b.obj()


def auto_rickshaw():
    b = B("auto")
    wheel(b, 0, 1.15, 0.26, R=0.2, r=0.07)
    wheel(b, 0.62, -0.75, 0.26, R=0.2, r=0.07)
    wheel(b, -0.62, -0.75, 0.26, R=0.2, r=0.07)
    b.box((1.3, 1.8, 0.55), (0, -0.35, 0.62), "green", bevel=0.14, seg=3)
    b.box((0.6, 0.7, 0.75), (0, 0.95, 0.75), "green", bevel=0.18, seg=3)
    b.box((1.36, 1.95, 0.14), (0, -0.3, 1.9), "yellow", bevel=0.14, seg=3)
    b.box((1.3, 0.1, 1.2), (0, -1.22, 1.32), "yellow", bevel=0.05)
    b.box((0.12, 1.0, 0.5), (0.62, -0.75, 1.15), "yellow", bevel=0.04)
    b.box((0.12, 1.0, 0.5), (-0.62, -0.75, 1.15), "yellow", bevel=0.04)
    for x in (-0.55, 0.55):
        b.rod((x, 0.62, 0.9), (x * 1.05, 0.55, 1.85), 0.03, "dark")
    b.box((1.05, 0.03, 0.6), (0, 0.66, 1.42), "glass", rot=(-0.12, 0, 0))
    b.box((1.1, 0.5, 0.25), (0, -0.7, 0.95), "dark", bevel=0.05)  # seat
    b.box((0.7, 0.05, 0.05), (0, 0.6, 1.15), "dark")  # handlebar
    b.sph((0.08, 0.05, 0.08), (0, 1.32, 0.95), "white")
    b.box((1.32, 0.05, 0.08), (0, -0.35, 0.36), "dark")
    return b.obj()


def junction_box():
    b = B("junction")
    b.box((0.6, 0.35, 1.1), (0, 0, 0.55), "metal", bevel=0.03)
    b.box((0.5, 0.02, 0.9), (0, 0.18, 0.6), "dark")
    b.box((0.25, 0.03, 0.18), (0, 0.19, 0.85), "yellow")
    return b.obj()


def build_kit():
    for fn in (
        house_a, house_b, house_c, house_d, wall_seg, power_pole, mirror_pole, sign_round, sign_rect,
        cone, bollard, wheelie_bin, scooter, bicycle, tree_round, tree_tall, banyan, bush, chai_cart,
        bench, planter, street_lamp, guardrail, vending, crates, auto_rickshaw, junction_box,
    ):
        fn()


# ================================================================= export


def export(path):
    kwargs = dict(
        filepath=path,
        export_format="GLB",
        use_selection=False,
        export_apply=True,
        export_yup=True,
        export_animations=False,
        export_materials="EXPORT",
    )
    try:
        bpy.ops.export_scene.gltf(**kwargs)
    except TypeError:
        kwargs.pop("export_animations", None)
        bpy.ops.export_scene.gltf(**kwargs)


def clear():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for me in list(bpy.data.meshes):
        bpy.data.meshes.remove(me)


clear()
build_boy()
export(os.path.join(OUT_DIR, "boy.glb"))
clear()
build_kit()
export(os.path.join(OUT_DIR, "kit.glb"))
print("ASSETS_OK", OUT_DIR)
