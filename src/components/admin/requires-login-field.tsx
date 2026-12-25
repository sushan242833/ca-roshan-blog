"use client";

import type { UseFormRegisterReturn } from "react-hook-form";

interface RequiresLoginFieldProps {
  /** register("requiresLogin") from the post editor's form. */
  registration: UseFormRegisterReturn;
  /** The box's current value, from useWatch. */
  checked: boolean;
  checkboxClass: string;
  helpTextClass: string;
}

// The post editor's "Requires login" box. Shown only while the reader-login
// flag is on (the editor decides). When ticked, a note says what stays public.
export default function RequiresLoginField({
  registration,
  checked,
  checkboxClass,
  helpTextClass,
}: RequiresLoginFieldProps) {
  return (
    <label className="mt-5 flex cursor-pointer items-start gap-3 border-t border-brand-muted/50 pt-5">
      <input type="checkbox" {...registration} className={`mt-0.5 ${checkboxClass}`} />
      <span className="text-[14px] text-[#121c2a]">
        <span className="font-medium">Requires login</span>
        <span className={`block ${helpTextClass}`}>
          Visitors see a preview (about 150 words, or the first chapter of a
          long guide) and continue with Google to read the rest. The PDF link
          is shown only after sign-in.
        </span>
        {checked && (
          <span
            role="note"
            className="mt-2 block rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-800"
          >
            The title, excerpt and featured image stay public: they appear in
            post lists, search results and link previews.
          </span>
        )}
      </span>
    </label>
  );
}
