import { notFound } from "next/navigation";
import { FEATURES } from "@/config/features";
import NoticeEditor from "@/components/admin/notices/notice-editor";

export default function NewNoticePage() {
  if (!FEATURES.notices) notFound();
  return <NoticeEditor />;
}
