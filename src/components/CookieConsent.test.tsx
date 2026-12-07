import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CookieConsent, openCookieSettings } from "./CookieConsent";
import { FaultJar, setGpc } from "@/test/faultJar";
import {
  __resetConsentForTests,
  __setConsentEnvForTests,
  __setCookieIOForTests,
  __setReloadForTests,
} from "@/lib/analyticsConsent";

const unlocked = () => __setConsentEnvForTests({ prod: true, hostname: "app.valuetempo.com", cutoverApproved: true });
const locked = () => __setConsentEnvForTests({ prod: true, hostname: "app.valuetempo.com" });
const prompt = () => screen.queryByRole("dialog", { name: "Cookie consent" });

beforeEach(() => {
  __resetConsentForTests();
  setGpc(undefined);
  __setReloadForTests(() => {});
});
afterEach(() => {
  __setCookieIOForTests(null);
  __setConsentEnvForTests(null);
  __setReloadForTests(null);
  __resetConsentForTests();
  setGpc(undefined);
});

describe("lock-aware consent UI", () => {
  it.each([
    [], ["vt_consent=accepted"], ["vt_consent=accepted", "vt_consent_v=2"],
    ["vt_consent=dismissed"], ["vt_consent=accepted", "vt_consent_v=9"],
  ])("L-4: locked unchanged Save preserves every preference (%j)", async (...cookies) => {
    locked();
    const jar = new FaultJar(cookies);
    __setCookieIOForTests(jar);
    render(<CookieConsent />);
    act(() => openCookieSettings());
    fireEvent.click(screen.getByRole("button", { name: "Save choices" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Save choices" })).toBeNull());
    expect(jar.log).toHaveLength(0);
    expect(jar.read()).toBe(cookies.join("; "));
  });
  it.each([[], ["vt_consent=accepted", "vt_consent_v=2"]])(
    "L-4: locked explicit Decline records decline or withdrawal (%j)", async (...cookies) => {
      locked();
      const jar = new FaultJar(cookies);
      __setCookieIOForTests(jar);
      render(<CookieConsent />);
      act(() => openCookieSettings());
      fireEvent.click(screen.getByRole("button", { name: "Decline" }));
      await waitFor(() => expect(screen.queryByRole("button", { name: "Save choices" })).toBeNull());
      expect(jar.values("vt_consent")).toEqual(["dismissed"]);
      expect(jar.values("vt_consent_v")).toEqual([]);
    },
  );
  it.each([[[]], [["vt_consent=accepted"]], [["vt_consent=accepted", "vt_consent_v=2"]], [["vt_consent=dismissed"]]])(
    "while locked no prompt is shown and settings show analytics off and unavailable (%j)",
    (cookies) => {
      locked();
      const jar = new FaultJar(cookies);
      __setCookieIOForTests(jar);
      render(<CookieConsent />);
      expect(prompt()).toBeNull();
      act(() => openCookieSettings());
      const sw = screen.getByRole("switch", { name: "Analytics" });
      expect(sw).toHaveAttribute("aria-checked", "false");
      expect(sw).toBeDisabled();
      expect(jar.log).toHaveLength(0);
    },
  );
  it("unlocked: legacy and unanswered visitors see the prompt; fresh and declined do not", () => {
    unlocked();
    for (const [cookies, shown] of [[[], true], [["vt_consent=accepted"], true], [["vt_consent=accepted", "vt_consent_v=2"], false], [["vt_consent=dismissed"], false]] as const) {
      __setCookieIOForTests(new FaultJar([...cookies]));
      const { unmount } = render(<CookieConsent />);
      expect(!!prompt()).toBe(shown);
      unmount();
    }
  });
});

describe("write-result-aware consent UI", () => {
  it("L-4: unlocked unchanged off Save does not implicitly decline", async () => {
    unlocked();
    const jar = new FaultJar([]);
    __setCookieIOForTests(jar);
    render(<CookieConsent />);
    act(() => openCookieSettings());
    fireEvent.click(screen.getByRole("button", { name: "Save choices" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Save choices" })).toBeNull());
    expect(jar.log).toHaveLength(0);
  });
  it("L-4: turning a previously enabled switch off explicitly withdraws", async () => {
    unlocked();
    const jar = new FaultJar(["vt_consent=accepted", "vt_consent_v=2"]);
    __setCookieIOForTests(jar);
    render(<CookieConsent />);
    act(() => openCookieSettings());
    fireEvent.click(screen.getByRole("switch", { name: "Analytics" }));
    fireEvent.click(screen.getByRole("button", { name: "Save choices" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Save choices" })).toBeNull());
    expect(jar.values("vt_consent")).toEqual(["dismissed"]);
    expect(jar.values("vt_consent_v")).toEqual([]);
  });
  it("successful Accept stores a fresh pair and closes the prompt", async () => {
    unlocked();
    const jar = new FaultJar([]);
    __setCookieIOForTests(jar);
    render(<CookieConsent />);
    fireEvent.click(screen.getByRole("button", { name: "Accept" }));
    await waitFor(() => expect(prompt()).toBeNull());
    expect(jar.values("vt_consent")).toEqual(["accepted"]);
    expect(jar.values("vt_consent_v")).toEqual(["2"]);
  });
  it("blocked Accept keeps the prompt open with a failure notice and enables nothing", async () => {
    unlocked();
    const jar = new FaultJar([], { writeFails: ["vt_consent_v"] });
    __setCookieIOForTests(jar);
    render(<CookieConsent />);
    fireEvent.click(screen.getByRole("button", { name: "Accept" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(prompt()).not.toBeNull();
    expect(jar.values("vt_consent")).toEqual([]); // rolled back
  });
  it("Decline stores dismissed and closes the prompt", async () => {
    unlocked();
    const jar = new FaultJar([]);
    __setCookieIOForTests(jar);
    render(<CookieConsent />);
    fireEvent.click(screen.getByRole("button", { name: "Decline" }));
    await waitFor(() => expect(prompt()).toBeNull());
    expect(jar.values("vt_consent")).toEqual(["dismissed"]);
  });
});

describe("GPC", () => {
  it.each([false, true])("no Accept is offered and Settings Save writes nothing (locked=%s)", async (isLocked) => {
    if (isLocked) locked(); else unlocked();
    setGpc(true);
    const jar = new FaultJar(["vt_consent=accepted"]);
    __setCookieIOForTests(jar);
    render(<CookieConsent />);
    expect(screen.queryByRole("button", { name: "Accept" })).toBeNull();
    act(() => openCookieSettings());
    expect(screen.getByRole("switch", { name: "Analytics" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Save choices" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Save choices" })).toBeNull());
    expect(jar.log.filter((l) => l.op === "write")).toHaveLength(0);
    expect(jar.values("vt_consent")).toEqual(["accepted"]);
  });
});
