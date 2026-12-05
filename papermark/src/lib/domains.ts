/**
 * Client-safe fold of upstream `lib/domains.ts` (pin `ed19717`): the domain
 * validation regex + subdomain helpers shared by the settings Domains
 * surface. The Vercel DNS API calls (`addDomainToVercel` etc.) are severed —
 * domain lifecycle resolves through the settings store's mock verify stages.
 */

export const validDomainRegex = new RegExp(
  /^([a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/,
);

export const getSubdomain = (name: string, apexName: string) => {
  if (name === apexName) return null;
  return name.slice(0, name.length - apexName.length - 1);
};
