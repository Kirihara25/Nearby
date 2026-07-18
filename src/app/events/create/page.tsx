import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { CreateEventForm } from "@/features/events/create-event-form";

export const metadata: Metadata = { title: "创建事件" };
export default function CreateEventPage() { return <main id="main-content" className="page-shell"><PageHeader title="创建事件"/><div className="content-shell py-6"><div className="mb-6"><p className="text-sm font-bold text-[var(--primary)]">分享城市现场</p><h2 className="mt-1 text-3xl font-black">现在，附近有什么？</h2></div><CreateEventForm/></div></main>; }
