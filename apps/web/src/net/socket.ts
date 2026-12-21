import { io, Socket } from 'socket.io-client';

const TOKEN_STORAGE_KEY = 'chess-frontiers-guest-token-v1';

let socketInstance: Socket | null = null;

export function getWsUrl(): string {
  const envUrl = import.meta.env.VITE_WS_URL as string | undefined;
  return envUrl && envUrl.trim().length > 0 ? envUrl : 'http://localhost:8080';
}

export function getSavedToken(): string | undefined {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) ?? undefined;
  } catch {
    return undefined;
  }
}

export function saveToken(token: string): void {
  try {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    // ignore storage errors
  }
}

export function getSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io(getWsUrl(), {
      transports: ['websocket'],
      autoConnect: false,
    });
  }
  return socketInstance;
}
