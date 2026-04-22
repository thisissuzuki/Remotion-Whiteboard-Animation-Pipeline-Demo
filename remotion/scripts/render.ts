import path from "path";
import fs from "fs";
import { execSync, exec } from "child_process";
import { promisify } from "util";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { textToSvgPaths, getDefaultFontPath } from "../src/utils/svgTextPath";
import {
  COMPOSITION_ID,
  STATIC_OPENER_ID,
  STATIC_CLOSER_ID,
  FPS,
  WIDTH,
  HEIGHT,
  BEAT1_START,
  BEAT1_END,
  BEAT2_START,
  BEAT2_END,
  BEAT3_START,
  BEAT3_END,
  BEAT4_START,
  BEAT4_END,
} from "../src/constants";

const execAsync = promisify(exec);

// ── Paths ─────────────────────────────────────────────────────────────────────
const ROOT_DIR = path.resolve(__dirname, "..");
const PUBLIC_DIR = path.join(ROOT_DIR, "public");
const STATIC_DIR = path.join(PUBLIC_DIR, "static");
const OUTPUT_BASE = path.resolve(ROOT_DIR, "..", "output");
const ENTRY_POINT = path.join(ROOT_DIR, "src", "index.ts");

// ── Types ─────────────────────────────────────────────────────────────────────
export interface RenderInput {
  FIELD_1: string;
  FIELD_2: string;
}

export interface RenderResult {
  outputDir: string;
  mp4Path: string;
  gifPath: string;
  renderMs: number;
  mp4SizeKb: number;
  gifSizeKb: number;
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30);
}

function fileSizeKb(filePath: string): number {
  return Math.round(fs.statSync(filePath).size / 1024);
}

