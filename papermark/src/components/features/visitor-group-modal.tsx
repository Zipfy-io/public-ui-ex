"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";

import {
  ExternalLinkIcon,
  FileTextIcon,
  FolderKanbanIcon,
} from "lucide-react";
import { toast } from "sonner";

import { validateEmail } from "@/lib/utils/validate-email";
import { useVisitorGroupDetail } from "@/mocks/hooks/use-mock-analytics";
import type { VisitorGroupRecord } from "@/mocks/stores/analytics-store";
import { useMockAnalyticsStore } from "@/mocks/stores/analytics-store";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

/**
 * Visitor group modal (upstream `components/visitors/visitor-group-modal.tsx`,
 * pin `ed19717`). Create/update resolves through the analytics store's mock
 * actions; the upstream `validateList` utility folds to the local
 * `parseEmailDomainList` (comma/semicolon/newline splitting + the M2 email
 * validator + a domain guard), and the linked-documents detail derives from
 * the store kernel. Dialog chrome + copy are verbatim.
 */

/** Comma/semicolon/newline-separated email + `@domain` list parser. */
function parseEmailDomainList(input: string): {
  valid: string[];
  invalid: string[];
} {
  const entries = input
    .split(/[,\;\n]/)
    .map((entry) => entry.trim())
    .filter(Boolean);
  const valid: string[] = [];
  const invalid: string[] = [];
  for (const entry of entries) {
    if (entry.startsWith("@")) {
      const domain = entry.slice(1).toLowerCase();
      const domainValid = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(domain);
      if (domainValid) {
        valid.push(entry);
      } else {
        invalid.push(entry);
      }
      continue;
    }
    if (validateEmail(entry)) {
      valid.push(entry);
    } else {
      invalid.push(entry);
    }
  }
  return { valid, invalid };
}

export function VisitorGroupModal({
  open,
  setOpen,
  existingGroup,
}: {
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
  existingGroup?: VisitorGroupRecord | null;
}) {
  const [groupName, setGroupName] = useState<string>("");
  const [emailsInput, setEmailsInput] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const { detail: existingGroupDetails, loading: loadingGroupDetails } =
    useVisitorGroupDetail(open && existingGroup ? existingGroup.id : null);

  useEffect(() => {
    if (existingGroup) {
      setGroupName(existingGroup.name);
      setEmailsInput(existingGroup.emails.join("\n"));
    } else {
      setGroupName("");
      setEmailsInput("");
    }
  }, [existingGroup, open]);

  const validation = useMemo(
    () => parseEmailDomainList(emailsInput),
    [emailsInput],
  );

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    event.stopPropagation();

    if (!groupName || groupName.trim().length < 2) {
      toast.error("Please provide a group name with at least 2 characters.");
      return;
    }

    if (validation.invalid.length > 0) {
      toast.error(
        `Fix invalid emails or domains: ${validation.invalid
          .slice(0, 3)
          .join(", ")}${validation.invalid.length > 3 ? ", ..." : ""}`,
      );
      return;
    }

    setLoading(true);

    const emails = validation.valid;

    try {
      if (existingGroup) {
        await useMockAnalyticsStore
          .getState()
          .updateVisitorGroup(existingGroup.id, {
            name: groupName.trim(),
            emails,
          });
        toast.success("Visitor group updated successfully!");
      } else {
        await useMockAnalyticsStore.getState().createVisitorGroup({
          name: groupName.trim(),
          emails,
        });
        toast.success("Visitor group created successfully!");
      }
      setOpen(false);
    } catch (error) {
      toast.error("Error saving visitor group. Please try again.");
      console.error("Error saving visitor group:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader className="text-start">
          <DialogTitle>
            {existingGroup ? "Edit Visitor Group" : "Create Visitor Group"}
          </DialogTitle>
          <DialogDescription>
            {existingGroup
              ? "Update the group name and email list. Changes will apply to all links using this group."
              : "Create a named group of emails and domains. You can then apply this group to document and data room links."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={(event) => void handleSubmit(event)}>
          <div className="space-y-4">
            <div>
              <Label htmlFor="group-name" className="opacity-80">
                Group Name
              </Label>
              <Input
                id="group-name"
                placeholder="e.g., Series A Investors"
                className="mt-1 w-full"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="group-emails" className="opacity-80">
                Emails &amp; Domains
              </Label>
              <Textarea
                id="group-emails"
                className="mt-1 w-full focus:ring-inset"
                rows={6}
                placeholder={`Enter emails or domains separated by comma, semicolon, or new line, e.g.
investor@fund.com
partner@vc.com
@example.org`}
                value={emailsInput}
                onChange={(e) => setEmailsInput(e.target.value)}
                aria-invalid={validation.invalid.length > 0}
              />
              {validation.invalid.length > 0 ? (
                <p className="mt-1 text-xs text-destructive">
                  The following entries are not valid emails or domains and
                  must be fixed before saving:{" "}
                  <span className="font-medium">
                    {validation.invalid.slice(0, 5).join(", ")}
                    {validation.invalid.length > 5
                      ? `, and ${validation.invalid.length - 5} more`
                      : ""}
                  </span>
                </p>
              ) : (
                <p className="mt-1 text-xs text-muted-foreground">
                  Separate multiple entries with a comma, semicolon, or new
                  line. Use <code>@domain.com</code> to allow all emails from a
                  domain.
                </p>
              )}
            </div>

            {existingGroup && (
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                  Linked Documents &amp; Datarooms
                </p>
                {loadingGroupDetails ? (
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    Loading...
                  </p>
                ) : existingGroupDetails?.links?.length ? (
                  <div className="mt-1.5 space-y-1">
                    {existingGroupDetails.links.map((groupLink) => {
                      const isDataroom =
                        groupLink.linkType === "DATAROOM_LINK";
                      const entityName = isDataroom
                        ? groupLink.dataroomName
                        : groupLink.documentName;
                      const href = isDataroom
                        ? groupLink.dataroomId
                          ? `/datarooms/${groupLink.dataroomId}/documents`
                          : null
                        : groupLink.documentId
                          ? `/documents/${groupLink.documentId}`
                          : null;

                      return (
                        <div
                          key={groupLink.id}
                          className="flex items-center justify-between rounded-md border border-gray-200 px-2.5 py-1.5 dark:border-gray-800"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            {isDataroom ? (
                              <FolderKanbanIcon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                            ) : (
                              <FileTextIcon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                            )}
                            <span className="truncate text-xs font-medium text-foreground">
                              {entityName ||
                                (isDataroom
                                  ? "Untitled dataroom"
                                  : "Untitled document")}
                            </span>
                            <span className="shrink-0 text-[10px] text-muted-foreground">
                              via {groupLink.linkName || "Untitled link"}
                            </span>
                          </div>
                          {href && (
                            <Link
                              href={href}
                              className="ml-2 shrink-0 text-muted-foreground transition-colors hover:text-foreground"
                            >
                              <ExternalLinkIcon className="h-3.5 w-3.5" />
                            </Link>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    Not linked to any documents or datarooms yet.
                  </p>
                )}
              </div>
            )}
          </div>
          <DialogFooter className="mt-4">
            <Button
              type="submit"
              loading={loading}
              disabled={validation.invalid.length > 0}
              className="h-9 w-full"
            >
              {existingGroup ? "Update Group" : "Create Group"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
