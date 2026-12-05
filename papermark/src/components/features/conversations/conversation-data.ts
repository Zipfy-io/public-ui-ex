/**
 * Canned conversation domain for the dataroom Conversations/FAQ tabs
 * (catalog PAGE-1008/1009 "canned AI" norm — the upstream pages ship their
 * own MockConversationsUI; the clone extracts the data so the list, detail
 * and FAQ surfaces share one source). Replies resolve through the
 * viewer-store `simulateAiResponse` canned-AI seam.
 */

export interface CannedConversation {
  id: string;
  email: string;
  document: string;
  message: string;
  time: string;
  unread: number;
}

export interface CannedMessage {
  id: string;
  author: "visitor" | "team";
  body: string;
  at: string;
}

export interface CannedFaq {
  id: string;
  question: string;
  answer: string;
  status: "PUBLISHED" | "DRAFT";
  updatedAt: string;
}

export const CANNED_CONVERSATIONS: CannedConversation[] = [
  {
    id: "conv_1",
    email: "investor@acme.com",
    document: "Financial Reports",
    message: "Can you clarify the revenue projections on page 3?",
    time: "2 hours ago",
    unread: 2,
  },
  {
    id: "conv_2",
    email: "partner@venture.co",
    document: "Legal Documents",
    message: "The legal terms look good. One question about...",
    time: "5 hours ago",
    unread: 1,
  },
  {
    id: "conv_3",
    email: "analyst@corp.io",
    document: "Executive Summary",
    message: "Thanks for sharing. Could you provide more detail...",
    time: "1 day ago",
    unread: 0,
  },
  {
    id: "conv_4",
    email: "director@fund.com",
    document: "Market Analysis.pdf",
    message: "I'd like to discuss the market analysis further.",
    time: "2 days ago",
    unread: 0,
  },
  {
    id: "conv_5",
    email: "cfo@enterprise.com",
    document: "Product Roadmap",
    message: "We reviewed the product roadmap and have a few...",
    time: "3 days ago",
    unread: 0,
  },
];

export const CANNED_THREADS: Record<string, CannedMessage[]> = {
  conv_1: [
    {
      id: "msg_1",
      author: "visitor",
      body: "Can you clarify the revenue projections on page 3?",
      at: "2 hours ago",
    },
  ],
  conv_2: [
    {
      id: "msg_2",
      author: "visitor",
      body: "The legal terms look good. One question about the indemnification clause — does it cap liability at fees paid?",
      at: "5 hours ago",
    },
  ],
  conv_3: [
    {
      id: "msg_3",
      author: "visitor",
      body: "Thanks for sharing. Could you provide more detail on the churn assumptions?",
      at: "1 day ago",
    },
  ],
};

export const CANNED_FAQS: CannedFaq[] = [
  {
    id: "faq_1",
    question: "Who can I contact about the financials?",
    answer:
      "Reach out to the deal team through the conversation panel — we respond within one business day.",
    status: "PUBLISHED",
    updatedAt: "2026-11-18",
  },
  {
    id: "faq_2",
    question: "Are the documents watermarked?",
    answer:
      "Yes — every PDF view carries a per-visitor watermark for compliance.",
    status: "PUBLISHED",
    updatedAt: "2026-11-16",
  },
  {
    id: "faq_3",
    question: "Will more diligence materials be added?",
    answer: "Additional data-room materials are uploaded weekly.",
    status: "DRAFT",
    updatedAt: "2026-11-14",
  },
];
