"use client";

import { FolderSync } from "lucide-react";

import type { SamlConfig } from "@/mocks/schemas";

import { StatusBadge } from "@/components/ui/status-badge";

/**
 * The SCIM Directory Sync card of upstream `pages/settings/security.tsx`
 * (pin `ed19717`). The ee `DirectorySyncConfigModal` (absent from the
 * checkout) folds to this read-only connection card (the mock domain has no
 * SCIM connection — the disabled state mirrors the SSO-eligible gate).
 */
export function ScimCard({ saml }: { saml: SamlConfig }) {
  const connected = saml.ssoEnforcedAt !== null;

  return (
    <div className="space-y-6">
      <div className="flex items-start space-x-3">
        <FolderSync className="mt-0.5 h-5 w-5 text-muted-foreground" />
        <div className="space-y-1">
          <h2 className="text-xl font-medium">SCIM Directory Sync</h2>
          <p className="text-sm text-muted-foreground">
            Automatically provision and deprovision team members from your
            Identity Provider. When users are added or removed in your IdP,
            they&apos;ll be automatically synced to this team.
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 rounded-md border bg-muted/30 p-3">
        <div className="space-y-1">
          <h4 className="text-sm font-medium">Directory sync connection</h4>
          <p className="text-xs text-muted-foreground">
            SCIM Base URL and Bearer Token are issued when a connection is
            created.
          </p>
        </div>
        <StatusBadge variant={connected ? "success" : "pending"}>
          {connected ? "Active" : "Not configured"}
        </StatusBadge>
      </div>

      <div className="flex items-start space-x-2 rounded-md border bg-muted/30 p-3">
        <div className="text-xs text-muted-foreground">
          <p className="font-medium">
            Setting up SCIM with Microsoft Entra ID:
          </p>
          <ol className="mt-1 list-inside list-decimal space-y-1">
            <li>
              Create a directory sync connection above to get credentials
            </li>
            <li>
              In Azure Portal &rarr; Enterprise Application &rarr; Provisioning
            </li>
            <li>Set Provisioning Mode to &quot;Automatic&quot;</li>
            <li>
              Paste the SCIM Base URL as Tenant URL and Bearer Token as Secret
              Token
            </li>
            <li>
              Click &quot;Test Connection&quot; to verify, then Save
            </li>
            <li>
              Turn provisioning Status to &quot;On&quot; and assign users
            </li>
          </ol>
          <p className="mt-2 italic">
            Note: Azure SCIM provisioning can take 20-40 minutes for the
            initial sync cycle.
          </p>
        </div>
      </div>
    </div>
  );
}
