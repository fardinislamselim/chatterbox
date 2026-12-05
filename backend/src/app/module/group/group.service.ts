import { Prisma } from '@prisma/client';
import httpStatus from 'http-status';
import { nanoid } from 'nanoid';
import { GROUP_ROLE } from '../../constants/index.js';
import AppError from '../../error/AppError.js';
import prisma from '../../shared/prisma.js';
import { forceUserLeaveGroupRoom } from '../../utils/socket.js';
import MessageService from '../message/message.service.js';
import type {
  ICreateGroupPayload,
  IJoinGroupPayload,
  ITransferAdminPayload,
  IUpdateGroupPayload,
} from './group.interface.js';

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

const getVerifiedMembership = async (
  groupId: string,
  userId: string,
  requireAdmin = false,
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
  });

  if (!membership) {
    throw new AppError(httpStatus.FORBIDDEN, 'You are not a member of this group');
  }

  if (requireAdmin && membership.role !== GROUP_ROLE.ADMIN) {
    throw new AppError(httpStatus.FORBIDDEN, 'Only group admins can perform this action');
  }

  return membership;
};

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

  const createdMember = await prisma.groupMember.create({
    data: {
      groupId: group.id,
      userId,
      role: GROUP_ROLE.MEMBER,
    },
    include: {
      user: {
        select: { name: true },
      },
    },
  });

  await MessageService.createAndEmitSystemMessage(
    group.id,
    `${createdMember.user.name} joined the group`,
    userId,
  );

  const updatedGroup = await prisma.group.findUnique({
    where: { id: group.id },
    include: GROUP_DETAILS_INCLUDE,
  });

  return updatedGroup;
};

const updateGroup = async (
  userId: string,
  groupId: string,
  payload: IUpdateGroupPayload,
) => {
  await getVerifiedMembership(groupId, userId, true);

  const updatedGroup = await prisma.group.update({
    where: { id: groupId },
    data: {
      name: payload.name.trim(),
      ...(payload.description !== undefined
        ? { description: payload.description.trim() || null }
        : {}),
    },
    include: GROUP_DETAILS_INCLUDE,
  });

  return updatedGroup;
};

const deleteGroup = async (userId: string, groupId: string) => {
  await getVerifiedMembership(groupId, userId, true);

  await prisma.group.delete({
    where: { id: groupId },
  });

  return { id: groupId };
};

const transferAdmin = async (
  userId: string,
  groupId: string,
  payload: ITransferAdminPayload,
) => {
  const actorMembership = await getVerifiedMembership(groupId, userId, true);
  const targetUserId = payload.userId;

  if (targetUserId === userId) {
    throw new AppError(httpStatus.BAD_REQUEST, 'You are already an admin of this group');
  }

  const targetMembership = await prisma.groupMember.findUnique({
    where: {
      groupId_userId: {
        groupId,
        userId: targetUserId,
      },
    },
  });

  if (!targetMembership) {
    throw new AppError(httpStatus.NOT_FOUND, 'Target user is not a member of this group');
  }

  await prisma.$transaction([
    prisma.groupMember.update({
      where: { id: targetMembership.id },
      data: { role: GROUP_ROLE.ADMIN },
    }),
    prisma.groupMember.update({
      where: { id: actorMembership.id },
      data: { role: GROUP_ROLE.MEMBER },
    }),
  ]);

  const updatedGroup = await prisma.group.findUnique({
    where: { id: groupId },
    include: GROUP_DETAILS_INCLUDE,
  });

  return updatedGroup;
};

const leaveGroup = async (userId: string, groupId: string) => {
  const membership = await getVerifiedMembership(groupId, userId, false);

  if (membership.role === GROUP_ROLE.ADMIN) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      'Group admin cannot leave unless admin role is transferred or the group is deleted',
    );
  }

  const deletedMember = await prisma.groupMember.delete({
    where: { id: membership.id },
    include: {
      user: {
        select: { name: true },
      },
    },
  });

  await forceUserLeaveGroupRoom(groupId, userId);

  await MessageService.createAndEmitSystemMessage(
    groupId,
    `${deletedMember.user.name} left the group`,
    userId,
  );

  return { groupId, userId };
};

const removeMember = async (
  actorUserId: string,
  groupId: string,
  targetUserId: string,
) => {
  await getVerifiedMembership(groupId, actorUserId, true);

  if (targetUserId === actorUserId) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      'Admin cannot remove themselves; transfer admin role or delete the group instead',
    );
  }

  const targetMembership = await prisma.groupMember.findUnique({
    where: {
      groupId_userId: {
        groupId,
        userId: targetUserId,
      },
    },
  });

  if (!targetMembership) {
    throw new AppError(httpStatus.NOT_FOUND, 'User is not a member of this group');
  }

  if (targetMembership.role === GROUP_ROLE.ADMIN) {
    throw new AppError(httpStatus.FORBIDDEN, 'Cannot remove another group admin');
  }

  const deletedMember = await prisma.groupMember.delete({
    where: { id: targetMembership.id },
    include: {
      user: {
        select: { name: true },
      },
    },
  });

  await forceUserLeaveGroupRoom(groupId, targetUserId, {
    groupId,
    userId: targetUserId,
    removedBy: actorUserId,
  });

  await MessageService.createAndEmitSystemMessage(
    groupId,
    `${deletedMember.user.name} was removed from the group`,
    actorUserId,
  );

  return { groupId, userId: targetUserId };
};

export const GroupService = {
  createGroup,
  getMyGroups,
  getGroupById,
  joinGroup,
  updateGroup,
  deleteGroup,
  transferAdmin,
  leaveGroup,
  removeMember,
};

export default GroupService;
