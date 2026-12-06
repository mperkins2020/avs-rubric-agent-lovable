import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { readConsent, hasAnalyticsConsent, writeConsent, onConsentChange, __resetConsentForTests } from "./analyticsConsent";

function clearCookies() {
  document.cookie.split(";").forEach((c) => {
    const name = c.split("=")[0].trim();
    if (name) document.cookie = `${name}=; path=/; max-age=0`;
  });
}
function setGpc(on: boolean | undefined) {
  Object.defineProperty(navigator, "globalPrivacyControl", { value: on, configurable: true });
}

describe("vt_consent adapter", () => {
  beforeEach(() => {
    clearCookies();
    setGpc(undefined);
  });
  afterEach(() => __resetConsentForTests());

  it("parses only the two contract values", () => {
    expect(readConsent("vt_consent=accepted")).toBe("accepted");
    expect(readConsent("a=1; vt_consent=dismissed")).toBe("dismissed");
    expect(readConsent("vt_consent=yes")).toBeNull();
    expect(readConsent("vt_consent=")).toBeNull();
    expect(readConsent("other=accepted")).toBeNull();
    expect(readConsent("vt_consent=%20accepted%20")).toBeNull();
  });
  it("treats malformed percent-encoding as unanswered without throwing", () => {
    expect(() => readConsent("vt_consent=%E0%A4%A")).not.toThrow();
    expect(readConsent("vt_consent=%E0%A4%A")).toBeNull();
  });
  it("grants only for a valid acceptance", () => {
    expect(hasAnalyticsConsent()).toBe(false);
    writeConsent("accepted");
    expect(hasAnalyticsConsent()).toBe(true);
    writeConsent("dismissed");
    expect(hasAnalyticsConsent()).toBe(false);
    expect(readConsent()).toBe("dismissed");
  });
  it("Global Privacy Control overrides a stored acceptance and blocks writing one", () => {
    writeConsent("accepted");
    setGpc(true);
    expect(hasAnalyticsConsent()).toBe(false);
    writeConsent("dismissed");
    writeConsent("accepted");
    expect(readConsent()).toBe("dismissed");
  });
  it("does not treat legacy localStorage consent as acceptance", () => {
    localStorage.setItem("cookie_consent", "accepted");
    expect(hasAnalyticsConsent()).toBe(false);
    localStorage.removeItem("cookie_consent");
  });

  it("sends analytics-only Consent Mode signals even when GA4 is not loaded", () => {
    window.gtag = vi.fn();
    const unsubscribe = onConsentChange(() => {});
    writeConsent("accepted");
    expect(window.gtag).toHaveBeenLastCalledWith("consent", "update", {
      analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied",
    });
    writeConsent("dismissed");
    expect(window.gtag).toHaveBeenLastCalledWith("consent", "update", {
      analytics_storage: "denied", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied",
    });
    unsubscribe();
  });

  it("checks sibling-site cookie changes on focus and within the 2-second fallback", () => {
    vi.useFakeTimers();
    const listener = vi.fn();
    onConsentChange(listener);
    document.cookie = "vt_consent=accepted; path=/";
    window.dispatchEvent(new Event("focus"));
    expect(listener).toHaveBeenLastCalledWith(true);
    document.cookie = "vt_consent=dismissed; path=/";
    vi.advanceTimersByTime(2000);
    expect(listener).toHaveBeenLastCalledWith(false);
    vi.useRealTimers();
  });
});
