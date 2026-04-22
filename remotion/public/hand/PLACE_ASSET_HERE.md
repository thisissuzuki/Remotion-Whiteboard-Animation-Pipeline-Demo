Place `hand.webm` here — chroma-keyed (green screen removed) hand writing footage.

Requirements:
- Alpha-channel WebM (VP8/VP9 with transparency)
- ~5–7 seconds, loopable
- Hand should move left-to-right as if writing
- Recommended blend mode: multiply (set in HandOverlay.tsx)

Alternatively: place a PNG sequence as `frame-0001.png`, `frame-0002.png`, etc. and update HandOverlay.tsx to use <Img> sequence mode.
