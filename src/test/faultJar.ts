import type { CookieIO } from "@/lib/analyticsConsent";

export type Faults = { deleteFails?: string[]; writeFails?: string[]; blockAll?: boolean; readThrows?: boolean };
type Entry = { name: string; value: string; scope: "parent" | "host"; path: string };

/**
 * Fault-injecting cookie jar mirroring the reference simulator: writes go to
 * the Domain=.valuetempo.com scope at Path=/; remove() deletes both the Domain
 * and host-only variants at Path=/ (never other paths).
 */
export class FaultJar implements CookieIO {
  entries: Entry[];
  faults: Faults;
  log: { op: "write" | "remove"; name: string; value?: string; at: number }[] = [];
  constructor(cookies: (string | Partial<Entry>)[] = [], faults: Faults = {}) {
    this.entries = cookies.map((c) => {
      if (typeof c !== "string") return { scope: "parent", path: "/", value: "", name: "", ...c } as Entry;
      const i = c.indexOf("=");
      return { name: c.slice(0, i), value: c.slice(i + 1), scope: "parent", path: "/" };
    });
    this.faults = faults;
  }
  read(): string {
    if (this.faults.readThrows) throw new Error("cookie access denied");
    return this.entries.map((e) => `${e.name}=${e.value}`).join("; ");
  }
  write(name: string, value: string): void {
    this.log.push({ op: "write", name, value, at: Date.now() });
    if (this.faults.blockAll || (this.faults.writeFails ?? []).includes(name)) return;
    const hit = this.entries.find((e) => e.name === name && e.scope === "parent" && e.path === "/");
    if (hit) hit.value = value;
    else this.entries.push({ name, value, scope: "parent", path: "/" });
  }
  remove(name: string): void {
    this.log.push({ op: "remove", name, at: Date.now() });
    if (this.faults.blockAll || (this.faults.deleteFails ?? []).includes(name)) return;
    this.entries = this.entries.filter((e) => !(e.name === name && e.path === "/"));
  }
  values(name: string): string[] {
    return this.entries.filter((e) => e.name === name).map((e) => e.value);
  }
}

export function setGpc(on: boolean | undefined) {
  Object.defineProperty(navigator, "globalPrivacyControl", { value: on, configurable: true });
}
