"use client";

import { useRouter } from "next/navigation";

import { useState, type FormEvent } from "react";

import { motion } from "motion/react";
import { toast } from "sonner";

import { STAGGER_CHILD_VARIANTS } from "@/lib/constants";
import { trackMockEvent } from "@/mocks/api/event-sink";
import { useDataroomsStore } from "@/mocks/stores/datarooms-store";

import { UpgradePlanModal } from "@/components/features/upgrade-plan-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function DataroomTrial() {
  const router = useRouter();

  const [useCase, setUseCase] = useState<string>("");
  const [customUseCase, setCustomUseCase] = useState<string>("");
  const [dealSize, setDealSize] = useState<string>("");
  const [companySize, setCompanySize] = useState<string>("");
  const [name, setName] = useState<string>("");
  const [companyName, setCompanyName] = useState<string>("");
  const [tools, setTools] = useState<string>("");

  const [loading, setLoading] = useState<boolean>(false);
  const [upgradeOpen, setUpgradeOpen] = useState<boolean>(false);

  // Map use case to deal type for survey
  const useCaseToDealType: Record<string, string> = {
    "mergers-and-acquisitions": "mergers-acquisitions",
    "startup-fundraising": "startup-fundraising",
    "fund-management": "fund-management",
    sales: "sales",
    "project-management": "project-management",
    operations: "financial-operations",
    "real-estate": "real-estate",
  };

  // Check if use case needs deal size question
  const needsDealSize =
    !!useCase && useCase !== "project-management";

  // Helper function to convert use case to proper dataroom name
  const getDataroomName = (useCaseValue: string, customValue: string = "") => {
    if (useCaseValue === "other" && customValue) {
      return `${customValue} Data Room`;
    }

    const useCaseNames: Record<string, string> = {
      "mergers-and-acquisitions": "Mergers & Acquisitions Data Room",
      "startup-fundraising": "Startup Fundraising Data Room",
      "fund-management": "Fundraising & Reporting Data Room",
      sales: "Sales Data Room",
      "project-management": "Project Management Data Room",
      operations: "Financial Operations Data Room",
      "real-estate": "Real Estate Data Room",
    };

    return useCaseNames[useCaseValue] || "Data Room";
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    event.stopPropagation();

    if (!name || !companyName || !useCase || !companySize || !tools) {
      toast.error("Please fill out all fields.");
      return;
    }

    // Check if deal size is required but not filled
    if (needsDealSize && !dealSize) {
      toast.error("Please select a deal size.");
      return;
    }

    setLoading(true);

    const dataroomName = getDataroomName(useCase, customUseCase.trim());

    try {
      // Save survey data to team (severed to the mock event sink)
      const dealType = useCase === "other" ? "other" : useCaseToDealType[useCase];
      if (dealType) {
        await trackMockEvent("Team Survey Saved", {
          dealType,
          dealTypeOther: useCase === "other" ? customUseCase.trim() : null,
          dealSize: dealSize || null,
        });
      }

      // Sever note (pin `ed19717`): the trial dataroom POST resolves through
      // the datarooms store's mock `createDataroom` (the billing store has no
      // trial-start action; the seeded workspace already carries the trial).
      const dataroom = await useDataroomsStore.getState().createDataroom({
        name: dataroomName,
      });

      void trackMockEvent("Dataroom Trial Created", {
        dataroomName,
        useCase: useCase === "other" ? customUseCase.trim() : useCase,
        companySize,
        dealSize,
        dataroomId: dataroom.id,
      });
      toast.success("Free trial started! 🎉");

      // Navigate to dataroom choice page (scratch vs templates)
      router.push(`/welcome?type=dataroom-choice&dataroomId=${dataroom.id}`);
    } catch (error) {
      toast.error("Error adding dataroom. Please try again.");
      console.error("Error creating dataroom:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      className="z-10 mx-5 flex flex-col items-center space-y-10 text-center sm:mx-auto"
      variants={{
        hidden: { opacity: 0, scale: 0.95 },
        show: {
          opacity: 1,
          scale: 1,
          transition: {
            staggerChildren: 0.2,
          },
        },
      }}
      initial="hidden"
      animate="show"
      exit="hidden"
      transition={{ duration: 0.3, type: "spring" }}
    >
      <motion.div
        variants={STAGGER_CHILD_VARIANTS}
        className="flex flex-col items-center space-y-10 text-center"
      >
        <p className="text-2xl font-bold tracking-tighter text-foreground">
          Papermark
        </p>
        <h1 className="font-display max-w-lg text-3xl font-semibold transition-colors sm:text-4xl">
          Start a 7-day free trial!
        </h1>
      </motion.div>
      <motion.div
        variants={STAGGER_CHILD_VARIANTS}
        className="mx-auto mt-24 w-full max-w-md text-left"
      >
        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="name" className="opacity-80">
              Your Full Name*
            </Label>
            <Input
              id="name"
              type="text"
              autoComplete="off"
              data-1p-ignore
              placeholder="John Doe"
              className="mb-4 mt-1 w-full"
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="company-name" className="opacity-80">
              Company Name*
            </Label>
            <Input
              id="company-name"
              type="text"
              autoComplete="off"
              data-1p-ignore
              placeholder="ACME Inc."
              className="mb-4 mt-1 w-full"
              onChange={(e) => setCompanyName(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label className="opacity-80">Company Size*</Label>
            <Select onValueChange={(value) => setCompanySize(value)}>
              <SelectTrigger>
                <SelectValue placeholder="Select a company size" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">1 employee</SelectItem>
                <SelectItem value="2-10">2-10 employees</SelectItem>
                <SelectItem value="11-50">11-50 employees</SelectItem>
                <SelectItem value="51-200">51-200 employees</SelectItem>
                <SelectItem value="201-500">201-500 employees</SelectItem>
                <SelectItem value="501-1000">501-1,000 employees</SelectItem>
                <SelectItem value="1001-5000">1,001-5,000 employees</SelectItem>
                <SelectItem value="5001-10000">
                  5,001-10,000 employees
                </SelectItem>
                <SelectItem value="10001+">10,001+ employees</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="opacity-80">Use Case*</Label>
            <Select
              onValueChange={(value) => {
                setUseCase(value);
                if (value !== "other") {
                  setCustomUseCase("");
                }
                // Reset deal size when use case changes
                setDealSize("");
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select your use case" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="mergers-and-acquisitions">
                  Mergers & Acquisitions
                </SelectItem>
                <SelectItem value="startup-fundraising">
                  Startup Fundraising
                </SelectItem>
                <SelectItem value="fund-management">
                  Fundraising & Reporting
                </SelectItem>
                <SelectItem value="sales">Sales</SelectItem>
                <SelectItem value="project-management">
                  Project Management
                </SelectItem>
                <SelectItem value="operations">Financial Operations</SelectItem>
                <SelectItem value="real-estate">Real Estate</SelectItem>

                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
            {useCase === "other" && (
              <input
                type="text"
                className="mt-2 w-full rounded border border-gray-300 px-3 py-2 text-sm"
                placeholder="Please specify your use case"
                value={customUseCase}
                onChange={(e) => setCustomUseCase(e.target.value)}
              />
            )}
          </div>

          {/* Deal Size - shown after use case is selected (except project-management and operations) */}
          {needsDealSize && (
            <div className="space-y-1">
              <Label className="opacity-80">
                {useCase === "startup-fundraising" || useCase === "fund-management"
                  ? "How much are you raising?*"
                  : "What's the deal size?*"}
              </Label>
              <Select onValueChange={(value) => setDealSize(value)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select deal size" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="0-500k">$0 - $500K</SelectItem>
                  <SelectItem value="500k-5m">$500K - $5M</SelectItem>
                  <SelectItem value="5m-10m">$5M - $10M</SelectItem>
                  <SelectItem value="10m-100m">$10M - $100M</SelectItem>
                  <SelectItem value="100m+">$100M+</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-1">
            <Label htmlFor="tools" className="opacity-80">
              Tools*
            </Label>
            <Input
              id="tools"
              type="text"
              autoComplete="off"
              data-1p-ignore
              placeholder="Current software you are using for data rooms"
              className="mb-4 mt-1 w-full"
              onChange={(e) => setTools(e.target.value)}
            />
          </div>

          <div className="space-y-4 text-center">
            <Button
              type="submit"
              className="h-9 w-full"
              disabled={
                !tools ||
                !companySize ||
                !useCase ||
                !name ||
                !companyName ||
                (useCase === "other" && !customUseCase.trim()) ||
                (needsDealSize && !dealSize)
              }
              loading={loading}
            >
              Access your data room
            </Button>

            <div className="text-xs text-muted-foreground">
              No credit card is required. After the trial, upgrade to{" "}
              <button
                type="button"
                className="underline"
                onClick={() => setUpgradeOpen(true)}
              >
                Papermark Data Rooms
              </button>{" "}
              to continue using advanced data room features.
            </div>
          </div>
        </form>
      </motion.div>
      <UpgradePlanModal
        open={upgradeOpen}
        setOpen={setUpgradeOpen}
        clickedPlan="datarooms"
        trigger="dataroom_trial_form"
      />
    </motion.div>
  );
}
