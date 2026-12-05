"use client";

import { useEffect, useState } from "react";

import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { useDocumentsStore } from "@/mocks/stores/documents-store";
import type { DocumentLink, LinkAudienceType } from "@/mocks/schemas";

/**
 * House fold of the upstream `components/links/link-sheet/dataroom-link-sheet.tsx`
 * → `ee/features/permissions/components/dataroom-link-sheet.tsx` (pin
 * `ed19717`; the 43KB ee sheet carries the full granular file-permissions
 * panel). The clone keeps the sheet chrome and the dataroom-link settings
 * the mock link schema drives: name, general/email-required audience, the
 * dataroom-specific index-file + download + notification + password/email
 * protection controls, and archiving — created through `createDataroomLink`
 * / patched through `updateLinkSettings` (~300ms each).
 */

interface DataroomLinkSheetProps {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  /** Dataroom the sheet creates links on. */
  dataroomId: string;
  /** When set, the sheet edits that link instead of creating a new one. */
  link?: DocumentLink | null;
  /** Called after a successful create/update (parent refresh hook). */
  onSaved?: () => void;
}

export function DataroomLinkSheet({
  isOpen,
  setIsOpen,
  dataroomId,
  link,
  onSaved,
}: DataroomLinkSheetProps) {
  const isEditing = link !== null && link !== undefined;
  const [name, setName] = useState("");
  const [audienceType, setAudienceType] = useState<LinkAudienceType>("GENERAL");
  const [emailProtected, setEmailProtected] = useState(false);
  const [password, setPassword] = useState("");
  const [allowDownload, setAllowDownload] = useState(false);
  const [enableNotification, setEnableNotification] = useState(false);
  const [enableIndexFile, setEnableIndexFile] = useState(false);
  const [isArchived, setIsArchived] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setName(link?.name ?? "");
    setAudienceType(link?.audienceType ?? "GENERAL");
    setEmailProtected(link?.emailProtected ?? false);
    setPassword(link?.password ?? "");
    setAllowDownload(link?.allowDownload ?? false);
    setEnableNotification(link?.enableNotification ?? false);
    setEnableIndexFile(link?.enableIndexFile ?? false);
    setIsArchived(link?.isArchived ?? false);
  }, [isOpen, link]);

  const handleSave = async () => {
    const store = useDocumentsStore.getState();
    setSaving(true);
    try {
      const settings = {
        name: name.trim() || "Untitled Link",
        audienceType,
        emailProtected,
        password: emailProtected && password.trim() ? password.trim() : null,
        allowDownload,
        enableNotification,
        enableIndexFile,
        isArchived,
      };
      if (isEditing && link) {
        await store.updateLinkSettings(link.id, settings);
        toast.success("Link updated");
      } else {
        await store.createDataroomLink(dataroomId, settings);
        toast.success("Link created");
      }
      onSaved?.();
      setIsOpen(false);
    } catch {
      toast.error(isEditing ? "Failed to update link" : "Failed to create link");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetContent className="flex flex-col overflow-y-auto p-0 sm:max-w-md">
        <SheetHeader className="border-b px-5 py-4">
          <SheetTitle>{isEditing ? "Edit dataroom link" : "Create dataroom link"}</SheetTitle>
        </SheetHeader>
        <div className="flex-1 space-y-6 px-5 py-5">
          <div className="space-y-2">
            <Label htmlFor="link-name">Link name</Label>
            <Input
              id="link-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Untitled Link"
            />
          </div>

          <div className="space-y-2">
            <Label>Link access</Label>
            <div className="grid grid-cols-2 gap-2">
              {(["GENERAL", "EMAIL_REQUIRED", "GROUP"].map((option) => (
                <Button
                  key={option}
                  type="button"
                  variant={audienceType === option ? "default" : "outline"}
                  size="sm"
                  onClick={() => {
                    setAudienceType(option as LinkAudienceType);
                    if (option !== "EMAIL_REQUIRED") {
                      setEmailProtected(false);
                      setPassword("");
                    } else {
                      setEmailProtected(true);
                    }
                  }}
                >
                  {option === "GENERAL" ? "General" : option === "EMAIL_REQUIRED" ? "Email required" : "Group"}
                </Button>
              )))}
            </div>
            <p className="text-xs text-muted-foreground">
              {audienceType === "EMAIL_REQUIRED"
                ? "Visitors verify their email before entering the dataroom."
                : audienceType === "GROUP"
                  ? "Only visitors in a permitted viewer group can enter."
                  : "Anyone with the link can enter the dataroom."}
            </p>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label htmlFor="link-password" className="text-sm">
                Password protection
              </Label>
              <Switch
                id="link-password"
                checked={Boolean(password)}
                onCheckedChange={(checked) => setPassword(checked ? "dataroom" : "")}
              />
            </div>
            {Boolean(password) && (
              <Input
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="dataroom"
                aria-label="Link password"
              />
            )}
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label htmlFor="link-download" className="text-sm">
                Allow download
              </Label>
              <Switch
                id="link-download"
                checked={allowDownload}
                onCheckedChange={setAllowDownload}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="link-notification" className="text-sm">
                Email notification on view
              </Label>
              <Switch
                id="link-notification"
                checked={enableNotification}
                onCheckedChange={setEnableNotification}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="link-index-file" className="text-sm">
                Enable index file
              </Label>
              <Switch
                id="link-index-file"
                checked={enableIndexFile}
                onCheckedChange={setEnableIndexFile}
              />
            </div>
            {isEditing && (
              <div className="flex items-center justify-between">
                <Label htmlFor="link-archived" className="text-sm">
                  Archived
                </Label>
                <Switch
                  id="link-archived"
                  checked={isArchived}
                  onCheckedChange={setIsArchived}
                />
              </div>
            )}
          </div>
        </div>
        <div className="border-t px-5 py-4">
          <Button className="w-full" onClick={handleSave} loading={saving}>
            {isEditing ? "Save changes" : "Create link"}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
