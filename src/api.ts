import Constants from 'expo-constants';
import { Platform } from 'react-native';

const MOBILE_CLIENT = Platform.OS !== 'web';
const configuredApiUrl = (process.env.EXPO_PUBLIC_API_URL ?? '').trim();
const metroHostUri = Constants.expoConfig?.hostUri;
const metroHost = metroHostUri
  ? new URL(metroHostUri.includes('://') ? metroHostUri : `http://${metroHostUri}`).hostname.replace(/^\[|\]$/g, '')
  : '';
const discoveredApiUrl = MOBILE_CLIENT && metroHost
  ? `http://${metroHost}:8000`
  : MOBILE_CLIENT && Platform.OS === 'android'
    ? 'http://10.0.2.2:8000'
    : 'http://localhost:8000';
const API_URL = (configuredApiUrl || discoveredApiUrl).replace(/\/+$/, '');

export type AppUser = {
  id: number;
  fullName: string;
  email: string;
  role: string;
  permissions: string[];
};

type ApiEnvelope<T> = {
  ok: boolean;
  data?: T;
  error?: { code: string; message: string; details?: Record<string, unknown> };
  meta?: { requestId?: string };
};

export class ApiError extends Error {
  readonly code: string;
  readonly requestId: string | null;
  readonly details: Record<string, unknown>;

  constructor(
    message: string,
    options: { code?: string; requestId?: string | null; details?: Record<string, unknown> } = {},
  ) {
    super(message);
    this.name = 'ApiError';
    this.code = options.code ?? 'request_failed';
    this.requestId = options.requestId ?? null;
    this.details = options.details ?? {};
  }
}

let mobileToken: string | null = null;
let csrfToken: string | null = null;

export async function restoreAuthentication(): Promise<string | null> {
  if (MOBILE_CLIENT) {
    const SecureStore = await import('expo-secure-store');
    mobileToken = await SecureStore.getItemAsync('hospital-shop-token');
    return mobileToken;
  }
  const result = await request<{ csrfToken: string }>('/auth/csrf', { method: 'GET', authenticated: false });
  csrfToken = result.csrfToken;
  return csrfToken;
}

export async function saveMobileToken(token: string | null): Promise<void> {
  mobileToken = token;
  if (MOBILE_CLIENT) {
    const SecureStore = await import('expo-secure-store');
    if (token) {
      await SecureStore.setItemAsync('hospital-shop-token', token);
    } else {
      await SecureStore.deleteItemAsync('hospital-shop-token');
    }
  }
}

export async function setCsrfToken(token: string | null): Promise<void> {
  csrfToken = token;
}

export async function request<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH';
    body?: unknown;
    authenticated?: boolean;
  } = {},
): Promise<T> {
  if (!API_URL) {
    throw new ApiError(
      'The API address could not be determined. Start Expo with --lan on the same Wi-Fi as the API computer, or set EXPO_PUBLIC_API_URL and restart Expo.',
      { code: 'api_not_configured' },
    );
  }

  const { method = 'GET', body, authenticated = true } = options;
  if (method !== 'GET' && !MOBILE_CLIENT && !csrfToken) {
    await restoreAuthentication();
  }
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (authenticated && mobileToken) headers.Authorization = `Bearer ${mobileToken}`;
  if (MOBILE_CLIENT) headers['X-Client-Type'] = 'mobile';
  if (method !== 'GET' && !MOBILE_CLIENT && csrfToken) headers['X-CSRF-Token'] = csrfToken;

  const send = async (): Promise<Response> => {
    try {
      return await fetch(`${API_URL}/api/v1${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        credentials: MOBILE_CLIENT ? 'omit' : 'include',
      });
    } catch {
      const location = new URL(API_URL).host;
      const guidance = MOBILE_CLIENT
        ? 'Check that the API is running, the phone and computer are on the same Wi-Fi, and Windows Firewall allows port 8000 on private networks.'
        : 'Check that the API and MySQL are running.';
      throw new ApiError(
        `Could not reach the API at ${location}. ${guidance}`,
        { code: 'network_error' },
      );
    }
  };

  let response = await send();
  if (response.status === 419 && !MOBILE_CLIENT) {
    const refreshedToken = await restoreAuthentication();
    if (!refreshedToken) {
      throw new ApiError('Refresh the page and sign in again to continue.', { code: 'csrf_failed' });
    }
    headers['X-CSRF-Token'] = refreshedToken;
    response = await send();
  }

  const requestId = response.headers.get('X-Request-ID');
  let payload: ApiEnvelope<T>;
  try {
    payload = (await response.json()) as ApiEnvelope<T>;
  } catch {
    throw new ApiError('The server returned an unexpected response.', {
      code: 'invalid_server_response',
      requestId,
    });
  }
  if (!response.ok || !payload.ok || payload.data === undefined) {
    throw new ApiError(payload.error?.message ?? 'The request could not be completed.', {
      code: payload.error?.code,
      requestId: payload.meta?.requestId ?? requestId,
      details: payload.error?.details,
    });
  }
  return payload.data;
}

export async function login(email: string, password: string): Promise<AppUser> {
  if (!MOBILE_CLIENT) {
    await restoreAuthentication();
  }
  const result = await request<{
    user: AppUser;
    token?: string;
    csrfToken?: string;
  }>('/auth/login', {
    method: 'POST',
    authenticated: false,
    body: { email, password, device_name: 'Hospital Shop mobile app' },
  });
  if (result.token) await saveMobileToken(result.token);
  if (result.csrfToken) await setCsrfToken(result.csrfToken);
  return result.user;
}

export async function logout(): Promise<void> {
  await request('/auth/logout', { method: 'POST' });
  await saveMobileToken(null);
}
