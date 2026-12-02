"""
DIASHOW — "1978 → NOW" Energetic 118 BPM Disco Cut Audio Builder (v2)
Pure authentic 1978 analog projector soundscape (no music baked in — ready for
"Lady Bug (Disco Mix) – Bumblebee Unlimited" @ 118 BPM in Instagram!).

Synced frame-accurately to every ignition, corded button press, step-by-step
1978->NOW transformation wipe, and half-bar/1-bar Disco Peak slide change!
"""

import math
import os
import subprocess
import wave
import struct
import random

REPO_AUDIO = "/Users/severinhackspiel/Documents/GitHub/diashow.worktrees/weihnachts-diashow-video-storyboard/public/audio"
BASE_DIR = "/Users/severinhackspiel/.copilot/session-state/b74e66df-b574-451a-89f4-493a4fcd3b2f/files/reel"
AUDIO_DIR = os.path.join(BASE_DIR, "audio")
os.makedirs(AUDIO_DIR, exist_ok=True)

SR = 48000
FPS = 30.0
BPM = 118.0
BAR_SEC = 240.0 / BPM
BAR_FRAMES = BAR_SEC * FPS
TOTAL_FRAMES = 976
TOTAL_SEC = TOTAL_FRAMES / FPS  # 32.533333 s


def bar_time(bar_idx: float) -> float:
    f = int(round(bar_idx * BAR_FRAMES)) + 1
    return (f - 1) / FPS


