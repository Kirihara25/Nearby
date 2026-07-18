import { AlertIcon, LoaderIcon } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";

export function LoadingState({ label = "正在加载" }: { label?: string }) {
  return <div className="flex min-h-48 flex-col items-center justify-center gap-3 text-[var(--muted-foreground)]"><LoaderIcon size={28}/><p>{label}</p></div>;
}

export function ErrorState({ title = "加载失败", message, onRetry }: { title?: string; message: string; onRetry?: () => void }) {
  return <div role="alert" className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-3xl border border-red-100 bg-red-50 p-6 text-center"><AlertIcon className="text-[var(--danger)]"/><h2 className="font-extrabold">{title}</h2><p className="text-sm text-slate-600">{message}</p>{onRetry ? <Button variant="secondary" onClick={onRetry}>重新尝试</Button> : null}</div>;
}

export function EmptyState({ title, message, action }: { title: string; message: string; action?: React.ReactNode }) {
  return <div className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-3xl border border-dashed border-[var(--border)] bg-white/70 p-7 text-center"><div className="h-3 w-3 rounded-full bg-[var(--primary)]"/><h2 className="font-extrabold">{title}</h2><p className="text-sm text-[var(--muted-foreground)]">{message}</p>{action}</div>;
}
