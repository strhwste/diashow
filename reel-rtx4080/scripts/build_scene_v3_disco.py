"""
DIASHOW — "1978 → NOW: THE SLIDE EVENING" (Energetic 118 BPM Disco Cut)
Blender 5.2.0 LTS Procedural 3D Cinematic Scene Builder (v3)
Vertical 9:16 (1080x1920), 30 FPS, 118 BPM (16 bars = 976 frames = 32.533s)
Cut to "Lady Bug (Disco Mix) – Bumblebee Unlimited" @ 118 BPM

Features:
  - Rich 1978 lived-in European patina (table runner, Merian Italien '78 magazine,
    ceramic coaster, amber cognac glass, potted Monstera plant, golden Xmas bokeh lights)
  - 1978 Analog Corded Remote with 3D coiled spiral cable + 1978 Glowing Analog Lightbox
  - STEP-BY-STEP 1978 -> NOW TRANSFORMATION on exact 118 BPM downbeats:
      * Bar 7 (fr 428): Corded Remote + Spiral Cable -> Smartphone (DIASHOW MK II)
      * Bar 8 (fr 489): Analog Wooden Lightbox       -> Laptop (REAL diashow Lightbox Studio)
      * Bar 9 (fr 550): Wetzlar P-250 Projector      -> Vanishes; Laptop switches to Live Projection
  - Real 118 BPM energetic half-bar / 1-bar Disco Peak Montage (Bars 10-13)
  - Physical 3D Optical Shutter-Wipe Blade + Warm Halogen Burn flashes on key transitions
  - New End Card: DIASHOW | FREE & COMPLETELY LOCAL | strhwste.github.io/diashow | NO DOWNLOAD OR UPLOAD NEEDED
"""

import math
import os
import random
import bpy
import bmesh
from mathutils import Vector

BASE_DIR = "/Users/severinhackspiel/.copilot/session-state/b74e66df-b574-451a-89f4-493a4fcd3b2f/files/reel"
TEX_DIR = os.path.join(BASE_DIR, "textures")
RENDER_DIR = os.path.join(BASE_DIR, "renders_v2")
BLEND_PATH = os.path.join(BASE_DIR, "diashow_1978_v2_disco.blend")

FPS = 30
BPM = 118.0
BAR_FRAMES = (240.0 / BPM) * FPS  # 61.016949 frames/bar


def bar_frame(bar_index: float) -> int:
    return int(round(bar_index * BAR_FRAMES)) + 1


F_TOTAL = bar_frame(16) - 1  # 976 frames (32.533s)

# 15 Energetic 118 BPM Beat-Locked Cuts (16 Bars = 64 Beats)
CUTS = [
    (1,  "01_Room1978",        bar_frame(0.0),  bar_frame(1.5) - 1),   # 1..92     1978 room, lamp, plant, xmas bokeh, table
    (2,  "02_LensIgnite",      bar_frame(1.5),  bar_frame(2.5) - 1),   # 93..153   Wetzlar lens macro + Bar 2 halogen ignition
    (3,  "03_CordedClicker",   bar_frame(2.5),  bar_frame(3.5) - 1),   # 154..214  1978 corded remote + spiral cable, Bar 3 press
    (4,  "04_FirstMemory",     bar_frame(3.5),  bar_frame(5.0) - 1),   # 215..305  Wall Slide 01 + dust + xmas bokeh
    (5,  "05_AnalogLightbox",  bar_frame(5.0),  bar_frame(6.0) - 1),   # 306..366  1978 wooden backlit lightbox + 6 mini slides + boxes
    (6,  "06_Step0_1978Table", bar_frame(6.0),  bar_frame(7.0) - 1),   # 367..427  Hero Table: 100% 1978 (Projector + Corded + Analog LB)
    (7,  "07_Step1_PhoneSwap", bar_frame(7.0),  bar_frame(8.0) - 1),   # 428..488  STEP 1: Corded Remote -> DIASHOW MK II Phone!
    (8,  "08_Step2_Lightbox",  bar_frame(8.0),  bar_frame(9.0) - 1),   # 489..549  STEP 2: Analog Lightbox -> REAL diashow Lightbox Studio!
    (9,  "09_Step3_ProjNow",   bar_frame(9.0),  bar_frame(10.0) - 1),  # 550..610  STEP 3: Old Projector gone, Laptop Live Projection!
    (10, "10_Peak_Wall2",      bar_frame(10.0), bar_frame(10.5) - 1),  # 611..641  DISCO PEAK: Wall Slide 02 (Alpen) — 0.5 bar!
    (11, "11_Peak_PhoneHero",  bar_frame(10.5), bar_frame(11.0) - 1),  # 642..671  DISCO PEAK: Close-up Phone Clicker MK II — 0.5 bar!
    (12, "12_Peak_Wall3",      bar_frame(11.0), bar_frame(11.5) - 1),  # 672..702  DISCO PEAK: Wall Slide 03 (Country Road) — 0.5 bar!
    (13, "13_Peak_LightboxUI", bar_frame(11.5), bar_frame(12.0) - 1),  # 703..732  DISCO PEAK: Hero close-up REAL Lightbox Studio — 0.5 bar!
    (14, "14_Peak_Wall4",      bar_frame(12.0), bar_frame(12.5) - 1),  # 733..763  DISCO PEAK: Wall Slide 04 (Paris '76) — 0.5 bar!
    (15, "15_Peak_GlassBokeh", bar_frame(12.5), bar_frame(13.0) - 1),  # 764..793  DISCO PEAK: Crystal glass + Xmas bokeh sweep — 0.5 bar!
    (16, "16_FinalMemories",   bar_frame(13.0), bar_frame(15.0) - 1),  # 794..915  Wall Slide 05 -> 06 (Bar 13.5), Bar 14-15 lamp dims!
    (17, "17_TheEnd",          bar_frame(15.0), F_TOTAL),              # 916..976  DIASHOW | FREE & COMPLETELY LOCAL | URL
]

# Shutter-wipe transition frames (exact beat downbeats where mechanical wipe zips across!)
WIPE_FRAMES = [
    bar_frame(3.5),   # Into First Memory
    bar_frame(7.0),   # Step 1: Corded -> Phone
    bar_frame(8.0),   # Step 2: Analog Lightbox -> Digital Lightbox Studio
    bar_frame(9.0),   # Step 3: Old Projector -> Live Projection
    bar_frame(10.0),  # Peak Wall 2
    bar_frame(11.0),  # Peak Wall 3
    bar_frame(12.0),  # Peak Wall 4
    bar_frame(13.0),  # Peak Wall 5
]


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def iter_fcurves(ob):
    if not (ob.animation_data and ob.animation_data.action):
        return []
    act = ob.animation_data.action
    if hasattr(act, 'fcurves'):
        return act.fcurves
    slot = ob.animation_data.action_slot
    if slot and act.layers:
        for layer in act.layers:
            for strip in layer.strips:
                bag = strip.channelbag(slot)
                if bag:
                    return bag.fcurves
    return []


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def set_smooth(obj):
    if obj.type == 'MESH' and obj.data:
        for p in obj.data.polygons:
            p.use_smooth = True


def add_bevel(obj, width=0.004, segments=3):
    mod = obj.modifiers.new(name="Bevel", type='BEVEL')
    mod.width = width
    mod.segments = segments
    mod.limit_method = 'ANGLE'
    return mod


def load_image(filename):
    path = os.path.join(TEX_DIR, filename)
    return bpy.data.images.load(path, check_existing=True)


def make_collection(name, parent=None):
    col = bpy.data.collections.new(name)
    if parent is None:
        bpy.context.scene.collection.children.link(col)
    else:
        parent.children.link(col)
    return col


def link_obj(obj, col):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)


