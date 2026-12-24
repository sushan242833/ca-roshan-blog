import { LockKeyhole } from "lucide-react";

// Marks a post that requires login, on public cards and in the admin posts
// table. Decorative icon plus text, so it reads the same to screen readers.
export default function LockLabel({ className }: { className?: string }) {
  return (
    <span
      className={`inline-flex w-fit items-center gap-1 rounded-full border border-[#c9d3df] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#3f4945]${className ? ` ${className}` : ""}`}
    >
      <LockKeyhole aria-hidden="true" size={11} />
      Login required
    </span>
  );
}
