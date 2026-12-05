import type { Server as HttpServer } from 'http';
import { Server as SocketIOServer, type DefaultEventsMap, type Socket } from 'socket.io';
import { z } from 'zod';
import config from '../config/index.js';
import { MESSAGE_TYPE } from '../constants/index.js';
import jwtHelpers from '../helpers/jwtHelpers.js';
import type { SocketAckResponse } from '../interface/index.js';
import prisma from '../shared/prisma.js';
import {
  addUserSocket,
  clearSocketStore,
  removeUserSocket,
} from './socket.store.js';

export interface SocketData {
  userId: string;
  email: string;
}

export type TypedSocketServer = SocketIOServer<
  DefaultEventsMap,
  DefaultEventsMap,
  DefaultEventsMap,
  SocketData
>;

export type TypedSocket = Socket<
  DefaultEventsMap,
  DefaultEventsMap,
  DefaultEventsMap,
  SocketData
>;

type GroupRoomPayload = string | { groupId?: unknown };
type SendMessagePayload = { groupId?: unknown; content?: unknown };
type AckCallback<T = unknown> = (response: SocketAckResponse<T>) => void;

export interface TypingUpdatePayload {
  groupId: string;
  userId: string;
  isTyping: boolean;
}

export interface PresenceUpdatePayload {
  userId: string;
  isOnline: boolean;
  lastSeen: string | null;
}

const OBJECT_ID_REGEX = /^[a-f\d]{24}$/i;
const MAX_MESSAGE_LENGTH = 1000;

const groupIdSchema = z.string().trim().regex(OBJECT_ID_REGEX, 'Invalid group ID format');

const sendMessageSchema = z.object({
  groupId: groupIdSchema,
  content: z
    .string({ error: 'Message content must be a string' })
    .trim()
    .min(1, 'Message content cannot be empty')
    .max(
      MAX_MESSAGE_LENGTH,
      `Message content cannot exceed ${MAX_MESSAGE_LENGTH} characters`,
    ),
});

let io: TypedSocketServer | null = null;

export const getGroupRoomName = (groupId: string): string => `group:${groupId}`;

const sendAck = <T>(callback: unknown, response: SocketAckResponse<T>): void => {
  if (typeof callback === 'function') {
    (callback as AckCallback<T>)(response);
  }
};

const extractToken = (rawToken: unknown): string | null => {
  if (typeof rawToken !== 'string') {
    return null;
  }

  const trimmed = rawToken.trim();
  if (!trimmed) {
    return null;
  }

  return trimmed.startsWith('Bearer ') ? trimmed.slice(7).trim() : trimmed;
};

const extractGroupId = (payload: GroupRoomPayload): string | null => {
  const rawGroupId = typeof payload === 'string' ? payload : payload?.groupId;
  const parsed = groupIdSchema.safeParse(rawGroupId);
  return parsed.success ? parsed.data : null;
};

const handleTypingEvent = (
  socket: TypedSocket,
  typingRooms: Set<string>,
  isTyping: boolean,
  payload: GroupRoomPayload,
  callback?: AckCallback,
): void => {
  const userId = socket.data.userId;
  if (!userId) {
    sendAck(callback, {
      success: false,
      message: 'Unauthorized',
    });
    return;
  }

  const groupId = extractGroupId(payload);
  if (!groupId) {
    sendAck(callback, {
      success: false,
      message: 'Invalid group ID format',
    });
    return;
  }

  const room = getGroupRoomName(groupId);
  if (!socket.rooms.has(room)) {
    sendAck(callback, {
      success: false,
      message: 'You must join the group room first',
    });
    return;
  }

  if (isTyping) {
    typingRooms.add(groupId);
  } else {
    typingRooms.delete(groupId);
  }

  const typingPayload: TypingUpdatePayload = {
    groupId,
    userId,
    isTyping,
  };

  socket.to(room).emit('typing:update', typingPayload);

  sendAck(callback, {
    success: true,
    data: typingPayload,
  });
};

export const emitToGroup = (groupId: string, event: string, payload: unknown): void => {
  if (!io) {
    return;
  }

  io.to(getGroupRoomName(groupId)).emit(event, payload);
};

export const forceUserLeaveGroupRoom = async (
  groupId: string,
  userId: string,
  removedEventData?: unknown,
): Promise<void> => {
  if (!io) {
    return;
  }

  const room = getGroupRoomName(groupId);
  const allSockets = await io.fetchSockets();
  const userSockets = allSockets.filter((sock) => sock.data.userId === userId);

  if (removedEventData !== undefined) {
    io.to(room).emit('member:removed', removedEventData);

    for (const sock of userSockets) {
      if (!sock.rooms.has(room)) {
        sock.emit('member:removed', removedEventData);
      }
    }
  }

  for (const sock of userSockets) {
    if (sock.rooms.has(room)) {
      sock.leave(room);
    }
  }
};

