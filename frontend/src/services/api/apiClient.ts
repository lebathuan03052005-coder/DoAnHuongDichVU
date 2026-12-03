import { API_TIMEOUT_MS } from './config';

export interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data: T;
  error?: {
    code?: string;
    message?: string;
    fields?: Record<string, string>;
  };
}

export class ApiError extends Error {
  status: number;
  code: string;
  fields?: Record<string, string>;

  constructor(
    message: string,
    options: { status?: number; code?: string; fields?: Record<string, string> } = {}
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = options.status ?? 500;
    this.code = options.code ?? 'UNKNOWN_ERROR';
    this.fields = options.fields;
  }
}

let authToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export const setAuthToken = (token: string | null) => {
  authToken = token;
};

export const getAuthToken = (): string | null => authToken;

export const setUnauthorizedHandler = (handler: (() => void) | null) => {
  unauthorizedHandler = handler;
};

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  params?: Record<string, string | number | boolean | undefined | null>;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

const buildUrl = (
  baseUrl: string,
  path: string,
  params?: Record<string, string | number | boolean | undefined | null>
): string => {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${baseUrl}${cleanPath}`;
  if (!params) return url;

  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.append(key, String(value));
    }
  });
  const queryString = searchParams.toString();
  return queryString ? `${url}?${queryString}` : url;
};

const isEnvelope = <T>(payload: unknown): payload is ApiEnvelope<T> =>
  typeof payload === 'object' && payload !== null && 'success' in payload;

export async function requestJson<T>(
  baseUrl: string,
  path: string,
  options: RequestOptions = {}
): Promise<{ data: T; message?: string }> {
  const { method = 'GET', body, params, headers = {}, timeoutMs = API_TIMEOUT_MS } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const requestHeaders: Record<string, string> = {
    Accept: 'application/json',
    ...headers,
  };

  if (body !== undefined && !(body instanceof FormData)) {
    requestHeaders['Content-Type'] = 'application/json';
  }
  if (authToken) {
    requestHeaders.Authorization = `Bearer ${authToken}`;
  }

  try {
    const response = await fetch(buildUrl(baseUrl, path, params), {
      method,
      headers: requestHeaders,
      body:
        body === undefined
          ? undefined
          : body instanceof FormData
            ? body
            : JSON.stringify(body),
      signal: controller.signal,
    });

    const rawText = await response.text();
    let parsed: unknown = null;
    if (rawText) {
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = null;
      }
    }

    // Chỉ coi là hết phiên khi request đã có token; 401 lúc đăng nhập là sai mật khẩu.
    if (response.status === 401 && authToken) {
      unauthorizedHandler?.();
      throw new ApiError('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.', {
        status: 401,
        code: 'UNAUTHORIZED',
      });
    }

    if (!response.ok) {
      const envelope = isEnvelope<unknown>(parsed) ? parsed : null;
      const errMsg =
        envelope?.error?.message ||
        envelope?.message ||
        (typeof parsed === 'object' && parsed !== null && 'message' in parsed
          ? String((parsed as { message: unknown }).message)
          : null) ||
        `Yêu cầu thất bại (mã ${response.status})`;

      throw new ApiError(errMsg, {
        status: response.status,
        code: envelope?.error?.code ?? `HTTP_${response.status}`,
        fields: envelope?.error?.fields,
      });
    }

    if (isEnvelope<T>(parsed)) {
      if (!parsed.success) {
        throw new ApiError(
          parsed.error?.message || parsed.message || 'Thao tác không thành công.',
          {
            status: response.status,
            code: parsed.error?.code ?? 'BUSINESS_ERROR',
            fields: parsed.error?.fields,
          }
        );
      }
      return { data: parsed.data, message: parsed.message };
    }

    return { data: parsed as T };
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error instanceof Error && error.name === 'AbortError') {
      throw new ApiError('Kết nối máy chủ quá thời gian quy định. Vui lòng thử lại.', {
        status: 408,
        code: 'TIMEOUT',
      });
    }
    throw new ApiError('Không thể kết nối tới máy chủ. Kiểm tra lại mạng hoặc API URL.', {
      status: 0,
      code: 'NETWORK_ERROR',
    });
  } finally {
    clearTimeout(timer);
  }
}
