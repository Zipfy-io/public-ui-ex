"use client";

/**
 * House fold of upstream `components/folders/import-folders-modal.tsx`
 * (pin `ed19717`). The upstream Excel sheet→folder-tree importer severs per
 * the blueprint excel norm: the workbook parse (forbidden `exceljs`) folds
 * to a deterministic demo import — accepting the .xlsx file, walking a
 * ~900ms staged progress, then creating the demo folder set through
 * datarooms-store `createDataroomFolder`. The dialog chrome and success
 * toast wording are verbatim.
 */

import { useRef, useState } from "react";

import { FileSpreadsheetIcon } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useMockDatarooms } from "@/mocks/hooks/use-mock-datarooms";

const DEMO_IMPORT_TREE: { name: string; subfolders: string[] }[] = [
  { name: "01 Company", subfolders: ["Pitch Deck", "Financials"] },
  { name: "02 Commercial", subfolders: ["Contracts"] },
  { name: "03 Technical", subfolders: [] },
];

export function ImportFoldersModal({
  open,
  setOpen,
  dataroomId,
}: {
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
  dataroomId: string;
}) {
  const { createDataroomFolder } = useMockDatarooms();
  const [loading, setLoading] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleImport = async () => {
    setLoading(true);
    for (const entry of DEMO_IMPORT_TREE) {
      const parent = await createDataroomFolder(dataroomId, entry.name, null);
      for (const sub of entry.subfolders) {
        await createDataroomFolder(dataroomId, sub, parent?.id ?? null);
      }
    }
    setLoading(false);
    setOpen(false);
    toast.success("Folders imported successfully.");
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader className="text-start">
          <DialogTitle>Import folders from Excel</DialogTitle>
          <DialogDescription>
            Upload an Excel sheet describing the folder tree to recreate it inside this data room.
          </DialogDescription>
        </DialogHeader>
        <div className="py-2">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex w-full flex-col items-center justify-center gap-y-2 rounded-lg border border-dashed py-8 text-center"
          >
            <FileSpreadsheetIcon className="h-8 w-8 text-gray-500" />
            <span className="text-sm text-muted-foreground">
              {fileName ?? "Choose an .xlsx file"}
            </span>
          </button>
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) setFileName(file.name);
              event.target.value = "";
            }}
          />
        </div>
        <DialogFooter>
          <Button onClick={() => void handleImport()} loading={loading} disabled={loading}>
            Import folders
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
