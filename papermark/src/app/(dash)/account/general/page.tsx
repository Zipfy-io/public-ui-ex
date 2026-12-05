"use client";

/**
 * @file src/app/(dash)/account/general/page.tsx
 * @description /account/general profile tab (1:1 port of upstream
 * `pages/account/general.tsx`, pin `ed19717`, folded into the `(dash)`
 * group). `useSession` folds to the session store — the severed
 * `/api/account` PATCH resolves through `setCurrentUser`; the email change
 * keeps the confirmation handshake's client behavior (success toast, no
 * immediate session mutation) since the mock domain has no confirmation
 * round-trip.
 */
import { toast } from "sonner";

import { validateEmail } from "@/lib/utils/validate-email";
import { useSessionStore } from "@/mocks/stores/session-store";

import { AccountHeader } from "@/components/features/account/account-header";
import { UpdateMailSubscribe } from "@/components/features/account/update-subscription";
import UploadAvatar from "@/components/features/account/upload-avatar";
import { Form } from "@/components/ui/form";

function AccountGeneralPageInner() {
  const currentUser = useSessionStore((state) => state.currentUser);
  const setCurrentUser = useSessionStore((state) => state.setCurrentUser);

  return (
    <main className="relative mx-2 mb-10 mt-4 space-y-8 overflow-hidden px-1 sm:mx-3 md:mx-5 md:mt-5 lg:mx-7 lg:mt-8 xl:mx-10">
      <AccountHeader />
      <div className="space-y-6">
        <Form
          title="Your Name"
          description="This will be your display name on Papermark."
          inputAttrs={{
            name: "name",
            placeholder: "Dino Hems",
            maxLength: 32,
          }}
          defaultValue={currentUser?.name ?? ""}
          helpText="Max 32 characters."
          handleSubmit={(data) => {
            const { name } = data as { name: string };
            return setCurrentUser({ name }).then(() => {
              toast.success("Successfully updated your name!");
            });
          }}
        />
        <Form
          title="Your Email"
          description="This will be the email you use to log in to Papermark and receive notifications. A confirmation is required for changes."
          inputAttrs={{
            name: "email",
            placeholder: "name@example.com",
            maxLength: 52,
            type: "email",
          }}
          defaultValue={currentUser?.email ?? ""}
          validate={validateEmail}
          helpText={<UpdateMailSubscribe />}
          handleSubmit={(data) => {
            const { email } = data as { email: string };
            // The severed `/api/account` email PATCH keeps the upstream
            // confirmation handshake's client surface: success toast only —
            // the session email flips once the (severed) confirmation lands,
            // so the form default stays on the current email.
            void email;
            return Promise.resolve().then(() => {
              toast.success(
                `A confirmation email has been sent to ${currentUser?.email}.`,
              );
            });
          }}
        />
        <UploadAvatar
          title="Your Avatar"
          description="This is your avatar image on Papermark."
          helpText="Square image recommended. Accepted file types: .png, .jpg. Max file
          size: 2MB."
        />
      </div>
    </main>
  );
}

export default function AccountGeneralPage() {
  return (
    <AccountGeneralPageInner />
  );
}
