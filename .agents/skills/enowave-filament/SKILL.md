---
name: enowave-filament
description: Design and render approved static ENOWAVE light filaments for site sections with V5.11 E Combined. Use for direct block briefs, concept selection and reconstruction from visual references.
---

# ENOWAVE Filament

Use the frozen **V5.11 E — Combined** production engine in [production](../../../design/filaments/README.md). V5.11 C Azure Crest ×1.35 is an optional local calibration recorded there. Design each composition around its real content. Use explicit B-spline paths with independently chosen control points and approved optical materials.

## Route the request

- **DIRECT.** For a defined brief or annotated screenshot, inspect the block and author the paths directly.
- **CONCEPT.** For an unresolved composition, use ImageGen for 2–3 concept directions when available, or make procedural sketches. Reconstruct the selected concept with the V5.11 engine.
- **REFERENCE.** For a supplied image, study direction, convergence, fan-out, thickness, fades and optical accents. Build original mathematical paths that capture its character.

Use the [approved homepage reference](references/ENOWAVE_IMAGEGEN_STYLE_REFERENCE.webp) for the visual language and [Contacts](references/ENOWAVE_STYLE_REFERENCE.webp) as a secondary reference. Palette hints in [ENOWAVE_PALETTE.json](references/ENOWAVE_PALETTE.json) guide art direction. The production preset supplies actual optical values. Final light layers come from V5.11, with reference imagery used only for analysis or concept work.

## Work on real blocks

- Locate the visual centre, text, controls, foreground art, clear space and the connection to neighbouring sections. Preserve the existing UI, layout and brand. Keep the primary light path legible against the real background, with restrained supporting fibres.
- For a path across sections, plan once in page coordinates. Preserve boundary positions, tangents, widths, opacity, hue and glow. Render shared geometry with overscan before cropping. Use separate compositions for mobile and desktop when useful.
- Show 2–3 drafts on the real block when the count is unspecified. If the owner requests one, make one. After the composition is chosen, render one final master and verify the composite at target size and at 100%. Update the site after approval or explicit direction.
- Store the static PNG light layer, preview, scene geometry, seed, resolution and preset version. Use RGB Screen on tested dark backgrounds. On light backgrounds choose and validate a suitable compositor. Export WebP only after testing fine nuclei and halos against the PNG master.

Quality defaults, paths and the single reproducibility command are in the [production guide](../../../design/filaments/README.md).

## Colour direction and responsive sizing

- Set `"paletteDirection": "reverse"` on a scene to begin with the violet end of the material palette. Use `"forward"` for the original blue-to-violet order (default). A strand can override the scene direction. Choose deliberately across adjacent blocks and check the visible crop. Keep controls, taper and light intensity independent of palette direction.
- Use the actual light band's aspect ratio for the master and all exports. Fit with proportional background sizing and position the band independently of content height. Check individual fibres at 100% on phone, tablet and desktop. See [portfolio scenes](../../../design/filaments/scenes/portfolio.py).
