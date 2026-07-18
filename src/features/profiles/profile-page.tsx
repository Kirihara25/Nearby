"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/feedback";
import { CalendarIcon, HeartIcon, UserIcon } from "@/components/ui/icons";
import { useSession } from "@/features/auth/session-context";
import { followUser, unfollowUser } from "@/features/events/api";
import { compactId } from "@/features/events/event-meta";
import { errorMessage } from "@/lib/api-client";

export function ProfilePage({ userId }: { userId: string }) {
  const { user, ready } = useSession();
  const [tab, setTab] = useState<"events" | "likes">("events");
  const [following, setFollowing] = useState<boolean | null>(null);
  const isSelf = user?.id === userId;
  const profile = isSelf ? user.profile : null;
  const follow = useMutation({
    mutationFn: async () => { if (following) await unfollowUser(userId); else await followUser(userId); },
    onSuccess: () => setFollowing((value) => !value),
  });

  if (!ready) return <div className="skeleton h-80 rounded-3xl"/>;
  return <div className="pb-16">
    <section className="relative overflow-hidden rounded-[32px] border border-[var(--border)] bg-white p-6 shadow-[var(--shadow-sm)] sm:p-8">
      <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-r from-orange-100 via-amber-50 to-blue-100"/>
      <div className="relative mt-8 flex flex-col items-start gap-5 sm:flex-row sm:items-end">
        <div className="grid h-24 w-24 place-items-center rounded-[28px] border-[5px] border-white bg-[var(--primary)] text-3xl font-black text-white shadow-lg">{profile ? profile.displayName.slice(0, 1).toUpperCase() : <UserIcon size={38}/>}</div>
        <div className="min-w-0 flex-1"><p className="text-sm font-bold text-[var(--primary)]">NEARBY MEMBER</p><h1 className="mt-1 text-3xl font-black">{profile?.displayName ?? `用户 ${compactId(userId)}`}</h1><p className="mt-1 text-[var(--muted-foreground)]">{profile ? `@${profile.username}` : "公开资料等待 Profile API"}</p><p className="mt-3 max-w-2xl">{profile?.bio ?? (isSelf ? "还没有填写简介。" : "当前 API 无法读取这位用户的简介。")}</p></div>
        {!isSelf ? <Button variant="secondary" loading={follow.isPending} onClick={() => follow.mutate()}>{following ? "已关注" : "关注用户"}</Button> : null}
      </div>
      {follow.error ? <p role="alert" className="relative mt-4 text-sm text-[var(--danger)]">{errorMessage(follow.error)}</p> : null}
    </section>

    {!profile && !isSelf ? <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><strong>接口能力受限：</strong>Stable API v1.1 没有用户详情接口，因此无法显示真实头像、用户名和简介。</div> : null}

    <section className="mt-6 rounded-[28px] border border-[var(--border)] bg-white p-4 shadow-[var(--shadow-sm)] sm:p-6">
      <div role="tablist" aria-label="用户事件" className="flex rounded-2xl bg-slate-100 p-1">
        <button role="tab" aria-selected={tab === "events"} onClick={() => setTab("events")} className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl font-bold ${tab === "events" ? "bg-white shadow-sm" : "text-slate-500"}`}><CalendarIcon size={18}/>事件</button>
        <button role="tab" aria-selected={tab === "likes"} onClick={() => setTab("likes")} className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl font-bold ${tab === "likes" ? "bg-white shadow-sm" : "text-slate-500"}`}><HeartIcon size={18}/>点赞</button>
      </div>
      <div role="tabpanel" className="py-8"><EmptyState title={tab === "events" ? "事件列表暂不可用" : "点赞列表暂不可用"} message={tab === "events" ? "后端尚未提供按用户查询事件的 Stable API。" : "后端尚未提供用户点赞事件列表的 Stable API。"}/></div>
    </section>
  </div>;
}
