import { type ButtonHTMLAttributes } from "react";

import { CrownIcon } from "lucide-react";

import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";

// NOTE (sever): Upstream (pin ed19717) imports a plan enum from an
// ee-only paid-plan constants module and renders an upgrade-plan modal
// component (coupled paid-plan upgrade flow). Both are severed in this
// UI clone: `clickedPlan`, `trigger`, `highlightItem`, `hideItems` and
// `useModal` props (modal-only) are removed, leaving the pure
// presentational upgrade Button (CrownIcon + text).

interface UpgradeButtonProps {
  text: string;
  variant?: "default" | "outline" | "ghost";
  size?: "default" | "sm" | "lg" | "icon";
  className?: string;
  onClick?: () => void;
  customText?: string;
  type?: ButtonHTMLAttributes<HTMLButtonElement>["type"];
  disabled?: boolean;
}

export function UpgradeButton({
  text,
  variant = "default",
  size = "default",
  className,
  onClick,
  customText,
  type = "button",
  disabled,
}: UpgradeButtonProps) {
  return (
    <Button
      disabled={disabled}
      type={type}
      variant={variant}
      size={size}
      className={cn("gap-1.5", className)}
      onClick={onClick}
    >
      {customText ? (
        <>
          <CrownIcon className="h-4 w-4" /> {customText}
        </>
      ) : (
        <>
          <CrownIcon className="h-4 w-4" />
          Upgrade to {text}
        </>
      )}
    </Button>
  );
}

export function createUpgradeButton(
  text: string,
  options?: Partial<UpgradeButtonProps>,
) {
  return function UpgradeButtonComponent(props?: Partial<UpgradeButtonProps>) {
    return <UpgradeButton text={text} {...options} {...props} />;
  };
}
