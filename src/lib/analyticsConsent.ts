/**
 * Shared consent decision and activation-lock module (Fresh Consent Migration
 * Contract v3). The ONLY place that reads or writes `vt_consent` /
 * `vt_consent_v`, decides eligibility, holds the release lock and the
 * document-lifetime invalidation latch. Used by the early bootstrap, the
 * consent UI, GA4 and native custom events, and analytics-only storage.
 *
 * Shared with www.valuetempo.com — do not change independently of the contract.
 */

export const CONSENT_COOKIE = "vt_consent";
export const COMPANION_COOKIE = "vt_consent_v";
/** Cookie value of the companion. Bump only to force re-consent. */
export const CONTRACT_VERSION = "2";
export const CONSENT_MAX_AGE = 60 * 60 * 24 * 365;
export const GA_MEASUREMENT_ID = "G-PK220LY75P";
export const GA_DISABLE_FLAG = `ga-disable-${GA_MEASUREMENT_ID}`;
export const PRODUCTION_HOST = "app.valuetempo.com";
/** Release activation lock: separate cutover authorization is required. */
export const GA4_CUTOVER_APPROVED: boolean = false;
/** Companion removal attempt times (ms from the first attempt), contract §5.3. */
export const COMPANION_RETRY_SCHEDULE_MS = [0, 50, 150] as const;
export const POLL_MS = 2000;
const MAX_RAW_LENGTH = 64;

export const RETURNING_USER_FLAG = "vt_has_visited";
export const ANALYTICS_STORAGE_KEYS = [RETURNING_USER_FLAG, "vt_an_first_scan_started", "vt_an_first_scan_completed"];

export type ConsentState = "declined" | "legacy" | "fresh" | "inconsistent" | "unanswered";
export type ConsentDecision = {
  state: ConsentState;
  mayCollect: boolean;
  removeCompanion: boolean;
  stateAfter: ConsentState;
};

// ---------- Strict counting parser and decision function (§3) ----------
const OVERSIZE = "\u0000oversize";
const UNDECODABLE = "\u0000undecodable";

function classify(raw: string): string {
  if (raw.length > MAX_RAW_LENGTH) return OVERSIZE;
  try {
    return decodeURIComponent(raw);
  } catch {
    return UNDECODABLE;
  }
}

/** Counts every exact-name occurrence before decoding, size checks or filtering. Never throws. */
export function parseConsentCookies(cookie: unknown): { consent: string[]; companion: string[] } {
  const consent: string[] = [];
  const companion: string[] = [];
  const source = typeof cookie === "string" ? cookie : "";
  for (const part of source.split(";")) {
    const pair = part.replace(/^\s+/, "");
    if (!pair) continue;
    const i = pair.indexOf("=");
    if (i < 0) continue;
    const name = pair.slice(0, i);
    if (name === CONSENT_COOKIE) consent.push(classify(pair.slice(i + 1)));
    else if (name === COMPANION_COOKIE) companion.push(classify(pair.slice(i + 1)));
  }
  return { consent, companion };
}

function decideState(consent: string[], companion: string[]): ConsentState {
  if (consent.includes("dismissed")) return "declined";
  if (consent.length === 1 && consent[0] === "accepted") {
    if (companion.length === 0) return "legacy";
    return companion.length === 1 && companion[0] === CONTRACT_VERSION ? "fresh" : "inconsistent";
  }
  if (consent.length === 0) return companion.length === 0 ? "unanswered" : "inconsistent";
  return "inconsistent";
}

/** Pure decision function shared with the website (37 vectors). Never throws. */
export function evaluateConsent(input: { cookie?: unknown; gpc?: boolean; locked?: boolean }): ConsentDecision {
  const { consent, companion } = parseConsentCookies(input.cookie);
  const state = decideState(consent, companion);
  const gpc = input.gpc === true;
  const removeCompanion = (gpc && state === "fresh") || (companion.length >= 1 && state !== "fresh");
  const stateAfter = removeCompanion ? decideState(consent, []) : state;
  return { state, mayCollect: state === "fresh" && !gpc && input.locked !== true, removeCompanion, stateAfter };
}

