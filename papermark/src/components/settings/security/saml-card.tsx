"use client";

import { useState } from "react";

import { Info } from "lucide-react";
import { toast } from "sonner";

import type { SamlConfig } from "@/mocks/schemas";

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
import { StatusBadge } from "@/components/ui/status-badge";

/**
 * The SAML SSO card of upstream `pages/settings/security.tsx` (pin
 * `ed19717`). The ee `SAMLConfigModal` (absent from the checkout) folds to
 * this in-house config dialog bound to the settings-store `saml` slice
 * (SEED_SAML issuer/ACS snapshot + connection status).
 */
export function SamlCard({ saml }: { saml: SamlConfig }) {
  const [open, setOpen] = useState(false);

  const connection = saml.connections[0];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-1">
          <h4 className="text-sm font-medium">SAML Connection</h4>
          <p className="text-xs text-muted-foreground">
            {connection?.idpMetadata?.ssoUrl
              ? `Connected via ${connection.idpMetadata?.provider ?? "IdP"} — ${connection.idpMetadata?.entityId ?? ""}`
              : "No SAML connection configured yet."}
          </p>
        </div>
        <StatusBadge
          variant={connection?.status === "active" ? "success" : "pending"}
        >
          {connection?.status === "active" ? "Active" : "Not configured"}
        </StatusBadge>
      </div>

      <div className="grid gap-2 text-sm">
        <div className="flex flex-col gap-1 rounded-md border bg-muted/30 p-3">
          <span className="text-xs font-medium text-muted-foreground">
            ACS URL
          </span>
          <code className="break-all font-mono text-xs">{saml.acs}</code>
        </div>
        <div className="flex flex-col gap-1 rounded-md border bg-muted/30 p-3">
          <span className="text-xs font-medium text-muted-foreground">
            Entity ID (Issuer)
          </span>
          <code className="break-all font-mono text-xs">{saml.issuer}</code>
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button variant="outline" size="sm">
            Configure SAML SSO
          </Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>SAML SSO configuration</DialogTitle>
            <DialogDescription>
              Paste your Identity Provider metadata URL to connect. In the mock
              domain the connection snapshot resolves from the seeded SAML
              configuration.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 text-sm text-muted-foreground">
            <p>
              Metadata URL:{" "}
              <code className="break-all font-mono text-xs">
                {connection?.idpMetadata?.ssoUrl ?? "—"}
              </code>
            </p>
            <p>Status: {connection?.status ?? "Not configured"}</p>
          </div>
          <DialogFooter>
            <Button
              onClick={() => {
                setOpen(false);
                toast.success("SAML configuration saved");
              }}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="flex items-start space-x-2 rounded-md border bg-muted/30 p-3">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
        <div className="text-xs text-muted-foreground">
          <p className="font-medium">
            Setting up SAML SSO with Microsoft Entra ID:
          </p>
          <ol className="mt-1 list-inside list-decimal space-y-1">
            <li>Create an Enterprise Application in Azure Portal</li>
            <li>
              Configure Single Sign-On &rarr; SAML with the Entity ID and ACS
              URL shown above
            </li>
            <li>
              Copy the App Federation Metadata URL from SAML Certificates
            </li>
            <li>Paste it in the configuration dialog above</li>
            <li>Assign users and groups to the application</li>
          </ol>
        </div>
      </div>
    </div>
  );
}
