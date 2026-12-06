/**
 * Single owner of Google Analytics (GA4) for the app.
 *
 * Nothing here loads, configures or sends anything unless ALL of these hold,
 * re-checked synchronously before every action:
 *   - production build (import.meta.env.PROD) on exactly app.valuetempo.com
 *   - valid `vt_consent=accepted` and no Global Privacy Control signal
 *   - an allowlisted static route with no auth/token-bearing query or hash
 * Events outside those conditions are dropped immediately — never queued or
 * replayed. Only allowlisted event names and parameter values are sent; no
 * user IDs, emails, scores, URLs or free text. Advertising signals stay denied.
 */
import { hasAnalyticsConsent } from "@/lib/analyticsConsent";
import { normalizeScoredHostname } from "@/utils/analyticsHostname";
import { identifyBookingDestination } from "@/utils/analyticsBooking";

export const GA_MEASUREMENT_ID = "G-PK220LY75P";
export const PRODUCTION_HOST = "app.valuetempo.com";
const PRODUCTION_ORIGIN = `https://${PRODUCTION_HOST}`;
const DISABLE_FLAG = `ga-disable-${GA_MEASUREMENT_ID}`;
const LINKER_DOMAINS = ["www.valuetempo.com", "app.valuetempo.com"];
// Release safety lock: separate cutover authorization is required, including
// verified shared-stream Enhanced Measurement and final privacy wording.
export const GA4_CUTOVER_APPROVED: boolean = false;

export const RETURNING_USER_FLAG = "vt_has_visited";
const FIRST_STARTED_FLAG = "vt_an_first_scan_started";
const FIRST_COMPLETED_FLAG = "vt_an_first_scan_completed";
const ANALYTICS_STORAGE_KEYS = [RETURNING_USER_FLAG, FIRST_STARTED_FLAG, FIRST_COMPLETED_FLAG];

/** Static, allowlisted pages and their static titles. Anything else is not measured. */
const PAGE_TITLES: Record<string, string> = {
  "/": "Home",
  "/results": "Diagnostic report",
  "/methodology": "Methodology",
  "/faq": "FAQ",
  "/resources/case-studies": "Case studies",
  "/resources/case-studies/elevenlabs": "Case study: ElevenLabs",
  "/resources/case-studies/clay": "Case study: Clay",
  "/resources/blog": "Blog",
  "/resources/blog/trust-growth-constraint": "Blog: Trust growth constraint",
  "/resources/blog/vibecoding-ai-startup-tool": "Blog: Vibecoding",
  "/resources/blog/clay-pricing-three-layers": "Blog: Clay pricing",
  "/resources/blog/stable-score-unstable-evidence": "Blog: Engine tuning",
  "/resources/blog/verification-loop": "Blog: Verification loop",
  "/benchmark": "Benchmark",
  "/ai-saas-buyability-benchmark-may-2026": "Benchmark: May 2026",
  "/ai-saas-buyability-benchmark-may-2026/companies-evaluated": "Benchmark: May 2026 companies",
  "/ai-saas-buyability-benchmark-may-2026/thank-you": "Benchmark: May 2026 thank you",
  "/ai-speech-platform-benchmark-june-2026": "Benchmark: June 2026",
  "/ai-search-visibility-aeo-benchmark-august-2026": "Benchmark: August 2026",
};

/** Query/hash keys that mark an auth, token or diagnostic-input context. */
export const SENSITIVE_KEYS = [
  "type", "token_hash", "code", "access_token", "refresh_token", "error", "error_code",
  "error_description", "message", "authorization_id", "next", "auth", "scan", "token",
];

// ---------- Event contract ----------
type ParamSpec = { kind: "enum"; values: readonly string[] } | { kind: "hostname" };
const oneOf = (...values: string[]): ParamSpec => ({ kind: "enum", values });
const HOSTNAME: ParamSpec = { kind: "hostname" };

export const BOOKING_LOCATIONS = [
  "services", "methodology", "faq", "blog_clay_pricing", "blog_trust_growth_constraint",
  "case_study_clay", "case_study_elevenlabs", "benchmark_may_2026_walkthrough",
  "benchmark_may_2026_thank_you", "benchmark_june_2026_hero", "benchmark_june_2026_walkthrough",
] as const;
export type BookingLocation = (typeof BOOKING_LOCATIONS)[number];

