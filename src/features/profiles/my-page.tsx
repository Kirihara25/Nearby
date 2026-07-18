"use client";

import Link from "next/link";
import { CalendarIcon, HeartIcon, UserIcon } from "@/components/ui/icons";
import { EmptyState } from "@/components/ui/feedback";
import { useSession } from "@/features/auth/session-context";

type MyTab = "events" | "likes" | "following";
const tabs: Array<{ value: MyTab; label: string; icon: typeof CalendarIcon }> = [
  { value: "events", label: "我的事件", icon: CalendarIcon },
  { value: "likes", label: "我的点赞", icon: HeartIcon },
  { value: "following", label: "我的关注", icon: UserIcon },
];

const messages: Record<MyTab, { title: string; message: string }> = {
  events: { title: "事件列表等待接口", message: "Stable API v1.1 尚未提供 GET /me/events。创建、编辑、结束和删除事件仍可从事件详情完成。" },
  likes: { title: "点赞列表等待接口", message: "Stable API v1.1 尚未提供 GET /me/likes，前端不会使用模拟数据代替。" },
  following: { title: "关注列表等待接口", message: "Stable API v1.1 尚未提供 GET /me/following，前端不会直接访问数据库。" },
};

export function MyPage({ tab }: { tab: MyTab }) {
  const { user, ready } = useSession();
  if (!ready) return <div className="skeleton h-80 rounded-3xl"/>;
  if (!user) return <section className="rounded-3xl border border-[var(--border)] bg-white p-7 text-center"><h1 className="text-2xl font-black">登录后查看我的页面</h1><Link href="/login" className="mt-5 inline-flex min-h-12 items-center rounded-2xl bg-[var(--primary)] px-5 font-bold text-white">去登录</Link></section>;
  return <div className="pb-16">
    <section className="rounded-[32px] border border-[var(--border)] bg-white p-6 shadow-[var(--shadow-sm)]"><p className="text-sm font-bold text-[var(--primary)]">我的 Nearby</p><h1 className="mt-1 text-3xl font-black">{user.profile.displayName}</h1><p className="text-[var(--muted-foreground)]">@{user.profile.username}</p></section>
    <section className="mt-6 rounded-[28px] border border-[var(--border)] bg-white p-4 shadow-[var(--shadow-sm)] sm:p-6">
      <nav aria-label="我的内容" className="grid grid-cols-3 gap-1 rounded-2xl bg-slate-100 p-1">{tabs.map(({ value, label, icon: Icon }) => <Link key={value} href={`/me?tab=${value}`} aria-current={tab === value ? "page" : undefined} className={`flex min-h-12 items-center justify-center gap-2 rounded-xl px-2 text-center text-sm font-bold ${tab === value ? "bg-white shadow-sm" : "text-slate-600"}`}><Icon size={18}/><span>{label}</span></Link>)}</nav>
      <div className="py-8"><EmptyState {...messages[tab]}/>{tab === "events" ? <Link href="/events/create" className="mx-auto mt-4 flex min-h-12 w-fit items-center rounded-2xl bg-[var(--primary)] px-5 font-bold text-white">创建新事件</Link> : null}</div>
    </section>
  </div>;
}
