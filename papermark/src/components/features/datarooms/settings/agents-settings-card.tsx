"use client";

import { useState } from "react";
import { CheckCircle, Loader2, XCircle } from "lucide-react";
import { toast } from "sonner";

import PapermarkSparkle from "@/components/shared/icons/papermark-sparkle";
import { cn } from "@/lib/utils";
import { useFeatureFlags } from "@/lib/hooks/use-feature-flags";
import { useDataroomDocuments } from "@/mocks/hooks/use-mock-datarooms";
import { useDataroomsStore } from "@/mocks/stores/datarooms-store";
import { useDocumentsStore } from "@/mocks/stores/documents-store";
import { simulateAsync } from "@/mocks/simulate-async";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import LoadingSpinner from "@/components/ui/loading-spinner";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";

/**
 * 1:1 port of upstream `ee/features/ai/components/agents-settings-card.tsx`
 * (pin `ed19717`) — the canned-AI sever: the OpenAI vector-store indexing
 * POST resolves to a deterministic per-document mock indexing run (450ms
 * ticks through `simulateAsync`), the team AI flag reads the mock feature
 * flags, and the `agentsEnabled` toggle binds the datarooms-store
 * `dataroomSettings` slice. `vectorStoreId` folds to the slice state
 * (`agentsEnabled` gates the indexed status, matching the M2 schema).
 */

interface IndexingRun {
  documentId: string;
  documentName: string;
  status: "pending" | "processing" | "completed" | "failed";
  progress: number;
}

interface AgentsSettingsCardProps {
  dataroomId: string;
  teamId?: string;
  agentsEnabled: boolean;
  vectorStoreId?: string | null;
  onUpdate?: () => void;
}

export function AgentsSettingsCard({
  dataroomId,
  agentsEnabled: initialEnabled,
  onUpdate,
}: AgentsSettingsCardProps) {
  const [agentsEnabled, setAgentsEnabled] = useState(initialEnabled);
  const [loading, setLoading] = useState(false);
  const [indexing, setIndexing] = useState(false);

  // Run tracking state for the deterministic mock indexing pipeline
  const [indexingRuns, setIndexingRuns] = useState<IndexingRun[]>([]);

  // Check if AI feature is enabled for this team
  const { features } = useFeatureFlags();
  const isAIFeatureEnabled = features?.ai ?? false;

  const { documents: dataroomRows } = useDataroomDocuments(dataroomId);
  const documentNames = useDataroomDocumentNames(dataroomId);

  // Don't render if AI feature is not enabled for this team
  if (!isAIFeatureEnabled) {
    return null;
  }

  const handleToggleAgents = async (enabled: boolean) => {
    setLoading(true);

    try {
      await useDataroomsStore
        .getState()
        .updateDataroomSettings(dataroomId, { agentsEnabled: enabled });
      setAgentsEnabled(enabled);
      toast.success(`AI Agents ${enabled ? "enabled" : "disabled"}`);
      onUpdate?.();
    } catch {
      toast.error("Failed to update agents setting");
      setAgentsEnabled(!enabled); // Revert on error
    } finally {
      setLoading(false);
    }
  };

  const handleIndexDataroom = async () => {
    setIndexing(true);
    try {
      if (dataroomRows.length === 0) {
        toast.info("No documents found in dataroom to index");
        setIndexing(false);
        return;
      }
      const runs: IndexingRun[] = documentNames.map((name, index) => ({
        documentId: dataroomRows[index]?.documentId ?? `doc_${index}`,
        documentName: name,
        status: "pending",
        progress: 0,
      }));
      setIndexingRuns(runs);
      // Deterministic batch: each document run ticks pending → completed.
      for (let index = 0; index < runs.length; index++) {
        setIndexingRuns((previous) =>
          previous.map((run, runIndex) =>
            runIndex === index ? { ...run, status: "processing", progress: 45 } : run,
          ),
        );
        await simulateAsync(true, 450);
        setIndexingRuns((previous) =>
          previous.map((run, runIndex) =>
            runIndex === index
              ? { ...run, status: "completed", progress: 100 }
              : run,
          ),
        );
      }
      toast.success("All documents indexed successfully");
      setIndexing(false);
      setIndexingRuns([]);
      onUpdate?.();
    } catch {
      toast.error("Failed to index dataroom");
      setIndexing(false);
    }
  };

  const isIndexed = indexingRuns.length === 0 && (initialEnabled || agentsEnabled);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <PapermarkSparkle className="h-5 w-5 text-primary" />
            <CardTitle>AI Agents</CardTitle>
          </div>
          <span
            className="relative ml-auto flex h-4 w-4"
            title={`AI Agents are ${agentsEnabled ? "" : "not"} enabled`}
          >
            <span
              className={cn(
                "absolute inline-flex h-full w-full rounded-full opacity-75",
                agentsEnabled ? "animate-ping bg-green-400" : "",
              )}
            />
            <span
              className={cn(
                "relative inline-flex h-4 w-4 rounded-full",
                agentsEnabled ? "bg-green-500" : "bg-gray-400",
              )}
            />
          </span>
        </div>
        <CardDescription>
          Enable AI-powered chat to let visitors ask questions about documents
          in this dataroom. Documents must be indexed for chat to work.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex items-center justify-between space-x-2">
          <Label htmlFor="agents-enabled" className="flex flex-col space-y-1">
            <span>Enable AI Agents</span>
            <span className="text-xs font-normal leading-snug text-muted-foreground">
              Allow visitors to chat with AI about these documents
            </span>
          </Label>
          <Switch
            id="agents-enabled"
            checked={agentsEnabled}
            onCheckedChange={handleToggleAgents}
            disabled={loading}
          />
        </div>

        {agentsEnabled && (
          <div className="space-y-4 border-t pt-4">
            <div className="flex items-center justify-between space-x-2">
              <div className="flex flex-col space-y-1">
                <span className="text-sm font-medium">Index Status</span>
                <span className="text-xs text-muted-foreground">
                  {isIndexed
                    ? "Dataroom indexed and ready"
                    : "Dataroom needs to be indexed"}
                </span>
              </div>
              <Button
                onClick={handleIndexDataroom}
                disabled={indexing}
                size="sm"
              >
                {indexing ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Indexing...
                  </>
                ) : (
                  <>Index Dataroom</>
                )}
              </Button>
            </div>

            {/* Batch dataroom indexing status */}
            {indexingRuns.length > 0 && (
              <DataroomIndexingStatus runs={indexingRuns} />
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/** Module-local run list (the ee ai-indexing-status fold). */
function DataroomIndexingStatus({ runs }: { runs: IndexingRun[] }) {
  return (
    <div className="space-y-2 rounded-md border p-3">
      {runs.map((run) => (
        <div key={run.documentId} className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-medium">
              {run.status === "completed" ? (
                <CheckCircle className="h-3.5 w-3.5 text-green-500" />
              ) : run.status === "failed" ? (
                <XCircle className="h-3.5 w-3.5 text-red-500" />
              ) : (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
              )}
              {run.documentName}
            </span>
            <span className="text-muted-foreground">{run.status}</span>
          </div>
          {run.status === "processing" && (
            <Progress value={run.progress} className="h-1" />
          )}
        </div>
      ))}
    </div>
  );
}

function useDataroomDocumentNames(dataroomId: string): string[] {
  const documents = useDocumentsStore((state) => state.documents);
  const { documents: rows } = useDataroomDocuments(dataroomId);
  return rows
    .map((row) => documents.find((document) => document.id === row.documentId)?.name)
    .filter((name): name is string => Boolean(name));
}
