import type { ErrorRequestHandler } from 'express';
import { Prisma } from '@prisma/client';
import httpStatus from 'http-status';
import { ZodError } from 'zod';
import config from '../config/index.js';
import AppError from '../error/AppError.js';
import handleZodError from '../error/handleZodError.js';
import type { TErrorSource } from '../interface/index.js';

const isInvalidObjectIdError = (err: unknown): boolean => {
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2023') {
    return true;
  }

  if (err instanceof Error) {
    if (err.name === 'CastError' || err.name === 'BSONError') {
      return true;
    }

    const msg = err.message.toLowerCase();
    return msg.includes('malformed objectid') || msg.includes('invalid objectid');
  }

  return false;
};

export const globalErrorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  let statusCode: number = httpStatus.INTERNAL_SERVER_ERROR;
  let message = 'Something went wrong!';
  let errorSources: TErrorSource[] = [
    {
      path: '',
      message: 'Something went wrong!',
    },
  ];

  if (err instanceof ZodError) {
    const simplified = handleZodError(err);
    statusCode = simplified.statusCode;
    message = simplified.message;
    errorSources = simplified.errorSources;
  } else if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = err.message;
    errorSources = [{ path: '', message: err.message }];
  } else if (isInvalidObjectIdError(err)) {
    statusCode = httpStatus.BAD_REQUEST;
    message = 'Invalid ID format';
    errorSources = [{ path: 'id', message: 'Provided ID is not a valid MongoDB ObjectId' }];
  } else if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      statusCode = httpStatus.CONFLICT;
      message = 'Duplicate value violates unique constraint';
      const target = Array.isArray(err.meta?.target)
        ? err.meta.target.join(', ')
        : String(err.meta?.target ?? '');
      errorSources = [{ path: target, message }];
    } else if (err.code === 'P2025') {
      statusCode = httpStatus.NOT_FOUND;
      message = 'Requested resource was not found';
      errorSources = [{ path: '', message }];
    } else {
      statusCode = httpStatus.BAD_REQUEST;
      message = 'Database request error';
      errorSources = [{ path: '', message: err.message }];
    }
  } else if (err instanceof Prisma.PrismaClientValidationError) {
    statusCode = httpStatus.BAD_REQUEST;
    message = 'Database validation error';
    errorSources = [{ path: '', message: 'Invalid database query parameters' }];
  } else if (err instanceof SyntaxError && 'body' in err) {
    statusCode = httpStatus.BAD_REQUEST;
    message = 'Invalid JSON payload';
    errorSources = [{ path: '', message: err.message }];
  } else if (err instanceof Error && err.name === 'TokenExpiredError') {
    statusCode = httpStatus.UNAUTHORIZED;
    message = 'Token has expired';
    errorSources = [{ path: 'authorization', message }];
  } else if (err instanceof Error && err.name === 'JsonWebTokenError') {
    statusCode = httpStatus.UNAUTHORIZED;
    message = 'Invalid authentication token';
    errorSources = [{ path: 'authorization', message }];
  } else if (err instanceof Error) {
    message = err.message || message;
    errorSources = [{ path: '', message }];
  }

  res.status(statusCode).json({
    success: false,
    message,
    errorSources,
    ...(config.NODE_ENV === 'development' && err instanceof Error
      ? { stack: err.stack }
      : {}),
  });
};

export default globalErrorHandler;
