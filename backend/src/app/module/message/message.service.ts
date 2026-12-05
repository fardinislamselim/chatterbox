import httpStatus from 'http-status';
import { MESSAGE_TYPE } from '../../constants/index.js';
import AppError from '../../error/AppError.js';
import prisma from '../../shared/prisma.js';
import { emitToGroup } from '../../utils/socket.js';

const SENDER_PUBLIC_SELECT = {
  id: true,
  name: true,
  email: true,
  avatarUrl: true,
} as const;

export interface IGetMessagesQuery {
  cursor?: string;
  limit?: number;
}

const getGroupMessages = async (
  userId: string,
  groupId: string,
  query: IGetMessagesQuery,
) => {
  const group = await prisma.group.findUnique({
    where: { id: groupId },
    select: { id: true },
  });

  if (!group) {
    throw new AppError(httpStatus.NOT_FOUND, 'Group not found');
  }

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
    throw new AppError(httpStatus.FORBIDDEN, 'You are not a member of this group');
  }

  const limit = query.limit ?? 20;

  const rows = await prisma.message.findMany({
    where: { groupId },
    take: limit + 1,
    ...(query.cursor
      ? {
          cursor: { id: query.cursor },
          skip: 1,
        }
      : {}),
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    include: {
      sender: {
        select: SENDER_PUBLIC_SELECT,
      },
    },
  });

  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore ? (items[items.length - 1]?.id ?? null) : null;
  const messages = [...items].reverse();

  return {
    messages,
    nextCursor,
    hasMore,
  };
};

const createAndEmitSystemMessage = async (
  groupId: string,
  content: string,
  senderId?: string,
) => {
  const message = await prisma.message.create({
    data: {
      content,
      type: MESSAGE_TYPE.SYSTEM,
      groupId,
      ...(senderId ? { senderId } : {}),
    },
    include: {
      sender: {
        select: SENDER_PUBLIC_SELECT,
      },
    },
  });

  emitToGroup(groupId, 'message:new', message);
  return message;
};

export const MessageService = {
  getGroupMessages,
  createAndEmitSystemMessage,
};

export default MessageService;
