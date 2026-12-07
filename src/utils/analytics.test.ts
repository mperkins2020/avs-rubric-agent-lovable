import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  __resetAnalyticsForTests,
  __setAnalyticsEnvForTests,
  buildEventParams,
  canMeasure,
  handleConsentRevoked,
  isTagLoaded,
  RETURNING_USER_FLAG,
  trackAnonSessionStart,
  trackBookingClick,
  trackDiagnosticCompleted,
  trackDiagnosticStarted,
  trackVisit,
  trackEvent,
  trackPageView,
  GA4_CUTOVER_APPROVED,
} from "./analytics";
import { __resetConsentForTests, isLatched } from "@/lib/analyticsConsent";
import { trackNativeEvent } from "./analytics";

type Call = unknown[];
const calls = (): Call[] =>
  ((window as unknown as { dataLayer?: IArguments[] }).dataLayer ?? []).map((a) => Array.from(a));
const events = () => calls().filter((c) => c[0] === "event");

/** "accepted" means a contract-v3 fresh acceptance (accepted + vt_consent_v=2). */
function setConsent(value: string | null) {
  document.cookie = value ? `vt_consent=${value}; path=/` : "vt_consent=; path=/; max-age=0";
  document.cookie = value === "accepted" ? "vt_consent_v=2; path=/" : "vt_consent_v=; path=/; max-age=0";
}

function readyTag() {
  trackPageView();
  document.querySelector("script[data-vt-analytics]")?.dispatchEvent(new Event("load"));
}

beforeEach(() => {
  const win = window as unknown as { dataLayer?: unknown[]; gtag?: unknown };
  win.dataLayer = [];
  delete win.gtag;
  document.head.querySelectorAll("script[data-vt-analytics]").forEach((s) => s.remove());
  localStorage.clear();
  setConsent(null);
  Object.defineProperty(navigator, "globalPrivacyControl", { value: undefined, configurable: true });
  window.history.replaceState({}, "", "/");
  __resetConsentForTests();
  __resetAnalyticsForTests();
  __setAnalyticsEnvForTests({ prod: true, hostname: "app.valuetempo.com", cutoverApproved: true });
});
afterEach(() => {
  __setAnalyticsEnvForTests(null);
  __resetConsentForTests();
});

describe("eligibility gates", () => {
  it("sends nothing and loads no tag before consent", () => {
    expect(trackEvent("services_viewed")).toBe(false);
    expect(trackPageView()).toBe(false);
    trackAnonSessionStart();
    trackVisit();
    expect(events()).toHaveLength(0);
    expect(isTagLoaded()).toBe(false);
    expect(document.querySelector("script[data-vt-analytics]")).toBeNull();
    expect(localStorage.getItem(RETURNING_USER_FLAG)).toBeNull();
  });

  it("does not replay events dropped before consent", () => {
    trackEvent("services_viewed");
    setConsent("accepted");
    readyTag();
    expect(events().map((e) => e[1])).toEqual(["page_view"]);
  });

  it.each([
    [{ prod: false, hostname: "app.valuetempo.com" }],
    [{ prod: true, hostname: "localhost" }],
    [{ prod: true, hostname: "id-preview--x.lovable.app" }],
    [{ prod: true, hostname: "app-valuetempo-com.lovable.app" }],
    [{ prod: true, hostname: "www.valuetempo.com" }],
  ])("blocks non-production contexts even with acceptance: %o", (env) => {
    __setAnalyticsEnvForTests(env);
    setConsent("accepted");
    expect(trackPageView()).toBe(false);
    expect(trackEvent("services_viewed")).toBe(false);
    expect(isTagLoaded()).toBe(false);
  });

  it("GPC overrides acceptance", () => {
    setConsent("accepted");
    Object.defineProperty(navigator, "globalPrivacyControl", { value: true, configurable: true });
    expect(canMeasure()).toBe(false);
    expect(trackEvent("services_viewed")).toBe(false);
  });

  it("keeps GA4 release locked until separately authorized, even with production consent", () => {
    expect(GA4_CUTOVER_APPROVED).toBe(false);
    __setAnalyticsEnvForTests({ prod: true, hostname: "app.valuetempo.com" });
    setConsent("accepted");
    expect(trackPageView()).toBe(false);
    expect(document.querySelector("script[data-vt-analytics]")).toBeNull();
  });

  it("never builds a custom payload before consent or while the tag is loading", () => {
    const read = vi.fn(() => "nav");
    const params = { get location() { return read(); } };
    trackEvent("diagnostic_cta_clicked", params);
    setConsent("accepted");
    trackPageView(); // script injected, not ready
    trackEvent("diagnostic_cta_clicked", params);
    expect(read).not.toHaveBeenCalled();
    expect(events()).toHaveLength(0);
    document.querySelector("script[data-vt-analytics]")?.dispatchEvent(new Event("load"));
    expect(events().map(e => e[1])).toEqual(["page_view"]);
  });

  it("does not replay a diagnostic started before consent if acceptance arrives before completion", () => {
    trackDiagnosticStarted("example.com", true);
    setConsent("accepted");
    readyTag();
    trackDiagnosticCompleted();
    expect(events().map(e => e[1])).toEqual(["page_view"]);
  });

  it.each(["/auth", "/reset-password", "/.lovable/oauth/consent", "/unknown", "/benchmark/some-slug", "/privacy"])(
    "suppresses measurement on %s",
    (path) => {
      setConsent("accepted");
      window.history.replaceState({}, "", path);
      expect(trackPageView()).toBe(false);
    },
  );

  it.each(["/?scan=https://x.com", "/?auth=pdf", "/#access_token=abc", "/?code=1", "/?next=%2Fresults"])(
    "suppresses token-bearing contexts %s",
    (url) => {
      setConsent("accepted");
      window.history.replaceState({}, "", url);
      expect(trackEvent("services_viewed")).toBe(false);
    },
  );
});

