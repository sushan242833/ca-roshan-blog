import { notFound } from "next/navigation";
import { FEATURES } from "@/config/features";
import NoticesManager from "@/components/admin/notices/notices-manager";

export default function AdminNoticesPage() {
  if (!FEATURES.notices) notFound();
  return <NoticesManager />;
}
