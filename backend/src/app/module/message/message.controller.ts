import type { Request, Response } from 'express';
import httpStatus from 'http-status';
import { z } from 'zod';
import AppError from '../../error/AppError.js';
import catchAsync from '../../utils/catchAsync.js';
import sendResponse from '../../utils/sendResponse.js';
import MessageService from './message.service.js';

const OBJECT_ID_REGEX = /^[a-f\d]{24}$/i;

export const getMessagesQuerySchema = z.object({
  cursor: z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
    z.string().trim().regex(OBJECT_ID_REGEX, 'Invalid cursor ID format').optional(),
  ),
  limit: z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
    z.coerce.number().int().min(1).max(100).default(20),
  ),
});

export const getMessagesValidationSchema = z.object({
  params: z.object({
    groupId: z.string().trim().regex(OBJECT_ID_REGEX, 'Invalid group ID format'),
  }),
  query: getMessagesQuerySchema,
});

const getGroupMessages = catchAsync(async (req: Request, res: Response) => {
  if (!req.user?.userId) {
    throw new AppError(httpStatus.UNAUTHORIZED, 'You are not authorized');
  }

  const groupId = String(req.params.groupId);
  const { cursor, limit } = getMessagesQuerySchema.parse(req.query);

  const result = await MessageService.getGroupMessages(req.user.userId, groupId, {
    cursor,
    limit,
  });

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'Messages retrieved successfully',
    data: result,
  });
});

export const MessageController = {
  getGroupMessages,
};

export default MessageController;
