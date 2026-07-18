import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { EventDetail } from "@/features/events/event-detail";

export const metadata: Metadata = { title: "事件详情" };
export default async function EventDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <main id="main-content" className="page-shell"><PageHeader title="事件详情"/><div className="content-shell py-6"><EventDetail eventId={id}/></div></main>;
}
