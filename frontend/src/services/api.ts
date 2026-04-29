import { API_CONFIG } from '../config';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { firebaseAuth } from './firebase';
import { NativeModules } from 'react-native';
import Constants from 'expo-constants';

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface ApiResponse<T> {
  data: T;
}

const DEFAULT_DEV_BASE_URLS = ['http://10.0.2.2:5000', 'http://localhost:5000', 'http://127.0.0.1:5000'];
const REQUEST_TIMEOUT_MS = 6000;

function normalizeHost(hostLike: string | null | undefined): string | null {
  if (!hostLike || typeof hostLike !== 'string') {
    return null;
  }

  const host = hostLike.split(':')[0]?.trim();
  if (!host || host === 'localhost' || host === '127.0.0.1') {
    return null;
  }

  return host;
}

function getExpoConstantsHostBaseUrl(): string | null {
  const expoHostUri = (Constants.expoConfig as any)?.hostUri as string | undefined;
  const expoGoDebuggerHost = (Constants.expoGoConfig as any)?.debuggerHost as string | undefined;
  const manifestDebuggerHost = (Constants.manifest as any)?.debuggerHost as string | undefined;
  const manifest2Host =
    (Constants.manifest2 as any)?.extra?.expoClient?.hostUri as string | undefined;

  const host =
    normalizeHost(expoHostUri) ||
    normalizeHost(expoGoDebuggerHost) ||
    normalizeHost(manifestDebuggerHost) ||
    normalizeHost(manifest2Host);
  if (!host) {
    return null;
  }

  return `http://${host}:5000`;
}

function getHostFromRuntimeUrl(runtimeUrl: string): string | null {
  if (!runtimeUrl || typeof runtimeUrl !== 'string') {
    return null;
  }

  try {
    const normalized = runtimeUrl.startsWith('exp://')
      ? runtimeUrl.replace(/^exp:\/\//, 'http://')
      : runtimeUrl;
    const parsed = new URL(normalized);
    return normalizeHost(parsed.host);
  } catch (_error) {
    return null;
  }
}

function getExpoLinkingBaseUrl(): string | null {
  const runtimeUrl = (Constants as any)?.linkingUri as string | undefined;
  const host = getHostFromRuntimeUrl(runtimeUrl || '');
  return host ? `http://${host}:5000` : null;
}

function getExpoHostBaseUrl(): string | null {
  const scriptURL = NativeModules?.SourceCode?.scriptURL;
  if (!scriptURL || typeof scriptURL !== 'string') {
    return null;
  }

  try {
    const parsed = new URL(scriptURL);
    if (!parsed.hostname || parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
      return null;
    }

    return `http://${parsed.hostname}:5000`;
  } catch (_error) {
    return null;
  }
}

async function fetchWithTimeout(input: RequestInfo | URL, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(input, {
      ...init,
      signal: controller.signal
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

function uniqueBaseUrls(urls: Array<string | undefined | null>): string[] {
  const seen = new Set<string>();
  const normalized: string[] = [];

  for (const url of urls) {
    if (!url) {
      continue;
    }

    const cleaned = String(url).trim().replace(/\/$/, '');
    if (!cleaned || seen.has(cleaned)) {
      continue;
    }

    seen.add(cleaned);
    normalized.push(cleaned);
  }

  return normalized;
}

function getCandidateBaseUrls(): string[] {
  return uniqueBaseUrls([
    getExpoConstantsHostBaseUrl(),
    getExpoLinkingBaseUrl(),
    getExpoHostBaseUrl(),
    API_CONFIG.BASE_URL,
    process.env.EXPO_PUBLIC_API_URL,
    ...DEFAULT_DEV_BASE_URLS
  ]);
}

function withApiPrefix(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  if (normalizedPath.startsWith('/api/')) {
    return normalizedPath;
  }

  return `/api${normalizedPath}`;
}

async function request<T>(path: string, method: HttpMethod, body?: unknown): Promise<ApiResponse<T>> {
  let token = null;

  if (firebaseAuth.currentUser) {
    token = await firebaseAuth.currentUser.getIdToken();
    await AsyncStorage.setItem('token', token);
  } else {
    token = await AsyncStorage.getItem('token');
  }

  const apiPath = withApiPrefix(path);
  const baseUrls = getCandidateBaseUrls();
  let lastNetworkError: unknown = null;

  for (const baseUrl of baseUrls) {
    try {
      const response = await fetchWithTimeout(`${baseUrl}${apiPath}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: body === undefined ? undefined : JSON.stringify(body)
      }, REQUEST_TIMEOUT_MS);

      const text = await response.text();
      const data = text ? JSON.parse(text) : null;

      if (!response.ok) {
        throw {
          response: {
            data,
            status: response.status
          }
        };
      }

      return { data };
    } catch (error: any) {
      if (error?.response) {
        throw error;
      }

      lastNetworkError = error;
    }
  }

  throw {
    response: {
      data: {
        message:
          'Unable to reach backend API. Check server status and API URL in frontend/src/config/index.ts.'
      },
      status: 0
    },
    cause: lastNetworkError
  };
}

const api = {
  get<T>(path: string) {
    return request<T>(path, 'GET');
  },
  post<T>(path: string, body?: unknown) {
    return request<T>(path, 'POST', body);
  },
  put<T>(path: string, body?: unknown) {
    return request<T>(path, 'PUT', body);
  },
  patch<T>(path: string, body?: unknown) {
    return request<T>(path, 'PATCH', body);
  },
  delete<T>(path: string) {
    return request<T>(path, 'DELETE');
  }
};

export default api;    