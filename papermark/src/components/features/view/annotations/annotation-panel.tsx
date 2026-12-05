/**
 * @file src/components/features/view/annotations/annotation-panel.tsx
 * @description 1:1 port of upstream `components/view/annotations/annotation-panel.tsx`
 * (pin `ed19717`). `useViewerAnnotations` severs to the viewer-data mock layer
 * and the loose `any`-typed Tiptap JSON renderer tightens to a structural
 * `TiptapNode` recursion (same DOM output).
 */
"use client";

import { useMemo, useState } from "react";

import { ChevronDown, ChevronRight } from "lucide-react";

import { createAdaptiveSurfacePalette } from "@/lib/utils/create-adaptive-surface-palette";
import type { ViewerExperienceBrand } from "@/mocks/viewer-data";
import {
  useViewerAnnotations,
  type ViewerAnnotation,
} from "@/mocks/viewer-data";

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { ScrollArea } from "@/components/ui/scroll-area";

interface AnnotationPanelProps {
  brand?: Partial<ViewerExperienceBrand> | null;
  linkId: string;
  documentId?: string;
  viewId?: string;
  currentPage: number;
  isVisible: boolean;
  onResize?: (size: number) => void;
}

/* ------------------------- typed Tiptap JSON fold -------------------------- */

interface TiptapMark {
  type: string;
}

interface TiptapNode {
  type: string;
  text?: string;
  marks?: TiptapMark[];
  attrs?: { src?: string; alt?: string };
  content?: TiptapNode[];
}

interface TiptapDoc {
  content?: TiptapNode[];
}

/** Plain-text of the first text descendant of a node (list/blockquote folds). */
function firstTextOf(node: TiptapNode | undefined): string {
  if (!node) return "";
  if (typeof node.text === "string") return node.text;
  const first = node.content?.[0];
  return firstTextOf(first);
}

function renderInlineText(
  textNode: TiptapNode,
  textIndex: number,
): React.ReactNode {
  if (textNode.type === "text") {
    let text: React.ReactNode = textNode.text ?? "";
    // Apply formatting if marks exist
    if (textNode.marks) {
      for (const mark of textNode.marks) {
        if (mark.type === "bold") {
          text = (
            <strong key={`bold-${textIndex}`} className="font-semibold">
              {text}
            </strong>
          );
        } else if (mark.type === "italic") {
          text = (
            <em key={`italic-${textIndex}`} className="italic">
              {text}
            </em>
          );
        }
      }
    }
    return text;
  } else if (textNode.type === "image") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        key={textIndex}
        src={textNode.attrs?.src}
        alt={textNode.attrs?.alt || ""}
        className="my-2 h-auto max-w-full rounded-md"
      />
    );
  }
  return null;
}

function AnnotationParagraph({ node }: { node: TiptapNode }) {
  return (
    <p className="mb-2 text-sm leading-relaxed text-gray-700">
      {node.content?.map((textNode, textIndex) => renderInlineText(textNode, textIndex))}
    </p>
  );
}

function AnnotationList({ node, ordered }: { node: TiptapNode; ordered: boolean }) {
  const items = node.content ?? [];
  const ListTag = ordered ? "ol" : "ul";
  return (
    <ListTag
      key={ordered ? "ol" : "ul"}
      className={
        ordered
          ? "mb-2 list-inside list-decimal text-sm text-gray-700"
          : "mb-2 list-inside list-disc text-sm text-gray-700"
      }
    >
      {items.map((listItem, listIndex) => (
        <li key={listIndex} className="mb-1">
          {firstTextOf(listItem)}
        </li>
      ))}
    </ListTag>
  );
}

