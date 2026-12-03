import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CopyText } from "@/components/weekly/CopyText";
import { weeklySummaryCopy as c } from "@/lib/copy/vi";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("Tổng kết tuần · Sao chép (Đợt 4, PL3)", () => {
  it("copies the exact text and says so", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    render(<CopyText text={"Tổng kết\n\nAn\n• x"} label="Sao chép phần của An" id="week-a" />);
    fireEvent.click(screen.getByTestId("week-a-copy"));
    await waitFor(() => expect(screen.getByTestId("week-a-copied").textContent).toBe(c.copied));
    expect(writeText).toHaveBeenCalledWith("Tổng kết\n\nAn\n• x");
  });
  it("without a clipboard: the text in a box to copy by hand", async () => {
    Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
    render(<CopyText text="abc" label="x" id="week-all" />);
    fireEvent.click(screen.getByTestId("week-all-copy"));
    await waitFor(() => expect((screen.getByTestId("week-all-copy-manual") as HTMLTextAreaElement).value).toBe("abc"));
  });
});
