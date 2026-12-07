/**
 * Fresh Consent Migration Contract v3 — application implementation tests.
 * Runs the exact shared vectors (37 decision, 29 transition) against the
 * app's own functions, plus AT-V3-01..08 and matrix groups A–H.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import vectors from "@/test/fixtures/fresh-consent-vectors-v3.json";
import { FaultJar, setGpc } from "@/test/faultJar";
import {
  COMPANION_RETRY_SCHEDULE_MS,
  GA4_CUTOVER_APPROVED,
  __resetConsentForTests,
  __setConsentEnvForTests,
  __setCookieIOForTests,
  __setReloadForTests,
  acceptConsent,
  checkDispatch,
  checkConsentNow,
  cleanupStaleCompanion,
  evaluateConsent,
  gpcInvalidateConsent,
  getConsentSnapshot,
  initializeConsentDocument,
  isLatched,
  markTagLoaded,
  mayCollectNow,
  parseConsentCookies,
  readDecision,
  withdrawConsent,
} from "./analyticsConsent";

const immediate = () => Promise.resolve();
type Env = { gpc?: boolean; locked?: boolean };
function applyEnv(env: Env) {
  setGpc(env.gpc === true);
  __setConsentEnvForTests({ prod: true, hostname: "app.valuetempo.com", cutoverApproved: env.locked !== true });
}

beforeEach(() => {
  __resetConsentForTests();
  applyEnv({});
});
afterEach(() => {
  __setCookieIOForTests(null);
  __setConsentEnvForTests(null);
  __setReloadForTests(null);
  __resetConsentForTests();
  setGpc(undefined);
  vi.useRealTimers();
});

describe("C. strict parser: shared decision vectors", () => {
  it("has exactly 37 decision vectors", () => expect(vectors.decision).toHaveLength(37));
  it.each(vectors.decision.map((v) => [v.name, v] as const))("%s", (_name, v) => {
    expect(evaluateConsent(v.input)).toEqual(v.expect);
  });
  it("never throws on hostile cookie strings", () => {
    for (const c of [undefined, null, 42, "=;;=", "vt_consent", "vt_consent_v=%", ";".repeat(1000), "vt_consent=%E0%A4%A"]) {
      expect(() => evaluateConsent({ cookie: c })).not.toThrow();
    }
  });
});

type Step = { do: string; args?: Record<string, unknown> };
async function runStep(jar: FaultJar, env: Env, step: Step) {
  const args = step.args ?? {};
  switch (step.do) {
    case "accept": {
      const hooks: Record<string, unknown> = {};
      if (args.interruptAfter) hooks.interruptAfter = args.interruptAfter;
      if (args.hookDecline) hooks.betweenSteps = () => jar.write("vt_consent", "dismissed");
      if (args.gpcBeforeEnable) hooks.beforeEnable = () => setGpc(true);
      await acceptConsent({ sleep: immediate, __testHooks: hooks });
      setGpc(env.gpc === true);
      return;
    }
    case "withdraw":
      await withdrawConsent({ sleep: immediate });
      return;
    case "gpcInvalidate":
      await gpcInvalidateConsent({ sleep: immediate });
      return;
    case "legacyWrite":
      jar.write("vt_consent", "accepted");
      return;
    case "clearFaults":
      jar.faults = {};
      return;
    case "observe":
      // "Another host or a reload observes": a new document runs §8 cleanup.
      __resetConsentForTests();
      applyEnv(env);
      await cleanupStaleCompanion(immediate);
      return;
    case "externalWithdrawOtherHost":
      jar.write("vt_consent", "dismissed");
      jar.remove("vt_consent_v");
      return;
    case "setEnv":
      Object.assign(env, args);
      applyEnv(env);
      return;
    default:
      throw new Error(`unknown step ${step.do}`);
  }
}

describe("A/B/D/E/F/G/H. shared transition vectors against the application", () => {
  it("has exactly 29 transition vectors", () => expect(vectors.transitions).toHaveLength(29));
  it.each(vectors.transitions.map((t) => [`${t.id} ${t.name}`, t] as const))("%s", async (_n, t) => {
    const env: Env = { ...(t.env as Env) };
    applyEnv(env);
    const jar = new FaultJar(t.initial.cookies, { ...(t.faults as object) });
    __setCookieIOForTests(jar);
    const reload = vi.fn();
    __setReloadForTests(reload);
    for (const step of t.steps as Step[]) await runStep(jar, env, step);
    const d = evaluateConsent({ cookie: jar.read(), gpc: env.gpc, locked: env.locked });
    const p = parseConsentCookies(jar.read());
    expect({ state: d.state, mayCollect: d.mayCollect, companion: p.companion, consent: p.consent }).toEqual(t.expect);
    // In-document safety: every document that withdrew or was GPC-invalidated stays closed,
    // including the documented residuals (T15, T17b, T21), whose risk is a LATER document.
    const steps = t.steps as Step[];
    const lastObserve = steps.map((s) => s.do).lastIndexOf("observe");
    if (steps.slice(lastObserve + 1).some((s) => s.do === "withdraw" || s.do === "gpcInvalidate")) {
      expect(isLatched()).toBe(true);
      expect(mayCollectNow()).toBe(false);
    }
    expect(reload).not.toHaveBeenCalled(); // no tag was loaded in any vector
  });
});

describe("AT-V3-01 selective deletion across domain/path scopes", () => {
  it("a duplicate companion in another path scope never becomes fresh through cleanup", async () => {
    const jar = new FaultJar([
      "vt_consent=accepted",
      "vt_consent_v=2",
      { name: "vt_consent_v", value: "2", scope: "host", path: "/results" },
    ]);
    __setCookieIOForTests(jar);
    expect(readDecision().state).toBe("inconsistent");
    await cleanupStaleCompanion(immediate);
    // the "/" copies were deletable; the /results copy survived and would read fresh
    expect(readDecision().state).not.toBe("fresh");
    expect(mayCollectNow()).toBe(false);
    expect(jar.values("vt_consent_v")).toContain("0");
  });
  it("duplicate accepted across scopes stays inconsistent when only one scope is deleted", () => {
    const jar = new FaultJar([
      "vt_consent=accepted",
      { name: "vt_consent", value: "accepted", scope: "host", path: "/" },
      "vt_consent_v=2",
    ]);
    __setCookieIOForTests(jar);
    expect(readDecision().state).toBe("inconsistent");
    jar.entries = jar.entries.filter((e) => !(e.name === "vt_consent_v")); // selective companion loss
    expect(readDecision().state).toBe("inconsistent");
    expect(mayCollectNow()).toBe(false);
  });
  it("a scoped dismissed copy keeps the visitor declined and blocks Accept", async () => {
    const jar = new FaultJar([
      "vt_consent=accepted",
      "vt_consent_v=2",
      { name: "vt_consent", value: "dismissed", scope: "host", path: "/results" },
    ]);
    __setCookieIOForTests(jar);
    expect(readDecision().state).toBe("declined");
    const r = await acceptConsent({ sleep: immediate });
    expect(r.ok).toBe(false);
    expect(readDecision().state).toBe("declined");
    expect(mayCollectNow()).toBe(false);
  });
});

describe("AT-V3-02 production hostname, ga-disable, latch, synchronous recheck", () => {
  it.each(["accept", "bootstrap", "snapshot"])(
    "L-1: %s eligibility before tag/events is remembered and loss latches", async (source) => {
      const jar = new FaultJar(source === "accept" ? [] : ["vt_consent=accepted", "vt_consent_v=2"]);
      __setCookieIOForTests(jar);
      if (source === "accept") expect((await acceptConsent({ sleep: immediate })).enabled).toBe(true);
      else if (source === "bootstrap") initializeConsentDocument();
      else expect(getConsentSnapshot().mayCollect).toBe(true);
      // No markTagLoaded or successful dispatch occurred in this document.
      jar.write("vt_consent", "dismissed");
      if (source === "snapshot") expect(checkDispatch()).toBe(false);
      else checkConsentNow();
      expect(isLatched()).toBe(true);
      jar.write("vt_consent", "accepted");
      jar.write("vt_consent_v", "2");
      expect(checkDispatch()).toBe(false);
    },
  );
  it("L-1: a first-time pre-consent drop does not latch or force Accept to reload", async () => {
    __setCookieIOForTests(new FaultJar([]));
    expect(checkDispatch()).toBe(false);
    expect(isLatched()).toBe(false);
    const reload = vi.fn();
    expect(await acceptConsent({ sleep: immediate, reload })).toMatchObject({ ok: true, enabled: true, reloaded: false });
    expect(reload).not.toHaveBeenCalled();
  });
  const fresh = () => __setCookieIOForTests(new FaultJar(["vt_consent=accepted", "vt_consent_v=2"]));
  it("only the exact production host in a production build may collect", () => {
    fresh();
    expect(mayCollectNow()).toBe(true);
    for (const env of [
      { prod: false, hostname: "app.valuetempo.com" },
      { prod: true, hostname: "www.valuetempo.com" },
      { prod: true, hostname: "id-preview--x.lovable.app" },
      { prod: true, hostname: "app-valuetempo-com.lovable.app" },
      { prod: true, hostname: "localhost" },
    ]) {
      __setConsentEnvForTests({ ...env, cutoverApproved: true });
      expect(mayCollectNow()).toBe(false);
    }
  });
  it("ga-disable blocks dispatch", () => {
    fresh();
    (window as unknown as Record<string, unknown>)["ga-disable-G-PK220LY75P"] = true;
    expect(checkDispatch()).toBe(false);
  });
  it("the latch blocks dispatch for the rest of the document", async () => {
    const jar = new FaultJar(["vt_consent=accepted", "vt_consent_v=2"], { blockAll: true });
    __setCookieIOForTests(jar);
    expect(checkDispatch()).toBe(true);
    await withdrawConsent({ sleep: immediate });
    expect(readDecision().state).toBe("fresh"); // storage refused every write (residual T17b)
    expect(checkDispatch()).toBe(false);
    expect(isLatched()).toBe(true);
  });
  it("a cookie change between two dispatches fails the second one with no polling", () => {
    const jar = new FaultJar(["vt_consent=accepted", "vt_consent_v=2"]);
    __setCookieIOForTests(jar);
    expect(checkDispatch()).toBe(true);
    jar.write("vt_consent", "dismissed");
    expect(checkDispatch()).toBe(false);
    expect(isLatched()).toBe(true); // collection had been open → immediate suppression
  });
  it("GPC appearing between two dispatches fails the second and invalidates the marker", async () => {
    const jar = new FaultJar(["vt_consent=accepted", "vt_consent_v=2"]);
    __setCookieIOForTests(jar);
    expect(checkDispatch()).toBe(true);
    setGpc(true);
    expect(checkDispatch()).toBe(false);
    await Promise.resolve();
    expect(jar.values("vt_consent_v")).toEqual([]);
    expect(jar.values("vt_consent")).toEqual(["accepted"]); // never writes dismissed
  });
});

describe("AT-V3-03 withdrawal then explicit Accept in a latched document", () => {
  it("re-acceptance completes the verified transaction, keeps the latch and reloads once", async () => {
    const jar = new FaultJar(["vt_consent=accepted", "vt_consent_v=2"]);
    __setCookieIOForTests(jar);
    const reload = vi.fn();
    await withdrawConsent({ sleep: immediate, reload });
    const r = await acceptConsent({ sleep: immediate, reload });
    expect(r).toMatchObject({ ok: true, enabled: false, reloaded: true });
    expect(reload).toHaveBeenCalledTimes(1);
    expect(isLatched()).toBe(true);
    expect(checkDispatch()).toBe(false);
    expect(readDecision().state).toBe("fresh"); // the next document re-checks independently
  });
  it("a failed re-acceptance does not reload", async () => {
    const jar = new FaultJar(["vt_consent=accepted", "vt_consent_v=2"]);
    __setCookieIOForTests(jar);
    const reload = vi.fn();
    await withdrawConsent({ sleep: immediate, reload });
    jar.faults = { writeFails: ["vt_consent_v"] };
    const r = await acceptConsent({ sleep: immediate, reload });
    expect(r.ok).toBe(false);
    expect(reload).not.toHaveBeenCalled();
    expect(readDecision().state).toBe("declined");
  });
});

describe("AT-V3-04 withdrawal reload only after a loaded tag and a persisted decline", () => {
  it("no tag loaded → no reload", async () => {
    __setCookieIOForTests(new FaultJar(["vt_consent=accepted", "vt_consent_v=2"]));
    const reload = vi.fn();
    expect((await withdrawConsent({ sleep: immediate, reload })).reloaded).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });
  it("tag loaded and decline persisted → one reload", async () => {
    __setCookieIOForTests(new FaultJar(["vt_consent=accepted", "vt_consent_v=2"]));
    markTagLoaded();
    const reload = vi.fn();
    expect((await withdrawConsent({ sleep: immediate, reload })).reloaded).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
  });
  it("tag loaded but decline not persisted → no reload (T17)", async () => {
    __setCookieIOForTests(new FaultJar(["vt_consent=accepted", "vt_consent_v=2"], { writeFails: ["vt_consent"] }));
    markTagLoaded();
    const reload = vi.fn();
    expect((await withdrawConsent({ sleep: immediate, reload })).reloaded).toBe(false);
    expect(reload).not.toHaveBeenCalled();
    expect(mayCollectNow()).toBe(false);
  });
});

describe("AT-V3-05 throwing cookie reads and scoped denial duplicates fail closed", () => {
  it("throwing reads: not consented, no Accept, withdrawal suppresses without reload", async () => {
    const jar = new FaultJar(["vt_consent=accepted", "vt_consent_v=2"], { readThrows: true });
    __setCookieIOForTests(jar);
    markTagLoaded();
    expect(() => readDecision()).not.toThrow();
    expect(readDecision().state).toBe("inconsistent");
    expect(checkDispatch()).toBe(false);
    expect((await acceptConsent({ sleep: immediate })).ok).toBe(false);
    const reload = vi.fn();
    const w = await withdrawConsent({ sleep: immediate, reload });
    expect(w.persisted).toBe(false);
    expect(reload).not.toHaveBeenCalled();
    expect(isLatched()).toBe(true);
  });
  it("host-only and path-scoped dismissed duplicates win over a fresh pair", () => {
    for (const extra of [
      { name: "vt_consent", value: "dismissed", scope: "host" as const, path: "/" },
      { name: "vt_consent", value: "dismissed", scope: "parent" as const, path: "/faq" },
    ]) {
      __setCookieIOForTests(new FaultJar(["vt_consent=accepted", "vt_consent_v=2", extra]));
      expect(readDecision().state).toBe("declined");
      expect(mayCollectNow()).toBe(false);
    }
  });
});

describe("AT-V3-06 / F. every consent state while locked", () => {
  const states: [string, string[]][] = [
    ["unanswered", []],
    ["legacy", ["vt_consent=accepted"]],
    ["fresh", ["vt_consent=accepted", "vt_consent_v=2"]],
    ["declined", ["vt_consent=dismissed"]],
    ["inconsistent", ["vt_consent=accepted", "vt_consent_v=9"]],
  ];
  it("the shipped build is locked", () => expect(GA4_CUTOVER_APPROVED).toBe(false));
  it.each(states)("%s: no collection, Accept refused with no writes, legacy untouched", async (state, cookies) => {
    for (const gpc of [false, true]) {
      __resetConsentForTests();
      applyEnv({ locked: true, gpc });
      const jar = new FaultJar(cookies);
      __setCookieIOForTests(jar);
      expect(readDecision().state).toBe(state);
      expect(mayCollectNow()).toBe(false);
      expect(checkDispatch()).toBe(false);
      const writesBefore = jar.log.length;
      expect((await acceptConsent({ sleep: immediate })).ok).toBe(false);
      expect(jar.log.length).toBe(writesBefore);
    }
  });
  it("withdrawal, GPC invalidation and cleanup still work while locked", async () => {
    applyEnv({ locked: true });
    let jar = new FaultJar(["vt_consent=accepted", "vt_consent_v=2"]);
    __setCookieIOForTests(jar);
    await withdrawConsent({ sleep: immediate });
    expect(readDecision().state).toBe("declined");
    __resetConsentForTests();
    applyEnv({ locked: true, gpc: true });
    jar = new FaultJar(["vt_consent=accepted", "vt_consent_v=2"]);
    __setCookieIOForTests(jar);
    await gpcInvalidateConsent({ sleep: immediate });
    expect(jar.values("vt_consent_v")).toEqual([]);
    expect(jar.values("vt_consent")).toEqual(["accepted"]);
    __resetConsentForTests();
    applyEnv({ locked: true });
    jar = new FaultJar(["vt_consent=dismissed", "vt_consent_v=2"]);
    __setCookieIOForTests(jar);
    await cleanupStaleCompanion(immediate);
    expect(jar.values("vt_consent_v")).toEqual([]);
  });
});

describe("AT-V3-07 bidirectional cross-host consent and partial-write observation", () => {
  it("observes the other host's two-step accept and this host's withdrawal", async () => {
    const jar = new FaultJar([]);
    __setCookieIOForTests(jar);
    // other host: step 2 only (partial write) → this host must not collect
    jar.write("vt_consent", "accepted");
    expect(readDecision().state).toBe("legacy");
    expect(checkDispatch()).toBe(false);
    // other host completes step 3 → fresh, this (unlatched) document may collect
    jar.write("vt_consent_v", "2");
    expect(checkDispatch()).toBe(true);
    // this host withdraws → the other host's decision function reads declined
    await withdrawConsent({ sleep: immediate });
    expect(evaluateConsent({ cookie: jar.read() }).state).toBe("declined");
    // other host accepts again while this document is latched → still closed here
    jar.write("vt_consent", "accepted");
    jar.write("vt_consent_v", "2");
    expect(evaluateConsent({ cookie: jar.read() }).state).toBe("fresh");
    expect(checkDispatch()).toBe(false);
  });
  it("other host's withdrawal is seen at this host's next dispatch", () => {
    const jar = new FaultJar(["vt_consent=accepted", "vt_consent_v=2"]);
    __setCookieIOForTests(jar);
    expect(checkDispatch()).toBe(true);
    jar.write("vt_consent", "dismissed");
    expect(checkDispatch()).toBe(false);
  });
});

describe("AT-V3-08 cleanup retry timing, limits and once-per-state", () => {
  it("removal attempts run at 0/50/150 ms, then overwrite with 0", async () => {
    vi.useFakeTimers({ now: 0 });
    const jar = new FaultJar(["vt_consent=accepted", "vt_consent_v=2"], { deleteFails: ["vt_consent_v"] });
    __setCookieIOForTests(jar);
    const done = withdrawConsent();
    await vi.advanceTimersByTimeAsync(200);
    const result = await done;
    const removes = jar.log.filter((l) => l.op === "remove" && l.name === "vt_consent_v").map((l) => l.at);
    expect(removes).toEqual([...COMPANION_RETRY_SCHEDULE_MS]);
    expect(result.companion).toBe("overwritten");
    expect(jar.values("vt_consent_v")).toEqual(["0"]);
  });
  it("stops early after a successful attempt", async () => {
    const jar = new FaultJar(["vt_consent=dismissed", "vt_consent_v=2"]);
    __setCookieIOForTests(jar);
    await cleanupStaleCompanion(immediate);
    expect(jar.log.filter((l) => l.op === "remove")).toHaveLength(1);
  });
  it("cleanup runs once per document per observed state", async () => {
    const jar = new FaultJar(["vt_consent=dismissed", "vt_consent_v=2"], { deleteFails: ["vt_consent_v"], writeFails: ["vt_consent_v"] });
    __setCookieIOForTests(jar);
    await cleanupStaleCompanion(immediate);
    await cleanupStaleCompanion(immediate);
    expect(jar.log.filter((l) => l.op === "remove")).toHaveLength(3);
    jar.entries.find((e) => e.name === "vt_consent_v")!.value = "7"; // a new observed state
    await cleanupStaleCompanion(immediate);
    expect(jar.log.filter((l) => l.op === "remove")).toHaveLength(6);
  });
});
