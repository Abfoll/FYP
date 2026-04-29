import { useMemo } from 'react';
import { io, Socket } from 'socket.io-client';
import { API_CONFIG } from '../config';
import { NativeModules } from 'react-native';
import Constants from 'expo-constants';

let sharedSocket: Socket | null = null;

const DEFAULT_SOCKET_URLS = ['http://10.0.2.2:5000', 'http://localhost:5000', 'http://127.0.0.1:5000'];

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

function getExpoHostBaseUrl(): string | null {
  const expoHostUri = (Constants.expoConfig as any)?.hostUri as string | undefined;
  const expoGoDebuggerHost = (Constants.expoGoConfig as any)?.debuggerHost as string | undefined;
  const manifestDebuggerHost = (Constants.manifest as any)?.debuggerHost as string | undefined;
  const manifest2Host = (Constants.manifest2 as any)?.extra?.expoClient?.hostUri as string | undefined;
  const scriptURL = NativeModules?.SourceCode?.scriptURL as string | undefined;

  const fromScriptUrl = (() => {
    if (!scriptURL || typeof scriptURL !== 'string') {
      return null;
    }

    try {
      const parsed = new URL(scriptURL);
      return normalizeHost(parsed.host);
    } catch (_error) {
      return null;
    }
  })();

  const host =
    normalizeHost(expoHostUri) ||
    normalizeHost(expoGoDebuggerHost) ||
    normalizeHost(manifestDebuggerHost) ||
    normalizeHost(manifest2Host) ||
    fromScriptUrl;

  return host ? `http://${host}:5000` : null;
}

function uniqueUrls(urls: Array<string | null | undefined>): string[] {
  const seen = new Set<string>();
  const resolved: string[] = [];

  for (const url of urls) {
    if (!url) {
      continue;
    }

    const cleaned = String(url).trim().replace(/\/$/, '');
    if (!cleaned || seen.has(cleaned)) {
      continue;
    }

    seen.add(cleaned);
    resolved.push(cleaned);
  }

  return resolved;
}

function getSocketUrlCandidates(): string[] {
  const envUrl = process.env.EXPO_PUBLIC_API_URL?.trim();

  return uniqueUrls([
    getExpoHostBaseUrl(),
    API_CONFIG.SOCKET_URL,
    API_CONFIG.BASE_URL,
    envUrl,
    ...DEFAULT_SOCKET_URLS
  ]);
}

function createSocket(url: string): Socket {
  return io(url, {
    autoConnect: true,
    transports: ['websocket', 'polling'],
    timeout: 8000,
    reconnection: true,
    reconnectionAttempts: 5
  });
}

function getSocket(): Socket {
  if (!sharedSocket) {
    const candidates = getSocketUrlCandidates();
    const [firstUrl] = candidates;

    sharedSocket = createSocket(firstUrl || API_CONFIG.SOCKET_URL);
  }

  return sharedSocket;
}

export function useSocket() {
  const socket = useMemo(() => getSocket(), []);

  return {
    socket,
    emit: (event: string, payload?: unknown) => socket.emit(event, payload),
    on: (event: string, handler: (...args: any[]) => void) => socket.on(event, handler),
    off: (event: string, handler?: (...args: any[]) => void) => socket.off(event, handler)
  };
}