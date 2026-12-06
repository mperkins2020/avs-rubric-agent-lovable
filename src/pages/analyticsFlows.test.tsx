import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Results from "./Results";
import { reportFixture } from "@/test/reportFixture";

const mocks = vi.hoisted(() => ({
  anonymous: false,
  events: vi.fn(), completed: vi.fn(), exported: vi.fn(), saved: vi.fn(),
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ session: { user: { is_anonymous: mocks.anonymous } } }) }));
vi.mock("@/utils/analytics", () => ({ trackEvent: mocks.events, trackDiagnosticCompleted: mocks.completed }));
vi.mock("@/lib/pdfExport", () => ({ exportToPDF: mocks.exported }));
vi.mock("@/utils/reportStorage", () => ({ getLastReport: () => reportFixture, saveLastReport: mocks.saved }));
vi.mock("@/components/FeedbackForm", () => ({ FeedbackForm: () => null }));
vi.mock("@/components/Footer", () => ({ Footer: () => null }));

function openReport(state: object | null = null) {
  return render(<MemoryRouter initialEntries={[{ pathname: "/results", state }]}><Results /></MemoryRouter>);
}

beforeEach(() => { vi.clearAllMocks(); mocks.anonymous = false; mocks.exported.mockReset(); });

describe("report and PDF analytics", () => {
  it("restoring an existing report is a view, never a diagnostic completion", () => {
    const ui = openReport();
    expect(mocks.completed).not.toHaveBeenCalled();
    expect(mocks.events).toHaveBeenCalledTimes(1);
    expect(mocks.events).toHaveBeenCalledWith("diagnostic_report_viewed");
    expect(mocks.saved).toHaveBeenCalledWith(expect.objectContaining({ rubricScore: expect.objectContaining({ totalScore: 8, maxScore: 16 }) }));
    ui.rerender(<MemoryRouter initialEntries={["/results"]}><Results /></MemoryRouter>);
    expect(mocks.events).toHaveBeenCalledTimes(1);
  });

  it("a completed frontend attempt is consumed once and never claims new scoring", () => {
    openReport({ ...reportFixture, freshScan: true });
    expect(mocks.completed).toHaveBeenCalledTimes(1);
    expect(mocks.events).not.toHaveBeenCalledWith("diagnostic_completed_new", expect.anything());
    expect(mocks.events).not.toHaveBeenCalledWith("diagnostic_report_viewed");
  });

  it("signed-in PDF CTA records a click, starts before export and completes only after save handoff", () => {
    openReport();
    mocks.events.mockClear();
    fireEvent.click(screen.getByRole("button", { name: /^PDF$/ }));
    expect(mocks.events.mock.calls.map(c => c[0])).toEqual(["pdf_cta_clicked", "pdf_export_started", "pdf_export_completed"]);
    expect(mocks.events.mock.invocationCallOrder[1]).toBeLessThan(mocks.exported.mock.invocationCallOrder[0]);
    expect(mocks.exported.mock.invocationCallOrder[0]).toBeLessThan(mocks.events.mock.invocationCallOrder[2]);
    expect(mocks.exported).toHaveBeenCalledWith(expect.objectContaining({ rubricScore: expect.objectContaining({ totalScore: 8 }) }));
  });

  it("an export failure cannot be counted as completed", () => {
    openReport({ ...reportFixture, autoDownloadPdf: true });
    // A subsequent explicit export uses the same synchronous export path.
    mocks.events.mockClear();
    mocks.exported.mockImplementation(() => { throw new Error("synthetic export failure"); });
    fireEvent.click(screen.getByRole("button", { name: /^PDF$/ }));
    expect(mocks.events.mock.calls.map(c => c[0])).toEqual(["pdf_cta_clicked", "pdf_export_started"]);
  });

  it("an anonymous PDF click opens the existing gate without starting an export", () => {
    mocks.anonymous = true;
    openReport();
    mocks.events.mockClear();
    fireEvent.click(screen.getByRole("button", { name: /^PDF$/ }));
    expect(mocks.events).toHaveBeenCalledWith("pdf_cta_clicked", { source: "header_button" });
    expect(mocks.exported).not.toHaveBeenCalled();
    expect(mocks.events.mock.calls.some(c => c[0] === "pdf_export_started")).toBe(false);
  });

  it("auth-resume preserves the stored report and labels only the save handoff", () => {
    openReport({ ...reportFixture, autoDownloadPdf: true });
    expect(mocks.exported).toHaveBeenCalledTimes(1);
    expect(mocks.events).toHaveBeenCalledWith("pdf_export_started", { source: "auth_resume" });
    expect(mocks.events).toHaveBeenCalledWith("pdf_export_completed", { source: "auth_resume" });
  });
});