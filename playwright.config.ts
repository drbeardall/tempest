import { defineConfig } from "@playwright/test";

const port = Number(process.env.VEYENTRA_TEST_PORT ?? 4173);
// Managed previews already own their server; CI may still launch its own below.
const externalBaseURL = process.env.VEYENTRA_TEST_BASE_URL?.trim();
const staticArtifact = process.env.VEYENTRA_TEST_STATIC_DIR?.trim();

export default defineConfig({
  testDir: "./tests/ui",
  fullyParallel: false,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: externalBaseURL || `http://127.0.0.1:${port}`,
    browserName: "chromium",
    viewport: { width: 1440, height: 1000 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    launchOptions: {
      ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE } : {}),
      args: ["--no-sandbox", "--disable-dev-shm-usage"],
    },
  },
  webServer: externalBaseURL || staticArtifact ? undefined : {
    command: `npx vite --config preview/vite.config.ts --host 127.0.0.1 --port ${port} --strictPort`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
