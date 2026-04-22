export const FPS = 30;
export const DURATION_FRAMES = 300;
export const WIDTH = 720;
export const HEIGHT = 1280;

// Beat boundaries (frame numbers, inclusive)
export const BEAT1_START = 0;
export const BEAT1_END = 44;

export const BEAT2_START = 45;
export const BEAT2_END = 150;

export const BEAT3_START = 151;
export const BEAT3_END = 255;

export const BEAT4_START = 256;
export const BEAT4_END = 299;

// Derived beat durations
export const BEAT2_FRAMES = BEAT2_END - BEAT2_START + 1; // 106
export const BEAT3_FRAMES = BEAT3_END - BEAT3_START + 1; // 105

// Stroke appearance
export const STROKE_COLOR = "#1a1a2e";
export const STROKE_WIDTH_BASE = 5;
export const STROKE_OPACITY_MIN = 0.88;
export const STROKE_OPACITY_MAX = 0.95;

// Composition ID registered in root
export const COMPOSITION_ID = "WhiteboardComposition";
export const STATIC_OPENER_ID = "StaticOpener";
export const STATIC_CLOSER_ID = "StaticCloser";
