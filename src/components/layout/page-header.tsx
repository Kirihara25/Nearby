import Link from "next/link";
import { ArrowLeftIcon, MapPinIcon } from "@/components/ui/icons";

export function PageHeader({ title, backHref = "/", action }: { title: string; backHref?: string; action?: React.ReactNode }) {
  return <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-white/95 backdrop-blur"><div className="content-shell flex min-h-16 items-center gap-3"><Link href={backHref} aria-label="返回" className="grid h-12 w-12 place-items-center rounded-2xl hover:bg-orange-50"><ArrowLeftIcon/></Link><div className="flex min-w-0 flex-1 items-center gap-2"><MapPinIcon className="text-[var(--primary)]" size={20}/><h1 className="truncate text-lg font-black">{title}</h1></div>{action}</div></header>;
}
