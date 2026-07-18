import { apiRequest, errorMessage, FrontendApiError } from "@/lib/api-client";
import type { LoginRequestDto, LoginResponseDto, RegisterRequestDto, RegisterResponseDto } from "@/types/api-contract";

export const login = (input: LoginRequestDto) => apiRequest<LoginResponseDto>("/api/v1/auth/login", { method: "POST", body: input });
export const register = (input: RegisterRequestDto) => apiRequest<RegisterResponseDto>("/api/v1/auth/register", { method: "POST", body: input });
export const logout = () => apiRequest<void>("/api/v1/auth/logout", { method: "POST" });

export function authSubmitError(error: unknown, mode: "login" | "register") {
  if (mode === "login" && error instanceof FrontendApiError && error.status === 401) {
    return "邮箱或密码错误";
  }
  return errorMessage(error);
}