// ---------- Environment, lock, GPC ----------
type Env = { prod: boolean; hostname: string; cutoverApproved?: boolean };
let envOverride: Env | null = null;
/** Test-only: simulate build mode, hostname and the lock. */
export function __setConsentEnvForTests(env: Env | null) {
  if (import.meta.env.MODE === "test") envOverride = env;
}

export function isProductionHost(): boolean {
  if (typeof window === "undefined") return false;
  const prod = envOverride ? envOverride.prod : import.meta.env.PROD === true;
  const host = envOverride ? envOverride.hostname : window.location.hostname;
  return prod && host === PRODUCTION_HOST;
}

export function isActivationLocked(): boolean {
  return !(envOverride?.cutoverApproved ?? GA4_CUTOVER_APPROVED);
}

export function isGpcEnabled(): boolean {
  try {
    if (typeof navigator === "undefined") return false;
    return (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
  } catch {
    return true; // unreadable privacy signal fails closed
  }
}

function isGaDisabled(): boolean {
  try {
    return (window as unknown as Record<string, unknown>)[GA_DISABLE_FLAG] === true;
  } catch {
    return true;
  }
}
function setGaDisabled(value: boolean) {
  try {
    (window as unknown as Record<string, unknown>)[GA_DISABLE_FLAG] = value;
  } catch {
    // ignore
  }
}

// ---------- Cookie I/O (host-only and Domain-scoped variants) ----------
export interface CookieIO {
  /** May throw; every caller fails closed. */
  read(): string;
  write(name: string, value: string): void;
  /** Deletes the Domain=.valuetempo.com variant and the host-only variant at Path=/. */
  remove(name: string): void;
}

function domainAttr(): string {
  const host = window.location.hostname;
  return /(^|\.)valuetempo\.com$/.test(host) ? "; Domain=.valuetempo.com" : "";
}
function secureAttr(): string {
  return window.location.protocol === "https:" ? "; Secure" : "";
}

export const documentCookieIO: CookieIO = {
  read: () => document.cookie,
  write(name, value) {
    document.cookie = `${name}=${value}${domainAttr()}; Path=/; Max-Age=${CONSENT_MAX_AGE}; SameSite=Lax${secureAttr()}`;
  },
  remove(name) {
    const base = `${name}=; Path=/; Max-Age=0; SameSite=Lax${secureAttr()}`;
    const domain = domainAttr();
    if (domain) document.cookie = `${base}${domain}`;
    document.cookie = base; // host-only duplicate
  },
};

let io: CookieIO = documentCookieIO;
/** Test-only: inject a fault-injecting cookie jar. */
export function __setCookieIOForTests(next: CookieIO | null) {
  if (import.meta.env.MODE === "test") io = next ?? documentCookieIO;
}

function safeRead(): { ok: boolean; cookie: string } {
  try {
    const cookie = io.read();
    return typeof cookie === "string" ? { ok: true, cookie } : { ok: false, cookie: "" };
  } catch {
    return { ok: false, cookie: "" };
  }
}
function safeWrite(name: string, value: string) {
  try {
    io.write(name, value);
  } catch {
    // blocked storage cannot grant anything
  }
}
function safeRemove(name: string) {
  try {
    io.remove(name);
  } catch {
    // ignore
  }
}

/** Current cookie decision. An unreadable cookie store is `inconsistent` (fail closed). */
export function readDecision(): ConsentDecision & { readable: boolean } {
  const { ok, cookie } = safeRead();
  if (!ok) return { state: "inconsistent", mayCollect: false, removeCompanion: false, stateAfter: "inconsistent", readable: false };
  return { ...evaluateConsent({ cookie, gpc: isGpcEnabled(), locked: isActivationLocked() }), readable: true };
}
function readParsed(): { consent: string[]; companion: string[] } | null {
  const { ok, cookie } = safeRead();
  return ok ? parseConsentCookies(cookie) : null;
}
function companionCount(): number {
  const p = readParsed();
  return p ? p.companion.length : Number.POSITIVE_INFINITY;
}

// ---------- Document-lifetime state ----------
let latched = false;
// Records observed collection eligibility, not tag loading or event delivery.
let gateOpen = false;
let tagLoaded = false;
const cleanupAttempted = new Set<string>();
const suppressListeners = new Set<() => void>();
let reloadImpl: () => void = () => window.location.reload();

/** Test-only: replace the page reload. */
export function __setReloadForTests(fn: (() => void) | null) {
  if (import.meta.env.MODE === "test") reloadImpl = fn ?? (() => window.location.reload());
}
export function isLatched(): boolean {
  return latched;
}
/** Reported by the GA4 owner when the tag script is injected. */
export function markTagLoaded(): void {
  tagLoaded = true;
}
/** Analytics owners drop their in-memory state when suppression runs. */
export function onSuppress(fn: () => void): () => void {
  suppressListeners.add(fn);
  return () => suppressListeners.delete(fn);
}

/** Full eligibility (§3 + §7). Synchronous; no await between check and dispatch. */
export function mayCollectNow(options: { ignoreGaDisable?: boolean } = {}): boolean {
  if (latched) return false;
  if (isActivationLocked() || isGpcEnabled() || !isProductionHost()) return false;
  if (!options.ignoreGaDisable && isGaDisabled()) return false;
  const d = readDecision();
  const eligible = d.readable && d.state === "fresh";
  if (eligible) gateOpen = true;
  return eligible;
}

type Gtag = (...args: unknown[]) => void;
function gtagCall(...args: unknown[]) {
  const win = window as unknown as { dataLayer?: unknown[]; gtag?: Gtag };
  if (typeof win.gtag !== "function") {
    win.dataLayer = win.dataLayer || [];
    win.gtag = function () {
      // eslint-disable-next-line prefer-rest-params
      (win.dataLayer as unknown[]).push(arguments);
    };
  }
  win.gtag(...args);
}

/** Consent Mode: analytics only when fully eligible; advertising always denied. */
export function signalConsent(): void {
  gtagCall("consent", "update", {
    analytics_storage: mayCollectNow() ? "granted" : "denied",
    ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied",
  });
}

export function clearAnalyticsMarkers(): void {
  for (const key of ANALYTICS_STORAGE_KEYS) {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore
    }
  }
}

