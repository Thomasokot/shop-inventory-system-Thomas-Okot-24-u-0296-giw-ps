export type AppUser = {
  id: number;
  fullName: string;
  email: string;
  role: string;
  permissions: string[];
};

type Envelope<T> = {
  ok: boolean;
  data?: T;
  error?: { code: string; message: string; details?: Record<string, unknown> };
  meta?: { requestId?: string };
};

export class ApiError extends Error {
  code: string;
  requestId: string | null;

  constructor(message: string, code = 'request_failed', requestId: string | null = null) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.requestId = requestId;
  }
}

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/+$/, '');
let csrfToken: string | null = null;

export async function refreshCsrf(): Promise<string> {
  const result = await request<{ csrfToken: string }>('/auth/csrf');
  csrfToken = result.csrfToken;
  return csrfToken;
}

export async function request<T>(
  path: string,
  options: { method?: 'GET' | 'POST' | 'PATCH'; body?: unknown } = {},
): Promise<T> {
  const { method = 'GET', body } = options;
  if (method !== 'GET' && !csrfToken) await refreshCsrf();

  const send = async (): Promise<Response> => {
    try {
      return await fetch(`${API_URL}/api/v1${path}`, {
        method,
        credentials: 'include',
        headers: {
          Accept: 'application/json',
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
          ...(method === 'GET' || !csrfToken ? {} : { 'X-CSRF-Token': csrfToken }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiError('Could not reach the server. Check your connection and try again.', 'network_error');
    }
  };

  let response = await send();
  if (response.status === 419) {
    await refreshCsrf();
    response = await send();
  }
  let payload: Envelope<T>;
  try {
    payload = await response.json() as Envelope<T>;
  } catch {
    throw new ApiError('The server returned an unexpected response.', 'invalid_server_response', response.headers.get('X-Request-ID'));
  }
  if (!response.ok || !payload.ok || payload.data === undefined) {
    throw new ApiError(
      payload.error?.message ?? 'The request could not be completed.',
      payload.error?.code,
      payload.meta?.requestId ?? response.headers.get('X-Request-ID'),
    );
  }
  return payload.data;
}

export async function signIn(email: string, password: string): Promise<AppUser> {
  await refreshCsrf();
  const result = await request<{ user: AppUser; csrfToken?: string }>('/auth/login', {
    method: 'POST',
    body: { email, password, device_name: 'Hospital Shop web' },
  });
  if (result.csrfToken) csrfToken = result.csrfToken;
  return result.user;
}
