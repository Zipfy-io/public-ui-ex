"use client";

import { useRouter } from "next/navigation";

import { useEffect, useState } from "react";

import {
  BriefcaseIcon,
  BuildingIcon,
  FileTextIcon,
  FolderKanbanIcon,
  HomeIcon,
  LineChartIcon,
  RocketIcon,
  ShoppingCartIcon,
  TrendingUpIcon,
} from "lucide-react";
import { motion } from "motion/react";
import { toast } from "sonner";
import { z } from "zod";

import { STAGGER_CHILD_VARIANTS } from "@/lib/constants";
import {
  applyTemplateSchema,
  type DataroomTemplateType,
} from "@/lib/dataroom-templates-schemas";
import { trackMockEvent } from "@/mocks/api/event-sink";
import { getDataroom } from "@/mocks/stores/datarooms-store";
import { simulateAsync } from "@/mocks/simulate-async";

const TEMPLATES = [
  {
    id: "startup-fundraising",
    name: "Startup Fundraising",
    icon: RocketIcon,
  },
  {
    id: "series-a-plus",
    name: "Series A+ Fundraising",
    icon: TrendingUpIcon,
  },
  {
    id: "raising-first-fund",
    name: "Raising a Fund",
    icon: LineChartIcon,
  },
  {
    id: "ma-acquisition",
    name: "M&A / Acquisition",
    icon: BriefcaseIcon,
  },
  {
    id: "sales-dataroom",
    name: "Sales Data Room",
    icon: ShoppingCartIcon,
  },
  {
    id: "real-estate-transaction",
    name: "Real Estate",
    icon: HomeIcon,
  },
  {
    id: "fund-management",
    name: "Fund Management",
    icon: BuildingIcon,
  },
  {
    id: "portfolio-management",
    name: "Portfolio Management",
    icon: FolderKanbanIcon,
  },
  {
    id: "project-management",
    name: "Project Management",
    icon: FileTextIcon,
  },
] satisfies Array<{ id: DataroomTemplateType; name: string; icon: typeof RocketIcon }>;

export default function DataroomTemplates({
  dataroomId,
}: {
  dataroomId: string;
}) {
  const router = useRouter();
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [isValidDataroomId, setIsValidDataroomId] = useState(false);

  // Sever note (pin `ed19717`): the upstream dataroom-id gate parsed a
  // database cuid; the clone validates against the datarooms store instead.
  useEffect(() => {
    const exists = Boolean(getDataroom(dataroomId));
    if (!exists) {
      console.error("Invalid dataroom ID");
      toast.error("Invalid dataroom ID. Redirecting...");
      router.push("/documents");
      return;
    }
    setIsValidDataroomId(true);
  }, [dataroomId, router]);

  // Sever note: the upstream apply-template POST created the folder tree
  // server-side; the clone validates the template type and records the
  // application through the mock event sink (folder rows land with the
  // dataroom detail milestone), preserving the toast + navigation behavior.
  const handleTemplateSelect = async (templateType: string) => {
    setSelectedTemplate(templateType);
    setLoading(true);

    try {
      const parsed = applyTemplateSchema.parse({ type: templateType });

      await simulateAsync(true);

      void trackMockEvent("Dataroom Template Applied", {
        dataroomId,
        templateType: parsed.type,
      });

      toast.success("Template applied successfully! 🎉");
      router.push(`/datarooms/${dataroomId}/documents`);
    } catch (error) {
      if (error instanceof z.ZodError) {
        console.error("Invalid template type:", error);
        toast.error("Invalid template type.");
      } else {
        console.error("Error applying template:", error);
        toast.error("Error applying template. Please try again.");
      }
      setLoading(false);
      setSelectedTemplate(null);
    }
  };

  // Don't render until dataroomId is validated
  if (!isValidDataroomId) {
    return null;
  }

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
        <h1 className="font-display max-w-md text-3xl font-semibold transition-colors sm:text-4xl">
          Select a template to get started
        </h1>
      </motion.div>

      <motion.div
        variants={STAGGER_CHILD_VARIANTS}
        className="grid w-full grid-cols-3 divide-x divide-y divide-border overflow-hidden rounded-md border border-border text-foreground"
      >
        {TEMPLATES.map((template) => {
          const Icon = template.icon;
          const isSelected = selectedTemplate === template.id;
          const isLoading = loading && isSelected;

          return (
            <button
              key={template.id}
              onClick={() => void handleTemplateSelect(template.id)}
              disabled={loading}
              className="relative flex min-h-[200px] flex-col items-center justify-center space-y-5 overflow-hidden p-5 transition-colors hover:bg-gray-200 hover:dark:bg-gray-800 md:p-10"
            >
              <Icon className="pointer-events-none h-auto w-12 sm:w-12" />
              <p>{template.name}</p>
              {isLoading && (
                <div className="absolute inset-0 flex items-center justify-center bg-white/50 dark:bg-gray-900/50">
                  <div className="h-6 w-6 animate-spin rounded-full border-2 border-gray-300 border-t-[#fb7a00]" />
                </div>
              )}
            </button>
          );
        })}
      </motion.div>
    </motion.div>
  );
}
