"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ImageIcon, TrashIcon, UploadIcon } from "@/components/ui/icons";
import { uploadEventImage } from "@/features/events/api";
import { validateEventImage } from "@/features/events/image-validation";
import { errorMessage } from "@/lib/api-client";

export type EventImageValue = { storagePath: string; publicUrl: string };

export function EventImageUploader({ value, onChange, disabled = false, onUploadingChange }: {
  value: EventImageValue | null;
  onChange: (value: EventImageValue | null) => void;
  disabled?: boolean;
  onUploadingChange?: (uploading: boolean) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const requestRef = useRef(0);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "uploading" | "success" | "error">(value ? "success" : "idle");
  const [message, setMessage] = useState("");

  useEffect(() => () => {
    if (localPreview) URL.revokeObjectURL(localPreview);
  }, [localPreview]);

  const selectFile = async (file: File | undefined) => {
    if (!file) return;
    const validationError = validateEventImage(file);
    if (validationError) {
      setStatus("error");
      setMessage(validationError);
      if (inputRef.current) inputRef.current.value = "";
      return;
    }
    const currentRequest = requestRef.current + 1;
    requestRef.current = currentRequest;
    setLocalPreview(URL.createObjectURL(file));
    setStatus("uploading");
    onUploadingChange?.(true);
    setMessage("正在上传图片…");
    try {
      const uploaded = await uploadEventImage(file);
      if (requestRef.current !== currentRequest) return;
      onChange({ storagePath: uploaded.storagePath, publicUrl: uploaded.publicUrl });
      setStatus("success");
      setMessage("图片已上传");
    } catch (error) {
      if (requestRef.current !== currentRequest) return;
      setStatus("error");
      setMessage(errorMessage(error));
    } finally {
      if (requestRef.current === currentRequest) onUploadingChange?.(false);
    }
  };

  const remove = () => {
    requestRef.current += 1;
    onChange(null);
    setLocalPreview(null);
    setStatus("idle");
    setMessage("");
    onUploadingChange?.(false);
    if (inputRef.current) inputRef.current.value = "";
  };

  const preview = localPreview ?? value?.publicUrl ?? null;
  return (
    <div>
      <span className="mb-2 block font-bold">事件图片</span>
      <div className="overflow-hidden rounded-3xl border border-dashed border-[var(--border)] bg-slate-50">
        {preview ? (
          <div className="relative aspect-video bg-slate-100">
            <Image src={preview} alt="事件图片预览" fill sizes="(max-width: 1024px) 100vw, 55vw" unoptimized={preview.startsWith("blob:")} className="object-cover"/>
            {status === "uploading" ? <div className="absolute inset-0 grid place-items-center bg-slate-950/55 text-sm font-bold text-white">正在上传…</div> : null}
          </div>
        ) : (
          <div className="flex min-h-36 flex-col items-center justify-center p-5 text-center text-slate-500">
            <ImageIcon size={30}/><p className="mt-2 font-bold">添加一张事件图片</p><p className="mt-1 text-sm">JPEG、PNG 或 WebP，最大 5MB</p>
          </div>
        )}
        <div className="flex flex-wrap gap-2 border-t border-[var(--border)] bg-white p-3">
          <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" disabled={disabled || status === "uploading"} onChange={(event) => void selectFile(event.target.files?.[0])} className="sr-only" id="event-image"/>
          <Button type="button" variant="secondary" disabled={disabled || status === "uploading"} onClick={() => inputRef.current?.click()} className="flex-1 px-3"><UploadIcon size={18}/>{preview ? "更换图片" : "选择图片"}</Button>
          {preview ? <Button type="button" variant="danger" disabled={disabled} onClick={remove} className="px-3"><TrashIcon size={18}/>删除图片</Button> : null}
        </div>
      </div>
      {message ? <p role={status === "error" ? "alert" : "status"} className={`mt-2 text-sm font-semibold ${status === "error" ? "text-[var(--danger)]" : "text-[var(--success)]"}`}>{message}</p> : null}
      <p className="mt-1 text-xs text-[var(--muted-foreground)]">删除会取消本次表单关联；已上传文件由服务端清理策略处理。</p>
    </div>
  );
}
