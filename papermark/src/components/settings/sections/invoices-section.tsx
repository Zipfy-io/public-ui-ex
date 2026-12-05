"use client";

import Link from "next/link";

import { ArrowLeft } from "lucide-react";

import { InvoicesTable } from "@/components/settings/invoices/invoices-table";
import { SettingsHeader } from "@/components/settings/settings-header";

/**
 * 1:1 port of upstream `pages/settings/billing/invoices.tsx` (pin `ed19717`)
 * as the `?section=invoices` section body; the AppLayout fold keeps the
 * `<main>` sibling. The back link targets the `?section=` contract.
 */
export function InvoicesSection() {
  return (
    <main className="relative mx-2 mb-10 mt-4 space-y-8 overflow-hidden px-1 sm:mx-3 md:mx-5 md:mt-5 lg:mx-7 lg:mt-8 xl:mx-10">
      <SettingsHeader />

      <div className="space-y-4">
        <div className="space-y-2">
          <Link
            href="/settings?section=billing"
            className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to subscription
          </Link>
          <div className="space-y-1">
            <h3 className="text-2xl font-semibold tracking-tight text-foreground">
              Invoices
            </h3>
            <p className="text-sm text-muted-foreground">
              A history of all your invoices
            </p>
          </div>
        </div>

        <InvoicesTable />
      </div>
    </main>
  );
}
