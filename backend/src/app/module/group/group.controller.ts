import type { Request, Response } from 'express';
import httpStatus from 'http-status';
import AppError from '../../error/AppError.js';
import catchAsync from '../../utils/catchAsync.js';
import sendResponse from '../../utils/sendResponse.js';
import type {
  ICreateGroupPayload,
  IJoinGroupPayload,
  ITransferAdminPayload,
  IUpdateGroupPayload,
} from './group.interface.js';
import GroupService from './group.service.js';

const getAuthenticatedUserId = (req: Request): string => {
  if (!req.user?.userId) {
    throw new AppError(httpStatus.UNAUTHORIZED, 'You are not authorized');
  }
  return req.user.userId;
};

const createGroup = catchAsync(async (req: Request, res: Response) => {
  const userId = getAuthenticatedUserId(req);
  const result = await GroupService.createGroup(userId, req.body as ICreateGroupPayload);

  sendResponse(res, {
    statusCode: httpStatus.CREATED,
    success: true,
    message: 'Group created successfully',
    data: result,
  });
});

const getMyGroups = catchAsync(async (req: Request, res: Response) => {
  const userId = getAuthenticatedUserId(req);
  const result = await GroupService.getMyGroups(userId);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'Groups retrieved successfully',
    data: result,
  });
});

const getGroupById = catchAsync(async (req: Request, res: Response) => {
  const userId = getAuthenticatedUserId(req);
  const groupId = String(req.params.groupId);
  const result = await GroupService.getGroupById(userId, groupId);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'Group details retrieved successfully',
    data: result,
  });
});

const joinGroup = catchAsync(async (req: Request, res: Response) => {
  const userId = getAuthenticatedUserId(req);
  const result = await GroupService.joinGroup(userId, req.body as IJoinGroupPayload);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'Joined group successfully',
    data: result,
  });
});

const updateGroup = catchAsync(async (req: Request, res: Response) => {
  const userId = getAuthenticatedUserId(req);
  const groupId = String(req.params.groupId);
  const result = await GroupService.updateGroup(
    userId,
    groupId,
    req.body as IUpdateGroupPayload,
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'Group updated successfully',
    data: result,
  });
});

const deleteGroup = catchAsync(async (req: Request, res: Response) => {
  const userId = getAuthenticatedUserId(req);
  const groupId = String(req.params.groupId);
  const result = await GroupService.deleteGroup(userId, groupId);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'Group deleted successfully',
    data: result,
  });
});

const transferAdmin = catchAsync(async (req: Request, res: Response) => {
  const userId = getAuthenticatedUserId(req);
  const groupId = String(req.params.groupId);
  const result = await GroupService.transferAdmin(
    userId,
    groupId,
    req.body as ITransferAdminPayload,
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'Admin role transferred successfully',
    data: result,
  });
});

const leaveGroup = catchAsync(async (req: Request, res: Response) => {
  const userId = getAuthenticatedUserId(req);
  const groupId = String(req.params.groupId);
  const result = await GroupService.leaveGroup(userId, groupId);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'Left group successfully',
    data: result,
  });
});

const removeMember = catchAsync(async (req: Request, res: Response) => {
  const actorUserId = getAuthenticatedUserId(req);
  const groupId = String(req.params.groupId);
  const targetUserId = String(req.params.userId);
  const result = await GroupService.removeMember(actorUserId, groupId, targetUserId);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'Member removed successfully',
    data: result,
  });
});

export const GroupController = {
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

export default GroupController;
