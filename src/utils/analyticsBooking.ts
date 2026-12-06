/** Exact public booking destinations; never include their URLs in GA4 payloads. */
export function identifyBookingDestination(input: string): {
  booking_provider: "google_calendar" | "calendly";
  booking_link_id: "cal_main" | "cal_blog" | "calendly_ai_visibility";
} | null {
  let url: URL;
  try { url = new URL(input); } catch { return null; }
  if (url.protocol !== "https:" || url.username || url.password || url.port || url.hash) return null;
  if (url.hostname === "calendar.app.google" && !url.search) {
    if (url.pathname === "/sEEJpjA2CLK3RrRz8") return { booking_provider: "google_calendar", booking_link_id: "cal_main" };
    if (url.pathname === "/wvXJTEqR1VEo1WE8A") return { booking_provider: "google_calendar", booking_link_id: "cal_blog" };
  }
  if (url.hostname !== "calendly.com" || !/^\/mlhperkins\/ai-visibility-2-rev-gap-assessment\/?$/.test(url.pathname)) return null;
  const entries = [...url.searchParams.entries()];
  if (entries.length > 0 && (entries.length !== 1 || entries[0][0] !== "month" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(entries[0][1]))) return null;
  return { booking_provider: "calendly", booking_link_id: "calendly_ai_visibility" };
}