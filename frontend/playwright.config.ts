import { defineConfig } from "@playwright/test";

/**
 * Runs against the production build and the real API. Start both yourself, or let this
 * file start them. Set PYTHON if your virtual environment is somewhere else.
 */
const python = process.env.PYTHON ?? (process.platform === "win32" ? "..\\.venv\\Scripts\\python.exe" : "../.venv/bin/python");

export default defineConfig({
  testDir: "./tests",
  workers: 1,
  reporter: [["list"], ["json", { outputFile: "test-results/uat.json" }]],
  use: {
    baseURL: "http://localhost:3000",
    channel: "chrome",
    viewport: { width: 1440, height: 900 },
    launchOptions: { args: ["--no-proxy-server"] },
  },
  webServer: [
    { command: `${python} -m uvicorn app.main:app --port 8000 --app-dir ../backend`, url: "http://127.0.0.1:8000/api/health", reuseExistingServer: true },
    { command: "npm run start", url: "http://localhost:3000", reuseExistingServer: true },
  ],
});
