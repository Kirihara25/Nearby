"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorState, LoadingState, EmptyState } from "@/components/ui/feedback";
import { CalendarIcon, CommentIcon, EditIcon, HeartIcon, MapPinIcon, StopIcon, TrashIcon, UserIcon } from "@/components/ui/icons";
import { useSession } from "@/features/auth/session-context";
import { createComment, deleteEvent, endEvent, followUser, getComments, getEventDetail, likeEvent, unfollowUser, unlikeEvent } from "@/features/events/api";
import { CategoryIcon, categoryMeta, formatEventTime, statusLabel } from "@/features/events/event-meta";
import { errorMessage } from "@/lib/api-client";
import type { CommentListItemDto, EventDetailDto } from "@/types/api-contract";

export function EventDetail({ eventId }: { eventId: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useSession();
  const [comment, setComment] = useState("");
  const [commentError, setCommentError] = useState("");
  const detailQuery = useQuery({ queryKey: ["event", eventId], queryFn: ({ signal }) => getEventDetail(eventId, signal) });
  const commentsQuery = useInfiniteQuery({
    queryKey: ["comments", eventId],
    queryFn: ({ pageParam, signal }) => getComments(eventId, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor || undefined,
  });
  const liked = detailQuery.data?.viewerLiked ?? false;

  const likeMutation = useMutation({
    mutationFn: async () => { if (liked) await unlikeEvent(eventId); else await likeEvent(eventId); },
    onMutate: () => {
      const previous = detailQuery.data;
      const nextLiked = !liked;
      if (previous) queryClient.setQueryData<EventDetailDto>(["event", eventId], { ...previous, viewerLiked: nextLiked, likeCount: Math.max(0, previous.likeCount + (nextLiked ? 1 : -1)) });
      return { previous };
    },
    onError: (_error, _variables, context) => { if (context?.previous) queryClient.setQueryData(["event", eventId], context.previous); },
  });
  const followMutation = useMutation({
    mutationFn: async () => { if (detailQuery.data!.viewerIsFollowing) await unfollowUser(detailQuery.data!.creatorId); else await followUser(detailQuery.data!.creatorId); },
    onMutate: () => {
      const previous = detailQuery.data;
      if (previous) queryClient.setQueryData<EventDetailDto>(["event", eventId], { ...previous, viewerIsFollowing: !previous.viewerIsFollowing });
      return { previous };
    },
    onError: (_error, _variables, context) => { if (context?.previous) queryClient.setQueryData(["event", eventId], context.previous); },
  });
  const commentMutation = useMutation({
    mutationFn: () => createComment(eventId, comment.trim()),
    onSuccess: () => { setComment(""); setCommentError(""); void commentsQuery.refetch(); void detailQuery.refetch(); },
    onError: (error) => setCommentError(errorMessage(error)),
  });
  const endMutation = useMutation({
    mutationFn: () => endEvent(eventId),
    onSuccess: () => void detailQuery.refetch(),
  });
  const deleteMutation = useMutation({
    mutationFn: () => deleteEvent(eventId),
    onSuccess: () => router.replace("/"),
  });

  if (detailQuery.isLoading) return <LoadingState label="正在打开事件"/>;
  if (detailQuery.error || !detailQuery.data) return <ErrorState title="无法打开事件" message={errorMessage(detailQuery.error)} onRetry={() => void detailQuery.refetch()}/>;
  const event = detailQuery.data;
  const meta = categoryMeta[event.category];
  const active = event.effectiveStatus === "active";
  const isCreator = user?.id === event.creatorId;
  const comments = commentsQuery.data?.pages.flatMap((page) => page.data) ?? [];
  const cover = event.images[0];

  return <div className="grid gap-6 pb-16 lg:grid-cols-[minmax(0,1.3fr)_minmax(320px,.7fr)]">
    <article className="overflow-hidden rounded-[32px] border border-[var(--border)] bg-white shadow-[var(--shadow-sm)]">
      <div className="relative grid aspect-[16/9] place-items-center overflow-hidden" style={{ background: `linear-gradient(135deg, ${meta.soft}, white)` }}>
        {cover ? <Image src={cover.publicUrl} alt={cover.altText || event.title} fill priority sizes="(max-width: 1024px) 100vw, 65vw" className="object-cover"/> : <div className="grid h-24 w-24 place-items-center rounded-[30px] text-white shadow-xl" style={{ background: meta.color }}><CategoryIcon category={event.category} size={44}/></div>}
      </div>
      <div className="p-5 sm:p-8">
        <div className="flex flex-wrap items-center gap-2"><span className="rounded-full px-3 py-1 text-sm font-extrabold" style={{ background: meta.soft, color: meta.color }}>{meta.label}</span><span className={`rounded-full px-3 py-1 text-sm font-bold ${active ? "bg-green-50 text-green-800" : "bg-slate-100 text-slate-600"}`}>{statusLabel(event.effectiveStatus)}</span></div>
        <h1 className="mt-4 text-3xl font-black leading-tight sm:text-4xl">{event.title}</h1>
        <div className="mt-5 grid gap-3 text-sm text-[var(--muted-foreground)] sm:grid-cols-2">
          <p className="flex items-start gap-2"><CalendarIcon className="mt-0.5 shrink-0" size={18}/><span><strong className="block text-[var(--foreground)]">开始时间</strong>{formatEventTime(event.startAt)}</span></p>
          <p className="flex items-start gap-2"><MapPinIcon className="mt-0.5 shrink-0" size={18}/><span><strong className="block text-[var(--foreground)]">事件地点</strong>{event.addressLabel || `${event.location.longitude.toFixed(4)}, ${event.location.latitude.toFixed(4)}`}</span></p>
        </div>
        <div className="my-7 h-px bg-[var(--border)]"/>
        <h2 className="text-lg font-black">关于这个事件</h2><p className="mt-3 whitespace-pre-wrap text-[var(--foreground)]">{event.description}</p>
      </div>
    </article>

    <aside className="space-y-5">
      <section className="rounded-[28px] border border-[var(--border)] bg-white p-5 shadow-[var(--shadow-sm)]">
        <p className="text-xs font-bold uppercase tracking-widest text-[var(--muted-foreground)]">发布者</p>
        <div className="mt-3 flex items-center gap-3"><div className="grid h-12 w-12 place-items-center rounded-full bg-blue-50 font-black text-[var(--accent)]">{event.creator.username.slice(0, 1).toUpperCase() || <UserIcon/>}</div><div className="min-w-0 flex-1"><Link href={`/users/${event.creatorId}`} className="block truncate font-black hover:underline">@{event.creator.username}</Link><p className="text-xs text-[var(--muted-foreground)]">事件发布者</p></div>{!isCreator && user ? <Button variant="secondary" loading={followMutation.isPending} onClick={() => followMutation.mutate()}>{event.viewerIsFollowing ? "已关注" : "关注"}</Button> : isCreator ? <span className="text-sm font-bold text-[var(--primary)]">这是你</span> : <Link href="/login" className="inline-flex min-h-11 items-center rounded-xl bg-blue-50 px-3 text-sm font-bold text-[var(--accent)]">登录关注</Link>}</div>
        {followMutation.error ? <p role="alert" className="mt-3 text-sm text-[var(--danger)]">{errorMessage(followMutation.error)}</p> : null}
        {user ? <button disabled={!active || likeMutation.isPending} onClick={() => likeMutation.mutate()} className={`mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl font-black transition-colors disabled:opacity-45 ${liked ? "bg-red-50 text-red-700" : "bg-[var(--foreground)] text-white"}`}><HeartIcon size={20} fill={liked ? "currentColor" : "none"}/>{liked ? "已点赞" : "点赞"} · {event.likeCount}</button> : <Link href="/login" className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--foreground)] font-black text-white"><HeartIcon size={20}/>登录后点赞 · {event.likeCount}</Link>}
        {likeMutation.error ? <p role="alert" className="mt-2 text-sm text-[var(--danger)]">{errorMessage(likeMutation.error)}</p> : null}
      </section>

      {isCreator ? <section className="rounded-[28px] border border-[var(--border)] bg-white p-5 shadow-[var(--shadow-sm)]"><h2 className="font-black">事件管理</h2><div className="mt-4 grid gap-2"><Link href={`/events/${event.id}/edit`} className={`flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-[var(--accent-soft)] font-bold text-[var(--accent)] ${active ? "" : "pointer-events-none opacity-45"}`} aria-disabled={!active}><EditIcon size={18}/>编辑事件</Link><Button variant="ghost" disabled={!active} loading={endMutation.isPending} onClick={() => { if (window.confirm("结束后事件将不再出现在地图上，确定继续吗？")) endMutation.mutate(); }}><StopIcon size={18}/>结束事件</Button><Button variant="danger" loading={deleteMutation.isPending} onClick={() => { if (window.confirm("删除后事件将无法访问，确定删除吗？")) deleteMutation.mutate(); }}><TrashIcon size={18}/>删除事件</Button></div>{endMutation.error || deleteMutation.error ? <p role="alert" className="mt-3 text-sm text-[var(--danger)]">{errorMessage(endMutation.error || deleteMutation.error)}</p> : null}</section> : null}

      <section className="rounded-[28px] border border-[var(--border)] bg-white p-5 shadow-[var(--shadow-sm)]">
        <h2 className="flex items-center gap-2 text-lg font-black"><CommentIcon size={20}/> 评论 <span className="text-sm font-normal text-[var(--muted-foreground)]">{event.commentCount}</span></h2>
        {active ? user ? <form className="mt-4" onSubmit={(e) => { e.preventDefault(); if (!comment.trim()) { setCommentError("请输入评论内容"); return; } commentMutation.mutate(); }}><label htmlFor="comment" className="sr-only">发表评论</label><textarea id="comment" value={comment} maxLength={500} onChange={(e) => setComment(e.target.value)} className="field min-h-24 resize-y" placeholder="友善地聊聊这个事件…"/><div className="mt-2 flex items-center justify-between"><span className="text-xs text-[var(--muted-foreground)]">{comment.length}/500</span><Button type="submit" loading={commentMutation.isPending} className="min-h-11 px-4">发布评论</Button></div>{commentError ? <p role="alert" className="mt-2 text-sm text-[var(--danger)]">{commentError}</p> : null}</form> : <Link href="/login" className="mt-4 flex min-h-12 items-center justify-center rounded-2xl bg-orange-50 font-bold text-[var(--primary)]">登录后发表评论</Link> : <p className="mt-4 rounded-2xl bg-slate-50 p-3 text-sm text-slate-600">事件已结束，只能查看历史评论。</p>}
        <div className="mt-5 space-y-4">
          {commentsQuery.isLoading ? <LoadingState label="正在加载评论"/> : commentsQuery.error ? <ErrorState message={errorMessage(commentsQuery.error)} onRetry={() => void commentsQuery.refetch()}/> : comments.length === 0 ? <EmptyState title="还没有评论" message="成为第一个聊聊这个事件的人。"/> : comments.map((item) => <CommentItem key={item.id} item={item} currentUserId={user?.id}/>)}
        </div>
        {commentsQuery.hasNextPage ? <Button variant="ghost" loading={commentsQuery.isFetchingNextPage} onClick={() => void commentsQuery.fetchNextPage()} className="mt-4 w-full">加载更多评论</Button> : null}
      </section>
    </aside>
  </div>;
}

function CommentItem({ item, currentUserId }: { item: CommentListItemDto; currentUserId?: string }) {
  const isAuthor = Boolean(currentUserId && item.user?.id === currentUserId);
  return <article className="border-t border-[var(--border)] pt-4">
    <div className="flex items-start justify-between gap-3">
      <div><p className="font-bold">{item.user?.displayName ?? "已停用用户"}</p><time className="text-xs text-[var(--muted-foreground)]">{formatEventTime(item.createdAt)}</time></div>
      {isAuthor ? <button type="button" disabled title="等待后端提供评论删除 API" className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-xs font-bold text-[var(--danger)] opacity-55"><TrashIcon size={16}/>删除（待接口）</button> : null}
    </div>
    <p className="mt-2 whitespace-pre-wrap text-sm">{item.content}</p>
  </article>;
}
