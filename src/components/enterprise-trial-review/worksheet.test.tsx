import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import worksheet from "./worksheet.html?raw";
import { mountWorksheet } from "./worksheetController";
import { PilotInvitation } from "./PilotInvitation";
import { StayInTouch } from "./StayInTouch";
import { stayInTouchDraft } from "@/lib/pilotInvitation";

let root: HTMLDivElement;
let unmount: () => void;
const el = <T extends HTMLElement = HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;
const input = (id: string, value: string) => fireEvent.input(el(id), { target: { value } });
function sample() {
  fireEvent.click(el("demo"));
  fireEvent.click(el("confirm"));
  fireEvent.click(el("run"));
}
function change(id: string, value: number) {
  el<HTMLSelectElement>(id).selectedIndex = value;
  fireEvent.input(el(id));
  fireEvent.change(el(id));
}

beforeEach(() => {
  root = document.createElement("div");
  root.innerHTML = worksheet;
  document.body.append(root);
  vi.stubGlobal("confirm", vi.fn(() => true));
  vi.stubGlobal("fetch", vi.fn());
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", { configurable: true, value: vi.fn() });
  unmount = mountWorksheet(root);
});
afterEach(() => { unmount(); root.remove(); cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("story map and private worksheet", () => {
  it("never preselects evidence, accepts unknowns and needs no written notes", () => {
    for (let i = 0; i < 4; i++) expect(el<HTMLSelectElement>("a" + i).selectedOptions[0].textContent).toBe("Choose one");
    fireEvent.click(el("confirm")); fireEvent.click(el("run"));
    expect(el("warning").textContent).toContain("Choose an answer for each of the four questions");
    expect(el("result").hidden).toBe(true);
    for (let i = 0; i < 4; i++) change("a" + i, 1); // every explicit "unknown" answer
    fireEvent.click(el("run"));
    expect(el("result").hidden).toBe(true); // checklist was withdrawn by the changes
    fireEvent.click(el("confirm")); fireEvent.click(el("run"));
    expect(el("result").hidden).toBe(false);
    expect(el("base").querySelector("h3")!.textContent).toBe("Check product activity first");
  });
  it("labels the example, protects existing entries and shows evidence and what would change it", () => {
    input("plan", "My own plan");
    vi.mocked(confirm).mockReturnValueOnce(false);
    fireEvent.click(el("demo"));
    expect(el<HTMLTextAreaElement>("plan").value).toBe("My own plan");
    expect(el("sample").hidden).toBe(true);
    sample();
    expect(el("sample").hidden).toBe(false);
    const text = [...el("base").children].map(c => c.textContent);
    expect(text[0]).toBe("Build and share a custom rollout plan within 48–72 hours");
    expect(text.slice(2)).toEqual(["Decisive evidence", "The buyer sees value, staffing is the obstacle and both sides can review a plan.", "What would change it", expect.stringContaining("1. Who keeps using the workflow?")]);
    expect(el("why").textContent).toContain("3. What’s holding up the rollout? The buyer confirmed a staffing gap");
    expect(el("second").hidden).toBe(true);
    fireEvent.click(el("make"));
    expect(el("out").textContent).toContain("Example trial · sample data");
    expect(el("out").textContent).toContain("No change tested");
  });
  it("shows a second result only after a real change and restores each independent rating", () => {
    sample();
    const original = el("base").textContent;
    const score = () => el("scoreB").querySelector<HTMLSelectElement>("select")!;
    change("b0", 1);
    expect(el("second").hidden).toBe(false);
    expect(el("new").textContent).toContain("Recommendation changed");
    expect(el("new").textContent).toContain("Test the workflow with 2+ users.");
    score().selectedIndex = 2; fireEvent.change(score());
    change("b0", 3); // unchanged recommendation, real change
    expect(el("new").textContent).toContain("Same recommendation");
    change("b0", 2); change("b2", 3);
    expect(el("new").textContent).toContain("Find out what would reopen the project");
    score().selectedIndex = 5; fireEvent.change(score());
    change("b2", 1); change("b0", 1);
    expect(score().selectedIndex).toBe(2);
    fireEvent.click(el("reset"));
    expect(el("second").hidden).toBe(true);
    expect(el("scoreB").children).toHaveLength(0);
    expect(el("base").textContent).toBe(original);
    input("right", "Useful perspective");
    expect(el("preview").textContent).toContain("2/5");
    expect(el("preview").textContent).toContain("5/5");
    expect(el("preview").textContent).toContain("What did the guide get right?\nUseful perspective");
  });
  it("keeps feedback separate from private context and allows partial saves", () => {
    const blobs: Blob[] = [];
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: vi.fn((blob: Blob) => { blobs.push(blob); return "blob:test"; }), revokeObjectURL: vi.fn() }));
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    input("group", "Private team alias");
    fireEvent.click(el("local"));
    expect(blobs).toHaveLength(1);
    fireEvent.click(el("done"));
    expect(el("status").textContent).toBe("Local copy confirmed. Nothing sent.");
    input("plan", "Private initial plan");
    expect(el("status").textContent).toBe("Unsaved changes. Save before closing.");
    expect(el("done").hidden).toBe(true);
    fireEvent.click(el("feedback"));
    expect(el("status").textContent).toBe("Unsaved changes. Save before closing.");
    expect(el("preview").textContent).not.toContain("Private team alias");
    expect(el("preview").textContent).not.toContain("Private initial plan");
    expect(fetch).not.toHaveBeenCalled();
  });
  it("notes never withdraw or shape the suggestion; a changed selection does", () => {
    sample();
    const before = el("base").textContent;
    input("group", "Another alias"); input("final", "AE sends the plan");
    expect(el("result").hidden).toBe(false);
    expect(el("base").textContent).toBe(before);
    fireEvent.click(el("make"));
    input("missing", "Missed procurement");
    expect(el("brief").hidden).toBe(false);
    expect(el("out").textContent).toContain("Another alias");
    expect(el("out").textContent).toContain("Missed procurement");
    change("a1", 3);
    expect(el<HTMLInputElement>("confirm").checked).toBe(false);
    expect(el("result").hidden).toBe(true);
  });
  it("stay in touch drafts only the selected requests and writes nothing", () => {
    expect(stayInTouchDraft({ release: false, testing: false })).toBeNull();
    input("group", "Private alias");
    const status = el("status").textContent;
    const { container } = render(<StayInTouch />);
    expect(container.querySelector("input:not([type=checkbox]), textarea")).toBeNull();
    expect(screen.queryByRole("link", { name: "Open email draft" })).toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: "I’m interested in testing future versions." }));
    const link = screen.getByRole("link", { name: "Open email draft" });
    const href = decodeURIComponent(link.getAttribute("href")!);
    expect(href.startsWith("mailto:info@valuetempo.com?subject=")).toBe(true);
    expect(href).toContain("testing future versions");
    expect(href).not.toContain("notify me when v1");
    expect(href).not.toContain("Private alias");
    expect(screen.getByTestId("touch-wording").textContent).toContain("testing future versions");
    vi.mocked(confirm).mockClear();
    fireEvent.click(link);
    expect(confirm).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("checkbox", { name: "Notify me when v1 is available." }));
    expect(decodeURIComponent(screen.getByRole("link", { name: "Open email draft" }).getAttribute("href")!)).toContain("notify me when v1");
    expect(el("status").textContent).toBe(status);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("invitation edits/submission never change worksheet save status or send data", () => {
    input("group", "Private alias");
    const status = el("status").textContent;
    render(<PilotInvitation />);
    expect(screen.getByRole("checkbox", { name: "Notify me when v1 is available." })).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: "I’m interested in helping test future versions." })).not.toBeChecked();
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "reader@example.com" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "Notify me when v1 is available." }));
    fireEvent.click(screen.getByRole("checkbox", { name: "I’m interested in helping test future versions." }));
    fireEvent.submit(screen.getByLabelText("Email").closest("form")!);
    expect(screen.getByRole("button", { name: "Save my preferences" })).toBeDisabled();
    expect(screen.getByLabelText("Email")).toHaveValue("reader@example.com");
    expect(el("status").textContent).toBe(status);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("invalid invitation attempts retain input and show accessible inline errors", () => {
    render(<PilotInvitation />);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "invalid" } });
    fireEvent.submit(screen.getByLabelText("Email").closest("form")!);
    expect(screen.getByText("Enter a valid email address.")).toHaveAttribute("role", "alert");
    expect(screen.getByText("Choose at least one invitation preference.")).toHaveAttribute("role", "alert");
    expect(screen.getByLabelText("Email")).toHaveValue("invalid");
  });
  it("warns before unsaved navigation but never before a local download", () => {
    input("group", "Private alias");
    const download = document.createElement("a");
    download.href = "blob:test"; download.download = "review.txt";
    document.body.append(download);
    fireEvent.click(download);
    expect(confirm).not.toHaveBeenCalled();
    download.remove();
    vi.mocked(confirm).mockReturnValue(false);
    expect(fireEvent.click(root.querySelector('a[href="https://www.valuetempo.com/privacy"]')!)).toBe(false);
    expect(confirm).toHaveBeenCalledWith("Leave this review without saving? Cancel to save your work first.");
    expect(el("status").textContent).toBe("Unsaved changes. Save before closing.");
  });
});