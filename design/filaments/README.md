# ENOWAVE Filament production

Approved optical preset: **V5.11 E — Combined**. Engine bytes and effective parameters were recovered from the verified V5.11 archive. The production CLI loads the frozen preset directly. The renderer uses Python 3.12.16, NumPy 2.3.5 and Pillow 13.0.0 in the verified environment. It uses no web API and needs no GPU renderer.

## Files

- engine/optical-v4.py is the exact V5.11 renderer snapshot. engine/optical-v4.json is the historical standalone engine configuration.
- presets/v511-e-combined.json is the exact effective E configuration including the approved control geometry and seed. The control geometry is a fixture.
- presets/v511-c-azure-crest-1.35.json preserves the exact optional local crest calibration. Use its crest optical profiles only where the composition calls for this accent, over the E foundation.
- control/expected.json and control/E-screen.png hold the approved SHA-256 values and native reference Screen output.
- render.py runs the E preset and accepts independently authored geometry. For each strand choose a material from NAMES in render.py. Those are names of approved optical profiles, not mandatory paths or a fixed strand count. Set "accent": "azure-crest-1.35" on an azure-ridge or crystal-crest strand to select only the archived C x1.35 longitudinal highlight, body radiance and near-bloom profiles. E remains the underlying preset.

## Render a new composition

Write a JSON scene with seed and strands. Each strand contains material and controls. Controls are normalized, explicit B-spline control points, with at least four finite points. Points outside the frame are appropriate for clean entries, exits and overscan. The original 13-strand fixture isn't used as a layout template.

```json
{
  "seed": 1391,
  "strands": [{
    "material": "azure-ridge",
    "controls": [[-0.12,0.84],[0.06,0.74],[0.31,0.72],[0.58,0.65],[0.84,0.46],[1.08,0.52]]
  }]
}
```

```powershell
python render.py out --scene scene.json --quality STANDARD
python render.py out --scene scene.json --quality FINAL --size 1920 720 --backdrop dark-block.png
```

Supply a local dark backdrop at the exact output dimensions for Screen preview. For light surfaces, prepare and visually check a separate compositor. The config written alongside the PNG includes the optical preset, seed, resolution, trajectories and effective values. Store the scene JSON with the deliverable.

| Mode | Default output | Supersampling |
|---|---:|---:|
| DRAFT | 1280 × 720 | 2× |
| STANDARD | 1920 × 1080 | 2× |
| FINAL | 1920 × 1080 | 3× |
| QHD | 2560 × 1440 | 3× |
| 4K | 3840 × 2160 | 3× |

Render to the block's aspect ratio using --size. Use 4K only on explicit request. Preserve static PNG masters and review the real composite before shipping an optimized WebP.

## Control

```powershell
python render.py out-control --check
```

The check uses the archived fixture's 1672 × 941 canvas and 3× supersampling. It compares all trajectory reports, the entire linear energy buffer hash and the cropped Screen PNG hash with the previously approved E result. The fixture size differs from the 1920 × 1080 default to allow byte-for-byte regression checks. A successful hash check establishes reproducibility. Visual acceptance of a new composition still depends on the real block preview.
