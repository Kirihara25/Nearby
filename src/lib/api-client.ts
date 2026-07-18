import type { ApiFailure, ApiSuccess } from "@/types/api-contract";

export class FrontendApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly fieldErrors?: Record<string, string[]>,
    public readonly requestId?: string,
  ) {
    super(message);
    this.name = "FrontendApiError";
  }
}

type RequestOptions = Omit<RequestInit, "body"> & { body?: unknown };

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  return (await apiRequestEnvelope<T>(path, options)).data;
}

export async function apiRequestEnvelope<T>(path: string, options: RequestOptions = {}): Promise<ApiSuccess<T>> {
  const headers = new Headers(options.headers);
  let body: BodyInit | undefined;
  if (options.body !== undefined) {
    if (options.body instanceof FormData) {
      body = options.body;
    } else {
      headers.set("content-type", "application/json");
      body = JSON.stringify(options.body);
    }
  }

  let response: Response;
  try {
    response = await fetch(path, {
      ...options,
      headers,
      body,
      credentials: "include",
      cache: "no-store",
    });
  } catch {
    throw new FrontendApiError(0, "NETWORK_ERROR", "网络连接失败，请检查网络后重试");
  }

  if (response.status === 204) return { data: undefined as T, error: null, meta: { requestId: "" } };

  let payload: ApiSuccess<T> | ApiFailure;
  try {
    payload = await response.json() as ApiSuccess<T> | ApiFailure;
  } catch {
    throw new FrontendApiError(response.status, "INVALID_RESPONSE", "服务返回了无法识别的内容");
  }

  if (!response.ok || payload.error) {
    const failure = payload as ApiFailure;
    if (response.status === 401 && typeof window !== "undefined") {
      window.dispatchEvent(new Event("nearby:auth-required"));
    }
    throw new FrontendApiError(
      response.status,
      failure.error?.code ?? "UNKNOWN_ERROR",
      failure.error?.message ?? "请求失败，请稍后重试",
      failure.error?.fieldErrors,
      failure.meta?.requestId,
    );
  }

  return payload;
}

export function errorMessage(error: unknown) {
  if (error instanceof FrontendApiError) {
    if (error.code === "NETWORK_ERROR") return error.message;
    if (error.code === "AUTH_REQUIRED") return "请先登录后再继续";
    if (error.code === "EVENT_NOT_FOUND") return "这个事件不存在或已经被删除";
    if (error.code === "EVENT_NOT_ACTIVE") return "这个事件已经结束，暂时不能互动";
    if (error.code === "EVENT_TIME_INVALID") return "结束时间必须晚于开始时间";
    if (error.code === "FORBIDDEN") return "你没有执行此操作的权限";
    return error.message || `请求失败（${error.requestId ?? "未知编号"}）`;
  }
  return "发生了意外错误，请稍后重试";
}
