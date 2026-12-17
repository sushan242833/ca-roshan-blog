import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import UnsubscribePage from "../page";

// Pins the markup of every end state of the unsubscribe page.

const search = vi.hoisted(() => ({ value: "token=abc" }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(search.value),
}));
vi.mock("next/link", () => ({
  default: ({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));
vi.mock("@/components/layout/footer", () => ({ default: () => <footer data-testid="footer" /> }));

function stubFetch(status: string) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      new Response(JSON.stringify({ success: true, data: { status } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    ),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  search.value = "token=abc";
});

describe("unsubscribe page states", () => {
  it("confirm, then success", async () => {
    stubFetch("ACTIVE");
    const user = userEvent.setup();
    const { container } = render(<UnsubscribePage />);
    await screen.findByText("Unsubscribe from our newsletter?");
    expect(container.innerHTML).toMatchSnapshot("confirm");

    await user.click(screen.getByRole("button", { name: "Yes, unsubscribe me" }));
    await screen.findByText("You Have Been Unsubscribed");
    expect(container.innerHTML).toMatchSnapshot("success");
  });

  it("already unsubscribed", async () => {
    stubFetch("UNSUBSCRIBED");
    const { container } = render(<UnsubscribePage />);
    await screen.findByText("You're Already Unsubscribed");
    expect(container.innerHTML).toMatchSnapshot("already");
  });

  it("invalid (no token)", async () => {
    search.value = "";
    const { container } = render(<UnsubscribePage />);
    await screen.findByText("This Link Is No Longer Valid");
    expect(container.innerHTML).toMatchSnapshot("invalid");
  });
});
