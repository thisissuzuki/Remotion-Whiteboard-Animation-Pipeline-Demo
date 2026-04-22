import { createNoise2D } from "simplex-noise";

const noise2D = createNoise2D();

/**
 * Returns a noise value in [-1, 1] for a given (x, y) coordinate.
 * Uses a consistent seed so the same frame always produces the same value.
 */
export function noise(x: number, y: number): number {
  return noise2D(x * 0.05, y * 0.05);
}

/**
 * Returns a stroke-width multiplier (0.7–1.3) that simulates marker pressure.
 * @param frame  current frame number (time axis)
 * @param offset per-glyph or per-segment offset to de-correlate strokes
 */
export function strokePressure(frame: number, offset = 0): number {
  const n = noise(frame + offset, offset * 7.3);
  // Map [-1,1] → [0.7, 1.3]
  return 0.7 + ((n + 1) / 2) * 0.6;
}

/**
 * Returns a sub-pixel jitter value (± maxPx) for simulating hand shake.
 */
export function handJitter(frame: number, axis: "x" | "y"): number {
  const axisOffset = axis === "x" ? 0 : 100;
  return noise(frame + axisOffset, axisOffset) * 1.5;
}

/**
 * Returns an opacity value in [0.88, 0.95] to vary ink density.
 */
export function inkOpacity(frame: number, glyphIndex: number): number {
  const n = noise(frame * 0.3, glyphIndex * 13.7);
  return 0.88 + ((n + 1) / 2) * 0.07;
}
