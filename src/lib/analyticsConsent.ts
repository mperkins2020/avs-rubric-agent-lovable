/**
 * Shared analytics-consent adapter for the `vt_consent` cookie.
 *
 * Contract (shared with www.valuetempo.com — do not change independently):
 *   name `vt_consent`, values `accepted` | `dismissed`, domain `.valuetempo.com`
 *   on ValueTempo hosts, path `/`, Max-Age 31536000, SameSite=Lax, Secure on
 *   HTTPS, JavaScript-readable. `accepted` means analytics only — advertising
 *   signals are always denied. Unknown/malformed values are treated as
 *   unanswered (denied). Global Privacy Control overrides a stored acceptance.
 */

export const CONSENT_COOKIE = "vt_consent";
export const CONSENT_MAX_AGE = 60 * 60 * 24 * 365;
export type ConsentValue = "accepted" | "dismissed";

const CHANNEL_NAME = "vt_consent";
const POLL_MS = 2000;

/** Reads the stored choice. Never throws; unknown or malformed values → null. */
export function readConsent(cookieString?: string): ConsentValue | null {
  let source = cookieString;
  if (source === undefined) {
    if (typeof document === "undefined") return null;
    try {
      source = document.cookie;
    } catch {
      return null;
    }
  }
  const match = source.match(/(?:^|;\s*)vt_consent=([^;]*)/);
  if (!match) return null;
  let value: string;
  try {
    value = decodeURIComponent(match[1]);
  } catch {
    return null;
  }
  return value === "accepted" || value === "dismissed" ? value : null;
}

export function isGpcEnabled(): boolean {
  if (typeof navigator === "undefined") return false;
  return (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
}

/** True only for a valid stored acceptance without a GPC override. */
export function hasAnalyticsConsent(): boolean {
  return !isGpcEnabled() && readConsent() === "accepted";
}

function cookieDomainAttr(): string {
  const host = window.location.hostname;
  return /(^|\.)valuetempo\.com$/.test(host) ? "; domain=.valuetempo.com" : "";
}

/** Writes the choice. `accepted` is never written while GPC is on. */
export function writeConsent(value: ConsentValue): void {
  if (typeof document === "undefined") return;
  if (value === "accepted" && isGpcEnabled()) return;
  const secureAttr = window.location.protocol === "https:" ? "; Secure" : "";
  try {
    document.cookie = `${CONSENT_COOKIE}=${value}${cookieDomainAttr()}; path=/; max-age=${CONSENT_MAX_AGE}; SameSite=Lax${secureAttr}`;
  } catch {
    // Blocked cookies cannot grant permission. Do not crash the application.
  }
  notifyConsentChanged();
}

/** Consent Mode also governs native Visitor interactions; it must not depend
 * on the GA4 tag loading, build mode, hostname or cutover readiness. */
export function signalConsent(): void {
  if (typeof window.gtag !== "function") return;
  window.gtag("consent", "update", {
    analytics_storage: hasAnalyticsConsent() ? "granted" : "denied",
    ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied",
  });
}

type Listener = (granted: boolean) => void;
const listeners = new Set<Listener>();
let lastGranted: boolean | null = null;
let lastChoice: ConsentValue | null = null;
let channel: BroadcastChannel | null = null;
let started = false;
let pollTimer: ReturnType<typeof setInterval> | null = null;

function check() {
  const granted = hasAnalyticsConsent();
  const choice = readConsent();
  if (granted === lastGranted && choice === lastChoice) return;
  lastGranted = granted;
  lastChoice = choice;
  signalConsent();
  listeners.forEach((l) => l(granted));
}

/** Re-evaluates consent now and tells same-origin tabs to do the same. */
export function notifyConsentChanged(): void {
  signalConsent();
  check();
  try {
    channel?.postMessage("changed");
  } catch {
    // ignore
  }
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  lastGranted = hasAnalyticsConsent();
  lastChoice = readConsent();
  signalConsent();
  try {
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.onmessage = () => check();
    }
  } catch {
    channel = null;
  }
  try {
    const store = (window as unknown as { cookieStore?: EventTarget }).cookieStore;
    store?.addEventListener?.("change", check);
  } catch {
    // ignore
  }
  window.addEventListener("focus", check);
  document.addEventListener("visibilitychange", check);
  pollTimer = setInterval(check, POLL_MS);
}

/** Subscribe to effective-consent changes (this tab, other tabs, sibling site). */
export function onConsentChange(listener: Listener): () => void {
  start();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Test helper: reset module state. */
export function __resetConsentForTests(): void {
  listeners.clear();
  lastGranted = null;
  lastChoice = null;
  try {
    channel?.close();
  } catch {
    // ignore
  }
  channel = null;
  if (pollTimer) clearInterval(pollTimer);
  pollTimer = null;
  started = false;
  if (typeof window !== "undefined") {
    window.removeEventListener("focus", check);
    document.removeEventListener("visibilitychange", check);
    const store = (window as unknown as { cookieStore?: EventTarget }).cookieStore;
    store?.removeEventListener?.("change", check);
  }
}