export function clearGaCookies(): void {
  let names: string[] = [];
  try {
    names = document.cookie.split(";").map((c) => c.split("=")[0].trim())
      .filter((n) => /^(_ga(_.*)?|_gid|_gat(_.*)?)$/.test(n));
  } catch {
    return;
  }
  const parts = window.location.hostname.split(".");
  const domains = [""];
  for (let i = 0; i < parts.length - 1; i++) domains.push(`; domain=.${parts.slice(i).join(".")}`);
  for (const name of names) {
    for (const d of domains) {
      try {
        document.cookie = `${name}=; path=/${d}; max-age=0; SameSite=Lax`;
      } catch {
        // ignore
      }
    }
  }
}

/** §5.1 immediate suppression: latch, closed gate, ga-disable, denied signals, dropped events. */
export function suppressNow(): void {
  latched = true;
  gateOpen = false;
  setGaDisabled(true);
  gtagCall("consent", "update", {
    analytics_storage: "denied", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied",
  });
  clearAnalyticsMarkers();
  suppressListeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore
    }
  });
}

/**
 * §7 per-dispatch recheck. Returns true only when the event may be generated
 * now. On failure the event is dropped; suppression runs immediately when
 * collection had been open in this document or GPC is present.
 */
export function checkDispatch(): boolean {
  if (mayCollectNow()) {
    gateOpen = true;
    return true;
  }
  const gpc = isGpcEnabled();
  if (gateOpen || (gpc && !latched)) suppressNow();
  const d = readDecision();
  if (gpc && d.state === "fresh") void gpcInvalidateConsent();
  else if (d.removeCompanion) void cleanupStaleCompanion();
  return false;
}

