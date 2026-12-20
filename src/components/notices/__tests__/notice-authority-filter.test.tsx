import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import NoticeAuthorityFilter, {
  NoticeFilterProvider,
  NoticeListRegion,
} from "../notice-authority-filter";
import { IRD, NRB } from "./fixtures";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

beforeEach(() => push.mockReset());

function renderWithProvider(active: string) {
  return render(
    <NoticeFilterProvider active={active}>
      <NoticeAuthorityFilter authorities={[IRD, NRB]} active={active} />
      <NoticeListRegion>
        <p>list</p>
      </NoticeListRegion>
    </NoticeFilterProvider>,
  );
}

describe("NoticeAuthorityFilter", () => {
  it("links All and each authority, marking the selected one", () => {
    render(<NoticeAuthorityFilter authorities={[IRD, NRB]} active="nrb" />);

    const all = screen.getByRole("link", { name: "All" });
    const ird = screen.getByRole("link", { name: "IRD" });
    const nrb = screen.getByRole("link", { name: "NRB" });

    expect(all).toHaveAttribute("href", "/resource-materials");
    expect(ird).toHaveAttribute("href", "/resource-materials?authority=ird");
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

  it("with the provider, a click navigates through the router without scrolling", () => {
    renderWithProvider("");
    fireEvent.click(screen.getByRole("link", { name: "IRD" }));
    expect(push).toHaveBeenCalledWith("/resource-materials?authority=ird", { scroll: false });
  });

  it("leaves modifier clicks and the selected chip to the browser", () => {
    renderWithProvider("nrb");
    fireEvent.click(screen.getByRole("link", { name: "IRD" }), { metaKey: true });
    fireEvent.click(screen.getByRole("link", { name: "NRB" }));
    expect(push).not.toHaveBeenCalled();
  });

  it("the list region is not busy when nothing is loading", () => {
    renderWithProvider("");
    expect(screen.getByText("list").parentElement).not.toHaveAttribute("aria-busy");
  });
});
