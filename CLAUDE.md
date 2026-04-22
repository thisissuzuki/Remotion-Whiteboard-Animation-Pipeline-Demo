# CLAUDE.md — Remotion Whiteboard Animation Pipeline

## Project Overview

This is a qualification demo for a client engagement. The goal is a working Remotion pipeline that renders personalized whiteboard-style animations as MP4 and GIF, with two dynamic text fields injected at render time.

The aesthetic target is VideoScribe-level realism — not a Remotion demo default. Every technical decision should serve that quality bar.

---

## Project Structure

```
/
├── remotion/
│   ├── src/
│   │   ├── compositions/
│   │   │   ├── WhiteboardComposition.tsx   # Root composition, stitches all beats
│   │   │   ├── StaticOpener.tsx            # Beat 1 — static, cacheable
│   │   │   └── StaticCloser.tsx            # Beat 4 — static, cacheable
│   │   ├── components/
│   │   │   ├── StrokeText.tsx              # SVG path stroke animation with noise
│   │   │   ├── HandOverlay.tsx             # Hand video compositing
│   │   │   └── PaperBackground.tsx         # Off-white paper texture background
│   │   └── utils/
│   │       ├── svgTextPath.ts              # opentype.js: font → SVG path conversion
│   │       └── noiseStroke.ts              # Perlin noise stroke pressure simulation
│   ├── public/
│   │   ├── textures/                       # paper-texture.png (off-white, subtle grain)
│   │   ├── hand/                           # hand.webm or PNG sequence (chroma-keyed)
│   │   └── fonts/                          # Caveat.ttf or PermanentMarker.ttf
│   ├── scripts/
│   │   ├── render.ts                       # Single render: CLI → MP4 + GIF
│   │   └── batchRender.ts                  # Batch render from JSON input file
│   ├── remotion.config.ts
│   └── package.json
├── batch-input.json                        # Sample batch input (3–5 pairs)
├── output/                                 # Rendered videos go here (gitignored)
└── CLAUDE.md
```

---

## Tech Stack

| Layer | Tool | Notes |
|-------|------|-------|
| Composition | Remotion 4.x + React + TypeScript | |
| Stroke animation | SVG `stroke-dashoffset` + SVG filters | `feTurbulence` + `feDisplacementMap` for pressure |
| Text-to-path | `opentype.js` | Converts font glyphs to SVG `<path>` outlines |
| Hand compositing | Remotion `<OffthreadVideo>` | Alpha-matted `.webm` or PNG sequence |
| Render engine | `@remotion/renderer` `renderMedia()` | Headless Chromium |
| Concurrency | `p-queue` | Max 2 concurrent renders |
| Stitching | FFmpeg concat demuxer | Static + dynamic beats joined post-render |
| GIF encoding | FFmpeg `palettegen` + `paletteuse` | Temporal dithering, ≤500KB target |
| MP4 compression | FFmpeg `libx264` | CRF 28–32, scale to 720×1280 |
| Noise | `simplex-noise` npm package | Perlin-style noise for stroke modulation |

---

## Core Implementation Rules

### Stroke Animation
- **Never** use plain linear `stroke-dashoffset` interpolation alone — always layer noise on top
- Stroke width must vary along the path using `feTurbulence` SVG filter or per-frame JS modulation
- Stroke color: `#1a1a2e` (dark charcoal-navy), never pure `#000000`
- Opacity: 0.88–0.95 range, slight variation per stroke segment
- Ink bleed: apply `feGaussianBlur` or a raster PNG overlay at stroke edges

### Text Rendering
- **Zero** system font rendering in the final output — all text becomes SVG paths via `opentype.js`
- `svgTextPath.ts` converts input string → array of `<path>` `d` attributes at build/render time
- Each glyph path gets its own `stroke-dashoffset` animation with a slight stagger delay
- Stroke order: left-to-right glyph order, randomizable per render for variation

### Hand Overlay
- Source: either a chroma-keyed `.webm` clip or a PNG sequence in `/public/hand/`
- Composite via Remotion `<OffthreadVideo>` with `style={{ mixBlendMode: 'multiply' }}`
- Apply subtle per-frame transform jitter: `translateX(noise(frame) * 1.5)` to avoid static float
- Hand must enter from off-frame, move directionally with the text being written, exit or hold

### Background
- `PaperBackground.tsx`: renders `/public/textures/paper-texture.png` as a full-bleed layer
- Add a soft vignette via a radial-gradient `<div>` overlay at 8–12% opacity
- Background is never pure white — if texture asset is missing, fallback to `#f5f0e8`

### Beat Timing (at 30fps)
| Beat | Frames | Duration | Type |
|------|--------|----------|------|
| Beat 1 — Static Opener | 0–44 | ~1.5 sec | Static |
| Beat 2 — FIELD_1 Reveal | 45–150 | ~3.5 sec | Dynamic |
| Beat 3 — FIELD_2 Reveal | 151–255 | ~3.5 sec | Dynamic |
| Beat 4 — Static Closer | 256–300 | ~1.5 sec | Static |
| **Total** | **300** | **~10 sec** | |

