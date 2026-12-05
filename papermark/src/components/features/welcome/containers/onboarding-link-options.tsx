"use client";

import { useState, type Dispatch, type SetStateAction } from "react";

import { CrownIcon } from "lucide-react";

import { usePlan, useUsageLimits } from "@/mocks/hooks/use-mock-billing";
import type { LinkType, UsageLimits } from "@/mocks/schemas";
import type { LinkAudienceType } from "@/mocks/schemas";
import { LINK_EXPIRATION_OPTIONS } from "@/lib/constants";

import ChevronDown from "@/components/shared/icons/chevron-down";
import { UpgradePlanModal } from "@/components/features/upgrade-plan-modal";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

/**
 * Onboarding link-options fold (pin `ed19717`): upstream composes nineteen
 * `components/links/link-sheet/*-section` files; the clone folds the section
 * cluster into typed settings rows over the same `DEFAULT_LINK_PROPS` field
 * space (the modeled subset of the M2 `DocumentLink` schema). Plan gates,
 * the basic/advanced split, the chevron toggle and the upgrade modal render
 * verbatim; unmodeled upstream facets (link presets, custom fields,
 * watermark configuration bodies, agreement templates) are severed.
 */

/** The link-settings subset the onboarding sections edit. */
export interface OnboardingLinkData {
  audienceType: LinkAudienceType;
  emailProtected: boolean;
  emailAuthenticated: boolean;
  allowDownload: boolean;
  allowList: string[];
  denyList: string[];
  enableNotification: boolean;
  expiresAt: string | null;
  password: string | null;
  enableFeedback: boolean;
  enableQuestion: boolean;
  questionText: string | null;
  enableAgreement: boolean;
  enableScreenshotProtection: boolean;
  enableConfidentialView: boolean;
  enableCustomMetatag: boolean;
  metaTitle: string | null;
  metaDescription: string | null;
  metaImage: string | null;
  showBanner: boolean;
  enableWatermark: boolean;
  enableConversation: boolean;
  enableUpload: boolean;
  enableIndexFile: boolean;
  groupId: string | null;
}

/** The upstream `DEFAULT_LINK_PROPS` defaults, restricted to the modeled fields. */
export function createOnboardingLinkData(
  groupId: string | null = null,
  showBanner = true,
): OnboardingLinkData {
  return {
    audienceType: groupId ? "GROUP" : "GENERAL",
    emailProtected: true,
    emailAuthenticated: false,
    allowDownload: false,
    allowList: [],
    denyList: [],
    enableNotification: true,
    expiresAt: null,
    password: null,
    enableFeedback: false,
    enableQuestion: false,
    questionText: null,
    enableAgreement: false,
    enableScreenshotProtection: false,
    enableConfidentialView: false,
    enableCustomMetatag: false,
    metaTitle: null,
    metaDescription: null,
    metaImage: null,
    showBanner,
    enableWatermark: false,
    enableConversation: false,
    enableUpload: false,
    enableIndexFile: false,
    groupId,
  };
}

/** Sellable plan a gated row pitches (upstream ee plan enum, mocked to `BasePlan`). */
type UpgradePlanName = "pro" | "business" | "datarooms" | "datarooms-plus";

export interface LinkUpgradeOptions {
  state: boolean;
  trigger: string;
  plan?: UpgradePlanName;
}

/** Upstream `usePlan` boolean flags, derived over the billing store. */
interface WelcomePlanFlags {
  isStarter: boolean;
  isPro: boolean;
  isBusiness: boolean;
  isDatarooms: boolean;
  isDataroomsPlus: boolean;
  isTrial: boolean;
}

function useWelcomePlanFlags(): WelcomePlanFlags {
  const { plan, trialInfo } = usePlan();
  return {
    isStarter: plan.plan === "starter",
    isPro: plan.plan === "pro",
    isBusiness: plan.plan === "business",
    isDatarooms:
      plan.plan === "datarooms" ||
      plan.plan === "datarooms-premium" ||
      plan.plan === "datarooms-unlimited",
    isDataroomsPlus: plan.plan === "datarooms-plus",
    isTrial: trialInfo.isTrial,
  };
}

