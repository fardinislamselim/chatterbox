import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { z } from 'zod';
import catchAsync from '../utils/catchAsync.js';

export const validateRequest = (schema: z.ZodType): RequestHandler => {
  return catchAsync(async (req: Request, _res: Response, next: NextFunction) => {
    const parsed = await schema.parseAsync({
      body: req.body,
      query: req.query,
      params: req.params,
      cookies: req.cookies,
    });

    if (parsed && typeof parsed === 'object' && 'body' in parsed) {
      req.body = (parsed as { body: unknown }).body;
    }

    next();
  });
};

export default validateRequest;