export const initSocket = (httpServer: HttpServer): TypedSocketServer => {
  clearSocketStore();

  io = new SocketIOServer<
    DefaultEventsMap,
    DefaultEventsMap,
    DefaultEventsMap,
    SocketData
  >(httpServer, {
    cors: {
      origin: config.CLIENT_URL,
      credentials: true,
    },
  });

  io.use((socket, next) => {
    try {
      const token = extractToken(socket.handshake.auth?.token);

      if (!token) {
        return next(new Error('Authentication error: Token is required'));
      }

      const decoded = jwtHelpers.verifyToken(token, config.JWT_SECRET);
      socket.data.userId = decoded.userId;
      socket.data.email = decoded.email;

      return next();
    } catch {
      return next(new Error('Authentication error: Invalid or expired token'));
    }
  });

  io.on('connection', (socket: TypedSocket) => {
    const connectedUserId = socket.data.userId;
    const typingRooms = new Set<string>();

    if (connectedUserId) {
      const { isFirstConnection } = addUserSocket(connectedUserId, socket.id);
      if (isFirstConnection) {
        const presencePayload: PresenceUpdatePayload = {
          userId: connectedUserId,
          isOnline: true,
          lastSeen: null,
        };
        io?.emit('presence:update', presencePayload);
      }
    }

    socket.on('group:join', async (payload: GroupRoomPayload, callback?: AckCallback) => {
      try {
        const groupId = extractGroupId(payload);
        if (!groupId) {
          sendAck(callback, {
            success: false,
            message: 'Invalid group ID format',
          });
          return;
        }

        const userId = socket.data.userId;
        if (!userId) {
          sendAck(callback, {
            success: false,
            message: 'Unauthorized',
          });
          return;
        }

        const membership = await prisma.groupMember.findUnique({
          where: {
            groupId_userId: {
              groupId,
              userId,
            },
          },
          select: {
            id: true,
            groupId: true,
            userId: true,
            role: true,
          },
        });

        if (!membership) {
          sendAck(callback, {
            success: false,
            message: 'You are not a member of this group',
          });
          return;
        }

        const room = getGroupRoomName(groupId);
        await socket.join(room);

        sendAck(callback, {
          success: true,
          data: {
            groupId,
            room,
            role: membership.role,
          },
        });
      } catch (error) {
        console.error('Socket group:join error:', error);
        sendAck(callback, {
          success: false,
          message: 'Failed to join group room',
        });
      }
    });

    socket.on('group:leave', async (payload: GroupRoomPayload, callback?: AckCallback) => {
      try {
        const groupId = extractGroupId(payload);
        if (!groupId) {
          sendAck(callback, {
            success: false,
            message: 'Invalid group ID format',
          });
          return;
        }

        const room = getGroupRoomName(groupId);
        if (typingRooms.has(groupId) && connectedUserId && socket.rooms.has(room)) {
          typingRooms.delete(groupId);
          socket.to(room).emit('typing:update', {
            groupId,
            userId: connectedUserId,
            isTyping: false,
          } satisfies TypingUpdatePayload);
        }

        await socket.leave(room);

        sendAck(callback, {
          success: true,
          data: {
            groupId,
            room,
          },
        });
      } catch (error) {
        console.error('Socket group:leave error:', error);
        sendAck(callback, {
          success: false,
          message: 'Failed to leave group room',
        });
      }
    });

    socket.on('typing:start', (payload: GroupRoomPayload, callback?: AckCallback) => {
      handleTypingEvent(socket, typingRooms, true, payload, callback);
    });

    socket.on('typing:stop', (payload: GroupRoomPayload, callback?: AckCallback) => {
      handleTypingEvent(socket, typingRooms, false, payload, callback);
    });

    socket.on('message:send', async (payload: SendMessagePayload, callback?: AckCallback) => {
      try {
        const userId = socket.data.userId;
        if (!userId) {
          sendAck(callback, {
            success: false,
            message: 'Unauthorized',
          });
          return;
        }

        const parsed = sendMessageSchema.safeParse(payload);
        if (!parsed.success) {
          const message = parsed.error.issues[0]?.message ?? 'Invalid message payload';
          sendAck(callback, {
            success: false,
            message,
          });
          return;
        }

        const { groupId, content } = parsed.data;

        const membership = await prisma.groupMember.findUnique({
          where: {
            groupId_userId: {
              groupId,
              userId,
            },
          },
          select: { id: true },
        });

        if (!membership) {
          sendAck(callback, {
            success: false,
            message: 'You are not a member of this group',
          });
          return;
        }

        const message = await prisma.message.create({
          data: {
            content,
            type: MESSAGE_TYPE.TEXT,
            groupId,
            senderId: userId,
          },
          include: {
            sender: {
              select: {
                id: true,
                name: true,
                email: true,
                avatarUrl: true,
              },
            },
          },
        });

        emitToGroup(groupId, 'message:new', message);

        sendAck(callback, {
          success: true,
          data: message,
        });
      } catch (error) {
        console.error('Socket message:send error:', error);
        sendAck(callback, {
          success: false,
          message: 'Failed to send message',
        });
      }
    });

    socket.on('disconnecting', () => {
      if (!connectedUserId) {
        return;
      }

      for (const groupId of typingRooms) {
        const room = getGroupRoomName(groupId);
        if (socket.rooms.has(room)) {
          socket.to(room).emit('typing:update', {
            groupId,
            userId: connectedUserId,
            isTyping: false,
          } satisfies TypingUpdatePayload);
        }
      }
      typingRooms.clear();
    });

    socket.on('disconnect', () => {
      if (!connectedUserId) {
        return;
      }

      const { isLastConnection, lastSeen } = removeUserSocket(connectedUserId, socket.id);
      if (isLastConnection) {
        const presencePayload: PresenceUpdatePayload = {
          userId: connectedUserId,
          isOnline: false,
          lastSeen,
        };
        io?.emit('presence:update', presencePayload);
      }
    });
  });

  return io;
};

export const getIO = (): TypedSocketServer => {
  if (!io) {
    throw new Error('Socket.io has not been initialized');
  }
  return io;
};
