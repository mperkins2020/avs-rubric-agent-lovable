import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { __resetAnalyticsForTests, __setAnalyticsEnvForTests, trackVisit } from "@/utils/analytics";
import {
  __resetConsentForTests,
  __setConsentEnvForTests,
  initializeConsentDocument,
  RETURNING_USER_FLAG,
} from "./analyticsConsent";

const GA_DISABLE = "ga-disable-G-PK220LY75P";
const win = window as unknown as Record<string, unknown>;
const env = (locked: boolean) => ({ prod: true, hostname: "app.valuetempo.com", cutoverApproved: !locked });
const setGpc = (v: boolean | undefined) =>
  Object.defineProperty(navigator, "globalPrivacyControl", { value: v, configurable: true });
function freshAccept() {
  document.cookie = "vt_consent=accepted; path=/";
  document.cookie = "vt_consent_v=2; path=/";
}
const marker = () => localStorage.getItem(RETURNING_USER_FLAG);

beforeEach(() => {
  document.cookie = "vt_consent=; path=/; max-age=0";
  document.cookie = "vt_consent_v=; path=/; max-age=0";
  localStorage.clear();
  setGpc(undefined);
  delete win[GA_DISABLE];
  win.dataLayer = [];
  delete win.gtag;
  __resetConsentForTests();
  __resetAnalyticsForTests();
});
afterEach(() => {
  __setAnalyticsEnvForTests(null);
  __setConsentEnvForTests(null);
  __resetConsentForTests();
  setGpc(undefined);
  delete win[GA_DISABLE];
});

describe("vt_has_visited acceptance", () => {
  it.each([["unlocked", false], ["locked", true]])("VM-1 GPC prevents creation (%s)", (_n, locked) => {
    __setAnalyticsEnvForTests(env(locked));
    freshAccept();
    setGpc(true);
    trackVisit();
    expect(marker()).toBeNull();
  });

  it.each([["unlocked", false], ["locked", true]])("VM-2 ga-disable prevents creation (%s)", (_n, locked) => {
    __setAnalyticsEnvForTests(env(locked));
    freshAccept();
    win[GA_DISABLE] = true;
    trackVisit();
    expect(marker()).toBeNull();
  });

  it("VM-2 control: unlocked fresh consent without GPC or ga-disable creates it", () => {
    __setAnalyticsEnvForTests(env(false));
    freshAccept();
    trackVisit();
    expect(marker()).toBe("1");
  });

  it.each([["unlocked", false], ["locked", true]])("VM-3 GPC clears an existing marker in-page (%s)", (_n, locked) => {
    __setAnalyticsEnvForTests(env(locked));
    freshAccept();
    localStorage.setItem(RETURNING_USER_FLAG, "1");
    setGpc(true);
    trackVisit();
    expect(marker()).toBeNull();
  });

  it.each([["unlocked", false], ["locked", true]])("VM-3 GPC clears an existing marker at bootstrap (%s)", (_n, locked) => {
    __setConsentEnvForTests(env(locked));
    freshAccept();
    localStorage.setItem(RETURNING_USER_FLAG, "1");
    setGpc(true);
    initializeConsentDocument();
    expect(marker()).toBeNull();
  });

  it.each([["fresh consent", true], ["no consent", false]])("VM-4 locked bootstrap clears an existing marker (%s)", (_n, fresh) => {
    __setConsentEnvForTests(env(true));
    if (fresh) freshAccept();
    localStorage.setItem(RETURNING_USER_FLAG, "1");
    initializeConsentDocument();
    expect(marker()).toBeNull();
  });
});
