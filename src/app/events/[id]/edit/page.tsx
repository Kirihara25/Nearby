import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { EditEventScreen } from "@/features/events/edit-event-screen";

export const metadata: Metadata = { title: "编辑事件" };

export default async function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <main id="main-content" className="page-shell"><PageHeader title="编辑事件"/><div className="content-shell py-6"><EditEventScreen eventId={id}/></div></main>;
}
