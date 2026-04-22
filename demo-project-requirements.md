# Demo Project Requirements
## Remotion Whiteboard Animation Pipeline — Qualification Demo

**Purpose:** Demonstrate production-level capability for the personalized video generation pipeline described in the client brief. This is a self-directed proof-of-concept to be shared as part of the proposal.

---

## Objective

Build a working mini-pipeline that renders a short whiteboard-style animation using Remotion, with two dynamic text fields injected at render time, exported as both MP4 and GIF — matching the quality bar and architecture the client expects in the full engagement.

---

## Deliverables

| Output | Spec |
|--------|------|
| Portrait MP4 | 720×1280, 10–12 sec, ≤3MB, CRF-tuned via FFmpeg |
| Looping GIF | 5–7 sec loop, ≤500KB, palette-optimized |
| Source code | GitHub repo or ZIP with full Remotion project + render script |
| README | Setup, render commands, and architecture notes |

---

## Dynamic Fields

The composition must accept exactly **two dynamic text inputs** at render time via Remotion `inputProps`:

- `FIELD_1`: A short personalized name or greeting (e.g. "Hey Sarah,")
- `FIELD_2`: A one-line call-to-action or message body (e.g. "your Q3 report is ready.")

Both fields must be:
- Readable in the **first frame** (thumbnail legibility requirement)
- Rendered as **animated SVG outlines**, not system font rendering — preprocess text to SVG paths using `opentype.js` or equivalent
- Using one of: Caveat, Permanent Marker, or a custom-traced SVG path font

---

## Animation Sequence (Four-Beat Structure)

### Beat 1 — Static Opener (pre-renderable)
- Whiteboard background fades in: off-white paper texture, subtle grain
- Duration: ~1.5 sec
- This beat is **static** — same across all renders, can be cached

### Beat 2 — Dynamic Field 1 Reveal
- `FIELD_1` text animates in via SVG stroke-dashoffset draw-on
- Marker stroke pressure simulation: use Perlin noise / SVG turbulence filter on stroke width
- Ink bleed effect: raster overlay or displacement map on stroke edges
- Hand overlay enters frame and guides the write animation
- Duration: ~3–4 sec

### Beat 3 — Dynamic Field 2 Reveal
- `FIELD_2` animates in, same stroke technique
- Hand continues or re-enters
- Duration: ~3–4 sec

### Beat 4 — Static Closer (pre-renderable)
- Hold on full composition, subtle paper texture idle animation
- Optional: marker cap click sound cue (visual bounce on marker)
- Duration: ~1.5–2 sec
- This beat is **static** — can be pre-rendered and stitched

---

## Whiteboard Aesthetic Requirements

### Stroke Rendering
- **No** plain `drawSVG` / linear dashoffset — must include at least one of:
  - Perlin noise modulation on stroke width (simulates pressure variation)
  - SVG `feTurbulence` / `feDisplacementMap` filter for ink wobble
  - Frame-by-frame raster overlay for ink bleed / paper absorption
- Stroke color: dark charcoal or navy, not pure black (`#1a1a2e` or similar)
- Slight opacity variation along stroke path

### Background
- Off-white paper texture (PNG overlay or CSS noise), not flat `#ffffff`
- Subtle vignette on edges optional but recommended

### Hand Overlay
- Must not be a cartoon glove or clip-art asset
- Options (choose one):
  - Chroma-keyed real hand footage (short loop, alpha-composited in Remotion)
  - Rotoscoped hand silhouette with motion jitter applied via `useCurrentFrame` transform
  - Alpha-matted video clip with blending mode (`multiply` or `overlay`)
- Hand position must track plausibly with the text being written (does not need to be frame-perfect, just directionally convincing)

---

## Pipeline Architecture

### Render Script (`render.ts` or `render.js`)
- Accepts `FIELD_1` and `FIELD_2` as CLI args or JSON input
- Renders dynamic beats (Beat 2 + Beat 3) via `@remotion/renderer` `renderMedia()`
- Stitches with pre-rendered static beats using **FFmpeg concat demuxer**
- Outputs final MP4