function ensureDir(dir: string): void {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function ffmpeg(args: string): void {
  execSync(`ffmpeg -y ${args}`, { stdio: "pipe" });
}

// ── Static beat pre-render ────────────────────────────────────────────────────
async function ensureStaticBeats(): Promise<{
  openerMp4: string;
  closerMp4: string;
}> {
  ensureDir(STATIC_DIR);
  const openerMp4 = path.join(STATIC_DIR, "opener.mp4");
  const closerMp4 = path.join(STATIC_DIR, "closer.mp4");

  if (!fs.existsSync(openerMp4)) {
    console.log("[render] Pre-rendering static opener (Beat 1)...");
    const comp = await selectComposition({
      serveUrl: ENTRY_POINT,
      id: STATIC_OPENER_ID,
    });
    await renderMedia({
      composition: comp,
      serveUrl: ENTRY_POINT,
      codec: "h264",
      outputLocation: openerMp4,
      inputProps: {},
    });
    console.log(`[render] Opener saved → ${openerMp4}`);
  }

  if (!fs.existsSync(closerMp4)) {
    console.log("[render] Pre-rendering static closer (Beat 4)...");
    const comp = await selectComposition({
      serveUrl: ENTRY_POINT,
      id: STATIC_CLOSER_ID,
    });
    await renderMedia({
      composition: comp,
      serveUrl: ENTRY_POINT,
      codec: "h264",
      outputLocation: closerMp4,
      inputProps: {},
    });
    console.log(`[render] Closer saved → ${closerMp4}`);
  }

  return { openerMp4, closerMp4 };
}

// ── Main single-render pipeline ───────────────────────────────────────────────
export async function renderVideo(
  input: RenderInput,
  outputDir: string,
  jobIndex = 0
): Promise<RenderResult> {
  const { FIELD_1, FIELD_2 } = input;

  if (!FIELD_1.trim() || !FIELD_2.trim()) {
    throw new Error("FIELD_1 and FIELD_2 must be non-empty strings.");
  }

  console.log(`\n[render #${jobIndex}] Starting: "${FIELD_1}" / "${FIELD_2}"`);
  const t0 = Date.now();

  ensureDir(outputDir);
  const tempDir = path.join(OUTPUT_BASE, "temp");
  ensureDir(tempDir);

  // 1. Convert text → SVG paths (must happen in Node, not browser)
  const fontPath = getDefaultFontPath(PUBLIC_DIR);
  const fontSize = 72;
  const field1Result = textToSvgPaths(FIELD_1, fontPath, fontSize, 60, 480);
  const field2Result = textToSvgPaths(FIELD_2, fontPath, 58, 60, 680);

  // 2. Ensure static beats exist
  const { openerMp4, closerMp4 } = await ensureStaticBeats();

  // 3. Render dynamic beats (Beat 2 + Beat 3) as a single composition
  const dynamicMp4 = path.join(tempDir, `dynamic-${Date.now()}.mp4`);
  console.log(`[render #${jobIndex}] Rendering dynamic composition...`);

  const comp = await selectComposition({
    serveUrl: ENTRY_POINT,
    id: COMPOSITION_ID,
    inputProps: {
      FIELD_1,
      FIELD_2,
      field1Paths: field1Result.glyphs,
      field2Paths: field2Result.glyphs,
    },
  });

  await renderMedia({
    composition: comp,
    serveUrl: ENTRY_POINT,
    codec: "h264",
    outputLocation: dynamicMp4,
    inputProps: {
      FIELD_1,
      FIELD_2,
      field1Paths: field1Result.glyphs,
      field2Paths: field2Result.glyphs,
    },
    concurrency: 1,
  });

  // 4. FFmpeg concat: opener + dynamic + closer → raw MP4
  const concatList = path.join(tempDir, `concat-${Date.now()}.txt`);
  const rawMp4 = path.join(tempDir, `raw-${Date.now()}.mp4`);

  fs.writeFileSync(
    concatList,
    [
      `file '${openerMp4.replace(/\\/g, "/")}'`,
      `file '${dynamicMp4.replace(/\\/g, "/")}'`,
      `file '${closerMp4.replace(/\\/g, "/")}'`,
    ].join("\n")
  );

  console.log(`[render #${jobIndex}] Stitching beats with FFmpeg...`);
  ffmpeg(`-f concat -safe 0 -i "${concatList}" -c copy "${rawMp4}"`);

  // 5. Compress to final MP4 (CRF 30, 720×1280)
  const finalMp4 = path.join(outputDir, "final.mp4");
  console.log(`[render #${jobIndex}] Compressing to final MP4...`);
  ffmpeg(
    `-i "${rawMp4}" -vcodec libx264 -crf 30 -vf "scale=720:1280" -pix_fmt yuv420p "${finalMp4}"`
  );

  // 6. GIF export — Beat 2 window only for tight loop
  const gifWindow = Math.round((BEAT2_END - BEAT2_START) / FPS);
  const beat2StartSec = BEAT2_START / FPS;
  const palettePng = path.join(tempDir, `palette-${Date.now()}.png`);
  const gifPath = path.join(outputDir, "output.gif");

  console.log(`[render #${jobIndex}] Generating GIF palette...`);
  ffmpeg(
    `-ss ${beat2StartSec} -t ${gifWindow} -i "${finalMp4}" ` +
      `-vf "fps=12,scale=480:-1:flags=lanczos,palettegen=stats_mode=diff" "${palettePng}"`
  );

  console.log(`[render #${jobIndex}] Encoding GIF...`);
  ffmpeg(
    `-ss ${beat2StartSec} -t ${gifWindow} -i "${finalMp4}" -i "${palettePng}" ` +
      `-lavfi "fps=12,scale=480:-1:flags=lanczos[x];[x][1:v]paletteuse=dither=sierra2_4a" "${gifPath}"`
  );

  // 7. Cleanup temp files
  [concatList, rawMp4, dynamicMp4, palettePng].forEach((f) => {
    try {
      fs.unlinkSync(f);
    } catch {}
  });

  const renderMs = Date.now() - t0;
  const mp4SizeKb = fileSizeKb(finalMp4);
  const gifSizeKb = fileSizeKb(gifPath);

  // 8. Write render log
  const log = {
    input,
    renderMs,
    mp4SizeKb,
    gifSizeKb,
    timestamp: new Date().toISOString(),
    peakMemoryMb: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
  };
  fs.writeFileSync(path.join(outputDir, "render-log.json"), JSON.stringify(log, null, 2));

  console.log(
    `[render #${jobIndex}] Done in ${(renderMs / 1000).toFixed(1)}s — MP4: ${mp4SizeKb}KB, GIF: ${gifSizeKb}KB`
  );

  return { outputDir, mp4Path: finalMp4, gifPath, renderMs, mp4SizeKb, gifSizeKb };
}

// ── CLI entry ─────────────────────────────────────────────────────────────────
async function main() {
  const args = process.argv.slice(2);

  let FIELD_1 = "";
  let FIELD_2 = "";

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--field1") FIELD_1 = args[i + 1] ?? "";
    if (args[i] === "--field2") FIELD_2 = args[i + 1] ?? "";
  }

  if (!FIELD_1 || !FIELD_2) {
    console.error("Usage: ts-node scripts/render.ts --field1 \"Hey Sarah,\" --field2 \"your report is ready.\"");
    process.exit(1);
  }

  const timestamp = Date.now();
  const outputDir = path.join(OUTPUT_BASE, `0-${slugify(FIELD_1)}-${timestamp}`);

  const result = await renderVideo({ FIELD_1, FIELD_2 }, outputDir, 0);

  console.log(`\nOutput directory: ${result.outputDir}`);
  console.log(`MP4:  ${result.mp4Path} (${result.mp4SizeKb}KB)`);
  console.log(`GIF:  ${result.gifPath} (${result.gifSizeKb}KB)`);
  console.log(`Time: ${(result.renderMs / 1000).toFixed(1)}s`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