// ---------- Bounded companion removal (§5.3) ----------
export type RemovalResult = "none" | "deleted" | "overwritten" | "failed";
type Sleep = (ms: number) => Promise<void>;
const realSleep: Sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function removeCompanionBounded(sleep: Sleep = realSleep): Promise<RemovalResult> {
  if (companionCount() === 0) return "none";
  let elapsed = 0;
  for (const at of COMPANION_RETRY_SCHEDULE_MS) {
    if (at > elapsed) {
      await sleep(at - elapsed);
      elapsed = at;
    }
    safeRemove(COMPANION_COOKIE);
    if (companionCount() === 0) return "deleted";
  }
  safeWrite(COMPANION_COOKIE, "0"); // never "2"
  const p = readParsed();
  return p && p.companion.length === 1 && p.companion[0] === "0" ? "overwritten" : "failed";
}

/** A removal must never leave a document-observed `fresh` it did not have an Accept for. */
function stateKey(): string | null {
  const { ok, cookie } = safeRead();
  if (!ok) return null;
  const p = parseConsentCookies(cookie);
  return `${evaluateConsent({ cookie }).state}|${p.consent.join(",")}|${p.companion.join(",")}`;
}

async function removeCompanionSafely(sleep?: Sleep): Promise<RemovalResult> {
  const result = await removeCompanionBounded(sleep);
  // The bounded attempt counts as this document's cleanup of the resulting state.
  const key = stateKey();
  if (key) cleanupAttempted.add(key);
  if (readDecision().state === "fresh" && !latched) {
    // e.g. a scoped duplicate survived: invalidate and keep this document closed.
    safeWrite(COMPANION_COOKIE, "0");
    if (readDecision().state === "fresh") suppressNow();
  }
  return result;
}

// ---------- Stale-companion cleanup (§8), once per document per observed state ----------
export async function cleanupStaleCompanion(sleep?: Sleep): Promise<RemovalResult> {
  const p = readParsed();
  if (!p) return "none";
  const d = evaluateConsent({ cookie: safeRead().cookie, gpc: false });
  if (d.state === "fresh" || p.companion.length === 0) return "none";
  const key = stateKey();
  if (!key || cleanupAttempted.has(key)) return "none";
  cleanupAttempted.add(key);
  return removeCompanionSafely(sleep);
}

// ---------- GPC invalidation (§6): never writes `dismissed` ----------
export async function gpcInvalidateConsent(options: { sleep?: Sleep } = {}): Promise<RemovalResult> {
  if (!latched) suppressNow();
  clearGaCookies();
  if (readDecision().state !== "fresh") return "none";
  return removeCompanionSafely(options.sleep);
}

// ---------- Decline / withdraw (§5) ----------
export type WithdrawResult = { persisted: boolean; companion: RemovalResult; reloaded: boolean };
export async function withdrawConsent(options: { sleep?: Sleep; reload?: () => void } = {}): Promise<WithdrawResult> {
  const hadTag = tagLoaded;
  suppressNow();
  safeWrite(CONSENT_COOKIE, "dismissed");
  const persisted = readDecision().state === "declined";
  const companion = await removeCompanionSafely(options.sleep);
  clearGaCookies();
  clearAnalyticsMarkers();
  const reloaded = hadTag && persisted && readDecision().state === "declined";
  notifyConsentChanged();
  if (reloaded) (options.reload ?? reloadImpl)();
  return { persisted, companion, reloaded };
}

