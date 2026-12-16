import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import worksheet from "./worksheet.html?raw";
import { mountWorksheet } from "./worksheetController";
import { PilotInvitation } from "./PilotInvitation";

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
  it("requires written context and explicit checklist confirmation before suggesting", () => {
    fireEvent.click(el("run"));
    expect(el("warning").textContent).toContain("Complete the four written answers");
    fireEvent.click(el("demo"));
    fireEvent.click(el("run"));
    expect(el("result").hidden).toBe(true);
    fireEvent.click(el("confirm"));
    fireEvent.click(el("run"));
    expect(el("result").hidden).toBe(false);
    expect(el("base").textContent).toContain("custom rollout plan within 48–72 hours");
  });
  it("preserves the original and restores each exception’s independent rating", () => {
    sample();
    const original = el("base").textContent;
    change("b0", 1);
    expect(el("new").textContent).toContain("Test the workflow with 2+ users.");
    const score = () => el("scoreB").querySelector<HTMLSelectElement>("select")!;
    score().selectedIndex = 2; fireEvent.change(score());
    change("b0", 2); change("b2", 3);
    expect(el("new").textContent).toContain("Find out what would reopen the project");
    expect(el("new").textContent?.split("1. Who keeps using the workflow?")[0]).not.toContain("within 48–72 hours");
    score().selectedIndex = 5; fireEvent.change(score());
    change("b2", 1); change("b0", 1);
    expect(score().selectedIndex).toBe(2);
    expect(el("base").textContent).toBe(original);
    input("right", "Useful perspective");
    expect(el("preview").textContent).toContain("2/5");
    expect(el("preview").textContent).toContain("5/5");
    expect(el("preview").textContent).toContain("Useful perspective");
  });
  it("keeps feedback separate from private context and allows partial saves", () => {
    const blobs: Blob[] = [];
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: vi.fn((blob: Blob) => { blobs.push(blob); return "blob:test"; }), revokeObjectURL: vi.fn() }));
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    input("group", "Private team alias");
    fireEvent.click(el("local"));
    expect(blobs).toHaveLength(1);
    expect(el("done").hidden).toBe(false);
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
  it("invalidates the checklist after assumption changes and does not analyze notes", () => {
    sample();
    input("group", "Another alias");
    expect(el<HTMLInputElement>("confirm").checked).toBe(false);
    expect(el("result").hidden).toBe(true);
    fireEvent.click(el("confirm")); fireEvent.click(el("run"));
    expect(el("base").textContent).not.toContain("Another alias");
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