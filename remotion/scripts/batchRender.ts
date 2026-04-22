import path from "path";
import fs from "fs";
import PQueue from "p-queue";
import { renderVideo, RenderInput, RenderResult } from "./render";

const OUTPUT_BASE = path.resolve(__dirname, "..", "..", "output");

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30);
}

async function main() {
  const args = process.argv.slice(2);

  // Resolve input file — default to batch-input.json at repo root
  let inputFile =
    args.find((a) => !a.startsWith("--")) ??
    path.resolve(__dirname, "..", "..", "batch-input.json");

  if (!fs.existsSync(inputFile)) {
    console.error(`Input file not found: ${inputFile}`);
    process.exit(1);
  }

  const batch: RenderInput[] = JSON.parse(fs.readFileSync(inputFile, "utf8"));

  if (!Array.isArray(batch) || batch.length === 0) {
    console.error("batch-input.json must be a non-empty array of {FIELD_1, FIELD_2} objects.");
    process.exit(1);
  }

  console.log(`\n[batch] Starting batch of ${batch.length} renders (concurrency: 2)\n`);
  const batchStart = Date.now();

  // p-queue with concurrency: 2 (Mac single-workstation constraint)
  const queue = new PQueue({ concurrency: 2 });
  const results: RenderResult[] = new Array(batch.length);

  const tasks = batch.map((input, index) => {
    return queue.add(async () => {
      const timestamp = Date.now();
      const outputDir = path.join(
        OUTPUT_BASE,
        `${index}-${slugify(input.FIELD_1)}-${timestamp}`
      );

      try {
        const result = await renderVideo(input, outputDir, index);
        results[index] = result;
      } catch (err) {
        console.error(`[batch #${index}] FAILED:`, err);
        throw err;
      }
    });
  });

  // Fail fast — if any job throws, the batch stops
  await Promise.all(tasks);

  const totalMs = Date.now() - batchStart;

  console.log("\n── Batch Complete ───────────────────────────────────────────");
  console.log(`Total time: ${(totalMs / 1000).toFixed(1)}s`);
  results.forEach((r, i) => {
    if (r) {
      console.log(
        `  [${i}] ${(r.renderMs / 1000).toFixed(1)}s | MP4: ${r.mp4SizeKb}KB | GIF: ${r.gifSizeKb}KB | ${r.outputDir}`
      );
    }
  });

  // Write batch summary
  const summaryPath = path.join(OUTPUT_BASE, `batch-summary-${Date.now()}.json`);
  fs.writeFileSync(
    summaryPath,
    JSON.stringify(
      {
        totalMs,
        totalJobs: batch.length,
        results: results.map((r) => ({
          outputDir: r?.outputDir,
          renderMs: r?.renderMs,
          mp4SizeKb: r?.mp4SizeKb,
          gifSizeKb: r?.gifSizeKb,
        })),
        timestamp: new Date().toISOString(),
      },
      null,
      2
    )
  );

  console.log(`\nBatch summary → ${summaryPath}`);
}

main().catch((err) => {
  console.error("[batch] Fatal error:", err);
  process.exit(1);
});
