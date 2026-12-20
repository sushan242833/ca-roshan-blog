import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import NoticeAuthorityFilter from "../notice-authority-filter";
import { IRD, NRB } from "./fixtures";

describe("NoticeAuthorityFilter", () => {
  it("links All and each authority, marking the selected one", () => {
    render(<NoticeAuthorityFilter authorities={[IRD, NRB]} active="nrb" />);

    const all = screen.getByRole("link", { name: "All" });
    const ird = screen.getByRole("link", { name: "IRD" });
    const nrb = screen.getByRole("link", { name: "NRB" });

    expect(all).toHaveAttribute("href", "/notices");
    expect(ird).toHaveAttribute("href", "/notices?authority=ird");
    expect(ird).toHaveAttribute("title", "Inland Revenue Department");
    expect(nrb).toHaveAttribute("aria-current", "page");
    expect(all).not.toHaveAttribute("aria-current");
  });

  it("marks All when unfiltered", () => {
    render(<NoticeAuthorityFilter authorities={[IRD]} active="" />);
    expect(screen.getByRole("link", { name: "All" })).toHaveAttribute("aria-current", "page");
  });

  it("renders nothing without authorities", () => {
    const { container } = render(<NoticeAuthorityFilter authorities={[]} active="" />);
    expect(container).toBeEmptyDOMElement();
  });
});