def decode_mp3_to_mono_floats(mp3_path: str):
    cmd = ["ffmpeg", "-y", "-v", "error", "-i", mp3_path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"]
    raw = subprocess.check_output(cmd)
    n = len(raw) // 4
    return list(struct.unpack(f"<{n}f", raw))


def main():
    n_samples = int(round(TOTAL_SEC * SR))
    left = [0.0] * n_samples
    right = [0.0] * n_samples

    rng = random.Random(19782)
    lp1 = 0.0
    lp2 = 0.0
    hp_prev_in = 0.0
    hp_prev_out = 0.0
    phase_fan = 0.0
    phase_hum = 0.0

    t_spinup_start = 0.4
    t_spinup_full = bar_time(2.15)
    t_spindown_start = bar_time(15.0)
    t_spindown_end = TOTAL_SEC - 0.15

    for i in range(n_samples):
        t = i / SR
        if t < t_spinup_start:
            fan_env, rpm = 0.16, 0.72
        elif t < t_spinup_full:
            u = (t - t_spinup_start) / (t_spinup_full - t_spinup_start)
            u_s = u * u * (3 - 2 * u)
            fan_env = 0.16 + 0.84 * u_s
            rpm = 0.72 + 0.28 * u_s
        elif t < t_spindown_start:
            fan_env = 1.0
            rpm = 1.0 + 0.004 * math.sin(2.0 * math.pi * 0.23 * t)
        elif t < t_spindown_end:
            u = (t - t_spindown_start) / (t_spindown_end - t_spindown_start)
            u_s = u * u * (3 - 2 * u)
            fan_env = 1.0 - 0.92 * u_s
            rpm = 1.0 - 0.35 * u_s
        else:
            fan_env = max(0.0, 0.08 * (1.0 - (t - t_spindown_end) / 0.15))
            rpm = 0.65

        phase_hum += 2.0 * math.pi * (50.0 * (0.98 + 0.02 * rpm)) / SR
        phase_fan += 2.0 * math.pi * (104.0 * rpm) / SR
        motor = (
            0.015 * math.sin(phase_hum)
            + 0.012 * math.sin(phase_fan)
            + 0.006 * math.sin(phase_fan * 1.5 + 0.7)
            + 0.003 * math.sin(phase_fan * 2.5 + 1.4)
        )
        white = rng.uniform(-1.0, 1.0)
        lp1 = lp1 + 0.095 * (white - lp1)
        lp2 = lp2 + 0.035 * (lp1 - lp2)
        air = lp1 - lp2 * 0.45
        hp_out = 0.992 * (hp_prev_out + lp2 - hp_prev_in)
        hp_prev_in = lp2
        hp_prev_out = hp_out

        left[i] += fan_env * (motor + air * 0.056) + hp_out * 0.016
        right[i] += fan_env * (motor * 0.96 + air * 0.052) + hp_out * 0.016

    # Tactile power-switch click right at Bar 2.0 halogen ignition!
    def add_tactile_snap(t_sec, amp=0.22, freq=1420.0):
        idx0 = int(t_sec * SR)
        for k in range(int(0.045 * SR)):
            idx = idx0 + k
            if 0 <= idx < n_samples:
                env = math.exp(-k / (0.004 * SR))
                val = env * (amp * math.sin(2 * math.pi * freq * k / SR) + amp * 0.65 * rng.uniform(-1, 1))
                left[idx] += val * 0.85
                right[idx] += val * 0.90

    add_tactile_snap(bar_time(2.0), amp=0.24, freq=1380.0)   # Projector power/lamp switch
    add_tactile_snap(bar_time(3.0) - 0.06, amp=0.18, freq=1850.0)  # Corded green plastic button click!

    slides = [
        decode_mp3_to_mono_floats(os.path.join(REPO_AUDIO, "slide-1.mp3")),
        decode_mp3_to_mono_floats(os.path.join(REPO_AUDIO, "slide-2.mp3")),
        decode_mp3_to_mono_floats(os.path.join(REPO_AUDIO, "slide-3.mp3")),
    ]

    # Exact 118 BPM beat-locked mechanical projector clacks across all 17 cuts!
    click_events = [
        (3.0,  0, 0.82,  0.10, "Cut 03 — Corded remote button triggers first shuttle"),
        (3.5,  1, 0.85,  0.00, "Cut 04 — Shutter-Wipe into First Memory (Beach)"),
        (7.0,  2, 0.92,  0.14, "Cut 07 — STEP 1: Corded Remote -> Phone Clicker MK II!"),
        (8.0,  0, 0.92, -0.10, "Cut 08 — STEP 2: Analog Lightbox -> REAL Lightbox Studio!"),
        (9.0,  1, 0.94,  0.00, "Cut 09 — STEP 3: Wetzlar gone -> Live Projection!"),
        (10.0, 2, 0.88,  0.00, "Cut 10 — Peak Wall 2 (Alpen)"),
        (11.0, 0, 0.88,  0.06, "Cut 12 — Peak Wall 3 (Country Road)"),
        (12.0, 1, 0.88, -0.06, "Cut 14 — Peak Wall 4 (Paris)"),
        (13.0, 2, 0.86,  0.00, "Cut 16 — Peak Wall 5 (Dolomites)"),
        (13.5, 0, 0.84,  0.00, "Cut 16 — Final Memory (Yosemite Dusk)"),
        (15.5, 2, 0.76,  0.00, "Cut 17 — Quiet final mechanical click"),
    ]

    print("Placing v2 beat-locked mechanical projector clacks (118 BPM):")
    for bar_idx, smp_idx, gain, pan, label in click_events:
        t_evt = max(0.0, bar_time(bar_idx) - 0.045)
        start_i = int(round(t_evt * SR))
        smp = slides[smp_idx]
        g_l = gain * (0.5 * (1.0 - pan) + 0.5)
        g_r = gain * (0.5 * (1.0 + pan) + 0.5)
        print(f"  bar {bar_idx:4.1f} -> t={bar_time(bar_idx):6.3f}s (sample {smp_idx+1}) | {label}")
        for k, s_val in enumerate(smp):
            idx = start_i + k
            if idx < n_samples:
                left[idx] += s_val * g_l
                right[idx] += s_val * g_r

    peak = max(max(abs(x) for x in left), max(abs(x) for x in right), 1e-6)
    norm = min(1.0, 0.88 / peak)
    fade_in = int(0.25 * SR)
    fade_out = int(0.22 * SR)

    wav_path = os.path.join(AUDIO_DIR, "soundtrack_1978_v2.wav")
    with wave.open(wav_path, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        buf = bytearray()
        for i in range(n_samples):
            env = 1.0
            if i < fade_in:
                env *= i / fade_in
            if i > n_samples - fade_out:
                env *= max(0.0, (n_samples - i) / fade_out)
            l = math.tanh(left[i] * norm * env * 1.15) * 0.92
            r = math.tanh(right[i] * norm * env * 1.15) * 0.92
            buf += struct.pack("<hh", int(l * 32767), int(r * 32767))
        wf.writeframes(buf)

    print(f"Saved v2 audio -> {wav_path} ({TOTAL_SEC:.3f}s)")


if __name__ == "__main__":
    main()
