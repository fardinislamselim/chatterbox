import type { Request, Response } from 'express';
import httpStatus from 'http-status';
import AppError from '../../error/AppError.js';
import catchAsync from '../../utils/catchAsync.js';
import sendResponse from '../../utils/sendResponse.js';
import type { ICreateGroupPayload, IJoinGroupPayload } from './group.interface.js';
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

export const GroupController = {
  createGroup,
  getMyGroups,
  getGroupById,
  joinGroup,
};

export default GroupController;
