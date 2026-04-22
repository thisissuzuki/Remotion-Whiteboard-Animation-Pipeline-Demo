import React from "react";
import { useCurrentFrame, staticFile, OffthreadVideo } from "remotion";
import { handJitter } from "../utils/noiseStroke";

interface HandOverlayProps {
  /** Which text field the hand is writing (affects horizontal travel direction) */
  field: 1 | 2;
  /** Normalised beat progress [0, 1] */
  beatProgress: number;
  /** Total width of the text being written (px in composition space) */
  textWidth: number;
  /** Left edge of the text block (px) */
  textX: number;
  /** Vertical centre of the text block (px) */
  textY: number;
}

const HAND_VIDEO = "hand/hand.webm";

export const HandOverlay: React.FC<HandOverlayProps> = ({
  field,
  beatProgress,
  textWidth,
  textX,
  textY,
}) => {
  const frame = useCurrentFrame();

  // Hand enters from left, tracks writing progress, exits right
  const enterProgress = Math.min(beatProgress * 3, 1); // enters fast
  const exitProgress = Math.max((beatProgress - 0.85) * 6.67, 0); // exits last 15%

  const handX =
    textX +
    beatProgress * (textWidth + 80) - // travel across text
    100 + // hand width offset so tip aligns with stroke
    handJitter(frame, "x") +
    (1 - enterProgress) * -150 + // enter from left
    exitProgress * 200; // exit to right

  const handY =
    textY -
    60 + // sit above baseline
    handJitter(frame, "y");

  // Opacity: fade in quickly, hold, fade out
  const opacity =
    enterProgress < 1
      ? enterProgress
      : exitProgress > 0
        ? 1 - exitProgress
        : 1;

  const handStyle: React.CSSProperties = {
    position: "absolute",
    left: handX,
    top: handY,
    width: 220,
    height: 220,
    mixBlendMode: "multiply",
    opacity,
    transform: `rotate(${field === 1 ? -8 : -6}deg)`,
    pointerEvents: "none",
  };

  // Try video first, fall back to static image placeholder
  return (
    <div style={handStyle}>
      <OffthreadVideo
        src={staticFile(HAND_VIDEO)}
        style={{ width: "100%", height: "100%", objectFit: "contain" }}
        muted
      />
    </div>
  );
};