export function AnnotationPanel({
  brand,
  linkId,
  documentId,
  viewId,
  currentPage,
  isVisible,
  onResize,
}: AnnotationPanelProps) {
  const palette = createAdaptiveSurfacePalette(brand?.accentColor);
  const { annotations, loading } = useViewerAnnotations(
    linkId,
    documentId,
    viewId,
  );
  const [expandedAnnotations, setExpandedAnnotations] = useState<Set<string>>(
    new Set(),
  );

  // Filter annotations for current page
  const currentPageAnnotations = useMemo(() => {
    if (!annotations) return [];
    return annotations.filter((annotation) =>
      annotation.pages.includes(currentPage),
    );
  }, [annotations, currentPage]);

  const toggleAnnotation = (annotationId: string) => {
    const newExpanded = new Set(expandedAnnotations);
    if (newExpanded.has(annotationId)) {
      newExpanded.delete(annotationId);
    } else {
      newExpanded.add(annotationId);
    }
    setExpandedAnnotations(newExpanded);
  };

  const renderContent = (content: unknown) => {
    if (!content) return null;

    // Properly render Tiptap JSON content
    if (typeof content === "object" && content !== null && "content" in content) {
      const doc = content as TiptapDoc;
      return (
        <div className="prose prose-sm max-w-none text-gray-700">
          {(doc.content ?? []).map((node: TiptapNode, index: number) => {
            if (node.type === "paragraph") {
              return <AnnotationParagraph key={index} node={node} />;
            } else if (node.type === "bulletList") {
              return <AnnotationList key={index} node={node} ordered={false} />;
            } else if (node.type === "orderedList") {
              return <AnnotationList key={index} node={node} ordered={true} />;
            } else if (node.type === "blockquote") {
              return (
                <blockquote
                  key={index}
                  className="mb-2 border-l-2 border-gray-300 pl-3 text-sm italic text-gray-600"
                >
                  {firstTextOf(node)}
                </blockquote>
              );
            } else if (node.type === "image") {
              return (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={index}
                  src={node.attrs?.src}
                  alt={node.attrs?.alt || ""}
                  className="my-2 h-auto max-w-full rounded-md"
                />
              );
            }
            return null;
          })}
        </div>
      );
    }

    return <p className="text-sm text-gray-500">No content</p>;
  };

  if (!isVisible) return null;

  return (
    <div className="h-full w-full bg-transparent">
      <ScrollArea className="h-full">
        <div className="space-y-3 p-4">
          {loading ? (
            <div className="flex items-center justify-center py-6">
              <div
                className="text-xs opacity-70"
                style={{ color: palette.textColor }}
              >
                Loading annotations...
              </div>
            </div>
          ) : currentPageAnnotations.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-6 text-center">
              <p
                className="mb-1 text-xs opacity-70"
                style={{ color: palette.textColor }}
              >
                No annotations on this page
              </p>
            </div>
          ) : (
            currentPageAnnotations.map((annotation: ViewerAnnotation) => (
              <div
                key={annotation.id}
                className="rounded-lg border border-gray-300/50 bg-white/95 shadow-sm backdrop-blur-sm transition-all hover:border-gray-400/60 hover:bg-white"
              >
                <Collapsible
                  open={expandedAnnotations.has(annotation.id)}
                  onOpenChange={() => toggleAnnotation(annotation.id)}
                >
                  <CollapsibleTrigger asChild>
                    <div className="w-full cursor-pointer">
                      <div className="flex w-full items-center justify-between p-3">
                        <div className="min-w-0 flex-1">
                          <h4 className="truncate text-sm font-medium text-gray-800">
                            {annotation.title}
                          </h4>
                          <p className="mt-1 text-xs text-gray-500">
                            Page{annotation.pages.length > 1 ? "s" : ""}{" "}
                            {annotation.pages.join(", ")}
                          </p>
                        </div>
                        <button
                          className="ml-2 shrink-0 rounded-md p-1 transition-colors hover:bg-gray-100"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleAnnotation(annotation.id);
                          }}
                        >
                          {expandedAnnotations.has(annotation.id) ? (
                            <ChevronDown className="h-4 w-4 text-gray-600" />
                          ) : (
                            <ChevronRight className="h-4 w-4 text-gray-600" />
                          )}
                        </button>
                      </div>
                    </div>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <div className="border-t border-gray-200 px-3 pb-3 pt-3">
                      <div className="text-sm text-gray-700">
                        {renderContent(annotation.content)}
                      </div>

                      {annotation.images && annotation.images.length > 0 && (
                        <div
                          className="mt-3 grid gap-2"
                          style={{
                            gridTemplateColumns:
                              annotation.images.length === 1
                                ? "1fr"
                                : annotation.images.length === 2
                                  ? "repeat(2, 1fr)"
                                  : "repeat(auto-fit, minmax(120px, 1fr))",
                          }}
                        >
                          {annotation.images.map((image) => (
                            <div
                              key={image.id}
                              className="overflow-hidden rounded-md border border-gray-200"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={image.url}
                                alt={image.filename}
                                className="h-auto max-h-32 w-full object-contain"
                                loading="lazy"
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              </div>
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

// Re-export the shared shape for nav/page consumers.
export type { ViewerAnnotation };
export type { TiptapDoc, TiptapMark, TiptapNode };