describe("consent signals and configuration", () => {
  it("grants analytics only, keeps ads denied, no automatic page view, no user_id", () => {
    setConsent("accepted");
    trackPageView();
    const consent = calls().find((c) => c[0] === "consent" && c[1] === "update")?.[2];
    expect(consent).toEqual({
      analytics_storage: "granted",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
    const config = calls().filter((c) => c[0] === "config");
    expect(config).toHaveLength(1);
    expect((config[0][2] as Record<string, unknown>).send_page_view).toBe(false);
    expect(JSON.stringify(calls())).not.toContain("user_id");
    trackPageView();
    expect(calls().filter((c) => c[0] === "config")).toHaveLength(1); // idempotent
    expect(document.querySelectorAll("script[data-vt-analytics]")).toHaveLength(1);
  });

  it("page views carry only the fixed origin, static path and title", () => {
    setConsent("accepted");
    window.history.replaceState({}, "", "/methodology?utm_source=x&email=a@b.com#frag");
    readyTag();
    expect(events()[0][2]).toEqual({
      page_location: "https://app.valuetempo.com/methodology",
      page_title: "Methodology",
      page_referrer: "",
    });
  });
});

describe("event contract", () => {
  it("drops unknown events and unknown/invalid parameters", () => {
    expect(buildEventParams("pdf_downloaded")).toBeNull();
    expect(buildEventParams("diagnostic_completed_new")).toBeNull();
    expect(buildEventParams("signup_completed")).toBeNull();
    expect(buildEventParams("pdf_cta_clicked", { source: "evil", score: 12, user_id: "u" })).toEqual({
      event_category: "pdf",
    });
    expect(
      buildEventParams("diagnostic_started", { scored_hostname: "https://www.acme.com/p?q=1", url: "https://acme.com" }),
    ).toEqual({ event_category: "diagnostic", scored_hostname: "acme.com" });
  });

  it("booking clicks send only the reviewed identifiers", () => {
    setConsent("accepted");
    readyTag();
    trackBookingClick("faq");
    const [, name, payload] = events()[1];
    expect(name).toBe("booking_cta_clicked");
    expect(payload).toMatchObject({ location: "faq", booking_provider: "google_calendar", booking_link_id: "cal_main" });
    expect(JSON.stringify(payload)).not.toContain("calendar.app.google");
  });

  it("diagnostic start/completion carry a hostname, never the submitted URL", () => {
    setConsent("accepted");
    readyTag();
    trackDiagnosticStarted("https://www.acme.com/pricing?token=secret", true);
    trackDiagnosticCompleted();
    const names = events().map((e) => e[1]);
    expect(names).toEqual(["page_view", "first_scan_started", "diagnostic_started", "first_scan_completed", "diagnostic_completed"]);
    expect(JSON.stringify(calls())).not.toContain("secret");
    expect(JSON.stringify(calls())).not.toContain("pricing");
    // first-observed markers prevent repeats in this consented browser
    trackDiagnosticStarted("acme.com", true);
    trackDiagnosticCompleted();
    expect(events().map((e) => e[1]).slice(5)).toEqual(["diagnostic_started", "diagnostic_completed"]);
    trackDiagnosticCompleted();
    expect(events()).toHaveLength(7); // a consumed completion cannot fire twice
  });
});

describe("returning visits and withdrawal", () => {
  it("writes vt_has_visited only after consent and removes it on withdrawal", () => {
    trackVisit();
    expect(localStorage.getItem(RETURNING_USER_FLAG)).toBeNull();
    setConsent("accepted");
    readyTag();
    trackVisit();
    expect(localStorage.getItem(RETURNING_USER_FLAG)).toBe("1");
    expect(events().map((e) => e[1])).toEqual(["page_view"]); // first consented visit: not returning
    __resetAnalyticsForTests();
    readyTag();
    trackVisit();
    expect(events().map((e) => e[1])).toContain("returning_user");
    setConsent("dismissed");
    const reload = vi.fn();
    handleConsentRevoked({ reload });
    expect(localStorage.getItem(RETURNING_USER_FLAG)).toBeNull();
    expect(reload).toHaveBeenCalledTimes(1); // tag was loaded → reload into tag-free state
    expect((window as unknown as Record<string, unknown>)["ga-disable-G-PK220LY75P"]).toBe(true);
  });

  it("nothing is sent after withdrawal, even if consent cookie still reads accepted mid-reload", () => {
    setConsent("accepted");
    trackPageView();
    handleConsentRevoked({ reload: () => {} });
    const before = events().length;
    expect(trackEvent("services_viewed")).toBe(false);
    expect(events().length).toBe(before);
  });

  it("preserves essential storage and cookies when withdrawing", () => {
    setConsent("accepted");
    readyTag();
    localStorage.setItem("auth-session", "essential-test-value");
    sessionStorage.setItem("lastReport", "existing-report");
    document.cookie = "_ga=analytics; path=/";
    document.cookie = "__dpl=essential; path=/";
    handleConsentRevoked({ reload: () => {} });
    expect(document.cookie).not.toContain("_ga=");
    expect(document.cookie).toContain("__dpl=essential");
    expect(localStorage.getItem("auth-session")).toBe("essential-test-value");
    expect(sessionStorage.getItem("lastReport")).toBe("existing-report");
  });
});

describe("H. contract v3 dispatch, native events and markers", () => {
  it("a legacy acceptance (no companion) never measures or writes vt_has_visited", () => {
    document.cookie = "vt_consent=accepted; path=/";
    expect(trackPageView()).toBe(false);
    trackVisit();
    expect(localStorage.getItem(RETURNING_USER_FLAG)).toBeNull();
    expect(isTagLoaded()).toBe(false);
  });
  it("while locked no marker, tag or event exists even with a fresh pair", () => {
    __setAnalyticsEnvForTests({ prod: true, hostname: "app.valuetempo.com" });
    setConsent("accepted");
    trackVisit();
    trackAnonSessionStart();
    expect(localStorage.getItem(RETURNING_USER_FLAG)).toBeNull();
    expect(trackPageView()).toBe(false);
    expect(events()).toHaveLength(0);
  });
  it("cookie withdrawn between two events: second dropped synchronously, nothing queued", () => {
    setConsent("accepted");
    readyTag();
    expect(trackEvent("services_viewed")).toBe(true);
    document.cookie = "vt_consent=dismissed; path=/";
    expect(trackEvent("services_viewed")).toBe(false);
    expect(isLatched()).toBe(true);
    setConsent("accepted");
    expect(trackEvent("services_viewed")).toBe(false); // latched document never reopens
    expect(events().map((e) => e[1])).toEqual(["page_view", "services_viewed"]);
  });
  it("native custom events: nothing is generated in any non-fresh, locked or GPC state", () => {
    const track = vi.fn(() => "id");
    (window as unknown as { __lovableEvents?: unknown }).__lovableEvents = { track };
    const build = vi.fn(() => ({}));
    for (const setup of [
      () => setConsent(null),
      () => { setConsent(null); document.cookie = "vt_consent=accepted; path=/"; },
      () => setConsent("dismissed"),
      () => { setConsent("accepted"); __setAnalyticsEnvForTests({ prod: true, hostname: "app.valuetempo.com" }); },
      () => { setConsent("accepted"); Object.defineProperty(navigator, "globalPrivacyControl", { value: true, configurable: true }); },
      () => setConsent("accepted"), // eligible, but no reviewed native event exists
    ]) {
      setup();
      expect(trackNativeEvent("project.any_event", build)).toBe(false);
    }
    expect(track).not.toHaveBeenCalled();
    expect(build).not.toHaveBeenCalled();
    delete (window as unknown as { __lovableEvents?: unknown }).__lovableEvents;
  });
});
