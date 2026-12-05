/**
 * The severed `/api/help` Help-Center article index — single-sourced for
 * every article-search surface (`NavUser`'s command dialog, `ProfileMenu`'s
 * "Need help?" dialog and the controlled `SearchCommand`). Upstream fetches
 * `/api/help?locale&q=` at runtime; the clone resolves a static article
 * index with a ~200ms latency tick, filtered client-side by the query, and
 * article links fold to `APP_DOMAIN`.
 */

export interface HelpArticle {
  data: {
    slug: string;
    title: string;
    description?: string;
  };
}

export const MOCK_HELP_ARTICLES: HelpArticle[] = [
  {
    data: {
      slug: "getting-started",
      title: "Getting started with Papermark",
      description: "Share your first document and track engagement.",
    },
  },
  {
    data: {
      slug: "datarooms",
      title: "Building your first data room",
      description: "Organize documents, invite viewers and manage access.",
    },
  },
  {
    data: {
      slug: "links-and-permissions",
      title: "Link permissions & access controls",
      description: "Passwords, expirations, email verification and more.",
    },
  },
  {
    data: {
      slug: "billing-and-plans",
      title: "Billing, plans & upgrades",
      description: "Compare plans and manage your subscription.",
    },
  },
];

export async function fetchMockArticles(query?: string): Promise<HelpArticle[]> {
  await new Promise((resolve) => setTimeout(resolve, 200));
  const normalized = query?.trim().toLowerCase() ?? "";
  if (!normalized) return MOCK_HELP_ARTICLES;
  return MOCK_HELP_ARTICLES.filter(
    (article) =>
      article.data.title.toLowerCase().includes(normalized) ||
      article.data.description?.toLowerCase().includes(normalized),
  );
}
