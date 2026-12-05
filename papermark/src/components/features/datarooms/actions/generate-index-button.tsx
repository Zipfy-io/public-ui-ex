"use client";

/**
 * 1:1 port of upstream `components/datarooms/actions/generate-index-button.tsx`
 * (pin `ed19717`) — a thin pass-through to the dialog (the trigger props are
 * the dialog's).
 */

import GenerateIndexDialog from "./generate-index-dialog";

interface GenerateIndexButtonProps {
  teamId: string;
  dataroomId: string;
  disabled?: boolean;
}

export default function GenerateIndexButton({
  teamId,
  dataroomId,
  disabled = false,
}: GenerateIndexButtonProps) {
  return (
    <GenerateIndexDialog
      teamId={teamId}
      dataroomId={dataroomId}
      disabled={disabled}
    />
  );
}