const ADVANCED_CONTROLS_UPGRADE: UpgradePlanName = "business";
const DATAROOM_CONTROLS_UPGRADE: UpgradePlanName = "datarooms-plus";

/* ------------------------------------------------------------------ */
/* Settings row primitives (shared with the dataroom onboarding fold)   */
/* ------------------------------------------------------------------ */

export interface LinkSettingsUpgradeProps {
  gated?: boolean;
  onUpgrade?: () => void;
}

/** Toggle row; gated rows render a locked switch plus the crown trigger. */
export function LinkSettingsToggleRow({
  label,
  description,
  checked,
  onChange,
  gated = false,
  onUpgrade,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
} & LinkSettingsUpgradeProps) {
  return (
    <div className="flex items-center justify-between space-x-2 rounded-lg border border-border px-3 py-2.5">
      <div className="flex flex-col text-left">
        <span className="text-sm font-medium text-foreground">{label}</span>
        {description ? (
          <span className="text-xs text-muted-foreground">{description}</span>
        ) : null}
      </div>
      <div className="flex items-center space-x-2">
        <Switch
          checked={checked}
          disabled={gated}
          onCheckedChange={(value) => onChange(value === true)}
        />
        {gated ? (
          <button
            type="button"
            aria-label={`Upgrade to unlock ${label}`}
            onClick={onUpgrade}
            className="rounded-full p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <CrownIcon className="h-4 w-4" />
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** Single-line text row (password / OG fields); gated rows are locked. */
export function LinkSettingsTextRow({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  gated = false,
  onUpgrade,
}: {
  label: string;
  value: string | null;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: "text" | "password";
} & LinkSettingsUpgradeProps) {
  return (
    <div className="space-y-1.5 rounded-lg border border-border px-3 py-2.5">
      <div className="flex items-center justify-between space-x-2">
        <span className="text-sm font-medium text-foreground">{label}</span>
        {gated ? (
          <button
            type="button"
            aria-label={`Upgrade to unlock ${label}`}
            onClick={onUpgrade}
            className="rounded-full p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <CrownIcon className="h-4 w-4" />
          </button>
        ) : null}
      </div>
      <Input
        type={type}
        value={value ?? ""}
        placeholder={placeholder}
        disabled={gated}
        onChange={(event) => onChange(event.target.value)}
        className="h-8 text-sm"
      />
    </div>
  );
}

/** Comma-separated allow/deny list row (upstream allow-list section fold). */
export function LinkSettingsListRow({
  label,
  description,
  values,
  onChange,
  gated = false,
  onUpgrade,
}: {
  label: string;
  description?: string;
  values: string[];
  onChange: (values: string[]) => void;
} & LinkSettingsUpgradeProps) {
  return (
    <div className="space-y-1.5 rounded-lg border border-border px-3 py-2.5">
      <div className="flex items-center justify-between space-x-2">
        <div className="flex flex-col text-left">
          <span className="text-sm font-medium text-foreground">{label}</span>
          {description ? (
            <span className="text-xs text-muted-foreground">{description}</span>
          ) : null}
        </div>
        {gated ? (
          <button
            type="button"
            aria-label={`Upgrade to unlock ${label}`}
            onClick={onUpgrade}
            className="rounded-full p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <CrownIcon className="h-4 w-4" />
          </button>
        ) : null}
      </div>
      <Input
        value={values.join(", ")}
        placeholder="email1@example.com, email2@example.com"
        disabled={gated}
        onChange={(event) =>
          onChange(
            event.target.value
              .split(",")
              .map((entry) => entry.trim())
              .filter(Boolean),
          )
        }
        className="h-8 text-sm"
      />
    </div>
  );
}

/** Expiration select over the shared `LINK_EXPIRATION_OPTIONS` ladder. */
export function LinkSettingsExpirationRow({
  expiresAt,
  onChange,
  gated = false,
  onUpgrade,
}: {
  expiresAt: string | null;
  onChange: (expiresAt: string | null) => void;
} & LinkSettingsUpgradeProps) {
  const activeValue =
    expiresAt === null
      ? "never"
      : (LINK_EXPIRATION_OPTIONS.find((option) => {
          if (option.days === null) return false;
          const expiry = new Date(expiresAt).getTime();
          const now = Date.now();
          return Math.abs(expiry - (now + option.days * 86_400_000)) < 86_400_000;
        })?.value ?? "custom");

  const handleChange = (value: string) => {
    const option = LINK_EXPIRATION_OPTIONS.find((entry) => entry.value === value);
    if (!option) return;
    onChange(
      option.days === null
        ? null
        : new Date(Date.now() + option.days * 86_400_000).toISOString(),
    );
  };

  return (
    <div className="flex items-center justify-between space-x-2 rounded-lg border border-border px-3 py-2.5">
      <span className="text-sm font-medium text-foreground">Expiration</span>
      <div className="flex items-center space-x-2">
        <select
          value={activeValue}
          disabled={gated}
          onChange={(event) => handleChange(event.target.value)}
          className="h-8 rounded-md border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
        >
          {activeValue === "custom" ? (
            <option value="custom">Custom date</option>
          ) : null}
          {LINK_EXPIRATION_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {gated ? (
          <button
            type="button"
            aria-label="Upgrade to unlock expiration"
            onClick={onUpgrade}
            className="rounded-full p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <CrownIcon className="h-4 w-4" />
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** Password row: enable toggle + secret input (upstream password section fold). */
export function LinkSettingsPasswordRow({
  password,
  onChange,
  gated = false,
  onUpgrade,
}: {
  password: string | null;
  onChange: (password: string | null) => void;
} & LinkSettingsUpgradeProps) {
  return (
    <div className="space-y-1.5 rounded-lg border border-border px-3 py-2.5">
      <div className="flex items-center justify-between space-x-2">
        <span className="text-sm font-medium text-foreground">
          Password protection
        </span>
        <div className="flex items-center space-x-2">
          <Switch
            checked={password !== null}
            disabled={gated}
            onCheckedChange={(checked) =>
              onChange(checked === true ? "" : null)
            }
          />
          {gated ? (
            <button
              type="button"
              aria-label="Upgrade to unlock password protection"
              onClick={onUpgrade}
              className="rounded-full p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <CrownIcon className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      </div>
      {password !== null ? (
        <Input
          type="password"
          value={password}
          placeholder="Enter a password"
          disabled={gated}
          onChange={(event) => onChange(event.target.value)}
          className="h-8 text-sm"
        />
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Onboarding link options (document fold)                              */
/* ------------------------------------------------------------------ */

export const OnboardingLinkOptions = ({
  data,
  setData,
  targetId,
  linkType,
  editLink,
  currentPreset = null,
}: {
  data: OnboardingLinkData;
  setData: Dispatch<SetStateAction<OnboardingLinkData>>;
  targetId?: string;
  linkType: LinkType;
  editLink?: boolean;
  currentPreset?: string | null;
}) => {
  const flags = useWelcomePlanFlags();
  const { usageLimits } = useUsageLimits();
  const allowAdvancedLinkControls =
    usageLimits.advancedLinkControlsOnPro === true;
  const allowWatermarkOnBusiness = usageLimits.watermarkOnBusiness ?? false;
  const allowAgreementOnBusiness = usageLimits.agreementOnBusiness ?? false;

  const [openUpgradeModal, setOpenUpgradeModal] = useState<boolean>(false);
  const [upgradeTrigger, setUpgradeTrigger] = useState<string>("");
  const [upgradePlan, setUpgradePlan] = useState<UpgradePlanName>(
    ADVANCED_CONTROLS_UPGRADE,
  );
  const [showAdvancedSettings, setShowAdvancedSettings] =
    useState<boolean>(false);

  const handleUpgradeStateChange = ({
    state,
    trigger,
    plan,
  }: LinkUpgradeOptions) => {
    setOpenUpgradeModal(state);
    setUpgradeTrigger(trigger);
    if (plan) {
      setUpgradePlan(plan);
    }
  };

  const requireUpgrade =
    (trigger: string, plan: UpgradePlanName = ADVANCED_CONTROLS_UPGRADE) =>
    () =>
      handleUpgradeStateChange({ state: true, trigger, plan });

  const isAdvancedAllowed =
    flags.isTrial ||
    (flags.isPro && allowAdvancedLinkControls) ||
    flags.isBusiness ||
    flags.isDatarooms ||
    flags.isDataroomsPlus;

  const toggle = (key: keyof OnboardingLinkData) => (checked: boolean) =>
    setData((previous) => ({ ...previous, [key]: checked }));

  // Basic settings that are always shown
  const basicSettings = (
    <>
      <div className="space-y-2">
        <LinkSettingsToggleRow
          label="Email protection"
          description="Require visitors to verify their email before viewing"
          checked={data.emailProtected}
          onChange={toggle("emailProtected")}
        />
        <LinkSettingsToggleRow
          label="Allow notification"
          description="Receive an email when someone views your link"
          checked={data.enableNotification}
          onChange={toggle("enableNotification")}
        />
        <LinkSettingsToggleRow
          label="Allow download"
          description="Let visitors download the document"
          checked={data.allowDownload}
          onChange={toggle("allowDownload")}
        />
        <LinkSettingsExpirationRow
          expiresAt={data.expiresAt}
          onChange={(expiresAt) =>
            setData((previous) => ({ ...previous, expiresAt }))
          }
        />
        <LinkSettingsPasswordRow
          password={data.password}
          onChange={(password) =>
            setData((previous) => ({ ...previous, password }))
          }
        />
      </div>
      {/* Advanced toggle for documents only */}
      {linkType === "DOCUMENT_LINK" ? (
        <div className="mb-4 mt-2">
          <button
            type="button"
            className="group flex w-full items-center justify-between text-sm text-muted-foreground transition-colors hover:text-foreground"
            onClick={() => setShowAdvancedSettings((value) => !value)}
            aria-expanded={showAdvancedSettings}
          >
            <span className="text-sm font-semibold text-gray-900">
              Advanced settings
            </span>
            <span
              className={`transition-transform ${showAdvancedSettings ? "rotate-180" : ""}`}
            >
              <ChevronDown className="h-4 w-4" />
            </span>
          </button>
        </div>
      ) : null}
    </>
  );

  // Advanced settings that are shown only when showAdvancedSettings is true
  const advancedSettings = (
    <div className="space-y-2">
      {usageLimits.dataroomUpload &&
      linkType === "DATAROOM_LINK" &&
      targetId ? (
        <LinkSettingsToggleRow
          label="Allow upload"
          description="Let visitors upload documents to this dataroom"
          checked={data.enableUpload}
          onChange={toggle("enableUpload")}
          gated={!(flags.isTrial || flags.isDatarooms || flags.isDataroomsPlus)}
          onUpgrade={requireUpgrade("upload_section", DATAROOM_CONTROLS_UPGRADE)}
        />
      ) : null}
      <LinkSettingsToggleRow
        label="Require email authentication"
        description="Visitors must verify their email address"
        checked={data.emailAuthenticated}
        onChange={toggle("emailAuthenticated")}
        gated={!isAdvancedAllowed}
        onUpgrade={requireUpgrade("email_authentication_section")}
      />
      <LinkSettingsToggleRow
        label="Custom metatags"
        description="Customize the social share preview"
        checked={data.enableCustomMetatag}
        onChange={toggle("enableCustomMetatag")}
        gated={!isAdvancedAllowed}
        onUpgrade={requireUpgrade("og_section")}
      />
      {data.enableCustomMetatag && isAdvancedAllowed ? (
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
            placeholder="A shared document via Papermark"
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
      {data.audienceType === "GENERAL" ? (
        <LinkSettingsListRow
          label="Allow list"
          description="Only these email addresses can view the link"
          values={data.allowList}
          onChange={(allowList) =>
            setData((previous) => ({ ...previous, allowList }))
          }
          gated={!isAdvancedAllowed}
          onUpgrade={requireUpgrade("allow_list_section")}
        />
      ) : null}
      {data.audienceType === "GENERAL" ? (
        <LinkSettingsListRow
          label="Deny list"
          description="These email addresses are blocked from viewing"
          values={data.denyList}
          onChange={(denyList) =>
            setData((previous) => ({ ...previous, denyList }))
          }
          gated={!isAdvancedAllowed}
          onUpgrade={requireUpgrade("deny_list_section")}
        />
      ) : null}
      <LinkSettingsToggleRow
        label="Screenshot protection"
        description="Blur the document when visitors screenshot"
        checked={data.enableScreenshotProtection}
        onChange={toggle("enableScreenshotProtection")}
        gated={!isAdvancedAllowed}
        onUpgrade={requireUpgrade("screenshot_protection_section")}
      />
      <LinkSettingsToggleRow
        label="Confidential view"
        description="Show a confidentiality disclaimer on view"
        checked={data.enableConfidentialView}
        onChange={toggle("enableConfidentialView")}
        gated={
          !(flags.isTrial || flags.isBusiness || flags.isDatarooms || flags.isDataroomsPlus)
        }
        onUpgrade={requireUpgrade("confidential_view_section")}
      />
      <LinkSettingsToggleRow
        label="Watermark"
        description="Stamp viewer emails on each page"
        checked={data.enableWatermark}
        onChange={toggle("enableWatermark")}
        gated={
          !(
            flags.isTrial ||
            flags.isDatarooms ||
            flags.isDataroomsPlus ||
            allowWatermarkOnBusiness
          )
        }
        onUpgrade={requireUpgrade("watermark_section")}
      />
      <LinkSettingsToggleRow
        label="Agreement"
        description="Require visitors to accept an agreement"
        checked={data.enableAgreement}
        onChange={toggle("enableAgreement")}
        gated={
          !(
            flags.isTrial ||
            flags.isDatarooms ||
            flags.isDataroomsPlus ||
            allowAgreementOnBusiness
          )
        }
        onUpgrade={requireUpgrade("agreement_section")}
      />
      {linkType === "DATAROOM_LINK" ? (
        <LinkSettingsToggleRow
          label="Conversation"
          description="Let dataroom visitors comment and discuss"
          checked={data.enableConversation}
          onChange={toggle("enableConversation")}
          gated={
            !(
              flags.isTrial ||
              flags.isDataroomsPlus ||
              ((flags.isBusiness || flags.isDatarooms) &&
                (usageLimits.conversationsInDataroom ?? false))
            )
          }
          onUpgrade={requireUpgrade("conversation_section", DATAROOM_CONTROLS_UPGRADE)}
        />
      ) : null}
      {linkType === "DOCUMENT_LINK" ? (
        <>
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
            gated={!isAdvancedAllowed}
            onUpgrade={requireUpgrade("question_section")}
          />
          {data.enableQuestion && isAdvancedAllowed ? (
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
            gated={
              !(
                flags.isTrial ||
                flags.isPro ||
                flags.isBusiness ||
                flags.isDatarooms ||
                flags.isDataroomsPlus ||
                flags.isStarter
              )
            }
            onUpgrade={requireUpgrade("pro_banner_section", "pro")}
          />
        </>
      ) : null}
    </div>
  );

  return (
    <div>
      {basicSettings}
      {showAdvancedSettings && advancedSettings}
      <UpgradePlanModal
        open={openUpgradeModal}
        setOpen={setOpenUpgradeModal}
        clickedPlan={upgradePlan}
        trigger={upgradeTrigger}
      />
    </div>
  );
};

/** Kept for parity with the upstream hook-shaped import surface. */
export type OnboardingUsageLimits = UsageLimits;
