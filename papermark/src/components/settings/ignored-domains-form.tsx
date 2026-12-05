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
 * 1:1 port of upstream `components/settings/ignored-domains-form.tsx` (pin
 * `ed19717`). The swr ignored-domains read severs to the settings store's
 * `teamSettings.ignoredDomains` slice (MOCK-006 wiring).
 */
export default function IgnoredDomainsForm() {
  const teamId = useSessionStore((s) => s.currentTeamId);
  const { settings, saveIgnoredDomains } = useTeamSettings(teamId);
  const ignoredDomains = settings?.ignoredDomains;

  const [domainsInput, setDomainsInput] = useState("");
  const [initialDomainsInput, setInitialDomainsInput] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (ignoredDomains) {
      const val = ignoredDomains.join("\n");
      setDomainsInput(val);
      setInitialDomainsInput(val);
    }
  }, [ignoredDomains]);

  const { invalid: invalidDomains } = validateList(domainsInput, "domain");

  const saveDisabled = useMemo(() => {
    return (
      isSaving ||
      domainsInput === initialDomainsInput ||
      invalidDomains.length > 0
    );
  }, [isSaving, domainsInput, initialDomainsInput, invalidDomains]);

  const handleSave = async () => {
    setIsSaving(true);
    const domains = sanitizeList(domainsInput, "domain");

    const promise = saveIgnoredDomains(domains);

    toast.promise(promise, {
      loading: "Saving ignored domains...",
      success: "Ignored domains saved!",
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
        <CardTitle>Ignored Domains for Notifications</CardTitle>
        <CardDescription>
          No one on the team will be notified when a visitor from these domains
          views a link.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Textarea
          className="focus:ring-inset"
          rows={5}
          placeholder={`Enter domains separated by comma, semicolon, or new line, e.g.
@company.io
@example.com`}
          value={domainsInput}
          onChange={(e) => setDomainsInput(e.target.value)}
          aria-invalid={invalidDomains.length > 0}
        />
        {invalidDomains.length > 0 ? (
          <p className="mt-2 text-sm text-destructive">
            The following entries are not valid domains and must be fixed
            before saving: {invalidDomains.join(", ")}
          </p>
        ) : (
          <p className="mt-2 text-xs text-muted-foreground">
            Separate multiple domains with a comma, semicolon, or new line.
          </p>
        )}
      </CardContent>
      <CardFooter className="flex items-center justify-between rounded-b-lg border-t bg-muted px-6 py-3">
        <p className="text-sm text-muted-foreground transition-colors">
          Add domains to prevent notifications from internal views.
        </p>
        <Button onClick={handleSave} loading={isSaving} disabled={saveDisabled}>
          Save Changes
        </Button>
      </CardFooter>
    </Card>
  );
}
