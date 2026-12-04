import { Prisma } from '@prisma/client';
import httpStatus from 'http-status';
import { nanoid } from 'nanoid';
import { GROUP_ROLE } from '../../constants/index.js';
import AppError from '../../error/AppError.js';
import prisma from '../../shared/prisma.js';
import type { ICreateGroupPayload, IJoinGroupPayload } from './group.interface.js';

const USER_PUBLIC_SELECT = {
  id: true,
  name: true,
  email: true,
  avatarUrl: true,
} as const;

const GROUP_DETAILS_INCLUDE = {
  createdBy: {
    select: USER_PUBLIC_SELECT,
  },
  members: {
    include: {
      user: {
        select: USER_PUBLIC_SELECT,
      },
    },
    orderBy: {
      joinedAt: 'asc',
    },
  },
  _count: {
    select: {
      members: true,
      messages: true,
    },
  },
} as const;

const createGroup = async (userId: string, payload: ICreateGroupPayload) => {
  const maxAttempts = 3;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const inviteCode = nanoid(10);

    try {
      const group = await prisma.group.create({
        data: {
          name: payload.name.trim(),
          ...(payload.description !== undefined
            ? { description: payload.description.trim() || null }
            : {}),
          inviteCode,
          createdById: userId,
          members: {
            create: {
              userId,
              role: GROUP_ROLE.ADMIN,
            },
          },
        },
        include: GROUP_DETAILS_INCLUDE,
      });

      return group;
    } catch (error) {
      const isInviteCollision =
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002' &&
        attempt < maxAttempts - 1;

      if (!isInviteCollision) {
        throw error;
      }
    }
  }

  throw new AppError(
    httpStatus.INTERNAL_SERVER_ERROR,
    'Failed to generate a unique invite code',
  );
};

const getMyGroups = async (userId: string) => {
  const groups = await prisma.group.findMany({
    where: {
      members: {
        some: {
          userId,
        },
      },
    },
    include: {
      createdBy: {
        select: USER_PUBLIC_SELECT,
      },
      members: {
        where: {
          userId,
        },
        select: {
          role: true,
          joinedAt: true,
        },
      },
      _count: {
        select: {
          members: true,
          messages: true,
        },
      },
    },
    orderBy: {
      updatedAt: 'desc',
    },
  });

  return groups;
};

const getGroupById = async (userId: string, groupId: string) => {
  const group = await prisma.group.findUnique({
    where: { id: groupId },
    include: GROUP_DETAILS_INCLUDE,
  });

  if (!group) {
    throw new AppError(httpStatus.NOT_FOUND, 'Group not found');
  }

  const isMember = group.members.some((member) => member.userId === userId);
  if (!isMember) {
    throw new AppError(httpStatus.FORBIDDEN, 'You are not a member of this group');
  }

  return group;
};

const joinGroup = async (userId: string, payload: IJoinGroupPayload) => {
  const inviteCode = payload.inviteCode.trim();

  const group = await prisma.group.findUnique({
    where: { inviteCode },
    select: { id: true },
  });

  if (!group) {
    throw new AppError(httpStatus.NOT_FOUND, 'Invalid invite code or group not found');
  }

  const existingMember = await prisma.groupMember.findUnique({
    where: {
      groupId_userId: {
        groupId: group.id,
        userId,
      },
    },
    select: { id: true },
  });

  if (existingMember) {
    throw new AppError(httpStatus.CONFLICT, 'You are already a member of this group');
  }

  await prisma.groupMember.create({
    data: {
      groupId: group.id,
      userId,
      role: GROUP_ROLE.MEMBER,
    },
  });

  const updatedGroup = await prisma.group.findUnique({
    where: { id: group.id },
    include: GROUP_DETAILS_INCLUDE,
  });

  return updatedGroup;
};

export const GroupService = {
  createGroup,
  getMyGroups,
  getGroupById,
  joinGroup,
};

export default GroupService;
