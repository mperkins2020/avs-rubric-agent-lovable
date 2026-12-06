import { expect, it } from "vitest";
import { identifyBookingDestination as identify } from "./analyticsBooking";

const calendly = "https://calendly.com/mlhperkins/ai-visibility-2-rev-gap-assessment";
it("retains the three approved destinations as fixed identifiers", () => {
  expect(identify("https://calendar.app.google/sEEJpjA2CLK3RrRz8")).toEqual({ booking_provider: "google_calendar", booking_link_id: "cal_main" });
  expect(identify("https://calendar.app.google/wvXJTEqR1VEo1WE8A")).toEqual({ booking_provider: "google_calendar", booking_link_id: "cal_blog" });
  expect(identify(calendly)).toEqual({ booking_provider: "calendly", booking_link_id: "calendly_ai_visibility" });
});
it.each(["2026-01", "2026-12", "2027-06"])("recognizes approved Calendly month %s without returning its URL or query", month => {
  expect(identify(`${calendly}/?month=${month}`)).toEqual({ booking_provider: "calendly", booking_link_id: "calendly_ai_visibility" });
});
it.each([
  `${calendly}?month=2026-00`, `${calendly}?month=2026-13`, `${calendly}?month=2026-1`,
  `${calendly}?month=2026-12&month=2026-12`, `${calendly}?month=2026-12&email=test`,
  `${calendly}?other=1`, `${calendly}#x`, calendly.replace("https:", "http:"),
  "https://calendly.com/mlhperkins/30min", "https://calendly.com.evil.test/mlhperkins/ai-visibility-2-rev-gap-assessment",
])("rejects unapproved booking variants %s", value => expect(identify(value)).toBeNull());