// ---------- Accept transaction (§4) ----------
export type AcceptResult = { ok: boolean; enabled: boolean; reloaded: boolean; reason: string };
type AcceptHooks = { interruptAfter?: 1 | 2 | 3; betweenSteps?: () => void; beforeEnable?: () => void };

function restore(prior: ConsentState, priorConsent: string[]) {
  const now = readParsed();
  if (!now || now.consent.includes("dismissed")) return;
  if (prior === "declined") safeWrite(CONSENT_COOKIE, "dismissed");
  else if (priorConsent.length === 0 && now.consent.length === 1 && now.consent[0] === "accepted") safeRemove(CONSENT_COOKIE);
}

export async function acceptConsent(
  options: { sleep?: Sleep; reload?: () => void; __testHooks?: AcceptHooks } = {},
): Promise<AcceptResult> {
  const hooks = import.meta.env.MODE === "test" ? options.__testHooks ?? {} : {};
  const refuse = (reason: string): AcceptResult => ({ ok: false, enabled: false, reloaded: false, reason });
  if (isActivationLocked()) return refuse("locked");
  if (isGpcEnabled()) return refuse("gpc");
  if (!isProductionHost()) return refuse("host");
  const start = safeRead();
  if (!start.ok) return refuse("unreadable");
  const prior = evaluateConsent({ cookie: start.cookie }).state;
  const priorConsent = parseConsentCookies(start.cookie).consent;

  // 1. Stale companion cleared and verified before `accepted` is written.
  if (companionCount() > 0) {
    for (let attempt = 0; attempt < 3 && companionCount() > 0; attempt++) safeRemove(COMPANION_COOKIE);
    if (companionCount() > 0) return refuse("stale companion not removed");
  }
  if (hooks.interruptAfter === 1) return refuse("interrupted");

  // 2. `accepted` first, read back.
  safeWrite(CONSENT_COOKIE, "accepted");
  const r2 = readParsed();
  if (!r2 || r2.consent.length !== 1 || r2.consent[0] !== "accepted" || r2.companion.length !== 0) {
    restore(prior, priorConsent);
    return refuse("accepted not confirmed");
  }
  if (hooks.interruptAfter === 2) return refuse("interrupted");
  hooks.betweenSteps?.();

  // 3. Marker second, read back.
  safeWrite(COMPANION_COOKIE, CONTRACT_VERSION);
  if (evaluateConsent({ cookie: safeRead().cookie }).state !== "fresh" || !safeRead().ok) {
    await removeCompanionBounded(options.sleep);
    restore(prior, priorConsent);
    return refuse("fresh not confirmed");
  }
  if (hooks.interruptAfter === 3) return refuse("interrupted");
  hooks.beforeEnable?.();

  // 4. Final synchronous eligibility check.
  if (isGpcEnabled()) {
    await gpcInvalidateConsent({ sleep: options.sleep });
    return refuse("gpc appeared");
  }
  if (isActivationLocked() || !isProductionHost()) return refuse("not eligible");
  if (latched) {
    // Re-acceptance in a suppressed document: never clear the latch; the new
    // document re-checks every eligibility condition independently.
    notifyConsentChanged();
    (options.reload ?? reloadImpl)();
    return { ok: true, enabled: false, reloaded: true, reason: "latched: reloading" };
  }
  setGaDisabled(false);
  const enabled = mayCollectNow();
  notifyConsentChanged();
  return { ok: true, enabled, reloaded: false, reason: enabled ? "" : "not eligible" };
}

// ---------- Snapshot and change propagation ----------
export type ConsentSnapshot = {
  state: ConsentState;
  gpc: boolean;
  locked: boolean;
  latched: boolean;
  mayCollect: boolean;
  /** An Accept transaction may be offered (unlocked, GPC off, production host). */
  acceptAvailable: boolean;
};

