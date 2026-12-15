import { notFound } from "next/navigation";
import { FEATURES } from "@/config/features";
import NoticeEditor from "@/components/admin/notices/notice-editor";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function EditNoticePage({ params }: PageProps) {
  if (!FEATURES.notices) notFound();
  const { id } = await params;
  return <NoticeEditor noticeId={id} />;
}
