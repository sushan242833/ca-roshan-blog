import { API_BASE_URL } from "@/config/site.config";

interface ApiSuccessResponse<T> {
  success: true;
  data: T;
}

interface ApiErrorResponse {
  success: false;
  message: string;
  error?: { code: string; details?: unknown };
}

type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

export type ApiRequestOptions = RequestInit & {
  next?: { revalidate?: number | false; tags?: string[] };
};

export type ValidationIssue = { field: string; message: string };

export class ApiRequestError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
    public readonly details?: ValidationIssue[],
    /**
     * error.details exactly as the API sent it. `details` above keeps only
     * { field, message } items; errors that carry other shapes (e.g. the
     * notices PIN_LIMIT_REACHED list) are read from here.
     */
    public readonly rawDetails?: unknown,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

/**
 * The API's own message for an ApiRequestError, or `fallback` for anything
 * else (network failure, a bug). For call sites that do not branch on status
 * or code.
 */
export function apiErrorMessage(err: unknown, fallback: string): string {
  return err instanceof ApiRequestError ? err.message : fallback;
}

function parseValidationIssues(
  details: unknown,
): ValidationIssue[] | undefined {
  if (!Array.isArray(details)) {
    return undefined;
  }

  const issues: ValidationIssue[] = [];
  for (const item of details) {
    if (
      typeof item === "object" &&
      item !== null &&
      "field" in item &&
      "message" in item
    ) {
      const { field, message } = item;
      if (typeof field === "string" && typeof message === "string") {
        issues.push({ field, message });
      }
    }
  }

  return issues.length > 0 ? issues : undefined;
}

async function unwrapResponse<T>(res: Response): Promise<T> {
  if (res.status === 204) {
    return undefined as T;
  }

  let body: ApiResponse<T>;
  try {
    body = (await res.json()) as ApiResponse<T>;
  } catch {
    throw new ApiRequestError("Invalid response from server.", res.status);
  }

  if (!res.ok || !body.success) {
    const message = !body.success ? body.message : "Request failed.";
    const code = !body.success ? body.error?.code : undefined;
    const details = !body.success
      ? parseValidationIssues(body.error?.details)
      : undefined;
    const rawDetails = !body.success ? body.error?.details : undefined;
    throw new ApiRequestError(message, res.status, code, details, rawDetails);
  }

  return body.data;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  return unwrapResponse<T>(res);
}

export async function authenticatedUploadRequest<T>(
  path: string,
  accessToken: string | null,
  formData: FormData,
): Promise<T> {
  if (accessToken === null) {
    throw new ApiRequestError("Not authenticated.", 401);
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: "POST",
    credentials: "include",
    headers: { Authorization: `Bearer ${accessToken}` },
    body: formData,
  });

  return unwrapResponse<T>(res);
}

export function authenticatedApiRequest<T>(
  path: string,
  accessToken: string | null,
  options: ApiRequestOptions = {},
): Promise<T> {
  if (accessToken === null) {
    return Promise.reject(new ApiRequestError("Not authenticated.", 401));
  }

  return apiRequest<T>(path, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...options.headers,
    },
  });
}

/**
 * A file download (CSV and the like) with the admin's Bearer token in the
 * Authorization header, never in the URL. Resolves to the file only for a
 * 2xx response that is not the API's JSON envelope; anything else is thrown
 * as an ApiRequestError, so an error body is never saved as the file.
 */
export async function authenticatedDownloadRequest(
  path: string,
  accessToken: string | null,
): Promise<Blob> {
  if (accessToken === null) {
    throw new ApiRequestError("Not authenticated.", 401);
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  const contentType = res.headers.get("content-type") ?? "";
  if (!res.ok || contentType.includes("application/json")) {
    // The API's JSON error envelope, or a non-JSON failure page.
    await unwrapResponse<never>(res);
    throw new ApiRequestError("Download failed.", res.status);
  }

  return res.blob();
}
