"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { AlertIcon } from "@/components/ui/icons";
import { useSession } from "@/features/auth/session-context";
import { createEvent, updateEvent } from "@/features/events/api";
import { EventImageUploader, type EventImageValue } from "@/features/events/event-image-uploader";
import { categories } from "@/features/events/event-meta";
import { LocationPicker } from "@/features/events/location-picker";
import { errorMessage, FrontendApiError } from "@/lib/api-client";
import type { EventCategory, EventDetailDto, LocationDto } from "@/types/api-contract";

type FormValues = {
  title: string; description: string; category: EventCategory; location: LocationDto;
  addressLabel: string; startAt: string; endAt: string;
};

const toLocalInput = (date: Date) => {
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
};

function makeDefaults(event?: EventDetailDto): FormValues {
  if (event) return {
    title: event.title,
    description: event.description,
    category: event.category,
    location: event.location,
    addressLabel: event.addressLabel ?? "",
    startAt: toLocalInput(new Date(event.startAt)),
    endAt: event.endAt ? toLocalInput(new Date(event.endAt)) : "",
  };
  const start = new Date(Date.now() + 60 * 60 * 1000);
  return {
    title: "", description: "", category: "event", location: { longitude: 121.4737, latitude: 31.2304 }, addressLabel: "",
    startAt: toLocalInput(start), endAt: toLocalInput(new Date(start.getTime() + 2 * 60 * 60 * 1000)),
  };
}

export function CreateEventForm() {
  return <EventForm/>;
}

