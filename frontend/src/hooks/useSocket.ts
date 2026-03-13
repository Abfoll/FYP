import { useEffect, useMemo } from 'react';
import { io, Socket } from 'socket.io-client';
import { API_CONFIG } from '../config';

let sharedSocket: Socket | null = null;

function getSocket(): Socket {
  if (!sharedSocket) {
    sharedSocket = io(API_CONFIG.SOCKET_URL, {
      autoConnect: true,
      transports: ['websocket']
    });
  }

  return sharedSocket;
}

export function useSocket() {
  const socket = useMemo(() => getSocket(), []);

  useEffect(() => {
    return () => {
      socket.removeAllListeners();
    };
  }, [socket]);

  return {
    socket,
    emit: (event: string, payload?: unknown) => socket.emit(event, payload),
    on: (event: string, handler: (...args: any[]) => void) => socket.on(event, handler),
    off: (event: string, handler?: (...args: any[]) => void) => socket.off(event, handler)
  };
}