import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import AdBsDateField from "@/components/admin/notices/ad-bs-date-field";

function Harness({
  initial = "",
  min,
  max,
  onChange,
}: {
  initial?: string;
  min?: string;
  max?: string;
  onChange?: (value: string) => void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <AdBsDateField
        label="Released on"
        value={value}
        min={min}
        max={max}
        clearable
        onChange={(next) => {
          setValue(next);
          onChange?.(next);
        }}
      />
      <output data-testid="stored">{value}</output>
    </>
  );
}

describe("AdBsDateField", () => {
  it("shows the AD date as text with the BS date below", () => {
    render(<Harness initial="2026-12-12" />);
    expect(screen.getByText("12 Dec 2026")).toBeInTheDocument();
    expect(screen.getByTestId("date-equivalent")).toHaveTextContent("26 Mangsir 2083 BS");
    expect(screen.queryByText(/12\/12\/2026/)).not.toBeInTheDocument();
  });

  it("stores the AD value picked in the native input", () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    fireEvent.change(screen.getByLabelText("Released on"), {
      target: { value: "2026-07-17" },
    });
    expect(onChange).toHaveBeenCalledWith("2026-07-17");
    expect(screen.getByTestId("date-equivalent")).toHaveTextContent("01 Shrawan 2083 BS");
  });

  it("toggles to BS and back, keeping the value", async () => {
    const user = userEvent.setup();
    render(<Harness initial="2026-12-12" />);

    await user.click(screen.getByRole("button", { name: "BS" }));
    expect(screen.getByRole("button", { name: "BS" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText("Released on BS year")).toHaveValue("2083");
    expect(screen.getByLabelText("Released on BS month")).toHaveValue("8");
    expect(screen.getByLabelText("Released on BS day")).toHaveValue("26");
    expect(screen.getByTestId("date-equivalent")).toHaveTextContent("12 Dec 2026 AD");

    await user.click(screen.getByRole("button", { name: "AD" }));
    expect(screen.getByText("12 Dec 2026")).toBeInTheDocument();
    expect(screen.getByTestId("stored")).toHaveTextContent("2026-12-12");
  });

  it("turns a BS selection into the matching AD value", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);

    await user.click(screen.getByRole("button", { name: "BS" }));
    await user.selectOptions(screen.getByLabelText("Released on BS year"), "2084");
    await user.selectOptions(screen.getByLabelText("Released on BS month"), "Baisakh");
    expect(onChange).not.toHaveBeenCalled();
    await user.selectOptions(screen.getByLabelText("Released on BS day"), "01");

    expect(onChange).toHaveBeenLastCalledWith("2027-04-14");
    expect(screen.getByTestId("stored")).toHaveTextContent("2027-04-14");
  });

  it("offers only the days the BS month has", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "BS" }));
    await user.selectOptions(screen.getByLabelText("Released on BS year"), "2083");
    await user.selectOptions(screen.getByLabelText("Released on BS month"), "Mangsir");
    const days = screen.getByLabelText("Released on BS day").querySelectorAll("option[value]:not([value=''])");
    expect(days).toHaveLength(29);
  });

  it("disables BS days outside min/max", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness min="2026-12-12" max="2026-12-14" onChange={onChange} />);
    await user.click(screen.getByRole("button", { name: "BS" }));
    await user.selectOptions(screen.getByLabelText("Released on BS year"), "2083");
    await user.selectOptions(screen.getByLabelText("Released on BS month"), "Mangsir");

    const daySelect = screen.getByLabelText("Released on BS day");
    const option = (day: string) =>
      daySelect.querySelector(`option[value="${day}"]`) as HTMLOptionElement;
    expect(option("25").disabled).toBe(true);
    expect(option("26").disabled).toBe(false);
    expect(option("28").disabled).toBe(false);
    expect(option("29").disabled).toBe(true);
  });

  it("refuses an AD value outside min/max", () => {
    const onChange = vi.fn();
    render(<Harness min="2026-12-15" onChange={onChange} />);
    const input = screen.getByLabelText("Released on");
    expect(input).toHaveAttribute("min", "2026-12-15");

    fireEvent.change(input, { target: { value: "2026-12-14" } });
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText("Choose 15 Dec 2026 or later.")).toBeInTheDocument();

    fireEvent.change(input, { target: { value: "2026-12-15" } });
    expect(onChange).toHaveBeenCalledWith("2026-12-15");
  });

  it("clears the value", async () => {
    const user = userEvent.setup();
    render(<Harness initial="2026-12-12" />);
    await user.click(screen.getByRole("button", { name: "Clear Released on" }));
    expect(screen.getByTestId("stored")).toHaveTextContent("");
    expect(screen.getByText("Select date")).toBeInTheDocument();
  });
});
