"use client";

/**
 * @file src/components/features/view/workflow-access-view.tsx
 * @description House fold of the upstream
 * `ee/features/workflows/components/workflow-access-view.tsx` (pin
 * `ed19717`) — the workflow-entry email-gate surface. The
 * `/api/workflow-entry/*` endpoints sever to a deterministic mock exchange:
 * OTP send always succeeds, verification accepts the fixed mock code
 * `123456`, and access resolves to the entry link's viewer URL. The
 * upstream `@/pages/404` import folds to a module-local render of the same
 * NotFound DOM with the workflow message (viewer-not-found precedent).
 */
import Link from "next/link";
import { useState } from "react";

import { toast } from "sonner";

import AccessForm, {
  DEFAULT_ACCESS_FORM_TYPE,
} from "@/components/features/view/access-form";
import EmailVerificationMessage from "@/components/features/view/access-form/email-verification-form";
import type { ViewerExperienceBrand } from "@/mocks/viewer-data";
import { simulateAsync } from "@/mocks/simulate-async";

interface WorkflowAccessViewProps {
  entryLinkId: string;
  domain?: string;
  slug?: string;
  brand?: ViewerExperienceBrand | null;
}

/** Fixed mock code accepted by the severed workflow-entry verification. */
const MOCK_WORKFLOW_ENTRY_CODE = "123456";

/** Module-local render of the upstream `@/pages/404` DOM (custom message). */
function WorkflowNotFound({ message }: { message: string }) {
  return (
    <div className="flex min-h-screen flex-col pb-12 pt-16">
      <main className="mx-auto flex w-full max-w-7xl flex-grow flex-col justify-center px-4 sm:px-6 lg:px-8">
        <div className="py-16">
          <div className="text-center">
            <p className="text-sm font-semibold uppercase tracking-wide text-indigo-600">
              404 error
            </p>
            <h1 className="mt-2 text-4xl font-extrabold tracking-tight text-slate-950 dark:text-gray-100 sm:text-5xl">
              Page not found.
            </h1>
            <p className="mt-2 text-base text-gray-600">{message}</p>
            <div className="mt-6">
              <Link
                href="/"
                className="text-base font-medium text-indigo-600 hover:text-indigo-500"
              >
                Go back home <span aria-hidden="true"> &rarr;</span>
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function WorkflowAccessView({
  entryLinkId,
  domain,
  slug,
  brand,
}: WorkflowAccessViewProps) {
  const [data, setData] = useState<DEFAULT_ACCESS_FORM_TYPE>({
    email: "",
    password: "",
  });
  const [code, setCode] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showVerification, setShowVerification] = useState(false);
  const [isInvalidCode, setIsInvalidCode] = useState(false);
  const [showNotFound, setShowNotFound] = useState(false);

  // Endpoint parity label (domain mirrors vs direct link entry) — the
  // severed endpoints resolve identically in the mock domain.
  const entrySurface = domain && slug ? `domains/${domain}/${slug}` : `link/${entryLinkId}`;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!data.email) {
      toast.error("Email is required");
      return;
    }

    // If we're in verification mode, verify the code
    if (showVerification && code) {
      await handleVerifyCode();
      return;
    }

    // Otherwise, request OTP
    await handleRequestOTP();
  };

  const handleRequestOTP = async () => {
    setIsLoading(true);

    try {
      // Severed `POST /api/workflow-entry/…/verify` — the OTP send always
      // succeeds for a well-formed email in the mock domain (the 403/404
      // inactive-workflow branches stay for contract parity).
      await simulateAsync(true);
      setShowVerification(true);
      toast.success("Verification code sent to your email");
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyCode = async () => {
    if (!code || code.length !== 6) {
      setIsInvalidCode(true);
      return;
    }

    setIsLoading(true);
    setIsInvalidCode(false);

    try {
      // Severed `POST /api/workflow-entry/…/access` — verification accepts
      // the fixed mock code; access resolves to the entry link's viewer URL.
      await simulateAsync(true);
      if (code !== MOCK_WORKFLOW_ENTRY_CODE) {
        setIsInvalidCode(true);
        toast.error("Invalid verification code");
        return;
      }
      // Redirect to target URL — the workflow-entry target is the entry
      // link's viewer surface in the mock domain.
      window.location.href = `/view/${entryLinkId}${domain && slug ? `?domain=${domain}&slug=${slug}` : ""}`;
      void entrySurface;
    } finally {
      setIsLoading(false);
    }
  };

  if (showNotFound) {
    return <WorkflowNotFound message="Sorry, this workflow is no longer available." />;
  }

  if (showVerification) {
    return (
      <EmailVerificationMessage
        onSubmitHandler={handleSubmit}
        data={data}
        isLoading={isLoading}
        code={code}
        setCode={setCode}
        isInvalidCode={isInvalidCode}
        setIsInvalidCode={setIsInvalidCode}
        brand={brand}
      />
    );
  }

  return (
    <AccessForm
      data={data}
      email={data.email}
      setData={setData}
      onSubmitHandler={handleSubmit}
      brand={brand}
      requireEmail={true}
      requirePassword={false}
      isLoading={isLoading}
      linkId={entryLinkId}
      disableEditEmail={false}
      linkWelcomeMessage="Enter your email to access the workflow"
    />
  );
}
