"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { ArrowLeftIcon, EyeIcon, MapPinIcon } from "@/components/ui/icons";
import { FrontendApiError } from "@/lib/api-client";
import { authSubmitError, login, register } from "@/features/auth/auth-api";
import { useSession } from "@/features/auth/session-context";
import type { LoginRequestDto, RegisterRequestDto } from "@/types/api-contract";

type Mode = "login" | "register";

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const { setUser } = useSession();
  const [showPassword, setShowPassword] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [checkingEmail, setCheckingEmail] = useState(false);
  const isRegister = mode === "register";
  const form = useForm<RegisterRequestDto>({ defaultValues: { username: "", email: "", password: "" } });

  const onSubmit = form.handleSubmit(async (values) => {
    setSubmitError("");
    try {
      if (isRegister) {
        const result = await register(values);
        if (!result.session) {
          setCheckingEmail(true);
          return;
        }
        setUser({
          id: result.user.id,
          email: result.user.email,
          profile: { id: result.user.id, username: values.username, displayName: values.username, avatarPath: null, bio: null },
        }, result.session.expiresAt);
      } else {
        const result = await login(values as LoginRequestDto);
        setUser(result.user, result.session.expiresAt);
      }
      router.replace("/");
    } catch (error) {
      if (error instanceof FrontendApiError && error.fieldErrors) {
        for (const [field, messages] of Object.entries(error.fieldErrors)) {
          if (field === "email" || field === "password" || field === "username") form.setError(field, { message: messages[0] });
        }
      }
      setSubmitError(authSubmitError(error, mode));
    }
  });

  if (checkingEmail) {
    return (
      <main id="main-content" className="page-shell grid min-h-dvh place-items-center px-4 py-10">
        <section className="w-full max-w-md rounded-[32px] border border-[var(--border)] bg-white p-7 text-center shadow-[var(--shadow-lg)]">
          <div className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-orange-100 text-[var(--primary)]"><MapPinIcon/></div>
          <h1 className="text-2xl font-black">检查你的邮箱</h1>
          <p className="mt-3 text-[var(--muted-foreground)]">确认邮件已发送。完成邮箱确认后，再回来登录 Nearby。</p>
          <Link href="/login" className="mt-6 inline-flex min-h-12 items-center justify-center rounded-2xl bg-[var(--primary)] px-5 font-bold text-white">返回登录</Link>
        </section>
      </main>
    );
  }

  return (
    <main id="main-content" className="page-shell min-h-dvh px-4 py-8 sm:grid sm:place-items-center">
      <div className="mx-auto w-full max-w-md">
        <Link href="/" aria-label="返回地图" className="mb-6 inline-flex min-h-12 items-center gap-2 rounded-2xl px-3 font-bold hover:bg-white"><ArrowLeftIcon size={20}/> 返回地图</Link>
        <section className="rounded-[32px] border border-[var(--border)] bg-white p-6 shadow-[var(--shadow-lg)] sm:p-8">
          <div className="mb-6 flex items-center gap-3">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[var(--primary)] text-white"><MapPinIcon/></div>
            <div><p className="text-sm font-bold text-[var(--primary)]">NEARBY</p><h1 className="text-2xl font-black">{isRegister ? "创建你的账号" : "欢迎回来"}</h1></div>
          </div>
          <p className="mb-6 text-[var(--muted-foreground)]">{isRegister ? "加入城市现场，发现身边正在发生。" : "登录后点赞、评论并创建自己的事件。"}</p>

          <form onSubmit={onSubmit} className="space-y-5" noValidate>
            {isRegister ? <Field label="用户名" error={form.formState.errors.username?.message}>
              <input className="field" autoComplete="username" {...form.register("username", { required: "请输入用户名", minLength: { value: 3, message: "至少输入 3 个字符" }, pattern: { value: /^[A-Za-z0-9_]+$/, message: "只支持字母、数字和下划线" } })}/>
            </Field> : null}
            <Field label="邮箱" error={form.formState.errors.email?.message}>
              <input className="field" type="email" inputMode="email" autoComplete="email" {...form.register("email", { required: "请输入邮箱", pattern: { value: /^\S+@\S+\.\S+$/, message: "请输入有效邮箱" } })}/>
            </Field>
            <Field label="密码" hint={isRegister ? "8–72 个字符" : undefined} error={form.formState.errors.password?.message}>
              <div className="relative">
                <input className="field pr-14" type={showPassword ? "text" : "password"} autoComplete={isRegister ? "new-password" : "current-password"} {...form.register("password", { required: "请输入密码", minLength: { value: 8, message: "密码至少 8 个字符" } })}/>
                <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "隐藏密码" : "显示密码"} className="absolute right-1 top-1 grid h-10 w-11 place-items-center rounded-xl text-slate-500 hover:bg-slate-100"><EyeIcon size={20}/></button>
              </div>
            </Field>
            {submitError ? <p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm font-semibold text-[var(--danger)]">{submitError}</p> : null}
            <Button type="submit" loading={form.formState.isSubmitting} className="w-full">{isRegister ? "注册并加入 Nearby" : "登录"}</Button>
          </form>
          <p className="mt-6 text-center text-sm text-[var(--muted-foreground)]">
            {isRegister ? "已经有账号？" : "还没有账号？"} <Link className="font-bold text-[var(--accent)] underline-offset-4 hover:underline" href={isRegister ? "/login" : "/register"}>{isRegister ? "去登录" : "立即注册"}</Link>
          </p>
        </section>
      </div>
    </main>
  );
}

function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-2 flex items-baseline justify-between font-bold"><span>{label}</span>{hint ? <span className="text-xs font-normal text-[var(--muted-foreground)]">{hint}</span> : null}</span>{children}{error ? <span role="alert" className="mt-1 block text-sm text-[var(--danger)]">{error}</span> : null}</label>;
}
