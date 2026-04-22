import React from "react";
import { useCurrentFrame, AbsoluteFill, interpolate } from "remotion";
import { PaperBackground } from "../components/PaperBackground";

export const StaticCloser: React.FC = () => {
  const frame = useCurrentFrame();

  // Marker cap bounce: a small downward "press" at frame 8–14
  const bounceOffset = interpolate(
    frame,
    [8, 11, 14],
    [0, 8, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  // Marker icon — simple SVG marker shape
  const markerX = 580;
  const markerY = 200 + bounceOffset;

  // Idle paper texture shimmer
  const shimmer = 0.02 + Math.sin(frame * 0.25) * 0.015;

  return (
    <AbsoluteFill>
      <PaperBackground />

      {/* Idle shimmer overlay */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundColor: `rgba(245,240,232,${shimmer})`,
          pointerEvents: "none",
        }}
      />

      {/* Marker cap bounce indicator */}
      <svg
        style={{ position: "absolute", top: 0, left: 0 }}
        width={720}
        height={1280}
      >
        <g transform={`translate(${markerX}, ${markerY})`}>
          {/* Marker body */}
          <rect
            x={-12}
            y={0}
            width={24}
            height={80}
            rx={4}
            fill="#2c2c54"
            opacity={0.85}
          />
          {/* Marker tip */}
          <polygon points="-6,80 6,80 0,100" fill="#1a1a2e" opacity={0.9} />
          {/* Cap */}
          <rect
            x={-13}
            y={-28}
            width={26}
            height={32}
            rx={5}
            fill="#3d3d6b"
            opacity={0.9}
          />
          {/* Shine */}
          <rect
            x={-5}
            y={-22}
            width={4}
            height={14}
            rx={2}
            fill="white"
            opacity={0.25}
          />
        </g>
      </svg>
    </AbsoluteFill>
  );
};
