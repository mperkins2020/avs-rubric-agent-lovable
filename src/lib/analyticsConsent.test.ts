import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import indexHtml from "../../index.html?raw";
import { setGpc } from "@/test/faultJar";
import {
  __resetConsentForTests,
  __setConsentEnvForTests,
  getConsentSnapshot,
  initializeConsentDocument,
  onConsentChange,
  RETURNING_USER_FLAG,
} from "./analyticsConsent";

function clearCookies() {
  document.cookie.split(";").forEach((c) => {
    const name = c.split("=")[0].trim();
    if (name) document.cookie = `${name}=; path=/; max-age=0`;
  });
}
const unlocked = () => __setConsentEnvForTests({ prod: true, hostname: "app.valuetempo.com", cutoverApproved: true });

beforeEach(() => {
  clearCookies();
  localStorage.clear();
  setGpc(undefined);
  __resetConsentForTests();
  const win = window as unknown as { dataLayer?: unknown[]; gtag?: unknown };
  win.dataLayer = [];
  delete win.gtag;
});
afterEach(() => {
  __setConsentEnvForTests(null);
  __resetConsentForTests();
  vi.useRealTimers();
});
const consentUpdates = () =>
  ((window as unknown as { dataLayer: IArguments[] }).dataLayer ?? [])
    .map((a) => Array.from(a))
    .filter((c) => c[0] === "consent" && c[1] === "update")
    .map((c) => c[2] as Record<string, string>);

const lastUpdate = () => {
  const all = consentUpdates();
  return all[all.length - 1];
};

describe("H. early bootstrap", () => {
  it("index.html runs the consent bootstrap before the app entry and never grants inline", () => {
    const html = indexHtml;
    const boot = html.indexOf('src="/src/lib/consentBootstrap.ts"');
    const main = html.indexOf('src="/src/main.tsx"');
    expect(boot).toBeGreaterThan(-1);
    expect(boot).toBeLessThan(main);
    expect(html).not.toMatch(/analytics_storage:\s*'granted'/);
    expect(html).not.toContain("googletagmanager.com/gtag/js");
  });
  it("a legacy acceptance is denied at bootstrap and analytics markers are cleared", () => {
    unlocked();
    document.cookie = "vt_consent=accepted; path=/";
    localStorage.setItem(RETURNING_USER_FLAG, "1");
    initializeConsentDocument();
    expect(lastUpdate()?.analytics_storage).toBe("denied");
    expect(localStorage.getItem(RETURNING_USER_FLAG)).toBeNull();
  });
  it("bootstrap never writes consent and removes a stale companion only", () => {
    unlocked();
    document.cookie = "vt_consent=dismissed; path=/";
    document.cookie = "vt_consent_v=2; path=/";
    initializeConsentDocument();
    expect(document.cookie).toContain("vt_consent=dismissed");
    expect(document.cookie).not.toContain("vt_consent_v");
  });
  it("locked: a fresh pair is preserved byte-for-byte and stays denied", () => {
    __setConsentEnvForTests({ prod: true, hostname: "app.valuetempo.com" });
    document.cookie = "vt_consent=accepted; path=/";
    document.cookie = "vt_consent_v=2; path=/";
    initializeConsentDocument();
    expect(document.cookie).toContain("vt_consent=accepted");
    expect(document.cookie).toContain("vt_consent_v=2");
    expect(lastUpdate()?.analytics_storage).toBe("denied");
  });
  it("GPC at bootstrap invalidates a fresh pair without writing dismissed", () => {
    unlocked();
    setGpc(true);
    document.cookie = "vt_consent=accepted; path=/";
    document.cookie = "vt_consent_v=2; path=/";
    initializeConsentDocument();
    expect(document.cookie).not.toContain("vt_consent_v");
    expect(document.cookie).toContain("vt_consent=accepted");
    expect(getConsentSnapshot().latched).toBe(true);
  });
});

describe("Consent Mode signals and change propagation", () => {
  it("grants analytics only when fresh and unlocked; advertising always denied", () => {
    unlocked();
    const listener = vi.fn();
    onConsentChange(listener);
    document.cookie = "vt_consent=accepted; path=/";
    window.dispatchEvent(new Event("focus"));
    expect(listener).toHaveBeenLastCalledWith(expect.objectContaining({ state: "legacy", mayCollect: false }));
    document.cookie = "vt_consent_v=2; path=/";
    window.dispatchEvent(new Event("focus"));
    expect(listener).toHaveBeenLastCalledWith(expect.objectContaining({ state: "fresh", mayCollect: true }));
    expect(lastUpdate()).toEqual({
      analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied",
    });
  });
  it("detects a sibling-site decline within the polling fallback", () => {
    vi.useFakeTimers();
    unlocked();
    document.cookie = "vt_consent=accepted; path=/";
    document.cookie = "vt_consent_v=2; path=/";
    const listener = vi.fn();
    onConsentChange(listener);
    document.cookie = "vt_consent=dismissed; path=/";
    vi.advanceTimersByTime(2000);
    expect(listener).toHaveBeenLastCalledWith(expect.objectContaining({ state: "declined", mayCollect: false }));
  });
  it("a legacy localStorage answer is never treated as acceptance", () => {
    unlocked();
    localStorage.setItem("cookie_consent", "accepted");
    initializeConsentDocument();
    expect(getConsentSnapshot().mayCollect).toBe(false);
    expect(localStorage.getItem("cookie_consent")).toBeNull();
  });
});
