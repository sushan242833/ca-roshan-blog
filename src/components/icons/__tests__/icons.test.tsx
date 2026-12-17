import type { ComponentType } from "react";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import * as icons from "@/components/icons";

// Pins the exact SVG markup of every exported icon, with default props and
// with every prop overridden, so a refactor cannot change the artwork.
type IconComponent = ComponentType<{ size?: number; className?: string; strokeWidth?: number }>;

const entries = Object.entries(icons as Record<string, IconComponent>).sort(([a], [b]) =>
  a.localeCompare(b),
);

describe("custom icons", () => {
  it("exports the same icon names", () => {
    expect(entries.map(([name]) => name)).toMatchSnapshot();
  });

  it.each(entries)("%s renders the same SVG", (_name, Icon) => {
    const defaults = render(<Icon />).container.innerHTML;
    const custom = render(<Icon size={32} className="h-8 w-8 text-red-500" strokeWidth={1.5} />)
      .container.innerHTML;
    expect({ defaults, custom }).toMatchSnapshot();
  });
});
