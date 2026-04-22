import React, { useMemo } from "react";
import { useCurrentFrame, interpolate } from "remotion";
import { GlyphPath } from "../utils/svgTextPath";
import { strokePressure, inkOpacity } from "../utils/noiseStroke";
import { STROKE_COLOR, STROKE_WIDTH_BASE } from "../constants";

interface StrokeTextProps {
  glyphs: GlyphPath[];
  /** Frame within the beat (0 = beat start, beatFrames-1 = beat end) */
  beatFrame: number;
  beatFrames: number;
  /** SVG viewBox origin so glyphs sit inside composition */
  svgX: number;
  svgY: number;
  svgWidth: number;
  svgHeight: number;
  /** Unique ID prefix for SVG filter elements */
  filterId: string;
}

export const StrokeText: React.FC<StrokeTextProps> = ({
  glyphs,
  beatFrame,
  beatFrames,
  svgX,
  svgY,
  svgWidth,
  svgHeight,
  filterId,
}) => {
  const frame = useCurrentFrame();

  // Stagger: each glyph draws in over its own sub-window of the beat
  const glyphWindows = useMemo(() => {
    return glyphs.map((_, i) => {
      const staggerOffset = (i / Math.max(glyphs.length - 1, 1)) * 0.6;
      const start = staggerOffset;
      const end = start + 0.4;
      return { start, end: Math.min(end, 1) };
    });
  }, [glyphs]);

  // Normalised beat progress [0,1]
  const beatProgress = Math.min(beatFrame / Math.max(beatFrames - 1, 1), 1);

  return (
    <svg
      style={{ position: "absolute", top: 0, left: 0, overflow: "visible" }}
      width={svgWidth}
      height={svgHeight}
      viewBox={`${svgX} ${svgY} ${svgWidth} ${svgHeight}`}
    >
      <defs>
        {/* Turbulence filter for ink wobble / pressure variation */}
        <filter id={`${filterId}-wobble`} x="-5%" y="-20%" width="110%" height="140%">
          <feTurbulence
            type="turbulence"
            baseFrequency="0.04 0.06"
            numOctaves="3"
            seed={frame % 60}
            result="turbulence"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="turbulence"
            scale="2.5"
            xChannelSelector="R"
            yChannelSelector="G"
            result="displaced"
          />
          {/* Ink bleed: slight blur at stroke edges */}
          <feGaussianBlur in="displaced" stdDeviation="0.4" result="blurred" />
          <feComposite in="blurred" in2="SourceGraphic" operator="over" />
        </filter>
      </defs>

      {glyphs.map((glyph, i) => {
        const window = glyphWindows[i];
        // Per-glyph progress within [0,1]
        const glyphProgress =
          beatProgress <= window.start
            ? 0
            : beatProgress >= window.end
              ? 1
              : (beatProgress - window.start) / (window.end - window.start);

        // Ease in-out for smoother draw-on
        const eased = interpolate(glyphProgress, [0, 1], [0, 1], {
          easing: (t) => t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t,
        });

        // dashoffset: 1 = hidden, 0 = fully drawn
        // We don't know path length at JS time, so we use a large number
        // and let CSS/SVG handle it via stroke-dasharray + stroke-dashoffset trick.
        // Instead: use clipPath progress via opacity + a mask approach.
        // Practical approach: animate strokeDashoffset from pathLength → 0.
        // We set pathLength="1" on each path so dasharray/offset can be [0,1].
        const dashOffset = 1 - eased;

        const pressure = strokePressure(frame, i * 17);
        const opacity = inkOpacity(frame, i);
        const strokeWidth = STROKE_WIDTH_BASE * pressure;

        return (
          <path
            key={i}
            d={glyph.d}
            fill="none"
            stroke={STROKE_COLOR}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity={opacity}
            pathLength={1}
            strokeDasharray={1}
            strokeDashoffset={dashOffset}
            filter={`url(#${filterId}-wobble)`}
          />
        );
      })}
    </svg>
  );
};
