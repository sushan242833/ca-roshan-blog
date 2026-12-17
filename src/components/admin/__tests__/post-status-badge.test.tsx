import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import PostStatusBadge from "@/components/admin/post-status-badge";
import { NOTICE_STATUS_PILL } from "@/lib/notices";
import { POST_STATUS_LABEL } from "@/lib/post-status";

describe("PostStatusBadge", () => {
  it.each([
    ["PUBLISHED", "Published", "border-green-200 bg-green-50 text-green-700"],
    ["DRAFT", "Draft", "border-gray-200 bg-gray-100 text-gray-600"],
    ["ARCHIVED", "Archived", "border-slate-200 bg-slate-100 text-slate-600"],
  ] as const)("%s: label and the notices palette", (status, label, colours) => {
    render(<PostStatusBadge status={status} />);
    const badge = screen.getByText(label);
    expect(badge.className).toBe(
      `inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium ${colours}`,
    );
    expect(NOTICE_STATUS_PILL[status].className).toBe(colours);
  });

  it("keeps the labels the screens showed before", () => {
    expect(POST_STATUS_LABEL).toEqual({ PUBLISHED: "Published", DRAFT: "Draft", ARCHIVED: "Archived" });
  });

  it("appends layout classes", () => {
    render(<PostStatusBadge status="DRAFT" className="shrink-0" />);
    expect(screen.getByText("Draft").className.endsWith(" shrink-0")).toBe(true);
  });
});
