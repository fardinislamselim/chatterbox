export interface AddSocketResult {
  isFirstConnection: boolean;
  activeConnections: number;
}

export interface RemoveSocketResult {
  isLastConnection: boolean;
  activeConnections: number;
  lastSeen: string | null;
}

const userSockets = new Map<string, Set<string>>();
const userLastSeen = new Map<string, string>();

/**
 * Registers an active socket ID for a user and reports whether this is their first open connection.
 */
export const addUserSocket = (userId: string, socketId: string): AddSocketResult => {
  let sockets = userSockets.get(userId);
  const wasOffline = !sockets || sockets.size === 0;

  if (!sockets) {
    sockets = new Set<string>();
    userSockets.set(userId, sockets);
  }

  sockets.add(socketId);

  return {
    isFirstConnection: wasOffline && sockets.size > 0,
    activeConnections: sockets.size,
  };
};

/**
 * Unregisters a socket ID for a user and marks them offline only when their last connection closes.
 */
export const removeUserSocket = (userId: string, socketId: string): RemoveSocketResult => {
  const sockets = userSockets.get(userId);

  if (!sockets || !sockets.has(socketId)) {
    return {
      isLastConnection: false,
      activeConnections: sockets?.size ?? 0,
      lastSeen: null,
    };
  }

  sockets.delete(socketId);

  if (sockets.size === 0) {
    userSockets.delete(userId);
    const lastSeen = new Date().toISOString();
    userLastSeen.set(userId, lastSeen);

    return {
      isLastConnection: true,
      activeConnections: 0,
      lastSeen,
    };
  }

  return {
    isLastConnection: false,
    activeConnections: sockets.size,
    lastSeen: null,
  };
};

export const isUserOnline = (userId: string): boolean => {
  return (userSockets.get(userId)?.size ?? 0) > 0;
};

export const getUserSocketIds = (userId: string): string[] => {
  return Array.from(userSockets.get(userId) ?? []);
};

export const getOnlineUserIds = (): string[] => {
  return Array.from(userSockets.keys());
};

export const getUserLastSeen = (userId: string): string | null => {
  return userLastSeen.get(userId) ?? null;
};

export const clearSocketStore = (): void => {
  userSockets.clear();
  userLastSeen.clear();
};