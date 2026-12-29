import { readdir, stat } from "node:fs/promises";
import { cpus } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { ART_UPLOADS_DIR } from "../../modules/operators/operators.sync";

const MAX_WIDTH = 1600;
const WEBP_QUALITY = 85;
const WEBP_EFFORT = 2;
const FORCE = process.argv.includes("--force");

async function isNonEmptyFile(path: string): Promise<boolean> {
  try {
    const info = await stat(path);
    return info.isFile() && info.size > 0;
  } catch {
    return false;
  }
}

async function main() {
  const startedAt = Date.now();
  const entries = await readdir(ART_UPLOADS_DIR);
  const existingWebp = new Set(
    entries
      .filter((name) => name.toLowerCase().endsWith(".webp"))
      .map((name) => name.slice(0, -5).toLowerCase()),
  );

  const pngFiles = entries.filter((name) =>
    name.toLowerCase().endsWith(".png"),
  );

  const todo: string[] = [];
  let skipped = 0;

  for (const png of pngFiles) {
    const stem = png.slice(0, -4);
    if (!FORCE && existingWebp.has(stem.toLowerCase())) {
      const webpPath = join(ART_UPLOADS_DIR, `${stem}.webp`);
      if (await isNonEmptyFile(webpPath)) {
        skipped++;
        continue;
      }
    }
    todo.push(png);
  }

  console.log(
    `[art:webp] Found ${pngFiles.length} PNGs in uploads/art/ (${skipped} already have WebP, ${todo.length} to convert${FORCE ? ", --force" : ""}).`,
  );

  if (todo.length === 0) {
    console.log("[art:webp] Nothing to convert.");
    return;
  }

  sharp.cache(false);
  sharp.concurrency(1);

  const concurrency = Math.max(1, Math.min(cpus().length, 4));
  console.log(`[art:webp] Starting conversion with ${concurrency} workers...`);

  let converted = 0;
  let failed = 0;
  let totalPngBytes = 0;
  let totalWebpBytes = 0;
  const failedItems: Array<{ filename: string; reason: string }> = [];

  let cursor = 0;
  async function worker() {
    while (true) {
      const index = cursor++;
      if (index >= todo.length) break;

      const pngName = todo[index]!;
      const stem = pngName.slice(0, -4);
      const pngPath = join(ART_UPLOADS_DIR, pngName);
      const webpPath = join(ART_UPLOADS_DIR, `${stem}.webp`);

      try {
        const pngBytes = Buffer.from(await Bun.file(pngPath).arrayBuffer());
        if (pngBytes.byteLength === 0) {
          throw new Error("empty PNG file");
        }
        const webpBytes = await sharp(pngBytes)
          .resize({ width: MAX_WIDTH, withoutEnlargement: true })
          .webp({ quality: WEBP_QUALITY, effort: WEBP_EFFORT })
          .toBuffer();

        await Bun.write(webpPath, webpBytes);
        totalPngBytes += pngBytes.byteLength;
        totalWebpBytes += webpBytes.byteLength;
        converted++;
      } catch (err) {
        const reason = err instanceof Error ? err.message : String(err);
        failed++;
        failedItems.push({ filename: pngName, reason });
        console.warn(`[art:webp] Failed: ${pngName} (${reason})`);
      }

      const done = converted + failed;
      if (done === 1 || done === todo.length || done % 10 === 0) {
        const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1);
        console.log(
          `[art:webp] Progress: ${done}/${todo.length} (${converted} converted, ${failed} failed, ${elapsed}s)`,
        );
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));

  const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(1);
  const pngMb = (totalPngBytes / (1024 * 1024)).toFixed(1);
  const webpMb = (totalWebpBytes / (1024 * 1024)).toFixed(1);

  console.log(
    `[art:webp] Done in ${elapsedSec}s: ${converted} converted (${pngMb} MB -> ${webpMb} MB), ${skipped} skipped, ${failed} failed.`,
  );

  if (failedItems.length > 0) {
    console.warn(
      `[art:webp] Failed files (${failedItems.length}):\n` +
        failedItems.map((f) => `  - ${f.filename} (${f.reason})`).join("\n"),
    );
  }
}

main().catch((err) => {
  console.error("[art:webp] Fatal error:", err);
  process.exitCode = 1;
});