### Concurrency Control
- Cap parallel Chromium instances at **2** (simulating single Mac workstation constraint)
- Use `p-queue` or equivalent for batching
- Log render time per job

### GIF Export
- Drive via FFmpeg `palettegen` + `paletteuse`
- Apply temporal dithering (`dither=sierra2_4a`)
- Target ≤500KB — document the frame rate and scale tradeoffs used

### Asset Structure
```
/remotion
  /src
    /compositions
      WhiteboardComposition.tsx   # Main composition
      StaticOpener.tsx            # Beat 1
      StaticCloser.tsx            # Beat 4
    /components
      StrokeText.tsx              # SVG path stroke animation
      HandOverlay.tsx             # Hand compositing
      PaperBackground.tsx         # Texture background
    /utils
      svgTextPath.ts              # opentype.js text → SVG path conversion
      noiseStroke.ts              # Perlin noise stroke modulation
  /public
    /textures                     # Paper grain PNG
    /hand                         # Hand overlay video or PNG sequence
    /fonts                        # Font files for opentype.js processing
  /scripts
    render.ts                     # CLI render + stitch script
    batchRender.ts                # Multi-input batch demo
  remotion.config.ts
  package.json
```

---

## Batch Render Demo

Include a `batchRender` script that accepts an array of 3–5 input pairs and renders them sequentially (or with concurrency=2), demonstrating the pipeline at scale. Output each render to a timestamped folder.

Example input batch:
```json
[
  { "FIELD_1": "Hey Sarah,", "FIELD_2": "your proposal is ready to review." },
  { "FIELD_1": "Hi Marcus,", "FIELD_2": "we saved you a spot on Thursday." },
  { "FIELD_1": "Hey Priya,", "FIELD_2": "your free trial starts today." }
]
```

---

## Technical Stack

| Layer | Tool |
|-------|------|
| Composition | Remotion + React + TypeScript |
| Stroke animation | SVG `stroke-dashoffset` + Perlin noise filter |
| Text-to-path | `opentype.js` |
| Hand compositing | Remotion `<Video>` or `<Img>` sequence with `mix-blend-mode` |
| Render engine | `@remotion/renderer` (headless Chromium) |
| Concurrency | `p-queue` |
| Stitching | FFmpeg concat demuxer |
| GIF encoding | FFmpeg `palettegen` / `paletteuse` |
| MP4 compression | FFmpeg `libx264`, CRF 28–32 |

---

## Quality Bar

The demo is evaluated against this standard — not "does it run" but "does it look like VideoScribe, not a Remotion demo":

- [ ] Stroke draw-on feels like a marker, not a CSS animation
- [ ] Paper texture is visible and contributes to the handcrafted feel
- [ ] Hand overlay is photorealistic enough that it doesn't break immersion
- [ ] First frame is thumbnail-legible — both dynamic fields visible before motion plays
- [ ] GIF loops cleanly with no visible seam
- [ ] MP4 under 3MB at 720×1280
- [ ] GIF under 500KB
- [ ] Batch of 3 renders completes without crashing or frame drops
- [ ] Render time per video documented in README

---

## README Requirements

The repo README must include:

1. **Setup** — Node version, install steps, font/asset placement
2. **Single render** — command with `FIELD_1` / `FIELD_2` args
3. **Batch render** — command with JSON input file
4. **Architecture decisions** — why segmented render vs full render, stroke technique chosen, hand overlay approach
5. **Render benchmarks** — time per video on your machine (include specs)
6. **Known limitations** — be honest about what's prototype vs production-ready
7. **What would change in production** — notes on what you'd refactor for the full engagement

---

## Out of Scope for Demo

- Audio / sound design
- Multiple aesthetic variants (whiteboard only for this demo)
- Cloud deployment or remote rendering
- UI / dashboard for input management
- Automated file naming or delivery pipeline

---

## Success Criteria

The demo is ready to share when:

1. A 3-video batch renders end-to-end without manual intervention
2. Both output formats meet the size specs
3. The whiteboard aesthetic passes the quality bar checklist above
4. The repo is clean, documented, and readable by the client's technical reviewer
