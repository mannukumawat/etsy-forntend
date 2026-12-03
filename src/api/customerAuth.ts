import type { User } from "@/types";
import { apiClient, setCsrfToken } from "./client";
import { usePreferences } from "@/store/preferences";

type CustomerSessionResponse = { customer: User; csrfToken: string };

// Public customer-session endpoints. The server sets an httpOnly cookie; the browser never sees the
// token. Auth endpoints pass `skipAuthHandler` so their own 401s never trigger the global
// session-expiry handler (that would be a redirect loop on a plain wrong-password attempt).

export type OtpSendResult = { ok: true; retryAfterSeconds: number };

export function requestRegistrationOtp(email: string): Promise<OtpSendResult> {
  return apiClient.post<OtpSendResult>("/api/customer/auth/register/request-otp", { email }, { skipAuthHandler: true });
}

export async function register(input: { name: string; email: string; phone?: string; password: string; otp: string }): Promise<User> {
  const { customer, csrfToken } = await apiClient.post<CustomerSessionResponse>("/api/customer/auth/register", input, { skipAuthHandler: true });
  setCsrfToken(csrfToken);
  return customer;
}

export async function login(email: string, password: string): Promise<User> {
  const timezone = typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : undefined;
  const { currency: prefCurrency, deliveryCountry: loginCountry } = usePreferences.getState();
  const { customer, csrfToken } = await apiClient.post<CustomerSessionResponse>("/api/customer/auth/login", { email, password, timezone, prefCurrency, loginCountry }, { skipAuthHandler: true });
  setCsrfToken(csrfToken);
  return customer;
}

export async function logout(): Promise<void> {
  try {
    await apiClient.post<{ ok: boolean }>("/api/customer/auth/logout", {}, { skipAuthHandler: true });
  } finally {
    setCsrfToken(null);
  }
}

/** Restores a session from the httpOnly cookie after a refresh. Null when signed out. */
export async function me(): Promise<User | null> {
  try {
    const { customer, csrfToken } = await apiClient.get<CustomerSessionResponse>("/api/customer/auth/me", { skipAuthHandler: true });
    setCsrfToken(csrfToken);
    return customer;
  } catch {
    setCsrfToken(null);
    return null;
  }
}

export function requestPasswordReset(email: string): Promise<OtpSendResult> {
  return apiClient.post<OtpSendResult>("/api/customer/auth/password-reset/request", { email }, { skipAuthHandler: true });
}

export function confirmPasswordReset(email: string, otp: string, password: string): Promise<void> {
  return apiClient.post<{ ok: boolean }>("/api/customer/auth/password-reset/confirm", { email, otp, password }, { skipAuthHandler: true }).then(() => undefined);
}
