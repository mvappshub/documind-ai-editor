import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:4173';
const START_SERVER = process.env.START_SERVER !== '0';
const FAIL_ON_REVIEW = process.env.FAIL_ON_REVIEW === '1';
const REPEAT_COUNT = Math.max(1, Number.parseInt(process.env.REPEAT_COUNT || '1', 10));
const FIXTURE_FILTER = (process.env.FIXTURE_FILTER || '')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean);
const ALL_FIXTURES = [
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
  'doc-11-czech-typography-edge',
  'doc-12-mixed-chaos',
];
const FIXTURES = FIXTURE_FILTER.length
  ? ALL_FIXTURES.filter((fixture) => FIXTURE_FILTER.includes(fixture))
  : ALL_FIXTURES;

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
  'doc-11-czech-typography-edge': { min: 1, max: 3 },
  'doc-12-mixed-chaos': { min: 1, max: 3 },
};

const outDir = path.resolve('.snapshots/parity');

const normalizeText = (value) => (value || '').replace(/\s+/g, ' ').trim();
const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const containsTokenStrict = (text, token) => {
  const normalizedText = normalizeText(text);
  const normalizedToken = normalizeText(token);
  if (!normalizedToken) return true;

  const hasOnlyWordChars = /^[\p{L}\p{N}\s.-]+$/u.test(normalizedToken);
  const pattern = hasOnlyWordChars
    ? new RegExp(`(^|\\b)${escapeRegExp(normalizedToken)}(\\b|$)`, 'iu')
    : new RegExp(escapeRegExp(normalizedToken), 'iu');
  return pattern.test(normalizedText);
};

const parsePageNumber = (value) => {
  const normalized = (value || '').trim();
  const direct = Number.parseInt(normalized, 10);
  if (Number.isFinite(direct)) return direct;

  const roman = normalized.toUpperCase();
  if (!roman) return null;
  const romanMap = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  let total = 0;
  for (let i = 0; i < roman.length; i += 1) {
    const current = romanMap[roman[i]];
    const next = romanMap[roman[i + 1]];
    if (!current) return null;
    if (next && current < next) {
      total -= current;
    } else {
      total += current;
    }
  }
  return total > 0 ? total : null;
};

const collectLayoutChecks = (pageMeta) => {
  const pageNumbers = pageMeta
    .map((page) => parsePageNumber(page.footerRight))
    .filter((value) => Number.isFinite(value));

  let pageNumbersSequential = false;
  if (pageNumbers.length > 0) {
    pageNumbersSequential = pageNumbers.every(
      (value, index) => index === 0 || value === pageNumbers[index - 1] + 1
    );
  }

  return {
    headerZonePresentOnAllPages: pageMeta.every((page) => page.hasHeader),
    footerZonePresentOnAllPages: pageMeta.every((page) => page.hasFooter),
    pageNumbersDetected: pageNumbers.length,
    pageNumbersSequential,
  };
};

