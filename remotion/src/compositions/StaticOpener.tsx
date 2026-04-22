import React from "react";
import { useCurrentFrame, interpolate, AbsoluteFill } from "remotion";
import { PaperBackground } from "../components/PaperBackground";

export const StaticOpener: React.FC = () => {
  const frame = useCurrentFrame();

  // Whiteboard background fades in over ~1 second (30 frames)
  const backgroundOpacity = interpolate(frame, [0, 30], [0, 1], {
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ opacity: backgroundOpacity }}>
      <PaperBackground />

      {/* Subtle "paper settling" grain pulse — very low amplitude */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `rgba(245,240,232,${0.04 + Math.sin(frame * 0.3) * 0.02})`,
          pointerEvents: "none",
        }}
      />
    </AbsoluteFill>
  );
};
