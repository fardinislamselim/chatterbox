import { io, type Socket } from 'socket.io-client';
import { getStoredToken } from './api';

const SOCKET_URL = (process.env.NEXT_PUBLIC_SOCKET_URL ?? 'http://localhost:5000').replace(
  /\/+$/,
  '',
);

let socketInstance: Socket | null = null;

export const getSocket = (token?: string | null): Socket => {
  const resolvedToken = token !== undefined ? token : getStoredToken();

  if (!socketInstance) {
    socketInstance = io(SOCKET_URL, {
      auth: {
        token: resolvedToken ?? '',
      },
      autoConnect: false,
      withCredentials: true,
    });
  } else if (resolvedToken !== undefined) {
    socketInstance.auth = {
      token: resolvedToken ?? '',
    };
  }

  return socketInstance;
};

export const connectSocket = (token?: string | null): Socket => {
  const socket = getSocket(token);
  const resolvedToken = token !== undefined ? token : getStoredToken();

  socket.auth = {
    token: resolvedToken ?? '',
  };

  if (!socket.connected) {
    socket.connect();
  }

  return socket;
};

export const disconnectSocket = (): void => {
  if (!socketInstance) {
    return;
  }

  socketInstance.disconnect();
  socketInstance = null;
};
