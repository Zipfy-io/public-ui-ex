"use client";

import { useSearchParams } from "next/navigation";

import { useState } from "react";

import { createOnboardingLinkData, type OnboardingLinkData } from "./containers/onboarding-link-options";
import { LinkOptionContainer } from "./containers/link-option-container";
import { UploadContainer } from "./containers/upload-container";

export default function Upload() {
  const searchParams = useSearchParams();
  const groupId = searchParams.get("groupId");
  const [currentFile, setCurrentFile] = useState<File | null>(null);
  const [currentBlob, setCurrentBlob] = useState<boolean>(false);
  const [currentLinkId, setCurrentLinkId] = useState<string | null>(null);
  const [currentDocId, setCurrentDocId] = useState<string | null>(null);
  const [linkData, setLinkData] = useState<OnboardingLinkData>(
    createOnboardingLinkData(groupId),
  );

  if (!currentBlob) {
    return (
      <UploadContainer
        currentFile={currentFile}
        setCurrentFile={setCurrentFile}
        setCurrentBlob={setCurrentBlob}
        setCurrentLinkId={setCurrentLinkId}
        setCurrentDocId={setCurrentDocId}
      />
    );
  }

  return (
    <LinkOptionContainer
      currentLinkId={currentLinkId}
      currentDocId={currentDocId}
      linkData={linkData}
      setLinkData={setLinkData}
    />
  );
}
