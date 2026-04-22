import React from "react";
import { staticFile } from "remotion";

export const PaperBackground: React.FC = () => {
  const textureUrl = staticFile("textures/paper-texture.png");

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        backgroundColor: "#f5f0e8",
        overflow: "hidden",
      }}
    >
      {/* Paper texture overlay */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage: `url(${textureUrl})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
          mixBlendMode: "multiply",
          opacity: 0.6,
        }}
      />

      {/* Subtle warm tint */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundColor: "#f8f3ea",
          opacity: 0.3,
        }}
      />

      {/* Vignette — radial gradient darkening edges */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse at center, transparent 55%, rgba(60,40,10,0.10) 100%)",
          pointerEvents: "none",
        }}
      />
    </div>
  );
};
