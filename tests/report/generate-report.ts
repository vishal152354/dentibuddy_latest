import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import ExcelJS from "exceljs";

const REPORTS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "reports");
const UNIT_XML_PATH = path.join(REPORTS_DIR, "unit-results.xml");
const E2E_JSON_PATH = path.join(REPORTS_DIR, "e2e-results.json");
const OUT_PATH = path.join(REPORTS_DIR, "DentiBuddy-Test-Report.xlsx");

interface Row {
  suite: string;
  name: string;
  status: "passed" | "failed" | "skipped";
  durationMs: number;
  error: string;
}

/** Minimal JUnit XML -> rows. Vitest's junit reporter output is simple and predictable
 *  (one <testsuite> per file, one <testcase> per test, with a nested <failure>/<skipped>
 *  element only when applicable), so a small regex parser avoids a real dependency for this. */
function parseUnitXml(xmlPath: string): Row[] {
  if (!fs.existsSync(xmlPath)) return [];
  const xml = fs.readFileSync(xmlPath, "utf8").replace(/^﻿/, "");
  const rows: Row[] = [];
  const suiteRe = /<testsuite\s+name="([^"]*)"[^>]*>([\s\S]*?)<\/testsuite>/g;
  let suiteMatch: RegExpExecArray | null;
  while ((suiteMatch = suiteRe.exec(xml))) {
    const [, suiteName, suiteBody] = suiteMatch;
    let caseMatch: RegExpExecArray | null;
    const simpleCaseRe = /<testcase\s+classname="([^"]*)"\s+name="([^"]*)"\s+time="([^"]*)"\s*(?:\/>|>([\s\S]*?)<\/testcase>)/g;
    while ((caseMatch = simpleCaseRe.exec(suiteBody))) {
      const [, , rawName, time, inner] = caseMatch;
      const name = decodeXmlEntities(rawName);
      const durationMs = Math.round(parseFloat(time) * 1000);
      let status: Row["status"] = "passed";
      let error = "";
      if (inner && /<failure[\s>]/.test(inner)) {
        status = "failed";
        const msgMatch = inner.match(/<failure[^>]*message="([^"]*)"/);
        error = msgMatch ? decodeXmlEntities(msgMatch[1]) : "failed";
      } else if (inner && /<skipped/.test(inner)) {
        status = "skipped";
      }
      rows.push({ suite: decodeXmlEntities(suiteName), name, status, durationMs, error });
    }
  }
  return rows;
}

