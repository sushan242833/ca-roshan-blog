import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useForm, useWatch } from "react-hook-form";
import { describe, expect, it } from "vitest";
import RequiresLoginField from "../requires-login-field";

// The field inside a real react-hook-form form, wired the way the post
// editor wires it.
function Harness({ initial = false }: { initial?: boolean }) {
  const { register, control } = useForm<{ requiresLogin: boolean }>({
    defaultValues: { requiresLogin: initial },
  });
  const checked = useWatch({ control, name: "requiresLogin" });
  return (
    <RequiresLoginField
      registration={register("requiresLogin")}
      checked={checked === true}
      checkboxClass=""
      helpTextClass=""
    />
  );
}

const PUBLIC_NOTE = /title, excerpt and featured image stay public/;

describe("RequiresLoginField", () => {
  it("shows no note while the box is clear", () => {
    render(<Harness />);
    expect(screen.getByRole("checkbox", { name: /Requires login/ })).not.toBeChecked();
    expect(screen.queryByText(PUBLIC_NOTE)).not.toBeInTheDocument();
  });

  it("says what stays public once the box is ticked, and hides it again when cleared", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const box = screen.getByRole("checkbox", { name: /Requires login/ });

    await user.click(box);
    expect(screen.getByRole("note")).toHaveTextContent(PUBLIC_NOTE);

    await user.click(box);
    expect(screen.queryByText(PUBLIC_NOTE)).not.toBeInTheDocument();
  });

  it("shows the note for a post that is already locked", () => {
    render(<Harness initial />);
    expect(screen.getByText(PUBLIC_NOTE)).toBeInTheDocument();
  });
});
