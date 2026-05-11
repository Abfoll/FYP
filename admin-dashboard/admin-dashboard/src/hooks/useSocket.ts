import { useMemo } from 'react';
import { io, Socket } from 'socket.io-client';

type Listener<T = unknown> = (payload: T) => void;

const socketUrl = process.env.REACT_APP_SOCKET_URL || process.env.REACT_APP_API_URL || 'http://localhost:5000';

let socketSingleton: Socket | null = null;

const getSocket = (): Socket => {
  if (!socketSingleton) {
    socketSingleton = io(socketUrl, {
      autoConnect: true,
      transports: ['websocket', 'polling']
    });
  }

  return socketSingleton;
};

export const useSocket = () => {
  const socket = useMemo(() => getSocket(), []);

  return {
    socket,
    on: <T = unknown>(event: string, listener: Listener<T>) => {
      socket.on(event, listener as Listener);
    },
    off: (event: string, listener?: Listener) => {
      // allow removing specific listener or all listeners for an event
      socket.off(event, listener as any);
    },
    emit: <T = unknown>(event: string, payload?: T) => {
      socket.emit(event, payload);
    }
  };
};
