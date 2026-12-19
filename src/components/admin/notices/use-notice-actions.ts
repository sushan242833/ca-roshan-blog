"use client";

import { useCallback, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/components/providers/auth-provider";
import { NOTICE_API } from "@/lib/notices";
import { todayInKathmandu } from "@/lib/nepali-date";
import { queryKeys } from "@/lib/query-keys";
import { revalidatePublicContent } from "@/lib/revalidate";
import type { AdminNoticeDetail, AdminNoticeSummary } from "@/types/notice";

// The notice mutations shared by the list and the editor. Every one refreshes
// the admin caches and purges the public pages that show notices.
export function useNoticeActions() {
  const { authedFetch, getAccessToken } = useAuth();
  const queryClient = useQueryClient();

  const refresh = useCallback(
    async (noticeId?: string) => {
      await revalidatePublicContent("notices", getAccessToken());
      void queryClient.invalidateQueries({ queryKey: queryKeys.noticesAll });
      void queryClient.invalidateQueries({ queryKey: queryKeys.noticeStats });
      // A notice holds onto its files; the Media Library's in-use flags move.
      void queryClient.invalidateQueries({ queryKey: queryKeys.media });
      if (noticeId) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.notice(noticeId) });
      }
    },
    [getAccessToken, queryClient],
  );

  return useMemo(
    () => ({
      refresh,

      async pin(id: string, pinUntil?: string | null) {
        const notice = await authedFetch<AdminNoticeDetail>(NOTICE_API.pin(id), {
          method: "POST",
          body: JSON.stringify(pinUntil ? { pinUntil } : {}),
        });
        await refresh(id);
        return notice;
      },

      async unpin(id: string) {
        const notice = await authedFetch<AdminNoticeDetail>(NOTICE_API.pin(id), {
          method: "DELETE",
        });
        await refresh(id);
        return notice;
      },

      async archive(id: string) {
        const notice = await authedFetch<AdminNoticeDetail>(NOTICE_API.detail(id), {
          method: "PATCH",
          body: JSON.stringify({ status: "ARCHIVED" }),
        });
        await refresh(id);
        return notice;
      },

      // Back to draft. A passed archive date would keep it archived, so that
      // is cleared too; a future one is left alone.
      async restore(notice: Pick<AdminNoticeSummary, "id" | "archiveAfter">) {
        const clearArchiveDate =
          notice.archiveAfter !== null && notice.archiveAfter <= todayInKathmandu();
        const updated = await authedFetch<AdminNoticeDetail>(NOTICE_API.detail(notice.id), {
          method: "PATCH",
          body: JSON.stringify({
            status: "DRAFT",
            ...(clearArchiveDate ? { archiveAfter: null } : {}),
          }),
        });
        await refresh(notice.id);
        return updated;
      },

      async remove(id: string) {
        await authedFetch<void>(NOTICE_API.detail(id), { method: "DELETE" });
        queryClient.removeQueries({ queryKey: queryKeys.notice(id) });
        await refresh();
      },
    }),
    [authedFetch, queryClient, refresh],
  );
}
