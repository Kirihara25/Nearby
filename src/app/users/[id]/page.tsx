import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { ProfilePage } from "@/features/profiles/profile-page";

export const metadata: Metadata = { title: "用户主页" };
export default async function UserPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <main id="main-content" className="page-shell"><PageHeader title="用户主页"/><div className="content-shell py-6"><ProfilePage userId={id}/></div></main>;
}
