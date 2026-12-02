<#
.SYNOPSIS
  1-Click RTX 4080 Cycles OptiX Render + 1978 Kodak Film Mastering for DIASHOW Instagram Reel
.USAGE
  .\render_rtx4080.ps1                    # Full 976-frame Cycles OptiX render (64 samples) + MP4 master
  .\render_rtx4080.ps1 -Samples 96        # Higher quality Cycles OptiX (96 samples)
  .\render_rtx4080.ps1 -PreviewOnly       # Render 6 quick hero keyframes first (~15s on RTX 4080)
  .\render_rtx4080.ps1 -SkipRender        # Only run FFmpeg mastering on existing frames
#>
param(
  [int]$Samples = 64,
  [ValidateSet("CYCLES", "BLENDER_EEVEE")]
  [string]$Engine = "CYCLES",
  [switch]$PreviewOnly,
  [switch]$SkipRender
)

$ErrorActionPreference = "Stop"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$BlendFile = Join-Path $ScriptDir "diashow_1978_v2_cycles_packed.blend"
$OptixPy   = Join-Path $ScriptDir "enable_optix.py"
$AudioFile = Join-Path $ScriptDir "soundtrack_1978_v2.wav"
$FramesDir = Join-Path $ScriptDir "frames"
$OutMp4    = Join-Path (Split-Path -Parent $ScriptDir) "diashow_1978_to_now_rtx4080_cycles_118bpm.mp4"

# 1. Locate Blender on Windows
$Blender = (Get-Command blender -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source -First 1)
if (-not $Blender) {
  $candidates = Get-ChildItem "C:\Program Files\Blender Foundation\Blender*\blender.exe" -ErrorAction SilentlyContinue |
    Sort-Object FullName -Descending
  if ($candidates) { $Blender = $candidates[0].FullName }
}
if (-not $Blender) {
  Write-Error "Blender not found! Install Blender 4.2+ / 5.2 LTS from blender.org or add blender.exe to PATH."
  exit 1
}
Write-Host "Using Blender: $Blender" -ForegroundColor Cyan

$env:CYCLES_SAMPLES = "$Samples"
$env:RENDER_ENGINE  = "$Engine"

if ($PreviewOnly) {
  $PrevDir = Join-Path $ScriptDir "previews_cycles"
  New-Item -ItemType Directory -Force -Path $PrevDir | Out-Null
  Write-Host "Rendering 6 Cycles OptiX hero preview stills (frames 30, 182, 395, 515, 580, 778)..." -ForegroundColor Yellow
  & $Blender --background $BlendFile --python $OptixPy --render-output "$PrevDir\prev_####" --render-frame 30,182,395,515,580,778
  Write-Host "Previews saved to: $PrevDir" -ForegroundColor Green
  exit 0
}

if (-not $SkipRender) {
  New-Item -ItemType Directory -Force -Path $FramesDir | Out-Null
  Write-Host "Rendering all 976 frames (1080x1920 @ 30fps) with $Engine ($Samples samples) on RTX 4080..." -ForegroundColor Yellow
  $sw = [System.Diagnostics.Stopwatch]::StartNew()
  & $Blender --background $BlendFile --python $OptixPy --render-output "$FramesDir\frame_####" --render-anim
  $sw.Stop()
  Write-Host "Blender render complete in $([math]::Round($sw.Elapsed.TotalMinutes, 2)) minutes!" -ForegroundColor Green
}

# 2. Locate FFmpeg
$Ffmpeg = (Get-Command ffmpeg -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source -First 1)
if (-not $Ffmpeg) {
  Write-Warning "ffmpeg not found in PATH! Install via: winget install Gyan.FFmpeg"
  Write-Host "Frames are ready in: $FramesDir" -ForegroundColor Yellow
  exit 0
}

Write-Host "Mastering final 1978 Kodak-graded MP4 (Halation + Super-8 Gate-Weave + 35mm Grain)..." -ForegroundColor Yellow
$FilterGraph = "[0:v]scale=1086:1930:flags=bicubic,crop=1080:1920:x='3+1.4*sin(t*13.7)+0.9*cos(t*29.3)':y='5+1.6*sin(t*17.1)+0.8*cos(t*23.9)',eq=contrast=1.05:saturation=1.08:gamma=0.98,colorbalance=rs=0.022:gs=0.005:bs=-0.018:rm=0.012:gm=0.002:bm=-0.014:rh=0.024:gh=0.008:bh=-0.020,split=2[base][hi];[hi]lutyuv=y='if(gt(val,185),(val-185)*3.4,0)':u=102:v=166,gblur=sigma=18:steps=2[halo];[base][halo]blend=all_mode=screen:all_opacity=0.28,vignette=angle=PI/5.0:mode=forward:eval=init,noise=alls=5:allf=t+u[vout]"

& $Ffmpeg -y -v warning -stats `
  -framerate 30 -start_number 1 -i "$FramesDir\frame_%04d.png" `
  -i $AudioFile `
  -filter_complex $FilterGraph `
  -map "[vout]" -map "1:a" `
  -c:v libx264 -preset slow -crf 17 -profile:v high -level 4.2 -pix_fmt yuv420p `
  -r 30 -fps_mode cfr `
  -c:a aac -b:a 192k -ar 48000 `
  -movflags +faststart `
  -shortest `
  $OutMp4

Write-Host ""
Write-Host "DONE! Instagram Reel ready:" -ForegroundColor Green
Write-Host "  $OutMp4" -ForegroundColor White
