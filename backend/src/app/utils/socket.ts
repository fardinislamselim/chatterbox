import type { Server as HttpServer } from 'http';
import { Server as SocketIOServer, type DefaultEventsMap, type Socket } from 'socket.io';
import { z } from 'zod';
import config from '../config/index.js';
import jwtHelpers from '../helpers/jwtHelpers.js';
import type { SocketAckResponse } from '../interface/index.js';
import prisma from '../shared/prisma.js';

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
type AckCallback<T = unknown> = (response: SocketAckResponse<T>) => void;

const OBJECT_ID_REGEX = /^[a-f\d]{24}$/i;
const groupIdSchema = z.string().trim().regex(OBJECT_ID_REGEX, 'Invalid group ID format');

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

export const initSocket = (httpServer: HttpServer): TypedSocketServer => {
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
  });

  return io;
};

export const getIO = (): TypedSocketServer => {
  if (!io) {
    throw new Error('Socket.io has not been initialized');
  }
  return io;
};
