import { describe, it, expect } from "vitest";
import { normalizeScoredHostname as n } from "./analyticsHostname";

describe("normalizeScoredHostname", () => {
  it("reduces a full URL to the public hostname", () => {
    expect(n("https://www.Example.com/pricing?x=synthetic#part")).toBe("example.com");
  });
  it("accepts bare public domains and registrable ccTLDs", () => {
    expect(n("example.com")).toBe("example.com");
    expect(n("acme.co.uk/about")).toBe("acme.co.uk");
    expect(n("http://gamma.app.")).toBe("gamma.app");
  });
  it("allows reviewed public company subdomains", () => {
    expect(n("https://docs.example.com/x")).toBe("docs.example.com");
    expect(n("help.acme.io")).toBe("help.acme.io");
  });
  it.each([
    "https://user:pass@example.com",
    "someone@example.com",
    "mailto:a@example.com",
    "ftp://example.com",
    "javascript:alert(1)",
    "http://192.168.0.1",
    "http://8.8.8.8/x",
    "http://[::1]/",
    "http://0x7f000001",
    "http://2130706433",
    "localhost:3000",
    "intranet",
    "app.local",
    "api.internal",
    "site.test",
    "myapp.lovable.app",
    "jane.github.io",
    "acme.myshopify.com",
    "gmail.com",
    "xn--80ak6aa92e.com",
    "tenant123.example.com",
    "a.b.example.com",
    "exa mple.com",
    "",
    "not a url at all",
  ])("omits unsafe or uncertain input %s", (input) => {
    expect(n(input)).toBeNull();
  });
  it("omits non-string input", () => {
    expect(n(undefined)).toBeNull();
    expect(n({ url: "example.com" })).toBeNull();
  });
});
