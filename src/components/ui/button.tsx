import type { ButtonHTMLAttributes } from "react";
import { LoaderIcon } from "@/components/ui/icons";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  loading?: boolean;
};

export function Button({ variant = "primary", loading, className = "", children, disabled, ...props }: Props) {
  const variants = {
    primary: "bg-[var(--primary)] text-white hover:bg-[var(--primary-strong)] shadow-[0_10px_24px_rgba(233,86,11,.22)]",
    secondary: "bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-blue-100",
    ghost: "bg-transparent text-[var(--foreground)] hover:bg-black/5",
    danger: "bg-red-50 text-[var(--danger)] hover:bg-red-100",
  };
  return (
    <button
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-5 font-bold transition-[background-color,opacity,box-shadow] duration-200 disabled:opacity-45 ${variants[variant]} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <LoaderIcon size={19} /> : null}
      {children}
    </button>
  );
}
