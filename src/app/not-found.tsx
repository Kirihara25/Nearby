import Link from "next/link";
import { EmptyState } from "@/components/ui/feedback";

export default function NotFound() { return <main className="page-shell grid min-h-dvh place-items-center px-4"><EmptyState title="这里没有事件" message="页面可能已移动，回到地图继续探索吧。" action={<Link href="/" className="mt-2 inline-flex min-h-12 items-center rounded-2xl bg-[var(--primary)] px-5 font-bold text-white">返回地图</Link>}/></main>; }
