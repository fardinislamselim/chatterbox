import type { NextFunction, Request, RequestHandler, Response } from 'express';
import httpStatus from 'http-status';
import config from '../config/index.js';
import AppError from '../error/AppError.js';
import jwtHelpers from '../helpers/jwtHelpers.js';
import prisma from '../shared/prisma.js';
import catchAsync from '../utils/catchAsync.js';

export const auth: RequestHandler = catchAsync(
  async (req: Request, _res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(httpStatus.UNAUTHORIZED, 'You are not authorized');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError(httpStatus.UNAUTHORIZED, 'You are not authorized');
    }

    const decoded = jwtHelpers.verifyToken(token, config.JWT_SECRET);

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: { id: true, email: true },
    });

    if (!user) {
      throw new AppError(httpStatus.UNAUTHORIZED, 'User no longer exists');
    }

    req.user = {
      ...decoded,
      userId: user.id,
      email: user.email,
    };

    next();
  },
);

export default auth;
