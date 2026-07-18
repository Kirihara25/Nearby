"use client";

import Link from "next/link";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { BellIcon, BookmarkIcon, CalendarIcon, CloseIcon, HeartIcon, LogOutIcon, SettingsIcon, UserIcon } from "@/components/ui/icons";
import { logout } from "@/features/auth/auth-api";
import { useSession } from "@/features/auth/session-context";

const accountLinks = [
  { label: "我的事件", icon: CalendarIcon, href: "/me?tab=events" },
  { label: "我的点赞", icon: HeartIcon, href: "/me?tab=likes" },
  { label: "我的关注", icon: UserIcon, href: "/me?tab=following" },
];
const unavailable = [
  { label: "我的收藏", icon: BookmarkIcon },
  { label: "通知", icon: BellIcon }, { label: "设置", icon: SettingsIcon },
];

export function UserDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, setUser } = useSession();
  const closeRef = useRef<HTMLButtonElement>(null);
  const signOut = useMutation({ mutationFn: logout, onSettled: () => { setUser(null); onClose(); } });
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKeyDown);
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener("keydown", onKeyDown); };
  }, [open, onClose]);
  return (
    <div className={`fixed inset-0 z-40 transition ${open ? "pointer-events-auto" : "pointer-events-none"}`} aria-hidden={!open}>
      <button aria-label="关闭用户菜单" onClick={onClose} className={`absolute inset-0 bg-slate-950/45 transition-opacity ${open ? "opacity-100" : "opacity-0"}`}/>
      <aside role="dialog" aria-modal="true" aria-label="用户菜单" className={`safe-top safe-bottom absolute right-0 top-0 flex h-full w-[86%] max-w-[380px] flex-col bg-white p-5 shadow-[var(--shadow-lg)] transition-transform duration-300 ${open ? "translate-x-0" : "translate-x-full"}`}>
        <div className="flex items-center justify-between"><p className="text-sm font-black tracking-[.2em] text-[var(--primary)]">NEARBY</p><button ref={closeRef} onClick={onClose} aria-label="关闭" className="grid h-12 w-12 place-items-center rounded-2xl hover:bg-slate-100"><CloseIcon/></button></div>
        {user ? (
          <Link href={`/users/${user.id}`} onClick={onClose} className="mt-5 flex items-center gap-4 rounded-3xl bg-orange-50 p-4 hover:bg-orange-100">
            <div className="grid h-14 w-14 place-items-center rounded-full bg-[var(--primary)] text-xl font-black text-white">{user.profile.displayName.slice(0, 1).toUpperCase()}</div>
            <div className="min-w-0"><p className="truncate text-lg font-black">{user.profile.displayName}</p><p className="truncate text-sm text-[var(--muted-foreground)]">@{user.profile.username}</p></div>
          </Link>
        ) : <div className="mt-5 rounded-3xl bg-orange-50 p-5"><p className="font-black">登录后解锁互动</p><p className="mt-1 text-sm text-[var(--muted-foreground)]">点赞、评论并创建你的城市事件。</p><Link href="/login" onClick={onClose} className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-[var(--primary)] px-4 font-bold text-white">登录 / 注册</Link></div>}
        <nav className="mt-5 space-y-1" aria-label="用户功能">
          {user ? accountLinks.map(({ label, icon: Icon, href }) => <Link key={label} href={href} onClick={onClose} className="flex min-h-12 items-center gap-3 rounded-2xl px-3 font-semibold hover:bg-orange-50"><Icon size={20}/><span>{label}</span></Link>) : null}
          {unavailable.map(({ label, icon: Icon }) => <button key={label} disabled title="等待后端 API" className="flex min-h-12 w-full items-center gap-3 rounded-2xl px-3 text-left font-semibold opacity-50"><Icon size={20}/><span>{label}</span><span className="ml-auto text-xs font-normal">待开放</span></button>)}
        </nav>
        {user ? <button onClick={() => signOut.mutate()} disabled={signOut.isPending} className="mt-auto flex min-h-12 items-center gap-3 rounded-2xl px-3 font-bold text-[var(--danger)] hover:bg-red-50"><LogOutIcon size={20}/>{signOut.isPending ? "正在退出…" : "退出登录"}</button> : null}
      </aside>
    </div>
  );
}