### First-Frame Legibility
- At frame 0, both `FIELD_1` and `FIELD_2` must be visible as fully-drawn static text
- Use `useCurrentFrame()` — if `frame === 0`, render strokes at 100% dashoffset completion
- This is a hard requirement — thumbnail preview must be legible

---

## Render Pipeline

### Single Render (`scripts/render.ts`)

```
CLI args (FIELD_1, FIELD_2)
  → svgTextPath converts fields to SVG paths
  → renderMedia() renders dynamic composition to temp MP4
  → FFmpeg concat: [static-opener.mp4] + [dynamic.mp4] + [static-closer.mp4] → final.mp4
  → FFmpeg palettegen/paletteuse: final.mp4 → output.gif
  → Log render time + file sizes
```

### Batch Render (`scripts/batchRender.ts`)

```
Read batch-input.json (array of {FIELD_1, FIELD_2})
  → p-queue with concurrency: 2
  → For each item: run single render pipeline
  → Output to /output/{index}-{timestamp}/
  → Log total batch time + per-video stats
```

### FFmpeg Commands

**Concat stitch:**
```bash
ffmpeg -f concat -safe 0 -i concat-list.txt -c copy output-raw.mp4
```

**MP4 compression:**
```bash
ffmpeg -i output-raw.mp4 -vcodec libx264 -crf 30 -vf scale=720:1280 -pix_fmt yuv420p final.mp4
```

**GIF — palette generation:**
```bash
ffmpeg -i final.mp4 -vf "fps=12,scale=480:-1:flags=lanczos,palettegen=stats_mode=diff" palette.png
```

**GIF — encode with dithering:**
```bash
ffmpeg -i final.mp4 -i palette.png -lavfi "fps=12,scale=480:-1:flags=lanczos[x];[x][1:v]paletteuse=dither=sierra2_4a" output.gif
```

Adjust `fps` and `scale` to hit ≤500KB. Document the final values used in README.

---

## Input Props Schema

```typescript
type InputProps = {
  FIELD_1: string;  // e.g. "Hey Sarah,"
  FIELD_2: string;  // e.g. "your Q3 report is ready."
}
```

Pass via `renderMedia()` `inputProps` argument. Validate both fields are non-empty strings before rendering.

---

## Concurrency & Performance

- `p-queue` concurrency: **2** (never exceed — Mac Chromium throttles hard above this)
- Log `Date.now()` delta per render job
- Log peak memory if possible via `process.memoryUsage()`
- Do not pre-warm Chromium across jobs — each `renderMedia()` call is isolated

---

## Environment

- Node.js: 18.x or 20.x LTS
- FFmpeg: must be on PATH (`ffmpeg -version` to verify)
- Chrome/Chromium: managed by `@remotion/renderer` — do not install separately
- OS: macOS (primary target), should work on Linux for CI

---

## Coding Conventions

- **TypeScript strict mode** — no `any`, no `@ts-ignore`
- **Functional React components only** — no class components
- All animation values derived from `useCurrentFrame()` and `useVideoConfig()` — no hardcoded frame numbers in components (use the timing constants defined in `WhiteboardComposition.tsx`)
- Export timing constants from a single `constants.ts` file so beat boundaries are one source of truth
- All SVG path conversion happens **outside** the React render cycle — precompute in `inputProps` preprocessing or a `useMemo` with stable deps
- No `console.log` in component files — logging only in `scripts/`

---

## File Naming

- Rendered outputs: `output/{index}-field1_slug-{timestamp}/`
  - `final.mp4`
  - `output.gif`
  - `render-log.json` (timing, file sizes, input values)
- Concat list: `output/temp/concat-{timestamp}.txt` — cleaned up after stitch

---

## Known Constraints

- Hand overlay asset must be provided manually in `/public/hand/` — not auto-generated
- `opentype.js` path conversion is synchronous and fast but must run in Node context (not browser), so do it in the render script before passing `inputProps`
- Static beats (Beat 1 + Beat 4) must be pre-rendered once and committed to `/public/static/` — the render script checks for their existence and skips re-render if present
- GIF size is sensitive to source clip length — Beat 2 only (FIELD_1 reveal) is the recommended source window for the looping GIF

---

## Quality Checklist

Before calling the demo done, verify:

- [ ] Stroke draw-on has visible pressure variation — not a uniform line
- [ ] Paper texture is visible in the background
- [ ] Hand overlay does not look like it's floating — jitter applied
- [ ] Frame 0 shows both fields fully drawn (thumbnail legibility)
- [ ] GIF loops without a visible seam
- [ ] MP4 ≤3MB at 720×1280
- [ ] GIF ≤500KB
- [ ] Batch of 3 renders completes without error
- [ ] Render time per video logged in README
- [ ] No TypeScript errors (`tsc --noEmit`)

---

## What NOT to Build (Out of Scope)

- No audio or sound design
- No UI or dashboard
- No cloud rendering or remote execution
- No automated delivery or file naming beyond the output folder structure
- No multiple aesthetic variants — whiteboard only
- No error recovery or retry logic in batch render (fail fast is fine for demo)
