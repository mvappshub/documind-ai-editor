import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:4173';
const START_SERVER = process.env.START_SERVER !== '0';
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

const outDir = path.resolve('.snapshots/preflight');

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

    const fixtureReports = [];
    for (const fixture of FIXTURES) {
      const url = `${BASE_URL}/?fixture=${fixture}`;
      console.log(`Auditing fixture: ${fixture}`);
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('.ql-editor', { timeout: 6000 });
      await page.waitForTimeout(1200);

      const issues = await page.evaluate(() => {
        const cards = Array.from(document.querySelectorAll('aside .rounded-lg.border.border-amber-200'));
        return cards.map((card) => {
          const normalizeType = (raw) => raw.toLowerCase().replace(/\s+/g, '_').trim();
          const typeEl = card.querySelector('.text-xs');
          const messageEl = card.querySelector('p.text-sm');
          const pageEl = Array.from(card.querySelectorAll('span')).find((el) => /Strana\s+\d+/.test(el.textContent || ''));
          const excerptEl = card.querySelector('p.text-xs');

          const pageMatch = (pageEl?.textContent || '').match(/(\d+)/);
          return {
            type: normalizeType(typeEl?.textContent || 'unknown'),
            page: pageMatch ? Number(pageMatch[1]) : 1,
            message: (messageEl?.textContent || '').trim(),
            excerpt: (excerptEl?.textContent || '').replace(/^"|"$/g, '').trim(),
          };
        });
      });

      fixtureReports.push({
        fixture,
        issueCount: issues.length,
        issues,
      });
    }

    await browser.close();

    const typeCounts = new Map();
    for (const report of fixtureReports) {
      for (const issue of report.issues) {
        typeCounts.set(issue.type, (typeCounts.get(issue.type) || 0) + 1);
      }
    }

    const summary = {
      fixtures: fixtureReports.length,
      fixturesWithIssues: fixtureReports.filter((report) => report.issueCount > 0).length,
      totalIssues: fixtureReports.reduce((sum, report) => sum + report.issueCount, 0),
      issueTypes: Array.from(typeCounts.entries())
        .map(([type, count]) => ({ type, count }))
        .sort((a, b) => b.count - a.count),
      fixtureReports,
    };

    const reportPath = path.join(outDir, 'preflight-audit.json');
    await fs.writeFile(reportPath, JSON.stringify(summary, null, 2), 'utf-8');
    console.log(`Preflight audit complete: ${path.relative(process.cwd(), reportPath)}`);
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
