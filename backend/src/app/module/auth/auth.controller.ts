import type { Request, Response } from 'express';
import httpStatus from 'http-status';
import AppError from '../../error/AppError.js';
import catchAsync from '../../utils/catchAsync.js';
import sendResponse from '../../utils/sendResponse.js';
import type { ILoginPayload, IRegisterPayload } from './auth.interface.js';
import AuthService from './auth.service.js';

const register = catchAsync(async (req: Request, res: Response) => {
  const result = await AuthService.registerUser(req.body as IRegisterPayload);

  sendResponse(res, {
    statusCode: httpStatus.CREATED,
    success: true,
    message: 'User registered successfully',
    data: result,
  });
});

const login = catchAsync(async (req: Request, res: Response) => {
  const result = await AuthService.loginUser(req.body as ILoginPayload);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'User logged in successfully',
    data: result,
  });
});

const getMe = catchAsync(async (req: Request, res: Response) => {
  if (!req.user?.userId) {
    throw new AppError(httpStatus.UNAUTHORIZED, 'You are not authorized');
  }

  const result = await AuthService.getMe(req.user.userId);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'User profile retrieved successfully',
    data: result,
  });
});

export const AuthController = {
  register,
  login,
  getMe,
};

export default AuthController;
