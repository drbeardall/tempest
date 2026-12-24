import { writeFile, access, readFile } from "node:fs/promises";
import { BRAND } from "../config/brand.ts";
const icons = [
  { src: "/favicon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
];
try {
  await access("public/art/app-icon.png");
  icons.push({
    src: "/art/app-icon.png",
    sizes: "any",
    type: "image/png",
    purpose: "any",
  });
} catch {
  /* SVG remains available before image asset delivery. */
}
await writeFile(
  "public/manifest.webmanifest",
  JSON.stringify(
    {
      id: "/",
      name: BRAND.displayName,
      short_name: BRAND.displayName,
      description: BRAND.shortDescription,
      lang: "en",
      start_url: "/",
      scope: "/",
      display: "standalone",
      background_color: BRAND.palette.night,
      theme_color: BRAND.palette.night,
      icons,
    },
    null,
    2,
  ) + "\n",
);

await writeFile(
  "public/sw.js",
  await readFile("scripts/service-worker.js", "utf8"),
);