export function EventForm({ event }: { event?: EventDetailDto }) {
  const router = useRouter();
  const { user, ready } = useSession();
  const [submitError, setSubmitError] = useState("");
  const [image, setImage] = useState<EventImageValue | null>(() => {
    const first = event?.images[0];
    return first ? { storagePath: first.storagePath, publicUrl: first.publicUrl } : null;
  });
  const [imageUploading, setImageUploading] = useState(false);
  const [defaultValues] = useState<FormValues>(() => makeDefaults(event));
  const form = useForm<FormValues>({ defaultValues });
  const description = useWatch({ control: form.control, name: "description" });
  const isEdit = Boolean(event);

  if (!ready) return <div className="skeleton mx-auto mt-10 h-96 max-w-3xl rounded-3xl"/>;
  if (!user) return <LoginRequired label={isEdit ? "编辑" : "创建"}/>;
  if (event && user.id !== event.creatorId) return <Unavailable title="无法编辑这个事件" message="只有事件发布者可以修改内容。"/>;
  if (event && event.effectiveStatus !== "active") return <Unavailable title="事件已结束" message="已结束或过期事件不能再编辑。"/>;

  const submit = form.handleSubmit(async (values) => {
    if (imageUploading) {
      setSubmitError("请等待图片上传完成后再提交");
      return;
    }
    setSubmitError("");
    const startAt = new Date(values.startAt);
    const endAt = values.endAt ? new Date(values.endAt) : null;
    if (endAt && endAt <= startAt) { form.setError("endAt", { message: "结束时间必须晚于开始时间" }); return; }
    const input = {
      title: values.title.trim(), description: values.description.trim(), category: values.category,
      location: values.location, addressLabel: values.addressLabel.trim() || null,
      startAt: startAt.toISOString(), endAt: endAt?.toISOString() ?? null,
      imagePaths: image ? [image.storagePath] : [],
    };
    try {
      const saved = event ? await updateEvent(event.id, input) : await createEvent(input);
      router.push(`/events/${saved.id}`);
    } catch (error) {
      if (error instanceof FrontendApiError && error.fieldErrors) {
        for (const [field, messages] of Object.entries(error.fieldErrors)) {
          if (field in values) form.setError(field as keyof FormValues, { message: messages[0] });
        }
      }
      setSubmitError(errorMessage(error));
    }
  });

  return <form onSubmit={submit} className="mx-auto max-w-4xl pb-16" noValidate>
    <div className="grid gap-6 lg:grid-cols-[1.15fr_.85fr]">
      <section className="space-y-6 rounded-[32px] border border-[var(--border)] bg-white p-5 shadow-[var(--shadow-sm)] sm:p-7">
        <h2 className="text-xl font-black">基本信息</h2>
        <FormField label="标题" error={form.formState.errors.title?.message}><input className="field" maxLength={100} placeholder="给大家一个清晰的事件名称" {...form.register("title", { required: "请输入标题", maxLength: { value: 100, message: "最多 100 个字符" } })}/></FormField>
        <FormField label="描述" hint={`${description.length}/2000`} error={form.formState.errors.description?.message}><textarea className="field min-h-36 resize-y" maxLength={2000} placeholder="介绍现场内容、参与方式和注意事项" {...form.register("description", { required: "请输入描述", maxLength: { value: 2000, message: "最多 2000 个字符" } })}/></FormField>
        <FormField label="分类" error={form.formState.errors.category?.message}><select className="field" {...form.register("category")}>{categories.filter((item) => item.value !== "all").map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}<option value="other">其他</option></select></FormField>
        <EventImageUploader value={image} onChange={setImage} onUploadingChange={setImageUploading} disabled={form.formState.isSubmitting}/>
      </section>
      <section className="space-y-6 rounded-[32px] border border-[var(--border)] bg-white p-5 shadow-[var(--shadow-sm)] sm:p-7">
        <h2 className="text-xl font-black">时间与地点</h2>
        <FormField label="开始时间" error={form.formState.errors.startAt?.message}><input type="datetime-local" className="field" {...form.register("startAt", { required: "请选择开始时间" })}/></FormField>
        <FormField label="结束时间" hint="留空表示持续事件" error={form.formState.errors.endAt?.message}><input type="datetime-local" className="field" {...form.register("endAt")}/></FormField>
        <FormField label="地点名称" hint="可选" error={form.formState.errors.addressLabel?.message}><input className="field" maxLength={200} placeholder="例如：西岸艺术中心" {...form.register("addressLabel")}/></FormField>
        <Controller control={form.control} name="location" render={({ field }) => <LocationPicker value={field.value} onChange={field.onChange}/>}/>
      </section>
    </div>
    {submitError ? <p role="alert" className="mt-6 flex items-start gap-2 rounded-2xl bg-red-50 p-4 font-semibold text-[var(--danger)]"><AlertIcon className="mt-0.5 shrink-0" size={19}/>{submitError}</p> : null}
    <div className="sticky bottom-0 mt-6 flex gap-3 rounded-3xl border border-[var(--border)] bg-white/95 p-3 shadow-[var(--shadow-lg)] backdrop-blur"><Link href={event ? `/events/${event.id}` : "/"} className="inline-flex min-h-12 flex-1 items-center justify-center rounded-2xl font-bold hover:bg-slate-100">取消</Link><Button type="submit" disabled={imageUploading} loading={form.formState.isSubmitting} className="flex-[1.6]">{imageUploading ? "图片上传中…" : isEdit ? "保存修改" : "发布事件"}</Button></div>
  </form>;
}

function LoginRequired({ label }: { label: string }) {
  return <Unavailable title={`登录后才能${label}事件`} message="你的身份将由安全 Cookie Session 确认。"><Link href="/login" className="mt-5 inline-flex min-h-12 items-center rounded-2xl bg-[var(--primary)] px-5 font-bold text-white">去登录</Link></Unavailable>;
}

function Unavailable({ title, message, children }: { title: string; message: string; children?: React.ReactNode }) {
  return <div className="mx-auto mt-10 max-w-lg rounded-3xl border border-[var(--border)] bg-white p-7 text-center shadow-[var(--shadow-sm)]"><h2 className="text-xl font-black">{title}</h2><p className="mt-2 text-[var(--muted-foreground)]">{message}</p>{children}</div>;
}

function FormField({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-2 flex items-baseline justify-between font-bold"><span>{label}</span>{hint ? <span className="text-xs font-normal text-[var(--muted-foreground)]">{hint}</span> : null}</span>{children}{error ? <span role="alert" className="mt-1 block text-sm text-[var(--danger)]">{error}</span> : null}</label>;
}
