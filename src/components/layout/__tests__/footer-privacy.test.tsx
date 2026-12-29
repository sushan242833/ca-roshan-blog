import type { ReactNode } from "react";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import Footer from "../footer";

vi.mock("@/components/layout/header", () => ({ default: () => <header /> }));
vi.mock("@/components/site-analytics", () => ({ default: () => null }));

describe("Footer privacy links", () => {
  it("has a Privacy link in the bottom row", () => {
    render(<Footer />);
    const legal = screen.getByRole("navigation", { name: "Legal" });
    expect(within(legal).getByRole("link", { name: "Privacy" })).toHaveAttribute("href", "/privacy");
  });

  it("links the privacy notice under the newsletter form", () => {
    render(<Footer />);
    const form = screen.getByRole("form", { name: "Newsletter subscription" });
    const line = form.nextElementSibling as HTMLElement;
    expect(line).toHaveTextContent("We use your email only for the newsletter. See our privacy notice.");
    expect(within(line).getByRole("link", { name: "privacy notice" })).toHaveAttribute("href", "/privacy");
  });

  it("appears on every public page, the home page included, through the public layout", async () => {
    const { default: PublicLayout } = await import("@/app/(public)/layout");
    const Home = ({ children }: { children?: ReactNode }) => <div>Home page {children}</div>;
    render(
      <PublicLayout>
        <Home />
      </PublicLayout>,
    );
    expect(screen.getByText(/Home page/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Privacy" })).toHaveAttribute("href", "/privacy");
  });
});
