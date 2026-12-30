import react from "@vitejs/plugin-react";
import { cpSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vite";

/** The painted scenes live in public/scenes for the web app; the static preview carries its own copy. */
const copyScenes = () => ({
  name: "veyentra-copy-scenes",
  closeBundle() {
    cpSync(resolve(__dirname, "../public/scenes"), resolve(__dirname, "dist/scenes"), { recursive: true });
  },
});

/** Builds the static preview into preview/dist. Production assets are minified for a smaller download. */
export default defineConfig({
  root: __dirname,
  publicDir: resolve(__dirname, "../public"),
  base: "./",
  plugins: [react(), copyScenes()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    minify: true,
    cssMinify: true,
    target: "es2022",
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 4000,
    rolldownOptions: {
      output: {
        entryFileNames: "assets/app.js",
        chunkFileNames: "assets/[name].js",
        assetFileNames: "assets/[name][extname]",
      },
    },
  },
});