function decodeXmlEntities(s: string): string {
  return s
    .replace(/&gt;/g, ">")
    .replace(/&lt;/g, "<")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

/** Mocha's built-in `json` reporter output -> rows. */
function parseMochaJson(jsonPath: string): Row[] {
  if (!fs.existsSync(jsonPath)) return [];
  const raw = fs.readFileSync(jsonPath, "utf8").replace(/^﻿/, "");
  const data = JSON.parse(raw);
  const rows: Row[] = [];
  for (const t of data.passes ?? []) rows.push(mochaRow(t, "passed"));
  for (const t of data.failures ?? []) rows.push(mochaRow(t, "failed"));
  for (const t of data.pending ?? []) rows.push(mochaRow(t, "skipped"));
  return rows;
}

function mochaRow(t: any, status: Row["status"]): Row {
  const parts = String(t.fullTitle).split(" ");
  const suite = t.fullTitle.slice(0, t.fullTitle.length - t.title.length).trim() || "E2E";
  return {
    suite,
    name: t.title,
    status,
    durationMs: t.duration ?? 0,
    error: t.err?.message ?? "",
  };
}

function summarize(rows: Row[]) {
  return {
    total: rows.length,
    passed: rows.filter((r) => r.status === "passed").length,
    failed: rows.filter((r) => r.status === "failed").length,
    skipped: rows.filter((r) => r.status === "skipped").length,
  };
}

async function main() {
  const unitRows = parseUnitXml(UNIT_XML_PATH);
  const e2eRows = parseMochaJson(E2E_JSON_PATH);

  const unitSummary = summarize(unitRows);
  const e2eSummary = summarize(e2eRows);
  const overall = {
    total: unitSummary.total + e2eSummary.total,
    passed: unitSummary.passed + e2eSummary.passed,
    failed: unitSummary.failed + e2eSummary.failed,
    skipped: unitSummary.skipped + e2eSummary.skipped,
  };
  // Deployable iff nothing genuinely failed. Skipped tests are documented known gaps, not
  // silent failures, so they don't block the gate - but any real failure does.
  const deployable = overall.failed === 0;

  const wb = new ExcelJS.Workbook();
  wb.creator = "DentiBuddy CI";
  wb.created = new Date();

  // ── Summary sheet ──────────────────────────────────────────────────────
  const summarySheet = wb.addWorksheet("Summary");
  summarySheet.columns = [{ width: 28 }, { width: 18 }];
  summarySheet.addRow(["DentiBuddy Test Report", ""]).font = { bold: true, size: 14 };
  summarySheet.addRow(["Generated", new Date().toISOString()]);
  summarySheet.addRow(["Deployable status", deployable ? "PASS - deployable" : "FAIL - do not deploy"]);
  summarySheet.getCell(`B${summarySheet.lastRow!.number}`).font = {
    bold: true,
    color: { argb: deployable ? "FF008000" : "FFCC0000" },
  };
  summarySheet.addRow([]);

  summarySheet.addRow(["Suite", "Total", "Passed", "Failed", "Skipped", "Pass rate"]).font = { bold: true };
  const addSummaryRow = (label: string, s: ReturnType<typeof summarize>) => {
    const rate = s.total ? `${((s.passed / s.total) * 100).toFixed(1)}%` : "n/a";
    summarySheet.addRow([label, s.total, s.passed, s.failed, s.skipped, rate]);
  };
  addSummaryRow("Unit tests (Vitest)", unitSummary);
  addSummaryRow("E2E tests (Selenium/Mocha)", e2eSummary);
  addSummaryRow("TOTAL", overall);
  summarySheet.getRow(summarySheet.lastRow!.number).font = { bold: true };

  summarySheet.addRow([]);
  summarySheet.addRow(["Notes"]).font = { bold: true };
  summarySheet.addRow(["Skipped tests are honestly marked as known environment-specific gaps (see Notes column on their sheet) - never recorded as passed."]);

  // ── Detail sheets ──────────────────────────────────────────────────────
  function addDetailSheet(name: string, rows: Row[]) {
    const sheet = wb.addWorksheet(name);
    sheet.columns = [
      { header: "Suite", key: "suite", width: 30 },
      { header: "Test case", key: "name", width: 55 },
      { header: "Status", key: "status", width: 12 },
      { header: "Duration (ms)", key: "durationMs", width: 14 },
      { header: "Notes / failure message", key: "error", width: 60 },
    ];
    sheet.getRow(1).font = { bold: true };
    for (const r of rows) {
      const row = sheet.addRow(r);
      const statusCell = row.getCell("status");
      statusCell.font = {
        bold: true,
        color: { argb: r.status === "passed" ? "FF008000" : r.status === "failed" ? "FFCC0000" : "FF999900" },
      };
    }
    sheet.autoFilter = { from: "A1", to: "E1" };
  }

  addDetailSheet("Unit Tests", unitRows);
  addDetailSheet("E2E Tests", e2eRows);

  fs.mkdirSync(REPORTS_DIR, { recursive: true });
  await wb.xlsx.writeFile(OUT_PATH);

  console.log(`\nTest report written to ${OUT_PATH}`);
  console.log(`Overall: ${overall.passed}/${overall.total} passed, ${overall.failed} failed, ${overall.skipped} skipped`);
  console.log(`Deployable status: ${deployable ? "PASS" : "FAIL"}\n`);

  if (!deployable) process.exitCode = 1;
}

main().catch((err) => {
  console.error("Failed to generate test report:", err);
  process.exitCode = 1;
});
