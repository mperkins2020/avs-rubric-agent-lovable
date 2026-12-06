/**
 * Conservative normalization of a submitted diagnostic URL into a public
 * company hostname for analytics (`scored_hostname`). Returns null whenever
 * safety cannot be established; the diagnostic itself is never affected.
 * Pure function: no network lookups, no storage.
 */

const RESERVED_SUFFIXES = [
  "localhost", "local", "internal", "intranet", "lan", "home", "corp", "test",
  "example", "invalid", "onion", "arpa", "localdomain", "private",
];

/** Platform/tenant hosting where the subdomain belongs to an individual tenant. */
const TENANT_PLATFORM_SUFFIXES = [
  "lovable.app", "lovableproject.com", "vercel.app", "netlify.app", "herokuapp.com",
  "github.io", "gitlab.io", "pages.dev", "workers.dev", "web.app", "firebaseapp.com",
  "ngrok.io", "ngrok-free.app", "ngrok.app", "replit.app", "repl.co", "glitch.me",
  "onrender.com", "fly.dev", "azurewebsites.net", "cloudfront.net", "amazonaws.com",
  "appspot.com", "wixsite.com", "squarespace.com", "webflow.io", "framer.app",
  "framer.website", "carrd.co", "notion.site", "substack.com", "medium.com",
  "wordpress.com", "blogspot.com", "myshopify.com", "bubbleapps.io", "softr.app",
  "typedream.app", "super.site", "bolt.new", "stackblitz.io", "codesandbox.io",
];

/** Personal / contact mail domains — never a scored company. */
const PERSONAL_DOMAINS = [
  "gmail.com", "googlemail.com", "yahoo.com", "hotmail.com", "outlook.com", "live.com",
  "msn.com", "icloud.com", "me.com", "mac.com", "aol.com", "proton.me", "protonmail.com",
  "gmx.com", "gmx.net", "mail.com", "yandex.com", "zoho.com", "hey.com", "fastmail.com",
];

/** Two-label public suffixes so `acme.co.uk` counts as a registrable domain. */
const SECOND_LEVEL_SUFFIXES = new Set([
  "co.uk", "org.uk", "ac.uk", "com.au", "net.au", "org.au", "co.nz", "co.jp", "co.in",
  "com.br", "com.mx", "co.za", "com.sg", "com.hk", "co.kr", "com.tr", "com.cn",
]);

/** Reviewed public company subdomain labels (product/docs surfaces). */
const ALLOWED_SUBDOMAIN_LABELS = new Set([
  "docs", "help", "support", "developers", "developer", "status", "blog", "learn",
  "community", "trust", "security", "academy", "pricing", "product", "platform",
]);

const LABEL_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

function endsWithSuffix(host: string, suffix: string): boolean {
  return host === suffix || host.endsWith(`.${suffix}`);
}

export function normalizeScoredHostname(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const raw = input.trim();
  if (!raw || raw.length > 2048) return null;
  // Control characters, inner whitespace, credentials or email-like input.
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f\s\\]/.test(raw)) return null;
  if (raw.includes("@")) return null;

  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw);
  if (hasScheme && !/^https?:\/\//i.test(raw)) return null;
  const candidate = hasScheme ? raw : `https://${raw}`;

  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username || url.password) return null;

  let host = url.hostname.toLowerCase();
  if (!host || host.startsWith("[") || host.includes(":")) return null; // IPv6
  host = host.replace(/\.$/, "");
  if (host.startsWith("www.")) host = host.slice(4);

  const labels = host.split(".");
  if (labels.length < 2) return null; // single-label / localhost
  if (labels.some((l) => !LABEL_RE.test(l))) return null;
  if (labels.some((l) => l.startsWith("xn--"))) return null; // punycode: ambiguous
  const tld = labels[labels.length - 1];
  if (!/^[a-z]{2,63}$/.test(tld)) return null; // numeric last label → IP form
  if (labels.every((l) => /^(?:0x[0-9a-f]+|\d+)$/.test(l))) return null;

  if (RESERVED_SUFFIXES.some((s) => endsWithSuffix(host, s))) return null;
  if (TENANT_PLATFORM_SUFFIXES.some((s) => endsWithSuffix(host, s))) return null;
  if (PERSONAL_DOMAINS.some((s) => endsWithSuffix(host, s))) return null;

  const lastTwo = labels.slice(-2).join(".");
  const registrableLabels = SECOND_LEVEL_SUFFIXES.has(lastTwo) ? 3 : 2;
  if (labels.length < registrableLabels) return null;
  const extra = labels.length - registrableLabels;
  if (extra === 0) return host;
  if (extra === 1 && ALLOWED_SUBDOMAIN_LABELS.has(labels[0])) return host;
  return null; // unreviewed or tenant/user-specific subdomain
}
