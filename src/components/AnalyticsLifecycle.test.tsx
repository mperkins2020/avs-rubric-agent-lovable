import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useNavigate } from "react-router-dom";
import { AnalyticsLifecycle } from "./AnalyticsLifecycle";

const calls = vi.hoisted(() => ({ page: vi.fn(), visit: vi.fn(), sync: vi.fn(), clear: vi.fn() }));
vi.mock("@/utils/analytics", () => ({
  trackPageView: calls.page, trackVisit: calls.visit, syncRouteGate: calls.sync,
  clearAnalyticsStorage: calls.clear, handleConsentGranted: vi.fn(), handleConsentRevoked: vi.fn(),
  hasMeasurementPermission: () => true, isEligibleEnvironment: () => true,
}));
vi.mock("@/lib/analyticsConsent", () => ({ hasAnalyticsConsent: () => true, onConsentChange: () => () => {} }));

function Controls() {
  const navigate = useNavigate();
  return <>
    <button onClick={() => navigate("/results", { replace: true, state: { freshScan: false } })}>Replace state</button>
    <button onClick={() => navigate("/faq")}>Next page</button>
    <button onClick={() => navigate(-1)}>Back</button>
  </>;
}
beforeEach(() => vi.clearAllMocks());
it("counts eligible navigation/back but not a state-only report replacement", () => {
  render(<MemoryRouter initialEntries={["/results"]}><AnalyticsLifecycle /><Controls /></MemoryRouter>);
  expect(calls.page).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByText("Replace state"));
  expect(calls.page).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByText("Next page"));
  expect(calls.page).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getByText("Back"));
  expect(calls.page).toHaveBeenCalledTimes(3);
});