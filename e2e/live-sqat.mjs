import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const WEB_URL = "https://clearline-saas-blush.vercel.app";
const API_URL = "https://clearline-api.onrender.com";
const SCREENSHOT_DIR =
  "/home/safin313/.gemini/antigravity/brain/99b3cfa7-adc8-42c7-a867-e17d9fe7c9cc/scratch/live-audit-screenshots";

fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

function addDaysISO(days) {
  const d = new Date(Date.now() + days * 86_400_000);
  return d.toISOString().slice(0, 10);
}

const report = {
  targetWeb: WEB_URL,
  targetApi: API_URL,
  checks: {},
  overflowFailures: [],
  brokenImages: [],
  consoleErrors: [],
  pageErrors: [],
  badNetworkResponses: [],
  screenshots: [],
  metrics: {},
};

const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
});

const qaEmail = `qa_${Date.now()}@clearline-qa.example`;
const qaPassword = "QaStrongPassword99!";

try {
  // 1. Primary 1440x900 E2E journey context
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    acceptDownloads: true,
  });
  const page = await context.newPage();

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      report.consoleErrors.push({ url: page.url(), text: msg.text() });
    }
  });
  page.on("pageerror", (err) => {
    report.pageErrors.push({ url: page.url(), text: err.message });
  });
  page.on("response", (res) => {
    const status = res.status();
    if (status >= 400) {
      report.badNetworkResponses.push({ url: res.url(), status });
    }
  });

  // Landing page checks
  const landRes = await page.goto(`${WEB_URL}/`, { waitUntil: "networkidle" });
  report.checks.landingHttp200 = landRes?.status() === 200;

  const imgs1 = await page.evaluate(() =>
    [...document.querySelectorAll("img")]
      .filter((img) => img.naturalWidth === 0)
      .map((img) => img.src)
  );
  report.brokenImages.push(...imgs1);

  // Hero tab toggle
  await page.getByRole("tab", { name: "Warranties" }).click();
  await page.waitForTimeout(100);
  report.checks.heroInteractivePreview = await page
    .getByText("Protected asset value selected")
    .isVisible();

  // ROI calculator update
  const beforeSavings = await page.locator("#calculator").getByText(/^\$\d[\d,]*$/).last().textContent();
  await page.locator("#calc-unused-subs").fill("5");
  await page.locator("#calc-unused-subs").dispatchEvent("input");
  await page.locator("#calc-unused-subs").dispatchEvent("change");
  await page.waitForTimeout(100);
  const afterSavings = await page.locator("#calculator").getByText(/^\$\d[\d,]*$/).last().textContent();
  report.checks.roiCalculatorUpdates = beforeSavings !== afterSavings;
  report.metrics.roiChange = `${beforeSavings} -> ${afterSavings}`;

  // Pricing toggle
  await page.getByRole("button", { name: "Monthly", exact: true }).click();
  await page.waitForTimeout(100);
  report.checks.pricingToggle = await page.getByText("$6", { exact: true }).isVisible();
  await page.getByRole("button", { name: /Annual/ }).click();

  await page.screenshot({ path: path.join(SCREENSHOT_DIR, "landing-1440.png"), fullPage: true });
  report.screenshots.push("landing-1440.png");

  // Register fresh QA account on /login
  await page.goto(`${WEB_URL}/login`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, "login-1440.png"), fullPage: true });
  report.screenshots.push("login-1440.png");

  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByLabel("Full name").fill("QA Lead");
  await page.getByLabel("Email address").fill(qaEmail);
  await page.getByLabel("Password").fill(qaPassword);
  await page.getByRole("button", { name: "Create Vault" }).click();
  await page.waitForURL(`${WEB_URL}/app`, { timeout: 25000 });
  await page.getByText("Your encrypted vault is empty").waitFor({ timeout: 15000 });
  report.checks.emptyStateRendered = true;

  // Create 1 Subscription (trial ending in 5 days)
  const trialDate = addDaysISO(5);
  await page.getByRole("button", { name: "Add Subscription" }).first().click();
  await page.getByLabel("Vendor / Service").fill("QA Trial SaaS");
  await page.getByLabel("Amount").fill("29.00");
  await page.getByLabel("Billing cycle").selectOption("trial");
  await page.getByLabel("Next billing date").fill(trialDate);
  await page.getByLabel("Trial end date").fill(trialDate);
  await page.getByRole("button", { name: "Save record" }).click();
  await page.getByText("QA Trial SaaS").first().waitFor({ timeout: 15000 });

  // Create 1 Warranty with real PNG receipt
  const pngPath = "/tmp/clearline_live_qa_receipt.png";
  fs.writeFileSync(
    pngPath,
    Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64"
    )
  );
  await page.getByRole("button", { name: /Add Record/i }).click();
  await page.getByRole("button", { name: "Warranty", exact: true }).click();
  await page.getByLabel("Item name").fill("MacBook Pro 14 QA");
  await page.getByLabel("Brand").fill("Apple");
  await page.getByLabel("Serial number").fill("QA-SN-99102");
  await page.getByLabel("Purchase price").fill("2400.00");
  await page.getByLabel("Warranty expiry").fill(addDaysISO(365));
  await page.setInputFiles('input[type="file"]', pngPath);
  await page.getByRole("button", { name: "Save record" }).click();
  await page.getByText("MacBook Pro 14 QA").first().waitFor({ timeout: 15000 });

  // Create 1 Document (passport expiring in 20 days)
  await page.getByRole("button", { name: /Add Record/i }).click();
  await page.getByRole("button", { name: "Document", exact: true }).click();
  await page.getByLabel("Document title").fill("US Passport QA");
  await page.getByLabel("Document type").selectOption("passport");
  await page.getByLabel("Issuer").fill("U.S. Dept. of State");
  await page.getByLabel("Masked reference").fill("Q****9102");
  await page.getByLabel("Expiry date").fill(addDaysISO(20));
  await page.getByRole("button", { name: "Save record" }).click();
  await page.getByText("US Passport QA").first().waitFor({ timeout: 15000 });

  // Full reload -> verify persistence, KPI math, and 5-day trial at top of timeline
  await page.reload({ waitUntil: "networkidle" });
  await page.getByText("QA Trial SaaS").first().waitFor({ timeout: 15000 });
  await page.getByText("$2,400").first().waitFor({ timeout: 15000 });
  await page.getByText("5d left").first().waitFor({ timeout: 15000 });
  report.checks.reloadPersistenceAndKpis = true;

  await page.waitForTimeout(400); // allow Recharts render
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, "app-1440.png"), fullPage: true });
  report.screenshots.push("app-1440.png");

  // Responsive overflow & screenshots for authenticated /app (768 & 390)
  for (const vp of [
    { name: "768", width: 768, height: 1024 },
    { name: "390", width: 390, height: 844 },
  ]) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.waitForTimeout(300);
    const over = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    if (over) report.overflowFailures.push({ route: "/app", viewport: vp.name });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, `app-${vp.name}.png`), fullPage: true });
    report.screenshots.push(`app-${vp.name}.png`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });

  // Download 1-click Warranty Claim PDF
  const [pdfDl] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Claim PDF" }).first().click(),
  ]);
  const pdfBuf = fs.readFileSync(await pdfDl.path());
  report.checks.claimPdfValid = pdfBuf.length > 500 && pdfBuf.subarray(0, 5).toString("utf8") === "%PDF-";
  report.metrics.claimPdfBytes = pdfBuf.length;

  // Full Data Export ZIP containing all 3 records
  await page.goto(`${WEB_URL}/app/billing`, { waitUntil: "networkidle" });
  const [zipDl] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download Archive" }).click(),
  ]);
  const zipPath = await zipDl.path();
  const zipBuf = fs.readFileSync(zipPath);
  const zipListing = execFileSync(
    "/home/safin313/.gemini/antigravity/scratch/clearline-saas/backend/.venv/bin/python",
    [
      "-c",
      `import json, zipfile; z=zipfile.ZipFile(${JSON.stringify(zipPath)}); v=json.loads(z.read("vault.json")); print(json.dumps({"files": z.namelist(), "subs": len(v["subscriptions"]), "wars": len(v["warranties"]), "docs": len(v["documents"])}))`,
    ],
    { encoding: "utf8" }
  );
  const zipInfo = JSON.parse(zipListing);
  report.metrics.exportArchive = zipInfo;
  report.checks.exportZipValid =
    zipBuf.subarray(0, 2).toString("utf8") === "PK" &&
    zipInfo.subs === 1 &&
    zipInfo.wars === 1 &&
    zipInfo.docs === 1;

  // Edit & Cancel Subscription
  await page.goto(`${WEB_URL}/app/subscriptions`, { waitUntil: "networkidle" });
  await page.getByLabel("Edit QA Trial SaaS").click();
  await page.getByLabel("Vendor / Service").fill("QA Trial SaaS Edited");
  await page.getByRole("button", { name: "Save changes" }).click();
  await page.getByText("QA Trial SaaS Edited").first().waitFor({ timeout: 10000 });
  await page.getByRole("button", { name: "Cancel", exact: true }).first().click();
  await page.locator("tbody").getByText("Canceled").first().waitFor({ timeout: 10000 });
  report.checks.editAndCancelSubscription = true;

  // Delete Document record
  await page.goto(`${WEB_URL}/app/documents`, { waitUntil: "networkidle" });
  await page.getByLabel("Edit US Passport QA").click();
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByText("No documents tracked").waitFor({ timeout: 10000 });
  report.checks.deleteDocument = true;

  // Log out -> verify /app redirects back to /login
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL(`${WEB_URL}/login`, { timeout: 15000 });
  await page.goto(`${WEB_URL}/app`, { waitUntil: "networkidle" });
  await page.waitForURL(`${WEB_URL}/login`, { timeout: 15000 });
  report.checks.logoutAndAuthGuardRedirect = true;

  fs.unlinkSync(pngPath);
  await context.close();

  // 2. Public responsive overflow & screenshot matrix (768 & 390 for / and /login)
  for (const vp of [
    { name: "768", width: 768, height: 1024 },
    { name: "390", width: 390, height: 844 },
  ]) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const p = await ctx.newPage();
    for (const r of ["/", "/login"]) {
      await p.goto(`${WEB_URL}${r}`, { waitUntil: "networkidle" });
      await p.waitForTimeout(200);
      const over = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      if (over) report.overflowFailures.push({ route: r, viewport: vp.name });
      const slug = r === "/" ? "landing" : "login";
      const file = `${slug}-${vp.name}.png`;
      await p.screenshot({ path: path.join(SCREENSHOT_DIR, file), fullPage: true });
      report.screenshots.push(file);
    }
    await ctx.close();
  }
} finally {
  await browser.close();
  // Clean up temporary QA test account directly via DELETE /api/v1/auth/me
  try {
    const loginRes = await fetch(`${API_URL}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: qaEmail, password: qaPassword }),
    });
    if (loginRes.ok) {
      const { access_token } = await loginRes.json();
      const delRes = await fetch(`${API_URL}/api/v1/auth/me`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${access_token}` },
      });
      report.checks.qaAccountCleanedUp = delRes.status === 204;
    }
  } catch {
    report.checks.qaAccountCleanedUp = false;
  }
}

console.log(JSON.stringify(report, null, 2));
const ok =
  Object.values(report.checks).every(Boolean) &&
  report.overflowFailures.length === 0 &&
  report.brokenImages.length === 0 &&
  report.consoleErrors.length === 0 &&
  report.pageErrors.length === 0 &&
  report.badNetworkResponses.length === 0;
process.exit(ok ? 0 : 1);
