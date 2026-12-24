"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import {
  NAV_ITEMS,
  SITE_NAME,
  isNavGroup,
  type NavGroup,
  type NavLink,
} from "@/config/site.config";
import { MenuIcon, XIcon } from "@/components/icons";
import HeaderSearch from "@/components/layout/header-search";
import ReaderAccountLink from "@/components/reader/reader-account-link";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const MOBILE_NAV_ID = "mobile-navigation";

const DESKTOP_LINK = "text-[15px] transition-colors hover:text-brand-teal";
const DESKTOP_ACTIVE = "text-brand-teal border-b-2 border-brand-teal pb-0.5";

export default function Header() {
  const pathname = usePathname();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  // Mobile: which dropdown group (by label) is expanded inside the menu.
  const [openGroup, setOpenGroup] = useState<string | null>(null);

  const [lastPathname, setLastPathname] = useState(pathname);
  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    setIsMenuOpen(false);
  }

  function isActive(href: string): boolean {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  }

  function groupIsActive(group: NavGroup): boolean {
    return group.children.some((link) => isActive(link.href));
  }

  function mobileLink(link: NavLink, nested = false) {
    const active = isActive(link.href);
    return (
      <Link
        key={link.href}
        href={link.href}
        aria-current={active ? "page" : undefined}
        onClick={() => setIsMenuOpen(false)}
        className={[
          "flex items-center h-12 border-b border-gray-200 text-[15px] transition-colors",
          nested ? "pl-10 pr-6" : "px-6",
          active ? "text-brand-teal font-bold" : "text-brand-navy",
        ].join(" ")}
      >
        {link.label}
      </Link>
    );
  }

  return (
    <header className="sticky top-0 z-50 w-full border-b border-gray-200 bg-white">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-6 md:h-16">
        {/* Brand */}
        <Link href="/" className="font-serif text-xl font-bold text-brand-navy">
          {SITE_NAME}
        </Link>

        {/* Desktop nav */}
        <nav
          aria-label="Main navigation"
          className="hidden md:flex items-center gap-5 lg:gap-8 whitespace-nowrap"
        >
          {NAV_ITEMS.map((item) => {
            if (isNavGroup(item)) {
              const active = groupIsActive(item);
              return (
                <DropdownMenu key={item.label}>
                  <DropdownMenuTrigger
                    openOnHover
                    delay={75}
                    className={[
                      DESKTOP_LINK,
                      "group inline-flex items-center gap-1 outline-none focus-visible:text-brand-teal data-popup-open:text-brand-teal",
                      active ? DESKTOP_ACTIVE : "text-brand-navy",
                    ].join(" ")}
                  >
                    {item.label}
                    <ChevronDown
                      size={15}
                      aria-hidden="true"
                      className="transition-transform group-data-popup-open:rotate-180"
                    />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent sideOffset={10} className="w-44 p-1.5">
                    {item.children.map((link) => {
                      const linkActive = isActive(link.href);
                      return (
                        <DropdownMenuItem
                          key={link.href}
                          render={
                            <Link
                              href={link.href}
                              aria-current={linkActive ? "page" : undefined}
                            />
                          }
                          className={[
                            "cursor-pointer px-3 py-2 text-[15px]",
                            linkActive
                              ? "font-semibold text-brand-teal"
                              : "text-brand-navy",
                          ].join(" ")}
                        >
                          {link.label}
                        </DropdownMenuItem>
                      );
                    })}
                  </DropdownMenuContent>
                </DropdownMenu>
              );
            }

            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={[DESKTOP_LINK, active ? DESKTOP_ACTIVE : "text-brand-navy"].join(" ")}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right icons */}
        <div className="flex items-center gap-3">
          <HeaderSearch />
          <ReaderAccountLink />

          {/* Hamburger / Close — mobile only */}
          <button
            aria-label={isMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={isMenuOpen}
            aria-controls={MOBILE_NAV_ID}
            onClick={() => {
              if (!isMenuOpen) {
                // Open on the group holding the current page, so it stays visible.
                const current = NAV_ITEMS.find(
                  (item) => isNavGroup(item) && groupIsActive(item),
                );
                setOpenGroup(current?.label ?? null);
              }
              setIsMenuOpen((prev) => !prev);
            }}
            className="md:hidden text-brand-navy"
          >
            {isMenuOpen ? <XIcon size={24} /> : <MenuIcon size={24} />}
          </button>
        </div>
      </div>

      {/* Mobile dropdown */}
      {isMenuOpen && (
        <nav
          id={MOBILE_NAV_ID}
          aria-label="Mobile navigation"
          className="md:hidden w-full bg-white shadow-lg"
        >
          {NAV_ITEMS.map((item) =>
            isNavGroup(item) ? (
              <div key={item.label}>
                <button
                  type="button"
                  aria-expanded={openGroup === item.label}
                  aria-controls={`mobile-group-${item.label.toLowerCase()}`}
                  onClick={() =>
                    setOpenGroup((prev) => (prev === item.label ? null : item.label))
                  }
                  className={[
                    "flex w-full items-center justify-between h-12 px-6 border-b border-gray-200 text-[15px] transition-colors",
                    groupIsActive(item) ? "text-brand-teal font-bold" : "text-brand-navy",
                  ].join(" ")}
                >
                  {item.label}
                  <ChevronDown
                    size={18}
                    aria-hidden="true"
                    className={`transition-transform ${openGroup === item.label ? "rotate-180" : ""}`}
                  />
                </button>
                {openGroup === item.label && (
                  <div id={`mobile-group-${item.label.toLowerCase()}`} className="bg-gray-50">
                    {item.children.map((link) => mobileLink(link, true))}
                  </div>
                )}
              </div>
            ) : (
              mobileLink(item)
            ),
          )}
        </nav>
      )}
    </header>
  );
}
