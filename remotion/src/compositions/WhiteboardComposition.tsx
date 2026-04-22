import React, { useMemo } from "react";
import { AbsoluteFill, useCurrentFrame, interpolate } from "remotion";
import { PaperBackground } from "../components/PaperBackground";
import { StrokeText } from "../components/StrokeText";
import { HandOverlay } from "../components/HandOverlay";
import { GlyphPath } from "../utils/svgTextPath";
import {
  BEAT1_START,
  BEAT1_END,
  BEAT2_START,
  BEAT2_END,
  BEAT3_START,
  BEAT3_END,
  BEAT4_START,
  BEAT4_END,
  BEAT2_FRAMES,
  BEAT3_FRAMES,
  WIDTH,
  HEIGHT,
} from "../constants";

export interface WhiteboardCompositionProps extends Record<string, unknown> {
  FIELD_1: string;
  FIELD_2: string;
  /** Pre-computed SVG glyph paths for FIELD_1 (from svgTextPath.ts, passed via inputProps) */
  field1Paths: GlyphPath[];
  /** Pre-computed SVG glyph paths for FIELD_2 */
  field2Paths: GlyphPath[];
}

// Layout constants — text block positions in the 720×1280 canvas
const FIELD1_Y = 480; // baseline Y for FIELD_1
const FIELD2_Y = 680; // baseline Y for FIELD_2
const TEXT_X = 60;   // left margin
const TEXT_AREA_WIDTH = WIDTH - TEXT_X * 2;
const TEXT_AREA_HEIGHT = 160;

export const WhiteboardComposition: React.FC<WhiteboardCompositionProps> = ({
  FIELD_1,
  FIELD_2,
  field1Paths,
  field2Paths,
}) => {
  const frame = useCurrentFrame();

  // ── Beat 1: fade in background ───────────────────────────────────────────
  const beat1Progress = interpolate(
    frame,
    [BEAT1_START, BEAT1_END],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  // ── Beat 2: FIELD_1 draw-on ───────────────────────────────────────────────
  const beat2Frame = Math.max(frame - BEAT2_START, 0);
  const beat2Progress = interpolate(
    frame,
    [BEAT2_START, BEAT2_END],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );
  const inBeat2 = frame >= BEAT2_START && frame <= BEAT2_END;

  // ── Beat 3: FIELD_2 draw-on ───────────────────────────────────────────────
  const beat3Frame = Math.max(frame - BEAT3_START, 0);
  const beat3Progress = interpolate(
    frame,
    [BEAT3_START, BEAT3_END],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );
  const inBeat3 = frame >= BEAT3_START && frame <= BEAT3_END;

  // ── Beat 4: hold + idle ───────────────────────────────────────────────────
  const beat4Shimmer = 0.02 + Math.sin(frame * 0.25) * 0.015;

  // ── First-frame legibility ────────────────────────────────────────────────
  // At frame 0: both fields fully visible as static text
  const field1BeatFrame = frame === 0 ? BEAT2_FRAMES - 1 : beat2Frame;
  const field2BeatFrame = frame === 0 ? BEAT3_FRAMES - 1 : beat3Frame;
  const showField1 = frame === 0 || frame >= BEAT2_START;
  const showField2 = frame === 0 || frame >= BEAT3_START;

  // Estimate textWidth from glyph advances (used to track hand position)
  const field1Width = useMemo(
    () => field1Paths.reduce((sum, g) => sum + g.advance, 0),
    [field1Paths]
  );
  const field2Width = useMemo(
    () => field2Paths.reduce((sum, g) => sum + g.advance, 0),
    [field2Paths]
  );

  return (
    <AbsoluteFill style={{ backgroundColor: "#f5f0e8" }}>
      {/* Layer 0 — paper background (always visible) */}
      <div style={{ opacity: frame === 0 ? 1 : beat1Progress }}>
        <PaperBackground />
      </div>

      {/* Layer 1 — FIELD_1 stroke text */}
      {showField1 && field1Paths.length > 0 && (
        <StrokeText
          glyphs={field1Paths}
          beatFrame={field1BeatFrame}
          beatFrames={BEAT2_FRAMES}
          svgX={TEXT_X}
          svgY={FIELD1_Y - TEXT_AREA_HEIGHT}
          svgWidth={TEXT_AREA_WIDTH}
          svgHeight={TEXT_AREA_HEIGHT}
          filterId="field1"
        />
      )}

      {/* Fallback plain text for FIELD_1 when no paths provided (Studio preview) */}
      {showField1 && field1Paths.length === 0 && (
        <div
          style={{
            position: "absolute",
            left: TEXT_X,
            top: FIELD1_Y - 80,
            fontSize: 72,
            fontFamily: "serif",
            color: "#1a1a2e",
            opacity: 0.9,
          }}
        >
          {FIELD_1}
        </div>
      )}

      {/* Layer 2 — FIELD_2 stroke text */}
      {showField2 && field2Paths.length > 0 && (
        <StrokeText
          glyphs={field2Paths}
          beatFrame={field2BeatFrame}
          beatFrames={BEAT3_FRAMES}
          svgX={TEXT_X}
          svgY={FIELD2_Y - TEXT_AREA_HEIGHT}
          svgWidth={TEXT_AREA_WIDTH}
          svgHeight={TEXT_AREA_HEIGHT}
          filterId="field2"
        />
      )}

      {showField2 && field2Paths.length === 0 && (
        <div
          style={{
            position: "absolute",
            left: TEXT_X,
            top: FIELD2_Y - 80,
            fontSize: 60,
            fontFamily: "serif",
            color: "#1a1a2e",
            opacity: 0.9,
          }}
        >
          {FIELD_2}
        </div>
      )}

      {/* Layer 3 — Hand overlay during Beat 2 */}
      {inBeat2 && field1Paths.length > 0 && (
        <HandOverlay
          field={1}
          beatProgress={beat2Progress}
          textWidth={field1Width}
          textX={TEXT_X}
          textY={FIELD1_Y}
        />
      )}

      {/* Layer 4 — Hand overlay during Beat 3 */}
      {inBeat3 && field2Paths.length > 0 && (
        <HandOverlay
          field={2}
          beatProgress={beat3Progress}
          textWidth={field2Width}
          textX={TEXT_X}
          textY={FIELD2_Y}
        />
      )}

      {/* Layer 5 — Beat 4 idle shimmer */}
      {frame >= BEAT4_START && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundColor: `rgba(245,240,232,${beat4Shimmer})`,
            pointerEvents: "none",
          }}
        />
      )}
    </AbsoluteFill>
  );
};