def create_box(name, size, loc, col, rot=(0, 0, 0), mat=None, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (size[0], size[1], size[2])
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel > 0:
        add_bevel(obj, width=bevel, segments=3)
    if mat:
        obj.data.materials.append(mat)
    link_obj(obj, col)
    return obj


def create_cyl(name, radius, depth, loc, col, rot=(0, 0, 0), verts=48, mat=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    set_smooth(obj)
    if mat:
        obj.data.materials.append(mat)
    link_obj(obj, col)
    return obj


def create_plane(name, width, height, loc, col, rot=(0, 0, 0), mat=None):
    bpy.ops.mesh.primitive_plane_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (width, height, 1.0)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if mat:
        obj.data.materials.append(mat)
    link_obj(obj, col)
    return obj


def set_vis_range(root_or_list, visible_from, visible_until):
    """Show object(s) and all descendants only in [visible_from, visible_until]."""
    objs = []
    if isinstance(root_or_list, (list, tuple)):
        roots = root_or_list
    else:
        roots = [root_or_list]

    def collect(o):
        objs.append(o)
        for ch in o.children:
            collect(ch)

    for r in roots:
        collect(r)

    for o in objs:
        if visible_from > 1:
            o.hide_render = True
            o.hide_viewport = True
            o.keyframe_insert('hide_render', frame=1)
            o.keyframe_insert('hide_render', frame=visible_from - 1)
        o.hide_render = False
        o.hide_viewport = False
        o.keyframe_insert('hide_render', frame=visible_from)
        if visible_until < F_TOTAL:
            o.keyframe_insert('hide_render', frame=visible_until)
            o.hide_render = True
            o.hide_viewport = True
            o.keyframe_insert('hide_render', frame=visible_until + 1)


def create_frustum_mesh(name, lens_pos, wall_center, wall_w, wall_h, col, mat):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    lr = 0.024
    v0 = bm.verts.new(lens_pos + Vector((-lr, 0.0, -lr * 0.67)))
    v1 = bm.verts.new(lens_pos + Vector((lr, 0.0, -lr * 0.67)))
    v2 = bm.verts.new(lens_pos + Vector((lr, 0.0, lr * 0.67)))
    v3 = bm.verts.new(lens_pos + Vector((-lr, 0.0, lr * 0.67)))
    hw, hh = wall_w * 0.49, wall_h * 0.49
    wy = wall_center.y - 0.06
    v4 = bm.verts.new(Vector((wall_center.x - hw, wy, wall_center.z - hh)))
    v5 = bm.verts.new(Vector((wall_center.x + hw, wy, wall_center.z - hh)))
    v6 = bm.verts.new(Vector((wall_center.x + hw, wy, wall_center.z + hh)))
    v7 = bm.verts.new(Vector((wall_center.x - hw, wy, wall_center.z + hh)))
    bm.faces.new((v0, v1, v2, v3))
    bm.faces.new((v4, v7, v6, v5))
    bm.faces.new((v0, v4, v5, v1))
    bm.faces.new((v1, v5, v6, v2))
    bm.faces.new((v2, v6, v7, v3))
    bm.faces.new((v3, v7, v4, v0))
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    obj.visible_shadow = False
    col.objects.link(obj)
    return obj


def create_coiled_cable(name, p_start, p_end, col, mat, coils=18, coil_r=0.0085, wire_r=0.0022):
    """Build a realistic 1978 coiled telephone/projector remote spiral cord."""
    curve_data = bpy.data.curves.new(name, type='CURVE')
    curve_data.dimensions = '3D'
    curve_data.bevel_depth = wire_r
    curve_data.bevel_resolution = 4
    spline = curve_data.splines.new('POLY')

    steps = coils * 10
    spline.points.add(steps)
    p0 = Vector(p_start)
    p1 = Vector(p_end)
    chord = p1 - p0
    # Slight natural S-curve sag across the walnut tabletop
    perp = Vector((-chord.y, chord.x, 0)).normalized()

    for i in range(steps + 1):
        t = i / steps
        # Smooth natural bend on tabletop
        sag = math.sin(t * math.pi) * 0.075
        base = p0.lerp(p1, t) + perp * sag
        # Taper coils down at the two plug ends
        env = min(1.0, t * 8.0, (1.0 - t) * 8.0)
        ang = t * coils * math.tau
        offset = perp * (math.cos(ang) * coil_r * env) + Vector((0, 0, (math.sin(ang) * 0.5 + 0.5) * coil_r * 1.4 * env))
        pt = base + offset
        spline.points[i].co = (pt.x, pt.y, pt.z, 1.0)

    obj = bpy.data.objects.new(name, curve_data)
    obj.data.materials.append(mat)
    col.objects.link(obj)
    return obj


# ---------------------------------------------------------------------------
# Physically Based Materials (Rich 1978 Patina & Authentic App Screens)
# ---------------------------------------------------------------------------
def build_materials():
    mats = {}

    def make_wood(name, col_a, col_b, rough=0.30, scale=6.0, patina=True):
        m = bpy.data.materials.new(name)
        nt = m.node_tree
        nt.nodes.clear()
        out = nt.nodes.new('ShaderNodeOutputMaterial')
        bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
        tc = nt.nodes.new('ShaderNodeTexCoord')
        mp = nt.nodes.new('ShaderNodeMapping')
        mp.inputs['Scale'].default_value = (scale, scale * 0.18, scale)
        noise = nt.nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = 3.5
        noise.inputs['Detail'].default_value = 10.0
        noise.inputs['Roughness'].default_value = 0.65
        noise.inputs['Distortion'].default_value = 1.8
        ramp = nt.nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].position = 0.24
        ramp.color_ramp.elements[0].color = col_a
        ramp.color_ramp.elements[1].position = 0.78
        ramp.color_ramp.elements[1].color = col_b

        # Patina wear variation in roughness (fingerprints, subtle aged varnish sheen)
        wear = nt.nodes.new('ShaderNodeTexNoise')
        wear.inputs['Scale'].default_value = 8.0
        wear.inputs['Detail'].default_value = 6.0
        rmap = nt.nodes.new('ShaderNodeMapRange')
        rmap.inputs['To Min'].default_value = max(0.10, rough - 0.14)
        rmap.inputs['To Max'].default_value = min(0.85, rough + (0.18 if patina else 0.10))

        bump = nt.nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value = 0.065
        bump.inputs['Distance'].default_value = 0.002

        bsdf.inputs['Coat Weight'].default_value = 0.28
        bsdf.inputs['Coat Roughness'].default_value = 0.24

        nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
        nt.links.new(mp.outputs['Vector'], noise.inputs['Vector'])
        nt.links.new(noise.outputs['Fac'], ramp.inputs['Fac'])
        nt.links.new(ramp.outputs['Color'], bsdf.inputs['Base Color'])
        nt.links.new(tc.outputs['Object'], wear.inputs['Vector'])
        nt.links.new(wear.outputs['Fac'], rmap.inputs['Value'])
        nt.links.new(rmap.outputs['Result'], bsdf.inputs['Roughness'])
        nt.links.new(noise.outputs['Fac'], bump.inputs['Height'])
        nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
        nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
        return m

    mats['walnut'] = make_wood('Walnut_Patina', (0.048, 0.023, 0.011, 1), (0.140, 0.068, 0.028, 1), rough=0.28, scale=5.0)
    mats['teak'] = make_wood('Teak_Patina', (0.075, 0.036, 0.016, 1), (0.180, 0.088, 0.036, 1), rough=0.34, scale=4.5)
    mats['parquet'] = make_wood('Oak_Parquet', (0.058, 0.032, 0.015, 1), (0.140, 0.078, 0.036, 1), rough=0.38, scale=2.8)

    # Woven Vintage 1970s Linen Table Runner
    m = bpy.data.materials.new('Table_Runner_Linen')
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    noise = nt.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 190.0
    noise.inputs['Detail'].default_value = 8.0
    bump = nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.16
    bump.inputs['Distance'].default_value = 0.0015
    nt.links.new(noise.outputs['Fac'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    bsdf.inputs['Base Color'].default_value = (0.44, 0.36, 0.25, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.94
    mats['table_runner'] = m

    # Faded 1978 European Wallpaper
    m = bpy.data.materials.new('Wallpaper_1978')
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (4.8, 4.8, 4.8)
    img_node = nt.nodes.new('ShaderNodeTexImage')
    img_node.image = load_image('wallpaper_1978.png')
    bump = nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.08
    bump.inputs['Distance'].default_value = 0.002
    bsdf.inputs['Roughness'].default_value = 0.90
    nt.links.new(tc.outputs['UV'], mp.inputs['Vector'])
    nt.links.new(mp.outputs['Vector'], img_node.inputs['Vector'])
    nt.links.new(img_node.outputs['Color'], bsdf.inputs['Base Color'])
    nt.links.new(img_node.outputs['Color'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    mats['wallpaper'] = m

    m = bpy.data.materials.new('Plaster_Vintage')
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.34, 0.29, 0.23, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.92
    mats['plaster'] = m

    m = bpy.data.materials.new('Curtain_Burgundy')
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.21, 0.035, 0.040, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.84
    if 'Sheen Weight' in bsdf.inputs:
        bsdf.inputs['Sheen Weight'].default_value = 0.72
        bsdf.inputs['Sheen Roughness'].default_value = 0.45
    mats['curtain'] = m

    m = bpy.data.materials.new('Fabric_Olive')
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    noise = nt.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 140.0
    bump = nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.14
    bump.inputs['Distance'].default_value = 0.002
    nt.links.new(noise.outputs['Fac'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    bsdf.inputs['Base Color'].default_value = (0.12, 0.145, 0.070, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.92
    mats['olive_fabric'] = m

    m = bpy.data.materials.new('Rug_Wool')
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    noise = nt.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 95.0
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (0.13, 0.080, 0.048, 1)
    ramp.color_ramp.elements[1].color = (0.23, 0.150, 0.088, 1)
    nt.links.new(noise.outputs['Fac'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.95
    mats['rug'] = m

    # Monstera / Ficus Plant Leaves & Terracotta Pot
    m = bpy.data.materials.new('Plant_Leaf')
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.042, 0.105, 0.038, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.36
    bsdf.inputs['Coat Weight'].default_value = 0.25
    mats['plant_leaf'] = m

    m = bpy.data.materials.new('Terracotta_Pot')
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.42, 0.17, 0.08, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.78
    mats['terracotta'] = m

    # Subtle Warm Golden Christmas Fairy Lights (Dreamy Bokeh Orbs!)
    m = bpy.data.materials.new('Xmas_Bokeh_Gold')
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (1.0, 0.80, 0.38, 1.0)
    bsdf.inputs['Emission Color'].default_value = (1.0, 0.72, 0.26, 1.0)
    bsdf.inputs['Emission Strength'].default_value = 28.0
    mats['xmas_gold'] = m

    m = bpy.data.materials.new('Xmas_Bokeh_Amber')
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (1.0, 0.56, 0.18, 1.0)
    bsdf.inputs['Emission Color'].default_value = (1.0, 0.48, 0.12, 1.0)
    bsdf.inputs['Emission Strength'].default_value = 24.0
    mats['xmas_amber'] = m

    m = bpy.data.materials.new('Pine_Dark')
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.025, 0.052, 0.024, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.85
    mats['pine_dark'] = m

    # 1974 Wetzlar P-250 Matte Bakelite with realistic micro-wear patina
    m = bpy.data.materials.new('Projector_Bakelite')
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    noise = nt.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 420.0
    noise.inputs['Detail'].default_value = 8.0
    wear = nt.nodes.new('ShaderNodeTexNoise')
    wear.inputs['Scale'].default_value = 18.0
    rmap = nt.nodes.new('ShaderNodeMapRange')
    rmap.inputs['To Min'].default_value = 0.26
    rmap.inputs['To Max'].default_value = 0.48
    bump = nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.045
    bump.inputs['Distance'].default_value = 0.0008
    nt.links.new(noise.outputs['Fac'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    nt.links.new(wear.outputs['Fac'], rmap.inputs['Value'])
    nt.links.new(rmap.outputs['Result'], bsdf.inputs['Roughness'])
    bsdf.inputs['Base Color'].default_value = (0.030, 0.028, 0.025, 1.0)
    bsdf.inputs['Specular IOR Level'].default_value = 0.58
    mats['bakelite'] = m

    # Corded Remote Tactile Green & Red Buttons + Black Coiled Cord
    m = bpy.data.materials.new('Remote_Btn_Green')
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.08, 0.34, 0.14, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.30
    bsdf.inputs['Coat Weight'].default_value = 0.35
    mats['btn_green'] = m

    m = bpy.data.materials.new('Remote_Btn_Red')
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.58, 0.09, 0.05, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.32
    mats['btn_red'] = m

    m = bpy.data.materials.new('Rubber_Cord')
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.022, 0.021, 0.020, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.50
    mats['rubber_cord'] = m

    m = bpy.data.materials.new('Brushed_Aluminum')
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.30, 0.28, 0.24, 1.0)
    bsdf.inputs['Metallic'].default_value = 0.92
    bsdf.inputs['Roughness'].default_value = 0.28
    mats['aluminum'] = m

    m = bpy.data.materials.new('Warm_Brass')
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.66, 0.48, 0.18, 1.0)
    bsdf.inputs['Metallic'].default_value = 0.95
    bsdf.inputs['Roughness'].default_value = 0.26
    mats['brass'] = m

    m = bpy.data.materials.new('Ceramic_Coaster')
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.52, 0.44, 0.32, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.65
    mats['coaster'] = m

    def make_image_mat(name, filename, rough=0.72, emission=0.0):
        m = bpy.data.materials.new(name)
        nt = m.node_tree
        bsdf = nt.nodes['Principled BSDF']
        img = nt.nodes.new('ShaderNodeTexImage')
        img.image = load_image(filename)
        nt.links.new(img.outputs['Color'], bsdf.inputs['Base Color'])
        bsdf.inputs['Roughness'].default_value = rough
        if emission > 0:
            nt.links.new(img.outputs['Color'], bsdf.inputs['Emission Color'])
            bsdf.inputs['Emission Strength'].default_value = emission
        return m

    mats['nameplate'] = make_image_mat('Nameplate_Wetzlar', 'nameplate_wetzlar.png', rough=0.30)
    mats['nameplate'].node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = 0.42

    mats['mag_italien'] = make_image_mat('Mag_Italien_78', 'mag_italien_78.png', rough=0.45)
    mats['box_label_1'] = make_image_mat('Box_Label_1', 'box_label_1.png', rough=0.78)
    mats['box_label_2'] = make_image_mat('Box_Label_2', 'box_label_2.png', rough=0.78)
    mats['box_label_3'] = make_image_mat('Box_Label_3', 'box_label_3.png', rough=0.78)
    mats['slide_mount'] = make_image_mat('Slide_Mount', 'slide_mount.png', rough=0.72)

    # 6 glowing backlit 5x5cm slides for the 1978 Analog Wooden Lightbox!
    for n in range(1, 7):
        mats[f'mount_lit_{n}'] = make_image_mat(f'Mount_Lit_{n}', f'mount_slide_0{n}.png', rough=0.35, emission=1.15)

    # Frosted 5000K backlit milk-glass surface of the 1978 Analog Lightbox
    m = bpy.data.materials.new('Analog_Lightbox_Glass')
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.96, 0.92, 0.84, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.22
    bsdf.inputs['Emission Color'].default_value = (1.0, 0.91, 0.76, 1.0)
    bsdf.inputs['Emission Strength'].default_value = 2.6
    mats['analog_lb_glass'] = m

    m = bpy.data.materials.new('Optical_Glass')
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.96, 0.92, 0.84, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.03
    bsdf.inputs['IOR'].default_value = 1.48
    bsdf.inputs['Transmission Weight'].default_value = 0.96
    bsdf.inputs['Coat Weight'].default_value = 0.8
    mats['optical_glass'] = m

    m = bpy.data.materials.new('Crystal_Glass')
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (1.0, 0.95, 0.86, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.04
    bsdf.inputs['IOR'].default_value = 1.50
    bsdf.inputs['Alpha'].default_value = 0.22
    bsdf.inputs['Coat Weight'].default_value = 0.9
    mats['crystal_glass'] = m

    m = bpy.data.materials.new('Amber_Drink')
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.62, 0.24, 0.04, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.06
    bsdf.inputs['Emission Color'].default_value = (0.72, 0.28, 0.04, 1.0)
    bsdf.inputs['Emission Strength'].default_value = 0.25
    mats['amber_drink'] = m

    m = bpy.data.materials.new('Halogen_Core')
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.05, 0.04, 0.03, 1.0)
    bsdf.inputs['Emission Color'].default_value = (1.0, 0.72, 0.34, 1.0)
    bsdf.inputs['Emission Strength'].default_value = 0.0
    mats['halogen_core'] = m

    m = bpy.data.materials.new('Power_LED')
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.6, 0.04, 0.02, 1.0)
    bsdf.inputs['Emission Color'].default_value = (1.0, 0.16, 0.04, 1.0)
    bsdf.inputs['Emission Strength'].default_value = 7.0
    mats['power_led'] = m

    m = bpy.data.materials.new('Lamp_Shade')
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.82, 0.65, 0.40, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.76
    bsdf.inputs['Emission Color'].default_value = (1.0, 0.60, 0.20, 1.0)
    bsdf.inputs['Emission Strength'].default_value = 5.5
    mats['lampshade'] = m

    m = bpy.data.materials.new('Cardboard_Dark')
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.20, 0.15, 0.105, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.86
    mats['cardboard'] = m

    m = bpy.data.materials.new('Tray_Plastic')
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.05, 0.048, 0.044, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.40
    mats['tray_plastic'] = m

    m = bpy.data.materials.new('Laptop_Chassis')
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.036, 0.036, 0.039, 1.0)
    bsdf.inputs['Metallic'].default_value = 0.82
    bsdf.inputs['Roughness'].default_value = 0.32
    mats['laptop_body'] = m

    # Laptop Screen Material: switches cleanly between REAL Lightbox Studio (ui_lightbox.png)
    # and REAL Live Projection (ui_projection.png)!
    m = bpy.data.materials.new('Laptop_Screen')
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    img_lb = nt.nodes.new('ShaderNodeTexImage')
    img_lb.image = load_image('ui_lightbox.png')
    img_proj = nt.nodes.new('ShaderNodeTexImage')
    img_proj.image = load_image('ui_projection.png')
    mix = nt.nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    mix.name = 'UI_Switch_Mix'
    mix.inputs['Factor'].default_value = 0.0  # 0 = Lightbox Studio, 1 = Live Projection!
    bsdf.inputs['Base Color'].default_value = (0.01, 0.01, 0.01, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.06
    bsdf.inputs['Coat Weight'].default_value = 0.45
    bsdf.inputs['Emission Strength'].default_value = 1.75
    nt.links.new(img_lb.outputs['Color'], mix.inputs[6])
    nt.links.new(img_proj.outputs['Color'], mix.inputs[7])
    nt.links.new(mix.outputs[2], bsdf.inputs['Emission Color'])
    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    mats['laptop_screen'] = m

    mats['phone_screen'] = make_image_mat('Phone_Remote_Screen', 'ui_remote.png', rough=0.06, emission=1.65)

    # Projected Slide Material on the Wall (All 6 Holiday Slides!)
    m = bpy.data.materials.new('Projected_Slide_Wall')
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    bsdf.name = 'Projection_BSDF'

    wp_img = nt.nodes.new('ShaderNodeTexImage')
    wp_img.image = load_image('wallpaper_1978.png')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (1.6, 1.1, 1.0)
    nt.links.new(tc.outputs['UV'], mp.inputs['Vector'])
    nt.links.new(mp.outputs['Vector'], wp_img.inputs['Vector'])
    nt.links.new(wp_img.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.88

    slide_files = ['slide_01.png', 'slide_02.png', 'slide_03.png', 'slide_04.png', 'slide_05.png', 'slide_06.png']
    slide_nodes = []
    for sf in slide_files:
        sn = nt.nodes.new('ShaderNodeTexImage')
        sn.image = load_image(sf)
        sn.extension = 'CLIP'
        slide_nodes.append(sn)

    cur_out = slide_nodes[0].outputs['Color']
    for idx in range(1, len(slide_nodes)):
        mx = nt.nodes.new('ShaderNodeMix')
        mx.data_type = 'RGBA'
        mx.name = f'Slide_Mix_{idx}'
        mx.inputs['Factor'].default_value = 0.0
        nt.links.new(cur_out, mx.inputs[6])
        nt.links.new(slide_nodes[idx].outputs['Color'], mx.inputs[7])
        cur_out = mx.outputs[2]

    tint_mul = nt.nodes.new('ShaderNodeMix')
    tint_mul.data_type = 'RGBA'
    tint_mul.blend_type = 'MULTIPLY'
    tint_mul.name = 'Lamp_Tint'
    tint_mul.inputs['Factor'].default_value = 1.0
    tint_mul.inputs[7].default_value = (1.0, 0.94, 0.85, 1.0)
    nt.links.new(cur_out, tint_mul.inputs[6])

    wp_mod = nt.nodes.new('ShaderNodeMix')
    wp_mod.data_type = 'RGBA'
    wp_mod.blend_type = 'MULTIPLY'
    wp_mod.inputs['Factor'].default_value = 0.08
    nt.links.new(tint_mul.outputs[2], wp_mod.inputs[6])
    nt.links.new(wp_img.outputs['Color'], wp_mod.inputs[7])

    nt.links.new(wp_mod.outputs[2], bsdf.inputs['Emission Color'])
    bsdf.inputs['Emission Strength'].default_value = 0.0
    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    mats['projection_wall'] = m

    # Whisper-thin Volumetric Pyramidal Light Shaft
    m = bpy.data.materials.new('Volumetric_Beam_Cone')
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    vol = nt.nodes.new('ShaderNodeVolumePrincipled')
    vol.name = 'Beam_Volume'
    vol.inputs['Color'].default_value = (1.0, 0.84, 0.58, 1.0)
    vol.inputs['Anisotropy'].default_value = 0.72
    vol.inputs['Emission Color'].default_value = (1.0, 0.78, 0.46, 1.0)
    vol.inputs['Emission Strength'].default_value = 0.0
    vol.inputs['Density'].default_value = 0.0
    nt.links.new(vol.outputs['Volume'], out.inputs['Volume'])
    mats['beam_volume'] = m

    m = bpy.data.materials.new('Dust_Mote')
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (1.0, 0.86, 0.64, 1.0)
    bsdf.inputs['Emission Color'].default_value = (1.0, 0.82, 0.52, 1.0)
    bsdf.inputs['Emission Strength'].default_value = 0.0
    mats['dust_mote'] = m

    m = bpy.data.materials.new('Ceramic_Vase')
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.42, 0.22, 0.10, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.24
    bsdf.inputs['Coat Weight'].default_value = 0.5
    mats['vase'] = m

    for bn, col in [
        ('Book_Ochre', (0.42, 0.28, 0.09, 1)),
        ('Book_Burgundy', (0.28, 0.07, 0.06, 1)),
        ('Book_Olive', (0.16, 0.20, 0.11, 1)),
    ]:
        m = bpy.data.materials.new(bn)
        bsdf = m.node_tree.nodes['Principled BSDF']
        bsdf.inputs['Base Color'].default_value = col
        bsdf.inputs['Roughness'].default_value = 0.78
        mats[bn.lower()] = m

    mats['wall_art'] = make_image_mat('Wall_Art_Print', 'slide_05.png', rough=0.35)
    mats['endcard'] = make_image_mat('EndCard_DIASHOW_V2', 'endcard_diashow_v2.png', rough=1.0, emission=1.0)

    # Pure dark physical shutter-wipe blade material (for in-camera optical wipes!)
    m = bpy.data.materials.new('Shutter_Blade_Black')
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.004, 0.003, 0.002, 1.0)
    bsdf.inputs['Roughness'].default_value = 1.0
    mats['shutter_black'] = m

    return mats


# ---------------------------------------------------------------------------
# Room, Potted Plant, Warm Xmas Tree Bokeh & Patina Furnishings
# ---------------------------------------------------------------------------
def build_room(mats, col):
    create_box('Floor_Parquet', (4.8, 5.4, 0.06), (0, 0, -0.03), col, mat=mats['parquet'])
    create_box('Ceiling', (4.8, 5.4, 0.06), (0, 0, 2.73), col, mat=mats['plaster'])
    create_plane('Wall_North_Projection', 4.8, 2.7, (0, 2.40, 1.35), col, rot=(math.radians(90), 0, 0), mat=mats['wallpaper'])
    create_plane('Wall_West', 5.4, 2.7, (-2.38, 0, 1.35), col, rot=(math.radians(90), 0, math.radians(-90)), mat=mats['wallpaper'])
    create_plane('Wall_East', 5.4, 2.7, (2.38, 0, 1.35), col, rot=(math.radians(90), 0, math.radians(90)), mat=mats['plaster'])
    create_plane('Wall_South', 4.8, 2.7, (0, -2.65, 1.35), col, rot=(math.radians(-90), 0, 0), mat=mats['plaster'])

    create_box('Baseboard_North', (4.8, 0.025, 0.11), (0, 2.385, 0.055), col, mat=mats['walnut'])
    create_box('Baseboard_West', (0.025, 5.4, 0.11), (-2.365, 0, 0.055), col, mat=mats['walnut'])
    create_box('Baseboard_East', (0.025, 5.4, 0.11), (2.365, 0, 0.055), col, mat=mats['walnut'])
    create_box('Living_Rug', (2.55, 1.95, 0.012), (0.0, -0.25, 0.006), col, mat=mats['rug'], bevel=0.004)

    # Heavy Pleated Burgundy Curtains on North-Right
    create_cyl('Curtain_Rod', 0.014, 1.45, (1.52, 2.28, 2.52), col, rot=(0, math.radians(90), 0), mat=mats['walnut'])
    for i in range(12):
        cx = 0.96 + i * 0.105
        cy = 2.27 + (0.038 if i % 2 == 0 else -0.024)
        r = 0.058 + (0.008 if i % 3 == 0 else 0.0)
        create_cyl(f'Curtain_Fold_{i}', r, 2.48, (cx, cy, 1.26), col, verts=20, mat=mats['curtain'])

    # Subtle Dreamy Golden Christmas Fairy-Light Bokeh tucked softly in the dark North-Right corner
    # (No sharp low-poly cones — pure warm out-of-focus twinkling fairy lights behind dark curtain edge!)
    rng = random.Random(1224)
    for k in range(44):
        z_l = rng.uniform(0.38, 2.22)
        frac = max(0.08, (2.30 - z_l) / 1.95)
        lx = 1.18 + rng.uniform(-0.28 * frac, 0.52 * frac)
        ly = rng.uniform(1.96, 2.24)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=rng.uniform(0.007, 0.012), location=(lx, ly, z_l))
        bulb = bpy.context.active_object
        bulb.name = f'Xmas_Bokeh_{k:02d}'
        bulb.data.materials.append(mats['xmas_gold'] if k % 3 != 0 else mats['xmas_amber'])
        bulb.visible_shadow = False
        link_obj(bulb, col)

    # Framed Vintage Picture on North-Left
    create_box('Wall_Frame_Outer', (0.48, 0.03, 0.36), (-1.18, 2.382, 1.50), col, mat=mats['walnut'], bevel=0.004)
    create_plane('Wall_Frame_Art', 0.40, 0.28, (-1.18, 2.364, 1.50), col, rot=(math.radians(90), 0, 0), mat=mats['wall_art'])

    # Potted 1970s Monstera / Ficus Plant in North-Left Corner (organic silhouette & lived-in charm!)
    px, py = -1.55, 1.48
    create_cyl('Plant_Pot', 0.145, 0.28, (px, py, 0.14), col, verts=24, mat=mats['terracotta'])
    for i in range(9):
        ang = i * (math.tau / 9.0) + 0.3
        tilt = math.radians(28 + (i % 3) * 14)
        h_s = 0.48 + (i % 4) * 0.14
        sx = px + math.cos(ang) * 0.16
        sy = py + math.sin(ang) * 0.16
        create_cyl(f'Plant_Stem_{i}', 0.006, h_s, (px + math.cos(ang)*0.06, py + math.sin(ang)*0.06, 0.26 + h_s*0.42), col, rot=(tilt*math.sin(ang), -tilt*math.cos(ang), 0), verts=8, mat=mats['plant_leaf'])
        leaf = create_cyl(f'Plant_Leaf_{i}', 0.13, 0.004, (sx, sy, 0.26 + h_s*0.78), col, rot=(tilt*0.9, 0.2, ang), verts=14, mat=mats['plant_leaf'])
        leaf.scale = (1.25, 0.85, 1.0)

    # 1970s Teak Sideboard (West side)
    create_box('Sideboard_Body', (0.48, 1.55, 0.46), (-1.68, -0.35, 0.52), col, mat=mats['teak'], bevel=0.006)
    for lx in (-1.86, -1.50):
        for ly in (-1.02, 0.32):
            create_cyl(f'Sideboard_Leg_{lx:.1f}_{ly:.1f}', 0.020, 0.29, (lx, ly, 0.145), col, mat=mats['walnut'])
    for dy in (-0.66, -0.24, 0.20):
        create_box(f'Sideboard_Pull_{dy:.1f}', (0.018, 0.11, 0.014), (-1.43, dy, 0.64), col, mat=mats['brass'], bevel=0.002)

    # Warm Pleated Table Lamp on Sideboard
    lx, ly = -1.54, -0.58
    create_cyl('Lamp_Base_Foot', 0.088, 0.035, (lx, ly, 0.768), col, mat=mats['brass'])
    create_cyl('Lamp_Base_Body', 0.060, 0.21, (lx, ly, 0.89), col, mat=mats['vase'])
    create_cyl('Lamp_Neck', 0.012, 0.08, (lx, ly, 1.02), col, mat=mats['brass'])
    bpy.ops.mesh.primitive_cone_add(vertices=36, radius1=0.18, radius2=0.105, depth=0.23, location=(lx, ly, 1.14))
    shade = bpy.context.active_object
    shade.name = 'Lamp_Shade_Mesh'
    set_smooth(shade)
    shade.data.materials.append(mats['lampshade'])
    link_obj(shade, col)

    create_box('Book_1', (0.19, 0.034, 0.25), (-1.65, -0.04, 0.875), col, rot=(0, 0, 0.04), mat=mats['book_ochre'], bevel=0.002)
    create_box('Book_2', (0.18, 0.028, 0.23), (-1.66, -0.005, 0.865), col, rot=(0.06, 0, -0.02), mat=mats['book_burgundy'], bevel=0.002)
    create_box('Book_3', (0.20, 0.036, 0.26), (-1.64, 0.035, 0.88), col, rot=(0.14, 0, 0.05), mat=mats['book_olive'], bevel=0.002)
    create_cyl('Sideboard_Vase', 0.058, 0.22, (-1.64, 0.26, 0.86), col, mat=mats['vase'])

    # HERO COFFEE TABLE (Center: slightly larger 1.38 x 0.82m to stage the Step-by-Step 1978 -> NOW transformation!)
    create_box('CoffeeTable_Top', (1.38, 0.82, 0.036), (0.0, -0.26, 0.502), col, mat=mats['walnut'], bevel=0.006)
    create_box('CoffeeTable_Apron', (1.24, 0.68, 0.055), (0.0, -0.26, 0.46), col, mat=mats['walnut'], bevel=0.003)
    for tx in (-0.60, 0.60):
        for ty in (-0.58, 0.06):
            create_cyl(f'Table_Leg_{tx:.1f}_{ty:.1f}', 0.022, 0.48, (tx, ty, 0.24), col, mat=mats['walnut'])

    # Woven 1970s Linen Table Runner draped cleanly across the coffee table
    create_box('Table_Runner', (0.34, 0.825, 0.003), (0.36, -0.26, 0.5215), col, mat=mats['table_runner'], bevel=0.001)

    # Vintage Upholstered Olive Armchair
    chair_parent = bpy.data.objects.new('Armchair_Root', None)
    chair_parent.location = (1.12, -0.82, 0)
    chair_parent.rotation_euler = (0, 0, math.radians(-26))
    col.objects.link(chair_parent)
    for obj in [
        create_box('Chair_Seat', (0.66, 0.64, 0.16), (0, 0, 0.38), col, mat=mats['olive_fabric'], bevel=0.035),
        create_box('Chair_Back', (0.66, 0.15, 0.56), (0, -0.27, 0.68), col, rot=(math.radians(-12), 0, 0), mat=mats['olive_fabric'], bevel=0.035),
        create_box('Chair_Arm_L', (0.07, 0.60, 0.05), (-0.34, -0.02, 0.57), col, mat=mats['walnut'], bevel=0.012),
        create_box('Chair_Arm_R', (0.07, 0.60, 0.05), (0.34, -0.02, 0.57), col, mat=mats['walnut'], bevel=0.012),
    ]:
        obj.parent = chair_parent
    for tx in (-0.31, 0.31):
        for ty in (-0.27, 0.25):
            leg = create_cyl(f'Chair_Leg_{tx:.1f}_{ty:.1f}', 0.020, 0.56, (tx, ty, 0.28), col, mat=mats['walnut'])
            leg.parent = chair_parent


# ---------------------------------------------------------------------------
# Hero 1978 Props (Transform Step-by-Step into Modern DIASHOW on Bars 7, 8, 9!)
# ---------------------------------------------------------------------------
def build_projector_1978(mats, col):
    """Wetzlar P-250 Projector (Visible Bars 0..9, disappears at Bar 9 Step 3!)."""
    root = bpy.data.objects.new('Projector_1978_Root', None)
    root.location = (-0.06, -0.10, 0.52)
    col.objects.link(root)

    def attach(obj):
        obj.parent = root
        return obj

    for fx in (-0.11, 0.11):
        for fy in (-0.11, 0.10):
            attach(create_cyl(f'Proj_Foot_{fx:.2f}_{fy:.2f}', 0.016, 0.014, (fx, fy, 0.007), col, mat=mats['tray_plastic']))

    attach(create_box('Proj_Chassis_Lower', (0.28, 0.28, 0.088), (0.0, 0.0, 0.056), col, mat=mats['bakelite'], bevel=0.008))
    attach(create_box('Proj_Chassis_Upper', (0.265, 0.265, 0.052), (0.0, -0.005, 0.115), col, mat=mats['bakelite'], bevel=0.007))
    attach(create_box('Proj_Trim_Belt', (0.284, 0.284, 0.010), (0.0, 0.0, 0.095), col, mat=mats['aluminum'], bevel=0.002))
    attach(create_box('Proj_Top_Deck', (0.21, 0.22, 0.006), (0.02, -0.01, 0.142), col, mat=mats['aluminum'], bevel=0.002))

    attach(create_plane('Proj_Vent_Glow', 0.11, 0.042, (0.136, -0.03, 0.070), col, rot=(math.radians(90), 0, math.radians(90)), mat=mats['halogen_core']))
    for i in range(6):
        vz = 0.050 + i * 0.0085
        attach(create_box(f'Proj_Louver_{i}', (0.008, 0.115, 0.004), (0.141, -0.03, vz), col, rot=(0, math.radians(22), 0), mat=mats['bakelite']))

    attach(create_plane('Proj_Nameplate', 0.118, 0.029, (0.134, 0.045, 0.116), col, rot=(math.radians(90), 0, math.radians(90)), mat=mats['nameplate']))
    attach(create_cyl('Proj_Focus_Dial', 0.022, 0.016, (0.146, 0.085, 0.058), col, rot=(0, math.radians(90), 0), verts=32, mat=mats['aluminum']))
    attach(create_cyl('Proj_Focus_Cap', 0.014, 0.018, (0.148, 0.085, 0.058), col, rot=(0, math.radians(90), 0), verts=24, mat=mats['bakelite']))
    attach(create_box('Proj_Power_LED', (0.006, 0.010, 0.006), (0.135, -0.098, 0.116), col, mat=mats['power_led']))

    lens_x, lens_z = 0.038, 0.082
    attach(create_cyl('Lens_Mount_Base', 0.040, 0.026, (lens_x, 0.148, lens_z), col, rot=(math.radians(90), 0, 0), mat=mats['aluminum']))
    attach(create_cyl('Lens_Barrel_Mid', 0.035, 0.044, (lens_x, 0.178, lens_z), col, rot=(math.radians(90), 0, 0), mat=mats['bakelite']))
    attach(create_cyl('Lens_Focus_Ring', 0.037, 0.018, (lens_x, 0.194, lens_z), col, rot=(math.radians(90), 0, 0), mat=mats['aluminum']))
    attach(create_cyl('Lens_Barrel_Front', 0.032, 0.024, (lens_x, 0.210, lens_z), col, rot=(math.radians(90), 0, 0), mat=mats['bakelite']))
    attach(create_cyl('Lens_Halogen_Core', 0.026, 0.006, (lens_x, 0.219, lens_z), col, rot=(math.radians(90), 0, 0), mat=mats['halogen_core']))
    attach(create_cyl('Lens_Front_Glass', 0.028, 0.003, (lens_x, 0.224, lens_z), col, rot=(math.radians(90), 0, 0), mat=mats['optical_glass']))

    attach(create_box('Tray_Channel', (0.068, 0.30, 0.022), (-0.155, 0.0, 0.050), col, mat=mats['bakelite'], bevel=0.003))

    tray_root = bpy.data.objects.new('Slide_Magazine_Animated', None)
    tray_root.location = (-0.155, -0.08, 0.064)
    tray_root.parent = root
    col.objects.link(tray_root)

    tray_body = create_box('Magazine_Body', (0.060, 0.34, 0.032), (0, 0, 0.016), col, mat=mats['tray_plastic'], bevel=0.003)
    tray_body.parent = tray_root
    for i in range(22):
        sy = -0.150 + i * 0.014
        sl = create_box(f'Tray_Slide_{i:02d}', (0.050, 0.0032, 0.050), (0.0, sy, 0.034), col, mat=mats['slide_mount'], bevel=0.0005)
        sl.parent = tray_root

    shuttle_slide = create_box('Shuttle_Slide_Hero', (0.050, 0.0035, 0.050), (-0.155, 0.015, 0.098), col, mat=mats['slide_mount'], bevel=0.0006)
    shuttle_slide.parent = root

    lens_world = Vector((-0.022, 0.128, 0.602))
    wall_world = Vector((0.0, 2.386, 1.44))
    beam_frustum = create_frustum_mesh('Projector_Beam_Frustum', lens_world, wall_world, 1.54, 1.03, col, mats['beam_volume'])

    return root, tray_root, shuttle_slide, lens_world, wall_world, beam_frustum


def build_corded_remote_1978(mats, col):
    """1978 Analog Corded Remote + Coiled Spiral Cable (Visible Bars 0..7 -> swaps to Smartphone at Bar 7!)."""
    root = bpy.data.objects.new('Corded_Remote_1978_Root', None)
    root.location = (0.19, -0.44, 0.52)
    root.rotation_euler = (0, 0, math.radians(-14))
    col.objects.link(root)

    def attach(obj):
        obj.parent = root
        return obj

    # Ergonomic chunky 1970s Bakelite hand-clicker body (0.062 x 0.138 x 0.026m)
    attach(create_box('Corded_Body', (0.062, 0.138, 0.024), (0, 0, 0.012), col, mat=mats['bakelite'], bevel=0.005))
    attach(create_box('Corded_Faceplate', (0.052, 0.118, 0.003), (0, 0, 0.0245), col, mat=mats['aluminum'], bevel=0.001))
    # Tactile Green Advance Rocker Button (animated depress on Bar 3!)
    btn_next = attach(create_box('Corded_Btn_Next', (0.036, 0.044, 0.010), (0, 0.020, 0.029), col, mat=mats['btn_green'], bevel=0.002))
    # Smaller Red Reverse/Focus Button
    attach(create_box('Corded_Btn_Rev', (0.034, 0.024, 0.008), (0, -0.026, 0.028), col, mat=mats['btn_red'], bevel=0.002))
    # Rubber strain-relief boot at top edge
    attach(create_cyl('Corded_StrainRelief', 0.006, 0.022, (0, 0.078, 0.012), col, rot=(math.radians(90), 0, 0), verts=16, mat=mats['rubber_cord']))

    # Realistic 3D coiled spiral cable snaking from remote back to projector side!
    cord = create_coiled_cable('Corded_Spiral_Cable', (0.17, -0.35, 0.526), (0.06, -0.18, 0.545), col, mats['rubber_cord'], coils=16)

    # Animate analog button press on Bar 3 (frame 184)!
    f_press = bar_frame(3)
    btn_next.location.z = 0.029
    btn_next.keyframe_insert('location', frame=1)
    btn_next.keyframe_insert('location', frame=f_press - 3)
    btn_next.location.z = 0.0245
    btn_next.keyframe_insert('location', frame=f_press)
    btn_next.location.z = 0.029
    btn_next.keyframe_insert('location', frame=f_press + 5)

    return root, cord


def build_analog_lightbox_1978(mats, col):
    """1978 Glowing Wooden Tabletop Lightbox (Leuchtpult) with 6 backlit 5x5cm Kodachrome slides!
    Visible Bars 0..8 -> swaps seamlessly into the REAL digital diashow Lightbox Studio Laptop at Bar 8!"""
    root = bpy.data.objects.new('Analog_Lightbox_1978_Root', None)
    root.location = (-0.18, -0.44, 0.52)
    root.rotation_euler = (0, 0, math.radians(6))
    col.objects.link(root)

    def attach(obj):
        obj.parent = root
        return obj

    # Warm oak sloped lightbox frame (0.31 x 0.21 x 0.034m)
    attach(create_box('LB_Wooden_Case', (0.31, 0.21, 0.030), (0, 0, 0.015), col, mat=mats['teak'], bevel=0.004))
    # Frosted 5000K backlit milk-glass plate
    attach(create_plane('LB_Milk_Glass', 0.276, 0.176, (0, 0, 0.0308), col, mat=mats['analog_lb_glass']))

    # 6 glowing backlit 5x5cm Kodachrome slide mounts laid out in a 3x2 grid (clean UV planes on thin slabs!)
    slide_positions = [
        (-0.084,  0.042,  2), (0.002,  0.045, -3), (0.086,  0.040,  4),
        (-0.082, -0.042, -2), (0.004, -0.044,  3), (0.084, -0.040, -4),
    ]
    for idx, (sx, sy, deg) in enumerate(slide_positions, start=1):
        slab = attach(create_box(f'LB_Slide_Base_{idx}', (0.056, 0.056, 0.0024), (sx, sy, 0.0320), col, rot=(0, 0, math.radians(deg)), mat=mats['cardboard']))
        face = create_plane(f'LB_Slide_Face_{idx}', 0.055, 0.055, (0, 0, 0.0014), col, mat=mats[f'mount_lit_{idx}'])
        face.parent = slab

    # Photographer's classic black/brass 8x Loupe resting right on the lightbox corner!
    attach(create_cyl('LB_Loupe_Base', 0.022, 0.012, (0.118, -0.068, 0.037), col, verts=28, mat=mats['optical_glass']))
    attach(create_cyl('LB_Loupe_Body', 0.020, 0.034, (0.118, -0.068, 0.056), col, verts=28, mat=mats['bakelite']))
    attach(create_cyl('LB_Loupe_Ring', 0.021, 0.006, (0.118, -0.068, 0.072), col, verts=28, mat=mats['brass']))

    return root


def build_modern_devices_now(mats, col):
    """Modern DIASHOW Phone Clicker (appears Bar 7 Step 1) + Laptop Lightbox/Projection (appears Bar 8 Step 2!)."""
    # 1. Modern Smartphone on EXACT same spot as 1978 Corded Remote (0.19, -0.44, 0.52)!
    phone_root = bpy.data.objects.new('Modern_Phone_NOW_Root', None)
    phone_root.location = (0.19, -0.44, 0.52)
    phone_root.rotation_euler = (0, 0, math.radians(-14))
    col.objects.link(phone_root)

    phone_body = create_box('Phone_Body', (0.074, 0.150, 0.008), (0, 0, 0.004), col, mat=mats['laptop_body'], bevel=0.002)
    phone_body.parent = phone_root
    phone_scr = create_plane('Phone_Screen_Display', 0.068, 0.138, (0, 0, 0.0085), col, mat=mats['phone_screen'])
    phone_scr.parent = phone_root

    # 2. Modern Sleek Dark Laptop on EXACT same spot as 1978 Analog Lightbox (-0.12, -0.42, 0.52)!
    laptop_root = bpy.data.objects.new('Modern_Laptop_NOW_Root', None)
    laptop_root.location = (-0.12, -0.42, 0.52)
    laptop_root.rotation_euler = (0, 0, math.radians(8))
    col.objects.link(laptop_root)

    def l_attach(obj):
        obj.parent = laptop_root
        return obj

    l_attach(create_box('Laptop_Base', (0.312, 0.215, 0.011), (0, 0, 0.0055), col, mat=mats['laptop_body'], bevel=0.003))
    l_attach(create_box('Laptop_Keyboard', (0.275, 0.115, 0.002), (0, 0.022, 0.0115), col, mat=mats['bakelite']))
    l_attach(create_box('Laptop_Trackpad', (0.105, 0.068, 0.001), (0, -0.064, 0.0112), col, mat=mats['tray_plastic']))

    lid_pivot = bpy.data.objects.new('Laptop_Lid_Pivot', None)
    lid_pivot.location = (0, 0.104, 0.010)
    lid_pivot.rotation_euler = (math.radians(-18), 0, 0)
    lid_pivot.parent = laptop_root
    col.objects.link(lid_pivot)

    lid_back = create_box('Laptop_Lid_Chassis', (0.312, 0.006, 0.205), (0, 0, 0.1025), col, mat=mats['laptop_body'], bevel=0.002)
    lid_back.parent = lid_pivot
    screen = create_plane('Laptop_Screen_Display', 0.294, 0.184, (0, -0.0036, 0.104), col, rot=(math.radians(90), 0, 0), mat=mats['laptop_screen'])
    screen.parent = lid_pivot

    return phone_root, laptop_root


def build_patina_table_clutter(mats, col):
    """Persistent lived-in 1978 patina props that stay on the table across BOTH eras!"""
    z0 = 0.520

    def make_slide_box(name, loc, rot_z, label_mat):
        bx = create_box(f'{name}_Body', (0.21, 0.115, 0.056), (loc[0], loc[1], loc[2] + 0.028), col, rot=(0, 0, rot_z), mat=mats['cardboard'], bevel=0.003)
        lbl = create_plane(f'{name}_Label', 0.204, 0.108, (0, 0, 0.0286), col, mat=label_mat)
        lbl.parent = bx
        return bx

    # Archival Slide Boxes stacked organically on right side of coffee table
    make_slide_box('SlideBox_Paris76', (0.42, -0.06, z0), math.radians(12), mats['box_label_3'])
    make_slide_box('SlideBox_Alpen77', (0.40, -0.05, z0 + 0.056), math.radians(-6), mats['box_label_2'])
    make_slide_box('SlideBox_Italien78', (0.44, -0.24, z0), math.radians(-15), mats['box_label_1'])

    # Worn 1978 Merian "ITALIEN '78" travel magazine lying on far-left corner of coffee table
    mag_body = create_box('Mag_Italien78_Body', (0.185, 0.248, 0.009), (-0.49, -0.32, z0 + 0.0045), col, rot=(0, 0, math.radians(17)), mat=mats['cardboard'], bevel=0.001)
    mag_cov = create_plane('Mag_Italien78_Cover', 0.182, 0.244, (0, 0, 0.0050), col, mat=mats['mag_italien'])
    mag_cov.parent = mag_body

    # Loose 35mm slide mounts scattered naturally (clean UV top planes so photos show crisply!)
    for idx, (lx, ly, deg, mkey) in enumerate([(0.31, -0.34, 24, 'mount_lit_1'), (0.37, -0.38, -18, 'mount_lit_2')], start=1):
        sb = create_box(f'Loose_Slide_Base_{idx}', (0.050, 0.050, 0.0024), (lx, ly, z0 + 0.0012), col, rot=(0, 0, math.radians(deg)), mat=mats['cardboard'])
        sf = create_plane(f'Loose_Slide_Face_{idx}', 0.049, 0.049, (0, 0, 0.0014), col, mat=mats[mkey])
        sf.parent = sb

    # Ceramic Coaster + Cut-Crystal Tumbler Glass with Warm Amber Cognac (Hero in Cut 15!)
    gx, gy = 0.48, -0.48
    create_cyl('Ceramic_Coaster', 0.052, 0.005, (gx, gy, z0 + 0.0025), col, verts=32, mat=mats['coaster'])
    glass_outer = create_cyl('Tumbler_Glass', 0.038, 0.092, (gx, gy, z0 + 0.051), col, verts=36, mat=mats['crystal_glass'])
    mod_solid = glass_outer.modifiers.new(name='Solidify', type='SOLIDIFY')
    mod_solid.thickness = 0.004
    create_cyl('Tumbler_Drink', 0.032, 0.034, (gx, gy, z0 + 0.026), col, verts=32, mat=mats['amber_drink'])


def build_dust_motes(mats, col, lens_world, wall_world, count=65):
    rng = random.Random(1978)
    beam_dir = (wall_world - lens_world).normalized()
    beam_len = (wall_world - lens_world).length
    up = Vector((0, 0, 1))
    right = beam_dir.cross(up).normalized()
    real_up = right.cross(beam_dir).normalized()

    dust_col = make_collection('Dust_Motes', col)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.00085)
    proto = bpy.context.active_object
    proto_mesh = proto.data
    proto_mesh.materials.append(mats['dust_mote'])
    bpy.data.objects.remove(proto, do_unlink=True)

    for i in range(count):
        t = rng.uniform(0.06, 0.85)
        hw = 0.024 + t * 0.68
        hh = 0.016 + t * 0.45
        pos = lens_world + beam_dir * (t * beam_len) + right * rng.uniform(-hw, hw) + real_up * rng.uniform(-hh, hh)
        ob = bpy.data.objects.new(f'Dust_{i:03d}', proto_mesh)
        ob.location = pos
        s = rng.uniform(0.55, 1.35)
        ob.scale = (s, s, s)
        ob.visible_shadow = False
        dust_col.objects.link(ob)

        drift = Vector((rng.uniform(-0.07, 0.07), rng.uniform(-0.03, 0.03), rng.uniform(0.05, 0.18)))
        ob.keyframe_insert(data_path='location', frame=1)
        ob.location = pos + drift
        ob.keyframe_insert(data_path='location', frame=F_TOTAL)
        for fc in iter_fcurves(ob):
            for kp in fc.keyframe_points:
                kp.interpolation = 'LINEAR'


def build_lighting(col, lens_world, wall_world):
    lights = {}

    ld = bpy.data.lights.new('Lamp_Tungsten_Bulb', type='POINT')
    ld.energy = 74.0
    ld.color = (1.0, 0.56, 0.20)
    ld.shadow_soft_size = 0.16
    lo = bpy.data.objects.new('Lamp_Tungsten_Bulb', ld)
    lo.location = (-1.54, -0.58, 1.13)
    col.objects.link(lo)
    lights['table_lamp'] = ld

    sd = bpy.data.lights.new('Lamp_Down_Spill', type='SPOT')
    sd.energy = 58.0
    sd.color = (1.0, 0.62, 0.25)
    sd.spot_size = math.radians(122)
    sd.spot_blend = 0.72
    sd.shadow_soft_size = 0.14
    so = bpy.data.objects.new('Lamp_Down_Spill', sd)
    so.location = (-1.54, -0.58, 1.06)
    so.rotation_euler = (math.radians(26), math.radians(-34), 0)
    col.objects.link(so)
    lights['lamp_spill'] = sd

    # Subtle Warm Practical Wall Wash
    ww = bpy.data.lights.new('Room_Warm_Ambience', type='AREA')
    ww.shape = 'RECTANGLE'
    ww.size = 2.6
    ww.size_y = 1.6
    ww.energy = 18.0
    ww.color = (1.0, 0.64, 0.30)
    wwo = bpy.data.objects.new('Room_Warm_Ambience', ww)
    wwo.location = (-1.15, 0.65, 1.95)
    wwo.rotation_euler = (math.radians(52), math.radians(-26), math.radians(-18))
    col.objects.link(wwo)
    lights['room_warm'] = ww

    # Cozy golden light spill from Christmas tree corner
    xl = bpy.data.lights.new('Xmas_Corner_Glow', type='POINT')
    xl.energy = 12.0
    xl.color = (1.0, 0.68, 0.24)
    xl.shadow_soft_size = 0.35
    xlo = bpy.data.objects.new('Xmas_Corner_Glow', xl)
    xlo.location = (0.95, 1.65, 1.25)
    col.objects.link(xlo)
    lights['xmas_glow'] = xl

    # Localized Lens Glow
    lg = bpy.data.lights.new('Lens_Local_Glow', type='POINT')
    lg.energy = 0.0
    lg.color = (1.0, 0.76, 0.38)
    lg.shadow_soft_size = 0.025
    lgo = bpy.data.objects.new('Lens_Local_Glow', lg)
    lgo.location = lens_world + Vector((0.0, 0.04, 0.0))
    col.objects.link(lgo)
    lights['lens_glow'] = lg

    # Gentle Volumetric Beam Spot
    pd = bpy.data.lights.new('Projector_Beam_Spot', type='SPOT')
    pd.energy = 0.0
    pd.color = (1.0, 0.84, 0.56)
    pd.spot_size = math.radians(32)
    pd.spot_blend = 0.55
    pd.shadow_soft_size = 0.02
    po = bpy.data.objects.new('Projector_Beam_Spot', pd)
    po.location = lens_world + Vector((0, 0.01, 0))
    beam_dir = (wall_world - lens_world).normalized()
    po.rotation_euler = beam_dir.to_track_quat('-Z', 'Y').to_euler()
    col.objects.link(po)
    lights['proj_spot'] = pd

    # Dynamic Wall Projection Bounce
    bd = bpy.data.lights.new('Wall_Projection_Bounce', type='AREA')
    bd.shape = 'RECTANGLE'
    bd.size = 1.54
    bd.size_y = 1.03
    bd.energy = 0.0
    bd.color = (1.0, 0.82, 0.58)
    bo = bpy.data.objects.new('Wall_Projection_Bounce', bd)
    bo.location = (0.0, 2.30, 1.44)
    bo.rotation_euler = (math.radians(-90), 0, 0)
    col.objects.link(bo)
    lights['wall_bounce'] = bd

    # Tabletop Warm Key Rim (illuminates corded remote, lightbox, laptop, magazine & glass!)
    rd = bpy.data.lights.new('Table_Soft_Rim', type='AREA')
    rd.shape = 'DISK'
    rd.size = 0.85
    rd.energy = 15.0
    rd.color = (1.0, 0.72, 0.38)
    ro = bpy.data.objects.new('Table_Soft_Rim', rd)
    ro.location = (0.55, -0.95, 1.32)
    ro.rotation_euler = (Vector((0.0, -0.35, 0.54)) - ro.location).normalized().to_track_quat('-Z', 'Y').to_euler()
    col.objects.link(ro)
    lights['table_rim'] = rd

    world = bpy.data.worlds.new('LivingRoom_Night_1978')
    bpy.context.scene.world = world
    bg = world.node_tree.nodes['Background']
    bg.inputs['Color'].default_value = (0.018, 0.012, 0.007, 1.0)
    bg.inputs['Strength'].default_value = 0.45

    return lights


# ---------------------------------------------------------------------------
# Animation: Step-by-Step 1978 -> NOW Transformation + Energetic Beat Cuts!
# ---------------------------------------------------------------------------
def animate_all(mats, lights, proj_root, tray_root, shuttle_slide, corded_root, cord, analog_lb, phone_now, laptop_now, proj_screen):
    # --- 1. STEP-BY-STEP 1978 -> NOW VISIBILITY CHOREOGRAPHY ---
    f_step1 = bar_frame(7.0)   # 428: Corded Remote -> Phone Clicker MK II
    f_step2 = bar_frame(8.0)   # 489: Analog Wooden Lightbox -> Laptop (REAL Lightbox Studio!)
    f_step3 = bar_frame(9.0)   # 550: Wetzlar P-250 vanishes; Laptop -> Live Projection!

    set_vis_range([corded_root, cord], 1, f_step1 - 1)
    set_vis_range(phone_now, f_step1, F_TOTAL)

    set_vis_range(analog_lb, 1, f_step2 - 1)
    set_vis_range(laptop_now, f_step2, F_TOTAL)

    set_vis_range(proj_root, 1, f_step3 - 1)

    # Seamless wallpaper before ignition (Bar 2 = fr 123) and after cooldown (Bar 15 = fr 915)
    proj_screen.hide_render = True
    proj_screen.keyframe_insert('hide_render', frame=1)
    proj_screen.keyframe_insert('hide_render', frame=bar_frame(2.0) - 1)
    proj_screen.hide_render = False
    proj_screen.keyframe_insert('hide_render', frame=bar_frame(2.0))
    proj_screen.keyframe_insert('hide_render', frame=bar_frame(15.0) - 2)
    proj_screen.hide_render = True
    proj_screen.keyframe_insert('hide_render', frame=bar_frame(15.0) - 1)

    # --- 2. LAPTOP SCREEN UI SWITCHES (Lightbox Studio <-> Live Projection) ---
    # Bar 8..9 (489..549): REAL Lightbox Studio (Factor = 0.0)
    # Bar 9..11.5 (550..702): REAL Live Projection (Factor = 1.0)
    # Bar 11.5..12.0 (703..732): Hero Encore of REAL Lightbox Studio (Factor = 0.0)!
    # Bar 12.0..16.0 (733..976): REAL Live Projection (Factor = 1.0)
    ui_mix = mats['laptop_screen'].node_tree.nodes['UI_Switch_Mix']
    for f, val in [
        (1, 0.0),
        (bar_frame(9.0) - 1, 0.0),
        (bar_frame(9.0), 1.0),
        (bar_frame(11.5) - 1, 1.0),
        (bar_frame(11.5), 0.0),
        (bar_frame(12.0) - 1, 0.0),
        (bar_frame(12.0), 1.0),
    ]:
        ui_mix.inputs['Factor'].default_value = val
        ui_mix.inputs['Factor'].keyframe_insert('default_value', frame=f)

    # --- 3. HALOGEN LAMP ENVELOPE + SHUTTER BLACKOUTS + WARM FLASHES ---
    proj_mat = mats['projection_wall']
    nt = proj_mat.node_tree
    bsdf = nt.nodes['Projection_BSDF']
    tint = nt.nodes['Lamp_Tint']
    mix_nodes = [nt.nodes[f'Slide_Mix_{i}'] for i in range(1, 6)]

    halogen_bsdf = mats['halogen_core'].node_tree.nodes['Principled BSDF']
    beam_vol = mats['beam_volume'].node_tree.nodes['Beam_Volume']
    dust_bsdf = mats['dust_mote'].node_tree.nodes['Principled BSDF']

    def set_lamp(frame, power, color=(1.0, 0.94, 0.85, 1.0), beam_mult=1.0):
        bsdf.inputs['Emission Strength'].default_value = power * 1.60
        bsdf.inputs['Emission Strength'].keyframe_insert('default_value', frame=frame)
        tint.inputs[7].default_value = color
        tint.inputs[7].keyframe_insert('default_value', frame=frame)
        halogen_bsdf.inputs['Emission Strength'].default_value = power * 48.0
        halogen_bsdf.inputs['Emission Strength'].keyframe_insert('default_value', frame=frame)
        halogen_bsdf.inputs['Emission Color'].default_value = (color[0], color[1] * 0.76, color[2] * 0.36, 1.0)
        halogen_bsdf.inputs['Emission Color'].keyframe_insert('default_value', frame=frame)
        lights['lens_glow'].energy = power * 4.5
        lights['lens_glow'].keyframe_insert('energy', frame=frame)
        lights['proj_spot'].energy = power * 10.0 * beam_mult
        lights['proj_spot'].keyframe_insert('energy', frame=frame)
        lights['wall_bounce'].energy = power * 46.0
        lights['wall_bounce'].keyframe_insert('energy', frame=frame)
        lights['wall_bounce'].color = (color[0], color[1] * 0.86, color[2] * 0.70)
        lights['wall_bounce'].keyframe_insert('color', frame=frame)
        beam_vol.inputs['Density'].default_value = power * 0.0040 * beam_mult
        beam_vol.inputs['Density'].keyframe_insert('default_value', frame=frame)
        beam_vol.inputs['Emission Strength'].default_value = power * 0.0020 * beam_mult
        beam_vol.inputs['Emission Strength'].keyframe_insert('default_value', frame=frame)
        dust_bsdf.inputs['Emission Strength'].default_value = power * 1.25 * beam_mult
        dust_bsdf.inputs['Emission Strength'].keyframe_insert('default_value', frame=frame)

    # Ignition on Bar 2.0 (frame 123)!
    set_lamp(1, 0.0, (1.0, 0.45, 0.10, 1.0), beam_mult=0.0)
    set_lamp(bar_frame(1.85), 0.0, (1.0, 0.45, 0.10, 1.0), beam_mult=0.0)
    set_lamp(bar_frame(2.0), 0.55, (1.0, 0.56, 0.15, 1.0), beam_mult=0.85)
    set_lamp(bar_frame(2.25), 1.0, (1.0, 0.94, 0.85, 1.0), beam_mult=1.0)

    # Crisp mechanical shutter clicks & warm halogen flashes on every beat-synced change!
    click_bars = [3.0, 3.5, 7.0, 8.0, 9.0, 10.0, 11.0, 12.0, 13.0, 13.5]
    for cb in click_bars:
        cf = bar_frame(cb)
        set_lamp(cf - 2, 1.0, (1.0, 0.94, 0.85, 1.0))
        set_lamp(cf - 1, 0.05, (1.0, 0.60, 0.20, 1.0))
        set_lamp(cf + 1, 0.05, (1.0, 0.60, 0.20, 1.0))
        set_lamp(cf + 3, 1.32, (1.0, 0.97, 0.90, 1.0))
        set_lamp(cf + 6, 1.0, (1.0, 0.94, 0.85, 1.0))

    # Bar 14 -> Bar 15 (855..915): Warm authentic halogen standby cool-down!
    f_dim0 = bar_frame(14.0)
    f_dim1 = bar_frame(15.0) - 1
    set_lamp(f_dim0, 1.0, (1.0, 0.94, 0.85, 1.0), beam_mult=1.0)
    set_lamp(f_dim0 + 20, 0.50, (1.0, 0.60, 0.20, 1.0), beam_mult=0.55)
    set_lamp(f_dim0 + 42, 0.14, (0.95, 0.25, 0.04, 1.0), beam_mult=0.20)
    set_lamp(f_dim1, 0.0, (0.4, 0.06, 0.01, 1.0), beam_mult=0.0)
    set_lamp(F_TOTAL, 0.0, (0.4, 0.06, 0.01, 1.0), beam_mult=0.0)

    # --- 4. MULTI-SLIDE SWITCHING ON WALL (All 6 Holiday Memories!) ---
    # Slide 1 active from start -> Slide 2 @ Bar 10 -> Slide 3 @ Bar 11 -> Slide 4 @ Bar 12 -> Slide 5 @ Bar 13 -> Slide 6 @ Bar 13.5
    switch_bars = [10.0, 11.0, 12.0, 13.0, 13.5]
    for idx, sb in enumerate(switch_bars):
        sf = bar_frame(sb)
        mx = mix_nodes[idx]
        mx.inputs['Factor'].default_value = 0.0
        mx.inputs['Factor'].keyframe_insert('default_value', frame=1)
        mx.inputs['Factor'].keyframe_insert('default_value', frame=sf - 1)
        mx.inputs['Factor'].default_value = 1.0
        mx.inputs['Factor'].keyframe_insert('default_value', frame=sf)

    # --- 5. LINEAR TRAY & SHUTTLE ANIMATION (while 1978 projector is visible) ---
    base_y = tray_root.location.y
    tray_root.keyframe_insert('location', frame=1)
    for idx, tb in enumerate([3.0, 3.5, 7.0, 8.0]):
        tf = bar_frame(tb)
        tray_root.location.y = base_y + idx * 0.014
        tray_root.keyframe_insert('location', frame=tf - 2)
        tray_root.location.y = base_y + (idx + 1) * 0.014
        tray_root.keyframe_insert('location', frame=tf + 2)

    shuttle_slide.location.x = -0.155
    shuttle_slide.keyframe_insert('location', frame=1)
    shuttle_slide.keyframe_insert('location', frame=bar_frame(3.0) - 3)
    shuttle_slide.location.x = -0.055
    shuttle_slide.keyframe_insert('location', frame=bar_frame(3.0) + 2)


# ---------------------------------------------------------------------------
# Energetic 118 BPM Multi-Camera Choreography + Optical Shutter-Wipe Blade
# ---------------------------------------------------------------------------
def build_cameras(col, mats):
    ec_pos = (0.0, -10.0, 1.5)
    create_plane('Shot17_EndCard_Plane', 1.08, 1.92, ec_pos, col, rot=(math.radians(90), 0, 0), mat=mats['endcard'])
    ec_bsdf = mats['endcard'].node_tree.nodes['Principled BSDF']
    f_end_start = CUTS[-1][2]
    ec_bsdf.inputs['Emission Strength'].default_value = 0.0
    ec_bsdf.inputs['Emission Strength'].keyframe_insert('default_value', frame=f_end_start)
    ec_bsdf.inputs['Emission Strength'].default_value = 1.0
    ec_bsdf.inputs['Emission Strength'].keyframe_insert('default_value', frame=f_end_start + 10)
    ec_bsdf.inputs['Emission Strength'].default_value = 1.0
    ec_bsdf.inputs['Emission Strength'].keyframe_insert('default_value', frame=F_TOTAL - 8)
    ec_bsdf.inputs['Emission Strength'].default_value = 0.0
    ec_bsdf.inputs['Emission Strength'].keyframe_insert('default_value', frame=F_TOTAL)

    scene = bpy.context.scene
    scene.timeline_markers.clear()

    def attach_wipe_blade(cam_obj, wipe_frame):
        """Attach a physical defocused 3D mechanical shutter blade that ONLY exists during its 5-frame wipe!"""
        blade = create_plane(f'WipeBlade_{cam_obj.name}_{wipe_frame}', 0.42, 0.55, (0.0, 0.0, -0.18), col, mat=mats['shutter_black'])
        blade.visible_shadow = False
        blade.parent = cam_obj
        # Hide strictly outside [wipe_frame - 2, wipe_frame + 2] so it NEVER blocks any other camera!
        set_vis_range(blade, max(1, wipe_frame - 2), min(F_TOTAL, wipe_frame + 2))
        blade.location = (-0.34, 0.0, -0.18)
        blade.keyframe_insert('location', frame=wipe_frame - 2)
        blade.location = (0.0, 0.0, -0.18)
        blade.keyframe_insert('location', frame=wipe_frame)
        blade.location = (0.34, 0.0, -0.18)
        blade.keyframe_insert('location', frame=wipe_frame + 2)
        for fc in iter_fcurves(blade):
            for kp in fc.keyframe_points:
                kp.interpolation = 'LINEAR'

    def make_cam(cut_idx, lens_mm, fstop, p0, p1, t0, t1, dof_dist=None, handheld=0.0030, wipe_in=False):
        cid, cname, f_start, f_end = CUTS[cut_idx - 1]
        cam_data = bpy.data.cameras.new(f'Cam_{cname}')
        cam_data.lens = lens_mm
        cam_data.sensor_width = 36.0
        cam_data.clip_start = 0.04
        cam_data.clip_end = 40.0
        cam_data.dof.use_dof = True
        cam_data.dof.aperture_fstop = fstop

        cam_obj = bpy.data.objects.new(f'Cam_{cname}', cam_data)
        col.objects.link(cam_obj)

        tgt = bpy.data.objects.new(f'Tgt_{cname}', None)
        col.objects.link(tgt)

        track = cam_obj.constraints.new(type='TRACK_TO')
        track.target = tgt
        track.track_axis = 'TRACK_NEGATIVE_Z'
        track.up_axis = 'UP_Y'

        if dof_dist is None:
            cam_data.dof.focus_object = tgt
        else:
            cam_data.dof.focus_distance = dof_dist

        cam_obj.location = p0
        cam_obj.keyframe_insert('location', frame=f_start)
        cam_obj.location = p1
        cam_obj.keyframe_insert('location', frame=f_end)

        tgt.location = t0
        tgt.keyframe_insert('location', frame=f_start)
        tgt.location = t1
        tgt.keyframe_insert('location', frame=f_end)

        for ob in (cam_obj, tgt):
            for fc in iter_fcurves(ob):
                for kp in fc.keyframe_points:
                    kp.interpolation = 'LINEAR'
                if handheld > 0 and ob is cam_obj:
                    mod = fc.modifiers.new(type='NOISE')
                    mod.scale = 44.0
                    mod.strength = handheld
                    mod.phase = cut_idx * 4.1

        if wipe_in:
            attach_wipe_blade(cam_obj, f_start)

        m = scene.timeline_markers.new(f'Cut_{cid:02d}', frame=f_start)
        m.camera = cam_obj
        return cam_obj

    # --- ACT I: 1978 ANALOG LIVING ROOM ---
    # Cut 01 (1..92): Glide past pleated lamp, teak sideboard & Monstera plant toward table & golden Xmas bokeh!
    make_cam(1, 30, 2.2, (-0.52, -1.92, 1.18), (-0.42, -1.48, 1.06), (-1.15, -0.35, 0.94), (0.05, -0.15, 0.68), dof_dist=1.75)
    # Cut 02 (93..153): Tight macro on Wetzlar P-250 90mm glass lens & badge — ignites on Bar 2!
    make_cam(2, 58, 2.0, (0.28, 0.42, 0.72), (0.20, 0.34, 0.66), (-0.02, 0.02, 0.60), (-0.01, 0.04, 0.61), handheld=0.0018)
    # Cut 03 (154..214): Intimate macro on 1978 Corded Remote + coiled spiral cable (green button clicks Bar 3!)
    make_cam(3, 56, 2.2, (0.28, -0.82, 0.80), (0.22, -0.72, 0.74), (0.18, -0.43, 0.54), (0.17, -0.42, 0.54), handheld=0.0016)
    # Cut 04 (215..305): Shutter-Wipe into First Memory on wall (Slide 01 + warm dust + golden Xmas bokeh right!)
    make_cam(4, 28, 2.8, (0.36, -0.95, 1.32), (0.08, -0.64, 1.38), (0.08, 2.38, 1.40), (0.05, 2.38, 1.42), wipe_in=True)
    # Cut 05 (306..366): Top-down tactile glide across 1978 Glowing Wooden Lightbox with 6 backlit slides + loupe + boxes!
    make_cam(5, 50, 2.4, (-0.28, -0.78, 0.92), (-0.12, -0.68, 0.84), (-0.18, -0.44, 0.55), (-0.16, -0.42, 0.55), handheld=0.0018)

    # --- ACT II: STEP-BY-STEP 1978 -> NOW TRANSFORMATION ON THE EXACT SAME TABLE! ---
    # Continuous slow push-in along the EXACT same trajectory across Cuts 6, 7, 8, 9 so the viewer sees
    # ONE OBJECT AT A TIME transform on the exact same walnut tabletop on Bars 7, 8, 9!!
    # Cut 06 (Bar 6..7): 100% 1978 table (Projector + Corded Clicker + Analog Lightbox + boxes + Xmas bokeh behind)
    make_cam(6, 36, 2.8, (0.04, -1.28, 1.00), (0.04, -1.16, 0.96), (0.02, -0.32, 0.58), (0.02, -0.34, 0.58), handheld=0.0016)
    # Cut 07 (Bar 7..8): STEP 1 — Shutter-Wipe! Corded Clicker -> DIASHOW MK II Phone Clicker!
    make_cam(7, 36, 2.8, (0.04, -1.16, 0.96), (0.03, -1.04, 0.91), (0.02, -0.34, 0.58), (0.01, -0.36, 0.59), handheld=0.0016, wipe_in=True)
    # Cut 08 (Bar 8..9): STEP 2 — Shutter-Wipe! Analog Lightbox -> REAL diashow Lightbox Studio Laptop (+ Phone & Old Projector visible!)
    make_cam(8, 34, 3.4, (0.04, -1.14, 0.92), (-0.02, -1.04, 0.86), (-0.04, -0.38, 0.61), (-0.06, -0.38, 0.62), handheld=0.0016, wipe_in=True)
    # Cut 09 (Bar 9..10): STEP 3 — Shutter-Wipe! Old Wetzlar Projector gone -> Laptop enters Live Projection + wall still glows!
    make_cam(9, 34, 3.2, (-0.02, -1.06, 0.86), (-0.06, -1.16, 0.88), (-0.04, -0.34, 0.64), (0.00, 0.40, 0.88), dof_dist=0.78, handheld=0.0018, wipe_in=True)

    # --- ACT III: ENERGETIC 118-BPM DISCO PEAK MONTAGE (Half-Bar 1.02s Cuts + Wipes!) ---
    # Cut 10 (Bar 10.0..10.5): Wall Slide 02 (Alpen) — dynamic push
    make_cam(10, 28, 2.8, (-0.32, -1.18, 1.28), (-0.18, -1.04, 1.32), (0.05, 2.38, 1.40), (0.05, 2.38, 1.42), wipe_in=True)
    # Cut 11 (Bar 10.5..11.0): Tight Hero Close-up on Phone Clicker DIASHOW MK II!
    make_cam(11, 58, 2.4, (0.26, -0.78, 0.78), (0.21, -0.69, 0.73), (0.19, -0.44, 0.53), (0.19, -0.44, 0.53), handheld=0.0015)
    # Cut 12 (Bar 11.0..11.5): Shutter-Wipe onto Wall Slide 03 (Country Road)
    make_cam(12, 30, 2.8, (0.34, -1.08, 1.32), (0.18, -0.96, 1.35), (0.02, 2.38, 1.42), (0.02, 2.38, 1.42), wipe_in=True)
    # Cut 13 (Bar 11.5..12.0): Crisp Hero Close-up on REAL diashow Lightbox Studio (ALL 6 slides cleanly framed!)
    make_cam(13, 38, 3.8, (-0.14, -1.04, 0.76), (-0.12, -0.96, 0.73), (-0.12, -0.34, 0.62), (-0.12, -0.34, 0.62), handheld=0.0014)
    # Cut 14 (Bar 12.0..12.5): Shutter-Wipe onto Wall Slide 04 (Paris Herbst '76)
    make_cam(14, 28, 2.8, (-0.28, -1.08, 1.28), (-0.08, -0.98, 1.32), (0.04, 2.38, 1.40), (0.04, 2.38, 1.42), wipe_in=True)
    # Cut 15 (Bar 12.5..13.0): Low-angle tactile sweep across Crystal Cognac Glass + Handwritten Boxes + Dreamy Xmas Bokeh!
    make_cam(15, 48, 2.0, (0.38, -0.92, 0.72), (0.48, -0.82, 0.74), (0.46, -0.42, 0.58), (0.50, -0.18, 0.68), dof_dist=0.52, handheld=0.0020)

    # --- ACT IV: FINAL LINGERING MEMORY, LAMP COOLDOWN & ARCHIVAL CTA ---
    # Cut 16 (Bar 13.0..15.0): Wide cozy living room (Laptop + Phone glowing on walnut table below, Slide 05 -> Slide 06
    # Yosemite Dusk on wall, warm Xmas bokeh twinkling right) — lamp dims softly across Bar 14..15!
    make_cam(16, 26, 2.8, (0.06, -1.16, 1.22), (-0.10, -1.68, 1.14), (0.04, 2.38, 1.32), (0.02, 2.38, 1.26), wipe_in=True)

    # Cut 17 (Bar 15.0..16.0): Clean orthographic End Card (DIASHOW | FREE & COMPLETELY LOCAL | strhwste.github.io/diashow)
    ec_cam_data = bpy.data.cameras.new('Cam_17_TheEnd')
    ec_cam_data.type = 'ORTHO'
    ec_cam_data.ortho_scale = 1.92
    ec_cam = bpy.data.objects.new('Cam_17_TheEnd', ec_cam_data)
    ec_cam.location = (0.0, -11.5, 1.5)
    ec_cam.rotation_euler = (math.radians(90), 0, 0)
    col.objects.link(ec_cam)
    m_end = scene.timeline_markers.new('Cut_17', frame=CUTS[-1][2])
    m_end.camera = ec_cam

    scene.camera = bpy.data.objects['Cam_01_Room1978']


def configure_render():
    scene = bpy.context.scene
    scene.frame_start = 1
    scene.frame_end = F_TOTAL
    scene.render.fps = FPS
    scene.render.resolution_x = 1080
    scene.render.resolution_y = 1920
    scene.render.resolution_percentage = 100

    scene.render.engine = 'BLENDER_EEVEE'
    scene.eevee.taa_render_samples = 24
    scene.eevee.use_raytracing = True
    scene.eevee.use_shadows = True
    scene.eevee.use_volumetric_shadows = False
    scene.eevee.volumetric_tile_size = '8'
    scene.eevee.volumetric_samples = 32
    scene.eevee.volumetric_start = 0.1
    scene.eevee.volumetric_end = 8.0

    try:
        scene.view_settings.view_transform = 'AgX'
    except Exception:
        pass
    scene.view_settings.exposure = 0.25
    scene.view_settings.gamma = 1.0

    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.image_settings.color_depth = '8'


def main():
    clear_scene()
    col_room = make_collection('01_Room_1978')
    col_props = make_collection('02_Hero_Props')
    col_lights = make_collection('03_Lighting')
    col_cams = make_collection('04_Cameras')

    mats = build_materials()
    build_room(mats, col_room)
    proj_root, tray_root, shuttle_slide, lens_world, wall_world, _ = build_projector_1978(mats, col_props)
    corded_root, cord = build_corded_remote_1978(mats, col_props)
    analog_lb = build_analog_lightbox_1978(mats, col_props)
    phone_now, laptop_now = build_modern_devices_now(mats, col_props)
    build_patina_table_clutter(mats, col_props)

    proj_screen = create_plane('Wall_Projection_Screen', 1.54, 1.03, (0.0, 2.386, 1.44), col_props, rot=(math.radians(90), 0, 0), mat=mats['projection_wall'])

    build_dust_motes(mats, col_props, lens_world, wall_world, count=65)
    lights = build_lighting(col_lights, lens_world, wall_world)
    animate_all(mats, lights, proj_root, tray_root, shuttle_slide, corded_root, cord, analog_lb, phone_now, laptop_now, proj_screen)
    build_cameras(col_cams, mats)
    configure_render()

    os.makedirs(RENDER_DIR, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
    print(f"Saved v3 Energetic Disco + Step-by-Step Time-Jump scene -> {BLEND_PATH}")


if __name__ == '__main__':
    main()
