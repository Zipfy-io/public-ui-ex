"use client";

import { useEffect, useMemo, useState } from "react";

import { toast } from "sonner";

import { sanitizeList, validateList } from "@/lib/utils/list-validation";
import { useSessionStore } from "@/mocks/stores/session-store";
import { useTeamSettings } from "@/mocks/hooks/use-team-settings";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";

/**
 * 1:1 port of upstream `components/settings/global-block-list-form.tsx` (pin
 * `ed19717`). The swr block-list read severs to the settings store's
 * `teamSettings.globalBlockList` slice (MOCK-006 wiring).
 */
export default function GlobalBlockListForm() {
  const teamId = useSessionStore((s) => s.currentTeamId);
  const { settings, saveGlobalBlockList } = useTeamSettings(teamId);
  const blockList = settings?.globalBlockList;

  const [blockListInput, setBlockListInput] = useState("");
  const [initialBlockListInput, setInitialBlockListInput] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (blockList) {
      const val = blockList.join("\n");
      setBlockListInput(val);
      setInitialBlockListInput(val);
    }
  }, [blockList]);

  const { invalid: invalidEntries } = validateList(blockListInput, "both");

  const saveDisabled = useMemo(() => {
    return (
      isSaving ||
      blockListInput === initialBlockListInput ||
      invalidEntries.length > 0
    );
  }, [isSaving, blockListInput, initialBlockListInput, invalidEntries]);

  const handleSave = async () => {
    setIsSaving(true);
    const entries = sanitizeList(blockListInput, "both");

    const promise = saveGlobalBlockList(entries);

    toast.promise(promise, {
      loading: "Saving block list...",
      success: "Block list saved!",
      error: (err) => err.message,
    });

    try {
      await promise;
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Global Block List</CardTitle>
        <CardDescription>
          Visitors with these emails or domains will be{" "}
          <b>blocked from all links</b> in your team, unless a link&apos;s allow
          list explicitly includes them. Use <code>@domain.com</code> for
          domains or full email addresses.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Textarea
          className="focus:ring-inset"
          rows={5}
          placeholder={`Enter emails or domains separated by comma, semicolon, or new line, e.g.\n@company.io\nuser@example.com`}
          value={blockListInput}
          onChange={(e) => setBlockListInput(e.target.value)}
          aria-invalid={invalidEntries.length > 0}
        />
        {invalidEntries.length > 0 ? (
          <p className="mt-2 text-sm text-destructive">
            The following entries are not valid and must be fixed before
            saving: {invalidEntries.join(", ")}
          </p>
        ) : (
          <p className="mt-2 text-xs text-muted-foreground">
            Separate multiple entries with a comma, semicolon, or new line.
          </p>
        )}
      </CardContent>
      <CardFooter className="flex items-center justify-between rounded-b-lg border-t bg-muted px-6 py-3">
        <p className="text-sm text-muted-foreground transition-colors">
          Add emails or domains to block access to all links.
        </p>
        <Button onClick={handleSave} loading={isSaving} disabled={saveDisabled}>
          Save Changes
        </Button>
      </CardFooter>
    </Card>
  );
}
