"use client";

import { useState } from "react";

import ChevronDown from "@/components/shared/icons/chevron-down";
import {
  LinkSettingsExpirationRow,
  LinkSettingsListRow,
  LinkSettingsPasswordRow,
  LinkSettingsTextRow,
  LinkSettingsToggleRow,
  type OnboardingLinkData,
} from "./onboarding-link-options";

/**
 * Dataroom onboarding link-options fold (pin `ed19717`): the upstream
 * container keeps every section free for dataroom onboarding (all
 * `isAllowed` / noop upgrade handlers) with the remaining settings under an
 * "Other custom settings" chevron. The clone mirrors the split over the same
 * shared row primitives; unmodeled facets (custom fields, presets) severed.
 */

export const OnboardingDataroomLinkOptions = ({
  data,
  setData,
  targetId,
  currentPreset = null,
}: {
  data: OnboardingLinkData;
  setData: React.Dispatch<React.SetStateAction<OnboardingLinkData>>;
  targetId?: string;
  currentPreset?: string | null;
}) => {
  const [showOtherSettings, setShowOtherSettings] = useState(false);

  const toggle = (key: keyof OnboardingLinkData) => (checked: boolean) =>
    setData((previous) => ({ ...previous, [key]: checked }));

  // Always shown (free)
  const alwaysShown = (
    <div className="space-y-2">
      <LinkSettingsToggleRow
        label="Email protection"
        description="Require visitors to verify their email before viewing"
        checked={data.emailProtected}
        onChange={toggle("emailProtected")}
      />
      <LinkSettingsToggleRow
        label="Require email authentication"
        description="Visitors must verify their email address"
        checked={data.emailAuthenticated}
        onChange={toggle("emailAuthenticated")}
      />
      <LinkSettingsToggleRow
        label="Allow notification"
        description="Receive an email when someone views your link"
        checked={data.enableNotification}
        onChange={toggle("enableNotification")}
      />
      <LinkSettingsToggleRow
        label="Allow download"
        description="Let visitors download documents"
        checked={data.allowDownload}
        onChange={toggle("allowDownload")}
      />
      <LinkSettingsPasswordRow
        password={data.password}
        onChange={(password) =>
          setData((previous) => ({ ...previous, password }))
        }
      />
      <LinkSettingsListRow
        label="Allow list"
        description="Only these email addresses can view the dataroom"
        values={data.allowList}
        onChange={(allowList) =>
          setData((previous) => ({ ...previous, allowList }))
        }
      />
      <LinkSettingsListRow
        label="Deny list"
        description="These email addresses are blocked from viewing"
        values={data.denyList}
        onChange={(denyList) =>
          setData((previous) => ({ ...previous, denyList }))
        }
      />
      <LinkSettingsToggleRow
        label="Screenshot protection"
        description="Blur the dataroom when visitors screenshot"
        checked={data.enableScreenshotProtection}
        onChange={toggle("enableScreenshotProtection")}
      />
      <LinkSettingsToggleRow
        label="Watermark"
        description="Stamp viewer emails on each page"
        checked={data.enableWatermark}
        onChange={toggle("enableWatermark")}
      />
      <LinkSettingsToggleRow
        label="Agreement"
        description="Require visitors to accept an agreement"
        checked={data.enableAgreement}
        onChange={toggle("enableAgreement")}
      />
      <div className="mb-4 mt-2">
        <button
          type="button"
          className="group flex w-full items-center justify-between text-sm text-muted-foreground transition-colors hover:text-foreground"
          onClick={() => setShowOtherSettings((value) => !value)}
          aria-expanded={showOtherSettings}
        >
          <span className="text-sm font-semibold text-gray-900">
            Other custom settings
          </span>
          <span
            className={`transition-transform ${showOtherSettings ? "rotate-180" : ""}`}
          >
            <ChevronDown className="h-4 w-4" />
          </span>
        </button>
      </div>
    </div>
  );

  // Under toggle
  const otherSettings = (
    <div className="space-y-2">
      <LinkSettingsExpirationRow
        expiresAt={data.expiresAt}
        onChange={(expiresAt) =>
          setData((previous) => ({ ...previous, expiresAt }))
        }
      />
      <LinkSettingsToggleRow
        label="Custom metatags"
        description="Customize the social share preview"
        checked={data.enableCustomMetatag}
        onChange={toggle("enableCustomMetatag")}
      />
      {data.enableCustomMetatag ? (
        <div className="space-y-2 pl-3">
          <LinkSettingsTextRow
            label="Meta title"
            value={data.metaTitle}
            placeholder="Shared with Papermark"
            onChange={(metaTitle) =>
              setData((previous) => ({ ...previous, metaTitle }))
            }
          />
          <LinkSettingsTextRow
            label="Meta description"
            value={data.metaDescription}
            placeholder="A shared data room via Papermark"
            onChange={(metaDescription) =>
              setData((previous) => ({ ...previous, metaDescription }))
            }
          />
          <LinkSettingsTextRow
            label="Meta image URL"
            value={data.metaImage}
            placeholder="https://.../og-image.png"
            onChange={(metaImage) =>
              setData((previous) => ({ ...previous, metaImage }))
            }
          />
        </div>
      ) : null}
      <LinkSettingsToggleRow
        label="Feedback"
        description="Collect a thumbs up/down from visitors"
        checked={data.enableFeedback}
        onChange={toggle("enableFeedback")}
      />
      <LinkSettingsToggleRow
        label="Question"
        description="Ask visitors a question before viewing"
        checked={data.enableQuestion}
        onChange={toggle("enableQuestion")}
      />
      {data.enableQuestion ? (
        <div className="pl-3">
          <LinkSettingsTextRow
            label="Question text"
            value={data.questionText}
            placeholder="What would you like to know?"
            onChange={(questionText) =>
              setData((previous) => ({ ...previous, questionText }))
            }
          />
        </div>
      ) : null}
      <LinkSettingsToggleRow
        label="Call-to-action banner"
        description="Show the Papermark banner on the link"
        checked={data.showBanner}
        onChange={toggle("showBanner")}
      />
    </div>
  );

  void targetId;
  void currentPreset;

  return (
    <div>
      {alwaysShown}
      {showOtherSettings && otherSettings}
    </div>
  );
};
