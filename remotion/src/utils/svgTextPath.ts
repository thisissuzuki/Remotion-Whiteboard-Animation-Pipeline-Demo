import * as opentype from "opentype.js";
import * as fs from "fs";
import * as path from "path";

export interface GlyphPath {
  d: string;
  advance: number;
  index: number;
  char: string;
}

export interface TextPathResult {
  glyphs: GlyphPath[];
  totalWidth: number;
  boundingBox: { x: number; y: number; width: number; height: number };
}

let cachedFont: opentype.Font | null = null;

function loadFont(fontPath: string): opentype.Font {
  if (cachedFont) return cachedFont;
  const buffer = fs.readFileSync(fontPath);
  cachedFont = opentype.parse(buffer.buffer as ArrayBuffer);
  return cachedFont;
}

/**
 * Converts a text string to an array of SVG path data strings using opentype.js.
 * Must be called in Node context (render script), not in browser/React.
 */
export function textToSvgPaths(
  text: string,
  fontFilePath: string,
  fontSize: number,
  x = 0,
  y = 0
): TextPathResult {
  const font = loadFont(fontFilePath);

  const glyphs: GlyphPath[] = [];
  let cursorX = x;
  const scale = (1 / font.unitsPerEm) * fontSize;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const glyph = font.charToGlyph(char);
    const glyphPath = glyph.getPath(cursorX, y, fontSize);
    const d = glyphPath.toPathData(4);
    const advance = (glyph.advanceWidth ?? 0) * scale;

    if (d.trim().length > 0) {
      glyphs.push({ d, advance, index: i, char });
    }

    cursorX += advance;

    // Kern between consecutive glyphs
    if (i < text.length - 1) {
      const nextGlyph = font.charToGlyph(text[i + 1]);
      const kernValue = font.getKerningValue(glyph, nextGlyph);
      cursorX += kernValue * scale;
    }
  }

  const totalWidth = cursorX - x;
  const bb = font.getPath(text, x, y, fontSize).getBoundingBox();

  return {
    glyphs,
    totalWidth,
    boundingBox: {
      x: bb.x1,
      y: bb.y1,
      width: bb.x2 - bb.x1,
      height: bb.y2 - bb.y1,
    },
  };
}

/**
 * Returns the default font path inside the public/fonts directory.
 */
export function getDefaultFontPath(publicDir: string): string {
  const candidates = [
    "Caveat-Regular.ttf",
    "PermanentMarker-Regular.ttf",
    "Caveat.ttf",
    "PermanentMarker.ttf",
  ];
  for (const name of candidates) {
    const p = path.join(publicDir, "fonts", name);
    if (fs.existsSync(p)) return p;
  }
  throw new Error(
    `No font file found in ${path.join(publicDir, "fonts")}. ` +
      `Place Caveat-Regular.ttf or PermanentMarker-Regular.ttf there.`
  );
}
