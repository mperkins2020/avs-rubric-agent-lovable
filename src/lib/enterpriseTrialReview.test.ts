import { describe, expect, it } from "vitest";
import { decide, type Selections } from "./enterpriseTrialReview";
import { validateInvitation } from "./pilotInvitation";

describe("approved v0.5.7 ordered decision rules", () => {
  it.each<[Selections, string]>([
    [[0, 1, 3, 1], "Check product activity first"],
    [[1, 1, 3, 1], "Find out what would reopen the project"],
    [[4, 1, 2, 1], "Follow the blocker the buyer named"],
    [[4, 1, 1, 1], "Find out why people stopped"],
    [[1, 0, 0, 0], "Test the workflow with 2+ users."],
    [[2, 0, 1, 1], "Check what improved"],
    [[2, 2, 1, 1], "Check what improved"],
    [[2, 1, 0, 1], "Ask what’s holding them back"],
    [[2, 1, 1, 0], "Find someone who can review the plan"],
    [[2, 1, 1, 2], "Find someone who can review the plan"],
    [[2, 1, 1, 1], "Build and share a custom rollout plan within 48–72 hours"],
    [[3, 1, 1, 1], "Build and share a custom rollout plan within 48–72 hours"],
  ])("%j leads to %s", (choices, title) => {
    expect(decide(choices)[0]).toBe(title);
  });
  it("keeps the specialist exception and removes the deadline when the project is on hold", () => {
    expect(decide([1, 1, 1, 1])[2]).toContain("If one person normally does the work, check whether the team uses the result.");
    expect(decide([2, 1, 3, 1]).join(" ")).not.toContain("48–72");
  });
  it("distinguishes adjacent-team rollout from sharing across existing teams", () => {
    expect(decide([2, 1, 1, 1])[2]).toContain("Choose one adjacent team");
    expect(decide([3, 1, 1, 1])[2]).toContain("share across groups");
  });
});

describe("separate invitation validation", () => {
  it.each([[true, false], [false, true], [true, true]])("allows release=%s and testing=%s independently", (release, testing) => {
    const result = validateInvitation({ email: " Reader@Example.com ", release, testing });
    expect(result.errors).toEqual({});
    expect(result.payload).toEqual({ email: "reader@example.com", release, testing, guideVersion: "v0.5.7" });
  });
  it("rejects no preferences and invalid email", () => {
    expect(validateInvitation({ email: "invalid", release: false, testing: false })).toEqual({
      payload: null,
      errors: { email: "Enter a valid email address.", preferences: "Choose at least one invitation preference." },
    });
  });
  it("does not include extra worksheet data in the candidate payload", () => {
    const input = { email: "reader@example.com", release: true, testing: false, notes: "private", rating: 5, brief: "private" };
    expect(Object.keys(validateInvitation(input).payload!)).toEqual(["email", "release", "testing", "guideVersion"]);
  });
});
describe("what would change the suggestion", () => {
  it("is derived from the unchanged rules", async () => {
    const { sensitiveFields } = await import("./enterpriseTrialReview");
    expect(sensitiveFields([0, 0, 0, 0])).toEqual([0]);
    expect(sensitiveFields([2, 1, 1, 1])).toEqual([0, 1, 2, 3]);
  });
});
