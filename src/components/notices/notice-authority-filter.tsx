import Link from "next/link";
import { noticesFilterPath } from "@/lib/notices";
import type { NoticeAuthority } from "@/types/notice";

const PILL =
  "inline-flex items-center rounded-full border px-4 py-1.5 text-sm font-medium transition-colors";
const ACTIVE = "border-brand-teal bg-brand-teal text-white";
const IDLE =
  "border-gray-200 bg-white text-brand-navy hover:border-brand-teal hover:text-brand-teal";

/**
 * "All / IRD / ICAN / NRB ..." above the notice list. Plain links to
 * /notices?authority=<slug>, so a filtered list can be bookmarked or shared and
 * works without JavaScript; choosing one always starts again at page 1.
 */
export default function NoticeAuthorityFilter({
  authorities,
  active,
}: {
  authorities: NoticeAuthority[];
  /** The selected authority's slug; "" = all. */
  active: string;
}) {
  if (authorities.length === 0) return null;

  const options = [
    { slug: "", label: "All", title: "Notices from every authority" },
    ...authorities.map((authority) => ({
      slug: authority.slug,
      label: authority.shortName || authority.name,
      title: authority.name,
    })),
  ];

  return (
    <nav aria-label="Filter notices by authority" className="mb-10">
      <ul className="flex flex-wrap gap-2">
        {options.map((option) => {
          const selected = option.slug === active;
          return (
            <li key={option.slug || "all"}>
              <Link
                href={noticesFilterPath(option.slug)}
                scroll={false}
                title={option.title}
                aria-current={selected ? "page" : undefined}
                className={`${PILL} ${selected ? ACTIVE : IDLE}`}
              >
                {option.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
