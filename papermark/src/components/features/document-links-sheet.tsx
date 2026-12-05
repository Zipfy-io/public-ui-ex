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
 * Clone-authored fold of the upstream `components/links/link-sheet/` cluster
 * (40+ files at pin `ed19717` — link configuration, advanced controls,
 * watermark/email restrictions, per-target variants). The clone keeps the
 * sheet chrome and the core settings the mock link schema can drive:
 * name, general/email-required audience, download + notification toggles,
 * expiry password/email protection, and archiving — created through
 * `createLink` / patched through `updateLinkSettings` (~300ms each).
 */

interface DocumentLinksSheetProps {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  /** Document the sheet creates links on. */
  documentId: string;
  /** When set, the sheet edits that link instead of creating a new one. */
  link?: DocumentLink | null;
  /** Called after a successful create/update (parent refresh hook). */
  onSaved?: () => void;
}

export function DocumentLinksSheet({
  isOpen,
  setIsOpen,
  documentId,
  link,
  onSaved,
}: DocumentLinksSheetProps) {
  const isEditing = link !== null && link !== undefined;
  const [name, setName] = useState("");
  const [audienceType, setAudienceType] = useState<LinkAudienceType>("GENERAL");
  const [emailProtected, setEmailProtected] = useState(false);
  const [allowDownload, setAllowDownload] = useState(false);
  const [enableNotification, setEnableNotification] = useState(false);
  const [isArchived, setIsArchived] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setName(link?.name ?? "");
    setAudienceType(link?.audienceType ?? "GENERAL");
    setEmailProtected(link?.emailProtected ?? false);
    setAllowDownload(link?.allowDownload ?? false);
    setEnableNotification(link?.enableNotification ?? false);
    setIsArchived(link?.isArchived ?? false);
  }, [isOpen, link]);

  const handleSave = async () => {
    const store = useDocumentsStore.getState();
    setSaving(true);
    try {
      if (isEditing && link) {
        await store.updateLinkSettings(link.id, {
          name: name.trim() || "Untitled Link",
          audienceType,
          emailProtected,
          allowDownload,
          enableNotification,
          isArchived,
        });
        toast.success("Link updated");
      } else {
        await store.createLink(documentId, {
          name: name.trim() || "Untitled Link",
          audienceType,
          emailProtected,
          allowDownload,
          enableNotification,
        });
        toast.success("Link created");
      }
      onSaved?.();
      setIsOpen(false);
    } catch {
      toast.error("Failed to save the link. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetContent className="flex flex-col space-y-4 overflow-y-auto p-4 sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{isEditing ? "Edit Link" : "Create Link"}</SheetTitle>
        </SheetHeader>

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
          <Label>Audience</Label>
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant={audienceType === "GENERAL" ? "secondary" : "outline"}
              className="h-9 text-sm"
              onClick={() => setAudienceType("GENERAL")}
            >
              General
            </Button>
            <Button
              type="button"
              variant={audienceType === "EMAIL_REQUIRED" ? "secondary" : "outline"}
              className="h-9 text-sm"
              onClick={() => setAudienceType("EMAIL_REQUIRED")}
            >
              Email required
            </Button>
          </div>
        </div>

        <div className="space-y-3 rounded-lg border p-3">
          <div className="flex items-center justify-between">
            <Label htmlFor="link-email-protection" className="text-sm">
              Email protection
            </Label>
            <Switch
              id="link-email-protection"
              checked={emailProtected}
              onCheckedChange={setEmailProtected}
            />
          </div>
          <div className="flex items-center justify-between">
            <Label htmlFor="link-allow-download" className="text-sm">
              Allow download
            </Label>
            <Switch
              id="link-allow-download"
              checked={allowDownload}
              onCheckedChange={setAllowDownload}
            />
          </div>
          <div className="flex items-center justify-between">
            <Label htmlFor="link-notifications" className="text-sm">
              Enable notifications
            </Label>
            <Switch
              id="link-notifications"
              checked={enableNotification}
              onCheckedChange={setEnableNotification}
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

        <div className="mt-auto flex items-center justify-end gap-x-2">
          <Button variant="outline" onClick={() => setIsOpen(false)}>
            Cancel
          </Button>
          <Button onClick={() => void handleSave()} disabled={saving}>
            {saving ? "Saving..." : isEditing ? "Save changes" : "Create Link"}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
