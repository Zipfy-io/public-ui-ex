"use client";

import { useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { CANNED_FAQS, type CannedFaq } from "./conversation-data";

/**
 * 1:1 fold of upstream `ee/features/conversations/pages/faq-overview.tsx`
 * (pin `ed19717`; the canned FAQ domain replaces the FAQ endpoints): the
 * published-FAQ table with the PUBLISHED/DRAFT publish-toggle per row and
 * the edit dialog (question + answer fields).
 */
export function FaqOverview({ dataroomId }: { dataroomId: string }) {
  const [faqs, setFaqs] = useState<CannedFaq[]>(CANNED_FAQS);
  const [faqToEdit, setFaqToEdit] = useState<CannedFaq | null>(null);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");

  const handleStatusToggle = async (faq: CannedFaq) => {
    const newStatus = faq.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
    setFaqs((previous) =>
      previous.map((candidate) =>
        candidate.id === faq.id ? { ...candidate, status: newStatus } : candidate,
      ),
    );
    const isPublish = newStatus === "PUBLISHED";
    toast.success(`FAQ ${isPublish ? "published" : "unpublished"} successfully`);
  };

  const openEdit = (faq: CannedFaq) => {
    setFaqToEdit(faq);
    setQuestion(faq.question);
    setAnswer(faq.answer);
  };

  const saveEdit = () => {
    if (!faqToEdit) return;
    setFaqs((previous) =>
      previous.map((candidate) =>
        candidate.id === faqToEdit.id
          ? { ...candidate, question, answer, updatedAt: "just now" }
          : candidate,
      ),
    );
    toast.success("FAQ updated successfully");
    setFaqToEdit(null);
  };

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-lg border bg-white dark:border-gray-800 dark:bg-gray-900">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="px-4">Question</TableHead>
              <TableHead className="px-4">Answer</TableHead>
              <TableHead className="px-4">Status</TableHead>
              <TableHead className="px-4 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {faqs.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="h-24 text-center text-sm text-muted-foreground">
                  No FAQs yet. Answers published here appear to dataroom visitors.
                </TableCell>
              </TableRow>
            ) : (
              faqs.map((faq) => (
                <TableRow key={faq.id}>
                  <TableCell className="max-w-sm px-4 font-medium">
                    {faq.question}
                  </TableCell>
                  <TableCell className="max-w-md px-4 text-sm text-muted-foreground">
                    {faq.answer}
                  </TableCell>
                  <TableCell className="px-4">
                    <Badge
                      variant={faq.status === "PUBLISHED" ? "default" : "secondary"}
                    >
                      {faq.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="px-4 text-right">
                    <div className="flex justify-end gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEdit(faq)}
                      >
                        Edit
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => void handleStatusToggle(faq)}
                      >
                        {faq.status === "PUBLISHED" ? "Unpublish" : "Publish"}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog
        open={faqToEdit !== null}
        onOpenChange={(open) => !open && setFaqToEdit(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit FAQ</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="faq-question">Question</Label>
              <Textarea
                id="faq-question"
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                rows={2}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="faq-answer">Answer</Label>
              <Textarea
                id="faq-answer"
                value={answer}
                onChange={(event) => setAnswer(event.target.value)}
                rows={4}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setFaqToEdit(null)}>
                Cancel
              </Button>
              <Button onClick={saveEdit} disabled={!question.trim() || !answer.trim()}>
                Save FAQ
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      <span className="hidden">{dataroomId}</span>
    </div>
  );
}
