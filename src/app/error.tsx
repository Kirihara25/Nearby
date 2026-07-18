"use client";

import { ErrorState } from "@/components/ui/feedback";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="page-shell grid min-h-dvh place-items-center px-4"><ErrorState title="页面遇到问题" message="内容暂时无法显示，请重新尝试。" onRetry={reset}/></main>;
}
