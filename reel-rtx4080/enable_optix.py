"""
Blender helper script: Forces NVIDIA RTX 4080 Cycles OptiX GPU + OptiX Denoiser.
Usage: blender -b diashow_1978_v2_cycles_packed.blend -P enable_optix.py -o frames/frame_#### -a
Optional env vars:
  CYCLES_SAMPLES=64    (default 64, try 96 or 128 for ultra-clean glass/volumetrics)
  RENDER_ENGINE=CYCLES (or BLENDER_EEVEE for 2-minute fast preview)
"""

import os
import bpy

scene = bpy.context.scene
engine = os.environ.get("RENDER_ENGINE", "CYCLES").upper()
samples = int(os.environ.get("CYCLES_SAMPLES", "64"))

if engine == "CYCLES":
    scene.render.engine = "CYCLES"
    scene.cycles.device = "GPU"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.02
    scene.cycles.use_denoising = True

    prefs = bpy.context.preferences.addons["cycles"].preferences
    activated = False
    for backend in ("OPTIX", "CUDA"):
        try:
            prefs.compute_device_type = backend
            prefs.get_devices()
            gpu_found = False
            for d in prefs.devices:
                if d.type == backend:
                    d.use = True
                    gpu_found = True
                    print(f"[RTX4080] Enabled {backend} GPU: {d.name}")
                else:
                    d.use = False
            if gpu_found:
                activated = True
                if backend == "OPTIX":
                    try:
                        scene.cycles.denoiser = "OPTIX"
                        print("[RTX4080] Enabled OPTIX GPU Denoiser")
                    except Exception:
                        pass
                break
        except Exception as exc:
            print(f"[RTX4080] Backend {backend} unavailable: {exc}")

    if not activated:
        print("[RTX4080] WARNING: No OptiX/CUDA GPU found, falling back to CPU.")
        scene.cycles.device = "CPU"
else:
    scene.render.engine = "BLENDER_EEVEE"
    print("[RTX4080] Using BLENDER_EEVEE")

print(f"[RTX4080] Ready: engine={scene.render.engine}, samples={samples}, frames={scene.frame_start}..{scene.frame_end}")
