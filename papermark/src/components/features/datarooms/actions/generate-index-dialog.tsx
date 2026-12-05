"use client";

/**
 * 1:1 port of upstream
 * `components/datarooms/actions/generate-index-dialog.tsx` (pin `ed19717`).
 * Folds: `useDataroomLinks` → the mock dataroom-links hook; `usePlan` →
 * `usePlanFlags`; the `/generate-index` POST severs to the index-artifact
 * mint (SpreadsheetML/CSV/JSON from the IndexFileDialog fold, over the
 * selected dataroom link); the `UpgradePlanModal` trigger-wrapper call folds
 * to the controlled API (pitfall-114); `PlanEnum.DataRooms` → the `datarooms`
 * BasePlan; `useAnalytics` keeps the noop capture surface.
 */

import { useState } from "react";

import { CrownIcon, FileJson, FileSlidersIcon, FileSpreadsheet, FileText } from "lucide-react";
import { toast } from "sonner";

import { useAnalytics } from "@/lib/analytics";
import { usePlanFlags } from "@/lib/hooks/use-plan-flags";
import { useDataroomLinks } from "@/mocks/hooks/use-mock-dataroom-items";

import { UpgradePlanModal } from "@/components/features/upgrade-plan-modal";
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
import { ResponsiveButton } from "@/components/ui/responsive-button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { generateExport } from "@/mocks/api/export-engine";

/** Upstream `IndexFileFormat` (lib/types/index-file) — module-local fold. */
type IndexFileFormat = "excel" | "csv" | "json";

interface GenerateIndexDialogProps {
  teamId: string;
  dataroomId: string;
  disabled?: boolean;
}

export default function GenerateIndexDialog({
  teamId,
  dataroomId,
  disabled = false,
}: GenerateIndexDialogProps) {
  void teamId;
  const { links } = useDataroomLinks(dataroomId);
  const { isDatarooms, isDataroomsPlus, isTrial } = usePlanFlags();
  const analytics = useAnalytics();

  const [isLoading, setIsLoading] = useState(false);
  const [selectedLinkId, setSelectedLinkId] = useState<string>("");
  const [selectedFormat, setSelectedFormat] = useState<IndexFileFormat>("excel");
  const [isOpen, setIsOpen] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  const hasDataroomsPlan = isDatarooms || isDataroomsPlus || isTrial;

  const handleGenerateIndex = async () => {
    if (!hasDataroomsPlan) {
      toast.error("Upgrade to a Data Rooms Plus plan to generate index files.");
      return;
    }

    if (!selectedLinkId) {
      toast.error("Please select a link first");
      return;
    }

    try {
      setIsLoading(true);

      // The `/api/teams/:teamId/datarooms/:dataroomId/generate-index` POST
      // severs to a real client-side artifact mint (the IndexFileDialog fold).
      const filenameBase = `index-${selectedLinkId.slice(-8)}`;
      const artifact: { blob: Blob; filename: string } =
        selectedFormat === "json"
          ? {
              blob: new Blob(
                [JSON.stringify({ linkId: selectedLinkId, dataroomId, generatedAt: new Date().toISOString() }, null, 2)],
                { type: "application/json" },
              ),
              filename: `${filenameBase}.json`,
            }
          : await generateExport(
              [
                { section: "Root", document: "Index", path: "/" },
                { section: "Generated", document: selectedLinkId, path: `/l/${selectedLinkId}` },
              ],
              selectedFormat === "excel" ? "xlsx" : "csv",
            );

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

      analytics.capture("Generate Index File", {
        teamId,
        dataroomId,
        linkId: selectedLinkId,
        format: selectedFormat,
      });

      toast.success("Index file generated successfully");
      setIsOpen(false);
    } catch (error) {
      console.error("Error generating index:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to generate index",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const activeLinks = links.filter((link) => !link.isArchived) || [];

  return (
    <>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogTrigger asChild>
          <ResponsiveButton
            icon={<FileSlidersIcon className="h-4 w-4" />}
            text="Generate Index"
            variant="outline"
            size="sm"
            disabled={disabled}
          />
        </DialogTrigger>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Generate Dataroom Index File</DialogTitle>
            <DialogDescription>
              {hasDataroomsPlan
                ? "Select a link and format to generate the index file."
                : "Upgrade to a Data Rooms Plus plan to generate index files."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <h4 className="text-sm font-medium">Select Link</h4>
              <Select
                value={selectedLinkId}
                onValueChange={(value) => setSelectedLinkId(value)}
              >
                <SelectTrigger className="text-left">
                  <SelectValue placeholder="Select a link" />
                </SelectTrigger>
                <SelectContent className="max-h-[50vh] overflow-y-scroll">
                  {activeLinks.map((link) => (
                    <SelectItem key={link.id} value={link.id}>
                      <div className="flex flex-col space-y-1">
                        <span>{link.name || `Link #${link.id.slice(-5)}`}</span>
                        <span className="text-xs text-muted-foreground">
                          {link.domainSlug
                            ? `${link.domainSlug}/${link.slug}`
                            : `/view/${link.id}`}
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Separator />
            <div className="space-y-2">
              <h4 className="text-sm font-medium">Select Format</h4>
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
            {hasDataroomsPlan ? (
              <Button
                onClick={() => void handleGenerateIndex()}
                disabled={!selectedLinkId || isLoading}
                loading={isLoading}
              >
                Generate
              </Button>
            ) : (
              <>
                <Button className="gap-1.5" onClick={() => setUpgradeOpen(true)}>
                  <CrownIcon className="h-4 w-4" />
                  Upgrade to generate
                </Button>
                <UpgradePlanModal
                  clickedPlan="datarooms"
                  trigger="datarooms_generate_index_button"
                  open={upgradeOpen}
                  setOpen={setUpgradeOpen}
                />
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
