import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import PinLimitDialog, { pinLimitDetails } from "@/components/admin/notices/pin-limit-dialog";
import { ApiRequestError } from "@/lib/api";
import type { PinLimitDetail } from "@/types/notice";

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const PINNED: PinLimitDetail[] = [
  { id: "n1", title: "IRD deadline extension", releasedOn: "2026-12-12" },
  { id: "n2", title: "NRB interest rate corridor", releasedOn: "2026-12-10" },
  { id: "n3", title: "ICAN CPE hours", releasedOn: "2026-12-14" },
  { id: "n4", title: "OCR annual return", releasedOn: "2026-12-01" },
  { id: "n5", title: "SEBON disclosure format", releasedOn: "2026-11-30" },
];

function renderDialog(overrides: Partial<Parameters<typeof PinLimitDialog>[0]> = {}) {
  const props = {
    pinned: PINNED,
    onUnpin: vi.fn(async () => {}),
    onConfirm: vi.fn(async () => {}),
    onOpenChange: vi.fn(),
    ...overrides,
  };
  render(<PinLimitDialog {...props} />);
  return props;
}

const pinButton = () => screen.getByRole("button", { name: "Pin this notice" });

describe("PinLimitDialog", () => {
  it("explains the limit and lists the pinned notices with their dates", () => {
    renderDialog();
    expect(
      screen.getByText("You can pin up to 5 notices. Unpin one to pin this notice."),
    ).toBeInTheDocument();
    for (const notice of PINNED) {
      expect(screen.getByText(notice.title)).toBeInTheDocument();
    }
    expect(screen.getByText("Released 12 Dec 2026")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^Unpin / })).toHaveLength(5);
    expect(screen.queryByRole("button", { name: "Done" })).not.toBeInTheDocument();
  });

  it("keeps Pin this notice disabled until a slot is freed, then retries", async () => {
    const user = userEvent.setup();
    const props = renderDialog();
    expect(pinButton()).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Unpin ICAN CPE hours" }));
    expect(props.onUnpin).toHaveBeenCalledWith("n3");
    await waitFor(() => expect(screen.queryByText("ICAN CPE hours")).not.toBeInTheDocument());
    expect(pinButton()).toBeEnabled();

    await user.click(pinButton());
    expect(props.onConfirm).toHaveBeenCalledTimes(1);
  });

  it("stays disabled when the unpin fails", async () => {
    const user = userEvent.setup();
    renderDialog({
      onUnpin: vi.fn(async () => {
        throw new ApiRequestError("Server error", 500);
      }),
    });
    await user.click(screen.getByRole("button", { name: "Unpin IRD deadline extension" }));
    expect(screen.getByText("IRD deadline extension")).toBeInTheDocument();
    expect(pinButton()).toBeDisabled();
  });

  it("closes on Cancel", async () => {
    const user = userEvent.setup();
    const props = renderDialog();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(props.onOpenChange).toHaveBeenCalledWith(false);
  });
});

describe("pinLimitDetails", () => {
  it("reads the pinned list from a PIN_LIMIT_REACHED error", () => {
    const err = new ApiRequestError("Only 5…", 409, "PIN_LIMIT_REACHED", undefined, PINNED);
    expect(pinLimitDetails(err)).toEqual(PINNED);
  });

  it("ignores other errors", () => {
    expect(pinLimitDetails(new ApiRequestError("Nope", 409, "CONFLICT", undefined, PINNED))).toBeNull();
    expect(pinLimitDetails(new Error("x"))).toBeNull();
  });
});
