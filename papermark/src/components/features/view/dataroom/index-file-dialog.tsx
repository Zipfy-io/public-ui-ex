"use client";

/**
 * @file src/components/features/view/dataroom/index-file-dialog.tsx
 * @description 1:1 port of upstream
 * `components/view/dataroom/index-file-dialog.tsx` (pin `ed19717`). The
 * `/api/links/generate-index` POST severs to a deterministic client-side
 * index artifact generator (real Blob download — the same fold the export
 * engine uses); `IndexFileFormat` folds to a module-local union (the absent
 * `lib/types/index-file` enum).
 */
import { useState } from "react";

import {
  FileJson,
  FileSlidersIcon,
  FileSpreadsheet,
  FileText,
} from "lucide-react";
import { toast } from "sonner";

import { useAnalytics } from "@/lib/analytics";
import { simulateAsync } from "@/mocks/simulate-async";
import { useViewerTranslation } from "@/lib/viewer-i18n";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

/** Upstream `lib/types/index-file` export formats. */
type IndexFileFormat = "excel" | "csv" | "json";

interface IndexFileRow {
  index: string;
  name: string;
  type: string;
}

interface IndexFileDialogProps {
  linkId: string;
  viewId: string;
  disabled?: boolean;
  dataroomId: string;
  viewerEmail?: string;
  viewerId?: string;
  isPreview?: boolean;
  /** Optional className applied to the trigger button so callers can override
   *  the default outline styling (e.g. theme it to a viewer surface color). */
  triggerClassName?: string;
}

/** Build the deterministic index rows for the mock artifact. */
function buildIndexFileRows(): IndexFileRow[] {
  return [
    { index: "01", name: "Company Overview", type: "pdf" },
    { index: "02", name: "Financials", type: "excel" },
    { index: "03", name: "Pitch Deck", type: "slides" },
    { index: "04", name: "Legal Documents", type: "pdf" },
  ];
}

/** Serialize the index artifact — real client-side document generation. */
function buildIndexFileArtifact(
  format: IndexFileFormat,
  dataroomId: string,
): { blob: Blob; filename: string } {
  const rows = buildIndexFileRows();

  if (format === "json") {
    const payload = JSON.stringify(
      { dataroomId, generatedAt: new Date().toISOString(), items: rows },
      null,
      2,
    );
    return {
      blob: new Blob([payload], { type: "application/json" }),
      filename: "dataroom-index.json",
    };
  }

  if (format === "csv") {
    const csv = [
      "Index,Name,Type",
      ...rows.map((row) => `${row.index},"${row.name}",${row.type}`),
    ].join("\n");
    return {
      blob: new Blob([csv], { type: "text/csv" }),
      filename: "dataroom-index.csv",
    };
  }

  // SpreadsheetML 2003 workbook — opens natively in Excel/Sheets.
  const sheetXml = [
    '<?xml version="1.0"?>',
    '<?mso-application progid="Excel.Sheet"?>',
    '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">',
    "<Worksheet ss:Name=\"Index\"><Table>",
    "<Row><Cell><Data ss:Type=\"String\">Index</Data></Cell><Cell><Data ss:Type=\"String\">Name</Data></Cell><Cell><Data ss:Type=\"String\">Type</Data></Cell></Row>",
    ...rows.map(
      (row) =>
        `<Row><Cell><Data ss:Type="String">${row.index}</Data></Cell><Cell><Data ss:Type="String">${row.name}</Data></Cell><Cell><Data ss:Type="String">${row.type}</Data></Cell></Row>`,
    ),
    "</Table></Worksheet></Workbook>",
  ].join("\n");
  return {
    blob: new Blob([sheetXml], {
      type: "application/vnd.ms-excel",
    }),
    filename: "dataroom-index.xls",
  };
}

export default function IndexFileDialog({
  linkId,
  viewId,
  disabled = false,
  dataroomId,
  viewerEmail,
  viewerId,
  isPreview,
  triggerClassName,
}: IndexFileDialogProps) {
  const { t } = useViewerTranslation("dataroom");
  const [isLoading, setIsLoading] = useState(false);
  const [selectedFormat, setSelectedFormat] =
    useState<IndexFileFormat>("excel");
  const [isOpen, setIsOpen] = useState(false);
  const analytics = useAnalytics();

  const handleGenerateIndex = async () => {
    if (isPreview) {
      toast.error(
        t(
          "indexFile.previewDisabled",
          "Generating an index file isn't available in preview mode.",
        ),
      );
      return;
    }

    if (!linkId) {
      toast.error(t("indexFile.genericError", "Something went wrong. Please try again."));
      return;
    }

    try {
      setIsLoading(true);

      // Severed `/api/links/generate-index` — deterministic artifact mint.
      const artifact = await simulateAsync(() =>
        buildIndexFileArtifact(selectedFormat, dataroomId),
      );
      analytics.identify(viewerEmail);
      analytics.capture("Generated Index File by visitor", {
        linkId: linkId,
        dataroomId: dataroomId,
        linkType: "dataroom",
        viewerId: viewerId,
        viewerEmail: viewerEmail,
        format: selectedFormat,
        viewId: viewId,
      });

      const url = window.URL.createObjectURL(artifact.blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = artifact.filename;
      link.rel = "noopener noreferrer";
      document.body.appendChild(link);
      link.click();

      setTimeout(() => {
        window.URL.revokeObjectURL(url);
        document.body.removeChild(link);
      }, 100);

      toast.success(t("indexFile.successToast", "Index file generated successfully"));
      setIsOpen(false);
    } catch (error) {
      console.error("Error generating index:", error);
      toast.error(
        error instanceof Error ? error.message : t("indexFile.errorToast", "Failed to generate index"),
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenChange = (open: boolean) => {
    if (open && isPreview) {
      toast.error(
        t(
          "indexFile.previewDisabled",
          "Generating an index file isn't available in preview mode.",
        ),
      );
      return;
    }
    setIsOpen(open);
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          disabled={disabled}
          className={triggerClassName}
        >
          <FileSlidersIcon />
          {t("indexFile.trigger", "Generate Index File")}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("indexFile.title", "Generate Dataroom Index File")}</DialogTitle>
          <DialogDescription>{t("indexFile.description", "Select a format to generate the index file.")}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="space-y-2">
            <h4 className="text-sm font-medium">
              {t("indexFile.selectFormat", "Select Format")}
            </h4>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant={selectedFormat === "excel" ? "default" : "outline"}
                onClick={() => {
                  setSelectedFormat("excel");
                }}
                className="justify-start"
                size="sm"
              >
                <FileSpreadsheet className="mr-2 h-4 w-4" />
                Excel
              </Button>
              <Button
                variant={selectedFormat === "csv" ? "default" : "outline"}
                onClick={() => setSelectedFormat("csv")}
                className="justify-start"
                size="sm"
              >
                <FileText className="mr-2 h-4 w-4" />
                CSV
              </Button>
              <Button
                variant={selectedFormat === "json" ? "default" : "outline"}
                onClick={() => setSelectedFormat("json")}
                className="justify-start"
                size="sm"
              >
                <FileJson className="mr-2 h-4 w-4" />
                JSON
              </Button>
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button
            onClick={handleGenerateIndex}
            disabled={isLoading || disabled}
          >
            {isLoading ? t("indexFile.generating", "Generating...") : t("indexFile.generate", "Generate")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