const extractPdfText = async (pdfPath) => {
  const bytes = await fs.readFile(pdfPath);
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(bytes), disableWorker: true });
  const pdf = await loadingTask.promise;

  const pageTexts = [];
  for (let pageIndex = 1; pageIndex <= pdf.numPages; pageIndex += 1) {
    const page = await pdf.getPage(pageIndex);
    const textContent = await page.getTextContent();
    const text = textContent.items
      .map((item) => (typeof item.str === 'string' ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    pageTexts.push(text);
  }

  return {
    pageCount: pdf.numPages,
    allText: pageTexts.join(' ').replace(/\s+/g, ' ').trim(),
    pageTexts,
  };
};

const collectPdfTokenChecks = (pdfText, pageMeta) => {
  const footerTokens = Array.from(
    new Set(
      pageMeta
        .map((page) => (page.footerRight || '').trim())
        .filter((token) => token.length > 0)
    )
  );

  const matchedFooterTokens = footerTokens.filter((token) => containsTokenStrict(pdfText.allText, token));
  const perPageFooterChecks = pageMeta.map((page, index) => {
    const expected = (page.footerRight || '').trim();
    const pageText = (pdfText.pageTexts[index] || '').trim();
    return {
      page: index + 1,
      expectedFooterToken: expected,
      foundOnSamePage: expected ? containsTokenStrict(pageText, expected) : true,
    };
  });

  const perPageHeaderChecks = pageMeta.map((page, index) => {
    const expectedLeft = (page.headerLeft || '').trim();
    const expectedRight = (page.headerRight || '').trim();
    const pageText = (pdfText.pageTexts[index] || '').trim();
    const shouldCheckLeft = expectedLeft.length >= 3;
    const shouldCheckRight = expectedRight.length >= 3;

    return {
      page: index + 1,
      expectedHeaderLeft: expectedLeft,
      expectedHeaderRight: expectedRight,
      leftFoundOnSamePage: shouldCheckLeft ? containsTokenStrict(pageText, expectedLeft) : true,
      rightFoundOnSamePage: shouldCheckRight ? containsTokenStrict(pageText, expectedRight) : true,
    };
  });

  const allPerPageFooterTokensFound = perPageFooterChecks.every((entry) => entry.foundOnSamePage);
  const allPerPageHeaderTokensFound = perPageHeaderChecks.every(
    (entry) => entry.leftFoundOnSamePage && entry.rightFoundOnSamePage
  );
  return {
    footerTokens,
    matchedFooterTokens,
    allFooterTokensFound: footerTokens.every((token) => containsTokenStrict(pdfText.allText, token)),
    perPageFooterChecks,
    allPerPageFooterTokensFound,
    perPageHeaderChecks,
    allPerPageHeaderTokensFound,
    pdfPageCount: pdfText.pageCount,
  };
};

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

    const runReports = [];
    const allReviewNeeded = [];

    for (let runIndex = 0; runIndex < REPEAT_COUNT; runIndex += 1) {
      const runStartedAt = Date.now();
      const results = [];
      const shouldCaptureArtifacts = runIndex === REPEAT_COUNT - 1;

      for (const fixture of FIXTURES) {
        const url = `${BASE_URL}/?fixture=${fixture}&mode=paged&capture=1`;
        await page.goto(url, { waitUntil: 'networkidle' });
        await page.waitForTimeout(1200);
        const sheetCount = await page.locator('.a4-sheet').count();
        const unifiedMode = sheetCount === 0;
        if (unifiedMode) {
          await page.waitForSelector('.ql-editor', { timeout: 5000 });
        } else {
          await page.waitForSelector('.a4-sheet', { timeout: 5000 });
        }

        const pageCount = unifiedMode
          ? await page.evaluate(() => {
              const editor = document.querySelector('.ql-editor');
              if (!editor) return 1;
              const pxPerPage = (297 - 25 - 25) * (96 / 25.4);
              return Math.max(1, Math.ceil(editor.scrollHeight / pxPerPage));
            })
          : await page.locator('.a4-sheet').count();
        const expectedRange = EXPECTED_PAGE_RANGES[fixture];
        const inRange =
          expectedRange &&
          pageCount >= expectedRange.min &&
          pageCount <= expectedRange.max;

        const pageMeta = unifiedMode
          ? Array.from({ length: pageCount }).map((_, idx) => ({
              hasHeader: false,
              hasFooter: false,
              headerLeft: '',
              headerRight: '',
              footerLeft: '',
              footerRight: `${idx + 1}`,
            }))
          : await page.locator('.a4-sheet').evaluateAll((nodes) =>
              nodes.map((node) => {
                const header = node.querySelector('.a4-sheet-header');
                const footer = node.querySelector('.a4-sheet-footer');
                const headerSpans = header ? Array.from(header.querySelectorAll('span')) : [];
                const footerSpans = footer ? Array.from(footer.querySelectorAll('span')) : [];

                return {
                  hasHeader: Boolean(header),
                  hasFooter: Boolean(footer),
                  headerLeft: headerSpans[0]?.textContent?.trim() || '',
                  headerRight: headerSpans[1]?.textContent?.trim() || '',
                  footerLeft: footerSpans[0]?.textContent?.trim() || '',
                  footerRight: footerSpans[1]?.textContent?.trim() || '',
                };
              })
            );

        const layoutChecks = unifiedMode
          ? {
              headerZonePresentOnAllPages: true,
              footerZonePresentOnAllPages: true,
              pageNumbersDetected: pageCount,
              pageNumbersSequential: true,
            }
          : collectLayoutChecks(pageMeta);
        const screenshotPath = path.join(outDir, `${fixture}.png`);
        const pdfPath = path.join(outDir, `${fixture}.pdf`);

        if (shouldCaptureArtifacts) {
          const printArea = page.locator('.print-area');
          await printArea.screenshot({ path: screenshotPath });
          await page.pdf({ path: pdfPath, format: 'A4', printBackground: true });
        }

        const pdfTextChecks = shouldCaptureArtifacts
          ? collectPdfTokenChecks(await extractPdfText(pdfPath), pageMeta)
          : null;

        const pdfChecksPass = unifiedMode || !pdfTextChecks
          || (
            pdfTextChecks.allFooterTokensFound
            && pdfTextChecks.allPerPageFooterTokensFound
            && pdfTextChecks.allPerPageHeaderTokensFound
            && pdfTextChecks.pdfPageCount === pageCount
          );
        const parityPass = inRange && pdfChecksPass;

        const result = {
          fixture,
          url,
          pageCount,
          expectedRange,
          parityStatus: parityPass ? 'pass' : 'review-needed',
          renderMode: unifiedMode ? 'unified-editor' : 'paged-preview',
          layoutChecks,
          pdfTextChecks,
          pageMeta,
          screenshotPath: shouldCaptureArtifacts ? path.relative(process.cwd(), screenshotPath) : null,
          pdfPath: shouldCaptureArtifacts ? path.relative(process.cwd(), pdfPath) : null,
        };
        results.push(result);
      }

      const runDurationMs = Date.now() - runStartedAt;
      runReports.push({ run: runIndex + 1, durationMs: runDurationMs, results });
      allReviewNeeded.push(...results.filter((result) => result.parityStatus !== 'pass').map((result) => result.fixture));
    }

    await browser.close();

    const latestRun = runReports[runReports.length - 1];
    const pageCountsByFixture = new Map();
    for (const runReport of runReports) {
      for (const fixtureResult of runReport.results) {
        if (!pageCountsByFixture.has(fixtureResult.fixture)) {
          pageCountsByFixture.set(fixtureResult.fixture, []);
        }
        pageCountsByFixture.get(fixtureResult.fixture).push(fixtureResult.pageCount);
      }
    }

    const unstableFixtures = Array.from(pageCountsByFixture.entries())
      .filter(([, pageCounts]) => new Set(pageCounts).size > 1)
      .map(([fixture, pageCounts]) => ({ fixture, pageCounts }));
    const durationMs = runReports.map((runReport) => runReport.durationMs);
    const durationTotal = durationMs.reduce((sum, value) => sum + value, 0);
    const summary = {
      repeatCount: REPEAT_COUNT,
      fixtures: FIXTURES,
      runDurationsMs: durationMs,
      durationMinMs: Math.min(...durationMs),
      durationMaxMs: Math.max(...durationMs),
      durationAvgMs: Number((durationTotal / durationMs.length).toFixed(2)),
      unstableFixtures,
    };

    const reportPath = path.join(outDir, 'parity-results.json');
    const runsPath = path.join(outDir, 'parity-runs.json');
    const summaryPath = path.join(outDir, 'parity-summary.json');
    await fs.writeFile(reportPath, JSON.stringify(latestRun.results, null, 2), 'utf-8');
    await fs.writeFile(runsPath, JSON.stringify(runReports, null, 2), 'utf-8');
    await fs.writeFile(summaryPath, JSON.stringify(summary, null, 2), 'utf-8');
    const reviewNeeded = latestRun.results.filter((r) => r.parityStatus !== 'pass');
    console.log(`Parity capture complete. Results: ${path.relative(process.cwd(), reportPath)}`);
    console.log(`Run summary: ${path.relative(process.cwd(), summaryPath)}`);
    if (reviewNeeded.length) {
      console.log(`Fixtures requiring review: ${reviewNeeded.map((r) => r.fixture).join(', ')}`);
    }
    if (summary.unstableFixtures.length) {
      console.log(`Unstable fixtures across repeated runs: ${summary.unstableFixtures.map((item) => item.fixture).join(', ')}`);
    }
    if (FAIL_ON_REVIEW && (allReviewNeeded.length || summary.unstableFixtures.length)) {
      throw new Error('Parity CI failed: one or more fixtures are review-needed or unstable.');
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
