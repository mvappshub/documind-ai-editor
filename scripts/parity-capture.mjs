import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:4173';
const START_SERVER = process.env.START_SERVER !== '0';
const FAIL_ON_REVIEW = process.env.FAIL_ON_REVIEW === '1';
const FIXTURES = [
  'doc-01-short-article',
  'doc-02-long-article',
  'doc-03-heading-dense',
  'doc-04-lists',
  'doc-05-table-near-break',
  'doc-06-structured-guide',
  'doc-07-checklist-heavy',
  'doc-08-academic-tone',
  'doc-09-table-report',
  'doc-10-long-flow',
];

const EXPECTED_PAGE_RANGES = {
  'doc-01-short-article': { min: 1, max: 2 },
  'doc-02-long-article': { min: 2, max: 4 },
  'doc-03-heading-dense': { min: 1, max: 3 },
  'doc-04-lists': { min: 1, max: 2 },
  'doc-05-table-near-break': { min: 1, max: 2 },
  'doc-06-structured-guide': { min: 1, max: 3 },
  'doc-07-checklist-heavy': { min: 1, max: 3 },
  'doc-08-academic-tone': { min: 1, max: 3 },
  'doc-09-table-report': { min: 1, max: 3 },
  'doc-10-long-flow': { min: 2, max: 5 },
};

const outDir = path.resolve('.snapshots/parity');

const waitForServer = async (url, timeoutMs = 30000) => {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // retry
    }
    await delay(700);
  }
  throw new Error(`Server ${url} not reachable within ${timeoutMs}ms`);
};

const run = async () => {
  await fs.mkdir(outDir, { recursive: true });
  let devServer = null;

  try {
    if (START_SERVER) {
      devServer = spawn(
        'npm',
        ['run', 'dev', '--', '--host', '127.0.0.1', '--port', '4173'],
        { shell: true, stdio: 'ignore' }
      );
      await waitForServer(BASE_URL, 45000);
    }

    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1600, height: 2200 } });

    const results = [];

    for (const fixture of FIXTURES) {
      const url = `${BASE_URL}/?fixture=${fixture}&mode=paged&capture=1`;
      await page.goto(url, { waitUntil: 'networkidle' });
      await page.waitForTimeout(1200);
      await page.waitForSelector('.a4-sheet', { timeout: 5000 });

      const pageCount = await page.locator('.a4-sheet').count();
      const expectedRange = EXPECTED_PAGE_RANGES[fixture];
      const inRange =
        expectedRange &&
        pageCount >= expectedRange.min &&
        pageCount <= expectedRange.max;
      const screenshotPath = path.join(outDir, `${fixture}.png`);
      const pdfPath = path.join(outDir, `${fixture}.pdf`);

      const printArea = page.locator('.print-area');
      await printArea.screenshot({ path: screenshotPath });
      await page.pdf({ path: pdfPath, format: 'A4', printBackground: true });

      results.push({
        fixture,
        url,
        pageCount,
        expectedRange,
        parityStatus: inRange ? 'pass' : 'review-needed',
        screenshotPath: path.relative(process.cwd(), screenshotPath),
        pdfPath: path.relative(process.cwd(), pdfPath),
      });
    }

    await browser.close();

    const reportPath = path.join(outDir, 'parity-results.json');
    await fs.writeFile(reportPath, JSON.stringify(results, null, 2), 'utf-8');
    const reviewNeeded = results.filter((r) => r.parityStatus !== 'pass');
    console.log(`Parity capture complete. Results: ${path.relative(process.cwd(), reportPath)}`);
    if (reviewNeeded.length) {
      console.log(`Fixtures requiring review: ${reviewNeeded.map((r) => r.fixture).join(', ')}`);
    }
    if (FAIL_ON_REVIEW && reviewNeeded.length) {
      throw new Error('Parity CI failed: one or more fixtures are review-needed.');
    }
  } finally {
    if (devServer && !devServer.killed) {
      devServer.kill('SIGTERM');
    }
  }
};

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
