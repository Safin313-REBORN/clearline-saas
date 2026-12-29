import type { AuthTokenResponse } from "@/types/api";

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");

let inMemoryAccessToken: string | null = null;
let refreshPromise: Promise<AuthTokenResponse | null> | null = null;

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  detail: unknown;

  constructor(status: number, message: string, code?: string, detail?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.detail = detail;
  }
}

async function parseError(res: Response): Promise<ApiError> {
  try {
    const body = await res.json();
    const detail = body?.detail;
    if (typeof detail === "string") {
      return new ApiError(res.status, detail, undefined, detail);
    }
    if (detail && typeof detail === "object") {
      const d = detail as { message?: string; code?: string };
      return new ApiError(res.status, d.message || `Request failed (${res.status})`, d.code, detail);
    }
    return new ApiError(res.status, `Request failed (${res.status})`, undefined, body);
  } catch {
    return new ApiError(res.status, `Request failed (${res.status})`);
  }
}

export async function silentRefresh(): Promise<AuthTokenResponse | null> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/auth/refresh`, {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) {
        inMemoryAccessToken = null;
        return null;
      }
      const data = (await res.json()) as AuthTokenResponse;
      inMemoryAccessToken = data.access_token;
      return data;
    } catch {
      inMemoryAccessToken = null;
      return null;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

interface RequestOptions extends RequestInit {
  skipAuth?: boolean;
  skipRefresh?: boolean;
}

export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { skipAuth = false, skipRefresh = false, headers: initHeaders, ...rest } = options;

  const makeRequest = async (token: string | null) => {
    const headers = new Headers(initHeaders);
    if (!(rest.body instanceof FormData) && !headers.has("Content-Type") && rest.body !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    if (!skipAuth && token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    return fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      headers,
      credentials: "include",
    });
  };

  let res = await makeRequest(inMemoryAccessToken);
  if (res.status === 401 && !skipAuth && !skipRefresh) {
    const refreshed = await silentRefresh();
    if (refreshed?.access_token) {
      res = await makeRequest(refreshed.access_token);
    }
  }

  if (!res.ok) {
    throw await parseError(res);
  }
  if (res.status === 204) {
    return undefined as T;
  }
  return (await res.json()) as T;
}

async function downloadAuthenticatedFile(path: string, fallbackName: string): Promise<string> {
  const makeRequest = (token: string | null) => {
    const headers = new Headers();
    if (token) headers.set("Authorization", `Bearer ${token}`);
    return fetch(`${API_BASE_URL}${path}`, { headers, credentials: "include" });
  };

  let res = await makeRequest(inMemoryAccessToken);
  if (res.status === 401) {
    const refreshed = await silentRefresh();
    if (refreshed?.access_token) {
      res = await makeRequest(refreshed.access_token);
    }
  }
  if (!res.ok) {
    throw await parseError(res);
  }
  const blob = await res.blob();
  const disp = res.headers.get("content-disposition") || "";
  const match = disp.match(/filename="([^"]+)"/);
  const filename = match?.[1] || fallbackName;

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return filename;
}

export function downloadClaimPdf(warrantyId: string): Promise<string> {
  return downloadAuthenticatedFile(
    `/api/v1/warranties/${warrantyId}/claim-pdf`,
    `clearline-claim-${warrantyId.slice(0, 8)}.pdf`
  );
}

export function downloadVaultArchive(): Promise<string> {
  return downloadAuthenticatedFile("/api/v1/export/archive", "clearline-archive.zip");
}