export function getConsentSnapshot(): ConsentSnapshot {
  const gpc = isGpcEnabled();
  const locked = isActivationLocked();
  return {
    state: readDecision().state,
    gpc,
    locked,
    latched,
    mayCollect: mayCollectNow({ ignoreGaDisable: true }),
    acceptAvailable: !locked && !gpc && isProductionHost(),
  };
}

/** @deprecated compatibility name: full eligibility, identical to mayCollectNow(). */
export function hasAnalyticsConsent(): boolean {
  return mayCollectNow({ ignoreGaDisable: true });
}

type Listener = (snapshot: ConsentSnapshot) => void;
const listeners = new Set<Listener>();
let lastSignature: string | null = null;
let channel: BroadcastChannel | null = null;
let started = false;
let pollTimer: ReturnType<typeof setInterval> | null = null;
const CHANNEL_NAME = "vt_consent";

function signature(s: ConsentSnapshot) {
  return `${s.state}|${s.gpc}|${s.locked}|${s.latched}|${s.mayCollect}`;
}

/** Observation (§7/§8): latency only — every dispatch still rechecks synchronously. */
export function checkConsentNow(): void {
  const d = readDecision();
  const gpc = isGpcEnabled();
  if (gpc) {
    if (!latched) suppressNow();
    if (d.state === "fresh") void gpcInvalidateConsent();
  } else if (gateOpen && !mayCollectNow({ ignoreGaDisable: true })) {
    suppressNow();
    if (tagLoaded && d.state === "declined") reloadImpl();
  }
  if (d.removeCompanion && !gpc) void cleanupStaleCompanion();
  const snap = getConsentSnapshot();
  const sig = signature(snap);
  if (sig === lastSignature) return;
  lastSignature = sig;
  signalConsent();
  listeners.forEach((l) => l(snap));
}

export function notifyConsentChanged(): void {
  checkConsentNow();
  try {
    channel?.postMessage("changed");
  } catch {
    // ignore
  }
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  lastSignature = signature(getConsentSnapshot());
  try {
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.onmessage = () => checkConsentNow();
    }
  } catch {
    channel = null;
  }
  try {
    const store = (window as unknown as { cookieStore?: EventTarget }).cookieStore;
    store?.addEventListener?.("change", checkConsentNow);
  } catch {
    // ignore
  }
  window.addEventListener("focus", checkConsentNow);
  document.addEventListener("visibilitychange", checkConsentNow);
  pollTimer = setInterval(checkConsentNow, POLL_MS);
}

export function onConsentChange(listener: Listener): () => void {
  start();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

let initialized = false;
/**
 * Early bootstrap (index.html, before React): evaluates state and lock before
 * any app code can emit analytics. Never writes consent; only the permitted
 * removals (§6 GPC invalidation, §8 cleanup).
 */
export function initializeConsentDocument(): void {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  try {
    localStorage.removeItem("cookie_consent"); // legacy answer never upgraded
  } catch {
    // ignore
  }
  const d = readDecision();
  if (isGpcEnabled()) {
    suppressNow();
    clearGaCookies();
    if (d.state === "fresh") void gpcInvalidateConsent();
  } else if (d.removeCompanion) {
    void cleanupStaleCompanion();
  }
  if (!mayCollectNow({ ignoreGaDisable: true })) clearAnalyticsMarkers();
  signalConsent();
  start();
}

/** Test helper: reset all document-lifetime state. */
export function __resetConsentForTests(): void {
  listeners.clear();
  lastSignature = null;
  latched = false;
  gateOpen = false;
  tagLoaded = false;
  initialized = false;
  cleanupAttempted.clear();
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
    window.removeEventListener("focus", checkConsentNow);
    document.removeEventListener("visibilitychange", checkConsentNow);
    try {
      delete (window as unknown as Record<string, unknown>)[GA_DISABLE_FLAG];
    } catch {
      // ignore
    }
  }
}
