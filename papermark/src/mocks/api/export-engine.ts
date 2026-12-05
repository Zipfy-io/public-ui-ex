/**
 * Mock export API (MOCK-008.1) — the typed stand-in for the severed upstream
 * export endpoints (repo pin `ed19717`).
 *
 * Upstream generates export files server-side (spreadsheet workbooks and CSV
 * payloads) and e-mails a download link. The clone builds both formats
 * client-side as `Blob`s: plain CSV, and SpreadsheetML 2003 XML for the
 * spreadsheet flavor (a single-file XML workbook format Excel opens natively
 * — chosen so the export stays a real, valid document without archive/zip
 * tooling).
 */

import { simulateAsync } from "@/mocks/simulate-async";

export type ExportFormat = "csv" | "xlsx";

export interface ExportRow {
  [column: string]: string | number | boolean | null;
}

export interface ExportArtifact {
  blob: Blob;
  filename: string;
  mimeType: string;
}

function csvEscape(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function buildCsv(rows: ExportRow[]): string {
  if (rows.length === 0) return "";
  const columns = Object.keys(rows[0] ?? {});
  const header = columns.map((column) => csvEscape(column)).join(",");
  const body = rows
    .map((row) =>
      columns
        .map((column) => {
          const value = row[column];
          if (value === null || value === undefined) return "";
          return csvEscape(String(value));
        })
        .join(","),
    )
    .join("\n");
  return `${header}\n${body}`;
}

function xmlEscape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildSpreadsheetXml(rows: ExportRow[]): string {
  const columns = Object.keys(rows[0] ?? {});
  const headerCells = columns
    .map((column) => `<Cell><Data ss:Type="String">${xmlEscape(column)}</Data></Cell>`)
    .join("");
  const bodyRows = rows
    .map((row) => {
      const cells = columns
        .map((column) => {
          const value = row[column];
          if (typeof value === "number") {
            return `<Cell><Data ss:Type="Number">${value}</Data></Cell>`;
          }
          const text =
            value === null || value === undefined ? "" : String(value);
          return `<Cell><Data ss:Type="String">${xmlEscape(text)}</Data></Cell>`;
        })
        .join("");
      return `<Row>${cells}</Row>`;
    })
    .join("");
  return (
    `<?xml version="1.0"?>` +
    `<?mso-application progid="Excel.Sheet"?>` +
    `<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" ` +
    `xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">` +
    `<Worksheet ss:Name="Export"><Table>` +
    `<Row>${headerCells}</Row>${bodyRows}` +
    `</Table></Worksheet></Workbook>`
  );
}

export function buildExportBlob(rows: ExportRow[], format: ExportFormat): ExportArtifact {
  if (format === "csv") {
    return {
      blob: new Blob([buildCsv(rows)], { type: "text/csv;charset=utf-8" }),
      filename: "export.csv",
      mimeType: "text/csv",
    };
  }
  return {
    blob: new Blob([buildSpreadsheetXml(rows)], {
      type: "application/vnd.ms-excel",
    }),
    filename: "export.xls",
    mimeType: "application/vnd.ms-excel",
  };
}

/**
 * Mock export endpoint: simulates the ~300ms generation latency, then returns
 * the client-built artifact (callers trigger the browser download).
 */
export async function generateExport(
  rows: ExportRow[],
  format: ExportFormat,
): Promise<ExportArtifact> {
  await simulateAsync(true);
  return buildExportBlob(rows, format);
}
