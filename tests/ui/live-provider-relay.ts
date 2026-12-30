/**
 * Screenshot-only transport for environments where Chromium cannot read the
 * executor's CA bundle. These are live HTTPS responses, never fixture data.
 * The product and ordinary acceptance tests do not import this module.
 */
import type { Page } from "@playwright/test";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const exec = promisify(execFile);
const ALLOWED = new Map([
  ["api.open-meteo.com", "/v1/forecast"],
  ["air-quality-api.open-meteo.com", "/v1/air-quality"],
  ["marine-api.open-meteo.com", "/v1/marine"],
  ["api.weather.gov", "/alerts/active"],
  ["api.tidesandcurrents.noaa.gov", "/api/prod/datagetter"],
]);

export interface LiveRelayResult {
  source: string;
  at: string;
  transport: "live-curl-with-configured-ca";
  status?: number;
  bytes?: number;
  error?: string;
}

export async function installLiveProviderRelay(page: Page, onResult: (result: LiveRelayResult) => void = () => undefined) {
  const ca = process.env.SSL_CERT_FILE || process.env.NODE_EXTRA_CA_CERTS;
  if (!ca) throw new Error("A supplied CA bundle is required for the live capture relay.");
  await page.route(url => url.protocol === "https:" && !url.username && !url.password && ALLOWED.get(url.hostname) === url.pathname, async route => {
    const request = route.request();
    if (request.method() !== "GET") { await route.continue(); return; }
    const url = new URL(request.url());
    const result: LiveRelayResult = { source: url.origin + url.pathname, at: new Date().toISOString(), transport: "live-curl-with-configured-ca" };
    const dir = await mkdtemp(join(tmpdir(), "veyentra-live-capture-"));
    try {
      // No redirects, credential forwarding, stored responses, or TLS bypass.
      const { stdout } = await exec("curl", [
        "--silent", "--show-error", "--compressed", "--proto", "=https",
        "--cacert", ca, "--proxy-cacert", ca,
        "--connect-timeout", "8", "--max-time", "15",
        "--header", "Accept: application/json, application/geo+json",
        "--dump-header", join(dir, "headers"), "--output", join(dir, "body"),
        "--write-out", "%{http_code}", request.url(),
      ], { maxBuffer: 1024 * 1024 });
      const status = Number(stdout.trim());
      if (!Number.isInteger(status) || status < 100 || status > 599) throw new Error("No valid HTTP status");
      const rawHeaders = await readFile(join(dir, "headers"), "utf8");
      const finalBlock = rawHeaders.trim().split(/\r?\n\r?\n/).filter(block => /^HTTP\//.test(block)).at(-1) ?? "";
      const headers: Record<string, string> = {};
      for (const line of finalBlock.split(/\r?\n/).slice(1)) {
        const colon = line.indexOf(":");
        if (colon < 1) continue;
        const name = line.slice(0, colon).trim().toLowerCase();
        // curl already decoded compression; Playwright sets the body length.
        if (["content-length", "content-encoding", "transfer-encoding", "connection"].includes(name)) continue;
        headers[name] = line.slice(colon + 1).trim();
      }
      const body = await readFile(join(dir, "body"));
      onResult({ ...result, status, bytes: body.length });
      await route.fulfill({ status, headers, body });
    } catch (error) {
      const code = error && typeof error === "object" && "code" in error ? String(error.code) : "request-failed";
      onResult({ ...result, error: `Live request failed (${code}); no replacement reading supplied` });
      await route.abort("failed").catch(() => undefined);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
}
