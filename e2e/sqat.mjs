import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = "/home/safin313/.gemini/antigravity/scratch/clearline-saas";
const FRONTEND_DIR = path.join(ROOT, "frontend");
const BACKEND_DIR = path.join(ROOT, "backend");
const API_URL = "http://127.0.0.1:8000";
const WEB_URL = "http://127.0.0.1:3011";

async function waitForUrl(url, timeoutMs = 45000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

const pgScript = `
import os, signal, subprocess, sys, tempfile, time
import pgserver
tmp = tempfile.TemporaryDirectory(prefix="clearline_e2e_pg_")
srv = pgserver.get_server(tmp.name)
uri = srv.get_uri()
if uri.startswith("postgresql://"):
    uri = "postgresql+asyncpg://" + uri[len("postgresql://"):]
env = {
    **os.environ,
    "DATABASE_URL": uri,
    "JWT_SECRET": "e2e-jwt-secret-key-at-least-32-characters",
    "CRON_SECRET": "e2e-cron-secret-key-at-least-32-chars",
    "CORS_ORIGINS": "${WEB_URL},http://localhost:3011",
    "FRONTEND_URL": "${WEB_URL}",
    "COOKIE_SECURE": "false",
    "COOKIE_SAMESITE": "lax",
    "UPLOAD_DIR": tmp.name + "_uploads",
    "STRIPE_TEST_MODE": "true",
}
os.makedirs(env["UPLOAD_DIR"], exist_ok=True)
subprocess.check_call([sys.executable, "-m", "alembic", "upgrade", "head"], cwd="${BACKEND_DIR}", env=env)
uv = subprocess.Popen(
    [sys.executable, "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000"],
    cwd="${BACKEND_DIR}",
    env=env,
)
def handle_term(*_):
    uv.terminate()
    try: uv.wait(timeout=5)
    except: uv.kill()
    srv.cleanup()
    tmp.cleanup()
    sys.exit(0)
signal.signal(signal.SIGTERM, handle_term)
signal.signal(signal.SIGINT, handle_term)
uv.wait()
`;

const backendProc = spawn(path.join(BACKEND_DIR, ".venv/bin/python"), ["-c", pgScript], {
  stdio: ["ignore", "pipe", "pipe"],
  detached: true,
});
backendProc.stdout.on("data", (d) => process.stdout.write(`[api] ${d}`));
backendProc.stderr.on("data", (d) => process.stderr.write(`[api] ${d}`));

const webProc = spawn("npm", ["run", "start", "--", "-p", "3011"], {
  cwd: FRONTEND_DIR,
  stdio: ["ignore", "pipe", "pipe"],
  detached: true,
  env: {
    ...process.env,
    NODE_ENV: "production",
    NEXT_PUBLIC_API_URL: API_URL,
  },
});

let browser;
const report = { checks: {}, consoleErrors: [], pageErrors: [] };

try {
  await waitForUrl(`${API_URL}/ready`);
  report.checks.backendReady = true;

  await waitForUrl(`${WEB_URL}/`);
  report.checks.frontendReady = true;

  browser = await chromium.launch({
    executablePath: "/usr/bin/google-chrome",
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
  });

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    acceptDownloads: true,
  });
  const page = await context.newPage();

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      report.consoleErrors.push(msg.text());
    }
  });
  page.on("pageerror", (err) => report.pageErrors.push(err.message));

  // 1. Public marketing page renders cleanly
  await page.goto(`${WEB_URL}/`, { waitUntil: "networkidle" });
  const landingOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  report.checks.landingNoOverflow = !landingOverflow;

  // 2. Register brand-new user via /sign-in UI
  await page.goto(`${WEB_URL}/sign-in`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByLabel("Full name").fill("E2E Tester");
  await page.getByLabel("Email address").fill(`e2e_${Date.now()}@example.com`);
  await page.getByLabel("Password").fill("StrongPass99!");
  await page.getByRole("button", { name: "Create Vault" }).click();
  await page.waitForURL(`${WEB_URL}/app`, { timeout: 15000 });
  await page.getByText("Your encrypted vault is empty").waitFor({ timeout: 10000 });
  report.checks.registerRedirectsToEmptyVault = true;

  // 3. Create Subscription via Drawer
  await page.getByRole("button", { name: "Add Subscription" }).first().click();
  await page.getByLabel("Vendor / Service").fill("Linear Pro");
  await page.getByLabel("Amount").fill("16.00");
  await page.getByRole("button", { name: "Save record" }).click();
  await page.getByText("Linear Pro").first().waitFor({ timeout: 10000 });
  report.checks.createSubscriptionPersists = true;

  // 4. Create Warranty + real PNG receipt upload via Drawer
  const pngPath = "/tmp/clearline_e2e_receipt.png";
  fs.writeFileSync(
    pngPath,
    Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64"
    )
  );
  await page.getByRole("button", { name: /Add Record/i }).click();
  await page.getByRole("button", { name: "Warranty", exact: true }).click();
  await page.getByLabel("Item name").fill("ThinkPad X1 Carbon");
  await page.getByLabel("Serial number").fill("PF4ABC99");
  await page.getByLabel("Purchase price").fill("1899.00");
  await page.setInputFiles('input[type="file"]', pngPath);
  await page.getByRole("button", { name: "Save record" }).click();
  await page.getByText("ThinkPad X1 Carbon").first().waitFor({ timeout: 10000 });
  report.checks.createWarrantyWithReceipt = true;

  // 5. Reload page -> verify silent HttpOnly refresh keeps session alive & DB data loads
  await page.reload({ waitUntil: "networkidle" });
  await page.getByText("ThinkPad X1 Carbon").first().waitFor({ timeout: 10000 });
  await page.getByText("$1,899").first().waitFor({ timeout: 10000 });
  report.checks.silentRefreshAndPersistence = true;

  // 6. Download Claim PDF via UI
  const [pdfDl] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Claim PDF" }).first().click(),
  ]);
  const pdfPath = await pdfDl.path();
  const pdfHeader = fs.readFileSync(pdfPath).subarray(0, 5).toString("utf8");
  report.checks.claimPdfValid = pdfHeader === "%PDF-";

  // 7. Navigate to Billing & Export -> Download Archive ZIP
  await page.goto(`${WEB_URL}/app/billing`, { waitUntil: "networkidle" });
  const [zipDl] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download Archive" }).click(),
  ]);
  const zipPath = await zipDl.path();
  const zipHeader = fs.readFileSync(zipPath).subarray(0, 2).toString("utf8");
  report.checks.exportZipValid = zipHeader === "PK";

  // 8. Sign out -> confirm /app redirects back to /sign-in
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL(`${WEB_URL}/sign-in`, { timeout: 10000 });
  report.checks.logoutRedirectsToSignIn = true;

  fs.unlinkSync(pngPath);
  await context.close();
} finally {
  if (browser) await browser.close();
  try {
    process.kill(-webProc.pid, "SIGTERM");
  } catch {
    webProc.kill("SIGTERM");
  }
  try {
    process.kill(-backendProc.pid, "SIGTERM");
  } catch {
    backendProc.kill("SIGTERM");
  }
}

console.log(JSON.stringify(report, null, 2));
const allPassed =
  Object.values(report.checks).every(Boolean) &&
  report.consoleErrors.length === 0 &&
  report.pageErrors.length === 0;
process.exit(allPassed ? 0 : 1);
