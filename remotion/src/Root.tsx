import React from "react";
import { Composition } from "remotion";
import type { AnyZodObject } from "zod";
import {
  WhiteboardComposition,
  WhiteboardCompositionProps,
} from "./compositions/WhiteboardComposition";
import { StaticOpener } from "./compositions/StaticOpener";
import { StaticCloser } from "./compositions/StaticCloser";
import {
  COMPOSITION_ID,
  STATIC_OPENER_ID,
  STATIC_CLOSER_ID,
  WIDTH,
  HEIGHT,
  FPS,
  DURATION_FRAMES,
  BEAT1_END,
  BEAT1_START,
  BEAT4_END,
  BEAT4_START,
} from "./constants";

export const Root: React.FC = () => {
  return (
    <>
      <Composition<AnyZodObject, WhiteboardCompositionProps>
        id={COMPOSITION_ID}
        component={WhiteboardComposition}
        durationInFrames={DURATION_FRAMES}
        fps={FPS}
        width={WIDTH}
        height={HEIGHT}
        defaultProps={{
          FIELD_1: "Hey Sarah,",
          FIELD_2: "your proposal is ready to review.",
          field1Paths: [],
          field2Paths: [],
        }}
      />
      <Composition
        id={STATIC_OPENER_ID}
        component={StaticOpener}
        durationInFrames={BEAT1_END - BEAT1_START + 1}
        fps={FPS}
        width={WIDTH}
        height={HEIGHT}
        defaultProps={{}}
      />
      <Composition
        id={STATIC_CLOSER_ID}
        component={StaticCloser}
        durationInFrames={BEAT4_END - BEAT4_START + 1}
        fps={FPS}
        width={WIDTH}
        height={HEIGHT}
        defaultProps={{}}
      />
    </>
  );
};
