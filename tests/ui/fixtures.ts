import { test as base, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { readFile, realpath, stat } from "node:fs/promises";
import { extname, isAbsolute, relative, resolve } from "node:path";

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".wasm": "application/wasm",
  ".txt": "text/plain; charset=utf-8",
};

function within(root: string, path: string) {
  const rel = relative(root, path);
  return rel === "" || (rel !== ".." && !rel.startsWith("../") && !rel.startsWith("..\\") && !isAbsolute(rel));
}

/**
 * Test-only static artifact transport. No listening server is created and no
 * environmental provider response is intercepted here. The ordinary server
 * path remains unchanged when VEYENTRA_TEST_STATIC_DIR is absent.
 */
export async function installStaticAppTransport(page: Page, directory: string, baseURL: string) {
  const root = await realpath(resolve(directory));
  const origin = new URL(baseURL).origin;
  await page.route((url) => url.origin === origin, async (route) => {
    if (!["GET", "HEAD"].includes(route.request().method())) {
      await route.fulfill({ status: 405, contentType: "text/plain", body: "Method not allowed" });
      return;
    }
    try {
      const decoded = decodeURIComponent(new URL(route.request().url()).pathname);
      if (decoded.includes("\0") || decoded.includes("\\")) throw new Error("Invalid path");
      const candidate = resolve(root, `.${decoded.endsWith("/") ? `${decoded}index.html` : decoded}`);
      if (!within(root, candidate)) throw new Error("Outside artifact");
      const file = await realpath(candidate);
      if (!within(root, file) || !(await stat(file)).isFile()) throw new Error("Not an artifact file");
      await route.fulfill({
        status: 200,
        contentType: MIME[extname(file).toLowerCase()] ?? "application/octet-stream",
        headers: { "cache-control": "no-store" },
        body: route.request().method() === "HEAD" ? "" : await readFile(file),
      });
    } catch {
      await route.fulfill({ status: 404, contentType: "text/plain; charset=utf-8", body: "Not found" });
    }
  });
}

export const test = base.extend({
  page: async ({ page, baseURL }, runFixture) => {
    const directory = process.env.VEYENTRA_TEST_STATIC_DIR?.trim();
    if (directory) {
      if (!baseURL) throw new Error("Static artifact tests require a configured baseURL.");
      await installStaticAppTransport(page, directory, baseURL);
    }
    await runFixture(page);
  },
});

export { expect };
