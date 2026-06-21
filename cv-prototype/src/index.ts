import { pipeline, env } from '@huggingface/transformers';
import { resolve, basename } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import { existsSync } from 'fs';

// Cache model weights inside the project so they don't land in the home dir
const __dirname = dirname(fileURLToPath(import.meta.url));
env.cacheDir = resolve(__dirname, '../.cache');

// ── Fill these in once you have the photos ────────────────────────────────────
const REFERENCE_IMAGES = [
  './images/reference/ref1.jpg',
  './images/reference/ref2.jpg',
  './images/reference/ref3.jpg',
  './images/reference/ref4.jpg',
];
const QUERY_IMAGE = './images/query/query.jpg';
// ─────────────────────────────────────────────────────────────────────────────

function cosineSimilarity(a: Float32Array, b: Float32Array): number {
  let dot = 0, magA = 0, magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot  += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  return dot / (Math.sqrt(magA) * Math.sqrt(magB));
}

// Returns a flat, normalised Float32Array embedding for one image file.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function embed(extractor: any, imgPath: string): Promise<Float32Array> {
  // Pass a bare absolute path — getFile() in transformers.js routes non-URL
  // strings through FileResponse (fs.createReadStream), not fetch().
  // Passing file:// makes FileResponse treat the URL string as a literal path
  // and fail with 404 even when the file exists.
  const output = await extractor(resolve(imgPath), { normalize: true });
  // output is a Tensor — shape [1, D] for single image; flatten to [D]
  return (output.flatten().data) as Float32Array;
}

function preflight(paths: string[]): void {
  const missing = paths.map(p => resolve(p)).filter(p => !existsSync(p));
  if (missing.length === 0) return;
  console.error('\nMissing image files — add them before running:\n');
  missing.forEach(p => console.error(`  ✗  ${p}`));
  console.error('\nUpdate REFERENCE_IMAGES / QUERY_IMAGE in src/index.ts to match your actual filenames.\n');
  process.exit(1);
}

async function main() {
  preflight([...REFERENCE_IMAGES, QUERY_IMAGE]);

  console.log('Loading CLIP model — first run downloads ~350 MB into .cache/...');
  // intraOpNumThreads/interOpNumThreads = 1 prevents onnxruntime-node from
  // spawning worker threads that can leave mutexes in an invalid state when
  // an exception propagates during async pipeline calls on macOS/arm64.
  // (env.backends.onnx.wasm.numThreads has no effect in Node.js — wasm
  // backend is not used here; session_options is the correct knob.)
  const extractor = await pipeline(
    'image-feature-extraction',
    'Xenova/clip-vit-base-patch32',
    {
      device: 'cpu',
      session_options: {
        intraOpNumThreads: 1,
        interOpNumThreads: 1,
      },
    },
  );
  console.log('Model ready.\n');

  // Embed all reference images
  const refs: { label: string; vec: Float32Array }[] = [];
  for (const p of REFERENCE_IMAGES) {
    process.stdout.write(`  embedding reference  ${basename(p)} … `);
    const vec = await embed(extractor, p);
    refs.push({ label: basename(p), vec });
    console.log('done');
  }

  // Embed the query image
  process.stdout.write(`\n  embedding query      ${basename(QUERY_IMAGE)} … `);
  const queryVec = await embed(extractor, QUERY_IMAGE);
  console.log('done\n');

  // Rank references by cosine similarity
  const ranked = refs
    .map(r => ({ label: r.label, score: cosineSimilarity(queryVec, r.vec) }))
    .sort((a, b) => b.score - a.score);

  console.log('=== Ranked results (most similar first) ===');
  ranked.forEach((r, i) => {
    const bar = '█'.repeat(Math.round(r.score * 20));
    console.log(`  ${i + 1}. ${r.label.padEnd(20)} score=${r.score.toFixed(4)}  ${bar}`);
  });
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