const EVENTS: Record<string, { category: string; params: Record<string, ParamSpec> }> = {
  anon_session_start: { category: "account", params: {} },
  returning_user: { category: "account", params: {} },
  signup_modal_opened: { category: "account", params: { reason: oneOf("second_run_fallback", "pdf", "manual", "second_run") } },
  second_run_gate_hit: { category: "diagnostic", params: {} },
  first_scan_started: { category: "diagnostic", params: { scored_hostname: HOSTNAME } },
  diagnostic_started: { category: "diagnostic", params: { scored_hostname: HOSTNAME } },
  first_scan_completed: { category: "diagnostic", params: { scored_hostname: HOSTNAME } },
  diagnostic_completed: { category: "diagnostic", params: { scored_hostname: HOSTNAME } },
  diagnostic_report_viewed: { category: "diagnostic", params: {} },
  diagnostic_cta_clicked: { category: "navigation", params: { location: oneOf("nav", "nav_mobile") } },
  services_viewed: { category: "navigation", params: {} },
  service_cta_clicked: { category: "navigation", params: { location: oneOf("services") } },
  booking_cta_clicked: {
    category: "navigation",
    params: {
      location: oneOf(...BOOKING_LOCATIONS),
      booking_provider: oneOf("google_calendar"),
      booking_link_id: oneOf("cal_main"),
    },
  },
  pdf_cta_clicked: { category: "pdf", params: { source: oneOf("hint_popup", "header_button") } },
  pdf_export_started: { category: "pdf", params: { source: oneOf("hint_popup", "header_button", "auth_resume") } },
  pdf_export_completed: { category: "pdf", params: { source: oneOf("hint_popup", "header_button", "auth_resume") } },
  pdf_hint_shown: { category: "pdf", params: {} },
  pdf_hint_dismissed: { category: "pdf", params: {} },
};
export type AnalyticsEventName = keyof typeof EVENTS;

/** Returns the validated payload, or null when the event name is unknown. */
export function buildEventParams(name: string, params: Record<string, unknown> = {}): Record<string, string> | null {
  const def = Object.prototype.hasOwnProperty.call(EVENTS, name) ? EVENTS[name] : undefined;
  if (!def) return null;
  const out: Record<string, string> = { event_category: def.category };
  for (const [key, spec] of Object.entries(def.params)) {
    const value = params[key];
    if (value === undefined || value === null) continue;
    if (spec.kind === "enum") {
      if (typeof value === "string" && spec.values.includes(value)) out[key] = value;
    } else {
      const host = normalizeScoredHostname(value);
      if (host) out[key] = host;
    }
  }
  return out;
}

// ---------- Environment & context gates ----------
let envOverride: { prod: boolean; hostname: string; cutoverApproved?: boolean } | null = null;
/** Test-only: simulate build mode and hostname. */
export function __setAnalyticsEnvForTests(env: { prod: boolean; hostname: string; cutoverApproved?: boolean } | null) {
  if (import.meta.env.MODE === "test") envOverride = env;
}

export function isEligibleEnvironment(): boolean {
  if (typeof window === "undefined") return false;
  const prod = envOverride ? envOverride.prod : import.meta.env.PROD === true;
  const host = envOverride ? envOverride.hostname : window.location.hostname;
  return prod && host === PRODUCTION_HOST;
}

export function getPageInfo(pathname: string): { path: string; title: string } | null {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const title = PAGE_TITLES[path];
  return title ? { path, title } : null;
}

