import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:4173';
const START_SERVER = process.env.START_SERVER !== '0';
const outDir = path.resolve('.snapshots/e2e');

const waitForServer = async (url, timeoutMs = 30000) => {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // retry
    }
    await delay(500);
  }
  throw new Error(`Server ${url} not reachable within ${timeoutMs}ms`);
};

const readPdfPageCount = async (pdfPath) => {
  const bytes = await fs.readFile(pdfPath);
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(bytes), disableWorker: true });
  const pdf = await loadingTask.promise;
  return pdf.numPages;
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
    const page = await browser.newPage({ viewport: { width: 1600, height: 1200 } });

    await page.goto(`${BASE_URL}/?fixture=doc-02-long-article&mock_ai=1`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'AI Tools' }).click();
    await page.locator('textarea').fill('Uprav první část textu do stručnějšího stylu.');
    await page.locator('form button[type="submit"]').click();

    await page.waitForSelector('[data-testid="workflow-status"][data-workflow="proposal"]', { timeout: 15000 });
    await page.locator('button', { hasText: 'Aplikovat vybran' }).first().click();
    await page.waitForSelector('[data-testid="workflow-status"][data-workflow="applied"]', { timeout: 15000 });

    const pdfPath = path.join(outDir, 'chat-proposal-flow.pdf');
    await page.pdf({ path: pdfPath, format: 'A4', printBackground: true });
    const pageCount = await readPdfPageCount(pdfPath);
    if (pageCount < 1) {
      throw new Error('E2E failed: generated PDF has zero pages.');
    }

    await browser.close();
    console.log(`E2E chat proposal flow passed. PDF pages: ${pageCount}`);
    console.log(`Artifact: ${path.relative(process.cwd(), pdfPath)}`);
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
