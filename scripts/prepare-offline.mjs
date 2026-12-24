import { readdir, readFile, writeFile, stat } from "node:fs/promises";
import { resolve, relative } from "node:path";
import { createHash } from "node:crypto";

// Fingerprint only our packaged, public assets; this is ordinary cache invalidation.
const root = resolve("dist/client");
async function walk(path) {
  const entries = await readdir(path, { withFileTypes: true });
  const groups = await Promise.all(
    entries.map(async (entry) => {
      const full = resolve(path, entry.name);
      if (entry.isDirectory()) return walk(full);
      return /\.(js|css|woff2?|svg|png|webmanifest)$/.test(entry.name) &&
        entry.name !== "sw.js"
        ? [full]
        : [];
    }),
  );
  return groups.flat();
}
const files = (await walk(root)).sort();
const digest = createHash("sha256");
let total = 0;
for (const file of files) {
  digest.update(await readFile(file));
  total += (await stat(file)).size;
}
const revision = digest.digest("hex").slice(0, 16);
const assets = files.map(
  (file) => "/" + relative(root, file).replaceAll("\\", "/"),
);
await writeFile(
  resolve(root, "sw-precache.json"),
  JSON.stringify({ revision, assets }),
);
await writeFile(
  "public/sw-precache.json",
  JSON.stringify({ revision, assets }),
);
const worker = (await readFile("scripts/service-worker.js", "utf8"))
  .replaceAll("__BUILD_REVISION__", revision)
  .replace('"__BUILD_ASSETS__"', JSON.stringify(assets));
if (worker.includes("__BUILD_ASSETS__"))
  throw new Error("Offline asset injection did not finish.");
await writeFile(resolve(root, "sw.js"), worker);
await writeFile("public/sw.js", worker);
console.log(
  `Offline manifest: ${assets.length} public assets, ${(total / 1024 / 1024).toFixed(2)} MiB; revision ${revision}.`,
);
