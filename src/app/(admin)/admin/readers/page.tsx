"use client";

import { useState } from "react";
import { notFound } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Activity, Info, UserPlus, Users } from "lucide-react";
import { FEATURES } from "@/config/features";
import { useAuth } from "@/components/providers/auth-provider";
import { queryKeys } from "@/lib/query-keys";
import ReadersTab from "@/components/admin/readers/readers-tab";
import PostsTab from "@/components/admin/readers/posts-tab";
import type { AdminReaderStats } from "@/types/reader-admin";

type Tab = "readers" | "posts";

const TABS: Array<{ key: Tab; label: string }> = [
  { key: "readers", label: "Readers" },
  { key: "posts", label: "By post" },
];

function buildStatCards(stats: AdminReaderStats) {
  return [
    {
      label: "Total readers",
      value: stats.total,
      icon: Users,
      iconClass: "bg-gray-100 text-brand-navy",
    },
    {
      label: "New in the last 30 days",
      value: stats.newLast30Days,
      icon: UserPlus,
      iconClass: "bg-brand-teal/10 text-brand-teal",
    },
    {
      label: "Active in the last 30 days",
      value: stats.activeLast30Days,
      icon: Activity,
      iconClass: "bg-amber-100 text-amber-700",
    },
  ];
}

// Who signed in with Google and which locked posts they read. Modelled on the
// subscribers page. Exists only while the reader-login flag is on.
export default function AdminReadersPage() {
  if (!FEATURES.readerLogin) notFound();
  return <ReadersPage />;
}

function ReadersPage() {
  const { authedFetch } = useAuth();
  const [tab, setTab] = useState<Tab>("readers");

  // Non-critical, as on the subscribers page: the page works without them.
  const statsQuery = useQuery({
    queryKey: queryKeys.readerStats,
    queryFn: () => authedFetch<AdminReaderStats>("/v1/admin/readers/stats"),
  });
  const stats = statsQuery.data ?? null;

  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <h1 className="font-serif text-3xl font-bold text-brand-navy">Readers</h1>
      <p className="mt-1 text-sm text-gray-500">
        People who signed in with Google, and the locked posts they read.
      </p>

      <div
        role="note"
        className="mt-4 flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800"
      >
        <Info size={16} className="mt-0.5 shrink-0" />
        <p>
          Signing in is not agreement to receive marketing email. Email only
          readers marked as newsletter subscribers.
        </p>
      </div>

      {stats && (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {buildStatCards(stats).map((card) => (
            <div key={card.label} className="rounded-lg border border-gray-200 bg-white p-5">
              <span
                className={`inline-flex h-10 w-10 items-center justify-center rounded-md ${card.iconClass}`}
              >
                <card.icon size={20} />
              </span>
              <p className="mt-4 text-sm text-gray-500">{card.label}</p>
              <p className="mt-1 font-serif text-3xl font-bold text-brand-navy">
                {card.value.toLocaleString("en-US")}
              </p>
            </div>
          ))}
        </div>
      )}

      <div role="tablist" className="mt-6 flex overflow-x-auto border-b border-gray-200">
        {TABS.map((item) => {
          const active = item.key === tab;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.key)}
              className={`-mb-px whitespace-nowrap border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
                active
                  ? "border-brand-teal text-brand-teal"
                  : "border-transparent text-gray-500 hover:text-brand-teal"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {tab === "readers" ? <ReadersTab /> : <PostsTab />}
    </div>
  );
}