export function isSensitiveContext(search: string, hash: string): boolean {
  const read = (s: string) => {
    try {
      return new URLSearchParams(s.replace(/^[?#]/, ""));
    } catch {
      return null;
    }
  };
  for (const p of [read(search), read(hash)]) {
    if (!p) return true;
    for (const key of p.keys()) {
      if (SENSITIVE_KEYS.includes(key.toLowerCase())) return true;
    }
  }
  return false;
}

function currentContextAllowed(): boolean {
  const { pathname, search, hash } = window.location;
  return !!getPageInfo(pathname) && !isSensitiveContext(search, hash);
}

let pendingReload = false;

/** Environment + consent (no route check). Gate for analytics-only storage. */
export function hasMeasurementPermission(): boolean {
  return !pendingReload && isEligibleEnvironment() && hasAnalyticsConsent();
}

/** Full gate for loading the tag and for every send. */
export function canMeasure(): boolean {
  const cutover = envOverride?.cutoverApproved ?? GA4_CUTOVER_APPROVED;
  return cutover && hasMeasurementPermission() && currentContextAllowed();
}

// ---------- Tag lifecycle ----------
type Gtag = (...args: unknown[]) => void;
type AnalyticsWindow = Window & { dataLayer?: unknown[]; gtag?: Gtag; [key: string]: unknown };

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

function w(): AnalyticsWindow {
  return window as unknown as AnalyticsWindow;
}

/** Ensures the dataLayer stub exists (index.html normally defines it with all-denied defaults). */
function gtag(...args: unknown[]) {
  const win = w();
  if (typeof win.gtag !== "function") {
    win.dataLayer = win.dataLayer || [];
    win.gtag = function () {
      // eslint-disable-next-line prefer-rest-params
      (win.dataLayer as unknown[]).push(arguments);
    };
  }
  win.gtag(...args);
}

let tagLoaded = false;
let tagReady = false;

function safePageMeta() {
  const info = getPageInfo(window.location.pathname);
  return info
    ? { page_location: `${PRODUCTION_ORIGIN}${info.path}`, page_title: info.title, page_referrer: "" }
    : null;
}

export function isTagLoaded(): boolean {
  return tagLoaded;
}

/** Loads and configures GA4 once per document, only when fully eligible. */
export function initAnalytics(): boolean {
  if (!canMeasure()) return false;
  if (tagLoaded) {
    w()[DISABLE_FLAG] = false;
    return tagReady;
  }
  const meta = safePageMeta();
  if (!meta) return false;
  w()[DISABLE_FLAG] = false;
  gtag("consent", "update", {
    analytics_storage: "granted",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  });
  gtag("js", new Date());
  gtag("config", GA_MEASUREMENT_ID, {
    send_page_view: false,
    linker: { domains: LINKER_DOMAINS },
    ...meta,
  });
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
  script.dataset.vtAnalytics = "ga4";
  tagLoaded = true;
  script.onload = () => {
    if (!canMeasure()) return;
    tagReady = true;
    // Measure only the current page, never earlier navigation or product events.
    trackPageView();
  };
  script.onerror = () => { tagReady = false; };
  document.head.appendChild(script);
  return false;
}

/** Pause/resume an already-loaded tag as the visitor enters/leaves measured routes. */
export function syncRouteGate(): void {
  if (!tagLoaded) return;
  w()[DISABLE_FLAG] = !canMeasure();
}

/** One sanitized page view for the current eligible screen. */
export function trackPageView(): boolean {
  if (!canMeasure()) return false;
  if (!initAnalytics()) return false;
  const meta = safePageMeta();
  if (!meta) return false;
  gtag("set", meta);
  gtag("event", "page_view", { ...meta });
  return true;
}

export function trackEvent(name: AnalyticsEventName | string, params?: Record<string, unknown>): boolean {
  if (!canMeasure() || !tagReady) return false; // no payload generated or queued
  const payload = buildEventParams(name, params);
  if (!payload) return false;
  const meta = safePageMeta();
  gtag("event", name, { ...payload, ...(meta ?? {}) });
  return true;
}

// ---------- Analytics-only storage ----------
function storageGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function storageSet(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // storage unavailable — non-fatal
  }
}

export function clearAnalyticsStorage(): void {
  for (const key of ANALYTICS_STORAGE_KEYS) {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore
    }
  }
}

function clearGaCookies(): void {
  let names: string[] = [];
  try {
    names = document.cookie
      .split(";")
      .map((c) => c.split("=")[0].trim())
      .filter((n) => /^(_ga(_.*)?|_gid|_gat(_.*)?)$/.test(n));
  } catch {
    return;
  }
  const host = window.location.hostname;
  const parts = host.split(".");
  const domains = [""];
  for (let i = 0; i < parts.length - 1; i++) domains.push(`; domain=.${parts.slice(i).join(".")}`);
  for (const name of names) {
    for (const d of domains) {
      document.cookie = `${name}=; path=/${d}; max-age=0; SameSite=Lax`;
    }
  }
}

let sessionStartTracked = false;
let returningTracked = false;

/** anon_session_start once per document — consented only. */
export function trackAnonSessionStart(): void {
  if (!hasMeasurementPermission() || sessionStartTracked) return;
  if (trackEvent("anon_session_start")) sessionStartTracked = true;
}

/**
 * Once per consented document: send returning_user when a consented prior-visit
 * flag exists, then set `vt_has_visited`. Never touched without consent.
 */
export function trackVisit(): void {
  if (!hasMeasurementPermission() || returningTracked) return;
  returningTracked = true;
  if (storageGet(RETURNING_USER_FLAG) === "1") trackEvent("returning_user");
  storageSet(RETURNING_USER_FLAG, "1");
}

/** Best-effort first observation on this consented browser. */
function firstObserved(flag: string): boolean {
  if (!hasMeasurementPermission()) return false;
  if (storageGet(flag) === "1") return false;
  storageSet(flag, "1");
  return true;
}

// ---------- Diagnostic attempt context (memory only, never stored or sent) ----------
let pendingAttemptHostname: string | null | undefined;

export function trackDiagnosticStarted(submittedUrl: string, isFirstAnonymous: boolean): void {
  pendingAttemptHostname = undefined;
  if (!canMeasure() || !tagReady) return;
  const host = normalizeScoredHostname(submittedUrl);
  pendingAttemptHostname = host;
  const params = host ? { scored_hostname: host } : {};
  if (isFirstAnonymous && canMeasure() && firstObserved(FIRST_STARTED_FLAG)) {
    trackEvent("first_scan_started", params);
  }
  trackEvent("diagnostic_started", params);
}

/** Called once when a user-initiated attempt completes successfully. */
export function trackDiagnosticCompleted(): void {
  if (pendingAttemptHostname === undefined) return;
  const host = pendingAttemptHostname ?? null;
  pendingAttemptHostname = undefined;
  const params = host ? { scored_hostname: host } : {};
  if (canMeasure() && firstObserved(FIRST_COMPLETED_FLAG)) {
    trackEvent("first_scan_completed", params);
  }
  trackEvent("diagnostic_completed", params);
}

export function trackBookingClick(location: BookingLocation): void {
  if (!canMeasure() || !tagReady) return;
  const destination = identifyBookingDestination("https://calendar.app.google/sEEJpjA2CLK3RrRz8");
  if (!destination) return;
  trackEvent("booking_cta_clicked", {
    location,
    ...destination,
  });
}

// ---------- Consent transitions ----------
/** Visitor's effective consent was granted (accept, sibling-site accept). */
export function handleConsentGranted(): void {
  trackPageView();
  trackVisit();
}

/**
 * Consent withdrawn/declined or GPC applied: close the gate synchronously,
 * deny all signals, clear analytics-only storage and GA cookies. A loaded tag
 * cannot be unloaded, so the page reloads into the denied, tag-free state
 * (report recovery uses existing session storage).
 */
export function handleConsentRevoked(options: { reload?: () => void } = {}): void {
  const win = w();
  win[DISABLE_FLAG] = true;
  tagReady = false;
  gtag("consent", "update", {
    analytics_storage: "denied",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  });
  clearAnalyticsStorage();
  clearGaCookies();
  pendingAttemptHostname = undefined;
  sessionStartTracked = false;
  returningTracked = false;
  if (tagLoaded) {
    pendingReload = true;
    (options.reload ?? (() => window.location.reload()))();
  }
}

/** Test-only reset. */
export function __resetAnalyticsForTests(): void {
  if (import.meta.env.MODE !== "test") return;
  tagLoaded = false;
  tagReady = false;
  pendingReload = false;
  sessionStartTracked = false;
  returningTracked = false;
  pendingAttemptHostname = undefined;
}
