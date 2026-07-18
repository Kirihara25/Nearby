import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { MyPage } from "@/features/profiles/my-page";

export const metadata: Metadata = { title: "我的" };

export default async function MePage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const active = tab === "likes" || tab === "following" ? tab : "events";
  return <main id="main-content" className="page-shell"><PageHeader title="我的"/><div className="content-shell py-6"><MyPage tab={active}/></div></main>;
}
